# Our Journey

A shared travel map for collecting places, dates, and memories.

## Current MVP

- Map-first interface built with React, TypeScript, Vite, and MapLibre GL JS.
- Light and dark map themes.
- Public read-only map backed by Supabase.
- Shared journey markers display every selected traveler's icon.
- Traveler filters, including **Everyone** and **Together**.
- Add planned destinations and past visits from the editor.
- Add travelers with a selectable emoji icon.
- Shared editing code is checked by a Supabase Edge Function and kept in React memory only (not browser storage).
- Month-level date ranges for trips where exact dates are not known.

## Development

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
npm run preview
```

## Deployment

GitHub Actions builds the Vite app and deploys `dist/` to GitHub Pages. In repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

## Supabase setup

The frontend uses the Supabase publishable key, which is safe to expose when Row Level Security is enabled. Public users can only read the travel tables. All mutations go through the `journey-editor` Edge Function, which verifies a SHA-256 hash stored in the non-exposed `private.app_config` table.

To enable editing, create a long random shared code (at least 12 characters; 24+ is recommended), calculate its SHA-256 hash locally, and update `private.app_config.edit_code_hash` in the Supabase SQL Editor. Never commit the shared code, its hash, or a service-role key to this repository.

The shared code is held only in React memory, so refreshing or closing the page ends the editing session. The database stores only the hash. The map remains publicly readable.

No Storage bucket or paid third-party API is used.
