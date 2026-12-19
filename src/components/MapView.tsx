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
type MarkerData = Pick<Props, 'places' | 'displayTravelerIds' | 'selectedVisit'>
type ScreenPoint = { place: PlaceGroup; x: number; y: number }

const styles = {
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
}
const COLLISION_RADIUS = 54

function screenGroups(map: MapLibreMap, places: PlaceGroup[], selectedId: string | null) {
  const points: ScreenPoint[] = places.map(place => {
    const point = map.project(place.coordinates)
    return { place, x: point.x, y: point.y }
  })
  const selected = points.filter(point => point.place.id === selectedId)
  const remaining = points.filter(point => point.place.id !== selectedId)
  const groups: ScreenPoint[][] = []

  // Cluster by rendered pixel distance, not geographic distance. This prevents
  // marker overlap at every zoom and viewport size. The selected place is
  // always kept separate from its nearby cluster.
  for (const point of remaining) {
    const group = groups.find(candidate => candidate.some(member =>
      Math.hypot(member.x - point.x, member.y - point.y) < COLLISION_RADIUS
    ))
    if (group) group.push(point)
    else groups.push([point])
  }
  return [...selected.map(point => [point]), ...groups]
}

export default function MapView({ places, displayTravelerIds, theme, selectedVisit, onSelect }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MapLibreMap | null>(null)
  const markersRef = useRef<Map<string, Marker>>(new Map())
  const onSelectRef = useRef(onSelect)
  const dataRef = useRef<MarkerData>({ places, displayTravelerIds, selectedVisit })
  onSelectRef.current = onSelect
  dataRef.current = { places, displayTravelerIds, selectedVisit }

  const coordinateSignature = useMemo(
    () => places.map(place => `${place.id}:${place.coordinates[0]},${place.coordinates[1]}`).join('|'),
    [places],
  )

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const map = new maplibregl.Map({
      container, style: styles[theme], center: [108.2, 14.2], zoom: 5.2,
      minZoom: 2, maxZoom: 16, attributionControl: false, cooperativeGestures: true,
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

    function renderMarkers() {
      if (mapRef.current !== map || !map.isStyleLoaded()) return
      markersRef.current.forEach(marker => marker.remove())
      markersRef.current.clear()

      const { places: currentPlaces, displayTravelerIds: travelerIds, selectedVisit: selectedId } = dataRef.current
      const groups = screenGroups(map, currentPlaces, selectedId)
      groups.forEach(group => {
        const isCluster = group.length > 1
        const place = group[0].place
        const center = isCluster
          ? map.unproject([
              group.reduce((sum, point) => sum + point.x, 0) / group.length,
              group.reduce((sum, point) => sum + point.y, 0) / group.length,
            ]).toArray() as [number, number]
          : place.coordinates

        const element = document.createElement('button')
        element.type = 'button'
        element.className = `rain-marker ${isCluster ? 'rain-marker-cluster' : ''} ${place.id === selectedId ? 'is-selected' : ''}`
        let popup: maplibregl.Popup | undefined

        if (isCluster) {
          element.setAttribute('aria-label', `${group.length} nearby places. Zoom in to explore.`)
          element.setAttribute('aria-expanded', 'false')
          const count = document.createElement('span')
          count.className = 'rain-marker-cluster-count'
          count.textContent = String(group.length)
          element.append(count)
          element.addEventListener('click', () => {
            const allSamePoint = group.every(point =>
              Math.hypot(point.x - group[0].x, point.y - group[0].y) < 1
            )
            map.easeTo({
              center,
              zoom: Math.min(15.5, Math.max(map.getZoom() + 2.4, allSamePoint ? 14 : 7.5)),
              duration: 650,
              essential: true,
            })
          })
        } else {
          const visibleVisits = place.visits
          const visiblePeople = place.travelers.filter(person =>
            travelerIds.length === 0 || travelerIds.includes(person.id)
          )
          const participants = visiblePeople.length
            ? visiblePeople
            : [{ id: 'unknown', icon: '📍', name: 'Unassigned', color: '#64748b' }]
          element.setAttribute('aria-label', `${place.place}, ${visibleVisits.length} ${visibleVisits.length === 1 ? 'visit' : 'visits'}`)
          element.setAttribute('aria-pressed', String(place.id === selectedId))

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
            const visitCount = document.createElement('span')
            visitCount.className = 'marker-visit-count'
            visitCount.textContent = String(visibleVisits.length)
            stack.append(visitCount)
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
          popup = new maplibregl.Popup({
            offset: 24, closeButton: false, closeOnClick: false, className: 'journey-popup',
          }).setDOMContent(popupContent)
        }

        const marker = new maplibregl.Marker({ element, anchor: 'center' }).setLngLat(center)
        if (popup) marker.setPopup(popup)
        marker.addTo(map)
        marker.getElement().style.zIndex = place.id === selectedId ? '10' : isCluster ? '4' : '2'
        markersRef.current.set(isCluster ? `cluster:${group.map(point => point.place.id).join(',')}` : place.id, marker)
      })
    }

    map.on('moveend', renderMarkers)
    map.once('load', () => { resizeMap(); renderMarkers() })

    return () => {
      observer.disconnect()
      cancelAnimationFrame(resizeFrame)
      map.off('moveend', renderMarkers)
      markersRef.current.forEach(marker => marker.remove())
      markersRef.current.clear()
      map.remove()
      mapRef.current = null
    }
  }, [theme])

  // Update marker contents without recreating the map when filters/data change.
  useEffect(() => {
    const map = mapRef.current
    if (map?.isStyleLoaded()) {
      map.resize()
      map.fire('moveend')
    }
  }, [places, displayTravelerIds, selectedVisit, coordinateSignature])

  // One camera transition owns selection focus. Clusters expand as the user
  // zooms, while the selected marker stays isolated and visually prominent.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const selected = selectedVisit ? places.find(place => place.id === selectedVisit) : undefined
    if (selected) {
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
      const nearestKm = places
        .filter(place => place.id !== selected.id)
        .reduce((nearest, place) => Math.min(nearest, distanceKm(selected.coordinates, place.coordinates)), Infinity)
      const targetZoom = nearestKm <= 5 ? 10.4 : nearestKm <= 20 ? 9.3 : nearestKm <= 60 ? 8.2 : 7.5
      map.stop()
      map.flyTo({ center: selected.coordinates, zoom: targetZoom, duration: 750, essential: true })
      return
    }
    if (!coordinateSignature) return
    const fitPlaces = () => {
      map.resize()
      if (places.length > 1) {
        const bounds = new maplibregl.LngLatBounds()
        places.forEach(place => bounds.extend(place.coordinates))
        map.fitBounds(bounds, {
          padding: { top: 110, bottom: 110, left: 90, right: 90 },
          maxZoom: 5.8,
          duration: 700,
        })
      } else if (places.length === 1) {
        map.flyTo({ center: places[0].coordinates, zoom: 7, duration: 650 })
      }
    }
    if (map.isStyleLoaded()) fitPlaces()
    else map.once('load', fitPlaces)
    return () => { map.off('load', fitPlaces) }
  }, [coordinateSignature, theme, selectedVisit])

  return <div className="map-canvas" ref={containerRef} />
}
