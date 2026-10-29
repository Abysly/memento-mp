import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Images, Upload, Search, Loader2, X, CalendarDays, Heart, BookOpen, ScanFace, Clock3, Image as ImageIcon, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { deleteUploadedPhoto, formatImageUrl, getPhotos, uploadPhotos } from '../services/api';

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
const PHOTO_ALBUMS = PHOTO_FILTERS;

function photoDate(value) {
  if (!value) return null;
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function matchesPhotoFilter(photo, filter, now = new Date()) {
  const date = photoDate(photo.date);
  const threshold = (days) => new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  if (filter === 'loved_one' || filter === 'memory' || filter === 'face_scan' || filter === 'upload') return photo.source === filter;
  if (filter === 'birthday') return Boolean(photo.is_birthday);
  if (filter === 'last_week') return Boolean(date && date >= threshold(7) && date <= now);
  if (filter === 'last_month') return Boolean(date && date >= previousMonthStart && date < thisMonthStart);
  if (filter === 'year') return Boolean(date && date >= threshold(365) && date <= now);
  return true;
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

function PhotoImage({ src, alt = '', className = '', fallbackClassName = '', loading }) {
  const [failed, setFailed] = useState(!src);

  useEffect(() => {
    setFailed(!src);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role={alt ? 'img' : 'presentation'}
        aria-label={alt ? `${alt}: image unavailable` : undefined}
        className={`${className} flex flex-col items-center justify-center gap-1 bg-[#F7F7F5] text-[#9AA5B5] ${fallbackClassName}`}
      >
        <ImageIcon className="h-7 w-7 text-[#89BE88]" aria-hidden="true" />
        <span className="px-2 text-center text-[10px] font-semibold">Photo unavailable</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

function getPhotoUrl(photo) {
  return photo?.url ? formatImageUrl(photo.url) : '';
}

function PhotoFeatureCard({ title, icon: Icon, photos, selected, onClick }) {
  const [photoIndex, setPhotoIndex] = useState(0);
  useEffect(() => {
    setPhotoIndex(0);
  }, [photos]);
  useEffect(() => {
    if (photos.length < 2) return undefined;
    const timer = window.setInterval(() => setPhotoIndex((current) => (current + 1) % photos.length), 3800);
    return () => window.clearInterval(timer);
  }, [photos]);
  const photo = photos[photoIndex];

  return <button type="button" onClick={onClick} aria-pressed={selected} className={`group relative aspect-square w-full overflow-hidden rounded-2xl border bg-[#89BE88]/10 text-left shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#89BE88] ${selected ? 'border-[#89BE88] ring-2 ring-[#89BE88]/30' : 'border-[#EAEAEC] hover:shadow-md'}`}>
    {photo ? <PhotoImage key={photo.id} src={getPhotoUrl(photo)} alt={photo.title} className="photo-feature-fade absolute inset-0 h-full w-full object-cover" /> : <div className="absolute inset-0 flex items-center justify-center"><Icon className="h-10 w-10 text-[#89BE88]" /></div>}
    <span className="absolute inset-0 bg-gradient-to-t from-[#37384F]/75 via-[#37384F]/10 to-transparent" />
    <span className="absolute bottom-3 left-3 right-3 flex items-center gap-2 text-base font-extrabold text-white drop-shadow sm:text-lg"><Icon className="h-5 w-5" />{title}</span>
    {photos.length > 0 && <span className="absolute right-3 top-3 rounded-full bg-black/45 px-2 py-1 text-[10px] font-bold text-white">{photos.length}</span>}
  </button>;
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
  const [previewIndex, setPreviewIndex] = useState(0);
  const [previewDirection, setPreviewDirection] = useState(1);
  const fileInputRef = useRef(null);
  const sliderImagesRef = useRef(null);
  const lastWheelAdvanceRef = useRef(0);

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

  const handleDeleteUpload = async (event, photo) => {
    event.stopPropagation();
    if (!window.confirm('Delete this uploaded photo? This cannot be undone.')) return;
    try {
      await deleteUploadedPhoto(photo.upload_id);
      if (selectedPhoto?.id === photo.id) setSelectedPhoto(null);
      await loadPhotos();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not delete this uploaded photo.');
    }
  };

  const filteredPhotos = useMemo(() => {
    const now = new Date();
    return photos.filter((photo) => {
      const query = search.trim().toLowerCase();
      return matchesPhotoFilter(photo, activeFilter, now) && (!query || `${photo.title} ${photo.album} ${photo.source}`.toLowerCase().includes(query));
    });
  }, [photos, activeFilter, search]);

  useEffect(() => {
    if (photos.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setPreviewDirection(1);
      setPreviewIndex((current) => (current + 1) % photos.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [photos.length]);

  useEffect(() => {
    if (previewIndex >= photos.length) setPreviewIndex(0);
  }, [previewIndex, photos.length]);

  useEffect(() => {
    const slider = sliderImagesRef.current;
    if (!slider) return undefined;
    const handleWheel = (event) => {
      const target = event.target;
      if (photos.length < 2 || !target || typeof target.closest !== 'function') return;
      const imageButton = target.closest('[data-photo-slide-image]');
      if (!imageButton || !slider.contains(imageButton)) return;
      event.preventDefault();
      event.stopPropagation();
      const now = Date.now();
      if (now - lastWheelAdvanceRef.current < 280) return;
      lastWheelAdvanceRef.current = now;
      const movement = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (movement) {
        const direction = movement > 0 ? 1 : -1;
        setPreviewDirection(direction);
        setPreviewIndex((current) => (current + direction + photos.length) % photos.length);
      }
    };
    window.addEventListener('wheel', handleWheel, { capture: true, passive: false });
    return () => window.removeEventListener('wheel', handleWheel, true);
  }, [photos.length]);

  const shiftPreview = (direction) => {
    if (!photos.length) return;
    setPreviewDirection(direction);
    setPreviewIndex((current) => (current + direction + photos.length) % photos.length);
  };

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

  const memoryPhotos = useMemo(() => photos.filter((photo) => photo.source === 'memory'), [photos]);
  const lovedOnePhotos = useMemo(() => photos.filter((photo) => photo.source === 'loved_one'), [photos]);
  const visibleSliderCount = Math.min(5, photos.length);
  const sliderOffsets = photos.length >= 6
    ? (previewDirection > 0 ? [-2, -1, 0, 1, 2, 3] : [-3, -2, -1, 0, 1, 2])
    : Array.from({ length: visibleSliderCount }, (_, slot) => slot - Math.floor(visibleSliderCount / 2));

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

      <section className="mx-auto grid w-full max-w-[460px] grid-cols-2 gap-3" aria-label="Featured photo collections">
        <PhotoFeatureCard
          title="Memories"
          icon={BookOpen}
          photos={memoryPhotos}
          selected={activeFilter === 'memory'}
          onClick={() => setActiveFilter('memory')}
        />
        <PhotoFeatureCard
          title="Loved ones"
          icon={Heart}
          photos={lovedOnePhotos}
          selected={activeFilter === 'loved_one'}
          onClick={() => setActiveFilter('loved_one')}
        />
      </section>

      <section
        ref={sliderImagesRef}
        className="relative -mx-4 overflow-hidden px-8 py-2"
        aria-label="Photo highlights carousel"
      >
        {photos.length ? (
          <>
            <div className="relative h-[220px] w-full overflow-hidden">
              {sliderOffsets.map((offset) => {
                const photoIndex = (previewIndex + offset + photos.length) % photos.length;
                const photo = photos[photoIndex];
                const isCentered = offset === 0;
                return <button
                  key={photo.id}
                  type="button"
                  data-photo-slide-image
                  onClick={() => setSelectedPhoto(photo)}
                  style={{
                    left: `${50 + offset * 20}%`,
                    top: '50%',
                    transform: `translate(-50%, -50%) scale(${isCentered ? 1 : 0.86})`,
                  }}
                  className={`absolute h-[125px] w-[20%] max-w-[230px] rounded-xl transition-[left,transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-[145px] ${isCentered ? 'z-10 opacity-100' : 'z-0 opacity-65 hover:opacity-90'}`}
                  aria-label={`Open photo: ${photo.title}`}
                >
                  <PhotoImage src={getPhotoUrl(photo)} alt={photo.title} className={`h-full w-full rounded-xl border object-cover shadow-sm ${isCentered ? 'border-[#89BE88] ring-2 ring-[#89BE88]/35' : 'border-[#EAEAEC]'}`} />
                  {isCentered && <span className="absolute inset-x-1 bottom-1 truncate rounded-b-lg bg-gradient-to-t from-black/70 to-transparent px-2 pb-1 pt-4 text-left text-[10px] font-bold text-white">{photo.title}</span>}
                </button>;
              })}
            </div>
            {photos.length > 1 && <>
              <button type="button" onClick={() => shiftPreview(-1)} className="absolute left-2 top-1/2 z-20 -translate-y-1/2 rounded-full border border-[#EAEAEC]/70 bg-white/70 p-1.5 text-[#4A7B49]/70 opacity-70 shadow-sm transition hover:bg-white hover:text-[#4A7B49] hover:opacity-100" aria-label="Previous photo"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => shiftPreview(1)} className="absolute right-2 top-1/2 z-20 -translate-y-1/2 rounded-full border border-[#EAEAEC]/70 bg-white/70 p-1.5 text-[#4A7B49]/70 opacity-70 shadow-sm transition hover:bg-white hover:text-[#4A7B49] hover:opacity-100" aria-label="Next photo"><ChevronRight className="h-4 w-4" /></button>
            </>}
          </>
        ) : (
          <div className="flex h-[220px] items-center justify-center gap-2 text-xs text-[#9AA5B5]"><Images className="h-5 w-5 text-[#89BE88]" />No photos in this collection yet</div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#EAEAEC] bg-white p-3">
        <label className="flex items-center gap-2 text-[11px] font-semibold text-[#9AA5B5]">Photo date
          <input type="date" value={capturedAt} onChange={(event) => setCapturedAt(event.target.value)} className="rounded-lg border border-[#EAEAEC] px-2 py-1.5 text-xs text-[#37384F]" />
        </label>
        <span className="text-[11px] text-[#9AA5B5]">Choose a date and album before uploading; Birthday uploads appear in Birthdays.</span>
        <label className="relative ml-auto min-w-[12rem] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#9AA5B5]" />
          <input type="search" name="photo-library-search" autoComplete="new-password" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search photos" className="w-full rounded-xl border border-[#EAEAEC] py-2 pl-9 pr-3 text-xs text-[#37384F] outline-none focus:border-[#89BE88]" />
        </label>
      </div>

      <section className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7" aria-label="Photo collections">
        {PHOTO_ALBUMS.map(({ id, label, icon: Icon }) => {
          const albumPhotos = photos.filter((photo) => matchesPhotoFilter(photo, id));
          const cover = albumPhotos[0];
          const selected = activeFilter === id;
          return <button key={id} type="button" onClick={() => setActiveFilter(id)} className={`group overflow-hidden rounded-xl border text-left transition ${selected ? 'border-[#89BE88] ring-2 ring-[#89BE88]/25' : 'border-[#EAEAEC] hover:border-[#89BE88]/60'}`} aria-pressed={selected}>
            <div className="relative h-14 bg-[#89BE88]/10 sm:h-16">
              {cover ? <PhotoImage src={getPhotoUrl(cover)} alt={cover.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center"><Icon className="h-5 w-5 text-[#89BE88]" /></div>}
              <span className="absolute inset-0 bg-gradient-to-t from-[#37384F]/55 to-transparent" />
              <span className="absolute bottom-1.5 left-2 right-2 truncate text-[11px] font-bold text-white">{label}</span>
            </div>
            <div className="bg-white px-2 py-1 text-[10px] text-[#9AA5B5]">{albumPhotos.length} photos</div>
          </button>;
        })}
      </section>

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
                return <div key={photo.id} style={hasBoxes ? { aspectRatio: `${photo.image_width} / ${photo.image_height}` } : undefined} className={`group relative overflow-hidden rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] ${hasBoxes ? 'w-full' : 'aspect-square'}`}>
                  <button type="button" onClick={() => setSelectedPhoto(photo)} className="absolute inset-0 h-full w-full text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#89BE88]">
                    <PhotoImage src={getPhotoUrl(photo)} alt={photo.title} loading="lazy" className={`${hasBoxes ? 'absolute inset-0 h-full w-full' : 'h-full w-full'} object-cover transition duration-300 group-hover:scale-105`} />
                    {hasBoxes && <FaceBoxOverlay photo={photo} />}
                    <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/65 to-transparent px-3 pb-2 pt-8 text-left text-[11px] font-semibold text-white">{photo.title}</span>
                    {photo.is_birthday && <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-1 text-[10px] font-bold text-[#4A7B49]">Birthday</span>}
                  </button>
                  {activeFilter === 'upload' && photo.source === 'upload' && <button type="button" onClick={(event) => handleDeleteUpload(event, photo)} className="absolute right-2 top-2 z-10 rounded-full bg-white/95 p-2 text-rose-600 shadow-sm transition hover:bg-rose-50" aria-label={`Delete uploaded photo ${photo.title}`} title="Delete uploaded photo"><Trash2 className="h-4 w-4" /></button>}
                </div>;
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
            <PhotoImage src={getPhotoUrl(selectedPhoto)} alt={selectedPhoto.title} className="block max-h-[82vh] max-w-full object-contain" fallbackClassName="min-h-48 min-w-48" />
            {selectedPhoto.source === 'face_scan' && <FaceBoxOverlay photo={selectedPhoto} />}
          </div>
          <div className="mt-2 flex items-center justify-between gap-4 text-sm text-white"><span className="truncate font-semibold">{selectedPhoto.title}</span><span className="shrink-0 text-white/70">{selectedPhoto.date || selectedPhoto.album}</span></div>
        </div>
      </div>}
    </div>
  );
}
