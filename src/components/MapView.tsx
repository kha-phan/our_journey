import { useEffect, useRef } from 'react'
import maplibregl, { type Map as MapLibreMap, type Marker } from 'maplibre-gl'
import type { Visit } from '../types'

type Props = {
  visits: Visit[]
  displayTravelerIds: string[]
  theme: 'light' | 'dark'
  selectedVisit: string | null
  onSelect: (id: string | null) => void
}

const styles = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}

export default function MapView({ visits, displayTravelerIds, theme, selectedVisit, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Map<string, Marker>>(new Map())
  const onSelectRef = useRef(onSelect)

  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])

  useEffect(() => {
    if (!containerRef.current) return
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: styles[theme],
      center: [108.2, 14.2],
      zoom: 5.2,
      minZoom: 2,
      maxZoom: 16,
      attributionControl: false,
      cooperativeGestures: true,
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right')
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left')
    mapRef.current = map
    return () => {
      markersRef.current.forEach(marker => marker.remove())
      markersRef.current.clear()
      map.remove()
      mapRef.current = null
    }
  }, [theme])

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    let cancelled = false
    const syncMarkers = () => {
      if (cancelled) return

      // Reconcile the DOM markers against the current filtered result only.
      markersRef.current.forEach(marker => marker.remove())
      markersRef.current.clear()

      visits.forEach((visit) => {
        const visibleParticipants = displayTravelerIds.length === 0
          ? visit.travelers
          : visit.travelers.filter(traveler => displayTravelerIds.includes(traveler.id))
        const participants = visibleParticipants.length
          ? visibleParticipants
          : [{ id: 'unknown', icon: '📍', name: 'Unassigned', color: '#64748b' }]

        const element = document.createElement('button')
        element.type = 'button'
        element.className = `rain-marker ${selectedVisit === visit.id ? 'is-selected' : ''}`
        element.setAttribute('aria-label', `${visit.place}, ${visit.dateLabel}; ${visibleParticipants.map(t => t.name).join(', ') || 'No traveler'}`)

        const halo = document.createElement('span')
        halo.className = 'rain-marker-halo'
        const stack = document.createElement('span')
        stack.className = 'rain-marker-stack'
        participants.slice(0, 3).forEach((traveler) => {
          const avatar = document.createElement('span')
          avatar.className = 'rain-marker-emoji'
          avatar.textContent = traveler.icon
          avatar.style.setProperty('--traveler-color', traveler.color)
          stack.append(avatar)
        })
        if (participants.length > 3) {
          const extra = document.createElement('span')
          extra.className = 'marker-extra'
          extra.textContent = `+${participants.length - 3}`
          stack.append(extra)
        }
        element.append(halo, stack)
        element.addEventListener('click', () => onSelectRef.current(visit.id))

        const popupContent = document.createElement('div')
        popupContent.className = 'map-popup'
        const date = document.createElement('span')
        date.className = 'popup-date'
        date.textContent = `${visit.status === 'planned' ? 'PLANNED · ' : ''}${visit.dateLabel}`
        const title = document.createElement('strong')
        title.textContent = visit.place
        const country = document.createElement('small')
        country.textContent = [visit.city, visit.country].filter(Boolean).join(' · ')
        const people = document.createElement('small')
        people.textContent = participants.map(t => `${t.icon} ${t.name}`).join('  ')
        popupContent.append(date, title, country, people)

        const popup = new maplibregl.Popup({ offset: 24, closeButton: false, closeOnClick: false, className: 'journey-popup' }).setDOMContent(popupContent)
        const marker = new maplibregl.Marker({ element, anchor: 'bottom' }).setLngLat(visit.coordinates).setPopup(popup).addTo(map)
        element.addEventListener('click', () => popup.addTo(map))
        markersRef.current.set(visit.id, marker)
      })

      if (visits.length > 1) {
        const bounds = new maplibregl.LngLatBounds()
        visits.forEach(visit => bounds.extend(visit.coordinates))
        map.fitBounds(bounds, { padding: { top: 100, bottom: 100, left: 90, right: 90 }, maxZoom: 6.2, duration: 700 })
      } else if (visits.length === 1) {
        map.flyTo({ center: visits[0].coordinates, zoom: 7, duration: 700 })
      }
    }

    // Wait until the map style is ready before the first marker sync. If filters
    // change while loading, only the newest effect is allowed to draw markers.
    if (map.isStyleLoaded()) syncMarkers()
    else map.once('load', syncMarkers)

    return () => {
      cancelled = true
      map.off('load', syncMarkers)
    }
  }, [visits, displayTravelerIds, selectedVisit, theme])

  return <div className="map-canvas" ref={containerRef} />
}
