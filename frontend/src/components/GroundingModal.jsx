import React, { useEffect, useState } from 'react';
import { Heart, Phone, Volume2, X, CheckCircle, Home, ShieldCheck } from 'lucide-react';
import { speakText, stopSpeech } from '../utils/speech';

export default function GroundingModal({ isOpen, onClose, orientation }) {
  const [breathingPhase, setBreathingPhase] = useState('Breathe in gently...');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      return;
    }

    // Auto-read reassuring grounding message when modal opens
    let reassuranceMessage = 'Take a gentle, deep breath. You are completely safe and cared for.';
    if (orientation?.patient_name) {
      reassuranceMessage += ` Your name is ${orientation.patient_name}.`;
    }
    if (orientation?.home_address) {
      reassuranceMessage += ` You are safe at home in ${orientation.home_address}.`;
    }
    if (orientation?.emergency_contact_name) {
      reassuranceMessage += ` ${orientation.emergency_contact_name} is close by to help you.`;
    }
    reassuranceMessage += ' Everything is okay.';
    
    speakText(
      reassuranceMessage,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );

    // Breathing rhythm timer
    const interval = setInterval(() => {
      setBreathingPhase((prev) => {
        if (prev.includes('Breathe in')) return 'Hold gently...';
        if (prev.includes('Hold')) return 'Breathe out slowly...';
        return 'Breathe in gently...';
      });
    }, 3500);

    return () => {
      clearInterval(interval);
      stopSpeech();
    };
  }, [isOpen, orientation]);

  if (!isOpen) return null;

  const handleSpeakAgain = () => {
    let text = 'Take a gentle, deep breath. You are completely safe and cared for.';
    if (orientation?.patient_name) {
      text += ` Your name is ${orientation.patient_name}.`;
    }
    if (orientation?.home_address) {
      text += ` You are safe in your home in ${orientation.home_address}.`;
    }
    text += ' Everything is okay.';
    speakText(
      text,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="grounding-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-md animate-fade-in"
    >
      <div className="bg-amber-50/95 border-2 border-amber-200 rounded-3xl max-w-xl w-full p-8 shadow-2xl relative text-slate-800">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 p-3 rounded-full bg-amber-100 hover:bg-amber-200 text-slate-700 transition"
          aria-label="Close reassurance window"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Calming icon & header */}
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-rose-100 text-rose-600 mb-1 shadow-sm">
            <Heart className="w-8 h-8 fill-rose-400 text-rose-500 animate-pulse" />
          </div>
          <h2 id="grounding-title" className="text-3xl font-bold font-serif-warm text-slate-900 tracking-tight">
            You Are Completely Safe
          </h2>
          <p className="text-lg text-slate-600 font-medium">
            Take a slow, peaceful breath. There is nothing to worry about.
          </p>
        </div>

        {/* Breathing Guide Circle */}
        <div className="my-8 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center w-36 h-36 rounded-full bg-gradient-to-br from-teal-100 to-emerald-200 border-4 border-emerald-300 shadow-inner animate-breathe">
            <span className="text-sm font-semibold text-emerald-800 text-center px-4">
              {breathingPhase}
            </span>
          </div>
          <span className="text-xs text-slate-500 mt-2 font-medium tracking-wide uppercase">
            Rhythmic Calming Guide
          </span>
        </div>

        {/* Identity & Location Grounding Cards */}
        <div className="space-y-3 bg-white/80 rounded-2xl p-5 border border-amber-100 shadow-sm text-base">
          <div className="flex items-start gap-3.5">
            <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">Who You Are</span>
              <p className="font-semibold text-slate-800 text-lg">
                {orientation?.patient_name ? (
                  <>
                    Your name is <span className="text-indigo-700 font-bold">{orientation.patient_name}</span>.
                    {(orientation.gender || orientation.age) && (
                      <span className="block text-xs font-semibold text-slate-500 mt-0.5">
                        {orientation.gender}{orientation.gender && orientation.age ? ' • ' : ''}{orientation.age ? `${orientation.age} years old` : ''}
                      </span>
                    )}
                  </>
                ) : (
                  <>You are safe, supported, and surrounded by care.</>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3.5 pt-2 border-t border-amber-100/60">
            <Home className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-bold text-amber-800 uppercase tracking-wider block">Where You Are</span>
              <p className="font-medium text-slate-700">
                {orientation?.home_address ? (
                  <>You are safe in your home at <span className="font-semibold text-slate-900">{orientation.home_address}</span>.</>
                ) : (
                  <>You are safe in a calm and monitored setting.</>
                )}
              </p>
              {orientation?.room_details && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {orientation.room_details}
                </p>
              )}
            </div>
          </div>

          {orientation?.emergency_contact_phone && (
            <div className="flex items-start gap-3.5 pt-2 border-t border-amber-100/60">
              <Phone className="w-6 h-6 text-rose-500 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-bold text-rose-800 uppercase tracking-wider block">Loved One On Call</span>
                <p className="font-medium text-slate-800">
                  {orientation.emergency_contact_name || 'Caregiver'}
                  {orientation.emergency_contact_relation ? ` (${orientation.emergency_contact_relation})` : ''}
                </p>
                <a
                  href={`tel:${orientation.emergency_contact_phone}`}
                  className="inline-flex items-center gap-2 mt-1 text-sm font-bold text-rose-600 hover:text-rose-700 underline"
                >
                  Call {orientation.emergency_contact_phone}
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Audio Reassurance and Close buttons */}
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            onClick={handleSpeakAgain}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-amber-200/80 hover:bg-amber-300 font-semibold text-slate-800 text-base shadow-sm transition"
          >
            <Volume2 className="w-5 h-5 text-amber-800" />
            <span>{isSpeaking ? 'Speaking...' : 'Read Reassurance Out Loud'}</span>
          </button>
          <button
            onClick={onClose}
            className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 font-semibold text-white text-base shadow-md transition"
          >
            <CheckCircle className="w-5 h-5" />
            <span>I Feel Better Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}
