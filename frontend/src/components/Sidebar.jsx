import React, { useRef, useState } from 'react';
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
  UserCheck,
  Sparkles,
  LogOut,
  Images,
} from 'lucide-react';
import { formatImageUrl } from '../services/api';

function SidebarLabel({ expanded, suppressHover, children }) {
  if (suppressHover) return null;
  return expanded ? (
    <span className="ml-3 whitespace-nowrap text-sm font-semibold">{children}</span>
  ) : (
    <span className="absolute left-16 z-50 whitespace-nowrap rounded-lg bg-[#37384F] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-hover:pointer-events-auto pointer-events-none">
      {children}
    </span>
  );
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  mode,
  setMode,
  onRequestCaregiverAccess,
  onOpenAddModal,
  onOpenProfileSettings,
  onOpenAddPatient,
  onLeaveMemento,
  hasPatient = true,
  patientName = null,
  patientAvatar = 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=400&q=80',
  enabledFeatures = {},
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCollapsing, setIsCollapsing] = useState(false);
  const collapseTimer = useRef(null);
  const expandSidebar = () => {
    if (collapseTimer.current) window.clearTimeout(collapseTimer.current);
    setIsCollapsing(false);
    setIsExpanded(true);
  };
  const collapseSidebar = () => {
    setIsExpanded(false);
    setIsCollapsing(true);
    collapseTimer.current = window.setTimeout(() => setIsCollapsing(false), 220);
  };
  const patientNavItems = [
    { id: 'today', featureKey: 'today', label: 'Dashboard', icon: LayoutGrid },
    { id: 'calendar', featureKey: 'calendar', label: 'Routines & Calendar', icon: Calendar },
    { id: 'memories', featureKey: 'memories', label: 'Past Memories', icon: BookOpen },
    { id: 'photos', featureKey: 'photos', label: 'Photos', icon: Images },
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
      onMouseLeave={collapseSidebar}
      className={`absolute left-0 top-0 bg-[#89BE88] flex flex-col justify-between py-6 select-none z-40 h-full border-r border-[#7DAF7C]/30 rounded-none transition-[width,padding] duration-200 ${isCollapsing ? 'pointer-events-none' : ''} ${isExpanded ? 'w-60 items-stretch px-3 shadow-xl' : 'w-20 md:w-[84px] items-center px-2.5'}`}
    >
      {/* Top Application Logo */}
      <div className={`flex flex-col ${isExpanded ? 'items-stretch' : 'items-center'} gap-1`}>
        <button
          onMouseEnter={expandSidebar}
          onClick={() => {
            if (mode === 'caregiver') setMode('patient');
            setActiveTab('today');
          }}
          className={`h-11 rounded-2xl bg-white/25 hover:bg-white/35 active:scale-95 flex items-center text-white shadow-xs transition-all duration-200 group relative ${isExpanded ? 'w-full justify-start px-3' : 'w-11 justify-center'}`}
          title="Memento Dashboard"
          aria-label="Go to Dashboard"
        >
          {/* Minimalist cube/emblem inspired by screenshot */}
          <div className="w-5 h-5 border-2 border-white rounded-[5px] flex items-center justify-center rotate-45 group-hover:rotate-90 transition-transform duration-300">
            <div className="w-2 h-2 bg-white rounded-[2px]" />
          </div>
          {isExpanded && <span className="ml-3 whitespace-nowrap text-sm font-bold">Memento</span>}
          {!isExpanded && <SidebarLabel expanded={false} suppressHover={isCollapsing}>Memento Dashboard</SidebarLabel>}
        </button>
        {!isExpanded && <span className="text-[10px] font-extrabold tracking-wider uppercase text-white/95 leading-none">Memento</span>}
      </div>

      {/* Center Navigation Icons Stack */}
      <nav className={`flex flex-col space-y-3.5 my-auto py-2 ${isExpanded ? 'w-full items-stretch' : 'items-center'}`} aria-label="Main Navigation">
        {mode === 'caregiver' ? (
          /* Caregiver Portal Active Navigation */
          <div className={`flex flex-col space-y-3 ${isExpanded ? 'items-stretch' : 'items-center'}`}>
            <button
              onClick={() => setActiveTab('today')}
              className={`rounded-xl bg-white/25 text-white shadow-xs transition-all relative group flex items-center ${isExpanded ? 'w-full justify-start p-2.5' : 'p-2.5'}`}
              title="Caregiver Portal"
            >
              <Shield className="w-5 h-5 text-white" />
              <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>Caregiver Portal</SidebarLabel>
            </button>
            <button
              onClick={() => setActiveTab('photos')}
              className={`rounded-xl transition-all relative group flex items-center ${isExpanded ? 'w-full justify-start p-2.5' : 'p-2.5'} ${activeTab === 'photos' ? 'bg-white/25 text-white shadow-xs' : 'text-white/80 hover:text-white hover:bg-white/15'}`}
              title="Photos"
              aria-label="Photos"
            >
              <Images className="w-5 h-5" />
              <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>Photos</SidebarLabel>
            </button>
            <button
              onClick={() => setMode('patient')}
              className={`rounded-xl text-white/80 hover:text-white hover:bg-white/15 transition-all relative group flex items-center ${isExpanded ? 'w-full justify-start p-2.5' : 'p-2.5'}`}
              title="Switch to Patient View"
            >
              <UserCheck className="w-5 h-5" />
              <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>Switch to Patient View</SidebarLabel>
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
                className={`p-2.5 rounded-xl transition-all duration-200 relative group flex items-center ${isExpanded ? 'w-full justify-start' : 'justify-center'} ${
                  isActive
                    ? 'bg-white/25 text-white shadow-xs scale-105'
                    : 'text-white/80 hover:text-white hover:bg-white/15'
                }`}
                title={item.label}
                aria-label={item.label}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white stroke-[2.2]' : 'stroke-[1.8]'}`} />
                <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>{item.label}</SidebarLabel>
              </button>
            );
          })
        )}

        {/* Quick Add Memory Icon (Caregiver Mode Only) */}
        {enabledFeatures.addMemory !== false && mode === 'caregiver' && (
          <button
            onClick={onOpenAddModal}
            className={`p-2.5 rounded-xl text-white/85 hover:text-white hover:bg-white/20 active:scale-95 transition-all duration-200 relative group flex items-center ${isExpanded ? 'w-full justify-start' : ''}`}
            title="Add a Memory"
            aria-label="Add Memory"
          >
            <Plus className="w-5 h-5 stroke-[2]" />
            <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>Add Memory</SidebarLabel>
          </button>
        )}
      </nav>

      {/* Bottom Profile and Mode Switcher */}
      <div className={`flex flex-col space-y-3 pt-2 ${isExpanded ? 'items-stretch' : 'items-center'}`}>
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
          className={`p-2 rounded-xl transition-all relative group flex items-center ${isExpanded ? 'w-full justify-start' : ''} ${
            mode === 'caregiver'
              ? 'bg-[#37384F] text-white shadow-xs'
              : 'text-white/85 hover:text-white hover:bg-white/20'
          }`}
          title={mode === 'patient' ? 'Caregiver Access (PIN Required)' : 'Lock & Return to Patient View'}
          aria-label="Switch User Mode"
        >
          {mode === 'patient' ? <Shield className="w-5 h-5" /> : <UserCheck className="w-5 h-5 text-emerald-300" />}
          <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>{mode === 'patient' ? 'Caregiver Access' : 'Return to Patient View'}</SidebarLabel>
        </button>

        {/* Leave Memento (Logout) Button */}
        {onLeaveMemento && (
          <button
            onClick={onLeaveMemento}
            className={`p-2 rounded-xl text-white/85 hover:text-white hover:bg-white/20 transition-all relative group flex items-center ${isExpanded ? 'w-full justify-start' : ''}`}
            title="Leave Memento (Logout)"
            aria-label="Leave Memento"
          >
            <LogOut className="w-5 h-5" />
            <SidebarLabel expanded={isExpanded} suppressHover={isCollapsing}>Leave Memento</SidebarLabel>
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
          className={`rounded-full border-2 border-white/80 hover:scale-[1.02] hover:border-white transition-all duration-200 shadow-sm relative group focus:outline-none focus:ring-2 focus:ring-white bg-white/20 flex items-center justify-center text-white ${isExpanded ? 'w-full h-12 justify-start gap-2 overflow-visible rounded-xl px-1' : 'w-10 h-10 overflow-hidden'}`}
          title={hasPatient ? `Profile Settings (${patientName || 'Patient'})` : 'Set Up Patient Profile'}
          aria-label="Open Profile Settings"
        >
          {patientAvatar ? (
            <img
              src={formatImageUrl(patientAvatar)}
              alt={patientName || 'Profile'}
              className={`object-cover ${isExpanded ? 'w-9 h-9 rounded-full shrink-0' : 'w-full h-full'}`}
            />
          ) : (
            <span className="text-xs font-bold text-white uppercase">
              {patientName ? patientName.slice(0, 1) : '+'}
            </span>
          )}
          {isExpanded && <span className="whitespace-nowrap text-sm font-semibold">{hasPatient ? 'Profile Settings' : 'Add New Patient'}</span>}
          {!isExpanded && <SidebarLabel expanded={false} suppressHover={isCollapsing}>{hasPatient ? 'Profile Settings' : 'Add New Patient'}</SidebarLabel>}
        </button>
      </div>
    </aside>
  );
}
