import React, { useState } from 'react';
import {
  User,
  Heart,
  MapPin,
  Upload,
  Phone,
  Shield,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
  Sparkles,
  Camera,
  Home,
  UserCheck,
} from 'lucide-react';
import { createProfile, uploadProfileAvatar } from '../services/api';

export default function AddNewPatientModal({
  isOpen,
  onClose,
  onPatientCreated,
}) {
  const [currentStep, setCurrentStep] = useState(1); // 1: Identity, 2: Living, 3: Photo & Caregiver
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [preferredName, setPreferredName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Prefer not to say');

  const [homeAddress, setHomeAddress] = useState('');
  const [roomDetails, setRoomDetails] = useState('');
  const [diagnosisStage, setDiagnosisStage] = useState('Mild Cognitive Support');

  // Photo
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');

  // Caregiver / Emergency Contact
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [caregiverNote, setCaregiverNote] = useState('');

  if (!isOpen) return null;

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      setPhotoPreview(URL.createObjectURL(file));
    }
  };

  const handleClearPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview('');
  };

  const handleNextFromStep1 = (e) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setErrorMsg('Please enter a name for the patient.');
      return;
    }
    setErrorMsg('');
    setCurrentStep(2);
  };

  const handleNextFromStep2 = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setCurrentStep(3);
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      let avatarUrl = '';
      if (photoFile) {
        try {
          const uploadRes = await uploadProfileAvatar(photoFile);
          avatarUrl = uploadRes?.image_url || '';
        } catch (uploadErr) {
          console.warn('Avatar upload failed, proceeding without photo:', uploadErr);
        }
      }

      const profilePayload = {
        full_name: fullName.trim(),
        preferred_name: preferredName.trim() || fullName.trim().split(' ')[0],
        gender: gender || null,
        age: age ? parseInt(age, 10) : null,
        home_address: homeAddress.trim() || null,
        room_details: roomDetails.trim() || null,
        diagnosis_stage: diagnosisStage || 'Cognitive Support',
        avatar_url: avatarUrl || null,
        emergency_contact_name: emergencyName.trim() || null,
        emergency_contact_phone: emergencyPhone.trim() || null,
        emergency_contact_relation: emergencyRelation.trim() || null,
        caregiver_note: caregiverNote.trim() || null,
        is_active: true,
      };

      const newProfile = await createProfile(profilePayload);

      // Reset state
      setCurrentStep(1);
      setFullName('');
      setPreferredName('');
      setAge('');
      setGender('Prefer not to say');
      setHomeAddress('');
      setRoomDetails('');
      setPhotoFile(null);
      setPhotoPreview('');
      setEmergencyName('');
      setEmergencyPhone('');
      setEmergencyRelation('');
      setCaregiverNote('');

      if (onPatientCreated) {
        await onPatientCreated(newProfile);
      }
      if (onClose) {
        onClose();
      }
    } catch (err) {
      console.error('Error creating patient profile:', err);
      const detail = err?.response?.data?.detail || err?.message || 'Could not create patient profile.';
      setErrorMsg(detail);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#37384F]/60 backdrop-blur-sm animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-patient-title"
    >
      <div className="bg-white rounded-3xl w-full max-w-xl shadow-2xl border border-[#EAEAEC] flex flex-col overflow-hidden max-h-[92vh]">
        {/* Modal Top Header */}
        <div className="bg-[#89BE88] text-white px-6 py-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shadow-xs">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 id="add-patient-title" className="text-lg sm:text-xl font-extrabold tracking-tight">
                Add New Patient Profile
              </h2>
              <p className="text-xs text-white/90 font-medium">
                Step {currentStep} of 3: {currentStep === 1 ? 'Personal Identity' : currentStep === 2 ? 'Living & Home Details' : 'Photo & Caregiver (Optional)'}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-white/20 hover:bg-white/30 text-white transition"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Step Progress Bar */}
        <div className="h-1.5 w-full bg-[#EAEAEC]">
          <div
            className="h-full bg-[#89BE88] transition-all duration-300"
            style={{ width: `${(currentStep / 3) * 100}%` }}
          />
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-7 overflow-y-auto flex-1 custom-scrollbar">
          {errorMsg && (
            <div className="mb-5 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* WINDOW 1: Name, Age & Gender */}
          {currentStep === 1 && (
            <form onSubmit={handleNextFromStep1} className="space-y-4 sm:space-y-5">
              <div className="bg-[#F7F7F5] rounded-2xl p-4 border border-[#EAEAEC]/70">
                <p className="text-xs text-[#37384F] font-semibold leading-relaxed">
                  Welcome to Memento! Let's begin by adding basic personal details.
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                  Full Name <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[#9AA5B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Arthur Pendelton"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-[#EAEAEC] bg-white text-sm text-[#37384F] focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/20 outline-none transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                    Preferred Name / Nickname
                  </label>
                  <input
                    type="text"
                    value={preferredName}
                    onChange={(e) => setPreferredName(e.target.value)}
                    placeholder="e.g. Artie (Optional)"
                    className="w-full px-4 py-3 rounded-2xl border border-[#EAEAEC] bg-white text-sm text-[#37384F] focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/20 outline-none transition"
                  />
                  <p className="text-[11px] text-[#9AA5B5] mt-1 font-medium">
                    What Memento should call you
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                    Age
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="125"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="e.g. 74"
                    className="w-full px-4 py-3 rounded-2xl border border-[#EAEAEC] bg-white text-sm text-[#37384F] focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/20 outline-none transition"
                  />
                  <p className="text-[11px] text-[#9AA5B5] mt-1 font-medium">
                    In years (Optional)
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                  Gender
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {['Female', 'Male', 'Non-Binary', 'Other', 'Prefer not to say'].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold transition border text-center ${
                        gender === g
                          ? 'bg-[#89BE88] border-[#89BE88] text-white shadow-xs'
                          : 'bg-[#F7F7F5] border-[#EAEAEC] text-[#37384F] hover:bg-white'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl bg-[#89BE88] hover:bg-[#7BAF7A] text-white font-extrabold text-xs shadow-md transition flex items-center gap-2"
                >
                  <span>Next: Living Details</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* WINDOW 2: Home, Room & Condition */}
          {currentStep === 2 && (
            <form onSubmit={handleNextFromStep2} className="space-y-4 sm:space-y-5">
              <div className="bg-[#F7F7F5] rounded-2xl p-4 border border-[#EAEAEC]/70">
                <p className="text-xs text-[#37384F] font-semibold leading-relaxed">
                  These details help Memento orient the patient throughout the day with familiar surroundings.
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                  Home Address / Living Residence
                </label>
                <div className="relative">
                  <Home className="w-4 h-4 text-[#9AA5B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    placeholder="e.g. Maplewood Cottage, Room 14B, Seattle, WA"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-[#EAEAEC] bg-white text-sm text-[#37384F] focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/20 outline-none transition"
                  />
                </div>
                <p className="text-[11px] text-[#9AA5B5] mt-1 font-medium">
                  Displayed on the morning dashboard so the patient knows where they are
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                  Room Details / Comfort Landmark
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-[#9AA5B5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={roomDetails}
                    onChange={(e) => setRoomDetails(e.target.value)}
                    placeholder="e.g. Corner room overlooking the garden and bird feeder"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border border-[#EAEAEC] bg-white text-sm text-[#37384F] focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/20 outline-none transition"
                  />
                </div>
                <p className="text-[11px] text-[#9AA5B5] mt-1 font-medium">
                  A comforting visual reminder of their immediate room
                </p>
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#37384F] mb-1.5">
                  Care & Memory Support Stage
                </label>
                <select
                  value={diagnosisStage}
                  onChange={(e) => setDiagnosisStage(e.target.value)}
                  className="w-full px-4 py-3 rounded-2xl border border-[#EAEAEC] bg-white text-sm text-[#37384F] font-semibold focus:border-[#89BE88] focus:ring-2 focus:ring-[#89BE88]/20 outline-none transition"
                >
                  <option value="Independent / Mild Support">Independent / Mild Support</option>
                  <option value="Mild Cognitive Support">Mild Cognitive Support</option>
                  <option value="Moderate Memory Support">Moderate Memory Support</option>
                  <option value="Advanced Daily Assistance">Advanced Daily Assistance</option>
                  <option value="General Wellness">General Wellness</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="px-5 py-2.5 rounded-2xl bg-[#F7F7F5] border border-[#EAEAEC] hover:bg-white text-[#37384F] font-extrabold text-xs transition flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <button
                  type="submit"
                  className="px-6 py-3 rounded-2xl bg-[#89BE88] hover:bg-[#7BAF7A] text-white font-extrabold text-xs shadow-md transition flex items-center gap-2"
                >
                  <span>Next: Photo & Caregiver</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* WINDOW 3: Photo & Caregiver (with Skip Options) */}
          {currentStep === 3 && (
            <div className="space-y-5">
              {/* Photo Upload Section (Optional / Skip) */}
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#EAEAEC]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Camera className="w-4 h-4 text-[#89BE88]" />
                    <span className="text-xs font-extrabold text-[#37384F]">
                      Profile Photo (Optional)
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#89BE88] bg-[#89BE88]/10 px-2 py-0.5 rounded-full">
                    Can Skip
                  </span>
                </div>
                <p className="text-[11px] text-[#9AA5B5] mb-3">
                  Upload a familiar, friendly photo for the patient's avatar or skip this step.
                </p>

                <div className="flex items-center gap-4">
                  {photoPreview ? (
                    <div className="relative w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#89BE88] shrink-0 shadow-sm">
                      <img
                        src={photoPreview}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={handleClearPhoto}
                        className="absolute top-1 right-1 p-1 bg-black/60 rounded-full text-white hover:bg-black/80 transition"
                        title="Remove photo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-2xl bg-white border border-[#EAEAEC] flex items-center justify-center text-[#9AA5B5] shrink-0">
                      <User className="w-8 h-8" />
                    </div>
                  )}

                  <div className="flex-1">
                    <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#EAEAEC] hover:border-[#89BE88] text-xs font-bold text-[#37384F] cursor-pointer shadow-xs transition">
                      <Upload className="w-3.5 h-3.5 text-[#89BE88]" />
                      <span>{photoPreview ? 'Change Photo' : 'Upload From Device'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoSelect}
                        className="hidden"
                      />
                    </label>
                    {photoPreview && (
                      <button
                        type="button"
                        onClick={handleClearPhoto}
                        className="ml-2 text-xs font-bold text-rose-600 hover:underline"
                      >
                        Skip Photo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Caregiver Section (Optional / Skip) */}
              <div className="p-4 rounded-2xl bg-[#F7F7F5] border border-[#EAEAEC] space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#89BE88]" />
                    <span className="text-xs font-extrabold text-[#37384F]">
                      Caregiver & Emergency Contact (Optional)
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#9AA5B5] bg-white px-2 py-0.5 rounded-full border border-[#EAEAEC]">
                    Leave blank if independent
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-[#37384F] mb-1">
                      Caregiver / Contact Name
                    </label>
                    <input
                      type="text"
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      placeholder="e.g. Sarah Vance"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:border-[#89BE88] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#37384F] mb-1">
                      Relationship
                    </label>
                    <input
                      type="text"
                      value={emergencyRelation}
                      onChange={(e) => setEmergencyRelation(e.target.value)}
                      placeholder="e.g. Daughter, Partner, Nurse"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:border-[#89BE88] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#37384F] mb-1">
                    Contact Phone Number
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#9AA5B5] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="e.g. (555) 234-5678"
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:border-[#89BE88] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#37384F] mb-1">
                    Daily Comfort Note for Patient
                  </label>
                  <textarea
                    rows="2"
                    value={caregiverNote}
                    onChange={(e) => setCaregiverNote(e.target.value)}
                    placeholder="e.g. You are safe, loved, and at home. Sarah will visit at 2:00 PM."
                    className="w-full px-3.5 py-2 rounded-xl border border-[#EAEAEC] bg-white text-xs text-[#37384F] focus:border-[#89BE88] outline-none resize-none"
                  />
                  <p className="text-[10px] text-[#9AA5B5] mt-0.5">
                    Displayed prominently on Eleanor's dashboard as a reassuring daily message
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="px-5 py-2.5 rounded-2xl bg-[#F7F7F5] border border-[#EAEAEC] hover:bg-white text-[#37384F] font-extrabold text-xs transition flex items-center gap-2"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSubmit}
                    className="px-6 py-3 rounded-2xl bg-[#89BE88] hover:bg-[#7BAF7A] text-white font-extrabold text-xs shadow-md transition flex items-center gap-2 active:scale-95 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Creating Profile...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Complete Setup & Enter Memento</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
