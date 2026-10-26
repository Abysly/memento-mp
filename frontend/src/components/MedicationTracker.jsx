import React, { useState, useEffect } from 'react';
import {
  Pill,
  CheckCircle2,
  Circle,
  Clock,
  Sun,
  Moon,
  CloudSun,
  Volume2,
  AlertTriangle,
  BellRing,
  XCircle,
} from 'lucide-react';
import { getTodayMedications, takeMedication, undoMedication, missMedication } from '../services/api';
import { speakText } from '../utils/speech';

const getLocalDateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

function getScheduledDateTime(timeValue, date) {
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

export default function MedicationTracker({ voiceEnabled }) {
  const [medications, setMedications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [now, setNow] = useState(() => new Date());

  const fetchMedications = async () => {
    try {
      const dateStr = getLocalDateString(new Date());
      const data = await getTodayMedications(dateStr);
      const rawList = Array.isArray(data) ? data : data?.medications || [];
      const items = rawList.map((m) => ({
        ...m,
        taken_today: m.is_taken !== undefined ? m.is_taken : Boolean(m.taken_today),
      }));
      setMedications(items);
    } catch (err) {
      console.error('Error fetching medications:', err);
      setMedications([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMedications();
    const interval = setInterval(fetchMedications, 60 * 1000);
    const clockInterval = setInterval(() => setNow(new Date()), 15 * 1000);
    return () => {
      clearInterval(interval);
      clearInterval(clockInterval);
    };
  }, []);

  const handleToggle = async (medItem) => {
    try {
      const isCurrentlyTaken = medItem.is_taken || medItem.taken_today;
      if (isCurrentlyTaken) {
        await undoMedication(medItem.id, getLocalDateString(new Date()));
      } else {
        await takeMedication(medItem.id, getLocalDateString(new Date()));
        if (voiceEnabled) {
          speakText(`Great job, you've taken your ${medItem.name}.`);
        }
      }
      setMedications((prev) =>
        prev.map((m) =>
          m.id === medItem.id
            ? { ...m, is_taken: !isCurrentlyTaken, taken_today: !isCurrentlyTaken }
            : m
        )
      );
      fetchMedications();
    } catch (err) {
      console.error('Error toggling medication:', err);
    }
  };

  const handleMarkMissed = async (medItem) => {
    try {
      await missMedication(medItem.id, getLocalDateString(new Date()));
      await fetchMedications();
    } catch (err) {
      console.error('Error recording missed medication:', err);
    }
  };

  const handleReadMedication = (medItem, e) => {
    e.stopPropagation();
    speakText(
      `This is ${medItem.name}, ${medItem.dosage}. You should take it at ${medItem.time_of_day}.`
    );
  };

  const getTimeIcon = (timeOfDay = '') => {
    const t = timeOfDay.toLowerCase();
    if (t.includes('morning')) return <Sun className="w-4 h-4 text-[#89BE88]" />;
    if (t.includes('afternoon') || t.includes('noon'))
      return <CloudSun className="w-4 h-4 text-[#89BE88]" />;
    if (t.includes('evening') || t.includes('night') || t.includes('bed'))
      return <Moon className="w-4 h-4 text-[#37384F]" />;
    return <Clock className="w-4 h-4 text-[#9AA5B5]" />;
  };

  if (isLoading && medications.length === 0) {
    return (
      <div className="animate-pulse bg-white rounded-2xl p-6 border border-[#EAEAEC] space-y-3">
        <div className="h-5 bg-[#F7F7F5] rounded w-1/4"></div>
        <div className="h-16 bg-[#F7F7F5] rounded-xl"></div>
      </div>
    );
  }

  const takenCount = medications.filter((m) => m.taken_today).length;
  const totalCount = medications.length;
  const allCompleted = totalCount > 0 && takenCount === totalCount;
  const pendingMedications = medications.filter((medication) => medication.status !== 'taken' && medication.status !== 'skipped' && !medication.is_taken);
  const overdueMedications = pendingMedications.filter((medication) => {
    const scheduled = getScheduledDateTime(medication.scheduled_time, now);
    return scheduled && now.getTime() - scheduled.getTime() >= 30 * 60 * 1000;
  });
  const upcomingMedications = pendingMedications.filter((medication) => {
    const scheduled = getScheduledDateTime(medication.scheduled_time, now);
    if (!scheduled) return false;
    const minutesUntil = (scheduled.getTime() - now.getTime()) / 60000;
    return minutesUntil > 0 && minutesUntil <= 5;
  });

  return (
    <div className="bg-white rounded-2xl p-6 border border-[#EAEAEC] shadow-[0_2px_12px_rgba(55,56,79,0.02)]">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#89BE88]/15 text-[#4A7B49] flex items-center justify-center">
            <Pill className="w-4 h-4 text-[#89BE88]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#37384F] tracking-tight">Daily Medications</h3>
            <p className="text-xs text-[#9AA5B5]">Prescribed schedule & care plan</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-lg font-black text-[#89BE88]">{takenCount}</span>
          <span className="text-xs font-bold text-[#9AA5B5] mx-1">/</span>
          <span className="text-sm font-bold text-[#37384F]">{totalCount} taken</span>
        </div>
      </div>

      {overdueMedications.length > 0 && (
        <section role="alert" aria-live="assertive" className="mb-5 rounded-2xl border-2 border-rose-400 bg-rose-50 p-5 shadow-[0_4px_18px_rgba(190,24,93,0.12)]">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-7 w-7 shrink-0 text-rose-600" />
            <div className="min-w-0 flex-1 space-y-4">
              <div>
                <h4 className="text-base font-extrabold text-rose-900">Medication check needed</h4>
                <p className="mt-1 text-sm font-medium text-rose-800">These doses were scheduled over 30 minutes ago. Please tell us whether each one was taken or missed.</p>
              </div>
              {overdueMedications.map((medication) => (
                <div key={medication.id} className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-white/80 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-bold text-[#37384F]">{medication.name}</p>
                    <p className="text-xs text-[#7B8292]">{medication.dosage} · Scheduled for {medication.scheduled_time}</p>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" onClick={() => handleToggle(medication)} className="rounded-xl bg-[#89BE88] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7FAF7E]">Taken</button>
                    <button type="button" onClick={() => handleMarkMissed(medication)} className="rounded-xl border border-rose-300 bg-rose-100 px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-200">Missed</button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {upcomingMedications.length > 0 && (
        <div role="status" className="mb-5 flex items-center gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
          <BellRing className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="text-sm font-bold">Medication reminder · due in 5 minutes</p>
            <p className="text-xs">{upcomingMedications.map((medication) => medication.name).join(', ')}</p>
          </div>
        </div>
      )}

      {totalCount === 0 ? (
        <div className="bg-[#F7F7F5] rounded-xl p-6 border border-[#EAEAEC] text-center space-y-1">
          <Pill className="w-6 h-6 text-[#9AA5B5] mx-auto mb-2 opacity-50" />
          <h4 className="text-xs font-bold text-[#37384F]">No medications scheduled for today.</h4>
          <p className="text-[11px] text-[#9AA5B5]">
            Medications added in the Caregiver Portal will appear here.
          </p>
        </div>
      ) : allCompleted ? (
        <div className="bg-[#89BE88]/10 rounded-xl p-5 border border-[#89BE88]/30 text-center flex items-center justify-center gap-3">
          <CheckCircle2 className="w-6 h-6 text-[#89BE88]" />
          <div>
            <h4 className="text-sm font-bold text-[#37384F]">All medications taken for today!</h4>
            <p className="text-xs text-[#9AA5B5]">Great job staying on track with your routine.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {medications.map((med) => (
            <button
              key={med.id}
              onClick={() => handleToggle(med)}
              className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-3.5 ${
                med.taken_today
                  ? 'bg-[#F7F7F5] border-[#EAEAEC] text-[#9AA5B5]'
                  : 'bg-white border-[#EAEAEC] hover:border-[#89BE88]/50 shadow-xs'
              }`}
            >
              <div className="shrink-0 mt-0.5">
                {med.taken_today ? (
                  <CheckCircle2 className="w-5 h-5 text-[#89BE88]" />
                ) : med.status === 'skipped' ? (
                  <XCircle className="w-5 h-5 text-rose-500" />
                ) : (
                  <Circle className="w-5 h-5 text-[#CBD5E1] hover:text-[#89BE88]" />
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className={`font-bold text-sm truncate ${
                      med.taken_today ? 'text-[#9AA5B5] line-through' : 'text-[#37384F]'
                    }`}
                  >
                    {med.name}
                  </h4>
                  <div className="flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-md bg-[#F7F7F5] border border-[#EAEAEC]">
                    {getTimeIcon(med.time_of_day)}
                    <span className="text-[10px] font-bold text-[#37384F] uppercase">
                      {med.time_of_day}
                    </span>
                  </div>
                </div>

                <p className={`text-xs font-semibold mt-0.5 ${med.taken_today ? 'text-[#9AA5B5]' : 'text-[#89BE88]'}`}>
                  {med.dosage}
                </p>
                {med.status === 'skipped' && (
                  <p className="mt-1 text-[11px] font-bold text-rose-700">Missed on {med.date_str}</p>
                )}

                <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-[#EAEAEC]/60 text-[11px]">
                  <span className="text-[#9AA5B5] truncate">
                    {med.instructions || 'Take with water'}
                  </span>
                  {!med.taken_today && (
                    <div
                      onClick={(e) => handleReadMedication(med, e)}
                      className="text-[#9AA5B5] hover:text-[#89BE88] p-1 transition"
                      title="Read aloud"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
