import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  CloudRain, Compass, Moon, Sun, Users, ChevronRight, CalendarDays,
  Globe2, Menu, X, Pencil, Plus, Lock, LogOut, Save, Trash2,
  MapPin, LoaderCircle, UserPlus,
} from 'lucide-react'
import MapView from './components/MapView'
import PlaceSearch, { type PlaceSuggestion } from './components/PlaceSearch'
import { editRequest, loadTravelData } from './lib/api'
import type { Traveler, Visit } from './types'
import { groupVisits } from './lib/groupVisits'

type JourneyForm = {
  place: string
  city: string
  country: string
  latitude: string
  longitude: string
  startDate: string
  endDate: string
  status: 'planned' | 'visited'
  note: string
  participantIds: string[]
}

const emptyJourney = (): JourneyForm => ({
  place: '', city: '', country: '', latitude: '', longitude: '',
  startDate: '', endDate: '', status: 'visited', note: '', participantIds: [],
})

const iconChoices = ['☁️', '🍃', '🌿', '🌸', '🐚', '🏔️', '🌊', '🦋', '⭐', '🧭', '🌻', '🐾']

function monthToDate(value: string, end = false): string | null {
  if (!value) return null
  const [year, month] = value.split('-').map(Number)
  if (!year || !month) return null
  if (!end) return `${value}-01`
  const lastDay = new Date(year, month, 0).getDate()
  return `${value}-${String(lastDay).padStart(2, '0')}`
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark')
  const [selectedTravelerIds, setSelectedTravelerIds] = useState<string[]>([])
  const [yearFilter, setYearFilter] = useState('all')
  const [countryFilter, setCountryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [selectedVisit, setSelectedVisit] = useState<string | null>(null)
  const selectedItemRef = useRef<HTMLDivElement | null>(null)
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [travelers, setTravelers] = useState<Traveler[]>([])
  const [visits, setVisits] = useState<Visit[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editCode, setEditCode] = useState('')
  const [codeInput, setCodeInput] = useState('')
  const [editorError, setEditorError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<JourneyForm>(emptyJourney())
  const [travelerName, setTravelerName] = useState('')
  const [travelerIcon, setTravelerIcon] = useState('🍃')
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(true)
    setLoadError('')
    try {
      const data = await loadTravelData()
      setTravelers(data.travelers)
      setVisits(data.visits)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load travel data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void refresh() }, [])

  const availableYears = useMemo(
    () => [...new Set(visits.map(visit => visit.startDate?.slice(0, 4)).filter((year): year is string => Boolean(year)))].sort((a, b) => b.localeCompare(a)),
    [visits],
  )
  const availableCountries = useMemo(
    () => [...new Set(visits.map(visit => visit.country.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)),
    [visits],
  )
  const visibleVisits = useMemo(() => visits.filter((visit) => {
    // Multiple selected travelers use AND logic: every selected traveler
    // must have participated in this specific visit. No selection means Everyone.
    const travelerMatch = selectedTravelerIds.length === 0
      || selectedTravelerIds.every(id => visit.travelers.some(traveler => traveler.id === id))
    const yearMatch = yearFilter === 'all' || visit.startDate.slice(0, 4) === yearFilter
    const countryMatch = countryFilter === 'all' || visit.country.trim() === countryFilter
    const statusMatch = statusFilter === 'all' || visit.status === statusFilter
    return travelerMatch && yearMatch && countryMatch && statusMatch
  }), [selectedTravelerIds, yearFilter, countryFilter, statusFilter, visits])

    function toggleTraveler(travelerId: string) {
    setSelectedTravelerIds(current => current.includes(travelerId)
      ? current.filter(id => id !== travelerId)
      : [...current, travelerId])
    setSelectedVisit(null)
  }

  // selectedVisit stores a grouped place ID (not an individual visit ID).
  // Keep the selection while that place still exists in the filtered groups.
  const visiblePlaces = useMemo(() => groupVisits(visibleVisits), [visibleVisits])

  useEffect(() => {
    if (selectedVisit && !visiblePlaces.some(place => place.id === selectedVisit)) {
      setSelectedVisit(null)
    }
  }, [selectedVisit, visiblePlaces])

  const selected = visiblePlaces.find((place) => place.id === selectedVisit)
  useEffect(() => { selectedItemRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }, [selectedVisit])
  const totalCountries = new Set(visiblePlaces.map((place) => place.country).filter(Boolean)).size

  function openEditor() {
    // The header action always starts a fresh place; editing an existing visit
    // is only entered through its own Edit action in the place history.
    startNewJourney()
    setEditorError('')
    setNotice('')
    setEditorOpen(true)
  }

  async function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setEditorError('')
    try {
      await editRequest(codeInput, { action: 'verify' })
      setEditCode(codeInput)
      setCodeInput('')
      setNotice('Editing access unlocked for this browser session.')
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Could not verify the editing code.')
    } finally {
      setSaving(false)
    }
  }

  function startNewJourney() {
    setEditingId(null)
    setForm(emptyJourney())
    setEditorError('')
  }

  function startEditJourney(visit: Visit) {
    setEditingId(visit.id)
    setForm({
      place: visit.place,
      city: visit.city,
      country: visit.country,
      latitude: String(visit.coordinates[1]),
      longitude: String(visit.coordinates[0]),
      startDate: visit.startDate,
      endDate: visit.endDate || '',
      status: visit.status,
      note: visit.note || '',
      participantIds: [...visit.travelerIds],
    })
    setEditorOpen(true)
    setEditorError('')
  }

  async function saveJourney(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editCode) return
    if (!form.place.trim() || form.latitude === '' || form.longitude === '') {
      setEditorError('Search for a place and choose one of the suggested locations before saving.')
      return
    }
    setSaving(true)
    setEditorError('')
    try {
      await editRequest(editCode, {
        action: 'save_journey',
        ...(editingId ? { id: editingId } : {}),
        place_name: form.place.trim(),
        city: form.city.trim(),
        country: form.country.trim(),
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        start_date: monthToDate(form.startDate),
        end_date: monthToDate(form.endDate, true),
        date_precision: form.startDate ? 'month' : 'unknown',
        status: form.status,
        note: form.note.trim(),
        participant_ids: form.participantIds,
      })
      await refresh()
      setNotice(editingId ? 'Place updated.' : 'Place added to the map.')
      startNewJourney()
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Could not save this place.')
    } finally {
      setSaving(false)
    }
  }

  async function addTraveler(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editCode || !travelerName.trim()) return
    setSaving(true)
    setEditorError('')
    try {
      const slugBase = travelerName.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      await editRequest(editCode, {
        action: 'save_traveler',
        name: travelerName.trim(),
        icon: travelerIcon,
        color: '#64748b',
        slug: `${slugBase || 'traveler'}-${Date.now().toString(36)}`,
      })
      setTravelerName('')
      await refresh()
      setNotice('Traveler added.')
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Could not add this traveler.')
    } finally {
      setSaving(false)
    }
  }

  async function deleteJourney(visit: Visit) {
    if (!editCode || !window.confirm(`Remove ${visit.place} from the map?`)) return
    setSaving(true)
    setEditorError('')
    try {
      await editRequest(editCode, { action: 'delete_journey', id: visit.id })
      if (selectedVisit === visit.id) setSelectedVisit(null)
      await refresh()
      setNotice('Place removed from the map.')
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Could not remove this place.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className={`app-shell ${theme}`}>
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Our Journey home">
          <span className="brand-mark"><CloudRain size={20} strokeWidth={2.1} /></span>
          <span><strong>our journey</strong><small>a map of memories</small></span>
        </a>
        
        <div className="topbar-actions">
          <button className="icon-button header-action-button" onClick={openEditor} aria-label="Edit map" title="Edit map"><Pencil size={17} /></button>
          <button className="icon-button header-action-button theme-toggle" onClick={() => setTheme(current => current === 'light' ? 'dark' : 'light')} aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'}>{theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}</button>
          <button className="icon-button mobile-menu-button" onClick={() => setMobilePanelOpen(!mobilePanelOpen)} aria-label={mobilePanelOpen ? 'Close place list' : 'Open place list'} title={mobilePanelOpen ? 'Close place list' : 'Open place list'}>{mobilePanelOpen ? <X size={19} /> : <Menu size={19} />}</button>
        </div>
      </header>

      <section className="workspace" id="home">
        <aside className={`sidebar ${mobilePanelOpen ? 'sidebar-open' : ''}`}>
          <div className="intro-block">
            <h1>Places<br /><em>we've been.</em></h1>
            <p className="intro-copy">A shared map of places and trips.</p>
          </div>

          <div className="filter-section">
            <div className="section-heading"><span>TRAVELERS</span><Users size={14} /></div>
            <div className="traveler-filters">
              <button className={`traveler-chip ${selectedTravelerIds.length === 0 ? 'active' : ''}`} onClick={() => { setSelectedTravelerIds([]); setSelectedVisit(null) }} aria-pressed={selectedTravelerIds.length === 0}>
                <span className="chip-avatar all-avatar"><Globe2 size={13} /></span> Everyone
              </button>
              {travelers.map((traveler) => (
                <button
                  key={traveler.id}
                  className={`traveler-chip ${selectedTravelerIds.includes(traveler.id) ? 'active' : ''}`}
                  onClick={() => toggleTraveler(traveler.id)}
                  aria-pressed={selectedTravelerIds.includes(traveler.id)}
                >
                  <span className="chip-avatar" style={{ background: `${traveler.color}22` }}>{traveler.icon}</span> {traveler.name}
                </button>
              ))}
            </div>
          </div>

          <div className="place-filters">
            <div className="section-heading"><span>FILTER PLACES</span></div>
            <label>Year<select value={yearFilter} onChange={event => { setYearFilter(event.target.value); setSelectedVisit(null) }}><option value="all">All years</option>{availableYears.map(year => <option key={year} value={year}>{year}</option>)}</select></label>
            <label>Country<select value={countryFilter} onChange={event => { setCountryFilter(event.target.value); setSelectedVisit(null) }}><option value="all">All countries</option>{availableCountries.map(country => <option key={country} value={country}>{country}</option>)}</select></label>
            <label>Status<select value={statusFilter} onChange={event => { setStatusFilter(event.target.value); setSelectedVisit(null) }}><option value="all">All places</option><option value="visited">Visited</option><option value="planned">Planned</option></select></label>
            {(yearFilter !== 'all' || countryFilter !== 'all' || statusFilter !== 'all') && <button className="clear-filters" onClick={() => { setYearFilter('all'); setCountryFilter('all'); setStatusFilter('all'); setSelectedVisit(null) }}>Clear filters</button>}
          </div>

          <div className="stats-row">
            <div><strong>{visiblePlaces.length.toString().padStart(2, '0')}</strong><span>PLACES</span></div>
            <div><strong>{totalCountries.toString().padStart(2, '0')}</strong><span>COUNTRIES</span></div>
            <div><strong>{visiblePlaces.filter(place => place.visits.some(v => v.status === 'visited')).length.toString().padStart(2, '0')}</strong><span>VISITED</span></div>
          </div>

          <div className="journeys-section">
            <div className="section-heading"><span>PLACES ({visiblePlaces.length})</span></div>
            {loading ? <div className="empty-state"><LoaderCircle className="spin" size={20} /><p>Loading our memories…</p></div> : null}
            {loadError ? <div className="empty-state error-state"><strong>Map data unavailable</strong><p>{loadError}</p><button className="text-action" onClick={() => void refresh()}>Try again</button></div> : null}
            {!loading && !loadError && visiblePlaces.length === 0 ? (
              <div className="empty-state"><span className="empty-icon">♡</span><strong>No places found</strong><p>Try another filter or add a place.</p></div>
            ) : null}
            {visiblePlaces.map((place, index) => {
              const latest = place.visits[0]
              const people = place.travelers.filter(person => selectedTravelerIds.length === 0 || selectedTravelerIds.includes(person.id))
              return (
                <div className="journey-item" key={place.id} ref={selected?.id === place.id ? selectedItemRef : undefined}>
                  <button className={`journey-card ${place.id === selectedVisit ? 'journey-selected' : ''}`} onClick={() => { setSelectedVisit(current => current === place.id ? null : place.id) }}>
                    <span className="journey-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="journey-content">
                      <span className="journey-date"><CalendarDays size={12} /> {place.visits.length} {place.visits.length === 1 ? 'VISIT' : 'VISITS'} · LAST {latest.dateLabel}</span>
                      <strong>{place.place}</strong>
                      <span className="journey-summary">{[place.city, place.country].filter(Boolean).join(' · ')}</span>
                      <span className="journey-places">{people.map(t => `${t.icon} ${t.name}`).join(' · ') || 'No traveler selected'}</span>
                    </span>
                    <ChevronRight className="journey-arrow" size={16} />
                  </button>
                  {selected?.id === place.id && (
                  <div className="selected-place-card selected-place-history">
                    <button className="close-card" onClick={() => setSelectedVisit(null)} aria-label="Close selected place"><X size={15} /></button>
                    <div className="selected-card-heading">
                      <div className="selected-card-icon">{selected.travelers.filter(t => selectedTravelerIds.length === 0 || selectedTravelerIds.includes(t.id)).map(t => t.icon).join('') || '📍'}</div>
                      <div><span className="selected-card-date">{selected.visits.length} {selected.visits.length === 1 ? 'VISIT' : 'VISITS'}</span><strong>{selected.place}</strong><span className="selected-card-country">{[selected.city, selected.country].filter(Boolean).join(' · ')}</span></div>
                    </div>
                    <div className="visit-history">
                      {selected.visits.map(visit => (
                        <div className="visit-history-row" key={visit.id}>
                          <div className="visit-history-info">
                            <span className="selected-card-date">{visit.dateLabel}{visit.status === 'planned' ? ' · PLANNED' : ''}</span>
                            <span>{visit.travelers.map(t => `${t.icon} ${t.name}`).join(' · ') || 'No traveler selected'}</span>
                            {visit.note && <small>{visit.note}</small>}
                          </div>
                          {editCode && <div className="visit-history-actions">
                            <button onClick={() => startEditJourney(visit)} aria-label={`Edit visit ${visit.dateLabel}`} title="Edit visit"><Pencil size={13} /></button>
                            <button onClick={() => void deleteJourney(visit)} aria-label={`Delete visit ${visit.dateLabel}`} title="Delete visit" disabled={saving}><Trash2 size={13} /></button>
                          </div>}
                        </div>
                      ))}
                    </div>
                    {editCode && <button className="add-another-visit" onClick={() => { startNewJourney(); setForm(current => ({ ...current, place: selected.place, city: selected.city, country: selected.country, latitude: String(selected.coordinates[1]), longitude: String(selected.coordinates[0]) })); setEditorOpen(true) }}><Plus size={14} /> Add another visit</button>}
                  </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="sidebar-footer"><span>Shared between friends.</span></div>
        </aside>

        <section className="map-stage" aria-label="Travel map">
          <div className="map-topline">
            <div className="map-location-label"><Compass size={14} /><span>OUR PLACES</span></div>
            <div className="map-counter"><span className="counter-dot" /> {visiblePlaces.length} {visiblePlaces.length === 1 ? 'PLACE' : 'PLACES'} MARKED</div>
          </div>
          <MapView places={visiblePlaces} displayTravelerIds={selectedTravelerIds} theme={theme} selectedVisit={selectedVisit} onSelect={(placeId) => { setSelectedVisit(placeId); setMobilePanelOpen(true) }} />
          
          <div className="map-credit">MAP DATA © OPENSTREETMAP · CARTO</div>
        </section>
      </section>

      {editorOpen && (
        <div className="editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditorOpen(false) }}>
          <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
            <div className="editor-header">
              <div><span className="editor-kicker">OUR JOURNEY</span><h2 id="editor-title">{editCode ? 'Manage your map' : 'Unlock editing'}</h2></div>
              <button className="icon-button" onClick={() => setEditorOpen(false)} aria-label="Close editor"><X size={17} /></button>
            </div>
            {!editCode ? (
              <form className="editor-form" onSubmit={verifyCode}>
                <p className="editor-help">Enter the shared editing code to add or update places. Access stays in memory only until this page is refreshed or closed.</p>
                <label>Shared editing code<input type="password" autoComplete="off" minLength={12} value={codeInput} onChange={event => setCodeInput(event.target.value)} placeholder="Enter your shared code" required /></label>
                {editorError && <p className="form-error">{editorError}</p>}
                <button className="primary-action" disabled={saving || codeInput.length < 12}><Lock size={15} /> {saving ? 'Checking…' : 'Unlock editing'}</button>
              </form>
            ) : (
              <div className="editor-body">
                <div className="editor-session"><span><span className="live-dot" /> Editing enabled for this page session</span><button onClick={() => { setEditCode(''); setEditingId(null); setForm(emptyJourney()); setNotice('Editing session ended.') }}><LogOut size={13} /> Lock</button></div>
                {notice && <p className="form-notice">{notice}</p>}
                <form className="editor-form" onSubmit={saveJourney}>
                  <div className="editor-section-title"><MapPin size={15} /> {editingId ? 'Edit a place' : 'Add a place'}</div>
                  <div className="form-grid">
                    <div className="span-2"><PlaceSearch value={form.place} selectedCoordinates={form.latitude !== '' && form.longitude !== '' ? [Number(form.longitude), Number(form.latitude)] : null} onSelect={(place: PlaceSuggestion) => setForm(current => ({ ...current, place: place.name, city: place.city, country: place.country, latitude: String(place.latitude), longitude: String(place.longitude) }))} onClear={(query: string) => setForm(current => ({ ...current, place: query, city: '', country: '', latitude: '', longitude: '' }))} /></div>
                    <label>City / province<input value={form.city} readOnly placeholder="Auto-filled from map selection" /></label>
                    <label>Country<input value={form.country} readOnly placeholder="Auto-filled from map selection" /></label>
                    <label>Start month<input type="month" value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /></label>
                    <label>End month<input type="month" min={form.startDate || undefined} value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} /></label>
                    <label className="span-2">Status<select value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'planned' | 'visited' })}><option value="visited">Already visited</option><option value="planned">Planned destination</option></select></label>
                    <label className="span-2">Note<textarea rows={2} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder="A little note about this place…" maxLength={1000} /></label>
                  </div>
                  <p className="field-hint">Choose a map suggestion to save its exact coordinates. City / province and country are taken from that same geographic result, so they cannot drift away from the marker. To move a marker, search and select the correct location again.</p>
                  <div className="editor-section-title"><Users size={15} /> Who went there?</div>
                  <div className="participant-picker">
                    {travelers.map(t => <label key={t.id} className="participant-option"><input type="checkbox" checked={form.participantIds.includes(t.id)} onChange={e => setForm({ ...form, participantIds: e.target.checked ? [...form.participantIds, t.id] : form.participantIds.filter(id => id !== t.id) })} /><span>{t.icon}</span>{t.name}</label>)}
                  </div>
                  {editorError && <p className="form-error">{editorError}</p>}
                  <div className="editor-actions">
                    {editingId && <button type="button" className="secondary-action" onClick={startNewJourney}>Cancel edit</button>}
                    <button type="submit" className="primary-action" disabled={saving}><Save size={15} /> {saving ? 'Saving…' : editingId ? 'Save changes' : 'Add to map'}</button>
                  </div>
                </form>
                <div className="editor-divider" />
                <form className="traveler-form" onSubmit={addTraveler}>
                  <div className="editor-section-title"><UserPlus size={15} /> Add a traveler</div>
                  <div className="traveler-add-row">
                    <select aria-label="Traveler icon" value={travelerIcon} onChange={e => setTravelerIcon(e.target.value)}>{iconChoices.map(icon => <option key={icon} value={icon}>{icon}</option>)}</select>
                    <input value={travelerName} onChange={e => setTravelerName(e.target.value)} placeholder="Their name" maxLength={60} required />
                    <button className="secondary-action" disabled={saving || !travelerName.trim()}><Plus size={14} /> Add</button>
                  </div>
                </form>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  )
}
