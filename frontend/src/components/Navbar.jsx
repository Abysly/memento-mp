import React from 'react';
import {
  Compass,
  Calendar,
  BookOpen,
  Users,
  ScanFace,
  Sparkles,
  Gamepad2,
  HeartHandshake,
  Volume2,
  VolumeX,
  Settings,
  Shield,
  PlusCircle,
  Navigation,
} from 'lucide-react';
import { stopSpeech } from '../utils/speech';
import { formatImageUrl } from '../services/api';

export default function Navbar({
  activeTab,
  setActiveTab,
  onOpenGrounding,
  onOpenAddModal,
  onOpenProfileSettings,
  textSize,
  setTextSize,
  voiceEnabled,
  setVoiceEnabled,
  patientName = null,
  patientAvatar = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
  mode = 'patient',
  setMode,
  enabledFeatures = {},
}) {
  const allPatientTabs = [
    { id: 'today', featureKey: 'today', label: "Today's Compass", icon: Compass },
    { id: 'calendar', featureKey: 'calendar', label: 'Routines & Calendar', icon: Calendar },
    { id: 'memories', featureKey: 'memories', label: 'Past Memories', icon: BookOpen },
    { id: 'people', featureKey: 'people', label: "Who's Who", icon: Users },
    { id: 'journey', featureKey: 'journey', label: 'Safe Zone & Journey', icon: Navigation },
    { id: 'scanner', featureKey: 'scanner', label: 'Face Scanner', icon: ScanFace },
    { id: 'companion', featureKey: 'companion', label: 'Ask Memento', icon: Sparkles },
    { id: 'games', featureKey: 'games', label: 'Recall Games', icon: Gamepad2 },
    { id: 'add', featureKey: 'addMemory', label: 'Add Memory', icon: PlusCircle },
  ];

  // Filter tabs based on enabled features
  const visibleTabs = allPatientTabs.filter(
    (tab) => enabledFeatures[tab.featureKey] !== false
  );

  const handleToggleVoice = () => {
    if (voiceEnabled) {
      stopSpeech();
      setVoiceEnabled(false);
    } else {
      setVoiceEnabled(true);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-amber-100 shadow-sm">
      {/* Top Banner: Patient identity, Mode Switcher & Reassurance button */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-11 h-11 rounded-2xl bg-gradient-to-tr from-rose-500 to-amber-400 text-white shadow-md">
            <span className="text-2xl">🌸</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-2xl tracking-tight text-slate-900 font-serif-warm">
                Memento
              </span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Cognitive Companion
              </span>
            </div>
            <p className="text-xs text-slate-500 font-medium">
              {patientName ? (
                <>Guiding <span className="font-bold text-slate-700">{patientName}</span> with warmth & memory</>
              ) : (
                <>Memory & cognitive care companion</>
              )}
            </p>
          </div>
        </div>

        {/* Accessibility, Mode Switcher & Panic Button */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mode Switcher */}
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              onClick={() => setMode('patient')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                mode === 'patient'
                  ? 'bg-white shadow-xs text-rose-700'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>🌸 Patient View</span>
            </button>
            <button
              onClick={() => setMode('caregiver')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                mode === 'caregiver'
                  ? 'bg-slate-900 shadow-xs text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>Caregiver Portal</span>
            </button>
          </div>

          {/* Profile Settings & Switcher Button */}
          <button
            onClick={onOpenProfileSettings}
            className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-amber-50 to-rose-50 hover:from-amber-100 hover:to-rose-100 border border-amber-200/80 text-slate-800 transition shadow-xs group"
            title="Open Profile Settings, Switch Profiles & Feature Controls"
            aria-label="Profile Settings"
          >
            <img
              src={formatImageUrl(patientAvatar)}
              alt={patientName || 'Profile'}
              className="w-6 h-6 rounded-full object-cover border border-amber-300 group-hover:scale-105 transition-transform"
            />
            <span className="text-xs font-bold text-slate-800 group-hover:text-rose-600 hidden md:inline">
              {patientName || 'Profile'}
            </span>
            <Settings className="w-3.5 h-3.5 text-slate-500 group-hover:text-rose-600 group-hover:rotate-45 transition-transform" />
          </button>

          {/* Audio Narration Toggle (Hidden if voice feature disabled) */}
          {enabledFeatures.voice !== false && (
            <button
              onClick={handleToggleVoice}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
                voiceEnabled
                  ? 'bg-teal-50 border-teal-200 text-teal-800'
                  : 'bg-slate-50 border-slate-200 text-slate-500'
              }`}
              title={voiceEnabled ? 'Voice narration active' : 'Voice narration muted'}
              aria-label="Toggle voice narration"
            >
              {voiceEnabled ? <Volume2 className="w-4 h-4 text-teal-600" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden lg:inline">{voiceEnabled ? 'Voice On' : 'Voice Off'}</span>
            </button>
          )}

          {/* Text Size Scaler */}
          <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setTextSize('normal')}
              className={`px-2 py-1 rounded-lg transition ${
                textSize === 'normal' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Standard text size"
            >
              A
            </button>
            <button
              onClick={() => setTextSize('large')}
              className={`px-2 py-1 rounded-lg transition ${
                textSize === 'large' ? 'bg-white shadow-xs text-indigo-700 font-bold' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Large text size"
            >
              A+
            </button>
            <button
              onClick={() => setTextSize('xlarge')}
              className={`px-2 py-1 rounded-lg transition ${
                textSize === 'xlarge' ? 'bg-white shadow-xs text-indigo-800 font-extrabold text-sm' : 'text-slate-500 hover:text-slate-800'
              }`}
              title="Extra large text size"
            >
              A++
            </button>
          </div>

          {/* Calming Panic / Reassurance Button (Hidden if reassurance feature disabled) */}
          {enabledFeatures.reassurance !== false && (
            <button
              onClick={onOpenGrounding}
              className="flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-2xl bg-gradient-to-r from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-700 text-white font-bold text-xs sm:text-sm shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 active:translate-y-0"
              aria-label="I feel confused or lost, calm me down"
            >
              <HeartHandshake className="w-4 h-4 sm:w-5 sm:h-5 animate-pulse" />
              <span>Need Reassurance?</span>
            </button>
          )}
        </div>
      </div>

      {/* Primary Navigation Tabs (Only shown in Patient Mode for uncluttered simplicity) */}
      {mode === 'patient' && visibleTabs.length > 0 && (
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 border-t border-slate-100 py-1 overflow-visible">
          <nav
            className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto py-3 pb-4 px-1 scrollbar-none"
            aria-label="Main Navigation"
          >
            {visibleTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const isAdd = tab.id === 'add';
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    if (isAdd) {
                      onOpenAddModal();
                    } else {
                      setActiveTab(tab.id);
                    }
                  }}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-sm sm:text-base whitespace-nowrap transition-all ${
                    isAdd
                      ? 'bg-amber-100 text-amber-950 hover:bg-amber-200 border border-amber-300'
                      : isActive
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-amber-100/60'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isActive && !isAdd ? 'text-white' : isAdd ? 'text-amber-700' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
