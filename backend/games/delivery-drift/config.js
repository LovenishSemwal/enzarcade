// PROTOTYPE - NOT FOR PRODUCTION
// Question: is drifting to keep a wobbling parcel stack alive fun enough to want one more run?
// Date: 2026-11-26
// Every tuning value lives here, each with value, min, max and step. The game reads them live
// through tune.<name> (index.html); the tweak panel, an add-on, writes them back here.
window.CONFIG = {
  seed: 1, // every gameplay random call reads rng(), seeded from this (or ?seed= in the address)
  volume: { value: 0.6, min: 0, max: 1, step: 0.05 },
  musicVolume: { value: 0.3, min: 0, max: 1, step: 0.05 },

  // The clock
  startTime: { value: 90, min: 20, max: 300, step: 5 },         // seconds at the start of a run
  deliveryTimeBase: { value: 4, min: 0, max: 20, step: 0.5 },   // seconds a delivery adds
  deliveryTimePerM: { value: 0.045, min: 0, max: 0.2, step: 0.005 }, // plus this many per metre of the leg
  driftDeliveryTime: { value: 2.5, min: 0, max: 10, step: 0.5 }, // extra seconds for delivering while drifting
  reloadTime: { value: 6, min: 0, max: 20, step: 1 },           // seconds for getting back to the depot
  timeWarn: { value: 10, min: 3, max: 30, step: 1 },            // the clock turns red and ticks below this
  maxTime: { value: 150, min: 30, max: 600, step: 10 },         // the clock never holds more than this
  overtimeSeconds: { value: 30, min: 5, max: 120, step: 5 },    // reward ad: seconds added when the clock runs out (once a run)
  overtimeOfferSeconds: { value: 7, min: 3, max: 20, step: 1 }, // how long that offer waits before the run ends
  adUpgradeShare: { value: 0.5, min: 0, max: 1, step: 0.05 },   // reward ad finishes an upgrade once you have this share of its price

  // The van (metres and seconds)
  maxSpeed: { value: 27, min: 10, max: 50, step: 1 },           // top speed, m/s (27 is about 100 km/h)
  accel: { value: 15, min: 4, max: 40, step: 0.5 },             // m/s² from rest
  brakeDecel: { value: 28, min: 8, max: 60, step: 1 },          // braking
  reverseMax: { value: 7, min: 2, max: 20, step: 0.5 },
  drag: { value: 0.12, min: 0, max: 1, step: 0.01 },            // speed lost per second at no throttle
  steerRate: { value: 2.0, min: 0.5, max: 4, step: 0.05 },      // turning at full lock, rad/s
  steerSmooth: { value: 9, min: 2, max: 30, step: 0.5 },        // how fast the wheel follows the keys
  yawSmooth: { value: 10, min: 2, max: 30, step: 0.5 },         // how fast the van swings round
  gripNormal: { value: 8.5, min: 2, max: 20, step: 0.1 },       // sideways grip: how fast slide dies, per second
  gripHandbrake: { value: 3.2, min: 0.5, max: 10, step: 0.1 },  // with the handbrake on
  gripTransfer: { value: 0.6, min: 0, max: 1, step: 0.05 },     // share of the slide that turns into forward speed
  handbrakeDrag: { value: 0.35, min: 0, max: 2, step: 0.05 },   // speed lost per second while sliding on the handbrake
  handbrakeFlick: { value: 0.6, min: 0, max: 3, step: 0.05 },   // yaw kick when the handbrake goes on
  handbrakeYaw: { value: 1.25, min: 1, max: 2.5, step: 0.05 },  // steering boost while sliding
  highSpeedSteer: { value: 0.68, min: 0, max: 1, step: 0.05 },  // how much steering is lost at top speed

  // Drifting: score, chains and boost
  driftMinSlip: { value: 0.3, min: 0.1, max: 1, step: 0.01 },   // slip angle that counts as a drift, radians
  driftMinSpeed: { value: 9, min: 3, max: 20, step: 0.5 },
  driftScore: { value: 28, min: 1, max: 60, step: 1 },          // points per radian-metre-per-second-second
  driftBankMin: { value: 40, min: 0, max: 300, step: 5 },       // a drift under this scores nothing
  driftEndDelay: { value: 0.3, min: 0.05, max: 1, step: 0.01 }, // straight for this long ends the drift
  chainWindow: { value: 4, min: 1, max: 10, step: 0.5 },        // seconds to start the next drift and keep the chain
  chainMax: { value: 5, min: 1, max: 10, step: 1 },
  boostCharge: { value: 0.9, min: 0.2, max: 4, step: 0.1 },     // seconds of drifting for a boost on exit
  boostPower: { value: 7, min: 0, max: 20, step: 0.5 },         // m/s added when the boost fires
  boostTime: { value: 1.2, min: 0.2, max: 4, step: 0.1 },
  boostAccel: { value: 22, min: 0, max: 60, step: 1 },
  boostTopMul: { value: 1.22, min: 1, max: 2, step: 0.01 },     // top speed while boosting
  driftCoinDiv: { value: 40, min: 5, max: 200, step: 5 },       // drift points per coin

  // The parcel stack: springs on the roof, each level on the one below
  stackStart: { value: 3, min: 1, max: 8, step: 1 },            // parcels in the first load
  stackPerLoad: { value: 1, min: 0, max: 3, step: 1 },          // more on every reload
  stackCap: { value: 9, min: 3, max: 14, step: 1 },
  stackK: { value: 55, min: 10, max: 200, step: 1 },            // spring to the level below
  stackKRoof: { value: 80, min: 10, max: 300, step: 1 },        // spring to the roof rack
  stackKUp: { value: 14, min: 0, max: 80, step: 1 },            // the level above pulling back
  stackDamp: { value: 5.5, min: 0, max: 20, step: 0.1 },
  stackLatGain: { value: 0.42, min: 0, max: 2, step: 0.01 },     // how much of a sideways jolt reaches the stack
  stackLonGain: { value: 0.4, min: 0, max: 2, step: 0.01 },     // and of a forward or back jolt
  stackHeightGain: { value: 0.13, min: 0, max: 0.6, step: 0.01 },// taller levels feel it more
  slipLimit: { value: 0.5, min: 0.1, max: 1.5, step: 0.01 },   // sideways slip between two levels that sends them flying, metres
  rackLimit: { value: 0.1, min: 0, max: 0.4, step: 0.01 },      // more slip allowed per Roof Rack level (share)
  rackSoften: { value: 0.09, min: 0, max: 0.4, step: 0.01 },    // jolts softened per Roof Rack level (share)
  graceBoost: { value: 0.3, min: 0, max: 1, step: 0.05 },       // extra slip allowed at the very start of a run, fading out
  graceTime: { value: 25, min: 0, max: 90, step: 1 },           // seconds that fade takes
  fallKick: { value: 3.2, min: 0, max: 10, step: 0.1 },         // m/s outward when a stack comes off

  // Deliveries
  deliverRadius: { value: 6, min: 2, max: 15, step: 0.5 },      // metres from the ring's centre
  deliverScore: { value: 100, min: 0, max: 1000, step: 10 },
  deliverCoins: { value: 22, min: 0, max: 200, step: 1 },
  routeLegMin: { value: 45, min: 10, max: 200, step: 5 },       // first leg length, metres
  routeLegGrow: { value: 12, min: 0, max: 60, step: 1 },        // longer legs on every reload
  routeLegMax: { value: 150, min: 40, max: 400, step: 5 },
  depotRadius: { value: 7, min: 3, max: 20, step: 0.5 },

  // The town
  trafficCount: { value: 14, min: 0, max: 40, step: 1 },
  trafficSpeed: { value: 9, min: 2, max: 20, step: 0.5 },
  conesCount: { value: 36, min: 0, max: 120, step: 1 },
  crashSpeed: { value: 6, min: 2, max: 20, step: 0.5 },         // m/s into a wall that counts as a crash
  wallBounce: { value: 0.28, min: 0, max: 1, step: 0.02 },
  wallFriction: { value: 0.85, min: 0.3, max: 1, step: 0.01 },

  // The camera
  camDist: { value: 7.8, min: 4, max: 20, step: 0.5 },
  camHeight: { value: 3.5, min: 1, max: 12, step: 0.1 },
  camLag: { value: 5, min: 1, max: 20, step: 0.5 },
  camDriftFollow: { value: 0.55, min: 0, max: 1, step: 0.05 },  // how far the camera swings out with the slide

  // The garage: price of the next level is upgradeCost x (level + 1)^1.5
  upgradeCost: { value: 90, min: 10, max: 1000, step: 10 },
};
