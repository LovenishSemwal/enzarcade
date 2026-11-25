// Survival needs. Everything here runs in game minutes, so sleeping
// (which speeds the clock up) uses the same code.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, T = DD.T, O = T.O, ITEMS = DD.Items.ITEMS;

  var RATE = {
    hunger: 100 / (1.3 * 1440),
    thirst: 100 / (0.8 * 1440),
    fatigue: 100 / (20 * 60),
    rest: 100 / (8 * 60),
    starve: 0.06, dehydrate: 0.14, freeze: 0.04, regen: 0.02
  };
  var WOUND = {
    scratch: { name: 'Scratch', bleed: 0.25, pain: 14, heal: 1.5 * 1440 },
    cut: { name: 'Deep cut', bleed: 0.35, pain: 20, heal: 2 * 1440 },
    bite: { name: 'Bite', bleed: 0.5, pain: 34, heal: Infinity }
  };

  function maxStamina(p) {
    return Math.max(20, 100 - p.fatigue * 0.5 - (p.thirst > 75 ? 15 : 0) - (p.hunger > 90 ? 10 : 0));
  }

  function warmth(p) {
    var wm = 0;
    if (p.equip.body) wm += ITEMS[p.equip.body.id].wear.warmth;
    if (p.equip.hands) wm += ITEMS[p.equip.hands.id].wear.warmth;
    return wm;
  }

  function protection(p) {
    return p.equip.body ? ITEMS[p.equip.body.id].wear.protect : 0;
  }

  // Air temperature in degrees C where the player is standing.
  function envTemp(G) {
    var p = G.player;
    var light = DD.Time.daylight(G);
    var t = 6 + 12 * light;
    t -= 5 * G.weather.rain;
    if (DD.World.buildingAt(G.world, p.x, p.y)) t += 6;
    if (DD.Inv.nearFire(G)) t += 20;
    return t;
  }

  function addWound(G, type) {
    var p = G.player, def = WOUND[type];
    if (p.wounds.length >= 8) {            // more of the same: reopen the oldest
      p.wounds[0].bandaged = false; p.wounds[0].bleed = def.bleed; p.wounds[0].clean = false;
      return p.wounds[0];
    }
    var wd = { type: type, bleed: def.bleed, bandaged: false, clean: false, septic: false, age: 0 };
    p.wounds.push(wd);
    return wd;
  }

  function infect(G) {
    var p = G.player;
    if (p.infected) return;
    p.infected = true;
    p.infection = 0;
    p.infectionDur = G.rng.range(2, 3) * C.DAY;
  }

  function die(G, cause) {
    var p = G.player;
    if (p.dead) return;
    p.dead = true; p.health = 0; p.asleep = null; p.action = null;
    G.death = { cause: cause, time: G.time, kills: G.stats.kills };
    G.out.push({ type: 'death' });
  }

  function threatened(G) {
    var p = G.player, zs = G.zombies;
    for (var i = 0; i < zs.length; i++) {
      var z = zs[i];
      if (z.state !== 'chase' && z.state !== 'breach') continue;
      var dx = z.x - p.x, dy = z.y - p.y;
      if (dx * dx + dy * dy < 14 * 14) return true;
    }
    return false;
  }

  function trySleep(G) {
    var p = G.player;
    if (p.driving) return false;
    if (p.fatigue < 30) { DD.say(G, 'You are not tired enough to sleep.', 'warn'); return false; }
    if (threatened(G)) { DD.say(G, 'You cannot sleep with zombies after you.', 'warn'); return false; }
    if (p.pain > 60 && p.painkiller <= 0) { DD.say(G, 'It hurts too much to sleep.', 'warn'); return false; }
    p.asleep = { since: G.time };
    p.action = null;
    p.light = false;
    G.out.push({ type: 'sleep' });
    return true;
  }

  function wake(G, why) {
    var p = G.player;
    if (!p.asleep) return;
    var hours = (G.time - p.asleep.since) / 60;
    p.asleep = null;
    DD.say(G, why || ('You wake after ' + hours.toFixed(1) + ' hours.'), why ? 'bad' : 'info');
    G.out.push({ type: 'wake', hours: hours });
  }

  function update(G, dtMin) {
    var p = G.player;
    if (p.dead) return;
    var asleep = !!p.asleep, i, wd;

    p.hunger = Math.min(100, p.hunger + RATE.hunger * dtMin * (asleep ? 0.6 : 1));
    p.thirst = Math.min(100, p.thirst + RATE.thirst * dtMin * (asleep ? 0.6 : 1));
    if (asleep) p.fatigue = Math.max(0, p.fatigue - RATE.rest * dtMin);
    else p.fatigue = Math.min(100, p.fatigue + RATE.fatigue * dtMin * (p.infected && p.infection > 0.35 ? 1.4 : 1));

    // wounds
    var bleed = 0, pain = 0, septic = 0;
    for (i = p.wounds.length - 1; i >= 0; i--) {
      wd = p.wounds[i];
      var def = WOUND[wd.type];
      wd.age += dtMin;
      if (wd.bleed > 0) {
        bleed += wd.bleed;
        if (wd.type !== 'bite') wd.bleed = Math.max(0, wd.bleed - dtMin * def.bleed / 150); // slow clotting
      }
      if (!wd.clean && !wd.septic && wd.age > 240 && G.rng.chance(0.0009 * dtMin * (wd.bandaged ? 0.5 : 1))) {
        wd.septic = true;
        DD.say(G, 'A wound looks red and swollen. It is infected.', 'bad');
      }
      if (wd.septic) septic++;
      pain += def.pain * (wd.bandaged ? 0.5 : 1) + (wd.septic ? 10 : 0);
      if (wd.bandaged && !wd.septic && wd.age > def.heal) p.wounds.splice(i, 1);
    }
    p.bleeding = bleed;
    if (bleed > 0) p.health -= bleed * dtMin;
    if (septic > 0) p.health -= 0.03 * septic * dtMin;

    if (p.painkiller > 0) p.painkiller = Math.max(0, p.painkiller - dtMin);
    if (p.health < 50) pain += 15;
    var painTarget = Math.min(100, pain) * (p.painkiller > 0 ? 0.2 : 1);
    p.pain += Math.max(-2 * dtMin, Math.min(4 * dtMin, painTarget - p.pain));

    // the bite
    if (p.infected) {
      p.infection += dtMin / p.infectionDur;
      if (p.infection > 0.7) p.health -= 0.05 * dtMin;
      if (p.infection >= 1) { die(G, 'The infection took you'); return; }
    }

    if (p.hunger >= 100) p.health -= RATE.starve * dtMin;
    if (p.thirst >= 100) p.health -= RATE.dehydrate * dtMin;

    // temperature
    var feels = envTemp(G) + warmth(p) * 0.4 + (p.infected && p.infection > 0.35 ? 3 : 0);
    var coldTarget = Math.max(0, Math.min(100, (14 - feels) * 6.5));
    p.cold += Math.max(-1.2 * dtMin, Math.min(0.6 * dtMin, coldTarget - p.cold));
    if (p.cold > 80) p.health -= RATE.freeze * dtMin;

    // stress
    var near = 0, zs = G.zombies;
    for (i = 0; i < zs.length; i++) {
      var dx = zs[i].x - p.x, dy = zs[i].y - p.y;
      if (dx * dx + dy * dy < 64) near++;
    }
    var dark = DD.Time.daylight(G) < 0.3 && !p.light && !DD.Inv.nearFire(G);
    var stressTarget = Math.min(60, near * 12) + (dark ? 15 : 0) + p.pain * 0.3 + (p.health < 40 ? 15 : 0);
    if (asleep) stressTarget = 0;
    stressTarget = Math.min(100, stressTarget);
    p.stress += Math.max(-0.5 * dtMin, Math.min(3 * dtMin, stressTarget - p.stress));

    // slow natural healing when in decent shape
    if (bleed === 0 && septic === 0 && p.hunger < 60 && p.thirst < 60 && !(p.infected && p.infection > 0.5)) {
      p.health = Math.min(100, p.health + RATE.regen * dtMin * (asleep ? 3 : 1));
    }

    if (p.light) {
      var fl = DD.Inv.findTool(p.inv, 'flashlight');
      if (!fl) p.light = false;
      else {
        fl.charge = Math.max(0, fl.charge - (100 / 360) * dtMin);
        if (fl.charge <= 0) { p.light = false; DD.say(G, 'The flashlight dies.', 'warn'); }
      }
    }

    if (p.health <= 0) {
      p.health = 0;
      die(G, bleed > 0 ? 'Bled to death' : p.thirst >= 100 ? 'Died of thirst' : p.hunger >= 100 ? 'Starved'
        : p.cold > 80 ? 'Froze to death' : septic > 0 ? 'Died of an infected wound' : 'Died of your injuries');
      return;
    }

    if (asleep) {
      var slept = G.time - p.asleep.since;
      if (p.fatigue <= 0 || slept > 10 * 60) wake(G);
      else if (p.thirst >= 100 || p.hunger >= 100) wake(G, 'Hunger and thirst wake you.');
    }
  }

  // Plain-language list of what is wrong with the player right now.
  function conditions(G) {
    var p = G.player, out = [];
    if (p.bleeding > 0) out.push({ id: 'bleed', name: 'Bleeding', bad: true });
    if (p.infected && p.infection > 0.35) out.push({ id: 'fever', name: p.infection > 0.7 ? 'Burning fever' : 'Fever', bad: true });
    for (var i = 0; i < p.wounds.length; i++) if (p.wounds[i].septic) { out.push({ id: 'septic', name: 'Infected wound', bad: true }); break; }
    if (p.hunger > 75) out.push({ id: 'hunger', name: p.hunger >= 100 ? 'Starving' : 'Hungry', bad: p.hunger >= 100 });
    if (p.thirst > 75) out.push({ id: 'thirst', name: p.thirst >= 100 ? 'Dehydrated' : 'Thirsty', bad: p.thirst >= 100 });
    if (p.fatigue > 70) out.push({ id: 'tired', name: p.fatigue >= 95 ? 'Exhausted' : 'Tired', bad: p.fatigue >= 95 });
    if (p.cold > 50) out.push({ id: 'cold', name: p.cold > 80 ? 'Freezing' : 'Cold', bad: p.cold > 80 });
    if (p.stress > 60) out.push({ id: 'stress', name: 'Panicked', bad: false });
    if (p.pain > 40) out.push({ id: 'pain', name: 'In pain', bad: false });
    if (DD.Inv.overloaded(p)) out.push({ id: 'heavy', name: 'Overloaded', bad: false });
    return out;
  }

  DD.Survival = {
    RATE: RATE, WOUND: WOUND, maxStamina: maxStamina, warmth: warmth, protection: protection,
    envTemp: envTemp, addWound: addWound, infect: infect, die: die, trySleep: trySleep, wake: wake,
    update: update, conditions: conditions, threatened: threatened
  };
})(typeof window !== 'undefined' ? window : globalThis);
