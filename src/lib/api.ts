import type { Traveler, Visit } from '../types'

const SUPABASE_URL = 'https://mvfjxkgjoftlkspfmrcs.supabase.co'
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_3OsD5ogBdLQCSZ-UugnHZA_jhS6cMiM'
const REST_URL = `${SUPABASE_URL}/rest/v1`
const EDIT_URL = `${SUPABASE_URL}/functions/v1/journey-editor`

type JourneyRow = {
  id: string
  place_name: string
  city: string | null
  country: string | null
  latitude: number | null
  longitude: number | null
  start_date: string | null
  end_date: string | null
  date_precision: 'day' | 'month' | 'year' | 'unknown'
  status: 'planned' | 'visited'
  note: string | null
}

type ParticipantRow = { journey_id: string; traveler_id: string }

async function rest<T>(path: string): Promise<T> {
  const response = await fetch(`${REST_URL}/${path}`, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
  })
  if (!response.ok) throw new Error(`Supabase request failed (${response.status}).`)
  return response.json() as Promise<T>
}

function monthLabel(value: string | null): string {
  if (!value) return ''
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1))
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date)
}

function dateLabel(row: JourneyRow): string {
  if (row.date_precision === 'unknown' || !row.start_date) return 'Date not specified'
  const start = monthLabel(row.start_date)
  const end = row.end_date ? monthLabel(row.end_date) : ''
  return end && end !== start ? `${start} – ${end}` : start
}

export async function loadTravelData(): Promise<{ travelers: Traveler[]; visits: Visit[] }> {
  const [travelerRows, journeyRows, participantRows] = await Promise.all([
    rest<Traveler[]>('travelers?select=id,slug,name,icon,color,is_active&is_active=eq.true&order=created_at.asc'),
    rest<JourneyRow[]>('journeys?select=*&deleted_at=is.null&order=start_date.asc.nullslast'),
    rest<ParticipantRow[]>('journey_participants?select=journey_id,traveler_id'),
  ])

  const travelerById = new Map(travelerRows.map((traveler) => [traveler.id, traveler]))
  const visits: Visit[] = journeyRows
    .filter((row): row is JourneyRow & { latitude: number; longitude: number } =>
      row.latitude !== null && row.longitude !== null)
    .map((row) => {
      const travelerIds = participantRows
        .filter((participant) => participant.journey_id === row.id)
        .map((participant) => participant.traveler_id)
        .filter((id) => travelerById.has(id))
      return {
        id: row.id,
        place: row.place_name,
        city: row.city || '',
        country: row.country || '',
        coordinates: [row.longitude, row.latitude],
        startDate: row.start_date?.slice(0, 7) || '',
        endDate: row.end_date?.slice(0, 7) || undefined,
        dateLabel: dateLabel(row),
        status: row.status,
        travelerIds,
        travelers: travelerIds.map((id) => travelerById.get(id)!),
        note: row.note || undefined,
      }
    })

  return { travelers: travelerRows, visits }
}

export async function editRequest<T>(code: string, payload: Record<string, unknown>): Promise<T> {
  const response = await fetch(EDIT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
    },
    body: JSON.stringify({ ...payload, code }),
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.error || `Edit request failed (${response.status}).`)
  return result as T
}
