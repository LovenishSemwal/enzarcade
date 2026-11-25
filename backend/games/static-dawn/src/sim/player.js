// The player: movement and gait, stamina, footsteps, timed actions
// (searching, eating, climbing, building), interaction and the flashlight.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, World = DD.World, Inv = DD.Inv, Noise = DD.Noise, ITEMS = DD.Items.ITEMS;

  var SQ = Math.SQRT1_2;

  function create(spawn) {
    var p = {
      x: spawn.x, y: spawn.y, aim: Math.PI / 4, aimX: spawn.x + 1, aimY: spawn.y + 1, face: 1,
      gait: 'walk', moving: false, speed: 0,
      health: 100, hunger: 18, thirst: 15, fatigue: 10, stamina: 100, stress: 10, pain: 0,
      painkiller: 0, cold: 0, bleeding: 0, wounds: [], infected: false, infection: 0, infectionDur: 0,
      sepsis: 0, dead: false, asleep: null, action: null, light: false, winded: false,
      inv: [], equip: { hand: null, bag: null, body: null, hands: null },
      anim: { swing: 0, swingDur: 0.5, push: 0, shoot: 0, hurt: 0, walk: 0 },
      fireCd: 0, pushCd: 0, stepAcc: 0, exploreT: 0
    };
    Inv.add(p.inv, 'water', 1);
    Inv.add(p.inv, 'chips', 1);
    Inv.add(p.inv, 'bandage', 1);
    Inv.add(p.inv, 'flashlight', 1);
    p.inv[p.inv.length - 1].charge = 60;
    // a bat in hand (slot 1), and a pistol for emergencies (slot 2): loaded, one spare magazine
    Inv.add(p.inv, 'bat', 1);
    var bat = p.inv[p.inv.length - 1];
    Inv.add(p.inv, 'pistol', 1);
    p.inv[p.inv.length - 1].ammo = 12;
    Inv.add(p.inv, 'ammo9', 12);
    Inv.add(p.inv, 'shirt', 1);
    Inv.equip({ player: p, out: [] }, p.inv[p.inv.length - 1]);
    Inv.equip({ player: p, out: [] }, bat);
    return p;
  }

  function startAction(G, a) {
    var p = G.player;
    a.t = 0;
    if (a.sfx) { a.sfxT = 0; }
    p.action = a;
    return a;
  }

  function cancelAction(G, why) {
    var p = G.player;
    if (!p.action) return;
    if (why) DD.say(G, why, 'info');
    p.action = null;
  }

  // Ground under the player, for footstep sounds.
  function surface(G) {
    var w = G.world, T = DD.T.G;
    var g = w.ground[Math.floor(G.player.y) * w.size + Math.floor(G.player.x)];
    if (g === T.WOOD) return 'wood';
    if (g === T.GRASS || g === T.FOREST || g === T.DIRT || g === T.PATH) return 'soft';
    return 'hard';
  }

  function moveSpeed(G, input) {
    var p = G.player, s;
    if (p.gait === 'run') s = C.RUN;
    else if (p.gait === 'sneak') s = C.SNEAK;
    else s = C.WALK;
    if (input.aim) s *= C.AIM_SLOW;
    if (Inv.overloaded(p)) s *= 0.72;
    if (p.health < 30) s *= 0.8;
    if (p.pain > 60 && p.painkiller <= 0) s *= 0.85;
    if (p.fatigue >= 95) s *= 0.85;
    if (p.cold > 80) s *= 0.9;
    var a = p.action;
    if (a) {
      if (a.type === 'swing') s *= 0.45;
      else if (a.type === 'reload') s *= 0.6;
      else if (!a.cancel) s = 0;
    }
    return s;
  }

  function update(G, input, dt) {
    var p = G.player, w = G.world;
    if (p.dead) return;

    var a;
    // anim timers
    var an = p.anim;
    if (an.swing > 0) an.swing -= dt;
    if (an.push > 0) an.push -= dt;
    if (an.shoot > 0) an.shoot -= dt;
    if (an.hurt > 0) an.hurt -= dt;

    if (p.driving) { DD.Vehicles.drive(G, input, dt); return; }
    if (p.asleep) {
      p.moving = false;
      if (input.interact || input.mx || input.my) DD.Survival.wake(G, null);
      return;
    }

    // aim follows the cursor
    p.aimX = input.aimX; p.aimY = input.aimY;
    var adx = input.aimX - p.x, ady = input.aimY - p.y;
    if (adx * adx + ady * ady > 0.0004) p.aim = Math.atan2(ady, adx);

    // gait
    var wantMove = input.mx !== 0 || input.my !== 0;
    if (p.stamina < 1) p.winded = true;
    if (p.winded && p.stamina > 25) p.winded = false;
    if (input.sneak) p.gait = 'sneak';
    else if (input.sprint && !p.winded && wantMove) p.gait = 'run';
    else p.gait = 'walk';

    // a cancellable action is interrupted by moving
    a = p.action;
    if (a && a.cancel && wantMove && a.type !== 'swing') { cancelAction(G, a.label ? a.label + ' interrupted.' : null); a = null; }

    // movement relative to the screen: up on screen is (-1,-1) in the world
    var dx = 0, dy = 0;
    if (wantMove) {
      var sx = input.mx, sy = input.my;
      var l = Math.sqrt(sx * sx + sy * sy);
      sx /= l; sy /= l;
      dx = (sx + sy) * SQ; dy = (sy - sx) * SQ;
    }
    var speed = wantMove ? moveSpeed(G, input) : 0;
    var ox = p.x, oy = p.y;
    if (speed > 0) {
      var dist = speed * dt, steps = Math.ceil(dist / 0.15);
      for (var k = 0; k < steps; k++) World.moveCircle(w, p, dx * dist / steps, dy * dist / steps, C.PR);
      if (!input.aim && !(p.action && p.action.type === 'swing') && !input.attack) {
        p.aim = Math.atan2(dy, dx);
        p.aimX = p.x + dx * 3; p.aimY = p.y + dy * 3;
      }
    }
    if (DD.Vehicles) DD.Vehicles.pushOut(G, p, C.PR);
    var moved = Math.sqrt((p.x - ox) * (p.x - ox) + (p.y - oy) * (p.y - oy));
    p.moving = moved > 0.0005;
    p.speed = moved / Math.max(dt, 1e-6);
    an.walk += moved;

    // stamina
    var maxS = DD.Survival.maxStamina(p);
    if (p.moving && p.gait === 'run') {
      p.stamina = Math.max(0, p.stamina - 11 * dt);
      p.fatigue = Math.min(100, p.fatigue + 0.012 * dt);
    } else if (!(p.action && p.action.type === 'swing')) {
      var regen = (p.moving ? 6 : 10) * (p.hunger > 75 ? 0.6 : 1) * (p.cold > 60 ? 0.7 : 1);
      if (Inv.overloaded(p) && p.moving) regen = -2;
      p.stamina = Math.max(0, Math.min(maxS, p.stamina + regen * dt));
    }
    if (p.stamina > maxS) p.stamina = maxS;

    // footsteps make noise
    if (p.moving) {
      p.stepAcc += moved;
      var stride = p.gait === 'run' ? 0.95 : p.gait === 'sneak' ? 0.55 : 0.75;
      if (p.stepAcc >= stride) {
        p.stepAcc = 0;
        var r = p.gait === 'run' ? C.NOISE.run : p.gait === 'sneak' ? C.NOISE.sneak : C.NOISE.walk;
        Noise.emit(G, p.x, p.y, r, 'step');
        G.out.push({ type: 'sfx', name: 'step', surface: surface(G), gait: p.gait });
      }
    }

    // timed action progress
    a = p.action;
    if (a) {
      a.t += dt;
      if (a.type === 'climb') {
        var kk = Math.min(1, a.t / a.dur);
        p.x = a.fx + (a.tx - a.fx) * kk; p.y = a.fy + (a.ty - a.fy) * kk;
      }
      if (a.sfx) {
        a.sfxT -= dt;
        if (a.sfxT <= 0) { a.sfxT = a.sfx === 'eat' ? 0.7 : 0.55; G.out.push({ type: 'sfx', name: a.sfx }); }
      }
      if (a.t >= a.dur) {
        p.action = null;
        if (a.done) a.done();
      }
    }

    // interact, flashlight, quick slots
    if (input.interact && !(p.action && !p.action.cancel)) {
      var t = DD.Building.target(G);
      var pr = t ? DD.Building.primary(G, t) : null;
      if (pr) DD.Building.act(G, t, pr.id);
    }
    if (input.action && input.actionTarget) {
      DD.Building.act(G, input.actionTarget, input.action);
    }
    if (input.light) toggleLight(G);
    if (input.quick) quickSlot(G, input.quick);

    // map exploration
    p.exploreT -= dt;
    if (p.exploreT <= 0) {
      p.exploreT = 0.4;
      World.markExplored(G.levels ? G.levels[0] : w, p.x, p.y, DD.Time.daylight(G) > 0.4 ? 12 : 8);
    }
  }

  function toggleLight(G) {
    var p = G.player;
    if (p.light) { p.light = false; G.out.push({ type: 'sfx', name: 'click' }); return; }
    var fl = Inv.findTool(p.inv, 'flashlight');
    if (!fl) { DD.say(G, 'You have no flashlight.', 'warn'); return; }
    if (fl.charge <= 0) { DD.say(G, 'The flashlight battery is dead. Use batteries.', 'warn'); return; }
    p.light = true;
    G.out.push({ type: 'sfx', name: 'click' });
  }

  // Weapons the player carries, in a stable order, for keys 1-4.
  function hotbar(p) {
    var out = [];
    for (var i = 0; i < p.inv.length && out.length < 4; i++) {
      var d = ITEMS[p.inv[i].id];
      if (d.melee || d.gun) out.push(p.inv[i]);
    }
    return out;
  }

  function quickSlot(G, n) {
    var p = G.player, bar = hotbar(p), e = bar[n - 1];
    if (!e) return;
    if (p.equip.hand === e) Inv.unequip(G, e);
    else Inv.equip(G, e);
  }

  DD.Player = {
    create: create, update: update, startAction: startAction, cancelAction: cancelAction,
    toggleLight: toggleLight, hotbar: hotbar, quickSlot: quickSlot, surface: surface
  };
})(typeof window !== 'undefined' ? window : globalThis);
