// PROTOTYPE - NOT FOR PRODUCTION
// Question: is dropping turret floors onto a tower while zombies climb it a defence worth playing level after level?
// Date: 2026-11-27
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
  musicVolume: { value: 0.3, min: 0, max: 1, step: 0.05 },

  // The crane (a supply helicopter) and the drop
  swingPeriod: { value: 4.2, min: 0.8, max: 8, step: 0.1 },       // seconds for one swing there and back, on the first floor
  swingPeriodMin: { value: 2.4, min: 0.6, max: 8, step: 0.05 },  // it speeds up with every floor, down to this
  swingSpeedup: { value: 0.07, min: 0, max: 0.3, step: 0.005 },  // seconds off the period per floor built
  swingReach: { value: 0.6, min: 0.4, max: 2, step: 0.05 },      // how far it swings past the tower's edge, in tower widths over two
  perfectTol: { value: 0.42, min: 0.02, max: 0.6, step: 0.01 },   // a drop this close to centred is perfect, in metres
  perfectGrow: { value: 0.3, min: 0, max: 1.5, step: 0.05 },      // a perfect after the first in a row widens the floor by this much
  minOverlap: { value: 0.9, min: 0.2, max: 3, step: 0.1 },        // less than this overlap and the floor is a miss
  dropGravity: { value: 36, min: 10, max: 80, step: 1 },
  reloadTime: { value: 0.7, min: 0.1, max: 3, step: 0.05 },       // between a drop and the next floor swinging in
  maxFloors: { value: 14, min: 4, max: 30, step: 1 },

  // The tower
  baseSize: { value: 5.4, min: 3, max: 9, step: 0.1 },            // width and depth of the first floors
  floorHeight: { value: 1.9, min: 1.2, max: 3, step: 0.05 },
  floorHp: { value: 260, min: 20, max: 2000, step: 5 },           // a full-size floor, before upgrades
  startFloors: { value: 2, min: 1, max: 5, step: 1 },             // gatling floors already built when a level starts
  startCoins: { value: 90, min: 0, max: 500, step: 5 },
  floorCost: { value: 40, min: 5, max: 400, step: 1 },            // the first floor you drop
  floorCostGrow: { value: 1.12, min: 1, max: 1.6, step: 0.01 },   // each floor after costs this much more
  lives: { value: 10, min: 1, max: 50, step: 1 },                 // zombies that reach the top cost lives
  upgradeCost: { value: 40, min: 5, max: 400, step: 1 },
  upgradeGrow: { value: 1.6, min: 1, max: 3, step: 0.05 },
  upgradePower: { value: 0.4, min: 0.05, max: 1, step: 0.05 },    // each upgrade level adds this share of damage
  upgradeMax: { value: 4, min: 1, max: 10, step: 1 },
  repairPerHp: { value: 0.22, min: 0.01, max: 2, step: 0.01 },    // coins to put one hit point back
  sellBack: { value: 0.6, min: 0, max: 1, step: 0.05 },
  perfectHeal: { value: 0.25, min: 0, max: 1, step: 0.05 },       // every floor heals this share on a perfect drop
  perfectPower: { value: 0.12, min: 0, max: 0.5, step: 0.01 },    // a perfect floor hits this much harder, per perfect in the row (to 3)

  // Turrets: damage per shot, shots per second, range in metres
  gunDmg: { value: 3.6, min: 0.5, max: 60, step: 0.1 },
  gunRate: { value: 8, min: 1, max: 30, step: 0.5 },
  gunRange: { value: 13, min: 4, max: 40, step: 0.5 },
  cannonDmg: { value: 42, min: 5, max: 400, step: 1 },
  cannonRate: { value: 0.75, min: 0.2, max: 4, step: 0.05 },
  cannonRange: { value: 16, min: 4, max: 40, step: 0.5 },
  cannonSplash: { value: 2.5, min: 0.5, max: 8, step: 0.1 },
  flameDps: { value: 30, min: 2, max: 300, step: 1 },
  flameRange: { value: 5.5, min: 2, max: 14, step: 0.1 },
  teslaDmg: { value: 17, min: 2, max: 200, step: 1 },
  teslaRate: { value: 1.1, min: 0.2, max: 5, step: 0.05 },
  teslaRange: { value: 10.5, min: 3, max: 30, step: 0.5 },
  teslaChain: { value: 4, min: 1, max: 10, step: 1 },
  sniperDmg: { value: 95, min: 10, max: 800, step: 5 },
  sniperRate: { value: 0.55, min: 0.1, max: 3, step: 0.05 },
  sniperRange: { value: 30, min: 8, max: 80, step: 1 },
  bulletSpeed: { value: 60, min: 20, max: 160, step: 5 },

  // Zombies: hit points, climbing speed (metres per second), bite damage per second on a floor
  groundSpeed: { value: 3.4, min: 0.5, max: 10, step: 0.1 },      // running in across the plaza
  walkerHp: { value: 40, min: 5, max: 800, step: 1 },
  walkerSpeed: { value: 1.25, min: 0.2, max: 6, step: 0.05 },
  walkerDps: { value: 9, min: 1, max: 300, step: 1 },
  runnerHp: { value: 32, min: 5, max: 800, step: 1 },
  runnerSpeed: { value: 3.2, min: 0.4, max: 10, step: 0.1 },
  houndHp: { value: 26, min: 5, max: 800, step: 1 },
  houndSpeed: { value: 3.8, min: 0.4, max: 12, step: 0.1 },
  bruteHp: { value: 420, min: 50, max: 5000, step: 10 },
  bruteSpeed: { value: 0.75, min: 0.2, max: 4, step: 0.05 },
  bruteDps: { value: 45, min: 5, max: 600, step: 1 },
  hpPerWave: { value: 0.15, min: 0, max: 1, step: 0.01 },         // each wave's zombies have this much more health
  hpPerLevel: { value: 0.2, min: 0, max: 2, step: 0.05 },
  wavesPerLevel: { value: 7, min: 2, max: 20, step: 1 },          // before the boss wave
  waveSize: { value: 6, min: 1, max: 40, step: 1 },               // zombies in the first wave of the first level
  waveGrow: { value: 2.3, min: 0, max: 8, step: 0.1 },
  levelGrow: { value: 1.4, min: 0, max: 12, step: 0.5 },
  spawnGap: { value: 0.55, min: 0.1, max: 3, step: 0.05 },        // seconds between zombies in a wave
  maxAlive: { value: 44, min: 8, max: 80, step: 1 },
  waveBreak: { value: 9, min: 2, max: 30, step: 1 },              // seconds to build between waves

  // Bosses
  bossHp: { value: 2600, min: 200, max: 30000, step: 50 },
  bossHpGrow: { value: 0.55, min: 0, max: 3, step: 0.05 },
  bossSpeed: { value: 0.75, min: 0.2, max: 3, step: 0.05 },
  bossDps: { value: 70, min: 5, max: 600, step: 5 },
  bossLeak: { value: 5, min: 1, max: 20, step: 1 },               // lives lost if it reaches the top
  slamEvery: { value: 6, min: 2, max: 20, step: 0.5 },            // the boss smashes the floor it holds, hitting the ones next to it too

  // Rewards and the shop
  killCoin: { value: 5, min: 0, max: 30, step: 1 },
  waveBonus: { value: 28, min: 0, max: 200, step: 5 },
  levelBonus: { value: 40, min: 0, max: 400, step: 5 },
  starBonus: { value: 25, min: 0, max: 200, step: 5 },
  shopCost: { value: 60, min: 10, max: 1000, step: 5 },           // price of the next shop level is this x (level + 1) ^ 1.5
  freeTurrets: { value: 2, min: 0, max: 10, step: 1 },            // reward ads per level

  // The camera
  camFov: { value: 40, min: 25, max: 70, step: 1 },
  camElev: { value: 20, min: 5, max: 50, step: 1 },               // degrees above the ground
  camFit: { value: 1.0, min: 0.8, max: 1.6, step: 0.02 },        // how loosely the tower and sky are framed
};
