import React, { useState, useEffect, useRef } from 'react';
import Sidebar from './components/Sidebar';
import ContextualRightPanel from './components/ContextualRightPanel';
import OrientationBoard from './components/OrientationBoard';
import MemoryTimeline from './components/MemoryTimeline';
import PhotoLibrary from './components/PhotoLibrary';
import FamiliarPeople from './components/FamiliarPeople';
import FaceScanner from './components/FaceScanner';
import AskMemento from './components/AskMemento';
import MemoryGamesHub from './components/MemoryGamesHub';
import GroundingModal from './components/GroundingModal';
import AddMemoryModal from './components/AddMemoryModal';
import JourneyMap from './components/JourneyMap';
import CaregiverPortal from './components/CaregiverPortal';
import ProfileSettingsModal from './components/ProfileSettingsModal';
import RoutineCalendar from './components/RoutineCalendar';
import CaregiverPinModal from './components/CaregiverPinModal';
import CaregiverPinSetupModal from './components/CaregiverPinSetupModal';
import AddNewPatientModal from './components/AddNewPatientModal';
import WelcomeScreen from './components/WelcomeScreen';
import { DEFAULT_FEATURES } from './utils/constants';
import {
  getMemories,
  getPeople,
  getOrientation,
  getDueReminders,
  getTodayMedications,
  dismissReminder,
} from './services/api';
import {
  Search,
  Volume2,
  VolumeX,
  Shield,
  HeartHandshake,
  UserCheck,
  UserPlus,
  LogOut,
  Calendar as CalendarIcon,
  Menu,
  X as CloseIcon,
  PanelRightClose,
  PanelRightOpen,
  Bell,
  AlertTriangle,
} from 'lucide-react';
import { stopSpeech } from './utils/speech';

const getLocalDateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const getLocalDateTimeString = (date) => `${getLocalDateString(date)}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}:${String(date.getSeconds()).padStart(2, '0')}`;

function getMedicationScheduleTime(timeValue, date) {
  const match = String(timeValue || '').trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] || 0);
  const meridiem = match[3]?.toUpperCase();
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (meridiem === 'PM' ? 12 : 0);
  } else if (hours > 23) return null;
  const scheduled = new Date(date);
  scheduled.setHours(hours, minutes, 0, 0);
  return scheduled;
}

