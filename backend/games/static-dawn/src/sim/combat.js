// Fighting: melee swings, guns, the push, and what a zombie bite does.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, ITEMS = DD.Items.ITEMS, World = DD.World, Noise = DD.Noise, Inv = DD.Inv;

  var FIST = { dmg: 8, time: 0.4, reach: 0.9, stam: 4, kb: 0.7, crit: 0.03 };
  var WIDE = { bat: 2, crowbar: 2, axe: 2, spikedbat: 2 };   // weapons that can hit two zombies

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function startSwing(G, e, def) {
    var p = G.player;
    var slow = (p.fatigue >= 90 ? 1.25 : 1) * (p.pain > 50 ? 1.15 : 1) * (p.health < 30 ? 1.15 : 1);
    var weak = p.stamina < def.stam;
    p.stamina = Math.max(0, p.stamina - def.stam);
    p.fatigue = Math.min(100, p.fatigue + 0.04);
    p.action = { type: 'swing', t: 0, dur: def.time * slow, cancel: false, def: def, e: e, aim: p.aim, weak: weak, hit: false };
    p.anim.swing = def.time * slow;
    p.anim.swingDur = def.time * slow;
    G.out.push({ type: 'sfx', name: 'swing' });
  }

  function resolveSwing(G, a) {
    var p = G.player, def = a.def, e = a.e;
    var found = DD.Zombies.query(G, p.x, p.y, def.reach + C.ZR + 0.2);
    var hits = [], i, z;
    for (i = 0; i < found.length; i++) {
      z = found[i];
      var dx = z.x - p.x, dy = z.y - p.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > def.reach + C.ZR) continue;
      if (d > 0.45 && Math.abs(angleDiff(Math.atan2(dy, dx), a.aim)) > 0.96) continue;
      if (!World.los(G.world, p.x, p.y, z.x, z.y)) continue;
      hits.push({ z: z, d: d });
    }
    if (!hits.length) return;
    hits.sort(function (m, n) { return m.d - n.d; });
    var max = e ? (WIDE[e.id] || 1) : 1;
    var power = (a.weak ? 0.5 : 1) * (p.health < 30 ? 0.8 : 1) * (p.fatigue >= 90 ? 0.8 : 1);
    var critChance = def.crit * (p.stress > 70 ? 0.5 : 1);
    for (i = 0; i < hits.length && i < max; i++) {
      z = hits[i].z;
      var crit = G.rng.chance(critChance);
      var dmg = def.dmg * power * G.rng.range(0.85, 1.15) * (crit ? 3 : 1);
      var kx = Math.cos(a.aim) * def.kb * 4.5, ky = Math.sin(a.aim) * def.kb * 4.5;
      DD.Zombies.hurt(G, z, dmg, kx, ky, crit ? 1.2 : 0.3, crit);
    }
    Noise.emit(G, p.x, p.y, C.NOISE.melee, 'melee');
    G.out.push({ type: 'sfx', name: 'hit', x: p.x, y: p.y });
    if (e && e.dur !== undefined) {
      e.dur -= 1;
      if (e.dur <= 0) {
        DD.say(G, 'Your ' + ITEMS[e.id].name.toLowerCase() + ' breaks.', 'bad');
        Inv.unequip(G, e);
        Inv.removeEntry(p.inv, e, 1);
        G.out.push({ type: 'sfx', name: 'break' });
      }
    }
  }

  function shoot(G, e, gun, aiming, fresh) {
    var p = G.player, w = G.world;
    if (p.fireCd > 0) return;
    if (e.ammo <= 0) {
      if (fresh) {
        G.out.push({ type: 'sfx', name: 'click' });
        DD.say(G, Inv.count(p.inv, gun.ammo) > 0 ? (DD.touch && DD.touch() ? 'Empty. Tap RELOAD.' : 'Empty. Press R to reload.') : 'No ammunition.', 'warn');
      }
      return;
    }
    e.ammo -= 1;
    p.fireCd = gun.rate;
    p.anim.shoot = 0.12;
    var spread = gun.spread * Math.PI / 180 * (aiming ? 0.4 : 1) * (1 + p.stress / 120) * (p.moving ? 1.3 : 1);
    var ox = p.x + Math.cos(p.aim) * 0.4, oy = p.y + Math.sin(p.aim) * 0.4;
    for (var k = 0; k < gun.pellets; k++) {
      var ang = p.aim + (G.rng() - 0.5) * spread;
      var cx = Math.cos(ang), sy = Math.sin(ang);
      var x = ox, y = oy, t = 0, hitZ = null;
      while (t < gun.range && !hitZ) {
        t += 0.25; x = ox + cx * t; y = oy + sy * t;
        var tx = Math.floor(x), ty = Math.floor(y);
        if (!World.inb(w, tx, ty)) break;
        var i = ty * w.size + tx, o = w.obj[i];
        if (o === DD.T.O.WINDOW && !w.meta[i].broken && !w.meta[i].open && w.meta[i].bar < 3) DD.Building.breakWindow(G, i, true);
        if (World.opaque(w, tx, ty) || o === DD.T.O.TREE || o === DD.T.O.CAR) break;
        var near = DD.Zombies.query(G, x, y, 0.45);
        for (var n = 0; n < near.length; n++) {
          var z = near[n], dx = z.x - x, dy = z.y - y;
          if (dx * dx + dy * dy < 0.2) { hitZ = z; break; }
        }
      }
      if (hitZ) {
        var crit = G.rng.chance(0.2);
        var dmg = gun.dmg * (1 - 0.4 * t / gun.range) * (crit ? 2.5 : 1);
        DD.Zombies.hurt(G, hitZ, dmg, cx * 3, sy * 3, 0.35, crit);
      }
      G.out.push({ type: 'shot', x0: ox, y0: oy, x1: x, y1: y });
    }
    Noise.emit(G, p.x, p.y, C.NOISE[gun.noise], 'gun');
    G.out.push({ type: 'sfx', name: gun.noise });
    G.out.push({ type: 'muzzle', x: ox, y: oy });
    p.stress = Math.min(100, p.stress + 1);
  }

  function startReload(G) {
    var p = G.player, e = p.equip.hand;
    if (!e) return;
    var gun = ITEMS[e.id].gun;
    if (!gun || e.ammo >= gun.mag) return;
    if (Inv.count(p.inv, gun.ammo) <= 0) { DD.say(G, 'No ' + ITEMS[gun.ammo].name.toLowerCase() + '.', 'warn'); return; }
    p.action = {
      type: 'reload', label: 'Reloading', t: 0, dur: gun.reload * (p.stress > 70 ? 1.3 : 1), cancel: false,
      done: function () {
        if (p.equip.hand !== e) return;
        var n = Inv.take(p.inv, gun.ammo, gun.mag - e.ammo);
        e.ammo += n;
        G.out.push({ type: 'sfx', name: 'reloadDone' });
      }
    };
    G.out.push({ type: 'sfx', name: 'reload' });
  }

  function push(G) {
    var p = G.player;
    if (p.stamina < 5) { return; }
    p.stamina = Math.max(0, p.stamina - 10);
    p.pushCd = 0.7;
    p.anim.push = 0.25;
    var found = DD.Zombies.query(G, p.x, p.y, 1.5);
    var any = false;
    for (var i = 0; i < found.length; i++) {
      var z = found[i], dx = z.x - p.x, dy = z.y - p.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 0.01;
      if (d > 1.35) continue;
      if (d > 0.5 && Math.abs(angleDiff(Math.atan2(dy, dx), p.aim)) > 1.15) continue;
      var res = C.Z[z.type].kb;
      z.kbx = dx / d * 7 * res; z.kby = dy / d * 7 * res;
      z.stun = Math.max(z.stun, 0.9 * Math.min(1, res + 0.2));
      z.windup = 0;
      DD.Zombies.provoke(G, z);
      any = true;
    }
    G.out.push({ type: 'sfx', name: any ? 'shove' : 'swing' });
  }

  // A zombie's attack landing on the player.
  function zombieHit(G, z) {
    var p = G.player;
    if (p.dead) return;
    if (p.driving) { DD.Vehicles.zombieHitsCar(G, z); return; }
    var def = C.Z[z.type];
    var protect = DD.Survival.protection(p);
    var dmg = def.dmg * G.rng.range(0.8, 1.2);
    var r = G.rng();
    var biteP = 0.07 * (1 - protect), scratchP = 0.26 * (1 - protect * 0.8);
    if (r < biteP) {
      DD.Survival.addWound(G, 'bite');
      DD.Survival.infect(G);
      DD.say(G, 'You have been bitten.', 'bad');
      dmg *= 1.3;
    } else if (r < biteP + scratchP) {
      DD.Survival.addWound(G, 'scratch');
      if (G.rng.chance(0.07)) DD.Survival.infect(G);
      DD.say(G, 'A zombie claws you. You are bleeding.', 'bad');
    }
    p.health -= dmg;
    p.pain = Math.min(100, p.pain + 8);
    p.stress = Math.min(100, p.stress + 10);
    p.anim.hurt = 0.35;
    if (p.action && p.action.cancel) p.action = null;
    if (p.asleep) DD.Survival.wake(G, 'You wake to teeth and hands.');
    G.out.push({ type: 'sfx', name: 'bite', x: z.x, y: z.y });
    G.out.push({ type: 'hurt' });
    G.out.push({ type: 'blood', x: p.x, y: p.y, n: 4 });
    if (p.health <= 0) DD.Survival.die(G, 'Eaten alive');
  }

  function update(G, input, dt) {
    var p = G.player;
    if (p.dead || p.asleep || p.driving) return;
    if (p.fireCd > 0) p.fireCd -= dt;
    if (p.pushCd > 0) p.pushCd -= dt;
    var locked = p.action && !p.action.cancel;
    if (input.push && p.pushCd <= 0 && !locked) push(G);
    if (input.reload && !locked) startReload(G);
    locked = p.action && !p.action.cancel;
    if (input.attack && !locked) {
      var e = p.equip.hand, d = e ? ITEMS[e.id] : null;
      if (d && d.gun) shoot(G, e, d.gun, input.aim, input.attackPressed);
      else startSwing(G, e, d && d.melee ? d.melee : FIST);
    }
    var a = p.action;
    if (a && a.type === 'swing' && !a.hit && a.t >= a.dur * 0.45) { a.hit = true; resolveSwing(G, a); }
  }

  DD.Combat = { FIST: FIST, update: update, zombieHit: zombieHit, push: push, startReload: startReload, angleDiff: angleDiff };
})(typeof window !== 'undefined' ? window : globalThis);
