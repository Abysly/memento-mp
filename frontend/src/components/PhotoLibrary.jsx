import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Images, Upload, Search, Loader2, X, CalendarDays, Heart, BookOpen, ScanFace, Clock3, Image as ImageIcon } from 'lucide-react';
import { formatImageUrl, getPhotos, uploadPhotos } from '../services/api';

const localDateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const PHOTO_FILTERS = [
  { id: 'all', label: 'All photos', icon: Images },
  { id: 'loved_one', label: 'Loved ones', icon: Heart },
  { id: 'memory', label: 'Memories', icon: BookOpen },
  { id: 'birthday', label: 'Birthdays', icon: CalendarDays },
  { id: 'last_week', label: 'Last week', icon: Clock3 },
  { id: 'last_month', label: 'Last month', icon: Clock3 },
  { id: 'year', label: '1 year highlights', icon: Images },
  { id: 'face_scan', label: 'Face scanner', icon: ScanFace },
  { id: 'upload', label: 'My uploads', icon: Upload },
];

function photoDate(value) {
  if (!value) return null;
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function FaceBoxOverlay({ photo }) {
  if (!photo.faces?.length || !photo.image_width || !photo.image_height) return null;
  return photo.faces.map((face, index) => {
    const [x1, y1, x2, y2] = face.bbox;
    const left = (x1 / photo.image_width) * 100;
    const top = (y1 / photo.image_height) * 100;
    const width = ((x2 - x1) / photo.image_width) * 100;
    const height = ((y2 - y1) / photo.image_height) * 100;
    return <div key={`${face.name}-${index}`} className="pointer-events-none absolute border-2 border-[#89BE88] shadow-[0_0_0_1px_rgba(55,56,79,0.45)]" style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }}>
      <span className="absolute left-0 top-0 max-w-[160px] truncate rounded-br-md bg-[#37384F]/90 px-1.5 py-1 text-[9px] font-bold leading-none text-white sm:text-[10px]">{face.name}</span>
    </div>;
  });
}

