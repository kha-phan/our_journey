export type Traveler = {
  id: string
  slug?: string
  name: string
  icon: string
  color: string
  is_active?: boolean
}

export type Visit = {
  id: string
  place: string
  city: string
  country: string
  coordinates: [number, number]
  startDate: string
  endDate?: string
  dateLabel: string
  status: 'planned' | 'visited'
  travelerIds: string[]
  travelers: Traveler[]
  note?: string
}


export type PlaceGroup = {
  id: string
  place: string
  city: string
  country: string
  coordinates: [number, number]
  visits: Visit[]
  travelers: Traveler[]
}
