import React, { useEffect, useMemo, useState, useRef } from 'react';
import { Activity, Heart, LoaderCircle, Send } from 'lucide-react';
import { createMoodCheckIn, getMoodCheckIns } from '../services/api';
import { formatLocalDate, getMoodOption, MOOD_OPTIONS } from '../utils/moods';

function getLastSevenDates(today) {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(today);
    day.setDate(day.getDate() - (6 - index));
    return day;
  });
}

export default function DailyMoodCheckIn() {
  const [today, setToday] = useState(() => new Date());
  const [mood, setMood] = useState(null);
  const [note, setNote] = useState('');
  const [checkIns, setCheckIns] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const submitLock = useRef(false);
  const [error, setError] = useState('');
  const todayString = formatLocalDate(today);
  const sevenDays = useMemo(() => getLastSevenDates(today), [today]);

  useEffect(() => {
    const timer = setInterval(() => setToday(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const loadCheckIns = async () => {
    try {
      const records = await getMoodCheckIns({
        startDate: formatLocalDate(sevenDays[0]),
        endDate: todayString,
      });
      const list = Array.isArray(records) ? records : [];
      setCheckIns(list);
      const savedToday = list.find((record) => record.date_str === todayString);
      if (savedToday) {
        setMood(savedToday.mood);
        setNote(savedToday.note || '');
      }
    } catch (requestError) {
      console.error('Could not load mood check-ins:', requestError);
      setError('Could not load today’s check-in. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCheckIns();
  }, [todayString]);

  const todayCheckIn = checkIns.find((record) => record.date_str === todayString);
  const selectedMood = todayCheckIn ? getMoodOption(todayCheckIn.mood) : null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLock.current) return;
    if (!mood || todayCheckIn) return;
    submitLock.current = true;
    setIsSaving(true);
    setError('');
    try {
      const saved = await createMoodCheckIn({ date_str: todayString, mood, note: note.trim() || null });
      setCheckIns((previous) => [saved, ...previous.filter((record) => record.date_str !== todayString)]);
    } catch (requestError) {
      if (requestError?.response?.status === 409) {
        await loadCheckIns();
      } else {
        console.error('Could not save mood check-in:', requestError);
        setError('Could not save your check-in. Please try again.');
      }
    } finally {
      submitLock.current = false;
      setIsSaving(false);
    }
  };

  const checkInByDate = new Map(checkIns.map((checkIn) => [checkIn.date_str, checkIn]));
  const graphPoints = sevenDays.flatMap((day, index) => {
    const checkIn = checkInByDate.get(formatLocalDate(day));
    if (!checkIn) return [];
    return [{ x: 20 + index * 46, y: 94 - ((checkIn.mood - 1) / 4) * 72, mood: checkIn.mood, day }];
  });
  const graphPath = graphPoints.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  const averageMood = graphPoints.length
    ? (graphPoints.reduce((total, point) => total + point.mood, 0) / graphPoints.length).toFixed(1)
    : null;

  return (
    <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <div className="rounded-2xl border border-[#EAEAEC] bg-white p-5 shadow-[0_2px_12px_rgba(55,56,79,0.02)] sm:p-6">
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#89BE88]/15 text-[#4A7B49]">
            <Heart className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#37384F]">How are you feeling today?</h3>
            <p className="text-xs text-[#9AA5B5]">A small check-in, once a day.</p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-[#7B8292]"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading today’s check-in…</div>
        ) : todayCheckIn && selectedMood ? (
          <div className="rounded-xl border border-[#DCEBDD] bg-[#F3F8F1] p-4">
            <div className="flex items-center gap-3">
              <span className="text-4xl" role="img" aria-label={selectedMood.label}>{selectedMood.emoji}</span>
              <div>
                <p className="text-sm font-bold text-[#37384F]">Today’s check-in is saved</p>
                <p className="text-xs text-[#4A7B49]">Feeling {selectedMood.label.toLowerCase()}</p>
              </div>
            </div>
            {todayCheckIn.note && (
              <div className="mt-3 border-t border-[#DCEBDD] pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#6B8E68]">Note for your caregiver</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-[#37384F]">{todayCheckIn.note}</p>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div role="radiogroup" aria-label="Choose how you feel" className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {MOOD_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={mood === option.value}
                  aria-label={option.label}
                  onClick={() => setMood(option.value)}
                  className={`flex min-w-0 flex-col items-center gap-1.5 rounded-xl border p-2 transition sm:p-3 ${mood === option.value ? 'border-[#89BE88] bg-[#F3F8F1] ring-2 ring-[#89BE88]/25' : 'border-[#EAEAEC] hover:border-[#89BE88]/60 hover:bg-[#F7F7F5]'}`}
                >
                  <span className="text-2xl sm:text-3xl" role="img" aria-hidden="true">{option.emoji}</span>
                  <span className="truncate text-[10px] font-semibold text-[#596174] sm:text-xs">{option.label}</span>
                </button>
              ))}
            </div>
            <label className="block space-y-1.5 text-xs font-semibold text-[#596174]">
              Note for your caregiver <span className="font-normal text-[#9AA5B5]">(optional)</span>
              <textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                maxLength={2000}
                rows={2}
                placeholder="Anything you’d like them to know?"
                className="w-full resize-y rounded-xl border border-[#EAEAEC] bg-white px-3 py-2.5 text-sm font-normal text-[#37384F] placeholder:text-[#9AA5B5] focus:outline-none focus:ring-2 focus:ring-[#89BE88]/30"
              />
            </label>
            {error && <p role="alert" className="text-xs font-semibold text-rose-700">{error}</p>}
            <button type="submit" disabled={!mood || isSaving} className="inline-flex items-center gap-2 rounded-xl bg-[#89BE88] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#7FAF7E] disabled:cursor-not-allowed disabled:opacity-50">
              {isSaving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              {isSaving ? 'Saving check-in…' : 'Save today’s check-in'}
            </button>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-[#EAEAEC] bg-white p-5 shadow-[0_2px_12px_rgba(55,56,79,0.02)] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#89BE88]/15 text-[#4A7B49]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#37384F]">Happiness level</h3>
              <p className="text-xs text-[#9AA5B5]">Your daily check-ins · last 7 days</p>
            </div>
          </div>
          {averageMood && <span className="rounded-lg bg-[#F3F8F1] px-2.5 py-1 text-xs font-bold text-[#4A7B49]">Avg. {averageMood}/5</span>}
        </div>

        {graphPoints.length === 0 ? (
          <div className="flex h-36 flex-col items-center justify-center rounded-xl bg-[#F7F7F5] text-center">
            <span className="text-3xl" role="img" aria-label="Mood faces">🙂</span>
            <p className="mt-2 text-xs font-semibold text-[#596174]">Your check-ins will appear here.</p>
          </div>
        ) : (
          <div>
            <svg viewBox="0 0 316 112" className="h-36 w-full overflow-visible" role="img" aria-label="Happiness level graph for the last seven days">
              {[0, 1, 2, 3, 4].map((index) => {
                const y = 94 - index * 18;
                return <line key={index} x1="16" x2="304" y1={y} y2={y} stroke="#EAEAEC" strokeDasharray="3 4" />;
              })}
              {graphPath && <path d={graphPath} fill="none" stroke="#89BE88" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
              {graphPoints.map((point) => {
                const option = getMoodOption(point.mood);
                return (
                  <g key={formatLocalDate(point.day)}>
                    <circle cx={point.x} cy={point.y} r="7" fill="#ffffff" stroke="#89BE88" strokeWidth="3"><title>{option.label} · {formatLocalDate(point.day)}</title></circle>
                    <text x={point.x} y={point.y + 4} textAnchor="middle" fontSize="10">{option.emoji}</text>
                  </g>
                );
              })}
            </svg>
            <div className="grid grid-cols-7 text-center text-[10px] font-medium text-[#9AA5B5]">
              {sevenDays.map((day) => <span key={formatLocalDate(day)}>{day.toLocaleDateString(undefined, { weekday: 'short' })}</span>)}
            </div>
            <div className="mt-2 flex justify-between text-[10px] text-[#9AA5B5]"><span>Lower</span><span>Higher</span></div>
          </div>
        )}
      </div>
    </section>
  );
}
