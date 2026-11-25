// Second storeys. Apartment blocks, the police station, the clinic and some of
// the larger houses get an upper floor: a second tile grid of the same size
// (everything outside those buildings is solid void), joined to the ground
// floor by stairs on the same tile. The player and every zombie carry a level
// number; zombies chasing or hearing you follow you up and down the stairs.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, TG = DD.T.G, O = DD.T.O, OBJ = DD.T.OBJ, World = DD.World, Rng = DD.Rng;

  O.VOID = 32;
  OBJ[O.VOID] = { name: '', solid: true, container: false, planks: 0 };

  var ROLES = {
    apartment: ['studio', 'bedroom', 'livingkitchen', 'bathroom', 'bedroom'],
    police: ['office', 'storeroom', 'office', 'armoury'],
    clinic: ['ward', 'office', 'storeroom', 'ward'],
    house: ['bedroom', 'bathroom', 'bedroom', 'storeroom']
  };
  var FURN = {
    studio: [[O.BED, 1], [O.WARDROBE, 1, 'wardrobe'], [O.CUPBOARD, 1, 'kitchen'], [O.FRIDGE, 1, 'fridge'], [O.SOFA, 1]],
    bedroom: [[O.BED, 1], [O.WARDROBE, 1, 'wardrobe'], [O.DESK, 1, 'desk']],
    livingkitchen: [[O.SOFA, 1], [O.CUPBOARD, 2, 'kitchen'], [O.FRIDGE, 1, 'fridge'], [O.SHELF, 1, 'living']],
    bathroom: [[O.TOILET, 1], [O.MEDCAB, 1, 'bathroom']],
    office: [[O.DESK, 2, 'desk'], [O.SHELF, 1, 'office']],
    storeroom: [[O.CRATE, 2, 'warehouse'], [O.SHELF, 1, 'office']],
    armoury: [[O.LOCKER, 3, 'armoury']],
    ward: [[O.BED, 2], [O.MEDCAB, 2, 'clinic'], [O.DESK, 1, 'desk']]
  };

  function build(w0) {
    var N = w0.size, rng = Rng.create(Rng.hash(w0.seed, 4242));
    var w1 = World.create(N, (w0.seed ^ 0x5bd1e995) >>> 0);
    w1.level = 1; w0.level = 0;
    w1.buildings = w0.buildings; w1.home = w0.home; w1.zones = w0.zones;
    w1.fhp = {}; w1.vehicles = [];
    w1.obj.fill(O.VOID);
    w0.upper = w1; w1.lower = w0;
    var I = function (x, y) { return y * N + x; };

    var picks = w0.buildings.filter(function (b) {
      if (b.burned || b.id === w0.home) return false;
      if (b.type === 'apartment' || b.type === 'police' || b.type === 'clinic') return true;
      return b.type === 'house' && b.w >= 10 && b.h >= 8 && rng.chance(0.45);
    });

    picks.forEach(function (b) {
      // stairs: a free ground-floor tile against an inside wall, away from openings
      var cands = [];
      for (var y = b.y + 2; y < b.y + b.h - 2; y++) for (var x = b.x + 2; x < b.x + b.w - 2; x++) {
        var i = I(x, y);
        if (w0.obj[i] !== 0) continue;
        var walls = 0, bad = false;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
          var o = w0.obj[I(x + d[0], y + d[1])];
          if (o === O.WALL) walls++;
          if (o === O.DOOR || o === O.WINDOW) bad = true;
          if (o !== 0 && o !== O.WALL) bad = true;           // never the only way to reach furniture
        });
        // keep at least two open neighbours so it never blocks a room
        var open = 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { if (w0.obj[I(x + d[0], y + d[1])] === 0) open++; });
        if (walls >= 1 && !bad && open >= 2) cands.push([x, y]);
      }
      if (!cands.length) return;
      var st = cands[Math.floor(rng() * cands.length)];
      b.floors = 2;
      b.stairs = { x: st[0], y: st[1] };
      w0.obj[I(st[0], st[1])] = O.STAIRS; delete w0.meta[I(st[0], st[1])];

      // the upper shell
      var def = DD.Gen.TYPES[b.type];
      for (y = b.y; y < b.y + b.h; y++) for (x = b.x; x < b.x + b.w; x++) {
        var j = I(x, y);
        var edge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
        w1.bld[j] = b.id;
        w1.ground[j] = b.type === 'house' || b.type === 'apartment' ? (rng.chance(0.5) ? TG.CARPET : TG.WOOD) : TG.TILE;
        w1.obj[j] = edge ? O.WALL : 0;
        w1.variant[j] = edge ? def.wall : 0;
      }
      w1.obj[I(st[0], st[1])] = O.STAIRS;
      // windows every few tiles
      for (x = b.x + 1; x < b.x + b.w - 1; x++) {
        if ((x - b.x) % 3 === 1) { win(w1, I(x, b.y), 0); win(w1, I(x, b.y + b.h - 1), 0); }
      }
      for (y = b.y + 1; y < b.y + b.h - 1; y++) {
        if ((y - b.y) % 3 === 1) { win(w1, I(b.x, y), 1); win(w1, I(b.x + b.w - 1, y), 1); }
      }
      var rooms = [];
      split(w1, rng, b, b.x + 1, b.y + 1, b.x + b.w - 2, b.y + b.h - 2, 3, b.type === 'apartment' ? 4 : 2, rooms, st);
      var roles = ROLES[b.type] || ROLES.house;
      rooms.sort(function (a, c) { return (c.x1 - c.x0) * (c.y1 - c.y0) - (a.x1 - a.x0) * (a.y1 - a.y0); });
      rooms.forEach(function (r, k) {
        var list = FURN[roles[k % roles.length]] || [];
        list.forEach(function (f) { alongWall(w1, rng, r, f[0], f[1], f[2], st); });
      });
    });
    return w1;
  }

  function win(w, i, orient) {
    if (w.obj[i] !== O.WALL) return;
    w.obj[i] = O.WINDOW; w.variant[i] = orient;
    w.meta[i] = { t: 'win', open: false, broken: false, hp: C.WINDOW_HP, bar: 0, barHp: 0 };
  }

  function split(w, rng, b, x0, y0, x1, y1, minS, depth, rooms, st) {
    var N = w.size, I = function (x, y) { return y * N + x; };
    var rw = x1 - x0 + 1, rh = y1 - y0 + 1;
    var canV = rw >= 2 * minS + 1, canH = rh >= 2 * minS + 1;
    if (depth <= 0 || (!canV && !canH)) { rooms.push({ x0: x0, y0: y0, x1: x1, y1: y1 }); return; }
    var vertical = canV && (!canH || rw > rh);
    var cands = [], s, t;
    if (vertical) { for (s = x0 + minS; s <= x1 - minS; s++) if (s !== st[0] && w.obj[I(s, y0 - 1)] === O.WALL && w.obj[I(s, y1 + 1)] === O.WALL) cands.push(s); }
    else { for (s = y0 + minS; s <= y1 - minS; s++) if (s !== st[1] && w.obj[I(x0 - 1, s)] === O.WALL && w.obj[I(x1 + 1, s)] === O.WALL) cands.push(s); }
    if (!cands.length) { rooms.push({ x0: x0, y0: y0, x1: x1, y1: y1 }); return; }
    s = cands[Math.floor(rng() * cands.length)];
    var wallV = DD.Gen.TYPES[b.type].wall;
    if (vertical) {
      for (t = y0; t <= y1; t++) { w.obj[I(s, t)] = O.WALL; w.variant[I(s, t)] = wallV; }
      door(w, I(s, rng.int(y0, y1)), 1);
      split(w, rng, b, x0, y0, s - 1, y1, minS, depth - 1, rooms, st);
      split(w, rng, b, s + 1, y0, x1, y1, minS, depth - 1, rooms, st);
    } else {
      for (t = x0; t <= x1; t++) { w.obj[I(t, s)] = O.WALL; w.variant[I(t, s)] = wallV; }
      door(w, I(rng.int(x0, x1), s), 0);
      split(w, rng, b, x0, y0, x1, s - 1, minS, depth - 1, rooms, st);
      split(w, rng, b, x0, s + 1, x1, y1, minS, depth - 1, rooms, st);
    }
  }
  function door(w, i, orient) {
    w.obj[i] = O.DOOR; w.variant[i] = orient;
    w.meta[i] = { t: 'door', open: false, locked: false, broken: false, hp: C.IDOOR_HP, bar: 0, barHp: 0, ext: false };
  }

  // Furniture along walls, never next to a door, the stairs, or cutting a room in two.
  function alongWall(w, rng, room, o, count, kind, st) {
    var N = w.size, I = function (x, y) { return y * N + x; };
    var cands = [];
    for (var y = room.y0; y <= room.y1; y++) for (var x = room.x0; x <= room.x1; x++) {
      if (w.obj[I(x, y)] !== 0 || (x === st[0] && y === st[1])) continue;
      var nb = [[1, 0], [-1, 0], [0, 1], [0, -1]], wall = false, bad = false;
      for (var k = 0; k < 4; k++) {
        var oo = w.obj[I(x + nb[k][0], y + nb[k][1])];
        if (oo === O.WALL) wall = true;
        if (oo === O.DOOR || oo === O.WINDOW || oo === O.STAIRS) bad = true;
      }
      if (wall && !bad) cands.push([x, y]);
    }
    rng.shuffle(cands);
    var placed = 0;
    for (var c = 0; c < cands.length && placed < count; c++) {
      var i = I(cands[c][0], cands[c][1]);
      w.obj[i] = o; w.variant[i] = rng.int(0, 3);
      if (!connected(w, room)) { w.obj[i] = 0; continue; }
      if (kind) w.meta[i] = { t: 'con', kind: kind, items: null };
      placed++;
    }
  }
  function connected(w, room) {
    var N = w.size, total = 0, sx = -1, sy = -1, x, y;
    for (y = room.y0; y <= room.y1; y++) for (x = room.x0; x <= room.x1; x++) {
      var o = w.obj[y * N + x];
      if (o === 0 || o === O.STAIRS) { total++; if (sx < 0) { sx = x; sy = y; } }
    }
    if (!total) return false;
    var seen = {}, stack = [[sx, sy]], n = 0;
    seen[sy * N + sx] = 1;
    while (stack.length) {
      var c = stack.pop(); n++;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
        var nx = c[0] + d[0], ny = c[1] + d[1];
        if (nx < room.x0 || nx > room.x1 || ny < room.y0 || ny > room.y1) return;
        var i = ny * N + nx, o = w.obj[i];
        if ((o !== 0 && o !== O.STAIRS) || seen[i]) return;
        seen[i] = 1; stack.push([nx, ny]);
      });
    }
    return n === total;
  }

  // ---------- moving between floors ----------

  function stairsOf(G, b) { var bd = G.levels[0].buildings[b - 1]; return bd && bd.stairs; }

  function climb(G, t) {
    var p = G.player;
    var to = p.lv ? 0 : 1;
    var b = G.world.bld[t.i];
    if (!b || !stairsOf(G, b)) return;
    DD.Player.startAction(G, {
      type: 'climb', label: to ? 'Going upstairs' : 'Going downstairs', dur: 0.9, cancel: false,
      fx: p.x, fy: p.y, tx: t.x + 0.5, ty: t.y + 0.5, sfx: 'stairs',
      done: function () {
        p.lv = to; G.world = G.levels[to];
        p.x = t.x + 0.5; p.y = t.y + 0.5;
        DD.Noise.emit(G, p.x, p.y, 4, 'stairs');
        // anyone hunting you in this building hears you go
        for (var k = 0; k < G.zombies.length; k++) {
          var z = G.zombies[k];
          if ((z.lv || 0) === to) continue;
          var inB = G.levels[z.lv || 0].bld[Math.floor(z.y) * G.levels[0].size + Math.floor(z.x)] === b;
          if (inB && (z.state === 'chase' || z.state === 'investigate' || z.state === 'search' || z.state === 'breach')) {
            z.tlv = to; z.tx = p.x; z.ty = p.y; z.state = 'investigate'; z.loud = 12; z.path = null; z.pathT = 0;
          }
        }
      }
    });
  }

  // A zombie that wants another level walks to the stairs and takes them.
  function zombieStairs(G, z) {
    if (z.tlv === undefined || z.tlv === (z.lv || 0)) return false;
    var w = G.levels[z.lv || 0], N = w.size;
    var b = w.bld[Math.floor(z.y) * N + Math.floor(z.x)] || G.levels[z.tlv].bld[Math.floor(z.ty) * N + Math.floor(z.tx)];
    var st = b && stairsOf(G, b);
    if (!st) { z.tlv = z.lv || 0; return false; }
    var dx = st.x + 0.5 - z.x, dy = st.y + 0.5 - z.y;
    if (dx * dx + dy * dy < 0.5) {
      z.lv = z.tlv; z.x = st.x + 0.5; z.y = st.y + 0.5; z.path = null; z.pathT = 0;
      return false;
    }
    return { x: st.x + 0.5, y: st.y + 0.5 };
  }

  function populate(G) {
    var w1 = G.levels[1], N = w1.size;
    G.levels[0].buildings.forEach(function (b) {
      if (b.floors !== 2) return;
      var n = G.rng.int(0, b.type === 'apartment' ? 4 : 2);
      for (var k = 0; k < n; k++) {
        for (var tries = 0; tries < 20; tries++) {
          var x = G.rng.int(b.x + 1, b.x + b.w - 2), y = G.rng.int(b.y + 1, b.y + b.h - 2);
          if (w1.obj[y * N + x] !== 0) continue;
          var z = DD.Zombies.create(G.rng.chance(0.15) ? 'runner' : 'regular', x + 0.5, y + 0.5, G.rng);
          z.lv = 1; G.zombies.push(z);
          break;
        }
      }
    });
  }

  DD.Floors = { build: build, climb: climb, zombieStairs: zombieStairs, populate: populate, stairsOf: stairsOf };
})(typeof window !== 'undefined' ? window : globalThis);
