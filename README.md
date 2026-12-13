# Our Journey

A personal travel map for collecting places, dates, and shared journeys.

## Current MVP

- Map-first interface built with React, TypeScript, Vite, and MapLibre GL JS.
- Light and dark map themes.
- Rainee's 2026 travel milestones: Da Nang, Hoi An, Nha Trang, and Da Lat.
- Custom rain-cloud marker for Rainee.
- Month-level date ranges where exact dates are not yet known.
- Data-driven visit model designed to support multiple travelers and shared visits.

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

## Data and privacy

The current version uses local seed data in `src/data/trips.ts`; it does not send travel history to a backend. Supabase integration is intentionally left unconfigured until the project database and sharing permissions are confirmed. Never commit service-role keys or other secrets.
