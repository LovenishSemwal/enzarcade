// Cars you can drive. A parked car is part of the tile map until someone gets
// in; then it becomes a free-moving vehicle with a heading, fuel and damage.
// Starting one needs its keys (left in the ignition, or found in a house
// nearby) or a screwdriver to hotwire it. Engines are loud.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, O = DD.T.O, World = DD.World, Inv = DD.Inv, Noise = DD.Noise;

  var R = 0.5, AXLE = 0.5;          // two collision circles along the car

  function list(G) { var w = G.levels ? G.levels[0] : G.world; if (!w.vehicles) w.vehicles = []; return w.vehicles; }
  function byId(G, id) { var l = list(G); for (var i = 0; i < l.length; i++) if (l[i].id === id) return l[i]; return null; }

  // Facts about a parked car, from the seed: fuel, keys left inside.
  function carFacts(w, i) {
    var r = DD.Rng.create(DD.Rng.hash(w.seed, i * 13 + 5));
    return { fuel: Math.round(r.range(0, 70)), keyIn: r.chance(0.15), hp: Math.round(r.range(55, 100)) };
  }

  // Turns the tile car at index i into a vehicle entity.
  function unpark(G, i) {
    var w = G.world, N = w.size;
    var m = w.meta[i], v = w.variant[i];
    if ((v & 2) || !m) return null;
    var dir = v & 1, j = dir ? i + N : i + 1;
    var x = i % N, y = (i - x) / N;
    DD.Loot.open(G, i);
    var f = carFacts(w, i);
    var car = {
      id: (w.vehicles && w.vehicles.length ? Math.max.apply(null, w.vehicles.map(function (c) { return c.id; })) : 0) + 1,
      x: x + (dir ? 0.5 : 1), y: y + (dir ? 1 : 0.5), ang: dir ? Math.PI / 2 : 0, speed: 0,
      col: (v >> 2) & 3, fuel: f.fuel, hp: f.hp, keyIn: f.keyIn, key: i, items: m.items || [], engine: false, lights: false, wired: false
    };
    DD.Building.removeObject(w, i);
    DD.Building.removeObject(w, j);
    list(G).push(car);
    return car;
  }

  function circles(car, x, y, a) {
    var c = Math.cos(a), s = Math.sin(a);
    return [[x + c * AXLE, y + s * AXLE], [x - c * AXLE, y - s * AXLE]];
  }
  function blockedAt(G, car, x, y, a) {
    var cs = circles(car, x, y, a), w = G.world, l = list(G);
    for (var k = 0; k < 2; k++) {
      if (World.blocked(w, cs[k][0], cs[k][1], R)) return true;
      for (var n = 0; n < l.length; n++) {
        var o = l[n];
        if (o === car) continue;
        var oc = circles(o, o.x, o.y, o.ang);
        for (var q = 0; q < 2; q++) {
          var dx = cs[k][0] - oc[q][0], dy = cs[k][1] - oc[q][1];
          if (dx * dx + dy * dy < (R * 2) * (R * 2)) return true;
        }
      }
    }
    return false;
  }

  function hasKeyFor(G, car) {
    if (car.keyIn || car.wired) return true;
    var inv = G.player.inv;
    for (var k = 0; k < inv.length; k++) if (inv[k].id === 'carkeys' && inv[k].car === car.key) return true;
    return false;
  }

  // ---------- getting in and out ----------
  function enter(G, car) {
    var p = G.player;
    if (car.hp <= 0) { DD.say(G, 'It is a wreck.', 'warn'); return; }
    DD.Player.startAction(G, {
      type: 'work', label: 'Getting in', dur: 0.8, cancel: true, sfx: 'doorOpen',
      done: function () {
        p.driving = car.id; p.x = car.x; p.y = car.y; p.light = false;
        G.lootIdx = -1;
        DD.say(G, hasKeyFor(G, car) ? (car.keyIn ? 'The keys are still in the ignition.' : 'You have the keys for this one.') + ' W to start.' :
          'No keys. ' + (Inv.findTool(p.inv, 'screwdriver') ? (DD.touch && DD.touch() ? 'Push the stick up to hotwire it with your screwdriver.' : 'Press W to hotwire it with your screwdriver.') : 'You would need a screwdriver to hotwire it.'), 'info');
      }
    });
  }

  function exit(G) {
    var p = G.player, car = byId(G, p.driving), w = G.world;
    if (!car) { p.driving = 0; return; }
    if (Math.abs(car.speed) > 1.5) { DD.say(G, 'Slow down first.', 'warn'); return; }
    var c = Math.cos(car.ang), s = Math.sin(car.ang);
    var spots = [[-s * 1.1, c * 1.1], [s * 1.1, -c * 1.1], [c * 1.6, s * 1.6], [-c * 1.6, -s * 1.6], [-s * 1.6, c * 1.6], [s * 1.6, -c * 1.6]];
    for (var k = 0; k < spots.length; k++) {
      var x = car.x + spots[k][0], y = car.y + spots[k][1];
      if (!World.blocked(w, x, y, C.PR)) {
        p.x = x; p.y = y; p.driving = 0; car.speed = 0; car.engine = false; car.lights = false;
        G.out.push({ type: 'sfx', name: 'doorClose', x: car.x, y: car.y });
        return;
      }
    }
    DD.say(G, 'No room to open the door.', 'warn');
  }

  function start(G, car) {
    var p = G.player;
    if (car.fuel <= 0) { DD.say(G, 'The tank is empty.', 'warn'); G.out.push({ type: 'sfx', name: 'carFail' }); return; }
    if (hasKeyFor(G, car)) {
      if (G.rng.chance(car.hp < 40 ? 0.5 : 0.9)) { car.engine = true; G.out.push({ type: 'sfx', name: 'carStart' }); Noise.emit(G, car.x, car.y, 16, 'engine'); }
      else { G.out.push({ type: 'sfx', name: 'carFail' }); DD.say(G, 'It coughs and dies. Try again.', 'warn'); }
      return;
    }
    if (!Inv.findTool(p.inv, 'screwdriver')) { DD.say(G, 'No keys, and nothing to hotwire it with.', 'warn'); return; }
    if (p.action) return;
    DD.Player.startAction(G, {
      type: 'work', label: 'Hotwiring', dur: 6, cancel: false, sfx: 'rummage',
      done: function () {
        if (G.rng.chance(0.65)) { car.wired = true; car.engine = true; G.out.push({ type: 'sfx', name: 'carStart' }); DD.say(G, 'Sparks, then the engine catches.', 'good'); }
        else DD.say(G, 'The wires spark and nothing happens.', 'warn');
        Noise.emit(G, car.x, car.y, 8, 'engine');
      }
    });
  }

  // ---------- driving ----------
  function drive(G, input, dt) {
    var p = G.player, car = byId(G, p.driving);
    if (!car) { p.driving = 0; return; }
    if (input.interact) { exit(G); return; }
    if (input.light) { car.lights = !car.lights; G.out.push({ type: 'sfx', name: 'click' }); }
    if (input.push) {               // the horn
      Noise.emit(G, car.x, car.y, 32, 'horn');
      G.out.push({ type: 'sfx', name: 'horn', x: car.x, y: car.y });
    }
    var thr = -input.my;            // W forward, S back
    var steer = input.mx;
    if (!car.engine) {
      if (thr > 0 && !p.action) start(G, car);
      car.speed *= Math.pow(0.2, dt);
    } else {
      if (thr > 0) car.speed += (car.speed < 0 ? 12 : 5.5) * dt;
      else if (thr < 0) car.speed -= (car.speed > 0 ? 12 : 4) * dt;
      else car.speed *= Math.pow(0.5, dt);
      car.speed = Math.max(-3.5, Math.min(car.hp < 30 ? 5 : 10, car.speed));
      car.fuel = Math.max(0, car.fuel - dt * (0.02 + Math.abs(car.speed) * 0.035));
      if (car.fuel <= 0) { car.engine = false; DD.say(G, 'The engine sputters out. No fuel.', 'warn'); }
      car.noiseT = (car.noiseT || 0) - dt;
      if (car.noiseT <= 0) { car.noiseT = 0.6; Noise.emit(G, car.x, car.y, 14 + Math.abs(car.speed) * 1.6, 'engine'); }
    }
    if (Math.abs(car.speed) < 0.02) car.speed = 0;
    var turn = steer * 2.1 * Math.min(1, Math.abs(car.speed) / 2.5) * (car.speed >= 0 ? 1 : -1);
    var na = car.ang + turn * dt;
    if (!blockedAt(G, car, car.x, car.y, na)) car.ang = na;
    var dist = car.speed * dt, steps = Math.max(1, Math.ceil(Math.abs(dist) / 0.12));
    for (var k = 0; k < steps; k++) {
      var nx = car.x + Math.cos(car.ang) * dist / steps, ny = car.y + Math.sin(car.ang) * dist / steps;
      if (blockedAt(G, car, nx, ny, car.ang)) { crash(G, car); break; }
      car.x = nx; car.y = ny;
    }
    hitZombies(G, car);
    p.x = car.x; p.y = car.y; p.moving = Math.abs(car.speed) > 0.1;
    p.aim = car.ang;
    World.markExplored(list(G) && (G.levels ? G.levels[0] : G.world), car.x, car.y, 10);
  }

  function crash(G, car) {
    var sp = Math.abs(car.speed);
    if (sp > 2.5) {
      var dmg = (sp - 2) * 4;
      car.hp = Math.max(0, car.hp - dmg);
      G.out.push({ type: 'sfx', name: 'crash', x: car.x, y: car.y });
      G.out.push({ type: 'debris', x: car.x + Math.cos(car.ang), y: car.y + Math.sin(car.ang) });
      Noise.emit(G, car.x, car.y, 16, 'crash');
      if (sp > 6) { G.player.health -= (sp - 6) * 3; G.out.push({ type: 'hurt' }); DD.say(G, 'You slam into it. The wheel hits your chest.', 'bad'); }
      if (car.hp <= 0) { car.engine = false; DD.say(G, 'The engine dies with a bang. This car is finished.', 'bad'); }
    }
    car.speed = -car.speed * 0.15;
  }

  function hitZombies(G, car) {
    var sp = Math.abs(car.speed);
    var near = DD.Zombies.query(G, car.x, car.y, 1.4);
    var c = Math.cos(car.ang), s = Math.sin(car.ang);
    for (var k = 0; k < near.length; k++) {
      var z = near[k];
      var dx = z.x - car.x, dy = z.y - car.y;
      var along = dx * c + dy * s, side = -dx * s + dy * c;
      if (Math.abs(along) > 1.15 || Math.abs(side) > 0.65) continue;
      if (sp > 2.2) {
        if (z.hitCar && G.real - z.hitCar < 0.5) continue;
        z.hitCar = G.real;
        DD.Zombies.hurt(G, z, sp * 11, c * sp * 0.9 * (car.speed > 0 ? 1 : -1), s * sp * 0.9 * (car.speed > 0 ? 1 : -1), 1.2, sp > 7);
        car.hp = Math.max(0, car.hp - (z.type === 'tank' ? 8 : 2));
        car.speed *= z.type === 'tank' ? 0.4 : 0.85;
        G.out.push({ type: 'sfx', name: 'thud', x: z.x, y: z.y });
      } else {
        // slow: they get shoved aside
        var push = 0.66 - Math.abs(side);
        World.moveCircle(G.world, z, -s * push * (side < 0 ? -1 : 1) * 0.3, c * push * (side < 0 ? -1 : 1) * 0.3, C.ZR);
      }
    }
  }

  // a zombie attacking someone in a car hits the car
  function zombieHitsCar(G, z) {
    var car = byId(G, G.player.driving);
    if (!car) return;
    car.hp = Math.max(0, car.hp - (z.type === 'tank' ? 6 : 1.5));
    G.out.push({ type: 'sfx', name: 'bang', x: car.x, y: car.y });
    if (car.hp <= 0 && Math.random() < 0.02) DD.say(G, 'The windows are going.', 'bad');
    if (car.hp <= 0) { car.engine = false; }
  }

  // keep walkers out of parked cars
  function pushOut(G, ent, r) {
    var l = list(G);
    for (var n = 0; n < l.length; n++) {
      var car = l[n];
      if (G.player.driving === car.id && ent === G.player) continue;
      var cs = circles(car, car.x, car.y, car.ang);
      for (var q = 0; q < 2; q++) {
        var dx = ent.x - cs[q][0], dy = ent.y - cs[q][1], d = Math.sqrt(dx * dx + dy * dy), min = R + r;
        if (d < min && d > 0.0001) World.moveCircle(G.world, ent, dx / d * (min - d), dy / d * (min - d), r);
      }
    }
  }

  function near(G, x, y, r) {
    var l = list(G), best = null, bd = r;
    for (var n = 0; n < l.length; n++) {
      var d = Math.hypot(l[n].x - x, l[n].y - y);
      if (d < bd) { bd = d; best = l[n]; }
    }
    return best;
  }

  function nearPump(G, x, y) {
    var w = G.world, N = w.size;
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
      var tx = Math.floor(x) + dx, ty = Math.floor(y) + dy;
      if (World.inb(w, tx, ty) && w.obj[ty * N + tx] === O.PUMP) return true;
    }
    return false;
  }

  function refuelAtPump(G, car) {
    if (!G.power) { DD.say(G, 'The pumps are dead without power. Use a gas can.', 'warn'); return; }
    DD.Player.startAction(G, {
      type: 'work', label: 'Refuelling', dur: 4, cancel: true, sfx: 'cloth',
      done: function () { car.fuel = 100; DD.say(G, 'Tank full.', 'good'); }
    });
  }
  function pourCan(G, car) {
    var can = Inv.findTool(G.player.inv, 'gascan');
    if (!can || !can.uses) { DD.say(G, 'Your gas can is empty.', 'warn'); return; }
    DD.Player.startAction(G, {
      type: 'work', label: 'Pouring fuel', dur: 3, cancel: true, sfx: 'cloth',
      done: function () { var add = Math.min(can.uses * 10, 100 - car.fuel); car.fuel += add; can.uses -= Math.ceil(add / 10); DD.say(G, 'Fuel at ' + Math.round(car.fuel) + '%.', 'good'); }
    });
  }
  function fillCan(G) {
    var can = Inv.findTool(G.player.inv, 'gascan');
    if (!G.power) { DD.say(G, 'The pumps need power.', 'warn'); return; }
    DD.Player.startAction(G, {
      type: 'work', label: 'Filling the can', dur: 3, cancel: true, sfx: 'cloth',
      done: function () { can.uses = 10; DD.say(G, 'Gas can full.', 'good'); }
    });
  }

  function update(G, dt) {
    var l = list(G);
    for (var n = 0; n < l.length; n++) {
      var car = l[n];
      if (G.player.driving === car.id) continue;
      // a parked car with its engine left running burns fuel and makes noise
      if (car.engine) {
        car.fuel = Math.max(0, car.fuel - dt * 0.02);
        if (car.fuel <= 0) car.engine = false;
        car.noiseT = (car.noiseT || 0) - dt;
        if (car.noiseT <= 0) { car.noiseT = 1; Noise.emit(G, car.x, car.y, 14, 'engine'); }
      }
    }
  }

  DD.Vehicles = { list: list, byId: byId, unpark: unpark, enter: enter, exit: exit, drive: drive, update: update, carFacts: carFacts,
    hasKeyFor: hasKeyFor, pushOut: pushOut, near: near, nearPump: nearPump, refuelAtPump: refuelAtPump, pourCan: pourCan, fillCan: fillCan,
    zombieHitsCar: zombieHitsCar, circles: circles };
})(typeof window !== 'undefined' ? window : globalThis);
