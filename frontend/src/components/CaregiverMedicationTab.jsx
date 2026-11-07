import React, { useState, useEffect, useRef } from 'react';
import { Pill, Trash2, CheckCircle2, Clock, Plus, AlertCircle, Sparkles, UserCheck, History, XCircle, CalendarDays, Loader2 } from 'lucide-react';
import { getAllMedications, createMedication, deleteMedication, getMedicationHistory } from '../services/api';

const DEFAULT_SCHEDULE_TIMES = {
  Morning: '8:30 AM',
  Afternoon: '1:00 PM',
  Evening: '6:30 PM',
  Bedtime: '9:30 PM',
};

export default function CaregiverMedicationTab({ patientName = 'Patient', onDataChanged }) {
  const [medications, setMedications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submitLock = useRef(false);
  const [feedbackMsg, setFeedbackMsg] = useState({ type: '', text: '' });
  const [medicationHistory, setMedicationHistory] = useState([]);
  const [historyDays, setHistoryDays] = useState(30);
  const [isHistoryLoading, setIsHistoryLoading] = useState(true);

  // Form states
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [purpose, setPurpose] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('Morning');
  const [scheduledTime, setScheduledTime] = useState('8:30 AM');
  const [instructions, setInstructions] = useState('');
  const [prescribedBy, setPrescribedBy] = useState('');
  const [withFood, setWithFood] = useState(true);

  const fetchMedications = async () => {
    try {
      setIsLoading(true);
      const data = await getAllMedications();
      // Handle both raw array response or wrapped object
      const rawList = Array.isArray(data) ? data : (data?.medications || []);
      const activeList = rawList.filter((m) => m && m.is_active !== false);
      setMedications(activeList);
    } catch (err) {
      console.error('Error fetching medications:', err);
      setMedications([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchMedications();
  }, []);

  useEffect(() => {
    let isCurrent = true;
    setIsHistoryLoading(true);
    getMedicationHistory(historyDays)
      .then((records) => {
        if (isCurrent) setMedicationHistory(Array.isArray(records) ? records : []);
      })
      .catch((err) => {
        console.error('Error fetching medication history:', err);
        if (isCurrent) setMedicationHistory([]);
      })
      .finally(() => {
        if (isCurrent) setIsHistoryLoading(false);
      });
    return () => { isCurrent = false; };
  }, [historyDays]);

  const handleTimeOfDayChange = (newTimeOfDay) => {
    setTimeOfDay(newTimeOfDay);
    if (DEFAULT_SCHEDULE_TIMES[newTimeOfDay]) {
      setScheduledTime(DEFAULT_SCHEDULE_TIMES[newTimeOfDay]);
    }
  };

  const handleSaveMedication = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    if (!name.trim() || !dosage.trim()) {
      setFeedbackMsg({ type: 'error', text: 'Please enter both medication name and dosage.' });
      return;
    }

    try {
      submitLock.current = true;
      setIsSubmitting(true);
      setFeedbackMsg({ type: '', text: '' });

      await createMedication({
        name: name.trim(),
        dosage: dosage.trim(),
        purpose: purpose.trim() || 'Health support',
        time_of_day: timeOfDay,
        scheduled_time: scheduledTime || DEFAULT_SCHEDULE_TIMES[timeOfDay] || '8:30 AM',
        instructions: instructions.trim() || undefined,
        prescribed_by: prescribedBy.trim() || undefined,
        with_food: Boolean(withFood),
      });

      // Reset form
      setName('');
      setDosage('');
      setPurpose('');
      setTimeOfDay('Morning');
      setScheduledTime('8:30 AM');
      setInstructions('');
      setPrescribedBy('');
      setWithFood(true);

      setFeedbackMsg({ type: 'success', text: `Added ${name.trim()} to ${patientName}'s schedule!` });
      await fetchMedications();
      if (onDataChanged) onDataChanged();

      setTimeout(() => setFeedbackMsg({ type: '', text: '' }), 4000);
    } catch (err) {
      console.error('Error saving medication:', err);
      setFeedbackMsg({ type: 'error', text: 'Failed to save medication. Please check the backend connection.' });
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id, medName) => {
    if (window.confirm(`Are you sure you want to remove ${medName || 'this medication'} from ${patientName}’s schedule?`)) {
      try {
        await deleteMedication(id);
        setFeedbackMsg({ type: 'success', text: `Removed ${medName || 'medication'} from schedule.` });
        await fetchMedications();
        if (onDataChanged) onDataChanged();
        setTimeout(() => setFeedbackMsg({ type: '', text: '' }), 3000);
      } catch (err) {
        console.error('Error deleting medication:', err);
        setFeedbackMsg({ type: 'error', text: 'Failed to remove medication.' });
      }
    }
  };

  const safeMedList = medications || [];
  const matchingMedication = safeMedList.find((med) => med.name.trim().toLowerCase() === name.trim().toLowerCase());

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Pill className="w-6 h-6 text-rose-500" />
            Manage {patientName}'s Prescriptions & Schedule
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Configure daily medications. Any additions or updates will automatically sync with {patientName}'s orientation board and adherence tracker.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 self-start sm:self-auto">
          <Clock className="w-3.5 h-3.5" />
          {safeMedList.length} Active Prescriptions
        </span>
      </div>

      {/* Feedback Toast */}
      {feedbackMsg.text && (
        <div
          className={`p-4 rounded-2xl text-sm font-medium flex items-center gap-2.5 transition animate-fade-in ${
            feedbackMsg.type === 'error'
              ? 'bg-rose-50 text-rose-800 border border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          {feedbackMsg.type === 'error' ? (
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left Column: Add Medication Form */}
        <div className="space-y-6">
          <div className="bg-slate-50/80 rounded-2xl p-6 border border-slate-200/80 shadow-xs">
            <h3 className="font-bold text-slate-900 mb-4 flex items-center gap-2 text-base">
              <Plus className="w-4 h-4 text-rose-600" />
              Add New Prescription
            </h3>

            <form onSubmit={handleSaveMedication} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Medication Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Donepezil (Aricept)"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Dosage *
                  </label>
                  <input
                    type="text"
                    required
                    value={dosage}
                    onChange={(e) => setDosage(e.target.value)}
                    placeholder="e.g. 5mg or 1 tablet"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                  />
                </div>
              </div>

              {matchingMedication && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm text-indigo-900">
                  {name.trim()} is already scheduled for {matchingMedication.time_of_day.toLowerCase()}.
                  Add this entry as another daily dose by choosing its own time below. Each scheduled dose is tracked separately.
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Purpose / Medical Indication
                </label>
                <input
                  type="text"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g. Memory & Cognitive Function"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Time of Day
                  </label>
                  <select
                    value={timeOfDay}
                    onChange={(e) => handleTimeOfDayChange(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                  >
                    <option value="Morning">Morning</option>
                    <option value="Afternoon">Afternoon</option>
                    <option value="Evening">Evening</option>
                    <option value="Bedtime">Bedtime</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Scheduled Time Display
                  </label>
                  <input
                    type="text"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    placeholder="e.g. 8:30 AM"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  Special Instructions
                </label>
                <input
                  type="text"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="e.g. Take with a warm glass of water after breakfast"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Prescribing Doctor
                  </label>
                  <input
                    type="text"
                    value={prescribedBy}
                    onChange={(e) => setPrescribedBy(e.target.value)}
                    placeholder="e.g. Dr. Linda Evans"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white focus:ring-2 focus:ring-rose-400 focus:outline-none text-sm font-medium text-slate-900"
                  />
                </div>

                <div className="pt-5">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={withFood}
                      onChange={(e) => setWithFood(e.target.checked)}
                      className="w-4 h-4 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                    />
                    <span className="text-sm font-semibold text-slate-800">Take with Food / Meals</span>
                  </label>
                </div>
              </div>

              <div className="pt-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full px-6 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  <span>{isSubmitting ? 'Saving Prescription...' : matchingMedication ? 'Add Another Daily Dose' : `Add to ${patientName}'s Schedule`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: List of existing medications */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-800 text-base">
              Current Daily Prescriptions ({safeMedList.length})
            </h3>
            <span className="text-xs text-slate-400">Synced with Orientation Board</span>
          </div>

          {isLoading ? (
            <div className="animate-pulse space-y-3">
              <div className="h-24 bg-slate-100 rounded-2xl"></div>
              <div className="h-24 bg-slate-100 rounded-2xl"></div>
              <div className="h-24 bg-slate-100 rounded-2xl"></div>
            </div>
          ) : safeMedList.length === 0 ? (
            <div className="p-8 rounded-2xl border-2 border-dashed border-slate-200 text-center text-slate-500 space-y-2">
              <Pill className="w-8 h-8 mx-auto text-slate-300" />
              <p className="font-semibold text-slate-700">No prescriptions added yet.</p>
              <p className="text-xs text-slate-400">Use the form on the left to add daily medications.</p>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[580px] overflow-y-auto pr-1">
              {safeMedList.map((med) => (
                <div
                  key={med.id}
                  className="p-4 rounded-2xl border border-slate-200/80 bg-white flex items-start justify-between gap-4 hover:shadow-sm transition hover:border-rose-200 group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1.5 flex-wrap">
                      <h4 className="font-bold text-slate-900 text-base">{med.name}</h4>
                      <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded-full border border-rose-100">
                        {med.dosage}
                      </span>
                      {med.purpose && (
                        <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
                          {med.purpose}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-600 mb-1.5 flex-wrap">
                      <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                        <Clock className="w-3.5 h-3.5" />
                        {med.time_of_day} • {med.scheduled_time || DEFAULT_SCHEDULE_TIMES[med.time_of_day] || '8:30 AM'}
                      </span>
                      {med.with_food && (
                        <span className="text-emerald-700 font-medium">Take with meals</span>
                      )}
                    </div>

                    {(med.instructions || med.prescribed_by) && (
                      <p className="text-xs text-slate-500 leading-relaxed">
                        {med.instructions && <span className="italic">{med.instructions}</span>}
                        {med.instructions && med.prescribed_by && <span> • </span>}
                        {med.prescribed_by && <span>Prescribed by {med.prescribed_by}</span>}
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => handleDelete(med.id, med.name)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition shrink-0 cursor-pointer"
                    title="Remove from schedule"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="space-y-4 border-t border-slate-100 pt-7">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <History className="h-5 w-5 text-indigo-600" />
              Medication History
            </h3>
            <p className="mt-1 text-xs text-slate-500">Taken and missed doses recorded for {patientName}.</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <CalendarDays className="h-4 w-4" />
            Show last
            <select
              value={historyDays}
              onChange={(event) => setHistoryDays(Number(event.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-300"
            >
              <option value={7}>7 days</option>
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
            </select>
          </label>
        </div>

        {isHistoryLoading ? (
          <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
        ) : medicationHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
            <p className="text-sm font-semibold text-slate-700">No doses have been recorded in the last {historyDays} days.</p>
            <p className="mt-1 text-xs text-slate-500">Taken and missed doses will appear here when logged.</p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800">{medicationHistory.filter((record) => record.status === 'taken').length} taken</span>
              <span className="rounded-full bg-rose-50 px-3 py-1.5 text-rose-800">{medicationHistory.filter((record) => record.status === 'skipped').length} missed</span>
            </div>
            <div className="max-h-[420px] divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white">
              {medicationHistory.map((record, index) => {
                const isTaken = record.status === 'taken';
                const displayDate = new Date(`${record.date_str}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
                return (
                  <div key={`${record.medication_id}-${record.date_str}-${index}`} className="flex items-center justify-between gap-3 p-3.5 sm:px-4">
                    <div className="flex min-w-0 items-center gap-3">
                      {isTaken ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" /> : <XCircle className="h-5 w-5 shrink-0 text-rose-600" />}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-800">{record.medication_name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{record.dosage || 'Dose not specified'} · {displayDate}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${isTaken ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                      {isTaken ? 'Taken' : 'Missed'}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
