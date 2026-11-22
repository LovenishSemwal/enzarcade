const express = require('express');
const router = express.Router();
const { CATS } = require('../data/data');
const store = require('../data/store');

router.get('/categories', (req, res) => {
  // live counts from uploaded games
  const games = store.getGames();
  const counts = {};
  games.forEach(g => { counts[g.genre] = (counts[g.genre] || 0) + 1; });
  const categories = CATS.map(c => ({ ...c, count: counts[c.name] || 0 }));
  res.json({ categories });
});

router.get('/threads', (req, res) => {
  const { cat } = req.query;
  let list = store.getThreads();
  if (cat) list = list.filter(t => t.cat?.toLowerCase() === String(cat).toLowerCase());
  res.json({ total: list.length, threads: list });
});

router.post('/threads', (req, res) => {
  const { title, author, cat } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Title required' });
  const t = store.saveThread({ title, author: author || 'anonymous', cat: cat || 'Discussion' });
  res.status(201).json({ ok: true, thread: t });
});

router.get('/reviews', (req, res) => res.json({ reviews: [] }));

router.post('/auth/login', (req, res) => {
  const { email, provider } = req.body || {};
  const name = email ? email.split('@')[0] : (provider ? provider + ' user' : 'enzdev');
  res.json({
    ok: true,
    token: 'demo-token-' + Date.now(),
    user: { email: email || 'demo@enz.dev', name },
  });
});

module.exports = router;
