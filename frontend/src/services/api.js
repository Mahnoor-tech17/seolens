import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  timeout: 30000,
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const url = err.config?.url || '';
    if (err.response?.status === 401 && !url.startsWith('/auth/')) {
      window.dispatchEvent(new Event('seolens:unauthorized'));
    }
    return Promise.reject(err);
  }
);

export function getErrorMessage(err) {
  if (err?.response) {
    const data = err.response.data;
    if (data?.details?.length) return data.details.join('. ');
    if (data?.message) return data.message;
    return `Request failed (${err.response.status})`;
  }
  if (err?.code === 'ECONNABORTED') return 'The server took too long to respond.';
  return 'Could not reach the server. Check that the API is running.';
}

const unwrap = (promise) => promise.then((res) => res.data);

export const authApi = {
  me: () => unwrap(api.get('/auth/me')),
  login: (body) => unwrap(api.post('/auth/login', body)),
  signup: (body) => unwrap(api.post('/auth/signup', body)),
  logout: () => unwrap(api.post('/auth/logout')),
  updateProfile: (body) => unwrap(api.put('/auth/profile', body)),
};

export const websitesApi = {
  list: () => unwrap(api.get('/websites')),
  create: (body) => unwrap(api.post('/websites', body)),
  update: (id, body) => unwrap(api.put(`/websites/${id}`, body)),
  remove: (id) => unwrap(api.delete(`/websites/${id}`)),
};

export const auditsApi = {
  list: (params) => unwrap(api.get('/audits', { params })),
  get: (id) => unwrap(api.get(`/audits/${id}`)),
  status: (id) => unwrap(api.get(`/audits/${id}/status`)),
  create: (body) => unwrap(api.post('/audits', body)),
  compare: (a, b) => unwrap(api.get('/audits/compare', { params: { a, b } })),
};