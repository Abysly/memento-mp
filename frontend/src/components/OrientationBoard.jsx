import React, { useEffect, useState } from 'react';
import {
  Sun,
  Moon,
  CloudSun,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  Volume2,
  Sparkles,
  Phone,
  ArrowRight,
  Heart,
  Users,
  BookOpen,
  MapPin,
  ChevronRight,
  MoreVertical,
  FileText,
} from 'lucide-react';
import { toggleRoutine, formatImageUrl, getMergedSchedule } from '../services/api';
import { speakText, stopSpeech } from '../utils/speech';
import MedicationTracker from './MedicationTracker';
import DailyMoodCheckIn from './DailyMoodCheckIn';

function parseScheduleMinutes(value) {
  if (!value) return null;
  const match = String(value).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2] || 0);
  const meridiem = match[3]?.toUpperCase();
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (meridiem === 'PM' ? 12 : 0);
  } else if (hours > 23) return null;
  return hours * 60 + minutes;
}

export default function OrientationBoard({
  orientation,
  setOrientation,
  people = [],
  memories = [],
  onNavigateTab,
  onOpenGrounding,
  voiceEnabled,
}) {
  const [isReadingNote, setIsReadingNote] = useState(false);
  const [todayNotes, setTodayNotes] = useState([]);
  const [todaySchedule, setTodaySchedule] = useState({ items: [], notes: [] });
  const [currentTime, setCurrentTime] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const scheduleDate = `${currentTime.getFullYear()}-${String(currentTime.getMonth() + 1).padStart(2, '0')}-${String(currentTime.getDate()).padStart(2, '0')}`;

  useEffect(() => {
    let active = true;
    getMergedSchedule(scheduleDate)
      .then((schedule) => {
        if (active) {
          setTodaySchedule(schedule || { items: [], notes: [] });
          setTodayNotes(schedule?.notes || []);
        }
      })
      .catch((err) => console.error('Could not load today\'s calendar notes:', err));
    return () => { active = false; };
  }, [orientation?.id, scheduleDate]);

  const handleToggle = async (routineId) => {
    try {
      const res = await toggleRoutine(routineId);
      setOrientation((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          routines: prev.routines.map((r) =>
            r.id === routineId ? { ...r, completed: res.completed } : r
          ),
        };
      });
    } catch (err) {
      console.error('Error toggling routine:', err);
    }
  };

  const handleReadNote = () => {
    if (!orientation?.caregiver_note) return;
    speakText(
      `Here is your loving note from ${orientation.emergency_contact_name || 'your family'}: ${orientation.caregiver_note}`,
      () => setIsReadingNote(true),
      () => setIsReadingNote(false)
    );
  };

  const routines = orientation?.routines || [];
  const completedRoutines = routines.filter((r) => r.completed).length;
  const totalRoutines = routines.length;
  const routinePercent = totalRoutines > 0 ? Math.round((completedRoutines / totalRoutines) * 100) : 100;

  // Familiar loved ones preview
  const lovedOnesList = people.slice(0, 3);

  // Time of day emblem
  const currentHour = currentTime.getHours();
  const timeOfDay = currentHour < 12 ? 'Morning' : currentHour < 17 ? 'Afternoon' : currentHour < 21 ? 'Evening' : 'Night';
  const scheduleEntries = (todaySchedule.items || []).filter((item) => item.item_type !== 'note').map((item) => ({
    ...item,
    scheduleMinute: parseScheduleMinutes(item.start_time || item.time_str),
  })).filter((item) => item.scheduleMinute != null);
  const routineMomentCount = scheduleEntries.filter((item) => item.is_recurring || item.item_type === 'recurring_routine').length;
  const eventMomentCount = scheduleEntries.length - routineMomentCount;
  const scheduleCounts = [0, 0, 0, 0];
  scheduleEntries.forEach((item) => {
    scheduleCounts[Math.min(3, Math.floor(item.scheduleMinute / 360))] += 1;
  });
  const maxScheduleCount = Math.max(1, ...scheduleCounts);
  const currentMinute = currentHour * 60 + currentTime.getMinutes();
  const currentX = 10 + (currentMinute / 1440) * 180;
  const flowSegment = Math.min(3, Math.floor(currentMinute / 360));
  const currentY = 62 - (scheduleCounts[flowSegment] / maxScheduleCount) * 36;
  const currentTimeLabel = currentTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <div className="space-y-6 animate-fade-in select-none">
      {/* Top Welcome Banner Card */}
      <div className="bg-white rounded-2xl border border-[#EAEAEC] p-6 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-xs font-bold">
            <Calendar className="w-3.5 h-3.5 text-[#6AA869]" />
            <span>Memento Compass • {currentTime.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#37384F] tracking-tight">
            Good {timeOfDay}{orientation?.preferred_name ? `, ${orientation.preferred_name}` : ''}
          </h2>
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#9AA5B5] pt-0.5">
            <span className="flex items-center gap-1.5 font-medium text-[#37384F]">
              <Clock className="w-3.5 h-3.5 text-[#89BE88]" />
              {currentTime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}
            </span>
            {orientation?.home_address && (
              <>
                <span>•</span>
                <span className="flex items-center gap-1.5 font-medium text-[#37384F]">
                  <MapPin className="w-3.5 h-3.5 text-[#89BE88]" />
                  {orientation.home_address}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Caregiver Emergency Quick Link */}
        {orientation?.emergency_contact_phone && (
          <div className="flex items-center gap-3 bg-[#F7F7F5] border border-[#EAEAEC] rounded-2xl p-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#89BE88] text-white flex items-center justify-center">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#9AA5B5] block">
                Caregiver Contact
              </span>
              <a
                href={`tel:${orientation.emergency_contact_phone}`}
                className="text-xs font-bold text-[#37384F] hover:text-[#89BE88] transition"
              >
                {orientation.emergency_contact_name || 'Caregiver'}: {orientation.emergency_contact_phone}
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Top 3 Metric Cards (Exact visual language from reference screenshot) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Metric Card 1: Circular Progress Ring Gauge */}
        <div className="bg-white rounded-2xl border border-[#EAEAEC] p-5 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col items-center justify-between min-h-[210px]">
          <div className="w-full flex items-center justify-between text-xs font-bold text-[#37384F]">
            <span>Routine Progress</span>
            <span className="text-[#89BE88]">{routinePercent}%</span>
          </div>

          {/* Donut Chart Ring */}
          <div className="relative w-28 h-28 flex items-center justify-center my-2">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="#EAEAEC"
                strokeWidth="7"
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="#89BE88"
                strokeWidth="7"
                strokeDasharray="251.2"
                strokeDashoffset={251.2 - (251.2 * routinePercent) / 100}
                strokeLinecap="round"
                className="transition-all duration-700 ease-out"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-xl font-black text-[#37384F] tracking-tight">
                {totalRoutines > 0 ? `${completedRoutines}/${totalRoutines}` : 'All Done'}
              </span>
              <span className="text-[10px] text-[#9AA5B5] font-semibold">Activities</span>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 text-xs">
            <div className="flex items-center gap-1.5 text-[#37384F] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#89BE88]" />
              <span>Done {routinePercent}%</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#9AA5B5] font-medium">
              <span className="w-2 h-2 rounded-full bg-[#EAEAEC]" />
              <span>Pending {100 - routinePercent}%</span>
            </div>
          </div>
        </div>

        {/* Metric Card 2: Stat Cards (Loved Ones & Memories in Vault) */}
        <div className="bg-white rounded-2xl border border-[#EAEAEC] p-5 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col justify-between min-h-[210px]">
          {/* Stat Item 1: Loved Ones */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#9AA5B5]">Familiar Loved Ones</span>
              <span className="px-2 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-[11px] font-bold">
                Familiar Circle
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-[#37384F] tracking-tight">
                {people.length || 0}
              </span>
              <span className="text-xs text-[#9AA5B5] font-medium">people</span>
            </div>
          </div>

          <div className="h-px bg-[#EAEAEC] my-2" />

          {/* Stat Item 2: Preserved Memories */}
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#9AA5B5]">Preserved Memories</span>
              <span className="px-2 py-0.5 rounded-full bg-[#89BE88]/15 text-[#4A7B49] text-[11px] font-bold">
                Vault Safe
              </span>
            </div>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-black text-[#37384F] tracking-tight">
                {memories.length || 0}
              </span>
              <span className="text-xs text-[#9AA5B5] font-medium">stories & photos</span>
            </div>
          </div>
        </div>

        {/* Metric Card 3: Live, schedule-aware daily flow */}
        <div className="bg-white rounded-2xl border border-[#EAEAEC] p-5 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col justify-between min-h-[210px]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#37384F]">Daily Schedule Flow</span>
            <span className="text-[11px] text-[#89BE88] font-bold bg-[#89BE88]/15 px-2 py-0.5 rounded-md">
              {timeOfDay}
            </span>
          </div>

          {/* Scheduled activity by six-hour block with a live current-time marker */}
          <div className="relative w-full h-24 my-2">
            <svg className="w-full h-full overflow-visible" viewBox="0 0 200 80">
              <line x1="10" x2="190" y1="62" y2="62" stroke="#EAEAEC" strokeWidth="1" />
              {scheduleCounts.map((count, index) => {
                const height = (count / maxScheduleCount) * 36;
                return <rect key={`flow-block-${index}`} x={12 + index * 45} y={62 - height} width="41" height={height} rx="3" fill="#89BE88" opacity={count ? 0.75 : 0}><title>{count} scheduled {count === 1 ? 'moment' : 'moments'} in this six-hour block</title></rect>;
              })}
              {scheduleEntries.map((item) => {
                const x = 10 + (item.scheduleMinute / 1440) * 180;
                return <circle key={`${item.item_type || 'note'}-${item.id}`} cx={x} cy="73" r="2.5" fill={item.completed ? '#059669' : '#64748b'}><title>{item.title}</title></circle>;
              })}
              <line x1={currentX} x2={currentX} y1="10" y2="76" stroke="#37384F" strokeWidth="1" strokeDasharray="3 3" opacity="0.55" />
              <circle cx={currentX} cy={currentY} r="4.5" fill="#37384F" stroke="#ffffff" strokeWidth="2"><title>Now: {currentTimeLabel}</title></circle>
            </svg>

            {/* Floating label follows the live current-time marker */}
            <div className="absolute top-0 -translate-x-1/2 bg-[#37384F] text-white text-[10px] font-bold px-2 py-0.5 rounded-md shadow-xs whitespace-nowrap" style={{ left: `${(currentX / 200) * 100}%` }}>
              Now · {currentTimeLabel}
            </div>
          </div>

          {/* Horizontal Timeline labels */}
          <div className="flex items-center justify-between text-[11px] text-[#9AA5B5] font-medium pt-1 border-t border-[#EAEAEC]">
            <span>12 AM</span>
            <span>6 AM</span>
            <span>12 PM</span>
            <span>6 PM</span>
            <span>12 AM</span>
          </div>
          <p className="text-center text-[10px] text-[#9AA5B5]">
            {routineMomentCount} {routineMomentCount === 1 ? 'routine' : 'routines'} · {eventMomentCount} {eventMomentCount === 1 ? 'event' : 'events'}
          </p>
        </div>
      </div>

      <DailyMoodCheckIn />

      {/* Middle Grid: Events / Routines (Left) & Loved Ones / Caregiver Note (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left Panel: Today's Routines & Events (Matching "Events" in screenshot) */}
        <div className="bg-white rounded-2xl border border-[#EAEAEC] p-6 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-[#37384F]">Today's Routine</h3>
              <p className="text-xs text-[#9AA5B5]">Gentle schedule of daily moments</p>
            </div>
            <button
              onClick={() => onNavigateTab('calendar')}
              className="text-xs font-bold text-[#89BE88] hover:underline"
            >
              Full Calendar &rarr;
            </button>
          </div>

          {/* Routine Items List with Toggle Switch */}
          <div className="space-y-3 flex-1">
            {routines && routines.length > 0 ? (
              routines.map((routine) => (
                <div
                  key={routine.id}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                    routine.completed
                      ? 'bg-[#F7F7F5] border-[#EAEAEC] text-[#9AA5B5]'
                      : 'bg-white border-[#EAEAEC] hover:border-[#89BE88]/40 shadow-xs'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      onClick={() => handleToggle(routine.id)}
                      className="shrink-0 p-1 rounded-full text-[#9AA5B5] hover:text-[#89BE88] transition"
                      title={routine.completed ? 'Mark pending' : 'Mark completed'}
                    >
                      {routine.completed ? (
                        <CheckCircle2 className="w-5 h-5 text-[#89BE88]" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#CBD5E1]" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <h4
                        className={`text-sm font-bold truncate ${
                          routine.completed ? 'line-through text-[#9AA5B5]' : 'text-[#37384F]'
                        }`}
                      >
                        {routine.title}
                      </h4>
                      <span className="text-[11px] text-[#9AA5B5] block">
                        {routine.time_str || 'Scheduled activity'}
                      </span>
                    </div>
                  </div>

                  {/* Clean Green Toggle Switch (Matching screenshot!) */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggle(routine.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 ease-in-out focus:outline-none ${
                        routine.completed ? 'bg-[#89BE88]' : 'bg-[#EAEAEC]'
                      }`}
                      role="switch"
                      aria-checked={routine.completed}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out mt-0.5 ml-0.5 ${
                          routine.completed ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-8 text-[#9AA5B5] text-xs">
                No routine activities scheduled yet for today.
              </div>
            )}
          </div>

          <div className="mt-5 border-t border-[#EAEAEC] pt-4">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="flex items-center gap-2 text-sm font-bold text-[#37384F]"><FileText className="h-4 w-4 text-[#89BE88]" />Notes for today</h4>
              <button onClick={() => onNavigateTab('calendar')} className="text-xs font-bold text-[#89BE88] hover:underline">Calendar</button>
            </div>
            {todayNotes.length ? (
              <div className="space-y-2">
                {todayNotes.map((note) => (
                  <div key={note.id} className="rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] px-3.5 py-3">
                    <p className="text-sm font-semibold text-[#37384F]">{note.title}</p>
                    {note.description && <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-[#6B7280]">{note.description}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#9AA5B5]">No calendar notes for today.</p>
            )}
          </div>
        </div>

        {/* Right Panel: Loved Ones & Caregiver Note (Matching "Your patients today" in screenshot) */}
        <div className="bg-white rounded-2xl border border-[#EAEAEC] p-6 shadow-[0_2px_12px_rgba(55,56,79,0.02)] flex flex-col justify-between">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-bold text-[#37384F]">Loved Ones & Caregiver</h3>
              <p className="text-xs text-[#9AA5B5]">Family and familiar circle</p>
            </div>
            <button
              onClick={() => onNavigateTab('people')}
              className="text-xs font-bold text-[#89BE88] hover:underline"
            >
              All loved ones &rarr;
            </button>
          </div>

          {/* Loving Caregiver Note */}
          {orientation?.caregiver_note && (
            <div className="mb-4 bg-[#F7F7F5] border border-[#EAEAEC] rounded-xl p-3.5">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-[#37384F] flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-[#89BE88] fill-[#89BE88]" />
                  A Note for You
                </span>
                <button
                  onClick={handleReadNote}
                  className="flex items-center gap-1 text-[11px] font-bold text-[#89BE88] hover:underline"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{isReadingNote ? 'Reading...' : 'Listen'}</span>
                </button>
              </div>
              <p className="text-xs text-[#37384F] italic leading-relaxed">
                "{orientation.caregiver_note}"
              </p>
            </div>
          )}

          {/* Loved Ones List with Avatars and Timetable / Roles */}
          <div className="space-y-2.5 flex-1">
            {lovedOnesList && lovedOnesList.length > 0 ? (
              lovedOnesList.map((person) => (
                <div
                  key={person.id}
                  className="p-3 rounded-xl bg-white border border-[#EAEAEC] hover:border-[#89BE88]/40 transition-all flex items-center justify-between gap-3 shadow-xs"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={formatImageUrl(person.photo_url)}
                      alt={person.name}
                      className="w-10 h-10 rounded-full object-cover border border-[#EAEAEC]"
                    />
                    <div>
                      <h4 className="text-sm font-bold text-[#37384F]">{person.name}</h4>
                      <span className="text-[11px] text-[#9AA5B5] font-medium block">
                        {person.relationship || 'Loved One'}
                        {person.phone ? ` • ${person.phone}` : ''}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => onNavigateTab('people')}
                    className="p-1.5 rounded-lg text-[#9AA5B5] hover:text-[#37384F] hover:bg-[#F7F7F5] transition"
                    title="View loved one"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-[#9AA5B5] text-xs">
                No familiar loved ones added yet.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Section: Medication Tracker */}
      <div className="mt-6">
        <MedicationTracker voiceEnabled={voiceEnabled} />
      </div>
    </div>
  );
}
