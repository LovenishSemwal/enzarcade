// PROTOTYPE - NOT FOR PRODUCTION
// Question: is it fun to watch a growing train shred swarms while you only choose upgrades, specials and repairs?
// Date: 2026-11-25
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 7, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.5, min: 0, max: 1, step: 0.05 },

  // The run
  trainSpeed: { value: 14, min: 4, max: 30, step: 1 },      // cruising speed, world units per second
  trainAccel: { value: 5, min: 1, max: 15, step: 0.5 },     // speeding up and braking, units/s²
  legTime: { value: 66, min: 20, max: 180, step: 2 },       // seconds between stations (legs 1 to 4)
  bossAt: { value: 12, min: 0, max: 60, step: 1 },          // seconds into leg 5 before the War-Rig arrives

  // Wagons
  engineHp: { value: 280, min: 50, max: 1000, step: 10 },
  wagonHp: { value: 140, min: 30, max: 600, step: 10 },
  stationHeal: { value: 0.3, min: 0, max: 1, step: 0.05 },  // share of max HP restored at each station

  // Aiming: the player moves the crosshair, turrets fire on their own at raiders inside its circle
  aimAssist: { value: 130, min: 20, max: 250, step: 5 },      // aim circle radius, HUD pixels (1280x720)
  aimKeySpeed: { value: 650, min: 100, max: 2000, step: 50 }, // crosshair speed with the arrow keys, HUD pixels per second

  // Turrets: damage per hit, seconds between shots, range in units
  gatDmg: { value: 6, min: 1, max: 40, step: 1 },
  gatRate: { value: 0.11, min: 0.03, max: 1, step: 0.01 },
  gatRange: { value: 23, min: 8, max: 50, step: 1 },
  flakDmg: { value: 18, min: 2, max: 80, step: 1 },
  flakRate: { value: 0.5, min: 0.1, max: 3, step: 0.05 },
  flakRange: { value: 32, min: 8, max: 60, step: 1 },
  flakSplash: { value: 3.2, min: 0, max: 10, step: 0.2 },
  canDmg: { value: 64, min: 5, max: 300, step: 1 },
  canRate: { value: 1.35, min: 0.3, max: 5, step: 0.05 },
  canRange: { value: 34, min: 8, max: 70, step: 1 },
  canSplash: { value: 3.4, min: 0, max: 10, step: 0.2 },
  canShellSpeed: { value: 55, min: 10, max: 150, step: 5 },
  teslaDmg: { value: 22, min: 2, max: 100, step: 1 },
  teslaRate: { value: 0.75, min: 0.1, max: 3, step: 0.05 },
  teslaRange: { value: 17, min: 6, max: 40, step: 1 },
  teslaChains: { value: 3, min: 1, max: 10, step: 1 },       // extra enemies each bolt jumps to

  // Raiders: hit points, armour (taken off each hit), speed in units/s, damage per second
  bikeHp: { value: 18, min: 1, max: 200, step: 1 },
  bikeSpeed: { value: 12, min: 2, max: 30, step: 0.5 },
  bikeDps: { value: 3, min: 0, max: 40, step: 0.5 },
  buggyHp: { value: 80, min: 5, max: 500, step: 5 },
  buggyArmor: { value: 3, min: 0, max: 20, step: 0.5 },
  buggySpeed: { value: 8, min: 2, max: 30, step: 0.5 },
  buggyDps: { value: 5.5, min: 0, max: 50, step: 0.5 },
  droneHp: { value: 26, min: 1, max: 200, step: 1 },
  droneSpeed: { value: 10, min: 2, max: 30, step: 0.5 },
  droneDps: { value: 4.5, min: 0, max: 50, step: 0.5 },
  gatAirMul: { value: 0.5, min: 0, max: 1, step: 0.05 },     // Gatling damage against drones (Flak is the air answer)
  tankHp: { value: 420, min: 50, max: 3000, step: 10 },
  tankArmor: { value: 8, min: 0, max: 30, step: 0.5 },
  tankShot: { value: 14, min: 0, max: 100, step: 1 },        // damage per shell at the engine, every 2 s
  tankCrawl: { value: 2.5, min: 0.5, max: 10, step: 0.5 },   // train speed while a tank blocks the line
  tankRam: { value: 130, min: 0, max: 500, step: 10 },       // damage to the engine if the tank is not destroyed in time
  tankAhead: { value: 58, min: 20, max: 150, step: 2 },      // how far ahead a tank appears
  bossHp: { value: 2800, min: 200, max: 20000, step: 50 },
  bossArmor: { value: 5, min: 0, max: 30, step: 0.5 },
  bossShell: { value: 22, min: 0, max: 200, step: 1 },
  bossShellGap: { value: 2.4, min: 0.5, max: 10, step: 0.1 },
  bossBikesGap: { value: 11, min: 3, max: 60, step: 1 },     // seconds between bike packs the War-Rig releases

  // Waves: seconds between spawns at the start of leg 1, and how much faster each leg spawns
  spawnGap: { value: 1.55, min: 0.2, max: 6, step: 0.05 },
  spawnRamp: { value: 0.34, min: 0, max: 2, step: 0.02 },
  packMax: { value: 3, min: 1, max: 10, step: 1 },          // most raiders in one group

  // Level-ups and coins
  xpBase: { value: 9, min: 2, max: 60, step: 1 },           // XP for the first level-up
  xpGrowth: { value: 1.28, min: 1, max: 2, step: 0.02 },     // each next level needs this much more
  upgradeCost: { value: 60, min: 10, max: 500, step: 5 },    // depot upgrade price, times its next level

  // Repairs
  repairMax: { value: 3, min: 1, max: 10, step: 1 },        // repair charges held
  lastChanceSeconds: { value: 8, min: 3, max: 20, step: 1 },   // how long the emergency-repair offer waits before the run ends
  repairRecharge: { value: 6, min: 1, max: 30, step: 0.5 },  // seconds per charge
  repairAmount: { value: 0.4, min: 0.05, max: 1, step: 0.05 }, // share of max HP one tap restores
  wreckTime: { value: 5, min: 1, max: 20, step: 0.5 },       // seconds to rebuild a wrecked wagon

  // Specials
  shockCd: { value: 28, min: 3, max: 120, step: 1 },
  shockFirst: { value: 48, min: 0, max: 120, step: 1 },      // seconds into the run before Shockwave is ready
  shockDmg: { value: 90, min: 5, max: 500, step: 5 },
  shockRadius: { value: 13, min: 3, max: 40, step: 0.5 },
  airCd: { value: 42, min: 3, max: 120, step: 1 },
  airFirst: { value: 70, min: 0, max: 180, step: 1 },
  airDmg: { value: 170, min: 5, max: 800, step: 5 },
  airRadius: { value: 5.5, min: 1, max: 15, step: 0.5 },
};
