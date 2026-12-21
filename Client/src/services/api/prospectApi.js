import { apiClient } from './apiClient';
export const prospectApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/prospects${qs ? `?${qs}` : ''}`);
  },
  getOne: (id) => apiClient.get(`/prospects/${id}`),
  create: (payload) => apiClient.post('/prospects', payload, { allowOfflineQueue: true }),
  update: (id, payload) => apiClient.put(`/prospects/${id}`, payload),
  addNote: (id, note) => apiClient.post(`/prospects/${id}/notes`, { note }),
  convertToLead: (id, payload) => apiClient.post(`/prospects/${id}/convert`, payload),
  markLost: (id, reason = '') => apiClient.post(`/prospects/${id}/mark-lost`, { reason }),
  restore: (id) => apiClient.post(`/prospects/${id}/restore`),
  remove: (id) => apiClient.delete(`/prospects/${id}`),
};
