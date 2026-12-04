import axios from 'axios';

const STORAGE_KEY = 'auth-storage';
const AUTH_ENDPOINTS = ['/auth/login', '/auth/register'];

/** Token is read from persisted storage on every request, so it is available on the very first render after a reload. */
export const getToken = () => {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}')?.state?.token || null;
  } catch {
    return null;
  }
};

export const handleUnauthorized = () => {
  localStorage.removeItem(STORAGE_KEY);
  if (window.location.pathname !== '/auth') window.location.assign('/auth');
};

const api = axios.create({ baseURL: '/api', timeout: 30000 });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || '';
    // A wrong password on the login form is not an expired session.
    if (error.response?.status === 401 && !AUTH_ENDPOINTS.some((e) => url.endsWith(e))) {
      handleUnauthorized();
    }
    return Promise.reject(error);
  }
);

export const apiErrorMessage = (err, fallback = 'Something went wrong') => {
  if (err?.response?.data?.error) return err.response.data.error;
  if (err?.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
  if (err?.message === 'Network Error') return 'Cannot reach the server. Check your connection.';
  return fallback;
};

export default api;
