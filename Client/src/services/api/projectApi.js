import { apiClient } from './apiClient';
export const projectApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/projects${qs ? `?${qs}` : ''}`);
  },
  create: (payload) => apiClient.post('/projects', payload),
  update: (id, payload) => apiClient.put(`/projects/${id}`, payload),
  remove: (id) => apiClient.delete(`/projects/${id}`),
};
