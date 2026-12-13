import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, MapPin } from 'lucide-react'

export type PlaceSuggestion = {
  name: string
  city: string
  country: string
  latitude: number
  longitude: number
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] }
  properties: { name?: string; city?: string; town?: string; village?: string; county?: string; state?: string; country?: string; street?: string }
}

type Props = {
  value: string
  selectedCoordinates: [number, number] | null
  onSelect: (place: PlaceSuggestion) => void
  onClear: () => void
}

export default function PlaceSearch({ value, selectedCoordinates, onSelect, onClear }: Props) {
  const [query, setQuery] = useState(value)
  const [results, setResults] = useState<PhotonFeature[]>([])
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const requestId = useRef(0)
  const selectedLongitude = selectedCoordinates?.[0]
  const selectedLatitude = selectedCoordinates?.[1]

  useEffect(() => { setQuery(value) }, [value])

  useEffect(() => {
    const term = query.trim()
    if (term.length < 3 || (selectedCoordinates && term === value)) {
      setResults([])
      setOpen(false)
      return
    }
    const id = ++requestId.current
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError('')
      try {
        const response = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&limit=6&lang=en`)
        if (!response.ok) throw new Error('Place search is temporarily unavailable.')
        const data = await response.json() as { features: PhotonFeature[] }
        if (id === requestId.current) {
          setResults(data.features || [])
          setOpen(true)
        }
      } catch (err) {
        if (id === requestId.current) setError(err instanceof Error ? err.message : 'Could not search for this place.')
      } finally {
        if (id === requestId.current) setLoading(false)
      }
    }, 350)
    return () => window.clearTimeout(timer)
  }, [query, selectedLongitude, selectedLatitude, value])

  function choose(feature: PhotonFeature) {
    const p = feature.properties
    const name = p.name || p.street || p.city || p.town || p.village || ''
    const city = p.city || p.town || p.village || p.county || p.state || ''
    const country = p.country || ''
    const [longitude, latitude] = feature.geometry.coordinates
    onSelect({ name, city, country, latitude, longitude })
    setQuery(name)
    setResults([])
    setOpen(false)
  }

  return <div className="place-search">
    <label>Find a place<input value={query} onChange={e => { setQuery(e.target.value); if (selectedCoordinates) onClear() }} onFocus={() => results.length && setOpen(true)} placeholder="Search a place, city or landmark…" autoComplete="off" required /></label>
    <div className="place-search-status">
      {loading && <span><LoaderCircle size={13} className="spin" /> Searching places…</span>}
      {!loading && selectedCoordinates && <span className="place-selected"><MapPin size={13} /> Location selected · {selectedLatitude?.toFixed(4)}, {selectedLongitude?.toFixed(4)}</span>}
      {error && <span className="form-error">{error}</span>}
    </div>
    {open && results.length > 0 && <div className="place-results" role="listbox">
      {results.map((feature, index) => {
        const p = feature.properties
        const name = p.name || p.street || p.city || p.town || p.village || 'Unnamed place'
        const details = [p.city || p.town || p.village || p.county || p.state, p.country].filter(Boolean).join(', ')
        return <button type="button" role="option" key={index} onClick={() => choose(feature)}><MapPin size={14} /><span><strong>{name}</strong><small>{details || p.street || 'Place'}</small></span></button>
      })}
    </div>}
    {open && !loading && !error && results.length === 0 && <div className="place-results place-no-results">No places found. Try another search.</div>}
  </div>
}
