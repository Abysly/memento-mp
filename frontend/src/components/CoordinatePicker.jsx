import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents, useMap } from 'react-leaflet';
import { MapPin, Search, Navigation } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const DEFAULT_CENTER = [10.0889, 77.0595];
function MapClick({ onPick }) {
  useMapEvents({ click: (e) => onPick([e.latlng.lat, e.latlng.lng]) });
  return null;
}
function FlyTo({ point }) {
  const map = useMap();
  useEffect(() => { if (point) map.flyTo(point, 15); }, [map, point]);
  return null;
}

export default function CoordinatePicker({ latitude, longitude, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [lat, setLat] = useState(latitude ?? '');
  const [lng, setLng] = useState(longitude ?? '');
  const [point, setPoint] = useState(latitude != null && longitude != null ? [Number(latitude), Number(longitude)] : null);
  const [error, setError] = useState('');
  useEffect(() => {
    if (latitude != null && longitude != null) {
      const coords = [Number(latitude), Number(longitude)];
      setPoint(coords); setLat(String(latitude)); setLng(String(longitude));
    } else {
      setPoint(null); setLat(''); setLng('');
    }
  }, [latitude, longitude]);
  const select = (coords) => { setPoint(coords); setLat(coords[0].toFixed(6)); setLng(coords[1].toFixed(6)); onChange(coords[0], coords[1]); };
  const go = () => {
    if (!String(lat).trim() || !String(lng).trim()) { setError('Enter both latitude and longitude.'); return; }
    const a = Number(lat), b = Number(lng);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a < -90 || a > 90 || b < -180 || b > 180) { setError('Enter a latitude from -90 to 90 and longitude from -180 to 180.'); return; }
    setError(''); select([a, b]);
  };
  const search = async () => {
    if (!query.trim()) return;
    try {
      const resp = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`);
      const results = await resp.json();
      if (!results.length) { setError('Place not found. Try a nearby town or address.'); return; }
      select([Number(results[0].lat), Number(results[0].lon)]); setError('');
    } catch { setError('Place search is unavailable right now.'); }
  };
  return <>
    <button type="button" onClick={() => setOpen(true)} className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"><MapPin className="h-4 w-4" />{latitude != null ? 'Change map coordinates' : 'Choose on map'}</button>
    {latitude != null && <span className="ml-2 text-xs text-slate-500">{Number(latitude).toFixed(5)}, {Number(longitude).toFixed(5)} <button type="button" className="ml-1 text-rose-600" onClick={() => { onChange(null, null); setPoint(null); setLat(''); setLng(''); }}>Clear</button></span>}
    {open && <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}><div className="w-full max-w-2xl rounded-2xl bg-white p-4 shadow-xl">
      <div className="mb-3 flex items-center justify-between"><h3 className="font-bold text-slate-800">Choose a place</h3><button type="button" onClick={() => setOpen(false)} className="text-slate-500">Close</button></div>
      <div role="search" className="mb-3 flex gap-2"><input type="search" name="coordinate-place-search" autoComplete="new-password" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search(); } }} placeholder="Search a place or address" className="min-w-0 flex-1 rounded-lg border px-3 py-2 text-sm"/><button type="button" onClick={search} className="flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-2 text-sm text-white"><Search className="h-4 w-4"/>Search</button></div>
      <div className="mb-3 grid grid-cols-[1fr_1fr_auto] gap-2"><input value={lat} onChange={e=>setLat(e.target.value)} placeholder="Latitude" className="rounded-lg border px-3 py-2 text-sm"/><input value={lng} onChange={e=>setLng(e.target.value)} placeholder="Longitude" className="rounded-lg border px-3 py-2 text-sm"/><button type="button" onClick={go} className="flex items-center gap-1 rounded-lg border px-3 text-sm"><Navigation className="h-4 w-4"/>Go</button></div>
      {error && <p className="mb-2 text-xs text-rose-600">{error}</p>}
      <div className="h-72 overflow-hidden rounded-xl"><MapContainer center={point || DEFAULT_CENTER} zoom={point ? 15 : 6} style={{height:'100%',width:'100%'}}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><MapClick onPick={select}/><FlyTo point={point}/>{point && <Marker position={point}/>}</MapContainer></div>
      <p className="mt-2 text-xs text-slate-500">Click the map to pin the exact location.</p><div className="mt-3 flex justify-end"><button type="button" onClick={()=>setOpen(false)} className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white">Done</button></div>
    </div></div>}
  </>;
}
