import React, { useState, useRef } from 'react';
import { KeyRound, X, AlertCircle, Loader2 } from 'lucide-react';
import { setupCaregiverPin } from '../services/api';
import PinCodeInput from './PinCodeInput';

export default function CaregiverPinSetupModal({ isOpen, onClose, onSaved }) {
  const [pin, setPin] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);

  const handleClose = () => {
    setPin('');
    setConfirmation('');
    setError('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLock.current) return;
    setError('');
    if (pin.length !== 4) return setError('Choose a 4-digit PIN.');
    if (pin !== confirmation) return setError('The PINs do not match.');

    submitLock.current = true;
    setSaving(true);
    try {
      await setupCaregiverPin(pin);
      await onSaved();
      handleClose();
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not save the caregiver PIN.');
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 shadow-xl border border-[#EAEAEC] space-y-5">
        <button onClick={handleClose} className="absolute right-4 top-4 p-2 rounded-xl text-[#9AA5B5] hover:bg-[#F7F7F5]" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#89BE88]/15 text-[#4A7B49] flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-[#37384F]">Set Caregiver PIN</h2>
          <p className="text-xs text-[#687486]">Choose a 4-digit PIN to protect access to caregiver controls.</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-5">
            <PinCodeInput label="Create PIN" value={pin} onChange={setPin} autoComplete="new-password" />
            <PinCodeInput label="Confirm PIN" value={confirmation} onChange={setConfirmation} autoComplete="new-password" />
          </div>
          {error && <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5"><AlertCircle className="w-4 h-4" />{error}</p>}
          <button type="submit" disabled={saving} className="inline-flex w-full items-center justify-center gap-2 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7BAF7A] disabled:opacity-50 text-white font-bold text-sm">
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}{saving ? 'Saving…' : 'Save PIN'}
          </button>
        </form>
      </div>
    </div>
  );
}
