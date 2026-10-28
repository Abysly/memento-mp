import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import CoordinatePicker from './CoordinatePicker';
import {
  Calendar as CalendarIcon,
  Clock,
  Plus,
  ChevronLeft,
  ChevronRight,
  Repeat,
  CheckCircle2,
  Circle,
  AlertTriangle,
  AlertCircle,
  FileText,
  User,
  MapPin,
  Bell,
  BellOff,
  Edit2,
  Trash2,
  ArrowUp,
  ArrowDown,
  Filter,
  Check,
  X,
  Search,
  Sparkles,
  Info,
  CalendarDays,
  List,
  Layers,
  Loader2,
} from 'lucide-react';
import {
  getCalendarRoutines,
  createCalendarRoutine,
  updateCalendarRoutine,
  deleteCalendarRoutine,
  toggleCalendarRoutineEnabled,
  reorderCalendarRoutines,
  createRoutineException,
  deleteRoutineException,
  getCalendarEvents,
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  getMergedSchedule,
  getPeople,
  dismissReminder,
  getMoodCheckIns,
} from '../services/api';
import { getMoodOption } from '../utils/moods';

const CATEGORIES = [
  'Personal Care',
  'Meals',
  'Medication',
  'Appointments',
  'Family & Social',
  'Exercise',
  'Outing',
  'Leisure',
  'Other',
];

const CATEGORY_COLORS = {
  'Personal Care': 'bg-blue-100 text-blue-800 border-blue-200',
  Meals: 'bg-amber-100 text-amber-800 border-amber-200',
  Medication: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  Appointments: 'bg-rose-100 text-rose-800 border-rose-200',
  'Family & Social': 'bg-purple-100 text-purple-800 border-purple-200',
  Exercise: 'bg-teal-100 text-teal-800 border-teal-200',
  Outing: 'bg-indigo-100 text-indigo-800 border-indigo-200',
  Leisure: 'bg-cyan-100 text-cyan-800 border-cyan-200',
  Other: 'bg-slate-100 text-slate-800 border-slate-200',
};

// Helper for formatting dates to YYYY-MM-DD
function formatIsoDate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Format friendly date: "Monday, October 19, 2026"
function formatFriendlyDate(d) {
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

// Safely extract numeric IDs from objects, prefixed IDs (for example, "event-14"), or numbers.
function extractNumericId(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'object') return extractNumericId(val.raw_id ?? val.id ?? val.source_id);
  if (typeof val === 'string') {
    const parsed = Number.parseInt(val.includes('-') ? val.split('-').at(-1) : val, 10);
    return Number.isNaN(parsed) ? null : parsed;
  }
  return null;
}

