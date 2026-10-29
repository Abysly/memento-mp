import React from 'react';
import {
  Sparkles,
  ArrowRight,
  Shield,
  Heart,
  Calendar,
  User,
  UserPlus,
  Clock,
  MonitorPlay,
} from 'lucide-react';
import { formatImageUrl } from '../services/api';

export default function WelcomeScreen({
  patientProfile,
  hasPatient,
  onEnterMemento,
  onEnterDemo,
  onOpenAddPatient,
  onRequestCaregiverAccess,
  onSetCaregiverPin,
}) {
  const preferredName =
    patientProfile?.preferred_name || patientProfile?.patient_name || patientProfile?.full_name;
  const avatarUrl = patientProfile?.avatar_url;
  const todayStr = patientProfile?.date_display || new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="fixed inset-0 z-40 bg-[#F7F7F5] flex flex-col items-center justify-between p-6 sm:p-10 select-none overflow-y-auto animate-in fade-in duration-300">
      {/* Decorative Warm Ambient Glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-[#89BE88]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-[#D8E6D8]/20 rounded-full blur-3xl pointer-events-none" />

      {/* Top Header Information */}
      <header className="w-full max-w-4xl flex items-center justify-between z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/80 border border-[#EAEAEC] shadow-xs text-xs font-bold text-[#37384F]">
          <span className="w-2 h-2 rounded-full bg-[#89BE88] animate-pulse" />
          <span>A Safe & Familiar Haven</span>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#9AA5B5]">
          <Calendar className="w-4 h-4 text-[#89BE88]" />
          <span>{todayStr}</span>
        </div>
      </header>

      {/* Center Welcome Card */}
      <main className="w-full max-w-lg my-auto py-8 z-10 flex flex-col items-center text-center">
        {/* Memento Geometric Logo Emblem */}
        <div className="relative mb-6 group cursor-pointer" onClick={hasPatient ? onEnterMemento : onOpenAddPatient}>
          <div className="w-20 h-20 rounded-3xl bg-[#89BE88] shadow-lg shadow-[#89BE88]/25 flex items-center justify-center transition-transform duration-300 group-hover:scale-105 active:scale-95">
            <div className="w-9 h-9 border-[3px] border-white rounded-xl flex items-center justify-center rotate-45 group-hover:rotate-90 transition-transform duration-500">
              <div className="w-3.5 h-3.5 bg-white rounded-xs" />
            </div>
          </div>
        </div>

        {/* Brand Name & Subtitle */}
        <h1 className="text-4xl sm:text-5xl font-extrabold text-[#37384F] tracking-tight mb-2">
          Memento
        </h1>
        <p className="text-sm sm:text-base text-[#9AA5B5] font-semibold max-w-sm mb-8 leading-relaxed">
          Daily Memory Companion & Orientation Sanctuary
        </p>

        {/* Dynamic Card based on Patient Profile Existence */}
        {hasPatient ? (
          /* Case 1: Existing Patient */
          <div className="w-full bg-white rounded-3xl p-6 sm:p-8 border border-[#EAEAEC] shadow-xl shadow-[#37384F]/5 space-y-6">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-20 h-20 rounded-full border-4 border-[#89BE88]/30 overflow-hidden shadow-md">
                <img
                  src={
                    avatarUrl
                      ? formatImageUrl(avatarUrl)
                      : 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80'
                  }
                  alt={preferredName || 'Patient'}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#9AA5B5]">
                  Welcome Back
                </span>
                <h2 className="text-2xl font-extrabold text-[#37384F]">
                  {preferredName || 'Friend'}
                </h2>
                {patientProfile?.home_address && (
                  <p className="text-xs text-[#9AA5B5] mt-0.5 line-clamp-1">
                    {patientProfile.home_address}
                  </p>
                )}
              </div>
            </div>

            {/* Enter Memento Button */}
            <button
              onClick={onEnterMemento}
              className="w-full py-4 px-6 rounded-2xl bg-[#89BE88] hover:bg-[#7BAF7A] text-white font-extrabold text-base shadow-lg shadow-[#89BE88]/30 transition-all duration-200 flex items-center justify-center gap-3 active:scale-98 group cursor-pointer"
            >
              <span>Enter Memento</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>

            <div className="space-y-2">
              <button
                onClick={onEnterDemo}
                className="w-full py-3.5 px-6 rounded-2xl bg-[#F1F6F0] hover:bg-[#E7F0E5] border border-[#D8E6D8] text-[#4A7B49] font-extrabold text-sm transition-all duration-200 flex items-center justify-center gap-2.5 active:scale-[0.99] cursor-pointer"
              >
                <MonitorPlay className="w-4 h-4" />
                <span>Login as Demo</span>
              </button>
              <p className="text-[11px] leading-relaxed text-[#9AA5B5]">
                Opens the records already saved in this Memento app for your presentation.
              </p>
            </div>

            {/* Caregiver Access Link */}
            {onSetCaregiverPin && !patientProfile?.caregiver_pin_configured ? (
              <button
                onClick={onSetCaregiverPin}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#4A7B49] hover:text-[#37384F] transition"
              >
                <Shield className="w-3.5 h-3.5 text-[#89BE88]" />
                <span>Set Caregiver PIN</span>
              </button>
            ) : onRequestCaregiverAccess ? (
              <div className="pt-1">
                <button
                  onClick={onRequestCaregiverAccess}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9AA5B5] hover:text-[#37384F] transition"
                >
                  <Shield className="w-3.5 h-3.5 text-[#89BE88]" />
                  <span>Caregiver Access</span>
                </button>
              </div>
            ) : null}
          </div>
        ) : (
          /* Case 2: No Patient Data Exists */
          <div className="w-full bg-white rounded-3xl p-6 sm:p-8 border border-[#EAEAEC] shadow-xl shadow-[#37384F]/5 space-y-6">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-[#89BE88]/15 text-[#89BE88] flex items-center justify-center shadow-inner">
                <UserPlus className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-xl font-extrabold text-[#37384F]">
                  Get Started with Memento
                </h2>
                <p className="text-xs text-[#9AA5B5] mt-1 max-w-xs leading-relaxed font-medium">
                  No patient profile is currently loaded. Create a personalized sanctuary with daily orientation, loved ones, and memories.
                </p>
              </div>
            </div>

            {/* Set Up Patient Profile Button */}
            <button
              onClick={onOpenAddPatient}
              className="w-full py-4 px-6 rounded-2xl bg-[#89BE88] hover:bg-[#7BAF7A] text-white font-extrabold text-base shadow-lg shadow-[#89BE88]/30 transition-all duration-200 flex items-center justify-center gap-3 active:scale-98 group cursor-pointer"
            >
              <span>Set Up Patient Profile</span>
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </button>
          </div>
        )}
      </main>

      {/* Bottom Subtle Footer */}
      <footer className="w-full max-w-4xl flex flex-col sm:flex-row items-center justify-between text-xs text-[#9AA5B5] font-medium gap-2 z-10">
        <span>Memento • Designed for clarity, comfort, and peace of mind</span>
        <div className="flex items-center gap-1.5">
          <Heart className="w-3.5 h-3.5 text-[#89BE88] fill-[#89BE88]" />
          <span>Always safe, always familiar</span>
        </div>
      </footer>
    </div>
  );
}
