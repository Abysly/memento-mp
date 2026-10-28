import React, { useState, useRef } from 'react';
import { KeyRound, X, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { changeCaregiverPin, verifyCaregiverPin } from '../services/api';
import PinCodeInput from './PinCodeInput';

export default function CaregiverPinSettingsModal({ isOpen, onClose }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);
  const [step, setStep] = useState(1);

  const close = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError('');
    setSaved(false);
    setStep(1);
    onClose();
  };

  const handleVerifyCurrentPin = async () => {
    if (submitLock.current) return;
    setError('');
    if (currentPin.length !== 4) return setError('Enter your current 4-digit PIN.');
    submitLock.current = true;
    setSaving(true);
    try {
      const result = await verifyCaregiverPin(currentPin);
      if (!result.valid) return setError('Current PIN is incorrect.');
      setStep(2);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not verify the current PIN.');
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitLock.current) return;
    setError('');
    if (newPin.length !== 4) return setError('Choose a new 4-digit PIN.');
    if (newPin !== confirmPin) return setError('The new PINs do not match.');

    submitLock.current = true;
    setSaving(true);
    try {
      await changeCaregiverPin(currentPin, newPin);
      setSaved(true);
    } catch (err) {
      setError(err?.response?.data?.detail || 'Could not change the caregiver PIN.');
    } finally {
      submitLock.current = false;
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 shadow-xl border border-[#EAEAEC] space-y-5">
        <button onClick={close} className="absolute right-4 top-4 p-2 rounded-xl text-[#9AA5B5] hover:bg-[#F7F7F5]" aria-label="Close">
          <X className="w-5 h-5" />
        </button>
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-[#89BE88]/15 text-[#4A7B49] flex items-center justify-center mx-auto">
            <KeyRound className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold text-[#37384F]">Change Caregiver PIN</h2>
          <p className="text-xs text-[#687486]">
            {step === 1 ? 'Enter your current PIN to continue.' : 'Choose and confirm your new 4-digit PIN.'}
          </p>
        </div>

        {saved ? (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>Caregiver PIN changed successfully.</span>
          </div>
        ) : (
          <div className="space-y-4">
            {step === 1 ? (
              <>
                <PinCodeInput label="Current PIN" value={currentPin} onChange={setCurrentPin} autoComplete="current-password" />
                {error && <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5"><AlertCircle className="w-4 h-4" />{error}</p>}
                <button type="button" onClick={handleVerifyCurrentPin} disabled={saving} className="w-full py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7BAF7A] disabled:opacity-50 text-white font-bold text-sm">
                  {saving ? <><Loader2 className="mr-2 inline h-4 w-4 animate-spin" />Checking…</> : 'Next'}
                </button>
              </>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-5">
                  <PinCodeInput label="New PIN" value={newPin} onChange={setNewPin} autoComplete="new-password" />
                  <PinCodeInput label="Confirm new PIN" value={confirmPin} onChange={setConfirmPin} autoComplete="new-password" />
                </div>
                {error && <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5"><AlertCircle className="w-4 h-4" />{error}</p>}
                <div className="flex gap-3">
                  <button type="button" onClick={() => { setStep(1); setError(''); }} className="flex-1 py-2.5 rounded-xl border border-[#EAEAEC] bg-[#F7F7F5] hover:bg-white text-[#37384F] font-bold text-sm">Back</button>
        <button type="submit" disabled={saving} className="flex flex-1 items-center justify-center gap-2 py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7BAF7A] disabled:opacity-50 text-white font-bold text-sm">
                    {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Saving…</> : 'Save New PIN'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
        {saved && <button onClick={close} className="w-full py-2.5 rounded-xl bg-[#89BE88] hover:bg-[#7BAF7A] text-white font-bold text-sm">Done</button>}
      </div>
    </div>
  );
}
