// What containers hold. Contents are rolled the first time a container is
// opened, from the world seed and the tile, so they do not depend on play order.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var Rng = DD.Rng, Inv = DD.Inv;

  // rolls: [min, max] picks. Each row: [item, weight, min, max].
  var TABLES = {
    kitchen: { rolls: [1, 3], items: [['beans', 8, 1, 2], ['veg', 7, 1, 2], ['chips', 6, 1, 2], ['water', 5, 1, 2],
      ['soda', 4, 1, 2], ['knife', 3, 1, 1], ['canopener', 3, 1, 1], ['matches', 2, 1, 1], ['cloth', 2, 1, 2]] },
    fridge: { rolls: [1, 3], items: [['packaged', 8, 1, 2], ['water', 7, 1, 2], ['soda', 7, 1, 3], ['veg', 2, 1, 1]] },
    shopfridge: { rolls: [2, 4], items: [['water', 9, 1, 3], ['soda', 9, 1, 3], ['packaged', 5, 1, 2]] },
    wardrobe: { rolls: [1, 3], items: [['shirt', 9, 1, 2], ['jacket', 2, 1, 1], ['gloves', 3, 1, 1], ['schoolbag', 3, 1, 1],
      ['cloth', 4, 1, 3], ['hikingpack', 1, 1, 1], ['bat', 1, 1, 1], ['keys', 1, 1, 1], ['carkeys', 2, 1, 1]] },
    desk: { rolls: [0, 2], items: [['batteries', 5, 1, 2], ['flashlight', 3, 1, 1], ['lighter', 3, 1, 1], ['keys', 3, 1, 1], ['carkeys', 3, 1, 1],
      ['painkillers', 3, 1, 1], ['screwdriver', 2, 1, 1], ['matches', 3, 1, 1], ['scrap', 2, 1, 1]] },
    living: { rolls: [0, 2], items: [['batteries', 4, 1, 2], ['scrap', 4, 1, 2], ['flashlight', 2, 1, 1], ['lighter', 3, 1, 1],
      ['bat', 2, 1, 1], ['chips', 3, 1, 1], ['schoolbag', 1, 1, 1]] },
    bathroom: { rolls: [1, 2], items: [['bandage', 8, 1, 2], ['painkillers', 6, 1, 2], ['antiseptic', 4, 1, 1], ['cloth', 3, 1, 2],
      ['firstaid', 1, 1, 1]] },
    grocery: { rolls: [1, 3], items: [['beans', 8, 1, 3], ['veg', 8, 1, 3], ['chips', 7, 1, 3], ['water', 6, 1, 2],
      ['soda', 6, 1, 3], ['canopener', 1, 1, 1], ['matches', 2, 1, 1], ['batteries', 2, 1, 1]] },
    pharmacy: { rolls: [1, 3], items: [['bandage', 8, 1, 3], ['painkillers', 7, 1, 2], ['antiseptic', 6, 1, 1],
      ['firstaid', 3, 1, 1], ['medsupplies', 4, 1, 2], ['water', 2, 1, 1]] },
    clinic: { rolls: [2, 3], items: [['bandage', 7, 2, 4], ['firstaid', 5, 1, 1], ['medsupplies', 6, 1, 2], ['antiseptic', 6, 1, 1],
      ['painkillers', 5, 1, 2]] },
    hardware: { rolls: [1, 3], items: [['gascan', 2, 1, 1], ['nails', 9, 6, 18], ['plank', 8, 1, 3], ['hammer', 4, 1, 1], ['saw', 3, 1, 1],
      ['screwdriver', 4, 1, 1], ['rope', 3, 1, 1], ['batteries', 4, 1, 2], ['flashlight', 3, 1, 1], ['crowbar', 2, 1, 1],
      ['axe', 1, 1, 1], ['gloves', 3, 1, 1], ['scrap', 3, 1, 2]] },
    warehouse: { rolls: [1, 3], items: [['gascan', 3, 1, 1], ['plank', 9, 2, 4], ['nails', 8, 6, 20], ['scrap', 5, 1, 2], ['rope', 4, 1, 2],
      ['beans', 3, 2, 4], ['water', 3, 2, 4], ['hammer', 2, 1, 1], ['crowbar', 2, 1, 1], ['cloth', 3, 2, 4], ['hikingpack', 1, 1, 1]] },
    counter: { rolls: [0, 2], items: [['gascan', 3, 1, 1], ['carkeys', 1, 1, 1], ['lighter', 5, 1, 1], ['batteries', 5, 1, 2], ['chips', 4, 1, 2], ['matches', 4, 1, 1],
      ['painkillers', 2, 1, 1], ['pistol', 1, 1, 1], ['ammo9', 1, 4, 10]] },
    office: { rolls: [0, 2], items: [['batteries', 5, 1, 2], ['scrap', 4, 1, 2], ['flashlight', 3, 1, 1], ['keys', 2, 1, 1],
      ['bandage', 2, 1, 1]] },
    police: { rolls: [1, 2], items: [['ammo9', 7, 6, 14], ['flashlight', 5, 1, 1], ['batteries', 4, 1, 2], ['bandage', 4, 1, 2],
      ['pistol', 2, 1, 1], ['jacket', 2, 1, 1], ['shells', 3, 2, 6]] },
    armoury: { rolls: [2, 3], items: [['ammo9', 9, 10, 24], ['shells', 7, 4, 10], ['pistol', 5, 1, 1], ['shotgun', 3, 1, 1],
      ['firstaid', 2, 1, 1]] },
    car: { rolls: [0, 2], items: [['gascan', 2, 1, 1], ['water', 4, 1, 1], ['chips', 3, 1, 1], ['rope', 3, 1, 1], ['crowbar', 2, 1, 1],
      ['flashlight', 3, 1, 1], ['schoolbag', 2, 1, 1], ['cloth', 3, 1, 2], ['bandage', 2, 1, 1], ['scrap', 3, 1, 2]] },
    burnt: { rolls: [0, 1], items: [['scrap', 5, 1, 1], ['nails', 4, 2, 6], ['spoiled', 3, 1, 1], ['cloth', 2, 1, 1], ['batteries', 1, 1, 1]] },
    survivor: { rolls: [2, 4], items: [['beans', 7, 1, 3], ['water', 7, 1, 3], ['ammo9', 4, 6, 14], ['bandage', 5, 1, 3], ['nails', 5, 6, 14],
      ['plank', 4, 1, 3], ['hammer', 2, 1, 1], ['firstaid', 2, 1, 1], ['batteries', 3, 1, 2], ['pistol', 1, 1, 1], ['painkillers', 3, 1, 1]] },
    bin: { rolls: [0, 1], items: [['cloth', 5, 1, 2], ['scrap', 4, 1, 1], ['chips', 1, 1, 1], ['spoiled', 3, 1, 1]] },
    rare: { rolls: [4, 5], items: [['shotgun', 4, 1, 1], ['shells', 6, 6, 12], ['pistol', 4, 1, 1], ['ammo9', 6, 12, 24],
      ['axe', 4, 1, 1], ['firstaid', 5, 1, 2], ['hikingpack', 4, 1, 1], ['beans', 4, 3, 5], ['water', 4, 3, 4],
      ['jacket', 3, 1, 1]] },
    drop: { rolls: [5, 6], items: [['beans', 6, 2, 4], ['water', 7, 2, 4], ['firstaid', 6, 1, 2], ['ammo9', 5, 10, 20],
      ['shells', 4, 4, 8], ['bandage', 5, 2, 4], ['batteries', 4, 2, 3], ['antiseptic', 4, 1, 1], ['packaged', 4, 2, 3]] }
  };

  // Keys usually belong to the building they were found in, sometimes a neighbour's.
  function keyBuilding(w, idx, rng) {
    var here = w.bld[idx];
    if (here && rng.chance(0.7)) return here;
    var x = idx % w.size, y = (idx - x) / w.size, best = 0, bd = 1e9;
    for (var k = 0; k < w.buildings.length; k++) {
      var b = w.buildings[k];
      if (b.id === here || b.id === w.home) continue;
      var d = Math.abs(b.x - x) + Math.abs(b.y - y) + rng() * 30;
      if (d < bd) { bd = d; best = b.id; }
    }
    return best || here || 1;
  }

  // The nearest unburned parked car to where the keys were found.
  function keyCar(w, idx, rng) {
    var N = w.size, x0 = idx % N, y0 = (idx - x0) / N, best = -1, bd = 1e9;
    for (var y = Math.max(0, y0 - 24); y < Math.min(N, y0 + 24); y++) for (var x = Math.max(0, x0 - 24); x < Math.min(N, x0 + 24); x++) {
      var i = y * N + x;
      if (w.obj[i] !== DD.T.O.CAR || (w.variant[i] & 2) || (w.variant[i] & 16)) continue;
      var d = Math.abs(x - x0) + Math.abs(y - y0) + rng() * 6;
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  function roll(seed, idx, kind, opts) {
    var table = TABLES[kind] || TABLES.bin;
    var rng = Rng.create(Rng.hash(seed, idx * 31 + 7));
    var out = [];
    var total = 0, i;
    for (i = 0; i < table.items.length; i++) total += table.items[i][1];
    var n = rng.int(table.rolls[0], table.rolls[1]);
    for (var k = 0; k < n; k++) {
      var r = rng() * total;
      for (i = 0; i < table.items.length; i++) {
        r -= table.items[i][1];
        if (r < 0) break;
      }
      var row = table.items[Math.min(i, table.items.length - 1)];
      var id = row[0];
      if (opts && opts.spoil && id === 'packaged') id = 'spoiled';
      Inv.add(out, id, rng.int(row[2], row[3]));
    }
    // guns come with a few rounds already loaded
    for (i = 0; i < out.length; i++) {
      if (out[i].id === 'keys' && opts && opts.w) out[i].bld = keyBuilding(opts.w, idx, rng);
      if (out[i].id === 'carkeys' && opts && opts.w) { var ck = keyCar(opts.w, idx, rng); if (ck < 0) { out.splice(i, 1); i--; continue; } out[i].car = ck; }
      if (out[i].id === 'gascan') out[i].uses = rng.int(0, 6);
      if (DD.Items.ITEMS[out[i].id].gun) out[i].ammo = rng.int(0, Math.ceil(DD.Items.ITEMS[out[i].id].gun.mag / 2));
      if (out[i].charge !== undefined) out[i].charge = rng.int(25, 100);
      if (out[i].dur !== undefined) out[i].dur = Math.ceil(out[i].dur * rng.range(0.5, 1));
    }
    return out;
  }

  // Returns the container's item list, rolling it on first use.
  function open(G, idx) {
    var w = G.world;
    var i = DD.World.metaIndex(w, idx);
    var m = w.meta[i];
    if (!m || m.t !== 'con') return null;
    if (!m.items) {
      var spoil = (m.kind === 'fridge' || m.kind === 'shopfridge') && G.power === false &&
        G.time - G.powerOffAt > 12 * 60;
      m.items = roll(w.seed, i, m.rare ? 'rare' : m.kind, { spoil: spoil, w: w });
    }
    return m.items;
  }

  DD.Loot = { TABLES: TABLES, roll: roll, open: open };
})(typeof window !== 'undefined' ? window : globalThis);
