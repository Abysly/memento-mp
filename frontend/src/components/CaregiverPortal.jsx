import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import {
  uploadMemoryPhoto,
  generateStory,
  createMemory,
  deleteMemory,
  createPerson,
  uploadPersonPhoto,
  formatImageUrl,
  resetPatientData,
} from '../services/api';
import CaregiverMedicationTab from './CaregiverMedicationTab';
import CaregiverMoodHistory from './CaregiverMoodHistory';
import RoutineCalendar from './RoutineCalendar';
import { calculateAgeFromDob } from './ProfileSettingsModal';
import CaregiverPinSettingsModal from './CaregiverPinSettingsModal';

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

  const handleSaveMemory = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      await createMemory({
        title,
        description: anecdote || title,
        ai_story: aiStory || anecdote || title,
        date_occurred: dateOccurred,
        era: timeAnchor,
        location,
        category,
        image_url:
          uploadedUrl ||
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80',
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

      if (onDataChanged) onDataChanged();
    } catch (err) {
      console.error('Error saving memory:', err);
    }
  };

  const handleDelete = async (id) => {
    if (confirm(`Are you sure you want to remove this memory from ${patientName}’s vault?`)) {
      await deleteMemory(id);
      if (onDataChanged) onDataChanged();
    }
  };

  const handleSavePerson = async (e) => {
    e.preventDefault();
    if (!newPersonName.trim() || !newPersonRole.trim()) return;

    try {
      await createPerson({
        name: newPersonName,
        relationship: newPersonRole,
        gender: newPersonGender || null,
        date_of_birth: newPersonDob || null,
        age: newPersonAge ? parseInt(newPersonAge, 10) : null,
        bio: newPersonBio,
        key_memories_summary: newPersonMemories,
        phone_number: newPersonPhone,
        photo_url:
          newPersonPhoto ||
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
        last_seen: 'Recently',
      });

      setPersonSaveSuccess(`Added ${newPersonName} to ${patientName}’s familiar circle!`);
      setNewPersonName('');
      setNewPersonRole('');
      setNewPersonGender('');
      setNewPersonDob('');
      setNewPersonAge('');
      setNewPersonBio('');
      setNewPersonMemories('');
      setNewPersonPhone('');
      setNewPersonPhoto('');

      if (onDataChanged) onDataChanged();
    } catch (err) {
      console.error('Error saving person:', err);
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
                <span>Edit Patient Profile</span>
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
            View {patientName}'s Screen &rarr;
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

          <form onSubmit={handleSaveMemory} className="space-y-6">
            {/* Image Dropzone */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-1">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                  Photo Upload
                </label>
                <div className="relative rounded-2xl border-2 border-dashed border-slate-300 hover:border-rose-400 bg-slate-50/50 aspect-square flex flex-col items-center justify-center p-4 text-center cursor-pointer transition overflow-hidden">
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
                    placeholder="e.g. Afternoon Tea in the Tea Gardens"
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
                      <option value="Last Summer & Recent Trips (2025–2026)">☀️ Last Summer & Recent Trips</option>
                      <option value="When The Kids Were Growing Up (Family Years)">🏡 Family Years (1980s–1990s)</option>
                      <option value="From Your College & Youth Days (1970s)">🎓 From Your College & Youth Days</option>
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
                      placeholder="e.g. August 2026 or Summer 1994"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                    />
                    <CoordinatePicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng); }} />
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
                      placeholder="e.g. Munnar, Kerala or Maplewood Garden"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Tagged People
                    </label>
                    <input
                      type="text"
                      value={taggedPeople}
                      onChange={(e) => setTaggedPeople(e.target.value)}
                      placeholder="e.g. Hari (Your Nephew), Abhijith (Your Grandson)"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm"
                    />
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
                    placeholder="e.g. We had warm cardamom tea and laughed as the mountain clouds lifted."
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
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-amber-500 text-white text-xs font-bold hover:shadow-xs transition"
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
                className="px-6 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md transition flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Publish to {patientName}'s Vault</span>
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
            Review or remove past memories if details need correcting.
          </p>

          {memories.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center font-medium">No memories have been added yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {memories.map((mem) => (
                <div key={mem.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl overflow-hidden bg-slate-100 shrink-0">
                      <img
                        src={formatImageUrl(mem.image_url)}
                        alt={mem.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{mem.title}</h4>
                      <p className="text-xs text-slate-500">
                        {mem.era} • {mem.date_occurred} • {mem.tagged_people || 'Family'}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(mem.id)}
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition"
                    title="Remove memory"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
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
            <h2 className="text-xl font-bold text-slate-900">Add New Loved One to Directory</h2>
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
                placeholder="e.g. David Vance"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-sm"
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
                placeholder="e.g. Your Son, Your Physical Therapist"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-sm"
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
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 text-sm"
              >
                <option value="">Select Gender...</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Non-binary">Non-binary</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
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
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center justify-between">
                  <span>Age</span>
                  {newPersonAge && <span className="text-[10px] text-rose-600 font-semibold lowercase">calc</span>}
                </label>
                <input
                  type="number"
                  min="0"
                  max="130"
                  value={newPersonAge}
                  onChange={(e) => setNewPersonAge(e.target.value)}
                  placeholder="Age"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-sm"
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
                placeholder="e.g. Lives in Portland, calls you every Sunday, loves old jazz music."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-sm"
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
                placeholder="e.g. (555) 678-1234"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-sm"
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
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-rose-400 text-xs"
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
                className="px-6 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md transition"
              >
                Add Person to Family Circle
              </button>
            </div>
          </form>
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
    </div>
  );
}
