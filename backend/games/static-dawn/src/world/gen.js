// Town generation: a road grid, zoned blocks, buildings with rooms and
// furniture. Everything comes from the seed, so a save only needs the seed
// plus what the player changed.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, T = DD.T, G = T.G, O = T.O, World = DD.World, Rng = DD.Rng;

  var ROADS = [12, 44, 76, 108, 140, 172]; // first tile of each 4-wide road
  var BLOCKS = ROADS.length - 1;

  function onRoad(v) {
    for (var i = 0; i < ROADS.length; i++) if (v >= ROADS[i] && v <= ROADS[i] + 3) return true;
    return false;
  }
  function byRoad(v) {
    for (var i = 0; i < ROADS.length; i++) if (v === ROADS[i] - 1 || v === ROADS[i] + 4) return true;
    return false;
  }
  function roadLine(v) {
    for (var i = 0; i < ROADS.length; i++) if (v === ROADS[i] + 1) return true;
    return false;
  }

  // wall: palette index. win: window spacing. lock: chance the front door is locked.
  var TYPES = {
    house: { name: 'House', floor: G.WOOD, wall: 0, minS: 3, depth: 3, win: 3, lock: 0.3, store: 'kitchen' },
    apartment: { name: 'Apartments', floor: G.CARPET, wall: 1, minS: 3, depth: 5, win: 3, lock: 0, store: 'kitchen' },
    grocery: { name: 'Grocery', floor: G.TILE, wall: 2, shop: true, win: 3, lock: 0.2, store: 'grocery' },
    supermarket: { name: 'Supermarket', floor: G.TILE, wall: 2, shop: true, win: 3, lock: 0.2, store: 'grocery' },
    pharmacy: { name: 'Pharmacy', floor: G.TILE, wall: 2, shop: true, win: 3, lock: 0.3, store: 'pharmacy' },
    hardware: { name: 'Hardware store', floor: G.CONC, wall: 3, shop: true, win: 4, lock: 0.3, store: 'hardware' },
    gas: { name: 'Gas station', floor: G.TILE, wall: 2, shop: true, win: 2, lock: 0.1, store: 'grocery' },
    police: { name: 'Police station', floor: G.CONC, wall: 3, minS: 3, depth: 3, win: 5, lock: 0.6, store: 'police' },
    clinic: { name: 'Clinic', floor: G.TILE, wall: 2, minS: 3, depth: 3, win: 3, lock: 0.2, store: 'pharmacy' },
    warehouse: { name: 'Warehouse', floor: G.CONC, wall: 3, shop: true, win: 6, lock: 0.4, store: 'warehouse' }
  };

  // [object, how many, loot kind]. '@' means the building's own store kind.
  var FURNITURE = {
    living: [[O.SOFA, 1], [O.TABLE, 1], [O.SHELF, 1, 'living']],
    kitchen: [[O.CUPBOARD, 2, 'kitchen'], [O.FRIDGE, 1, 'fridge'], [O.STOVE, 1], [O.TABLE, 1]],
    bedroom: [[O.BED, 1], [O.WARDROBE, 1, 'wardrobe'], [O.DESK, 1, 'desk']],
    bathroom: [[O.TOILET, 1], [O.MEDCAB, 1, 'bathroom']],
    studio: [[O.BED, 1], [O.CUPBOARD, 2, 'kitchen'], [O.FRIDGE, 1, 'fridge'], [O.SOFA, 1],
      [O.WARDROBE, 1, 'wardrobe'], [O.MEDCAB, 1, 'bathroom']],
    livingkitchen: [[O.SOFA, 1], [O.CUPBOARD, 2, 'kitchen'], [O.FRIDGE, 1, 'fridge'], [O.STOVE, 1],
      [O.SHELF, 1, 'living']],
    storeroom: [[O.CRATE, 3, '@'], [O.SHELF, 1, '@']],
    office: [[O.DESK, 2, 'desk'], [O.SHELF, 1, 'office']],
    armoury: [[O.LOCKER, 4, 'armoury'], [O.CRATE, 1, 'armoury']],
    policeoffice: [[O.DESK, 3, 'desk'], [O.LOCKER, 2, 'police'], [O.TABLE, 1]],
    ward: [[O.BED, 3], [O.MEDCAB, 3, 'clinic'], [O.DESK, 1, 'desk']]
  };

  function generate(seed) {
    var N = C.MAP;
    var rng = Rng.create(seed);
    var w = World.create(N, seed);
    var ground = w.ground, obj = w.obj, variant = w.variant, bld = w.bld, meta = w.meta;

    function I(x, y) { return y * N + x; }
    function setObj(x, y, o, v) { var i = I(x, y); obj[i] = o; variant[i] = v || 0; return i; }
    function setCon(x, y, o, kind, v) {
      var i = setObj(x, y, o, v);
      meta[i] = { t: 'con', kind: kind, items: null };
      return i;
    }
    function setDoor(x, y, orient, ext) {
      var i = setObj(x, y, O.DOOR, orient);
      meta[i] = { t: 'door', open: false, locked: false, broken: false,
        hp: ext ? C.DOOR_HP : C.IDOOR_HP, bar: 0, barHp: 0, ext: !!ext };
      return i;
    }
    function setWindow(x, y, orient) {
      var i = setObj(x, y, O.WINDOW, orient);
      meta[i] = { t: 'win', open: false, broken: false, hp: C.WINDOW_HP, bar: 0, barHp: 0 };
      return i;
    }
    function free(x, y) { return x >= 0 && y >= 0 && x < N && y < N && obj[I(x, y)] === 0; }
    function nearBuilding(x, y) {
      for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
        var xx = x + dx, yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < N && yy < N && bld[I(xx, yy)] !== 0) return true;
      }
      return false;
    }

    // ---------- roads ----------
    var x, y, i;
    for (y = 0; y < N; y++) {
      for (x = 0; x < N; x++) {
        var rx = onRoad(x), ry = onRoad(y);
        i = I(x, y);
        if (rx || ry) {
          ground[i] = G.ROAD;
          if (rx && !ry && roadLine(x) && y % 4 < 2) ground[i] = G.ROAD_LY;
          if (ry && !rx && roadLine(y) && x % 4 < 2) ground[i] = G.ROAD_LX;
        } else if (byRoad(x) || byRoad(y)) {
          ground[i] = G.PAVE;
        } else {
          ground[i] = G.GRASS;
        }
      }
    }
    for (y = 0; y < N; y++) {
      for (x = 0; x < N; x++) {
        if (ground[I(x, y)] !== G.PAVE) continue;
        var lampHere = (byRoad(x) && !byRoad(y) && y % 16 === 8 && onRoad(x + 1)) ||
          (byRoad(y) && !byRoad(x) && x % 16 === 0 && onRoad(y + 1));
        if (lampHere) w.lamps.push(setObj(x, y, O.LAMP));
        else if (rng.chance(0.006)) setCon(x, y, O.BIN, 'bin');
      }
    }

    // ---------- buildings ----------
    function connected(room) {
      var total = 0, sx = -1, sy = -1, xx, yy;
      for (yy = room.y0; yy <= room.y1; yy++) for (xx = room.x0; xx <= room.x1; xx++) {
        if (obj[I(xx, yy)] === 0) { total++; if (sx < 0) { sx = xx; sy = yy; } }
      }
      if (total === 0) return false;
      var seen = {}, stack = [[sx, sy]], count = 0;
      seen[I(sx, sy)] = 1;
      while (stack.length) {
        var c = stack.pop(); count++;
        var nb = [[c[0] + 1, c[1]], [c[0] - 1, c[1]], [c[0], c[1] + 1], [c[0], c[1] - 1]];
        for (var k = 0; k < 4; k++) {
          var nx = nb[k][0], ny = nb[k][1];
          if (nx < room.x0 || nx > room.x1 || ny < room.y0 || ny > room.y1) continue;
          var ni = I(nx, ny);
          if (obj[ni] !== 0 || seen[ni]) continue;
          seen[ni] = 1; stack.push([nx, ny]);
        }
      }
      return count === total;
    }

    function nextTo(x0, y0, kinds) {
      var nb = [[x0 + 1, y0], [x0 - 1, y0], [x0, y0 + 1], [x0, y0 - 1]];
      for (var k = 0; k < 4; k++) {
        var o = obj[I(nb[k][0], nb[k][1])];
        for (var j = 0; j < kinds.length; j++) if (o === kinds[j]) return true;
      }
      return false;
    }

    function hasFreeSide(fx, fy) {
      return obj[I(fx + 1, fy)] === 0 || obj[I(fx - 1, fy)] === 0 ||
        obj[I(fx, fy + 1)] === 0 || obj[I(fx, fy - 1)] === 0;
    }
    function neighboursKeepSide(fx, fy) {
      var nb = [[fx + 1, fy], [fx - 1, fy], [fx, fy + 1], [fx, fy - 1]];
      for (var k = 0; k < 4; k++) {
        var o = obj[I(nb[k][0], nb[k][1])];
        if (o === 0 || o === O.WALL || o === O.DOOR || o === O.WINDOW) continue;
        if (!hasFreeSide(nb[k][0], nb[k][1])) return false;
      }
      return true;
    }

    function tryPlace(room, px, py, o, kind) {
      if (obj[I(px, py)] !== 0) return false;
      if (nextTo(px, py, [O.DOOR, O.WINDOW])) return false;
      var ii = I(px, py);
      obj[ii] = o; variant[ii] = rng.int(0, 3);
      // must not split the room, and must leave this piece and its neighbours
      // a free side to be used from
      var ok = connected(room) && hasFreeSide(px, py) && neighboursKeepSide(px, py);
      if (!ok) { obj[ii] = 0; variant[ii] = 0; return false; }
      if (kind) meta[ii] = { t: 'con', kind: kind, items: null };
      return true;
    }

    function placeAlongWall(room, o, count, kind) {
      var cands = [];
      for (var yy = room.y0; yy <= room.y1; yy++) for (var xx = room.x0; xx <= room.x1; xx++) {
        if (obj[I(xx, yy)] === 0 && nextTo(xx, yy, [O.WALL])) cands.push([xx, yy]);
      }
      rng.shuffle(cands);
      var placed = 0;
      for (var k = 0; k < cands.length && placed < count; k++) {
        if (tryPlace(room, cands[k][0], cands[k][1], o, kind)) placed++;
      }
      return placed;
    }

    function placeRows(room, objs, kind) {
      var n = 0;
      for (var xx = room.x0 + 1; xx <= room.x1 - 1; xx += 2) {
        for (var yy = room.y0 + 1; yy <= room.y1 - 1; yy++) {
          if ((yy - room.y0) % 4 === 3) continue;
          if (tryPlace(room, xx, yy, objs[n % objs.length], kind)) n++;
        }
      }
    }

    function furnish(b, room) {
      var def = TYPES[b.type];
      var role = room.role;
      if (role === 'shop') {
        if (b.type === 'warehouse') placeRows(room, [O.CRATE, O.CRATE, O.SHELF], 'warehouse');
        else placeRows(room, [O.SHELF], def.store);
        if (b.type !== 'warehouse') {
          placeAlongWall(room, O.COUNTER, 1, 'counter');
          if (def.store === 'grocery') placeAlongWall(room, O.FRIDGE, 2, 'shopfridge');
        }
        return;
      }
      var list = FURNITURE[role] || [];
      for (var k = 0; k < list.length; k++) {
        var kind = list[k][2];
        if (kind === '@') kind = def.store;
        placeAlongWall(room, list[k][0], list[k][1], kind);
      }
    }

    function isOpening(xx, yy) { var o = obj[I(xx, yy)]; return o === O.DOOR || o === O.WINDOW; }

    function splitRooms(b, x0, y0, x1, y1, minS, depth) {
      var rw = x1 - x0 + 1, rh = y1 - y0 + 1;
      var canV = rw >= 2 * minS + 1, canH = rh >= 2 * minS + 1;
      if (depth <= 0 || (!canV && !canH)) { b.rooms.push({ x0: x0, y0: y0, x1: x1, y1: y1 }); return; }
      var vertical = canV && (!canH || rw > rh || (rw === rh && rng.chance(0.5)));
      var cands = [], s, t;
      if (vertical) {
        for (s = x0 + minS; s <= x1 - minS; s++) if (!isOpening(s, y0 - 1) && !isOpening(s, y1 + 1)) cands.push(s);
      } else {
        for (s = y0 + minS; s <= y1 - minS; s++) if (!isOpening(x0 - 1, s) && !isOpening(x1 + 1, s)) cands.push(s);
      }
      if (!cands.length) { b.rooms.push({ x0: x0, y0: y0, x1: x1, y1: y1 }); return; }
      s = rng.pick(cands);
      var wallV = TYPES[b.type].wall;
      if (vertical) {
        for (t = y0; t <= y1; t++) setObj(s, t, O.WALL, wallV);
        setDoor(s, rng.int(y0, y1), 1, false);
        splitRooms(b, x0, y0, s - 1, y1, minS, depth - 1);
        splitRooms(b, s + 1, y0, x1, y1, minS, depth - 1);
      } else {
        for (t = x0; t <= x1; t++) setObj(t, s, O.WALL, wallV);
        setDoor(rng.int(x0, x1), s, 0, false);
        splitRooms(b, x0, y0, x1, s - 1, minS, depth - 1);
        splitRooms(b, x0, s + 1, x1, y1, minS, depth - 1);
      }
    }

    // Shops: one big front room, and a back strip split into storeroom and office.
    function shopRooms(b, ix0, iy0, ix1, iy1, side) {
      var ih = iy1 - iy0 + 1, iw = ix1 - ix0 + 1, t;
      var wallV = TYPES[b.type].wall;
      if (ih < 7 || (side !== 'n' && side !== 's')) {
        b.rooms.push({ x0: ix0, y0: iy0, x1: ix1, y1: iy1 });
        return;
      }
      var wy = side === 'n' ? iy1 - 3 : iy0 + 3;
      for (t = ix0; t <= ix1; t++) setObj(t, wy, O.WALL, wallV);
      var dx = rng.int(ix0 + 1, ix1 - 1);
      setDoor(dx, wy, 0, false);
      var by0 = side === 'n' ? wy + 1 : iy0, by1 = side === 'n' ? iy1 : wy - 1;
      b.rooms.push(side === 'n' ? { x0: ix0, y0: iy0, x1: ix1, y1: wy - 1 } : { x0: ix0, y0: wy + 1, x1: ix1, y1: iy1 });
      if (iw >= 9) {
        var s = rng.int(ix0 + 3, ix1 - 3);
        if (s === dx) s = (s + 1 <= ix1 - 3) ? s + 1 : s - 1;
        for (t = by0; t <= by1; t++) setObj(s, t, O.WALL, wallV);
        setDoor(s, rng.int(by0, by1), 1, false);
        b.rooms.push({ x0: ix0, y0: by0, x1: s - 1, y1: by1 });
        b.rooms.push({ x0: s + 1, y0: by0, x1: ix1, y1: by1 });
      } else {
        b.rooms.push({ x0: ix0, y0: by0, x1: ix1, y1: by1 });
      }
    }

    function area(r) { return (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1); }

    function assignRoles(b) {
      var rooms = b.rooms, k;
      var sorted = rooms.slice().sort(function (a, c) { return area(c) - area(a); });
      var order;
      if (b.type === 'house') {
        if (rooms.length === 1) order = ['studio'];
        else if (rooms.length === 2) order = ['livingkitchen', 'bedroom'];
        else order = ['living', 'kitchen', 'bedroom', 'bathroom', 'bedroom', 'bedroom', 'bathroom', 'bedroom'];
      } else if (b.type === 'apartment') {
        order = [];
        for (k = 0; k < rooms.length; k++) order.push(['studio', 'livingkitchen', 'bedroom', 'bathroom'][k % 4]);
      } else if (b.type === 'police') {
        order = ['policeoffice', 'armoury', 'office', 'storeroom', 'office', 'storeroom', 'office', 'office'];
      } else if (b.type === 'clinic') {
        order = ['ward', 'storeroom', 'office', 'ward', 'storeroom', 'office', 'office', 'office'];
      } else {
        rooms[0].role = 'shop';
        if (rooms[1]) rooms[1].role = 'storeroom';
        if (rooms[2]) rooms[2].role = b.type === 'warehouse' ? 'storeroom' : 'office';
        return;
      }
      for (k = 0; k < sorted.length; k++) sorted[k].role = order[Math.min(k, order.length - 1)];
    }

    function makeBuilding(type, bx, by, bw, bh, side) {
      var def = TYPES[type];
      var id = w.buildings.length + 1;
      var b = { id: id, type: type, name: def.name, x: bx, y: by, w: bw, h: bh, rooms: [], door: null, side: side };
      w.buildings.push(b);
      var xx, yy, ii;
      for (yy = by; yy < by + bh; yy++) {
        for (xx = bx; xx < bx + bw; xx++) {
          ii = I(xx, yy);
          bld[ii] = id; ground[ii] = def.floor; delete meta[ii];
          var edge = xx === bx || yy === by || xx === bx + bw - 1 || yy === by + bh - 1;
          obj[ii] = edge ? O.WALL : 0;
          variant[ii] = edge ? def.wall : 0;
        }
      }
      var ix0 = bx + 1, iy0 = by + 1, ix1 = bx + bw - 2, iy1 = by + bh - 2;
      if (def.shop) shopRooms(b, ix0, iy0, ix1, iy1, side);
      else splitRooms(b, ix0, iy0, ix1, iy1, def.minS, def.depth);

      // front door: near the middle of the chosen side, opening onto real floor
      var cands = [], t;
      if (side === 'n' || side === 's') {
        yy = side === 'n' ? by : by + bh - 1;
        var inY = side === 'n' ? yy + 1 : yy - 1;
        for (t = ix0; t <= ix1; t++) if (obj[I(t, inY)] === 0) cands.push([t, yy]);
      } else {
        xx = side === 'w' ? bx : bx + bw - 1;
        var inX = side === 'w' ? xx + 1 : xx - 1;
        for (t = iy0; t <= iy1; t++) if (obj[I(inX, t)] === 0) cands.push([xx, t]);
      }
      var pick = cands[Math.floor(cands.length / 2) + (cands.length > 4 ? rng.int(-1, 1) : 0)] || cands[0];
      var horizontal = side === 'n' || side === 's';
      var di = setDoor(pick[0], pick[1], horizontal ? 0 : 1, true);
      meta[di].locked = rng.chance(def.lock);
      b.door = { x: pick[0], y: pick[1] };

      // windows
      function maybeWindow(wx, wy, inx, iny, n, orient) {
        if (obj[I(wx, wy)] !== O.WALL || obj[I(inx, iny)] !== 0) return;
        if (n % def.win === 1 && rng.chance(0.85)) setWindow(wx, wy, orient);
      }
      for (t = ix0; t <= ix1; t++) {
        maybeWindow(t, by, t, by + 1, t - ix0, 0);
        maybeWindow(t, by + bh - 1, t, by + bh - 2, t - ix0, 0);
      }
      for (t = iy0; t <= iy1; t++) {
        maybeWindow(bx, t, bx + 1, t, t - iy0, 1);
        maybeWindow(bx + bw - 1, t, bx + bw - 2, t, t - iy0, 1);
      }

      assignRoles(b);
      for (var k = 0; k < b.rooms.length; k++) furnish(b, b.rooms[k]);
      return b;
    }

    function pathFromDoor(b, limit) {
      var px = b.door.x, py = b.door.y, k;
      var dx = b.side === 'w' ? -1 : b.side === 'e' ? 1 : 0;
      var dy = b.side === 'n' ? -1 : b.side === 's' ? 1 : 0;
      for (k = 0; k < 14; k++) {
        px += dx; py += dy;
        if (px < limit.x0 || px > limit.x1 || py < limit.y0 || py > limit.y1) break;
        var ii = I(px, py);
        if (bld[ii] !== 0) break;
        if (ground[ii] === G.GRASS) ground[ii] = G.PATH;
        obj[ii] = 0; delete meta[ii];
      }
    }

    function placeCar(cx, cy, dir) {
      var x2 = cx + (dir ? 0 : 1), y2 = cy + (dir ? 1 : 0);
      if (!free(cx, cy) || !free(x2, y2) || bld[I(cx, cy)] || bld[I(x2, y2)]) return false;
      var colour = rng.int(0, 3);
      var i1 = setObj(cx, cy, O.CAR, dir | (colour << 2));
      var i2 = setObj(x2, y2, O.CAR, dir | 2 | (colour << 2));
      meta[i1] = { t: 'con', kind: 'car', items: null };
      meta[i2] = { t: 'ref', i: i1 };
      return true;
    }

    function fillGround(x0, y0, x1, y1, g) {
      for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) ground[I(xx, yy)] = g;
    }

    function scatter(x0, y0, x1, y1, treeP, bushP) {
      for (var yy = y0; yy <= y1; yy++) for (var xx = x0; xx <= x1; xx++) {
        var ii = I(xx, yy);
        if (obj[ii] !== 0 || bld[ii] !== 0) continue;
        if (ground[ii] !== G.GRASS && ground[ii] !== G.FOREST) continue;
        if (nearBuilding(xx, yy)) continue;
        var r = rng();
        if (r < treeP) setObj(xx, yy, O.TREE, rng.int(0, 3));
        else if (r < treeP + bushP) setObj(xx, yy, O.BUSH, rng.int(0, 1));
      }
    }

    function resBlock(x0, y0, apartment) {
      var limit = { x0: x0, y0: y0, x1: x0 + 25, y1: y0 + 25 }, k;
      for (var q = 0; q < 4; q++) {
        var qx = q % 2, qy = q >> 1;
        var lx = x0 + qx * 13, ly = y0 + qy * 13;
        if (apartment && qx === 0) {
          if (qy === 0) pathFromDoor(makeBuilding('apartment', x0 + 1, y0 + 2, 11, 22, 'w'), limit);
          continue;
        }
        if (!rng.chance(0.85)) continue;
        var bw = rng.int(8, 11), bh = rng.int(7, 10);
        var ox = lx + rng.int(1, 13 - bw - 1), oy = ly + rng.int(1, 13 - bh - 1);
        var side = rng.chance(0.5) ? (qx === 0 ? 'w' : 'e') : (qy === 0 ? 'n' : 's');
        pathFromDoor(makeBuilding('house', ox, oy, bw, bh, side), limit);
      }
      // fences along the inner lot lines, with gaps
      for (k = 0; k < 26; k++) {
        if (k % 7 >= 5) continue;
        var fx = x0 + 12, fy = y0 + k;
        if (free(fx, fy) && ground[I(fx, fy)] === G.GRASS && !nearBuilding(fx, fy)) setObj(fx, fy, O.FENCE, 1);
        fx = x0 + k; fy = y0 + 12;
        if (free(fx, fy) && ground[I(fx, fy)] === G.GRASS && !nearBuilding(fx, fy)) setObj(fx, fy, O.FENCE, 0);
      }
      scatter(x0, y0, x0 + 25, y0 + 25, 0.035, 0.03);
    }

    // A lot with a building at the back and parking in front. half 0 faces
    // the north road, half 1 the south road.
    function lotBuilding(type, x0, y0, half, bw, bh) {
      var bx = x0 + rng.int(2, Math.max(2, 26 - bw - 2));
      var side = half === 0 ? 'n' : 's';
      var by = half === 0 ? y0 + 13 - bh : y0 + 13;
      var b = makeBuilding(type, bx, by, bw, bh, side);
      var py0 = half === 0 ? y0 + 1 : y0 + 23, xx;
      for (xx = x0 + 1; xx <= x0 + 24; xx++) {
        if ((xx - x0) % 3 === 0) { ground[I(xx, py0)] = G.LOT_LINE; ground[I(xx, py0 + 1)] = G.LOT_LINE; }
        else if ((xx - x0) % 3 === 1 && Math.abs(xx - b.door.x) > 1 && rng.chance(0.2)) placeCar(xx, py0, 1);
      }
      return b;
    }

    function comBlock(x0, y0, types) {
      fillGround(x0, y0, x0 + 25, y0 + 25, G.LOT);
      for (var half = 0; half < 2; half++) {
        var type = types[half];
        if (type === 'gas') {
          var b = lotBuilding('gas', x0, y0, half, 9, 7);
          var py = half === 0 ? y0 + 3 : y0 + 22;
          for (var k = 0; k < 3; k++) {
            var px = b.x + 12 + k * 2;
            if (px < x0 + 25 && free(px, py)) setObj(px, py, O.PUMP);
          }
        } else if (type === 'supermarket') lotBuilding(type, x0, y0, half, 22, 10);
        else if (type === 'warehouse') lotBuilding(type, x0, y0, half, 22, 10);
        else if (type === 'police' || type === 'clinic') lotBuilding(type, x0, y0, half, 20, 9);
        else if (type === 'yard') {
          var yy0 = half === 0 ? y0 : y0 + 13;
          fillGround(x0, yy0, x0 + 25, yy0 + 12, G.DIRT);
          for (var n = 0; n < 7; n++) {
            var cx = x0 + rng.int(2, 23), cy = yy0 + rng.int(2, 10);
            if (free(cx, cy)) setCon(cx, cy, O.CRATE, 'warehouse', rng.int(0, 3));
          }
          placeCar(x0 + rng.int(3, 20), yy0 + rng.int(3, 9), 0);
          placeCar(x0 + rng.int(3, 20), yy0 + rng.int(3, 9), 1);
        } else lotBuilding(type, x0, y0, half, rng.int(16, 20), 9);
      }
    }

    function parkBlock(x0, y0) {
      var k;
      for (k = 0; k < 26; k++) {
        ground[I(x0 + 12, y0 + k)] = G.PATH; ground[I(x0 + 13, y0 + k)] = G.PATH;
        ground[I(x0 + k, y0 + 12)] = G.PATH; ground[I(x0 + k, y0 + 13)] = G.PATH;
      }
      for (k = 3; k < 24; k += 5) {
        if (k === 13) continue;
        setObj(x0 + 11, y0 + k, O.BENCH, 1);
        setObj(x0 + k, y0 + 14, O.BENCH, 0);
      }
      setCon(x0 + 14, y0 + 11, O.BIN, 'bin');
      setCon(x0 + 11, y0 + 14, O.BIN, 'bin');
      scatter(x0, y0, x0 + 25, y0 + 25, 0.13, 0.07);
    }

    // zones
    var zones = [], bi, bj, k;
    for (k = 0; k < BLOCKS * BLOCKS; k++) zones.push('res');
    zones[12] = 'civic';
    var ring = rng.shuffle([6, 7, 8, 11, 13, 16, 17, 18]);
    for (k = 0; k < 4; k++) zones[ring[k]] = 'com';
    var edge = [];
    for (k = 0; k < 25; k++) {
      bi = k % 5; bj = (k - bi) / 5;
      if (bi === 0 || bi === 4 || bj === 0 || bj === 4) edge.push(k);
    }
    rng.shuffle(edge);
    for (k = 0; k < 3; k++) zones[edge[k]] = 'ind';
    for (k = 3; k < 6; k++) zones[edge[k]] = 'green';
    var resList = [];
    for (k = 0; k < 25; k++) if (zones[k] === 'res') resList.push(k);
    rng.shuffle(resList);
    var aptBlocks = {};
    for (k = 0; k < 3; k++) aptBlocks[resList[k]] = true;

    var shops = rng.shuffle(['supermarket', 'grocery', 'grocery', 'pharmacy', 'pharmacy', 'hardware', 'gas', 'gas']);
    var shopN = 0;
    for (k = 0; k < 25; k++) {
      bi = k % 5; bj = (k - bi) / 5;
      var x0 = ROADS[bi] + 5, y0 = ROADS[bj] + 5;
      var z = zones[k];
      if (z === 'res') resBlock(x0, y0, !!aptBlocks[k]);
      else if (z === 'com') { comBlock(x0, y0, [shops[shopN], shops[shopN + 1]]); shopN += 2; }
      else if (z === 'civic') comBlock(x0, y0, ['police', 'clinic']);
      else if (z === 'ind') comBlock(x0, y0, ['warehouse', rng.chance(0.5) ? 'warehouse' : 'yard']);
      else parkBlock(x0, y0);
    }
    w.zones = zones;

    // ---------- outskirts and wrecks ----------
    for (y = 0; y < N; y++) {
      for (x = 0; x < N; x++) {
        if (x >= 11 && x <= 176 && y >= 11 && y <= 176) continue;
        i = I(x, y);
        if (ground[i] === G.GRASS) ground[i] = G.FOREST;
      }
    }
    scatter(0, 0, N - 1, 10, 0.22, 0.06);
    scatter(0, 177, N - 1, N - 1, 0.22, 0.06);
    scatter(0, 11, 10, 176, 0.22, 0.06);
    scatter(177, 11, N - 1, 176, 0.22, 0.06);

    for (k = 0; k < 60; k++) {
      x = rng.int(4, N - 6); y = rng.int(4, N - 6);
      var vx = onRoad(x) && !onRoad(y) && !onRoad(y + 1);
      var hy = onRoad(y) && !onRoad(x) && !onRoad(x + 1);
      if (vx) placeCar(x, y, 1);
      else if (hy) placeCar(x, y, 0);
    }

    // ---------- rare stashes and the starting house ----------
    var stashes = [];
    for (var key in meta) {
      var m = meta[key];
      if (m.t !== 'con') continue;
      if (m.kind === 'warehouse' || m.kind === 'wardrobe' || m.kind === 'police') stashes.push(+key);
    }
    stashes.sort(function (a, c) { return a - c; });
    rng.shuffle(stashes);
    for (k = 0; k < 4 && k < stashes.length; k++) meta[stashes[k]].rare = true;

    var homes = [];
    for (k = 0; k < w.buildings.length; k++) {
      var hb = w.buildings[k];
      if (hb.type !== 'house') continue;
      var hasBed = false;
      for (y = hb.y; y < hb.y + hb.h && !hasBed; y++) for (x = hb.x; x < hb.x + hb.w; x++) {
        if (obj[I(x, y)] === O.BED) { hasBed = true; break; }
      }
      if (hasBed) homes.push(hb);
    }
    var home = homes.length ? rng.pick(homes) : w.buildings[0];
    meta[I(home.door.x, home.door.y)].locked = false;
    var room = home.rooms[0], best = null, bestD = 1e9;
    var mx = (room.x0 + room.x1) / 2, my = (room.y0 + room.y1) / 2;
    for (y = room.y0; y <= room.y1; y++) for (x = room.x0; x <= room.x1; x++) {
      if (obj[I(x, y)] !== 0) continue;
      var dd = Math.abs(x - mx) + Math.abs(y - my);
      if (dd < bestD) { bestD = dd; best = { x: x + 0.5, y: y + 0.5 }; }
    }
    w.spawn = best || { x: home.x + 1.5, y: home.y + 1.5 };
    w.home = home.id;
    if (DD.Decay) DD.Decay.apply(w);
    if (DD.Floors) DD.Floors.build(w);

    return w;
  }

  DD.Gen = { generate: generate, ROADS: ROADS, TYPES: TYPES, onRoad: onRoad };
})(typeof window !== 'undefined' ? window : globalThis);
