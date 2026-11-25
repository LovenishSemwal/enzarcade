// The item catalogue. Everything a container can hold is defined here.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var O = DD.T.O;

  var ITEMS = {};
  function add(id, def) {
    def.id = id;
    if (!def.stack) def.stack = 1;
    ITEMS[id] = def;
  }

  // ---- food and drink ----
  add('beans', { name: 'Canned beans', cat: 'food', w: 0.4, stack: 6, opener: true,
    desc: 'Filling. Needs a can opener or a knife.', food: { hunger: 32, thirst: 0 } });
  add('veg', { name: 'Canned vegetables', cat: 'food', w: 0.4, stack: 6, opener: true,
    desc: 'Bland but safe. Needs a can opener or a knife.', food: { hunger: 24, thirst: 6 } });
  add('chips', { name: 'Chips', cat: 'food', w: 0.1, stack: 6,
    desc: 'Salty. Takes the edge off hunger and makes you thirsty.', food: { hunger: 13, thirst: -5 } });
  add('packaged', { name: 'Packaged meal', cat: 'food', w: 0.3, stack: 4,
    desc: 'A sealed ready meal. Better warm.', food: { hunger: 28, thirst: 0 } });
  add('spoiled', { name: 'Spoiled food', cat: 'food', w: 0.3, stack: 4,
    desc: 'It smells wrong. Eating it will make you ill.', food: { hunger: 10, thirst: 0, sick: 10 } });
  add('water', { name: 'Bottled water', cat: 'food', w: 0.5, stack: 4,
    desc: 'Clean water. You need more of this than you think.', food: { hunger: 0, thirst: 45 } });
  add('soda', { name: 'Soda', cat: 'food', w: 0.35, stack: 6,
    desc: 'Sugar and fizz.', food: { hunger: 5, thirst: 28 } });

  // ---- medical ----
  add('bandage', { name: 'Bandage', cat: 'medical', w: 0.05, stack: 10,
    desc: 'Stops a wound bleeding.', med: 'bandage' });
  add('cleanbandage', { name: 'Sterile bandage', cat: 'medical', w: 0.05, stack: 10,
    desc: 'Stops bleeding and keeps the wound clean.', med: 'cleanbandage' });
  add('firstaid', { name: 'First-aid kit', cat: 'medical', w: 0.6, stack: 2,
    desc: 'Treats every wound and restores some health.', med: 'firstaid' });
  add('painkillers', { name: 'Painkillers', cat: 'medical', w: 0.05, stack: 6,
    desc: 'Dulls pain for a few hours.', med: 'painkillers' });
  add('antiseptic', { name: 'Antiseptic', cat: 'medical', w: 0.2, uses: 3,
    desc: 'Cleans wounds and treats ordinary infection. Does nothing for a bite.', med: 'antiseptic' });
  add('medsupplies', { name: 'Medical supplies', cat: 'medical', w: 0.3, stack: 4,
    desc: 'Splints and dressings. Restores a little health and eases pain.', med: 'medsupplies' });

  // ---- melee weapons ----
  add('bat', { name: 'Baseball bat', cat: 'weapon', w: 1.2,
    desc: 'Reliable. Knocks zombies back.',
    melee: { dmg: 34, time: 0.55, reach: 1.35, stam: 7, kb: 1.1, crit: 0.12, dur: 70 } });
  add('knife', { name: 'Kitchen knife', cat: 'weapon', w: 0.3, cutter: true, canOpen: true,
    desc: 'Fast and quiet, but you have to get close. Opens cans.',
    melee: { dmg: 22, time: 0.32, reach: 0.95, stam: 4, kb: 0.3, crit: 0.28, dur: 50 } });
  add('crowbar', { name: 'Crowbar', cat: 'weapon', w: 1.6,
    desc: 'Heavy steel. Almost never breaks.',
    melee: { dmg: 38, time: 0.6, reach: 1.3, stam: 8, kb: 1.0, crit: 0.12, dur: 160 } });
  add('axe', { name: 'Axe', cat: 'weapon', w: 2.0, chop: true,
    desc: 'The best thing to have in your hands. Also breaks down furniture.',
    melee: { dmg: 62, time: 0.75, reach: 1.3, stam: 11, kb: 1.0, crit: 0.2, dur: 90 } });
  add('hammer', { name: 'Hammer', cat: 'tool', w: 0.8, tool: 'hammer',
    desc: 'For barricades and building. A poor weapon.',
    melee: { dmg: 24, time: 0.45, reach: 1.0, stam: 5, kb: 0.6, crit: 0.1, dur: 120 } });
  add('spikedbat', { name: 'Spiked bat', cat: 'weapon', w: 1.4,
    desc: 'A bat with nails through it. Nasty.',
    melee: { dmg: 52, time: 0.58, reach: 1.35, stam: 8, kb: 1.2, crit: 0.18, dur: 80 } });

  // ---- guns ----
  add('pistol', { name: 'Pistol', cat: 'weapon', w: 0.9,
    desc: 'Stops a zombie in two shots. Everything nearby will hear it.',
    gun: { dmg: 60, mag: 12, ammo: 'ammo9', reload: 1.6, pellets: 1, spread: 5, range: 16, rate: 0.35, noise: 'pistol' } });
  add('shotgun', { name: 'Shotgun', cat: 'weapon', w: 2.6,
    desc: 'Clears a doorway. Wakes the whole neighbourhood.',
    gun: { dmg: 34, mag: 6, ammo: 'shells', reload: 2.6, pellets: 7, spread: 16, range: 10, rate: 0.9, noise: 'shotgun' } });
  add('ammo9', { name: '9mm rounds', cat: 'ammo', w: 0.012, stack: 60, desc: 'Pistol ammunition.' });
  add('shells', { name: 'Shotgun shells', cat: 'ammo', w: 0.04, stack: 24, desc: 'Shotgun ammunition.' });

  // ---- tools ----
  add('screwdriver', { name: 'Screwdriver', cat: 'tool', w: 0.2, tool: 'screwdriver',
    desc: 'Needed for small builds.' });
  add('saw', { name: 'Saw', cat: 'tool', w: 0.7, tool: 'saw',
    desc: 'Breaks furniture down into planks.' });
  add('canopener', { name: 'Can opener', cat: 'tool', w: 0.1, canOpen: true,
    desc: 'Opens canned food.' });
  add('flashlight', { name: 'Flashlight', cat: 'tool', w: 0.3, light: true,
    desc: 'Press F (LIGHT on touch). Buildings are black inside at night without one.' });
  add('batteries', { name: 'Batteries', cat: 'tool', w: 0.1, stack: 6,
    desc: 'Use to recharge a flashlight.' });

  // ---- materials ----
  add('plank', { name: 'Plank', cat: 'material', w: 0.8, stack: 12,
    desc: 'Barricades, crates, campfires.' });
  add('boards', { name: 'Barricade boards', cat: 'material', w: 0.9, stack: 8,
    desc: 'A plank cut to size with nails already started. Goes up on a door or window much faster (hammer needed).' });
  add('nails', { name: 'Nails', cat: 'material', w: 0.01, stack: 100, desc: 'Two per barricade plank.' });
  add('cloth', { name: 'Cloth', cat: 'material', w: 0.05, stack: 20, desc: 'Torn fabric. Makes bandages.' });
  add('rope', { name: 'Rope', cat: 'material', w: 0.4, stack: 4, desc: 'Strong cord.' });
  add('scrap', { name: 'Scrap electronics', cat: 'material', w: 0.3, stack: 6,
    desc: 'Wires and a speaker. Could make noise.' });

  // ---- clothing, bags, misc ----
  add('schoolbag', { name: 'School bag', cat: 'misc', w: 0.4, bag: 8,
    desc: 'Carry 8 kg more when worn.' });
  add('hikingpack', { name: 'Hiking pack', cat: 'misc', w: 0.9, bag: 16,
    desc: 'Carry 16 kg more when worn.' });
  add('jacket', { name: 'Leather jacket', cat: 'misc', w: 1.2, rip: 3,
    desc: 'Warm, and teeth struggle to get through it.', wear: { slot: 'body', warmth: 26, protect: 0.5 } });
  add('shirt', { name: 'Shirt', cat: 'misc', w: 0.2, stack: 4, rip: 2,
    desc: 'Thin clothing. Can be torn into cloth.', wear: { slot: 'body', warmth: 8, protect: 0.1 } });
  add('gloves', { name: 'Work gloves', cat: 'misc', w: 0.1,
    desc: 'Protect your hands from broken glass.', wear: { slot: 'hands', warmth: 5, protect: 0 } });
  add('matches', { name: 'Matches', cat: 'misc', w: 0.02, uses: 10, fire: true, desc: 'Lights a campfire.' });
  add('lighter', { name: 'Lighter', cat: 'misc', w: 0.03, uses: 30, fire: true, desc: 'Lights a campfire.' });
  add('carkeys', { name: 'Car keys', cat: 'misc', w: 0.03,
    desc: 'Keys to a car parked somewhere near where you found them. The map shows which one.' });
  add('gascan', { name: 'Gas can', cat: 'tool', w: 1.0, uses: 10,
    desc: 'Fill it at a pump while the power lasts, pour it into a car. Uses are tenths of a tank.' });
  add('keys', { name: 'House keys', cat: 'misc', w: 0.02,
    desc: "Someone's keys, with an address tag. They open that building's outside doors, and let you lock them behind you. The map marks where." });

  // ---- things you build and then place ----
  add('campfirekit', { name: 'Campfire kit', cat: 'material', w: 2.4, place: O.CAMPFIRE,
    desc: 'Use to set a campfire on the ground in front of you: light and warmth.' });
  add('cratekit', { name: 'Storage crate', cat: 'material', w: 3.2, place: O.CRATE,
    desc: 'Use to place a crate you can keep things in.' });
  add('noisemaker', { name: 'Noise maker', cat: 'tool', w: 0.4, stack: 3, lure: true,
    desc: 'Use to throw it toward the cursor. It shrieks for a while and draws zombies.' });

  var CATS = ['weapon', 'ammo', 'food', 'medical', 'tool', 'material', 'misc'];
  var CAT_NAMES = { weapon: 'Weapons', ammo: 'Ammunition', food: 'Food and drink', medical: 'Medical',
    tool: 'Tools', material: 'Materials', misc: 'Clothing and misc' };

  // A fresh inventory entry with its per-item state filled in.
  function make(id, n) {
    var d = ITEMS[id];
    var e = { id: id, n: n || 1 };
    if (d.melee) e.dur = d.melee.dur;
    if (d.gun) e.ammo = 0;
    if (d.uses) e.uses = d.uses;
    if (d.light) e.charge = 100;
    return e;
  }

  // Entries with their own state (durability, charge) never stack.
  function stackable(id) { return ITEMS[id].stack > 1; }

  // The name to show for an entry (keys say whose they are).
  function label(e, world) {
    var d = ITEMS[e.id];
    if (e.id === 'carkeys' && e.car !== undefined && world) {
      var v = world.variant[e.car];
      return 'Car keys (' + ['red', 'blue', 'beige', 'green'][(v >> 2) & 3] + ' car)';
    }
    if (e.id === 'gascan') return 'Gas can (' + (e.uses || 0) * 10 + '%)';
    if (e.id === 'keys' && e.bld && world && world.buildings[e.bld - 1]) {
      var b = world.buildings[e.bld - 1];
      return (b.id === world.home ? 'Your house keys' : 'Keys: ' + b.name + ' ' + b.id);
    }
    return d.name;
  }

  DD.Items = { label: label, ITEMS: ITEMS, CATS: CATS, CAT_NAMES: CAT_NAMES, make: make, stackable: stackable };
})(typeof window !== 'undefined' ? window : globalThis);
