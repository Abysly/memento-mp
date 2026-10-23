import axios from 'axios';

const BACKEND_URL = 'http://localhost:8000';
const API = axios.create({
  baseURL: `${BACKEND_URL}/api/v1`,
  timeout: 30000,
});

export const formatImageUrl = (url) => {
  if (!url) return 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  // If it's a relative /static url served by backend
  return `${BACKEND_URL}${url}`;
};

// --- Memories ---
export const getMemories = async (params = {}) => {
  const response = await API.get('/memories/', { params });
  return response.data;
};

export const getMemoryDetail = async (id) => {
  const response = await API.get(`/memories/${id}`);
  return response.data;
};

export const createMemory = async (memoryData) => {
  const response = await API.post('/memories/', memoryData);
  return response.data;
};

export const deleteMemory = async (id) => {
  const response = await API.delete(`/memories/${id}`);
  return response.data;
};

export const uploadMemoryPhoto = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await API.post('/memories/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const uploadMemoryAudio = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await API.post('/memories/upload-audio', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const generateStory = async (payload) => {
  const response = await API.post('/memories/generate-story', payload);
  return response.data;
};

// --- People / Loved Ones ---
export const getPeople = async () => {
  const response = await API.get('/people/');
  return response.data;
};

export const getFamilyTree = async () => {
  const response = await API.get('/people/tree');
  return response.data;
};

export const createPerson = async (personData) => {
  const response = await API.post('/people/', personData);
  return response.data;
};

export const deletePerson = async (id) => {
  const response = await API.delete(`/people/${id}`);
  return response.data;
};

// --- Daily Orientation & Patient Profiles ---
export const getOrientation = async () => {
  const response = await API.get('/orientation/');
  return response.data;
};

export const getProfiles = async () => {
  const response = await API.get('/orientation/profiles');
  return response.data;
};

export const createProfile = async (profileData) => {
  const response = await API.post('/orientation/profiles', profileData);
  return response.data;
};

export const updateProfile = async (id, profileData) => {
  const response = await API.put(`/orientation/profiles/${id}`, profileData);
  return response.data;
};

export const activateProfile = async (id) => {
  const response = await API.post(`/orientation/profiles/${id}/activate`);
  return response.data;
};

export const deleteProfile = async (id) => {
  const response = await API.delete(`/orientation/profiles/${id}`);
  return response.data;
};

export const toggleRoutine = async (routineId) => {
  const response = await API.post(`/orientation/routines/${routineId}/toggle`);
  return response.data;
};

// --- Face Recognition ---
export const getSampleImages = async () => {
  const response = await API.get('/faces/sample-images');
  return response.data;
};

