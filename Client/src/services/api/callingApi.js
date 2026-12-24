import { apiClient } from './apiClient';

export const callingApi = {
  listSheets: () => apiClient.get('/calling/sheets'),
  connectGoogleSheet: (payload) => apiClient.post('/calling/sheets/google', payload),
  syncSheet: (id) => apiClient.post(`/calling/sheets/${id}/sync`),
  retrySync: (id) => apiClient.post(`/calling/sheets/${id}/retry-sync`),
  deleteSheet: (id) => apiClient.delete(`/calling/sheets/${id}`),
  importFile: (formData) => apiClient.upload('/calling/sheets/import', formData),
  listRecords: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/calling/records${qs ? `?${qs}` : ''}`);
  },
  updateRecord: (id, payload) => apiClient.put(`/calling/records/${id}`, payload),
  convertToProspect: (id, payload = {}) => apiClient.post(`/calling/records/${id}/convert`, payload),
};
