// ADMIN DISABLED: games are added through code (backend/scripts/add-game.js).
// To restore, uncomment this file. See README, "Admin (disabled)".
// const crypto = require('crypto');
// const config = require('../config');
// const { audit } = require('./audit');
// const { verifyTotp } = require('./totp');
//
// const COOKIE = 'enz_admin';
// const IDLE_MS = 30 * 60 * 1000;          // signed out after 30 minutes of inactivity
// const ABSOLUTE_MS = 12 * 60 * 60 * 1000; // and always after 12 hours
// const CHALLENGE_TTL_MS = 5 * 60 * 1000;
// const CODE_MAX_TRIES = 5;
//
// const enabled = () => Boolean(config.ADMIN_EMAIL && config.ADMIN_PASSWORD_HASH && config.ADMIN_TOTP_SECRET && config.SESSION_SECRET.length >= 24);
// const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
// const safeEqual = (a, b) => crypto.timingSafeEqual(sha(a), sha(b));
// const hmac = (s) => crypto.createHmac('sha256', config.SESSION_SECRET).update(String(s)).digest('hex');
// const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// const uaHash = (req) => sha(req.headers['user-agent'] || '').toString('hex');
//
// // ---------- password ----------
// function verifyPassword(password) {
//   // Always does the full scrypt work, so timing never reveals whether the email was right.
//   const [alg, n, salt, hash] = config.ADMIN_PASSWORD_HASH.split(':');
//   if (alg !== 'scrypt') return false;
//   const N = Number(n);
//   const derived = crypto.scryptSync(String(password), Buffer.from(salt, 'base64url'), 64, { N, r: 8, p: 1, maxmem: 256 * N * 8 });
//   const expected = Buffer.from(hash, 'base64url');
//   return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
// }
//
// // ---------- lockouts ----------
// const byIp = new Map();            // ip -> { count, until }
// const global = { count: 0, windowEnd: 0, until: 0 };
// const IP_LIMIT = 5, IP_LOCK_MS = 15 * 60 * 1000;
// const GLOBAL_LIMIT = 20, GLOBAL_WINDOW_MS = 60 * 60 * 1000, GLOBAL_LOCK_MS = 30 * 60 * 1000;
//
// function lockedFor(req) {
//   const now = Date.now();
//   if (global.until > now) return global.until - now;
//   const r = byIp.get(req.ip);
//   return r && r.until > now ? r.until - now : 0;
// }
// function recordFailure(req) {
//   const now = Date.now();
//   const r = byIp.get(req.ip) || { count: 0, until: 0, reset: now + IP_LOCK_MS };
//   if (r.reset < now) { r.count = 0; r.reset = now + IP_LOCK_MS; }
//   r.count += 1;
//   if (r.count >= IP_LIMIT) { r.until = now + IP_LOCK_MS; r.count = 0; }
//   byIp.set(req.ip, r);
//   if (global.windowEnd < now) { global.count = 0; global.windowEnd = now + GLOBAL_WINDOW_MS; }
//   global.count += 1;
//   if (global.count >= GLOBAL_LIMIT) { global.until = now + GLOBAL_LOCK_MS; global.count = 0; }
// }
// const recordSuccess = (req) => byIp.delete(req.ip);
//
// // ---------- step 1: email + password; step 2: authenticator code ----------
// const challenges = new Map(); // id -> { exp, tries, ua }
// let lastTotpCounter = 0;      // a code can be used only once
//
// async function startLogin(req, email, password) {
//   const emailOk = safeEqual(String(email || '').trim().toLowerCase(), config.ADMIN_EMAIL);
//   const passOk = verifyPassword(String(password || '').slice(0, 200));
//   if (!(emailOk && passOk)) {
//     recordFailure(req);
//     audit('login_failed', req);
//     await sleep(400 + crypto.randomInt(0, 400));
//     return null;
//   }
//   const id = crypto.randomBytes(24).toString('hex');
//   challenges.set(id, { exp: Date.now() + CHALLENGE_TTL_MS, tries: 0, ua: uaHash(req) });
//   audit('password_ok', req);
//   return { challenge: id };
// }
//
// function verifyCode(req, id, code) {
//   const ch = challenges.get(id);
//   if (!ch || ch.ua !== uaHash(req) || ch.exp < Date.now()) { challenges.delete(id); return false; }
//   ch.tries += 1;
//   const counter = verifyTotp(config.ADMIN_TOTP_SECRET, String(code || '').replace(/\D/g, '').slice(0, 6), lastTotpCounter);
//   if (counter) { lastTotpCounter = counter; challenges.delete(id); return true; }
//   if (ch.tries >= CODE_MAX_TRIES) challenges.delete(id);
//   recordFailure(req);
//   audit('code_failed', req);
//   return false;
// }
//
// // ---------- sessions (server side, revocable) ----------
// const sessions = new Map(); // id -> { created, seen, ua }
//
// const cookieOpts = () => ({
//   httpOnly: true,
//   sameSite: 'strict',
//   secure: config.PROD,
//   domain: config.COOKIE_DOMAIN,
//   path: '/',
// });
//
// function createSession(req, res) {
//   const id = crypto.randomBytes(32).toString('hex');
//   sessions.set(id, { created: Date.now(), seen: Date.now(), ua: uaHash(req) });
//   res.cookie(COOKIE, id, { ...cookieOpts(), maxAge: ABSOLUTE_MS });
//   recordSuccess(req);
//   audit('login_ok', req);
// }
// function destroySession(req, res) {
//   sessions.delete(readCookie(req, COOKIE));
//   res.clearCookie(COOKIE, cookieOpts());
// }
//
// function readCookie(req, name) {
//   for (const part of (req.headers.cookie || '').split(';')) {
//     const i = part.indexOf('=');
//     if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
//   }
//   return null;
// }
//
// function currentSession(req) {
//   const id = readCookie(req, COOKIE);
//   const s = id && sessions.get(id);
//   if (!s) return null;
//   const now = Date.now();
//   if (now - s.created > ABSOLUTE_MS || now - s.seen > IDLE_MS || s.ua !== uaHash(req)) { sessions.delete(id); return null; }
//   s.seen = now;
//   return s;
// }
//
// // Every admin request: valid session, and for changes, an allowed Origin.
// function requireAdmin(req, res, next) {
//   if (!currentSession(req)) return res.status(401).json({ error: 'Not signed in' });
//   if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
//     const origin = req.headers.origin;
//     if (!origin || !config.CORS_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Blocked origin' });
//     res.on('finish', () => {
//       if (res.statusCode < 400) audit('change', req, { method: req.method, path: req.originalUrl.split('?')[0] });
//     });
//   }
//   next();
// }
//
// // Login endpoints only accept requests from our own site.
// function sameSiteOnly(req, res, next) {
//   const origin = req.headers.origin;
//   if (!origin || !config.CORS_ORIGINS.includes(origin)) return res.status(403).json({ error: 'Blocked origin' });
//   next();
// }
//
// function loginGuard(req, res, next) {
//   const wait = lockedFor(req);
//   if (wait > 0) {
//     res.set('Retry-After', String(Math.ceil(wait / 1000)));
//     return res.status(429).json({ error: `Too many attempts. Try again in ${Math.ceil(wait / 60000)} minutes.` });
//   }
//   next();
// }
//
// setInterval(() => {
//   const now = Date.now();
//   for (const [k, c] of challenges) if (c.exp && c.exp < now) challenges.delete(k);
//   for (const [k, s] of sessions) if (now - s.seen > IDLE_MS || now - s.created > ABSOLUTE_MS) sessions.delete(k);
//   for (const [k, r] of byIp) if (r.until < now && r.reset < now) byIp.delete(k);
// }, 5 * 60 * 1000).unref();
//
// module.exports = {
//   enabled, startLogin, verifyCode, createSession, destroySession, currentSession,
//   requireAdmin, sameSiteOnly, loginGuard,
// };
