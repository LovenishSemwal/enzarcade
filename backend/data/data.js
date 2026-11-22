// Static reference data only — platform-level content.
// Actual games, developers, and threads are persisted in JSON files (see store.js).

// Jams are platform-hosted events — only the Enz team hosts these
const JAMS = [
  { id: 'enz-jam-1', title: 'Enz Winter Jam 2026', theme: 'Warmth', starts: '2026-12-01', ends: '2026-12-14', status: 'soon', entrants: 0, hostedBy: 'enzdevelopers', banner: 0, prize: '$5,000 + Featured', desc: 'Two weeks to make a cozy game around the theme of warmth.' },
  { id: 'enz-arcade-jam', title: 'Enz Arcade Classics Jam', theme: 'Pixel + Chiptune', starts: '2026-11-05', ends: '2026-11-19', status: 'live', entrants: 0, hostedBy: 'enzdevelopers', banner: 3, prize: '$2,500 + Dev kit', desc: 'Make a pixel-perfect arcade game with a chiptune soundtrack.' },
];

// Genre categories — reference data, platform supports these
const CATS = [
  { name: 'Action', count: 0, icon: '⚔️', grad: 'linear-gradient(135deg,#f87171,#ec4899)' },
  { name: 'Adventure', count: 0, icon: '🗺️', grad: 'linear-gradient(135deg,#fbbf24,#fb923c)' },
  { name: 'Platformer', count: 0, icon: '🏃', grad: 'linear-gradient(135deg,#22d3ee,#06b6d4)' },
  { name: 'RPG', count: 0, icon: '🧙', grad: 'linear-gradient(135deg,#a855f7,#6366f1)' },
  { name: 'Puzzle', count: 0, icon: '🧩', grad: 'linear-gradient(135deg,#a3e635,#22d3ee)' },
  { name: 'Horror', count: 0, icon: '👻', grad: 'linear-gradient(135deg,#6d28d9,#1e1b4b)' },
  { name: 'Simulation', count: 0, icon: '🏗️', grad: 'linear-gradient(135deg,#34d399,#06b6d4)' },
  { name: 'Strategy', count: 0, icon: '♟️', grad: 'linear-gradient(135deg,#a855f7,#ec4899)' },
  { name: 'Racing', count: 0, icon: '🏎️', grad: 'linear-gradient(135deg,#ec4899,#a855f7)' },
  { name: 'Rhythm', count: 0, icon: '🎵', grad: 'linear-gradient(135deg,#f472b6,#22d3ee)' },
  { name: 'Card', count: 0, icon: '🃏', grad: 'linear-gradient(135deg,#fbbf24,#ec4899)' },
  { name: 'Sandbox', count: 0, icon: '🧱', grad: 'linear-gradient(135deg,#a3e635,#fbbf24)' },
];

module.exports = { JAMS, CATS };
