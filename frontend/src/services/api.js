import axios from 'axios';

export const getApiBaseUrl = () => {
  const configured = import.meta.env.VITE_API_URL;
  if (configured) {
    const trimmed = configured.replace(/\/+$/, '');
    return trimmed.endsWith('/api') ? trimmed : `${trimmed}/api`;
  }
  return `http://${window.location.hostname}:5000/api`;
};

export const getSocketBaseUrl = () => {
  const configured = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_API_URL;
  if (configured) {
    return configured.replace(/\/+$/, '').replace(/\/api$/, '');
  }
  return `http://${window.location.hostname}:5000`;
};

const api = axios.create({
  baseURL: getApiBaseUrl(),
  headers: {
    'Content-Type': 'application/json'
  },
  timeout: 15000
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('blink_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default api;
