import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, "Content-Type": "application/json" },
});
async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
function validText(value: unknown, max = 160): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= max;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "Server configuration is incomplete" }, 500);
  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const code = body.code;
  if (!validText(code, 256) || code.length < 12) {
    return json({ error: "Enter a valid editing code (at least 12 characters)." }, 401);
  }

  const candidateHash = await sha256(code);
  const { data: isValid, error: verifyError } = await supabase.rpc("verify_edit_code", { candidate_hash: candidateHash });
  if (verifyError) {
    console.error("Edit-code verification failed:", verifyError.message);
    return json({ error: "Could not verify editing access." }, 500);
  }
  if (isValid === null) return json({ error: "Editing code has not been configured in Supabase yet." }, 503);

  if (!isValid) {
    const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
    const ipHash = await sha256(forwarded);
    const { data: allowed, error: rateError } = await supabase.rpc("record_edit_code_failure", { p_ip_hash: ipHash });
    if (rateError) console.error("Rate-limit check failed:", rateError.message);
    if (!rateError && allowed === false) return json({ error: "Too many incorrect attempts. Try again in 15 minutes." }, 429);
    return json({ error: "The editing code is incorrect." }, 401);
  }
  if (body.action === "verify") return json({ ok: true });

  if (body.action === "save_traveler") {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const icon = typeof body.icon === "string" ? body.icon.trim() : "";
    const color = typeof body.color === "string" ? body.color : "#64748b";
    if (!name || name.length > 60 || !icon || icon.length > 16 || !/^#[0-9a-fA-F]{6}$/.test(color)) {
      return json({ error: "Traveler details are invalid." }, 400);
    }
    const payload: Record<string, unknown> = { name, icon, color, is_active: true };
    if (validText(body.id, 64)) payload.id = body.id;
    if (validText(body.slug, 64)) payload.slug = body.slug;
    const { data, error } = await supabase.from("travelers").upsert(payload).select().single();
    if (error) return json({ error: error.message }, 400);
    return json({ traveler: data });
  }

  if (body.action === "archive_traveler") {
    if (!validText(body.id, 64)) return json({ error: "Traveler ID is required." }, 400);
    const { error } = await supabase.from("travelers").update({ is_active: false }).eq("id", body.id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (body.action === "save_journey") {
    const placeName = typeof body.place_name === "string" ? body.place_name.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";
    const country = typeof body.country === "string" ? body.country.trim() : "";
    const latitude = body.latitude === null ? null : Number(body.latitude);
    const longitude = body.longitude === null ? null : Number(body.longitude);
    const status = body.status === "planned" ? "planned" : "visited";
    const precision = ["day", "month", "year", "unknown"].includes(String(body.date_precision)) ? String(body.date_precision) : "unknown";
    const startDate = typeof body.start_date === "string" && body.start_date ? body.start_date : null;
    const endDate = typeof body.end_date === "string" && body.end_date ? body.end_date : null;
    const participantIds = Array.isArray(body.participant_ids)
      ? body.participant_ids.filter((id): id is string => typeof id === "string").slice(0, 30) : [];
    if (!placeName || placeName.length > 160 || city.length > 100 || country.length > 100) {
      return json({ error: "Place details are invalid." }, 400);
    }
    if ((latitude === null) !== (longitude === null) ||
      (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
      (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      return json({ error: "Coordinates are invalid." }, 400);
    }
    if (startDate && endDate && endDate < startDate) return json({ error: "End date must not be before start date." }, 400);

    const payload: Record<string, unknown> = {
      place_name: placeName, city: city || null, country: country || null,
      latitude, longitude, start_date: startDate, end_date: endDate,
      date_precision: precision, status,
      note: typeof body.note === "string" ? body.note.slice(0, 1000) : null,
      deleted_at: null, updated_at: new Date().toISOString(),
    };
    if (validText(body.id, 64)) payload.id = body.id;
    const { data: journey, error: saveError } = await supabase.from("journeys").upsert(payload).select().single();
    if (saveError) return json({ error: saveError.message }, 400);
    const { error: clearError } = await supabase.from("journey_participants").delete().eq("journey_id", journey.id);
    if (clearError) return json({ error: clearError.message }, 400);
    if (participantIds.length) {
      const rows = [...new Set(participantIds)].map((traveler_id) => ({ journey_id: journey.id, traveler_id }));
      const { error: linkError } = await supabase.from("journey_participants").insert(rows);
      if (linkError) return json({ error: linkError.message }, 400);
    }
    return json({ journey });
  }

  if (body.action === "delete_journey") {
    if (!validText(body.id, 64)) return json({ error: "Journey ID is required." }, 400);
    const now = new Date().toISOString();
    const { error } = await supabase.from("journeys").update({ deleted_at: now, updated_at: now }).eq("id", body.id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }
  return json({ error: "Unknown action." }, 400);
});
