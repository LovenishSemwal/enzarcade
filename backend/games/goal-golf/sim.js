// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// The holes and the ball physics, with no drawing: the game and tools/solve.mjs run the same code,
// so every hole is proven finishable. World units are roughly metres; the goal is at -z; y is height.
(function (root) {
  'use strict';
  const BALL_R = 0.36, POST_R = 0.18, GOAL_DEPTH = 1.9, BAR_H = 2.5;

  // walls [x,z,width,depth,turn]            ad boards (a chip clears them)
  // tall  [x,z,width,depth,turn]            high fences (nothing clears them: bend round)
  // movers [x,z,width,depth,travel,speed,phase]   boards sliding sideways
  // keepers [x,z,travel,speed,phase]        keepers shuffling to a rhythm
  // smart [x,z,range,speed]                 keepers that read your shot (bend fools them)
  // boss [x,z,range,speed]                  a world's boss keeper: bigger, faster
  // chasers [x,z,range,speed]               defenders who follow the ball
  // jumpers [x,z,speed,phase]               defenders who jump: roll under at the right time
  // mills [x,z,arm,turnSpeed,phase]         windmills
  // dummies [x,z]                           training mannequins (a high chip clears them)
  // mud [x,z,r]  ice [x,z,r]                slow patches, slippery patches
  // bumpers [x,z,r]                         springy bumpers
  // ramps [x,z,width,depth]                 a fast ball takes off
  // cars [z,speed,phase]                    traffic crossing the pitch
  // portals [ax,az,bx,bz]                   in at a, out at b
  // wind [ax,az]  g: gravity (space is floaty)
  const S = (name, tip, par, w, len, start, goal, extra) => Object.assign({ name, tip, par, shots: par + 1, w, len, start, goal: { x: goal[0], w: goal[1] } }, extra || {});

  const WORLDS = [
    { id: 'stadium', name: 'Stadium', aim: 0.44 },
    { id: 'street', name: 'Street', aim: 0.36 },
    { id: 'coast', name: 'Beach & Snow', aim: 0.3 },
    { id: 'space', name: 'Space', aim: 0.25 },
  ];

  const HOLES = [
    // ---------------- Stadium: bend, chip, timing ----------------
    S('Kick-Off', 'Drag back from anywhere, then let go to kick.', 2, 13, 24, [-3.2, 8.5], [2.2, 4]),
    S('Bend It', 'A wall is in the way. Slide the BEND bar and curl round it.', 2, 13, 24, [0, 8.5], [0, 3.8], { tall: [[0, -1, 5.6, 0.7, 0]] }),
    S('Chip Shot', 'No way round. Switch to CHIP and lift it over the boards.', 2, 12, 24, [0, 8.5], [0, 3.8], { walls: [[0, 0, 12, 0.7, 0]] }),
    S('Far Corner', 'Bank it off the boards, or chip the corner.', 2, 14, 26, [-4, 9], [4.2, 3.2], { walls: [[1.4, -3, 8, 0.7, -0.35]], tall: [[-5, -7.5, 4.4, 0.7, 0.5]] }),
    S('The Keeper', 'Wait for the keeper to move, then strike.', 2, 13, 26, [0, 9], [0, 4], { keepers: [[0, -11.2, 1.5, 1.8, 0]], walls: [[-4.2, -3, 4.4, 0.7, 0.2]] }),
    S('Dog Leg', 'Two fences, two turns. A good first kick matters.', 3, 13, 30, [-3.5, 11], [-3, 3.8], { tall: [[-2.4, 4, 8.2, 0.8, 0], [2.4, -5, 8.2, 0.8, 0]] }),
    S('Windmill', 'Time your kick between the sails, or chip over them.', 2, 13, 28, [0, 10], [0, 3.8], { mills: [[0, 0, 3.1, 1.2, 0.3]], tall: [[-5, 0, 3.4, 0.8, 0], [5, 0, 3.4, 0.8, 0]] }),
    S('Training Ground', 'Thread the mannequins or go over the top.', 2, 14, 28, [0, 10.5], [0, 3.6], { dummies: [[-3, 3], [0, 2.2], [3, 3], [-1.5, -2], [1.5, -2], [-4, -6], [0, -6.4], [4, -6]] }),
    S('Jump Wall', 'The defenders jump. Roll it under them.', 2, 12, 26, [0, 9.5], [0, 3.8], { jumpers: [[-3.6, -1, 3, 0], [-1.2, -1, 3, 1.4], [1.2, -1, 3, 2.8], [3.6, -1, 3, 4.2]], keepers: [[0, -11.4, 1.3, 1.6, 1]] }),
    S('Muddy Midfield', 'Mud kills your speed. Fly over it.', 3, 14, 30, [0, 11.5], [0, 3.8], { mud: [[-3, 2, 3.2], [3, -1, 3.2], [-0.6, -6, 2.6]], walls: [[3.6, 5, 4.4, 0.7, 0]], keepers: [[0, -13.2, 1.4, 2, 1.2]] }),
    S('Sliding Doors', 'The boards never stop. Read their rhythm.', 2, 13, 30, [0, 11.5], [0, 3.6], { movers: [[0, 3.5, 5.2, 0.7, 3.9, 1.2, 0], [0, -4, 5.2, 0.7, 3.9, 1.45, 2.4]] }),
    S('Boss: The Captain', 'He reads your shot. Bend it late to fool him.', 3, 14, 30, [0, 11.5], [0, 5], { boss: [[0, -13, 2.4, 4.2]], jumpers: [[-1.4, -3, 2.6, 0], [1.4, -3, 2.6, 2]], tall: [[-5.4, -3, 3.2, 0.7, 0], [5.4, -3, 3.2, 0.7, 0]] }),

    // ---------------- Street: traffic, bumpers, ramps ----------------
    S('Crossing', 'Cars cross the pitch. Pick your gap.', 2, 13, 26, [0, 9], [0, 3.8], { cars: [[0, 6, 0]] }),
    S('Pinball Alley', 'Bumpers fire the ball back harder.', 2, 12, 26, [0, 9], [0, 3.6], { bumpers: [[-2.6, 2, 0.8], [2.4, -0.5, 0.8], [-0.4, -4, 0.8], [3.4, -7, 0.8], [-3.4, -7, 0.8]] }),
    S('First Ramp', 'Hit the ramp hard and jump the fence.', 2, 12, 28, [0, 10], [0, 3.8], { ramps: [[0, 2.8, 3.4, 2]], walls: [[0, -1, 12, 0.9, 0]], smart: [[0, -12.4, 1.5, 2.6]] }),
    S('Two Lanes', 'Two lanes of traffic, opposite ways.', 2, 14, 30, [0, 11], [0, 3.6], { cars: [[3, 6.5, 3], [-4, -7.5, 11]] }),
    S('Street Keeper', 'This keeper moves with your shot. Fool him with bend.', 2, 13, 26, [-2, 9], [0, 4.4], { smart: [[0, -11.2, 1.8, 3.6]], walls: [[2.6, 0, 5, 0.7, 0.3]] }),
    S('The Chaser', 'A defender follows the ball. Go past or over.', 2, 13, 28, [0, 10], [0, 3.8], { chasers: [[0, 1, 5, 3.4]], keepers: [[0, -12.3, 1.3, 2, 0.5]] }),
    S('Back Alley', 'Narrow gaps. Bank off the fences.', 3, 12, 32, [-3.5, 12.5], [3, 3.4], { tall: [[-2, 6, 8, 0.8, -0.2], [2, -1, 8, 0.8, 0.2], [-2, -8, 8, 0.8, -0.2]] }),
    S('Rooftop Jump', 'Two ramps. Carry your speed.', 3, 13, 32, [0, 12.5], [0, 3.6], { ramps: [[0, 6, 3.4, 2], [0, -4, 3.4, 2]], walls: [[0, 2.4, 13, 0.9, 0], [0, -7.6, 13, 0.9, 0]], bumpers: [[-4, -11, 0.8], [4, -11, 0.8]] }),
    S('Roundabout', 'Sails in the middle, traffic behind them.', 3, 15, 32, [0, 12.5], [0, 3.6], { mills: [[0, 3, 3.6, 1.4, 0]], cars: [[-5, 7.5, 5]], bumpers: [[-5.6, 3, 0.9], [5.6, 3, 0.9]] }),
    S('Bumper Gate', 'Slip through the gate. Mind the bounce.', 2, 12, 28, [0, 10], [0, 3.4], { bumpers: [[-4.6, 0, 0.9], [-2.6, 0, 0.9], [2.6, 0, 0.9], [4.6, 0, 0.9]], jumpers: [[0, 0, 3.4, 0.5]], smart: [[0, -12.4, 1.2, 3]] }),
    S('Rush Hour', 'Three lanes and two chasers.', 3, 15, 34, [0, 13.5], [0, 4], { cars: [[6, 7, 0], [0, -8.5, 7], [-6, 9, 13]], chasers: [[0, -11, 4.5, 2.6]] }),
    S('Boss: The Bouncer', 'Huge, fast and watching you. Use the ramp.', 3, 14, 32, [0, 12.5], [0, 5], { boss: [[0, -14, 2.5, 4.8]], ramps: [[0, -4.5, 3.6, 2]], walls: [[0, -8, 7, 0.9, 0]], cars: [[3, 7, 2]], bumpers: [[-5, -8, 1], [5, -8, 1]] }),

    // ---------------- Beach (wind, sand) ----------------
    S('Sea Breeze', 'The wind pushes the ball. Aim into it.', 2, 14, 26, [0, 9], [0, 3.8], { wind: [3.2, 0], keepers: [[0, -11.2, 1.4, 1.8, 0]] }),
    S('Sand Traps', 'Sand stops you dead. Chip over it.', 2, 13, 28, [0, 10], [0, 3.6], { mud: [[0, 2, 3], [-4, -2.5, 2.6], [4, -2.5, 2.6], [0, -7, 2.4]], wind: [-2, 0] }),
    S('Beach Wall', 'Wind plus a wall. Let the breeze bend it.', 2, 13, 26, [0, 9], [0, 3.6], { wind: [-4.2, 0], tall: [[-0.6, -1, 6, 0.7, 0]] }),
    S('Beach Ball', 'Springy balls everywhere.', 2, 13, 28, [0, 10], [0, 3.6], { bumpers: [[-3, 3, 1], [1.6, 0, 1], [-1.4, -4, 1], [3.6, -5.5, 1]], wind: [2.4, 1.2] }),
    S('High Tide', 'Headwind. Hit it low and hard, or chip early.', 3, 13, 32, [0, 12.5], [0, 3.6], { wind: [0, 3.4], walls: [[0, 1, 13, 0.7, 0]], jumpers: [[-2.4, -7, 3, 0], [0, -7, 3, 1.6], [2.4, -7, 3, 3.2]] }),
    S('Lifeguard', 'The lifeguard in goal misses nothing straight.', 2, 14, 28, [-3, 10], [0, 4.4], { smart: [[0, -12.2, 1.9, 4]], wind: [3, 0], mud: [[3, 1, 2.8]] }),
    // ---------------- Snow (ice) ----------------
    S('Black Ice', 'Ice keeps the ball sliding. Go gently.', 2, 13, 28, [0, 10], [0, 3.6], { ice: [[0, 0, 5.5]], bumpers: [[-2.4, -1, 0.8], [2.4, 1, 0.8]] }),
    S('Slalom', 'Weave through on the ice.', 2, 13, 30, [0, 11], [0, 3.6], { ice: [[0, 4, 4], [0, -5, 4]], dummies: [[-1.6, 5], [1.8, 1], [-1.8, -3], [1.6, -7], [4.4, 3], [-4.4, -5]] }),
    S('Snowdrift', 'Deep snow stops it. Ice sends it flying.', 3, 14, 32, [0, 12.5], [0, 3.6], { mud: [[-3.5, 4, 3], [3.5, -3, 3]], ice: [[3.5, 4, 3], [-3.5, -3, 3]], tall: [[0, -8, 6, 0.8, 0]], keepers: [[0, -14.2, 1.3, 2.2, 0]] }),
    S('Ski Jump', 'A ramp on ice. Do not miss it.', 2, 12, 30, [0, 11], [0, 3.8], { ice: [[0, 5, 4]], ramps: [[0, 2, 3.2, 2]], walls: [[0, -2.2, 12, 0.9, 0]], smart: [[0, -13.2, 1.4, 3]] }),
    S('Blizzard', 'Strong wind, sliding ice and moving boards.', 3, 14, 32, [0, 12.5], [0, 3.8], { wind: [-4.5, 0], ice: [[1, -2, 5]], movers: [[0, 2, 5, 0.7, 4, 1.3, 0.6]], jumpers: [[-1.3, -8, 3.2, 0], [1.3, -8, 3.2, 2.2]] }),
    S('Boss: The Yeti', 'The Yeti covers the whole goal. Time and bend.', 3, 14, 32, [0, 12.5], [0, 5], { boss: [[0, -14, 2.5, 5.2]], ice: [[0, -6, 4.5]], mills: [[0, 1, 3.2, 1.3, 0.4]], tall: [[-5.4, 1, 3.2, 0.8, 0], [5.4, 1, 3.2, 0.8, 0]], wind: [1.8, 0] }),

    // ---------------- Space: low gravity, portals ----------------
    S('Moonwalk', 'Low gravity. Chips fly a long way.', 2, 13, 28, [0, 10], [0, 3.6], { g: 11, walls: [[0, 2, 13, 0.7, 0], [0, -5, 13, 0.7, 0]] }),
    S('Wormhole', 'Roll into the blue ring, come out of the orange one.', 2, 13, 28, [0, 10], [0, 3.6], { g: 12, tall: [[0, 0, 13, 0.7, 0]], portals: [[-3.5, 3.5, 2.5, -4]] }),
    S('Asteroid Field', 'Bouncy rocks drift in your way.', 2, 14, 30, [0, 11], [0, 3.4], { g: 12, bumpers: [[-4, 4, 1], [0, 2.5, 0.9], [4, 4, 1], [-2.2, -2, 0.9], [2.2, -2, 0.9], [0, -6.5, 1]] }),
    S('Orbit', 'The sails spin fast out here.', 2, 13, 30, [0, 11], [0, 3.6], { g: 12, mills: [[0, 2, 3.4, 1.9, 0], [0, -6, 3, -1.7, 1]], tall: [[-5.2, 2, 3, 0.8, 0], [5.2, 2, 3, 0.8, 0]] }),
    S('Solar Wind', 'The solar wind is fierce.', 2, 14, 30, [0, 11], [0, 3.4], { g: 13, wind: [5, 0], smart: [[0, -13.2, 1.5, 3.8]], tall: [[2, -1, 5, 0.8, 0]] }),
    S('Twin Portals', 'Two rings. Only one helps.', 3, 14, 32, [0, 12.5], [0, 3.6], { g: 12, tall: [[0, 3, 14, 0.8, 0], [0, -6, 14, 0.8, 0]], portals: [[4.5, 6.5, -4, -1], [4, -2.5, -3, -9.5]] }),
    S('Meteor Run', 'Fast traffic in space.', 3, 14, 32, [0, 12.5], [0, 3.6], { g: 12, cars: [[5, 9, 0], [-1, -10, 9], [-7, 11, 4]], keepers: [[0, -14.2, 1.3, 2.6, 0]] }),
    S('Zero-G Gates', 'Chip through floating defenders.', 2, 13, 30, [0, 11], [0, 3.6], { g: 10, jumpers: [[-4, 1, 2.2, 0], [-2, 1, 2.2, 1], [0, 1, 2.2, 2], [2, 1, 2.2, 3], [4, 1, 2.2, 4]], movers: [[0, -6, 5.4, 0.7, 3.8, 1.6, 0]] }),
    S('Star Chaser', 'Two chasers hunt your ball.', 3, 15, 32, [0, 12.5], [0, 3.8], { g: 12, chasers: [[-2, 3, 5.5, 3.8], [2, -6, 5.5, 4.2]], bumpers: [[-5.8, -1, 1], [5.8, -1, 1]] }),
    S('Black Hole', 'Slippery space dust and one way through.', 3, 14, 34, [0, 13.5], [0, 3.6], { g: 12, ice: [[0, 1, 5.5]], tall: [[0, -3, 14, 0.8, 0]], portals: [[-4.5, 1, 3.5, -7]], smart: [[0, -15.2, 1.4, 3.8]] }),
    S('Final Frontier', 'Everything you have learnt.', 4, 15, 36, [0, 14.5], [0, 3.8], { g: 12, movers: [[0, 8, 5.2, 0.7, 4.4, 1.4, 0.7]], mills: [[0, 1, 3.3, 1.6, 0]], ramps: [[0, -4.5, 3.6, 2]], walls: [[0, -8, 15, 0.9, 0]], jumpers: [[-2, -12, 3, 0], [2, -12, 3, 2]] }),
    S('Boss: The Overlord', 'The last keeper in the universe.', 4, 15, 34, [0, 13.5], [0, 5.2], { g: 12, boss: [[0, -15, 2.7, 5.8]], chasers: [[0, -6, 5, 3.6]], mills: [[0, 3, 3.4, 1.5, 0]], tall: [[-5.8, 3, 3.4, 0.8, 0], [5.8, 3, 3.4, 0.8, 0]], wind: [2.5, 0] }),
  ];

  // The daily hole: the same date gives everyone the same hole, mirrored left to right (so it stays
  // exactly as solvable as the original).
  function mirror(h) {
    const m = (list, f) => (list || []).map(a => f(a.slice()));
    const out = Object.assign({}, h, { start: [-h.start[0], h.start[1]], goal: { x: -h.goal.x, w: h.goal.w } });
    const flip = (i, j) => a => { a[i] = -a[i]; if (j !== undefined) a[j] = -a[j]; return a; };
    for (const k of ['walls', 'tall']) out[k] = m(h[k], a => { a[0] = -a[0]; a[4] = -(a[4] || 0); return a; });
    out.movers = m(h.movers, flip(0, 4)); out.keepers = m(h.keepers, flip(0, 2));
    for (const k of ['smart', 'boss', 'chasers', 'jumpers', 'dummies', 'mud', 'ice', 'bumpers', 'ramps']) out[k] = m(h[k], flip(0));
    out.mills = m(h.mills, a => { a[0] = -a[0]; a[3] = -a[3]; a[4] = -a[4]; return a; });
    const span = h.w + 10;
    out.cars = m(h.cars, a => [a[0], -a[1], ((span - a[2]) % span + span) % span]);
    out.portals = m(h.portals, flip(0, 2));
    if (h.wind) out.wind = [-h.wind[0], h.wind[1]];
    return out;
  }
  const dailyIndex = day => { const x = Math.imul(day, 2654435761) >>> 0; return (x >>> 7) % HOLES.length; };

  // Keepers and defenders that react to the ball. Their positions travel with the ball (ball.ai).
  function reactive(hole) {
    const out = [];
    for (const [x, z, range, speed] of hole.smart || []) out.push({ kind: 'smart', x, z, range, speed, hw: 0.8, y1: 2.2, see: 15, react: 0.24 });
    for (const [x, z, range, speed] of hole.boss || []) out.push({ kind: 'boss', x, z, range, speed, hw: 1.15, y1: 2.75, see: 19, react: 0.2 });
    for (const [x, z, range, speed] of hole.chasers || []) out.push({ kind: 'chaser', x, z, range, speed, hw: 0.52, y1: 1.9, see: 9, react: 0 });
    return out;
  }
  // Keepers guess where the ball will cross their line from where it is heading now, which is why a
  // late bend beats them. Defenders simply shadow the ball.
  function think(hole, ball, dt) {
    const list = hole._ai || (hole._ai = reactive(hole));
    if (!list.length) return;
    if (!ball.ai) ball.ai = list.map(r => ({ x: r.x, vx: 0 }));
    for (let i = 0; i < list.length; i++) {
      const r = list[i], s = ball.ai[i], dz = r.z - ball.z;
      let want = r.x;
      if (r.kind === 'chaser') { if (Math.abs(dz) < r.see) want = ball.x; }
      else if (ball.vz < -1.5 && dz < 0 && -dz < r.see && (ball.flight || 0) > r.react) want = ball.x + ball.vx * (dz / ball.vz);
      want = Math.max(r.x - r.range, Math.min(r.x + r.range, want));
      const target = Math.max(-r.speed, Math.min(r.speed, (want - s.x) * 7));
      s.vx += Math.max(-26 * dt, Math.min(26 * dt, target - s.vx));
      s.x += s.vx * dt;
    }
  }

  // Every solid thing at time t, as boxes and circles with their own velocity and height (y0..y1).
  function obstacles(hole, t, ball) {
    const boxes = [], circles = [];
    const B = (kind, x, z, hw, hd, y0, y1, turn, vx, spinW, bounce) => boxes.push({ kind, x, z, hw, hd, y0, y1, turn: turn || 0, vx: vx || 0, vz: 0, spinW: spinW || 0, bounce: bounce || 0.7 });
    for (const [x, z, w, d, turn] of hole.walls || []) B('wall', x, z, w / 2, d / 2, 0, 1, turn);
    for (const [x, z, w, d, turn] of hole.tall || []) B('tall', x, z, w / 2, d / 2, 0, 9, turn);
    for (const [x, z, w, d, travel, speed, phase] of hole.movers || []) { const a = t * speed + phase; B('mover', x + Math.sin(a) * travel, z, w / 2, d / 2, 0, 1.1, 0, Math.cos(a) * travel * speed); }
    for (const [z, speed, phase] of hole.cars || []) { const span = hole.w + 10, x = (((t * speed + phase) % span) + span) % span - span / 2; B('car', x, z, 1.35, 0.7, 0, 1.5, 0, speed, 0, 0.6); }
    for (const [x, z, arm, speed, phase] of hole.mills || []) {
      const a = t * speed + phase;
      B('mill', x, z, arm, 0.22, 0, 0.85, a, 0, speed, 0.55); B('mill', x, z, arm, 0.22, 0, 0.85, a + Math.PI / 2, 0, speed, 0.55);
      circles.push({ kind: 'hub', x, z, r: 0.55, bounce: 0.65, y1: 2.8 });
    }
    for (const [x, z, travel, speed, phase] of hole.keepers || []) { const a = t * speed + phase; B('keeper', x + Math.sin(a) * travel, z, 0.78, 0.34, 0, 2.2, 0, Math.cos(a) * travel * speed, 0, 0.6); }
    const ai = hole._ai || (hole._ai = reactive(hole));
    for (let i = 0; i < ai.length; i++) { const r = ai[i], s = (ball && ball.ai && ball.ai[i]) || null; B(r.kind, s ? s.x : r.x, r.z, r.hw, 0.34, 0, r.y1, 0, s ? s.vx : 0, 0, 0.6); }
    for (const [x, z, speed, phase] of hole.jumpers || []) { const j = Math.max(0, Math.sin(t * speed + phase)) * 1.7; B('jumper', x, z, 0.5, 0.26, j, j + 1.9, 0, 0, 0, 0.5); }
    for (const [x, z] of hole.dummies || []) circles.push({ kind: 'dummy', x, z, r: 0.46, bounce: 0.55, y1: 2.05 });
    for (const [x, z, r] of hole.bumpers || []) circles.push({ kind: 'bumper', x, z, r, bounce: 1.12, y1: 1 });
    const gz = -hole.len / 2;
    for (let s = -1; s <= 1; s += 2) circles.push({ kind: 'post', x: hole.goal.x + s * hole.goal.w / 2, z: gz, r: POST_R, bounce: 0.75, y1: BAR_H });
    return { boxes, circles };
  }

  // angle 0 points at the goal end (-z); + turns right
  function kick(ball, angle, power, curve, P, chip) {
    let sp = P.minKick + (P.maxKick - P.minKick) * power;
    if (chip) sp *= P.chipSpeed;
    ball.vx = Math.sin(angle) * sp; ball.vz = -Math.cos(angle) * sp; ball.spin = curve * P.curveSpin; ball.rest = 0; ball.flight = 0;
    ball.y = 0; ball.vy = chip ? P.chipLift * (0.62 + 0.38 * power) : 0;
  }
  function newBall(x, z, from) { return { x, z, y: 0, vx: 0, vy: 0, vz: 0, spin: 0, rest: 0, flight: 0, onRamp: false, warp: false, ai: from && from.ai ? from.ai.map(a => ({ x: a.x, vx: a.vx })) : null }; }

  function bounce(ball, nx, nz, depth, ovx, ovz, e, kind, hits) {
    ball.x += nx * depth; ball.z += nz * depth;
    const vn = (ball.vx - ovx) * nx + (ball.vz - ovz) * nz;
    if (vn >= 0) return;
    const out = kind === 'bumper' ? Math.max(-vn * e, 7) : -vn * e;
    ball.vx += (out - vn) * nx; ball.vz += (out - vn) * nz; ball.spin *= 0.45;
    if (hits && -vn > 1.2) hits.push({ kind, speed: -vn, x: ball.x, y: ball.y, z: ball.z });
  }
  const inCircle = (ball, list) => { if (list) for (const c of list) if ((ball.x - c[0]) ** 2 + (ball.z - c[1]) ** 2 < c[2] * c[2]) return true; return false; };

  // One step. Returns 'goal' when the ball is in the net. ball.rest counts how long it has lain still.
  function stepBall(hole, ball, t, dt, P, hits, still) {
    const SUB = 3, h = dt / SUB, grav = hole.g || P.gravity;
    ball.flight = (ball.flight || 0) + dt;
    think(hole, ball, dt);
    for (let s = 0; s < SUB; s++) {
      let sp = Math.hypot(ball.vx, ball.vz);
      const air = ball.y > 0 || ball.vy > 0;
      if (sp > 0.001) {
        // bend: a sideways pull that grows with speed, fading as the spin dies
        const a = ball.spin * Math.min(sp, 22) * h, nx = -ball.vz / sp, nz = ball.vx / sp;
        ball.vx += nx * a; ball.vz += nz * a;
        const turned = Math.hypot(ball.vx, ball.vz); ball.vx *= sp / turned; ball.vz *= sp / turned;
        let slow = P.airDrag * sp;
        if (!air) {
          slow = (P.rollFriction + P.rollDrag * sp) * (inCircle(ball, hole.ice) ? P.iceGrip : 1);
          if (inCircle(ball, hole.mud)) slow += P.mudFriction;
        }
        const next = Math.max(0, sp - slow * h); ball.vx *= next / sp; ball.vz *= next / sp; sp = next;
      }
      if (hole.wind && (air || sp > 1.6)) { const k = air ? 1.7 : 1; ball.vx += hole.wind[0] * k * h; ball.vz += hole.wind[1] * k * h; }
      ball.spin *= Math.exp(-P.spinDecay * h);
      ball.x += ball.vx * h; ball.z += ball.vz * h;
      if (air) {
        ball.vy -= grav * h; ball.y += ball.vy * h;
        if (ball.y <= 0) {
          ball.y = 0;
          if (ball.vy < -2.6) { if (hits) hits.push({ kind: 'land', speed: -ball.vy, x: ball.x, y: 0, z: ball.z }); ball.vy = -ball.vy * P.groundBounce; const k = inCircle(ball, hole.mud) ? 0.3 : 0.8; ball.vx *= k; ball.vz *= k; }
          else ball.vy = 0;
        }
      }

      const ob = obstacles(hole, still ? t : t + s * h, ball);
      for (const b of ob.boxes) {
        if (ball.y > b.y1 || ball.y + BALL_R * 2 < b.y0) continue;
        const dx = ball.x - b.x, dz = ball.z - b.z, reach = b.hw + b.hd + BALL_R;
        if (dx * dx + dz * dz > reach * reach) continue;
        const c = Math.cos(b.turn), sn = Math.sin(b.turn);
        const lx = dx * c + dz * sn, lz = -dx * sn + dz * c; // into the box's own frame
        const qx = Math.max(-b.hw, Math.min(b.hw, lx)), qz = Math.max(-b.hd, Math.min(b.hd, lz));
        let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), depth;
        if (d >= BALL_R) continue;
        if (d > 1e-6) { ex /= d; ez /= d; depth = BALL_R - d; }
        else { const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz); if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; depth = px + BALL_R; } else { ex = 0; ez = Math.sign(lz) || 1; depth = pz + BALL_R; } }
        const nx = ex * c - ez * sn, nz = ex * sn + ez * c;
        const wx = ball.x - nx * BALL_R - b.x, wz = ball.z - nz * BALL_R - b.z;
        bounce(ball, nx, nz, depth, b.vx - b.spinW * wz, b.vz + b.spinW * wx, b.bounce, b.kind, hits);
      }
      for (const o of ob.circles) {
        if (ball.y > o.y1) continue;
        const dx = ball.x - o.x, dz = ball.z - o.z, min = BALL_R + o.r, d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-12) { const d = Math.sqrt(d2); bounce(ball, dx / d, dz / d, min - d, 0, 0, o.bounce, o.kind, hits); }
      }
      // ramps and portals
      let onRamp = false;
      if (hole.ramps) for (const [x, z, w, d] of hole.ramps) if (Math.abs(ball.x - x) < w / 2 && Math.abs(ball.z - z) < d / 2) {
        onRamp = true;
        const now = Math.hypot(ball.vx, ball.vz);
        if (!ball.onRamp && ball.y === 0 && now > 6.5) { ball.vy = Math.min(10.5, 2.5 + now * 0.45); if (hits) hits.push({ kind: 'ramp', speed: now, x: ball.x, y: 0, z: ball.z }); }
      }
      ball.onRamp = onRamp;
      if (hole.portals && hole.portals.length) {
        let near = false;
        for (const [ax, az, bx, bz] of hole.portals) {
          const da = (ball.x - ax) ** 2 + (ball.z - az) ** 2;
          if (!ball.warp && da < 0.9 * 0.9 && ball.y < 1.4) {
            if (hits) hits.push({ kind: 'portal', speed: 9, x: ax, y: 0, z: az }, { kind: 'portal', speed: 9, x: bx, y: 0, z: bz });
            ball.x = bx + (ball.x - ax); ball.z = bz + (ball.z - az); ball.warp = true;
          }
          if (da < 1.3 * 1.3 || (ball.x - bx) ** 2 + (ball.z - bz) ** 2 < 1.3 * 1.3) near = true;
        }
        if (!near) ball.warp = false;
      }
      // the pitch boards, with the goal mouth open at the far end (under the bar)
      const hw = hole.w / 2 - BALL_R, hl = hole.len / 2, gz = -hl, across = Math.abs(ball.x - hole.goal.x) < hole.goal.w / 2, inMouth = across && ball.y < BAR_H - 0.3;
      if (ball.z < gz - BALL_R && inMouth) return 'goal';
      if (ball.x < -hw) bounce(ball, 1, 0, -hw - ball.x, 0, 0, P.boardBounce, 'board', hits);
      if (ball.x > hw) bounce(ball, -1, 0, ball.x - hw, 0, 0, P.boardBounce, 'board', hits);
      if (ball.z > hl - BALL_R) bounce(ball, 0, -1, ball.z - (hl - BALL_R), 0, 0, P.boardBounce, 'board', hits);
      if (ball.z < gz + BALL_R && !inMouth && ball.z > gz - BALL_R) bounce(ball, 0, 1, gz + BALL_R - ball.z, 0, 0, P.boardBounce, across ? 'post' : 'board', hits);
    }
    const sp = Math.hypot(ball.vx, ball.vz);
    if (ball.y === 0 && sp < P.stopSpeed && !(ball.z < -hole.len / 2)) { ball.rest += dt; ball.vx *= 0.85; ball.vz *= 0.85; } else ball.rest = 0;
    return null;
  }

  const SIM = { WORLDS, HOLES, BALL_R, POST_R, GOAL_DEPTH, BAR_H, obstacles, reactive, think, kick, newBall, stepBall, mirror, dailyIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIM; else root.SIM = SIM;
})(this);
