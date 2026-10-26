import React, { useEffect, useState } from 'react';
import { CalendarDays, Heart, LoaderCircle } from 'lucide-react';
import { getMoodCheckIns } from '../services/api';
import { formatLocalDate, getMoodOption } from '../utils/moods';

export default function CaregiverMoodHistory({ patientName = 'Patient' }) {
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let isCurrent = true;
    const today = new Date();
    const start = new Date(today);
    start.setDate(start.getDate() - 29);
    getMoodCheckIns({ startDate: formatLocalDate(start), endDate: formatLocalDate(today) })
      .then((data) => { if (isCurrent) setRecords(Array.isArray(data) ? data : []); })
      .catch((error) => {
        console.error('Could not load caregiver mood history:', error);
        if (isCurrent) setRecords([]);
      })
      .finally(() => { if (isCurrent) setIsLoading(false); });
    return () => { isCurrent = false; };
  }, []);

  return (
    <section className="space-y-5 rounded-2xl border border-[#EAEAEC] bg-white p-5 shadow-[0_2px_12px_rgba(55,56,79,0.02)] sm:p-6">
      <div>
        <div className="flex items-center gap-2">
          <Heart className="h-5 w-5 text-[#6AA869]" />
          <h2 className="text-lg font-bold text-[#37384F]">{patientName}'s Mood Check-ins</h2>
        </div>
        <p className="mt-1 text-xs text-[#9AA5B5]">Daily feelings and any note shared for the caregiver, from the last 30 days.</p>
      </div>

      {isLoading ? (
        <div className="flex items-center gap-2 py-10 text-sm text-[#7B8292]"><LoaderCircle className="h-4 w-4 animate-spin" /> Loading check-ins…</div>
      ) : records.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#EAEAEC] bg-[#F7F7F5] p-8 text-center">
          <span className="text-3xl" role="img" aria-label="Mood faces">🙂</span>
          <p className="mt-2 text-sm font-semibold text-[#596174]">No check-ins recorded yet.</p>
        </div>
      ) : (
        <div className="max-h-[620px] divide-y divide-[#EAEAEC] overflow-y-auto rounded-xl border border-[#EAEAEC]">
          {records.map((record) => {
            const mood = getMoodOption(record.mood);
            const displayDate = new Date(`${record.date_str}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
            return (
              <article key={record.id} className="flex items-start gap-3.5 bg-white p-4">
                <span className="text-3xl" role="img" aria-label={mood?.label || 'Mood'}>{mood?.emoji || '🙂'}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="text-sm font-bold text-[#37384F]">{mood?.label || `Mood ${record.mood}`}</p>
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#9AA5B5]"><CalendarDays className="h-3 w-3" />{displayDate}</span>
                  </div>
                  {record.note ? (
                    <p className="mt-2 whitespace-pre-wrap rounded-lg bg-[#F3F8F1] p-3 text-sm text-[#4B5563]">{record.note}</p>
                  ) : (
                    <p className="mt-1 text-xs text-[#9AA5B5]">No note shared.</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
