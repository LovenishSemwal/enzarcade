// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// Every tuning value lives here, each with value, min, max and step. The game reads them live through tune.<name>.
window.CONFIG = {
  seed: 7, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
  musicVolume: { value: 0.28, min: 0, max: 1, step: 0.05 },

  // The bike (metres and seconds); the garage upgrades add to these
  power: { value: 14, min: 6, max: 30, step: 0.5 },             // drive, m/s² near standstill
  topSpeed: { value: 23, min: 12, max: 40, step: 0.5 },         // top speed on the throttle alone
  grip: { value: 1.45, min: 0.6, max: 3, step: 0.05 },          // tyre friction
  airTorque: { value: 13, min: 4, max: 30, step: 0.5 },         // how hard a lean rotates the bike in the air, rad/s²
  boostPush: { value: 20, min: 5, max: 50, step: 1 },           // extra acceleration while boosting
  boostTop: { value: 10, min: 2, max: 25, step: 0.5 },          // extra top speed while boosting
  boostTank: { value: 100, min: 40, max: 300, step: 5 },        // the boost tank
  boostBurn: { value: 26, min: 5, max: 80, step: 1 },           // tank units used per second of boosting
  landClean: { value: 26, min: 10, max: 50, step: 1 },          // degrees off the slope that still counts as a clean landing
  landPerfect: { value: 9, min: 2, max: 20, step: 1 },          // and a perfect one

  // Tricks and landings: what the air earns, and what a landing keeps
  flipCharge: { value: 16, min: 2, max: 60, step: 1 },          // pending boost earned per full flip
  airCharge: { value: 1.6, min: 0, max: 8, step: 0.1 },         // pending boost per second of air (grows with time up to 5 s)
  cleanKeep: { value: 1.0, min: 0, max: 1.5, step: 0.05 },      // share of the pending boost a clean landing banks
  perfectKeep: { value: 1.5, min: 1, max: 3, step: 0.05 },      // and a perfect one
  sloppyLose: { value: 0.35, min: 0, max: 1, step: 0.05 },      // share of the tank a sloppy landing loses (the pending charge is lost too)
  flipPoints: { value: 400, min: 50, max: 2000, step: 50 },     // score per flip
  airPoints: { value: 120, min: 0, max: 600, step: 10 },        // score per second of air
  comboMax: { value: 5, min: 1, max: 10, step: 1 },             // landing combo multiplier cap
  coinValue: { value: 1, min: 1, max: 10, step: 1 },
  crashPenalty: { value: 4, min: 0, max: 20, step: 0.5 },       // seconds added to the stage time per crash

  // Stages and rewards
  scoreCoinDiv: { value: 150, min: 20, max: 1000, step: 10 },   // stunt points per coin at the end
  finishCoins: { value: 20, min: 0, max: 100, step: 5 },
  starCoins: { value: 15, min: 0, max: 60, step: 5 },
  adRespawnBoost: { value: 60, min: 0, max: 200, step: 5 },     // reward ad: boost you restart with, at the jump you crashed on
  adDoubleMax: { value: 400, min: 50, max: 2000, step: 50 },
  upgradeCost: { value: 90, min: 20, max: 500, step: 5 },       // base price of an upgrade (grows each level)
  camZoom: { value: 1, min: 0.6, max: 1.8, step: 0.05 },        // camera distance factor
};
