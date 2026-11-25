// The tile world: storage plus the questions every system asks of it
// (is this tile solid, can I see through it, can this circle move there).
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var T = DD.T, O = T.O, OBJ = T.OBJ;

  var EXPLORE_CELL = 4;

  function create(size, seed) {
    var n = size * size;
    var cells = Math.ceil(size / EXPLORE_CELL);
    return {
      size: size, seed: seed,
      ground: new Uint8Array(n),
      obj: new Uint8Array(n),
      variant: new Uint8Array(n),
      bld: new Uint16Array(n),
      meta: {},            // tile index -> state for doors, windows, containers, fires
      buildings: [],
      lamps: [],
      corpses: [],
      splats: [],
      groundItems: [],
      explored: new Uint8Array(cells * cells),
      exploreCells: cells,
      removed: [],         // furniture the player dismantled (for saves)
      placed: [],          // objects the player built (for saves)
      spawn: { x: size / 2, y: size / 2 }
    };
  }

  function idx(w, x, y) { return y * w.size + x; }
  function inb(w, x, y) { return x >= 0 && y >= 0 && x < w.size && y < w.size; }

  // Follows a 'ref' (the second tile of a car points at the first).
  function metaAt(w, i) {
    var m = w.meta[i];
    if (m && m.t === 'ref') return w.meta[m.i];
    return m;
  }
  function metaIndex(w, i) {
    var m = w.meta[i];
    return (m && m.t === 'ref') ? m.i : i;
  }

  function doorPassable(m) { return m.bar === 0 && (m.open || m.broken); }
  function windowPassable(m) { return m.bar === 0 && (m.open || m.broken); }

  // Blocks walking. Windows always block walking; they are climbed, not walked.
  function solid(w, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= w.size || ty >= w.size) return true;
    var i = ty * w.size + tx;
    var o = w.obj[i];
    if (o === 0) return false;
    if (o === O.DOOR) return !doorPassable(w.meta[i]);
    return OBJ[o].solid;
  }

  // Blocks sight and light.
  function opaque(w, tx, ty) {
    if (tx < 0 || ty < 0 || tx >= w.size || ty >= w.size) return true;
    var i = ty * w.size + tx;
    var o = w.obj[i];
    if (o === 0) return false;
    if (o === O.WALL) return true;
    if (o === O.DOOR) { var m = w.meta[i]; return m.bar >= 3 || !(m.open || m.broken); }
    if (o === O.WINDOW) return w.meta[i].bar >= 3;
    return false;
  }

  function blocked(w, x, y, r) {
    var x0 = Math.floor(x - r), x1 = Math.floor(x + r);
    var y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        if (!solid(w, tx, ty)) continue;
        var nx = Math.max(tx, Math.min(x, tx + 1));
        var ny = Math.max(ty, Math.min(y, ty + 1));
        var dx = x - nx, dy = y - ny;
        if (dx * dx + dy * dy < r * r) return true;
      }
    }
    return false;
  }

  var moveResult = { x: false, y: false };
  // Moves one axis at a time so things slide along walls. An entity that is
  // somehow inside something solid may move freely so it can get out.
  function moveCircle(w, ent, dx, dy, r) {
    moveResult.x = false; moveResult.y = false;
    var stuck = blocked(w, ent.x, ent.y, r);
    if (dx !== 0) {
      if (stuck || !blocked(w, ent.x + dx, ent.y, r)) ent.x += dx;
      else moveResult.x = true;
    }
    if (dy !== 0) {
      if (stuck || !blocked(w, ent.x, ent.y + dy, r)) ent.y += dy;
      else moveResult.y = true;
    }
    return moveResult;
  }

  // Line of sight between two points. The tiles the two ends stand in never block.
  function los(w, x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    var d = Math.sqrt(dx * dx + dy * dy);
    var n = Math.ceil(d * 3);
    if (n < 2) return true;
    var sx = dx / n, sy = dy / n;
    var stx = Math.floor(x0), sty = Math.floor(y0), etx = Math.floor(x1), ety = Math.floor(y1);
    var x = x0, y = y0, ltx = stx, lty = sty;
    for (var i = 1; i < n; i++) {
      x += sx; y += sy;
      var tx = Math.floor(x), ty = Math.floor(y);
      if (tx === ltx && ty === lty) continue;
      ltx = tx; lty = ty;
      if ((tx === stx && ty === sty) || (tx === etx && ty === ety)) continue;
      if (opaque(w, tx, ty)) return false;
    }
    return true;
  }

  // Nearest tile to (x, y) that an entity can stand on, or null.
  function nearestFree(w, x, y, maxR) {
    var cx = Math.floor(x), cy = Math.floor(y);
    for (var r = 0; r <= maxR; r++) {
      for (var dy = -r; dy <= r; dy++) {
        for (var dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          var tx = cx + dx, ty = cy + dy;
          if (inb(w, tx, ty) && w.obj[ty * w.size + tx] === 0) return { x: tx, y: ty };
        }
      }
    }
    return null;
  }

  function markExplored(w, x, y, radius) {
    var c = w.exploreCells;
    var x0 = Math.max(0, Math.floor((x - radius) / EXPLORE_CELL));
    var x1 = Math.min(c - 1, Math.floor((x + radius) / EXPLORE_CELL));
    var y0 = Math.max(0, Math.floor((y - radius) / EXPLORE_CELL));
    var y1 = Math.min(c - 1, Math.floor((y + radius) / EXPLORE_CELL));
    for (var cy = y0; cy <= y1; cy++) {
      for (var cx = x0; cx <= x1; cx++) w.explored[cy * c + cx] = 1;
    }
  }
  function isExplored(w, tx, ty) {
    return w.explored[Math.floor(ty / EXPLORE_CELL) * w.exploreCells + Math.floor(tx / EXPLORE_CELL)] === 1;
  }

  function addSplat(w, x, y, size) {
    w.splats.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, s: size });
    if (w.splats.length > 260) w.splats.shift();
  }
  function addCorpse(w, x, y, type, flip, id) {
    w.corpses.push({ x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, type: type, flip: flip ? 1 : 0, id: id || 0 });
    if (w.corpses.length > 240) w.corpses.shift();
  }

  function buildingAt(w, x, y) {
    var tx = Math.floor(x), ty = Math.floor(y);
    if (!inb(w, tx, ty)) return 0;
    return w.bld[ty * w.size + tx];
  }

  DD.World = {
    EXPLORE_CELL: EXPLORE_CELL,
    create: create, idx: idx, inb: inb, metaAt: metaAt, metaIndex: metaIndex,
    doorPassable: doorPassable, windowPassable: windowPassable,
    solid: solid, opaque: opaque, blocked: blocked, moveCircle: moveCircle, los: los,
    nearestFree: nearestFree, markExplored: markExplored, isExplored: isExplored,
    addSplat: addSplat, addCorpse: addCorpse, buildingAt: buildingAt
  };
})(typeof window !== 'undefined' ? window : globalThis);
