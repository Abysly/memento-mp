import React, { useState, useEffect, useRef } from 'react';
import CoordinatePicker from './CoordinatePicker';
import {
  Upload,
  Sparkles,
  UserPlus,
  Trash2,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  AlertCircle,
  FileText,
  Heart,
  Plus,
  Settings,
  ShieldAlert,
  X,
  RefreshCw,
  KeyRound,
  ChevronDown,
  Search,
  Check,
  Pencil,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import {
  uploadMemoryPhoto,
  generateStory,
  createMemory,
  deleteMemory,
  createPerson,
  updatePerson,
  deletePerson,
  uploadPersonPhoto,
  formatImageUrl,
  resetPatientData,
} from '../services/api';
import CaregiverMedicationTab from './CaregiverMedicationTab';
import CaregiverMoodHistory from './CaregiverMoodHistory';
import RoutineCalendar from './RoutineCalendar';
import { calculateAgeFromDob } from './ProfileSettingsModal';
import CaregiverPinSettingsModal from './CaregiverPinSettingsModal';
import EditMemoryModal from './EditMemoryModal';

export default function CaregiverPortal({
  memories = [],
  people = [],
  orientation,
  onDataChanged,
  onSwitchToPatientView,
  onOpenProfileSettings,
  onOpenAddPatient,
  onOpenLocation,
  medicationHistoryRequest = 0,
}) {
  const patientName = orientation?.preferred_name || orientation?.patient_name || (orientation?.id ? 'Patient' : 'No Patient Selected');
  const [activeSubTab, setActiveSubTab] = useState('upload'); // 'upload', 'manage', 'people', 'medications', 'mood'
  const [isPinSettingsOpen, setIsPinSettingsOpen] = useState(false);

  useEffect(() => {
    if (medicationHistoryRequest > 0) setActiveSubTab('medications');
  }, [medicationHistoryRequest]);

  // Form states for memory upload
  const [title, setTitle] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [detectedPeople, setDetectedPeople] = useState([]);
  const [taggedPeople, setTaggedPeople] = useState('');
  const [peopleSearch, setPeopleSearch] = useState('');
  const [isPeoplePickerOpen, setIsPeoplePickerOpen] = useState(false);
  const selectedTaggedPeople = (taggedPeople || '').split(',').map((name) => name.trim()).filter(Boolean);
  const filteredLovedOnes = people.filter((person) =>
    `${person.name || ''} ${person.relationship || ''}`.toLowerCase().includes(peopleSearch.trim().toLowerCase())
  );
  const [timeAnchor, setTimeAnchor] = useState('This Week & Recent Days');
  const [dateOccurred, setDateOccurred] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [category, setCategory] = useState('Family');
  const [anecdote, setAnecdote] = useState('');
  const [aiStory, setAiStory] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [saveErrorMsg, setSaveErrorMsg] = useState('');
  const [isSavingMemory, setIsSavingMemory] = useState(false);
  const [editingMemory, setEditingMemory] = useState(null);
  const memorySubmitLock = useRef(false);
  const [exifInfo, setExifInfo] = useState(null);

  // Form states for new Person
  const [newPersonName, setNewPersonName] = useState('');
  const [newPersonRole, setNewPersonRole] = useState('');
  const [newPersonGender, setNewPersonGender] = useState('');
  const [newPersonDob, setNewPersonDob] = useState('');
  const [newPersonAge, setNewPersonAge] = useState('');
  const [newPersonBio, setNewPersonBio] = useState('');
  const [newPersonMemories, setNewPersonMemories] = useState('');
  const [newPersonPhone, setNewPersonPhone] = useState('');
  const [newPersonPhoto, setNewPersonPhoto] = useState('');
  const [personPhotoLoading, setPersonPhotoLoading] = useState(false);
  const [personPhotoError, setPersonPhotoError] = useState('');
  const [personSaveSuccess, setPersonSaveSuccess] = useState('');
  const [personSaveError, setPersonSaveError] = useState('');
  const [isSavingPerson, setIsSavingPerson] = useState(false);
  const [editingPerson, setEditingPerson] = useState(null);
  const personSubmitLock = useRef(false);

  const handlePersonPhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPersonPhotoLoading(true);
    setPersonPhotoError('');

    try {
      const data = await uploadPersonPhoto(file);
      if (data?.photo_url) {
        setNewPersonPhoto(data.photo_url);
      }
    } catch (err) {
      console.error('Person photo upload error:', err);
      const detail =
        err?.response?.data?.detail ||
        'No face detected in the uploaded photo. Please upload a clear photo showing the person\'s face.';
      setPersonPhotoError(detail);
      setNewPersonPhoto('');
    } finally {
      setPersonPhotoLoading(false);
      if (e.target) e.target.value = '';
    }
  };

  // Reset Patient Data Modal State
  const [showResetModal, setShowResetModal] = useState(false);
  const [confirmDeleteInput, setConfirmDeleteInput] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [resetFeedback, setResetFeedback] = useState({ type: '', message: '' });

  const handleExecuteReset = async () => {
    if (confirmDeleteInput.trim().toUpperCase() !== 'DELETE') return;
    setIsResetting(true);
    setResetFeedback({ type: '', message: '' });

    try {
      const res = await resetPatientData('DELETE');
      setResetFeedback({
        type: 'success',
        message: res.message || 'All patient data has been successfully cleared and profile re-initialized.',
      });
      // Clear local memory form states
      setTitle('');
      setPhotoFile(null);
      setPhotoPreview('');
      setUploadedUrl('');
      setAiStory('');
      setAnecdote('');
      setNewPersonName('');

      if (onDataChanged) {
        await onDataChanged();
      }
    } catch (err) {
      console.error('Reset error:', err);
      const detail = err?.response?.data?.detail || err?.message || 'Could not reset patient data.';
      setResetFeedback({ type: 'error', message: detail });
    } finally {
      setIsResetting(false);
    }
  };

  const handlePhotoSelected = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
    setIsUploading(true);
    setSaveSuccessMsg('');

    try {
      const uploadRes = await uploadMemoryPhoto(file);
      setUploadedUrl(uploadRes.image_url);

      if (uploadRes.detected_people?.length > 0) {
        setDetectedPeople(uploadRes.detected_people);
        setTaggedPeople(uploadRes.detected_people_str);
      }

      // Auto-populate from EXIF metadata
      if (uploadRes.exif?.has_exif) {
        setExifInfo(uploadRes.exif);
        if (uploadRes.exif.date_occurred && !dateOccurred) {
          setDateOccurred(uploadRes.exif.date_occurred);
        }
        if (uploadRes.exif.era) {
          setTimeAnchor(uploadRes.exif.era);
        }
        if (uploadRes.exif.location && !location) {
          setLocation(uploadRes.exif.location);
        }
        if (uploadRes.exif.latitude != null && uploadRes.exif.longitude != null) {
          setLatitude(uploadRes.exif.latitude);
          setLongitude(uploadRes.exif.longitude);
        }
      }
    } catch (err) {
      console.error('Error uploading photo:', err);
    } finally {
      setIsUploading(false);
    }
  };

  const handleAutoGenerateStory = async () => {
    if (!title.trim()) {
      alert('Please enter a memory title first (e.g. Afternoon Tea with Sarah)');
      return;
    }

    setIsGeneratingStory(true);
    try {
      const res = await generateStory({
        title,
        tagged_people: taggedPeople,
        location,
        latitude,
        longitude,
        date_occurred: dateOccurred,
        category,
        anecdote,
      });
      setAiStory(res.story);
    } catch (err) {
      console.error('Error generating story:', err);
    } finally {
      setIsGeneratingStory(false);
    }
  };

  const toggleTaggedPerson = (personName) => {
    const selected = (taggedPeople || '').split(',').map((name) => name.trim()).filter(Boolean);
    const next = selected.includes(personName)
      ? selected.filter((name) => name !== personName)
      : [...selected, personName];
    setTaggedPeople(next.join(', '));
  };

  const handleSaveMemory = async (e) => {
    e.preventDefault();
    if (memorySubmitLock.current) return;
    if (!title.trim()) return;

    memorySubmitLock.current = true;
    setIsSavingMemory(true);
    setSaveSuccessMsg('');
    setSaveErrorMsg('');
    try {
      await createMemory({
        title,
        description: anecdote || title,
        ai_story: aiStory || anecdote || title,
        date_occurred: dateOccurred,
        era: timeAnchor,
        location,
        latitude,
        longitude,
        category,
        image_url: uploadedUrl || null,
        tagged_people: taggedPeople,
        emotions: 'Warm, Loving, Peaceful',
      });

      setSaveSuccessMsg(`Memory "${title}" saved to ${patientName}'s vault!`);
      // Reset form
      setTitle('');
      setPhotoFile(null);
      setPhotoPreview('');
      setUploadedUrl('');
      setDetectedPeople([]);
      setExifInfo(null);
      setTaggedPeople('');
      setDateOccurred('');
      setLocation('');
      setLatitude(null);
      setLongitude(null);
      setAnecdote('');
      setAiStory('');

      if (onDataChanged) await onDataChanged();
    } catch (err) {
      console.error('Error saving memory:', err);
      setSaveErrorMsg(err?.response?.data?.detail || 'Could not save this memory. Please try again.');
    } finally {
      memorySubmitLock.current = false;
      setIsSavingMemory(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm(`Are you sure you want to remove this memory from ${patientName}’s vault?`)) {
      try {
        await deleteMemory(id);
        if (onDataChanged) await onDataChanged();
      } catch (err) {
        console.error('Error deleting memory:', err);
        alert(err?.response?.data?.detail || 'Could not remove this memory. Please try again.');
      }
    }
  };

  const handleEditPerson = (person) => {
    setEditingPerson(person);
    setNewPersonName(person.name || '');
    setNewPersonRole(person.relationship || '');
    setNewPersonGender(person.gender || '');
    setNewPersonDob(person.date_of_birth || '');
    setNewPersonAge(person.age == null ? '' : String(person.age));
    setNewPersonBio(person.bio || '');
    setNewPersonMemories(person.key_memories_summary || '');
    setNewPersonPhone(person.phone_number || '');
    setNewPersonPhoto(person.photo_url || '');
    setPersonSaveError('');
    setPersonSaveSuccess('');
    setActiveSubTab('people');
  };

  const handleDeletePerson = async (person) => {
    if (!person?.id || !window.confirm(`Remove ${person.name} from ${patientName}'s loved ones? This cannot be undone.`)) return;
    setPersonSaveError('');
    try {
      await deletePerson(person.id);
      if (onDataChanged) await onDataChanged();
    } catch (err) {
      console.error('Error deleting loved one:', err);
      setPersonSaveError(err?.response?.data?.detail || 'Could not remove this loved one. Please try again.');
    }
  };

  const handleSavePerson = async (e) => {
    e.preventDefault();
    if (personSubmitLock.current) return;
    if (!newPersonName.trim() || !newPersonRole.trim()) return;

    personSubmitLock.current = true;
    setIsSavingPerson(true);
    setPersonSaveSuccess('');
    setPersonSaveError('');
    try {
      const personData = {
        ...(editingPerson || {}),
        name: newPersonName,
        relationship: newPersonRole,
        gender: newPersonGender || null,
        date_of_birth: newPersonDob || null,
        age: newPersonAge ? parseInt(newPersonAge, 10) : null,
        bio: newPersonBio,
        key_memories_summary: newPersonMemories,
        phone_number: newPersonPhone,
        photo_url: newPersonPhoto || editingPerson?.photo_url || (
          editingPerson ? null : 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80'
        ),
        last_seen: editingPerson?.last_seen || 'Recently',
      };
      if (editingPerson) await updatePerson(editingPerson.id, personData);
      else await createPerson(personData);

      setPersonSaveSuccess(editingPerson ? `Updated ${newPersonName} in ${patientName}’s familiar circle.` : `Added ${newPersonName} to ${patientName}’s familiar circle!`);
      setEditingPerson(null);
      setNewPersonName('');
      setNewPersonRole('');
      setNewPersonGender('');
      setNewPersonDob('');
      setNewPersonAge('');
      setNewPersonBio('');
      setNewPersonMemories('');
      setNewPersonPhone('');
      setNewPersonPhoto('');

      if (onDataChanged) await onDataChanged();
    } catch (err) {
      console.error('Error saving person:', err);
      setPersonSaveError(err?.response?.data?.detail || 'Could not add this loved one. Please try again.');
    } finally {
      personSubmitLock.current = false;
      setIsSavingPerson(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="bg-white rounded-2xl p-6 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
            <Heart className="w-3.5 h-3.5 fill-[#89BE88] text-[#89BE88]" />
            <span>Caregiver & Family Portal</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#37384F] tracking-tight">
            {orientation?.id ? `Managing ${patientName}'s Memory Vault` : 'Caregiver Workspace (No Active Patient)'}
          </h2>
          <p className="text-xs text-[#9AA5B5] mt-0.5 max-w-xl">
            {orientation?.id
              ? `Upload family photos, verify face tags, draft comforting stories, and customize ${patientName}'s cognitive features.`
              : 'All patient data has been deleted. Create a new patient profile or set up routines and family memories.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          {orientation?.id && (
            <button
              onClick={() => setIsPinSettingsOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#F4F8F2] hover:bg-[#EAF3E8] border border-[#DDEBDD] text-[#4A7B49] font-bold text-xs transition flex items-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Change PIN</span>
            </button>
          )}
          {orientation?.id ? (
            onOpenProfileSettings && (
              <button
                onClick={onOpenProfileSettings}
                className="px-3.5 py-2 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] font-bold text-xs shadow-xs transition flex items-center gap-1.5"
              >
                <Settings className="w-3.5 h-3.5 text-[#89BE88]" />
                <span>Patient Profile & Permissions</span>
              </button>
            )
          ) : (
            onOpenAddPatient && (
              <button
                onClick={onOpenAddPatient}
                className="px-3.5 py-2 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Patient Profile</span>
              </button>
            )
          )}

          {/* Delete / Reset All Patient Data Button */}
          <button
            onClick={() => {
              setConfirmDeleteInput('');
              setResetFeedback({ type: '', message: '' });
              setShowResetModal(true);
            }}
            className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-bold text-xs shadow-xs transition flex items-center gap-1.5"
            title="Purge all patient memories, loved ones, and records"
          >
            <Trash2 className="w-3.5 h-3.5 text-red-600" />
            <span>Reset All Data</span>
          </button>

          <button
            onClick={onSwitchToPatientView}
            className="px-4 py-2 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs shadow-xs transition"
          >
            Switch to Patient View
          </button>
        </div>
      </div>

      {/* Subtabs */}
      <div className="flex items-center gap-1.5 border-b border-[#EAEAEC] pb-3 overflow-x-auto custom-scrollbar">
        <button
          onClick={() => setActiveSubTab('upload')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'upload'
              ? 'bg-[#89BE88] text-white shadow-xs'
              : 'text-[#37384F] hover:bg-[#F7F7F5]'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload & Craft Story</span>
        </button>
        <button
          onClick={() => setActiveSubTab('manage')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'manage'
              ? 'bg-[#89BE88] text-white shadow-xs'
              : 'text-[#37384F] hover:bg-[#F7F7F5]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Memories ({memories.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('people')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'people'
              ? 'bg-[#89BE88] text-white shadow-xs'
              : 'text-[#37384F] hover:bg-[#F7F7F5]'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Loved Ones ({people.length})</span>
        </button>
        <button
          onClick={() => setActiveSubTab('medications')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'medications'
              ? 'bg-[#89BE88] text-white shadow-xs'
              : 'text-[#37384F] hover:bg-[#F7F7F5]'
          }`}
        >
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Medications</span>
        </button>
        <button
          onClick={() => setActiveSubTab('mood')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'mood'
              ? 'bg-[#89BE88] text-white shadow-xs'
              : 'text-[#37384F] hover:bg-[#F7F7F5]'
          }`}
        >
          <Heart className="w-3.5 h-3.5" />
          <span>Mood Check-ins</span>
        </button>
        <button
          onClick={() => setActiveSubTab('calendar')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 ${
            activeSubTab === 'calendar'
              ? 'bg-[#89BE88] text-white shadow-xs'
              : 'text-[#37384F] hover:bg-[#F7F7F5]'
          }`}
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Routines & Calendar</span>
        </button>
      </div>

      {/* Tab 1: Upload & Craft Story */}
      {activeSubTab === 'upload' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Upload Family Photo & Generate Memory Story
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              The AI will automatically scan for familiar faces and generate a gentle 2nd-person narrative for {patientName}.
            </p>
          </div>

          {saveSuccessMsg && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}
          {saveErrorMsg && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">{saveErrorMsg}</p>}

          <form onSubmit={handleSaveMemory} className="space-y-6">
            {/* Image Dropzone */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Photo Upload
                </label>
                <div className="relative rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#89BE88] bg-slate-50/50 aspect-square flex flex-col items-center justify-center p-4 text-center cursor-pointer transition overflow-hidden">
                  {photoPreview ? (
                    <img
                      src={photoPreview}
                      alt="Preview"
                      className="w-full h-full object-cover rounded-xl"
                    />
                  ) : (
                    <div className="space-y-2">
                      <Upload className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="text-xs font-bold text-slate-700">Click to Select Photo</p>
                      <p className="text-[10px] text-slate-400">JPG, PNG from your camera or phone</p>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelected}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>

                {isUploading && (
                  <p className="text-xs font-bold text-rose-600 animate-pulse mt-2 text-center">
                    Analyzing faces with local AI...
                  </p>
                )}

                {/* Auto-detected Face tags */}
                {detectedPeople.length > 0 && (
                  <div className="mt-3 p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1">
                    <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                      Faces Auto-Detected:
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {detectedPeople.map((p, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-full bg-emerald-200 text-emerald-900 text-xs font-bold"
                        >
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Auto-detected EXIF Metadata Card */}
                {exifInfo?.has_exif && (
                  <div className="mt-3 p-3 bg-rose-50 rounded-xl border border-rose-200 space-y-1 text-xs animate-fade-in">
                    <div className="flex items-center gap-1.5 text-rose-800 font-bold text-[11px] uppercase tracking-wider">
                      <Sparkles className="w-3.5 h-3.5 text-rose-500" />
                      <span>EXIF Auto-Extracted:</span>
                    </div>
                    <div className="text-slate-700 text-xs space-y-0.5 mt-1 font-medium">
                      {exifInfo.date_occurred && (
                        <p>📅 Taken: <strong>{exifInfo.date_occurred}</strong></p>
                      )}
                      {exifInfo.location && (
                        <p>📍 Place: <strong>{exifInfo.location}</strong></p>
                      )}
                      {exifInfo.era && (
                        <p>⏳ Era: <strong>{exifInfo.era}</strong></p>
                      )}
                      {exifInfo.camera_model && (
                        <p className="text-[10px] text-slate-500">📷 Device: {exifInfo.camera_model}</p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Memory Details Form */}
              <div className="md:col-span-2 space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Memory Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Time-Anchor Era
                    </label>
                    <select
                      value={timeAnchor}
                      onChange={(e) => setTimeAnchor(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm bg-white font-medium"
                    >
                      <option value="This Week & Recent Days">🌸 This Week & Recent Days</option>
                      <option value="Recent Years & Trips">☀️ Recent Years & Trips</option>
                      <option value="Family Years">🏡 Family Years</option>
                      <option value="Youth & Early Life">🎓 Youth & Early Life</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Approximate Date
                    </label>
                    <input
                      type="text"
                      value={dateOccurred}
                      onChange={(e) => setDateOccurred(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Location
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                    />
                    <CoordinatePicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => {
                      setLatitude(lat);
                      setLongitude(lng);
                    }} />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Tagged People
                    </label>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setIsPeoplePickerOpen((open) => !open)}
                        aria-expanded={isPeoplePickerOpen}
                        className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-left text-sm text-slate-700 hover:border-[#89BE88] focus:outline-none focus:ring-2 focus:ring-[#89BE88]"
                      >
                        <span className="truncate">
                          {selectedTaggedPeople.length === 0
                            ? 'No one selected'
                            : selectedTaggedPeople.length === 1
                              ? selectedTaggedPeople[0]
                              : `${selectedTaggedPeople.length} loved ones selected`}
                        </span>
                        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${isPeoplePickerOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {isPeoplePickerOpen && (
                        <div className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                          <div className="relative border-b border-slate-100 p-2">
                            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <input
                              type="search"
                              name="caregiver-loved-one-search"
                              autoComplete="new-password"
                              value={peopleSearch}
                              onChange={(event) => setPeopleSearch(event.target.value)}
                              aria-label="Search loved ones"
                              placeholder="Search loved ones..."
                              className="w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/30"
                            />
                          </div>
                          <div className="max-h-52 overflow-y-auto p-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setTaggedPeople('');
                                setIsPeoplePickerOpen(false);
                                setPeopleSearch('');
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[#89BE88]/10 ${selectedTaggedPeople.length === 0 ? 'font-semibold text-[#4A7B49]' : 'text-slate-700'}`}
                            >
                              <span>No one</span>
                              {selectedTaggedPeople.length === 0 && <Check className="h-4 w-4" />}
                            </button>
                            {filteredLovedOnes.map((person) => {
                              const isSelected = selectedTaggedPeople.includes(person.name);
                              return (
                                <button
                                  key={person.id ?? person.name}
                                  type="button"
                                  onClick={() => toggleTaggedPerson(person.name)}
                                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-[#89BE88]/10 ${isSelected ? 'font-semibold text-[#4A7B49]' : 'text-slate-700'}`}
                                >
                                  <span className="min-w-0 truncate">
                                    {person.name}
                                    {person.relationship ? <span className="ml-1 text-xs text-slate-400">· {person.relationship}</span> : null}
                                  </span>
                                  {isSelected && <Check className="h-4 w-4 shrink-0" />}
                                </button>
                              );
                            })}
                            {filteredLovedOnes.length === 0 && (
                              <p className="px-3 py-4 text-center text-xs text-slate-500">
                                {people.length ? 'No loved ones match that search.' : 'No loved ones have been added yet.'}
                              </p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Quick Personal Anecdote / Notes
                  </label>
                  <input
                    type="text"
                    value={anecdote}
                    onChange={(e) => setAnecdote(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                  />
                </div>

                {/* AI Story Generation Trigger */}
                <div className="pt-2">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                      Contextual AI Story (What Happened)
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGenerateStory}
                      disabled={isGeneratingStory}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#89BE88] to-[#5F965E] text-white text-xs font-bold hover:shadow-xs transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{isGeneratingStory ? 'Crafting Story...' : 'Generate AI Story'}</span>
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    value={aiStory}
                    onChange={(e) => setAiStory(e.target.value)}
                    placeholder={`Click 'Generate AI Story' or write a loving 2nd-person story for ${patientName}...`}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-serif-warm"
                  />
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <button
                type="submit"
                disabled={isSavingMemory}
                className="px-6 py-3 rounded-2xl bg-[#89BE88] hover:bg-[#7FAF7E] disabled:cursor-not-allowed disabled:opacity-60 text-white font-bold text-sm shadow-md transition flex items-center gap-2"
              >
                {isSavingMemory ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{isSavingMemory ? 'Saving memory…' : `Publish to ${patientName}'s Vault`}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: Manage Existing Memories */}
      {activeSubTab === 'manage' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
          <h2 className="text-xl font-bold text-slate-900">Existing Memory Entries</h2>
          <p className="text-xs text-slate-500">
              Edit saved details or remove memories from the vault.
          </p>

          {memories.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center font-medium">No memories have been added yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {memories.map((mem) => (
                <div key={mem.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                      {mem.image_url ? (
                        <img
                          src={formatImageUrl(mem.image_url)}
                          alt={mem.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-400">
                          <ImageIcon className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{mem.title}</h4>
                      <p className="text-xs text-slate-500">
                        {mem.era} • {mem.date_occurred} • {mem.tagged_people || 'Family'}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEditingMemory(mem)}
                      className="rounded-xl p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                      title="Edit memory"
                      aria-label={`Edit ${mem.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(mem.id)}
                      className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition"
                      title="Remove memory"
                      aria-label={`Remove ${mem.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Add/Manage Loved Ones */}
      {activeSubTab === 'people' && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900">{editingPerson ? `Edit ${editingPerson.name}` : 'Add New Loved One to Directory'}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter their name, relationship role (*e.g. Your Daughter, Primary Caregiver*), and photo so the face recognizer and companion can guide {patientName}.
            </p>
          </div>

          {personSaveSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <span>{personSaveSuccess}</span>
            </div>
          )}
          {personSaveError && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-semibold text-rose-700">{personSaveError}</p>}

          <form onSubmit={handleSavePerson} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Relationship Role *
              </label>
              <input
                type="text"
                required
                value={newPersonRole}
                onChange={(e) => setNewPersonRole(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-sm"
              />
            </div>

            {/* Gender, Date of Birth, Age row */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Gender
              </label>
              <select
                value={newPersonGender}
                onChange={(e) => setNewPersonGender(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-[#89BE88] text-sm"
              >
                <option value="">Select Gender...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={newPersonDob}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewPersonDob(val);
                    if (val) {
                      const calculated = calculateAgeFromDob(val);
                      setNewPersonAge(calculated !== '' ? String(calculated) : '');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                  <span>Age</span>
                  {newPersonAge && <span className="text-[10px] text-[#4A7B49] font-semibold lowercase">calc</span>}
                </label>
                <input
                  type="number"
                  min="0"
                  max="130"
                  value={newPersonAge}
                  onChange={(e) => setNewPersonAge(e.target.value)}
                  placeholder="Age"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-sm"
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Who They Are (Gentle Context)
              </label>
              <input
                type="text"
                value={newPersonBio}
                onChange={(e) => setNewPersonBio(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={newPersonPhone}
                onChange={(e) => setNewPersonPhone(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                Portrait Photo
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  {newPersonPhoto && (
                    <div className="w-10 h-10 rounded-xl overflow-hidden border border-[#89BE88] shrink-0 bg-white shadow-xs">
                      <img
                        src={formatImageUrl(newPersonPhoto)}
                        alt="Portrait Preview"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 hover:border-[#89BE88] text-xs font-bold text-slate-700 cursor-pointer transition">
                    {personPhotoLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#89BE88]" />
                        <span>Verifying Face...</span>
                      </>
                    ) : (
                      <>
                        <Upload className="w-3.5 h-3.5 text-[#89BE88]" />
                        <span>{newPersonPhoto ? 'Change Photo' : 'Upload Face Photo'}</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={personPhotoLoading}
                      onChange={handlePersonPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={newPersonPhoto}
                    onChange={(e) => {
                      setNewPersonPhoto(e.target.value);
                      setPersonPhotoError('');
                    }}
                    placeholder="or paste image URL"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] text-xs"
                  />
                </div>

                {personPhotoError && (
                  <div className="flex items-start gap-1.5 p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                    <span>{personPhotoError}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="sm:col-span-2 flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSavingPerson}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] disabled:cursor-not-allowed disabled:opacity-60 text-white font-bold text-sm shadow-md transition"
              >
                {isSavingPerson && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSavingPerson ? 'Saving loved one…' : editingPerson ? 'Save Loved One' : 'Add Person to Family Circle'}
              </button>
              {editingPerson && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPerson(null);
                    setNewPersonName('');
                    setNewPersonRole('');
                    setNewPersonGender('');
                    setNewPersonDob('');
                    setNewPersonAge('');
                    setNewPersonBio('');
                    setNewPersonMemories('');
                    setNewPersonPhone('');
                    setNewPersonPhoto('');
                  }}
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-bold text-slate-600 transition hover:bg-slate-50"
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          <section className="border-t border-slate-200 pt-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Loved Ones</h3>
                <p className="text-xs text-slate-500">People already saved in {patientName}'s directory.</p>
              </div>
              <span className="rounded-full bg-[#89BE88]/15 px-3 py-1 text-xs font-bold text-[#4A7B49]">
                {people.length}
              </span>
            </div>

            {people.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                No loved ones have been added yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {people.map((person) => (
                  <article key={person.id ?? person.name} className="flex min-w-0 items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#89BE88]/10">
                      <div className="absolute inset-0 flex items-center justify-center text-[#4A7B49]"><Users className="h-5 w-5" /></div>
                      {person.photo_url && (
                        <img
                          src={formatImageUrl(person.photo_url)}
                          alt={person.name}
                          className="relative h-full w-full object-cover"
                          onError={(event) => { event.currentTarget.style.display = 'none'; }}
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="truncate text-sm font-bold text-[#37384F]">{person.name}</h4>
                      <p className="truncate text-xs font-medium text-[#4A7B49]">{person.relationship}</p>
                      {person.bio && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-500">{person.bio}</p>}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleEditPerson(person)}
                        className="rounded-lg p-2 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                        title={`Edit ${person.name}`}
                        aria-label={`Edit ${person.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePerson(person)}
                        className="rounded-lg p-2 text-rose-500 transition hover:bg-rose-50"
                        title={`Remove ${person.name}`}
                        aria-label={`Remove ${person.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Tab 4: Medications */}
      {activeSubTab === 'medications' && (
        <CaregiverMedicationTab
          patientName={patientName}
          onDataChanged={onDataChanged}
        />
      )}

      {activeSubTab === 'mood' && (
        <CaregiverMoodHistory patientName={patientName} />
      )}

      {/* Tab 5: Routines & Calendar */}
      {activeSubTab === 'calendar' && (
        <RoutineCalendar
          patientName={patientName}
          mode="caregiver"
          onOpenLocation={onOpenLocation}
        />
      )}

      {/* Delete / Reset All Patient Data Confirmation Modal */}
      {showResetModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in select-none"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isResetting) setShowResetModal(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 border border-[#EAEAEC] shadow-2xl space-y-5 text-center relative">
            <button
              onClick={() => setShowResetModal(false)}
              disabled={isResetting}
              className="absolute top-4 right-4 p-2 rounded-xl text-[#9AA5B5] hover:text-[#37384F] transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 rounded-2xl bg-red-100 text-red-600 flex items-center justify-center mx-auto shadow-xs">
              <ShieldAlert className="w-7 h-7 text-red-600" />
            </div>

            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold text-[#37384F]">
                Delete / Reset All Patient Data?
              </h3>
              <p className="text-xs text-[#9AA5B5] leading-relaxed">
                This will permanently purge all uploaded memories, loved ones in Who's Who, medication logs, routines, and calendar records.
              </p>
            </div>

            {/* Warning callout */}
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-left text-xs text-red-900 space-y-1">
              <span className="font-bold block">Warning: This action cannot be undone.</span>
              <p className="text-[11px] text-red-700 leading-normal">
                Patient profile (id: 1) will be re-initialized with fresh default orientation settings.
              </p>
            </div>

            {/* Reset Feedback Notification */}
            {resetFeedback.message && (
              <div
                className={`p-3.5 rounded-2xl text-xs font-semibold text-left flex items-center gap-2 animate-fade-in ${
                  resetFeedback.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    : 'bg-red-50 border border-red-200 text-red-900'
                }`}
              >
                {resetFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                )}
                <span>{resetFeedback.message}</span>
              </div>
            )}

            {/* Input Confirmation Phrase */}
            {resetFeedback.type !== 'success' && (
              <div className="space-y-2 text-left pt-1">
                <label className="block text-xs font-bold text-[#37384F]">
                  Type <span className="text-red-600 font-extrabold">DELETE</span> to confirm:
                </label>
                <input
                  type="text"
                  value={confirmDeleteInput}
                  onChange={(e) => setConfirmDeleteInput(e.target.value)}
                  placeholder="DELETE"
                  disabled={isResetting}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#EAEAEC] focus:border-red-400 focus:ring-2 focus:ring-red-100 text-sm font-bold tracking-wider text-[#37384F] uppercase outline-none"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                disabled={isResetting}
                className="flex-1 py-2.5 rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] hover:bg-white text-xs font-bold text-[#37384F] transition"
              >
                {resetFeedback.type === 'success' ? 'Close' : 'Cancel'}
              </button>

              {resetFeedback.type !== 'success' && (
                <button
                  type="button"
                  onClick={handleExecuteReset}
                  disabled={confirmDeleteInput.trim().toUpperCase() !== 'DELETE' || isResetting}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white font-bold text-xs shadow-md transition flex items-center justify-center gap-1.5"
                >
                  {isResetting ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Resetting...</span>
                    </>
                  ) : (
                    <span>Permanently Delete</span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      <CaregiverPinSettingsModal
        isOpen={isPinSettingsOpen}
        onClose={() => setIsPinSettingsOpen(false)}
      />
      {editingMemory && (
        <EditMemoryModal
          memory={editingMemory}
          onClose={() => setEditingMemory(null)}
          onSaved={onDataChanged}
        />
      )}
    </div>
  );
}
