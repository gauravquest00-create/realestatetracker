import { apiClient } from './apiClient';
export const activityApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '')).toString();
    return apiClient.get(`/activities${qs ? `?${qs}` : ''}`);
  },
};
