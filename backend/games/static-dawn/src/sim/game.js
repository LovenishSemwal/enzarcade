// The game state and the order every system runs in each tick.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C;

  function blankInput() {
    return { mx: 0, my: 0, sprint: false, sneak: false, aimX: 0, aimY: 0, attack: false, attackPressed: false,
      aim: false, push: false, interact: false, reload: false, light: false, quick: 0, action: null, actionTarget: null };
  }

  function create(seed, settings) {
    seed = seed >>> 0;
    var world = DD.Gen.generate(seed);
    var rng = DD.Rng.create(DD.Rng.hash(seed, 99));
    var G = {
      version: 1, seed: seed, time: C.START, real: 0, world: world, rng: rng,
      player: DD.Player.create(world.spawn),
      zombies: [], out: [], msgs: [], noises: [], lures: [],
      power: true, powerOffAt: 0,
      weather: { raining: false, rain: 0, next: C.START + rng.range(180, 420) },
      settings: { population: (settings && settings.population) || 'normal', tutorial: !(settings && settings.tutorial === false), mode: (settings && settings.mode) || 'sandbox' },
      stats: { kills: 0, hordes: 0 },
      events: null, spawnT: 5, pathBudget: 0, lootIdx: -1, death: null,
      saveT: 120, wantSave: false
    };
    G.levels = [world, world.upper];
    G.player.lv = 0;
    G.events = DD.Events.create(rng);
    G.t0 = C.START;
    var night = G.settings.mode === 'night';
    if (night) {
      // One Night: start at dusk and bring the first events forward so the whole run fits in ~10 minutes
      G.t0 = G.time = DD.Mission.START;
      G.events.horde = G.time + rng.range(60, 110); G.events.shot = G.time + rng.range(10, 40); G.events.drop = G.time + rng.range(100, 160);
      G.weather.next = G.time + rng.range(180, 420);
      G.mission = DD.Mission.create(G);
    }
    G.player.inv.push({ id: 'keys', n: 1, bld: world.home });
    G.world.fhp = {};
    G.world.vehicles = [];
    DD.Zombies.populate(G);
    DD.Floors.populate(G);
    if (!night && (!settings || settings.tutorial !== false)) G.tut = DD.Tutorial.create(G);
    DD.World.markExplored(world, G.player.x, G.player.y, 12);
    DD.say(G, night ? 'Dusk. The radio at the ' + G.mission.name + ' can still call a helicopter. Reach it before dawn.' : 'Day 1. The radio went quiet two days ago. You need food, water and a safe place to sleep.', 'info');
    DD.say(G, DD.touch && DD.touch() ? 'Left thumb to move, USE to interact, BAG for inventory, ? for help.' : 'WASD to move, E to interact, I for inventory. Press H for help.', 'info');
    return G;
  }

  // dt: real seconds (the main loop uses a fixed 1/60 step).
  function step(G, input, dt) {
    var p = G.player;
    if (p.dead) { G.real += dt; return; }
    var asleep = !!p.asleep;
    var dtMin = dt * C.MIN_PER_SEC * (asleep ? C.SLEEP_SPEED : 1);
    G.real += dt;

    DD.Time.update(G, dtMin);
    DD.Player.update(G, input, dt);
    DD.Combat.update(G, input, dt);
    DD.Building.update(G, dtMin, dt);
    DD.Vehicles.update(G, dt);

    // while asleep the world runs faster too, so a sleeping player can be found
    if (asleep) { DD.Zombies.update(G, dt * 2); DD.Zombies.update(G, dt * 2); }
    else DD.Zombies.update(G, dt);

    DD.Survival.update(G, dtMin);
    DD.Events.update(G, dtMin);
    DD.Tutorial.update(G, dt);
    DD.Mission.update(G, dt);

    G.saveT -= dtMin;
    if (G.saveT <= 0 && !p.dead) { G.saveT = 120; G.wantSave = true; }
  }

  DD.Game = { create: create, step: step, blankInput: blankInput };
})(typeof window !== 'undefined' ? window : globalThis);
