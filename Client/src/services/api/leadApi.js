import { apiClient } from './apiClient';
export const leadApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/leads${qs ? `?${qs}` : ''}`);
  },
  getOne: (id) => apiClient.get(`/leads/${id}`),
  update: (id, payload) => apiClient.put(`/leads/${id}`, payload),
  scheduleStage: (id, payload) => apiClient.post(`/leads/${id}/schedule-stage`, payload),
  addNote: (id, note) => apiClient.post(`/leads/${id}/notes`, { note }),
};
