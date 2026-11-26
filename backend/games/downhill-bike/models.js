// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// Every 3D model the game draws besides the rider (a CC0 Quaternius character, assets/models.js): the dirt bike
// with moving wheels, fork, swingarm and shock, plus the scenery: pines, rocks, cacti, banners, gates, coins.
// All of it is built here from real geometry (tubes, lathes, tori, extrusions); nothing is a stand-in box.
(function () {
  'use strict';
  const T = THREE;
  const MAT = {};
  function std(color, o = {}) { return new T.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0, flatShading: !!o.flat, emissive: o.e || 0x000000, emissiveIntensity: o.ei ?? 1, side: o.side || T.FrontSide }); }
  function mesh(g, m, cast = true) { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = false; return o; }
  function P3(o, x, y, z) { o.position.set(x, y, z); return o; }
  function tube(pts, r, m, seg = 24, closed = false) { const c = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p)), closed, 'catmullrom', 0.2); return mesh(new T.TubeGeometry(c, seg, r, 10, closed), m); }
  function between(a, b, r, m, rs = 10) { // a cylinder from point a to point b
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), len = d.length();
    const o = mesh(new T.CylinderGeometry(r, r, 1, rs), m); o.position.copy(A).add(B).multiplyScalar(0.5); o.scale.y = len; o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o;
  }
  function setBetween(o, a, b, ln = 1) { const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length(); o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); o.scale.y = len * ln; o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); }

  // ---- The tyre and wheel: knobbly tread, rim, spokes, hub, brake disc ------------------------------------------------
  function wheel(R, m) {
    const g = new T.Group();
    const tyre = mesh(new T.TorusGeometry(R - 0.075, 0.078, 14, 40), m.tyre); g.add(tyre);
    // tread blocks: two rows of knobs around the tyre
    const knob = new T.BoxGeometry(0.05, 0.05, 0.05), kn = new T.InstancedMesh(knob, m.tyre, 40 * 2);
    const mt = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(1, 1, 1), p = new T.Vector3();
    for (let i = 0; i < 40; i++) for (let side = 0; side < 2; side++) {
      const a = i / 40 * Math.PI * 2 + side * 0.08;
      q.setFromEuler(new T.Euler(0, 0, a)); p.set(Math.cos(a) * (R + 0.002), Math.sin(a) * (R + 0.002), (side ? 0.045 : -0.045));
      s.set(1.5, 1.2, 1.4); mt.compose(p, q, s); kn.setMatrixAt(i * 2 + side, mt);
    }
    kn.castShadow = true; g.add(kn);
    const rim = mesh(new T.TorusGeometry(R - 0.16, 0.025, 8, 36), m.rim); g.add(rim);
    const hub = mesh(new T.CylinderGeometry(0.05, 0.05, 0.12, 14), m.rim); hub.rotation.x = Math.PI / 2; g.add(hub);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, sp = between([Math.cos(a) * 0.05, Math.sin(a) * 0.05, (i % 2 ? 0.035 : -0.035)], [Math.cos(a) * (R - 0.16), Math.sin(a) * (R - 0.16), 0], 0.006, m.rim, 4); g.add(sp); }
    const disc = mesh(new T.CylinderGeometry(0.115, 0.115, 0.008, 22), m.disc); disc.rotation.x = Math.PI / 2; disc.position.z = 0.062; g.add(disc);
    return g;
  }

  // ---- The bike: x forward, y up, z across; origin at the centre of mass ----------------------------------------------
  const PAINTS = [
    { name: 'Flame', body: 0xe8452c, trim: 0xffd23a, seat: 0x1c1c20 },
    { name: 'Ocean', body: 0x1f7ae0, trim: 0xf4f6f8, seat: 0x16212e },
    { name: 'Lime', body: 0x66c23a, trim: 0x16301a, seat: 0x1a1d16 },
    { name: 'Sun', body: 0xffc21a, trim: 0x23262b, seat: 0x23262b },
    { name: 'Berry', body: 0xb23ad8, trim: 0xffe6fa, seat: 0x241630 },
  ];
  function bike(paint = 0, level = {}) {
    const P = PAINTS[paint % PAINTS.length], R = 0.38;
    const m = {
      body: std(P.body, { r: 0.35, m: 0.1 }), trim: std(P.trim, { r: 0.4 }), seat: std(P.seat, { r: 0.85 }),
      steel: std(0xc3c9d0, { r: 0.28, m: 0.85 }), dark: std(0x23262b, { r: 0.5, m: 0.5 }), tyre: std(0x17181a, { r: 0.95 }), rim: std(0xe3e6ea, { r: 0.25, m: 0.9 }),
      disc: std(0x9aa1a8, { r: 0.3, m: 0.9 }), gold: std(0xe8b020, { r: 0.3, m: 0.9 }), light: std(0xfff6d0, { r: 0.2, e: 0xfff0b0, ei: 0.9 }), rubber: std(0x111214, { r: 0.9 }),
      spring: std(level.suspension >= 3 ? 0xe8b020 : 0xd23a2c, { r: 0.4, m: 0.5 }), pipe: std(level.engine >= 3 ? 0xe8b020 : 0xaeb4bb, { r: 0.25, m: 0.9 }), glass: std(0x9fe3ff, { r: 0.1, m: 0.2 }),
    };
    const root = new T.Group(), body = new T.Group(); body.position.y = -0.18; root.add(body); // the frame sits 0.18 m lower than the physics origin: seat height 0.9 m above the ground
    // frame: head tube to swingarm pivot, a cradle under the engine, rails to the tail
    body.add(tube([[0.5, 0.62, 0], [0.18, 0.5, 0], [-0.05, 0.3, 0], [-0.28, -0.12, 0]], 0.035, m.steel));
    for (const z of [-0.07, 0.07]) {
      body.add(tube([[0.5, 0.56, z], [0.28, 0.14, z * 1.5], [0.02, -0.2, z * 1.5], [-0.28, -0.17, z]], 0.026, m.steel));
      body.add(tube([[-0.25, 0.34, z], [-0.62, 0.5, z * 1.2], [-0.92, 0.46, z * 1.1]], 0.024, m.steel));
      body.add(tube([[-0.28, -0.12, z], [-0.5, 0.2, z], [-0.62, 0.48, z * 1.2]], 0.022, m.steel));
    }
    // fuel tank (a stretched, tapered lathe) and shrouds
    const tank = new T.Mesh(new T.SphereGeometry(1, 24, 14), m.body); tank.scale.set(0.27, 0.15, 0.13); tank.position.set(0.17, 0.55, 0); tank.rotation.z = -0.12; tank.castShadow = true; body.add(tank);
    const tnk2 = new T.Mesh(new T.SphereGeometry(1, 20, 12), m.trim); tnk2.scale.set(0.1, 0.04, 0.135); tnk2.position.set(0.22, 0.64, 0); tnk2.rotation.z = -0.12; body.add(tnk2);
    for (const z of [-1, 1]) { const sh = new T.Mesh(new T.SphereGeometry(1, 16, 10), m.body); sh.scale.set(0.22, 0.12, 0.035); sh.position.set(-0.15, 0.38, z * 0.12); sh.rotation.z = 0.15; sh.castShadow = true; body.add(sh); }
    // seat and tail
    const seatPath = new T.Shape(); seatPath.moveTo(0, 0); seatPath.lineTo(0.5, 0.0); seatPath.quadraticCurveTo(0.62, 0.02, 0.62, 0.09); seatPath.lineTo(0.0, 0.14); seatPath.quadraticCurveTo(-0.08, 0.1, 0, 0);
    const seat = mesh(new T.ExtrudeGeometry(seatPath, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), m.seat); seat.position.set(-0.78, 0.4, -0.1); body.add(seat);
    const tail = new T.Mesh(new T.SphereGeometry(1, 14, 10), m.body); tail.scale.set(0.32, 0.07, 0.11); tail.position.set(-0.78, 0.47, 0); tail.rotation.z = 0.1; tail.castShadow = true; body.add(tail);
    // engine: crankcase, cylinder and head, clutch cover, in steel and the body colour
    const eng = new T.Group(); body.add(eng);
    eng.add(mesh(new T.CylinderGeometry(0.15, 0.15, 0.22, 20), m.steel).rotateX(Math.PI / 2).translateY(0)); eng.children[0].position.set(-0.08, -0.12, 0);
    const cyl = mesh(new T.BoxGeometry(0.22, 0.3, 0.2), m.dark); cyl.position.set(0.1, 0.06, 0); cyl.rotation.z = -0.5; eng.add(cyl);
    for (let i = 0; i < 5; i++) { const fin = mesh(new T.BoxGeometry(0.26, 0.012, 0.23), m.steel); fin.position.set(0.12 + i * 0.012 * 0, 0.12 + i * 0.045, 0); fin.position.x = 0.07 + i * 0.045 * 0.6 + 0.04; fin.rotation.z = -0.5; eng.add(fin); }
    const cover = mesh(new T.CylinderGeometry(0.11, 0.11, 0.03, 20), m.body); cover.rotation.x = Math.PI / 2; cover.position.set(-0.08, -0.12, 0.125); eng.add(cover);
    // exhaust: header from the cylinder around the side, a muffler to the tail
    body.add(tube([[0.18, 0.02, 0.1], [0.3, -0.08, 0.17], [-0.1, -0.1, 0.21], [-0.45, 0.14, 0.2], [-0.8, 0.32, 0.2]], 0.034, m.pipe, 20));
    const muff = mesh(new T.CylinderGeometry(0.052, 0.052, 0.42, 16), m.pipe); muff.rotation.z = Math.PI / 2 + 0.28; muff.position.set(-0.72, 0.34, 0.2); body.add(muff);
    const tip = mesh(new T.CylinderGeometry(0.05, 0.05, 0.03, 14), m.dark); tip.rotation.z = Math.PI / 2 + 0.28; tip.position.set(-0.95, 0.4, 0.2); body.add(tip);
    // footpegs, chain guard, number plates, tail light
    for (const z of [-0.2, 0.2]) { const peg = mesh(new T.CylinderGeometry(0.014, 0.014, 0.12, 8), m.steel); peg.rotation.x = Math.PI / 2; peg.position.set(-0.08, -0.16, z + (z > 0 ? 0.04 : -0.04)); body.add(peg); }
    const plate = mesh(new T.PlaneGeometry(0.3, 0.3), new T.MeshBasicMaterial({ color: 0xffffff }), false); plate.position.set(0.62, 0.78, 0); plate.rotation.set(0, Math.PI / 2, 0.55); plate.scale.set(1, 0.9, 1); body.add(plate);
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d');
    cx.fillStyle = '#f7f1dc'; cx.fillRect(0, 0, 128, 128); cx.fillStyle = '#' + P.body.toString(16).padStart(6, '0'); cx.beginPath(); cx.arc(64, 64, 52, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.font = 'bold 76px Fredoka, Arial'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('7', 64, 70);
    plate.material.map = new T.CanvasTexture(cv); plate.material.needsUpdate = true;
    const plate2 = plate.clone(); plate2.position.set(-0.92, 0.5, 0); plate2.rotation.set(0, -Math.PI / 2, 0.2); plate2.scale.set(0.6, 0.55, 1); body.add(plate2);
    const tl = mesh(new T.BoxGeometry(0.03, 0.04, 0.1), std(0xff2a2a, { e: 0xff1010, ei: 0.8 })); tl.position.set(-0.96, 0.52, 0); body.add(tl);
    // front end: handlebars, grips, levers, headlight, number board, forks (the lower legs move with the suspension)
    const bars = new T.Group(); bars.position.set(0.5, 0.64, 0); body.add(bars);
    const bar = tube([[-0.02, 0.14, -0.36], [0.0, 0.2, -0.2], [0.0, 0.22, 0], [0.0, 0.2, 0.2], [-0.02, 0.14, 0.36]], 0.014, m.steel, 18); bars.add(bar);
    const grips = {}; // the rider's hands hold these: R is -z, L is +z
    for (const z of [-1, 1]) { const gr = mesh(new T.CylinderGeometry(0.02, 0.02, 0.13, 10), m.rubber); gr.rotation.x = Math.PI / 2; gr.position.set(-0.02, 0.14, z * 0.31); bars.add(gr); grips[z > 0 ? 'L' : 'R'] = gr; const lv = between([0.01, 0.15, z * 0.22], [0.1, 0.12, z * 0.3], 0.006, m.dark, 5); bars.add(lv); }
    const hl = new T.Mesh(new T.SphereGeometry(0.07, 14, 10), m.light); hl.scale.set(0.8, 1, 1); hl.position.set(0.1, 0.06, 0); bars.add(hl);
    const hcow = mesh(new T.CylinderGeometry(0.085, 0.085, 0.07, 16), m.body); hcow.rotation.z = Math.PI / 2; hcow.position.set(0.06, 0.06, 0); bars.add(hcow);
    const yoke = mesh(new T.BoxGeometry(0.06, 0.04, 0.26), m.steel); yoke.position.set(0.0, -0.05, 0); bars.add(yoke);
    const frontTop = [0.5, 0.56], stanchions = [], sliders = [];
    for (const z of [-0.1, 0.1]) { const st = mesh(new T.CylinderGeometry(0.022, 0.022, 1, 10), m.gold); body.add(st); stanchions.push({ o: st, z }); const sl = mesh(new T.CylinderGeometry(0.03, 0.03, 1, 10), m.steel); body.add(sl); sliders.push({ o: sl, z }); }
    // swingarm and shock
    const swing = new T.Group(); body.add(swing);
    const swArms = [-0.07, 0.07].map(z => { const a = mesh(new T.BoxGeometry(1, 0.045, 0.035), m.steel); swing.add(a); return { o: a, z }; });
    const shock = mesh(new T.CylinderGeometry(0.022, 0.022, 1, 10), m.dark); body.add(shock);
    const spring = mesh(new T.CylinderGeometry(0.04, 0.04, 1, 12, 1, true), m.spring); body.add(spring);
    const springRing = []; for (let i = 0; i < 7; i++) { const r = mesh(new T.TorusGeometry(0.042, 0.008, 6, 14), m.spring, false); body.add(r); springRing.push(r); }
    // chain
    const chain = mesh(new T.BoxGeometry(1, 0.012, 0.012), m.dark, false); body.add(chain); const chain2 = chain.clone(); body.add(chain2);
    const spr = mesh(new T.CylinderGeometry(0.09, 0.09, 0.02, 18), m.steel); spr.rotation.x = Math.PI / 2; spr.position.set(-0.08, -0.12, -0.09); body.add(spr);
    // front mudguard and rear guard
    const fGuard = mesh(new T.TorusGeometry(R + 0.05, 0.02, 6, 16, 1.5), m.trim); fGuard.scale.z = 5; body.add(fGuard);
    const rGuard = mesh(new T.BoxGeometry(0.5, 0.015, 0.14), m.trim); rGuard.position.set(-0.88, 0.24, 0); rGuard.rotation.z = 0.12; body.add(rGuard);
    // wheels
    const rw = wheel(R, m), fw = wheel(R, m); const rwG = new T.Group(), fwG = new T.Group(); rwG.add(rw); fwG.add(fw); body.add(rwG, fwG);
    root.userData = { grips, body, rw, fw, rwG, fwG, stanchions, sliders, swing, swArms, shock, spring, springRing, chain, chain2, fGuard, bars, frontTop, paint: P, R, plate };
    return root;
  }

  // poses the moving parts from the physics (chassis-local hubs)
  function poseBike(root, rear, front, steer = 0, boostGlow = 0) {
    const u = root.userData, R = u.R; rear = [rear[0], rear[1] + 0.18]; front = [front[0], front[1] + 0.18];
    u.rwG.position.set(rear[0], rear[1], 0); u.fwG.position.set(front[0], front[1], 0);
    // fork: slanted from the yoke to the front hub
    const top = [0.5, 0.58, 0], ang = Math.atan2(front[0] - top[0], top[1] - front[1]);
    for (const s of u.stanchions) { setBetween(s.o, [top[0], top[1], s.z], [top[0] + (front[0] - top[0]) * 0.55, top[1] + (front[1] - top[1]) * 0.55, s.z]); }
    for (const s of u.sliders) { setBetween(s.o, [top[0] + (front[0] - top[0]) * 0.45, top[1] + (front[1] - top[1]) * 0.45, s.z], [front[0], front[1], s.z * 1.4]); }
    u.fGuard.position.set(front[0], front[1], 0); u.fGuard.rotation.z = 0.35;
    // swingarm from the pivot to the rear hub
    const piv = [-0.28, -0.16];
    for (const a of u.swArms) { setBetween(a.o, [piv[0], piv[1], a.z], [rear[0], rear[1], a.z]); a.o.rotation.set(0, 0, 0); a.o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(rear[0] - piv[0], rear[1] - piv[1], 0).normalize()); a.o.scale.set(0.04, Math.hypot(rear[0] - piv[0], rear[1] - piv[1]), 0.035 / 0.035); }
    // shock from the frame to the swingarm
    const sa = [-0.32, 0.38, 0], sb = [piv[0] + (rear[0] - piv[0]) * 0.45, piv[1] + (rear[1] - piv[1]) * 0.45 + 0.02, 0];
    setBetween(u.shock, sa, sb, 1); setBetween(u.spring, sa, sb, 0.82);
    u.springRing.forEach((r, i) => { const k = (i + 0.5) / u.springRing.length; r.position.set(sa[0] + (sb[0] - sa[0]) * (0.1 + k * 0.8), sa[1] + (sb[1] - sa[1]) * (0.1 + k * 0.8), 0); r.rotation.set(0, 0, 0); r.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(sb[0] - sa[0], sb[1] - sa[1], 0).normalize().cross(new T.Vector3(0, 0, 1)).length() > 0.001 ? new T.Vector3(sb[0] - sa[0], sb[1] - sa[1], 0).normalize() : new T.Vector3(0, 0, 1)); });
    // chain from the engine sprocket to the rear sprocket
    const c0 = [-0.08, -0.12], c1 = [rear[0], rear[1]];
    setBetween(u.chain, [c0[0], c0[1] + 0.085, -0.09], [c1[0], c1[1] + 0.085, -0.09]); setBetween(u.chain2, [c0[0], c0[1] - 0.085, -0.09], [c1[0], c1[1] - 0.085, -0.09]);
    u.chain.scale.x = 1; u.chain.scale.z = 1; u.chain2.scale.x = 1; u.chain2.scale.z = 1;
  }
  // the box geometry's long side is its x: orient chains and swing arms by rotating z; the helper above sets y scale, so
  // chain and arm meshes are built as Y-aligned cylinders instead
  function fixLongParts(root) {
    const u = root.userData, mk = (m, r) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, 1, 8), m); o.castShadow = true; return o; };
    for (const a of u.swArms) { const par = a.o.parent; par.remove(a.o); a.o = mk(a.o.material, 0.025); par.add(a.o); }
    for (const k of ['chain', 'chain2']) { const par = u[k].parent; const mat = u[k].material; par.remove(u[k]); u[k] = mk(mat, 0.007); u[k].castShadow = false; par.add(u[k]); }
  }
  function bikeFull(paint, level) { const b = bike(paint, level); fixLongParts(b); return b; }

  // ---- Scenery ----------------------------------------------------------------------------------------------------------
  // merge helper: vertex-coloured geometry batches, so a forest is a handful of draw calls
  class Parts {
    constructor() { this.pos = []; this.col = []; this.idx = []; this.nor = []; }
    add(geom, color, mat4, jitter = 0, rnd = Math.random) {
      const g = geom, p = g.attributes.position, n = g.attributes.normal, base = this.pos.length / 3, c = new T.Color(color);
      const v = new T.Vector3(), nv = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(mat4);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mat4); this.pos.push(v.x, v.y, v.z); nv.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(nv.x, nv.y, nv.z); const sh = 1 + (rnd() - 0.5) * jitter; this.col.push(c.r * sh, c.g * sh, c.b * sh); }
      if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(base + g.index.getX(i));
      else for (let i = 0; i < p.count; i++) this.idx.push(base + i);
    }
    build() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3)); g.setIndex(this.idx); g.computeBoundingSphere(); return g; }
  }
  const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  const G = {
    cone: new T.ConeGeometry(1, 1, 7, 1), cyl: new T.CylinderGeometry(1, 1, 1, 7, 1), ico: new T.IcosahedronGeometry(1, 1), ico0: new T.IcosahedronGeometry(1, 0), box: new T.BoxGeometry(1, 1, 1), sph: new T.SphereGeometry(1, 8, 6),
  };
  function pine(P, x, y, z, s, rnd, c1, c2, snow) {
    P.add(G.cyl, 0x5a3d26, M4(x, y + s * 0.6, z, 0, 0, 0, s * 0.12, s * 1.2, s * 0.12), 0.3, rnd);
    const tiers = 4; for (let i = 0; i < tiers; i++) { const k = i / tiers, r = s * (0.95 - k * 0.62), h = s * 1.15; P.add(G.cone, i % 2 ? c1 : c2, M4(x, y + s * (1.0 + k * 1.75), z, 0, rnd() * 6, 0, r, h, r), 0.35, rnd); if (snow) P.add(G.cone, 0xf2f7ff, M4(x, y + s * (1.0 + k * 1.75) + h * 0.14, z, 0, rnd() * 6, 0, r * 0.8, h * 0.72, r * 0.8), 0.1, rnd); }
  }
  function rock(P, x, y, z, s, rnd, c) { P.add(G.ico, c, M4(x, y + s * 0.4, z, rnd() * 3, rnd() * 6, rnd() * 3, s * (0.8 + rnd() * 0.5), s * (0.55 + rnd() * 0.4), s * (0.7 + rnd() * 0.5)), 0.5, rnd); }
  function cactus(P, x, y, z, s, rnd) {
    const c = 0x3f8f4a; P.add(G.cyl, c, M4(x, y + s * 1.2, z, 0, 0, 0, s * 0.26, s * 2.4, s * 0.26), 0.2, rnd); P.add(G.sph, c, M4(x, y + s * 2.4, z, 0, 0, 0, s * 0.26, s * 0.26, s * 0.26), 0.2, rnd);
    for (const d of [-1, 1]) if (rnd() < 0.8) { const hh = 0.7 + rnd() * 0.5; P.add(G.cyl, c, M4(x + d * s * 0.5, y + s * hh, z, 0, 0, 0, s * 0.18, s * 0.9, s * 0.18), 0.2, rnd); P.add(G.cyl, c, M4(x + d * s * 0.34, y + s * (hh - 0.4), z, 0, 0, Math.PI / 2, s * 0.14, s * 0.5, s * 0.14), 0.2, rnd); P.add(G.sph, c, M4(x + d * s * 0.5, y + s * (hh + 0.45), z, 0, 0, 0, s * 0.18, s * 0.18, s * 0.18), 0.2, rnd); }
  }
  function mesa(P, x, y, z, w, h, d, c1, c2, rnd) { for (let i = 0; i < 3; i++) P.add(G.cyl, i % 2 ? c1 : c2, M4(x, y + h * (i + 0.5) / 3, z, 0, rnd() * 3, 0, w * (1 - i * 0.12), h / 3, d * (1 - i * 0.12)), 0.2, rnd); }
  function crystal(P, x, y, z, s, rnd, c) { P.add(G.ico0, c, M4(x, y + s, z, 0.2 * (rnd() - 0.5), rnd() * 6, 0.3 * (rnd() - 0.5), s * 0.35, s * 1.3, s * 0.35), 0.3, rnd); }

  // a coin: a gold disc with a rim and an embossed bolt, spun by the game
  function coin() {
    const g = new T.Group(), gold = std(0xffc21a, { r: 0.25, m: 0.9, e: 0x7a4a00, ei: 0.35 });
    const disc = mesh(new T.CylinderGeometry(0.34, 0.34, 0.07, 24), gold, false); disc.rotation.x = Math.PI / 2; g.add(disc);
    const rim = mesh(new T.TorusGeometry(0.32, 0.03, 8, 24), std(0xfff0a0, { r: 0.2, m: 0.9, e: 0x7a5a00, ei: 0.3 }), false); g.add(rim);
    const bolt = new T.Shape(); bolt.moveTo(0.04, 0.2); bolt.lineTo(-0.11, -0.02); bolt.lineTo(-0.01, -0.02); bolt.lineTo(-0.05, -0.2); bolt.lineTo(0.12, 0.03); bolt.lineTo(0.02, 0.03); bolt.closePath();
    for (const z of [0.04, -0.04]) { const b = mesh(new T.ExtrudeGeometry(bolt, { depth: 0.015, bevelEnabled: false }), std(0xb87a10, { r: 0.4, m: 0.6 }), false); b.position.z = z > 0 ? 0.035 : -0.05; g.add(b); }
    return g;
  }
  // gate arch with a banner (the text is drawn onto a canvas texture by the game)
  function gate(w, color, text, flag) {
    const g = new T.Group(), post = std(0xdad6cc, { r: 0.6 }), col = std(color, { r: 0.5 });
    for (const z of [-w / 2, w / 2]) { g.add(P3(mesh(new T.CylinderGeometry(0.22, 0.28, 6.4, 12), post), 0, 3.2, z)); g.add(P3(mesh(new T.CylinderGeometry(0.3, 0.3, 0.5, 12), col), 0, 0.25, z)); }
    const bannerGeo = new T.PlaneGeometry(w + 0.3, 1.9);
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 240; const c = cv.getContext('2d');
    if (flag === 'check') { const s = 30; for (let i = 0; i * s < 1024; i++) for (let j = 0; j * s < 240; j++) { c.fillStyle = (i + j) % 2 ? '#15151a' : '#f4f4ef'; c.fillRect(i * s, j * s, s, s); } c.fillStyle = 'rgba(255,255,255,0.0)'; }
    else { const gr = c.createLinearGradient(0, 0, 0, 240); gr.addColorStop(0, '#' + new T.Color(color).getHexString()); gr.addColorStop(1, '#' + new T.Color(color).multiplyScalar(0.6).getHexString()); c.fillStyle = gr; c.fillRect(0, 0, 1024, 240); }
    c.font = 'bold 150px Fredoka, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 22; c.strokeStyle = '#26190c'; c.strokeText(text, 512, 126); c.fillStyle = '#fff6dc'; c.fillText(text, 512, 126);
    const tex = new T.CanvasTexture(cv); tex.anisotropy = 4;
    const bm = new T.MeshStandardMaterial({ map: tex, roughness: 0.7, side: T.DoubleSide });
    const ban = new T.Mesh(bannerGeo, bm); ban.rotation.y = Math.PI / 2; ban.position.set(0, 6.1, 0); ban.castShadow = true; g.add(ban);
    g.userData.tex = tex; g.userData.banner = ban;
    return g;
  }
  function flag(color) { const g = new T.Group(); g.add(P3(mesh(new T.CylinderGeometry(0.06, 0.07, 4.2, 8), std(0xe8e6e0, { r: 0.5 })), 0, 2.1, 0)); const f = new T.Mesh(new T.PlaneGeometry(1.8, 1.1, 8, 1), std(color, { r: 0.6, side: T.DoubleSide })); f.position.set(0, 3.55, 0.9); f.rotation.y = Math.PI / 2; g.add(f); g.userData.flag = f; return g; }
  function chevron(color) { // a jump warning board: three chevrons on a post
    const g = new T.Group(); g.add(P3(mesh(new T.CylinderGeometry(0.05, 0.05, 1.6, 6), std(0x555a60, { r: 0.5 })), 0, 0.8, 0));
    const board = new T.Mesh(new T.PlaneGeometry(1.4, 0.9), new T.MeshBasicMaterial({ color: 0xffc21a })); board.position.y = 1.7; board.rotation.y = Math.PI / 2; g.add(board);
    const sh = new T.Shape(); sh.moveTo(-0.15, 0.3); sh.lineTo(0.1, 0); sh.lineTo(-0.15, -0.3); sh.lineTo(-0.05, -0.3); sh.lineTo(0.2, 0); sh.lineTo(-0.05, 0.3); sh.closePath();
    for (let i = 0; i < 3; i++) { const c = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: 0x26190c })); c.position.set(0.01, 1.7, (i - 1) * 0.4 ); c.rotation.y = Math.PI / 2; c.scale.set(1, 1, 1); g.add(c); }
    return g;
  }

  window.MODELS = { bike: bikeFull, poseBike, PAINTS, Parts, M4, G, pine, rock, cactus, mesa, crystal, coin, gate, flag, chevron, std, mesh, MAT };
})();
