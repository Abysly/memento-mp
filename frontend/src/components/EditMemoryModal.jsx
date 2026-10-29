import React, { useState, useRef } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { updateMemory } from '../services/api';
import CoordinatePicker from './CoordinatePicker';

export default function EditMemoryModal({ memory, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    title: memory.title || '',
    description: memory.description || '',
    ai_story: memory.ai_story || '',
    date_occurred: memory.date_occurred || '',
    era: memory.era || '',
    location: memory.location || '',
    latitude: memory.latitude ?? null,
    longitude: memory.longitude ?? null,
    category: memory.category || '',
    tagged_people: memory.tagged_people || '',
    emotions: memory.emotions || '',
  }));
  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);
  const [error, setError] = useState('');

  const setField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLock.current) return;
    if (!form.title.trim()) {
      setError('Please enter a memory title.');
      return;
    }
    submitLock.current = true;
    setSaving(true);
    setError('');
    try {
      await updateMemory(memory.id, { ...memory, ...form, title: form.title.trim() });
      await onSaved?.();
      onClose();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save this memory. Please try again.');
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#37384F]/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <form onSubmit={handleSubmit} className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-2xl border border-[#EAEAEC] bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="edit-memory-title">
        <div className="flex items-center justify-between">
          <div>
            <h3 id="edit-memory-title" className="text-lg font-bold text-[#37384F]">Edit memory</h3>
            <p className="text-xs text-[#9AA5B5]">Update the details saved in the Memory Vault.</p>
          </div>
          <button type="button" onClick={onClose} disabled={saving} className="rounded-full p-2 text-[#9AA5B5] hover:bg-[#F7F7F5] disabled:opacity-50" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>

        <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Title *<input required value={form.title} onChange={setField('title')} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
        <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Description<textarea value={form.description} onChange={setField('description')} rows={3} className="w-full resize-y rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
        <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Story narrative<textarea value={form.ai_story} onChange={setField('ai_story')} rows={4} className="w-full resize-y rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Date or year<input value={form.date_occurred} onChange={setField('date_occurred')} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
          <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Era<input value={form.era} onChange={setField('era')} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
          <div className="space-y-1 text-xs font-semibold text-[#37384F]">
            <label className="block">Location (place name)<input value={form.location} onChange={setField('location')} className="mt-1 w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
            <CoordinatePicker latitude={form.latitude} longitude={form.longitude} onChange={(latitude, longitude) => setForm((current) => ({ ...current, latitude, longitude }))} />
          </div>
          <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Category<input value={form.category} onChange={setField('category')} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
          <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Loved ones<input value={form.tagged_people} onChange={setField('tagged_people')} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
          <label className="block space-y-1 text-xs font-semibold text-[#37384F]">Emotions<input value={form.emotions} onChange={setField('emotions')} className="w-full rounded-xl border border-[#EAEAEC] px-3 py-2.5 text-sm font-normal focus:outline-none focus:ring-2 focus:ring-[#89BE88]/50" /></label>
        </div>

        {error && <p role="alert" className="text-xs text-rose-600">{error}</p>}
        <div className="flex justify-end gap-2 border-t border-[#EAEAEC] pt-3">
          <button type="button" disabled={saving} onClick={onClose} className="rounded-xl border border-[#EAEAEC] px-4 py-2 text-xs font-bold text-[#37384F] hover:bg-[#F7F7F5]">Cancel</button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-[#89BE88] px-4 py-2 text-xs font-bold text-white hover:bg-[#7FAF7E] disabled:opacity-60">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}{saving ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </div>
  );
}
