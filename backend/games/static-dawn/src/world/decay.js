// What the outbreak did to the town. Runs right after generation with its own
// seeded random stream, so it is part of the seed and costs nothing to save:
// burned houses, smashed windows, kicked-in doors, homes boarded up by people
// who did not make it, wrecks, a failed checkpoint, bodies, blood trails,
// trash, weeds, graffiti and SOS painted on roofs.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, TG = DD.T.G, O = DD.T.O, Rng = DD.Rng;

  var WALL_TAGS = ['HELP', 'DEAD', 'RUN', 'NO FOOD', 'KEEP OUT', 'SOS', 'GONE', 'X', 'GOD?', 'SORRY', 'INFECTED', 'NORTH', 'DONT', 'MOM'];
  var ROOF_TAGS = ['SOS', 'HELP', 'ALIVE'];
  var LITTER_STREET = ['bag', 'bag', 'paper', 'paper', 'paper', 'box', 'can', 'can', 'case', 'shoe', 'oil', 'leaves'];

  function apply(w) {
    var N = w.size, rng = Rng.create(Rng.hash(w.seed, 777));
    var obj = w.obj, ground = w.ground, meta = w.meta, bld = w.bld, variant = w.variant;
    var I = function (x, y) { return y * N + x; };
    var free = function (x, y) { return x >= 1 && y >= 1 && x < N - 1 && y < N - 1 && obj[I(x, y)] === 0; };
    var cell = 8, cells = Math.ceil(N / cell);
    w.litter = []; for (var c = 0; c < cells * cells; c++) w.litter.push([]);
    w.litterCell = cell;
    w.smokes = []; w.decor = {};
    function litter(x, y, k, v) {
      var cx = Math.floor(x / cell), cy = Math.floor(y / cell);
      if (cx < 0 || cy < 0 || cx >= cells || cy >= cells) return;
      w.litter[cy * cells + cx].push({ x: x, y: y, k: k, v: v === undefined ? rng.int(0, 3) : v, f: rng.chance(0.5) });
    }
    function decor(i, d) { (w.decor[i] = w.decor[i] || []).push(d); }
    function corpse(x, y) {
      w.corpses.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, type: rng.chance(0.15) ? 'runner' : 'regular', flip: rng.chance(0.5) ? 1 : 0, id: rng.int(1, 1e9), old: 1 });
      litter(x + rng.range(-0.3, 0.3), y + rng.range(-0.2, 0.2), 'blood');
    }

    var houses = w.buildings.filter(function (b) { return b.type === 'house' && b.id !== w.home; });
    rng.shuffle(houses);

    // ---- burned houses ----
    var burned = houses.slice(0, 3);
    burned.forEach(function (b) {
      b.burned = true;
      for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) {
        var i = I(x, y), m = meta[i], o = obj[i];
        if (o === 0) ground[i] = TG.ASH;
        if (o === O.WALL) variant[i] = 4;
        if (m && m.t === 'win') { m.broken = true; m.hp = 0; }
        if (m && m.t === 'door') { m.broken = true; m.locked = false; m.hp = 0; }
        if (m && m.t === 'con') m.kind = 'burnt';
        if (o !== 0 && o !== O.WALL && o !== O.DOOR && o !== O.WINDOW && rng.chance(0.35)) {
          obj[i] = 0; variant[i] = 0; delete meta[i]; ground[i] = TG.ASH;
        }
        if (obj[i] === 0 && rng.chance(0.12)) litter(x + 0.5, y + 0.5, 'char');
      }
      // the yard is scorched too
      for (var k = 0; k < 10; k++) {
        var sx = b.x + rng.int(-2, b.w + 1), sy = b.y + rng.int(-2, b.h + 1);
        if (sx > 0 && sy > 0 && sx < N && sy < N && !bld[I(sx, sy)]) litter(sx + 0.5, sy + 0.5, 'char');
      }
      w.smokes.push({ x: b.x + b.w / 2, y: b.y + b.h / 2, s: 1.4 });
    });

    // ---- boarded up by someone who did not make it ----
    var boarded = houses.slice(3, 3 + Math.max(2, Math.round(houses.length * 0.08)));
    boarded.forEach(function (b) {
      b.boarded = true;
      var inside = [];
      for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) {
        var i = I(x, y), m = meta[i];
        var edge = x === b.x || y === b.y || x === b.x + b.w - 1 || y === b.y + b.h - 1;
        if (edge && m && m.t === 'win') { m.bar = rng.int(1, 3); m.barHp = m.bar * C.BAR_HP; m.open = false; }
        if (edge && m && m.t === 'door' && rng.chance(0.6)) { m.bar = rng.int(1, 2); m.barHp = m.bar * C.BAR_HP; m.open = false; }
        if (!edge && obj[i] === 0) inside.push([x, y]);
        if (m && m.t === 'con' && !m.rare && rng.chance(0.4)) m.kind = 'survivor';
      }
      if (inside.length) { var spot = rng.pick(inside); corpse(spot[0] + 0.5, spot[1] + 0.5); litter(spot[0] + 0.5, spot[1] + 0.9, 'casings'); }
    });

    // ---- the rest: windows smashed, doors kicked in or left open ----
    for (var key in meta) {
      var mm = meta[key], ii = +key;
      var bb = bld[ii] ? w.buildings[bld[ii] - 1] : null;
      if (!bb || bb.id === w.home || bb.burned || bb.boarded) continue;
      var x0 = ii % N, y0 = (ii - x0) / N;
      if (mm.t === 'win' && rng.chance(0.2)) {
        mm.broken = true; mm.hp = 0;
        // glass on both sides of the frame
        litter(x0 + 0.5 + rng.range(-0.6, 0.6), y0 + 0.5 + rng.range(-0.6, 0.6), 'glass');
        litter(x0 + 0.5 + rng.range(-0.6, 0.6), y0 + 0.5 + rng.range(-0.6, 0.6), 'glass');
      } else if (mm.t === 'win' && rng.chance(0.06)) mm.open = true;
      if (mm.t === 'door' && mm.ext) {
        var r = rng();
        if (r < 0.1) { mm.broken = true; mm.locked = false; mm.hp = 0; litter(x0 + 0.5, y0 + 0.5, 'paper'); }
        else if (r < 0.22) { mm.open = true; mm.locked = false; }
        // a blood trail out of some doors
        if (r > 0.88) {
          var dx = bb.side === 'w' ? -1 : bb.side === 'e' ? 1 : 0, dy = bb.side === 'n' ? -1 : bb.side === 's' ? 1 : 0;
          for (var t = 1; t < 7; t++) litter(x0 + 0.5 + dx * t + rng.range(-0.3, 0.3), y0 + 0.5 + dy * t + rng.range(-0.3, 0.3), 'blood', 1);
          if (rng.chance(0.6)) corpse(x0 + 0.5 + dx * 7, y0 + 0.5 + dy * 7);
        }
      }
    }

    // ---- wrecks ----
    var carTiles = [];
    for (var ci = 0; ci < N * N; ci++) if (obj[ci] === O.CAR && !(variant[ci] & 2)) carTiles.push(ci);
    carTiles.forEach(function (i) {
      if (!rng.chance(0.3)) return;
      var dir = variant[i] & 1, j = dir ? i + N : i + 1;
      variant[i] |= 16; variant[j] |= 16;
      if (meta[i]) meta[i].kind = 'burnt';
      var x = i % N, y = (i - x) / N;
      litter(x + 0.5 + (dir ? 0 : 0.5), y + 0.5 + (dir ? 0.5 : 0), 'char');
      if (rng.chance(0.35)) w.smokes.push({ x: x + (dir ? 0.5 : 1), y: y + (dir ? 1 : 0.5), s: 0.7 });
    });

    // ---- the checkpoint that fell: north edge of the civic block ----
    var R = DD.Gen.ROADS, cy = R[2] + 1, cx0 = R[2] + 8;
    for (var bx = cx0; bx < cx0 + 16; bx++) {
      var i2 = I(bx, cy);
      if (ground[i2] === TG.ROAD || ground[i2] === TG.ROAD_LX) {
        if (bx % 5 === 0) continue;                              // gaps to walk through
        if (obj[i2] === 0) { obj[i2] = bx % 3 ? O.SANDBAG : O.BARRIER; variant[i2] = bx % 2; }
      }
      if (rng.chance(0.5)) litter(bx + rng.range(0, 1), cy + 1 + rng.range(0, 1.5), 'casings');
      if (rng.chance(0.18) && free(bx, cy + 2)) corpse(bx + 0.5, cy + 2.5);
    }

    // ---- streets: bodies, trash, weeds ----
    for (var y = 1; y < N - 1; y++) for (var x = 1; x < N - 1; x++) {
      var i = I(x, y), g = ground[i];
      if (obj[i] !== 0 && obj[i] !== O.TREE && obj[i] !== O.BUSH) continue;
      var outdoor = !bld[i];
      if (outdoor && (g === TG.ROAD || g === TG.ROAD_LX || g === TG.ROAD_LY || g === TG.LOT || g === TG.LOT_LINE)) {
        if (rng.chance(0.022)) litter(x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), rng.pick(LITTER_STREET));
        if (rng.chance(0.03)) litter(x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), 'weed');
        if (rng.chance(0.0035)) corpse(x + 0.5, y + 0.5);
      } else if (outdoor && g === TG.PAVE) {
        if (rng.chance(0.04)) litter(x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), rng.pick(LITTER_STREET));
        if (rng.chance(0.05)) litter(x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), 'weed');
        if (rng.chance(0.004)) corpse(x + 0.5, y + 0.5);
      } else if (outdoor && (g === TG.GRASS || g === TG.PATH)) {
        if (obj[i] === O.TREE && rng.chance(0.2)) variant[i] = 4;       // dead trees
        if (rng.chance(0.012)) litter(x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), rng.chance(0.6) ? 'leaves' : 'paper');
      } else if (!outdoor && obj[i] === 0 && ground[i] !== TG.ASH) {
        var bd = w.buildings[bld[i] - 1];
        if (bd.id === w.home) continue;
        if (rng.chance(0.05)) litter(x + rng.range(0.1, 0.9), y + rng.range(0.1, 0.9), rng.chance(0.7) ? 'paper' : 'blood');
        if (rng.chance(0.004)) corpse(x + 0.5, y + 0.5);
      }
    }

    // ---- graffiti on outside walls, SOS on roofs ----
    var faces = [];
    w.buildings.forEach(function (b) {
      if (b.id === w.home) return;
      for (var x = b.x + 1; x < b.x + b.w - 3; x++) if (obj[I(x, b.y + b.h - 1)] === O.WALL) faces.push({ i: I(x, b.y + b.h - 1), f: 'L', b: b });
      for (var y = b.y + 1; y < b.y + b.h - 3; y++) if (obj[I(b.x + b.w - 1, y)] === O.WALL) faces.push({ i: I(b.x + b.w - 1, y), f: 'R', b: b });
    });
    rng.shuffle(faces);
    var used = {};
    var cols = ['#c83a2e', '#e8e0cc', '#2a2a2a', '#d8a030'];
    for (var gk = 0, n = 0; gk < faces.length && n < 34; gk++) {
      var fc = faces[gk];
      if (used[fc.b.id] > 1) continue;
      used[fc.b.id] = (used[fc.b.id] || 0) + 1;
      var text = rng.pick(WALL_TAGS);
      var span = Math.ceil(text.length * 4 / 16) + (text.length > 4 ? 0 : 0);
      var tag = { text: text, col: rng.pick(cols), face: fc.f, x: fc.i % N, y: Math.floor(fc.i / N), z: rng.int(9, 17) };
      for (var s = 0; s < Math.max(1, span); s++) {
        var ti = fc.f === 'L' ? fc.i + s : fc.i + s * N;
        if (obj[ti] !== O.WALL && obj[ti] !== O.WINDOW && obj[ti] !== O.DOOR) break;
        decor(ti, { type: 'wall', tag: tag });
      }
      n++;
    }
    var roofs = w.buildings.filter(function (b) { return !b.burned && b.id !== w.home && b.w >= 9 && (b.type === 'house' || b.type === 'apartment' || b.type === 'clinic'); });
    rng.shuffle(roofs);
    roofs.slice(0, 4).forEach(function (b) {
      var tag = { text: rng.pick(ROOF_TAGS), col: '#e8e2d2', b: b.id, x: b.x + 1.2, y: b.y + b.h / 2 - 1.1 };
      for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) decor(I(x, y), { type: 'roof', tag: tag });
    });
  }

  DD.Decay = { apply: apply };
})(typeof window !== 'undefined' ? window : globalThis);
