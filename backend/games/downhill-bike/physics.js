// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// Side-view bike physics and the track generator. No DOM here: tools/sim.mjs loads this file in Node to tune the feel.
// World: x runs downhill to the right, y is up, angles are counter-clockwise (nose up is positive).
(function (root) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  const sstep = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const D2R = Math.PI / 180;

  // ---- The track: a height field, one sample every DX metres ------------------------------------------------
  const DX = 0.25;
  function mkRng(seed) { let s = seed | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // sizes: ramp angle (deg), ramp length, flight drop below the lip (m) where the landing ramp starts, landing ramp length
  const JUMP = {
    small:  { up: 20, rl: 5, land: 17, ll: 34, v: 18 },
    medium: { up: 25, rl: 6.5, land: 23, ll: 44, v: 19.5 },
    big:    { up: 30, rl: 8, land: 28, ll: 54, v: 21 },
    huge:   { up: 34, rl: 9.5, land: 31, ll: 66, v: 22.5 },
  };
  const G0 = 11;

  // a bike driven off a ramp, for placing the landing: samples {x, y, vx, vy, t} while it is in the air
  function launchPath(ysIn, lipX, lipY, startX, v, drop) {
    const N = Math.round(lipX / DX) + 2, Y = Float32Array.from(ysIn.slice(0, N));
    const tr = { y: xx => { const f = xx / DX; if (f <= 0) return Y[0]; if (f >= N - 1) return Y[N - 1] - (xx - (N - 1) * DX) * 3; const i = Math.floor(f); return Y[i] + (Y[i + 1] - Y[i]) * (f - i); }, slope: xx => { const i = clamp(Math.floor(xx / DX), 0, N - 3); return Math.atan2(Y[i + 2] - Y[Math.max(0, i - 1)], 3 * DX); } };
    const b = newBike(tr, startX, v, specs({}), true); const out = [];
    for (let i = 0; i < 60 * 6; i++) { for (let k = 0; k < 4; k++) { b.events.length = 0; step(tr, b, { thr: 0, lean: 0, brake: 0, boost: false }, 1 / 240, true); } if (!b.gnd && b.x > lipX - 1) { out.push({ x: b.x, y: b.y, vx: b.vx, vy: b.vy, t: i / 60 }); if (b.y < lipY - drop - 3) break; } if (b.crashed) break; }
    return out.length ? out : [{ x: lipX + 8, y: lipY - drop, vx: v * 0.7, vy: -drop, t: 0 }];
  }

  // def: { seed, length, slope (deg, base descent), jumps: {small,medium,big,huge weights}, density (0.5..1.5), whoops (0..1) }
  function makeTrack(def) {
    const rnd = mkRng(def.seed), len = def.length;
    const ys = [0]; let ang = -6;
    const curX = () => (ys.length - 1) * DX, curY = () => ys[ys.length - 1];
    const seg = (toAng, blend, length) => { const n = Math.max(1, Math.round(length / DX)), a0 = ang; for (let k = 1; k <= n; k++) { ang = a0 + (toAng - a0) * sstep(k * DX / blend); ys.push(curY() + Math.tan(ang * D2R) * DX); } };
    const lineTo = (xt, yt) => { const n = Math.max(1, Math.round((xt - curX()) / DX)), y0 = curY(), x0 = curX(); for (let k = 1; k <= n; k++) ys.push(y0 + (yt - y0) * k / n); ang = Math.atan2(yt - y0, xt - x0) / D2R; };
    const jumps = [], bumpsList = [], marks = [], smoothRanges = [];
    const base = () => -(def.slope + (rnd() - 0.5) * 2 * (def.slopeVar || 2.5));
    const pick = () => { const w = def.jumps, tot = w.small + w.medium + w.big + w.huge; let r = rnd() * tot; for (const k of ['small', 'medium', 'big', 'huge']) { r -= w[k]; if (r <= 0) return k; } return 'small'; };
    seg(-6, 1, 34); seg(-(def.slope * 0.8), 14, 10);
    const startX = 14;
    while (curX() < len - 160) {
      const roll = rnd();
      if (roll < 0.17 / def.density) { // a plain run, now and then with a roller
        const l = 14 + rnd() * 20, a = base(); marks.push({ x: curX(), kind: 'run' }); seg(a, 8, l);
      } else if (roll < 0.38 && def.whoops > 0) { // whoops: a row of bumps to pump
        const l = 24 + rnd() * 22, amp = 0.22 + def.whoops * 0.28, wl = 5.4 + rnd() * 1.4;
        seg(base(), 6, 4); bumpsList.push({ x0: curX(), x1: curX() + l, amp, wl }); marks.push({ x: curX(), kind: 'whoops', len: l }); seg(ang, 1, l + 6);
      } else { // a jump
        const sz = pick(), J = JUMP[sz], tbl = rnd() < 0.2 && sz !== 'small', a0 = base();
        seg(a0, 5, 9 + rnd() * 7); const rampX = curX();
        seg(J.up, (J.rl + 5) * 0.85, J.rl + 5); const lipX = curX(), lipY = curY();
        let tab = 0; if (tbl) { tab = 6 + rnd() * 4; seg(-1, 1.2, tab); }
        // fly a real bike off this lip at the design speed, and lay the landing ramp along its path
        const path = launchPath(ys, lipX, lipY, rampX - 12, J.v + (def.jumpSpeed || 0), 14);
        const desc = q => -Math.atan2(q.vy, q.vx) / D2R; // descent angle of the path at a sample
        const early = path.find(q => desc(q) >= J.land - 8 && q.t > path[0].t + 0.3) || path[path.length - 1], fall = path.find(q => desc(q) >= J.land + 8 && q.x > early.x + 2) || path[path.length - 1];
        const planeA = clamp(-Math.atan2(fall.y - early.y, fall.x - early.x) / D2R, 10, 50) , xs = early.x, ys0 = early.y - 0.55; // a chord of the path: the bike meets it at a shallow angle (the wheels hang about 0.8 m below the centre of mass)
        const smStart = ys.length - 1, x1 = curX(), y1 = curY(), gapEndY = ys0 + 0.05, nGap = Math.max(2, Math.round((xs - x1) / DX)), dip = 0.5;
        for (let k = 1; k <= nGap; k++) { const u = k / nGap; ys.push(y1 + (gapEndY - y1) * u - dip * Math.sin(Math.PI * u)); }
        ang = planeA > 0 ? ang : ang;
        const landX = curX(); const planeLen = J.ll;
        seg(-planeA, 0.5, planeLen + 6);
        seg(a0 + 1, 26, 10);
        smoothRanges.push([smStart - 6, ys.length - 1]);
        jumps.push({ size: sz, rampX, lipX, lipY, landX, landMid: xs + J.ll * 0.3, endX: curX(), table: tbl, up: J.up, planeA, designV: J.v, path: path.filter((q, i) => i % 3 === 0) });
        seg(a0 + 1, 8, 4);
      }
    }
    seg(-(def.slope * 0.7), 10, 30);
    const finishLine = Math.round(curX() / 10) * 10 + 20;
    seg(-4, 10, 30); seg(-4, 1, finishLine - curX());
    const endRun = finishLine + 70; seg(8, 20, 70); seg(14, 10, 50);
    const N = ys.length;
    // round the lips and landings a little
    for (const [a, b] of smoothRanges) { const tmp = ys.slice(); for (let i = Math.max(2, a); i < Math.min(N - 3, b); i++) ys[i] = (tmp[i - 2] + tmp[i - 1] * 2 + tmp[i] * 3 + tmp[i + 1] * 2 + tmp[i + 2]) / 9; }
    for (const b of bumpsList) for (let i = Math.floor(b.x0 / DX); i < Math.ceil(b.x1 / DX) && i < N; i++) { const u = (i * DX - b.x0) / (b.x1 - b.x0); ys[i] += b.amp * Math.sin(2 * Math.PI * (i * DX - b.x0) / b.wl) * Math.sin(Math.PI * u); }
    const Y = Float32Array.from(ys);
    const T = { dx: DX, n: N, ys: Y, def, jumps, startX, finishX: finishLine, endX: endRun, len: finishLine, bumps: bumpsList, marks };
    T.y = xx => { const f = xx / DX; if (f <= 0) return Y[0] + f * (Y[1] - Y[0]); if (f >= N - 1) return Y[N - 1]; const i = Math.floor(f); return Y[i] + (Y[i + 1] - Y[i]) * (f - i); };
    T.slope = xx => { const i = clamp(Math.floor(xx / DX), 0, N - 2); return Math.atan2(Y[Math.min(N - 1, i + 2)] - Y[Math.max(0, i - 1)], 3 * DX); };
    const cpN = def.checkpoints || 3; T.checkpoints = [];
    for (let c = 1; c <= cpN; c++) { const jx = jumps[Math.min(jumps.length - 1, Math.floor(jumps.length * c / (cpN + 1)))]; T.checkpoints.push({ x: jx.rampX - 24 }); }
    const coins = [];
    for (const j of jumps) {
      const pth = j.path.filter(q => q.y > j.lipY - 1.5), cnt = Math.min(pth.length - 1, 4 + (j.size === 'big' ? 2 : j.size === 'huge' ? 3 : j.size === 'medium' ? 1 : 0));
      for (let c = 0; c < cnt; c++) { const q = pth[Math.floor((c + 0.5) * pth.length / (cnt + 0.5))]; if (q) coins.push({ x: q.x, y: q.y + 1.3 }); }
    }
    for (const m of marks) if (m.kind === 'run' && rnd() < 0.55 && m.x > 60) for (let c = 0; c < 5; c++) { const cx = m.x + 6 + c * 2.6; coins.push({ x: cx, y: T.y(cx) + 1.1 }); }
    T.coins = coins.filter(c => c.x < finishLine - 12 && c.x > startX + 20);
    return T;
  }

  // closest distance from a point to the ground, and the ground point it measures to
  const _c = { d: 0, px: 0, py: 0 };
  function clearance(T, x, y, r) {
    let best = 1e9, bx = x, by = T.y(x);
    const lo = x - r - 0.15, hi = x + r + 0.15;
    for (let sx = lo; sx <= hi; sx += 0.07) { const sy = T.y(sx), d = Math.hypot(sx - x, sy - y); if (d < best) { best = d; bx = sx; by = sy; } }
    _c.d = best; _c.px = bx; _c.py = by; return _c;
  }

  // ---- The bike ---------------------------------------------------------------------------------------------
  const G = 11;
  const RAD = 0.38;
  const REAR = { mx: -0.66, my: 0.1, dx: -0.06, dy: -1 };   // strut mount (bike frame) and the way the wheel extends
  const FRONT = { mx: 0.66, my: 0.12, dx: 0.27, dy: -0.963 };
  const LFREE = 0.58, LMIN = 0.13;
  const BODY = [ // points that hurt: name, x, y, radius, crashes at once
    { n: 'head', x: 0.05, y: 1.12, r: 0.2, head: true },
    { n: 'chest', x: 0.0, y: 0.8, r: 0.22 },
    { n: 'bars', x: 0.5, y: 0.7, r: 0.1 },
    { n: 'tail', x: -0.95, y: 0.25, r: 0.12 },
    { n: 'nose', x: 0.96, y: 0.3, r: 0.12 },
    { n: 'belly', x: 0.0, y: -0.32, r: 0.16 },
  ];

  // What the garage upgrades do. lv: {engine, tyres, suspension, boost} each 0..5
  function specs(up, t) {
    t = t || {};
    const e = up.engine | 0, ty = up.tyres | 0, s = up.suspension | 0, b = up.boost | 0, d = (k, v) => (t[k] !== undefined ? t[k] : v);
    return {
      power: d('power', 14) + e * 1.3,            // m/s² of drive at low speed
      vmax: d('topSpeed', 23) + e * 1.8,          // top speed on the throttle alone, m/s
      grip: d('grip', 1.45) + ty * 0.12,          // tyre friction
      kSusp: 56 + s * 4, cSusp: 6.2 + s * 0.5,    // spring and damper per wheel (per unit mass)
      landTol: d('landClean', 26) + s * 2.2,      // degrees of landing error that still counts as clean
      perfectTol: d('landPerfect', 9) + s * 0.6,
      boostCap: d('boostTank', 100) + b * 18,     // boost tank
      boostPush: d('boostPush', 20) + b * 2,      // extra m/s² while boosting
      boostMax: d('boostTop', 10) + b * 1.4,      // extra top speed while boosting
      boostBurn: d('boostBurn', 26),
      airTorque: d('airTorque', 13) + s * 0.4,    // how hard you can rotate in the air
      flipCharge: d('flipCharge', 16), airCharge: d('airCharge', 1.6),
    };
  }

  function newBike(T, x, vSpeed, sp, noSettle) {
    const gy = T.y(x), a = T.slope(x);
    const b = {
      x, y: gy + 0.86, a, vx: Math.cos(a) * vSpeed, vy: Math.sin(a) * vSpeed, w: 0, sp,
      wheel: [{ L: LFREE - 0.14, xd: 0, gnd: false, nx: 0, ny: 1, spin: 0, hx: 0, hy: 0, cx: 0, cy: 0, slip: 0 }, { L: LFREE - 0.14, xd: 0, gnd: false, nx: 0, ny: 1, spin: 0, hx: 0, hy: 0, cx: 0, cy: 0, slip: 0 }],
      air: 0, airMax: 0, rot: 0, rotTotal: 0, flips: 0, lastGnd: true,
      boost: 0, boosting: false, pending: 0, crashed: false, crashWhy: '', t: 0,
      thr: 0, lean: 0, brake: 0, boostIn: false, events: [],
      combo: 0, speed: vSpeed, takeoffY: 0, takeoffX: x, wheelie: 0,
    };
    // settle the wheels on the ground so the first frame is already right
    for (let i = 0; i < (noSettle ? 20 : 40); i++) step(T, b, { thr: 0, lean: 0, brake: 0, boost: false }, 1 / 60, true);
    b.vx = Math.cos(a) * vSpeed; b.vy = Math.sin(a) * vSpeed; b.w = 0; b.events.length = 0; b.air = 0; b.rot = 0; b.rotTotal = 0; b.t = 0;
    return b;
  }

  const rot = (a, x, y) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  function hubFor(b, W, L) { const m = rot(b.a, W.mx, W.my), d = rot(b.a, W.dx, W.dy); return [b.x + m[0] + d[0] * L, b.y + m[1] + d[1] * L, b.x + m[0], b.y + m[1]]; }

  // one physics step (dt small); in: {thr -1..1 (negative brakes), lean -1..1 (neg back, pos forward), boost bool}
  function step(T, b, inp, dt, quiet) {
    const sp = b.sp, ev = b.events;
    b.t += dt;
    const thr = clamp(inp.thr, 0, 1), brake = inp.brake > 0 ? 1 : clamp(-inp.thr, 0, 1), lean = clamp(inp.lean, -1, 1);
    b.thr = thr; b.brake = brake; b.lean = lean;
    let fx = 0, fy = -G, tq = 0;
    const speed = Math.hypot(b.vx, b.vy); b.speed = speed;
    // boost
    b.boosting = !!inp.boost && b.boost > 0 && !b.crashed;
    if (b.boosting) b.boost = Math.max(0, b.boost - sp.boostBurn * dt);
    let anyGnd = false, rearGnd = false;
    for (let wi = 0; wi < 2; wi++) {
      const W = wi ? FRONT : REAR, S = b.wheel[wi];
      // find how far the strut can extend before the tyre meets the ground
      let h = hubFor(b, W, LFREE), c = clearance(T, h[0], h[1], RAD);
      let L = LFREE, hit = false, cx = 0, cy = 0, nx = 0, ny = 1, pen = 0;
      if (c.d < RAD) {
        hit = true;
        let lo = LMIN, hi = LFREE;
        h = hubFor(b, W, LMIN); c = clearance(T, h[0], h[1], RAD);
        if (c.d >= RAD) { for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; h = hubFor(b, W, mid); c = clearance(T, h[0], h[1], RAD); if (c.d >= RAD) lo = mid; else hi = mid; } L = lo; }
        else { L = LMIN; pen = RAD - c.d; }
        h = hubFor(b, W, L); c = clearance(T, h[0], h[1], RAD);
        cx = c.px; cy = c.py; const dxn = h[0] - cx, dyn = h[1] - cy, dn = Math.hypot(dxn, dyn) || 1; nx = dxn / dn; ny = dyn / dn;
        if (ny < 0.2) { ny = 0.2; const q = Math.hypot(nx, ny); nx /= q; ny /= q; }
      } else h = hubFor(b, W, LFREE);
      const prevX = S.xd;
      const comp = LFREE - L;
      S.L += (L - S.L) * Math.min(1, dt * 40); // the drawn wheel eases, the force uses the real value
      const xrate = (comp - prevX) / dt; S.xd = comp;
      S.gnd = hit; S.hx = h[0]; S.hy = h[1]; S.nx = nx; S.ny = ny; S.cx = cx; S.cy = cy; S.comp = comp;
      if (!hit) { S.N = 0; continue; }
      anyGnd = true; if (wi === 0) rearGnd = true;
      // spring: soft over the travel, hard at the bump stop
      const travel = LFREE - LMIN;
      let N = sp.kSusp * comp * (1 + 2.2 * (comp / travel) * (comp / travel)) + sp.cSusp * clamp(xrate, -12, 14) * (comp > 0.02 ? 1 : 0.4);
      if (pen > 0) N += 600 * pen;
      N = clamp(N, 0, 70);
      S.N = N;
      // normal force pushes the bike away from the ground, at the hub
      let Fx = nx * N, Fy = ny * N;
      // traction along the ground
      const tx = ny, ty = -nx; // tangent pointing downhill-right
      const rx = h[0] - b.x, ry = h[1] - b.y;
      const hvx = b.vx - b.w * ry, hvy = b.vy + b.w * rx;
      const vt = hvx * tx + hvy * ty;
      let Ft = 0;
      const mu = sp.grip * (wi ? 1 : 1) * (1 - 0.12 * clamp((b.crashed ? 1 : 0), 0, 1));
      const lim = mu * N;
      if (wi === 0 && thr > 0 && !b.crashed) {
        const vcap = sp.vmax + (b.boosting ? sp.boostMax : 0);
        const fall = clamp(1 - Math.max(0, vt) / vcap, 0, 1);
        Ft += thr * sp.power * Math.pow(fall, 0.7) * (b.boosting ? 1.0 : 1);
      }
      if (b.boosting && wi === 0) Ft += sp.boostPush * clamp(1 - Math.max(0, vt) / (sp.vmax + sp.boostMax + 6), 0.05, 1);
      Ft = clamp(Ft, -lim, lim);
      S.slip = Ft >= lim - 0.01 ? 1 : 0;
      if (brake > 0 && !b.crashed) { const bf = Math.min(lim * 0.9, 26 * (wi ? 0.8 : 1)); Ft -= clamp(vt * 6, -1, 1) * bf; S.locked = true; } else S.locked = false;
      // rolling resistance and a hint of grip against sideways slide down steep slopes
      Ft -= clamp(vt * 0.5, -1, 1) * Math.min(lim, 0.45 + (b.crashed ? 2.5 : 0));
      Fx += tx * Ft; Fy += ty * Ft;
      fx += Fx; fy += Fy; tq += rx * Fy - ry * Fx;
      S.vt = vt;
    }
    b.gnd = anyGnd; b.rearGnd = rearGnd;
    // air drag
    const dragK = 0.0062 + (b.crashed ? 0.002 : 0);
    fx -= b.vx * speed * dragK * 1.0; fy -= b.vy * speed * dragK * 1.0;
    // rider: lean pitches the bike; gas and brake push the nose in the air (the rear wheel's reaction)
    if (!b.crashed) {
      if (anyGnd) tq -= lean * 5.2; else tq += -lean * sp.airTorque + (thr - brake) * 2.4;
      if (b.boosting && !anyGnd) { fx += Math.cos(b.a) * 6; fy += Math.sin(b.a) * 6; }
    }
    // body contact
    for (const P of BODY) {
      const r = rot(b.a, P.x, P.y), px = b.x + r[0], py = b.y + r[1];
      const c = clearance(T, px, py, P.r + 0.2);
      if (c.d < P.r) {
        const dxn = px - c.px, dyn = py - c.py, dn = Math.hypot(dxn, dyn) || 1, nx = dxn / dn, ny = Math.max(0.15, dyn / dn), pen = P.r - c.d;
        const pvx = b.vx - b.w * r[1], pvy = b.vy + b.w * r[0], vn = pvx * nx + pvy * ny;
        if (!b.crashed && (P.head || vn < (P.n === "belly" ? -15 : -9.5) || (P.n === "chest" && vn < -6))) { crash(b, P.head ? 'head' : P.n, ev); }
        const N = clamp(900 * pen - vn * 14, 0, 160), tx = ny, ty = -nx, vt = pvx * tx + pvy * ty;
        const Fx = nx * N + tx * -clamp(vt, -1, 1) * N * 0.5, Fy = ny * N + ty * -clamp(vt, -1, 1) * N * 0.5;
        fx += Fx; fy += Fy; tq += r[0] * Fy - r[1] * Fx;
        b.scrape = true;
      }
    }
    // integrate
    const I = 0.34;
    b.vx += fx * dt; b.vy += fy * dt; b.w += (tq / I) * dt;
    const wmax = b.crashed ? 14 : 8.5;
    b.w = clamp(b.w, -wmax, wmax);
    if (!anyGnd && !b.crashed) b.w *= Math.pow(lean === 0 ? 0.55 : 0.9, dt * 1.0 * 1); // damping: a lean steers, no lean stops the spin sooner
    else if (anyGnd) b.w *= Math.pow(0.15, dt);
    b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
    if (b.x < 1) { b.x = 1; if (b.vx < 0) b.vx = 0; }
    // wheel spin for looks
    for (let wi = 0; wi < 2; wi++) { const S = b.wheel[wi]; if (S.gnd) S.spin = (S.vt || 0) / RAD * (wi === 0 && S.slip ? 1.25 : 1); else { S.spin += ((wi === 0 ? thr * 40 : 0) - S.spin) * Math.min(1, dt * (brake ? 12 : 1.2)); if (wi === 1 || brake) S.spin *= Math.pow(0.4, dt * (brake ? 6 : 0.5)); } S.rot = (S.rot || 0) + S.spin * dt; }
    if (!quiet) airLogic(T, b, dt, anyGnd);
  }

  // air time, flips and landing grading
  function airLogic(T, b, dt, anyGnd) {
    const ev = b.events;
    if (!anyGnd) {
      if (b.air === 0) { b.rot = 0; b.takeoffX = b.x; b.takeoffY = b.y; b.maxY = b.y; b.flipsDone = 0; b.rotMax = 0; b.rotMin = 0; }
      b.air += dt; b.rot += b.w * dt; b.maxY = Math.max(b.maxY, b.y);
      b.rotMax = Math.max(b.rotMax, b.rot); b.rotMin = Math.min(b.rotMin, b.rot);
      // a flip counts each time the bike has turned a full circle one way
      const turns = Math.floor(Math.abs(b.rot) / (2 * Math.PI) + 0.12);
      while (b.flipsDone < turns) { b.flipsDone++; ev.push({ t: 'flip', dir: b.rot > 0 ? 'back' : 'front', n: b.flipsDone }); b.pending += b.sp.flipCharge; }
      if (!b.crashed) b.pending += dt * Math.min(5, b.air) * b.sp.airCharge;
      b.pending = Math.min(b.pending, b.sp.boostCap);
    } else if (b.air > 0) {
      const air = b.air; b.air = 0;
      if (air > 0.45 && !b.crashed) {
        const slope = T.slope(b.x), err = Math.abs(wrapA(b.a - slope)) / D2R, tol = b.sp.landTol;
        const r = { t: 'land', air, flips: b.flipsDone, err, quality: err < b.sp.perfectTol ? 'perfect' : err < tol ? 'clean' : err < tol + 22 ? 'sloppy' : 'bad', dist: b.x - b.takeoffX, height: b.maxY - b.takeoffY };
        ev.push(r);
      }
    }
  }

  function crash(b, why, ev) { if (b.crashed) return; b.crashed = true; b.crashWhy = why; b.boosting = false; ev.push({ t: 'crash', why }); }

  root.BikePhys = { makeTrack, newBike, step, specs, hubFor, clearance, REAR, FRONT, RAD, LFREE, LMIN, BODY, G, DX, JUMP, wrapA, rot };
  if (typeof module !== 'undefined') module.exports = root.BikePhys;
})(typeof window !== 'undefined' ? window : globalThis);
