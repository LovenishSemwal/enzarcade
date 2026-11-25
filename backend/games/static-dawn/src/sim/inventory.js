// Inventory rules: stacking, weight, equipping, using, dropping, moving
// items between the player and containers.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, Items = DD.Items, ITEMS = Items.ITEMS;

  function weight(list) {
    var w = 0;
    for (var i = 0; i < list.length; i++) w += ITEMS[list[i].id].w * list[i].n;
    return w;
  }
  function capacity(p) {
    return C.CARRY + (p.equip.bag ? ITEMS[p.equip.bag.id].bag : 0);
  }
  function overloaded(p) { return weight(p.inv) > capacity(p) + 1e-6; }

  function count(list, id) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) n += list[i].n;
    return n;
  }

  // Adds n of an item. `like` is an entry whose state (durability, charge) is kept.
  function add(list, id, n, like) {
    n = n || 1;
    var d = ITEMS[id], i, e;
    if (Items.stackable(id)) {
      for (i = 0; i < list.length && n > 0; i++) {
        e = list[i];
        if (e.id !== id || e.eq || e.n >= d.stack) continue;
        var room = Math.min(n, d.stack - e.n);
        e.n += room; n -= room;
      }
      while (n > 0) {
        var put = Math.min(n, d.stack);
        list.push({ id: id, n: put });
        n -= put;
      }
      return;
    }
    for (i = 0; i < n; i++) {
      e = Items.make(id, 1);
      if (like) {
        if (like.dur !== undefined) e.dur = like.dur;
        if (like.ammo !== undefined) e.ammo = like.ammo;
        if (like.uses !== undefined) e.uses = like.uses;
        if (like.charge !== undefined) e.charge = like.charge;
        if (like.bld !== undefined) e.bld = like.bld;
        if (like.car !== undefined) e.car = like.car;
      }
      list.push(e);
    }
  }

  // Removes up to n of an id (never an equipped entry). Returns how many went.
  function take(list, id, n) {
    var left = n;
    for (var i = list.length - 1; i >= 0 && left > 0; i--) {
      var e = list[i];
      if (e.id !== id || e.eq) continue;
      var k = Math.min(left, e.n);
      e.n -= k; left -= k;
      if (e.n <= 0) list.splice(i, 1);
    }
    return n - left;
  }

  function removeEntry(list, e, n) {
    e.n -= (n || e.n);
    if (e.n <= 0) {
      var i = list.indexOf(e);
      if (i >= 0) list.splice(i, 1);
    }
  }

  // spec is an item id, a tool name ('hammer', 'saw'), or a flag ('canOpen', 'cutter', 'chop', 'fire').
  function findTool(list, spec) {
    for (var i = 0; i < list.length; i++) {
      var d = ITEMS[list[i].id];
      if (list[i].id === spec || d.tool === spec || d[spec] === true) return list[i];
    }
    return null;
  }

  function unequipEntry(p, e) {
    for (var slot in p.equip) if (p.equip[slot] === e) p.equip[slot] = null;
    delete e.eq;
  }

  function slotOf(id) {
    var d = ITEMS[id];
    if (d.melee || d.gun) return 'hand';
    if (d.bag) return 'bag';
    if (d.wear) return d.wear.slot;
    return null;
  }

  function equip(G, e) {
    var p = G.player;
    var slot = slotOf(e.id);
    if (!slot) return false;
    if (e.n > 1) {                      // wear one from a stack
      e.n -= 1;
      e = { id: e.id, n: 1 };
      p.inv.push(e);
    }
    if (p.equip[slot]) unequipEntry(p, p.equip[slot]);
    p.equip[slot] = e;
    e.eq = true;
    if (p.action && (p.action.type === 'swing' || p.action.type === 'reload')) p.action = null;
    G.out.push({ type: 'sfx', name: 'equip' });
    return true;
  }

  function unequip(G, e) {
    unequipEntry(G.player, e);
    G.out.push({ type: 'sfx', name: 'equip' });
  }

  function nearFire(G) {
    var w = G.world, p = G.player;
    var px = Math.floor(p.x), py = Math.floor(p.y);
    for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) {
      var x = px + dx, y = py + dy;
      if (!DD.World.inb(w, x, y)) continue;
      var i = y * w.size + x;
      if (w.obj[i] === DD.T.O.CAMPFIRE && w.meta[i] && w.meta[i].fuel > 0) return true;
    }
    return false;
  }

  function eat(G, e) {
    var p = G.player, d = ITEMS[e.id], f = d.food;
    var warm = (e.id === 'beans' || e.id === 'veg' || e.id === 'packaged') && nearFire(G);
    var hunger = f.hunger * (warm ? 1.3 : 1);
    p.hunger = Math.max(0, p.hunger - hunger);
    p.thirst = Math.max(0, Math.min(100, p.thirst - f.thirst));
    if (f.sick) {
      p.health = Math.max(1, p.health - f.sick);
      p.stress = Math.min(100, p.stress + 12);
      DD.say(G, 'That was a mistake. You feel sick.', 'bad');
    } else if (warm) {
      p.stress = Math.max(0, p.stress - 8);
      DD.say(G, 'A warm meal. That helps.', 'good');
    } else {
      p.stress = Math.max(0, p.stress - 2);
    }
    removeEntry(p.inv, e, 1);
    G.out.push({ type: 'ate', id: e.id });
  }

  function treat(G, e) {
    var p = G.player, kind = ITEMS[e.id].med, i, wd;
    if (kind === 'bandage' || kind === 'cleanbandage') {
      var target = null;
      for (i = 0; i < p.wounds.length; i++) {
        wd = p.wounds[i];
        if (!wd.bandaged && (wd.bleed > 0 || !target)) { target = wd; if (wd.bleed > 0) break; }
      }
      if (!target) return;
      target.bandaged = true; target.bleed = 0;
      if (kind === 'cleanbandage') { target.clean = true; target.septic = false; }
      removeEntry(p.inv, e, 1);
      DD.say(G, 'Wound dressed.', 'good');
    } else if (kind === 'antiseptic') {
      for (i = 0; i < p.wounds.length; i++) { p.wounds[i].clean = true; p.wounds[i].septic = false; }
      p.sepsis = 0;
      e.uses -= 1;
      if (e.uses <= 0) removeEntry(p.inv, e, 1);
      DD.say(G, 'Wounds cleaned.', 'good');
    } else if (kind === 'painkillers') {
      p.painkiller = 240;
      removeEntry(p.inv, e, 1);
      DD.say(G, 'The pain starts to fade.', 'good');
    } else if (kind === 'firstaid') {
      for (i = 0; i < p.wounds.length; i++) {
        wd = p.wounds[i]; wd.bandaged = true; wd.bleed = 0; wd.clean = true; wd.septic = false;
      }
      p.sepsis = 0;
      p.health = Math.min(100, p.health + 35);
      removeEntry(p.inv, e, 1);
      DD.say(G, 'Patched up.', 'good');
    } else if (kind === 'medsupplies') {
      p.health = Math.min(100, p.health + 12);
      p.pain = Math.max(0, p.pain - 30);
      removeEntry(p.inv, e, 1);
      DD.say(G, 'That takes some of the hurt away.', 'good');
    }
  }

  // What "Use" does for this entry right now: null, or { label, why (if blocked) }.
  function useInfo(G, e) {
    var p = G.player, d = ITEMS[e.id];
    if (d.food) {
      if (d.opener && !findTool(p.inv, 'canOpen')) return { label: 'Eat', why: 'Needs a can opener or knife' };
      return { label: d.food.thirst > d.food.hunger ? 'Drink' : 'Eat' };
    }
    if (d.med) {
      if (d.med === 'bandage' || d.med === 'cleanbandage') {
        var open = false;
        for (var i = 0; i < p.wounds.length; i++) if (!p.wounds[i].bandaged) open = true;
        if (!open) return { label: 'Apply', why: 'No open wounds' };
      }
      return { label: d.med === 'painkillers' ? 'Take' : 'Apply' };
    }
    if (e.id === 'batteries') {
      if (!findTool(p.inv, 'flashlight')) return { label: 'Use', why: 'No flashlight' };
      return { label: 'Recharge flashlight' };
    }
    if (d.place) return { label: 'Place' };
    if (d.lure) return { label: 'Throw' };
    return null;
  }

  function use(G, e) {
    var p = G.player, d = ITEMS[e.id];
    var info = useInfo(G, e);
    if (!info) return false;
    if (info.why) { DD.say(G, info.why + '.', 'warn'); return false; }
    if (p.action && !p.action.cancel) return false;
    if (d.food) {
      DD.Player.startAction(G, { type: 'use', label: info.label === 'Drink' ? 'Drinking' : 'Eating', dur: 2.2,
        cancel: true, sfx: 'eat', done: function () { if (p.inv.indexOf(e) >= 0) eat(G, e); } });
      return true;
    }
    if (d.med) {
      DD.Player.startAction(G, { type: 'use', label: 'Treating', dur: d.med === 'painkillers' ? 1 : 3,
        cancel: true, sfx: 'cloth', done: function () { if (p.inv.indexOf(e) >= 0) treat(G, e); } });
      return true;
    }
    if (e.id === 'batteries') {
      findTool(p.inv, 'flashlight').charge = 100;
      removeEntry(p.inv, e, 1);
      DD.say(G, 'Flashlight recharged.', 'good');
      return true;
    }
    if (d.place) return DD.Building.place(G, e);
    if (d.lure) return DD.Building.throwLure(G, e);
    return false;
  }

  function drop(G, e, n) {
    var p = G.player;
    n = Math.min(n || e.n, e.n);
    if (e.eq) unequipEntry(p, e);
    var copy = {};
    for (var k in e) copy[k] = e[k];
    copy.n = n;
    G.world.groundItems.push({ x: p.x + (G.rng() - 0.5) * 0.5, y: p.y + (G.rng() - 0.5) * 0.5, e: copy });
    removeEntry(p.inv, e, n);
    G.out.push({ type: 'sfx', name: 'drop' });
  }

  function canCarry(p, id, n) {
    return weight(p.inv) + ITEMS[id].w * n <= capacity(p) * 1.5 + 1e-6;
  }

  function pickup(G, gi) {
    var p = G.player;
    if (!canCarry(p, gi.e.id, gi.e.n)) { DD.say(G, 'Too heavy to carry.', 'warn'); return false; }
    add(p.inv, gi.e.id, gi.e.n, gi.e);
    G.out.push({ type: 'took', id: gi.e.id });
    var i = G.world.groundItems.indexOf(gi);
    if (i >= 0) G.world.groundItems.splice(i, 1);
    G.out.push({ type: 'sfx', name: 'pickup' });
    return true;
  }

  // Moves n of an entry between two lists. toPlayer says which way.
  function transfer(G, from, to, e, n, toPlayer) {
    var p = G.player;
    n = Math.min(n || e.n, e.n);
    if (toPlayer) {
      while (n > 0 && !canCarry(p, e.id, n)) n--;
      if (n <= 0) { DD.say(G, 'Too heavy to carry.', 'warn'); return 0; }
    } else if (e.eq) {
      unequipEntry(p, e);
    }
    add(to, e.id, n, e);
    removeEntry(from, e, n);
    if (toPlayer) G.out.push({ type: 'took', id: e.id });
    G.out.push({ type: 'sfx', name: 'pickup' });
    return n;
  }

  DD.Inv = {
    weight: weight, capacity: capacity, overloaded: overloaded, count: count, add: add, take: take,
    removeEntry: removeEntry, findTool: findTool, slotOf: slotOf, equip: equip, unequip: unequip,
    useInfo: useInfo, use: use, drop: drop, pickup: pickup, transfer: transfer, canCarry: canCarry,
    nearFire: nearFire
  };
})(typeof window !== 'undefined' ? window : globalThis);