function App() {
  const [mode, setMode] = useState('patient'); // 'patient' or 'caregiver'
  const [activeTab, setActiveTab] = useState('today');
  const [focusCalendarDate, setFocusCalendarDate] = useState(null);
  const [focusMemoryId, setFocusMemoryId] = useState(null);
  const [mapFocusCoordinates, setMapFocusCoordinates] = useState(null);
  const [orientation, setOrientation] = useState(null);
  const [memories, setMemories] = useState([]);
  const [people, setPeople] = useState([]);
  const [selectedEra, setSelectedEra] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isGroundingOpen, setIsGroundingOpen] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isProfileSettingsOpen, setIsProfileSettingsOpen] = useState(false);
  const [isAddPatientModalOpen, setIsAddPatientModalOpen] = useState(false);
  const [isWelcomeScreenActive, setIsWelcomeScreenActive] = useState(() => {
    return localStorage.getItem('memento_entered') !== 'true';
  });
  const [isPinModalOpen, setIsPinModalOpen] = useState(false);
  const [isPinSetupModalOpen, setIsPinSetupModalOpen] = useState(false);
  const [pinCallback, setPinCallback] = useState(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  const [enabledFeatures, setEnabledFeatures] = useState(() => {
    try {
      const cached = localStorage.getItem('memento_features');
      return cached ? JSON.parse(cached) : DEFAULT_FEATURES;
    } catch {
      return DEFAULT_FEATURES;
    }
  });
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [activeReminders, setActiveReminders] = useState([]);
  const [reminderToasts, setReminderToasts] = useState([]);
  const [unconfirmedMedicationAlerts, setUnconfirmedMedicationAlerts] = useState([]);
  const [caregiverMedicationHistoryRequest, setCaregiverMedicationHistoryRequest] = useState(0);
  const seenReminderIds = useRef(new Set());
  const sentUnconfirmedMedicationNotifications = useRef(new Set());
  const dismissedMedicationAlertKeys = useRef(new Set());

  // Initial data fetch
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      const [oriData, memData, pplData] = await Promise.all([
        getOrientation(),
        getMemories(),
        getPeople(),
      ]);
      setOrientation(oriData);
      setMemories(memData);
      setPeople(pplData);

      const hasPatientRecord = Boolean(oriData?.id && oriData?.patient_name);
      if (!hasPatientRecord) {
        setIsWelcomeScreenActive(true);
        localStorage.removeItem('memento_entered');
      } else if (!oriData?.caregiver_pin_configured) {
        setIsWelcomeScreenActive(true);
        localStorage.removeItem('memento_entered');
      }

      if (oriData?.enabled_features) {
        try {
          const parsed = JSON.parse(oriData.enabled_features);
          setEnabledFeatures(parsed);
          localStorage.setItem('memento_features', JSON.stringify(parsed));
        } catch (e) {
          console.warn('Could not parse enabled_features:', e);
        }
      }
    } catch (err) {
      console.error('Error loading Memento data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  // Check for due reminders periodically
  useEffect(() => {
    let isMounted = true;
    const checkReminders = async () => {
      try {
        const due = await getDueReminders(getLocalDateTimeString(new Date()));
        if (!isMounted || !Array.isArray(due)) return;
        setActiveReminders(due);
        const fresh = due.filter((reminder) => !seenReminderIds.current.has(reminder.id));
        fresh.forEach((reminder) => seenReminderIds.current.add(reminder.id));
        if (fresh.length) {
          setReminderToasts((previous) => [
            ...previous,
            ...fresh,
          ]);
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
            fresh.forEach((reminder) => {
              const notification = new Notification(reminder.title, {
                body: reminder.message || reminder.reminder_time || 'A reminder is due now.',
                tag: `memento-reminder-${reminder.id}`,
              });
              notification.onclick = () => {
                window.focus();
                notification.close();
              };
            });
          }
        }
      } catch (err) {
        // Silently catch polling error
      }
    };

    checkReminders();
    const interval = setInterval(checkReminders, 45000);
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') checkReminders();
    };
    window.addEventListener('focus', refreshWhenVisible);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('focus', refreshWhenVisible);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
    };
  }, []);

  // Medication reminders run at the app level, so they work while another tab is open.
  useEffect(() => {
    let isMounted = true;
    const checkMedicationReminders = async () => {
      try {
        const now = new Date();
        const dateStr = getLocalDateString(now);
        const result = await getTodayMedications(dateStr);
        if (!isMounted || !Array.isArray(result?.medications)) return;
        const overdueAlerts = result.medications.flatMap((medication) => {
          if (medication.status === 'taken' || medication.status === 'skipped' || medication.is_taken) return [];
          const scheduled = getMedicationScheduleTime(medication.scheduled_time, now);
          if (!scheduled || now.getTime() - scheduled.getTime() < 30 * 60 * 1000) return [];
          const key = `${dateStr}:${medication.id}`;
          return [{ key, medication, dateStr }];
        });
        const overdueKeys = new Set(overdueAlerts.map((alert) => alert.key));
        dismissedMedicationAlertKeys.current.forEach((key) => {
          if (!overdueKeys.has(key)) dismissedMedicationAlertKeys.current.delete(key);
        });
        setUnconfirmedMedicationAlerts(overdueAlerts.filter((alert) => !dismissedMedicationAlertKeys.current.has(alert.key)));
        result.medications.forEach((medication) => {
          if (medication.status === 'taken' || medication.status === 'skipped' || medication.is_taken) return;
          const scheduled = getMedicationScheduleTime(medication.scheduled_time, now);
          if (!scheduled) return;
          const minutesUntil = (scheduled.getTime() - now.getTime()) / 60000;
          const notificationKey = `${dateStr}:${medication.id}`;
          if (minutesUntil <= -30 && !sentUnconfirmedMedicationNotifications.current.has(notificationKey)) {
            sentUnconfirmedMedicationNotifications.current.add(notificationKey);
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              const notification = new Notification('Caregiver alert: dose unconfirmed', {
                body: `${medication.name} was scheduled for ${medication.scheduled_time} and is still unconfirmed.`,
                tag: `memento-unconfirmed-medication-${notificationKey}`,
              });
              notification.onclick = () => {
                window.focus();
                handleRequestCaregiverAccess(() => {
                  setActiveTab('today');
                  setCaregiverMedicationHistoryRequest((request) => request + 1);
                });
              };
            }
          }
        });
      } catch (err) {
        // A reminder check should not interrupt the rest of the app.
      }
    };

    checkMedicationReminders();
    const interval = setInterval(checkMedicationReminders, 30_000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleDismissReminder = async (remId) => {
    try {
      await dismissReminder(remId);
      setActiveReminders((prev) => prev.filter((r) => r.id !== remId));
      setReminderToasts((prev) => prev.filter((r) => r.id !== remId));
    } catch (err) {
      console.error('Error dismissing reminder:', err);
    }
  };

  // Ensure active tab is allowed under enabledFeatures
  useEffect(() => {
    if (mode === 'patient' && enabledFeatures[activeTab] === false) {
      const allowedOrder = [
        'today',
        'calendar',
        'memories',
        'photos',
        'people',
        'journey',
        'scanner',
        'companion',
        'quiz',
        'games',
      ];
      const nextTab =
        allowedOrder.find((tab) => {
          if (tab === 'quiz') return enabledFeatures['games'] !== false;
          return enabledFeatures[tab] !== false;
        }) || 'today';
      setActiveTab(nextTab);
    }
  }, [enabledFeatures, activeTab, mode]);

  const handleFilterMemoriesByPerson = (personName) => {
    setSearchQuery(personName);
    setActiveTab('memories');
  };

  const handleRefreshMemories = async () => {
    try {
      const memData = await getMemories({
        era: selectedEra !== 'All' ? selectedEra : undefined,
        category: selectedCategory !== 'All' ? selectedCategory : undefined,
        search: searchQuery || undefined,
      });
      setMemories(memData);
    } catch (err) {
      console.error('Error refreshing memories:', err);
    }
  };

  useEffect(() => {
    handleRefreshMemories();
  }, [selectedEra, selectedCategory, searchQuery]);

  const handleToggleVoice = () => {
    if (voiceEnabled) {
      stopSpeech();
      setVoiceEnabled(false);
    } else {
      setVoiceEnabled(true);
    }
  };

  // Page Title mapping
  const getPageTitle = () => {
    if (mode === 'caregiver' && activeTab !== 'photos') return 'Caregiver Portal';
    switch (activeTab) {
      case 'today':
        return 'Dashboard';
      case 'calendar':
        return 'Routines & Calendar';
      case 'memories':
        return 'Past Memories';
      case 'photos':
        return 'Photos';
      case 'people':
        return "Who's Who";
      case 'journey':
        return 'Safe Zone & Journey Map';
      case 'scanner':
        return 'Face Recognition Scanner';
      case 'companion':
        return 'Ask Memento';
      case 'quiz':
      case 'games':
        return 'Memory Games';
      default:
        return 'Dashboard';
    }
  };

  const hasPatient = Boolean(orientation?.id && orientation?.patient_name);

  const handleEnterMemento = () => {
    if (hasPatient) {
      if (!orientation?.caregiver_pin_configured) {
        setIsPinSetupModalOpen(true);
        return;
      }
      localStorage.setItem('memento_entered', 'true');
      setIsWelcomeScreenActive(false);
    } else {
      setIsAddPatientModalOpen(true);
    }
  };

  const handleEnterDemo = async () => {
    await loadAllData();
    setMode('patient');
    setActiveTab('today');
    localStorage.setItem('memento_entered', 'true');
    setIsWelcomeScreenActive(false);
  };

  const handleLeaveMemento = () => {
    localStorage.removeItem('memento_entered');
    setIsWelcomeScreenActive(true);
    stopSpeech();
  };

  const handleSwitchToPatientView = () => {
    if (!hasPatient) {
      setIsAddPatientModalOpen(true);
      return;
    }
    setMode('patient');
    loadAllData();
  };

  const handleEnterCaregiverView = () => {
    setSearchQuery('');
    setMode('caregiver');
  };

  const handleRequestCaregiverAccess = (callback = null) => {
    if (mode === 'caregiver') {
      if (typeof callback === 'function') callback();
      return;
    }
    setPinCallback(() => (typeof callback === 'function' ? callback : null));
    setIsPinModalOpen(true);
  };

  return (
    <div
      className="w-full h-[100dvh] min-h-0 m-0 p-0 rounded-none bg-[#F7F7F5] text-[#37384F] overflow-hidden flex flex-col lg:flex-row relative transition-all duration-200"
    >
      {/* Area 1: Narrow, full-height sage-green navigation sidebar on the left */}
      <div className="hidden lg:block relative z-40 h-full w-20 md:w-[84px] shrink-0">
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            mode={mode}
            setMode={(nextMode) => {
              if (nextMode === 'patient' && mode === 'caregiver') {
                handleSwitchToPatientView();
              } else if (nextMode === 'caregiver') {
                handleEnterCaregiverView();
              } else {
                setMode(nextMode);
              }
            }}
            onRequestCaregiverAccess={handleRequestCaregiverAccess}
            onOpenAddModal={mode === 'caregiver' ? () => setIsAddModalOpen(true) : null}
            onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
            onOpenAddPatient={() => setIsAddPatientModalOpen(true)}
            onLeaveMemento={handleLeaveMemento}
            hasPatient={hasPatient}
            patientName={orientation?.preferred_name || null}
            patientAvatar={orientation?.avatar_url}
            enabledFeatures={enabledFeatures}
          />
        </div>

        {/* Mobile Header (Screens < lg) */}
        <div className="relative z-[60] lg:hidden bg-[#89BE88] text-white px-4 py-3 flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white"
              aria-label="Toggle menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="font-extrabold text-lg tracking-tight">Memento</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsGroundingOpen(true)}
              className="px-2.5 py-1 rounded-xl bg-white/20 text-xs font-bold hover:bg-white/30 transition"
              aria-label="Open one-tap help"
            >
              Help
            </button>
            <button
              onClick={() => {
                if (!hasPatient) {
                  setIsAddPatientModalOpen(true);
                  return;
                }
                if (mode === 'patient') {
                  handleRequestCaregiverAccess(() => setIsProfileSettingsOpen(true));
                } else {
                  setIsProfileSettingsOpen(true);
                }
              }}
              className="w-8 h-8 rounded-full overflow-hidden border border-white bg-white/20 flex items-center justify-center text-white"
              aria-label="Profile settings"
            >
              {orientation?.avatar_url ? (
                <img
                  src={orientation.avatar_url}
                  alt="Profile"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold uppercase">
                  {orientation?.preferred_name ? orientation.preferred_name.slice(0, 1) : '+'}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer Dropdown */}
        {isMobileMenuOpen && (
          <>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setIsMobileMenuOpen(false)}
              className="fixed inset-0 z-40 bg-[#37384F]/30 lg:hidden"
            />
            <div className="fixed top-[52px] left-0 right-0 z-50 max-h-[calc(100dvh_-_3.25rem_-_env(safe-area-inset-bottom))] overflow-y-auto overscroll-y-contain bg-[#89BE88] px-4 pt-3 pb-[calc(0.75rem_+_env(safe-area-inset-bottom))] border-t border-white/20 space-y-1.5 shadow-xl lg:hidden">
            <button
              onClick={() => {
                setActiveTab('today');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'today' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Dashboard
            </button>
            <button
              onClick={() => {
                setActiveTab('calendar');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'calendar' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Routines & Calendar
            </button>
            <button
              onClick={() => {
                setActiveTab('memories');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'memories' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Past Memories
            </button>
            <button
              onClick={() => {
                setActiveTab('people');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'people' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Who's Who
            </button>
            <button
              onClick={() => {
                setActiveTab('photos');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'photos' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Photos
            </button>
            <button
              onClick={() => {
                setActiveTab('journey');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'journey' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Safe Zone & Journey
            </button>
            <button
              onClick={() => {
                setActiveTab('scanner');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'scanner' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Face Scanner
            </button>
            <button
              onClick={() => {
                setActiveTab('companion');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'companion' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Ask Memento
            </button>
            <button
              onClick={() => {
                setActiveTab('games');
                setIsMobileMenuOpen(false);
              }}
              className={`w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold transition ${
                activeTab === 'games' || activeTab === 'quiz' ? 'bg-white text-[#4A7B49]' : 'text-white hover:bg-white/10'
              }`}
            >
              Memory Games
            </button>
            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                if (mode === 'patient') {
                  handleRequestCaregiverAccess();
                } else {
                  handleSwitchToPatientView();
                }
              }}
              className="w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold bg-[#37384F] text-white mt-2 flex items-center justify-between"
            >
              <span>{mode === 'patient' ? 'Caregiver Portal' : 'Switch to Patient View'}</span>
              {mode === 'patient' ? (
                <Shield className="w-3.5 h-3.5 text-[#89BE88]" />
              ) : (
                <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
              )}
            </button>

            <button
              onClick={() => {
                setIsMobileMenuOpen(false);
                handleLeaveMemento();
              }}
              className="w-full min-h-11 text-left px-3 py-3 rounded-xl text-xs font-bold bg-white/20 hover:bg-white/30 text-white flex items-center justify-between mt-1"
            >
              <span>Leave Memento</span>
              <LogOut className="w-3.5 h-3.5" />
            </button>
            </div>
          </>
        )}

        {/* Area 2: Larger, light neutral main workspace in the centre (#F7F7F5) */}
        <div className="min-w-0 min-h-0 flex-1 flex flex-col h-full overflow-hidden bg-[#F7F7F5]">
          {/* Top Utility Header Bar */}
          <header className="min-w-0 px-3 sm:px-5 lg:px-8 pt-4 sm:pt-5 pb-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
            {/* App Brand Identity & Search */}
            <div className="flex items-center gap-3.5 flex-1 max-w-lg">
              <div className="hidden sm:flex items-center gap-2.5 shrink-0 select-none">
                <div className="w-8 h-8 rounded-xl bg-[#89BE88] text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  M
                </div>
                <div className="flex flex-col">
                  <span className="font-extrabold text-sm sm:text-base text-[#37384F] leading-tight tracking-tight">
                    Memento
                  </span>
                  <span className="text-[10px] text-[#9AA5B5] font-medium leading-none">
                    Memory Companion
                  </span>
                </div>
              </div>

              {/* Search Input (Matching screenshot's compact rounded pill with search icon) */}
              <div className="relative flex-1">
                <div className="flex items-center bg-[#EDEDED] hover:bg-white focus-within:bg-white border border-transparent focus-within:border-[#89BE88]/50 rounded-2xl px-3.5 py-2 transition-all">
                  <input
                    type="search"
                    name="memento-global-search"
                    autoComplete="new-password"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search memories, loved ones, routines..."
                    className="w-full bg-transparent text-xs sm:text-sm text-[#37384F] placeholder-[#9AA5B5] focus:outline-none pr-7"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (searchQuery && activeTab !== 'memories') setActiveTab('memories');
                    }}
                    className="text-[#37384F] hover:text-[#89BE88] transition"
                    title="Search"
                  >
                    <Search className="w-4 h-4 text-[#37384F]" />
                  </button>
                </div>
              </div>
            </div>

            {/* Utility Controls (Voice, Text Scaler, Mode, Panel Toggle) */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Voice Narration Button */}
              {enabledFeatures.voice !== false && (
                <button
                  onClick={handleToggleVoice}
                  className={`p-2 rounded-xl border text-xs transition ${
                    voiceEnabled
                      ? 'bg-white border-[#EAEAEC] text-[#89BE88]'
                      : 'bg-white/60 border-transparent text-[#9AA5B5]'
                  }`}
                  title={voiceEnabled ? 'Voice narration active' : 'Voice narration muted'}
                >
                  {voiceEnabled ? <Volume2 className="w-4 h-4 text-[#89BE88]" /> : <VolumeX className="w-4 h-4" />}
                </button>
              )}

              {enabledFeatures.reassurance !== false && (
                <button
                  type="button"
                  onClick={() => setIsGroundingOpen(true)}
                  className="rounded-xl border border-[#EAEAEC] bg-white p-2 text-[#4A7B49] transition hover:border-[#89BE88] hover:bg-[#89BE88]/10"
                  title="Need reassurance"
                  aria-label="Open one-tap help"
                >
                  <HeartHandshake className="h-4 w-4 text-[#89BE88]" />
                </button>
              )}

              {/* Mode Indicator / Caregiver Access Badge */}
              {mode === 'caregiver' ? (
                <button
                  onClick={handleSwitchToPatientView}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#37384F] hover:bg-[#2A2B3D] text-white text-xs font-bold transition shadow-xs"
                  title="Return to patient view"
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Switch to Patient View</span>
                </button>
              ) : (
                <button
                  onClick={() => handleRequestCaregiverAccess()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EAEAEC] hover:border-[#89BE88] text-xs font-bold text-[#37384F] hover:text-[#4A7B49] transition shadow-xs"
                  title="Caregiver Access (PIN required)"
                >
                  <Shield className="w-3.5 h-3.5 text-[#89BE88]" />
                  <span>Caregiver Access</span>
                </button>
              )}

              {/* Leave Memento (Logout) Button */}
              <button
                onClick={handleLeaveMemento}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EAEAEC] hover:border-rose-300 text-xs font-bold text-[#37384F] hover:text-rose-600 transition shadow-xs"
                title="Leave Memento (Logout)"
              >
                <LogOut className="w-3.5 h-3.5 text-[#9AA5B5]" />
                <span>Leave Memento</span>
              </button>

              {/* Toggle Contextual Right Panel */}
              <button
                onClick={() => setIsRightPanelOpen(!isRightPanelOpen)}
                className={`hidden xl:flex items-center justify-center p-2 rounded-xl border transition ${
                  isRightPanelOpen
                    ? 'bg-white border-[#EAEAEC] text-[#37384F]'
                    : 'bg-white/60 border-[#EAEAEC] text-[#9AA5B5]'
                }`}
                title={isRightPanelOpen ? 'Hide right panel' : 'Show right panel'}
                aria-label="Toggle contextual panel"
              >
                {isRightPanelOpen ? (
                  <PanelRightClose className="w-4 h-4" />
                ) : (
                  <PanelRightOpen className="w-4 h-4" />
                )}
              </button>
            </div>
          </header>

          {/* Page Title & Date Row (Matching reference screenshot) */}
          <div className="px-3 sm:px-5 lg:px-8 py-2 flex items-center justify-between shrink-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
              {getPageTitle()}
            </h1>
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#9AA5B5]">
              <CalendarIcon className="w-4 h-4 text-[#89BE88]" />
              <span>{orientation?.date_display || 'Today'}</span>
            </div>
          </div>

          {/* Main Content Area (Scrollable viewport) */}
          <main className="min-w-0 min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-3 sm:px-5 lg:px-8 pt-3 pb-[calc(4rem+env(safe-area-inset-bottom))] sm:py-4 sm:pb-8 custom-scrollbar scroll-pb-[calc(4rem+env(safe-area-inset-bottom))]">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 space-y-4">
                <div className="w-12 h-12 rounded-full border-4 border-[#89BE88] border-t-transparent animate-spin" />
                <p className="text-base font-bold text-[#37384F]">
                  {orientation?.preferred_name
                    ? `Opening ${orientation.preferred_name}'s Memento Vault...`
                    : 'Opening Memento Vault...'}
                </p>
              </div>
            ) : mode === 'caregiver' && activeTab === 'photos' ? (
              <PhotoLibrary />
            ) : mode === 'caregiver' ? (
              /* Caregiver / Family Portal Mode */
              <CaregiverPortal
                memories={memories}
                people={people}
                orientation={orientation}
                onDataChanged={loadAllData}
                onSwitchToPatientView={handleSwitchToPatientView}
                onOpenProfileSettings={() => setIsProfileSettingsOpen(true)}
                onOpenAddPatient={() => setIsAddPatientModalOpen(true)}
                medicationHistoryRequest={caregiverMedicationHistoryRequest}
                onOpenLocation={(latitude, longitude) => {
                  setMapFocusCoordinates([Number(latitude), Number(longitude)]);
                  handleSwitchToPatientView();
                  setActiveTab('journey');
                }}
              />
            ) : !hasPatient ? (
              /* Patient Mode View when Patient is Deleted / No Patient Exists */
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center max-w-md mx-auto space-y-4">
                <div className="w-16 h-16 rounded-3xl bg-[#89BE88]/15 text-[#89BE88] flex items-center justify-center shadow-inner">
                  <UserPlus className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-extrabold text-[#37384F]">
                  No Patient Profile Found
                </h3>
                <p className="text-xs text-[#9AA5B5] leading-relaxed">
                  Patient data has been deleted or has not been created yet. Please set up a profile to access the patient orientation dashboard.
                </p>
                <button
                  onClick={() => setIsAddPatientModalOpen(true)}
                  className="px-6 py-3 rounded-2xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-extrabold text-xs shadow-md transition"
                >
                  Add New Patient Profile
                </button>
              </div>
            ) : (
              /* Patient Mode View with Active Patient */
              <>
                {activeTab === 'today' && (
                  <OrientationBoard
                    orientation={orientation}
                    setOrientation={setOrientation}
                    people={people}
                    memories={memories}
                    onNavigateTab={setActiveTab}
                    onOpenGrounding={() => setIsGroundingOpen(true)}
                    voiceEnabled={voiceEnabled}
                  />
                )}

                {activeTab === 'calendar' && (
                  <RoutineCalendar
                    patientName={orientation?.preferred_name || null}
                    mode={mode}
                    focusDate={focusCalendarDate}
                    onOpenLocation={(latitude, longitude) => {
                      setMapFocusCoordinates([Number(latitude), Number(longitude)]);
                      setActiveTab('journey');
                    }}
                    onAskMementoQuestion={() => setActiveTab('companion')}
                  />
                )}

                {activeTab === 'memories' && (
                  <MemoryTimeline
                    memories={memories}
                    focusMemoryId={focusMemoryId}
                    selectedCategory={selectedCategory}
                    setSelectedCategory={setSelectedCategory}
                    selectedEra={selectedEra}
                    setSelectedEra={setSelectedEra}
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    onOpenAddModal={enabledFeatures.addMemory !== false ? () => setIsAddModalOpen(true) : null}
                    canPatientEditMemories={enabledFeatures.addMemory !== false}
                    canPatientDeleteMemories={enabledFeatures.deleteMemories === true}
                    onMemoryUpdated={loadAllData}
                    voiceEnabled={voiceEnabled}
                  />
                )}

                {activeTab === 'photos' && <PhotoLibrary />}

                {activeTab === 'people' && (
                  <FamiliarPeople
                    people={people}
                    patientProfile={orientation}
                    onFilterMemoriesByPerson={handleFilterMemoriesByPerson}
                    onDataChanged={loadAllData}
                    canPatientAddLovedOnes={enabledFeatures.addLovedOnes !== false}
                    canPatientDeleteLovedOnes={enabledFeatures.deleteLovedOnes === true}
                  />
                )}

                {activeTab === 'scanner' && (
                  <FaceScanner
                    onNavigateToPerson={(name) => handleFilterMemoriesByPerson(name)}
                  />
                )}

                {activeTab === 'companion' && (
                  <AskMemento
                    patientName={orientation?.preferred_name || null}
                    onNavigateTab={setActiveTab}
                  />
                )}

                {(activeTab === 'quiz' || activeTab === 'games') && (
                  <MemoryGamesHub
                    onNavigateTab={setActiveTab}
                    onOpenAddModal={enabledFeatures.addMemory !== false ? () => setIsAddModalOpen(true) : null}
                    voiceEnabled={voiceEnabled}
                    patientProfile={orientation}
                  />
                )}

                {activeTab === 'journey' && (
                  <JourneyMap orientation={orientation} voiceEnabled={voiceEnabled} focusCoordinates={mapFocusCoordinates} onFocusApplied={() => setMapFocusCoordinates(null)} onOpenMarker={(marker) => {
                    if (marker.source_type === 'event') { setFocusCalendarDate(marker.event_date); setActiveTab('calendar'); }
                    else { setFocusMemoryId(marker.id); setActiveTab('memories'); }
                  }} />
                )}
              </>
            )}
          </main>
        </div>

        {/* Area 3: White right-hand panel for contextual information (#FFFFFF) */}
        {isRightPanelOpen && (
          <div className="hidden xl:block h-full shrink-0">
            <ContextualRightPanel
              orientation={orientation}
              activeReminders={activeReminders}
              onDismissReminder={handleDismissReminder}
              onNavigateTab={setActiveTab}
              onOpenGrounding={() => setIsGroundingOpen(true)}
              voiceEnabled={voiceEnabled}
            />
          </div>
        )}

      {/* Add Memory Modal */}
      <div className="fixed bottom-5 right-5 z-[100] w-[min(24rem,calc(100vw-2.5rem))] max-h-[70vh] overflow-y-auto space-y-3" aria-live="polite" aria-atomic="false">
        {mode === 'caregiver' && unconfirmedMedicationAlerts.length > 0 && (
          <section role="alert" className="rounded-2xl border-2 border-rose-300 bg-white p-4 shadow-[0_8px_30px_rgba(55,56,79,0.2)] animate-fade-in">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-700">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-extrabold uppercase tracking-wide text-rose-800">Caregiver alert · dose unconfirmed</p>
                <p className="mt-1 text-xs text-[#7B8292]">More than 30 minutes past the scheduled time:</p>
                <div className="mt-2 space-y-1">
                  {unconfirmedMedicationAlerts.map(({ key, medication, dateStr }) => (
                    <p key={key} className="text-sm font-bold text-[#37384F]">{medication.name} <span className="text-xs font-medium text-[#7B8292]">· {medication.scheduled_time} · {dateStr}</span></p>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    handleEnterCaregiverView();
                    setActiveTab('today');
                    setCaregiverMedicationHistoryRequest((request) => request + 1);
                  }}
                  className="mt-3 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
                >
                  Review medication history
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  unconfirmedMedicationAlerts.forEach(({ key }) => dismissedMedicationAlertKeys.current.add(key));
                  setUnconfirmedMedicationAlerts([]);
                }}
                className="rounded-full p-1 text-[#9AA5B5] hover:bg-[#F7F7F5] hover:text-[#37384F]"
                aria-label="Close caregiver medication alert"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          </section>
        )}
        {reminderToasts.map((reminder) => (
          <div key={reminder.id} role="status" className="rounded-2xl border border-[#DCEBDD] bg-white p-4 shadow-[0_8px_30px_rgba(55,56,79,0.16)] animate-fade-in">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#89BE88]/15 text-[#4A7B49]">
                <Bell className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wide text-[#4A7B49]">{reminder.reminderKind === 'medication' ? 'Medication reminder' : 'Schedule reminder'}</p>
                <p className="mt-1 text-sm font-bold text-[#37384F]">{reminder.title}</p>
                {(reminder.reminder_time || reminder.scheduled_time) && <p className="mt-0.5 text-xs font-semibold text-[#6AA869]">{reminder.reminder_time || reminder.scheduled_time}</p>}
                {(reminder.message || reminder.description) && <p className="mt-1 text-xs text-[#7B8292]">{reminder.message || reminder.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => handleDismissReminder(reminder.id)}
                className="rounded-full p-1 text-[#9AA5B5] hover:bg-[#F7F7F5] hover:text-[#37384F]"
                aria-label="Close reminder"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Add Memory Modal */}
      <AddMemoryModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onMemoryAdded={() => {
          loadAllData();
          setActiveTab('memories');
          setMode('patient');
        }}
        people={people}
      />

      {/* Emergency Grounding Modal */}
      <GroundingModal
        isOpen={isGroundingOpen}
        onClose={() => setIsGroundingOpen(false)}
        orientation={orientation}
      />

      {/* Profile & Feature Settings Modal */}
      <ProfileSettingsModal
        isOpen={isProfileSettingsOpen}
        onClose={() => setIsProfileSettingsOpen(false)}
        currentOrientation={orientation}
        enabledFeatures={enabledFeatures}
        onUpdateFeatures={(newFeatures) => {
          setEnabledFeatures(newFeatures);
          try {
            localStorage.setItem('memento_features', JSON.stringify(newFeatures));
          } catch (e) {
            console.warn(e);
          }
        }}
        onProfileChanged={async () => {
          await loadAllData();
        }}
      />

      {/* Caregiver PIN Access Modal */}
      <CaregiverPinModal
        isOpen={isPinModalOpen}
        onClose={() => {
          setIsPinModalOpen(false);
          setPinCallback(null);
        }}
        onSuccess={() => {
          handleEnterCaregiverView();
          if (pinCallback) {
            pinCallback();
          }
        }}
      />

      <CaregiverPinSetupModal
        isOpen={isPinSetupModalOpen}
        onClose={() => setIsPinSetupModalOpen(false)}
        onSaved={loadAllData}
      />

      {/* Add New Patient Multi-Window Modal */}
      <AddNewPatientModal
        isOpen={isAddPatientModalOpen}
        onClose={() => setIsAddPatientModalOpen(false)}
        onPatientCreated={async () => {
          await loadAllData();
          localStorage.setItem('memento_entered', 'true');
          setIsWelcomeScreenActive(false);
          setMode('patient');
          setActiveTab('today');
        }}
      />

      {/* Enter Memento Welcome / Logout Screen */}
      {isWelcomeScreenActive && (
        <WelcomeScreen
          patientProfile={orientation}
          hasPatient={hasPatient}
          onEnterMemento={handleEnterMemento}
          onEnterDemo={handleEnterDemo}
          onOpenAddPatient={() => setIsAddPatientModalOpen(true)}
          onRequestCaregiverAccess={() => {
            setIsWelcomeScreenActive(false);
            handleRequestCaregiverAccess();
          }}
          onSetCaregiverPin={() => setIsPinSetupModalOpen(true)}
        />
      )}
    </div>
  );
}

export default App;
