import React, { useState, useEffect, useRef } from 'react';
import CoordinatePicker from './CoordinatePicker';
import {
  X,
  Plus,
  Sparkles,
  Upload,
  Image as ImageIcon,
  Check,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Trash2,
  Heart,
  Users,
  Calendar,
  MapPin,
  Camera,
  RefreshCw,
  Mic,
  MicOff,
  Radio,
  Play,
  Pause,
  Music,
  FileAudio,
} from 'lucide-react';
import {
  createMemory,
  uploadMemoryPhoto,
  uploadMemoryAudio,
  generateStory,
  formatImageUrl,
} from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';
import { useSpeechRecognition } from '../utils/useSpeechRecognition';

const PRESET_PHOTOS = [
  {
    label: 'Afternoon Tea',
    url: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?auto=format&fit=crop&w=800&q=80',
    era: 'This Week & Recent Days',
    category: 'Daily Joy',
  },
  {
    label: 'Garden Flowers',
    url: 'https://images.unsplash.com/photo-1585320806297-9794b3e4eeae?auto=format&fit=crop&w=800&q=80',
    era: 'This Week & Recent Days',
    category: 'Daily Joy',
  },
  {
    label: 'Family Dinner',
    url: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80',
    era: 'When The Kids Were Growing Up (Family Years)',
    category: 'Family',
  },
  {
    label: 'Scenic Vacation',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
    era: 'Last Summer & Recent Trips (2025–2026)',
    category: 'Travel',
  },
];

const EMOTION_OPTIONS = [
  'Warm & Loving',
  'Joyful',
  'Peaceful',
  'Proud & Accomplished',
  'Comforting',
  'Nostalgic',
];

