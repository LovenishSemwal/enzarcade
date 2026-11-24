require('dotenv').config();
const path = require('path');

const PROD = process.env.NODE_ENV === 'production';

const config = {
  PROD,
  PORT: Number(process.env.PORT) || 5000,
  // Origins allowed to call the API with the admin cookie (site + admin UI).
  CORS_ORIGINS: (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',').map((s) => s.trim()).filter(Boolean),
  // // Admin identity. The password is stored only as a scrypt hash (see scripts/hash-password.js).
  // ADMIN_EMAIL: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  // ADMIN_PASSWORD_HASH: process.env.ADMIN_PASSWORD_HASH || '',
  // // Base32 secret for the authenticator app (create with scripts/setup-totp.js).
  // ADMIN_TOTP_SECRET: (process.env.ADMIN_TOTP_SECRET || '').replace(/\s/g, '').toUpperCase(),
  // SESSION_SECRET: process.env.SESSION_SECRET || '',
  // // Set to ".enzarcade.com" in production if site and API are on different subdomains.
  // COOKIE_DOMAIN: process.env.COOKIE_DOMAIN || undefined,
  DATA_DIR: process.env.DATA_DIR || path.join(__dirname, 'data'),
  UPLOADS_DIR: process.env.UPLOADS_DIR || path.join(__dirname, 'uploads'),
  // Extracted games live here. In production point this at the folder served by
  // play.enzarcade.com so LiteSpeed serves the files directly.
  GAMES_DIR: process.env.GAMES_DIR || path.join(__dirname, 'games'),
  MAX_ZIP_MB: Number(process.env.MAX_ZIP_MB) || 300,
  MAX_EXTRACTED_MB: Number(process.env.MAX_EXTRACTED_MB) || 800,
};

// const missing = [];
// if (!config.ADMIN_EMAIL) missing.push('ADMIN_EMAIL');
// if (!config.ADMIN_PASSWORD_HASH) missing.push('ADMIN_PASSWORD_HASH');
// if (!config.ADMIN_TOTP_SECRET) missing.push('ADMIN_TOTP_SECRET');
// if (config.SESSION_SECRET.length < 24) missing.push('SESSION_SECRET (24+ chars)');
// if (missing.length) {
  // const msg = `Admin login is disabled. Set in backend/.env: ${missing.join(', ')}`;
  // if (PROD) { console.error(msg); process.exit(1); }
  // console.warn('[warn] ' + msg);
// }
module.exports = config;
