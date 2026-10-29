import React, { useState, useEffect, useRef } from 'react';
import {
  Users,
  Phone,
  Calendar,
  Volume2,
  Heart,
  Search,
  BookOpen,
  GitFork,
  LayoutGrid,
  Plus,
  X,
  Images,
  Loader2,
  Upload,
  Pencil,
  Trash2,
} from 'lucide-react';
import { createPerson, deletePerson, formatImageUrl, getFamilyTree, getRecognizedPersonPhotos, updatePerson, uploadPersonPhoto } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';
import FamilyTreeGraph from './FamilyTreeGraph';

export default function FamiliarPeople({ people = [], patientProfile, onFilterMemoriesByPerson, onDataChanged, canPatientAddLovedOnes = true, canPatientDeleteLovedOnes = false }) {
  const [speakingPersonId, setSpeakingPersonId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeView, setActiveView] = useState('tree'); // 'tree' | 'grid'
  const [treeData, setTreeData] = useState(null);
  const [isLoadingTree, setIsLoadingTree] = useState(true);
  const [isAddPersonOpen, setIsAddPersonOpen] = useState(false);
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonRelationship, setNewPersonRelationship] = useState('');
  const [newPersonBio, setNewPersonBio] = useState('');
  const [newPersonPhoto, setNewPersonPhoto] = useState(null);
  const [newPersonPhotoPreview, setNewPersonPhotoPreview] = useState('');
  const [editingPerson, setEditingPerson] = useState(null);
  const [isSavingPerson, setIsSavingPerson] = useState(false);
  const personSubmitLock = useRef(false);
  const [personFormError, setPersonFormError] = useState('');
  const [personActionSuccess, setPersonActionSuccess] = useState('');
  const [personActionError, setPersonActionError] = useState('');
  const [deletingPersonId, setDeletingPersonId] = useState(null);
  const [galleryPerson, setGalleryPerson] = useState(null);
  const [recognizedPhotos, setRecognizedPhotos] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState(false);

  useEffect(() => {
    if (!newPersonPhotoPreview) return undefined;
    return () => URL.revokeObjectURL(newPersonPhotoPreview);
  }, [newPersonPhotoPreview]);

  const openPhotoGallery = async (person) => {
    setGalleryPerson(person);
    setRecognizedPhotos([]);
    setGalleryError(false);
    setGalleryLoading(true);
    try {
      const result = await getRecognizedPersonPhotos(person.id);
      setRecognizedPhotos(result.photos || []);
    } catch (error) {
      console.error('Could not load recognized photos:', error);
      setGalleryError(true);
    } finally {
      setGalleryLoading(false);
    }
  };

  useEffect(() => {
    loadTreeData();
  }, []);

  const loadTreeData = async () => {
    setIsLoadingTree(true);
    try {
      const data = await getFamilyTree();
      setTreeData(data);
    } catch (err) {
      console.error('Error fetching family tree data:', err);
    } finally {
      setIsLoadingTree(false);
    }
  };

  const handleListen = (person) => {
    if (speakingPersonId === person.id) {
      stopSpeech();
      setSpeakingPersonId(null);
      return;
    }

    const narration = `${person.name} is ${person.relationship}. ${person.bio || ''} ${
      person.key_memories_summary || ''
    } You last saw them ${person.last_seen || 'recently'}.`;
    speakText(
      narration,
      () => setSpeakingPersonId(person.id),
      () => setSpeakingPersonId(null)
    );
  };

  const handleAddPerson = async (event) => {
    event.preventDefault();
    if (personSubmitLock.current) return;
    if (!newPersonName.trim() || !newPersonRelationship.trim()) return;
    personSubmitLock.current = true;
    setIsSavingPerson(true);
    setPersonFormError('');
    setPersonActionSuccess('');
    try {
      let photoUrl = null;
      if (newPersonPhoto) {
        const uploadedPhoto = await uploadPersonPhoto(newPersonPhoto);
        photoUrl = uploadedPhoto.photo_url;
      }
      const personData = {
        ...(editingPerson || {}),
        name: newPersonName.trim(),
        relationship: newPersonRelationship.trim(),
        bio: newPersonBio.trim(),
        photo_url: photoUrl || editingPerson?.photo_url || null,
        last_seen: editingPerson?.last_seen || 'Recently',
      };
      if (editingPerson) await updatePerson(editingPerson.id, personData);
      else await createPerson(personData);
      setPersonActionSuccess(editingPerson ? 'Loved one updated successfully.' : `${newPersonName.trim()} was added successfully.`);
      setNewPersonName('');
      setNewPersonRelationship('');
      setNewPersonBio('');
      setNewPersonPhoto(null);
      setNewPersonPhotoPreview('');
      setEditingPerson(null);
      setIsAddPersonOpen(false);
      await loadTreeData();
      onDataChanged?.();
    } catch (err) {
      console.error('Error adding loved one:', err);
      setPersonFormError(err?.response?.data?.detail || 'Could not add this loved one. Please try again.');
    } finally {
      personSubmitLock.current = false;
      setIsSavingPerson(false);
    }
  };

  const openEditPerson = (person) => {
    setEditingPerson(person);
    setNewPersonName(person.name || '');
    setNewPersonRelationship(person.relationship || '');
    setNewPersonBio(person.bio || '');
    setNewPersonPhoto(null);
    setNewPersonPhotoPreview('');
    setPersonFormError('');
    setIsAddPersonOpen(true);
  };

  const handleDeletePerson = async (person) => {
    if (!canPatientDeleteLovedOnes || !person || person.is_patient) return false;
    if (!window.confirm(`Remove ${person.name} from Who’s Who? This cannot be undone.`)) return false;

    const personId = Number(String(person.id).replace(/^person-/, ''));
    if (!Number.isFinite(personId)) return false;

    setDeletingPersonId(personId);
    setPersonActionError('');
    try {
      await deletePerson(personId);
      if (Number(speakingPersonId) === personId) stopSpeech();
      setSpeakingPersonId(null);
      if (Number(galleryPerson?.id) === personId) setGalleryPerson(null);
      await loadTreeData();
      await onDataChanged?.();
      return true;
    } catch (error) {
      console.error('Could not delete loved one:', error);
      setPersonActionError(error?.response?.data?.detail || 'Could not remove this loved one. Please try again.');
      return false;
    } finally {
      setDeletingPersonId(null);
    }
  };

  const filteredPeople = people.filter(
    (p) =>
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.relationship?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in select-none">
      {personActionSuccess && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">{personActionSuccess}</div>}
      {/* Header and View Switcher */}
      <div className="flex flex-col items-start gap-4">
        <div className="flex w-full items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
              <Heart className="w-3.5 h-3.5 fill-[#89BE88] text-[#89BE88]" />
              <span>Familiar Loved Ones</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
              Who's Who: Family & Companions
            </h2>
            <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5">
              Family tree connections, loved ones' profiles, and contact details.
            </p>
          </div>
          {canPatientAddLovedOnes && (
            <button
              type="button"
              onClick={() => {
                setEditingPerson(null);
                setNewPersonName('');
                setNewPersonRelationship('');
                setNewPersonBio('');
                setNewPersonPhoto(null);
                setNewPersonPhotoPreview('');
                setIsAddPersonOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-[#89BE88] px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:bg-[#7FAF7E]"
            >
              <Plus className="h-4 w-4" />
              Add loved one
            </button>
          )}
        </div>
        {personActionError && <p role="alert" className="w-full rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{personActionError}</p>}

        {/* Add Loved One and View Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex shrink-0 items-center whitespace-nowrap bg-white p-1 rounded-2xl border border-[#EAEAEC] shadow-xs text-xs font-bold">
            <button
              onClick={() => setActiveView('tree')}
              className={`min-w-[6.5rem] justify-center px-3.5 py-1.5 rounded-xl transition flex items-center gap-1.5 ${
                activeView === 'tree'
                  ? 'bg-[#89BE88] text-white shadow-xs'
                  : 'text-[#37384F] hover:bg-[#F7F7F5]'
              }`}
            >
              <GitFork className="w-3.5 h-3.5" />
              <span>Family Tree</span>
            </button>
            <button
              onClick={() => setActiveView('grid')}
              className={`min-w-[6.5rem] justify-center px-3.5 py-1.5 rounded-xl transition flex items-center gap-1.5 ${
                activeView === 'grid'
                  ? 'bg-[#89BE88] text-white shadow-xs'
                  : 'text-[#37384F] hover:bg-[#F7F7F5]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards ({people.length})</span>
            </button>
          </div>

        </div>
        {activeView === 'grid' && (
          <div className="relative max-w-xs w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA5B5]" />
            <input
              type="text"
              name="family-member-search"
              autoComplete="new-password"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search loved ones..."
              className="w-full pl-9 pr-3 py-1.5 bg-white border border-[#EAEAEC] rounded-xl text-xs text-[#37384F] placeholder-[#9AA5B5] focus:outline-none focus:ring-1 focus:ring-[#89BE88]"
            />
          </div>
        )}
      </div>

      {canPatientAddLovedOnes && isAddPersonOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#37384F]/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !isSavingPerson) { setIsAddPersonOpen(false); setEditingPerson(null); } }}>
          <form onSubmit={handleAddPerson} className="w-full max-w-md space-y-4 rounded-2xl border border-[#EAEAEC] bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="add-loved-one-title">
            <div className="flex items-center justify-between">
              <h3 id="add-loved-one-title" className="text-lg font-bold text-[#37384F]">{editingPerson ? 'Edit loved one' : 'Add a loved one'}</h3>
              <button type="button" disabled={isSavingPerson} onClick={() => { setIsAddPersonOpen(false); setEditingPerson(null); }} className="rounded-full p-1 text-[#9AA5B5] hover:bg-[#F7F7F5] disabled:opacity-50" aria-label="Close">
                <X className="h-5 w-5" />
              </button>
            </div>
            <label className="block space-y-1 text-xs font-semibold text-[#37384F]">
              Name <span className="text-rose-500">*</span>
              <input autoFocus required value={newPersonName} onChange={(event) => setNewPersonName(event.target.value)} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" placeholder="Their name" />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#37384F]">
              Relationship <span className="text-rose-500">*</span>
              <input required value={newPersonRelationship} onChange={(event) => setNewPersonRelationship(event.target.value)} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-[#37384F]">
              A little about them
              <textarea value={newPersonBio} onChange={(event) => setNewPersonBio(event.target.value)} rows={3} className="w-full resize-y rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" placeholder="Anything that helps remember them" />
            </label>
            <div className="space-y-2">
              <span className="block text-xs font-semibold text-[#37384F]">Photo <span className="font-normal text-[#9AA5B5]">(optional)</span></span>
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#EAEAEC] bg-[#F7F7F5]">
                  {newPersonPhotoPreview || editingPerson?.photo_url ? <img src={newPersonPhotoPreview || formatImageUrl(editingPerson.photo_url)} alt="Loved one preview" className="h-full w-full object-cover" /> : <Users className="h-6 w-6 text-[#89BE88]" />}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#EAEAEC] bg-white px-3 py-2 text-xs font-semibold text-[#37384F] transition hover:bg-[#F7F7F5]">
                  <Upload className="h-4 w-4 text-[#89BE88]" />
                  {newPersonPhoto ? 'Change photo' : 'Upload photo'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (file) {
                        setNewPersonPhoto(file);
                        setNewPersonPhotoPreview(URL.createObjectURL(file));
                      }
                      event.target.value = '';
                    }}
                  />
                </label>
                {newPersonPhoto && <button type="button" onClick={() => { setNewPersonPhoto(null); setNewPersonPhotoPreview(''); }} className="text-xs font-semibold text-[#9AA5B5] hover:text-rose-600">Remove</button>}
              </div>
              <p className="text-[10px] text-[#9AA5B5]">Choose a clear photo showing their face.</p>
            </div>
            {personFormError && <p role="alert" className="text-xs text-rose-600">{personFormError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" disabled={isSavingPerson} onClick={() => { setIsAddPersonOpen(false); setEditingPerson(null); }} className="rounded-xl border border-[#EAEAEC] px-4 py-2 text-xs font-bold text-[#37384F] hover:bg-[#F7F7F5] disabled:opacity-50">Cancel</button>
              <button type="submit" disabled={isSavingPerson} className="inline-flex items-center gap-2 rounded-xl bg-[#89BE88] px-4 py-2 text-xs font-bold text-white hover:bg-[#7FAF7E] disabled:opacity-60">{isSavingPerson && <Loader2 className="h-3.5 w-3.5 animate-spin" />}{isSavingPerson ? 'Saving…' : editingPerson ? 'Save changes' : 'Add loved one'}</button>
            </div>
          </form>
        </div>
      )}

      {/* Main View Area */}
      {people.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-dashed border-[#EAEAEC] max-w-md mx-auto space-y-3">
          <div className="w-12 h-12 bg-[#89BE88]/15 text-[#89BE88] rounded-full flex items-center justify-center mx-auto mb-2">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-[#37384F]">No loved ones added yet.</h3>
          <p className="text-xs text-[#9AA5B5]">
            Loved ones added in the Caregiver Portal will appear here in your family tree.
          </p>
        </div>
      ) : activeView === 'tree' ? (
        <div className="bg-white rounded-2xl border border-[#EAEAEC] p-4 shadow-[0_2px_12px_rgba(55,56,79,0.02)] min-h-[580px]">
          <FamilyTreeGraph
            people={people}
            treeData={treeData}
            patientProfile={patientProfile}
            onFilterMemoriesByPerson={onFilterMemoriesByPerson}
            onEditPerson={canPatientAddLovedOnes ? (selected) => {
              const personId = Number(String(selected.id).replace(/^person-/, ''));
              const person = people.find((entry) => Number(entry.id) === personId);
              if (person) openEditPerson(person);
            } : undefined}
            onDeletePerson={canPatientDeleteLovedOnes ? handleDeletePerson : undefined}
          />
        </div>
      ) : (
        /* People Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPeople.map((person) => {
            const isNarrating = speakingPersonId === person.id;
            return (
              <div
                key={person.id}
                className="bg-white rounded-2xl p-5 border border-[#EAEAEC] hover:border-[#89BE88]/50 shadow-[0_2px_12px_rgba(55,56,79,0.02)] hover:shadow-md transition-all flex flex-col justify-between space-y-4"
              >
                {/* Photo & Identity */}
                <div className="flex items-start gap-3.5">
                  <button type="button" onClick={() => openPhotoGallery(person)} title={`View scanned photos with ${person.name}`} className="relative w-16 h-16 rounded-xl overflow-hidden bg-[#F7F7F5] shrink-0 border border-[#EAEAEC] group/photo focus:outline-none focus:ring-2 focus:ring-[#89BE88]">
                    <img
                      src={formatImageUrl(person.photo_url)}
                      alt={person.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.src =
                          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80';
                      }}
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-[#37384F]/0 text-white opacity-0 group-hover/photo:bg-[#37384F]/45 group-hover/photo:opacity-100 transition" aria-hidden="true"><Images className="h-5 w-5" /></span>
                  </button>

                  <div className="space-y-1 flex-1 min-w-0">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-[11px] font-bold truncate max-w-full">
                      {person.relationship}
                    </span>
                    <h3 className="text-base font-bold text-[#37384F] truncate">{person.name}</h3>
                    {(person.gender || person.age) && (
                      <div className="text-[11px] text-[#9AA5B5] font-medium">
                        {person.gender}
                        {person.gender && person.age ? ' • ' : ''}
                        {person.age ? `${person.age} yrs` : ''}
                      </div>
                    )}
                    {person.last_seen && (
                      <div className="flex items-center gap-1 text-[11px] text-[#9AA5B5]">
                        <Calendar className="w-3 h-3 text-[#89BE88]" />
                        <span>Last seen: {person.last_seen}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bio & Key Memories */}
                <div className="space-y-2 text-xs">
                  {person.bio && <p className="text-[#37384F] leading-relaxed">{person.bio}</p>}

                  {person.key_memories_summary && (
                    <div className="bg-[#F7F7F5] p-3 rounded-xl border border-[#EAEAEC] space-y-0.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#9AA5B5] block">
                        Things You Love Together:
                      </span>
                      <p className="text-[11px] text-[#37384F] leading-relaxed">
                        {person.key_memories_summary}
                      </p>
                    </div>
                  )}
                </div>

                {/* Actions: Listen, Memories & Call */}
                <div className="pt-3 border-t border-[#EAEAEC] flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleListen(person)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      isNarrating
                        ? 'bg-[#89BE88] text-white animate-pulse'
                        : 'bg-[#F7F7F5] border border-[#EAEAEC] text-[#37384F] hover:bg-white'
                    }`}
                    title="Listen about this person"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#89BE88]" />
                    <span>{isNarrating ? 'Speaking...' : 'Listen'}</span>
                  </button>

                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {canPatientAddLovedOnes && (
                      <button
                        type="button"
                        onClick={() => openEditPerson(person)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEC] bg-white px-2.5 py-1.5 text-xs font-bold text-[#37384F] transition hover:bg-[#F7F7F5]"
                        title={`Edit ${person.name}`}
                      >
                        <Pencil className="h-3.5 w-3.5 text-[#89BE88]" />
                        <span>Edit</span>
                      </button>
                    )}
                    {canPatientDeleteLovedOnes && (
                      <button
                        type="button"
                        onClick={() => handleDeletePerson(person)}
                        disabled={deletingPersonId === person.id}
                        className="inline-flex items-center justify-center rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                        title={`Delete ${person.name}`}
                        aria-label={`Delete ${person.name}`}
                      >
                        {deletingPersonId === person.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      </button>
                    )}
                    <button
                      onClick={() => onFilterMemoriesByPerson(person.name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F7F7F5] border border-[#EAEAEC] hover:bg-white text-[#37384F] text-xs font-bold transition"
                      title={`View memories with ${person.name}`}
                    >
                      <BookOpen className="w-3.5 h-3.5 text-[#89BE88]" />
                      <span>Memories</span>
                    </button>

                    {person.phone_number && (
                      <a
                        href={`tel:${person.phone_number}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#89BE88] hover:bg-[#7FAF7E] text-white text-xs font-bold transition"
                        title={`Call ${person.name}`}
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {galleryPerson && (
        <div className="fixed inset-0 z-[95] flex items-center justify-center bg-[#37384F]/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setGalleryPerson(null); }}>
          <section className="w-full max-w-3xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-xl" role="dialog" aria-modal="true" aria-labelledby="recognized-photos-title">
            <header className="flex items-center justify-between border-b border-[#EAEAEC] px-5 py-4">
              <div>
                <h3 id="recognized-photos-title" className="text-lg font-bold text-[#37384F]">Photos with {galleryPerson.name}</h3>
                <p className="text-xs text-[#9AA5B5]">Photos confirmed in the face scanner</p>
              </div>
              <button type="button" onClick={() => setGalleryPerson(null)} className="rounded-full p-2 text-[#9AA5B5] hover:bg-[#F7F7F5]" aria-label="Close photo gallery"><X className="h-5 w-5" /></button>
            </header>
            <div className="max-h-[calc(85vh-5rem)] overflow-y-auto p-5">
              {galleryLoading ? (
                <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-[#89BE88]" /></div>
              ) : galleryError ? (
                <div className="py-12 text-center text-sm text-rose-600">Could not load scanned photos. Please try again.</div>
              ) : recognizedPhotos.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {recognizedPhotos.map((photo) => <img key={photo.filename} src={formatImageUrl(photo.url)} alt={`Recognized photo with ${galleryPerson.name}`} className="aspect-square w-full rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] object-cover" loading="lazy" />)}
                </div>
              ) : (
                <div className="py-12 text-center text-sm text-[#9AA5B5]">No confirmed face-scanner photos for {galleryPerson.name} yet.</div>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