export default function PhotoLibrary() {
  const [photos, setPhotos] = useState([]);
  const [activeFilter, setActiveFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [album, setAlbum] = useState('Uploads');
  const [capturedAt, setCapturedAt] = useState(localDateString(new Date()));
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const fileInputRef = useRef(null);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const result = await getPhotos();
      setPhotos(result.photos || []);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not load your photos. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadPhotos(); }, [loadPhotos]);

  const handleUpload = async (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    setUploading(true);
    setError('');
    try {
      await uploadPhotos(files, { album, capturedAt });
      await loadPhotos();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not upload these photos. Try JPG, PNG, WEBP, or GIF files.');
    } finally {
      setUploading(false);
    }
  };

  const filteredPhotos = useMemo(() => {
    const now = new Date();
    const threshold = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return photos.filter((photo) => {
      const date = photoDate(photo.date);
      let matches = true;
      if (activeFilter === 'loved_one' || activeFilter === 'memory' || activeFilter === 'face_scan' || activeFilter === 'upload') {
        matches = photo.source === activeFilter;
      } else if (activeFilter === 'birthday') {
        matches = Boolean(photo.is_birthday);
      } else if (activeFilter === 'last_week') {
        matches = date && date >= threshold(7) && date <= now;
      } else if (activeFilter === 'last_month') {
        matches = date && date >= previousMonthStart && date < thisMonthStart;
      } else if (activeFilter === 'year') {
        matches = date && date >= threshold(365) && date <= now;
      }
      const query = search.trim().toLowerCase();
      return matches && (!query || `${photo.title} ${photo.album} ${photo.source}`.toLowerCase().includes(query));
    });
  }, [photos, activeFilter, search]);

  const groupedPhotos = useMemo(() => {
    const groups = new Map();
    filteredPhotos.forEach((photo) => {
      const date = photoDate(photo.date);
      const label = date ? date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : 'Date not available';
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label).push(photo);
    });
    return Array.from(groups.entries());
  }, [filteredPhotos]);

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#89BE88]/15 px-3 py-1 text-xs font-bold text-[#4A7B49]"><Images className="h-3.5 w-3.5" /> Photo Library</div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#37384F] sm:text-3xl">Your photos</h2>
          <p className="mt-0.5 text-xs text-[#9AA5B5] sm:text-sm">A shared collection of loved ones, memories, scanner photos, and special days.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={album} onChange={(event) => setAlbum(event.target.value)} className="rounded-xl border border-[#EAEAEC] bg-white px-3 py-2 text-xs font-semibold text-[#37384F] focus:outline-none focus:ring-2 focus:ring-[#89BE88]/40" aria-label="Upload album">
            <option>Uploads</option><option>Birthdays</option><option>Family</option><option>Travel</option><option>Special moments</option>
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#89BE88] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7FAF7E]">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {uploading ? 'Uploading…' : 'Upload photos'}
            <input ref={fileInputRef} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" className="sr-only" disabled={uploading} onChange={handleUpload} />
          </label>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EAEAEC] bg-white p-3">
        <label className="flex items-center gap-2 text-[11px] font-semibold text-[#9AA5B5]">Photo date
          <input type="date" value={capturedAt} onChange={(event) => setCapturedAt(event.target.value)} className="rounded-lg border border-[#EAEAEC] px-2 py-1.5 text-xs text-[#37384F]" />
        </label>
        <span className="text-[11px] text-[#9AA5B5]">Choose a date and album before uploading; Birthday uploads appear in Birthdays.</span>
        <label className="relative ml-auto min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA5B5]" />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search photos" className="w-full rounded-xl border border-[#EAEAEC] py-2 pl-9 pr-3 text-xs text-[#37384F] outline-none focus:border-[#89BE88]" />
        </label>
      </div>

      <nav className="flex gap-2 overflow-x-auto pb-1" aria-label="Photo albums">
        {PHOTO_FILTERS.map(({ id, label, icon: Icon }) => {
          const selected = activeFilter === id;
          return <button key={id} type="button" onClick={() => setActiveFilter(id)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${selected ? 'bg-[#89BE88] text-white' : 'border border-[#EAEAEC] bg-white text-[#37384F] hover:bg-[#F7F7F5]'}`}><Icon className="h-3.5 w-3.5" />{label}</button>;
        })}
      </nav>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</div>}
      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-7 w-7 animate-spin text-[#89BE88]" /></div>
      ) : filteredPhotos.length ? (
        <div className="space-y-8">
          {groupedPhotos.map(([group, items]) => <section key={group} className="space-y-3">
            <h3 className="text-sm font-bold text-[#37384F]">{group}</h3>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {items.map((photo) => {
                const hasBoxes = activeFilter === 'face_scan' && photo.source === 'face_scan' && photo.image_width && photo.image_height;
                return <button key={photo.id} type="button" onClick={() => setSelectedPhoto(photo)} style={hasBoxes ? { aspectRatio: `${photo.image_width} / ${photo.image_height}` } : undefined} className={`group relative overflow-hidden rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] text-left focus:outline-none focus:ring-2 focus:ring-[#89BE88] ${hasBoxes ? 'w-full' : 'aspect-square'}`}>
                <img src={formatImageUrl(photo.url)} alt={photo.title} loading="lazy" className={`${hasBoxes ? 'absolute inset-0 h-full w-full' : 'h-full w-full'} object-cover transition duration-300 group-hover:scale-105`} />
                {hasBoxes && <FaceBoxOverlay photo={photo} />}
                <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/65 to-transparent px-3 pb-2 pt-8 text-left text-[11px] font-semibold text-white">{photo.title}</span>
                {photo.is_birthday && <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-[#4A7B49]">Birthday</span>}
              </button>;
              })}
            </div>
          </section>)}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#EAEAEC] bg-white px-6 py-16 text-center">
          <ImageIcon className="mx-auto mb-3 h-9 w-9 text-[#89BE88]" />
          <h3 className="text-base font-bold text-[#37384F]">No photos here yet</h3>
          <p className="mt-1 text-xs text-[#9AA5B5]">Photos from memories, loved-one profiles, face scans, and your uploads will appear here.</p>
        </div>
      )}

      {selectedPhoto && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPhoto(null); }}>
        <div className="relative max-h-full max-w-5xl">
          <button type="button" onClick={() => setSelectedPhoto(null)} aria-label="Close photo" className="absolute -right-2 -top-12 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"><X className="h-5 w-5" /></button>
          <div className="relative inline-block max-w-full overflow-hidden rounded-xl">
            <img src={formatImageUrl(selectedPhoto.url)} alt={selectedPhoto.title} className="block max-h-[82vh] max-w-full object-contain" />
            {selectedPhoto.source === 'face_scan' && <FaceBoxOverlay photo={selectedPhoto} />}
          </div>
          <div className="mt-2 flex items-center justify-between gap-4 text-sm text-white"><span className="truncate font-semibold">{selectedPhoto.title}</span><span className="shrink-0 text-white/70">{selectedPhoto.date || selectedPhoto.album}</span></div>
        </div>
      </div>}
    </div>
  );
}
