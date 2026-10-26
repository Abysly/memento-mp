import React, { useState, useEffect, useRef } from 'react';
import { Shield, Lock, X, Check, AlertCircle, KeyRound } from 'lucide-react';

export default function CaregiverPinModal({
  isOpen,
  onClose,
  onSuccess,
  correctPin = '1234',
}) {
  const [pin, setPin] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setErrorMsg('');
      setIsSuccess(false);
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleDigit = (digit) => {
    if (pin.length >= 4) return;
    const newPin = pin + digit;
    setPin(newPin);
    setErrorMsg('');

    if (newPin.length === 4) {
      validatePin(newPin);
    }
  };

  const handleBackspace = () => {
    setPin((prev) => prev.slice(0, -1));
    setErrorMsg('');
  };

  const validatePin = (codeToTest) => {
    if (codeToTest === correctPin) {
      setIsSuccess(true);
      setErrorMsg('');
      setTimeout(() => {
        onSuccess();
        onClose();
      }, 400);
    } else {
      setErrorMsg('Incorrect PIN. Default PIN is 1234.');
      setPin('');
      setTimeout(() => {
        inputRef.current?.focus();
      }, 100);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key >= '0' && e.key <= '9') {
      handleDigit(e.key);
    } else if (e.key === 'Backspace') {
      handleBackspace();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-fade-in select-none"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="bg-white rounded-3xl max-w-sm w-full p-6 sm:p-7 border border-[#EAEAEC] shadow-xl text-center space-y-5 relative"
        onKeyDown={handleKeyDown}
        tabIndex={0}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-[#9AA5B5] hover:text-[#37384F] hover:bg-[#F7F7F5] transition"
          title="Cancel"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header Icon & Title */}
        <div className="space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-[#89BE88]/15 text-[#4A7B49] flex items-center justify-center mx-auto shadow-xs">
            {isSuccess ? (
              <Check className="w-7 h-7 text-[#4A7B49]" />
            ) : (
              <Shield className="w-7 h-7 text-[#4A7B49]" />
            )}
          </div>
          <h3 className="text-xl font-extrabold text-[#37384F] tracking-tight">
            Caregiver Access
          </h3>
          <p className="text-xs text-[#9AA5B5] max-w-xs mx-auto leading-relaxed">
            Enter your 4-digit security PIN to unlock caregiver controls and profile management.
          </p>
        </div>

        {/* Hidden input for keyboard capture */}
        <input
          ref={inputRef}
          type="password"
          maxLength={4}
          value={pin}
          onChange={(e) => {
            const val = e.target.value.replace(/\D/g, '');
            if (val.length <= 4) {
              setPin(val);
              if (val.length === 4) validatePin(val);
            }
          }}
          className="opacity-0 absolute -z-10 w-0 h-0"
        />

        {/* 4 Digit Dots / Display Boxes */}
        <div className="flex items-center justify-center gap-3 py-1">
          {[0, 1, 2, 3].map((idx) => {
            const hasDigit = pin.length > idx;
            return (
              <div
                key={idx}
                className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-xl font-bold transition-all ${
                  isSuccess
                    ? 'border-[#89BE88] bg-[#89BE88]/10 text-[#4A7B49]'
                    : errorMsg
                    ? 'border-red-400 bg-red-50 text-red-700'
                    : hasDigit
                    ? 'border-[#89BE88] bg-white text-[#37384F] shadow-xs scale-105'
                    : 'border-[#EAEAEC] bg-[#F7F7F5] text-transparent'
                }`}
              >
                {hasDigit ? '•' : ''}
              </div>
            );
          })}
        </div>

        {/* Error message or helper */}
        {errorMsg ? (
          <p className="text-xs font-semibold text-red-600 flex items-center justify-center gap-1.5 animate-shake">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </p>
        ) : (
          <p className="text-[11px] text-[#9AA5B5]">
            Default security PIN: <span className="font-bold text-[#37384F]">1234</span>
          </p>
        )}

        {/* Numeric On-Screen Keypad for quick tap */}
        <div className="grid grid-cols-3 gap-2 pt-2 max-w-[240px] mx-auto">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => handleDigit(digit)}
              className="h-11 rounded-xl bg-[#F7F7F5] hover:bg-[#89BE88]/15 hover:text-[#4A7B49] text-sm font-bold text-[#37384F] border border-[#EAEAEC] transition active:scale-95"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setPin('');
              setErrorMsg('');
            }}
            className="h-11 rounded-xl bg-[#F7F7F5] hover:bg-slate-200 text-xs font-bold text-[#9AA5B5] transition"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-11 rounded-xl bg-[#F7F7F5] hover:bg-[#89BE88]/15 hover:text-[#4A7B49] text-sm font-bold text-[#37384F] border border-[#EAEAEC] transition active:scale-95"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            className="h-11 rounded-xl bg-[#F7F7F5] hover:bg-slate-200 text-xs font-bold text-[#9AA5B5] transition"
          >
            ⌫
          </button>
        </div>

        {/* Cancel button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-xl border border-[#EAEAEC] bg-white text-xs font-semibold text-[#9AA5B5] hover:text-[#37384F] hover:bg-[#F7F7F5] transition"
          >
            Cancel & Return to Patient Screen
          </button>
        </div>
      </div>
    </div>
  );
}
