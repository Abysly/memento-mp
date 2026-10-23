import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  User,
  Users,
  Sliders,
  Check,
  Plus,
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
  Edit2,
  Heart,
  Trash2,
  Upload,
  Link as LinkIcon,
  Camera,
} from 'lucide-react';
import {
  getProfiles,
  updateProfile,
  activateProfile,
  createProfile,
  deleteProfile,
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
    title: 'Recall & Cognitive Games',
    description: 'Engaging memory trivia, who is this photo tests, and card match exercises.',
    icon: Gamepad2,
    color: 'text-teal-600 bg-teal-50 border-teal-200',
  },
  {
    id: 'addMemory',
    title: 'Quick Add Memory Button',
    description: 'Allows rapid photo and audio memory creation directly from the navigation bar.',
    icon: PlusCircle,
    color: 'text-amber-600 bg-amber-50 border-amber-200',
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

function ProfilePhotoPicker({ value, onChange, label = 'Avatar / Profile Photo', accentColor = 'emerald' }) {
  const [sourceMode, setSourceMode] = useState(() => {
    if (!value) return 'upload';
    if (value.startsWith('/static/') || value.startsWith('blob:')) return 'upload';
    const isPreset = AVATAR_PRESETS.some((p) => p.url === value);
    if (isPreset) return 'preset';
    return 'link';
  });

  const [linkInput, setLinkInput] = useState(() => (value && !AVATAR_PRESETS.some((p) => p.url === value) && !value.startsWith('/static/') ? value : ''));
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [imgLoadError, setImgLoadError] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    setImgLoadError(false);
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
    setImgLoadError(false);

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
    setImgLoadError(false);
    onChange(val);
  };

  const isCurrentPreset = AVATAR_PRESETS.some((p) => p.url === value);
  const isUploaded = value && value.startsWith('/static/');
  const isCustomLink = value && !isCurrentPreset && !isUploaded;

  return (
    <div className="space-y-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-bold text-slate-800">
          {label}
        </label>
        {isUploaded && (
          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Device Upload
          </span>
        )}
        {isCustomLink && (
          <span className="text-[10px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full flex items-center gap-1">
            <LinkIcon className="w-3 h-3 text-blue-600" /> Custom Link
          </span>
        )}
        {isCurrentPreset && (
          <span className="text-[10px] font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-full flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-purple-600" /> Preset Avatar
          </span>
        )}
      </div>

      {/* Preview + Mode Selector Row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        {/* Avatar Preview Box */}
        <div className="relative shrink-0">
          <div className="w-18 h-18 rounded-2xl overflow-hidden bg-slate-100 border-2 border-slate-200 shadow-sm flex items-center justify-center">
            {value && !imgLoadError ? (
              <img
                src={formatImageUrl(value)}
                alt="Profile Preview"
                className="w-full h-full object-cover"
                onError={() => setImgLoadError(true)}
              />
            ) : (
              <User className="w-9 h-9 text-slate-400" />
            )}
          </div>
          {imgLoadError && (
            <div className="absolute -bottom-1 -right-1 bg-amber-500 text-white rounded-full p-0.5" title="Image could not be previewed">
              <AlertCircle className="w-3.5 h-3.5" />
            </div>
          )}
        </div>

        {/* Source Mode Tabs */}
        <div className="flex-1 w-full space-y-2">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100/80 rounded-xl border border-slate-200/60">
            <button
              type="button"
              onClick={() => setSourceMode('upload')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                sourceMode === 'upload'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Upload className="w-3.5 h-3.5 text-emerald-600" />
              <span>Upload Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('link')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                sourceMode === 'link'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5 text-blue-600" />
              <span>Paste Link</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceMode('preset')}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 ${
                sourceMode === 'preset'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>Presets</span>
            </button>
          </div>

          {/* Mode 1: Upload from Gallery/Device */}
          {sourceMode === 'upload' && (
            <div className="space-y-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                id={`avatar-file-input-${label.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`}
              />
              <label
                htmlFor={`avatar-file-input-${label.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}`}
                className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/30 cursor-pointer transition text-xs font-bold text-slate-700 ${
                  isUploading ? 'opacity-60 pointer-events-none' : ''
                }`}
              >
                {isUploading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                    <span>Uploading photo from device...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-emerald-600" />
                    <span>Choose Photo from Gallery / Device</span>
                  </>
                )}
              </label>
              {uploadError && (
                <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{uploadError}</span>
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                Supports JPG, PNG, WEBP, BMP. Photo is saved directly to your Memento server.
              </p>
            </div>
          )}

          {/* Mode 2: Paste Link */}
          {sourceMode === 'link' && (
            <div className="space-y-1.5">
              <div className="relative">
                <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  value={linkInput}
                  onChange={handleLinkChange}
                  placeholder="https://example.com/family-photo.jpg"
                  className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-300 bg-white text-xs outline-none focus:ring-2 focus:ring-blue-400"
                />
                {linkInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkInput('');
                      onChange(AVATAR_PRESETS[0].url);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title="Clear"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {imgLoadError && (
                <p className="text-[11px] text-amber-600 font-medium">
                  Could not load preview from this URL. Please verify the link is a direct image URL.
                </p>
              )}
              <p className="text-[10px] text-slate-400">
                Paste any web image URL (Google Photos, Unsplash, Imgur, cloud storage, etc.)
              </p>
            </div>
          )}

          {/* Mode 3: Presets */}
          {sourceMode === 'preset' && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-0.5">
              {AVATAR_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    onChange(preset.url);
                    setImgLoadError(false);
                  }}
                  className={`relative rounded-xl overflow-hidden border-2 transition shrink-0 ${
                    value === preset.url
                      ? 'border-emerald-600 ring-2 ring-emerald-400/50 scale-105'
                      : 'border-slate-200 opacity-70 hover:opacity-100 hover:border-slate-300'
                  }`}
                  title={preset.label}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-11 h-11 object-cover"
                  />
                  {value === preset.url && (
                    <div className="absolute inset-0 bg-emerald-600/25 flex items-center justify-center">
                      <Check className="w-3.5 h-3.5 text-white drop-shadow" />
                    </div>
                  )}
                </button>
              ))}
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
  const [activeTab, setActiveTab] = useState('profiles'); // 'profiles' | 'features'
  const [profiles, setProfiles] = useState([]);
  const [isLoadingProfiles, setIsLoadingProfiles] = useState(false);
  const [activeProfileId, setActiveProfileId] = useState(null);

  // Profile Edit State
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [fullName, setFullName] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [gender, setGender] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [age, setAge] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [diagnosisStage, setDiagnosisStage] = useState('');
  const [homeAddress, setHomeAddress] = useState('');
  const [roomDetails, setRoomDetails] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactRelation, setContactRelation] = useState('');
  const [caregiverNote, setCaregiverNote] = useState('');

  // Create Profile State
  const [isCreatingNew, setIsCreatingNew] = useState(false);
  const [newFullName, setNewFullName] = useState('');
  const [newPreferredName, setNewPreferredName] = useState('');
  const [newGender, setNewGender] = useState('');
  const [newDateOfBirth, setNewDateOfBirth] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newAvatarUrl, setNewAvatarUrl] = useState(AVATAR_PRESETS[0].url);
  const [newDiagnosisStage, setNewDiagnosisStage] = useState('Mild Cognitive Support');
  const [newHomeAddress, setNewHomeAddress] = useState('Maplewood Cottage, Room 14B, Seattle, WA');
  const [newRoomDetails, setNewRoomDetails] = useState('Corner room overlooking the garden');
  const [newContactName, setNewContactName] = useState('Family Caregiver');
  const [newContactPhone, setNewContactPhone] = useState('(555) 234-5678');
  const [newContactRelation, setNewContactRelation] = useState('Daughter');
  const [newCaregiverNote, setNewCaregiverNote] = useState('You are safe, loved, and at home.');

  // Status & Feedback
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });
  const [isSaving, setIsSaving] = useState(false);

  // Local feature toggles
  const [features, setFeatures] = useState({ ...DEFAULT_FEATURES, ...enabledFeatures });

  const populateEditForm = useCallback((profile) => {
    setEditingProfileId(profile.id);
    setFullName(profile.full_name || '');
    setPreferredName(profile.preferred_name || '');
    setGender(profile.gender || '');
    setDateOfBirth(profile.date_of_birth || '');
    setAge(
      profile.age !== undefined && profile.age !== null
        ? String(profile.age)
        : profile.date_of_birth
        ? String(calculateAgeFromDob(profile.date_of_birth))
        : ''
    );
    setAvatarUrl(profile.avatar_url || AVATAR_PRESETS[0].url);
    setDiagnosisStage(profile.diagnosis_stage || 'Mild Cognitive Impairment');
    setHomeAddress(profile.home_address || '');
    setRoomDetails(profile.room_details || '');
    setContactName(profile.emergency_contact_name || '');
    setContactPhone(profile.emergency_contact_phone || '');
    setContactRelation(profile.emergency_contact_relation || 'Daughter');
    setCaregiverNote(profile.caregiver_note || '');

    // Parse features if stored on profile
    if (profile.enabled_features) {
      try {
        const parsed = JSON.parse(profile.enabled_features);
        setFeatures({ ...DEFAULT_FEATURES, ...parsed });
      } catch (e) {
        console.warn('Could not parse features JSON:', e);
      }
    }
  }, []);

  const loadProfiles = useCallback(async () => {
    setIsLoadingProfiles(true);
    try {
      const data = await getProfiles();
      setProfiles(data);
      const active = data.find((p) => p.is_active) || data[0];
      if (active) {
        setActiveProfileId(active.id);
        populateEditForm(active);
      }
    } catch (err) {
      console.error('Failed to load profiles:', err);
      setStatusMsg({ type: 'error', text: 'Could not load profiles from server.' });
    } finally {
      setIsLoadingProfiles(false);
    }
  }, [populateEditForm]);

  useEffect(() => {
    if (isOpen) {
      loadProfiles();
    }
  }, [isOpen, loadProfiles]);

  const handleSelectProfileForEdit = (profile) => {
    setIsCreatingNew(false);
    populateEditForm(profile);
    setStatusMsg({ type: '', text: '' });
  };

  const handleSwitchProfile = async (profileId) => {
    setIsSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const switched = await activateProfile(profileId);
      setActiveProfileId(switched.id);
      populateEditForm(switched);

      // Refresh list
      const updatedList = await getProfiles();
      setProfiles(updatedList);

      if (switched.enabled_features) {
        try {
          const parsed = JSON.parse(switched.enabled_features);
          setFeatures({ ...DEFAULT_FEATURES, ...parsed });
          if (onUpdateFeatures) onUpdateFeatures(parsed);
        } catch (e) {
          console.warn('Could not parse features JSON on switch:', e);
        }
      }

      setStatusMsg({
        type: 'success',
        text: `Switched active profile to ${switched.preferred_name || switched.full_name}!`,
      });

      if (onProfileChanged) {
        await onProfileChanged(switched);
      }
    } catch (err) {
      console.error('Error switching profile:', err);
      setStatusMsg({ type: 'error', text: 'Failed to switch profile.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProfileEdits = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !preferredName.trim()) {
      setStatusMsg({ type: 'error', text: 'Full Name and Preferred Name are required.' });
      return;
    }

    setIsSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const updated = await updateProfile(editingProfileId, {
        full_name: fullName,
        preferred_name: preferredName,
        gender: gender || null,
        date_of_birth: dateOfBirth || null,
        age: age ? parseInt(age, 10) : null,
        avatar_url: avatarUrl,
        diagnosis_stage: diagnosisStage,
        home_address: homeAddress,
        room_details: roomDetails,
        emergency_contact_name: contactName,
        emergency_contact_phone: contactPhone,
        emergency_contact_relation: contactRelation,
        caregiver_note: caregiverNote,
        enabled_features: JSON.stringify(features),
      });

      const updatedList = await getProfiles();
      setProfiles(updatedList);
      setStatusMsg({
        type: 'success',
        text: `Profile "${updated.preferred_name}" updated successfully!`,
      });

      if (onProfileChanged) {
        await onProfileChanged(updated);
      }
    } catch (err) {
      console.error('Error updating profile:', err);
      setStatusMsg({ type: 'error', text: 'Failed to update profile.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateNewProfile = async (e) => {
    e.preventDefault();
    if (!newFullName.trim() || !newPreferredName.trim()) {
      setStatusMsg({ type: 'error', text: 'Full Name and Preferred Name are required.' });
      return;
    }

    setIsSaving(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const created = await createProfile({
        full_name: newFullName,
        preferred_name: newPreferredName,
        gender: newGender || null,
        date_of_birth: newDateOfBirth || null,
        age: newAge ? parseInt(newAge, 10) : null,
        avatar_url: newAvatarUrl,
        diagnosis_stage: newDiagnosisStage,
        home_address: newHomeAddress,
        room_details: newRoomDetails,
        emergency_contact_name: newContactName,
        emergency_contact_phone: newContactPhone,
        emergency_contact_relation: newContactRelation,
        caregiver_note: newCaregiverNote,
        is_active: true,
        enabled_features: JSON.stringify(DEFAULT_FEATURES),
      });

      const updatedList = await getProfiles();
      setProfiles(updatedList);
      setIsCreatingNew(false);
      populateEditForm(created);
      setActiveProfileId(created.id);

      setStatusMsg({
        type: 'success',
        text: `Created and switched to profile for ${created.preferred_name}!`,
      });

      if (onProfileChanged) {
        await onProfileChanged(created);
      }
    } catch (err) {
      console.error('Error creating profile:', err);
      setStatusMsg({ type: 'error', text: 'Failed to create new profile.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteProfile = async (profileId, name) => {
    if (profiles.length <= 1) {
      setStatusMsg({ type: 'error', text: 'Cannot delete the only remaining profile.' });
      return;
    }
    if (!confirm(`Are you sure you want to delete profile "${name}"?`)) return;

    try {
      await deleteProfile(profileId);
      const updatedList = await getProfiles();
      setProfiles(updatedList);
      const newActive = updatedList.find((p) => p.is_active) || updatedList[0];
      if (newActive) {
        populateEditForm(newActive);
        setActiveProfileId(newActive.id);
        if (onProfileChanged) await onProfileChanged(newActive);
      }
      setStatusMsg({ type: 'success', text: `Profile "${name}" was deleted.` });
    } catch (err) {
      console.error('Failed to delete profile:', err);
      setStatusMsg({ type: 'error', text: 'Failed to delete profile.' });
    }
  };

  // Feature Toggle Handler
  const handleToggleFeature = async (featureId) => {
    const updated = {
      ...features,
      [featureId]: !features[featureId],
    };
    setFeatures(updated);
    if (onUpdateFeatures) {
      onUpdateFeatures(updated);
    }

    // Save to active profile in backend if we have one
    if (activeProfileId) {
      try {
        await updateProfile(activeProfileId, {
          enabled_features: JSON.stringify(updated),
        });
      } catch (err) {
        console.error('Error saving feature flag:', err);
      }
    }
  };

  // Preset Handlers
  const handleApplyPreset = async (presetName) => {
    let newFeatures = { ...DEFAULT_FEATURES };
    if (presetName === 'gentle') {
      newFeatures = {
        today: true,
        memories: false,
        people: true,
        journey: false,
        scanner: false,
        companion: false,
        games: false,
        addMemory: false,
        voice: true,
        reassurance: true,
      };
    } else if (presetName === 'memories') {
      newFeatures = {
        today: true,
        memories: true,
        people: true,
        journey: false,
        scanner: false,
        companion: false,
        games: false,
        addMemory: true,
        voice: true,
        reassurance: true,
      };
    } else if (presetName === 'all') {
      newFeatures = { ...DEFAULT_FEATURES };
    }

    setFeatures(newFeatures);
    if (onUpdateFeatures) {
      onUpdateFeatures(newFeatures);
    }

    if (activeProfileId) {
      try {
        await updateProfile(activeProfileId, {
          enabled_features: JSON.stringify(newFeatures),
        });
        setStatusMsg({
          type: 'success',
          text: `Applied "${presetName === 'all' ? 'Full Suite' : presetName === 'gentle' ? 'Gentle Focus' : 'Memory Centric'}" preset!`,
        });
      } catch (err) {
        console.error('Error saving preset:', err);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/40 backdrop-blur-xs overflow-y-auto animate-fade-in select-none">
      <div className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-[#EAEAEC] overflow-hidden my-6 flex flex-col max-h-[88vh] text-[#37384F]">
        {/* Header */}
        <div className="px-6 py-4 bg-white border-b border-[#EAEAEC] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#89BE88] flex items-center justify-center text-white shadow-xs">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-extrabold text-[#37384F] tracking-tight">
                  Profile & System Settings
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] font-bold">
                  Personalized Care
                </span>
              </div>
              <p className="text-xs text-[#9AA5B5]">
                Switch user profiles, update personal memory anchors, and customize enabled features
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#F7F7F5] hover:bg-[#EDEDED] text-[#37384F] flex items-center justify-center transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-2 px-6 pt-3 border-b border-[#EAEAEC] bg-[#F7F7F5]">
          <button
            onClick={() => setActiveTab('profiles')}
            className={`flex items-center gap-2 px-4 py-2 border-b-2 font-bold text-xs sm:text-sm transition ${
              activeTab === 'profiles'
                ? 'border-[#89BE88] text-[#89BE88]'
                : 'border-transparent text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>User Profiles & Switcher ({profiles.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('features')}
            className={`flex items-center gap-2 px-4 py-2 border-b-2 font-bold text-xs sm:text-sm transition ${
              activeTab === 'features'
                ? 'border-[#89BE88] text-[#89BE88]'
                : 'border-transparent text-[#9AA5B5] hover:text-[#37384F]'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Feature Controls & Toggles</span>
          </button>
        </div>

        {/* Status Notification */}
        {statusMsg.text && (
          <div
            className={`mx-6 mt-4 p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 ${
              statusMsg.type === 'error'
                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            {statusMsg.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {/* Modal Scrollable Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* TAB 1: PROFILES & SWITCHER */}
          {activeTab === 'profiles' && (
            <div className="space-y-8">
              {/* Profile Switcher Row */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      Switch Active Patient Profile
                    </h3>
                    <p className="text-xs text-slate-500">
                      Select which loved one is currently using Memento
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setIsCreatingNew(!isCreatingNew);
                      setStatusMsg({ type: '', text: '' });
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isCreatingNew ? 'Cancel New Profile' : 'Add New Profile'}</span>
                  </button>
                </div>

                {/* Profiles Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {isLoadingProfiles && (
                    <div className="flex items-center justify-center py-6 col-span-1 sm:col-span-2 text-rose-500">
                      <RefreshCw className="w-6 h-6 animate-spin" />
                    </div>
                  )}
                  {profiles.map((p) => {
                    const isActive = p.id === activeProfileId;
                    const isSelectedForEdit = p.id === editingProfileId && !isCreatingNew;
                    return (
                      <div
                        key={p.id}
                        onClick={() => handleSelectProfileForEdit(p)}
                        className={`p-4 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between gap-3 ${
                          isActive
                            ? 'border-emerald-500 bg-emerald-50/40 shadow-sm'
                            : isSelectedForEdit
                            ? 'border-rose-400 bg-rose-50/30'
                            : 'border-slate-200 hover:border-slate-300 bg-white'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <img
                            src={formatImageUrl(p.avatar_url)}
                            alt={p.preferred_name}
                            className="w-14 h-14 rounded-2xl object-cover border-2 border-white shadow-md shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <h4 className="font-bold text-slate-900 truncate">
                                {p.full_name}
                              </h4>
                              {isActive && (
                                <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-emerald-600 text-white tracking-wide shrink-0">
                                  Active
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-rose-600 font-semibold">
                              Known as "{p.preferred_name}"
                            </p>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              {p.room_details || p.home_address || 'Home resident'}
                            </p>
                            <div className="flex flex-wrap items-center gap-1 mt-1">
                              {(p.gender || p.age) && (
                                <span className="text-[10px] font-bold text-rose-700 bg-rose-100/90 px-2 py-0.5 rounded-md inline-block">
                                  {p.gender}{p.gender && p.age ? ' • ' : ''}{p.age ? `${p.age} yrs` : ''}
                                </span>
                              )}
                              <p className="text-[10px] text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded-md inline-block">
                                {p.diagnosis_stage || 'Cognitive Support'}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Card Actions */}
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                          <span className="text-[11px] text-slate-400">
                            Caregiver: {p.emergency_contact_name || 'Family Caregiver'}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {profiles.length > 1 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteProfile(p.id, p.preferred_name || p.full_name);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                title="Delete profile"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {!isActive ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSwitchProfile(p.id);
                                }}
                                className="px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1"
                              >
                                <span>Switch</span>
                                <Check className="w-3 h-3" />
                              </button>
                            ) : (
                              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-100">
                                <CheckCircle2 className="w-3.5 h-3.5" /> Current
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* SECTION: Create New Profile Form */}
              {isCreatingNew && (
                <div className="p-6 rounded-3xl bg-amber-50/70 border border-amber-200 space-y-4 animate-fade-in">
                  <div className="flex items-center gap-2 text-amber-900">
                    <User className="w-5 h-5 text-amber-600" />
                    <h4 className="font-bold text-base">Add New Patient / Loved One Profile</h4>
                  </div>
                  <form onSubmit={handleCreateNewProfile} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Full Legal Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={newFullName}
                          onChange={(e) => setNewFullName(e.target.value)}
                          placeholder="e.g. Arthur John Vance"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Preferred Name / Nickname *
                        </label>
                        <input
                          type="text"
                          required
                          value={newPreferredName}
                          onChange={(e) => setNewPreferredName(e.target.value)}
                          placeholder="e.g. Arthur, Artie, Grandpa"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                    </div>

                    {/* Gender, DOB, Age row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Gender
                        </label>
                        <select
                          value={newGender}
                          onChange={(e) => setNewGender(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        >
                          <option value="">Select Gender...</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Non-binary">Non-binary</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={newDateOfBirth}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewDateOfBirth(val);
                            if (val) {
                              const calculated = calculateAgeFromDob(val);
                              setNewAge(calculated !== '' ? String(calculated) : '');
                            }
                          }}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                          <span>Age</span>
                          {newAge && <span className="text-[10px] text-amber-600 font-semibold">Auto-calculated</span>}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="130"
                          value={newAge}
                          onChange={(e) => setNewAge(e.target.value)}
                          placeholder="Calculated or enter age"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                    </div>

                    {/* Avatar / Profile Photo Selector for New Profile */}
                    <ProfilePhotoPicker
                      value={newAvatarUrl}
                      onChange={setNewAvatarUrl}
                      label="Choose Profile Photo"
                      accentColor="amber"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Care Support Stage
                        </label>
                        <input
                          type="text"
                          value={newDiagnosisStage}
                          onChange={(e) => setNewDiagnosisStage(e.target.value)}
                          placeholder="e.g. Early Alzheimer's, Mild Memory Care"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Home Address / Facility
                        </label>
                        <input
                          type="text"
                          value={newHomeAddress}
                          onChange={(e) => setNewHomeAddress(e.target.value)}
                          placeholder="e.g. Maplewood Cottage, Seattle, WA"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Room Details
                        </label>
                        <input
                          type="text"
                          value={newRoomDetails}
                          onChange={(e) => setNewRoomDetails(e.target.value)}
                          placeholder="e.g. Corner room overlooking garden"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Emergency Contact Name
                        </label>
                        <input
                          type="text"
                          value={newContactName}
                          onChange={(e) => setNewContactName(e.target.value)}
                          placeholder="e.g. Sarah Vance"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Relationship
                        </label>
                        <input
                          type="text"
                          value={newContactRelation}
                          onChange={(e) => setNewContactRelation(e.target.value)}
                          placeholder="e.g. Daughter, Spouse"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          value={newContactPhone}
                          onChange={(e) => setNewContactPhone(e.target.value)}
                          placeholder="e.g. (555) 234-5678"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Daily Comfort Note (Shown on Today's Compass)
                      </label>
                      <textarea
                        rows={2}
                        value={newCaregiverNote}
                        onChange={(e) => setNewCaregiverNote(e.target.value)}
                        placeholder="Comforting words to reassure them of love and security..."
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-amber-400 outline-none"
                      />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsCreatingNew(false)}
                        className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-100"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={isSaving}
                        className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow transition flex items-center gap-1.5"
                      >
                        {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        <span>Create & Activate Profile</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* SECTION: Edit Current Selected Profile */}
              {!isCreatingNew && editingProfileId && (
                <div className="p-6 rounded-3xl bg-slate-50 border border-slate-200 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                    <div className="flex items-center gap-2">
                      <Edit2 className="w-4 h-4 text-rose-600" />
                      <h4 className="font-bold text-base text-slate-900">
                        Edit Profile Details ({fullName || preferredName})
                      </h4>
                    </div>
                    <span className="text-xs text-slate-500">
                      ID: #{editingProfileId} • {editingProfileId === activeProfileId ? 'Active Profile' : 'Inactive'}
                    </span>
                  </div>

                  <form onSubmit={handleSaveProfileEdits} className="space-y-4">
                    {/* Avatar / Profile Photo Selector for Edit Profile */}
                    <ProfilePhotoPicker
                      value={avatarUrl}
                      onChange={setAvatarUrl}
                      label="Avatar / Profile Photo"
                      accentColor="rose"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Full Legal Name
                        </label>
                        <input
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Preferred Name / Nickname (Used in headings & greetings)
                        </label>
                        <input
                          type="text"
                          required
                          value={preferredName}
                          onChange={(e) => setPreferredName(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                    </div>

                    {/* Gender, DOB, Age row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Gender
                        </label>
                        <select
                          value={gender}
                          onChange={(e) => setGender(e.target.value)}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        >
                          <option value="">Select Gender...</option>
                          <option value="Male">Male</option>
                          <option value="Female">Female</option>
                          <option value="Non-binary">Non-binary</option>
                          <option value="Other">Other</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={dateOfBirth}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDateOfBirth(val);
                            if (val) {
                              const calculated = calculateAgeFromDob(val);
                              setAge(calculated !== '' ? String(calculated) : '');
                            }
                          }}
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center justify-between">
                          <span>Age</span>
                          {age && <span className="text-[10px] text-rose-600 font-semibold">Auto-calculated</span>}
                        </label>
                        <input
                          type="number"
                          min="0"
                          max="130"
                          value={age}
                          onChange={(e) => setAge(e.target.value)}
                          placeholder="Calculated or enter age"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Care Diagnosis / Support Level
                        </label>
                        <input
                          type="text"
                          value={diagnosisStage}
                          onChange={(e) => setDiagnosisStage(e.target.value)}
                          placeholder="e.g. Mild Cognitive Impairment"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Room Details / Visual Cue
                        </label>
                        <input
                          type="text"
                          value={roomDetails}
                          onChange={(e) => setRoomDetails(e.target.value)}
                          placeholder="Corner room overlooking the maple tree"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Home Address / Safe Residence
                      </label>
                      <input
                        type="text"
                        value={homeAddress}
                        onChange={(e) => setHomeAddress(e.target.value)}
                        placeholder="Maplewood Cottage, Room 14B, Seattle, WA"
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Emergency Contact Name
                        </label>
                        <input
                          type="text"
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Sarah Vance"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Relationship
                        </label>
                        <input
                          type="text"
                          value={contactRelation}
                          onChange={(e) => setContactRelation(e.target.value)}
                          placeholder="Daughter"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          Contact Phone
                        </label>
                        <input
                          type="text"
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="(555) 234-5678"
                          className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Caregiver Comfort Note (Orientation Greeting)
                      </label>
                      <textarea
                        rows={3}
                        value={caregiverNote}
                        onChange={(e) => setCaregiverNote(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:ring-2 focus:ring-rose-400 outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      {editingProfileId !== activeProfileId ? (
                        <button
                          type="button"
                          onClick={() => handleSwitchProfile(editingProfileId)}
                          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition flex items-center gap-1.5"
                        >
                          <Check className="w-4 h-4 text-emerald-400" />
                          <span>Make this the Active Profile</span>
                        </button>
                      ) : (
                        <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="w-4 h-4" /> This profile is currently Active
                        </span>
                      )}

                      <button
                        type="submit"
                        disabled={isSaving}
                        className="px-6 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md transition flex items-center gap-1.5"
                      >
                        {isSaving ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        <span>Save Profile Changes</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FEATURE CONTROLS & TOGGLES */}
          {activeTab === 'features' && (
            <div className="space-y-6">
              {/* Presets Bar */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 border border-amber-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Quick Cognitive Experience Presets
                  </h4>
                  <p className="text-xs text-slate-600">
                    Quickly configure the interface based on the senior's cognitive comfort level
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleApplyPreset('all')}
                    className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-bold shadow-xs transition"
                  >
                    Full Suite
                  </button>
                  <button
                    onClick={() => handleApplyPreset('gentle')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
                  >
                    Gentle Focus (Calm)
                  </button>
                  <button
                    onClick={() => handleApplyPreset('memories')}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs transition"
                  >
                    Memories & Voice
                  </button>
                </div>
              </div>

              {/* Individual Feature Toggles List */}
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-3xl overflow-hidden bg-white shadow-xs">
                {FEATURE_DEFINITIONS.map((feat) => {
                  const Icon = feat.icon;
                  const isEnabled = !!features[feat.id];
                  return (
                    <div
                      key={feat.id}
                      className="p-4 sm:p-5 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className={`w-10 h-10 rounded-2xl border flex items-center justify-center shrink-0 ${feat.color}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="font-bold text-sm text-slate-900">
                              {feat.title}
                            </h5>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                isEnabled
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                            >
                              {isEnabled ? 'Enabled' : 'Disabled'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5 max-w-xl">
                            {feat.description}
                          </p>
                        </div>
                      </div>

                      {/* Smooth Toggle Switch */}
                      <button
                        type="button"
                        onClick={() => handleToggleFeature(feat.id)}
                        className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-rose-500 focus:ring-offset-2 ${
                          isEnabled ? 'bg-rose-600' : 'bg-slate-300'
                        }`}
                        role="switch"
                        aria-checked={isEnabled}
                        aria-label={`Toggle ${feat.title}`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            isEnabled ? 'translate-x-6' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-slate-400 text-center">
                Disabled features are gracefully hidden from navigation tabs and patient interactions to eliminate confusion.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Heart className="w-4 h-4 text-rose-500" />
            <span>Settings saved automatically to the active patient profile.</span>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
