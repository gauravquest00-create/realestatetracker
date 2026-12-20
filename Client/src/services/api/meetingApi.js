import { apiClient } from './apiClient';
export const meetingApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/meetings${qs ? `?${qs}` : ''}`);
  },
  create: (payload) => apiClient.post('/meetings', payload),
  update: (id, payload) => apiClient.put(`/meetings/${id}`, payload),
  remove: (id) => apiClient.delete(`/meetings/${id}`),
};
