import { apiClient } from './apiClient';
export const followUpApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/follow-ups${qs ? `?${qs}` : ''}`);
  },
  getOne: (id) => apiClient.get(`/follow-ups/${id}`),
  create: (payload) => apiClient.post('/follow-ups', payload, { allowOfflineQueue: true }),
  update: (id, payload) => apiClient.put(`/follow-ups/${id}`, payload),
  remove: (id) => apiClient.delete(`/follow-ups/${id}`),
};
