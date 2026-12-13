import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, MapPin } from 'lucide-react'
export type PlaceSuggestion = { name: string; city: string; country: string; latitude: number; longitude: number }
type PhotonFeature = { geometry?: { coordinates?: [number, number] }; properties: { name?: string; city?: string; town?: string; village?: string; county?: string; state?: string; country?: string; street?: string } }
type Props = { value: string; selectedCoordinates: [number, number] | null; onSelect: (place: PlaceSuggestion) => void; onClear: (query: string) => void }
export default function PlaceSearch({ value, selectedCoordinates, onSelect, onClear }: Props) {
 const [query,setQuery]=useState(value),[results,setResults]=useState<PhotonFeature[]>([]),[loading,setLoading]=useState(false),[open,setOpen]=useState(false),[error,setError]=useState('')
 const requestId=useRef(0),hasSelectedLocation=selectedCoordinates!==null
 useEffect(()=>{setQuery(value)},[value])
 useEffect(()=>{
  const term=query.trim()
  if(term.length<3||(hasSelectedLocation&&term===value)){setResults([]);setOpen(false);return}
  const id=++requestId.current
  const timer=window.setTimeout(async()=>{
   setLoading(true);setError('')
   try{
    const response=await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(term)}&limit=6&lang=en`)
    if(!response.ok)throw new Error('Place search is temporarily unavailable.')
    const data=await response.json() as {features?:PhotonFeature[]}
    if(id===requestId.current){setResults(data.features||[]);setOpen(true)}
   }catch(err){if(id===requestId.current)setError(err instanceof Error?err.message:'Could not search for this place.')}
   finally{if(id===requestId.current)setLoading(false)}
  },350)
  return ()=>window.clearTimeout(timer)
 },[query,hasSelectedLocation,value])
 function choose(feature:PhotonFeature){
  const p=feature.properties,coordinates=feature.geometry?.coordinates
  if(!coordinates||coordinates.length!==2)return
  const name=p.name||p.street||p.city||p.town||p.village||''
  // Keep administrative labels tied to the exact geocoded feature. For a
  // province-level result Photon may expose only "state"; use it as the
  // geographic label rather than allowing a free-text city to contradict it.
  const city=p.city||p.town||p.village||p.county||p.state||''
  const [longitude,latitude]=coordinates
  onSelect({name,city,country:p.country||'',latitude,longitude});setQuery(name);setResults([]);setOpen(false);setError('')
 }
 return <div className="place-search">
  <label>Search location<input value={query} onChange={event=>{setQuery(event.target.value);onClear(event.target.value)}} onFocus={()=>{if(results.length)setOpen(true)}} placeholder="Type a place, city or landmark…" autoComplete="off" required /></label>
  <div className="place-search-status">{loading&&<span><LoaderCircle size={13} className="spin"/> Searching…</span>}{!loading&&hasSelectedLocation&&<span className="place-selected"><MapPin size={13}/> Map position selected · coordinates saved</span>}{error&&<span className="form-error">{error}</span>}</div>
  {open&&results.length>0&&<div className="place-results" role="listbox">{results.map((feature,index)=>{const p=feature.properties,name=p.name||p.street||p.city||p.town||p.village||'Unnamed place',details=[p.city||p.town||p.village||p.county||p.state,p.country].filter(Boolean).join(', ');return <button type="button" role="option" key={index} onClick={()=>choose(feature)}><MapPin size={14}/><span><strong>{name}</strong><small>{details||p.street||'Place'}</small></span></button>})}</div>}
  {open&&!loading&&!error&&results.length===0&&<div className="place-results place-no-results">No matches. Try another search.</div>}
 </div>
}
