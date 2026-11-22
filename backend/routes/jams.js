const express = require('express');
const router = express.Router();
const { JAMS } = require('../data/data');

router.get('/', (req, res) => {
  const { status } = req.query;
  let list = [...JAMS];
  if (status) list = list.filter(j => j.status === status);
  res.json({ total: list.length, jams: list });
});

router.get('/:id', (req, res) => {
  const j = JAMS.find(x => x.id === req.params.id);
  if (!j) return res.status(404).json({ error: 'Jam not found' });
  res.json({ jam: j, submissions: [] });
});

module.exports = router;
