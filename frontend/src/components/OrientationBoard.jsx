import React, { useState } from 'react';
import {
  Sun,
  Moon,
  CloudSun,
  MapPin,
  Calendar,
  Clock,
  CheckCircle2,
  Circle,
  Volume2,
  Sparkles,
  Phone,
  ArrowRight,
  Smile,
  Heart,
} from 'lucide-react';
import { toggleRoutine } from '../services/api';
import { speakText } from '../utils/speech';
import MedicationTracker from './MedicationTracker';

export default function OrientationBoard({
  orientation,
  setOrientation,
  onNavigateTab,
  onOpenGrounding,
  voiceEnabled,
}) {
  const [isReadingNote, setIsReadingNote] = useState(false);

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
      `Here is your morning note: ${orientation.caregiver_note}`,
      () => setIsReadingNote(true),
      () => setIsReadingNote(false)
    );
  };

  const getTimeIcon = (timeOfDay) => {
    if (timeOfDay === 'Morning') return <Sun className="w-8 h-8 text-amber-500 animate-spin-slow" />;
    if (timeOfDay === 'Afternoon') return <CloudSun className="w-8 h-8 text-amber-500" />;
    return <Moon className="w-8 h-8 text-indigo-400" />;
  };

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Top Welcome & Orientation Card */}
      <div className="relative overflow-hidden bg-gradient-to-r from-amber-500/10 via-rose-500/10 to-teal-500/10 rounded-3xl border border-amber-200/80 p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          {/* Greeting & Date */}
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/80 border border-amber-200 text-xs font-bold text-amber-900 shadow-xs">
              <Calendar className="w-3.5 h-3.5 text-amber-600" />
              <span>{orientation?.date_display || 'Today'}</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 font-serif-warm tracking-tight">
              Good {orientation?.time_of_day || 'Day'}{orientation?.preferred_name ? `, ${orientation.preferred_name}` : ''}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-sm sm:text-base text-slate-600 pt-1">
              {(orientation?.gender || orientation?.age) && (
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-rose-100 text-rose-800 text-xs font-bold shadow-xs">
                  <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
                  <span>
                    {orientation.gender}
                    {orientation.gender && orientation.age ? ' • ' : ''}
                    {orientation.age ? `${orientation.age} years old` : ''}
                  </span>
                </div>
              )}
              <div className="flex items-center gap-1.5 font-medium text-slate-700">
                <Clock className="w-4 h-4 text-rose-500" />
                <span>{orientation?.time_display || 'Today'}</span>
              </div>
              {orientation?.home_address && (
                <>
                  <span>•</span>
                  <div className="flex items-center gap-1.5 font-medium text-slate-700">
                    <MapPin className="w-4 h-4 text-emerald-600" />
                    <span>{orientation.home_address}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Time of Day Emblem */}
          <div className="flex items-center gap-3 bg-white/90 p-4 rounded-2xl border border-amber-100 shadow-sm shrink-0 self-start md:self-auto">
            {getTimeIcon(orientation?.time_of_day)}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Current Time of Day
              </span>
              <span className="text-xl font-bold text-slate-800">
                {orientation?.time_of_day || 'Daytime'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Caregiver Note & Today's Schedule */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Caregiver Loving Note & Reassurance */}
        <div className="lg:col-span-2 space-y-6">
          {/* Caregiver Note */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-rose-100 shadow-sm relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-rose-50 rounded-bl-full pointer-events-none opacity-60" />
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                  <Heart className="w-5 h-5 fill-rose-500" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {orientation?.emergency_contact_name ? `A Loving Note from ${orientation.emergency_contact_name}` : 'Caregiver Note'}
                  </h2>
                  <p className="text-xs text-slate-500">{orientation?.emergency_contact_relation || 'Caregiver & Family'}</p>
                </div>
              </div>

              {orientation?.caregiver_note && (
                <button
                  onClick={handleReadNote}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs transition"
                  title="Listen to note out loud"
                >
                  <Volume2 className="w-4 h-4 text-amber-700" />
                  <span>{isReadingNote ? 'Reading...' : 'Listen'}</span>
                </button>
              )}
            </div>

            <blockquote className="text-lg sm:text-xl text-slate-700 font-medium font-serif-warm italic leading-relaxed bg-amber-50/50 p-5 rounded-2xl border-l-4 border-rose-400">
              "{orientation?.caregiver_note || 'You are safe and supported. Take things one gentle step at a time.'}"
            </blockquote>

            {orientation?.emergency_contact_phone && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-sm">
                <div className="flex items-center gap-2 text-slate-600">
                  <Smile className="w-4 h-4 text-amber-600" />
                  <span>Need anything? Help is a quick phone call away.</span>
                </div>
                <a
                  href={`tel:${orientation.emergency_contact_phone}`}
                  className="inline-flex items-center gap-1.5 font-bold text-rose-600 hover:text-rose-700"
                >
                  <Phone className="w-4 h-4" />
                  <span>Call {orientation.emergency_contact_name || 'Caregiver'}: {orientation.emergency_contact_phone}</span>
                </a>
              </div>
            )}
          </div>

          {/* Reassurance Quick Access Banner */}
          <div className="bg-gradient-to-r from-teal-50 to-emerald-50 rounded-3xl p-6 border border-emerald-200/70 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="space-y-1 text-center sm:text-left">
              <h3 className="text-lg font-bold text-emerald-950">
                Remember: Everything is Taken Care Of
              </h3>
              <p className="text-sm text-emerald-800">
                You don't need to stress about bills, chores, or appointments. We are here to guide you.
              </p>
            </div>
            <button
              onClick={onOpenGrounding}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm shrink-0 shadow-sm transition"
            >
              Take a Calm Breath
            </button>
          </div>

          {/* Quick Pathways into App Features */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <button
              onClick={() => onNavigateTab('memories')}
              className="text-left p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-rose-300 hover:shadow-md transition group"
            >
              <span className="text-2xl mb-2 block">📖</span>
              <h4 className="font-bold text-slate-900 group-hover:text-rose-600 transition flex items-center justify-between">
                <span>Past Memories</span>
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Explore happy moments, weddings, trips & stories.
              </p>
            </button>

            <button
              onClick={() => onNavigateTab('people')}
              className="text-left p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-amber-300 hover:shadow-md transition group"
            >
              <span className="text-2xl mb-2 block">👥</span>
              <h4 className="font-bold text-slate-900 group-hover:text-amber-600 transition flex items-center justify-between">
                <span>Who's Who</span>
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                See photos and facts about family and friends.
              </p>
            </button>

            <button
              onClick={() => onNavigateTab('companion')}
              className="text-left p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-indigo-300 hover:shadow-md transition group"
            >
              <span className="text-2xl mb-2 block">💬</span>
              <h4 className="font-bold text-slate-900 group-hover:text-indigo-600 transition flex items-center justify-between">
                <span>Ask Memento</span>
                <ArrowRight className="w-4 h-4 opacity-0 group-hover:opacity-100 transition" />
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Ask any question about yourself or your day.
              </p>
            </button>
          </div>
        </div>

        {/* Right 1 Col: Today's Gentle Schedule */}
        <div className="bg-white rounded-3xl p-6 sm:p-7 border border-amber-100 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Today's Routine</h2>
              <p className="text-xs text-slate-500">Gentle flow for your day</p>
            </div>
            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
              {orientation?.routines?.filter((r) => r.completed).length || 0} /{' '}
              {orientation?.routines?.length || 0} done
            </span>
          </div>

          <div className="space-y-3.5 flex-1">
            {orientation?.routines && orientation.routines.length > 0 ? (
              orientation.routines.map((routine) => (
                <button
                  key={routine.id}
                  onClick={() => handleToggle(routine.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition flex items-start gap-3.5 ${
                    routine.completed
                      ? 'bg-slate-50/80 border-slate-200 text-slate-400'
                      : 'bg-amber-50/40 border-amber-100 text-slate-800 hover:bg-amber-50 hover:border-amber-200'
                  }`}
                >
                  {routine.completed ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-6 h-6 text-slate-300 shrink-0 mt-0.5 hover:text-amber-500" />
                  )}
                  <div>
                    <span
                      className={`text-xs font-bold tracking-wide uppercase block ${
                        routine.completed ? 'text-slate-400' : 'text-rose-600'
                      }`}
                    >
                      {routine.time_str}
                    </span>
                    <h4
                      className={`font-semibold text-base leading-snug mt-0.5 ${
                        routine.completed ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {routine.title}
                    </h4>
                    {routine.description && (
                      <p
                        className={`text-xs mt-1 ${
                          routine.completed ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {routine.description}
                      </p>
                    )}
                  </div>
                </button>
              ))
            ) : (
              <div className="py-8 text-center text-slate-500 text-sm space-y-1 my-auto">
                <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="font-semibold text-slate-700">No routines scheduled yet</p>
                <p className="text-xs text-slate-400">Daily routine activities will appear here once added.</p>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
            <p className="text-xs text-slate-400">
              Tap any item to mark completed.
            </p>
            <button
              onClick={() => onNavigateTab('calendar')}
              className="text-xs font-bold text-amber-700 hover:text-amber-900 transition flex items-center gap-1"
            >
              <span>Full Calendar →</span>
            </button>
          </div>
        </div>

        {/* Third Row: Medication Tracker */}
        <div className="lg:col-span-3">
          <MedicationTracker voiceEnabled={voiceEnabled} />
        </div>
      </div>
    </div>
  );
}
