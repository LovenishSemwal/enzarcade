// Prints visitor numbers. Usage: npm run stats            (totals and the last 7 days)
//                                npm run stats -- 30      (last 30 days)
const { getVisits, getPlays, getGames } = require('../data/store');

const days = Math.max(1, Number(process.argv[2]) || 7);
const visits = getVisits();
const plays = getPlays();
const since = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10);
const recent = (entry = {}, field) => Object.entries(entry.days || {}).reduce((n, [d, v]) => (d >= since ? n + v[field] : n), 0);
const row = (name, entry = {}, played) => ({
  page: name,
  visits: entry.visits || 0,
  visitors: entry.visitors || 0,
  [`visits (${days}d)`]: recent(entry, 'visits'),
  [`visitors (${days}d)`]: recent(entry, 'visitors'),
  plays: played,
});

console.table([
  row('Whole website', visits.site, Object.values(plays).reduce((a, b) => a + b, 0)),
  ...getGames().map((g) => row(g.title, visits.games[g.slug], plays[g.slug] || 0)),
]);
console.log('visits = browser sessions. visitors = new browsers, counted only when cookies were accepted.');
