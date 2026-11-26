// PROTOTYPE - NOT FOR PRODUCTION
// Question: is timing the drop fun enough to want one more tower to grow the city?
// Date: 2026-11-26
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
  musicVolume: { value: 0.35, min: 0, max: 1, step: 0.05 },   // music level under the effects

  // Floors (metres)
  floorH: { value: 2.6, min: 1.5, max: 5, step: 0.1 },         // height of one floor
  floorD: { value: 5, min: 3, max: 8, step: 0.1 },             // depth of a floor (towards the camera)
  lobbyH: { value: 3.4, min: 2, max: 6, step: 0.1 },           // the ground floor that starts every tower

  // The swing: the hook swings left and right over the lot
  swingAmp: { value: 2.3, min: 0.5, max: 8, step: 0.1 },       // swing reach at the first floor, metres each side
  swingAmpGrow: { value: 0.13, min: 0, max: 0.5, step: 0.01 }, // extra reach per floor built
  swingAmpMax: { value: 5.0, min: 1, max: 10, step: 0.1 },     // the most reach it ever gets
  swingFreq: { value: 0.4, min: 0.1, max: 1.5, step: 0.01 },   // swings per second at the first floor
  swingFreqGrow: { value: 0.009, min: 0, max: 0.05, step: 0.001 }, // faster per floor
  swingFreqMax: { value: 0.74, min: 0.2, max: 2, step: 0.01 },
  driftFrom: { value: 7, min: 0, max: 40, step: 1 },           // from this floor the trolley also drifts along the jib
  driftGrow: { value: 0.12, min: 0, max: 0.5, step: 0.01 },    // drift reach per floor past driftFrom, metres
  driftMax: { value: 1.8, min: 0, max: 8, step: 0.1 },
  hang: { value: 12, min: 3, max: 15, step: 0.1 },            // cable length from the hook to the floor's roof
  dropGap: { value: 5.5, min: 2, max: 15, step: 0.1 },         // clear air between a hanging floor and the tower top

  // The drop and the landing
  gravity: { value: 32, min: 5, max: 80, step: 1 },            // m/s² (snappier than real)
  carry: { value: 0.12, min: 0, max: 1, step: 0.05 },          // share of the swing's speed a dropped floor keeps
  perfectTol: { value: 0.34, min: 0.05, max: 1.5, step: 0.01 },// within this many metres of centre: perfect, it snaps
  fallFrac: { value: 0.5, min: 0.2, max: 1, step: 0.05 },      // off by more than this share of a floor's width: it falls
  nextFloorDelay: { value: 0.45, min: 0, max: 2, step: 0.05 }, // seconds before the next floor swings in

  // The tower's sway
  swayFreq: { value: 0.32, min: 0.05, max: 1.5, step: 0.01 },  // sways per second
  swayPerFloor: { value: 0.012, min: 0, max: 0.1, step: 0.001 },// metres of sway each good floor adds
  swayPerOff: { value: 0.22, min: 0, max: 1, step: 0.01 },     // metres of sway added per metre off centre
  swayPerLean: { value: 0.12, min: 0, max: 1, step: 0.01 },    // sway per metre the tower leans overall
  swayPerfect: { value: 0.72, min: 0, max: 1, step: 0.01 },    // a perfect drop keeps this share of the sway
  swayMax: { value: 2.6, min: 0.2, max: 6, step: 0.1 },

  // Runs, residents and the city
  lives: { value: 3, min: 1, max: 9, step: 1 },                // missed floors before the tower tops out
  lastChanceSeconds: { value: 7, min: 3, max: 20, step: 1 },   // how long the extra-hat offer waits before the tower tops out
  resBase: { value: 8, min: 1, max: 50, step: 1 },             // residents a good floor brings
  resPerfect: { value: 2, min: 1, max: 5, step: 0.1 },         // a perfect floor brings this many times more
  resCombo: { value: 0.5, min: 0, max: 2, step: 0.05 },        // each perfect in a row adds this share again
  roofBonus: { value: 4, min: 0, max: 20, step: 1 },           // residents per floor added when the roof goes on (x floors / 10)

  // The camera
  camDist: { value: 38, min: 15, max: 80, step: 1 },           // metres from the lot
  camLift: { value: 5, min: -10, max: 20, step: 0.5 },          // look point above the tower top
};
