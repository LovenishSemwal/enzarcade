// First-party cookies for the site. Nothing here identifies a person.
export const CONSENT = 'enz_consent'; // "all" or "essential"
export const SEEN = 'enz_seen';       // pages already counted for this browser (1 year)
export const VISIT = 'enz_visit';     // pages already counted in this browser session
export const YEAR = 31536000;

export function readCookie(name) {
  const hit = document.cookie.split('; ').find((c) => c.startsWith(name + '='));
  return hit ? decodeURIComponent(hit.slice(name.length + 1)) : null;
}

// Without maxAge the cookie ends with the browser session; maxAge 0 deletes it.
export function writeCookie(name, value, maxAge) {
  const age = maxAge === undefined ? '' : `; Max-Age=${maxAge}`;
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${age}${secure}`;
}

export const readList = (name) => new Set((readCookie(name) || '').split('|').filter(Boolean));
