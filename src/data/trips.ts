import type { Traveler, Trip, Visit } from '../types'

export const travelers: Traveler[] = [
  { id: 'rainee', name: 'Rainee', marker: 'rain-cloud', color: '#6b9eaa' },
]

export const trips: Trip[] = [
  {
    id: 'central-vietnam-2026',
    title: 'Da Nang & Hoi An',
    dateLabel: 'January 2026',
    visitIds: ['da-nang', 'hoi-an'],
    summary: 'A little coastal escape in Central Vietnam.',
  },
  {
    id: 'nha-trang-2026',
    title: 'Nha Trang',
    dateLabel: 'April – May 2026',
    visitIds: ['nha-trang'],
    summary: 'Sea breeze and sunny days by the coast.',
  },
  {
    id: 'da-lat-2026',
    title: 'Da Lat',
    dateLabel: 'August – September 2026',
    visitIds: ['da-lat'],
    summary: 'A slower getaway in the highlands.',
  },
]

export const visits: Visit[] = [
  {
    id: 'da-nang',
    place: 'Da Nang',
    city: 'Da Nang',
    country: 'Vietnam',
    coordinates: [108.2022, 16.0544],
    startDate: '2026-01',
    dateLabel: 'January 2026',
    tripId: 'central-vietnam-2026',
    travelerIds: ['rainee'],
  },
  {
    id: 'hoi-an',
    place: 'Hoi An Ancient Town',
    city: 'Hoi An',
    country: 'Vietnam',
    coordinates: [108.338, 15.8801],
    startDate: '2026-01',
    dateLabel: 'January 2026',
    tripId: 'central-vietnam-2026',
    travelerIds: ['rainee'],
  },
  {
    id: 'nha-trang',
    place: 'Nha Trang',
    city: 'Nha Trang',
    country: 'Vietnam',
    coordinates: [109.1967, 12.2388],
    startDate: '2026-04',
    endDate: '2026-05',
    dateLabel: 'April – May 2026',
    tripId: 'nha-trang-2026',
    travelerIds: ['rainee'],
  },
  {
    id: 'da-lat',
    place: 'Da Lat',
    city: 'Da Lat',
    country: 'Vietnam',
    coordinates: [108.4583, 11.9404],
    startDate: '2026-08',
    endDate: '2026-09',
    dateLabel: 'August – September 2026',
    tripId: 'da-lat-2026',
    travelerIds: ['rainee'],
  },
]
