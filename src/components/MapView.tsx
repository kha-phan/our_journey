import { useEffect, useMemo, useRef } from 'react'
import maplibregl, { type Map as MapLibreMap, type Marker } from 'maplibre-gl'
import type { PlaceGroup } from '../types'

type Props = {
  places: PlaceGroup[]
  displayTravelerIds: string[]
  theme: 'light' | 'dark'
  selectedVisit: string | null
  onSelect: (id: string | null) => void
}

const styles = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}

export default function MapView({ places, displayTravelerIds, theme, selectedVisit, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Map<string, Marker>>(new Map())
  const onSelectRef = useRef(onSelect)

  useEffect(() => { onSelectRef.current = onSelect }, [onSelect])

  // Create the map once per theme. Observe its actual container rather than
  // relying only on window resize: the sidebar and responsive layout can
  // change the map's dimensions without resizing the browser window.
  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const map = new maplibregl.Map({
      container,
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

    let resizeFrame = 0
    const resizeMap = () => {
      cancelAnimationFrame(resizeFrame)
      resizeFrame = requestAnimationFrame(() => {
        if (mapRef.current === map) map.resize()
      })
    }
    const observer = new ResizeObserver(resizeMap)
    observer.observe(container)
    map.once('load', resizeMap)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(resizeFrame)
      markersRef.current.forEach(marker => marker.remove())
      markersRef.current.clear()
      map.remove()
      mapRef.current = null
    }
  }, [theme])

  // A stable coordinate signature prevents selecting a place or changing
  // traveler icons from unexpectedly reframing the map.
  const coordinateSignature = useMemo(
    () => places.map(place => `${place.id}:${place.coordinates[0]},${place.coordinates[1]}`).join('|'),
    [places],
  )

  useEffect(() => {
    const map = mapRef.current
    if (!map) return

    let cancelled = false
    const syncMarkers = () => {
      if (cancelled || mapRef.current !== map) return

      markersRef.current.forEach(marker => marker.remove())
      markersRef.current.clear()

      places.forEach(place => {
        const visibleVisits = place.visits
        const visiblePeople = place.travelers.filter(person =>
          displayTravelerIds.length === 0 || displayTravelerIds.includes(person.id)
        )
        const participants = visiblePeople.length
          ? visiblePeople
          : [{ id: 'unknown', icon: '📍', name: 'Unassigned', color: '#64748b' }]

        const element = document.createElement('button')
        element.type = 'button'
        const isSelected = selectedVisit === place.id
        element.className = `rain-marker ${isSelected ? 'is-selected' : ''}`
        element.setAttribute('aria-label', `${place.place}, ${visibleVisits.length} ${visibleVisits.length === 1 ? 'visit' : 'visits'}`)
        element.setAttribute('aria-pressed', String(isSelected))

        const halo = document.createElement('span')
        halo.className = 'rain-marker-halo'
        const stack = document.createElement('span')
        stack.className = 'rain-marker-stack'
        participants.slice(0, 3).forEach(person => {
          const avatar = document.createElement('span')
          avatar.className = 'rain-marker-emoji'
          avatar.textContent = person.icon
          avatar.style.setProperty('--traveler-color', person.color)
          stack.append(avatar)
        })
        if (participants.length > 3) {
          const extra = document.createElement('span')
          extra.className = 'marker-extra'
          extra.textContent = `+${participants.length - 3}`
          stack.append(extra)
        }
        if (visibleVisits.length > 1) {
          const count = document.createElement('span')
          count.className = 'marker-visit-count'
          count.textContent = String(visibleVisits.length)
          stack.append(count)
        }
        element.append(halo, stack)
        element.addEventListener('click', () => onSelectRef.current(place.id))

        const popupContent = document.createElement('div')
        popupContent.className = 'map-popup'
        const count = document.createElement('span')
        count.className = 'popup-date'
        count.textContent = `${visibleVisits.length} ${visibleVisits.length === 1 ? 'VISIT' : 'VISITS'}`
        const title = document.createElement('strong')
        title.textContent = place.place
        const location = document.createElement('small')
        location.textContent = [place.city, place.country].filter(Boolean).join(' · ')
        const dates = document.createElement('small')
        dates.textContent = visibleVisits.map(visit => visit.dateLabel).join(' · ')
        popupContent.append(count, title, location, dates)

        const popup = new maplibregl.Popup({
          offset: 24,
          closeButton: false,
          closeOnClick: false,
          className: 'journey-popup',
        }).setDOMContent(popupContent)
        const marker = new maplibregl.Marker({ element, anchor: 'bottom' })
          .setLngLat(place.coordinates)
          .setPopup(popup)
          .addTo(map)
        // Keep the active marker above nearby markers so its selection ring
        // and traveler chips remain visible when locations are close together.
        const markerElement = marker.getElement()
        markerElement.style.zIndex = isSelected ? '5' : '1'
        markersRef.current.set(place.id, marker)
      })
    }

    if (map.isStyleLoaded()) syncMarkers()
    else map.once('load', syncMarkers)

    return () => {
      cancelled = true
      map.off('load', syncMarkers)
    }
  }, [places, displayTravelerIds, selectedVisit, theme])

  // Frame the selected place with genuinely nearby destinations. A tighter
  // radius prevents southern coastal locations from being grouped into one
  // oversized regional view, while still keeping neighboring cities visible.
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selectedVisit) return
    const selected = places.find(item => item.id === selectedVisit)
    if (!selected) return

    const toRad = (value: number) => value * Math.PI / 180
    const distanceKm = (a: [number, number], b: [number, number]) => {
      const [lon1, lat1] = a
      const [lon2, lat2] = b
      const dLat = toRad(lat2 - lat1)
      const dLon = toRad(lon2 - lon1)
      const h = Math.sin(dLat / 2) ** 2
        + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
      return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h))
    }

    // Include close-by pins within a practical neighboring-city radius.
    // 140 km keeps Da Nang/Hue and nearby southern destinations in context
    // without zooming out across most of southern Vietnam.
    const nearby = places.filter(place =>
      distanceKm(selected.coordinates, place.coordinates) <= 140
    )
    const bounds = new maplibregl.LngLatBounds()
    nearby.forEach(place => bounds.extend(place.coordinates))
    if (nearby.length === 1) {
      map.stop()
      map.flyTo({
        center: selected.coordinates,
        zoom: 7.1,
        duration: 850,
        essential: true,
      })
      return
    }

    const mobile = map.getContainer().clientWidth < 700
    const width = map.getContainer().clientWidth
    const height = map.getContainer().clientHeight
    const horizontal = Math.max(28, Math.round(width * (mobile ? 0.12 : 0.16)))
    const vertical = Math.max(72, Math.round(height * 0.16))
    map.stop()
    map.fitBounds(bounds, {
      padding: { top: vertical, bottom: vertical, left: horizontal, right: horizontal },
      maxZoom: mobile ? 7.4 : 7.8,
      minZoom: 5.2,
      duration: 900,
      essential: true,
    })
  }, [selectedVisit, places])

  useEffect(() => {
    const map = mapRef.current
    if (!map || !coordinateSignature) return

    let cancelled = false
    const fitPlaces = () => {
      if (cancelled || mapRef.current !== map) return
      // Resize first so fitBounds calculates against the current viewport.
      map.resize()
      if (places.length > 1) {
        const bounds = new maplibregl.LngLatBounds()
        places.forEach(place => bounds.extend(place.coordinates))
        map.fitBounds(bounds, {
          padding: { top: 100, bottom: 100, left: 90, right: 90 },
          maxZoom: 6.2,
          duration: 700,
        })
      } else if (places.length === 1) {
        map.flyTo({ center: places[0].coordinates, zoom: 7, duration: 700 })
      }
    }

    if (map.isStyleLoaded()) fitPlaces()
    else map.once('load', fitPlaces)

    return () => {
      cancelled = true
      map.off('load', fitPlaces)
    }
  }, [coordinateSignature, theme])

  return <div className="map-canvas" ref={containerRef} />
}
