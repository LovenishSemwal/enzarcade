// Interacting with the world: doors, windows, containers, barricades,
// dismantling furniture, and placing things the player has built.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, T = DD.T, O = T.O, OBJ = T.OBJ, World = DD.World, Inv = DD.Inv, Noise = DD.Noise;

  function interactable(o) {
    return o === O.DOOR || o === O.WINDOW || o === O.BED || o === O.SOFA || o === O.CAMPFIRE || o === O.PUMP || o === O.STAIRS ||
      (o !== 0 && (OBJ[o].container || OBJ[o].planks > 0));
  }

  // What the player would act on right now: a ground item, a tile, or null.
  function target(G) {
    var w = G.world, p = G.player, N = w.size;
    var best = null, bestScore = 1e9;
    if (p.driving) { var dc = DD.Vehicles.byId(G, p.driving); return dc ? { kind: 'drive', car: dc } : null; }
    var car = DD.Vehicles && !p.lv ? DD.Vehicles.near(G, p.x, p.y, 1.9) : null;
    if (car) { best = { kind: 'car', car: car }; bestScore = Math.hypot(car.x - p.x, car.y - p.y) - 0.6; }
    var px = Math.floor(p.x), py = Math.floor(p.y);
    var cx = Math.floor(p.aimX), cy = Math.floor(p.aimY);
    for (var ty = py - 2; ty <= py + 2; ty++) {
      for (var tx = px - 2; tx <= px + 2; tx++) {
        if (!World.inb(w, tx, ty)) continue;
        var i = ty * N + tx, o = w.obj[i];
        if (!interactable(o)) continue;
        var dx = tx + 0.5 - p.x, dy = ty + 0.5 - p.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d > C.REACH + 0.1) continue;
        var da = Math.abs(angleDiff(Math.atan2(dy, dx), p.aim));
        var score = d + da * 0.45 - (tx === cx && ty === cy && !G.touch ? 2 : 0);
        // things you can only shove or saw up are rarely what you meant
        if (!OBJ[o].container && o !== O.DOOR && o !== O.WINDOW && o !== O.BED && o !== O.SOFA && o !== O.CAMPFIRE && o !== O.PUMP && o !== O.STAIRS) score += 1.6;
        if (score < bestScore) { bestScore = score; best = { kind: 'tile', i: i, x: tx, y: ty, o: o, m: World.metaAt(w, i) }; }
      }
    }
    var items = w.groundItems;
    for (var k = 0; k < items.length; k++) {
      var gx = items[k].x - p.x, gy = items[k].y - p.y;
      var gd = Math.sqrt(gx * gx + gy * gy);
      if (gd > 1.4) continue;
      var gs = gd - 0.4;
      if (gs < bestScore) { bestScore = gs; best = { kind: 'item', gi: items[k] }; }
    }
    return best;
  }

  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function inside(G, t) {
    var w = G.world, p = G.player;
    var b = w.bld[t.i];
    return b !== 0 && World.buildingAt(w, p.x, p.y) === b;
  }

  function occupied(G, tx, ty) {
    var p = G.player, zs = G.zombies;
    if (Math.floor(p.x) === tx && Math.floor(p.y) === ty) return true;
    for (var i = 0; i < zs.length; i++) if (Math.floor(zs[i].x) === tx && Math.floor(zs[i].y) === ty) return true;
    return false;
  }

  function sfx(G, name, t) { G.out.push({ type: 'sfx', name: name, x: t.x + 0.5, y: t.y + 0.5 }); }

  // ---------- doors and windows ----------

  function hasKey(G, t) {
    var inv = G.player.inv, b = G.world.bld[t.i];
    for (var k = 0; k < inv.length; k++) if (inv[k].id === 'keys' && inv[k].bld === b) return true;
    return false;
  }

  function toggleDoor(G, t) {
    var m = t.m;
    if (m.broken) { DD.say(G, 'The door is smashed off its hinges.', 'info'); return; }
    if (m.bar > 0) { DD.say(G, 'It is barricaded.', 'warn'); return; }
    if (!m.open && m.locked) {
      if (inside(G, t)) { m.locked = false; }
      else if (hasKey(G, t)) { m.locked = false; DD.say(G, 'You unlock it with the keys.', 'good'); sfx(G, 'locked', t); }
      else { DD.say(G, 'Locked.', 'warn'); sfx(G, 'locked', t); Noise.emit(G, t.x + 0.5, t.y + 0.5, 2, 'door'); return; }
    }
    if (m.open && occupied(G, t.x, t.y)) { DD.say(G, 'Something is in the doorway.', 'warn'); return; }
    m.open = !m.open; m.dirty = true;
    sfx(G, m.open ? 'doorOpen' : 'doorClose', t);
    Noise.emit(G, t.x + 0.5, t.y + 0.5, C.NOISE.door * (G.player.gait === 'sneak' ? 0.5 : 1), 'door');
  }

  function toggleLock(G, t) {
    var m = t.m;
    if (!inside(G, t) && !hasKey(G, t)) { DD.say(G, 'You can only lock it from inside, or with its keys.', 'warn'); return; }
    if (m.broken) return;
    if (m.open) { if (occupied(G, t.x, t.y)) return; m.open = false; }
    m.locked = !m.locked; m.dirty = true;
    sfx(G, 'locked', t);
    DD.say(G, m.locked ? 'Door locked.' : 'Door unlocked.', 'info');
  }

  function toggleWindow(G, t) {
    var m = t.m;
    if (m.broken) return;
    if (m.bar > 0) { DD.say(G, 'It is barricaded.', 'warn'); return; }
    if (!m.open && !inside(G, t)) { DD.say(G, 'It will not open from outside. Smash it, or find a door.', 'warn'); return; }
    m.open = !m.open; m.dirty = true;
    sfx(G, m.open ? 'doorOpen' : 'doorClose', t);
    Noise.emit(G, t.x + 0.5, t.y + 0.5, 3, 'door');
  }

  function breakWindow(G, i, quiet) {
    var w = G.world, m = w.meta[i];
    if (!m || m.broken) return;
    var x = i % w.size, y = (i - x) / w.size;
    m.broken = true; m.open = false; m.hp = 0; m.dirty = true;
    G.out.push({ type: 'sfx', name: 'glass', x: x + 0.5, y: y + 0.5 });
    G.out.push({ type: 'debris', x: x + 0.5, y: y + 0.5 });
    if (!quiet) Noise.emit(G, x + 0.5, y + 0.5, C.NOISE.smash, 'smash');
  }

  function smashWindow(G, t) {
    var p = G.player;
    if (t.m.broken) return;
    if (t.m.bar > 0) { DD.say(G, 'It is barricaded.', 'warn'); return; }
    if (!p.equip.hand && !p.equip.hands && G.rng.chance(0.5)) {
      DD.Survival.addWound(G, 'cut');
      DD.say(G, 'You cut your hand on the glass.', 'bad');
    }
    p.anim.swing = 0.25;
    breakWindow(G, t.i);
  }

  function climb(G, t) {
    var w = G.world, p = G.player, m = t.m;
    if (!World.windowPassable(m)) return;
    var alongX = w.variant[t.i] === 0;         // wall runs along x, so you cross in y
    var sx = 0, sy = 0;
    if (alongX) sy = p.y > t.y + 0.5 ? -1 : 1; else sx = p.x > t.x + 0.5 ? -1 : 1;
    var tx = t.x + sx, ty = t.y + sy;
    if (World.solid(w, tx, ty)) { DD.say(G, 'Something blocks the other side.', 'warn'); return; }
    var broken = m.broken;
    DD.Player.startAction(G, {
      type: 'climb', label: 'Climbing through', dur: C.CLIMB_TIME, cancel: false,
      fx: p.x, fy: p.y, tx: tx + 0.5, ty: ty + 0.5,
      done: function () {
        p.x = tx + 0.5; p.y = ty + 0.5;
        if (broken && !p.equip.hands && G.rng.chance(0.35 * (1 - DD.Survival.protection(p)))) {
          DD.Survival.addWound(G, 'cut');
          DD.say(G, 'Broken glass opens your arm.', 'bad');
        }
      }
    });
    Noise.emit(G, t.x + 0.5, t.y + 0.5, 3, 'door');
  }

  // ---------- barricades ----------

  function barricadeNeeds(G) {
    var inv = G.player.inv;
    var miss = [];
    if (!Inv.findTool(inv, 'hammer')) miss.push('a hammer');
    if (Inv.count(inv, 'boards') >= 1) return miss;
    if (Inv.count(inv, 'plank') < 1) miss.push('a plank (or barricade boards)');
    if (Inv.count(inv, 'nails') < 2) miss.push('2 nails');
    return miss;
  }

  function barricade(G, t) {
    var p = G.player, m = t.m;
    var miss = barricadeNeeds(G);
    if (miss.length) { DD.say(G, 'You need ' + miss.join(', ') + '.', 'warn'); return false; }
    if (m.bar >= C.BAR_MAX) { DD.say(G, 'No room for more planks.', 'warn'); return false; }
    if (t.o === O.DOOR && m.open && !m.broken) {
      if (occupied(G, t.x, t.y)) { DD.say(G, 'Something is in the doorway.', 'warn'); return false; }
      m.open = false;
    }
    if (t.o === O.WINDOW && m.open) m.open = false;
    var boards = Inv.count(p.inv, 'boards') > 0;
    DD.Player.startAction(G, {
      type: 'work', label: 'Barricading', dur: boards ? 1.1 : 2.5, cancel: true, sfx: 'hammer',
      done: function () {
        if (barricadeNeeds(G).length || m.bar >= C.BAR_MAX) return;
        if (Inv.count(p.inv, 'boards') > 0) Inv.take(p.inv, 'boards', 1);
        else { Inv.take(p.inv, 'plank', 1); Inv.take(p.inv, 'nails', 2); }
        m.bar += 1; m.barHp = Math.min(C.BAR_MAX * C.BAR_HP, m.barHp + C.BAR_HP); m.dirty = true;
        Noise.emit(G, t.x + 0.5, t.y + 0.5, C.NOISE.hammer, 'hammer');
        sfx(G, 'plank', t);
      }
    });
    return true;
  }

  function unbarricade(G, t) {
    var p = G.player, m = t.m;
    if (m.bar <= 0) return;
    if (!Inv.findTool(p.inv, 'hammer') && !Inv.findTool(p.inv, 'crowbar')) {
      DD.say(G, 'You need a hammer or crowbar to pull planks off.', 'warn'); return;
    }
    DD.Player.startAction(G, {
      type: 'work', label: 'Removing plank', dur: 2, cancel: true, sfx: 'hammer',
      done: function () {
        if (m.bar <= 0) return;
        m.bar -= 1; m.barHp = Math.min(m.barHp, m.bar * C.BAR_HP); m.dirty = true;
        giveOrDrop(G, 'plank', 1);
        Noise.emit(G, t.x + 0.5, t.y + 0.5, C.NOISE.hammer, 'hammer');
      }
    });
  }

  // Damage from a zombie (or anything) to a door, window or barricade.
  // Returns true once the tile can be passed.
  function damage(G, i, dmg) {
    var w = G.world, m = w.meta[i], o = w.obj[i];
    if (OBJ[o] && OBJ[o].move) return damageFurniture(G, i, dmg);
    if (!m) return true;
    var x = i % w.size, y = (i - x) / w.size;
    var here = { x: x, y: y };
    m.dirty = true;
    if (m.bar > 0) {
      m.barHp -= dmg;
      var bar = Math.max(0, Math.ceil(m.barHp / C.BAR_HP));
      if (bar < m.bar) {
        m.bar = bar;
        sfx(G, 'plankBreak', here);
        G.out.push({ type: 'debris', x: x + 0.5, y: y + 0.5 });
        if (bar === 0) G.out.push({ type: 'barricadeDown', x: x + 0.5, y: y + 0.5 });
      } else sfx(G, 'bang', here);
      Noise.emit(G, x + 0.5, y + 0.5, C.NOISE.bang, 'bang');
      return false;
    }
    if (o === O.DOOR) {
      if (m.open || m.broken) return true;
      m.hp -= dmg;
      Noise.emit(G, x + 0.5, y + 0.5, C.NOISE.bang, 'bang');
      if (m.hp <= 0) {
        m.broken = true; m.open = false; m.locked = false;
        sfx(G, 'doorBreak', here);
        G.out.push({ type: 'debris', x: x + 0.5, y: y + 0.5 });
        Noise.emit(G, x + 0.5, y + 0.5, C.NOISE.smash, 'smash');
        return true;
      }
      sfx(G, 'bang', here);
      return false;
    }
    if (o === O.WINDOW) {
      if (m.open || m.broken) return true;
      m.hp -= dmg;
      if (m.hp <= 0) { breakWindow(G, i); return true; }
      sfx(G, 'bang', here);
      Noise.emit(G, x + 0.5, y + 0.5, C.NOISE.bang, 'bang');
      return false;
    }
    return true;
  }

  // ---------- furniture: pushed around, and smashed by zombies ----------

  function damageFurniture(G, i, dmg) {
    var w = G.world, o = w.obj[i], x = i % w.size, y = (i - x) / w.size;
    if (!w.fhp) w.fhp = {};
    var hp = (w.fhp[i] === undefined ? OBJ[o].hp : w.fhp[i]) - dmg;
    w.fhp[i] = hp;
    Noise.emit(G, x + 0.5, y + 0.5, C.NOISE.bang, 'bang');
    if (hp > 0) { sfx(G, 'bang', { x: x, y: y }); return false; }
    var m = w.meta[i];
    if (m && m.items) for (var k = 0; k < m.items.length; k++) w.groundItems.push({ x: x + 0.5, y: y + 0.5, e: m.items[k] });
    if (OBJ[o].planks) w.groundItems.push({ x: x + 0.5, y: y + 0.5, e: { id: 'plank', n: 1 } });
    removeObject(w, i);
    delete w.fhp[i];
    sfx(G, 'break', { x: x, y: y });
    G.out.push({ type: 'debris', x: x + 0.5, y: y + 0.5 });
    return true;
  }

  function cardinal(G, t) {
    var p = G.player, dx = t.x + 0.5 - p.x, dy = t.y + 0.5 - p.y;
    return Math.abs(dx) > Math.abs(dy) ? { x: dx > 0 ? 1 : -1, y: 0 } : { x: 0, y: dy > 0 ? 1 : -1 };
  }

  function moveObject(G, from, to) {
    var w = G.world;
    if (w.meta[from] && w.meta[from].t === 'con') DD.Loot.open(G, from);   // roll contents where they were
    var o = w.obj[from], v = w.variant[from], m = w.meta[from], hp = w.fhp ? w.fhp[from] : undefined;
    if (G.lootIdx === from) G.lootIdx = to;
    removeObject(w, from);
    w.obj[to] = o; w.variant[to] = v;
    if (m) w.meta[to] = m;
    if (hp !== undefined) { w.fhp[to] = hp; delete w.fhp[from]; }
    w.placed.push(to);
  }

  // dir: +1 push away, -1 pull toward you (you step back)
  function shove(G, t, dir) {
    var w = G.world, p = G.player, N = w.size;
    var c = cardinal(G, t);
    var dest, back = null;
    if (dir > 0) dest = { x: t.x + c.x, y: t.y + c.y };
    else {
      dest = { x: t.x - c.x, y: t.y - c.y };
      back = { x: dest.x - c.x, y: dest.y - c.y };
      if (!World.inb(w, back.x, back.y) || w.obj[back.y * N + back.x] !== 0 || occupiedZ(G, back.x, back.y)) { DD.say(G, 'No room behind you to pull it.', 'warn'); return; }
    }
    if (!World.inb(w, dest.x, dest.y) || w.obj[dest.y * N + dest.x] !== 0) { DD.say(G, 'It will not go that way.', 'warn'); return; }
    if (dir > 0 && occupied(G, dest.x, dest.y)) { DD.say(G, 'Something is in the way.', 'warn'); return; }
    if (p.stamina < 15) { DD.say(G, 'You are too winded to shift it.', 'warn'); return; }
    var heavy = t.o === O.FRIDGE || t.o === O.WARDROBE || t.o === O.LOCKER || t.o === O.SHELF;
    DD.Player.startAction(G, {
      type: 'work', label: dir > 0 ? 'Pushing' : 'Pulling', dur: heavy ? 2.2 : 1.4, cancel: true, sfx: 'drag',
      done: function () {
        if (w.obj[t.i] !== t.o || w.obj[dest.y * N + dest.x] !== 0) return;
        if (dir > 0 && occupied(G, dest.x, dest.y)) return;
        if (dir < 0) { p.x = back.x + 0.5; p.y = back.y + 0.5; }
        moveObject(G, t.i, dest.y * N + dest.x);
        p.stamina = Math.max(0, p.stamina - (heavy ? 22 : 14));
        Noise.emit(G, dest.x + 0.5, dest.y + 0.5, 6, 'drag');
      }
    });
  }
  function occupiedZ(G, tx, ty) {
    var zs = G.zombies;
    for (var i = 0; i < zs.length; i++) if (Math.floor(zs[i].x) === tx && Math.floor(zs[i].y) === ty) return true;
    return false;
  }

  // ---------- furniture, containers, placing ----------

  function giveOrDrop(G, id, n) {
    var p = G.player;
    if (Inv.canCarry(p, id, n)) Inv.add(p.inv, id, n);
    else G.world.groundItems.push({ x: p.x, y: p.y, e: { id: id, n: n } });
  }

  function dismantle(G, t) {
    var w = G.world, p = G.player;
    var def = OBJ[t.o];
    if (!def.planks) return;
    if (!Inv.findTool(p.inv, 'saw') && !Inv.findTool(p.inv, 'chop')) {
      DD.say(G, 'You need a saw or an axe to break that down.', 'warn'); return;
    }
    DD.Player.startAction(G, {
      type: 'work', label: 'Dismantling', dur: 4, cancel: true, sfx: 'saw',
      done: function () {
        if (w.obj[t.i] !== t.o) return;
        var m = w.meta[t.i];
        if (m && m.items) {
          for (var k = 0; k < m.items.length; k++) w.groundItems.push({ x: t.x + 0.5, y: t.y + 0.5, e: m.items[k] });
        }
        removeObject(w, t.i);
        giveOrDrop(G, 'plank', def.planks);
        if (G.rng.chance(0.6)) giveOrDrop(G, 'nails', G.rng.int(1, 4));
        Noise.emit(G, t.x + 0.5, t.y + 0.5, C.NOISE.hammer, 'hammer');
        DD.say(G, 'You salvage ' + def.planks + ' plank' + (def.planks > 1 ? 's' : '') + '.', 'good');
      }
    });
  }

  function removeObject(w, i) {
    w.obj[i] = 0; w.variant[i] = 0; delete w.meta[i];
    for (var k = 0; k < w.placed.length; k++) if (w.placed[k] === i) { w.placed.splice(k, 1); return; }
    w.removed.push(i);
  }

  function frontTile(G) {
    var p = G.player;
    var tx = Math.floor(p.x + Math.cos(p.aim) * 1.0), ty = Math.floor(p.y + Math.sin(p.aim) * 1.0);
    if (tx === Math.floor(p.x) && ty === Math.floor(p.y)) {
      tx = Math.floor(p.x + Math.cos(p.aim) * 1.5); ty = Math.floor(p.y + Math.sin(p.aim) * 1.5);
    }
    return { x: tx, y: ty };
  }

  function place(G, e) {
    var w = G.world, p = G.player, d = DD.Items.ITEMS[e.id];
    var f = frontTile(G);
    if (!World.inb(w, f.x, f.y) || w.obj[f.y * w.size + f.x] !== 0 || occupied(G, f.x, f.y)) {
      DD.say(G, 'No room to place that there.', 'warn'); return false;
    }
    var i = f.y * w.size + f.x;
    if (d.place === O.CAMPFIRE) {
      var fire = Inv.findTool(p.inv, 'fire');
      if (!fire) { DD.say(G, 'You need matches or a lighter.', 'warn'); return false; }
      fire.uses -= 1;
      if (fire.uses <= 0) Inv.removeEntry(p.inv, fire, 1);
      w.obj[i] = O.CAMPFIRE; w.meta[i] = { t: 'fire', fuel: 180 };
      DD.say(G, 'The fire catches.', 'good');
    } else {
      w.obj[i] = O.CRATE; w.variant[i] = 1; w.meta[i] = { t: 'con', kind: 'empty', items: [] };
    }
    w.placed.push(i);
    Inv.removeEntry(p.inv, e, 1);
    G.out.push({ type: 'sfx', name: 'plank', x: f.x + 0.5, y: f.y + 0.5 });
    return true;
  }

  function throwLure(G, e) {
    var w = G.world, p = G.player;
    var dx = p.aimX - p.x, dy = p.aimY - p.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    var reach = Math.min(8, d), x = p.x, y = p.y;
    for (var s = 0.25; s <= reach; s += 0.25) {
      var nx = p.x + dx / d * s, ny = p.y + dy / d * s;
      if (World.solid(w, Math.floor(nx), Math.floor(ny))) break;
      x = nx; y = ny;
    }
    G.lures.push({ x: x, y: y, t: 22, tick: 0 });
    Inv.removeEntry(p.inv, e, 1);
    p.anim.push = 0.25;
    G.out.push({ type: 'sfx', name: 'throw' });
    return true;
  }

  function fuelFire(G, t) {
    var p = G.player, m = t.m;
    if (Inv.take(p.inv, 'plank', 1) < 1) { DD.say(G, 'You need a plank to feed it.', 'warn'); return; }
    if (m.fuel <= 0) {
      var fire = Inv.findTool(p.inv, 'fire');
      if (!fire) { Inv.add(p.inv, 'plank', 1); DD.say(G, 'You need matches or a lighter to relight it.', 'warn'); return; }
      fire.uses -= 1;
      if (fire.uses <= 0) Inv.removeEntry(p.inv, fire, 1);
    }
    m.fuel = Math.min(480, m.fuel + 120);
    DD.say(G, 'You feed the fire.', 'info');
  }

  function search(G, t) {
    var w = G.world;
    var i = World.metaIndex(w, t.i);
    var m = w.meta[i];
    var first = !m.items;
    DD.Player.startAction(G, {
      type: 'search', label: 'Searching', dur: first ? 1.1 : 0.35, cancel: true, sfx: 'rummage',
      done: function () {
        DD.Loot.open(G, i);
        G.lootIdx = i;
        G.out.push({ type: 'openLoot', i: i });
      }
    });
    Noise.emit(G, t.x + 0.5, t.y + 0.5, C.NOISE.search, 'search');
  }

  var CAR_NAMES = ['red', 'blue', 'beige', 'green'];
  function carInfo(car) {
    return CAR_NAMES[car.col] + ' car, fuel ' + Math.round(car.fuel) + '%';
  }

  // ---------- what E and Q offer ----------

  function actions(G, t) {
    var out = [], m = t.m, o = t.o;
    if (!t) return out;
    if (t.kind === 'drive') {
      out.push({ id: 'exit', label: 'Get out' });
      if (DD.Vehicles.nearPump(G, t.car.x, t.car.y) && t.car.fuel < 100) out.push({ id: 'refuel', label: 'Refuel at the pump' });
      return out;
    }
    if (t.kind === 'car') {
      out.push({ id: 'enter', label: 'Get in (' + carInfo(t.car) + ')' });
      out.push({ id: 'trunk', label: 'Open the boot' });
      var can = Inv.findTool(G.player.inv, 'gascan');
      if (can && can.uses > 0 && t.car.fuel < 100) out.push({ id: 'pourcan', label: 'Pour in fuel from the can' });
      return out;
    }
    if (t.kind === 'item') {
      out.push({ id: 'pickup', label: 'Pick up ' + DD.Items.ITEMS[t.gi.e.id].name + (t.gi.e.n > 1 ? ' x' + t.gi.e.n : '') });
      return out;
    }
    if (o === O.CAR && !(G.world.variant[World.metaIndex(G.world, t.i)] & 16)) {
      out.push({ id: 'enter', label: 'Get in' });
    }
    if (o === O.PUMP) {
      var gc = Inv.findTool(G.player.inv, 'gascan');
      out.push({ id: 'fillcan', label: gc ? 'Fill your gas can' : 'Fuel pump (you need a gas can)' });
      return out;
    }
    if (o === O.STAIRS) { out.push({ id: 'stairs', label: G.player.lv ? 'Go downstairs' : 'Go upstairs' }); return out; }
    if (o === O.DOOR) {
      if (!m.broken) {
        if (m.bar === 0) out.push({ id: 'door', label: m.open ? 'Close door' : 'Open door' });
        if (m.bar === 0) out.push({ id: 'lock', label: m.locked ? 'Unlock door' : 'Lock door' });
      }
      out.push({ id: 'barricade', label: m.bar ? 'Add plank (' + m.bar + '/' + C.BAR_MAX + ')' : 'Barricade door' });
      if (m.bar > 0) out.push({ id: 'unbarricade', label: 'Remove a plank' });
    } else if (o === O.WINDOW) {
      if (World.windowPassable(m)) out.push({ id: 'climb', label: 'Climb through' });
      if (!m.broken && m.bar === 0) out.push({ id: 'window', label: m.open ? 'Close window' : 'Open window' });
      if (!m.broken && m.bar === 0) out.push({ id: 'smash', label: 'Smash window' });
      out.push({ id: 'barricade', label: m.bar ? 'Add plank (' + m.bar + '/' + C.BAR_MAX + ')' : 'Barricade window' });
      if (m.bar > 0) out.push({ id: 'unbarricade', label: 'Remove a plank' });
    } else if (o === O.CAMPFIRE) {
      out.push({ id: 'fuel', label: m.fuel > 0 ? 'Add a plank' : 'Relight with a plank' });
      out.push({ id: 'removefire', label: 'Clear the fire away' });
    } else {
      if (OBJ[o].container) out.push({ id: 'search', label: 'Search ' + OBJ[o].name.toLowerCase() });
      if (o === O.BED || o === O.SOFA) out.push({ id: 'sleep', label: 'Sleep' });
      if (OBJ[o].move) { out.push({ id: 'push', label: 'Push ' + OBJ[o].name.toLowerCase() }); out.push({ id: 'pull', label: 'Pull ' + OBJ[o].name.toLowerCase() }); }
      if (OBJ[o].planks) out.push({ id: 'dismantle', label: 'Dismantle for planks' });
    }
    return out;
  }

  function act(G, t, id) {
    if (!t) return;
    var p = G.player;
    if (p.action && !p.action.cancel) return;
    if (id === 'pickup') { Inv.pickup(G, t.gi); return; }
    if (id === 'exit') { DD.Vehicles.exit(G); return; }
    if (id === 'refuel') { DD.Vehicles.refuelAtPump(G, t.car); return; }
    if (id === 'pourcan') { DD.Vehicles.pourCan(G, t.car); return; }
    if (id === 'fillcan') { if (Inv.findTool(p.inv, 'gascan')) DD.Vehicles.fillCan(G); else DD.say(G, 'You need a gas can.', 'warn'); return; }
    if (id === 'stairs') { if (DD.Floors) DD.Floors.climb(G, t); return; }
    if (id === 'trunk') { G.lootCar = t.car.id; G.lootIdx = -1; DD.Player.startAction(G, { type: 'search', label: 'Searching', dur: 0.6, cancel: true, sfx: 'rummage', done: function () { G.out.push({ type: 'openLoot', car: t.car.id }); } }); return; }
    if (id === 'enter') {
      var car = t.kind === 'car' ? t.car : DD.Vehicles.unpark(G, World.metaIndex(G.world, t.i));
      if (car) DD.Vehicles.enter(G, car);
      return;
    }
    if (id === 'door') toggleDoor(G, t);
    else if (id === 'lock') toggleLock(G, t);
    else if (id === 'window') toggleWindow(G, t);
    else if (id === 'climb') climb(G, t);
    else if (id === 'smash') smashWindow(G, t);
    else if (id === 'barricade') barricade(G, t);
    else if (id === 'unbarricade') unbarricade(G, t);
    else if (id === 'search') search(G, t);
    else if (id === 'sleep') DD.Survival.trySleep(G);
    else if (id === 'dismantle') dismantle(G, t);
    else if (id === 'fuel') fuelFire(G, t);
    else if (id === 'removefire') removeObject(G.world, t.i);
    else if (id === 'push') shove(G, t, 1);
    else if (id === 'pull') shove(G, t, -1);
  }

  // The single most useful action for this target, for the E key.
  function primary(G, t) {
    var list = actions(G, t);
    return list.length ? list[0] : null;
  }

  function update(G, dtMin, dt) {
    var w = G.world, i;
    for (i = 0; i < w.placed.length; i++) {
      var m = w.meta[w.placed[i]];
      if (m && m.t === 'fire' && m.fuel > 0) {
        m.fuel = Math.max(0, m.fuel - dtMin * (G.weather.rain > 0.5 && !w.bld[w.placed[i]] ? 3 : 1));
      }
    }
    for (i = G.lures.length - 1; i >= 0; i--) {
      var l = G.lures[i];
      l.t -= dt; l.tick -= dt;
      if (l.tick <= 0) {
        l.tick = 1.6;
        Noise.emit(G, l.x, l.y, C.NOISE.lure, 'lure');
        G.out.push({ type: 'sfx', name: 'lure', x: l.x, y: l.y });
      }
      if (l.t <= 0) G.lures.splice(i, 1);
    }
  }

  DD.Building = {
    target: target, actions: actions, act: act, primary: primary, damage: damage, breakWindow: breakWindow,
    place: place, throwLure: throwLure, update: update, barricadeNeeds: barricadeNeeds,
    removeObject: removeObject, angleDiff: angleDiff, occupied: occupied, moveObject: moveObject, hasKey: hasKey
  };
})(typeof window !== 'undefined' ? window : globalThis);
