import React, { useState, useEffect } from 'react';
import {
  ScanFace,
  Upload,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Sparkles,
  Phone,
  ArrowRight,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { getSampleImages, recognizeFace, formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function FaceScanner({ onNavigateToPerson }) {
  const [sampleImages, setSampleImages] = useState([]);
  const [selectedSample, setSelectedSample] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    fetchSampleImages();
    return () => stopSpeech();
  }, []);

  const fetchSampleImages = async () => {
    try {
      const data = await getSampleImages();
      setSampleImages(data);
      // Auto-select first sample for instant demo ready
      if (data.length > 0) {
        handleSelectSample(data[0].filename);
      }
    } catch (err) {
      console.error('Error fetching sample images:', err);
    }
  };

  const handleSelectSample = async (filename) => {
    setSelectedSample(filename);
    setUploadedFile(null);
    setPreviewUrl(formatImageUrl(`/static/test_images/${filename}`));
    runRecognition({ sample_filename: filename });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setSelectedSample(null);
    setUploadedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    runRecognition({ file });
  };

  const runRecognition = async (payload) => {
    setIsLoading(true);
    setErrorMessage(null);
    setScanResult(null);
    stopSpeech();

    try {
      const result = await recognizeFace(payload);
      setScanResult(result);

      // Auto-narrate findings
      if (result.detected_faces?.length > 0) {
        const names = result.detected_faces
          .map((f) => f.name)
          .filter((n) => n !== 'Unknown');

        let message = '';
        if (names.length > 0) {
          message = `I recognized ${names.join(' and ')} in this photo! Let me tell you about them.`;
        } else {
          message = 'I detected faces in this photo, but they are not in your familiar circle yet.';
        }
        speakText(
          message,
          () => setIsSpeaking(true),
          () => setIsSpeaking(false)
        );
      }
    } catch (err) {
      console.error('Face recognition error:', err);
      setErrorMessage(
        'Could not process face recognition. Please try another photo or ensure the face is visible.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleListenFace = (face) => {
    if (!face.person) {
      speakText(`This face is ${face.name}.`);
      return;
    }
    const text = `This is ${face.name}, ${face.person.relationship}. ${face.person.bio || ''} ${face.person.key_memories_summary || ''}`;
    speakText(
      text,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-100 text-teal-800 text-xs font-bold mb-2">
          <ScanFace className="w-4 h-4" />
          <span>Local Face Recognition AI</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 font-serif-warm">
          Who Is In This Photo?
        </h1>
        <p className="text-base text-slate-600 mt-1">
          Pick a family photo or upload any picture. Memento will recognize familiar loved ones and remind you who they are.
        </p>
      </div>

      {/* One-Click Sample Gallery */}
      <div className="bg-white rounded-3xl p-6 border border-amber-100 shadow-xs space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
          Try a Family Photo:
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
          {sampleImages.map((sample, idx) => (
            <button
              key={sample.filename}
              onClick={() => handleSelectSample(sample.filename)}
              className={`relative rounded-2xl overflow-hidden aspect-square border-2 transition group ${
                selectedSample === sample.filename
                  ? 'border-rose-500 ring-2 ring-rose-200 shadow-md scale-105'
                  : 'border-slate-200 hover:border-amber-300'
              }`}
            >
              <img
                src={formatImageUrl(sample.url)}
                alt={`Sample ${idx + 1}`}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform"
              />
              <div className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[10px] text-white font-bold">
                Photo #{idx + 1}
              </div>
            </button>
          ))}
        </div>

        {/* Upload Custom Photo option */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-500">Or upload your own photo:</span>
          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-xs text-slate-700 cursor-pointer transition">
            <Upload className="w-3.5 h-3.5" />
            <span>Upload Photo</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Recognition Scanner & Results Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column: Image Preview with Face Boxes */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900 text-lg flex items-center gap-2">
                <span>Scanned Image</span>
                {scanResult && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {scanResult.total_faces} Face(s) Detected
                  </span>
                )}
              </h3>

              {isLoading && (
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-600 animate-pulse">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Scanning faces...</span>
                </div>
              )}
            </div>

            <div className="relative rounded-2xl overflow-hidden bg-slate-100 aspect-4/3 flex items-center justify-center border border-slate-200">
              {isLoading ? (
                <div className="flex flex-col items-center gap-3 p-6 text-center">
                  <div className="w-14 h-14 rounded-full border-4 border-rose-500 border-t-transparent animate-spin" />
                  <p className="font-bold text-slate-800 text-sm">
                    Scanning photo with neural face recognizer...
                  </p>
                  <p className="text-xs text-slate-500 max-w-xs">
                    Comparing facial landmarks with your known family directory.
                  </p>
                </div>
              ) : scanResult?.annotated_image ? (
                <img
                  src={scanResult.annotated_image}
                  alt="Scanned result"
                  className="w-full h-full object-contain"
                />
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center p-6 text-slate-400">
                  <ScanFace className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <span>Select or upload a photo above</span>
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-400 text-center">
            Green bounding box indicates a confirmed match in your family registry.
          </p>
        </div>

        {/* Right Column: Matched Profiles & Explanations */}
        <div className="space-y-4">
          <h3 className="font-bold text-slate-900 text-lg">Recognized Family & Friends</h3>

          {errorMessage && (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-500" />
              <span>{errorMessage}</span>
            </div>
          )}

          {scanResult?.detected_faces?.length === 0 && !isLoading && (
            <div className="bg-white rounded-3xl p-8 text-center border border-dashed border-slate-300">
              <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
              <h4 className="font-bold text-slate-800 text-base">No Faces Detected</h4>
              <p className="text-xs text-slate-500 mt-1">
                Try picking another sample photo where faces are clearly visible.
              </p>
            </div>
          )}

          <div className="space-y-4">
            {scanResult?.detected_faces?.map((face) => {
              const isMatch = face.name !== 'Unknown';
              return (
                <div
                  key={face.face_index}
                  className={`bg-white rounded-3xl p-6 border transition-all ${
                    isMatch
                      ? 'border-emerald-200 shadow-md ring-1 ring-emerald-100'
                      : 'border-slate-200 opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold text-lg ${
                          isMatch
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {isMatch ? <UserCheck className="w-6 h-6" /> : '?'}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-2xl font-bold text-slate-900 font-serif-warm">
                            {face.name}
                          </h4>
                          {isMatch && (
                            <span className="px-3 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-extrabold shadow-xs">
                              {face.relationship || face.person?.relationship || 'Loved One'}
                            </span>
                          )}
                        </div>
                        {isMatch && (
                          <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                            <span>Relationship:</span>
                            <span className="text-emerald-700 font-extrabold uppercase">
                              {face.relationship || face.person?.relationship}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => handleListenFace(face)}
                      className="p-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 transition"
                      title="Read identity out loud"
                      aria-label="Listen to person explanation"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Details about them */}
                  {face.person && (
                    <div className="mt-4 space-y-2 text-sm">
                      <p className="text-slate-700 font-medium">
                        {face.person.bio}
                      </p>
                      {face.person.key_memories_summary && (
                        <p className="text-xs text-slate-500 bg-amber-50/50 p-3 rounded-xl border border-amber-100/60">
                          <strong>Things you love:</strong> {face.person.key_memories_summary}
                        </p>
                      )}
                      {face.person.last_seen && (
                        <div className="text-xs text-slate-400 pt-1">
                          Last visited you: <span className="font-semibold text-slate-600">{face.person.last_seen}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {face.person?.phone_number && (
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-500">Want to talk to them?</span>
                      <a
                        href={`tel:${face.person.phone_number}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-bold"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>Call {face.person.phone_number}</span>
                      </a>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
