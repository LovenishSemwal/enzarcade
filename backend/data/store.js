// JSON file-based persistence — no DB needed for small scale.
// Games aur threads yahan save hote hain, developers games se derive hote hain.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname);
const GAMES_FILE = path.join(DATA_DIR, 'games.json');
const THREADS_FILE = path.join(DATA_DIR, 'threads.json');

function ensureFile(file, fallback = '[]') {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, fallback, 'utf8');
  }
}
ensureFile(GAMES_FILE);
ensureFile(THREADS_FILE);

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8') || '[]');
  } catch (e) {
    console.error('readJson failed:', file, e.message);
    return [];
  }
}

function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
}

// ---------- Games ----------
function getGames() {
  return readJson(GAMES_FILE);
}

function saveGame(game) {
  const games = getGames();
  const id = game.id || (Date.now());
  const newGame = {
    id,
    createdAt: new Date().toISOString(),
    rating: 0,
    reviews: 0,
    screenshots: 0,
    ...game,
  };
  games.push(newGame);
  writeJson(GAMES_FILE, games);
  return newGame;
}

function findGame(id) {
  return getGames().find(g => String(g.id) === String(id));
}

// ---------- Developers (derived from games) ----------
function getDevelopers() {
  const games = getGames();
  const map = new Map();
  for (const g of games) {
    if (!g.dev) continue;
    if (!map.has(g.dev)) {
      map.set(g.dev, {
        id: g.dev,
        name: g.devName || g.dev,
        avatar: (g.devName || g.dev)[0]?.toUpperCase() || '?',
        bio: g.devBio || '',
        loc: g.devLoc || '',
        games: 0,
        followers: '0',
      });
    }
    map.get(g.dev).games += 1;
  }
  return [...map.values()];
}

function findDeveloper(id) {
  return getDevelopers().find(d => d.id === id);
}

// ---------- Threads ----------
function getThreads() {
  return readJson(THREADS_FILE);
}

function saveThread(thread) {
  const threads = getThreads();
  threads.unshift({ id: Date.now(), createdAt: new Date().toISOString(), replies: 0, likes: 0, when: 'just now', ...thread });
  writeJson(THREADS_FILE, threads);
  return threads[0];
}

module.exports = {
  getGames, saveGame, findGame,
  getDevelopers, findDeveloper,
  getThreads, saveThread,
};
