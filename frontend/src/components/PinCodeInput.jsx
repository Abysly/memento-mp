import React from 'react';

export default function PinCodeInput({
  label,
  value,
  onChange,
  inputRef,
  autoComplete = 'one-time-code',
}) {
  return (
    <div>
      {label && (
        <label className="block text-xs font-bold text-[#37384F] mb-2">{label}</label>
      )}
      <div className="relative flex items-center justify-center gap-3 py-1">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            aria-hidden="true"
            className={`w-12 h-14 rounded-2xl border-2 flex items-center justify-center text-xl font-bold transition-colors ${
              value.length > index
                ? 'border-[#89BE88] bg-white text-[#37384F]'
                : 'border-[#EAEAEC] bg-[#F7F7F5] text-transparent'
            }`}
          >
            {value.length > index ? '•' : ''}
          </div>
        ))}
        <input
          ref={inputRef}
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={autoComplete}
          aria-label={label || '4-digit PIN'}
          maxLength={4}
          value={value}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 4))}
          className="absolute inset-0 w-full h-full opacity-0 cursor-text"
        />
      </div>
    </div>
  );
}
