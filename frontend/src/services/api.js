import axios from 'axios';

// Keep API and uploaded media requests on the same origin as the app. Vite
// forwards them to FastAPI during local development, avoiding mixed content
// when the app is opened over HTTPS on a phone.
export const API_BASE_URL = '/api/v1';
const API = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

export const formatImageUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('https://')) {
    return url;
  }
  // Backend media URLs can be relative or absolute. Route local backend URLs
  // through Vite so HTTPS pages never request an insecure HTTP resource.
  if (url.startsWith('http://')) {
    try {
      const parsed = new URL(url);
      if (parsed.port === '8000') return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      // Keep malformed external URLs unchanged so the browser reports them.
    }
    return url;
  }
  return url;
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

export const updateMemory = async (id, memoryData) => {
  const response = await API.put(`/memories/${id}`, memoryData);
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

export const getRecognizedPersonPhotos = async (personId) => {
  const response = await API.get(`/people/${personId}/recognized-photos`);
  return response.data;
};

export const getPhotos = async () => {
  const response = await API.get('/photos/');
  return response.data;
};

export const uploadPhotos = async (files, { album = 'Uploads', capturedAt } = {}) => {
  const formData = new FormData();
  files.forEach((file) => formData.append('files', file));
  formData.append('album', album);
  if (capturedAt) formData.append('captured_at', capturedAt);
  const response = await API.post('/photos/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const deleteUploadedPhoto = async (photoId) => {
  const response = await API.delete(`/photos/${photoId}`);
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

export const updatePerson = async (id, personData) => {
  const response = await API.put(`/people/${id}`, personData);
  return response.data;
};

export const deletePerson = async (id) => {
  const response = await API.delete(`/people/${id}`);
  return response.data;
};

export const uploadPersonPhoto = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await API.post('/people/upload-photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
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

export const verifyCaregiverPin = async (pin) => {
  const response = await API.post('/orientation/caregiver-pin/verify', { pin });
  return response.data;
};

export const setupCaregiverPin = async (newPin) => {
  const response = await API.post('/orientation/caregiver-pin/setup', { new_pin: newPin });
  return response.data;
};

export const changeCaregiverPin = async (currentPin, newPin) => {
  const response = await API.post('/orientation/caregiver-pin/change', {
    current_pin: currentPin,
    new_pin: newPin,
  });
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

export const resetPatientData = async (confirmText = 'DELETE') => {
  const response = await API.post('/orientation/reset-patient-data', {
    confirm_text: confirmText,
    confirm: confirmText,
  });
  return response.data;
};

export const uploadProfileAvatar = async (file) => {
  const formData = new FormData();
  formData.append('file', file);
  const response = await API.post('/orientation/upload-avatar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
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

export const getReturnHomeRoute = async (origin) => {
  const response = await API.get('/locations/return-route', { params: origin || {} });
  return response.data;
};

export const clearLocationHistory = async (date = 'today') => {
  const response = await API.delete('/locations/history', { params: { date } });
  return response.data;
};

export const getLocationMarkers = async () => (await API.get('/locations/markers')).data;
export const clearLocationMarker = async (sourceType, sourceId) => (await API.delete(`/locations/markers/${sourceType}/${sourceId}`)).data;

// --- Medications ---
export const getTodayMedications = async (dateStr) => {
  const response = await API.get('/medications/today', { params: dateStr ? { date_str: dateStr } : {} });
  return response.data;
};

export const getMedicationHistory = async (days = 30) => {
  const response = await API.get('/medications/history', { params: { days } });
  return response.data;
};

// --- Daily mood check-ins ---
export const getMoodCheckIns = async ({ startDate, endDate } = {}) => {
  const params = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  const response = await API.get('/mood-checkins', { params });
  return response.data;
};

export const createMoodCheckIn = async (checkIn) => {
  const response = await API.post('/mood-checkins', checkIn);
  return response.data;
};

export const takeMedication = async (id, dateStr) => {
  const response = await API.post(`/medications/${id}/take`, null, { params: dateStr ? { date_str: dateStr } : {} });
  return response.data;
};

export const missMedication = async (id, dateStr) => {
  const response = await API.post(`/medications/${id}/miss`, null, { params: dateStr ? { date_str: dateStr } : {} });
  return response.data;
};

export const undoMedication = async (id, dateStr) => {
  const response = await API.post(`/medications/${id}/undo`, null, { params: dateStr ? { date_str: dateStr } : {} });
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

export const getDueReminders = async (localNow) => {
  const response = await API.get('/calendar/reminders/due', {
    params: localNow ? { local_now: localNow } : {},
  });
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

// --- Face Recognition (Caregiver Workflow) ---

/**
 * Upload one or more photos for face detection + identity suggestion.
 * Returns { images_requested, faces_returned, errors, results, pending_clusters_created }
 */
export const uploadPhotosForRecognition = async (files) => {
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  const response = await API.post('/recognition/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120000, // model inference can be slow
  });
  return response.data;
};

/** List all faces currently awaiting caregiver review. */
export const getPendingFaces = async () => {
  const response = await API.get('/recognition/faces/pending');
  return response.data;
};

/** URL to a cropped JPEG of a specific face (use as <img src={...}> directly). */
export const getFaceCropUrl = (faceId) =>
  `/api/v1/recognition/faces/${encodeURIComponent(faceId)}/crop`;

/** List all known people in the face recognition store. */
export const getRecognitionPeople = async () => {
  const response = await API.get('/recognition/people');
  return response.data;
};

export const resetRecognitionStore = async () => {
  const response = await API.delete('/recognition/store');
  return response.data;
};

/** Confirm a suggested identity match after caregiver review. */
export const confirmFaceMatch = async (faceId, personId) => {
  const formData = new FormData();
  formData.append('person_id', personId);
  const response = await API.post(
    `/recognition/faces/${encodeURIComponent(faceId)}/confirm-match`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return response.data;
};

/** Name an unknown face, creating a new person record if needed. */
export const confirmUnknownFace = async (faceId, name, relationship = '', lovedOneId = null, createLovedOne = false) => {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('relationship', relationship);
  if (lovedOneId) formData.append('loved_one_id', lovedOneId);
  if (createLovedOne) formData.append('create_loved_one', 'true');
  const response = await API.post(
    `/recognition/faces/${encodeURIComponent(faceId)}/confirm-unknown`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return response.data;
};

/** Mark a face as the patient after caregiver verification. */
export const confirmFaceAsPatient = async (faceId) => {
  const response = await API.post(
    `/recognition/faces/${encodeURIComponent(faceId)}/confirm-patient`
  );
  return response.data;
};

/** List all pending unknown-face clusters. */
export const getPendingClusters = async () => {
  const response = await API.get('/recognition/clusters');
  return response.data;
};

/** Get face details for a specific cluster (for individual review). */
export const getClusterDetails = async (clusterId) => {
  const response = await API.get(
    `/recognition/clusters/${encodeURIComponent(clusterId)}`
  );
  return response.data;
};

/**
 * Bulk-confirm a cluster after explicit caregiver review.
 * caregiver_reviewed must be true (set by UI only after the caregiver clicks confirm).
 */
export const confirmCluster = async (clusterId, name, relationship = '') => {
  const formData = new FormData();
  formData.append('name', name);
  formData.append('relationship', relationship);
  formData.append('caregiver_reviewed', 'true');
  const response = await API.post(
    `/recognition/clusters/${encodeURIComponent(clusterId)}/confirm`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } }
  );
  return response.data;
};

/**
 * Dismiss / remove an unneeded face so it no longer appears in review.
 */
export const dismissFace = async (faceId) => {
  const response = await API.delete(`/recognition/faces/${encodeURIComponent(faceId)}`);
  return response.data;
};

/**
 * Dismiss all currently pending faces in bulk.
 */
export const dismissAllPendingFaces = async () => {
  const response = await API.post('/recognition/faces/dismiss-all');
  return response.data;
};

/**
 * Dismiss an entire pending cluster and all its faces.
 */
export const dismissCluster = async (clusterId) => {
  const response = await API.delete(`/recognition/clusters/${encodeURIComponent(clusterId)}`);
  return response.data;
};
