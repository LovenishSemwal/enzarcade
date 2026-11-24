const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const config = require('./config');
const { writeGamesHtaccess } = require('./lib/zip');

const app = express();
app.set('trust proxy', 1);

app.use(cors({
  origin: (origin, cb) => cb(null, !origin || config.CORS_ORIGINS.includes(origin)),
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));

// API responses are never framed or sniffed; admin responses are never cached.
app.use('/api', (req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-site',
  });
  if (config.PROD) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // if (req.path.startsWith('/admin')) res.set('Cache-Control', 'no-store');
  next();
});
app.use(morgan(config.PROD ? 'combined' : 'dev'));

// Uploaded images and builds. Builds are forced to download.
app.use('/uploads', express.static(config.UPLOADS_DIR, {
  maxAge: '7d',
  index: false,
  dotfiles: 'deny',
  setHeaders: (res, file) => {
    if (file.includes(`${path.sep}builds${path.sep}`)) res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
}));

// Playable games (local development). In production LiteSpeed serves GAMES_DIR from play.enzarcade.com.
writeGamesHtaccess(config.GAMES_DIR);
const UNITY_TYPES = { '.wasm': 'application/wasm', '.js': 'application/javascript', '.data': 'application/octet-stream' };
app.use('/g', express.static(config.GAMES_DIR, {
  index: 'index.html',
  dotfiles: 'deny',
  setHeaders: (res, file) => {
    const m = file.match(/(\.[a-z0-9]+)\.(br|gz)$/i);
    if (m) {
      res.setHeader('Content-Encoding', m[2].toLowerCase() === 'br' ? 'br' : 'gzip');
      res.setHeader('Content-Type', UNITY_TYPES[m[1].toLowerCase()] || 'application/octet-stream');
    }
    if (/index\.html$/i.test(file)) res.setHeader('Cache-Control', 'no-cache');
  },
}));

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));
// ADMIN DISABLED
// app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/public'));

app.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 400 : err.name === 'MulterError' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Server error' : err.message });
});

app.listen(config.PORT, () => console.log(`Enz Arcade API on http://localhost:${config.PORT}`));
