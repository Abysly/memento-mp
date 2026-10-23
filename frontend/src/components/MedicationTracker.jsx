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
} from 'lucide-react';
import { getTodayMedications, takeMedication, undoMedication } from '../services/api';
import { speakText } from '../utils/speech';

export default function MedicationTracker({ voiceEnabled }) {
  const [medications, setMedications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchMedications = async () => {
    try {
      setIsLoading(true);
      const data = await getTodayMedications();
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
    const interval = setInterval(fetchMedications, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const handleToggle = async (medItem) => {
    try {
      const isCurrentlyTaken = medItem.is_taken || medItem.taken_today;
      if (isCurrentlyTaken) {
        await undoMedication(medItem.id);
      } else {
        await takeMedication(medItem.id);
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
