import React, { useEffect, useState } from 'react';
import { Heart, Phone, PhoneCall, Volume2, X, Home, ShieldCheck } from 'lucide-react';
import { speakText, stopSpeech } from '../utils/speech';

function buildHelpMessage(orientation) {
  let message = 'Take a gentle breath. You are not alone.';
  const name = orientation?.preferred_name || orientation?.patient_name;
  if (name) message += ` Your name is ${name}.`;
  if (orientation?.home_address) message += ` Your home address is ${orientation.home_address}.`;
  if (orientation?.emergency_contact_name) {
    message += ` You can contact ${orientation.emergency_contact_name} for help.`;
  } else {
    message += ' Please ask someone you trust nearby to help you.';
  }
  return message;
}

export default function GroundingModal({ isOpen, onClose, orientation }) {
  const [breathingPhase, setBreathingPhase] = useState('Breathe in gently...');
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      stopSpeech();
      return;
    }

    speakText(
      buildHelpMessage(orientation),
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
    speakText(
      buildHelpMessage(orientation),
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
      <div className="bg-white border border-[#EAEAEC] rounded-3xl max-w-lg w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 sm:p-8 shadow-2xl relative text-[#37384F]">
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
            A Little Help Right Now?
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA5B5]">
            Take a gentle breath. You are not alone.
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
                {orientation?.preferred_name || orientation?.patient_name ? (
                  <>
                    Your name is <span className="text-[#89BE88]">{orientation.preferred_name || orientation.patient_name}</span>.
                    {(orientation.gender || orientation.age) && (
                      <span className="block text-xs font-medium text-[#9AA5B5] mt-0.5">
                        {orientation.gender}
                        {orientation.gender && orientation.age ? ' • ' : ''}
                        {orientation.age ? `${orientation.age} years old` : ''}
                      </span>
                    )}
                  </>
                ) : (
                  <>You are supported. Someone nearby can help you.</>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-2 border-t border-[#EAEAEC]">
            <Home className="w-5 h-5 text-[#89BE88] shrink-0 mt-0.5" />
            <div>
              <span className="text-[10px] font-bold text-[#9AA5B5] uppercase tracking-wider block">
                Home Address
              </span>
              <p className="font-semibold text-[#37384F]">
                {orientation?.home_address ? (
                  <><span className="font-bold">{orientation.home_address}</span>{orientation.room_details ? ` · ${orientation.room_details}` : ''}</>
                ) : (
                  <>Your caregiver can help you find where you need to go.</>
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
                  {orientation.emergency_contact_name} ({orientation.emergency_contact_relation || 'Caregiver'}) is someone you can contact.
                  {orientation.emergency_contact_phone && <span className="block">{orientation.emergency_contact_phone}</span>}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="mt-5 flex flex-col sm:flex-row items-center gap-2.5">
          <button
            onClick={handleSpeakAgain}
            className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#F7F7F5] hover:bg-white border border-[#EAEAEC] text-[#37384F] font-bold text-xs flex items-center justify-center gap-1.5 transition"
          >
            <Volume2 className="w-4 h-4 text-[#89BE88]" />
            <span>{isSpeaking ? 'Speaking...' : 'Listen Again'}</span>
          </button>

          {orientation?.emergency_contact_phone && (
            <a
              href={`tel:${orientation.emergency_contact_phone.replace(/[^\d+]/g, '')}`}
              className="w-full sm:flex-1 py-2.5 rounded-xl bg-white hover:bg-[#F7F7F5] border border-[#89BE88]/50 text-[#4A7B49] font-bold text-xs flex items-center justify-center gap-1.5 transition"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call {orientation.emergency_contact_name || 'Caregiver'}</span>
            </a>
          )}

          <button
            onClick={onClose}
            className="w-full sm:flex-1 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs shadow-xs transition"
          >
            I Feel Calmer Now
          </button>
        </div>
      </div>
    </div>
  );
}
