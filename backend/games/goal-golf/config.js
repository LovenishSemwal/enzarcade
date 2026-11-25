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

    // Aiming
    dragFull: { value: 240, min: 80, max: 500, step: 10 },      // drag length for full power, HUD pixels (1280x720)
    dragDead: { value: 26, min: 5, max: 80, step: 1 },          // shorter drags cancel the kick
    previewTime: { value: 0.5, min: 0.1, max: 2, step: 0.05 },  // seconds of flight the dotted line shows
    keyTurn: { value: 1.2, min: 0.2, max: 4, step: 0.1 },       // arrow-key aim speed, radians/s

    rewardShots: { value: 2, min: 1, max: 5, step: 1 },         // extra kicks for watching an ad
    adEveryHoles: { value: 3, min: 1, max: 10, step: 1 },       // ask the site for an ad break after this many holes
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.CONFIG;
})(typeof window !== 'undefined' ? window : this);
