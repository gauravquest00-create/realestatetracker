import { enqueueOfflineMutation } from '../../utils/offlineSync';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

function getStoredToken() {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('ret_auth_token') || sessionStorage.getItem('ret_auth_token') || '';
}

export function setStoredToken(token, remember = false) {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('ret_auth_token');
  sessionStorage.removeItem('ret_auth_token');
  if (!token) return;
  if (remember) localStorage.setItem('ret_auth_token', token);
  else sessionStorage.setItem('ret_auth_token', token);
}

export function clearStoredToken() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('ret_auth_token');
  sessionStorage.removeItem('ret_auth_token');
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, isFormData = false, allowOfflineQueue = false, responseType = 'json' } = options;
  const headers = {};
  const token = getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!isFormData && body !== undefined) headers['Content-Type'] = 'application/json';

  if (typeof navigator !== 'undefined' && !navigator.onLine && method !== 'GET' && allowOfflineQueue) {
    enqueueOfflineMutation({ path, method, body });
    return { success: true, offlineQueued: true, message: 'Saved offline — will sync automatically when online.' };
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  if (res.status === 401 && typeof window !== 'undefined' && !path.includes('/auth/login')) {
    clearStoredToken();
    window.dispatchEvent(new CustomEvent('ret:unauthorized'));
  }

  if (responseType === 'blob') {
    if (!res.ok) throw new Error('Download failed.');
    return res.blob();
  }

  const data = await res.json().catch(() => ({ success: false, message: 'Invalid server response' }));
  if (!res.ok || data.success === false) {
    const err = new Error(data.message || 'Request failed');
    err.status = res.status;
    err.errors = data.errors;
    throw err;
  }
  return data;
}

export const apiClient = {
  get: (path, opts) => apiRequest(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => apiRequest(path, { ...opts, method: 'POST', body }),
  put: (path, body, opts) => apiRequest(path, { ...opts, method: 'PUT', body }),
  patch: (path, body, opts) => apiRequest(path, { ...opts, method: 'PATCH', body }),
  delete: (path, opts) => apiRequest(path, { ...opts, method: 'DELETE' }),
  download: (path) => apiRequest(path, { method: 'GET', responseType: 'blob' }),
};