export const recognizeFace = async ({ file, sample_filename }) => {
  const formData = new FormData();
  if (file) {
    formData.append('file', file);
  }
  if (sample_filename) {
    formData.append('sample_filename', sample_filename);
  }
  const response = await API.post('/faces/recognize', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

// --- AI Companion Chat ---
export const chatWithCompanion = async (message) => {
  const response = await API.post('/companion/chat', { message });
  return response.data;
};

export const getCompanionKnowledgeTags = async () => {
  const response = await API.get('/companion/tags');
  return response.data;
};

// --- Location Tracking, Geofencing & Journey Map ---
export const logLocation = async (locationData) => {
  const response = await API.post('/locations/log', locationData);
  return response.data;
};

export const getCurrentLocationStatus = async () => {
  const response = await API.get('/locations/current');
  return response.data;
};

export const getLocationHistory = async (date = 'today') => {
  const response = await API.get('/locations/history', { params: { date } });
  return response.data;
};

export const getGeofence = async () => {
  const response = await API.get('/locations/geofence');
  return response.data;
};

export const updateGeofence = async (geofenceData) => {
  const response = await API.post('/locations/geofence', geofenceData);
  return response.data;
};

export const getReturnHomeRoute = async () => {
  const response = await API.get('/locations/return-route');
  return response.data;
};

export const clearLocationHistory = async (date = 'today') => {
  const response = await API.delete('/locations/history', { params: { date } });
  return response.data;
};

// --- Medications ---
export const getTodayMedications = async () => {
  const response = await API.get('/medications/today');
  return response.data;
};

export const takeMedication = async (id) => {
  const response = await API.post(`/medications/${id}/take`);
  return response.data;
};

export const undoMedication = async (id) => {
  const response = await API.post(`/medications/${id}/undo`);
  return response.data;
};

export const getAllMedications = async () => {
  const response = await API.get('/medications/');
  return response.data;
};

export const createMedication = async (medData) => {
  const response = await API.post('/medications/', medData);
  return response.data;
};

export const deleteMedication = async (id) => {
  const response = await API.delete(`/medications/${id}`);
  return response.data;
};

// --- Routine & Calendar ---
export const getCalendarRoutines = async () => {
  const response = await API.get('/calendar/routines');
  return response.data;
};

export const createCalendarRoutine = async (routineData) => {
  const response = await API.post('/calendar/routines', routineData);
  return response.data;
};

const cleanNumericId = (id) => {
  if (id === null || id === undefined) return id;
  if (typeof id === 'object') return id.raw_id ?? id.id ?? id.source_id;
  if (typeof id === 'string' && id.includes('-')) {
    const parts = id.split('-');
    return parts[parts.length - 1];
  }
  return id;
};

export const updateCalendarRoutine = async (id, routineData) => {
  const cleanId = cleanNumericId(id);
  const response = await API.put(`/calendar/routines/${cleanId}`, routineData);
  return response.data;
};

export const deleteCalendarRoutine = async (id) => {
  const cleanId = cleanNumericId(id);
  const response = await API.delete(`/calendar/routines/${cleanId}`);
  return response.data;
};

export const reorderCalendarRoutines = async (routineIds) => {
  const response = await API.post('/calendar/routines/reorder', { routine_ids: routineIds });
  return response.data;
};

export const toggleCalendarRoutineEnabled = async (id) => {
  const cleanId = cleanNumericId(id);
  const response = await API.post(`/calendar/routines/${cleanId}/toggle-enabled`);
  return response.data;
};

export const createRoutineException = async (id, dateStr, exceptionData) => {
  const cleanId = cleanNumericId(id);
  const response = await API.post(`/calendar/routines/${cleanId}/exception`, exceptionData, {
    params: { date_str: dateStr },
  });
  return response.data;
};

export const deleteRoutineException = async (id, dateStr) => {
  const cleanId = cleanNumericId(id);
  const response = await API.delete(`/calendar/routines/${cleanId}/exception/${dateStr}`);
  return response.data;
};

export const getCalendarEvents = async (params = {}) => {
  const response = await API.get('/calendar/events', { params });
  return response.data;
};

export const createCalendarEvent = async (eventData) => {
  const response = await API.post('/calendar/events', eventData);
  return response.data;
};

export const getCalendarEventDetail = async (id) => {
  const cleanId = cleanNumericId(id);
  const response = await API.get(`/calendar/events/${cleanId}`);
  return response.data;
};

export const updateCalendarEvent = async (id, eventData) => {
  const cleanId = cleanNumericId(id);
  const response = await API.put(`/calendar/events/${cleanId}`, eventData);
  return response.data;
};

export const deleteCalendarEvent = async (id) => {
  const cleanId = cleanNumericId(id);
  const response = await API.delete(`/calendar/events/${cleanId}`);
  return response.data;
};

export const getMergedSchedule = async (dateStr) => {
  const response = await API.get('/calendar/schedule', { params: { date: dateStr } });
  return response.data;
};

export const getDueReminders = async () => {
  const response = await API.get('/calendar/reminders/due');
  return response.data;
};

export const getAllReminders = async (status = 'pending') => {
  const response = await API.get('/calendar/reminders', { params: { status } });
  return response.data;
};

export const deliverReminder = async (id) => {
  const response = await API.post(`/calendar/reminders/${id}/deliver`);
  return response.data;
};

export const dismissReminder = async (id) => {
  const response = await API.post(`/calendar/reminders/${id}/dismiss`);
  return response.data;
};

// --- Memory Quiz System ---
export const getQuizAvailability = async (patientId = null) => {
  const params = patientId ? { patient_id: patientId } : {};
  const response = await API.get('/quiz/availability', { params });
  return response.data;
};

export const createQuizSession = async (sessionData) => {
  const response = await API.post('/quiz/sessions', sessionData);
  return response.data;
};

export const getQuizSession = async (sessionId) => {
  const cleanId = cleanNumericId(sessionId);
  const response = await API.get(`/quiz/sessions/${cleanId}`);
  return response.data;
};

export const submitQuizAnswer = async (sessionId, answer) => {
  const cleanId = cleanNumericId(sessionId);
  const response = await API.post(`/quiz/sessions/${cleanId}/answer`, { answer });
  return response.data;
};

export const requestQuizHint = async (sessionId) => {
  const cleanId = cleanNumericId(sessionId);
  const response = await API.post(`/quiz/sessions/${cleanId}/hint`);
  return response.data;
};

export const revealQuizAnswer = async (sessionId) => {
  const cleanId = cleanNumericId(sessionId);
  const response = await API.post(`/quiz/sessions/${cleanId}/reveal`);
  return response.data;
};

export const skipQuizQuestion = async (sessionId) => {
  const cleanId = cleanNumericId(sessionId);
  const response = await API.post(`/quiz/sessions/${cleanId}/skip`);
  return response.data;
};

export const nextQuizQuestion = async (sessionId) => {
  const cleanId = cleanNumericId(sessionId);
  const response = await API.post(`/quiz/sessions/${cleanId}/next`);
  return response.data;
};

export const getQuizHistory = async (limit = 10) => {
  const response = await API.get('/quiz/history', { params: { limit } });
  return response.data;
};