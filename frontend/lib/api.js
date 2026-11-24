// Public read API, used by server components. Cached briefly to keep CPU low on shared hosting.
import { API_URL } from './site';

const REVALIDATE = 30;

async function get(path) {
  const res = await fetch(`${API_URL}${path}`, { next: { revalidate: REVALIDATE } });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status} on ${path}`);
  return res.json();
}

const qs = (params) => {
  const p = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

// Every getter degrades to an empty result if the API is down, so pages still render.
export async function getGames(params = {}) {
  try { return (await get(`/games${qs(params)}`)) || { total: 0, games: [] }; } catch { return { total: 0, games: [] }; }
}
export async function getGame(slug) {
  try { return await get(`/games/${encodeURIComponent(slug)}`); } catch { return null; }
}
export async function getGenres() {
  try { return (await get('/genres'))?.genres || []; } catch { return []; }
}
export async function getSettings() {
  try {
    return (await get('/settings')) || { adsEnabled: false };
  } catch { return { adsEnabled: false }; }
}
