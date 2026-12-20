import { apiClient } from './apiClient';
export const performanceApi = {
  getAnalytics: (range = 'weekly') => apiClient.get(`/performance?range=${range}`),
  triggerWeeklyAudit: () => apiClient.post('/performance/audit-now'),
};
