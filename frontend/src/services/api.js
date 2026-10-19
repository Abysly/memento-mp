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