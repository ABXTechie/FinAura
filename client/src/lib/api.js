import axios from 'axios';

export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000').replace(/\/$/, '');

export const api = axios.create({ baseURL: `${API_URL}/api`, timeout: 25000 });

let tokenGetter = null;
export function setTokenGetter(fn) {
  tokenGetter = fn;
}

api.interceptors.request.use(async (config) => {
  if (tokenGetter && !config.url.startsWith('/demo')) {
    const token = await tokenGetter();
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

/** Normalises API errors into Error objects with a friendly message. */
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const body = err.response?.data;
    const e = new Error(
      body?.error?.message || (err.code === 'ECONNABORTED' ? 'The server took too long to respond.' : err.response ? 'Request failed.' : 'Could not reach the FinAura server.'),
    );
    e.status = err.response?.status || 0;
    e.code = body?.error?.code || (err.response ? 'HTTP_ERROR' : 'NETWORK_ERROR');
    e.details = body?.error?.details;
    return Promise.reject(e);
  },
);

export const unwrap = (p) => p.then((r) => r.data.data);
