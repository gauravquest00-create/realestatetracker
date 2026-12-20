import { apiClient } from './apiClient';
export const reportApi = {
  getDaily: (date) => apiClient.get(`/daily-tracker${date ? `?date=${date}` : ''}`),
  submitDaily: (payload) => apiClient.post('/daily-tracker/submit', payload),
  history: (limit = 30) => apiClient.get(`/daily-tracker/history?limit=${limit}`),
};
