# Data model

The MVP stores seed data in `src/data/trips.ts`. The model is deliberately normalized for a future Supabase backend.

- **Traveler**: a person who owns or participates in visits.
- **Trip**: a named journey with a date range.
- **Visit**: one occurrence at a place, with coordinates and a date/date range.
- **Participants**: the travelers who took part in that specific visit.

A shared visit is represented by multiple `travelerIds` on the same Visit. Two people visiting the same place at different times must be represented as separate visits. This keeps the Together filter semantically correct.

Current Rainee seed records (2026):
- Da Nang — January
- Hoi An — January
- Nha Trang — April–May
- Da Lat — August–September

Dates are month-precision because exact days were not supplied. Do not infer exact dates.
