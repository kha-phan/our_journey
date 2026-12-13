import { useMemo, useState } from 'react'
import { CloudRain, Compass, MapPin, Moon, Sun, Users, ChevronRight, CalendarDays, Globe2, Heart, Menu, X } from 'lucide-react'
import MapView from './components/MapView'
import { travelers, trips, visits } from './data/trips'

type Filter = 'all' | 'rainee' | 'together'

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [filter, setFilter] = useState<Filter>('all')
  const [selectedVisit, setSelectedVisit] = useState<string | null>(null)
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)

  const visibleVisits = useMemo(() => visits.filter((visit) => {
    if (filter === 'rainee') return visit.travelerIds.includes('rainee')
    if (filter === 'together') return visit.travelerIds.length > 1
    return true
  }), [filter])

  const selected = visits.find((visit) => visit.id === selectedVisit)
  const totalCountries = new Set(visibleVisits.map((visit) => visit.country)).size

  return (
    <main className={`app-shell ${theme}`}>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Our Journey home">
          <span className="brand-mark"><CloudRain size={20} strokeWidth={2.1} /></span>
          <span><strong>our journey</strong><small>a map of memories</small></span>
        </a>
        <div className="topbar-center"><span className="live-dot" /> OUR LITTLE ATLAS <span className="topbar-year">· 2026</span></div>
        <div className="topbar-actions">
          <button className="icon-button theme-toggle" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label="Toggle color theme">
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
          <button className="icon-button mobile-menu-button" onClick={() => setMobilePanelOpen(!mobilePanelOpen)} aria-label="Toggle trip list">
            {mobilePanelOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="avatar-stack"><span className="avatar rainee-avatar">🌧️</span><span className="avatar add-avatar">+</span></div>
        </div>
      </header>

      <section className="workspace" id="home">
        <aside className={`sidebar ${mobilePanelOpen ? 'sidebar-open' : ''}`}>
          <div className="intro-block">
            <div className="eyebrow"><span className="eyebrow-line" /> THE PLACES WE KEEP</div>
            <h1>Everywhere<br /><em>leaves a little</em><br />something.</h1>
            <p className="intro-copy">A collection of places, little escapes, and memories along the way.</p>
          </div>

          <div className="filter-section">
            <div className="section-heading"><span>TRAVELERS</span><Users size={14} /></div>
            <div className="traveler-filters">
              <button className={`traveler-chip ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>
                <span className="chip-avatar all-avatar"><Globe2 size={13} /></span> Everyone
              </button>
              {travelers.map((traveler) => (
                <button key={traveler.id} className={`traveler-chip ${filter === traveler.id ? 'active' : ''}`} onClick={() => setFilter(traveler.id as Filter)}>
                  <span className="chip-avatar rain-avatar">🌧️</span> {traveler.name}
                </button>
              ))}
              <button className={`traveler-chip together-chip ${filter === 'together' ? 'active' : ''}`} onClick={() => setFilter('together')}>
                <span className="chip-avatar together-avatar"><Heart size={12} fill="currentColor" /></span> Together
              </button>
            </div>
          </div>

          <div className="stats-row">
            <div><strong>{visibleVisits.length.toString().padStart(2, '0')}</strong><span>PLACES</span></div>
            <div><strong>{totalCountries.toString().padStart(2, '0')}</strong><span>COUNTRIES</span></div>
            <div><strong>{filter === 'together' ? new Set(visibleVisits.map(v => v.tripId)).size : trips.length.toString().padStart(2, '0')}</strong><span>JOURNEYS</span></div>
          </div>

          <div className="journeys-section">
            <div className="section-heading"><span>THE JOURNEYS</span><span className="year-label">2026</span></div>
            {filter === 'together' && visibleVisits.length === 0 ? (
              <div className="empty-state"><span className="empty-icon">♡</span><strong>More memories to come</strong><p>Shared places will appear here when a visit is marked as a trip together.</p></div>
            ) : (
              trips.filter((trip) => filter !== 'together' || trip.visitIds.some(id => visibleVisits.some(v => v.id === id))).map((trip, index) => {
                const tripVisits = trip.visitIds.map(id => visits.find(v => v.id === id)!).filter(Boolean).filter(v => visibleVisits.some(item => item.id === v.id))
                return (
                  <button key={trip.id} className={`journey-card ${tripVisits.some(v => v.id === selectedVisit) ? 'journey-selected' : ''}`} onClick={() => { setSelectedVisit(tripVisits[0]?.id ?? null); setMobilePanelOpen(false) }}>
                    <span className="journey-index">0{index + 1}</span>
                    <span className="journey-content">
                      <span className="journey-date"><CalendarDays size={12} /> {trip.dateLabel}</span>
                      <strong>{trip.title}</strong>
                      <span className="journey-summary">{trip.summary}</span>
                      <span className="journey-places">{tripVisits.map(v => v.city).join(' · ')}</span>
                    </span>
                    <ChevronRight className="journey-arrow" size={16} />
                  </button>
                )
              })
            )}
          </div>

          <div className="sidebar-footer">
            <span className="footer-weather">☁︎</span>
            <span>Made of places &amp; shared moments.</span>
            <span className="footer-year">EST. 2026</span>
          </div>
        </aside>

        <section className="map-stage" aria-label="Travel map">
          <div className="map-topline">
            <div className="map-location-label"><Compass size={14} /><span>THE WORLD, THROUGH OUR EYES</span></div>
            <div className="map-counter"><span className="counter-dot" /> {visibleVisits.length} {visibleVisits.length === 1 ? 'PLACE' : 'PLACES'} MARKED</div>
          </div>
          <MapView visits={visibleVisits} theme={theme} selectedVisit={selectedVisit} onSelect={setSelectedVisit} />
          <div className="map-caption"><span>15° N — 108° E</span><span>VIETNAM &amp; BEYOND</span></div>
          {selected && (
            <div className="selected-place-card">
              <button className="close-card" onClick={() => setSelectedVisit(null)} aria-label="Close selected place"><X size={15} /></button>
              <div className="selected-card-icon">🌧️</div>
              <div><span className="selected-card-date">{selected.dateLabel}</span><strong>{selected.place}</strong><span className="selected-card-country">{selected.country} · {selected.city}</span></div>
            </div>
          )}
          <div className="map-legend"><span><i className="legend-rain">🌧️</i> Rainee</span><span><i className="legend-shared"><Heart size={10} fill="currentColor" /></i> Together</span></div>
          <div className="map-credit">MAP DATA © OPENSTREETMAP · CARTO</div>
        </section>
      </section>
    </main>
  )
}
