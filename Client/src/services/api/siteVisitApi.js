import { apiClient } from './apiClient';
export const siteVisitApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/site-visits${qs ? `?${qs}` : ''}`);
  },
  getOne: (id) => apiClient.get(`/site-visits/${id}`),
  create: (payload) => apiClient.post('/site-visits', payload),
  update: (id, payload) => apiClient.put(`/site-visits/${id}`, payload),
  remove: (id) => apiClient.delete(`/site-visits/${id}`),
};
