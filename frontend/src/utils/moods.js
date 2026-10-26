export const MOOD_OPTIONS = [
  { value: 1, emoji: '😢', label: 'Very low', color: 'rose' },
  { value: 2, emoji: '🙁', label: 'Low', color: 'orange' },
  { value: 3, emoji: '😐', label: 'Okay', color: 'slate' },
  { value: 4, emoji: '🙂', label: 'Good', color: 'lime' },
  { value: 5, emoji: '😄', label: 'Great', color: 'green' },
];

export const getMoodOption = (value) => MOOD_OPTIONS.find((mood) => mood.value === Number(value));

export const formatLocalDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
