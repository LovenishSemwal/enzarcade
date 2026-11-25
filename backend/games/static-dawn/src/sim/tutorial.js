// The first ten minutes: a chain of objectives that teaches the game by
// having you do it. Each objective is checked against what actually happened
// in the world, so it cannot be ticked off without learning the thing.
//
//  move > search > take > eat > status > light > tools > barricade >
//  craft > map > sneak outside > kill a zombie > lock your door
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var O = DD.T.O, World = DD.World, Inv = DD.Inv;

  var ORDER = ['move', 'search', 'take', 'eat', 'status', 'light', 'tools', 'barricade', 'craft', 'map', 'sneak', 'kill', 'lock'];

  function home(G) { var w = G.levels ? G.levels[0] : G.world; return w.buildings[w.home - 1]; }
  function homeDoorIdx(G) { var w = G.levels ? G.levels[0] : G.world, h = home(G); return h.door.y * w.size + h.door.x; }

  function create(G) {
    var w = G.world, p = G.player, h = home(G), N = w.size;
    var T = { on: true, step: 0, done: false, skipped: false, flags: {}, sx: p.x, sy: p.y, sneakT: 0, con: -1, pile: null, zid: 0, kills0: 0 };
    // make sure the nearest container at home has something to find
    var best = -1, bd = 1e9;
    for (var k in w.meta) {
      var m = w.meta[k], i = +k;
      if (m.t !== 'con' || w.bld[i] !== h.id) continue;
      var x = i % N, y = (i - x) / N, d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0) {
      w.meta[best].items = [{ id: 'water', n: 1 }, { id: 'beans', n: 1 }, { id: 'canopener', n: 1 }];
      T.con = best;
    }
    return T;
  }

  // Where the marker points for each objective (or null).
  function mark(G) {
    var T = G.tut; if (!T || !T.on || T.done) return null;
    var w = G.world, N = w.size, p = G.player, id = ORDER[T.step];
    var at = function (i) { var x = i % N; return { x: x + 0.5, y: (i - x) / N + 0.5 }; };
    if ((id === 'search' || id === 'take') && T.con >= 0 && !p.lv) return at(T.con);
    if (id === 'tools' && T.pile) return T.pile;
    if (id === 'barricade') {
      var h = home(G), best = null, bd = 1e9;
      for (var y = h.y; y < h.y + h.h; y++) for (var x = h.x; x < h.x + h.w; x++) {
        var i = y * N + x;
        if (w.obj[i] !== O.WINDOW) continue;
        var d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
        if (d < bd) { bd = d; best = { x: x + 0.5, y: y + 0.5 }; }
      }
      return best;
    }
    if (id === 'sneak') return at(homeDoorIdx(G));
    if (id === 'kill') { for (var k = 0; k < G.zombies.length; k++) if (G.zombies[k].id === T.zid) return { x: G.zombies[k].x, y: G.zombies[k].y, z: true }; return null; }
    if (id === 'lock') return at(homeDoorIdx(G));
    return null;
  }

  // Things that happen when an objective begins.
  function begin(G, id) {
    var T = G.tut, w = G.world, p = G.player, N = w.size;
    if (id === 'tools') {
      // a pile of tools from the garage, on the floor beside you
      var f = World.nearestFree(w, p.x + 1, p.y, 3) || { x: Math.floor(p.x), y: Math.floor(p.y) };
      var px = f.x + 0.5, py = f.y + 0.5;
      [['hammer', 1], ['plank', 2], ['nails', 4], ['cloth', 2]].forEach(function (it, k) {
        w.groundItems.push({ x: px + (k % 2) * 0.14 - 0.07, y: py + Math.floor(k / 2) * 0.14 - 0.07, e: Inv.add ? mk(it[0], it[1]) : null });
      });
      T.pile = { x: px, y: py };
    }
    if (id === 'kill') {
      // one slow shambler down the street, looking the other way
      var h = home(G), d = h.door;
      var dx = h.side === 'w' ? -1 : h.side === 'e' ? 1 : 0, dy = h.side === 'n' ? -1 : h.side === 's' ? 1 : 0;
      var spot = null;
      for (var r = 9; r <= 16 && !spot; r++) {
        var cand = World.nearestFree(w, d.x + dx * r + dy * 3, d.y + dy * r + dx * 3, 2);
        if (cand && !w.bld[cand.y * N + cand.x]) spot = cand;
      }
      if (!spot) spot = { x: d.x + dx * 6, y: d.y + dy * 6 };
      var z = DD.Zombies.create('regular', spot.x + 0.5, spot.y + 0.5, G.rng);
      z.dir = Math.atan2(-dy, -dx) + Math.PI; z.state = 'idle'; z.stateT = 30; z.hp = 70; z.tut = true;
      G.zombies.push(z);
      T.zid = z.id; T.kills0 = G.stats.kills;
    }
  }
  function mk(id, n) { var out = []; Inv.add(out, id, n); return out[0]; }

  function check(G, id, dt) {
    var T = G.tut, p = G.player, w = G.world, ev = G.out, k;
    function happened(type) { for (var q = 0; q < ev.length; q++) if (ev[q].type === type) return true; return false; }
    switch (id) {
      case 'move':
        if (T.w0 === undefined) T.w0 = p.anim.walk;
        return p.anim.walk - T.w0 > 4 || Math.hypot(p.x - T.sx, p.y - T.sy) > 3;
      case 'search': return happened('openLoot');
      case 'take': return happened('took');
      case 'eat': return happened('ate');
      case 'status': return !!T.flags.char;
      case 'light': return !!p.light;
      case 'tools': return !!Inv.findTool(p.inv, 'hammer') && Inv.count(p.inv, 'plank') >= 1 && Inv.count(p.inv, 'nails') >= 2;
      case 'barricade':
        var h = home(G), N = w.size, L0 = G.levels ? G.levels[0] : w;
        for (var y = h.y; y < h.y + h.h; y++) for (var x = h.x; x < h.x + h.w; x++) { var m = L0.meta[y * N + x]; if (m && (m.t === 'win' || m.t === 'door') && m.bar > 0) return true; }
        return false;
      case 'craft': return happened('crafted');
      case 'map': return !!T.flags.map;
      case 'sneak':
        var out = !World.buildingAt(w, p.x, p.y);
        if (out && p.gait === 'sneak' && p.moving) T.sneakT += dt; else if (!out) T.sneakT = 0;
        return T.sneakT > 2;
      case 'kill':
        for (k = 0; k < G.zombies.length; k++) if (G.zombies[k].id === T.zid && G.zombies[k].hp > 0) return false;
        if (G.stats.kills > T.kills0) return true;
        T.begun = false;                       // it wandered off: send another
        return false;
      case 'lock':
        var di = homeDoorIdx(G), dm = (G.levels ? G.levels[0] : w).meta[di];
        return dm && dm.locked && !dm.open && World.buildingAt(w, p.x, p.y) === home(G).id;
    }
    return false;
  }

  function update(G, dt) {
    var T = G.tut;
    if (!T || !T.on || T.done || G.player.dead) return;
    var id = ORDER[T.step];
    if (!T.begun) { T.begun = true; begin(G, id); }
    if (check(G, id, dt)) {
      G.out.push({ type: 'tutStep', id: id });
      G.out.push({ type: 'sfx', name: 'ui' });
      T.step++; T.begun = false;
      if (T.step >= ORDER.length) {
        T.done = true;
        Inv.add(G.player.inv, 'firstaid', 1);
        DD.say(G, 'You know enough to stay alive. Here: a first-aid kit you found under the sink. Now you are on your own.', 'good');
        G.out.push({ type: 'tutDone' });
      }
    }
  }

  function skip(G) { if (G.tut) { G.tut.on = false; G.tut.skipped = true; } }

  DD.Tutorial = { ORDER: ORDER, create: create, update: update, mark: mark, skip: skip };
})(typeof window !== 'undefined' ? window : globalThis);
