// PROTOTYPE - NOT FOR PRODUCTION
// Question: is steering a growing squad through the right gates and into a boss fun enough to want the next level?
// Date: 2026-11-27
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
  musicVolume: { value: 0.3, min: 0, max: 1, step: 0.05 },

  // The run
  runSpeed: { value: 8.5, min: 3, max: 20, step: 0.5 },         // metres per second down the bridge
  halfWidth: { value: 5.3, min: 3, max: 8, step: 0.1 },         // how far the squad's centre may go from the middle
  dragGain: { value: 1.35, min: 0.4, max: 3, step: 0.05 },      // finger or mouse drag to sideways travel
  keySpeed: { value: 9, min: 2, max: 20, step: 0.5 },           // sideways speed on A / D, metres per second
  steerSmooth: { value: 9, min: 2, max: 30, step: 0.5 },        // how fast the squad follows the finger
  rowSpacing: { value: 30, min: 15, max: 60, step: 1 },         // metres between gates, crates and hordes

  // The squad
  startSquad: { value: 1, min: 1, max: 30, step: 1 },           // soldiers at the start of a level
  squadMax: { value: 999, min: 50, max: 9999, step: 1 },
  maxVisible: { value: 34, min: 6, max: 80, step: 1 },          // soldiers drawn; the rest add to each drawn soldier's damage
  spacing: { value: 0.95, min: 0.4, max: 2, step: 0.05 },       // between soldiers in the crowd
  crowdRadius: { value: 3.2, min: 1.5, max: 5, step: 0.1 },     // the crowd never grows wider than this
  soldierHeight: { value: 1.85, min: 1, max: 3, step: 0.05 },

  // Weapons: damage per bullet, shots per second per soldier, range in metres. Bullets fly straight ahead.
  bulletSpeed: { value: 46, min: 15, max: 120, step: 1 },
  rifleDmg: { value: 10, min: 1, max: 100, step: 0.5 },
  rifleRate: { value: 3, min: 0.5, max: 15, step: 0.1 },
  rifleRange: { value: 30, min: 10, max: 70, step: 1 },
  smgDmg: { value: 6.5, min: 1, max: 100, step: 0.5 },
  smgRate: { value: 6.5, min: 0.5, max: 20, step: 0.1 },
  smgRange: { value: 26, min: 10, max: 70, step: 1 },
  shotgunDmg: { value: 9, min: 1, max: 100, step: 0.5 },        // per pellet, three pellets a shot
  shotgunRate: { value: 1.8, min: 0.3, max: 8, step: 0.1 },
  shotgunRange: { value: 20, min: 8, max: 50, step: 1 },
  shotgunSpread: { value: 0.09, min: 0, max: 0.4, step: 0.01 }, // radians between pellets
  rocketDmg: { value: 34, min: 5, max: 300, step: 1 },
  rocketRate: { value: 1.1, min: 0.2, max: 5, step: 0.05 },
  rocketRange: { value: 34, min: 10, max: 70, step: 1 },
  rocketSplash: { value: 3, min: 1, max: 10, step: 0.1 },

  // Gates: a red number gate counts up as it is shot, and turns blue past zero
  gateWidth: { value: 5.0, min: 3, max: 8, step: 0.1 },
  gateGain: { value: 2.2, min: 0.2, max: 20, step: 0.1 },       // a gate under fire counts up this x the square root of the squad, per second

  // Zombies: hit points in rifle hits, running speed, soldiers lost on contact
  walkerHits: { value: 3, min: 1, max: 40, step: 0.5 },
  walkerSpeed: { value: 2.8, min: 0.3, max: 8, step: 0.1 },
  runnerHits: { value: 2, min: 1, max: 40, step: 0.5 },
  runnerSpeed: { value: 5.2, min: 0.5, max: 12, step: 0.1 },
  bruteHits: { value: 16, min: 2, max: 200, step: 1 },
  bruteSpeed: { value: 1.9, min: 0.3, max: 6, step: 0.1 },
  bruteCost: { value: 5, min: 1, max: 40, step: 1 },
  houndHits: { value: 2, min: 1, max: 40, step: 0.5 },
  houndSpeed: { value: 7.5, min: 1, max: 14, step: 0.1 },
  zombieTrack: { value: 1.3, min: 0, max: 5, step: 0.1 },       // how fast zombies close sideways on the squad
  aggroDist: { value: 30, min: 10, max: 80, step: 1 },          // zombies charge when the squad is this close
  hpPerLevel: { value: 0.3, min: 0, max: 2, step: 0.05 },       // each level, zombies have this much more health (share)
  dynScale: { value: 0.8, min: 0, max: 1, step: 0.05 },         // how much of an above-plan squad zombies, crates and bosses match (power)
  hordePerSoldier: { value: 1.2, min: 0.2, max: 5, step: 0.1 },  // zombies in a horde per soldier we expect there (plus three)
  hordeFire: { value: 3.2, min: 0.3, max: 6, step: 0.1 },       // a horde holds this many seconds of the expected squad's fire
  hordeFireGrow: { value: 0.15, min: 0, max: 2, step: 0.02 },   // more each level
  barrelHits: { value: 1, min: 1, max: 20, step: 1 },
  barrelBlast: { value: 4.4, min: 1, max: 12, step: 0.1 },
  barrelBlastDmg: { value: 12, min: 1, max: 100, step: 1 },     // in rifle hits
  barrelSquadLoss: { value: 0.2, min: 0, max: 1, step: 0.05 },  // share of the squad lost running into one
  crateBite: { value: 1.5, min: 0.2, max: 10, step: 0.1 },      // an unopened crate costs a soldier for this many seconds of one rifle's fire left in it

  // Bosses
  bossHp: { value: 10, min: 1, max: 60, step: 0.5 },            // seconds of the expected squad's full fire
  bossFromSquad: { value: 0.8, min: 0, max: 1, step: 0.05 },    // the boss matches this share of the squad that reaches it
  bossHpGrow: { value: 0.12, min: 0, max: 3, step: 0.02 },      // more each level (share of level 1)
  bossStopDist: { value: 26, min: 12, max: 50, step: 1 },       // the squad halts this far from the boss
  bossWalk: { value: 1.3, min: 0, max: 6, step: 0.1 },          // the boss walks at the squad
  bossReach: { value: 5, min: 2, max: 15, step: 0.5 },          // and smashes it from this close
  bossHitEvery: { value: 1.6, min: 0.3, max: 6, step: 0.1 },
  bossHitLoss: { value: 0.12, min: 0.02, max: 1, step: 0.01 },
  slamEvery: { value: 5.2, min: 1.5, max: 15, step: 0.1 },      // seconds between red-zone slams
  slamWarn: { value: 1.2, min: 0.4, max: 3, step: 0.05 },       // the red zone shows this long first
  slamLoss: { value: 0.3, min: 0.05, max: 1, step: 0.05 },      // share of the squad a slam takes
  summonEvery: { value: 9, min: 3, max: 30, step: 0.5 },
  summonCount: { value: 4, min: 0, max: 20, step: 1 },

  // Rewards and the shop
  killCoin: { value: 1, min: 0, max: 10, step: 1 },
  levelBonus: { value: 40, min: 0, max: 400, step: 5 },
  starBonus: { value: 25, min: 0, max: 200, step: 5 },
  upgradeCost: { value: 60, min: 10, max: 1000, step: 5 },      // price of the next level is this x (level + 1) ^ 1.5

  // The camera
  camBack: { value: 7.2, min: 4, max: 25, step: 0.5 },
  camHeight: { value: 6.2, min: 3, max: 20, step: 0.5 },
  camFov: { value: 70, min: 40, max: 100, step: 1 },
  camZoom: { value: 0.06, min: 0, max: 0.3, step: 0.01 },       // pulls back this much per drawn soldier
};
