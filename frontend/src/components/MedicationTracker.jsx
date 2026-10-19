import React, { useState, useEffect } from 'react';
import {
  Pill,
  CheckCircle2,
  Circle,
  Clock,
  AlertCircle,
  Sun,
  Moon,
  CloudSun,
  Volume2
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
      const rawList = Array.isArray(data) ? data : (data?.medications || []);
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
    // Poll every 5 minutes to keep it up to date
    const interval = setInterval(fetchMedications, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const handleToggle = async (medItem) => {
    try {
      const isCurrentlyTaken = medItem.is_taken || medItem.taken_today;
      if (isCurrentlyTaken) {
        // If it was already taken, we undo it
        await undoMedication(medItem.id);
      } else {
        // Mark as taken
        await takeMedication(medItem.id);
        if (voiceEnabled) {
          speakText(`Great job, you've taken your ${medItem.name}.`);
        }
      }
      // Optimistically update the UI, then refetch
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
    speakText(`This is ${medItem.name}, ${medItem.dosage}. You should take it at ${medItem.time_of_day}.`);
  };

  const getTimeIcon = (timeOfDay) => {
    const t = timeOfDay.toLowerCase();
    if (t.includes('morning')) return <Sun className="w-6 h-6 text-amber-500" />;
    if (t.includes('afternoon') || t.includes('noon')) return <CloudSun className="w-6 h-6 text-amber-500" />;
    if (t.includes('evening') || t.includes('night') || t.includes('bed')) return <Moon className="w-6 h-6 text-indigo-400" />;
    return <Clock className="w-6 h-6 text-slate-400" />;
  };

  const getUrgencyClasses = (medItem) => {
    if (medItem.taken_today) return 'bg-slate-50 border-slate-200 text-slate-400 opacity-75';
    
    // In a real app, we would compare medItem.time_of_day string with current time to determine urgency.
    // For this prototype, we'll just style all un-taken ones prominently.
    return 'bg-white border-rose-200 shadow-sm hover:shadow-md hover:border-rose-300 transform hover:-translate-y-1';
  };

  if (isLoading && medications.length === 0) {
    return (
      <div className="animate-pulse bg-white rounded-3xl p-6 border border-slate-200 space-y-4">
        <div className="h-6 bg-slate-200 rounded w-1/3"></div>
        <div className="h-24 bg-slate-100 rounded-2xl"></div>
        <div className="h-24 bg-slate-100 rounded-2xl"></div>
      </div>
    );
  }

  const takenCount = medications.filter((m) => m.taken_today).length;
  const totalCount = medications.length;
  const allCompleted = totalCount > 0 && takenCount === totalCount;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-rose-100 shadow-sm relative overflow-hidden transition-all duration-500">
      {/* Decorative background element */}
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-gradient-to-br from-rose-50 to-amber-50 rounded-full opacity-50 pointer-events-none" />

      <div className="flex items-center justify-between mb-6 relative z-10">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center">
              <Pill className="w-4 h-4 text-rose-600" />
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Medications</h2>
          </div>
          <p className="text-sm text-slate-500 font-medium">Your daily health routine</p>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-rose-500">{takenCount}</span>
          <span className="text-sm font-bold text-slate-400 mx-1">/</span>
          <span className="text-lg font-bold text-slate-600">{totalCount}</span>
        </div>
      </div>

      {totalCount === 0 ? (
        <div className="bg-slate-50/80 rounded-2xl p-8 border border-slate-200/80 text-center animate-fade-in relative z-10 space-y-2">
          <div className="w-12 h-12 bg-rose-50 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-3">
            <Pill className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-slate-700">No medications have been added yet.</h3>
          <p className="text-slate-500 text-xs">Medications added by your caregiver or clinician will appear here.</p>
        </div>
      ) : allCompleted ? (
        <div className="bg-emerald-50 rounded-2xl p-6 border border-emerald-100 text-center animate-fade-in relative z-10">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
          </div>
          <h3 className="text-lg font-bold text-emerald-900 mb-2">All Done for Today!</h3>
          <p className="text-emerald-700 text-sm font-medium">Great job taking care of your health.</p>
        </div>
      ) : (
        <div className="space-y-4 relative z-10">
          {medications.map((med) => (
            <button
              key={med.id}
              onClick={() => handleToggle(med)}
              className={`w-full text-left p-5 rounded-2xl border transition-all duration-300 flex items-center gap-4 ${getUrgencyClasses(
                med
              )}`}
            >
              <div className="shrink-0 mt-1 self-start">
                {med.taken_today ? (
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 transition-transform scale-100" />
                ) : (
                  <Circle className="w-8 h-8 text-slate-300 hover:text-rose-400 transition-colors" />
                )}
              </div>
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <h4
                    className={`font-bold text-lg truncate ${
                      med.taken_today ? 'text-slate-400 line-through decoration-slate-300' : 'text-slate-900'
                    }`}
                  >
                    {med.name}
                  </h4>
                  <div className="flex items-center gap-1.5 shrink-0 px-2.5 py-1 rounded-full bg-slate-100">
                    {getTimeIcon(med.time_of_day)}
                    <span className="text-xs font-bold text-slate-600 uppercase tracking-wide">
                      {med.time_of_day}
                    </span>
                  </div>
                </div>
                
                <p className={`text-sm font-medium mb-1 ${med.taken_today ? 'text-slate-400' : 'text-rose-600'}`}>
                  {med.dosage}
                </p>
                
                <div className="flex items-center justify-between mt-2">
                   <p className={`text-xs ${med.taken_today ? 'text-slate-300' : 'text-slate-500'}`}>
                    {med.instructions || 'Take as directed'}
                  </p>
                  
                  {!med.taken_today && (
                     <div 
                      onClick={(e) => handleReadMedication(med, e)}
                      className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-amber-600 transition-colors cursor-pointer shrink-0"
                      title="Read aloud"
                    >
                      <Volume2 className="w-4 h-4" />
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
