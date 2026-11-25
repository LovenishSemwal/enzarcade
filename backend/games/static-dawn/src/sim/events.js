// World events on game-time timers: hordes, distant gunfire, supply drops,
// the power failing, nightfall, and things that find you while you sleep.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, O = DD.T.O, World = DD.World, Noise = DD.Noise;

  function create(rng) {
    return {
      horde: C.START + rng.range(20, 30) * 60,
      shot: C.START + rng.range(1, 3) * 60,
      drop: C.START + rng.range(16, 30) * 60,
      powerCut: rng.range(3, 7) * C.DAY + rng.range(0, 20) * 60,
      sleepCheck: 0,
      wasNight: false,
      drops: []        // { x, y, i, day } markers for the map
    };
  }

  function dirName(dx, dy) {
    // world to screen-ish compass: screen up is -x,-y
    var sx = dx - dy, sy = dx + dy;
    var a = Math.atan2(sy, sx);
    var names = ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'];
    var k = Math.round(a / (Math.PI / 4));
    return names[(k + 8) % 8];
  }

  // A free outdoor tile roughly `min`..`max` tiles from the player.
  function farTile(G, min, max) {
    var w = G.levels ? G.levels[0] : G.world, p = G.player, N = w.size;
    for (var tries = 0; tries < 80; tries++) {
      var a = G.rng() * Math.PI * 2, d = G.rng.range(min, max);
      var x = Math.floor(p.x + Math.cos(a) * d), y = Math.floor(p.y + Math.sin(a) * d);
      if (x < 3 || y < 3 || x >= N - 3 || y >= N - 3) continue;
      var i = y * N + x;
      if (w.obj[i] !== 0 || w.bld[i] !== 0) continue;
      return { x: x, y: y, i: i };
    }
    return null;
  }

  function horde(G) {
    var p = G.player;
    var from = farTile(G, 48, 70);
    if (!from) return;
    // they head for a point in the player's neighbourhood, not straight at the player
    var to = farTile(G, 6, 18) || { x: Math.floor(p.x), y: Math.floor(p.y) };
    var n = G.rng.int(15, 30), made = 0;
    for (var k = 0; k < n; k++) {
      var x = from.x + G.rng.int(-3, 3), y = from.y + G.rng.int(-3, 3);
      var gw = G.levels ? G.levels[0] : G.world;
      if (!World.inb(gw, x, y) || gw.obj[y * gw.size + x] !== 0) continue;
      var r = G.rng();
      var z = DD.Zombies.create(r < 0.08 ? 'tank' : r < 0.25 ? 'runner' : 'regular', x + 0.5, y + 0.5, G.rng);
      z.state = 'investigate'; z.loud = 40;
      z.tx = to.x + 0.5 + G.rng.range(-3, 3); z.ty = to.y + 0.5 + G.rng.range(-3, 3);
      z.horde = true;
      G.zombies.push(z);
      made++;
    }
    DD.say(G, 'A low chorus of moaning rolls in from the ' + dirName(from.x - p.x, from.y - p.y) + '. A horde is moving.', 'bad');
    G.out.push({ type: 'sfx', name: 'horde', x: from.x, y: from.y });
    G.stats.hordes = (G.stats.hordes || 0) + 1;
    return made;
  }

  function distantShot(G) {
    var p = G.player;
    var at = farTile(G, 30, 60);
    if (!at) return;
    var n = G.rng.int(1, 4);
    Noise.emit(G, at.x + 0.5, at.y + 0.5, 34, 'gun');
    G.out.push({ type: 'sfx', name: 'distantShot', x: at.x, y: at.y, n: n });
    DD.say(G, 'Gunfire, somewhere to the ' + dirName(at.x - p.x, at.y - p.y) + '. Then silence.', 'info');
  }

  function supplyDrop(G) {
    var w = G.levels ? G.levels[0] : G.world, p = G.player;
    var at = farTile(G, 28, 60);
    if (!at) return;
    w.obj[at.i] = O.DROP; w.variant[at.i] = 0;
    w.meta[at.i] = { t: 'con', kind: 'drop', items: null };
    w.placed.push(at.i);
    G.events.drops.push({ x: at.x, y: at.y, i: at.i, day: DD.Time.day(G) });
    Noise.emit(G, at.x + 0.5, at.y + 0.5, 40, 'drop');
    G.out.push({ type: 'sfx', name: 'helicopter', x: at.x, y: at.y });
    DD.say(G, 'Rotor blades overhead. A crate falls to the ' + dirName(at.x - p.x, at.y - p.y) + ' (marked on your map).', 'good');
  }

  function powerCut(G) {
    G.power = false;
    G.powerOffAt = G.time;
    G.out.push({ type: 'sfx', name: 'powerDown' });
    DD.say(G, 'The streetlights flicker and die. The power is gone for good. Fridge food will spoil.', 'bad');
  }

  // Is the building around the player sealed? Counts weak openings on its outer walls.
  function openings(G) {
    var w = G.world, p = G.player;
    var id = World.buildingAt(w, p.x, p.y);
    if (!id) return 99;
    var b = w.buildings[id - 1], n = 0;
    for (var y = b.y; y < b.y + b.h; y++) {
      for (var x = b.x; x < b.x + b.w; x++) {
        if (x !== b.x && y !== b.y && x !== b.x + b.w - 1 && y !== b.y + b.h - 1) continue;
        var m = w.meta[y * w.size + x];
        if (!m || (m.t !== 'door' && m.t !== 'win')) continue;
        if (m.bar > 0) continue;
        if (m.t === 'door' && m.locked && !m.broken) continue;
        if (m.t === 'win' && !m.open && !m.broken) { n += 0.5; continue; }
        n += 1;
      }
    }
    return n;
  }

  // Zombies that wander toward you in the night while you sleep.
  function sleepVisitors(G) {
    var p = G.player;
    var weak = openings(G);
    var night = DD.Time.isNight(G);
    var chance = (night ? 0.1 : 0.04) * Math.min(1.5, 0.2 + weak * 0.22);
    if (!G.rng.chance(chance)) return;
    var from = farTile(G, 26, 40);
    if (!from) return;
    var n = G.rng.int(2, 5);
    for (var k = 0; k < n; k++) {
      var z = DD.Zombies.create(G.rng.chance(0.15) ? 'runner' : 'regular', from.x + 0.5 + G.rng.range(-1, 1), from.y + 0.5 + G.rng.range(-1, 1), G.rng);
      z.state = 'investigate'; z.loud = 12;
      z.tx = p.x + G.rng.range(-1.5, 1.5); z.ty = p.y + G.rng.range(-1.5, 1.5);
      G.zombies.push(z);
    }
  }

  function update(G, dtMin) {
    var e = G.events, t = G.time;
    var night = DD.Time.isNight(G);

    if (night !== e.wasNight) {
      e.wasNight = night;
      if (night) DD.say(G, 'Night falls. They are more active in the dark.', 'warn');
      else DD.say(G, 'Dawn. Day ' + DD.Time.day(G) + '.', 'info');
    }
    if (t >= e.horde) {
      horde(G);
      e.horde = t + G.rng.range(night ? 12 : 16, night ? 22 : 30) * 60;
    }
    if (t >= e.shot) {
      distantShot(G);
      e.shot = t + G.rng.range(2, 6) * 60;
    }
    if (t >= e.drop) {
      supplyDrop(G);
      e.drop = t + G.rng.range(28, 48) * 60;
    }
    if (G.power && t >= e.powerCut) powerCut(G);

    if (G.player.asleep) {
      e.sleepCheck -= dtMin;
      if (e.sleepCheck <= 0) { e.sleepCheck = 30; sleepVisitors(G); }
    }
  }

  DD.Events = { create: create, update: update, horde: horde, distantShot: distantShot, supplyDrop: supplyDrop,
    powerCut: powerCut, openings: openings, dirName: dirName };
})(typeof window !== 'undefined' ? window : globalThis);
