import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const TAB_TOKEN_KEY = 'fiit_tab_token';

api.interceptors.request.use((config) => {
  config.headers['X-Tab-Auth'] = '1';
  const token = sessionStorage.getItem(TAB_TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use((response) => {
  if (response.config?.url?.includes('/auth/login') && response.data?.token) {
    sessionStorage.setItem(TAB_TOKEN_KEY, response.data.token);
  }
  return response;
});

export function clearTabToken() {
  sessionStorage.removeItem(TAB_TOKEN_KEY);
}

export function getApiErrorMessage(err, fallback = 'An unexpected error occurred') {
  if (err?.response?.data?.error?.message) {
    return err.response.data.error.message;
  }
  if (err?.response?.status >= 500) {
    return 'Server is starting up or temporarily unavailable. Please try again in a moment.';
  }
  return err?.message || fallback;
}
