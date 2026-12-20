import { apiClient } from './apiClient';

export const importExportApi = {
  uploadFile: (file, targetModule = 'prospects') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('targetModule', targetModule);
    return apiClient.post('/data/import/upload', formData, { isFormData: true });
  },
  previewMapping: (jobId, mapping) => apiClient.post(`/data/import/${jobId}/preview`, { mapping }),
  confirmImport: (jobId, payload) => apiClient.post(`/data/import/${jobId}/confirm`, payload),
  listJobs: () => apiClient.get('/data/import/jobs'),
  exportFile: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.download(`/data/export?${qs}`);
  },
  downloadBackup: () => apiClient.download('/data/backup'),
  restoreBackup: (backup, confirmRestore = false) =>
    apiClient.post('/data/restore', { backup, confirmRestore }),
};
