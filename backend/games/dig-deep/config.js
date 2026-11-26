// PROTOTYPE - NOT FOR PRODUCTION
// Question: is one more block deeper, with the tank nearly dry and a rare ore glinting, a gamble players keep taking?
// Date: 2026-11-26
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name>. After changing the economy, run: node tools/bot.mjs (digs to the core and prints the time).
(function (root) {
  root.CONFIG = {
    seed: 1, // the mine is generated from this (or ?seed= in the address)
    volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
    // the rig
    gravity: { value: 20, min: 5, max: 40, step: 1 },            // m/s² while not thrusting
    driveSpeed: { value: 4.4, min: 1, max: 12, step: 0.1 },      // m/s on the ground, before engine upgrades
    driveAccel: { value: 22, min: 4, max: 60, step: 1 },         // m/s² towards the drive speed
    thrust: { value: 34, min: 10, max: 80, step: 1 },            // m/s² upwards while Up is held
    climbSpeed: { value: 5.2, min: 2, max: 15, step: 0.1 },      // most m/s upwards, before engine upgrades
    fallHurtSpeed: { value: 9, min: 3, max: 30, step: 0.5 },     // landing faster than this hurts the hull
    fallDamage: { value: 7, min: 0, max: 30, step: 0.5 },        // hull lost per m/s above that
    // drilling: seconds per block of each rock at the first drill
    drillLoam: { value: 0.28, min: 0.05, max: 3, step: 0.01 },
    drillClay: { value: 0.45, min: 0.05, max: 3, step: 0.01 },
    drillStone: { value: 0.75, min: 0.05, max: 4, step: 0.01 },
    drillGranite: { value: 1.1, min: 0.05, max: 5, step: 0.05 },
    drillCrystal: { value: 0.95, min: 0.05, max: 5, step: 0.05 },
    drillBasalt: { value: 1.3, min: 0.05, max: 5, step: 0.05 },
    drillObsidian: { value: 1.8, min: 0.05, max: 6, step: 0.05 },
    drillShell: { value: 2.0, min: 0.05, max: 6, step: 0.05 },
    drillPerLevel: { value: 0.45, min: 0, max: 2, step: 0.05 },  // each drill level digs this much faster (x1.45, x1.9 ...)
    // fuel, per second
    fuelIdle: { value: 0.12, min: 0, max: 2, step: 0.01 },
    fuelDrive: { value: 0.5, min: 0, max: 4, step: 0.05 },
    fuelDrill: { value: 1.15, min: 0, max: 6, step: 0.05 },
    fuelThrust: { value: 1.35, min: 0, max: 6, step: 0.05 },
    fuelBase: { value: 100, min: 20, max: 500, step: 5 },        // tank size before upgrades
    hullBase: { value: 100, min: 20, max: 500, step: 5 },        // hull before upgrades
    cargoBase: { value: 8, min: 2, max: 40, step: 1 },           // ore the bay holds before upgrades
    // dangers
    gasDamage: { value: 26, min: 0, max: 100, step: 1 },         // a gas pocket's burst, plus a little per metre of depth
    lavaDps: { value: 34, min: 0, max: 200, step: 1 },           // hull per second while touching lava
    gasFrom: { value: 24, min: 0, max: 200, step: 1 },           // the first gas pockets, in metres
    lavaFrom: { value: 96, min: 0, max: 240, step: 1 },          // the first lava, in metres
    oreChance: { value: 0.13, min: 0.02, max: 0.5, step: 0.01 }, // share of rock cells holding ore
    // the Depot
    fuelPrice: { value: 0.35, min: 0, max: 5, step: 0.05 },      // money per litre
    repairPrice: { value: 1.1, min: 0, max: 10, step: 0.1 },     // money per hull point
    freeFuel: { value: 35, min: 0, max: 100, step: 5 },          // a broke rig is always given this much
    freeHull: { value: 0.4, min: 0, max: 1, step: 0.05 },        // a broke rig is always patched up to this share of its hull
    upgradeGrowth: { value: 2.2, min: 1.2, max: 4, step: 0.05 }, // each upgrade level costs this much more
    towLoss: { value: 0.5, min: 0, max: 1, step: 0.05 },         // share of the bay lost when towed up dry
    heartBonus: { value: 5000, min: 0, max: 50000, step: 500 },  // paid for reaching the Planet Heart
    // reward ads (only inside the website, only when it has one ready)
    secondLifeHull: { value: 0.6, min: 0.1, max: 1, step: 0.05 },// a second life gives back this share of the hull
    offerSeconds: { value: 8, min: 3, max: 20, step: 1 },        // how long a second-life or fuel offer waits
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CONFIG;
})(typeof window !== 'undefined' ? window : this);
