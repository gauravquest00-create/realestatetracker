import { apiClient } from './apiClient';
export const settingsApi = {
  get: () => apiClient.get('/settings'),
  update: (payload) => apiClient.put('/settings', payload),
};
