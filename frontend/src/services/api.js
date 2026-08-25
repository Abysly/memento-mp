import axios from 'axios';

// 1. Define the API constant first
const API = axios.create({
  baseURL: 'http://localhost:8000/api/v1',
});

// 2. Use it in your export functions
export const getMemories = async () => {
  const response = await API.get('/memories/');
  return response.data;
};

export const createMemory = async (memoryData) => {
  const response = await API.post('/memories/', memoryData);
  return response.data;
};