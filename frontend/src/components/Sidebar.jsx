import React from 'react';
import {
  LayoutGrid,
  Calendar,
  BookOpen,
  Users,
  Navigation,
  ScanFace,
  MessageSquare,
  Gamepad2,
  Plus,
  Shield,
  HeartHandshake,
  UserCheck,
  Sparkles,
  LogOut,
} from 'lucide-react';
import { formatImageUrl } from '../services/api';

export default function Sidebar({
  activeTab,
  setActiveTab,
  mode,
  setMode,
  onRequestCaregiverAccess,
  onOpenGrounding,
  onOpenAddModal,
  onOpenProfileSettings,
  onOpenAddPatient,
  onLeaveMemento,
  hasPatient = true,
  patientName = null,
  patientAvatar = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
  enabledFeatures = {},
}) {
  const patientNavItems = [
    { id: 'today', featureKey: 'today', label: 'Dashboard', icon: LayoutGrid },
    { id: 'calendar', featureKey: 'calendar', label: 'Routines & Calendar', icon: Calendar },
    { id: 'memories', featureKey: 'memories', label: 'Past Memories', icon: BookOpen },
    { id: 'people', featureKey: 'people', label: "Who's Who", icon: Users },
    { id: 'journey', featureKey: 'journey', label: 'Safe Zone & Journey', icon: Navigation },
    { id: 'scanner', featureKey: 'scanner', label: 'Face Scanner', icon: ScanFace },
    { id: 'companion', featureKey: 'companion', label: 'Ask Memento', icon: MessageSquare },
    { id: 'games', featureKey: 'games', label: 'Memory Games', icon: Gamepad2 },
  ];

  const visibleItems = patientNavItems.filter(
    (item) => enabledFeatures[item.featureKey] !== false
  );

  return (
    <aside
      aria-label="Application Navigation"
      className="w-20 md:w-[84px] bg-[#89BE88] flex flex-col items-center justify-between py-6 px-2.5 select-none shrink-0 z-20 h-full border-r border-[#7DAF7C]/30 rounded-none"
    >
      {/* Top Application Logo */}
      <div className="flex flex-col items-center gap-1">
        <button
          onClick={() => {
            if (mode === 'caregiver') setMode('patient');
            setActiveTab('today');
          }}
          className="w-11 h-11 rounded-2xl bg-white/25 hover:bg-white/35 active:scale-95 flex items-center justify-center text-white shadow-xs transition-all duration-200 group relative"
          title="Memento Dashboard"
          aria-label="Go to Dashboard"
        >
          {/* Minimalist cube/emblem inspired by screenshot */}
          <div className="w-5 h-5 border-2 border-white rounded-[5px] flex items-center justify-center rotate-45 group-hover:rotate-90 transition-transform duration-300">
            <div className="w-2 h-2 bg-white rounded-[2px]" />
          </div>
          {/* Floating Tooltip */}
          <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity shadow-md z-50">
            Memento Dashboard
          </span>
        </button>
        <span className="text-[10px] font-extrabold tracking-wider uppercase text-white/95 leading-none">
          Memento
        </span>
      </div>

      {/* Center Navigation Icons Stack */}
      <nav className="flex flex-col items-center space-y-3.5 my-auto py-2" aria-label="Main Navigation">
        {mode === 'caregiver' ? (
          /* Caregiver Portal Active Navigation */
          <div className="flex flex-col items-center space-y-3">
            <button
              onClick={() => setActiveTab('today')}
              className="p-2.5 rounded-xl bg-white/25 text-white shadow-xs transition-all relative group"
              title="Caregiver Portal"
            >
              <Shield className="w-5 h-5 text-white" />
              <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
                Caregiver Portal
              </span>
            </button>
            <button
              onClick={() => setMode('patient')}
              className="p-2.5 rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-all relative group"
              title="Switch to Patient View"
            >
              <UserCheck className="w-5 h-5" />
              <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
                Switch to Patient View
              </span>
            </button>
          </div>
        ) : (
          /* Patient View Navigation Items */
          visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              activeTab === item.id ||
              (item.id === 'quiz' && activeTab === 'games') ||
              (item.id === 'games' && activeTab === 'quiz');

            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`p-2.5 rounded-xl transition-all duration-200 relative group flex items-center justify-center ${
                  isActive
                    ? 'bg-white/25 text-white shadow-xs scale-105'
                    : 'text-white/80 hover:text-white hover:bg-white/15'
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white stroke-[2.2]' : 'stroke-[1.8]'}`} />
                {/* Floating Tooltip */}
                <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity shadow-md z-50">
                  {item.label}
                </span>
              </button>
            );
          })
        )}

        {/* Quick Add Memory Icon (Caregiver Mode Only) */}
        {enabledFeatures.addMemory !== false && mode === 'caregiver' && (
          <button
            onClick={onOpenAddModal}
            className="p-2.5 rounded-xl text-white/85 hover:text-white hover:bg-white/20 active:scale-95 transition-all duration-200 relative group"
            title="Add a Memory"
            aria-label="Add Memory"
          >
            <Plus className="w-5 h-5 stroke-[2]" />
            <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
              Add Memory
            </span>
          </button>
        )}
      </nav>

      {/* Bottom Profile, Mode Switcher & Reassurance Actions */}
      <div className="flex flex-col items-center space-y-3 pt-2">
        {/* Calming Reassurance Button */}
        {enabledFeatures.reassurance !== false && (
          <button
            onClick={onOpenGrounding}
            className="p-2 rounded-xl text-white/90 hover:text-white hover:bg-white/20 transition-all relative group"
            title="Need Reassurance / Calming Grounding"
            aria-label="Calm and Reassure Me"
          >
            <HeartHandshake className="w-5 h-5" />
            <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
              Need Reassurance?
            </span>
          </button>
        )}

        {/* Mode Switcher Toggle (Caregiver vs Patient with PIN prompt) */}
        <button
          onClick={() => {
            if (mode === 'patient') {
              if (onRequestCaregiverAccess) {
                onRequestCaregiverAccess();
              } else {
                setMode('caregiver');
              }
            } else {
              // From Caregiver to Patient view: block if patient is deleted
              if (!hasPatient) {
                if (onOpenAddPatient) onOpenAddPatient();
              } else {
                setMode('patient');
              }
            }
          }}
          className={`p-2 rounded-xl transition-all relative group ${
            mode === 'caregiver'
              ? 'bg-[#37384F] text-white shadow-xs'
              : 'text-white/85 hover:text-white hover:bg-white/20'
          }`}
          title={mode === 'patient' ? 'Caregiver Access (PIN Required)' : 'Lock & Return to Patient View'}
          aria-label="Switch User Mode"
        >
          {mode === 'patient' ? <Shield className="w-5 h-5" /> : <UserCheck className="w-5 h-5 text-emerald-300" />}
          <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
            {mode === 'patient' ? 'Caregiver Access' : 'Return to Patient View'}
          </span>
        </button>

        {/* Leave Memento (Logout) Button */}
        {onLeaveMemento && (
          <button
            onClick={onLeaveMemento}
            className="p-2 rounded-xl text-white/85 hover:text-white hover:bg-white/20 transition-all relative group"
            title="Leave Memento (Logout)"
            aria-label="Leave Memento"
          >
            <LogOut className="w-5 h-5" />
            <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
              Leave Memento
            </span>
          </button>
        )}

        {/* Patient Profile Avatar Circle */}
        <button
          onClick={() => {
            if (!hasPatient) {
              if (onOpenAddPatient) onOpenAddPatient();
              return;
            }
            if (mode === 'patient') {
              if (onRequestCaregiverAccess) {
                onRequestCaregiverAccess(() => onOpenProfileSettings && onOpenProfileSettings());
              } else {
                onOpenProfileSettings && onOpenProfileSettings();
              }
            } else {
              onOpenProfileSettings && onOpenProfileSettings();
            }
          }}
          className="w-10 h-10 rounded-full border-2 border-white/80 overflow-hidden hover:scale-105 hover:border-white transition-all duration-200 shadow-sm relative group focus:outline-none focus:ring-2 focus:ring-white bg-white/20 flex items-center justify-center text-white"
          title={hasPatient ? `Profile Settings (${patientName || 'Patient'})` : 'Set Up Patient Profile'}
          aria-label="Open Profile Settings"
        >
          {patientAvatar ? (
            <img
              src={formatImageUrl(patientAvatar)}
              alt={patientName || 'Profile'}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-xs font-bold text-white uppercase">
              {patientName ? patientName.slice(0, 1) : '+'}
            </span>
          )}
          <span className="absolute left-16 px-2.5 py-1 rounded-lg bg-[#37384F] text-white text-xs font-semibold whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity shadow-md z-50">
            {hasPatient ? 'Profile Settings' : 'Add New Patient'}
          </span>
        </button>
      </div>
    </aside>
  );
}
