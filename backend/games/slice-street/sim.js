// PROTOTYPE - NOT FOR PRODUCTION
// Question: is carrying ingredients, baking and serving while the pizzeria grows fun enough to keep unlocking?
// Date: 2026-11-26
// The whole pizzeria as rules with no drawing: the game and tools/bot.mjs run this same code, so the
// bot can prove every unlock is reachable and measure how long a shop takes. World units are metres;
// +x is right, +z is toward the street.
(function (root) {
  'use strict';

  const ITEMS = ['wheat', 'tomato', 'dough', 'milk', 'cheese', 'mushroom', 'pizza', 'cheesy', 'veggie'];
  const PIZZAS = ['pizza', 'cheesy', 'veggie'];
  const NAMES = { wheat: 'Wheat', tomato: 'Tomato', dough: 'Dough', milk: 'Milk', cheese: 'Cheese', mushroom: 'Mushroom', pizza: 'Margherita', cheesy: 'Cheese Burst', veggie: 'Mushroom Magic' };
  const PRICE = { pizza: 12, cheesy: 24, veggie: 38 };

  const SHOPS = [
    { id: 'street', name: 'Corner Slice', mult: 1 },
    { id: 'beach', name: 'Beach Pizzeria', mult: 2.5 },
    { id: 'roof', name: 'Rooftop Nights', mult: 6 },
  ];

  // Everything that can stand in the shop. `pad` is where an unlock square (or the thing's marker) sits.
  // farm: ripe plots that regrow. machine: inputs -> one output. Pads sit on the side you walk up to.
  const STATIONS = {
    wheat: { kind: 'farm', item: 'wheat', x: -13, z: -9.5, w: 5.4, d: 4.4, plots: 6, grow: 3.4 },
    wheat2: { kind: 'plots', of: 'wheat', plots: 6 },
    tomato: { kind: 'farm', item: 'tomato', x: -5.5, z: -9.5, w: 5.4, d: 4.4, plots: 6, grow: 3.8 },
    tomato2: { kind: 'plots', of: 'tomato', plots: 6 },
    cows: { kind: 'machine', out: 'milk', need: { wheat: 1 }, time: 3.2, x: 4, z: -9.8, w: 5.4, d: 3.6 },
    mushroom: { kind: 'farm', item: 'mushroom', x: 13, z: -9.5, w: 5.4, d: 4.4, plots: 8, grow: 4.4 },
    mixer: { kind: 'machine', out: 'dough', need: { wheat: 1 }, time: 1.7, x: -12.5, z: -1.2, w: 2.4, d: 2 },
    press: { kind: 'machine', out: 'cheese', need: { milk: 1 }, time: 2.4, x: 11.5, z: -1.2, w: 2.4, d: 2 },
    oven: { kind: 'machine', out: 'pizza', need: { dough: 1, tomato: 1 }, time: 3.4, x: -5.5, z: -1.2, w: 3, d: 2.2 },
    oven2: { kind: 'machine', out: 'cheesy', need: { dough: 1, cheese: 1 }, time: 4, x: 0.5, z: -1.2, w: 3, d: 2.2 },
    oven3: { kind: 'machine', out: 'veggie', need: { dough: 1, mushroom: 1 }, time: 4.4, x: 6.2, z: -1.2, w: 3, d: 2.2 },
    counter: { kind: 'counter', x: -4.5, z: 4.6, w: 5.4, d: 1.5 },
    register: { kind: 'register', x: 1.6, z: 4.6, w: 2.6, d: 1.5 },
    table1: { kind: 'table', x: 8.2, z: 5.4, w: 2, d: 2 },
    table2: { kind: 'table', x: 12.6, z: 5.4, w: 2, d: 2 },
    table3: { kind: 'table', x: 8.2, z: 10, w: 2, d: 2 },
    table4: { kind: 'table', x: 12.6, z: 10, w: 2, d: 2 },
    delivery: { kind: 'delivery', x: -13.5, z: 7, w: 3.2, d: 2.2 },
    desk: { kind: 'desk', x: -15.4, z: 3.8, w: 2, d: 1.2 },
    sign: { kind: 'sign', x: -3.6, z: 11.8, w: 4, d: 1 },
    cashier: { kind: 'hire', role: 'cashier', x: -0.75, z: 3.1 },
    farmer: { kind: 'hire', role: 'farmer', x: -9, z: -4.6 },
    baker: { kind: 'hire', role: 'baker', x: -2.6, z: 1.6 },
    farmer2: { kind: 'hire', role: 'farmer', x: 8.8, z: -4.6 },
    waiter: { kind: 'hire', role: 'waiter', x: 10.4, z: 2.8 },
  };

  // The order the shop grows in. Only the next two squares show at once.
  const UNLOCKS = [
    { id: 'wheat2', cost: 40, label: 'More Wheat' },
    { id: 'cashier', cost: 80, label: 'Hire Cashier' },
    { id: 'tomato2', cost: 100, label: 'More Tomatoes' },
    { id: 'table1', cost: 130, label: 'Dining Table' },
    { id: 'farmer', cost: 200, label: 'Hire Farmhand' },
    { id: 'desk', cost: 150, label: 'Upgrade Desk' },
    { id: 'cows', cost: 240, label: 'Cow Pen' },
    { id: 'press', cost: 260, label: 'Cheese Press' },
    { id: 'oven2', cost: 380, label: 'Cheese Oven' },
    { id: 'table2', cost: 300, label: 'Dining Table' },
    { id: 'baker', cost: 480, label: 'Hire Baker' },
    { id: 'delivery', cost: 560, label: 'Delivery Window' },
    { id: 'mushroom', cost: 700, label: 'Mushroom Farm' },
    { id: 'oven3', cost: 850, label: 'Veggie Oven' },
    { id: 'farmer2', cost: 950, label: 'Second Farmhand' },
    { id: 'table3', cost: 900, label: 'Dining Table' },
    { id: 'waiter', cost: 1100, label: 'Hire Waiter' },
    { id: 'table4', cost: 1200, label: 'Dining Table' },
    { id: 'sign', cost: 2000, label: 'Neon Sign' },
  ];
  const BASE = ['wheat', 'tomato', 'mixer', 'oven', 'counter', 'register'];

  const UPGRADES = [
    { id: 'speed', name: 'Quick Shoes', text: 'You move faster.', base: 120, max: 5 },
    { id: 'carry', name: 'Strong Arms', text: 'Carry 2 more items.', base: 150, max: 6 },
    { id: 'staff', name: 'Staff Training', text: 'Staff move faster and carry more.', base: 260, max: 5 },
    { id: 'ovens', name: 'Hot Bricks', text: 'Machines and ovens work faster.', base: 300, max: 5 },
    { id: 'price', name: 'Secret Recipe', text: 'Pizzas sell for 10% more.', base: 400, max: 5 },
  ];

  const mulberry = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  function create(saved, P, seed) {
    if (seed === undefined) seed = P && P.seed ? P.seed : 11;
    const S = {
      t: 0, shop: 0, money: 0, earned: 0, served: 0, built: [], paid: {}, upg: { speed: 0, carry: 0, staff: 0, ovens: 0, price: 0 },
      stations: {}, player: { x: -2, z: 1.4, vx: 0, vz: 0, face: 0, carry: [], timer: 0 }, staff: [], customers: [], queue: [], cash: { register: 0, delivery: 0 }, tips: {},
      spawnT: 2, order: null, orderT: 25, boost: { speed: 0, money: 0 }, events: [], rng: mulberry(seed), nextId: 1, complete: false,
    };
    // saved values sit on top of the defaults, so an older save that lacks a newer field still works
    if (saved) for (const k of ['shop', 'money', 'earned', 'served', 'built', 'paid', 'upg', 'cash']) if (saved[k] !== undefined) { const v = JSON.parse(JSON.stringify(saved[k])); S[k] = k === 'upg' || k === 'cash' ? { ...S[k], ...v } : v; }
    for (const id of BASE) add(S, id);
    for (const id of S.built.slice()) add(S, id);
    S.complete = S.built.includes('sign');
    return S;
  }
  const toSave = S => ({ shop: S.shop, money: Math.floor(S.money), earned: Math.floor(S.earned), served: S.served, built: S.built, paid: S.paid, upg: S.upg, cash: S.cash });

  function add(S, id) {
    const d = STATIONS[id];
    if (!d) return;
    if (d.kind === 'plots') { const f = S.stations[d.of]; if (f) for (let i = 0; i < d.plots; i++) f.plots.push(1); return; }
    if (d.kind === 'hire') { S.staff.push({ id: S.nextId++, role: d.role, x: d.x, z: d.z, face: 0, carry: [], timer: 0, task: null, idle: 0 }); return; }
    const st = { id, ...d };
    if (d.kind === 'farm') st.plots = Array.from({ length: d.plots }, () => 1);
    if (d.kind === 'machine') { st.have = {}; for (const k in d.need) st.have[k] = 0; st.ready = 0; st.work = 0; }
    if (d.kind === 'counter') st.stock = { pizza: 0, cheesy: 0, veggie: 0 };
    if (d.kind === 'table') { st.state = 'free'; st.eat = 0; S.tips[id] = 0; }
    S.stations[id] = st;
  }

  const shopMult = S => SHOPS[S.shop].mult;
  const costOf = (S, u) => Math.round(u.cost * shopMult(S) * (S.shop ? 1.5 : 1)); // later shops ask more, since upgrades carry over
  const priceOf = (S, item) => Math.round(PRICE[item] * shopMult(S) * (1 + 0.1 * S.upg.price) * (S.boost.money > 0 ? 2 : 1));
  const upgradeCost = (S, u) => Math.round(u.base * shopMult(S) * Math.pow(1.75, S.upg[u.id]));
  const capacity = (S, P) => P.carryBase + 2 * S.upg.carry;
  const nextUnlocks = S => UNLOCKS.filter(u => !S.built.includes(u.id)).slice(0, 2);
  function padOf(S, id) { const d = STATIONS[id]; if (d.kind === 'plots') { const f = STATIONS[d.of]; return { x: f.x + 2.9, z: f.z + f.d / 2 + 1.1 }; } return { x: d.x, z: d.z }; }

  // ---------- Where you stand to use a station ----------
  // A machine takes ingredients on its left front and gives its product on its right front.
  function zones(st) {
    const front = st.z + st.d / 2 + 0.85;
    if (st.kind === 'machine') return { in: { x: st.x - st.w * 0.28, z: front, r: 1.15 }, out: { x: st.x + st.w * 0.38, z: front, r: 1.05 } };
    if (st.kind === 'counter') return { in: { x: st.x, z: st.z - st.d / 2 - 0.85, r: 2.4 } };
    if (st.kind === 'register') return { serve: { x: st.x, z: st.z - 1.55, r: 1.1 }, cash: { x: st.x + 2.45, z: st.z - 1, r: 1.75 } };
    if (st.kind === 'table') return { use: { x: st.x, z: st.z, r: 1.9 } };
    if (st.kind === 'delivery') return { in: { x: st.x + 2.5, z: st.z, r: 1.4 }, cash: { x: st.x + 2.2, z: st.z + 2.4, r: 1.3 } };
    if (st.kind === 'desk') return { use: { x: st.x + 0.2, z: st.z + 1.5, r: 1.1 } };
    return {};
  }
  const within = (a, z) => z && (a.x - z.x) ** 2 + (a.z - z.z) ** 2 < z.r * z.r;
  const ripe = f => f.plots.reduce((n, g) => n + (g >= 1 ? 1 : 0), 0);

  // How many of an item a station will still accept.
  function room(S, st, item, P) {
    if (st.kind === 'machine') return st.need[item] ? P.machineIn - st.have[item] : 0;
    if (st.kind === 'counter') return PIZZAS.includes(item) ? P.counterCap - st.stock[item] : 0;
    if (st.kind === 'delivery') { const o = S.order; return o && o.item === item ? o.count - o.got : 0; }
    return 0;
  }
  function accept(S, st, item) {
    if (st.kind === 'machine') st.have[item]++;
    else if (st.kind === 'counter') st.stock[item]++;
    else if (st.kind === 'delivery') {
      const o = S.order; o.got++;
      if (o.got >= o.count) { S.cash.delivery += o.pay * (S.boost.money > 0 ? 2 : 1); S.events.push({ type: 'delivered', pay: o.pay }); S.order = null; S.orderT = 32 + S.rng() * 20; }
    }
  }

  // How many more of an item the whole shop could use. The chef never picks up more than that,
  // so hands can't fill up with things nothing wants.
  function demand(S, item, P) { let n = 0; for (const st of Object.values(S.stations)) n += Math.max(0, room(S, st, item, P)); return n; }
  const useful = (S, a, item, P) => demand(S, item, P) > a.carry.reduce((n, i) => n + (i === item ? 1 : 0), 0);

  // Picking up and putting down, shared by the chef and the staff. One item per beat.
  function work(S, P, a, dt, cap, wants) {
    a.timer -= dt;
    if (a.timer > 0) return;
    for (const st of Object.values(S.stations)) {
      const z = zones(st);
      // put down
      if (within(a, z.in)) {
        for (let i = a.carry.length - 1; i >= 0; i--) if (room(S, st, a.carry[i], P) > 0) {
          const item = a.carry.splice(i, 1)[0]; accept(S, st, item); a.timer = P.beat;
          S.events.push({ type: 'drop', item, who: a, to: st.id }); return;
        }
      }
      // pick up
      if (a.carry.length >= cap) continue;
      if (st.kind === 'farm' && Math.abs(a.x - st.x) < st.w / 2 + 0.7 && Math.abs(a.z - st.z) < st.d / 2 + 0.9 && (!wants || wants.includes(st.item)) && useful(S, a, st.item, P)) {
        const i = st.plots.findIndex(g => g >= 1);
        if (i >= 0) { st.plots[i] = 0; a.carry.push(st.item); a.timer = P.beat; S.events.push({ type: 'pick', item: st.item, who: a, from: st.id, plot: i }); return; }
      }
      if (st.kind === 'machine' && st.ready > 0 && within(a, z.out) && (!wants || wants.includes(st.out)) && useful(S, a, st.out, P)) {
        st.ready--; a.carry.push(st.out); a.timer = P.beat; S.events.push({ type: 'pick', item: st.out, who: a, from: st.id }); return;
      }
    }
  }

  // ---------- Staff: find the most starved place, fetch for it, deliver ----------
  const ROLE_ITEMS = { farmer: ['wheat', 'tomato', 'dough', 'milk', 'cheese', 'mushroom'], baker: PIZZAS };
  function sources(S, item) {
    const out = [];
    for (const st of Object.values(S.stations)) {
      if (st.kind === 'farm' && st.item === item && ripe(st) > 0) out.push({ st, count: ripe(st), at: { x: st.x, z: st.z + st.d / 2 - 0.3 } });
      if (st.kind === 'machine' && st.out === item && st.ready > 0) out.push({ st, count: st.ready, at: zones(st).out });
    }
    return out;
  }
  function plan(S, P, w) {
    const cap = P.staffCarry + S.upg.staff;
    let best = null;
    for (const item of ROLE_ITEMS[w.role]) {
      const src = sources(S, item); if (!src.length) continue;
      for (const st of Object.values(S.stations)) {
        const free = room(S, st, item, P); if (free <= 0) continue;
        const limit = st.kind === 'machine' ? P.machineIn : st.kind === 'delivery' ? S.order.count : P.counterCap;
        // others already heading there count against its room
        const coming = S.staff.reduce((n, o) => n + (o !== w && o.task && o.task.to === st.id && o.task.item === item ? o.task.n : 0), 0);
        if (free - coming <= 0) continue;
        const need = (free - coming) / limit + (st.kind === 'delivery' ? 0.2 : 0) + S.rng() * 0.05;
        const source = src.reduce((a, b) => (Math.hypot(a.at.x - w.x, a.at.z - w.z) < Math.hypot(b.at.x - w.x, b.at.z - w.z) ? a : b));
        const score = need - Math.hypot(source.at.x - w.x, source.at.z - w.z) * 0.006;
        if (!best || score > best.score) best = { score, item, to: st.id, from: source.st.id, n: Math.min(cap, free - coming), phase: 'get', t: 0 };
      }
    }
    return best;
  }
  // The row of ovens splits the farm from the shop floor; these are the walkways through it.
  const GAPS = [-15.3, -9.2, -2.6, 3.4, 9.1, 15], NORTH = -3.3, SOUTH = 1.2;
  function route(a, to) {
    const side = z => (z < -2.6 ? -1 : z > 0.28 ? 1 : 0);
    const from = side(a.z), want = side(to.z);
    if (from === want && from !== 0) return to;
    if (from === 0 && Math.abs(to.x - a.x) < 1.3) return to;
    // a spot inside the oven row (an unlock square): line up with it first, then step straight in
    if (want === 0 && from !== 0) return Math.abs(a.x - to.x) < 0.6 ? to : { x: to.x, z: from < 0 ? NORTH : SOUTH };
    const gap = GAPS.reduce((best, g) => (Math.abs(g - a.x) + Math.abs(g - to.x) < Math.abs(best - a.x) + Math.abs(best - to.x) ? g : best), GAPS[0]);
    const inLane = Math.abs(a.x - gap) < 0.35;
    if (from === -1) return inLane && a.z > NORTH - 0.5 ? { x: gap, z: SOUTH } : { x: gap, z: NORTH };
    if (from === 1) return inLane && a.z < SOUTH + 0.5 ? { x: gap, z: NORTH } : { x: gap, z: SOUTH };
    return inLane ? { x: gap, z: want < 0 ? NORTH : SOUTH } : { x: a.x, z: want < 0 ? NORTH : SOUTH };
  }
  function walk(a, to, speed, dt) {
    if (Math.hypot(to.x - a.x, to.z - a.z) >= 0.15) {
      const via = route(a, to);
      if (via !== to) { const dx = via.x - a.x, dz = via.z - a.z, d = Math.hypot(dx, dz) || 1, s = Math.min(d, speed * dt); a.x += dx / d * s; a.z += dz / d * s; a.face = Math.atan2(dx, dz); a.moving = true; return false; }
    }
    const dx = to.x - a.x, dz = to.z - a.z, d = Math.hypot(dx, dz);
    if (d < 0.15) { a.moving = false; return true; }
    const s = Math.min(d, speed * dt); a.x += dx / d * s; a.z += dz / d * s; a.face = Math.atan2(dx, dz); a.moving = true;
    return false;
  }
  function stepStaff(S, P, dt) {
    const speed = P.staffSpeed * (1 + 0.14 * S.upg.staff), cap = P.staffCarry + S.upg.staff;
    for (const w of S.staff) {
      if (w.role === 'cashier') { const r = zones(S.stations.register).serve; walk(w, { x: r.x, z: r.z }, speed, dt); if (!w.moving) w.face = 0; continue; }
      if (w.role === 'waiter') {
        const dirty = Object.values(S.stations).find(s => s.kind === 'table' && s.state === 'dirty');
        if (dirty) { if (walk(w, { x: dirty.x - 1.5, z: dirty.z }, speed, dt)) clean(S, dirty); }
        else walk(w, { x: 10.4, z: 2.8 }, speed, dt);
        continue;
      }
      if (!w.task) {
        w.idle -= dt;
        if (w.idle > 0) continue;
        if (w.carry.length) { // finish off what is left in hand
          const st = Object.values(S.stations).find(s => w.carry.some(i => room(S, s, i, P) > 0));
          if (st) w.task = { item: w.carry.find(i => room(S, st, i, P) > 0), to: st.id, from: null, n: w.carry.length, phase: 'give', t: 0 };
          else if (w.carry.length >= cap) w.carry.length = 0;
        }
        if (!w.task) w.task = plan(S, P, w);
        if (!w.task) { w.idle = 0.6; w.moving = false; continue; }
      }
      const k = w.task, to = S.stations[k.to]; k.t += dt;
      if (k.t > 16) { w.task = null; continue; }
      if (k.phase === 'get') {
        const from = S.stations[k.from];
        const at = from.kind === 'farm' ? { x: from.x + Math.sin(w.id * 2.4) * 1.4, z: from.z + from.d / 2 - 0.3 } : zones(from).out;
        const have = w.carry.filter(i => i === k.item).length;
        if (have >= k.n || w.carry.length >= cap) k.phase = 'give';
        else if (walk(w, at, speed, dt)) {
          work(S, P, w, dt, Math.min(cap, w.carry.length + k.n - have), [k.item]);
          const left = from.kind === 'farm' ? ripe(from) : from.ready;
          if (left === 0 && w.timer <= 0) { k.phase = have ? 'give' : 'get'; if (!have) w.task = null; }
        }
      } else {
        const z = zones(to).in;
        if (walk(w, { x: z.x, z: z.z }, speed, dt)) {
          work(S, P, w, dt, 0, [k.item]);
          if (!w.carry.some(i => room(S, to, i, P) > 0) && w.timer <= 0) w.task = null;
        }
      }
    }
  }

  // ---------- Customers ----------
  const DOOR = { x: 2.5, z: 16.5 };
  const queueSpot = i => ({ x: 1.6 + (i > 4 ? 1.5 : 0), z: 6.35 + (i > 4 ? (i - 5) : i) * 1.35 });
  function wantFor(S) {
    const menu = [['pizza', 1]];
    if (S.stations.oven2) menu.push(['cheesy', 1.2]);
    if (S.stations.oven3) menu.push(['veggie', 1.3]);
    let total = 0; for (const m of menu) total += m[1];
    let r = S.rng() * total, item = 'pizza';
    for (const [k, w] of menu) { r -= w; if (r <= 0) { item = k; break; } }
    return { item, count: 1 + (S.rng() < 0.4 ? 1 : 0) + (S.rng() < 0.12 + 0.02 * S.built.length ? 1 : 0) };
  }
  function clean(S, t) {
    const tip = S.tips[t.id] || 0;
    if (tip) { S.money += tip; S.earned += tip; S.tips[t.id] = 0; S.events.push({ type: 'cash', amount: tip, at: { x: t.x, z: t.z } }); }
    t.state = 'free'; S.events.push({ type: 'clean', at: { x: t.x, z: t.z } });
  }
  function stepCustomers(S, P, dt) {
    S.spawnT -= dt;
    const maxQueue = 3 + Math.min(5, Math.floor(S.built.length / 3));
    if (S.spawnT <= 0 && S.queue.length < maxQueue) {
      S.spawnT = Math.max(1.6, P.arriveGap - S.built.length * 0.16) * (0.75 + S.rng() * 0.5);
      const c = { id: S.nextId++, x: DOOR.x + (S.rng() - 0.5) * 2, z: DOOR.z, face: Math.PI, want: wantFor(S), state: 'queue', look: Math.floor(S.rng() * 1000), moving: true };
      S.customers.push(c); S.queue.push(c);
    }
    S.queue.forEach((c, i) => walk(c, queueSpot(i), P.customerSpeed, dt));
    const reg = S.stations.register, counter = S.stations.counter, head = S.queue[0];
    const serving = S.staff.some(w => w.role === 'cashier' && !w.moving) || within(S.player, zones(reg).serve);
    S.serving = serving;
    if (head && !head.moving) head.face = Math.PI;
    if (head && !head.moving && serving && counter.stock[head.want.item] >= head.want.count) {
      head.serveT = (head.serveT || 0) + dt;
      if (head.serveT >= P.serveTime) {
        counter.stock[head.want.item] -= head.want.count;
        const pay = priceOf(S, head.want.item) * head.want.count;
        S.cash.register += pay; S.served++; S.events.push({ type: 'sale', amount: pay, item: head.want.item });
        S.queue.shift();
        const table = Object.values(S.stations).find(s => s.kind === 'table' && s.state === 'free');
        if (table && S.rng() < 0.6) { head.state = 'toTable'; head.table = table.id; table.state = 'taken'; }
        else head.state = 'leave';
      }
    }
    for (let i = S.customers.length - 1; i >= 0; i--) {
      const c = S.customers[i];
      if (c.state === 'leave') { if (walk(c, DOOR, P.customerSpeed, dt)) S.customers.splice(i, 1); }
      else if (c.state === 'toTable') { const t = S.stations[c.table]; if (walk(c, { x: t.x + 1.15, z: t.z }, P.customerSpeed, dt)) { c.state = 'eat'; t.eat = P.eatTime; c.face = -Math.PI / 2; } }
      else if (c.state === 'eat') {
        const t = S.stations[c.table]; t.eat -= dt;
        if (t.eat <= 0) { t.state = 'dirty'; S.tips[t.id] = Math.round(priceOf(S, c.want.item) * c.want.count * P.tipShare); c.state = 'leave'; }
      }
    }
  }

  function stepDelivery(S, P, dt) {
    if (!S.stations.delivery || S.order) return;
    S.orderT -= dt;
    if (S.orderT > 0) return;
    const menu = ['pizza', 'cheesy', 'veggie'].filter((p, i) => [S.stations.oven, S.stations.oven2, S.stations.oven3][i]);
    const item = menu[Math.floor(S.rng() * menu.length)], count = 4 + Math.floor(S.rng() * 4);
    S.order = { item, count, got: 0, pay: Math.round(priceOf(S, item) * count * P.deliveryBonus / (S.boost.money > 0 ? 2 : 1)) };
    S.events.push({ type: 'order' });
  }

  function buy(S, P, u) {
    S.built.push(u.id); delete S.paid[u.id]; add(S, u.id);
    S.events.push({ type: 'unlock', id: u.id, label: u.label, at: padOf(S, u.id) });
    if (u.id === 'sign') { S.complete = true; S.events.push({ type: 'complete' }); }
  }
  function buyUpgrade(S, id) {
    const u = UPGRADES.find(x => x.id === id);
    if (!u || S.upg[id] >= u.max) return false;
    const cost = upgradeCost(S, u);
    if (S.money < cost) return false;
    S.money -= cost; S.upg[id]++; S.events.push({ type: 'upgrade', id });
    return true;
  }
  function nextShop(S, P) {
    if (!S.complete || S.shop >= SHOPS.length - 1) return null;
    return create({ shop: S.shop + 1, money: Math.round(150 * SHOPS[S.shop + 1].mult), earned: S.earned, served: S.served, built: [], paid: {}, upg: S.upg, cash: { register: 0, delivery: 0 } }, P, 11 + S.shop);
  }

  // One step. `input` is the chef's walking direction, each from -1 to 1.
  function step(S, P, dt, input) {
    S.t += dt; S.events.length = 0;
    const p = S.player;
    let ix = input ? input.x : 0, iz = input ? input.z : 0;
    const mag = Math.hypot(ix, iz); if (mag > 1) { ix /= mag; iz /= mag; }
    const speed = P.playerSpeed * (1 + 0.1 * S.upg.speed) * (S.boost.speed > 0 ? 1.6 : 1);
    const k = Math.min(1, dt * 14);
    p.vx += (ix * speed - p.vx) * k; p.vz += (iz * speed - p.vz) * k;
    p.x += p.vx * dt; p.z += p.vz * dt;
    p.moving = Math.hypot(p.vx, p.vz) > 0.6;
    if (p.moving) p.face = Math.atan2(p.vx, p.vz);
    // solid things push the chef out
    for (const st of Object.values(S.stations)) {
      if (!['machine', 'counter', 'register', 'delivery', 'desk', 'table'].includes(st.kind)) continue;
      const hw = (st.kind === 'table' ? 0.75 : st.w / 2) + 0.45, hd = (st.kind === 'table' ? 0.75 : st.d / 2) + 0.45;
      const dx = p.x - st.x, dz = p.z - st.z;
      if (Math.abs(dx) < hw && Math.abs(dz) < hd) { if (hw - Math.abs(dx) < hd - Math.abs(dz)) p.x = st.x + Math.sign(dx || 1) * hw; else p.z = st.z + Math.sign(dz || 1) * hd; }
    }
    const bx = Math.max(-17.2, Math.min(17.2, p.x)), bz = Math.max(-12.6, Math.min(13.6, p.z));
    if (bx !== p.x) { p.x = bx; p.vx = 0; }
    if (bz !== p.z) { p.z = bz; p.vz = 0; }

    // farms regrow, machines work
    const faster = 1 + 0.15 * S.upg.ovens;
    for (const st of Object.values(S.stations)) {
      if (st.kind === 'farm') for (let i = 0; i < st.plots.length; i++) { if (st.plots[i] < 1) { const before = st.plots[i]; st.plots[i] = Math.min(1, before + dt / st.grow); } }
      if (st.kind === 'machine') {
        const can = st.ready < P.machineOut && Object.keys(st.need).every(n => st.have[n] >= st.need[n]);
        if (st.work > 0) { st.work -= dt * faster; if (st.work <= 0) { st.work = 0; st.ready++; S.events.push({ type: 'made', item: st.out, at: st.id }); } }
        else if (can) { for (const n in st.need) st.have[n] -= st.need[n]; st.work = st.time; S.events.push({ type: 'start', at: st.id }); }
      }
    }

    work(S, P, p, dt, capacity(S, P), null);
    stepStaff(S, P, dt);
    stepCustomers(S, P, dt);
    stepDelivery(S, P, dt);

    // walking over money takes it; walking up to a dirty table cleans it
    for (const [key, id] of [['register', 'register'], ['delivery', 'delivery']]) {
      const st = S.stations[id];
      if (st && S.cash[key] > 0 && within(p, zones(st).cash)) { const amount = S.cash[key]; S.cash[key] = 0; S.money += amount; S.earned += amount; S.events.push({ type: 'cash', amount, at: zones(st).cash, from: key }); }
    }
    for (const st of Object.values(S.stations)) if (st.kind === 'table' && st.state === 'dirty' && within(p, zones(st).use)) clean(S, st);

    // unlock squares drain money while the chef stands on them
    S.paying = null;
    for (const u of nextUnlocks(S)) {
      const pad = padOf(S, u.id);
      if (Math.abs(p.x - pad.x) < 1.25 && Math.abs(p.z - pad.z) < 1.05 && Math.hypot(p.vx, p.vz) < speed * 0.55) {
        const cost = costOf(S, u), done = S.paid[u.id] || 0;
        const take = Math.min(S.money, cost - done, Math.max(1, Math.ceil(cost * dt / P.payTime)));
        if (take > 0) { S.money -= take; S.paid[u.id] = done + take; S.paying = u.id; }
        if ((S.paid[u.id] || 0) >= cost) buy(S, P, u);
        break;
      }
    }
    for (const b in S.boost) S.boost[b] = Math.max(0, S.boost[b] - dt);
    return S;
  }

  const SIM = { ITEMS, PIZZAS, NAMES, PRICE, SHOPS, STATIONS, UNLOCKS, BASE, UPGRADES, DOOR, create, toSave, step, zones, room, ripe, nextUnlocks, padOf, costOf, priceOf, upgradeCost, buyUpgrade, nextShop, capacity, queueSpot, demand, route };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIM; else root.SIM = SIM;
})(this);
