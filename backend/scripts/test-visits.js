// Self-check for the visitor counter: node scripts/test-visits.js
const assert = require('assert');
const { bump } = require('../lib/visits');

let e = bump(undefined, { visit: true, visitor: false }, '2026-01-01');
e = bump(e, { visit: false, visitor: true }, '2026-01-01');
e = bump(e, { visit: true, visitor: true }, '2026-01-02');
assert.deepStrictEqual(e, { visits: 2, visitors: 2, days: { '2026-01-01': { visits: 1, visitors: 1 }, '2026-01-02': { visits: 1, visitors: 1 } } });
console.log('visits ok');
