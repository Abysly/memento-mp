import React, { useState, useEffect } from 'react';
import { Pill, Trash2, CheckCircle2, Clock, Plus, AlertCircle, Sparkles, UserCheck } from 'lucide-react';
import { getAllMedications, createMedication, deleteMedication } from '../services/api';

const DEFAULT_SCHEDULE_TIMES = {
  Morning: '8:30 AM',
  Afternoon: '1:00 PM',
  Evening: '6:30 PM',
  Bedtime: '9:30 PM',
};

export default function CaregiverMedicationTab({ patientName = 'Eleanor', onDataChanged }) {
  const [medications, setMedications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState({ type: '', text: '' });

  // Form states
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [purpose, setPurpose] = useState('');
  const [timeOfDay, setTimeOfDay] = useState('Morning');
  const [scheduledTime, setScheduledTime] = useState('8:30 AM');
  const [instructions, setInstructions] = useState('');
  const [prescribedBy, setPrescribedBy] = useState('Dr. Linda Evans');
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

  const handleTimeOfDayChange = (newTimeOfDay) => {
    setTimeOfDay(newTimeOfDay);
    if (DEFAULT_SCHEDULE_TIMES[newTimeOfDay]) {
      setScheduledTime(DEFAULT_SCHEDULE_TIMES[newTimeOfDay]);
    }
  };

  const handleSaveMedication = async (e) => {
    e.preventDefault();
    if (!name.trim() || !dosage.trim()) {
      setFeedbackMsg({ type: 'error', text: 'Please enter both medication name and dosage.' });
      return;
    }

    try {
      setIsSubmitting(true);
      setFeedbackMsg({ type: '', text: '' });

      await createMedication({
        name: name.trim(),
        dosage: dosage.trim(),
        purpose: purpose.trim() || 'Cognitive & General Health',
        time_of_day: timeOfDay,
        scheduled_time: scheduledTime || DEFAULT_SCHEDULE_TIMES[timeOfDay] || '8:30 AM',
        instructions: instructions.trim() || undefined,
        prescribed_by: prescribedBy.trim() || 'Dr. Linda Evans',
        with_food: Boolean(withFood),
      });

      // Reset form
      setName('');
      setDosage('');
      setPurpose('');
      setTimeOfDay('Morning');
      setScheduledTime('8:30 AM');
      setInstructions('');
      setPrescribedBy('Dr. Linda Evans');
      setWithFood(true);

      setFeedbackMsg({ type: 'success', text: `Added ${name.trim()} to ${patientName}'s schedule!` });
      await fetchMedications();
      if (onDataChanged) onDataChanged();

      setTimeout(() => setFeedbackMsg({ type: '', text: '' }), 4000);
    } catch (err) {
      console.error('Error saving medication:', err);
      setFeedbackMsg({ type: 'error', text: 'Failed to save medication. Please check the backend connection.' });
    } finally {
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
                  <Plus className="w-4 h-4" />
                  <span>{isSubmitting ? 'Saving Prescription...' : 'Add to Eleanor\'s Schedule'}</span>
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
              <p className="text-xs text-slate-400">Use the form on the left to add Eleanor's daily medications.</p>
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
    </div>
  );
}
