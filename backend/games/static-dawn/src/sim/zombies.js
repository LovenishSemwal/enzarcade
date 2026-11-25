// Zombies: senses, the behaviour state machine, movement, breaking in.
//
// States: idle -> roam (wander)        investigate (walk to a noise)
//         chase (seen the player)      search (look around a last known spot)
//         breach (attacking a door, window or barricade in the way)
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, T = DD.T, O = T.O, World = DD.World, Path = DD.Path;

  var CELL = 4;
  var grid = [], gridN = 0, gridSize = 0;
  var nextId = 1;

  function create(type, x, y, rng) {
    return {
      id: nextId++, type: type, x: x, y: y, hp: C.Z[type].hp, state: 'idle',
      dir: rng ? rng() * Math.PI * 2 : 0, tx: x, ty: y, lkx: x, lky: y,
      path: null, pathI: 0, pathT: 0, goal: -1,
      stateT: rng ? rng.range(0, 4) : 1, percT: rng ? rng() * 0.3 : 0, seenT: 99, farT: rng ? rng() * 0.5 : 0,
      attackCd: 0, windup: 0, stun: 0, kbx: 0, kby: 0, hitFlash: 0, walk: 0,
      breachI: -1, breachT: 0, climb: null, loud: 0, moving: false
    };
  }

  // ---------- spatial hash ----------

  function rebuild(G) {
    var n = Math.ceil(G.world.size / CELL);
    if (gridSize !== n) { gridSize = n; grid = []; for (var k = 0; k < n * n; k++) grid.push([]); }
    for (var c = 0; c < grid.length; c++) grid[c].length = 0;
    var zs = G.zombies;
    for (var i = 0; i < zs.length; i++) {
      var cx = Math.max(0, Math.min(n - 1, Math.floor(zs[i].x / CELL)));
      var cy = Math.max(0, Math.min(n - 1, Math.floor(zs[i].y / CELL)));
      grid[cy * n + cx].push(zs[i]);
    }
    gridN = zs.length;
  }

  // Every living zombie within r tiles of a point.
  // (on the level G.world currently is: the zombie AI switches it while a zombie thinks)
  function query(G, x, y, r) {
    var out = [], lv = G.world.level || 0;
    if (!gridSize) rebuild(G);
    var n = gridSize;
    var x0 = Math.max(0, Math.floor((x - r) / CELL)), x1 = Math.min(n - 1, Math.floor((x + r) / CELL));
    var y0 = Math.max(0, Math.floor((y - r) / CELL)), y1 = Math.min(n - 1, Math.floor((y + r) / CELL));
    var r2 = r * r;
    for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
      var cell = grid[cy * n + cx];
      for (var i = 0; i < cell.length; i++) {
        var z = cell[i];
        if (z.hp <= 0 || (z.lv || 0) !== lv) continue;
        var dx = z.x - x, dy = z.y - y;
        if (dx * dx + dy * dy <= r2) out.push(z);
      }
    }
    return out;
  }

  // ---------- population ----------

  function pickType(G) {
    var d = DD.Time.day(G) - 1;
    var r = G.rng();
    // the first day is a little kinder: no tanks, few runners
    var tank = d === 0 ? 0 : Math.min(0.12, 0.04 + 0.006 * d), runner = d === 0 ? 0.04 : Math.min(0.25, 0.1 + 0.012 * d);
    if (r < tank) return 'tank';
    if (r < tank + runner) return 'runner';
    return 'regular';
  }

  function zoneWeight(G, x, y) {
    var w = G.world;
    if (x < 11 || y < 11 || x > 176 || y > 176) return 0.25;
    var R = DD.Gen.ROADS;
    var bi = -1, bj = -1;
    for (var k = 0; k < R.length - 1; k++) {
      if (x >= R[k] && x < R[k + 1]) bi = k;
      if (y >= R[k] && y < R[k + 1]) bj = k;
    }
    if (bi < 0 || bj < 0) return 0.5;
    var z = w.zones[bj * 5 + bi];
    return z === 'com' || z === 'civic' ? 1 : z === 'ind' ? 0.75 : z === 'green' ? 0.4 : 0.6;
  }

  function trySpawn(G, minDist, type) {
    var w = G.levels ? G.levels[0] : G.world, p = G.player, N = w.size;
    for (var tries = 0; tries < 30; tries++) {
      var x = G.rng.int(2, N - 3), y = G.rng.int(2, N - 3);
      var i = y * N + x;
      if (w.obj[i] !== 0) continue;
      if (w.bld[i] === w.home && DD.Time.day(G) === 1) continue;
      var dx = x + 0.5 - p.x, dy = y + 0.5 - p.y;
      if (p.lv && w.bld[i] && w.bld[i] === G.levels[1].bld[Math.floor(p.y) * N + Math.floor(p.x)]) continue;
      if (dx * dx + dy * dy < minDist * minDist) continue;
      if (!G.rng.chance(zoneWeight(G, x, y))) continue;
      var z = create(type || pickType(G), x + 0.5, y + 0.5, G.rng);
      G.zombies.push(z);
      return z;
    }
    return null;
  }

  function targetPopulation(G) {
    var base = C.POP[G.settings.population] || C.POP.normal;
    var day = DD.Time.day(G);
    var grow = (day === 1 ? 0.85 : 1) + C.POP_GROWTH * (day - 1);
    return Math.min(420, Math.round(base * grow * (DD.Time.isNight(G) ? 1.2 : 1)));
  }

  function populate(G) {
    var want = C.POP[G.settings.population] || C.POP.normal;
    var guard = 0;
    // nobody within 24 tiles of where you wake up, and the streets around home are thinner
    var p = G.player;
    while (G.zombies.length < want && guard++ < want * 6) {
      var z = trySpawn(G, 24);
      if (z && Math.hypot(z.x - p.x, z.y - p.y) < 40 && G.rng.chance(0.35)) G.zombies.pop();
    }
  }

  // ---------- senses ----------

  function sightRange(G) {
    var p = G.player;
    var light = DD.Time.daylight(G);
    var r = C.SIGHT_NIGHT + (C.SIGHT_DAY - C.SIGHT_NIGHT) * light;
    if (p.light && light < 0.5) r += 4;
    if (p.gait === 'sneak') r *= 0.6;
    else if (p.gait === 'run' && p.moving) r *= 1.2;
    if (G.weather.rain > 0.5) r *= 0.85;
    return r;
  }

  function canSee(G, z, range) {
    var p = G.player;
    if (p.dead || (p.lv || 0) !== (z.lv || 0) || p.driving && G.world.level) return false;
    var dx = p.x - z.x, dy = p.y - z.y;
    var d2 = dx * dx + dy * dy;
    if (d2 > range * range) return false;
    if (d2 > 1.6 * 1.6) {
      var diff = Math.abs(DD.Combat.angleDiff(Math.atan2(dy, dx), z.dir));
      var half = C.SIGHT_CONE * Math.PI / 360;
      if (diff > half && !(z.state === 'chase' && diff < 2.4)) return false;
    }
    return World.los(G.world, z.x, z.y, p.x, p.y);
  }

  function setState(z, s) {
    if (z.state !== s) { z.state = s; z.path = null; z.goal = -1; z.pathT = 0; z.hasT = false; }
  }

  function startChase(G, z) {
    var p = G.player;
    // already breaking in toward the player: keep at it
    if (z.state === 'breach') { z.seenT = 0; z.lkx = p.x; z.lky = p.y; z.prev = 'chase'; return; }
    var fresh = z.state !== 'chase';
    setState(z, 'chase');
    z.seenT = 0; z.lkx = p.x; z.lky = p.y; z.breachI = -1; z.tlv = p.lv || 0;
    if (fresh) {
      G.out.push({ type: 'sfx', name: 'alert', x: z.x, y: z.y });
      // the noise it makes pulls in the ones standing next to it
      var near = query(G, z.x, z.y, 5);
      for (var i = 0; i < near.length; i++) {
        var o = near[i];
        if (o === z || o.state === 'chase' || o.state === 'breach') continue;
        hear(G, o, p.x, p.y, 6);
      }
    }
  }

  // A zombie that has been hit or shoved knows where you are.
  function provoke(G, z) {
    if (z.state !== 'chase') startChase(G, z);
  }

  function hear(G, z, x, y, loud, lv) {
    if (z.state === 'chase' && z.seenT < 2) return;
    z.tlv = lv === undefined ? (z.lv || 0) : lv;
    if (z.state === 'breach' && (z.loud >= loud || loud <= 12)) return;   // its own banging, or its neighbours'
    if (z.state === 'investigate' && z.loud > loud) return;
    setState(z, 'investigate');
    z.loud = loud;
    z.tx = x; z.ty = y;
    z.breachI = -1;
  }

  function processNoises(G) {
    var ns = G.noises, home = G.world, w;
    for (var k = 0; k < ns.length; k++) {
      var n = ns[k];
      if (n.r < 1) continue;
      if (G.levels && G.levels[1] && n.r >= 5) {
        // through the floor: half as far, and they come by the stairs
        G.world = G.levels[n.lv ? 0 : 1];
        var other = query(G, n.x, n.y, n.r * 0.5);
        for (var q = 0; q < other.length; q++) hear(G, other[q], n.x, n.y, n.r * 0.5, n.lv || 0);
      }
      G.world = w = G.levels ? G.levels[n.lv || 0] : home;
      var near = query(G, n.x, n.y, n.r);
      for (var i = 0; i < near.length; i++) {
        var z = near[i];
        var dx = z.x - n.x, dy = z.y - n.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        // walls muffle sound: without a clear line it carries 60% as far
        if (d > n.r * 0.6 && !World.los(w, n.x, n.y, z.x, z.y)) continue;
        // each zombie heads for a slightly different spot so they gather, not stack
        var j = (z.id * 2654435761 >>> 0) / 4294967296;
        var jx = (j - 0.5) * 2.4, jy = (((z.id * 40503) % 1000) / 1000 - 0.5) * 2.4;
        hear(G, z, n.x + (n.r > 8 ? jx : 0), n.y + (n.r > 8 ? jy : 0), n.r);
      }
      G.world = home;
      if (G.player.asleep && n.r >= 9) {
        var px = G.player.x - n.x, py = G.player.y - n.y;
        if (px * px + py * py < 12 * 12) DD.Survival.wake(G, 'A noise jolts you awake.');
      }
    }
    ns.length = 0;
  }

  // ---------- damage ----------

  function hurt(G, z, dmg, kx, ky, stun, crit) {
    if (z.hp <= 0) return;
    var res = C.Z[z.type].kb;
    z.hp -= dmg;
    z.hitFlash = 0.12;
    z.kbx += kx * res; z.kby += ky * res;
    z.stun = Math.max(z.stun, stun * Math.min(1, res + 0.3));
    z.windup = 0;
    G.out.push({ type: 'blood', x: z.x, y: z.y, n: crit ? 9 : 4, crit: !!crit });
    if (z.hp <= 0) {
      G.stats.kills += 1;
      World.addCorpse(G.world, z.x, z.y, z.type, G.rng.chance(0.5), z.id);
      World.addSplat(G.world, z.x, z.y, G.rng.int(3, 6));
      G.out.push({ type: 'sfx', name: 'zdie', x: z.x, y: z.y });
      G.player.stress = Math.max(0, G.player.stress - 3);
      return;
    }
    if (G.rng.chance(0.35)) World.addSplat(G.world, z.x + (G.rng() - 0.5), z.y + (G.rng() - 0.5), G.rng.int(1, 3));
    provoke(G, z);
  }

  // ---------- movement ----------

  function stepToward(G, z, x, y, speed, dt) {
    var dx = x - z.x, dy = y - z.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 0.02) return true;
    var s = Math.min(d, speed * dt);
    var hit = World.moveCircle(G.world, z, dx / d * s, dy / d * s, C.ZR);
    // slide along whatever is in the way
    if (hit.x && !hit.y) World.moveCircle(G.world, z, 0, (dy >= 0 ? 1 : -1) * s * 0.7, C.ZR);
    else if (hit.y && !hit.x) World.moveCircle(G.world, z, (dx >= 0 ? 1 : -1) * s * 0.7, 0, C.ZR);
    z.dir = Math.atan2(dy, dx);
    z.walk += s;
    z.moving = true;
    return d - s < 0.15;
  }

  function startBreach(z, i) {
    if (z.breachI !== i) z.breachTotal = 0;
    z.breachI = i; z.breachT = 0.4; z.prev = z.state === 'breach' ? z.prev : z.state;
    z.state = 'breach';
  }

  // Walks toward (z.tx, z.ty) along a path. Returns true on arrival.
  function advance(G, z, speed, dt, repath, canBreach) {
    var w = G.world, N = w.size;
    var tgx = z.tx, tgy = z.ty;
    var stair = DD.Floors && G.levels ? DD.Floors.zombieStairs(G, z) : false;
    if (stair) { tgx = stair.x; tgy = stair.y; }
    var gx = Math.floor(tgx), gy = Math.floor(tgy);
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return true;
    var goal = gy * N + gx;
    var sx = Math.floor(z.x), sy = Math.floor(z.y);
    if (sx === gx && sy === gy) { var arrived = stepToward(G, z, tgx, tgy, speed, dt); return stair ? false : arrived; }

    z.pathT -= dt;
    if (z.pathT <= 0 && G.pathBudget > 0) {
      G.pathBudget--;
      z.path = Path.find(w, sx, sy, gx, gy, 2600);
      z.pathI = 0; z.goal = goal;
      z.pathT = z.path ? repath * (0.8 + G.rng() * 0.4) : repath * 2.5;
    }
    if (!z.path || z.pathI >= z.path.length) {
      // no route found (too far or sealed in): shuffle straight at it
      stepToward(G, z, tgx, tgy, speed, dt);
      return false;
    }
    var next = z.path[z.pathI];
    var nx = next % N, ny = (next - nx) / N;
    var o = w.obj[next];
    if (o === O.DOOR || o === O.WINDOW || (o !== 0 && DD.T.OBJ[o].move)) {
      var m = w.meta[next] || {};
      var passable = (o === O.DOOR || o === O.WINDOW) && m.bar === 0 && (m.open || m.broken);
      if (!passable) {
        if (!canBreach) return true;          // wanderers do not break things
        var ddx = nx + 0.5 - z.x, ddy = ny + 0.5 - z.y;
        if (ddx * ddx + ddy * ddy < 1.25 * 1.25) { startBreach(z, next); return false; }
      } else if (o === O.WINDOW) {
        var cdx = nx + 0.5 - z.x, cdy = ny + 0.5 - z.y;
        if (cdx * cdx + cdy * cdy < 1.2 * 1.2) {
          // land on the tile straight across the sill
          var lx = nx + (nx - sx), ly = ny + (ny - sy);
          if (sx !== nx && sy !== ny) { if (w.variant[next] === 0) lx = nx; else ly = ny; }
          if (!World.solid(w, lx, ly)) {
            z.climb = { fx: z.x, fy: z.y, tx: lx + 0.5, ty: ly + 0.5, t: 0, dur: 1.5 };
            z.path = null;
            return false;
          }
        }
      }
    }
    if (stepToward(G, z, nx + 0.5, ny + 0.5, speed, dt) || (Math.floor(z.x) === nx && Math.floor(z.y) === ny)) z.pathI++;
    return false;
  }

  function wanderTarget(G, z, radius) {
    var w = G.world;
    for (var k = 0; k < 6; k++) {
      var x = Math.floor(z.x + (G.rng() - 0.5) * 2 * radius), y = Math.floor(z.y + (G.rng() - 0.5) * 2 * radius);
      if (World.inb(w, x, y) && w.obj[y * w.size + x] === 0) { z.tx = x + 0.5; z.ty = y + 0.5; return true; }
    }
    return false;
  }

  // ---------- per-zombie update ----------

  function think(G, z, dt, range) {
    var p = G.player, def = C.Z[z.type], w = G.world;
    var dx = p.x - z.x, dy = p.y - z.y;
    var dist = Math.sqrt(dx * dx + dy * dy);
    z.moving = false;

    if (z.hitFlash > 0) z.hitFlash -= dt;
    if (z.attackCd > 0) z.attackCd -= dt;

    // knockback carries a zombie even while stunned
    if (z.kbx !== 0 || z.kby !== 0) {
      World.moveCircle(w, z, z.kbx * dt, z.kby * dt, C.ZR);
      var decay = Math.pow(0.0015, dt);
      z.kbx *= decay; z.kby *= decay;
      if (Math.abs(z.kbx) + Math.abs(z.kby) < 0.05) { z.kbx = 0; z.kby = 0; }
    }

    if (z.climb) {
      var c = z.climb;
      c.t += dt;
      var k = Math.min(1, c.t / c.dur);
      z.x = c.fx + (c.tx - c.fx) * k; z.y = c.fy + (c.ty - c.fy) * k;
      if (k >= 1) z.climb = null;
      return;
    }
    if (z.stun > 0) { z.stun -= dt; return; }

    // look
    z.percT -= dt;
    if (z.percT <= 0) {
      z.percT = 0.18 + G.rng() * 0.12;
      if (canSee(G, z, range)) startChase(G, z);
      else if (z.seenT < 99) z.seenT += 0.25;
    }

    // attack when in reach, whatever else it was doing
    var climbing = p.action && p.action.type === 'climb';
    if (!p.dead && !climbing && z.state === 'chase' && dist < 0.82 && (z.lv || 0) === (p.lv || 0)) {
      z.dir = Math.atan2(dy, dx);
      if (z.windup > 0) {
        z.windup -= dt;
        if (z.windup <= 0) {
          z.attackCd = 1.2;
          if (dist < 1.05) DD.Combat.zombieHit(G, z);
        }
      } else if (z.attackCd <= 0) {
        z.windup = 0.35;
        G.out.push({ type: 'sfx', name: 'lunge', x: z.x, y: z.y });
      }
      return;
    }
    z.windup = 0;

    switch (z.state) {
      case 'idle':
        z.stateT -= dt;
        if (z.stateT <= 0) {
          var night = DD.Time.isNight(G);
          if (G.rng.chance(night ? 0.8 : 0.55) && wanderTarget(G, z, night ? 9 : 4)) setState(z, 'roam');
          z.stateT = G.rng.range(2, 6);
        }
        break;
      case 'roam':
        if (advance(G, z, def.speed * 0.42, dt, 3, false)) { setState(z, 'idle'); z.stateT = G.rng.range(2, 7); }
        z.stateT -= dt;
        if (z.stateT < -12) { setState(z, 'idle'); z.stateT = 2; }
        break;
      case 'investigate':
        if (advance(G, z, def.speed * 0.8, dt, 1.5, z.loud >= 6)) {
          setState(z, 'search'); z.stateT = G.rng.range(6, 11); z.lkx = z.x; z.lky = z.y; z.loud = 0;
        }
        break;
      case 'chase':
        if (z.seenT < 1.5) { z.tx = p.x; z.ty = p.y; z.lkx = p.x; z.lky = p.y; }
        else { z.tx = z.lkx; z.ty = z.lky; }
        var direct = z.seenT < 1 && dist < 7 && World.los(w, z.x, z.y, p.x, p.y) && !blockedWay(G, z, p);
        var there;
        if (direct) { there = stepToward(G, z, p.x, p.y, def.speed, dt); z.path = null; }
        else there = advance(G, z, def.speed, dt, 0.55, true);
        if (z.seenT >= 1.5 && (there || z.seenT > 14)) {
          setState(z, 'search'); z.stateT = G.rng.range(8, 15);
        }
        break;
      case 'search':
        z.stateT -= dt;
        if (z.stateT <= 0) { setState(z, 'idle'); z.stateT = G.rng.range(1, 4); z.seenT = 99; break; }
        if (!z.hasT) {
          var keepX = z.x, keepY = z.y;
          z.x = z.lkx; z.y = z.lky;
          var ok = wanderTarget(G, z, 4);
          z.x = keepX; z.y = keepY;
          if (!ok) break;
          z.hasT = true; z.pathT = 0;
        }
        if (advance(G, z, def.speed * 0.6, dt, 2, false)) { z.hasT = false; z.dir += G.rng.range(-1.5, 1.5); }
        break;
      case 'breach':
        breach(G, z, dt);
        break;
    }
  }

  // A window or closed door directly between zombie and player: use the path, which breaks it.
  function blockedWay(G, z, p) {
    var w = G.world;
    var dx = p.x - z.x, dy = p.y - z.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    var n = Math.ceil(d * 2);
    for (var i = 1; i < n; i++) {
      if (World.solid(w, Math.floor(z.x + dx * i / n), Math.floor(z.y + dy * i / n))) return true;
    }
    return false;
  }

  function breach(G, z, dt) {
    var w = G.world, i = z.breachI;
    var o = i >= 0 ? w.obj[i] : 0;
    var furn = o !== 0 && DD.T.OBJ[o] && DD.T.OBJ[o].move;
    if (o !== O.DOOR && o !== O.WINDOW && !furn) { z.state = z.prev || 'search'; z.breachI = -1; z.path = null; z.pathT = 0; return; }
    var m = w.meta[i] || {};
    if (!furn && m.bar === 0 && (m.open || m.broken)) { z.state = z.prev || 'search'; z.breachI = -1; z.path = null; z.pathT = 0; return; }
    var x = i % w.size, y = (i - x) / w.size;
    z.dir = Math.atan2(y + 0.5 - z.y, x + 0.5 - z.x);
    var ddx = x + 0.5 - z.x, ddy = y + 0.5 - z.y;
    if (ddx * ddx + ddy * ddy > 1.6 * 1.6) { z.state = z.prev || 'search'; z.breachI = -1; return; }
    // they lose interest in a door they cannot get through, unless they know you are there
    z.breachTotal = (z.breachTotal || 0) + dt;
    var keen = z.prev === 'chase' && z.seenT < 20;
    if (!keen && z.breachTotal > (z.type === 'tank' ? 60 : 35)) {
      z.state = 'search'; z.stateT = G.rng.range(4, 8); z.breachI = -1; z.path = null; z.lkx = z.x; z.lky = z.y; z.loud = 0;
      return;
    }
    z.breachT -= dt;
    if (z.breachT <= 0) {
      z.breachT = 1.0 + G.rng() * 0.3;
      z.hitFlash = 0;
      z.lunge = 0.2;
      DD.Building.damage(G, i, C.Z[z.type].breach);
    }
  }

  function cheap(G, z, step) {
    // Far from the player: no senses, no pathfinding, just drift.
    var def = C.Z[z.type];
    if (z.state === 'investigate' || z.state === 'roam') {
      if (stepToward(G, z, z.tx, z.ty, def.speed * (z.state === 'roam' ? 0.42 : 0.8), step)) {
        z.state = 'idle'; z.stateT = 3;
      }
    } else if (z.state === 'chase' || z.state === 'search' || z.state === 'breach') {
      z.state = 'idle'; z.path = null; z.breachI = -1; z.seenT = 99;
    } else if (G.rng.chance(0.1)) {
      if (wanderTarget(G, z, DD.Time.isNight(G) ? 10 : 5)) z.state = 'roam';
    }
    z.climb = null; z.stun = 0; z.kbx = 0; z.kby = 0; z.moving = false;
  }

  function separate(G) {
    var zs = G.zombies, home = G.world, w;
    var p = G.player;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z.far || z.climb) continue;
      G.world = w = G.levels ? G.levels[z.lv || 0] : home;
      var near = query(G, z.x, z.y, 0.62);
      for (var k = 0; k < near.length; k++) {
        var o = near[k];
        if (o.id <= z.id || o.climb) continue;
        var dx = o.x - z.x, dy = o.y - z.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d >= 0.56) continue;
        var nx, ny;
        if (d > 0.001) { nx = dx / d; ny = dy / d; } else { nx = Math.cos(z.id); ny = Math.sin(z.id); }
        var push = (0.56 - d) * 0.5;
        World.moveCircle(w, z, -nx * push, -ny * push, C.ZR);
        World.moveCircle(w, o, nx * push, ny * push, C.ZR);
      }
      if (DD.Vehicles && G.world.vehicles && G.world.vehicles.length) DD.Vehicles.pushOut(G, z, C.ZR);
      // and never stand inside the player
      var px = z.x - p.x, py = z.y - p.y;
      var pd = Math.sqrt(px * px + py * py);
      if ((z.lv || 0) !== (p.lv || 0) || p.driving) pd = 99;
      if (pd < 0.5 && pd > 0.001 && !(p.action && p.action.type === 'climb')) {
        World.moveCircle(w, z, px / pd * (0.5 - pd), py / pd * (0.5 - pd), C.ZR);
      }
    }
  }

  function update(G, dt) {
    var zs = G.zombies, p = G.player, i, z, home = G.world;
    rebuild(G);
    processNoises(G);
    G.pathBudget = 7;
    var range = sightRange(G);
    var far2 = C.FAR * C.FAR;

    for (i = 0; i < zs.length; i++) {
      z = zs[i];
      if (z.hp <= 0) continue;
      var dx = z.x - p.x, dy = z.y - p.y;
      z.far = dx * dx + dy * dy > far2;
      if (G.levels) G.world = G.levels[z.lv || 0];
      if (z.far) {
        z.farT -= dt;
        if (z.farT <= 0) { z.farT = 0.5; cheap(G, z, 0.5); }
        G.world = home;
        continue;
      }
      think(G, z, dt, range);
      G.world = home;
    }
    separate(G);
    G.world = home;

    // clear the dead, top the town back up
    for (i = zs.length - 1; i >= 0; i--) if (zs[i].hp <= 0) zs.splice(i, 1);
    G.spawnT -= dt;
    if (G.spawnT <= 0) {
      G.spawnT = DD.Time.isNight(G) ? 5 : 10;
      var want = targetPopulation(G);
      for (i = 0; i < 2 && zs.length < want; i++) trySpawn(G, Math.max(C.NO_SPAWN, 40));
      if (zs.length > want * 1.2) {
        for (i = 0; i < zs.length; i++) {
          var q = zs[i];
          if (q.far && !q.lv && !q.tut && (q.state === 'idle' || q.state === 'roam')) { zs.splice(i, 1); break; }
        }
      }
    }
  }

  DD.Zombies = {
    create: create, populate: populate, update: update, query: query, hurt: hurt, provoke: provoke,
    rebuild: rebuild, canSee: canSee, sightRange: sightRange, targetPopulation: targetPopulation,
    trySpawn: trySpawn, hear: hear, setNextId: function (n) { nextId = n; }, getNextId: function () { return nextId; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
