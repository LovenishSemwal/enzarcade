// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// Every tuning value lives here, each with value, min, max and step. The game reads them live.
// After changing physics or holes, run: node tools/solve.mjs  (proves every hole can still be finished)
(function (root) {
  root.CONFIG = {
    seed: 7,
    volume: { value: 0.6, min: 0, max: 1, step: 0.05 },

    // Ball
    minKick: { value: 4, min: 1, max: 12, step: 0.5 },          // speed of the softest kick, units/s
    maxKick: { value: 27, min: 12, max: 50, step: 1 },          // speed of a full-power kick, units/s
    rollFriction: { value: 3.4, min: 0.5, max: 12, step: 0.1 }, // steady slowing on grass, units/s²
    rollDrag: { value: 0.42, min: 0, max: 2, step: 0.02 },      // extra slowing per unit of speed, 1/s
    mudFriction: { value: 11, min: 2, max: 30, step: 0.5 },     // extra slowing in mud, units/s²
    boardBounce: { value: 0.7, min: 0.2, max: 1, step: 0.02 },  // speed kept off the pitch boards
    stopSpeed: { value: 0.35, min: 0.05, max: 1.5, step: 0.05 },// slower than this counts as stopped
    curveSpin: { value: 1.35, min: 0, max: 3, step: 0.05 },     // how hard a full bend turns the ball, radians/s per unit speed share
    spinDecay: { value: 1.15, min: 0.1, max: 4, step: 0.05 },   // how fast the bend dies, 1/s

    // Chip shots, air and ice
    gravity: { value: 20, min: 5, max: 40, step: 1 },           // units/s² (a space hole sets its own)
    chipLift: { value: 10, min: 4, max: 18, step: 0.5 },        // upward speed of a full chip
    chipSpeed: { value: 0.74, min: 0.3, max: 1, step: 0.02 },   // share of ground speed a chip keeps
    airDrag: { value: 0.16, min: 0, max: 1, step: 0.02 },       // slowing in the air, 1/s
    groundBounce: { value: 0.36, min: 0, max: 0.8, step: 0.02 },// height speed kept when it lands
    iceGrip: { value: 0.14, min: 0.02, max: 1, step: 0.02 },    // share of grass friction on ice

    // Aiming
    dragFull: { value: 240, min: 80, max: 500, step: 10 },      // drag length for full power, HUD pixels (1280x720)
    dragDead: { value: 26, min: 5, max: 80, step: 1 },          // shorter drags cancel the kick
    fullAimTime: { value: 2.2, min: 0.5, max: 4, step: 0.1 },   // seconds the Full Aim helper shows (each world sets the normal line)
    keyTurn: { value: 1.2, min: 0.2, max: 4, step: 0.1 },       // arrow-key aim speed, radians/s

    rewardShots: { value: 2, min: 1, max: 5, step: 1 },         // extra kicks for watching an ad
    failsToSkip: { value: 3, min: 1, max: 10, step: 1 },        // failures on a hole before the skip offer
    dailyCoins: { value: 120, min: 10, max: 1000, step: 10 },    // daily hole prize, plus 20 per streak day
    chestCoins: { value: 60, min: 10, max: 500, step: 10 },      // the once-a-day chest (watch an ad)
    adEveryHoles: { value: 3, min: 1, max: 10, step: 1 },       // ask the site for an ad break after this many holes
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CONFIG;
})(typeof window !== 'undefined' ? window : this);
