// games.json and settings.json are content: committed to git and changed through code.
// plays.json is runtime data written by the live site, so a deploy never overwrites it.
// JSON-file persistence. Writes are atomic (temp file + rename) and keep one .bak copy.
// ponytail: single-process JSON store; move to SQLite if concurrent writes or >5k games.
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('../config');

fs.mkdirSync(DATA_DIR, { recursive: true });

const GAMES_FILE = path.join(DATA_DIR, 'games.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const PLAYS_FILE = path.join(DATA_DIR, 'plays.json');

const DEFAULT_SETTINGS = {
  siteName: 'Enz Arcade',
  adsEnabled: false,
  adsenseClient: '', // e.g. ca-pub-1234567890123456
  bannerSlot: '',    // AdSense display ad slot id
  adTestMode: true,  // adds data-adbreak-test="on" so no real ads are served
};

function read(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    if (e.code !== 'ENOENT') {
      // Corrupt file: try the backup before giving up.
      try { return JSON.parse(fs.readFileSync(file + '.bak', 'utf8')); } catch { /* fall through */ }
      console.error('Failed to read', file, e.message);
    }
    return fallback;
  }
}

function write(file, data) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.renameSync(tmp, file);
}

const getGames = () => read(GAMES_FILE, []);
const saveGames = (games) => write(GAMES_FILE, games);

const getPlays = () => read(PLAYS_FILE, {});
const savePlays = (p) => write(PLAYS_FILE, p);

const getSettings = () => ({ ...DEFAULT_SETTINGS, ...read(SETTINGS_FILE, {}) });
const saveSettings = (s) => write(SETTINGS_FILE, { ...DEFAULT_SETTINGS, ...s });

module.exports = { getGames, saveGames, getPlays, savePlays, getSettings, saveSettings, DEFAULT_SETTINGS };
