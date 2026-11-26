// PROTOTYPE - NOT FOR PRODUCTION
// Question: is one more block deeper, with the tank nearly dry and a rare ore glinting, a gamble players keep taking?
// Date: 2026-11-26
// The rules: the mine, the rig, fuel, hull, ore, the Depot and upgrades. No drawing; game.js shows it
// and tools/bot.mjs plays it. Units: one block is one metre; y goes up, the surface is y = 0.
(function (root) {
  'use strict';
  const COLS = 24, ROWS = 246, PAD = { x0: 0, x1: 5 }; // the Depot stands on columns 0-4
  const MATS = {
    loam: { name: 'Loam', tier: 0 }, clay: { name: 'Clay', tier: 0 }, stone: { name: 'Stone', tier: 0 },
    granite: { name: 'Granite', tier: 1 }, crystal: { name: 'Crystal rock', tier: 1 }, basalt: { name: 'Basalt', tier: 2 },
    obsidian: { name: 'Obsidian', tier: 3 }, shell: { name: 'Core shell', tier: 4 }, heart: { name: 'Planet Heart', tier: 4 },
    concrete: { name: 'Depot base', tier: 99 }, bedrock: { name: 'Bedrock', tier: 99 },
  };
  const DRILL_KEY = { loam: 'drillLoam', clay: 'drillClay', stone: 'drillStone', granite: 'drillGranite', crystal: 'drillCrystal', basalt: 'drillBasalt', obsidian: 'drillObsidian', shell: 'drillShell', heart: 'drillShell' };
  const ORES = {
    coal: { name: 'Coal', value: 6, color: 0x2b2b33 }, copper: { name: 'Copper', value: 15, color: 0xe07a3a },
    iron: { name: 'Iron', value: 32, color: 0xb9a89a }, silver: { name: 'Silver', value: 65, color: 0xdfe8f2 },
    gold: { name: 'Gold', value: 130, color: 0xffc928 }, emerald: { name: 'Emerald', value: 270, color: 0x22d17a },
    ruby: { name: 'Ruby', value: 460, color: 0xf0304a }, diamond: { name: 'Diamond', value: 820, color: 0xbff4ff },
    platinum: { name: 'Platinum', value: 1300, color: 0xd9d2ff },
  };
  const ORE_LIST = Object.keys(ORES);
  // Each layer: where it starts, its rock, the ore it holds (with weights) and its own dangers.
  const LAYERS = [
    { id: 'topsoil', name: 'Topsoil', from: 0, mat: 'loam', ores: { coal: 6, copper: 3 } },
    { id: 'clay', name: 'Red Clay', from: 20, mat: 'clay', ores: { copper: 4, iron: 4, silver: 1 } },
    { id: 'stone', name: 'Old Stone', from: 50, mat: 'stone', ores: { iron: 3, silver: 4, gold: 2 }, hard: 'granite' },
    { id: 'crystal', name: 'Crystal Caves', from: 90, mat: 'crystal', ores: { gold: 3, emerald: 4, ruby: 1 }, caves: true },
    { id: 'magma', name: 'Magma Deeps', from: 140, mat: 'basalt', ores: { ruby: 4, diamond: 3, platinum: 1 }, hard: 'obsidian' },
    { id: 'core', name: 'The Core', from: 200, mat: 'obsidian', ores: { diamond: 3, platinum: 4 } },
  ];
  const layerAt = row => { let L = LAYERS[0]; for (const l of LAYERS) if (row >= l.from) L = l; return L; };
  const UPGRADES = [
    { id: 'drill', name: 'Drill', base: 300, text: 'Faster, cuts harder rock.' },
    { id: 'engine', name: 'Engine', base: 220, text: 'Drives and climbs faster.' },
    { id: 'tank', name: 'Fuel Tank', base: 200, text: '+50% fuel per trip.' },
    { id: 'hull', name: 'Hull', base: 220, text: '+40 hull for falls and fire.' },
    { id: 'cargo', name: 'Cargo Bay', base: 160, text: '+4 ore per trip.' },
  ];
  const MAX_LVL = 5;
  const DRILL_NAMES = ['Mk I', 'Mk II', 'Mk III', 'Mk IV', 'Mk V', 'Mk VI'];

  function mulberry(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------- The mine ----------
  // cells[row * COLS + col] = { mat, ore, gas, lava } or null when dug or open.
  function generate(seed, P) {
    const rnd = mulberry(seed * 7919 + 13), cells = new Array(COLS * ROWS).fill(null);
    const pick = w => { let t = 0; for (const k in w) t += w[k]; let r = rnd() * t; for (const k in w) { r -= w[k]; if (r <= 0) return k; } return Object.keys(w)[0]; };
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const L = layerAt(r), cell = { mat: L.mat, ore: null, gas: false, lava: false };
      if (L.hard && rnd() < 0.12 + 0.1 * Math.sin(c * 0.7 + r * 0.31)) cell.mat = L.hard;
      if (r >= LAYERS[5].from - 3 && rnd() < 0.4) cell.mat = 'obsidian';
      if (rnd() < P.oreChance * (1 + r / 400)) cell.ore = pick(L.ores);
      else if (r >= P.gasFrom && r < 200 && rnd() < 0.035 + r / 9000) cell.gas = true;
      cells[r * COLS + c] = cell;
    }
    // the first rows are kind: no gas, a few copper glints close to the start
    for (let r = 0; r < 4; r++) for (let c = 0; c < COLS; c++) { const cl = cells[r * COLS + c]; cl.gas = false; if (r >= 1 && (c === 9 || c === 10) && r === 2) cl.ore = 'copper'; }
    // caves in the crystal layer, lava pools below lavaFrom
    for (let i = 0; i < 46; i++) {
      const r0 = 90 + Math.floor(rnd() * 108), c0 = 1 + Math.floor(rnd() * (COLS - 2)), w = 2 + Math.floor(rnd() * 5), h = 1 + Math.floor(rnd() * 3);
      const lava = r0 >= P.lavaFrom && rnd() < (r0 > 140 ? 0.65 : 0.35);
      for (let r = r0; r < Math.min(ROWS - 12, r0 + h); r++) for (let c = c0; c < Math.min(COLS, c0 + w); c++) {
        const cl = cells[r * COLS + c];
        if (lava && r >= r0 + h - 2) { cl.lava = true; cl.ore = null; cl.gas = false; } else if (!lava) cells[r * COLS + c] = null;
      }
    }
    // the core chamber: an open cave holding the Planet Heart inside its shell
    const top = ROWS - 10;
    for (let r = top; r < ROWS - 1; r++) for (let c = 2; c < COLS - 2; c++) cells[r * COLS + c] = null;
    for (let r = top + 2; r < top + 7; r++) for (let c = 9; c < 15; c++) cells[r * COLS + c] = { mat: (r === top + 2 || r === top + 6 || c === 9 || c === 14) ? 'shell' : 'heart', ore: null, gas: false, lava: false };
    for (let r = top - 1; r < top; r++) for (let c = 0; c < COLS; c++) { const cl = cells[r * COLS + c]; if (cl) { cl.mat = 'shell'; cl.lava = false; cl.gas = false; } }
    for (let c = 0; c < COLS; c++) cells[(ROWS - 1) * COLS + c] = { mat: 'bedrock', ore: null, gas: false, lava: false };
    for (let c = PAD.x0; c < PAD.x1; c++) cells[c] = { mat: 'concrete', ore: null, gas: false, lava: false };
    return cells;
  }

  // ---------- State ----------
  function create(saved, P) {
    const seed = (saved && saved.seed) || P.seed || 1;
    const S = {
      seed, t: 0, money: 0, earned: 0, upg: { drill: 0, engine: 0, tank: 0, hull: 0, cargo: 0 }, best: 0, trips: 0, heart: false, tut: false,
      cells: generate(seed, P), dug: new Uint8Array(COLS * ROWS), cracks: new Map(),
      rig: null, events: [], mode: 'dig', drill: null, lastDepot: null, sold: null, offer: null,
    };
    if (saved) {
      for (const k of ['money', 'earned', 'best', 'trips', 'heart', 'tut']) if (saved[k] !== undefined) S[k] = saved[k];
      if (saved.upg) Object.assign(S.upg, saved.upg);
      if (saved.dug) unpackDug(S, saved.dug);
    }
    S.rig = freshRig(S, P);
    return S;
  }
  function freshRig(S, P) { return { x: 7.5, y: 0.45, vx: 0, vy: 0, face: 1, ground: true, fuel: fuelMax(S, P), hull: hullMax(S, P), cargo: [], thrust: false, drilling: null, moving: false, burnT: 0, lavaT: 0 }; }
  const fuelMax = (S, P) => P.fuelBase * (1 + 0.5 * S.upg.tank);
  const hullMax = (S, P) => P.hullBase + 40 * S.upg.hull;
  const cargoMax = (S, P) => P.cargoBase + 4 * S.upg.cargo;
  const upgradeCost = (S, P, u) => Math.round(u.base * Math.pow(P.upgradeGrowth, S.upg[u.id]) / 5) * 5;
  const depth = S => Math.max(0, Math.floor(-S.rig.y));

  function dig(S, r, c) { S.cells[r * COLS + c] = null; S.dug[r * COLS + c] = 1; S.cracks.delete(r * COLS + c); }
  function packDug(S) { let s = ''; for (let i = 0; i < S.dug.length; i += 6) { let v = 0; for (let k = 0; k < 6; k++) v |= (S.dug[i + k] ? 1 : 0) << k; s += String.fromCharCode(48 + v); } return s; }
  function unpackDug(S, s) { for (let j = 0; j < s.length; j++) { const v = s.charCodeAt(j) - 48; for (let k = 0; k < 6; k++) if (v & (1 << k)) { const i = j * 6 + k; if (i < S.dug.length) { S.dug[i] = 1; S.cells[i] = null; } } } }
  function toSave(S) { return { seed: S.seed, money: Math.floor(S.money), earned: Math.floor(S.earned), upg: S.upg, best: S.best, trips: S.trips, heart: S.heart, tut: S.tut, dug: packDug(S) }; }

  const cellAt = (S, r, c) => (c < 0 || c >= COLS || r >= ROWS ? { mat: 'bedrock' } : r < 0 ? null : S.cells[r * COLS + c]);
  const solidAt = (S, r, c) => { const cl = cellAt(S, r, c); return !!cl && !cl.lava; };
  const rowOf = y => Math.floor(-y), colOf = x => Math.floor(x);
  const canDrill = (S, cl) => cl && !cl.lava && MATS[cl.mat] && S.upg.drill >= MATS[cl.mat].tier;
  const drillTime = (S, P, cl) => P[DRILL_KEY[cl.mat]] * (cl.ore ? 1.2 : 1) / (1 + P.drillPerLevel * S.upg.drill);

  // ---------- The rig ----------
  const HALF = 0.4;
  function overlaps(S, x, y) { // does a 0.8 m box at (x, y) hit solid rock?
    for (let r = rowOf(y + HALF - 0.001); r <= rowOf(y - HALF + 0.001); r++) for (let c = colOf(x - HALF + 0.001); c <= colOf(x + HALF - 0.001); c++) if (solidAt(S, r, c)) return true;
    return y + HALF > 60 || x - HALF < 0 || x + HALF > COLS;
  }
  function step(S, P, dt, input) {
    S.events = [];
    S.t += dt;
    const g = S.rig;
    if (S.mode !== 'dig') { g.vx = 0; g.vy = 0; g.thrust = false; g.drilling = null; return; }
    const lvlE = S.upg.engine, speed = P.driveSpeed * (1 + 0.12 * lvlE), climb = P.climbSpeed * (1 + 0.12 * lvlE);
    const ix = input.x, up = input.y < -0.3, downKey = input.y > 0.5;
    g.thrust = up && g.fuel > 0;
    let burn = P.fuelIdle;

    // drilling: down when on the ground, or sideways into a wall while on the ground
    let want = null;
    if (g.ground && downKey) want = { r: rowOf(g.y - HALF - 0.05), c: colOf(g.x), dir: 'down' };
    else if (g.ground && Math.abs(ix) > 0.5) { const c = colOf(g.x + Math.sign(ix) * (HALF + 0.08)), r = rowOf(g.y); if (solidAt(S, r, c)) want = { r, c, dir: ix > 0 ? 'right' : 'left' }; }
    if (want) {
      const cl = cellAt(S, want.r, want.c);
      if (!cl || cl.lava) want = null;
      else if (!canDrill(S, cl)) { if (!g.drilling || g.drilling.r !== want.r || g.drilling.c !== want.c) S.events.push({ type: 'tooHard', mat: cl.mat, at: want }); g.drilling = { ...want, k: 0, blocked: true }; want = null; }
    }
    if (want && g.fuel > 0) {
      // a block keeps its cracks if you stop and come back to it
      if (!g.drilling || g.drilling.r !== want.r || g.drilling.c !== want.c || g.drilling.blocked) g.drilling = { ...want, k: S.cracks.get(want.r * COLS + want.c) || 0 };
      const cl = cellAt(S, want.r, want.c), d = g.drilling;
      d.k += dt / drillTime(S, P, cl); burn = P.fuelDrill;
      // line the rig up with the hole it is cutting
      if (d.dir === 'down') g.x += (want.c + 0.5 - g.x) * Math.min(1, dt * 10);
      S.cracks.set(want.r * COLS + want.c, Math.min(0.99, d.k));
      g.vx = 0; g.face = d.dir === 'left' ? -1 : d.dir === 'right' ? 1 : g.face;
      if (d.k >= 1) breakCell(S, P, want.r, want.c, cl);
    } else if (!want && !(g.drilling && g.drilling.blocked && (downKey || Math.abs(ix) > 0.5))) g.drilling = null;

    // driving and flying
    if (!g.drilling || g.drilling.blocked) {
      const target = ix * speed;
      g.vx += Math.max(-P.driveAccel * dt, Math.min(P.driveAccel * dt, target - g.vx)) * (g.ground ? 1 : 0.6);
      if (Math.abs(ix) > 0.1) { g.face = ix > 0 ? 1 : -1; if (g.ground) burn = Math.max(burn, P.fuelDrive); }
    }
    if (g.thrust) { g.vy = Math.min(climb, g.vy + P.thrust * dt); burn = P.fuelThrust; }
    else g.vy -= P.gravity * dt;
    g.vy = Math.max(-26, g.vy);
    if (g.drilling && !g.drilling.blocked && g.drilling.dir !== 'down') g.vy = 0; // held in place while cutting sideways
    g.moving = Math.abs(g.vx) > 0.3;

    // move one axis at a time against the rock
    let nx = g.x + g.vx * dt;
    if (overlaps(S, nx, g.y)) { nx = g.vx > 0 ? Math.floor(g.x + HALF + g.vx * dt) - HALF - 0.0005 : Math.ceil(g.x - HALF + g.vx * dt) + HALF + 0.0005; if (overlaps(S, nx, g.y)) nx = g.x; g.vx = 0; }
    g.x = nx;
    let ny = g.y + g.vy * dt; const was = g.vy;
    g.ground = false;
    if (overlaps(S, g.x, ny)) {
      if (g.vy < 0) { ny = Math.ceil(ny - HALF) + HALF + 0.0005; g.ground = true; if (-was > P.fallHurtSpeed) hurt(S, P, (-was - P.fallHurtSpeed) * P.fallDamage, 'fall'); if (-was > 4) S.events.push({ type: 'land', speed: -was }); }
      else ny = Math.floor(ny + HALF) - HALF - 0.0005;
      if (overlaps(S, g.x, ny)) ny = g.y;
      g.vy = 0;
    }
    g.y = ny;
    if (!g.ground && overlaps(S, g.x, g.y - 0.02)) g.ground = true;

    // lava burns while touched
    let inLava = false;
    for (let r = rowOf(g.y + HALF); r <= rowOf(g.y - HALF - 0.05); r++) for (let c = colOf(g.x - HALF); c <= colOf(g.x + HALF); c++) { const cl = cellAt(S, r, c); if (cl && cl.lava) inLava = true; }
    if (inLava) { hurt(S, P, P.lavaDps * dt, 'lava'); g.lavaT += dt; } else g.lavaT = 0;

    // fuel
    g.fuel = Math.max(0, g.fuel - burn * dt);
    S.best = Math.max(S.best, depth(S));
    if (g.fuel <= 0 && S.mode === 'dig') { S.mode = 'dry'; S.events.push({ type: 'dry' }); }
    if (g.hull <= 0 && S.mode !== 'wreck') { S.mode = 'wreck'; S.events.push({ type: 'wreck' }); }

    // the Depot: land on the pad to sell, refuel and repair
    const onPad = g.ground && g.y > -0.05 && g.y < 1 && g.x < PAD.x1 + 0.2 && Math.abs(g.vx) < 2;
    if (onPad && !S.atDepot) { S.atDepot = true; depot(S, P); } else if (!onPad && g.y > -0.05 && g.x > PAD.x1 + 0.6) S.atDepot = false;
    if (g.y < -1) S.atDepot = false;
  }
  function hurt(S, P, amount, why) { const g = S.rig; if (g.hull <= 0) return; g.hull = Math.max(0, g.hull - amount); S.events.push({ type: 'hurt', amount, why }); }
  function breakCell(S, P, r, c, cl) {
    const g = S.rig;
    dig(S, r, c); g.drilling = null;
    S.events.push({ type: 'broke', r, c, mat: cl.mat, ore: cl.ore });
    if (cl.mat === 'heart') { if (!S.heart) { S.heart = true; S.money += P.heartBonus; S.earned += P.heartBonus; S.events.push({ type: 'heart' }); } return; }
    if (cl.ore) {
      if (g.cargo.length < cargoMax(S, P)) { g.cargo.push(cl.ore); S.events.push({ type: 'ore', ore: cl.ore, r, c }); }
      else S.events.push({ type: 'full', ore: cl.ore, r, c });
    }
    if (cl.gas) { const dmg = P.gasDamage + r * 0.12; hurt(S, P, dmg, 'gas'); S.events.push({ type: 'gas', r, c }); for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const n = cellAt(S, r + dr, c + dc); if (n && !n.lava && MATS[n.mat].tier < 99 && n.mat !== 'shell' && n.mat !== 'heart' && !n.ore) dig(S, r + dr, c + dc); } }
  }

  // ---------- The Depot ----------
  function sellValue(S) { return S.rig.cargo.reduce((a, o) => a + ORES[o].value, 0); }
  function depot(S, P) {
    const g = S.rig, value = sellValue(S);
    S.sold = { items: g.cargo.slice(), value };
    S.money += value; S.earned += value; g.cargo = [];
    if (value > 0) S.trips++;
    // refuel and repair with what the money allows; a broke rig still gets enough fuel to go again
    const needF = fuelMax(S, P) - g.fuel, fuelCost = Math.ceil(needF * P.fuelPrice);
    const payF = Math.min(fuelCost, Math.floor(S.money)); S.money -= payF; g.fuel += P.fuelPrice ? payF / P.fuelPrice : needF;
    g.fuel = Math.min(fuelMax(S, P), Math.max(g.fuel, P.freeFuel));
    const needH = hullMax(S, P) - g.hull, hullCost = Math.ceil(needH * P.repairPrice);
    const payH = Math.min(hullCost, Math.floor(S.money)); S.money -= payH; g.hull = Math.min(hullMax(S, P), Math.max(g.hull + (P.repairPrice ? payH / P.repairPrice : needH), hullMax(S, P) * P.freeHull));
    S.lastDepot = { fuel: payF, hull: payH, value, items: S.sold.items };
    S.events.push({ type: 'depot', ...S.lastDepot });
  }
  function buyUpgrade(S, P, id) {
    const u = UPGRADES.find(x => x.id === id); if (!u || S.upg[id] >= MAX_LVL) return false;
    const cost = upgradeCost(S, P, u); if (S.money < cost) return false;
    S.money -= cost; S.upg[id]++;
    const g = S.rig;
    if (id === 'tank') g.fuel = fuelMax(S, P);
    if (id === 'hull') g.hull = hullMax(S, P);
    S.events.push({ type: 'upgrade', id });
    return true;
  }
  // ---------- What happens after running dry or a wreck ----------
  function towHome(S, P, wrecked) { // back to the Depot: dry loses part of the bay, a wreck loses it all
    const g = S.rig, keep = wrecked ? 0 : Math.floor(g.cargo.length * (1 - P.towLoss)), lost = g.cargo.length - keep;
    g.cargo = g.cargo.slice(0, keep);
    Object.assign(g, { x: 2.5, y: 0.45, vx: 0, vy: 0, ground: true, drilling: null, thrust: false });
    if (wrecked) g.hull = 1;
    g.fuel = Math.max(g.fuel, P.freeFuel); // the tow truck leaves enough in the tank to reach the pumps
    S.mode = 'dig'; S.atDepot = false;
    S.events.push({ type: 'towed', lost, wrecked });
  }
  function secondLife(S, P) { const g = S.rig; g.hull = Math.max(g.hull, hullMax(S, P) * P.secondLifeHull); g.fuel = Math.max(g.fuel, fuelMax(S, P) * 0.3); g.lavaT = 0; escapeLava(S); S.mode = 'dig'; S.events.push({ type: 'revived' }); }
  function refill(S, P) { S.rig.fuel = fuelMax(S, P); S.mode = 'dig'; S.events.push({ type: 'refilled' }); }
  function escapeLava(S) { // a second life in lava starts on the nearest safe spot above it
    const g = S.rig;
    for (let k = 0; k < 30; k++) {
      let bad = false; for (let r = rowOf(g.y + HALF); r <= rowOf(g.y - HALF); r++) for (let c = colOf(g.x - HALF); c <= colOf(g.x + HALF); c++) { const cl = cellAt(S, r, c); if (cl && cl.lava) bad = true; }
      if (!bad) return;
      const r = rowOf(g.y) - 1; if (r < 0) return; const c = colOf(g.x); if (S.cells[r * COLS + c]) dig(S, r, c); g.y += 1; g.vy = 0;
    }
  }

  const SIM = { COLS, ROWS, PAD, MATS, ORES, ORE_LIST, LAYERS, UPGRADES, MAX_LVL, DRILL_NAMES, layerAt, create, toSave, step, cellAt, solidAt, rowOf, colOf, canDrill, drillTime, fuelMax, hullMax, cargoMax, upgradeCost, buyUpgrade, sellValue, towHome, secondLife, refill, depth, HALF };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIM; else root.SIM = SIM;
})(this);
