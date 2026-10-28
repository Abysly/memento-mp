import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  User,
  Sliders,
  Check,
  Compass,
  Calendar,
  BookOpen,
  Navigation,
  ScanFace,
  Sparkles,
  Gamepad2,
  PlusCircle,
  Volume2,
  HeartHandshake,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Heart,
  Upload,
  Link as LinkIcon,
  Shield,
  Phone,
  MapPin,
  Users,
  Trash2,
} from 'lucide-react';
import {
  getProfiles,
  updateProfile,
  uploadProfileAvatar,
  formatImageUrl,
} from '../services/api';
import { DEFAULT_FEATURES, AVATAR_PRESETS } from '../utils/constants';

const FEATURE_DEFINITIONS = [
  {
    id: 'today',
    title: "Today's Compass",
    description: 'Current time, comforting day orientation, and scheduled daily routine checklist.',
    icon: Compass,
    color: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  {
    id: 'calendar',
    title: 'Routines & Calendar',
    description: 'Daily routines, month/week/day calendar, date-specific events, notes, and reminders.',
    icon: Calendar,
    color: 'text-amber-700 bg-amber-50 border-amber-200',
  },
  {
    id: 'memories',
    title: 'Past Memories & Vault',
    description: 'Photo timeline, comforting personalized stories, and voice story narration.',
    icon: BookOpen,
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
  {
    id: 'people',
    title: "Who's Who (Loved Ones Directory)",
    description: 'Familiar faces with relational context, memory anchors, and family tree graph.',
    icon: Users,
    color: 'text-blue-600 bg-blue-50 border-blue-200',
  },
  {
    id: 'journey',
    title: 'Safe Zone & Journey Map',
    description: 'Live safe perimeter tracking, wander history, and gentle return-home route.',
    icon: Navigation,
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  },
  {
    id: 'scanner',
    title: 'Face Scanner',
    description: 'Camera and photo facial recognition for instant familiar identity identification.',
    icon: ScanFace,
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
  },
  {
    id: 'companion',
    title: 'Ask Memento AI Companion',
    description: 'Warm conversational chat assistant for reassurance and recall questions.',
    icon: Sparkles,
    color: 'text-purple-600 bg-purple-50 border-purple-200',
  },
  {
    id: 'games',
    title: 'Memory Games Hub',
    description: 'Engaging memory quiz, card match exercises, sliding tile puzzles, and gentle sudoku.',
    icon: Gamepad2,
    color: 'text-teal-600 bg-teal-50 border-teal-200',
  },
  {
    id: 'addMemory',
    title: 'Patient can add and edit memories',
    description: 'Allow the patient to add new memories and edit existing Memory Vault entries.',
    icon: PlusCircle,
    color: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  {
    id: 'addLovedOnes',
    title: 'Patient can add and edit loved ones',
    description: 'Allow the patient to add loved ones and edit their Who’s Who profiles.',
    icon: Users,
    color: 'text-blue-600 bg-blue-50 border-blue-200',
  },
  {
    id: 'deleteMemories',
    title: 'Patient can delete memories',
    description: 'Allow the patient to permanently remove memories from the Memory Vault.',
    icon: Trash2,
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
  {
    id: 'deleteLovedOnes',
    title: 'Patient can delete loved ones',
    description: 'Allow the patient to permanently remove loved-one profiles from Who’s Who.',
    icon: Trash2,
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
  {
    id: 'voice',
    title: 'Voice Narration & Audio Controls',
    description: 'Speech synthesis reading titles, orientations, and memory stories aloud.',
    icon: Volume2,
    color: 'text-teal-600 bg-teal-50 border-teal-200',
  },
  {
    id: 'reassurance',
    title: 'Need Reassurance Calming Button',
    description: 'Emergency grounding button for calming words, identity orientation, and emergency contact.',
    icon: HeartHandshake,
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
];

export const calculateAgeFromDob = (dobString) => {
  if (!dobString) return '';
  const birthDate = new Date(dobString);
  if (isNaN(birthDate.getTime())) return '';
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : '';
};

function ProfilePhotoPicker({ value, onChange, label = 'Patient Avatar Photo' }) {
  const [sourceMode, setSourceMode] = useState(() => {
    if (!value) return 'upload';
    if (value.startsWith('/static/') || value.startsWith('blob:')) return 'upload';
    const isPreset = AVATAR_PRESETS.some((p) => p.url === value);
    if (isPreset) return 'preset';
    return 'link';
  });

  const [linkInput, setLinkInput] = useState(() =>
    value && !AVATAR_PRESETS.some((p) => p.url === value) && !value.startsWith('/static/')
      ? value
      : ''
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!value) return;
    const isPreset = AVATAR_PRESETS.some((p) => p.url === value);
    if (value.startsWith('/static/')) {
      setSourceMode('upload');
    } else if (isPreset) {
      setSourceMode('preset');
    } else {
      setLinkInput(value);
      setSourceMode('link');
    }
  }, [value]);

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    setUploadError('');

    try {
      const data = await uploadProfileAvatar(file);
      if (data?.image_url) {
        onChange(data.image_url);
        setSourceMode('upload');
      }
    } catch (err) {
      console.error('Avatar upload error:', err);
      const detail = err?.response?.data?.detail || err?.message || 'Failed to upload photo.';
      setUploadError(detail);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLinkChange = (e) => {
    const val = e.target.value;
    setLinkInput(val);
    onChange(val);
  };

  return (
    <div className="space-y-3 bg-[#F7F7F5] p-4 rounded-2xl border border-[#EAEAEC]">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider">
          {label}
        </label>
        <div className="inline-flex rounded-xl bg-white p-1 border border-[#EAEAEC] shadow-xs">
          <button
            type="button"
            onClick={() => setSourceMode('upload')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              sourceMode === 'upload'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => setSourceMode('preset')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              sourceMode === 'preset'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            Presets
          </button>
          <button
            type="button"
            onClick={() => setSourceMode('link')}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
              sourceMode === 'link'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            Link URL
          </button>
        </div>
      </div>

      {/* Preview with mode selector */}
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#89BE88] shrink-0 bg-white shadow-sm">
          <img
            src={formatImageUrl(value)}
            alt="Profile Avatar"
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = AVATAR_PRESETS[0].url;
            }}
          />
        </div>

        <div className="flex-1">
          {sourceMode === 'upload' && (
            <div className="space-y-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                id="single-patient-avatar-file"
              />
              <label
                htmlFor="single-patient-avatar-file"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-[#EAEAEC] hover:border-[#89BE88] hover:bg-[#89BE88]/5 text-xs font-semibold text-[#37384F] cursor-pointer shadow-xs transition"
              >
                {isUploading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-[#89BE88]" />
                    <span>Uploading photo...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-[#89BE88]" />
                    <span>Choose Photo from Device</span>
                  </>
                )}
              </label>
              {uploadError && (
                <div className="flex items-start gap-1.5 p-2 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
                  <span>{uploadError}</span>
                </div>
              )}
            </div>
          )}

          {sourceMode === 'preset' && (
            <div className="flex flex-wrap gap-2">
              {AVATAR_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onChange(preset.url)}
                  className={`w-10 h-10 rounded-xl overflow-hidden border-2 transition-all relative ${
                    value === preset.url
                      ? 'border-[#89BE88] ring-2 ring-[#89BE88]/30 scale-105'
                      : 'border-transparent hover:border-[#9AA5B5]'
                  }`}
                  title={preset.label}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover"
                  />
                  {value === preset.url && (
                    <div className="absolute inset-0 bg-[#89BE88]/30 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 text-white" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}

          {sourceMode === 'link' && (
            <div className="relative">
              <LinkIcon className="w-3.5 h-3.5 text-[#9AA5B5] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="url"
                value={linkInput}
                onChange={handleLinkChange}
                className="w-full pl-8 pr-4 py-2 rounded-xl border border-[#EAEAEC] bg-white text-xs outline-none focus:border-[#89BE88]"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ProfileSettingsModal({
  isOpen,
  onClose,
  enabledFeatures = DEFAULT_FEATURES,
  onUpdateFeatures,
  onProfileChanged,
}) {
  const [activeTab, setActiveTab] = useState('profile'); // 'profile' | 'features'
  const [profileId, setProfileId] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const saveLock = useRef(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Single Patient Identity Fields
  const [fullName, setFullName] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [gender, setGender] = useState('Female');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [age, setAge] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(AVATAR_PRESETS[0].url);
  const [diagnosisStage, setDiagnosisStage] = useState('Mild Cognitive Support');
  const [homeAddress, setHomeAddress] = useState('');
  const [roomDetails, setRoomDetails] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRelation, setContactRelation] = useState('');
  const [caregiverNote, setCaregiverNote] = useState('');

  // Feature toggles
  const [features, setFeatures] = useState({ ...DEFAULT_FEATURES, ...enabledFeatures });

  const populateForm = useCallback((p) => {
    if (!p) return;
    setProfileId(p.id || 1);
    setFullName(p.full_name || p.patient_name || '');
    setPreferredName(p.preferred_name || '');
    setGender(p.gender || 'Female');
    setDateOfBirth(p.date_of_birth || '');
    setAge(
      p.age !== undefined && p.age !== null
        ? String(p.age)
        : p.date_of_birth
        ? String(calculateAgeFromDob(p.date_of_birth))
        : ''
    );
    setAvatarUrl(p.avatar_url || AVATAR_PRESETS[0].url);
    setDiagnosisStage(p.diagnosis_stage || 'Mild Cognitive Support');
    setHomeAddress(p.home_address || '');
    setRoomDetails(p.room_details || '');
    setContactName(p.emergency_contact_name || '');
    setContactPhone(p.emergency_contact_phone || '');
    setContactRelation(p.emergency_contact_relation || 'Daughter');
    setCaregiverNote(p.caregiver_note || '');

    if (p.enabled_features) {
      try {
        const parsed = typeof p.enabled_features === 'string' ? JSON.parse(p.enabled_features) : p.enabled_features;
        setFeatures((prev) => ({ ...prev, ...parsed }));
      } catch (e) {
        console.warn('Could not parse enabled_features:', e);
      }
    }
  }, []);

  const loadPrimaryProfile = useCallback(async () => {
    setIsLoading(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const data = await getProfiles();
      const primary = Array.isArray(data) && data.length > 0 ? data[0] : null;
      if (primary) {
        populateForm(primary);
      }
    } catch (err) {
      console.error('Failed to load profile:', err);
      setStatusMsg({ type: 'error', text: 'Could not load patient profile from server.' });
    } finally {
      setIsLoading(false);
    }
  }, [populateForm]);

  useEffect(() => {
    if (isOpen) {
      loadPrimaryProfile();
    }
  }, [isOpen, loadPrimaryProfile]);

  const handleDobChange = (e) => {
    const val = e.target.value;
    setDateOfBirth(val);
    const computed = calculateAgeFromDob(val);
    if (computed !== '') {
      setAge(String(computed));
    }
  };

  const handleSaveProfile = async (e) => {
    e?.preventDefault();
    if (saveLock.current) return;
    saveLock.current = true;
    setIsSaving(true);
    setStatusMsg({ type: '', text: '' });

    try {
      const payload = {
        full_name: fullName.trim(),
        preferred_name: preferredName.trim() || fullName.trim(),
        gender,
        date_of_birth: dateOfBirth || null,
        age: age ? parseInt(age, 10) : null,
        avatar_url: avatarUrl,
        diagnosis_stage: diagnosisStage,
        home_address: homeAddress.trim(),
        room_details: roomDetails.trim(),
        emergency_contact_name: contactName.trim(),
        emergency_contact_phone: contactPhone.trim(),
        emergency_contact_relation: contactRelation.trim(),
        caregiver_note: caregiverNote.trim(),
        is_active: true,
        enabled_features: JSON.stringify(features),
      };

      const updated = await updateProfile(profileId, payload);
      populateForm(updated);
      setStatusMsg({ type: 'success', text: 'Patient profile updated successfully!' });

      if (onProfileChanged) {
        onProfileChanged(updated);
      }
    } catch (err) {
      console.error('Failed to save profile:', err);
      const detail = err?.response?.data?.detail || err?.message || 'Failed to update profile.';
      setStatusMsg({ type: 'error', text: detail });
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  };

  const handleToggleFeature = (featureId) => {
    setFeatures((prev) => {
      const updated = { ...prev, [featureId]: !prev[featureId] };
      return updated;
    });
  };

  const handleSaveFeatures = async () => {
    if (saveLock.current) return;
    saveLock.current = true;
    setIsSaving(true);
    setStatusMsg({ type: '', text: '' });

    try {
      const payload = {
        enabled_features: JSON.stringify(features),
      };

      const updated = await updateProfile(profileId, payload);
      setStatusMsg({ type: 'success', text: 'Patient access settings saved!' });

      if (onUpdateFeatures) {
        onUpdateFeatures(features);
      }
      if (onProfileChanged) {
        onProfileChanged(updated);
      }
    } catch (err) {
      console.error('Failed to save features:', err);
      setStatusMsg({ type: 'error', text: 'Could not save features.' });
    } finally {
      saveLock.current = false;
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-fade-in select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col border border-[#EAEAEC] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#EAEAEC] flex items-center justify-between shrink-0 bg-[#F7F7F5]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#89BE88] text-white flex items-center justify-center shadow-xs">
              <Shield className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#37384F] tracking-tight">
                Caregiver Profile & Feature Settings
              </h2>
              <p className="text-xs text-[#9AA5B5]">
                Manage primary patient identity, emergency contacts, and active features
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#9AA5B5] hover:text-[#37384F] hover:bg-white transition"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher: Patient Profile vs Feature Toggles */}
        <div className="px-6 pt-3 border-b border-[#EAEAEC] flex items-center gap-2 bg-white shrink-0">
          <button
            onClick={() => {
              setActiveTab('profile');
              setStatusMsg({ type: '', text: '' });
            }}
            className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'profile'
                ? 'border-[#89BE88] text-[#37384F]'
                : 'border-transparent text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            <User className="w-4 h-4 text-[#89BE88]" />
            <span>Patient Identity Details</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('features');
              setStatusMsg({ type: '', text: '' });
            }}
            className={`pb-3 px-3 text-xs sm:text-sm font-bold border-b-2 transition flex items-center gap-2 ${
              activeTab === 'features'
                ? 'border-[#89BE88] text-[#37384F]'
                : 'border-transparent text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            <Sliders className="w-4 h-4 text-[#89BE88]" />
            <span>Features & Patient Permissions</span>
          </button>
        </div>

        {/* Status Message */}
        {statusMsg.text && (
          <div
            className={`mx-6 mt-4 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 animate-fade-in ${
              statusMsg.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                : 'bg-red-50 border border-red-200 text-red-900'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <RefreshCw className="w-8 h-8 text-[#89BE88] animate-spin" />
              <p className="text-xs text-[#9AA5B5]">Loading primary patient profile...</p>
            </div>
          ) : activeTab === 'profile' ? (
            /* TAB 1: Single Patient Identity Form */
            <form onSubmit={handleSaveProfile} className="space-y-5">
              {/* Avatar Selector */}
              <ProfilePhotoPicker
                value={avatarUrl}
                onChange={setAvatarUrl}
                label="Patient Profile Avatar"
              />

              {/* Name & Preferred Name */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Preferred Name / Nickname *
                  </label>
                  <input
                    type="text"
                    required
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  />
                </div>
              </div>

              {/* Gender, DOB & Age */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other / Non-Binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={handleDobChange}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Current Age
                  </label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Auto-calculated"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  />
                </div>
              </div>

              {/* Diagnosis Stage */}
              <div>
                <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                  Cognitive Stage & Support Level
                </label>
                <select
                  value={diagnosisStage}
                  onChange={(e) => setDiagnosisStage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                >
                  <option value="Mild Cognitive Support">Mild Cognitive Support</option>
                  <option value="Early-Stage Memory Care">Early-Stage Memory Care</option>
                  <option value="Moderate Assisted Care">Moderate Assisted Care</option>
                  <option value="Full Reassurance & Grounding">Full Reassurance & Grounding</option>
                </select>
              </div>

              {/* Home Address & Room Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Home Address (Safe Anchor)
                  </label>
                  <input
                    type="text"
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                    Room Details
                  </label>
                  <input
                    type="text"
                    value={roomDetails}
                    onChange={(e) => setRoomDetails(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                  />
                </div>
              </div>

              {/* Emergency Contact */}
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#EAEAEC] space-y-3">
                <span className="text-xs font-bold text-[#37384F] uppercase tracking-wider block flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#89BE88]" />
                  Primary Emergency Contact (Caregiver Link)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#9AA5B5] mb-1">
                      Contact Name
                    </label>
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#9AA5B5] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#9AA5B5] mb-1">
                      Relationship
                    </label>
                    <input
                      type="text"
                      value={contactRelation}
                      onChange={(e) => setContactRelation(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                    />
                  </div>
                </div>
              </div>

              {/* Reassurance Note */}
              <div>
                <label className="block text-xs font-bold text-[#37384F] uppercase tracking-wider mb-1">
                  Loving Reassurance Note
                </label>
                <textarea
                  rows={2}
                  value={caregiverNote}
                  onChange={(e) => setCaregiverNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs sm:text-sm text-[#37384F] focus:outline-none focus:border-[#89BE88]"
                />
                <span className="text-[10px] text-[#9AA5B5]">
                  Shown on Today's Compass board and read aloud during gentle grounding.
                </span>
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7EAF7D] text-white font-bold text-xs shadow-sm transition flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Save Patient Profile</span>
                </button>
              </div>
            </form>
          ) : (
            /* TAB 2: Feature Toggles */
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC] text-xs text-[#9AA5B5]">
                Choose which sections are visible and whether the patient can add, edit, or delete memories and loved ones. Delete permissions start turned off.
              </div>

              <div className="space-y-2.5">
                {FEATURE_DEFINITIONS.map((feat) => {
                  const Icon = feat.icon;
                  const isEnabled = features[feat.id] !== false;

                  return (
                    <div
                      key={feat.id}
                      onClick={() => handleToggleFeature(feat.id)}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                        isEnabled
                          ? 'bg-white border-[#EAEAEC] hover:border-[#89BE88]/50 shadow-xs'
                          : 'bg-[#F7F7F5] border-transparent opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${feat.color}`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-xs sm:text-sm font-bold text-[#37384F] block">
                            {feat.title}
                          </span>
                          <span className="text-[11px] text-[#9AA5B5] leading-tight block">
                            {feat.description}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`w-11 h-6 rounded-full transition-colors relative p-0.5 shrink-0 ${
                          isEnabled ? 'bg-[#89BE88]' : 'bg-slate-300'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                            isEnabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveFeatures}
                  className="px-6 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7EAF7D] text-white font-bold text-xs shadow-sm transition flex items-center gap-2 disabled:opacity-50"
                >
                  {isSaving ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  <span>Save Settings</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
