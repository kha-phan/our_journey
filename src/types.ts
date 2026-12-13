export type Traveler = { id: string; name: string; marker: 'rain-cloud' | 'pin'; color: string }
export type Visit = {
  id: string
  place: string
  city: string
  country: string
  coordinates: [number, number]
  startDate: string
  endDate?: string
  dateLabel: string
  tripId: string
  travelerIds: string[]
  note?: string
}
export type Trip = { id: string; title: string; dateLabel: string; visitIds: string[]; summary: string }
