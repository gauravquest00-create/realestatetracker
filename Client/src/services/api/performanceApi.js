import { apiClient } from './apiClient';

export const performanceApi = {
  getAnalytics: (params = 'weekly') => {
    if (typeof params === 'string') {
      return apiClient.get(`/performance?range=${encodeURIComponent(params)}`);
    }
    const qs = new URLSearchParams();
    if (params.range) qs.set('range', params.range);
    if (params.cycle) qs.set('cycle', params.cycle);
    if (params.weekDate) qs.set('weekDate', params.weekDate);
    return apiClient.get(`/performance?${qs.toString()}`);
  },
  getDayRecap: (date) => apiClient.get(`/performance/day${date ? `?date=${encodeURIComponent(date)}` : ''}`),
  getWeekDetail: (weekKey) => apiClient.get(`/performance/week/${encodeURIComponent(weekKey)}`),
  publishWeek: (weekKey, publishNote = '') =>
    apiClient.post(`/performance/week/${encodeURIComponent(weekKey)}/publish`, { publishNote }),
  publishCurrentWeek: (payload = {}) => apiClient.post('/performance/publish', payload),
  triggerWeeklyAudit: () => apiClient.post('/performance/audit-now'),
};
