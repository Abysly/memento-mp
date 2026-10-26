import React, { useState, useEffect } from 'react';
import PhotoReviewWorkflow from './PhotoReviewWorkflow';
import {
  ScanFace,
  Upload,
  Volume2,
  Phone,
  RefreshCw,
  UserCheck,
  AlertCircle,
} from 'lucide-react';
import { getSampleImages, recognizeFace, formatImageUrl } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';

export default function FaceScanner({ onNavigateToPerson }) {
  const [activeScannerView, setActiveScannerView] = useState('scan');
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
      const detail =
        err?.response?.data?.detail ||
        'No face detected in the photo. Please upload a clear photo showing a face.';
      setErrorMessage(detail);
      setScanResult(null);
    } finally {
      setIsLoading(false);
    }
  };

  const handleListenFace = (face) => {
    if (!face.person) {
      speakText(`This face is ${face.name}.`);
      return;
    }
    const text = `This is ${face.name}, ${face.person.relationship}. ${face.person.bio || ''} ${
      face.person.key_memories_summary || ''
    }`;
    speakText(
      text,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  return (
    <div className="space-y-6 animate-fade-in select-none">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
          <ScanFace className="w-3.5 h-3.5 text-[#89BE88]" />
          <span>Local Face Recognition AI</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
          Who Is In This Photo?
        </h2>
        <p className="text-xs sm:text-sm text-[#9AA5B5] mt-0.5">
          Pick a family photo or upload any picture. Memento will recognize familiar loved ones and remind you who they are.
        </p>
      </div>

      <div className="flex gap-2 border-b border-[#EAEAEC] pb-3">
        <button
          type="button"
          onClick={() => setActiveScannerView('scan')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${activeScannerView === 'scan' ? 'bg-[#89BE88] text-white' : 'bg-white text-[#37384F] hover:bg-[#F7F7F5]'}`}
        >
          Scan a Photo
        </button>
        <button
          type="button"
          onClick={() => setActiveScannerView('review')}
          className={`rounded-xl px-4 py-2 text-xs font-bold transition ${activeScannerView === 'review' ? 'bg-[#89BE88] text-white' : 'bg-white text-[#37384F] hover:bg-[#F7F7F5]'}`}
        >
          Review & Confirm Faces
        </button>
      </div>

      {activeScannerView === 'review' ? <PhotoReviewWorkflow /> : <>

      {/* Sample Gallery Card */}
      <div className="bg-white rounded-2xl p-5 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] space-y-3">
        <span className="text-xs font-bold uppercase tracking-wider text-[#9AA5B5] block">
          Try a Family Photo:
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {sampleImages.map((sample, idx) => (
            <button
              key={sample.filename}
              onClick={() => handleSelectSample(sample.filename)}
              className={`relative rounded-xl overflow-hidden aspect-square border-2 transition group ${
                selectedSample === sample.filename
                  ? 'border-[#89BE88] ring-2 ring-[#89BE88]/30 shadow-xs scale-102'
                  : 'border-[#EAEAEC] hover:border-[#89BE88]/40'
              }`}
            >
              <img
                src={formatImageUrl(sample.url)}
                alt={`Sample ${idx + 1}`}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
              <div className="absolute inset-x-0 bottom-0 bg-black/50 py-0.5 text-center text-[10px] text-white font-bold">
                Photo #{idx + 1}
              </div>
            </button>
          ))}
        </div>

        {/* Upload Custom Photo Option */}
        <div className="pt-3 border-t border-[#EAEAEC] flex items-center justify-between gap-4">
          <span className="text-xs text-[#9AA5B5]">Or upload your own photo:</span>
          <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] font-semibold text-xs text-[#37384F] cursor-pointer transition">
            <Upload className="w-3.5 h-3.5 text-[#89BE88]" />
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
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Column: Image Preview with Face Boxes */}
        <div className="bg-white rounded-2xl p-5 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] space-y-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-[#37384F] text-base flex items-center gap-2">
                <span>Scanned Image</span>
                {scanResult && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49]">
                    {scanResult.total_faces} Face(s) Detected
                  </span>
                )}
              </h3>

              {isLoading && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#89BE88] animate-pulse">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Scanning faces...</span>
                </div>
              )}
            </div>

            <div className="relative rounded-xl overflow-hidden bg-[#F7F7F5] aspect-4/3 flex items-center justify-center border border-[#EAEAEC]">
              {isLoading ? (
                <div className="flex flex-col items-center gap-3 p-6 text-center">
                  <div className="w-10 h-10 rounded-full border-3 border-[#89BE88] border-t-transparent animate-spin" />
                  <p className="font-bold text-[#37384F] text-xs">
                    Scanning photo with neural face recognizer...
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
                <div className="text-center p-6 text-[#9AA5B5]">
                  <ScanFace className="w-8 h-8 mx-auto mb-1 opacity-40" />
                  <span className="text-xs">Select or upload a photo above</span>
                </div>
              )}
            </div>
          </div>

          <p className="text-[11px] text-[#9AA5B5] text-center">
            Green bounding box indicates a confirmed match in your family registry.
          </p>
        </div>

        {/* Right Column: Matched Profiles & Explanations */}
        <div className="space-y-3">
          <h3 className="font-bold text-[#37384F] text-base">Recognized Family & Friends</h3>

          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {scanResult?.detected_faces?.length === 0 && !isLoading && (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-[#EAEAEC]">
              <AlertCircle className="w-8 h-8 text-[#9AA5B5] mx-auto mb-2 opacity-50" />
              <h4 className="font-bold text-[#37384F] text-sm">No Faces Detected</h4>
              <p className="text-xs text-[#9AA5B5] mt-0.5">
                Try picking another sample photo where faces are clearly visible.
              </p>
            </div>
          )}

          <div className="space-y-3">
            {scanResult?.detected_faces?.map((face) => {
              const isMatch = face.name !== 'Unknown';
              return (
                <div
                  key={face.face_index}
                  className={`bg-white rounded-2xl p-5 border transition-all ${
                    isMatch
                      ? 'border-[#89BE88] shadow-xs'
                      : 'border-[#EAEAEC] opacity-80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm ${
                          isMatch
                            ? 'bg-[#89BE88]/15 text-[#4A7B49]'
                            : 'bg-[#F7F7F5] text-[#9AA5B5]'
                        }`}
                      >
                        {isMatch ? <UserCheck className="w-5 h-5 text-[#89BE88]" /> : '?'}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-lg font-bold text-[#37384F]">
                            {face.name}
                          </h4>
                          {isMatch && (
                            <span className="px-2.5 py-0.5 rounded-full bg-[#89BE88] text-white text-[11px] font-bold">
                              {face.relationship || face.person?.relationship || 'Loved One'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => handleListenFace(face)}
                      className="p-2 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] transition"
                      title="Read identity out loud"
                      aria-label="Listen to person explanation"
                    >
                      <Volume2 className="w-4 h-4 text-[#89BE88]" />
                    </button>
                  </div>

                  {face.person && (
                    <div className="mt-3 space-y-1.5 text-xs">
                      <p className="text-[#37384F] leading-relaxed">{face.person.bio}</p>
                      {face.person.key_memories_summary && (
                        <p className="text-[11px] text-[#37384F] bg-[#F7F7F5] p-2.5 rounded-xl border border-[#EAEAEC]">
                          <strong>Things you love:</strong> {face.person.key_memories_summary}
                        </p>
                      )}
                    </div>
                  )}

                  {face.person?.phone_number && (
                    <div className="mt-3 pt-2.5 border-t border-[#EAEAEC] flex items-center justify-between">
                      <span className="text-[11px] text-[#9AA5B5]">Want to talk to them?</span>
                      <a
                        href={`tel:${face.person.phone_number}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white text-xs font-bold transition"
                      >
                        <Phone className="w-3 h-3" />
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
      </>}
    </div>
  );
}
