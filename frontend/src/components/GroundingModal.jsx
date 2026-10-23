import React, { useEffect, useState } from 'react';
import { Heart, Phone, Volume2, X, Home, ShieldCheck } from 'lucide-react';
import { speakText, stopSpeech } from '../utils/speech';

export default function GroundingModal({ isOpen, onClose, orientation }) {
  const [breathingPhase, setBreathingPhase] = useState('Breathe in gently...');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      return;
    }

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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in"
    >
      <div className="bg-white border border-[#EAEAEC] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative text-[#37384F]">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-[#F7F7F5] hover:bg-[#EDEDED] text-[#37384F] transition"
          aria-label="Close reassurance window"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Calming icon & header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#89BE88]/15 text-[#89BE88] mb-1">
            <Heart className="w-7 h-7 fill-[#89BE88] text-[#89BE88]" />
          </div>
          <h2 id="grounding-title" className="text-2xl font-extrabold text-[#37384F] tracking-tight">
            You Are Completely Safe
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5]">
            Take a slow, peaceful breath. There is nothing to worry about.
          </p>
        </div>

        {/* Breathing Guide Circle */}
        <div className="my-6 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center w-32 h-32 rounded-full bg-[#89BE88]/10 border-2 border-[#89BE88] shadow-inner transition-all duration-700">
            <span className="text-xs font-bold text-[#4A7B49] text-center px-3">
              {breathingPhase}
            </span>
          </div>
          <span className="text-[10px] text-[#9AA5B5] mt-2 font-bold tracking-wider uppercase">
            Rhythmic Calming Guide
          </span>
        </div>

        {/* Identity & Location Grounding Cards */}
        <div className="space-y-2.5 bg-[#F7F7F5] rounded-2xl p-4 border border-[#EAEAEC] text-xs">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[#89BE88] shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] font-bold text-[#9AA5B5] uppercase tracking-wider block">
                Who You Are
              </span>
              <p className="font-bold text-[#37384F] text-sm">
                {orientation?.patient_name ? (
                  <>
                    Your name is <span className="text-[#89BE88]">{orientation.patient_name}</span>.
                    {(orientation.gender || orientation.age) && (
                      <span className="block text-xs font-medium text-[#9AA5B5] mt-0.5">
                        {orientation.gender}
                        {orientation.gender && orientation.age ? ' • ' : ''}
                        {orientation.age ? `${orientation.age} years old` : ''}
                      </span>
                    )}
                  </>
                ) : (
                  <>You are safe, supported, and surrounded by care.</>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-2 border-t border-[#EAEAEC]">
            <Home className="w-5 h-5 text-[#89BE88] shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] font-bold text-[#9AA5B5] uppercase tracking-wider block">
                Where You Are
              </span>
              <p className="font-semibold text-[#37384F]">
                {orientation?.home_address ? (
                  <>You are safe in your home at <span className="font-bold">{orientation.home_address}</span>.</>
                ) : (
                  <>You are safe in a calm and monitored setting.</>
                )}
              </p>
            </div>
          </div>

          {orientation?.emergency_contact_name && (
            <div className="flex items-start gap-3 pt-2 border-t border-[#EAEAEC]">
              <Phone className="w-5 h-5 text-[#89BE88] shrink-0 mt-0.5" />
              <div>
                <span className="text-[10px] font-bold text-[#9AA5B5] uppercase tracking-wider block">
                  Close Loved One
                </span>
                <p className="font-semibold text-[#37384F]">
                  {orientation.emergency_contact_name} ({orientation.emergency_contact_relation || 'Caregiver'}) is close by.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col sm:flex-row items-center gap-2.5">
          <button
            onClick={handleSpeakAgain}
            className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Volume2 className="w-4 h-4 text-[#89BE88]" />
            <span>{isSpeaking ? 'Speaking...' : 'Listen Again'}</span>
          </button>

          <button
            onClick={onClose}
            className="w-full sm:w-1/2 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs shadow-xs transition"
          >
            I Feel Calmer Now
          </button>
        </div>
      </div>
    </div>
  );
}
