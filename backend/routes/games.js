const express = require('express');
const path = require('path');
const router = express.Router();
const store = require('../data/store');
const { uploadFields } = require('../upload');

// GET /api/games - list with filters
router.get('/', (req, res) => {
  let list = store.getGames();
  const { genre, price, platform, tag, q, sort, featured, hot, new: isNew } = req.query;

  if (genre) list = list.filter(g => g.genre?.toLowerCase() === String(genre).toLowerCase());
  if (price === 'free') list = list.filter(g => g.price === 0 && !g.payWhat);
  if (price === 'paid') list = list.filter(g => g.price > 0);
  if (price === 'pwyw') list = list.filter(g => g.payWhat);
  if (platform) {
    const plats = String(platform).split(',');
    list = list.filter(g => plats.every(p => (g.platforms || []).includes(p)));
  }
  if (tag) {
    const tags = String(tag).split(',');
    list = list.filter(g => tags.every(t => (g.tags || []).includes(t)));
  }
  if (q) {
    const needle = String(q).toLowerCase();
    list = list.filter(g => (
      (g.title || '') + ' ' + (g.tags || []).join(' ') + ' ' + (g.genre || '')
    ).toLowerCase().includes(needle));
  }
  if (featured === 'true') list = list.filter(g => g.featured);
  if (hot === 'true') list = list.filter(g => g.hot);
  if (isNew === 'true') list = list.filter(g => g.new);

  if (sort === 'new') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  else if (sort === 'hot') list.sort((a, b) => (b.reviews || 0) - (a.reviews || 0));
  else if (sort === 'top') list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  else if (sort === 'price-asc') list.sort((a, b) => a.price - b.price);
  else if (sort === 'price-desc') list.sort((a, b) => b.price - a.price);

  res.json({ total: list.length, games: list });
});

// GET /api/games/:id
router.get('/:id', (req, res) => {
  const g = store.findGame(req.params.id);
  if (!g) return res.status(404).json({ error: 'Game not found' });
  const developer = store.findDeveloper(g.dev) || null;
  const similar = store.getGames().filter(x => String(x.id) !== String(g.id) && x.genre === g.genre).slice(0, 4);
  res.json({ game: g, developer, similar, reviews: [] });
});

// POST /api/games - real upload with multer (cover + screenshots + build)
router.post('/', uploadFields, (req, res) => {
  try {
    const b = req.body || {};
    if (!b.title) return res.status(400).json({ error: 'Title is required' });
    if (!b.desc) return res.status(400).json({ error: 'Description is required' });

    const gameId = req.gameId || String(Date.now());
    const files = req.files || {};
    const toUrl = (f) => `/uploads/${gameId}/${path.basename(f.path)}`;

    const cover = files.cover?.[0] ? toUrl(files.cover[0]) : null;
    const screenshots = (files.screenshots || []).map(toUrl);
    const build = files.build?.[0] ? toUrl(files.build[0]) : null;

    // Parse fields
    const tags = b.tags ? (Array.isArray(b.tags) ? b.tags : String(b.tags).split(',').map(s => s.trim()).filter(Boolean)) : [];
    const platforms = b.platforms ? (Array.isArray(b.platforms) ? b.platforms : String(b.platforms).split(',').map(s => s.trim()).filter(Boolean)) : ['win'];

    const devId = (b.dev || 'anonymous').toLowerCase().replace(/[^a-z0-9-]/g, '-');

    const newGame = store.saveGame({
      id: gameId,
      title: b.title,
      tagline: b.tagline || '',
      desc: b.desc,
      genre: b.genre || 'Action',
      dev: devId,
      devName: b.dev || 'Anonymous',
      price: Number(b.price) || 0,
      payWhat: b.tier === 'pwyw',
      minPrice: Number(b.minPrice) || 0,
      visibility: b.visibility || 'Public',
      platforms,
      tags,
      cover,
      screenshots,
      build,
      new: true,
    });

    res.status(201).json({ ok: true, game: newGame });
  } catch (e) {
    console.error('Upload error:', e);
    res.status(500).json({ error: e.message || 'Upload failed' });
  }
});

module.exports = router;
