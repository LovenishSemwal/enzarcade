const express = require('express');
const { getGames, getPlays, savePlays, getVisits, saveVisits, getSettings } = require('../data/store');
const { bump } = require('../lib/visits');
const { GENRES, genreSlug, publicGame } = require('../lib/games');

const router = express.Router();
const published = () => {
  const plays = getPlays();
  return getGames().filter((g) => g.status === 'published').map((g) => ({ ...g, plays: plays[g.slug] || 0 }));
};

router.get('/games', (req, res) => {
  const { q, genre, tag, sort = 'new', featured } = req.query;
  const limit = Math.min(Number(req.query.limit) || 200, 200);
  let list = published();
  if (genre) list = list.filter((g) => genreSlug(g.genre) === String(genre).toLowerCase());
  if (tag) list = list.filter((g) => (g.tags || []).includes(String(tag).toLowerCase()));
  if (featured === '1') list = list.filter((g) => g.featured);
  if (q) {
    const needle = String(q).toLowerCase();
    list = list.filter((g) =>
      [g.title, g.genre, g.shortDescription, ...(g.tags || [])].join(' ').toLowerCase().includes(needle));
  }
  const sorters = {
    new: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
    popular: (a, b) => (b.plays || 0) - (a.plays || 0),
    az: (a, b) => a.title.localeCompare(b.title),
  };
  list.sort(sorters[sort] || sorters.new);
  res.json({ total: list.length, games: list.slice(0, limit).map(publicGame) });
});

router.get('/games/:slug', (req, res) => {
  const all = published();
  const game = all.find((g) => g.slug === req.params.slug);
  if (!game) return res.status(404).json({ error: 'Game not found' });
  const similar = all
    .filter((g) => g.slug !== game.slug)
    .map((g) => ({ g, score: (g.genre === game.genre ? 2 : 0) + (g.tags || []).filter((t) => (game.tags || []).includes(t)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => publicGame(x.g));
  res.json({ game: publicGame(game), similar });
});

// Counters accept one hit per IP and key in each window. IPs are kept in memory only.
const recent = new Map();
const allow = (key, ms) => {
  const now = Date.now();
  if ((recent.get(key) || 0) > now) return false;
  recent.set(key, now + ms);
  if (recent.size > 5000) for (const [k, until] of recent) if (until <= now) recent.delete(k);
  return true;
};

// Play counter, at most one count per IP and game per minute.
router.post('/games/:slug/play', (req, res) => {
  if (!allow(`play:${req.ip}:${req.params.slug}`, 60000)) return res.json({ counted: false });
  if (!published().some((g) => g.slug === req.params.slug)) return res.status(404).json({ error: 'Game not found' });
  const plays = getPlays();
  plays[req.params.slug] = (plays[req.params.slug] || 0) + 1;
  savePlays(plays);
  res.json({ counted: true });
});

// Visitor counter for the whole site (no slug) and for each game page. "visit" is a browser session,
// "visitor" a browser seen for the first time (the site only knows this when cookies are accepted).
const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|preview/i;
router.post('/visit', (req, res) => {
  const { slug = null, visit, visitor } = req.body || {};
  if (BOTS.test(req.get('user-agent') || '')) return res.json({ counted: false });
  if (slug !== null && !published().some((g) => g.slug === slug)) return res.status(404).json({ error: 'Game not found' });
  const hit = {
    visit: visit === true && allow(`visit:${req.ip}:${slug}`, 10000),
    visitor: visitor === true && allow(`visitor:${req.ip}:${slug}`, 10000),
  };
  if (!hit.visit && !hit.visitor) return res.json({ counted: false });
  const all = getVisits();
  if (slug === null) all.site = bump(all.site, hit);
  else all.games[slug] = bump(all.games[slug], hit);
  saveVisits(all);
  res.json({ counted: true });
});

router.get('/genres', (req, res) => {
  const list = published();
  res.json({
    genres: GENRES.map((name) => ({
      name, slug: genreSlug(name), count: list.filter((g) => g.genre === name).length,
    })),
  });
});

// Only non-secret values.
router.get('/settings', (req, res) => {
  const s = getSettings();
  res.json({
    siteName: s.siteName,
    adsEnabled: !!(s.adsEnabled && s.adsenseClient),
    adsenseClient: s.adsEnabled ? s.adsenseClient : '',
    bannerSlot: s.bannerSlot,
    adTestMode: s.adTestMode,
  });
});

module.exports = router;
