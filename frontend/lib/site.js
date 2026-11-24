// Central place for URLs. NEXT_PUBLIC_* values are inlined at build time.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
export const API_ORIGIN = API_URL.replace(/\/api$/, '');
// Where extracted games are served from (play.enzarcade.com in production).
export const GAMES_URL = (process.env.NEXT_PUBLIC_GAMES_URL || `${API_ORIGIN}/g`).replace(/\/$/, '');
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || '';
export const SITE_NAME = 'Enz Arcade';

export const fileUrl = (p) => (p ? (p.startsWith('http') ? p : `${API_ORIGIN}${p}`) : '');
export const gameFrameUrl = (slug) => `${GAMES_URL}/${slug}/index.html`;
export const playUrl = (slug) => `/play/${slug}`;

export function formatBytes(n) {
  if (!n) return '';
  const mb = n / 1048576;
  return mb >= 1 ? `${mb.toFixed(mb >= 100 ? 0 : 1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
}
export function formatCount(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(n || 0);
}
