// Adds a game, or updates it when the slug already exists.
// Usage: node scripts/add-game.js path/to/game.json     (see scripts/game.example.json)
// File paths inside game.json are relative to that file. Commit backend/data, backend/games
// and backend/uploads afterwards.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { UPLOADS_DIR, GAMES_DIR } = require('../config');
const { getGames, saveGames } = require('../data/store');
const { slugify, parseGameFields, RESERVED_SLUGS } = require('../lib/games');
const { extractGameZip } = require('../lib/zip');

function main(manifestPath) {
  if (!manifestPath) throw new Error('Usage: node scripts/add-game.js path/to/game.json');
  const m = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const from = (p) => {
    const full = path.resolve(path.dirname(manifestPath), p);
    if (!fs.statSync(full, { throwIfNoEntry: false })?.isFile()) throw new Error('File not found: ' + full);
    return full;
  };
  const slug = slugify(m.slug || m.title);
  if (!slug || RESERVED_SLUGS.has(slug)) throw new Error('Choose a different slug.');
  const games = getGames();
  const old = games.find((g) => g.slug === slug);

  // Text fields: on update, anything left out of game.json keeps its current value.
  const { data, error } = parseGameFields(m, { partial: Boolean(old) });
  if (error) throw new Error(error);
  if (!old && (!m.zip || !m.cover)) throw new Error('A new game needs "zip" and "cover".');

  // Check every file before changing anything.
  const zip = m.zip && from(m.zip);
  const cover = m.cover && from(m.cover);
  const video = m.video && from(m.video);
  const shots = m.screenshots?.map(from);
  const builds = m.builds?.map((b) => ({ ...b, source: from(b.file) }));

  // Extract to a side folder first so a bad zip never breaks a live game.
  let engine = old?.engine;
  if (zip) {
    const staging = path.join(GAMES_DIR, `.${slug}-new`);
    try {
      engine = extractGameZip(zip, staging).engine;
      fs.rmSync(path.join(GAMES_DIR, slug), { recursive: true, force: true });
      fs.renameSync(staging, path.join(GAMES_DIR, slug));
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
  }

  const dir = path.join(UPLOADS_DIR, slug);
  const remove = (url) => url && fs.rmSync(path.join(UPLOADS_DIR, url.replace(/^\/uploads\//, '')), { force: true });
  const copy = (source, name, sub = '') => {
    fs.mkdirSync(path.join(dir, sub), { recursive: true });
    fs.copyFileSync(source, path.join(dir, sub, name));
    return `/uploads/${slug}/${sub ? sub + '/' : ''}${name}`;
  };
  // A new name on every change, so browsers never show a stale cached image.
  const image = (source, prefix) =>
    copy(source, `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}${path.extname(source).toLowerCase()}`);

  const now = new Date().toISOString();
  const game = old || { id: crypto.randomUUID(), slug, cover: '', screenshots: [], builds: [], createdAt: now };
  Object.assign(game, data, { engine, updatedAt: now });
  if (cover) { remove(game.cover); game.cover = image(cover, 'cover'); }
  if (shots) { game.screenshots.forEach(remove); game.screenshots = shots.map((s) => image(s, 'shot')); }
  if (video) { remove(game.video); game.video = image(video, 'video'); }
  if (builds) {
    game.builds.forEach((b) => remove(b.file));
    game.builds = builds.map((b) => ({
      id: crypto.randomBytes(6).toString('hex'),
      platform: b.platform || 'android',
      label: b.label || 'Android APK',
      file: copy(b.source, path.basename(b.source).replace(/[^a-zA-Z0-9._-]/g, '_'), 'builds'),
      size: fs.statSync(b.source).size,
    }));
  }
  if (game.featured) games.forEach((g) => { if (g.slug !== slug) g.featured = false; });
  if (!old) games.push(game);
  saveGames(games);
  console.log(`${old ? 'Updated' : 'Added'} "${game.title}" at /play/${slug} (${game.status}).`);
}

try { main(process.argv[2]); } catch (e) { console.error(e.message); process.exit(1); }
