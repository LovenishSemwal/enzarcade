// PROTOTYPE - NOT FOR PRODUCTION
// Question: is steering a growing squad through the right gates and into a boss fun enough to want the next level?
// Date: 2026-11-27
// The world around the characters, built from three.js primitives and merged into a few meshes with a
// colour per vertex: the bridge (deck, barriers, trusses, pylons and cables), the boss arena, gates,
// barrels, wrecks, and the ruined city beside it. Z runs down the bridge, x is the squad's left.
// The characters themselves are rigged CC0 models (assets/models.js, see assets/provenance.yaml).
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

  // ---- the six places the levels happen -----------------------------------------------------------
  const THEMES = [
    { name: 'Sunset Crossing', sky: ['#27468f', '#e0845a', '#ffd7a0'], fog: 0xe6b08a, near: 90, far: 430, sun: 0xffc48c, sunI: 2.7, hemi: [0xffd9b8, 0x6a5a78], deck: 0x4a4d57, deckB: 0x54575f, line: 0xf2c14a, barrier: 0xb9b2a4, steel: 0x7b838d, cable: 0xe0d6c4, water: 0x3f5f93, ruin: 0xc99a82, lamp: 1 },
    { name: 'Noon Span', sky: ['#1b73cc', '#69bdee', '#dcf1fa'], fog: 0xcde6f3, near: 110, far: 480, sun: 0xfff2dc, sunI: 2.5, hemi: [0xeaf4ff, 0x7e9a6a], deck: 0x565a62, deckB: 0x60646c, line: 0xf5d24a, barrier: 0xd3cec3, steel: 0x8892a0, cable: 0xe8e4da, water: 0x3a82b8, ruin: 0xb4c6d6, lamp: 0 },
    { name: 'Rusted Mile', sky: ['#271c4f', '#8a4e86', '#f4906c'], fog: 0xb27682, near: 80, far: 400, sun: 0xff9a78, sunI: 2.4, hemi: [0xf2a8a0, 0x5a4468], deck: 0x453f4a, deckB: 0x4e4852, line: 0xe8a23a, barrier: 0xa59a96, steel: 0x7a6e78, cable: 0xd2b8a8, water: 0x4a4f86, ruin: 0xb08090, lamp: 1 },
    { name: 'Storm Run', sky: ['#2a3946', '#566a79', '#9db0ba'], fog: 0x8c9ca6, near: 70, far: 360, sun: 0xdbe6ee, sunI: 1.9, hemi: [0xc5d4de, 0x56655a], deck: 0x3f444b, deckB: 0x484d55, line: 0xe8c64a, barrier: 0xa8aeb0, steel: 0x6c7882, cable: 0xc6ced4, water: 0x35546e, ruin: 0x9ab0bc, lamp: 1 },
    { name: 'Golden Hour', sky: ['#33266f', '#ff8d4c', '#ffe18a'], fog: 0xf1b671, near: 90, far: 440, sun: 0xffd08a, sunI: 2.9, hemi: [0xffe0a8, 0x7a5a5a], deck: 0x514c52, deckB: 0x5b565c, line: 0xffd24a, barrier: 0xc4b8a2, steel: 0x8a8590, cable: 0xf0dcb4, water: 0x3d5f86, ruin: 0xe0a870, lamp: 1 },
    { name: 'Night Siege', sky: ['#070b22', '#18285a', '#37588a'], fog: 0x172746, near: 60, far: 340, sun: 0x9fb4ff, sunI: 1.5, hemi: [0x6a82c0, 0x24304a], deck: 0x2e323c, deckB: 0x363a45, line: 0xe8c04a, barrier: 0x7c8494, steel: 0x58627a, cable: 0xa4b4d0, water: 0x14284c, ruin: 0x4a5878, lamp: 2 },
  ];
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

  // ---- the bridge ------------------------------------------------------------------------------------------
  function bridge(th, L, gateZs) {
    const g = new T.Group(), rnd = seeded(31 + L), chunks = new Map();
    const ch = (z, kind = 'b') => { const k = kind + Math.floor((z + 80) / 90); let c = chunks.get(k); if (!c) { c = { kind, p: new Parts() }; chunks.set(k, c); } return c.p; };
    const end = L + 56, W = 6.7;
    // the deck: slabs with seams, edge lines, centre dashes
    for (let z = -50; z < end; z += 25) {
      const p = ch(z), a = ((z + 50) / 25 | 0) % 2;
      p.box(2 * W + 0.4, 0.8, 25.1, a ? th.deck : th.deckB, 0, -0.4, z + 12.5);
      p.box(2 * W + 0.45, 0.06, 0.18, 0x25272c, 0, 0.01, z);
      for (const s of [-1, 1]) p.box(0.22, 0.03, 25, th.line, s * (W - 0.55), 0.015, z + 12.5);
      for (let d = 0; d < 4; d++) p.box(0.16, 0.03, 2.2, 0xe8e6dc, 0, 0.015, z + 3 + d * 6);
      if (rnd() < 0.4) p.box(1.2 + rnd() * 2, 0.025, 1 + rnd() * 3, 0x363840, (rnd() - 0.5) * 8, 0.012, z + rnd() * 24); // stains and patches
    }
    // under the deck: girders and pillars down into the haze
    for (let z = -50; z < end; z += 6) { const p = ch(z); p.box(2 * W, 0.5, 0.45, th.steel, 0, -1.05, z); }
    for (const s of [-1, 1]) for (let z = -50; z < end; z += 90) { const p = ch(z); p.box(0.9, 1.8, 90.4, th.steel, s * 5, -1.7, z + 45); }
    for (let z = -20; z < end; z += 45) { const p = ch(z); for (const s of [-1, 1]) { p.box(2.2, 90, 2.2, 0x6b7380, s * 5.2, -46, z); p.box(3.4, 1.2, 3.4, 0x7d8592, s * 5.2, -2.4, z); } }
    // barriers and truss along both sides
    for (let z = -50; z < end; z += 4) for (const s of [-1, 1]) {
      const p = ch(z), broken = rnd() < 0.05 && z > 25 && z < L - 20;
      if (broken) { p.box(0.7, 0.5, 1.8, th.barrier, s * (W + 0.25), 0.25, z + 2, 0, 0.3, 0.1); continue; }
      p.box(0.75, 1.15, 3.9, ((z + 50) / 4 | 0) % 2 ? th.barrier : 0xc8c2b6, s * (W + 0.25), 0.575, z + 2); p.box(0.95, 0.14, 3.95, 0x9a948a, s * (W + 0.25), 1.2, z + 2);
    }
    for (let z = -50; z < end; z += 6) for (const s of [-1, 1]) {
      const p = ch(z), x = s * (W + 0.6);
      p.box(0.28, 4.3, 0.28, th.steel, x, 2.3, z);
      p.beam([x, 1.2, z], [x, 4.3, z + 6], 0.17, th.steel); p.beam([x, 4.3, z], [x, 1.2, z + 6], 0.12, th.steel);
      p.box(0.34, 0.34, 6.1, th.steel, x, 4.45, z + 3);
    }
    // pylons and the main cables, with hangers down to the deck
    for (let pz = 70; pz < L + 20; pz += 150) {
      const p = ch(pz, 'p');
      for (const s of [-1, 1]) { p.box(1.5, 30, 1.5, th.steel, s * (W + 1.6), 14, pz); p.box(2.2, 1.0, 2.2, 0x9aa2ae, s * (W + 1.6), 29.5, pz); p.box(1.9, 1.2, 1.9, 0x636b76, s * (W + 1.6), 0.4, pz); }
      for (const y of [11, 20, 28.4]) { p.box(2 * (W + 1.6), 1.0, 1.1, th.steel, 0, y, pz); }
      p.beam([-(W + 1.6), 5, pz], [W + 1.6, 22, pz], 0.2, th.steel); p.beam([W + 1.6, 5, pz], [-(W + 1.6), 22, pz], 0.2, th.steel);
      for (const dir of [-1, 1]) for (const s of [-1, 1]) {
        const X = s * (W + 1.6); let prev = [X, 29, pz];
        for (let i = 1; i <= 10; i++) {
          const t = i / 10, zz = pz + dir * 75 * t, y = 2.2 + (29 - 2.2) * Math.pow(1 - t, 2); p.beam(prev, [X, y, zz], 0.2, th.cable); prev = [X, y, zz];
          if (i < 10 && i > 0 && (i % 1 === 0)) p.box(0.08, y - 1.3, 0.08, th.cable, X, 1.3 + (y - 1.3) / 2, zz);
        }
      }
    }
    // lamps: tall, curved arms, glowing heads
    const lampOn = th.lamp > 0;
    for (let z = 15; z < end; z += 32) for (const s of [-1, 1]) {
      const p = ch(z), l = ch(z, 'l'), x = s * (W + 0.7);
      p.cyl(0.1, 0.16, 7.2, 8, 0x3a3f46, x, 3.6, z); p.box(2.1, 0.12, 0.12, 0x3a3f46, x - s * 1.0, 7.1, z);
      l.box(0.7, 0.2, 0.4, lampOn ? 0xffe6a8 : 0xd8d4c8, x - s * 1.95, 7.0, z);
    }
    // junk on the edges: wrecks, crates, barricades, sandbags, tyres (kept off the gates' rows)
    const kinds = ['car', 'car', 'truck', 'crates', 'barrier', 'sandbags', 'tires', 'car'];
    for (let z = 20, n = 0; z < L + 40; z += 14 + rnd() * 16, n++) {
      if (gateZs.some(gz => Math.abs(gz - z) < 9)) continue;
      const kind = kinds[Math.floor(rnd() * kinds.length)], s = rnd() < 0.5 ? -1 : 1, x = s * (4.7 + rnd() * 1.4 + (kind === 'truck' ? 0.4 : 0)), p = ch(z);
      p.append(wreckParts(kind, rnd), x, 0.02, z, (kind === 'car' || kind === 'truck') ? Math.PI / 2 + (rnd() - 0.5) * 0.5 : (rnd() - 0.5) * 0.6, 1, 0, (kind === 'car' && rnd() < 0.3) ? 0.18 * s : 0);
    }
    // the boss arena: a wider platform, container walls, a broken toll gate, the torn end of the bridge
    {
      const p = ch(L + 20, 'a'), A = 11.5;
      p.box(2 * A, 0.9, 62, th.deckB, 0, -0.45, L + 28); p.box(2 * A + 0.4, 0.4, 62.4, 0x2a2c32, 0, -0.9, L + 28);
      for (const s of [-1, 1]) { p.box(0.22, 0.03, 62, th.line, s * (A - 0.6), 0.016, L + 28); p.box(1.0, 1.4, 62, th.barrier, s * (A + 0.2), 0.7, L + 28); }
      for (let i = 0; i < 12; i++) p.box(1.6, 0.03, 3.2, i % 2 ? 0xf4f1e6 : 0xe8a22a, -A + 1.6 + i * 1.95, 0.02, L + 4, 0, 0.0); // a hazard line where the arena starts
      const conCols = [0xb4472e, 0x2f6aa0, 0xd0a030, 0x4a8a5a, 0x8a4a8a, 0x9a6a3a];
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = L + 6 + i * 8.5, y = (i % 3 === 0) ? 3.0 : 1.3; p.box(2.5, 2.6, 6.2, conCols[(i + (s > 0 ? 2 : 0)) % 6], s * (A - 0.6), y, z, 0, (rnd() - 0.5) * 0.1); if (i % 3 === 0) p.box(2.5, 2.6, 6.2, conCols[(i + 3) % 6], s * (A - 0.6), 3.9 + 0.3, z + 0.3); }
      p.box(1.2, 11, 1.2, th.steel, -7, 5.5, L + 58); p.box(1.2, 11, 1.2, th.steel, 7, 5.5, L + 58); p.box(16.5, 1.4, 1.4, 0xc23a2a, 0, 10.6, L + 58, 0, 0, 0.05);
      for (let i = 0; i < 9; i++) { const x = -A + 1.2 + i * 2.7; p.box(1.6 + rnd() * 1.4, 0.9, 1.4 + rnd() * 2.2, th.deckB, x, -0.7 - rnd() * 0.8, L + 59 + rnd() * 2, rnd() * 0.5, rnd(), rnd() * 0.4); } // the torn end
      for (let i = 0; i < 12; i++) p.beam([-A + 1 + i * 1.9, -0.6, L + 59.5], [-A + 1 + i * 1.9 + (rnd() - 0.5) * 1.2, -4 - rnd() * 3, L + 61 + rnd() * 3], 0.07, 0x5a4a44);
    }
    // finished geometry
    for (const c of chunks.values()) { const m = mesh(c.p.build(), c.kind === 'l' ? MAT.lit : MAT.body, c.kind !== 'l'); m.matrixAutoUpdate = false; g.add(m); }
    // ruined city on both sides: broken towers fading into the haze
    const far = new Parts(), fr = seeded(777 + L);
    for (let i = 0; i < 70; i++) {
      const s = i % 2 ? 1 : -1, x = s * (46 + fr() * 130), z = -80 + fr() * (L + 260), w = 9 + fr() * 14, d = 9 + fr() * 12, h = 14 + Math.pow(fr(), 1.5) * 64, tone = new T.Color(th.ruin).offsetHSL(0, 0, (fr() - 0.5) * 0.1);
      far.box(w, h, d, tone, x, h / 2 - 8, z);
      if (fr() < 0.7) far.box(w * 0.8, 6 + fr() * 8, d * 0.8, tone, x + (fr() - 0.5) * 3, h - 6 + (6 + fr() * 8) / 2, z + (fr() - 0.5) * 3, (fr() - 0.5) * 0.3, fr(), (fr() - 0.5) * 0.35); // a snapped top
      for (let k = 0; k < 4; k++) far.box(0.5, 6 + fr() * 6, 0.5, 0x3a3a3a, x + (fr() - 0.5) * w, h + 2 + fr() * 3, z + (fr() - 0.5) * d, (fr() - 0.5) * 0.6, 0, (fr() - 0.5) * 0.6);
    }
    g.add(mesh(far.build(), MAT.far, false));
    return g;
  }

  // ---- gates, barrels ----------------------------------------------------------------------------------------
  function gateFrame(w, hex) { // two posts, a header, glowing strips; the number panel is separate
    const p = new Parts(), l = new Parts(), dk = 0x2a2e36, h = 5.0;
    for (const s of [-1, 1]) { p.box(0.7, h, 0.7, dk, s * (w / 2 + 0.2), h / 2, 0); p.box(1.1, 0.35, 1.1, 0x4a505a, s * (w / 2 + 0.2), 0.18, 0); l.box(0.18, h - 0.6, 0.18, hex, s * (w / 2 - 0.1), h / 2, 0.38); p.box(0.8, 0.5, 0.8, 0x3a404a, s * (w / 2 + 0.2), h + 0.2, 0); }
    p.box(w + 1.4, 0.7, 0.8, dk, 0, h + 0.2, 0); l.box(w + 0.8, 0.14, 0.2, hex, 0, h - 0.2, 0.44);
    for (let i = 0; i < 8; i++) p.box(0.5, 0.72, 0.84, i % 2 ? 0xf2c230 : 0x23262b, -w / 2 - 0.4 + i * (w + 0.8) / 7, h + 0.2, 0, 0, 0, 0.0); // a hazard stripe on the header
    const g = new T.Group(); g.add(mesh(p.build(), MAT.body)); g.add(mesh(l.build(), MAT.lit, false)); return g;
  }
  let barrelGeo = null;
  function barrel() {
    if (!barrelGeo) {
      const p = new Parts();
      p.cyl(0.52, 0.52, 1.2, 14, 0xc8341e, 0, 0.6, 0); p.cyl(0.55, 0.55, 0.1, 14, 0x8a2414, 0, 0.35, 0); p.cyl(0.55, 0.55, 0.1, 14, 0x8a2414, 0, 0.85, 0);
      p.cyl(0.53, 0.53, 0.28, 14, 0xf2c230, 0, 0.6, 0); p.cyl(0.4, 0.4, 0.06, 12, 0x6a1a10, 0, 1.22, 0); p.cyl(0.08, 0.08, 0.12, 6, 0x23262b, 0.2, 1.28, 0.1);
      for (let i = 0; i < 3; i++) p.box(0.14, 0.34, 0.03, 0x23262b, -0.16 + i * 0.16, 0.6, 0.54);
      barrelGeo = p.build();
    }
    return mesh(barrelGeo, MAT.body);
  }
  const crateGeo = {};
  function crate(kind) { // a supply crate: steel-cornered wood for soldiers, olive army case for weapons
    if (!crateGeo[kind]) {
      const p = new Parts(), w = 2.2, h = 1.7, d = 1.6, body = kind === 'weapon' ? 0x4f6a34 : 0xb07a3e, trim = kind === 'weapon' ? 0x2f3e20 : 0x6e4a22, metal = 0x9aa3ad;
      p.box(w, h, d, body, 0, h / 2, 0);
      for (const y of [0.25, h - 0.25]) p.box(w + 0.06, 0.16, d + 0.06, trim, 0, y, 0);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(0.24, h + 0.04, 0.24, metal, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08));
      if (kind === 'weapon') { p.box(1.3, 0.18, 0.04, 0xf2c230, 0, h * 0.55, -d / 2 - 0.03); p.box(0.3, 0.42, 0.04, 0xf2c230, -0.35, h * 0.45, -d / 2 - 0.03); p.box(0.18, 0.3, 0.04, 0xf2c230, 0.45, h * 0.62, -d / 2 - 0.03); }
      else { p.box(0.16, h - 0.5, 0.04, trim, -0.45, h / 2, -d / 2 - 0.03, 0, 0, 0.7); p.box(0.16, h - 0.5, 0.04, trim, 0.45, h / 2, -d / 2 - 0.03, 0, 0, -0.7); }
      p.box(0.5, 0.12, 0.3, 0x23262b, 0, h + 0.06, 0);
      crateGeo[kind] = p.build();
    }
    return mesh(crateGeo[kind], MAT.body);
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
  window.MODELS = { T, Parts, MAT, THEMES, mesh, seeded, skyTexture, bridge, gateFrame, barrel, crate, cloud };
})();
