import { apiClient } from './apiClient';
export const dealApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/deals${qs ? `?${qs}` : ''}`);
  },
  create: (payload) => apiClient.post('/deals', payload),
  update: (id, payload) => apiClient.put(`/deals/${id}`, payload),
  remove: (id) => apiClient.delete(`/deals/${id}`),
};
