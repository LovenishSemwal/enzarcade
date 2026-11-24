const express = require('express');
const { getGames, getPlays, savePlays, getSettings } = require('../data/store');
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

// Play counter, at most one count per IP and game per minute.
const recent = new Map();
router.post('/games/:slug/play', (req, res) => {
  const key = req.ip + ':' + req.params.slug;
  const now = Date.now();
  if ((recent.get(key) || 0) > now - 60000) return res.json({ counted: false });
  recent.set(key, now);
  if (recent.size > 5000) for (const [k, t] of recent) if (t < now - 60000) recent.delete(k);
  if (!published().some((g) => g.slug === req.params.slug)) return res.status(404).json({ error: 'Game not found' });
  const plays = getPlays();
  plays[req.params.slug] = (plays[req.params.slug] || 0) + 1;
  savePlays(plays);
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
