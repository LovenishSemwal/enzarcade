// One Night mode (about 10 real minutes): reach the radio at a landmark building,
// get to the landing zone, light the flare and hold it until the helicopter lands.
// Dawn is the deadline. Sandbox games have no G.mission and skip all of this.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, World = DD.World;

  var START = 19.75 * 60;                 // dusk, 19:45
  var DEADLINE = C.DAY + 6.5 * 60;        // the helicopter gives up at 06:30
  var HOLD = 40;                          // seconds to hold the flare
  var ZONE = 7;                           // how close counts as holding the zone
  var NAMES = { police: 'police station', clinic: 'clinic', pharmacy: 'pharmacy', hardware: 'hardware store', warehouse: 'warehouse', grocery: 'grocery' };

  function door(b) { return { x: b.door.x + 0.5, y: b.door.y + 0.5 }; }

  function create(G) {
    var w = G.world, N = w.size, home = door(w.buildings[w.home - 1]);
    var best = null, bs = 1e9;
    for (var k = 0; k < w.buildings.length; k++) {
      var b = w.buildings[k];
      if (!NAMES[b.type] || b.id === w.home) continue;
      var d = door(b), s = Math.abs(Math.hypot(d.x - home.x, d.y - home.y) - 70) + (b.type === 'police' ? 0 : 15);
      if (s < bs) { bs = s; best = b; }
    }
    if (!best) best = w.buildings[(w.home % w.buildings.length)];
    var radio = door(best);
    // landing zone: open ground about 22 tiles past the radio, away from home
    var dx = radio.x - home.x, dy = radio.y - home.y, len = Math.hypot(dx, dy) || 1;
    var lz = null;
    for (var r = 22; r >= 6 && !lz; r -= 2) {
      var c = World.nearestFree(w, radio.x + dx / len * r, radio.y + dy / len * r, 6);
      if (c && !w.bld[c.y * N + c.x]) lz = { x: c.x + 0.5, y: c.y + 0.5 };
    }
    return { step: 0, name: NAMES[best.type] || 'radio', radio: radio, lz: lz || { x: radio.x + 4, y: radio.y }, hold: 0, half: false, result: null };
  }

  function target(m) { return m.step === 0 ? m.radio : m.lz; }

  // Where the marker and map icon point (or null when the mission is over).
  function mark(G) { var m = G.mission; return m && !m.result ? { x: target(m).x, y: target(m).y } : null; }

  function finish(G, result) {
    G.mission.result = result;
    G.out.push({ type: 'mission', result: result });
  }

  function update(G, dt) {
    var m = G.mission, p = G.player;
    if (!m || m.result || p.dead) return;
    if (G.time >= DEADLINE) { finish(G, 'late'); return; }
    var t = target(m), d = Math.hypot(p.x - t.x, p.y - t.y);
    if (m.step === 0 && d < 4) {
      m.step = 1;
      DD.say(G, 'You reach the radio. A helicopter is on the way. Get to the landing zone on your map.', 'good');
      G.out.push({ type: 'sfx', name: 'ui' });
    } else if (m.step === 1 && d < 3) {
      m.step = 2;
      DD.say(G, 'Flare lit. They saw it too. Hold the zone until the helicopter lands.', 'warn');
      DD.Events.horde(G);
    } else if (m.step === 2 && d < ZONE) {
      m.hold += dt;
      if (!m.half && m.hold > HOLD / 2) { m.half = true; DD.Events.horde(G); }
      if (m.hold >= HOLD) finish(G, 'win');
    }
  }

  // What the objective card shows.
  function status(G) {
    var m = G.mission;
    if (!m || m.result) return null;
    var p = G.player, left = Math.max(0, Math.round((DEADLINE - G.time) / C.MIN_PER_SEC));
    var s = { step: m.step, of: 3, dawn: Math.floor(left / 60) + ':' + (left % 60 < 10 ? '0' : '') + (left % 60) };
    if (m.step === 0) { s.title = 'Reach the ' + m.name; s.hint = 'The radio is there (marked on your map). Zombies hear everything: sneak when you can.'; }
    else if (m.step === 1) { s.title = 'Get to the landing zone'; s.hint = 'The helicopter needs open ground. Go to the marked zone and light the flare.'; }
    else {
      var near = Math.hypot(p.x - m.lz.x, p.y - m.lz.y) < ZONE;
      s.title = 'Hold the zone';
      s.hint = near ? 'Stay by the flare. Helicopter lands in ' + Math.max(0, Math.ceil(HOLD - m.hold)) + 's.' : 'Get back to the flare!';
    }
    return s;
  }

  DD.Mission = { START: START, DEADLINE: DEADLINE, create: create, update: update, mark: mark, status: status };
})(typeof window !== 'undefined' ? window : globalThis);
