// API helper - talks to Express backend

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';
export const API_ORIGIN = API_BASE.replace(/\/api\/?$/, '');

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    cache: 'no-store',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// Resolve uploaded file URL (backend returns paths like /uploads/<id>/file.png)
export const fileUrl = (p) => (p ? (p.startsWith('http') ? p : `${API_ORIGIN}${p}`) : null);

// Games
export const getGames = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`/games${qs ? '?' + qs : ''}`);
};
export const getGame = (id) => request(`/games/${id}`);
export const publishGameJson = (data) =>
  request('/games', { method: 'POST', body: JSON.stringify(data) });

// Multipart upload — accepts FormData directly
export const publishGame = (formData) =>
  request('/games', { method: 'POST', body: formData });

// Jams
export const getJams = (params = {}) => {
  const qs = new URLSearchParams(params).toString();
  return request(`/jams${qs ? '?' + qs : ''}`);
};
export const getJam = (id) => request(`/jams/${id}`);

// Developers
export const getDevelopers = () => request('/developers');
export const getDeveloper = (id) => request(`/developers/${id}`);

// Misc
export const getCategories = () => request('/categories');
export const getThreads = (cat) => request(`/threads${cat ? '?cat=' + cat : ''}`);
export const createThread = (data) =>
  request('/threads', { method: 'POST', body: JSON.stringify(data) });
export const getReviews = () => request('/reviews');
export const login = (payload) =>
  request('/auth/login', { method: 'POST', body: JSON.stringify(payload) });
