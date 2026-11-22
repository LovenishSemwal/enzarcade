export const COLORS = [
  ['#a855f7', '#ec4899', '#22d3ee'],
  ['#22d3ee', '#a855f7', '#ec4899'],
  ['#fb923c', '#ec4899', '#a855f7'],
  ['#a3e635', '#22d3ee', '#a855f7'],
  ['#f87171', '#fbbf24', '#ec4899'],
  ['#06b6d4', '#8b5cf6', '#f472b6'],
  ['#10b981', '#3b82f6', '#a855f7'],
  ['#f59e0b', '#ef4444', '#ec4899'],
  ['#6366f1', '#22d3ee', '#a3e635'],
  ['#d946ef', '#f472b6', '#fb923c'],
  ['#0ea5e9', '#a855f7', '#22d3ee'],
  ['#84cc16', '#eab308', '#f97316'],
];

export const EMOJI_BY_GENRE = {
  Action: '⚔️', Adventure: '🗺️', Puzzle: '🧩', RPG: '🧙',
  Platformer: '🏃', Shooter: '🔫', Horror: '👻', Simulation: '🏗️',
  Strategy: '♟️', Racing: '🏎️', Sports: '⚽', Rhythm: '🎵',
  Visual: '📖', Card: '🃏', Fighting: '🥊', Survival: '🧟',
  Sandbox: '🧱', Arcade: '🕹️',
};

export const platIcon = (p) =>
  ({ win: '🪟', mac: '🍎', linux: '🐧', web: '🌐', android: '📱', ios: '📱' }[p] || '🎮');

export const priceStr = (g) => {
  if (g.price === 0 && g.payWhat) return 'Pay what you want';
  if (g.price === 0) return 'Free';
  return '$' + g.price.toFixed(2);
};

export const stars = (r) => {
  const full = Math.round(r);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
};