export default function AddMemoryModal({
  isOpen,
  onClose,
  onMemoryAdded,
  people = [],
  patientName = null,
}) {
  const [title, setTitle] = useState('');
  const [anecdote, setAnecdote] = useState('');
  const [aiStory, setAiStory] = useState('');
  const [dateOccurred, setDateOccurred] = useState('');
  const [era, setEra] = useState('This Week & Recent Days');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState(null);
  const [longitude, setLongitude] = useState(null);
  const [category, setCategory] = useState('Family');

  // Photo states
  const [photoSource, setPhotoSource] = useState('upload'); // 'upload' | 'url' | 'presets'
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [detectedFaces, setDetectedFaces] = useState([]);
  const [exifMetadata, setExifMetadata] = useState(null);

  // Voice & Audio Memory States
  const [audioUrl, setAudioUrl] = useState('');
  const [recordedAudioPreview, setRecordedAudioPreview] = useState('');
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isPlayingRecordedAudio, setIsPlayingRecordedAudio] = useState(false);
  const [audioRecordingSeconds, setAudioRecordingSeconds] = useState(0);

  // Tagged people and emotions
  const [taggedPeople, setTaggedPeople] = useState('');
  const [selectedEmotions, setSelectedEmotions] = useState(['Warm & Loving']);

  // Loading & status states
  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const fileInputRef = useRef(null);
  const audioFileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const previewAudioElementRef = useRef(null);
  const timerIntervalRef = useRef(null);

  // Live Speech-to-Text Dictation Hook
  const {
    isSupported: isSpeechSupported,
    isListening,
    startListening,
    stopListening,
    interimTranscript,
  } = useSpeechRecognition({
    onResult: (fullText) => {
      setAnecdote(fullText);
    },
  });

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Clean up speech and audio on unmount or close
  const handleClose = () => {
    stopSpeech();
    if (isListening) stopListening();
    if (isRecordingVoice) stopVoiceRecording();
    if (previewAudioElementRef.current) {
      previewAudioElementRef.current.pause();
      previewAudioElementRef.current = null;
    }
    setIsPlayingAudio(false);
    setIsPlayingRecordedAudio(false);
    setErrorMessage('');
    setSuccessMessage('');
    onClose();
  };

  if (!isOpen) return null;

  // Handle local photo selection (from disk or camera)
  const handlePhotoSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setPhotoFile(file);
    const localPreview = URL.createObjectURL(file);
    setPhotoPreview(localPreview);
    setImageUrl('');
    setIsUploadingPhoto(true);
    setErrorMessage('');

    try {
      const uploadRes = await uploadMemoryPhoto(file);
      setImageUrl(uploadRes.image_url);

      // Auto-tag any detected faces into the tagged people list
      if (uploadRes.detected_people && uploadRes.detected_people.length > 0) {
        setDetectedFaces(uploadRes.detected_people);
        const currentList = taggedPeople
          ? taggedPeople.split(',').map((s) => s.trim()).filter(Boolean)
          : [];
        const combined = Array.from(
          new Set([...currentList, ...uploadRes.detected_people])
        );
        setTaggedPeople(combined.join(', '));
      }

      // Auto-populate date, era, and location from photo's EXIF metadata
      if (uploadRes.exif && uploadRes.exif.has_exif) {
        setExifMetadata(uploadRes.exif);
        if (uploadRes.exif.date_occurred && !dateOccurred) {
          setDateOccurred(uploadRes.exif.date_occurred);
        }
        if (uploadRes.exif.era) {
          setEra(uploadRes.exif.era);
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
      setErrorMessage('Could not analyze photo with local AI, but you can still save the memory.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // --- Voice Memory: Live Dictation Handler ---
  const handleToggleDictation = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  // --- Voice Memory: Direct Microphone Recording with MediaRecorder ---
  const startVoiceRecording = async () => {
    try {
      setErrorMessage('');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        clearInterval(timerIntervalRef.current);
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const audioFile = new File(
          [audioBlob],
          `voice_note_${Date.now()}.webm`,
          { type: 'audio/webm' }
        );
        const blobUrl = URL.createObjectURL(audioBlob);
        setRecordedAudioPreview(blobUrl);
        setIsUploadingAudio(true);

        try {
          const res = await uploadMemoryAudio(audioFile);
          setAudioUrl(res.audio_url);
          if (res.transcription && !anecdote.trim()) {
            setAnecdote(res.transcription);
          }
        } catch (err) {
          console.error('Error uploading recorded voice note:', err);
          setErrorMessage('Could not upload voice note to server.');
        } finally {
          setIsUploadingAudio(false);
        }

        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecordingVoice(true);
      setAudioRecordingSeconds(0);
      timerIntervalRef.current = setInterval(() => {
        setAudioRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      console.error('Error accessing microphone:', err);
      setErrorMessage('Unable to access microphone. Please ensure microphone permissions are granted.');
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && isRecordingVoice) {
      mediaRecorderRef.current.stop();
      setIsRecordingVoice(false);
      clearInterval(timerIntervalRef.current);
    }
  };

  // --- Voice Memory: Upload Audio File ---
  const handleAudioFileSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    setRecordedAudioPreview(localUrl);
    setIsUploadingAudio(true);
    setErrorMessage('');

    try {
      const res = await uploadMemoryAudio(file);
      setAudioUrl(res.audio_url);
      if (res.transcription && !anecdote.trim()) {
        setAnecdote(res.transcription);
      }
    } catch (err) {
      console.error('Audio file upload error:', err);
      setErrorMessage('Could not upload audio file.');
    } finally {
      setIsUploadingAudio(false);
    }
  };

  // Play / Pause Recorded Voice Preview
  const handleTogglePlayRecordedAudio = () => {
    if (!recordedAudioPreview && !audioUrl) return;

    if (!previewAudioElementRef.current) {
      const audio = new Audio(recordedAudioPreview || formatImageUrl(audioUrl));
      audio.onended = () => setIsPlayingRecordedAudio(false);
      audio.onerror = () => setIsPlayingRecordedAudio(false);
      previewAudioElementRef.current = audio;
    }

    if (isPlayingRecordedAudio) {
      previewAudioElementRef.current.pause();
      setIsPlayingRecordedAudio(false);
    } else {
      previewAudioElementRef.current.play();
      setIsPlayingRecordedAudio(true);
    }
  };

  const handleRemoveVoiceNote = () => {
    if (previewAudioElementRef.current) {
      previewAudioElementRef.current.pause();
      previewAudioElementRef.current = null;
    }
    setAudioUrl('');
    setRecordedAudioPreview('');
    setIsPlayingRecordedAudio(false);
  };

  // Toggle person tag chip
  const handleTogglePersonChip = (personName) => {
    const currentList = taggedPeople
      ? taggedPeople.split(',').map((s) => s.trim()).filter(Boolean)
      : [];
    if (currentList.includes(personName)) {
      setTaggedPeople(currentList.filter((p) => p !== personName).join(', '));
    } else {
      setTaggedPeople([...currentList, personName].join(', '));
    }
  };

  // Toggle emotion chip
  const handleToggleEmotion = (emotion) => {
    if (selectedEmotions.includes(emotion)) {
      setSelectedEmotions(selectedEmotions.filter((e) => e !== emotion));
    } else {
      setSelectedEmotions([...selectedEmotions, emotion]);
    }
  };

  // Auto-generate AI narrative story
  const handleGenerateStory = async () => {
    if (!title.trim()) {
      setErrorMessage('Please provide a memory title first so the AI knows what to write about!');
      return;
    }

    setErrorMessage('');
    setIsGeneratingStory(true);
    try {
      const res = await generateStory({
        title,
        tagged_people: taggedPeople,
        location,
        date_occurred: dateOccurred,
        category,
        anecdote,
      });
      setAiStory(res.story);
    } catch (err) {
      console.error('Error generating AI narrative:', err);
      setErrorMessage('Unable to reach AI storyteller. You can still type a warm description manually.');
    } finally {
      setIsGeneratingStory(false);
    }
  };

  // Audio preview of generated story (TTS)
  const handleToggleAudioPreview = () => {
    if (isPlayingAudio) {
      stopSpeech();
      setIsPlayingAudio(false);
    } else {
      const storyText = aiStory || anecdote || title;
      if (!storyText) return;
      speakText(
        storyText,
        () => setIsPlayingAudio(true),
        () => setIsPlayingAudio(false)
      );
    }
  };

  // Submit memory creation
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMessage('Please enter a memory title.');
      return;
    }

    setIsSaving(true);
    setErrorMessage('');

    const finalImageUrl =
      imageUrl ||
      photoPreview ||
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80';

    try {
      await createMemory({
        title: title.trim(),
        description: anecdote.trim() || title.trim(),
        ai_story: aiStory.trim() || anecdote.trim() || title.trim(),
        date_occurred: dateOccurred.trim(),
        era,
        location: location.trim(),
        latitude,
        longitude,
        category,
        image_url: finalImageUrl,
        audio_url: audioUrl || null,
        tagged_people: taggedPeople.trim(),
        emotions: selectedEmotions.join(', '),
      });

      setSuccessMessage(`"${title}" has been lovingly saved to the Memory Vault!`);

      // Reset form states
      setTitle('');
      setAnecdote('');
      setAiStory('');
      setDateOccurred('');
      setEra('This Week & Recent Days');
      setLocation('');
      setLatitude(null);
      setLongitude(null);
      setCategory('Family');
      setPhotoFile(null);
      setPhotoPreview('');
      setImageUrl('');
      setAudioUrl('');
      setRecordedAudioPreview('');
      setDetectedFaces([]);
      setExifMetadata(null);
      setTaggedPeople('');
      setSelectedEmotions(['Warm & Loving']);
      stopSpeech();

      // Notify parent and close
      setTimeout(() => {
        if (onMemoryAdded) onMemoryAdded();
        handleClose();
      }, 1200);
    } catch (err) {
      console.error('Error saving memory:', err);
      setErrorMessage('Failed to save memory. Please check your connection and try again.');
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-headline"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/40 backdrop-blur-xs animate-fade-in select-none"
    >
      <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 sm:p-8 shadow-2xl border border-[#EAEAEC] relative text-[#37384F] custom-scrollbar">
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-[#F7F7F5] hover:bg-[#EDEDED] text-[#37384F] transition"
          aria-label="Close add memory modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="space-y-1.5 mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-[#89BE88]" />
            <span>Preserve a Cherished Memory</span>
          </div>
          <h2
            id="modal-headline"
            className="text-xl sm:text-2xl font-extrabold text-[#37384F] tracking-tight"
          >
            Add to {patientName ? `${patientName}'s Memory Vault` : 'Memory Vault'}
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5]">
            Save comforting photos, loved ones' authentic voices, and stories to revisit whenever reassurance is needed.
          </p>
        </div>

        {/* Success Banner */}
        {successMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-3 animate-fade-in">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Error Banner */}
        {errorMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm font-semibold flex items-center gap-3 animate-fade-in">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Photo Upload & Preview Section */}
          <div className="bg-[#F4F8F2] rounded-2xl p-4 sm:p-5 border border-[#DDEBDD] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-[#5F965E]" />
                <span>Memory Photograph</span>
              </label>

              {/* Source Tabs */}
              <div className="flex items-center bg-white rounded-xl p-0.5 border border-[#DDEBDD] text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setPhotoSource('upload')}
                  className={`px-3 py-1 rounded-lg transition ${
                    photoSource === 'upload'
                      ? 'bg-[#6FA66D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  File Upload
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoSource('url')}
                  className={`px-3 py-1 rounded-lg transition ${
                    photoSource === 'url'
                      ? 'bg-[#6FA66D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Web Link
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoSource('presets')}
                  className={`px-3 py-1 rounded-lg transition ${
                    photoSource === 'presets'
                      ? 'bg-[#6FA66D] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Presets
                </button>
              </div>
            </div>

            {/* Active Photo Mode Input */}
            {photoSource === 'upload' && (
              <div>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="relative rounded-2xl border-2 border-dashed border-[#B8D4B6] hover:border-[#89BE88] bg-white hover:bg-[#FAFCF9] transition cursor-pointer p-4 sm:p-6 text-center group"
                >
                  {photoPreview || imageUrl ? (
                    <div className="relative max-h-56 mx-auto overflow-hidden rounded-xl">
                      <img
                        src={photoPreview || formatImageUrl(imageUrl)}
                        alt="Memory preview"
                        className="w-full h-48 sm:h-56 object-cover rounded-xl"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPhotoFile(null);
                          setPhotoPreview('');
                          setImageUrl('');
                          setDetectedFaces([]);
                          setExifMetadata(null);
                        }}
                        className="absolute top-3 right-3 p-2 rounded-full bg-slate-900/80 hover:bg-slate-900 text-white shadow-md transition"
                        title="Remove photo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 py-4">
                      <div className="w-12 h-12 rounded-full bg-[#E4F0E2] text-[#4A7B49] flex items-center justify-center mx-auto">
                        <Upload className="w-6 h-6" />
                      </div>
                      <p className="text-sm font-bold text-slate-800">
                        Click or drag & drop a photo here
                      </p>
                      <p className="text-xs text-slate-500">
                        Select a JPG, PNG from your computer or phone camera.
                      </p>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoSelected}
                    className="hidden"
                  />
                </div>

                {isUploadingPhoto && (
                  <div className="flex items-center justify-center gap-2 mt-2 text-xs font-bold text-[#4A7B49] animate-pulse">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing photo metadata & recognizing familiar faces...</span>
                  </div>
                )}

                {/* EXIF Metadata Auto-Detected Reassurance Banner */}
                {exifMetadata?.has_exif && (
                  <div className="mt-3 p-3.5 rounded-2xl bg-[#F4F8F2] border border-[#DDEBDD] text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
                    <div className="flex items-start sm:items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-[#E4F0E2] text-[#4A7B49] flex items-center justify-center shrink-0">
                        <Sparkles className="w-4 h-4 text-[#5F965E]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-slate-900 text-sm font-serif-warm">
                            📸 EXIF Metadata Auto-Extracted!
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            Auto-Filled
                          </span>
                        </div>
                        <p className="text-slate-600 text-xs mt-0.5">
                          {exifMetadata.date_occurred && <span>Taken: <strong>{exifMetadata.date_occurred}</strong></span>}
                          {exifMetadata.location && <span> • Location: <strong>{exifMetadata.location}</strong></span>}
                          {exifMetadata.era && <span> • Era: <strong>{exifMetadata.era}</strong></span>}
                          {exifMetadata.camera_model && <span> • Camera: {exifMetadata.camera_model}</span>}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {photoSource === 'url' && (
              <div className="space-y-2">
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    setPhotoPreview('');
                  }}
                  placeholder="Paste direct image link: https://..."
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm bg-white"
                />
                {imageUrl && (
                  <div className="relative h-44 w-full rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
                    <img
                      src={formatImageUrl(imageUrl)}
                      alt="URL preview"
                      className="w-full h-full object-cover"
                      onError={() => setErrorMessage('Unable to load image from URL.')}
                    />
                  </div>
                )}
              </div>
            )}

            {photoSource === 'presets' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRESET_PHOTOS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setImageUrl(preset.url);
                      setPhotoPreview('');
                      setEra(preset.era);
                      setCategory(preset.category);
                    }}
                    className={`relative rounded-xl overflow-hidden border-2 transition text-left group aspect-video ${
                      imageUrl === preset.url
                        ? 'border-[#6FA66D] ring-2 ring-[#89BE88]/40'
                        : 'border-slate-200 hover:border-[#B8D4B6]'
                    }`}
                  >
                    <img
                      src={preset.url}
                      alt={preset.label}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent flex items-end p-2">
                      <span className="text-white text-[11px] font-bold leading-tight">
                        {preset.label}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {/* Auto-detected Faces Badge */}
            {detectedFaces.length > 0 && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 space-y-1 animate-fade-in">
                <span className="text-[11px] font-bold text-emerald-900 uppercase tracking-wider block">
                  ✨ Faces Identified by AI Recognition:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {detectedFaces.map((faceName, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-0.5 rounded-full bg-emerald-200 text-emerald-900 text-xs font-bold"
                    >
                      {faceName}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 2. Core Details Grid */}
          <div className="space-y-4">
            {/* Title */}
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
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-base font-serif-warm font-semibold text-slate-900"
              />
            </div>

            {/* Time-Anchor Era & Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#5F965E]" />
                  <span>Life Chapter (Time Anchor)</span>
                </label>
                <select
                  value={era}
                  onChange={(e) => setEra(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm bg-white font-medium"
                >
                  <option value="This Week & Recent Days">🌸 This Week & Recent Days</option>
                  <option value="Last Summer & Recent Trips (2025–2026)">
                    ☀️ Last Summer & Recent Trips (2025–2026)
                  </option>
                  <option value="When The Kids Were Growing Up (Family Years)">
                    🏡 When The Kids Were Growing Up (Family Years)
                  </option>
                  <option value="From Your College & Youth Days (1970s)">
                    🎓 From Your College & Youth Days (1970s)
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Memory Category
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm bg-white font-medium"
                >
                  <option value="Family">Family</option>
                  <option value="Travel">Travel</option>
                  <option value="Milestones">Milestones</option>
                  <option value="Daily Joy">Daily Joy</option>
                </select>
              </div>
            </div>

            {/* Date & Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Approximate Date or Year
                </label>
                <input
                  type="text"
                  value={dateOccurred}
                  onChange={(e) => setDateOccurred(e.target.value)}
                  placeholder="e.g. August 2026 or Summer 1984"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Location</span>
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Munnar, Kerala or Maplewood Garden"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm"
                />
                <CoordinatePicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => { setLatitude(lat); setLongitude(lng); }} />
              </div>
            </div>

            {/* Tagged Loved Ones & Quick Select */}
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#5F965E]" />
                <span>Tagged Loved Ones</span>
              </label>
              <input
                type="text"
                value={taggedPeople}
                onChange={(e) => setTaggedPeople(e.target.value)}
                placeholder="e.g. Sarah Vance, Abhijith, Hari"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm"
              />

              {/* Familiar People Quick Chips */}
              {people && people.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[11px] font-bold text-slate-400 mr-1">
                    Quick Tag:
                  </span>
                  {people.map((person) => {
                    const isTagged = taggedPeople
                      .toLowerCase()
                      .includes(person.name.toLowerCase());
                    return (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => handleTogglePersonChip(person.name)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold transition ${
                          isTagged
                            ? 'bg-[#6FA66D] text-white'
                            : 'bg-[#EAF3E8] text-[#4A7B49] hover:bg-[#DDEBDD]'
                        }`}
                      >
                        {isTagged && <Check className="w-3 h-3" />}
                        <span>{person.name}</span>
                        {person.relationship && (
                          <span className="text-[10px] opacity-75">
                            ({person.relationship})
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* --- 3. VOICE TO MEMORY & LIVE DICTATION SECTION --- */}
            <div className="bg-[#F4F8F2] rounded-2xl p-4 sm:p-5 border border-[#DDEBDD] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                    <Mic className="w-4 h-4 text-[#5F965E]" />
                    <span>Voice to Memory (Speech-to-Text & Audio Vault)</span>
                  </h3>
                  <p className="text-xs text-slate-500">
                    Speak your memory aloud or attach a voice note of a loved one to hear.
                  </p>
                </div>

                {/* Voice Action Controls */}
                <div className="flex items-center gap-2">
                  {/* Live Speech-to-Text Button */}
                  <button
                    type="button"
                    onClick={handleToggleDictation}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow-xs ${
                      isListening
                        ? 'bg-[#6FA66D] text-white animate-pulse ring-2 ring-[#89BE88]'
                        : 'bg-white border border-[#CFE3CE] text-[#4A7B49] hover:bg-[#EDF5EB]'
                    }`}
                    title={isListening ? 'Stop live speech dictation' : 'Speak into microphone'}
                  >
                    {isListening ? (
                      <>
                        <Radio className="w-3.5 h-3.5 text-white animate-ping" />
                        <span>Listening Live...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-[#5F965E]" />
                        <span>Speak to Type</span>
                      </>
                    )}
                  </button>

                  {/* Record Voice Note / Stop Record Button */}
                  <button
                    type="button"
                    onClick={isRecordingVoice ? stopVoiceRecording : startVoiceRecording}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition shadow-xs ${
                      isRecordingVoice
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-white border border-[#CFE3CE] text-[#4A7B49] hover:bg-[#EDF5EB]'
                    }`}
                  >
                    {isRecordingVoice ? (
                      <>
                        <Pause className="w-3.5 h-3.5 text-white" />
                        <span>Stop Rec ({audioRecordingSeconds}s)</span>
                      </>
                    ) : (
                      <>
                        <FileAudio className="w-3.5 h-3.5 text-[#5F965E]" />
                        <span>Record Voice Note</span>
                      </>
                    )}
                  </button>

                  {/* Upload Audio File Button */}
                  <button
                    type="button"
                    onClick={() => audioFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-bold shadow-xs transition"
                    title="Upload .mp3, .wav, or .m4a audio file"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-500" />
                    <span className="hidden sm:inline">Upload Audio</span>
                  </button>
                  <input
                    ref={audioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioFileSelected}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Listening Active Indicator & Live Interim Wave */}
              {isListening && (
                <div className="p-3 bg-white rounded-xl border border-[#CFE3CE] flex items-center gap-3 animate-fade-in">
                  <div className="flex items-center gap-1">
                    <span className="w-1.5 h-4 bg-[#89BE88] rounded-full animate-pulse" />
                    <span className="w-1.5 h-6 bg-[#89BE88] rounded-full animate-pulse delay-75" />
                    <span className="w-1.5 h-3 bg-[#89BE88] rounded-full animate-pulse delay-150" />
                  </div>
                  <div className="flex-1 text-xs text-[#4A7B49] font-medium italic">
                    {interimTranscript || 'Speak naturally into your microphone...'}
                  </div>
                </div>
              )}

              {/* Uploading Audio Progress Indicator */}
              {isUploadingAudio && (
                <div className="flex items-center justify-center gap-2 p-2 text-xs font-bold text-[#4A7B49] animate-pulse bg-white rounded-xl">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Transcribing voice and attaching audio clip...</span>
                </div>
              )}

              {/* Attached Audio Preview Player */}
              {(audioUrl || recordedAudioPreview) && (
                <div className="p-3.5 bg-white rounded-xl border border-[#DDEBDD] flex items-center justify-between gap-3 animate-fade-in">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={handleTogglePlayRecordedAudio}
                      className="w-10 h-10 rounded-full bg-[#6FA66D] hover:bg-[#5F965E] text-white flex items-center justify-center transition shrink-0"
                    >
                      {isPlayingRecordedAudio ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4 ml-0.5" />
                      )}
                    </button>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <Music className="w-3.5 h-3.5 text-[#5F965E]" />
                        <span className="text-xs font-bold text-slate-800">
                          Authentic Voice Recording Attached
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Tap anytime to hear this authentic voice recording!
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRemoveVoiceNote}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                    title="Remove attached voice recording"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Personal Anecdote / Spoken Notes */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Personal Anecdote / Spoken Notes
                </label>
                <textarea
                  rows={2}
                  value={anecdote}
                  onChange={(e) => setAnecdote(e.target.value)}
                  placeholder="Words will type here as you speak, or type details like: 'We had warm chamomile tea while listening to the birds...'"
                  className="w-full px-4 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm bg-white font-medium"
                />
              </div>
            </div>

            {/* Emotional Tone Chips */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5 flex items-center gap-1">
                <Heart className="w-3.5 h-3.5 text-[#5F965E]" />
                <span>Emotional Feeling</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {EMOTION_OPTIONS.map((emo) => {
                  const isSelected = selectedEmotions.includes(emo);
                  return (
                    <button
                      key={emo}
                      type="button"
                      onClick={() => handleToggleEmotion(emo)}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition ${
                        isSelected
                          ? 'bg-[#6FA66D] text-white'
                          : 'bg-[#EAF3E8] text-[#4A7B49] hover:bg-[#DDEBDD]'
                      }`}
                    >
                      {isSelected ? '✓ ' : ''}
                      {emo}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. AI Therapeutic Storyteller Section */}
            <div className="pt-3 border-t border-slate-200/80 space-y-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
                  Comforting 2nd-Person Narrative Story (What Happened)
                </label>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {aiStory && (
                    <button
                      type="button"
                      onClick={handleToggleAudioPreview}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        isPlayingAudio
                          ? 'bg-[#6FA66D] text-white animate-pulse'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                      title={isPlayingAudio ? 'Stop audio' : 'Listen to story aloud'}
                    >
                      {isPlayingAudio ? (
                        <VolumeX className="w-3.5 h-3.5" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5 text-[#5F965E]" />
                      )}
                      <span>{isPlayingAudio ? 'Stop Listening' : 'Preview Audio'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleGenerateStory}
                    disabled={isGeneratingStory}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6FA66D] hover:bg-[#5F965E] text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{isGeneratingStory ? 'Crafting Narrative...' : 'Generate AI Story'}</span>
                  </button>
                </div>
              </div>

              <textarea
                rows={3}
                value={aiStory}
                onChange={(e) => setAiStory(e.target.value)}
                placeholder="Click 'Generate AI Story' to let Memento compose a soothing retelling, or write your own gentle story..."
                className="w-full px-4 py-2.5 rounded-xl border border-slate-300 focus:ring-2 focus:ring-[#89BE88] focus:outline-none text-sm font-serif-warm leading-relaxed bg-white"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-7 py-3 rounded-xl bg-[#6FA66D] hover:bg-[#5F965E] disabled:opacity-50 text-white font-bold text-sm transition flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Preserving to Vault...</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Save to Memory Vault</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
