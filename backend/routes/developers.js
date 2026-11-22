const express = require('express');
const router = express.Router();
const store = require('../data/store');

router.get('/', (req, res) => {
  const developers = store.getDevelopers();
  res.json({ total: developers.length, developers });
});

router.get('/:id', (req, res) => {
  const d = store.findDeveloper(req.params.id);
  if (!d) return res.status(404).json({ error: 'Developer not found' });
  const games = store.getGames().filter(g => g.dev === d.id);
  res.json({ developer: d, games });
});

module.exports = router;
