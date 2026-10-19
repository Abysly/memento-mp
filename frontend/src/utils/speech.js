// Web Speech API helper for warm, calming audio narration

export const speakText = (text, onStart, onEnd) => {
  if (!('speechSynthesis' in window)) {
    console.warn('Speech synthesis not supported in this browser.');
    return false;
  }

  // Cancel any active speech
  window.speechSynthesis.cancel();

  // Clean markdown tags like **bold** or asterisks
  const cleanText = text.replace(/[*_#`~]/g, '');

  const utterance = new SpeechSynthesisUtterance(cleanText);
  utterance.rate = 0.88; // Gentle, measured pace for senior clarity
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  // Try selecting a calm, natural English voice
  const voices = window.speechSynthesis.getVoices();
  const naturalVoice = voices.find(
    (v) =>
      (v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Google') || v.name.includes('Karen') || v.name.includes('Daniel')))
  ) || voices.find((v) => v.lang.startsWith('en'));

  if (naturalVoice) {
    utterance.voice = naturalVoice;
  }

  if (onStart) utterance.onstart = onStart;
  if (onEnd) utterance.onend = onEnd;
  utterance.onerror = (e) => {
    console.error('Speech error:', e);
    if (onEnd) onEnd();
  };

  window.speechSynthesis.speak(utterance);
  return true;
};

export const stopSpeech = () => {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
};
