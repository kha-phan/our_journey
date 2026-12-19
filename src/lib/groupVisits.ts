import type { PlaceGroup, Visit } from '../types'

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function distanceKm(a: [number, number], b: [number, number]): number {
  const toRad = (value: number) => value * Math.PI / 180
  const [lon1, lat1] = a
  const [lon2, lat2] = b
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
}

/**
 * Group separate visit records for the same named place when their selected
 * map points are within 1.5 km. Each visit remains independent for filters
 * and editing; grouping only changes the map/list presentation.
 */
export function groupVisits(visits: Visit[]): PlaceGroup[] {
  const groups: PlaceGroup[] = []
  for (const visit of visits) {
    const placeKey = normalize(visit.place)
    const cityKey = normalize(visit.city)
    const countryKey = normalize(visit.country)
    const group = groups.find(candidate =>
      normalize(candidate.place) === placeKey &&
      normalize(candidate.country) === countryKey &&
      distanceKm(candidate.coordinates, visit.coordinates) <= 1.5
    )
    if (group) {
      group.visits.push(visit)
      if (!group.city && visit.city) group.city = visit.city
      const known = new Set(group.travelers.map(person => person.id))
      visit.travelers.forEach(person => { if (!known.has(person.id)) group.travelers.push(person) })
    } else {
      groups.push({
        id: visit.id,
        place: visit.place,
        city: visit.city,
        country: visit.country,
        coordinates: visit.coordinates,
        visits: [visit],
        travelers: [...visit.travelers],
      })
    }
  }
  return groups.map(group => ({
    ...group,
    visits: [...group.visits].sort((a, b) => b.startDate.localeCompare(a.startDate)),
  }))
}
