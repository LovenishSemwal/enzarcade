// PROTOTYPE - NOT FOR PRODUCTION
// Question: is dropping turret floors onto a tower while zombies climb it a defence worth playing level after level?
// Date: 2026-11-27
// The world around the characters, built from three.js primitives and merged into a few meshes with a
// colour per vertex: the ruined plaza, the tower floors with their turrets and balconies, the supply
// helicopter, the foundation. The characters are rigged CC0 models (assets/models.js, see assets/provenance.yaml).
'use strict';
(function () {
  const T = THREE;
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(1, 1, 1);
  const BOX = new T.BoxGeometry(1, 1, 1).toNonIndexed();
  class Parts {
    constructor() { this.list = []; }
    push(g, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
      g = g.index ? g.toNonIndexed() : g.clone();
      _m.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz));
      g.applyMatrix4(_m);
      const c = new T.Color(color), n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      this.list.push(g); return this;
    }
    box(w, h, d, color, x, y, z, rx, ry, rz) { return this.push(BOX, color, x, y, z, rx, ry, rz, w, h, d); }
    cyl(rt, rb, h, seg, color, x, y, z, rx, ry, rz) { return this.push(new T.CylinderGeometry(rt, rb, h, seg), color, x, y, z, rx, ry, rz); }
    ball(r, color, x, y, z, detail = 0, sx = 1, sy = 1, sz = 1) { return this.push(new T.IcosahedronGeometry(r, detail), color, x, y, z, 0, 0, 0, sx, sy, sz); }
    beam(a, b, t, color) { // a thin bar from point a to point b
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
      const g = BOX.clone(); g.applyMatrix4(new T.Matrix4().makeScale(t, len, t));
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize()));
      g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      return this.push(g, color);
    }
    append(o, x = 0, y = 0, z = 0, ry = 0, sc = 1, rx = 0, rz = 0) {
      _m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sc, sc, sc));
      for (const g of o.list) { const c = g.clone(); c.applyMatrix4(_m); this.list.push(c); }
      return this;
    }
    build() {
      let n = 0; for (const g of this.list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const g of this.list) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3); o += g.attributes.position.count; }
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
      out.computeBoundingSphere(); out.computeBoundingBox();
      return out;
    }
  }
  const MAT = {
    body: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    lit: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffe2a0, emissiveIntensity: 1.0 }),
    far: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7d93ab, emissiveIntensity: 0.4 }),
    cloud: new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x9aaabb, emissiveIntensity: 0.35, fog: false }),
  };
  function mesh(geo, mat, shadow = true) { const m = new T.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function seeded(s) { let a = s | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function skyTexture(th) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, th.sky[0]); g.addColorStop(0.55, th.sky[1]); g.addColorStop(1, th.sky[2]); x.fillStyle = g; x.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  // ---- wrecks and junk on the deck's edges ---------------------------------------------------------------
  function wreckParts(kind, rnd) {
    const p = new Parts(), cols = [0x6e4a3c, 0x44586a, 0x7a3030, 0x5b5f48, 0x8a7a5a], c = cols[Math.floor(rnd() * cols.length)], dark = 0x23262b;
    if (kind === 'car') {
      p.box(1.9, 0.6, 4.3, c, 0, 0.75, 0); p.box(1.7, 0.55, 2.2, c, 0, 1.3, -0.3); p.box(1.55, 0.4, 1.9, 0x1d242c, 0, 1.32, -0.3);
      p.box(1.92, 0.12, 4.32, dark, 0, 0.45, 0); p.box(1.2, 0.08, 1.5, 0x4a3328, 0.1, 1.07, 1.4, -0.35); // a rusty open hood
      for (const [x, z, s] of [[-0.95, 1.3, 1], [0.95, 1.3, 1], [-0.95, -1.35, 0.8], [0.95, -1.35, 1]]) p.cyl(0.36 * s, 0.36 * s, 0.26, 10, 0x1a1c1f, x, 0.36 * s, z, 0, 0, Math.PI / 2);
    } else if (kind === 'truck') {
      p.box(2.4, 2.4, 4.8, c, 0, 1.6, -1.2); p.box(2.3, 1.6, 1.8, c, 0, 1.2, 1.9); p.box(2.1, 0.7, 0.1, 0x1d242c, 0, 1.6, 2.82);
      p.box(2.42, 0.2, 7.2, dark, 0, 0.55, 0); for (const z of [-3, -1.8, 2.2]) for (const s of [-1, 1]) p.cyl(0.55, 0.55, 0.4, 10, 0x1a1c1f, s * 1.2, 0.55, z, 0, 0, Math.PI / 2);
    } else if (kind === 'crates') {
      for (let i = 0; i < 4; i++) { const x = (i % 2) * 1.25 - 0.6, y = i > 1 ? 1.35 : 0.6, z = (i * 0.17 % 0.4); p.box(1.2, 1.2, 1.2, [0x8a6a44, 0x7a5a38, 0x9a7a4c][i % 3], x, y, z, 0, (rnd() - 0.5) * 0.4); p.box(1.22, 0.12, 1.22, 0x4a3a28, x, y + 0.3, z, 0, 0); }
    } else if (kind === 'barrier') {
      for (let i = 0; i < 3; i++) { p.box(1.6, 0.9, 0.5, i % 2 ? 0xf4f1e6 : 0xe86a22, (i - 1) * 1.7, 0.7, 0, 0, (rnd() - 0.5) * 0.2); p.box(0.1, 0.5, 0.1, dark, (i - 1) * 1.7 - 0.6, 0.25, 0); p.box(0.1, 0.5, 0.1, dark, (i - 1) * 1.7 + 0.6, 0.25, 0); }
    } else if (kind === 'sandbags') {
      for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) p.ball(0.5, [0xb8a478, 0xa89468, 0xc4b080][(i + r) % 3], (i - (3 - r) / 2) * 0.95, 0.3 + r * 0.45, 0, 1, 1.15, 0.65, 0.8);
    } else if (kind === 'tires') {
      for (let i = 0; i < 5; i++) p.cyl(0.55, 0.55, 0.45, 12, 0x1c1d20, (i % 3) * 1.0 - 0.8, 0.25 + Math.floor(i / 3) * 0.45, (i % 2) * 0.3, Math.PI / 2 * (i % 2));
    }
    return p;
  }

  function cloud(rnd) {
    const p = new Parts(), n = 5 + Math.floor(rnd() * 3), puffs = [];
    for (let i = 0; i < n; i++) puffs.push([(i - (n - 1) / 2) * 1.9 + (rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 1.8, 1.5 + rnd() * 0.7]);
    for (let i = 0; i < 2; i++) puffs.push([(i - 0.5) * 2.4 + (rnd() - 0.5), 1.3 + rnd() * 0.5, (rnd() - 0.5), 2.0 + rnd() * 0.8]);
    for (const [x, y, z, r] of puffs) p.ball(r, 0xffffff, x, y, z, 1);
    const g = p.build(), pos = g.attributes.position, col = g.attributes.color, nor = g.attributes.normal, lo = new T.Color(0xb9c9dc), hi = new T.Color(0xffffff), c = new T.Color();
    for (let i = 0; i < pos.count; i++) { let y = pos.getY(i); if (y < -0.35) { y = -0.35; pos.setY(i, y); nor.setXYZ(i, 0, -1, 0); } c.copy(lo).lerp(hi, clamp01((y + 0.35) / 2.6)); col.setXYZ(i, c.r, c.g, c.b); }
    g.computeBoundingSphere(); return new T.Mesh(g, MAT.cloud);
  }

  // ---- the six places the levels happen -----------------------------------------------------------
  const THEMES = [
    { name: 'Dusty Plaza', sky: ['#27468f', '#e0845a', '#ffd7a0'], fog: 0xe6b08a, near: 55, far: 210, sun: 0xffc48c, sunI: 2.7, hemi: [0xffd9b8, 0x6a5a78], ground: 0x8a7458, plaza: 0xa39a8c, road: 0x4a4d57, ruin: 0xc99a82, tree: 0x5b4a36, lamp: 1 },
    { name: 'Frozen Depot', sky: ['#5f87b8', '#a9c6e2', '#eaf4ff'], fog: 0xcfe0ee, near: 50, far: 190, sun: 0xdfeaff, sunI: 2.5, hemi: [0xe6f0ff, 0x7d8aa0], ground: 0xdfe8f0, plaza: 0xc3ccd6, road: 0x5c6670, ruin: 0xa9b6c4, tree: 0x4e5a52, snow: true, lamp: 1 },
    { name: 'Harbor Night', sky: ['#050b1d', '#142a52', '#2c4a7a'], fog: 0x14264a, near: 38, far: 160, sun: 0x8fb4ff, sunI: 1.6, hemi: [0x6f8fd0, 0x1b2236], ground: 0x30384a, plaza: 0x424c60, road: 0x20252f, ruin: 0x4a5670, tree: 0x1d2a36, lamp: 1, night: true },
    { name: 'Toxic Marsh', sky: ['#1c3a2a', '#5f8f4a', '#c9e08a'], fog: 0x93b86a, near: 40, far: 170, sun: 0xe9ffb0, sunI: 2.0, hemi: [0xd4f0a0, 0x3a4a2a], ground: 0x4f6b3a, plaza: 0x77806a, road: 0x3c4236, ruin: 0x6f8a60, tree: 0x2c3d22, lamp: 1, toxic: true },
    { name: 'Desert Fort', sky: ['#2f7fd0', '#8fc6ee', '#fff1c8'], fog: 0xf0dcae, near: 60, far: 240, sun: 0xfff0c8, sunI: 3.0, hemi: [0xfff2d0, 0x9a8450], ground: 0xd6b476, plaza: 0xc8a672, road: 0x8c7a5c, ruin: 0xd2ac7a, tree: 0x6a5a30, lamp: 0 },
    { name: 'Ash Crater', sky: ['#1b0a0a', '#6a2418', '#e0642a'], fog: 0x5a2a20, near: 40, far: 170, sun: 0xff9a5a, sunI: 2.2, hemi: [0xff9a70, 0x2a1612], ground: 0x3a2f2c, plaza: 0x4c403c, road: 0x241c1a, ruin: 0x6a4a3e, tree: 0x1a1210, lamp: 1, ash: true },
  ];
  const TYPES = {
    gun: { name: 'GATLING', accent: 0xf2c230 },
    cannon: { name: 'CANNON', accent: 0xe8742a },
    flame: { name: 'FLAMER', accent: 0xe8402a },
    tesla: { name: 'TESLA', accent: 0x34e0ff },
    sniper: { name: 'SNIPER', accent: 0x6fcf5a },
  };
  const GM = 0x3a3f47, GD = 0x23262b, GL = 0x6a717b;

  // ---- turrets: one per type, facing +z; the game turns the group to face its target ---------------------------
  const turretCache = {};
  function turretParts(type) {
    const p = new Parts(), q = new Parts(), ac = TYPES[type].accent;
    p.cyl(0.34, 0.42, 0.16, 12, GD, 0, 0.08, 0); // mounting ring
    if (type === 'gun') {
      p.cyl(0.2, 0.26, 0.5, 10, GM, 0, 0.4, 0); p.box(0.56, 0.42, 0.78, GM, 0, 0.88, 0); p.box(0.6, 0.12, 0.5, ac, 0, 1.12, -0.05); p.box(0.3, 0.3, 0.3, GD, 0.38, 0.84, -0.12);
      p.box(0.5, 0.34, 0.12, GD, 0, 0.86, 0.42);
      for (let i = 0; i < 3; i++) { const a = i * 2.094; q.cyl(0.055, 0.055, 1.1, 8, GL, Math.cos(a) * 0.14, 0.88 + Math.sin(a) * 0.14, 0.95, Math.PI / 2); }
      q.cyl(0.2, 0.2, 0.08, 10, GD, 0, 0.88, 0.5, Math.PI / 2); q.cyl(0.2, 0.2, 0.08, 10, GD, 0, 0.88, 1.35, Math.PI / 2);
    } else if (type === 'cannon') {
      p.box(0.9, 0.18, 0.7, GD, 0, 0.25, 0); for (const s of [-1, 1]) { p.cyl(0.3, 0.3, 0.14, 12, GD, s * 0.5, 0.32, -0.05, 0, 0, Math.PI / 2); p.box(0.14, 0.7, 0.8, GM, s * 0.4, 0.7, 0.05); }
      p.cyl(0.26, 0.26, 0.2, 12, ac, 0, 0.82, -0.28, Math.PI / 2); p.box(0.6, 0.22, 0.34, GM, 0, 0.56, 0.5);
      q.cyl(0.2, 0.26, 1.2, 12, GM, 0, 0.82, 0.62, Math.PI / 2); q.cyl(0.27, 0.27, 0.16, 12, ac, 0, 0.82, 1.18, Math.PI / 2); q.cyl(0.14, 0.14, 0.1, 10, GD, 0, 0.82, 1.28, Math.PI / 2);
    } else if (type === 'flame') {
      p.cyl(0.3, 0.3, 0.86, 12, ac, -0.38, 0.62, -0.1, Math.PI / 2, 0, Math.PI / 2); p.cyl(0.31, 0.31, 0.1, 12, GD, -0.38, 0.28, -0.1); p.cyl(0.31, 0.31, 0.1, 12, GD, -0.38, 0.96, -0.1);
      p.box(0.5, 0.4, 0.6, GM, 0.05, 0.7, 0.05); p.cyl(0.07, 0.07, 0.6, 6, GD, -0.2, 0.9, 0.1, 0, 0, Math.PI / 2.2);
      q.cyl(0.12, 0.15, 0.95, 10, GL, 0.05, 0.76, 0.8, Math.PI / 2); q.cyl(0.19, 0.12, 0.2, 10, GD, 0.05, 0.76, 1.3, Math.PI / 2); q.ball(0.09, 0xffb040, 0.05, 0.76, 1.42, 1);
    } else if (type === 'tesla') {
      p.cyl(0.4, 0.46, 0.26, 12, GD, 0, 0.3, 0);
      for (let i = 0; i < 4; i++) p.cyl(0.44 - i * 0.07, 0.5 - i * 0.07, 0.22, 12, i % 2 ? 0xb87333 : GM, 0, 0.55 + i * 0.22, 0);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; p.cyl(0.04, 0.04, 0.9, 6, ac, Math.cos(a) * 0.36, 0.9, Math.sin(a) * 0.36); }
      q.ball(0.24, ac, 0, 1.62, 0, 1);
    } else { // sniper
      p.cyl(0.04, 0.04, 0.9, 6, GD, -0.3, 0.45, -0.1, 0.35, 0, 0.35); p.cyl(0.04, 0.04, 0.9, 6, GD, 0.3, 0.45, -0.1, 0.35, 0, -0.35); p.cyl(0.04, 0.04, 0.9, 6, GD, 0, 0.45, -0.45, -0.4);
      p.box(0.22, 0.26, 1.0, GM, 0, 0.92, 0.0); p.box(0.18, 0.3, 0.5, ac, 0, 0.9, -0.5); p.cyl(0.08, 0.08, 0.5, 8, GD, 0, 1.14, 0.0, Math.PI / 2); p.cyl(0.1, 0.1, 0.1, 8, 0x7fe3ff, 0, 1.14, 0.27, Math.PI / 2);
      q.cyl(0.055, 0.07, 1.5, 8, GL, 0, 0.92, 1.0, Math.PI / 2); q.cyl(0.09, 0.09, 0.14, 8, GD, 0, 0.92, 1.76, Math.PI / 2);
    }
    return { p, q };
  }
  function turret(type) { // {root, rot (the part that recoils or spins), orb}
    if (!turretCache[type]) { const { p, q } = turretParts(type); turretCache[type] = { a: p.build(), b: q.build() }; }
    const c = turretCache[type], root = new T.Group(), rot = new T.Group();
    root.add(mesh(c.a, MAT.body)); rot.add(mesh(c.b, type === 'tesla' ? MAT.lit : MAT.body)); root.add(rot);
    if (type === 'gun') rot.position.y = 0; // spins about z, centred on the barrel axis (see game)
    return { root, rot };
  }

  // ---- floors: a steel and concrete module with a corner balcony for the gun and its gunner -------------------------
  function floorMesh(w, d, type, h) {
    const p = new Parts(), l = new Parts(), ac = TYPES[type].accent, c0 = 0x8b9099, c1 = 0x6d737d, dk = 0x2a2e36;
    p.box(w, h, d, c0, 0, h / 2, 0);
    p.box(w + 0.1, 0.2, d + 0.1, c1, 0, h - 0.1, 0); p.box(w + 0.1, 0.2, d + 0.1, c1, 0, 0.1, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(0.3, h + 0.02, 0.3, dk, sx * (w / 2), h / 2, sz * (d / 2));
    l.box(w + 0.14, 0.09, d + 0.14, ac, 0, h - 0.24, 0);
    const nA = Math.max(1, Math.floor((d - 0.8) / 1.2)), nB = Math.max(1, Math.floor((w - 0.8) / 1.2));
    for (let i = 0; i < nA; i++) { const z = (i - (nA - 1) / 2) * 1.2 - 0.25; p.box(0.1, 0.5, 0.7, dk, w / 2 + 0.02, h * 0.52, z); l.box(0.04, 0.38, 0.58, 0xffd78a, w / 2 + 0.05, h * 0.52, z); }
    for (let i = 0; i < nB; i++) { const x = (i - (nB - 1) / 2) * 1.2 - 0.25; p.box(0.7, 0.5, 0.1, dk, x, h * 0.52, d / 2 + 0.02); l.box(0.58, 0.38, 0.04, 0xffd78a, x, h * 0.52, d / 2 + 0.05); }
    // balcony at the camera-facing corner (+x, +z)
    const bx = w / 2 + 0.38, bz = d / 2 + 0.38;
    p.box(1.6, 0.14, 1.6, dk, bx - 0.36, 0.07, bz - 0.36);
    for (const [ox, oz] of [[0.76, 0.76], [-0.76, 0.76], [0.76, -0.76]]) p.box(0.07, 0.62, 0.07, GL, bx - 0.36 + ox, 0.45, bz - 0.36 + oz);
    p.box(1.6, 0.06, 0.06, GL, bx - 0.36, 0.76, bz + 0.4); p.box(0.06, 0.06, 1.6, GL, bx + 0.4, 0.76, bz - 0.36);
    const g = new T.Group(); g.add(mesh(p.build(), MAT.body)); g.add(mesh(l.build(), MAT.lit, false)); return g;
  }
  function slabGeo(w, d, h) { return new Parts().box(w, h, d, 0x7d838d, 0, h / 2, 0).build(); } // the overhang that is cut off a bad drop

  // ---- the foundation and the supply helicopter -------------------------------------------------------------------------
  function foundation(size) {
    const p = new Parts(), s = size + 1.6;
    p.box(s, 0.5, s, 0x5c616a, 0, 0.25, 0); p.box(s - 0.5, 0.12, s - 0.5, 0x777c85, 0, 0.56, 0);
    for (let i = 0; i < 4; i++) p.box(s * 0.5, 0.14, 0.7 - i * 0.1, 0x6b7079, 0, 0.07 + i * 0.12, s / 2 + 0.3 + (3 - i) * 0.16); // steps on the camera side
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = s * 0.78; p.box(0.9, 0.45, 0.55, 0xb9a77a, Math.cos(a) * r, 0.22, Math.sin(a) * r, 0, -a, 0); } // a ring of sandbags
    return mesh(p.build(), MAT.body);
  }
  function heli() { // body, tail, skids and a searchlight; the rotor is its own group so the game can spin it
    const p = new Parts(), l = new Parts(), root = new T.Group(), rotor = new T.Group(), tail = new T.Group();
    p.box(1.5, 1.2, 2.8, 0x4a5a3a, 0, 0, 0); p.box(1.3, 0.5, 1.6, 0x4a5a3a, 0, 0.8, -0.2); p.ball(0.8, 0x4a5a3a, 0, 0.1, 1.5, 1, 0.95, 0.85, 1.1);
    p.box(1.1, 0.7, 0.9, 0x2a3a4a, 0, 0.3, 1.9); p.box(0.4, 0.4, 2.8, 0x4a5a3a, 0, 0.35, -2.6); p.box(0.14, 1.0, 0.7, 0x4a5a3a, 0, 0.8, -3.8);
    for (const s of [-1, 1]) { p.box(0.1, 0.1, 3.0, GD, s * 0.8, -0.95, 0.2); p.box(0.08, 0.5, 0.08, GD, s * 0.8, -0.7, 0.9); p.box(0.08, 0.5, 0.08, GD, s * 0.8, -0.7, -0.5); }
    p.box(0.6, 0.12, 0.6, 0xf2c230, 0, 0.55, 0.3); p.cyl(0.12, 0.12, 0.5, 8, GD, 0, 1.4, -0.3);
    l.box(0.2, 0.2, 0.3, 0xfff2b0, 0, -0.65, 1.0); l.box(0.14, 0.14, 0.14, 0xff3a2a, 0, 1.1, -3.9);
    root.add(mesh(p.build(), MAT.body)); root.add(mesh(l.build(), MAT.lit, false));
    const r = new Parts(); for (let i = 0; i < 2; i++) r.box(7.6, 0.06, 0.34, 0x23262b, 0, 0, 0, 0, i * Math.PI / 2, 0); r.cyl(0.18, 0.18, 0.2, 8, GL, 0, 0, 0);
    rotor.add(mesh(r.build(), MAT.body, false)); rotor.position.set(0, 1.7, -0.3); root.add(rotor);
    const t = new Parts(); t.box(0.06, 1.3, 0.3, 0x23262b, 0, 0, 0); tail.add(mesh(t.build(), MAT.body, false)); tail.position.set(0.14, 0.8, -3.8); root.add(tail);
    root.userData = { rotor, tail }; return root;
  }

  // ---- the ground, the ring road and the ruined city around the plaza ---------------------------------------------------
  function ground(th, rnd) {
    const p = new Parts(), l = new Parts(), g = new T.Group();
    p.cyl(260, 260, 0.2, 40, th.ground, 0, -0.1, 0); p.cyl(11, 11.2, 0.12, 40, th.plaza, 0, 0.02, 0);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2; p.box(2.2, 0.02, 0.28, th.plaza, Math.cos(a) * 11.6, 0.1, Math.sin(a) * 11.6, 0, -a + Math.PI / 2, 0); }
    p.cyl(26, 26, 0.1, 48, th.road, 0, 0.0, 0); p.cyl(21, 21, 0.14, 48, th.ground, 0, 0.01, 0); p.cyl(11.6, 11.6, 0.14, 40, th.plaza, 0, 0.03, 0);
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; l.box(1.4, 0.04, 0.16, 0xd8c070, Math.cos(a) * 23.5, 0.07, Math.sin(a) * 23.5, 0, -a + Math.PI / 2, 0); }
    // ruined blocks, front arc kept lower so the zombies read against the sky
    for (let i = 0; i < 46; i++) {
      const a = rnd() * Math.PI * 2, r = 38 + rnd() * 70, w = 5 + rnd() * 9, d = 5 + rnd() * 8, h = 6 + rnd() * 26 * (0.4 + 0.6 * Math.min(1, (r - 30) / 60)), c = new T.Color(th.ruin).offsetHSL(0, 0, (rnd() - 0.5) * 0.1);
      const x = Math.cos(a) * r, z = Math.sin(a) * r, ry = rnd() * 3;
      p.box(w, h, d, c, x, h / 2, z, 0, ry, 0);
      p.box(w * 0.7, 2.2 + rnd() * 3, d * 0.8, c, x + 0.4, h + 0.9, z, 0.05, ry, 0.08); // a broken top
      for (let k = 0; k < Math.floor(h / 3.4); k++) { const s = rnd() < 0.5 ? l : p; if (th.night && rnd() < 0.18) l.box(w * 0.7, 0.8, 0.12, 0xffd78a, x, 2 + k * 3.2, z + d / 2 * Math.cos(ry) + 0.1, 0, ry, 0); else p.box(w * 0.8, 0.9, 0.12, 0x2a2e36, x, 2 + k * 3.2, z + d / 2 * Math.cos(ry) + 0.12, 0, ry, 0); }
    }
    for (let i = 0; i < 38; i++) { const a = rnd() * Math.PI * 2, r = 29 + rnd() * 30, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 2 + rnd() * 4; p.cyl(0.14, 0.24, h, 6, th.tree, x, h / 2, z); for (let k = 0; k < 3; k++) p.cyl(0.04, 0.07, 1.8, 5, th.tree, x + (rnd() - 0.5), h * (0.6 + k * 0.1), z + (rnd() - 0.5), 0, 0, (rnd() - 0.5) * 1.8); }
    // barricades and wrecks at the road's edge
    for (let i = 0; i < 20; i++) { const a = rnd() * Math.PI * 2, r = 26 + rnd() * 6; p.box(3, 1.0, 0.5, 0x8a7a5a, Math.cos(a) * r, 0.5, Math.sin(a) * r, 0, -a + 1.2, 0); }
    for (let i = 0; i < 14; i++) { const a = rnd() * Math.PI * 2, r = 16 + rnd() * 16, w = wreckParts(rnd() < 0.7 ? 'car' : 'tires', rnd), s = new T.Group(); w.list.forEach(gg => p.list.push(gg.clone().applyMatrix4(new T.Matrix4().compose(new T.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r), new T.Quaternion().setFromEuler(new T.Euler(0, rnd() * 6, 0)), new T.Vector3(1, 1, 1))))); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + 0.2, r = 28.5; p.cyl(0.07, 0.09, 4.4, 6, GD, Math.cos(a) * r, 2.2, Math.sin(a) * r); l.box(0.5, 0.18, 0.5, th.night ? 0xffe2a0 : 0xd8d0b8, Math.cos(a) * r, 4.4, Math.sin(a) * r); }
    g.add(mesh(p.build(), MAT.body, false)); g.children[0].receiveShadow = true; g.add(mesh(l.build(), MAT.lit, false));
    return g;
  }
  function sceneryPoints(th, rnd) { return th; }

  window.MODELS = { T, Parts, MAT, THEMES, TYPES, mesh, seeded, skyTexture, turret, floorMesh, slabGeo, foundation, heli, ground, cloud };
})();
