// PROTOTYPE - NOT FOR PRODUCTION
// Question: is timing the drop fun enough to want one more tower to grow the city?
// Date: 2026-11-26
// Low-poly models built from three.js primitives. Each model's boxes and cylinders are merged
// into one geometry with vertex colours (glass in a second geometry), so a whole city of towers
// costs a few draw calls. Floors stand on y = 0, centred on x and z; x is the swing direction,
// +z faces the camera. Palette: safety-yellow crane, steel grey, warm brick, teal glass, cream
// stone with gold, navy and gold.
'use strict';
(function () {
  const T = THREE;
  const PAL = {
    crane: 0xf2b400, craneDark: 0xb07c00, steel: 0x50565e, steelLight: 0x8a9099, black: 0x1f2124,
    concrete: 0xd6d0c6, asphalt: 0x3c3f45, kerb: 0xbdb8ae, grass: 0x7fb85a, grassDark: 0x5f9a44,
    brick: 0xb4533b, brickDark: 0x96402e, cream: 0xf0e4c8, stone: 0xe9dcc0, stoneDark: 0xd2c19c,
    gold: 0xd9a63a, bronze: 0x5a4632, navy: 0x1f2a44, white: 0xf4f6f8, trunk: 0x7a5232,
    skin: 0xe0a77a, water: 0x58b8e8, orange: 0xf07a22, red: 0xd2382c,
  };
  // ---- merging: many parts, one geometry with a colour per vertex ----
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3(1, 1, 1);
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
    cone(r, h, seg, color, x, y, z, rx, ry, rz) { return this.push(new T.ConeGeometry(r, h, seg), color, x, y, z, rx, ry, rz); }
    beam(a, b, t, color) { // a thin bar from point a to point b
      const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz);
      const g = BOX.clone(); g.applyMatrix4(new T.Matrix4().makeScale(t, len, t));
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx, dy, dz).normalize());
      g.applyQuaternion(q); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      return this.push(g, color);
    }
    build() {
      let n = 0; for (const g of this.list) n += g.attributes.position.count;
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
      let o = 0;
      for (const g of this.list) {
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); col.set(g.attributes.color.array, o * 3);
        o += g.attributes.position.count;
      }
      const out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3));
      out.computeBoundingSphere(); out.computeBoundingBox();
      return out;
    }
  }
  const BOX = new T.BoxGeometry(1, 1, 1);
  const MAT = {
    body: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
    glass: new T.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 90, specular: 0x9ab8cc }),
    lit: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xffb54a, emissiveIntensity: 0.85 }),
    water: new T.MeshPhongMaterial({ color: PAL.water, transparent: true, opacity: 0.8, shininess: 120, specular: 0xffffff }),
    jet: new T.MeshBasicMaterial({ color: 0xd8f2ff, transparent: true, opacity: 0.55 }),
    cloud: new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x9aaabb, emissiveIntensity: 0.35, fog: false }),
    far: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7d93ab, emissiveIntensity: 0.45 }),
    hills: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x506a5a, emissiveIntensity: 0.25 }),
    haze: new T.MeshBasicMaterial({ color: 0xb9d3e6 }), haze2: new T.MeshBasicMaterial({ color: 0xa3c3dc }),
    flash: new T.MeshBasicMaterial({ color: 0xfff2b0, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }),
  };
  function mesh(geo, mat, shadow = true) { const m = new T.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }

  // ---- building styles ---------------------------------------------------------------------
  const STYLES = {
    brick: { name: 'Brick Apartments', wall: PAL.brick, wallDark: PAL.brickDark, trim: PAL.cream, frame: PAL.cream, glass: 0x34506a, slab: PAL.concrete },
    glass: { name: 'Glass Offices', wall: 0x2b3e4a, wallDark: 0x22313b, trim: PAL.white, frame: 0xe8eef0, glass: 0x5fb8c8, slab: PAL.white },
    deco: { name: 'Art-Deco Hotel', wall: PAL.stone, wallDark: PAL.stoneDark, trim: PAL.gold, frame: PAL.bronze, glass: 0x3e5a70, slab: 0xcbb894 },
    golden: { name: 'Golden Spire', wall: PAL.navy, wallDark: 0x182036, trim: PAL.gold, frame: PAL.gold, glass: 0x3a5a8a, slab: PAL.gold },
  };
  const cache = new Map();
  function cached(key, make) { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); }
  // windows along one face: face 'f' front (+z), 'b' back, 'l' left (-x), 'r' right
  function windows(body, glass, S, w, d, h, y0, face, ww, wh, gap, kind) {
    const along = face === 'f' || face === 'b' ? w : d, n = Math.max(1, Math.floor(along / gap)), sp = along / n;
    const out = (face === 'f' || face === 'b' ? d : w) / 2;
    const sign = face === 'f' || face === 'r' ? 1 : -1, ry = face === 'f' || face === 'b' ? 0 : Math.PI / 2;
    const cy = y0 + (h - y0) * 0.5;
    for (let i = 0; i < n; i++) {
      const a = -along / 2 + sp * (i + 0.5);
      const P = k => (face === 'f' || face === 'b' ? [a, cy, sign * (out + k)] : [sign * (out + k), cy, a]);
      let p = P(0.02); body.box(ww + 0.16, wh + 0.16, 0.08, S.frame, p[0], p[1], p[2], 0, ry);
      p = P(0.05); glass.box(ww, wh, 0.06, S.glass, p[0], p[1], p[2], 0, ry);
      p = P(0.07); body.box(0.05, wh, 0.05, S.frame, p[0], p[1], p[2], 0, ry); // mullion
      if (kind !== 'curtain') { p = P(0.09); body.box(ww + 0.28, 0.08, 0.2, S.frame, p[0], cy - wh / 2 - 0.1, p[2], 0, ry); }
      if (kind === 'deco') { p = P(0.06); body.box(0.22, 0.22, 0.05, S.trim, p[0], cy + wh / 2 + 0.24, p[2], 0, ry, Math.PI / 4); }
    }
  }
  function floorParts(style, w, d, h) {
    const S = STYLES[style], body = new Parts(), glass = new Parts();
    const slabH = style === 'glass' ? 0.36 : 0.28;
    body.box(w, slabH, d, S.slab, 0, slabH / 2, 0);
    if (style === 'glass' || style === 'golden') {
      body.box(w - 0.5, h - slabH, d - 0.5, S.wallDark, 0, slabH + (h - slabH) / 2, 0);
      for (const [face, len] of [['f', w], ['b', w], ['l', d], ['r', d]]) {
        const sign = face === 'f' || face === 'r' ? 1 : -1, horiz = face === 'f' || face === 'b';
        const off = (horiz ? d : w) / 2 - 0.12, gh = h - slabH - 0.06, gy = slabH + gh / 2 + 0.03;
        if (horiz) glass.box(len - 0.2, gh, 0.06, S.glass, 0, gy, sign * off); else glass.box(0.06, gh, len - 0.2, S.glass, sign * off, gy, 0);
        const n = Math.round(len / (style === 'golden' ? 1.0 : 1.25));
        for (let i = 0; i <= n; i++) {
          const a = -len / 2 + 0.06 + (len - 0.12) * i / n, t = style === 'golden' && (i === 0 || i === n) ? 0.22 : 0.09;
          if (horiz) body.box(t, gh, 0.12, S.frame, a, gy, sign * (off + 0.06)); else body.box(0.12, gh, t, S.frame, sign * (off + 0.06), gy, a);
        }
        if (horiz) body.box(len, 0.08, 0.1, S.frame, 0, slabH + gh * 0.72, sign * (off + 0.06)); else body.box(0.1, 0.08, len, S.frame, sign * (off + 0.06), slabH + gh * 0.72, 0);
      }
      if (style === 'golden') body.box(w + 0.06, 0.12, d + 0.06, S.trim, 0, h - 0.06, 0);
    } else {
      body.box(w - 0.08, h - slabH, d - 0.08, S.wall, 0, slabH + (h - slabH) / 2, 0);
      if (style === 'brick') for (const yy of [0.9, 1.6]) body.box(w - 0.02, 0.05, d - 0.02, S.wallDark, 0, slabH + yy, 0);
      if (style === 'deco') {
        const n = Math.round(w / 1.2);
        for (let i = 0; i <= n; i++) for (const s of [1, -1]) body.box(0.26, h - slabH, 0.14, S.wallDark, -w / 2 + 0.13 + (w - 0.26) * i / n, slabH + (h - slabH) / 2, s * (d / 2 + 0.03));
      }
      body.box(w + 0.14, 0.14, d + 0.14, S.trim, 0, h - 0.07, 0); // cornice
      const kind = style === 'deco' ? 'deco' : 'punched';
      const ww = style === 'deco' ? 0.5 : 0.8, wh = style === 'deco' ? 1.45 : 1.15, gap = style === 'deco' ? 1.2 : 1.5;
      for (const face of ['f', 'b', 'l', 'r']) windows(body, glass, S, w, d, h, slabH, face, ww, wh, gap, kind);
    }
    // a front balcony with railing and a planter, and a side AC unit: lives in every floor
    const bz = d / 2 + (style === 'glass' || style === 'golden' ? 0.4 : 0.36), rail = style === 'golden' ? PAL.gold : style === 'deco' ? PAL.bronze : PAL.steel;
    body.box(2.4, 0.12, 0.72, S.slab, 0, slabH + 0.02, bz);
    body.box(2.4, 0.06, 0.06, rail, 0, slabH + 1.0, bz + 0.33);
    for (let i = 0; i <= 8; i++) body.box(0.04, 0.9, 0.04, rail, -1.18 + i * 0.295, slabH + 0.55, bz + 0.33);
    for (const s of [-1, 1]) body.box(0.06, 0.06, 0.7, rail, s * 1.18, slabH + 1.0, bz);
    body.box(0.5, 0.3, 0.3, PAL.trunk, 0.85, slabH + 0.23, bz - 0.1); body.ball(0.22, PAL.grassDark, 0.85, slabH + 0.5, bz - 0.1, 0);
    if (style === 'brick') { body.box(0.62, 0.45, 0.42, 0xc9ccd0, w / 2 + 0.2, slabH + 0.6, 0.9); body.box(0.5, 0.05, 0.3, 0x8a9099, w / 2 + 0.2, slabH + 0.86, 0.9); }
    return { body: body.build(), glass: glass.build() };
  }
  function floor(style, w, d, h) {
    const g = cached(`f${style}${w}${d}${h}`, () => floorParts(style, w, d, h));
    const grp = new T.Group();
    grp.add(mesh(g.body, MAT.body));
    const gl = mesh(g.glass, MAT.glass, false); grp.add(gl);
    grp.userData.glass = gl;
    return grp;
  }
  function floorGeo(style, w, d, h) { return cached(`f${style}${w}${d}${h}`, () => floorParts(style, w, d, h)); }
  function lobbyParts(style, w, d, h) {
    const S = STYLES[style], body = new Parts(), glass = new Parts();
    body.box(w + 0.6, 0.3, d + 0.6, PAL.concrete, 0, 0.15, 0); // plinth
    body.box(w - 0.1, h - 0.3, d - 0.1, S.wallDark, 0, 0.3 + (h - 0.3) / 2, 0);
    // storefront: big glass across the front with posts, a door in the middle
    glass.box(w - 0.6, h - 1.2, 0.06, S.glass, 0, 0.3 + (h - 1.2) / 2 + 0.1, d / 2 + 0.02);
    for (let i = 0; i <= 4; i++) body.box(0.16, h - 1.1, 0.14, S.frame, -w / 2 + 0.3 + (w - 0.6) * i / 4, 0.3 + (h - 1.1) / 2, d / 2 + 0.06);
    body.box(1.3, 2.1, 0.1, PAL.black, 0, 1.35, d / 2 + 0.08); glass.box(1.1, 1.9, 0.06, 0x6a8aa0, 0, 1.35, d / 2 + 0.12);
    // striped awning and a sign board
    for (let i = 0; i < 6; i++) body.box(0.5, 0.08, 1.1, i % 2 ? PAL.white : (style === 'brick' ? PAL.red : style === 'glass' ? 0x2f8fb0 : style === 'deco' ? 0x3a6a4a : PAL.gold), -1.25 + i * 0.5, h - 0.75, d / 2 + 0.6, -0.35);
    body.box(3.2, 0.5, 0.1, S.trim, 0, h - 0.3, d / 2 + 0.08);
    body.box(w + 0.2, 0.18, d + 0.2, S.trim, 0, h - 0.09, 0);
    for (const s of [-1, 1]) { body.cyl(0.08, 0.08, 1.8, 6, PAL.black, s * (w / 2 + 0.45), 0.9 + 0.3, d / 2 + 0.6); body.ball(0.2, 0xfff0c0, s * (w / 2 + 0.45), 2.2, d / 2 + 0.6, 0); }
    for (const face of ['l', 'r', 'b']) windows(body, glass, S, w, d, h, 0.3, face, 0.9, 1.4, 1.6, 'punched');
    body.box(2.2, 0.16, 0.6, PAL.concrete, 0, 0.08, d / 2 + 0.6); // step
    return { body: body.build(), glass: glass.build() };
  }
  function lobby(style, w, d, h) {
    const g = cached(`l${style}${w}${d}${h}`, () => lobbyParts(style, w, d, h));
    const grp = new T.Group(); grp.add(mesh(g.body, MAT.body)); const gl = mesh(g.glass, MAT.glass, false); grp.add(gl); grp.userData.glass = gl; return grp;
  }
  function lobbyGeo(style, w, d, h) { return cached(`l${style}${w}${d}${h}`, () => lobbyParts(style, w, d, h)); }
  function roofParts(style, w, d) {
    const S = STYLES[style], body = new Parts(), glass = new Parts();
    body.box(w, 0.2, d, PAL.concrete, 0, 0.1, 0);
    for (const [px, pz, pw, pd] of [[0, d / 2, w, 0.18], [0, -d / 2, w, 0.18], [w / 2, 0, 0.18, d], [-w / 2, 0, 0.18, d]]) body.box(pw, 0.6, pd, S.trim, px, 0.5, pz);
    if (style === 'brick') { // a wooden water tank on steel legs, and vents
      for (const [lx, lz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) body.box(0.14, 2.0, 0.14, PAL.steel, lx + 0.8, 1.2, lz - 0.6);
      body.cyl(1.05, 1.05, 1.9, 12, PAL.trunk, 0.8, 3.1, -0.6); for (const y of [2.5, 3.1, 3.7]) body.cyl(1.08, 1.08, 0.08, 12, PAL.black, 0.8, y, -0.6);
      body.cone(1.2, 0.9, 12, 0x5a3b26, 0.8, 4.5, -0.6);
      body.box(0.8, 0.6, 0.8, 0xa9adb2, -1.6, 0.5, 1.0); body.cyl(0.25, 0.25, 0.8, 8, 0x8a9099, -1.6, 1.1, -1.2);
    } else if (style === 'glass') { // helipad, H, antenna with a red tip
      body.cyl(2.1, 2.1, 0.25, 20, 0x3a3f46, 0, 0.45, 0); body.cyl(1.8, 1.8, 0.04, 20, 0xf2c218, 0, 0.6, 0);
      body.cyl(1.7, 1.7, 0.05, 20, 0x3a3f46, 0, 0.62, 0);
      body.box(0.22, 0.04, 1.4, PAL.white, -0.45, 0.66, 0); body.box(0.22, 0.04, 1.4, PAL.white, 0.45, 0.66, 0); body.box(0.7, 0.04, 0.22, PAL.white, 0, 0.66, 0);
      body.cyl(0.06, 0.1, 5.5, 6, PAL.steelLight, w / 2 - 0.5, 2.9, -d / 2 + 0.5); body.ball(0.16, PAL.red, w / 2 - 0.5, 5.7, -d / 2 + 0.5, 1);
    } else if (style === 'deco') { // stepped crown and a gold spire
      body.box(w * 0.7, 1.4, d * 0.7, PAL.stone, 0, 1.1, 0); body.box(w * 0.72, 0.14, d * 0.72, PAL.gold, 0, 1.85, 0);
      body.box(w * 0.45, 1.3, d * 0.45, PAL.stone, 0, 2.55, 0); body.box(w * 0.47, 0.14, d * 0.47, PAL.gold, 0, 3.25, 0);
      for (let i = 0; i < 5; i++) glass.box(0.3, 0.9, 0.05, 0x3e5a70, -1 + i * 0.5, 1.1, d * 0.35 + 0.03);
      body.cone(0.9, 2.4, 8, PAL.gold, 0, 4.5, 0); body.cyl(0.04, 0.04, 2.0, 5, PAL.gold, 0, 6.6, 0);
    } else { // golden crown: pillars round a glass pyramid, and a needle
      for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) body.box(0.35, 2.4, 0.35, PAL.gold, px * (w / 2 - 0.4), 1.4, pz * (d / 2 - 0.4));
      body.box(w - 0.4, 0.2, d - 0.4, PAL.gold, 0, 2.6, 0);
      glass.cone(w * 0.42, 3.2, 4, 0xf2c860, 0, 4.3, 0, 0, Math.PI / 4);
      body.cyl(0.05, 0.1, 3.2, 6, PAL.gold, 0, 7.4, 0); body.ball(0.18, 0xfff2b0, 0, 9.0, 0, 1);
    }
    return { body: body.build(), glass: glass.build() };
  }
  function roof(style, w, d) {
    const g = cached(`r${style}${w}${d}`, () => roofParts(style, w, d));
    const grp = new T.Group(); grp.add(mesh(g.body, MAT.body)); grp.add(mesh(g.glass, MAT.glass, false)); return grp;
  }
  function roofGeo(style, w, d) { return cached(`r${style}${w}${d}`, () => roofParts(style, w, d)); }

  // ---- the tower crane --------------------------------------------------------------------
  const MAST_H = 3;
  function mastSection() { // one lattice section, 1.6 m square, MAST_H tall, base at y = 0
    return cached('mast', () => {
      const p = new Parts(), a = 0.75, t = 0.16;
      for (const [x, z] of [[-a, -a], [a, -a], [-a, a], [a, a]]) p.box(t, MAST_H, t, PAL.crane, x, MAST_H / 2, z);
      for (const y of [0.05, MAST_H / 2]) for (const [x0, z0, x1, z1] of [[-a, -a, a, -a], [-a, a, a, a], [-a, -a, -a, a], [a, -a, a, a]]) p.beam([x0, y, z0], [x1, y, z1], 0.09, PAL.crane);
      for (const [x0, z0, x1, z1] of [[-a, -a, a, -a], [a, a, -a, a], [-a, a, -a, -a], [a, -a, a, a]]) { p.beam([x0, 0.05, z0], [x1, MAST_H / 2, z1], 0.08, PAL.craneDark); p.beam([x1, MAST_H / 2, z1], [x0, MAST_H, z0], 0.08, PAL.craneDark); }
      return p.build();
    });
  }
  function craneTop(jibLen, counterLen) { // cab, slewing ring, apex, jib and counter-jib; origin at the top of the mast
    return cached(`top${jibLen}${counterLen}`, () => {
      const p = new Parts(), glass = new Parts();
      p.cyl(1.1, 1.1, 0.5, 14, PAL.steel, 0, 0.25, 0);
      p.box(1.6, 1.5, 1.7, PAL.crane, 0, 1.25, 1.4); glass.box(1.3, 0.8, 0.06, 0x7fb6d0, 0, 1.4, 2.26); glass.box(0.06, 0.8, 1.2, 0x7fb6d0, 0.81, 1.4, 1.4);
      p.box(1.62, 0.12, 1.72, PAL.craneDark, 0, 2.0, 1.4);
      // apex A-frame
      for (const s of [-1, 1]) { p.beam([-0.7, 0.5, s * 0.6], [0, 6.2, 0], 0.16, PAL.crane); p.beam([0.7, 0.5, s * 0.6], [0, 6.2, 0], 0.16, PAL.crane); }
      p.ball(0.25, PAL.red, 0, 6.4, 0, 1);
      // jib: triangular lattice from x=0 to x=jibLen at y 0.5..1.9
      const y0 = 0.6, y1 = 1.9, z = 0.55, segs = Math.round(jibLen / 1.4);
      for (const s of [-1, 1]) p.box(jibLen, 0.14, 0.14, PAL.crane, jibLen / 2, y0, s * z);
      p.box(jibLen, 0.14, 0.14, PAL.crane, jibLen / 2, y1, 0);
      for (let i = 0; i < segs; i++) {
        const x0 = jibLen * i / segs, x1 = jibLen * (i + 1) / segs;
        for (const s of [-1, 1]) { p.beam([x0, y0, s * z], [x1, y1, 0], 0.07, PAL.craneDark); }
        p.beam([x0, y0, -z], [x0, y0, z], 0.06, PAL.craneDark);
      }
      p.box(jibLen, 0.04, 0.5, PAL.steel, jibLen / 2, y0 - 0.05, 0); // walkway
      // counter-jib with concrete weights
      for (const s of [-1, 1]) p.box(counterLen, 0.16, 0.16, PAL.crane, -counterLen / 2, y0, s * 0.6);
      p.box(counterLen, 0.06, 1.2, PAL.steel, -counterLen / 2, y0 + 0.02, 0);
      for (let i = 0; i < 3; i++) p.box(0.7, 1.6, 1.5, 0x9a9a94, -counterLen + 0.5 + i * 0.75, y0 - 0.9, 0);
      p.box(1.4, 0.9, 1.1, 0x5a5e64, -counterLen * 0.55, y0 + 0.55, 0); // winch house
      // pendant lines from the apex to the jib and counter-jib
      p.beam([0, 6.2, 0], [jibLen * 0.7, y1, 0], 0.05, PAL.black); p.beam([0, 6.2, 0], [-counterLen + 0.3, y0 + 0.1, 0], 0.05, PAL.black);
      return { body: p.build(), glass: glass.build() };
    });
  }
  function trolley() {
    const p = new Parts(); p.box(1.3, 0.45, 1.4, PAL.steel, 0, 0, 0); p.box(1.0, 0.12, 1.5, PAL.crane, 0, 0.28, 0);
    for (const [x, z] of [[-0.5, -0.62], [0.5, -0.62], [-0.5, 0.62], [0.5, 0.62]]) p.cyl(0.14, 0.14, 0.1, 8, PAL.black, x, 0.28, z, Math.PI / 2);
    p.cyl(0.22, 0.22, 1.1, 10, 0x2d3036, 0, -0.2, 0, Math.PI / 2);
    return mesh(p.build(), MAT.body);
  }
  function hookBlock() {
    const p = new Parts();
    p.box(1.0, 1.1, 0.6, PAL.crane, 0, 0, 0);
    for (let i = 0; i < 3; i++) p.box(1.02, 0.14, 0.62, PAL.black, 0, -0.35 + i * 0.35, 0, 0, 0, 0.5);
    p.cyl(0.32, 0.32, 0.65, 12, PAL.steel, 0, 0.6, 0, Math.PI / 2);
    p.cyl(0.09, 0.09, 0.5, 6, PAL.steelLight, 0, -0.8, 0);
    p.push(new T.TorusGeometry(0.34, 0.09, 6, 12, Math.PI * 1.5), PAL.steelLight, 0.05, -1.25, 0, 0, 0, Math.PI * 0.75);
    return mesh(p.build(), MAT.body);
  }
  function cable() { return mesh(new T.CylinderGeometry(0.045, 0.045, 1, 5).translate(0, -0.5, 0), new T.MeshLambertMaterial({ color: PAL.black }), false); }
  function sling() { return mesh(new T.CylinderGeometry(0.03, 0.03, 1, 4).translate(0, -0.5, 0), new T.MeshLambertMaterial({ color: 0x3a3d42 }), false); }

  // ---- the city around the lots -----------------------------------------------------------
  function tree(rnd) {
    const p = new Parts(), h = 1.2 + rnd() * 0.6;
    p.cyl(0.12, 0.16, h, 6, PAL.trunk, 0, h / 2, 0);
    const greens = [0x5f9a44, 0x6fae4c, 0x4f8a3c];
    p.ball(0.9 + rnd() * 0.3, greens[Math.floor(rnd() * 3)], 0, h + 0.5, 0, 0, 1, 1.1, 1);
    p.ball(0.6, greens[Math.floor(rnd() * 3)], 0.35, h + 1.1, 0.1, 0);
    p.ball(0.55, greens[Math.floor(rnd() * 3)], -0.3, h + 0.9, -0.2, 0);
    return p;
  }
  function car(color) {
    const p = new Parts(), glass = new Parts();
    p.box(2.6, 0.55, 1.25, color, 0, 0.55, 0); p.box(1.5, 0.5, 1.15, color, -0.15, 1.05, 0);
    glass.box(1.3, 0.38, 1.18, 0x2a3a48, -0.15, 1.06, 0); glass.box(0.06, 0.36, 1.0, 0x2a3a48, 0.62, 1.04, 0);
    for (const [x, z] of [[-0.85, -0.62], [0.85, -0.62], [-0.85, 0.62], [0.85, 0.62]]) p.cyl(0.3, 0.3, 0.24, 10, PAL.black, x, 0.3, z, Math.PI / 2);
    p.box(0.06, 0.16, 0.3, 0xfff2c0, 1.3, 0.62, 0.4); p.box(0.06, 0.16, 0.3, 0xfff2c0, 1.3, 0.62, -0.4);
    p.box(0.06, 0.14, 0.3, 0xc0281e, -1.3, 0.62, 0.4); p.box(0.06, 0.14, 0.3, 0xc0281e, -1.3, 0.62, -0.4);
    const g = new T.Group(); g.add(mesh(p.build(), MAT.body)); g.add(mesh(glass.build(), MAT.glass, false)); return g;
  }
  function person(shirt, rnd) {
    const p = new Parts(), pants = [0x2f3b5a, 0x3a3a3a, 0x5a4632][Math.floor(rnd() * 3)];
    for (const s of [-1, 1]) p.box(0.13, 0.5, 0.15, pants, s * 0.09, 0.25, 0);
    p.box(0.36, 0.48, 0.22, shirt, 0, 0.74, 0);
    for (const s of [-1, 1]) p.box(0.1, 0.44, 0.12, shirt, s * 0.24, 0.78, 0, 0, 0, s * 0.15);
    p.ball(0.15, PAL.skin, 0, 1.13, 0, 1);
    p.box(0.3, 0.08, 0.3, [0x3a2a1a, 0x1a1a1a, 0xd8b060][Math.floor(rnd() * 3)], 0, 1.24, -0.02);
    return mesh(p.build(), MAT.body);
  }
  function waver(shirt, rnd) { // a resident on a balcony, one arm up
    const p = new Parts(), pants = 0x2f3b5a;
    for (const s of [-1, 1]) p.box(0.13, 0.5, 0.15, pants, s * 0.09, 0.25, 0);
    p.box(0.36, 0.48, 0.22, shirt, 0, 0.74, 0);
    p.box(0.1, 0.44, 0.12, shirt, -0.24, 0.78, 0, 0, 0, -0.15);
    p.box(0.1, 0.44, 0.12, shirt, 0.3, 1.12, 0, 0, 0, -2.6);
    p.ball(0.15, PAL.skin, 0, 1.13, 0, 1);
    p.box(0.3, 0.08, 0.3, [0x3a2a1a, 0x1a1a1a, 0xd8b060][Math.floor(rnd() * 3)], 0, 1.24, -0.02);
    return mesh(p.build(), MAT.body);
  }
  function fountain() {
    const p = new Parts();
    p.cyl(3.2, 3.4, 0.7, 20, PAL.stone, 0, 0.35, 0); p.cyl(2.9, 2.9, 0.2, 20, 0x8fa0aa, 0, 0.62, 0);
    p.cyl(0.4, 0.55, 1.8, 10, PAL.stone, 0, 1.3, 0); p.cyl(1.3, 0.7, 0.4, 14, PAL.stone, 0, 2.3, 0);
    p.cyl(0.18, 0.25, 0.8, 8, PAL.stone, 0, 2.9, 0);
    const g = new T.Group(); g.add(mesh(p.build(), MAT.body));
    const w = new T.Mesh(new T.CylinderGeometry(2.85, 2.85, 0.12, 20), MAT.water); w.position.y = 0.66; g.add(w);
    const w2 = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 0.08, 14), MAT.water); w2.position.y = 2.48; g.add(w2);
    const jets = [];
    for (let i = 0; i < 6; i++) { const j = new T.Mesh(new T.CylinderGeometry(0.05, 0.1, 1.6, 5).translate(0, 0.8, 0), MAT.jet); const a = i / 6 * Math.PI * 2; j.position.set(Math.cos(a) * 0.9, 2.5, Math.sin(a) * 0.9); j.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); g.add(j); jets.push(j); }
    const top = new T.Mesh(new T.CylinderGeometry(0.06, 0.12, 1.4, 5).translate(0, 0.7, 0), MAT.jet); top.position.y = 3.3; g.add(top); jets.push(top);
    g.userData.jets = jets; return g;
  }
  function parkParts(rnd) { // lawn, paths, benches, lamps, flower beds
    const p = new Parts();
    p.box(11, 0.12, 15, PAL.grass, 0, 0.06, 0);
    p.box(1.4, 0.13, 15, 0xd8ccb0, 0, 0.07, 0); p.box(11, 0.13, 1.4, 0xd8ccb0, 0, 0.07, 0);
    for (const [x, z] of [[-3, -4], [3, -4], [-3, 4], [3, 4]]) {
      p.box(2.4, 0.3, 1.6, 0x6a4a2a, x, 0.27, z);
      for (let i = 0; i < 6; i++) p.ball(0.22, [0xe84a5f, 0xf2c218, 0xf28ac0, 0xffffff][Math.floor(rnd() * 4)], x - 0.9 + (i % 3) * 0.9, 0.5, z - 0.4 + Math.floor(i / 3) * 0.8, 0);
    }
    for (const [x, z, r] of [[-1.4, -2, Math.PI / 2], [1.4, 2, -Math.PI / 2]]) {
      p.box(0.5, 0.08, 1.6, 0x8a5a36, x, 0.5, z, 0, 0); p.box(0.08, 0.4, 1.6, 0x8a5a36, x + Math.sign(x) * 0.25, 0.75, z);
      for (const s of [-0.65, 0.65]) p.box(0.4, 0.45, 0.08, PAL.black, x, 0.25, z + s);
    }
    for (const [x, z] of [[-0.9, -6.5], [0.9, 6.5], [-4.8, 0.9], [4.8, -0.9]]) { p.cyl(0.07, 0.09, 3, 6, PAL.black, x, 1.5, z); p.ball(0.25, 0xfff0c0, x, 3.1, z, 1); }
    return p;
  }
  function fence(w, d) { // the construction lot's hoarding, with a gate
    const p = new Parts(), h = 1.6;
    const side = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2)), ry = Math.atan2(-(z1 - z0), x1 - x0);
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        p.box(len / n - 0.08, h, 0.06, i % 2 ? 0xf4f6f8 : PAL.orange, x, h / 2 + 0.1, z, 0, ry);
      }
      for (let i = 0; i <= n; i++) p.box(0.12, h + 0.2, 0.12, PAL.steel, x0 + (x1 - x0) * i / n, (h + 0.2) / 2, z0 + (z1 - z0) * i / n);
    };
    side(-w / 2, -d / 2, w / 2, -d / 2); side(-w / 2, -d / 2, -w / 2, d / 2); side(w / 2, -d / 2, w / 2, d / 2);
    side(-w / 2, d / 2, -1.8, d / 2); side(1.8, d / 2, w / 2, d / 2);
    for (const x of [-1.2, 1.2]) { p.cone(0.25, 0.6, 8, PAL.orange, x, 0.3, d / 2 + 0.6); p.cyl(0.26, 0.26, 0.1, 8, 0xf4f6f8, x, 0.32, d / 2 + 0.6); }
    return mesh(p.build(), MAT.body);
  }
  function cloud(rnd) { // soft cumulus: a flat-bottomed row of puffs with bigger ones on top, grey-blue underneath
    const p = new Parts(), n = 5 + Math.floor(rnd() * 3), puffs = [];
    for (let i = 0; i < n; i++) puffs.push([(i - (n - 1) / 2) * 1.9 + (rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 1.8, 1.5 + rnd() * 0.7]);
    const m = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < m; i++) puffs.push([(i - (m - 1) / 2) * 2.4 + (rnd() - 0.5), 1.3 + rnd() * 0.5, (rnd() - 0.5), 2.0 + rnd() * 0.8]);
    for (const [x, y, z, r] of puffs) p.ball(r, 0xffffff, x, y, z, 1);
    const g = p.build(), pos = g.attributes.position, col = g.attributes.color, nor = g.attributes.normal;
    const lo = new T.Color(0xb9c9dc), hi = new T.Color(0xffffff), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i);
      if (y < -0.35) { y = -0.35; pos.setY(i, y); nor.setXYZ(i, 0, -1, 0); } // a flat base
      c.copy(lo).lerp(hi, clamp01((y + 0.35) / 2.6)); col.setXYZ(i, c.r, c.g, c.b);
    }
    g.computeBoundingSphere();
    return new T.Mesh(g, MAT.cloud);
  }
  const clamp01 = v => Math.max(0, Math.min(1, v));
  function skylineParts(rnd, n, r0, r1, cz) { // a hazy ring of far towers: stepped tops, some spires
    const p = new Parts(), tones = [0xdfeaf4, 0xd4e2ef, 0xe8f0f7, 0xcadbea];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rnd() * 0.05, r = r0 + rnd() * (r1 - r0), w = 8 + rnd() * 12, d = 8 + rnd() * 10, h = 14 + Math.pow(rnd(), 1.8) * 44;
      const x = Math.cos(a) * r, z = Math.sin(a) * r + cz, tone = tones[i % tones.length];
      p.box(w, h, d, tone, x, h / 2, z);
      if (rnd() < 0.6) { const h2 = 4 + rnd() * 12; p.box(w * 0.7, h2, d * 0.7, tone, x, h + h2 / 2, z); if (rnd() < 0.5) p.box(w * 0.4, 4, d * 0.4, tone, x, h + h2 + 2, z); }
      if (rnd() < 0.25) p.cyl(0.25, 0.4, 10, 5, tone, x, h + 5 + 6, z);
    }
    return p;
  }
  function hillsParts(rnd, n, r0, cz) {
    const p = new Parts(), greens = [0x86ad6a, 0x7aa25f, 0x93b877];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = r0 + rnd() * 60, s = 40 + rnd() * 50; p.ball(s, greens[i % 3], Math.cos(a) * r, -s * 0.72, Math.sin(a) * r + cz, 1, 1.6, 0.6 + rnd() * 0.3, 1.2); }
    return p;
  }
  function debrisPiece() { return mesh(new T.BoxGeometry(0.5, 0.35, 0.4), new T.MeshLambertMaterial({ color: PAL.brick, flatShading: true })); }

  window.MODELS = { T, PAL, MAT, STYLES, Parts, mesh, floor, floorGeo, lobby, lobbyGeo, roof, roofGeo, mastSection, MAST_H, craneTop, trolley, hookBlock, cable, sling, tree, car, person, waver, fountain, parkParts, fence, cloud, skylineParts, hillsParts, debrisPiece };
})();
