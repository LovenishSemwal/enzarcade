// Save and load. The town is rebuilt from its seed and then the player's
// changes are applied on top, so a save stays small.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, ITEMS = DD.Items.ITEMS;

  var VERSION = 2;

  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  function cleanEntry(e) {
    var out = {};
    for (var k in e) if (k !== 'eq') out[k] = e[k];
    return out;
  }

  function packExplored(arr) {
    var s = '';
    for (var i = 0; i < arr.length; i++) s += arr[i] ? '1' : '0';
    return s;
  }

  // Everything the player changed on one floor.
  function packLevel(w) {
    var meta = [], k;
    for (k in w.meta) {
      var m = w.meta[k];
      if (m.t === 'con' && m.items) meta.push([+k, { t: 'con', kind: m.kind, rare: m.rare || undefined, items: m.items.map(cleanEntry) }]);
      else if ((m.t === 'door' || m.t === 'win') && m.dirty) meta.push([+k, copy(m)]);
      else if (m.t === 'fire') meta.push([+k, copy(m)]);
    }
    return {
      meta: meta, removed: w.removed.slice(),
      placed: w.placed.map(function (i) { return [i, w.obj[i], w.variant[i], w.meta[i] ? copy(w.meta[i]) : null]; }),
      groundItems: w.groundItems.map(function (g) { return { x: g.x, y: g.y, e: cleanEntry(g.e) }; }),
      fhp: w.fhp || {}, corpses: w.corpses.slice(-240), splats: w.splats.slice(-160)
    };
  }

  function unpackLevel(w, wd) {
    var i, k;
    for (i = 0; i < (wd.removed || []).length; i++) {
      k = wd.removed[i];
      w.obj[k] = 0; w.variant[k] = 0; delete w.meta[k];
      w.removed.push(k);
    }
    for (i = 0; i < (wd.placed || []).length; i++) {
      var pl = wd.placed[i];
      w.obj[pl[0]] = pl[1]; w.variant[pl[0]] = pl[2];
      if (pl[3]) w.meta[pl[0]] = pl[3]; else delete w.meta[pl[0]];
      w.placed.push(pl[0]);
    }
    for (i = 0; i < (wd.meta || []).length; i++) {
      var mi = wd.meta[i][0], mv = wd.meta[i][1];
      if (mv.t === 'con') {
        var cur = w.meta[mi];
        if (!cur || cur.t !== 'con') continue;
        cur.items = (mv.items || []).filter(validEntry);
      } else {
        w.meta[mi] = mv;
      }
    }
    w.groundItems = (wd.groundItems || []).filter(function (g) { return validEntry(g.e); });
    w.corpses = wd.corpses || [];
    w.splats = wd.splats || [];
    w.fhp = wd.fhp || {};
  }

  function serialize(G) {
    var w = G.levels ? G.levels[0] : G.world, p = G.player, k;

    var player = {};
    for (k in p) {
      if (k === 'action' || k === 'inv' || k === 'equip' || k === 'anim') continue;
      player[k] = p[k];
    }
    player = copy(player);
    var inv = p.inv.map(cleanEntry);
    var equip = {};
    for (var slot in p.equip) equip[slot] = p.equip[slot] ? p.inv.indexOf(p.equip[slot]) : -1;

    var base = packLevel(w);

    var zombies = [];
    for (var i = 0; i < G.zombies.length; i++) {
      var z = G.zombies[i];
      if (z.hp <= 0) continue;
      // a zombie breaking in is saved as still chasing toward where it last saw you
      var st = z.state === 'breach' ? 'chase' : z.state;
      if (st !== 'investigate' && st !== 'roam' && st !== 'chase' && st !== 'search') st = 'idle';
      zombies.push([z.type, +z.x.toFixed(2), +z.y.toFixed(2), Math.round(z.hp), st, +z.tx.toFixed(1), +z.ty.toFixed(1),
        +z.lkx.toFixed(1), +z.lky.toFixed(1), Math.round(z.stateT || 0), z.lv || 0, z.loud || 0]);
    }

    return {
      v: VERSION, savedAt: Date.now(),
      seed: G.seed, time: G.time, real: G.real, rng: G.rng.getState(),
      power: G.power, powerOffAt: G.powerOffAt, weather: copy(G.weather), settings: copy(G.settings),
      stats: copy(G.stats), events: copy(G.events), saveT: G.saveT, tut: G.tut ? copy(G.tut) : null, mission: G.mission ? copy(G.mission) : null,
      player: player, inv: inv, equip: equip,
      world: Object.assign(base, {
        vehicles: (w.vehicles || []).map(function (c) { var o = copy(c); o.items = c.items.map(cleanEntry); return o; }),
        explored: packExplored(w.explored)
      }),
      upper: G.levels && G.levels[1] ? packLevel(G.levels[1]) : null,
      zombies: zombies, nextId: DD.Zombies.getNextId(),
      msgs: G.msgs.slice(-6)
    };
  }

  function check(cond, what) { if (!cond) throw new Error('Save is damaged: ' + what); }

  function validEntry(e) { return e && typeof e.id === 'string' && ITEMS[e.id] && e.n > 0; }

  function deserialize(data) {
    check(data && typeof data === 'object', 'not an object');
    check(data.v === VERSION, 'made by a different version');
    check(typeof data.seed === 'number' && typeof data.time === 'number', 'missing seed or time');
    check(data.player && Array.isArray(data.inv) && data.world && Array.isArray(data.zombies), 'missing sections');

    var G = DD.Game.create(data.seed, data.settings);
    var w = G.levels[0], i, k;
    G.msgs.length = 0;
    G.time = data.time; G.real = data.real || 0;
    G.rng.setState(data.rng >>> 0);
    G.power = !!data.power; G.powerOffAt = data.powerOffAt || 0;
    G.weather = data.weather || G.weather;
    G.stats = data.stats || G.stats;
    if (data.events) G.events = data.events;
    if (!G.events.drops) G.events.drops = [];
    G.saveT = data.saveT || 120;
    G.tut = data.tut || null;
    G.mission = data.mission || null;

    // world diff
    var wd = data.world;
    unpackLevel(w, wd);
    if (data.upper && G.levels[1]) unpackLevel(G.levels[1], data.upper);
    w.vehicles = (wd.vehicles || []).filter(function (c) { return isFinite(c.x) && isFinite(c.y); });
    w.vehicles.forEach(function (c) { c.items = (c.items || []).filter(validEntry); });
    if (typeof wd.explored === 'string' && wd.explored.length === w.explored.length) {
      for (i = 0; i < w.explored.length; i++) w.explored[i] = wd.explored.charCodeAt(i) === 49 ? 1 : 0;
    }

    // player
    var p = G.player;
    for (k in data.player) p[k] = data.player[k];
    p.action = null;
    p.anim = { swing: 0, swingDur: 0.5, push: 0, shoot: 0, hurt: 0, walk: 0 };
    p.lv = p.lv === 1 && G.levels[1] ? 1 : 0;
    G.world = G.levels[p.lv];
    if (p.driving && !DD.Vehicles.byId(G, p.driving)) p.driving = 0;
    p.inv = data.inv.filter(validEntry);
    p.equip = { hand: null, bag: null, body: null, hands: null };
    for (var slot in data.equip) {
      var ix = data.equip[slot];
      if (ix >= 0 && p.inv[ix] && data.inv[ix] && p.inv[ix].id === data.inv[ix].id) { p.equip[slot] = p.inv[ix]; p.inv[ix].eq = true; }
    }
    if (!isFinite(p.x) || !isFinite(p.y)) { p.x = w.spawn.x; p.y = w.spawn.y; }
    if (!p.driving && DD.World.blocked(G.world, p.x, p.y, C.PR)) {
      var f = DD.World.nearestFree(G.world, p.x, p.y, 4);
      if (f) { p.x = f.x + 0.5; p.y = f.y + 0.5; }
    }

    // zombies
    G.zombies.length = 0;
    for (i = 0; i < data.zombies.length; i++) {
      var r = data.zombies[i];
      if (!C.Z[r[0]] || !isFinite(r[1]) || !isFinite(r[2])) continue;
      var z = DD.Zombies.create(r[0], r[1], r[2], G.rng);
      z.hp = r[3]; z.state = r[4] || 'idle'; z.tx = r[5]; z.ty = r[6];
      if (r.length > 7) { z.lkx = r[7]; z.lky = r[8]; z.stateT = r[9]; z.lv = r[10] || 0; z.loud = r[11] || 0; }
      if (z.state === 'chase') { z.seenT = 1.6; z.tx = z.lkx; z.ty = z.lky; }
      G.zombies.push(z);
    }
    if (data.nextId) DD.Zombies.setNextId(Math.max(DD.Zombies.getNextId(), data.nextId));
    G.msgs = (data.msgs || []).map(function (m) { return { text: m.text, kind: m.kind, at: -10 }; });
    DD.say(G, 'Game loaded. Day ' + DD.Time.day(G) + ', ' + DD.Time.clock(G) + '.', 'info');
    return G;
  }

  DD.Save = { VERSION: VERSION, serialize: serialize, deserialize: deserialize };
})(typeof window !== 'undefined' ? window : globalThis);
