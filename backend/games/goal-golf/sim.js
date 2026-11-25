// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// The holes and the ball physics, with no drawing: the game and tools/solve.mjs run the same code,
// so every hole is proven finishable. World units are roughly metres; the goal is at -z.
(function (root) {
  'use strict';
  const BALL_R = 0.36, POST_R = 0.18, GOAL_DEPTH = 1.9;

  // walls: [x, z, width, depth, turn]            solid ad boards
  // movers: [x, z, width, depth, travel, speed, phase]   boards sliding sideways
  // keepers: [x, z, travel, speed, phase]        goalkeepers shuffling sideways
  // mills: [x, z, arm, turnSpeed, phase]         windmills: two crossed arms sweeping the grass
  // dummies: [x, z]                              training mannequins
  // mud: [x, z, radius]                          slows the ball
  const HOLES = [
    { name: 'Kick-Off', tip: 'Drag back from anywhere, then let go to kick.', par: 2, shots: 4, w: 14, len: 24, start: [0, 8], goal: { x: 0, w: 5 } },
    { name: 'The Wall', tip: 'Bend the ball round the wall. Slide the BEND bar before you kick.', par: 2, shots: 4, w: 14, len: 26, start: [0, 9], goal: { x: 0, w: 4.4 },
      walls: [[0, -2, 5.2, 0.7, 0]] },
    { name: 'Far Corner', tip: 'Boards bounce the ball. A bank shot can beat a block.', par: 2, shots: 4, w: 15, len: 27, start: [-4, 9.5], goal: { x: 4.2, w: 3.8 },
      walls: [[1.4, -3, 8, 0.7, -0.35], [-5.2, -7, 4.4, 0.7, 0.5]] },
    { name: 'The Keeper', tip: 'Wait for the keeper to move, then strike.', par: 2, shots: 4, w: 14, len: 26, start: [0, 9], goal: { x: 0, w: 5 },
      keepers: [[0, -11.2, 1.9, 1.5, 0]] },
    { name: 'Dog Leg', tip: 'Two walls, two turns. Lay up if you have to.', par: 3, shots: 5, w: 14, len: 34, start: [-3.5, 13], goal: { x: -3, w: 4.2 },
      walls: [[-2.6, 5, 8.8, 0.8, 0], [2.6, -5, 8.8, 0.8, 0]] },
    { name: 'Windmill', tip: 'Time your kick between the sails.', par: 2, shots: 5, w: 13, len: 30, start: [0, 11], goal: { x: 0, w: 4.4 },
      walls: [[-5, 0, 3.4, 0.8, 0], [5, 0, 3.4, 0.8, 0]], mills: [[0, 0, 3.1, 1.15, 0.3]] },
    { name: 'Training Ground', tip: 'Thread the mannequins, or curl round them.', par: 3, shots: 5, w: 15, len: 30, start: [0, 11.5], goal: { x: 0, w: 4.2 },
      dummies: [[-3.2, 2], [0, 1.2], [3.2, 2], [-1.7, -3], [1.7, -3], [-4.4, -7], [0, -7.4], [4.4, -7]] },
    { name: 'Muddy Midfield', tip: 'Mud kills your speed. Go round it or hit harder.', par: 3, shots: 5, w: 16, len: 32, start: [0, 12.5], goal: { x: 0, w: 4.6 },
      mud: [[-3, 1, 3], [3.4, -3.5, 2.8], [-1, -9, 2.2]], keepers: [[0, -14.2, 1.7, 1.8, 1.2]], walls: [[3.8, 4.5, 4.2, 0.7, 0]] },
    { name: 'Sliding Doors', tip: 'The boards never stop. Read their rhythm.', par: 3, shots: 5, w: 14, len: 32, start: [0, 12.5], goal: { x: 0, w: 4.2 },
      movers: [[0, 4, 5, 0.7, 4.2, 1.1, 0], [0, -4, 5, 0.7, 4.2, 1.35, 2.4]] },
    { name: 'Double Mill', tip: 'Two windmills turning opposite ways.', par: 3, shots: 5, w: 16, len: 34, start: [0, 13.5], goal: { x: 0, w: 4.2 },
      mills: [[-3.1, 2.5, 2.9, 1.25, 0], [3.1, -5, 2.9, -1.45, 0.8]], walls: [[6.4, 2.5, 3, 0.8, 0], [-6.4, -5, 3, 0.8, 0]] },
    { name: 'The Gauntlet', tip: 'Wall, mannequins, then the keeper.', par: 3, shots: 6, w: 15, len: 36, start: [-3, 14.5], goal: { x: 2, w: 4.4 },
      walls: [[-2.8, 6, 7, 0.8, 0.18], [4.8, -3, 5.2, 0.8, -0.28]], dummies: [[-3.6, -3], [-1.4, -7.5], [4.2, -9.5]], keepers: [[2, -16.2, 1.6, 2.1, 0.4]] },
    { name: 'Cup Final', tip: 'Everything at once. Win the cup.', par: 4, shots: 6, w: 16, len: 40, start: [0, 16.5], goal: { x: 0, w: 4.4 },
      movers: [[0, 8, 5.2, 0.7, 4.6, 1.15, 0.7]], mills: [[0, -1, 3.3, 1.35, 0]], walls: [[-5.8, -1, 3.8, 0.8, 0], [5.8, -1, 3.8, 0.8, 0]],
      dummies: [[-3, -9], [0, -10.4], [3, -9]], keepers: [[0, -18.2, 1.8, 2.3, 2]], mud: [[-4.6, -13, 2.2], [4.6, -13, 2.2]] },
  ];

  // Every moving or solid thing at time t, as boxes and circles with their own velocity.
  function obstacles(hole, t) {
    const boxes = [], circles = [];
    for (const [x, z, w, d, turn = 0] of hole.walls || []) boxes.push({ kind: 'wall', x, z, hw: w / 2, hd: d / 2, turn, vx: 0, vz: 0, spinW: 0, bounce: 0.72 });
    for (const [x, z, w, d, travel, speed, phase] of hole.movers || []) {
      const a = t * speed + phase;
      boxes.push({ kind: 'mover', x: x + Math.sin(a) * travel, z, hw: w / 2, hd: d / 2, turn: 0, vx: Math.cos(a) * travel * speed, vz: 0, spinW: 0, bounce: 0.72 });
    }
    for (const [x, z, arm, speed, phase] of hole.mills || []) {
      const a = t * speed + phase;
      for (const off of [0, Math.PI / 2]) boxes.push({ kind: 'mill', x, z, hw: arm, hd: 0.22, turn: a + off, vx: 0, vz: 0, spinW: speed, bounce: 0.55 });
      circles.push({ kind: 'hub', x, z, r: 0.55, vx: 0, vz: 0, bounce: 0.65 });
    }
    for (const [x, z, travel, speed, phase] of hole.keepers || []) {
      const a = t * speed + phase;
      boxes.push({ kind: 'keeper', x: x + Math.sin(a) * travel, z, hw: 0.78, hd: 0.34, turn: 0, vx: Math.cos(a) * travel * speed, vz: 0, spinW: 0, bounce: 0.6 });
    }
    for (const [x, z] of hole.dummies || []) circles.push({ kind: 'dummy', x, z, r: 0.46, vx: 0, vz: 0, bounce: 0.55 });
    const gz = -hole.len / 2;
    for (const s of [-1, 1]) circles.push({ kind: 'post', x: hole.goal.x + s * hole.goal.w / 2, z: gz, r: POST_R, vx: 0, vz: 0, bounce: 0.75 });
    return { boxes, circles };
  }

  function kick(ball, angle, power, curve, P) { // angle 0 points at the goal end (-z); + turns right
    const sp = P.minKick + (P.maxKick - P.minKick) * power;
    ball.vx = Math.sin(angle) * sp; ball.vz = -Math.cos(angle) * sp; ball.spin = curve * P.curveSpin; ball.rest = 0;
  }

  // The ball meets a point of an obstacle: push it out and reflect the closing speed.
  function bounce(ball, nx, nz, depth, ovx, ovz, e, kind, hits) {
    ball.x += nx * depth; ball.z += nz * depth;
    const vn = (ball.vx - ovx) * nx + (ball.vz - ovz) * nz;
    if (vn >= 0) return;
    ball.vx -= (1 + e) * vn * nx; ball.vz -= (1 + e) * vn * nz; ball.spin *= 0.45;
    if (hits && -vn > 1.2) hits.push({ kind, speed: -vn, x: ball.x, z: ball.z });
  }

  // One step. Returns 'goal' when the ball is in the net. ball.rest counts how long it has lain still.
  function stepBall(hole, ball, t, dt, P, hits, still) {
    const SUB = 4, h = dt / SUB;
    for (let s = 0; s < SUB; s++) {
      let sp = Math.hypot(ball.vx, ball.vz);
      if (sp > 0.001) {
        // bend: a sideways pull that grows with speed, fading as the spin dies
        const a = ball.spin * Math.min(sp, 22) * h, nx = -ball.vz / sp, nz = ball.vx / sp;
        ball.vx += nx * a; ball.vz += nz * a;
        const turned = Math.hypot(ball.vx, ball.vz); ball.vx *= sp / turned; ball.vz *= sp / turned;
        let slow = P.rollFriction + P.rollDrag * sp;
        for (const [mx, mz, r] of hole.mud || []) if ((ball.x - mx) ** 2 + (ball.z - mz) ** 2 < r * r) { slow += P.mudFriction; break; }
        const next = Math.max(0, sp - slow * h); ball.vx *= next / sp; ball.vz *= next / sp; sp = next;
      }
      ball.spin *= Math.exp(-P.spinDecay * h);
      ball.x += ball.vx * h; ball.z += ball.vz * h;

      const ob = obstacles(hole, still ? t : t + s * h);
      for (const b of ob.boxes) {
        const c = Math.cos(b.turn), sn = Math.sin(b.turn), dx = ball.x - b.x, dz = ball.z - b.z;
        const lx = dx * c + dz * sn, lz = -dx * sn + dz * c; // into the box's own frame
        const qx = Math.max(-b.hw, Math.min(b.hw, lx)), qz = Math.max(-b.hd, Math.min(b.hd, lz));
        let ex = lx - qx, ez = lz - qz, d = Math.hypot(ex, ez), depth;
        if (d >= BALL_R) continue;
        if (d > 1e-6) { ex /= d; ez /= d; depth = BALL_R - d; }
        else { // the centre is inside: leave by the nearest face
          const px = b.hw - Math.abs(lx), pz = b.hd - Math.abs(lz);
          if (px < pz) { ex = Math.sign(lx) || 1; ez = 0; depth = px + BALL_R; } else { ex = 0; ez = Math.sign(lz) || 1; depth = pz + BALL_R; }
        }
        const nx = ex * c - ez * sn, nz = ex * sn + ez * c;
        const wx = ball.x - nx * BALL_R - b.x, wz = ball.z - nz * BALL_R - b.z; // contact point, for the sweeping sails
        bounce(ball, nx, nz, depth, b.vx - b.spinW * wz, b.vz + b.spinW * wx, b.bounce, b.kind, hits);
      }
      for (const o of ob.circles) {
        const dx = ball.x - o.x, dz = ball.z - o.z, d = Math.hypot(dx, dz), min = BALL_R + o.r;
        if (d < min && d > 1e-6) bounce(ball, dx / d, dz / d, min - d, o.vx, o.vz, o.bounce, o.kind, hits);
      }
      // the pitch boards, with the goal mouth open at the far end
      const hw = hole.w / 2 - BALL_R, hl = hole.len / 2, gz = -hl, inMouth = Math.abs(ball.x - hole.goal.x) < hole.goal.w / 2;
      if (ball.z < gz - BALL_R && inMouth) return 'goal';
      if (ball.x < -hw) bounce(ball, 1, 0, -hw - ball.x, 0, 0, P.boardBounce, 'board', hits);
      if (ball.x > hw) bounce(ball, -1, 0, ball.x - hw, 0, 0, P.boardBounce, 'board', hits);
      if (ball.z > hl - BALL_R) bounce(ball, 0, -1, ball.z - (hl - BALL_R), 0, 0, P.boardBounce, 'board', hits);
      if (ball.z < gz + BALL_R && !inMouth) bounce(ball, 0, 1, gz + BALL_R - ball.z, 0, 0, P.boardBounce, 'board', hits);
    }
    const sp = Math.hypot(ball.vx, ball.vz);
    if (sp < P.stopSpeed && !(ball.z < -hole.len / 2 && Math.abs(ball.x - hole.goal.x) < hole.goal.w / 2)) { ball.rest += dt; ball.vx *= 0.85; ball.vz *= 0.85; } else ball.rest = 0;
    return null;
  }

  const SIM = { HOLES, BALL_R, POST_R, GOAL_DEPTH, obstacles, kick, stepBall };
  if (typeof module !== 'undefined' && module.exports) module.exports = SIM; else root.SIM = SIM;
})(this);