export default function RoutineCalendar({
  patientName = 'Patient',
  mode = 'patient', // 'patient' or 'caregiver'
  onAskMementoQuestion,
  focusDate,
  onOpenLocation,
}) {
  // Navigation & View state
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState(() => formatIsoDate(new Date()));
  useEffect(() => {
    if (!focusDate) return;
    const parsed = new Date(`${focusDate}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) { setCurrentDate(parsed); setSelectedDateStr(focusDate); setActiveView('day'); }
  }, [focusDate]);
  const [activeView, setActiveView] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches ? 'day' : 'month'
  )); // 'month', 'week', 'day', 'agenda', 'routines'

  // Data states
  const [routines, setRoutines] = useState([]);
  const [monthEvents, setMonthEvents] = useState([]);
  const [monthMoodCheckIns, setMonthMoodCheckIns] = useState([]);
  const [daySchedule, setDaySchedule] = useState({ items: [], notes: [], date: '' });
  const [people, setPeople] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null); // { type: 'success' | 'error', text: '' }

  // Modal states
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isRoutineModalOpen, setIsRoutineModalOpen] = useState(false);
  const [isNoteModalOpen, setIsNoteModalOpen] = useState(false);
  const [isExceptionModalOpen, setIsExceptionModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [selectedRoutineForException, setSelectedRoutineForException] = useState(null);

  // Agenda filter & search
  const [agendaSearch, setAgendaSearch] = useState('');
  const [agendaCategory, setAgendaCategory] = useState('All');

  // Browser notification permission state
  const [notifPermission, setNotifPermission] = useState(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  useEffect(() => {
    const syncNotificationPermission = () => {
      if (typeof window !== 'undefined' && 'Notification' in window) {
        setNotifPermission(Notification.permission);
      }
    };
    window.addEventListener('focus', syncNotificationPermission);
    document.addEventListener('visibilitychange', syncNotificationPermission);
    return () => {
      window.removeEventListener('focus', syncNotificationPermission);
      document.removeEventListener('visibilitychange', syncNotificationPermission);
    };
  }, []);

  // Load loved ones (people) for linking
  useEffect(() => {
    getPeople()
      .then((res) => setPeople(res || []))
      .catch((err) => console.warn('Could not load people:', err));
  }, []);

  // Show status toast helper
  const showStatus = (type, text) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 4000);
  };

  // 1. Fetch recurring daily routines
  const loadRoutines = useCallback(async () => {
    try {
      const data = await getCalendarRoutines();
      setRoutines(data || []);
    } catch (err) {
      console.error('Error loading calendar routines:', err);
    }
  }, []);

  // 2. Fetch month events based on currentDate
  const loadMonthEvents = useCallback(async () => {
    try {
      const year = currentDate.getFullYear();
      const month = currentDate.getMonth();
      const start = new Date(year, month - 1, 20);
      const end = new Date(year, month + 2, 10);
      const [data, moodData] = await Promise.all([getCalendarEvents({
        start_date: formatIsoDate(start),
        end_date: formatIsoDate(end),
      }), getMoodCheckIns({ startDate: formatIsoDate(start), endDate: formatIsoDate(end) }).catch((err) => {
        console.warn('Could not load mood markers for the calendar:', err);
        return [];
      })]);
      setMonthEvents(data || []);
      setMonthMoodCheckIns(moodData || []);
    } catch (err) {
      console.error('Error loading month events:', err);
    }
  }, [currentDate]);

  // 3. Fetch day schedule (merged routines + events + notes)
  const loadDaySchedule = useCallback(async (dateStr) => {
    setIsLoading(true);
    try {
      const data = await getMergedSchedule(dateStr);
      setDaySchedule(data || { items: [], notes: [], date: dateStr });
    } catch (err) {
      console.error('Error loading day schedule:', err);
      showStatus('error', 'Could not load schedule for ' + dateStr);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Reload data when view or dates change
  useEffect(() => {
    loadRoutines();
  }, [loadRoutines]);

  useEffect(() => {
    loadMonthEvents();
  }, [loadMonthEvents]);

  useEffect(() => {
    if (selectedDateStr) {
      loadDaySchedule(selectedDateStr);
    }
  }, [selectedDateStr, loadDaySchedule]);

  // Request browser notification permission
  const handleRequestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      showStatus('error', 'Browser notifications are not supported on this device.');
      return;
    }
    if (!window.isSecureContext) {
      showStatus('error', 'Notifications need a secure page. Open Memento using HTTPS or localhost.');
      return;
    }
    if (Notification.permission === 'granted') {
      setNotifPermission('granted');
      showStatus('success', 'Browser notifications are enabled.');
      return;
    }
    if (Notification.permission === 'denied') {
      setNotifPermission('denied');
      showStatus('error', 'Notifications are blocked for this site. In your browser, open Site settings, change Notifications to Allow, then return to Memento.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === 'granted') {
        showStatus('success', 'Browser notifications enabled!');
      } else if (perm === 'denied') {
        showStatus('error', 'Notifications were blocked. Allow them in this site’s browser settings, then return to Memento.');
      } else {
        showStatus('error', 'Notification permission was not changed.');
      }
    } catch (e) {
      console.error(e);
      showStatus('error', 'The browser could not request notification permission. Check this site’s browser settings.');
    }
  };

  // Date Navigation Handlers
  const handlePrev = () => {
    if (activeView === 'month') {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    } else if (activeView === 'week') {
      const prevWeek = new Date(currentDate);
      prevWeek.setDate(prevWeek.getDate() - 7);
      setCurrentDate(prevWeek);
      setSelectedDateStr(formatIsoDate(prevWeek));
    } else if (activeView === 'day') {
      const prevDay = new Date(selectedDateStr + 'T12:00:00');
      prevDay.setDate(prevDay.getDate() - 1);
      const nextStr = formatIsoDate(prevDay);
      setSelectedDateStr(nextStr);
      setCurrentDate(prevDay);
    }
  };

  const handleNext = () => {
    if (activeView === 'month') {
      setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    } else if (activeView === 'week') {
      const nextWeek = new Date(currentDate);
      nextWeek.setDate(nextWeek.getDate() + 7);
      setCurrentDate(nextWeek);
      setSelectedDateStr(formatIsoDate(nextWeek));
    } else if (activeView === 'day') {
      const nextDay = new Date(selectedDateStr + 'T12:00:00');
      nextDay.setDate(nextDay.getDate() + 1);
      const nextStr = formatIsoDate(nextDay);
      setSelectedDateStr(nextStr);
      setCurrentDate(nextDay);
    }
  };

  const handleToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDateStr(formatIsoDate(today));
  };

  // Month grid calculations
  const monthCalendarDays = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    const days = [];
    const startingDayOfWeek = firstDay.getDay(); // 0 = Sun, 1 = Mon ...

    // Days from previous month
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      days.push({
        date: d,
        dateStr: formatIsoDate(d),
        isCurrentMonth: false,
      });
    }

    // Days of current month
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(year, month, i);
      days.push({
        date: d,
        dateStr: formatIsoDate(d),
        isCurrentMonth: true,
      });
    }

    // Days from next month to fill grid (42 cells = 6 weeks)
    const totalFilled = days.length;
    for (let i = 1; i <= 42 - totalFilled; i++) {
      const d = new Date(year, month + 1, i);
      days.push({
        date: d,
        dateStr: formatIsoDate(d),
        isCurrentMonth: false,
      });
    }

    return days;
  }, [currentDate]);

  // Week days calculation (Sunday to Saturday)
  const weekDays = useMemo(() => {
    const anchor = new Date(selectedDateStr + 'T12:00:00');
    const dayOfWeek = anchor.getDay();
    const startOfWeek = new Date(anchor);
    startOfWeek.setDate(anchor.getDate() - dayOfWeek);

    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push({
        date: d,
        dateStr: formatIsoDate(d),
      });
    }
    return days;
  }, [selectedDateStr]);

  // Agenda upcoming items list
  const agendaItems = useMemo(() => {
    // Collect events + recurring routines preview
    const list = [];
    // From monthEvents
    monthEvents.forEach((ev) => {
      if (agendaCategory !== 'All' && ev.category !== agendaCategory) return;
      if (
        agendaSearch &&
        !ev.title.toLowerCase().includes(agendaSearch.toLowerCase()) &&
        !(ev.description && ev.description.toLowerCase().includes(agendaSearch.toLowerCase()))
      ) {
        return;
      }
      list.push({
        id: `ev-${ev.id}`,
        title: ev.title,
        date: ev.event_date,
        time: ev.is_all_day ? 'All Day' : ev.start_time || 'No specific time',
        category: ev.category,
        description: ev.description,
        created_by: ev.created_by || 'caregiver',
        is_recurring: false,
        item_type: ev.is_note ? 'note' : ev.is_routine ? 'date_routine' : 'date_event',
        is_annual: ev.is_annual,
        location: ev.location,
        latitude: ev.latitude,
        longitude: ev.longitude,
        has_reminder: ev.reminder_enabled,
      });
    });

    list.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
    return list;
  }, [monthEvents, agendaCategory, agendaSearch]);

  // Routine Reordering
  const handleMoveRoutine = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= routines.length) return;

    const newRoutines = [...routines];
    const temp = newRoutines[index];
    newRoutines[index] = newRoutines[targetIndex];
    newRoutines[targetIndex] = temp;

    setRoutines(newRoutines);
    try {
      const ids = newRoutines.map((r) => r.id);
      await reorderCalendarRoutines(ids);
      showStatus('success', 'Routines reordered successfully');
    } catch (err) {
      console.error('Error reordering routines:', err);
      showStatus('error', 'Failed to save new routine order');
      loadRoutines();
    }
  };

  // Toggle routine enabled
  const handleToggleRoutineEnabled = async (routineId) => {
    const id = extractNumericId(routineId);
    if (!id) return;
    try {
      const updated = await toggleCalendarRoutineEnabled(id);
      setRoutines((prev) => prev.map((r) => (r.id === id ? updated : r)));
      showStatus('success', `Routine ${updated.is_enabled ? 'enabled' : 'disabled'}`);
      loadDaySchedule(selectedDateStr);
    } catch (err) {
      console.error('Error toggling routine:', err);
      showStatus('error', 'Failed to update routine');
    }
  };

  // Delete routine
  const handleDeleteRoutine = async (idOrItem) => {
    if (mode !== 'caregiver' && (typeof idOrItem === 'object' ? (idOrItem.created_by || 'caregiver') : 'caregiver') === 'caregiver') {
      showStatus('error', 'Only a caregiver can delete caregiver-created routines.');
      return;
    }
    const routineId = extractNumericId(idOrItem);
    if (!routineId) {
      console.error('handleDeleteRoutine: Invalid routine ID provided', idOrItem);
      showStatus('error', 'Could not identify routine to delete');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this recurring routine?')) return;
    try {
      await deleteCalendarRoutine(routineId);
      setRoutines((prev) => prev.filter((r) => r.id !== routineId));
      showStatus('success', 'Routine deleted');
      loadDaySchedule(selectedDateStr);
    } catch (err) {
      console.error('Error deleting routine:', err);
      showStatus('error', err.response?.data?.detail || 'Could not delete routine');
    }
  };

  // Delete event
  const handleDeleteEvent = async (idOrItem) => {
    if (mode !== 'caregiver' && (typeof idOrItem === 'object' ? (idOrItem.created_by || 'caregiver') : 'caregiver') === 'caregiver') {
      showStatus('error', 'Only a caregiver can delete caregiver-created calendar items.');
      return;
    }
    const eventId = extractNumericId(idOrItem);
    if (!eventId) {
      console.error('handleDeleteEvent: Invalid event ID provided', idOrItem);
      showStatus('error', 'Could not identify calendar event to delete');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this calendar item?')) return;
    try {
      await deleteCalendarEvent(eventId);
      showStatus('success', 'Event removed from calendar');
      loadMonthEvents();
      loadDaySchedule(selectedDateStr);
    } catch (err) {
      console.error('Error deleting event:', err);
      showStatus('error', err.response?.data?.detail || 'Could not delete event');
    }
  };

  // Single date exception: skip routine today
  const handleSkipRoutineToday = async (idOrItem) => {
    const routineId = extractNumericId(idOrItem);
    if (!routineId) {
      console.error('handleSkipRoutineToday: Invalid routine ID provided', idOrItem);
      showStatus('error', 'Could not identify routine to skip');
      return;
    }
    try {
      await createRoutineException(routineId, selectedDateStr, {
        action: 'skip',
        reason: 'Skipped for this date',
      });
      showStatus('success', `Routine skipped for ${selectedDateStr}`);
      loadDaySchedule(selectedDateStr);
    } catch (err) {
      console.error('Error skipping routine:', err);
      showStatus('error', err.response?.data?.detail || 'Could not skip routine');
    }
  };

  // Single date exception: restore skipped routine
  const handleRestoreRoutineToday = async (idOrItem) => {
    const routineId = extractNumericId(idOrItem);
    if (!routineId) {
      console.error('handleRestoreRoutineToday: Invalid routine ID provided', idOrItem);
      showStatus('error', 'Could not identify routine to restore');
      return;
    }
    try {
      await deleteRoutineException(routineId, selectedDateStr);
      showStatus('success', `Routine restored for ${selectedDateStr}`);
      loadDaySchedule(selectedDateStr);
    } catch (err) {
      console.error('Error restoring routine:', err);
      showStatus('error', err.response?.data?.detail || 'Could not restore routine');
    }
  };

  const todayIso = formatIsoDate(new Date());

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Status toast message */}
      {statusMessage && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between text-sm font-bold shadow-md transition-all ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : 'bg-rose-50 text-rose-800 border border-rose-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600" />
            )}
            <span>{statusMessage.text}</span>
          </div>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header & Controls Bar */}
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold mb-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#89BE88]" />
            <span>Schedule & Routine Center</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#37384F] tracking-tight">
            {patientName}'s Routines & Calendar
          </h2>
          <p className="text-xs text-[#9AA5B5] mt-0.5">
            Daily routines, visits, appointments, and reassuring schedule reminders.
          </p>
        </div>

        {/* View Switcher Tabs */}
        <div className="flex flex-wrap items-center gap-1 bg-[#F7F7F5] p-1 rounded-2xl border border-[#EAEAEC] self-start lg:self-center">
          <button
            onClick={() => setActiveView('month')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'month'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#37384F] hover:bg-white'
            }`}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Month</span>
          </button>
          <button
            onClick={() => setActiveView('week')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'week'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#37384F] hover:bg-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Week</span>
          </button>
          <button
            onClick={() => setActiveView('day')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'day'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#37384F] hover:bg-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Day Agenda</span>
          </button>
          <button
            onClick={() => setActiveView('agenda')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'agenda'
                ? 'bg-[#89BE88] text-white shadow-xs'
                : 'text-[#37384F] hover:bg-white'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>Upcoming</span>
          </button>
          <button
            onClick={() => setActiveView('routines')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              activeView === 'routines'
                ? 'bg-[#37384F] text-white shadow-xs'
                : 'text-[#37384F] hover:bg-white'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            <span>Daily Routines ({routines.length})</span>
          </button>
        </div>

        {/* Calendar actions are available from the patient dashboard as well. */}
        <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                setEditingItem(null);
                setIsEventModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#89BE88] hover:bg-[#7FAF7E] text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Event</span>
            </button>

            <button
              onClick={() => {
                setEditingItem(null);
                setIsRoutineModalOpen(true);
              }}
              className="px-3.5 py-2 rounded-xl bg-[#37384F] hover:bg-[#28293B] text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>Add Routine</span>
            </button>

            <button
              onClick={() => setIsNoteModalOpen(true)}
              className="px-3 py-2 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC] text-[#37384F] hover:bg-white font-bold text-xs shadow-xs transition flex items-center gap-1.5"
              title="Add a date note"
            >
              <FileText className="w-3.5 h-3.5 text-[#9AA5B5]" />
              <span className="hidden sm:inline">Add Note</span>
            </button>
        </div>
      </div>

      {/* Date Navigation & Title Bar (For Month, Week, Day views) */}
      {activeView !== 'routines' && (
        <div className="bg-white rounded-2xl p-4 sm:px-6 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={handleToday}
              className="px-3.5 py-1.5 rounded-xl bg-[#F7F7F5] border border-[#EAEAEC] text-[#37384F] font-bold text-xs hover:bg-white transition"
            >
              Today
            </button>
            <div className="flex items-center border border-[#EAEAEC] rounded-xl overflow-hidden bg-white shadow-xs">
              <button
                onClick={handlePrev}
                className="p-2 hover:bg-slate-50 text-slate-600 transition"
                title="Previous"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={handleNext}
                className="p-2 hover:bg-slate-50 text-slate-600 transition border-l border-slate-200"
                title="Next"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-800 font-serif-warm ml-2">
              {activeView === 'month' &&
                currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              {activeView === 'week' &&
                `Week of ${weekDays[0].date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })} - ${weekDays[6].date.toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}`}
              {activeView === 'day' &&
                formatFriendlyDate(new Date(selectedDateStr + 'T12:00:00'))}
              {activeView === 'agenda' && 'Upcoming Agenda'}
            </h2>
          </div>

          {/* Quick Info & Notifications status */}
          <div className="flex items-center gap-3 text-xs text-slate-500">
            {notifPermission === 'granted' ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                <Bell className="w-3.5 h-3.5 text-emerald-600" />
                <span>Browser Reminders Active</span>
              </span>
            ) : (
              <button
                onClick={handleRequestNotificationPermission}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 font-semibold border border-amber-200 hover:bg-amber-100 transition"
                title={notifPermission === 'denied' ? 'Notifications are blocked in browser settings' : 'Click to enable desktop reminders'}
              >
                <BellOff className="w-3.5 h-3.5 text-amber-600" />
                <span>{notifPermission === 'denied' ? 'Notifications Blocked' : 'Enable Desktop Reminders'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* VIEW 1: MONTH VIEW */}
      {activeView === 'month' && (
        <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200/80 shadow-sm space-y-3">
          {/* Day of Week Header */}
          <div className="grid grid-cols-7 gap-0.5 sm:gap-2 text-center text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider py-2 border-b border-slate-100">
            <span className="text-rose-500">Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          {/* 6x7 Month Grid */}
          <div className="grid grid-cols-7 gap-0.5 sm:gap-2">
            {monthCalendarDays.map((dayItem, idx) => {
              const isToday = dayItem.dateStr === todayIso;
              const isSelected = dayItem.dateStr === selectedDateStr;

              // Filter events on this day
              const dayEvs = monthEvents.filter((e) => e.event_date === dayItem.dateStr);
              const dayMood = monthMoodCheckIns.find((checkIn) => checkIn.date_str === dayItem.dateStr);
              const moodOption = dayMood ? getMoodOption(dayMood.mood) : null;

              return (
                <div
                  key={idx}
                  onClick={() => {
                    setSelectedDateStr(dayItem.dateStr);
                    if (window.matchMedia('(max-width: 639px)').matches) setActiveView('day');
                  }}
                  onDoubleClick={() => {
                    setSelectedDateStr(dayItem.dateStr);
                    setActiveView('day');
                  }}
                  className={`min-h-[54px] sm:min-h-[110px] p-1 sm:p-2 rounded-lg sm:rounded-2xl border transition-all cursor-pointer flex flex-col justify-between ${
                    isSelected
                      ? 'ring-2 ring-amber-500 bg-amber-50/40 border-amber-300'
                      : isToday
                      ? 'bg-rose-50/50 border-rose-300'
                      : dayItem.isCurrentMonth
                      ? 'bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50/60'
                      : 'bg-slate-50/40 border-transparent text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span
                        className={`text-[10px] sm:text-sm font-bold w-5 h-5 sm:w-6 sm:h-6 flex items-center justify-center rounded-full ${
                          isToday
                            ? 'bg-rose-500 text-white font-extrabold shadow-xs'
                            : isSelected
                            ? 'bg-amber-600 text-white'
                            : dayItem.isCurrentMonth
                            ? 'text-slate-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {dayItem.date.getDate()}
                      </span>
                      {moodOption && (
                        <span className="text-[10px] sm:text-base leading-none" role="img" aria-label={`Mood check-in: ${moodOption.label}`} title={`Mood check-in: ${moodOption.label}`}>
                          {moodOption.emoji}
                        </span>
                      )}
                    </div>

                    {/* Routine indicator for daily schedule */}
                    {dayItem.isCurrentMonth && routines.length > 0 && (
                      <span
                        className="text-[8px] sm:text-[10px] font-semibold text-amber-700 bg-amber-100/70 px-0.5 sm:px-1.5 py-0.5 rounded-md"
                        title={`${routines.length} daily routines`}
                      >
                        {routines.length} R
                      </span>
                    )}
                  </div>

                  {/* Event Badges list */}
                  <div className="hidden sm:block space-y-1 mt-1 overflow-hidden">
                    {dayEvs.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`text-[10px] sm:text-xs font-semibold px-1.5 py-0.5 rounded truncate ${
                          ev.is_note
                            ? 'bg-slate-100 text-slate-700'
                            : CATEGORY_COLORS[ev.category] || 'bg-rose-100 text-rose-800'
                        }`}
                        title={`${ev.start_time || ''} ${ev.title}`}
                      >
                        {ev.start_time ? `${ev.start_time} ` : ''}
                        {ev.title}
                      </div>
                    ))}
                    {dayEvs.length > 2 && (
                      <span className="text-[10px] font-bold text-slate-500 pl-1 block">
                        +{dayEvs.length - 2} more
                      </span>
                    )}
                  </div>

                  {dayEvs.length > 0 && (
                    <span className="sm:hidden text-[9px] text-center font-semibold text-[#4A7B49]">
                      {dayEvs.length} {dayEvs.length === 1 ? 'item' : 'items'}
                    </span>
                  )}

                  {/* Bottom selection hint */}
                  {isSelected && (
                    <div className="mt-1 hidden sm:flex justify-end">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveView('day');
                        }}
                        className="text-[10px] font-bold text-amber-700 underline hover:text-amber-900"
                      >
                        View Day →
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW 2: WEEK VIEW */}
      {activeView === 'week' && (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weekDays.map((wDay) => {
            const isToday = wDay.dateStr === todayIso;
            const isSelected = wDay.dateStr === selectedDateStr;
            const dayEvs = monthEvents.filter((e) => e.event_date === wDay.dateStr);
            const dayMood = monthMoodCheckIns.find((checkIn) => checkIn.date_str === wDay.dateStr);
            const moodOption = dayMood ? getMoodOption(dayMood.mood) : null;

            return (
              <div
                key={wDay.dateStr}
                onClick={() => setSelectedDateStr(wDay.dateStr)}
                className={`bg-white rounded-3xl p-4 border transition flex flex-col justify-between ${
                  isSelected
                    ? 'ring-2 ring-amber-500 border-amber-300 bg-amber-50/20'
                    : isToday
                    ? 'border-rose-300 bg-rose-50/30'
                    : 'border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <div>
                  {/* Column Header */}
                  <div className="border-b border-slate-100 pb-2.5 mb-3 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                        {wDay.date.toLocaleDateString('en-US', { weekday: 'short' })}
                      </span>
                      <span
                        className={`text-lg font-extrabold ${
                          isToday ? 'text-rose-600' : 'text-slate-800'
                        }`}
                      >
                        {wDay.date.toLocaleDateString('en-US', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                    {moodOption && (
                      <span className="text-2xl" role="img" aria-label={`Mood check-in: ${moodOption.label}`} title={`Mood check-in: ${moodOption.label}`}>
                        {moodOption.emoji}
                      </span>
                    )}
                    {isToday && (
                      <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-rose-500 text-white">
                        Today
                      </span>
                    )}
                    </div>
                  </div>

                  {/* Routine Count */}
                  {routines.length > 0 && (
                    <div className="mb-2.5 p-2 rounded-xl bg-amber-50/80 border border-amber-200/60 text-xs text-amber-900 flex items-center justify-between">
                      <span className="flex items-center gap-1 font-semibold">
                        <Repeat className="w-3.5 h-3.5 text-amber-600" />
                        <span>Daily Routine</span>
                      </span>
                      <span className="font-bold">{routines.length} items</span>
                    </div>
                  )}

                  {/* Day Events */}
                  <div className="space-y-2">
                    {dayEvs.length > 0 ? (
                      dayEvs.map((ev) => (
                        <div
                          key={ev.id}
                          className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                            ev.is_note
                              ? 'bg-slate-50 border-slate-200 text-slate-800'
                              : 'bg-white border-slate-200 text-slate-800 shadow-xs'
                          }`}
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span className="text-rose-600">
                              {ev.is_all_day ? 'All Day' : ev.start_time || 'Event'}
                            </span>
                            {ev.reminder_enabled && (
                              <Bell className="w-3 h-3 text-amber-500 shrink-0" />
                            )}
                          </div>
                          <p className="font-bold text-slate-900 leading-snug">{ev.title}</p>
                          {(ev.location || (ev.latitude != null && ev.longitude != null)) && (
                            <p className="text-[11px] text-slate-500 flex items-center gap-1">
                              {ev.latitude != null && ev.longitude != null && <button type="button" title="Show event location on the journey map" aria-label={`Show location for ${ev.title} on the map`} onClick={() => onOpenLocation?.(ev.latitude, ev.longitude)} className="rounded p-0.5 text-emerald-700 hover:bg-emerald-50"><MapPin className="w-4 h-4" /></button>}
                              {ev.location && <span>{ev.location}</span>}
                            </p>
                          )}
                        </div>
                      ))
                    ) : (
                      <p className="text-[11px] text-slate-400 italic py-2">
                        No special events scheduled
                      </p>
                    )}
                  </div>
                </div>

                {/* View Details Button */}
                <button
                  onClick={() => {
                    setSelectedDateStr(wDay.dateStr);
                    setActiveView('day');
                  }}
                  className="mt-4 w-full py-1.5 rounded-xl bg-slate-100 hover:bg-amber-100 hover:text-amber-900 text-slate-600 text-xs font-bold transition text-center"
                >
                  View Details
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: DAY VIEW (DETAILED CHRONOLOGICAL AGENDA) */}
      {activeView === 'day' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main 2 Cols: Chronological Schedule Items */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 font-serif-warm">
                    Schedule for {formatFriendlyDate(new Date(selectedDateStr + 'T12:00:00'))}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Merged daily routines and date-specific events in chronological order
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700">
                    {daySchedule.items.length} Activities
                  </span>
                </div>
              </div>

              {/* Items List */}
              <div className="mt-5 space-y-4">
                {isLoading ? (
                  <div className="py-12 text-center text-slate-500">
                    <div className="w-8 h-8 rounded-full border-2 border-rose-500 border-t-transparent animate-spin mx-auto mb-2" />
                    <p className="text-sm font-semibold">Loading schedule...</p>
                  </div>
                ) : daySchedule.items.length > 0 ? (
                  daySchedule.items.map((item, idx) => {
                    const isRoutine = item.item_type === 'recurring_routine' || Boolean(item.is_recurring);
                    const isSkipped = Boolean(item.is_skipped);

                    return (
                      <div
                        key={item.id || idx}
                        className={`p-5 rounded-2xl border transition-all ${
                          isSkipped
                            ? 'bg-slate-50/70 border-slate-200 opacity-60'
                            : item.has_conflict
                            ? 'bg-amber-50/40 border-amber-300 ring-1 ring-amber-300'
                            : isRoutine
                            ? 'bg-amber-50/20 border-amber-200/80'
                            : 'bg-white border-slate-200 shadow-xs'
                        }`}
                      >
                        {/* Conflict Banner if overlap */}
                        {item.has_conflict && !isSkipped && (
                          <div className="mb-3 px-3.5 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold flex items-center gap-2 border border-amber-300">
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              Time Conflict: Overlaps with {item.conflict_with?.join(', ')}
                            </span>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              {/* Source Badge */}
                              {isRoutine ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                                  <Repeat className="w-3 h-3 text-amber-700" />
                                  <span>Daily Routine</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-900 text-xs font-bold">
                                  <CalendarIcon className="w-3 h-3 text-rose-700" />
                                  <span>Date Event</span>
                                </span>
                              )}

                              {/* Category Badge */}
                              {item.category && (
                                <span
                                  className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                                    CATEGORY_COLORS[item.category] || 'bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  {item.category}
                                </span>
                              )}

                              {/* Reminder Badge */}
                              {item.reminder_enabled && (
                                <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-semibold">
                                  <Bell className="w-3.5 h-3.5 text-amber-500" />
                                  <span>
                                    {item.reminder_minutes_before > 0
                                      ? `${item.reminder_minutes_before}m before`
                                      : 'At time'}
                                  </span>
                                </span>
                              )}

                              {/* Skipped Badge */}
                              {isSkipped && (
                                <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-600">
                                  Skipped Today
                                </span>
                              )}
                            </div>

                            {/* Scheduled Time & Title */}
                            <div className="pt-1">
                              <span className="text-xs font-bold tracking-wide uppercase text-rose-600 block">
                                {item.time_str || (item.is_all_day ? 'All Day' : 'Unscheduled')}
                                {item.duration_minutes ? ` (${item.duration_minutes} min)` : ''}
                              </span>
                              <h4
                                className={`text-lg font-bold ${
                                  isSkipped ? 'line-through text-slate-400' : 'text-slate-900'
                                }`}
                              >
                                {item.title}
                              </h4>
                            </div>

                            {/* Description / Notes */}
                            {item.description && (
                              <p className="text-xs sm:text-sm text-slate-600 pt-0.5">
                                {item.description}
                              </p>
                            )}

                            {/* Linked Person or Location */}
                            {(item.location || item.linked_person_name || (item.latitude != null && item.longitude != null)) && (
                              <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-500">
                                {(item.location || (item.latitude != null && item.longitude != null)) && <span className="flex items-center gap-1">{item.latitude != null && item.longitude != null && <button type="button" title="Show event location on the journey map" aria-label={`Show location for ${item.title} on the map`} onClick={() => onOpenLocation?.(item.latitude, item.longitude)} className="rounded p-0.5 text-emerald-700 hover:bg-emerald-50"><MapPin className="w-4 h-4" /></button>}{item.location && <span>{item.location}</span>}</span>}
                                {item.linked_person_name && (
                                  <span className="flex items-center gap-1 font-semibold text-purple-700">
                                    <User className="w-3.5 h-3.5 text-purple-500" />
                                    <span>With {item.linked_person_name}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Action Buttons - Caregiver Only */}
                          {mode === 'caregiver' && (
                            <div className="flex items-center gap-2 self-end sm:self-center">
                              {isRoutine ? (
                                isSkipped ? (
                                  <button
                                    onClick={() => handleRestoreRoutineToday(item)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition"
                                    title="Restore routine for today"
                                  >
                                    Restore Today
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => handleSkipRoutineToday(item)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-rose-100 hover:text-rose-800 text-slate-600 text-xs font-bold transition"
                                    title="Skip this activity on this specific date only"
                                  >
                                    Skip Today
                                  </button>
                                )
                              ) : (
                                <>
                                  <button
                                    onClick={() => {
                                      setEditingItem(item);
                                      setIsEventModalOpen(true);
                                    }}
                                    className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                                    title="Edit Event"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteEvent(item)}
                                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                                    title="Delete Event"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-12 text-center text-slate-500 space-y-2">
                    <Clock className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="font-bold text-slate-700 text-base">
                      No routines or events scheduled for this day
                    </p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Recurring daily routines will appear automatically once created, or you can
                      add a one-time event for this specific date.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right 1 Col: Date Notes & Quick Actions */}
          <div className="space-y-6">
            {/* Notes Section for Selected Date */}
            <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-amber-600" />
                  <h4 className="text-base font-extrabold text-slate-900">
                    Day Notes ({daySchedule.notes?.length || 0})
                  </h4>
                </div>
                <button
                  onClick={() => setIsNoteModalOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 font-bold text-xs transition flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Note</span>
                </button>
              </div>

              {daySchedule.notes && daySchedule.notes.length > 0 ? (
                <div className="space-y-3">
                  {daySchedule.notes.map((note) => (
                    <div
                      key={note.id}
                      className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/70 text-slate-800 space-y-1 relative group"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-slate-900">{note.title}</span>
                        {mode === 'caregiver' && (
                          <button
                            onClick={() => handleDeleteEvent(note)}
                            className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-rose-600 transition"
                            title="Delete Note"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 whitespace-pre-wrap">{note.description}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-center text-xs text-slate-400">
                  No notes for this date. E.g. "Bring previous medical reports" or "Sarah will bring
                  groceries."
                </div>
              )}
            </div>

            {/* Reassurance & LLM Ask Helper Card */}
            <div className="bg-gradient-to-br from-indigo-50/70 via-purple-50/50 to-rose-50/50 rounded-3xl p-6 border border-indigo-100 shadow-sm space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-indigo-500 text-white flex items-center justify-center font-bold">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h4 className="font-extrabold text-slate-900 text-sm">Ask Memento Schedule Aid</h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                You can ask the Ask Memento AI questions about this date's schedule, such as:
              </p>
              <div className="space-y-1.5 text-xs text-indigo-900 font-semibold">
                <div className="p-2 rounded-xl bg-white/80 border border-indigo-100">
                  "What is my routine today?"
                </div>
                <div className="p-2 rounded-xl bg-white/80 border border-indigo-100">
                  "What appointments do I have tomorrow?"
                </div>
                <div className="p-2 rounded-xl bg-white/80 border border-indigo-100">
                  "When is Sarah visiting?"
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW 4: UPCOMING AGENDA VIEW */}
      {activeView === 'agenda' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-5">
          {/* Filter & Search Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={agendaSearch}
                onChange={(e) => setAgendaSearch(e.target.value)}
                placeholder="Search events, notes, locations..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto">
              <span className="text-xs font-bold text-slate-400">Category:</span>
              <select
                value={agendaCategory}
                onChange={(e) => setAgendaCategory(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Agenda items list */}
          <div className="space-y-3">
            {agendaItems.length > 0 ? (
              agendaItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    setSelectedDateStr(item.date);
                    setActiveView('day');
                  }}
                  className="p-4 rounded-2xl border border-slate-200/80 hover:border-amber-300 hover:bg-amber-50/20 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-4">
                    <div className="text-center w-16 shrink-0 bg-slate-50 p-2 rounded-xl border border-slate-100">
                      <span className="text-[10px] font-bold text-slate-400 uppercase block">
                        {new Date(item.date + 'T12:00:00').toLocaleDateString('en-US', {
                          month: 'short',
                        })}
                      </span>
                      <span className="text-xl font-extrabold text-slate-800 block">
                        {new Date(item.date + 'T12:00:00').getDate()}
                      </span>
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-rose-600">{item.time}</span>
                        {item.category && (
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              CATEGORY_COLORS[item.category] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {item.category}
                          </span>
                        )}
                        {item.has_reminder && <Bell className="w-3.5 h-3.5 text-amber-500" />}
                      </div>
                      <h4 className="text-base font-bold text-slate-900 mt-0.5">{item.title}</h4>
                      {item.description && (
                        <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {item.description}
                        </p>
                      )}
                      {item.latitude != null && item.longitude != null && (
                        <button type="button" title="Show event location on the journey map" aria-label={`Show location for ${item.title} on the map`} onClick={(e) => { e.stopPropagation(); onOpenLocation?.(item.latitude, item.longitude); }} className="mt-1 inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                          <MapPin className="h-4 w-4" /> Open location
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-amber-700 hover:underline">
                      View Day →
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-slate-400 space-y-1">
                <CalendarIcon className="w-8 h-8 mx-auto text-slate-300" />
                <p className="font-semibold text-slate-600">No upcoming events found</p>
                <p className="text-xs">
                  {agendaSearch ? 'Try clearing your search query.' : 'Add events to see them here.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* VIEW 5: RECURRING DAILY ROUTINES MANAGER */}
      {activeView === 'routines' && (
        <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-xl font-extrabold text-slate-900 font-serif-warm">
                Recurring Daily Routine Manager
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                These recurring activities automatically repeat every day for {patientName}. You can
                reorder, edit, enable or disable them.
              </p>
            </div>
            <button
              onClick={() => {
                setEditingItem(null);
                setIsRoutineModalOpen(true);
              }}
              className="px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-md transition flex items-center gap-2 self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              <span>Add Daily Routine</span>
            </button>
          </div>

          {/* Routine List Table / Cards */}
          <div className="space-y-3">
            {routines.length > 0 ? (
              routines.map((routine, idx) => (
                <div
                  key={routine.id}
                  className={`p-4 sm:p-5 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    routine.is_enabled
                      ? 'bg-white border-slate-200 shadow-xs'
                      : 'bg-slate-50/70 border-slate-200 text-slate-400 opacity-60'
                  }`}
                >
                  <div className="flex items-start sm:items-center gap-3">
                    {/* Reorder Up/Down arrows */}
                    <div className="flex flex-col gap-1 shrink-0">
                      <button
                        onClick={() => handleMoveRoutine(idx, 'up')}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-slate-100 disabled:opacity-20 text-slate-500"
                        title="Move Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleMoveRoutine(idx, 'down')}
                        disabled={idx === routines.length - 1}
                        className="p-1 rounded hover:bg-slate-100 disabled:opacity-20 text-slate-500"
                        title="Move Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-0.5 rounded">
                          {routine.time_str}
                        </span>
                        {routine.duration_minutes && (
                          <span className="text-xs text-slate-500">
                            ({routine.duration_minutes} min)
                          </span>
                        )}
                        {routine.category && (
                          <span
                            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                              CATEGORY_COLORS[routine.category] || 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {routine.category}
                          </span>
                        )}
                        {routine.reminder_enabled && (
                          <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-semibold">
                            <Bell className="w-3 h-3 text-amber-500" />
                            <span>
                              {routine.reminder_minutes_before > 0
                                ? `${routine.reminder_minutes_before}m before`
                                : 'At time'}
                            </span>
                          </span>
                        )}
                      </div>

                      <h4
                        className={`text-base font-bold mt-1 ${
                          routine.is_enabled ? 'text-slate-900' : 'text-slate-500 line-through'
                        }`}
                      >
                        {routine.title}
                      </h4>
                      {routine.description && (
                        <p className="text-xs text-slate-500 mt-0.5">{routine.description}</p>
                      )}
                    </div>
                  </div>

                  {/* Routine actions remain available while viewing the patient calendar. */}
                  <div className="flex items-center gap-3 self-end sm:self-center">
                      <button
                        onClick={() => handleToggleRoutineEnabled(routine.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                          routine.is_enabled
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                        }`}
                      >
                        {routine.is_enabled ? 'Active' : 'Disabled'}
                      </button>

                      <button
                        onClick={() => {
                          setEditingItem(routine);
                          setIsRoutineModalOpen(true);
                        }}
                        className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition"
                        title="Edit Routine"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleDeleteRoutine(routine)}
                        disabled={mode !== 'caregiver' && (routine.created_by || 'caregiver') === 'caregiver'}
                        hidden={mode !== 'caregiver' && (routine.created_by || 'caregiver') === 'caregiver'}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Delete Routine"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-slate-500 space-y-2">
                <Repeat className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700 text-base">No recurring daily routines yet</p>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Add comforting daily landmarks (e.g., Breakfast, Walk in the garden, Afternoon
                  tea, Bedtime) to establish a calm, predictable rhythm.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: ADD / EDIT CALENDAR EVENT */}
      {isEventModalOpen && (
        <EventModal
          isOpen={isEventModalOpen}
          onClose={() => {
            setIsEventModalOpen(false);
            setEditingItem(null);
          }}
          defaultDate={selectedDateStr}
          eventItem={editingItem}
          people={people}
          mode={mode}
          onSaved={() => {
            setIsEventModalOpen(false);
            setEditingItem(null);
            showStatus('success', 'Calendar event saved successfully');
            loadMonthEvents();
            loadDaySchedule(selectedDateStr);
          }}
        />
      )}

      {/* MODAL 2: ADD / EDIT DAILY ROUTINE */}
      {isRoutineModalOpen && (
        <RoutineModal
          isOpen={isRoutineModalOpen}
          onClose={() => {
            setIsRoutineModalOpen(false);
            setEditingItem(null);
          }}
          routineItem={editingItem}
          mode={mode}
          onSaved={() => {
            setIsRoutineModalOpen(false);
            setEditingItem(null);
            showStatus('success', 'Daily routine saved successfully');
            loadRoutines();
            loadDaySchedule(selectedDateStr);
          }}
        />
      )}

      {/* MODAL 3: ADD DATE NOTE */}
      {isNoteModalOpen && (
        <NoteModal
          isOpen={isNoteModalOpen}
          onClose={() => setIsNoteModalOpen(false)}
          defaultDate={selectedDateStr}
          mode={mode}
          onSaved={() => {
            setIsNoteModalOpen(false);
            showStatus('success', 'Note added for ' + selectedDateStr);
            loadMonthEvents();
            loadDaySchedule(selectedDateStr);
          }}
        />
      )}
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENT: EVENT MODAL (Create / Edit Date-Specific Event)
// -------------------------------------------------------------
function EventModal({ isOpen, onClose, defaultDate, eventItem, people = [], onSaved, mode = 'caregiver' }) {
  const [title, setTitle] = useState(eventItem?.title || '');
  const [eventDate, setEventDate] = useState(eventItem?.event_date || defaultDate || formatIsoDate(new Date()));
  const [startTime, setStartTime] = useState(eventItem?.start_time || '10:00 AM');
  const [endTime, setEndTime] = useState(eventItem?.end_time || '');
  const [durationMinutes, setDurationMinutes] = useState(eventItem?.duration_minutes || 60);
  const [isAllDay, setIsAllDay] = useState(eventItem?.is_all_day || false);
  const [isAnnual, setIsAnnual] = useState(eventItem?.is_annual || false);
  const [category, setCategory] = useState(eventItem?.category || 'Appointments');
  const [description, setDescription] = useState(eventItem?.description || '');
  const [location, setLocation] = useState(eventItem?.location || '');
  const [latitude, setLatitude] = useState(eventItem?.latitude ?? null);
  const [longitude, setLongitude] = useState(eventItem?.longitude ?? null);
  const [linkedPersonId, setLinkedPersonId] = useState(eventItem?.linked_person_id || '');
  const [reminderEnabled, setReminderEnabled] = useState(eventItem?.reminder_enabled ?? true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(
    eventItem?.reminder_minutes_before ?? 15
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    if (!title.trim()) {
      setErrorMsg('Please enter a title for this event.');
      return;
    }
    if (!eventDate) {
      setErrorMsg('Please choose a date.');
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        title: title.trim(),
        event_date: eventDate,
        start_time: isAllDay ? null : startTime,
        end_time: isAllDay ? null : endTime || null,
        duration_minutes: isAllDay ? null : Number(durationMinutes) || null,
        is_all_day: isAllDay,
        is_annual: isAnnual,
        category,
        description: description.trim() || null,
        location: location.trim() || null,
        latitude,
        longitude,
        linked_person_id: linkedPersonId ? Number(linkedPersonId) : null,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderEnabled ? Number(reminderMinutesBefore) : 0,
        is_note: false,
        created_by: eventItem?.created_by || mode,
      };

      const eventId = extractNumericId(eventItem);
      if (eventId) {
        await updateCalendarEvent(eventId, payload);
      } else {
        await createCalendarEvent(payload);
      }
      onSaved();
    } catch (err) {
      console.error('Error saving event:', err);
      setErrorMsg(err.response?.data?.detail || 'Failed to save event. Check date and time format.');
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-amber-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900 font-serif-warm">
              {eventItem ? 'Edit Calendar Event' : 'Add Calendar Event'}
            </h3>
            <p className="text-xs text-slate-500">
              Create a date-specific appointment, visit, or activity
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Event Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="allDayCheck"
              checked={isAllDay}
              onChange={(e) => setIsAllDay(e.target.checked)}
              className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500"
            />
            <label htmlFor="allDayCheck" className="text-sm font-semibold text-slate-700">
              All-Day Event (No specific time)
            </label>
          </div>

          {!isAllDay && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Start Time
                </label>
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  min="5"
                  step="5"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Location / Room
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
            <CoordinatePicker latitude={latitude} longitude={longitude} onChange={(lat, lng) => {
              const previousCoordinates = latitude != null && longitude != null
                ? `${Number(latitude).toFixed(6)}, ${Number(longitude).toFixed(6)}`
                : '';
              setLatitude(lat);
              setLongitude(lng);
              setLocation((current) => {
                if (lat == null || lng == null) return current === previousCoordinates ? '' : current;
                return `${Number(lat).toFixed(6)}, ${Number(lng).toFixed(6)}`;
              });
            }} />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Linked Loved One / Companion
            </label>
            <select
              value={linkedPersonId}
              onChange={(e) => setLinkedPersonId(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
            >
              <option value="">None / Not linked</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.relationship ? `(${p.relationship})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Description or Notes
            </label>
            <textarea
              rows="2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          {/* Reminder settings */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                  Notification Reminder
                </span>
              </div>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
              />
            </div>

            {reminderEnabled && (
              <div>
                <label className="block text-xs font-semibold text-amber-900 mb-1">
                  Remind me when?
                </label>
                <select
                  value={reminderMinutesBefore}
                  onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-amber-300 text-xs font-semibold text-slate-800 bg-white"
                >
                  <option value={0}>At scheduled time</option>
                  <option value={10}>10 minutes before</option>
                  <option value={15}>15 minutes before</option>
                  <option value={30}>30 minutes before</option>
                  <option value={60}>1 hour before</option>
                  <option value={120}>2 hours before</option>
                  <option value={1440}>1 day before</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold text-sm shadow-md transition disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{isSubmitting ? 'Saving...' : 'Save Event'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -----------------------------------------------------------------
// SUB-COMPONENT: ROUTINE MODAL (Create / Edit Recurring Daily Item)
// -----------------------------------------------------------------
function RoutineModal({ isOpen, onClose, routineItem, onSaved, mode = 'caregiver' }) {
  const [title, setTitle] = useState(routineItem?.title || '');
  const [timeStr, setTimeStr] = useState(routineItem?.time_str || '08:00 AM');
  const [durationMinutes, setDurationMinutes] = useState(routineItem?.duration_minutes || 30);
  const [category, setCategory] = useState(routineItem?.category || 'Meals');
  const [description, setDescription] = useState(routineItem?.description || '');
  const [isEnabled, setIsEnabled] = useState(routineItem?.is_enabled ?? true);
  const [reminderEnabled, setReminderEnabled] = useState(routineItem?.reminder_enabled ?? true);
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(
    routineItem?.reminder_minutes_before ?? 10
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    if (!title.trim()) {
      setErrorMsg('Please enter a routine title.');
      return;
    }
    if (!timeStr.trim()) {
      setErrorMsg('Please enter a scheduled time (e.g. 8:00 AM).');
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        title: title.trim(),
        time_str: timeStr.trim(),
        duration_minutes: Number(durationMinutes) || null,
        category,
        description: description.trim() || null,
        is_enabled: isEnabled,
        reminder_enabled: reminderEnabled,
        reminder_minutes_before: reminderEnabled ? Number(reminderMinutesBefore) : 0,
        created_by: routineItem?.created_by || mode,
      };

      const routineId = extractNumericId(routineItem);
      if (routineId) {
        await updateCalendarRoutine(routineId, payload);
      } else {
        await createCalendarRoutine(payload);
      }
      onSaved();
    } catch (err) {
      console.error('Error saving routine:', err);
      setErrorMsg(err.response?.data?.detail || 'Failed to save daily routine.');
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-amber-100 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-xl font-extrabold text-slate-900 font-serif-warm">
              {routineItem ? 'Edit Recurring Routine' : 'Add Recurring Routine'}
            </h3>
            <p className="text-xs text-slate-500">
              This activity will repeat every day as part of the daily rhythm
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Routine Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Scheduled Time *
              </label>
              <input
                type="text"
                required
                value={timeStr}
                onChange={(e) => setTimeStr(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Duration (Minutes)
              </label>
              <input
                type="number"
                min="5"
                step="5"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Gentle Description / Instructions
            </label>
            <textarea
              rows="2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Reminder settings */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-bold text-amber-950 uppercase tracking-wider">
                  Daily Reminder Alert
                </span>
              </div>
              <input
                type="checkbox"
                checked={reminderEnabled}
                onChange={(e) => setReminderEnabled(e.target.checked)}
                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
              />
            </div>

            {reminderEnabled && (
              <div>
                <label className="block text-xs font-semibold text-amber-900 mb-1">
                  Remind me when?
                </label>
                <select
                  value={reminderMinutesBefore}
                  onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-xl border border-amber-300 text-xs font-semibold text-slate-800 bg-white"
                >
                  <option value={0}>At scheduled time</option>
                  <option value={5}>5 minutes before</option>
                  <option value={10}>10 minutes before</option>
                  <option value={15}>15 minutes before</option>
                  <option value={30}>30 minutes before</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-3 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm shadow-md transition disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{isSubmitting ? 'Saving...' : 'Save Routine'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// SUB-COMPONENT: NOTE MODAL (Add Date Note)
// -------------------------------------------------------------
function NoteModal({ isOpen, onClose, defaultDate, onSaved, mode = 'caregiver' }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [noteDate, setNoteDate] = useState(defaultDate || formatIsoDate(new Date()));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    if (!title.trim() && !content.trim()) {
      setErrorMsg('Please enter a note summary or details.');
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const payload = {
        title: title.trim() || 'Day Note',
        description: content.trim(),
        event_date: noteDate,
        is_note: true,
        is_all_day: true,
        category: 'note',
        created_by: mode,
      };
      await createCalendarEvent(payload);
      onSaved();
    } catch (err) {
      console.error('Error saving note:', err);
      setErrorMsg('Failed to save note.');
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-amber-100">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-600" />
            <h3 className="text-lg font-extrabold text-slate-900 font-serif-warm">
              Add Day Note
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Date *
            </label>
            <input
              type="date"
              required
              value={noteDate}
              onChange={(e) => setNoteDate(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Note Summary *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
              Details or Instructions
            </label>
            <textarea
              rows="3"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-md transition disabled:opacity-50"
            >
              <span className="inline-flex items-center gap-2">{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}{isSubmitting ? 'Saving...' : 'Save Note'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
