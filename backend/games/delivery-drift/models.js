// PROTOTYPE - NOT FOR PRODUCTION
// Question: is drifting to keep a wobbling parcel stack alive fun enough to want one more run?
// Date: 2026-11-26
// Low-poly models built from three.js primitives. Each model's parts are merged into one geometry
// with a colour per vertex (glass in a second one), so a whole town costs a few draw calls.
// Vehicles face +z, x is their left, y is up. Houses are built with the door on +z.
// Palette: postal red and cream, kraft cardboard, pastel walls, terracotta and teal roofs.
'use strict';
(function () {
  const T = THREE;
  const PAL = {
    red: 0xd2382c, redDark: 0x9c2a20, cream: 0xf4ead2, black: 0x23262b, steel: 0x6b727b, steelLight: 0xa4abb4,
    concrete: 0xd6d0c6, kerb: 0xbdb8ae, asphalt: 0x3d4046, grass: 0x84bb5a, grassDark: 0x6aa046, trunk: 0x7a5232,
    kraft: 0xc99a5b, kraftDark: 0xb28244, tape: 0xead9ae, white: 0xf2eee4, blue: 0x4a86c5, mint: 0x7ec8a8, yellow: 0xf2c44a,
    orange: 0xf07a22, skin: 0xe0a77a, water: 0x58b8e8, gold: 0xd9a63a,
  };
  const BOX = new T.BoxGeometry(1, 1, 1).toNonIndexed();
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
    append(o, x = 0, y = 0, z = 0, ry = 0, sc = 1) { // copy another set of parts in, turned about y and moved
      _m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(0, ry, 0)), new T.Vector3(sc, sc, sc));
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
    glass: new T.MeshPhongMaterial({ vertexColors: true, flatShading: true, shininess: 90, specular: 0x9ab8cc }),
    lit: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0xfff0c0, emissiveIntensity: 0.9 }),
    cloud: new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x9aaabb, emissiveIntensity: 0.35, fog: false }),
    far: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x7d93ab, emissiveIntensity: 0.45 }),
    hills: new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x506a5a, emissiveIntensity: 0.25 }),
    water: new T.MeshPhongMaterial({ color: PAL.water, transparent: true, opacity: 0.85, shininess: 120, specular: 0xffffff }),
  };
  function mesh(geo, mat, shadow = true) { const m = new T.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; }
  const clamp01 = v => Math.max(0, Math.min(1, v));

  // ---- the van ------------------------------------------------------------------------------
  // ups: {grip, rack, engine, van}, each 0 to 5; they show: wider tyres, a taller rack, exhausts, a longer box
  function wheelGeo(width, r) {
    const p = new Parts();
    p.cyl(r, r, width, 14, 0x24262a, 0, 0, 0, 0, 0, Math.PI / 2);
    p.cyl(r * 0.58, r * 0.58, width + 0.02, 10, 0xb8bec6, 0, 0, 0, 0, 0, Math.PI / 2);
    p.cyl(r * 0.22, r * 0.22, width + 0.05, 6, 0x4a5058, 0, 0, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; p.box(width + 0.06, 0.05, 0.05, 0x4a5058, 0, Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.4); }
    return p.build();
  }
  function van(ups = {}) {
    const U = Object.assign({ grip: 0, rack: 0, engine: 0, van: 0 }, ups);
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const p = new Parts(), gl = new Parts(), lit = new Parts();
    const len = 2.95 + 0.12 * U.van, zEnd = 0.85, zc = zEnd - len / 2, zBack = zEnd - len; // the cargo box
    // chassis and lower trim
    p.box(1.8, 0.25, zEnd - zBack + 1.5, PAL.black, 0, 0.5, (zEnd + 2.3 + zBack) / 2 - 0.2);
    // cargo box and its cream roof
    p.box(1.9, 1.7, len, PAL.red, 0, 1.25, zc);
    p.box(1.95, 0.07, len + 0.03, PAL.cream, 0, 2.135, zc);
    // cab, hood and bumper
    p.box(1.9, 1.45, 0.9, PAL.red, 0, 1.125, 1.15);
    p.box(1.92, 0.07, 0.92, PAL.cream, 0, 1.885, 1.15);
    p.box(1.9, 0.68, 0.75, PAL.red, 0, 0.74, 1.97);
    p.box(1.96, 0.2, 0.18, PAL.black, 0, 0.56, 2.36); p.box(1.2, 0.28, 0.06, PAL.black, 0, 0.88, 2.35);
    p.box(1.4, 0.05, 0.05, PAL.steelLight, 0, 0.88, 2.39);
    lit.box(0.36, 0.2, 0.08, 0xfff4d0, 0.68, 0.92, 2.36); lit.box(0.36, 0.2, 0.08, 0xfff4d0, -0.68, 0.92, 2.36);
    // glass
    gl.box(1.7, 0.72, 0.06, 0x4a6f8f, 0, 1.42, 1.66, -0.5);
    for (const s of [-1, 1]) gl.box(0.06, 0.62, 0.74, 0x4a6f8f, s * 0.96, 1.42, 1.15);
    gl.box(1.5, 0.5, 0.05, 0x3a5a78, 0, 1.55, zBack - 0.03); // rear window
    // the cream stripe, dark sills, the wheel arches
    p.box(1.94, 0.2, zEnd - zBack + 1.55, PAL.cream, 0, 0.98, (zEnd + 2.3 + zBack) / 2 - 0.2);
    p.box(1.95, 0.1, zEnd - zBack + 1.6, PAL.black, 0, 0.47, (zEnd + 2.3 + zBack) / 2 - 0.2);
    for (const [wz] of [[1.42], [zBack + 0.8]]) for (const s of [-1, 1]) p.box(0.05, 0.78, 0.95, PAL.black, s * 0.95, 0.5, wz);
    // the post logo on the cargo sides: a cream roundel with a red envelope
    for (const s of [-1, 1]) {
      p.box(0.03, 0.78, 0.78, PAL.cream, s * 0.955, 1.62, zc + 0.25);
      p.box(0.04, 0.34, 0.5, PAL.red, s * 0.965, 1.62, zc + 0.25); p.box(0.045, 0.04, 0.5, PAL.cream, s * 0.968, 1.7, zc + 0.25, 0.5);
    }
    // rear: door seam, lights, plate, bumper
    p.box(0.03, 1.6, 0.03, PAL.black, 0, 1.25, zBack - 0.02); p.box(1.96, 0.2, 0.18, PAL.black, 0, 0.56, zBack - 0.06);
    lit.box(0.3, 0.2, 0.06, 0xff3a2a, 0.75, 0.95, zBack - 0.05); lit.box(0.3, 0.2, 0.06, 0xff3a2a, -0.75, 0.95, zBack - 0.05);
    p.box(0.5, 0.18, 0.04, PAL.white, 0, 0.62, zBack - 0.16);
    // mirrors and a roof beacon
    for (const s of [-1, 1]) { p.box(0.1, 0.22, 0.18, PAL.black, s * 1.08, 1.5, 1.55); p.box(0.1, 0.05, 0.14, PAL.black, s * 1.02, 1.4, 1.52); }
    // the roof rack: posts and rails, taller with the rack upgrade
    const rh = 0.12 + 0.045 * U.rack, ry = 2.17, rz0 = zBack + 0.12, rz1 = zEnd - 0.12, rw = 0.84;
    const rl = rz1 - rz0, rmid = (rz0 + rz1) / 2;
    for (const sx of [-1, 1]) for (const z of [rz0, rmid, rz1]) p.box(0.06, rh, 0.06, PAL.steel, sx * rw, ry + rh / 2, z);
    for (const sx of [-1, 1]) { p.box(0.05, 0.05, rl, PAL.steelLight, sx * rw, ry + rh, rmid); if (U.rack >= 2) p.box(0.04, 0.04, rl, PAL.steelLight, sx * rw, ry + rh * 0.55, rmid); }
    p.box(rw * 2, 0.05, 0.05, PAL.steelLight, 0, ry + rh, rz0); p.box(rw * 2, 0.05, 0.05, PAL.steelLight, 0, ry + rh, rz1);
    if (U.rack >= 3) for (const sx of [-1, 1]) p.box(0.04, rh, 0.04, PAL.steelLight, sx * rw, ry + rh / 2, (rz0 + rmid) / 2);
    p.box(rw * 2, 0.04, rl, 0x8a9199, 0, ry + 0.02, rmid);
    // engine upgrade: a hood scoop and exhaust pipes
    if (U.engine >= 1) { p.box(0.7, 0.1, 0.4, PAL.black, 0, 1.1, 2.0); p.box(0.55, 0.06, 0.3, 0x2a2e33, 0, 1.16, 2.02); }
    if (U.engine >= 2) for (const s of [-1, 1]) p.cyl(0.07, 0.07, 0.5, 8, PAL.steelLight, s * 0.6, 0.38, zBack - 0.28, Math.PI / 2);
    if (U.engine >= 4) p.box(1.5, 0.05, 0.22, PAL.black, 0, 2.2 + 0.05, zBack + 0.12 - 0.0, -0.2); // a roof lip at the back
    const bm = mesh(p.build(), MAT.body); body.add(bm);
    body.add(mesh(gl.build(), MAT.glass, false)); body.add(mesh(lit.build(), MAT.lit, false));
    // wheels: front pairs steer
    const ww = 0.28 + 0.045 * U.grip, wg = wheelGeo(ww, 0.38), wheels = {}, pivots = {};
    const spec = { fl: [0.95, 1.42, true], fr: [-0.95, 1.42, true], rl: [0.95, zBack + 0.8, false], rr: [-0.95, zBack + 0.8, false] };
    for (const [k, [x, z, front]] of Object.entries(spec)) {
      const w = new T.Mesh(wg, MAT.body); w.castShadow = true; const piv = new T.Group(); piv.position.set(x, 0.38, z); piv.add(w); body.add(piv);
      wheels[k] = w; pivots[k] = piv;
    }
    const rackTop = ry + rh;
    return { group: g, body, wheels, pivots, anchor: { y: rackTop + 0.02, z: rmid }, cargo: { zBack, zEnd } };
  }

  // ---- parcels --------------------------------------------------------------------------------
  const PARCEL = [{ w: 1.05, h: 0.62, d: 0.9 }, { w: 1.2, h: 0.78, d: 1.0 }, { w: 0.9, h: 0.56, d: 0.8 }, { w: 1.1, h: 0.7, d: 0.95 }];
  const PCOL = [{ box: PAL.kraft, tape: PAL.tape }, { box: PAL.kraftDark, tape: PAL.tape }, { box: PAL.white, tape: 0x4a86c5 }, { box: PAL.blue, tape: PAL.tape }, { box: PAL.mint, tape: PAL.white }, { box: PAL.yellow, tape: PAL.red }];
  const parcelCache = new Map();
  function parcelGeo(type, col) {
    const key = type + ':' + col;
    if (!parcelCache.has(key)) {
      const s = PARCEL[type], c = PCOL[col], p = new Parts(), h = s.h;
      p.box(s.w, h, s.d, c.box, 0, h / 2, 0);
      p.box(0.16, 0.03, s.d + 0.03, c.tape, 0, h + 0.005, 0); // tape across the top
      p.box(0.16, h + 0.01, 0.03, c.tape, 0, h / 2, s.d / 2 + 0.005); p.box(0.16, h + 0.01, 0.03, c.tape, 0, h / 2, -s.d / 2 - 0.005);
      p.box(s.w * 0.4, h * 0.34, 0.03, 0xf4f1e8, s.w * 0.17, h * 0.56, s.d / 2 + 0.012); // the label
      p.box(s.w * 0.3, 0.03, 0.035, 0x30343a, s.w * 0.17, h * 0.62, s.d / 2 + 0.02); p.box(s.w * 0.22, 0.03, 0.035, 0x30343a, s.w * 0.13, h * 0.5, s.d / 2 + 0.02);
      if ((type + col) % 3 === 0) { p.box(s.w + 0.03, 0.09, 0.03, PAL.red, 0, h * 0.18, s.d / 2 + 0.012); p.box(0.03, 0.09, s.d + 0.03, PAL.red, s.w / 2 + 0.012, h * 0.18, 0); } // a fragile stripe
      parcelCache.set(key, p.build());
    }
    return parcelCache.get(key);
  }
  function parcel(type, col) { return mesh(parcelGeo(type, col), MAT.body); }

  // ---- traffic cars, cones ---------------------------------------------------------------------
  const CAR = { sedan: { len: 4.4, circles: [-1.1, 1.1], r: 1.05 }, hatch: { len: 3.8, circles: [-0.9, 0.9], r: 1.0 }, bus: { len: 8.8, circles: [-3, 0, 3], r: 1.3 } };
  function car(kind, color) {
    const info = CAR[kind], p = new Parts(), gl = new Parts(), lit = new Parts(), L = info.len, w = kind === 'bus' ? 2.3 : 1.85;
    if (kind === 'bus') {
      p.box(w, 2.5, L, color, 0, 1.55, 0); p.box(w + 0.04, 0.3, L + 0.04, PAL.cream, 0, 0.7, 0); p.box(w + 0.04, 0.12, L + 0.04, PAL.white, 0, 2.85, 0);
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) gl.box(0.05, 0.85, 1.2, 0x4a6f8f, s * (w / 2 + 0.01), 1.95, -3.4 + i * 1.7);
      gl.box(w - 0.2, 1.0, 0.05, 0x4a6f8f, 0, 1.95, L / 2 + 0.01);
      lit.box(0.3, 0.2, 0.06, 0xfff4d0, 0.8, 0.95, L / 2 + 0.02); lit.box(0.3, 0.2, 0.06, 0xfff4d0, -0.8, 0.95, L / 2 + 0.02);
      p.box(1.3, 0.25, 0.05, PAL.black, 0, 2.6, L / 2 + 0.03);
      for (const z of [-3, 2.8]) for (const s of [-1, 1]) p.cyl(0.5, 0.5, 0.3, 12, 0x24262a, s * (w / 2 - 0.1), 0.5, z, 0, 0, Math.PI / 2);
    } else {
      const cabL = kind === 'hatch' ? L * 0.62 : L * 0.5;
      p.box(w, 0.62, L, color, 0, 0.72, 0); p.box(w + 0.03, 0.12, L + 0.03, 0x2a2e33, 0, 0.45, 0);
      p.box(w - 0.12, 0.55, cabL, color, 0, 1.28, kind === 'hatch' ? -0.35 : -0.25);
      gl.box(w - 0.06, 0.4, cabL - 0.15, 0x4a6f8f, 0, 1.32, kind === 'hatch' ? -0.35 : -0.25);
      p.box(w - 0.08, 0.05, cabL + 0.02, color, 0, 1.58, kind === 'hatch' ? -0.35 : -0.25);
      lit.box(0.3, 0.16, 0.06, 0xfff4d0, 0.65, 0.78, L / 2 + 0.02); lit.box(0.3, 0.16, 0.06, 0xfff4d0, -0.65, 0.78, L / 2 + 0.02);
      lit.box(0.3, 0.16, 0.06, 0xff3a2a, 0.65, 0.78, -L / 2 - 0.02); lit.box(0.3, 0.16, 0.06, 0xff3a2a, -0.65, 0.78, -L / 2 - 0.02);
      for (const z of [-L * 0.3, L * 0.3]) for (const s of [-1, 1]) p.cyl(0.34, 0.34, 0.26, 12, 0x24262a, s * (w / 2 - 0.05), 0.34, z, 0, 0, Math.PI / 2);
    }
    const g = new T.Group(); g.add(mesh(p.build(), MAT.body)); g.add(mesh(gl.build(), MAT.glass, false)); g.add(mesh(lit.build(), MAT.lit, false));
    return g;
  }
  let coneGeoCache = null;
  function cone() {
    if (!coneGeoCache) {
      const p = new Parts();
      p.box(0.62, 0.06, 0.62, 0x2a2e33, 0, 0.03, 0); p.cone(0.26, 0.78, 10, PAL.orange, 0, 0.45, 0);
      p.cyl(0.19, 0.2, 0.1, 10, 0xf4f1e8, 0, 0.32, 0); p.cyl(0.13, 0.14, 0.1, 10, 0xf4f1e8, 0, 0.55, 0);
      coneGeoCache = p.build();
    }
    return mesh(coneGeoCache, MAT.body);
  }

  // ---- houses: door on +z, origin at the footprint centre -------------------------------------------
  const WALL = [0xf2d4b7, 0xbfe0c8, 0xf6e7a8, 0xbcd8ee, 0xf3b9b0, 0xefe6d6, 0xd9c7ef, 0xf2c6a0];
  const ROOF = [0xb4533b, 0x3f7f8a, 0x56606b, 0x9a4a3a, 0x7a5a8a, 0x4a7a4a];
  const DOOR = [0xc2362b, 0x2f78c9, 0x3a9a5a, 0xf2c218, 0x7a4aa0, 0xf07a22];
  function windowAt(b, g, x, y, w, h, frame, glass, sill = true) {
    b.box(w + 0.26, h + 0.26, 0.1, frame, x, y, 0.03);
    g.box(w, h, 0.08, glass, x, y, 0.07);
    b.box(0.06, h, 0.06, frame, x, y, 0.1); b.box(w, 0.05, 0.06, frame, x, y, 0.1);
    if (sill) b.box(w + 0.5, 0.1, 0.34, frame, x, y - h / 2 - 0.15, 0.18);
  }
  function facade(w, floorH, floors, o) { // a wall facing +z with its outer face at z = 0
    const b = new Parts(), g = new Parts();
    const cols = Math.max(1, Math.round(w / 3.4)), sp = w / cols;
    for (let f = 0; f < floors; f++) {
      const y = 0.35 + floorH * (f + 0.5) + (f === 0 && o.door ? 0.5 : 0.2);
      for (let i = 0; i < cols; i++) {
        const x = -w / 2 + sp * (i + 0.5);
        if (o.door && f === 0 && Math.abs(x) < sp * 0.6) continue;
        windowAt(b, g, x, y, 1.25, o.shop && f === 0 ? 1.7 : 1.35, o.frame, o.glass, true);
      }
    }
    if (o.door) {
      b.box(1.3, 2.3, 0.12, o.doorColor, 0, 0.35 + 1.15, 0.04); b.box(0.12, 0.12, 0.1, PAL.gold, 0.4, 0.35 + 1.1, 0.14);
      b.box(1.5, 0.12, 0.1, o.frame, 0, 0.35 + 2.4, 0.06); for (const s of [-1, 1]) b.box(0.1, 2.3, 0.1, o.frame, s * 0.7, 0.35 + 1.15, 0.06);
      b.box(2.2, 0.15, 1.0, PAL.concrete, 0, 0.42, 0.5); // the step
      b.box(2.0, 0.1, 0.9, o.roof, 0, 0.35 + 2.65, 0.5); for (const s of [-1, 1]) b.box(0.08, 2.3, 0.08, o.frame, s * 0.95, 0.35 + 1.5, 0.95);
      b.box(0.2, 0.2, 0.1, 0xfff0c0, 1.05, 0.35 + 1.9, 0.1); // a porch lamp
    }
    if (o.shop) { // a striped awning and a sign board
      for (let i = 0; i < 8; i++) b.box(w / 8, 0.1, 1.5, i % 2 ? PAL.white : o.awning, -w / 2 + w / 16 + i * w / 8, 0.35 + 2.7, 0.75, -0.4);
      b.box(w * 0.5, 0.7, 0.14, o.awning, 0, 0.35 + floorH + 0.15, 0.1); b.box(w * 0.42, 0.14, 0.16, PAL.white, 0, 0.35 + floorH + 0.15, 0.12);
    }
    return { b, g };
  }
  function houseParts(style, w, d, rnd) {
    const wall = WALL[Math.floor(rnd() * WALL.length)], roof = ROOF[Math.floor(rnd() * ROOF.length)], door = DOOR[Math.floor(rnd() * DOOR.length)];
    const frame = PAL.cream, glass = 0x4a6f8f, awning = [0xc2362b, 0x2f78c9, 0x3a9a5a, 0xf07a22][Math.floor(rnd() * 4)];
    const b = new Parts(), g = new Parts();
    const floors = style === 'shop' ? 2 : 1, floorH = style === 'shop' ? 3.3 : 3.5, h = floorH * floors;
    b.box(w + 0.3, 0.35, d + 0.3, PAL.concrete, 0, 0.175, 0);
    b.box(w, h, d, wall, 0, 0.35 + h / 2, 0);
    if (style === 'shop') b.box(w + 0.02, 0.18, d + 0.02, frame, 0, 0.35 + floorH, 0);
    const o = { frame, glass, doorColor: door, roof, shop: style === 'shop', awning };
    const walls = [[0, d / 2, 0, true], [Math.PI, d / 2, 0, false], [Math.PI / 2, w / 2, 0, false], [-Math.PI / 2, w / 2, 0, false]];
    for (const [ry, dist] of [[0, d / 2], [Math.PI, d / 2], [Math.PI / 2, w / 2], [-Math.PI / 2, w / 2]]) {
      const len = (ry === 0 || ry === Math.PI) ? w : d, f = facade(len, floorH, floors, { ...o, door: ry === 0, shop: ry === 0 && o.shop });
      b.append(f.b, Math.sin(ry) * dist, 0, Math.cos(ry) * dist, ry); g.append(f.g, Math.sin(ry) * dist, 0, Math.cos(ry) * dist, ry);
    }
    const top = 0.35 + h;
    if (style === 'cottage') { // a hip roof, a chimney
      const rg = new T.ConeGeometry(0.7071, 1, 4); rg.rotateY(Math.PI / 4);
      b.push(rg, roof, 0, top + 1.7, 0, 0, 0, 0, w + 1.6, 3.4, d + 1.6);
      b.box(0.7, 2.2, 0.7, 0xb4533b, w * 0.25, top + 2.2, -d * 0.15); b.box(0.9, 0.15, 0.9, 0x6a3a2a, w * 0.25, top + 3.35, -d * 0.15);
    } else if (style === 'gable') { // a gable roof, ridge along x
      const sh = new T.Shape(); sh.moveTo(-(d + 1.6) / 2, 0); sh.lineTo((d + 1.6) / 2, 0); sh.lineTo(0, 3.0); sh.lineTo(-(d + 1.6) / 2, 0);
      const rg = new T.ExtrudeGeometry(sh, { depth: w + 1.4, bevelEnabled: false }); rg.translate(0, 0, -(w + 1.4) / 2); rg.rotateY(Math.PI / 2);
      b.push(rg, roof, 0, top, 0);
      b.box(w * 0.5, 0.18, 0.18, PAL.cream, 0, top + 3.05, 0);
      const wg = new T.ExtrudeGeometry((() => { const s = new T.Shape(); s.moveTo(-d / 2 + 0.1, 0); s.lineTo(d / 2 - 0.1, 0); s.lineTo(0, 2.7); s.lineTo(-d / 2 + 0.1, 0); return s; })(), { depth: w - 0.1, bevelEnabled: false });
      wg.translate(0, 0, -(w - 0.1) / 2); wg.rotateY(Math.PI / 2); b.push(wg, wall, 0, top, 0);
      g.box(0.9, 0.9, 0.08, glass, 0, top + 1.0, d / 2 - 0.04); b.box(1.15, 1.15, 0.06, frame, 0, top + 1.0, d / 2 - 0.08);
    } else { // flat roof with a parapet: shop and modern
      b.box(w + 0.4, 0.5, d + 0.4, style === 'shop' ? roof : PAL.white, 0, top + 0.25, 0);
      b.box(w * 0.3, 0.5, d * 0.3, PAL.steel, -w * 0.22, top + 0.75, -d * 0.18); b.box(0.5, 0.9, 0.5, PAL.steelLight, w * 0.25, top + 0.95, d * 0.15);
    }
    return { body: b, glass: g, h: top };
  }

  // ---- the depot: a warehouse with three roller doors, an office and a sign mount ----------------------
  function depotParts() {
    const b = new Parts(), g = new Parts(), W = 34, D = 24, H = 7.5;
    b.box(W + 1, 0.5, D + 1, PAL.concrete, 0, 0.25, 0);
    b.box(W, H, D, 0xb7c3cf, 0, 0.5 + H / 2, 0);
    b.box(W + 0.04, 1.0, D + 0.04, PAL.red, 0, 1.0, 0); // a red base band
    for (let i = 0; i < 9; i++) b.box(W + 0.05, 0.1, D + 0.05, 0xa5b2be, 0, 2.4 + i * 0.55, 0); // cladding lines
    // low gable roof
    const sh = new T.Shape(); sh.moveTo(-D / 2 - 0.8, 0); sh.lineTo(D / 2 + 0.8, 0); sh.lineTo(0, 3.2); sh.lineTo(-D / 2 - 0.8, 0);
    const rg = new T.ExtrudeGeometry(sh, { depth: W + 1.6, bevelEnabled: false }); rg.translate(0, 0, -(W + 1.6) / 2); rg.rotateY(Math.PI / 2);
    b.push(rg, PAL.redDark, 0, 0.5 + H, 0);
    // three roller doors on the front
    for (const x of [-10, 0, 10]) {
      b.box(7.2, 5.6, 0.3, 0x56606b, x, 0.5 + 2.8, D / 2 + 0.05);
      for (let k = 0; k < 8; k++) b.box(6.9, 0.12, 0.34, 0x7a8590, x, 0.8 + k * 0.7, D / 2 + 0.07);
      b.box(7.6, 0.3, 0.4, PAL.cream, x, 0.5 + 5.75, D / 2 + 0.1); for (const s of [-1, 1]) b.box(0.3, 5.7, 0.4, PAL.cream, x + s * 3.7, 0.5 + 2.85, D / 2 + 0.1);
    }
    // an office annex with windows
    b.box(9, 4.2, 8, 0xe7dcc4, W / 2 + 4, 0.5 + 2.1, D / 2 - 4); b.box(9.4, 0.4, 8.4, PAL.red, W / 2 + 4, 0.5 + 4.4, D / 2 - 4);
    { const wf = new Parts(), wg = new Parts(); for (let i = 0; i < 3; i++) windowAt(wf, wg, -2.6 + i * 2.6, 3.0, 1.5, 1.4, PAL.cream, 0x4a6f8f);
      b.append(wf, W / 2 + 4, 0, D / 2, 0); g.append(wg, W / 2 + 4, 0, D / 2, 0); }
    b.box(1.4, 2.3, 0.12, 0xf2c218, W / 2 + 4 + 3.4, 0.5 + 1.15, D / 2 + 0.05);
    return { body: b, glass: g, W, D, H };
  }
  function signMesh(text, w, h, bg, fg) {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
    const x = c.getContext('2d');
    const draw = () => {
      x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height);
      x.lineWidth = 10; x.strokeStyle = '#f4ead2'; x.strokeRect(8, 8, c.width - 16, c.height - 16);
      x.fillStyle = fg; x.font = `bold ${Math.round(c.height * 0.5)}px Fredoka, "Trebuchet MS", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, c.width / 2, c.height / 2 + 4);
    };
    draw(); const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex }));
    if (document.fonts) document.fonts.ready.then(() => { draw(); tex.needsUpdate = true; });
    return m;
  }

  // ---- trees, lamps, benches and other street furniture ---------------------------------------------
  function tree(rnd, kind) {
    const p = new Parts(), k = kind || (rnd() < 0.25 ? 'pine' : rnd() < 0.2 ? 'blossom' : 'round'), h = 1.3 + rnd() * 0.7;
    const greens = [0x5f9a44, 0x6fae4c, 0x4f8a3c, 0x7fb858];
    if (k === 'pine') {
      p.cyl(0.14, 0.2, 1.2, 6, PAL.trunk, 0, 0.6, 0);
      for (let i = 0; i < 3; i++) p.cone(1.5 - i * 0.38, 1.7, 8, i % 2 ? 0x3f7f4a : 0x4a8f52, 0, 1.6 + i * 1.0, 0);
    } else {
      p.cyl(0.13, 0.19, h, 6, PAL.trunk, 0, h / 2, 0);
      const c1 = k === 'blossom' ? 0xf2a6c4 : greens[Math.floor(rnd() * 4)], c2 = k === 'blossom' ? 0xf7c0d6 : greens[Math.floor(rnd() * 4)];
      p.ball(1.0 + rnd() * 0.3, c1, 0, h + 0.7, 0, 1, 1, 1.1, 1); p.ball(0.7, c2, 0.5, h + 1.3, 0.15, 0); p.ball(0.62, c1, -0.45, h + 1.1, -0.2, 0);
    }
    return p;
  }
  function lamp() {
    const p = new Parts(), l = new Parts();
    p.cyl(0.08, 0.11, 4.6, 6, 0x3a3f46, 0, 2.3, 0); p.box(0.9, 0.08, 0.08, 0x3a3f46, 0.4, 4.55, 0); l.box(0.34, 0.14, 0.26, 0xfff0c0, 0.8, 4.48, 0);
    return { body: p, lit: l };
  }
  function bench() {
    const p = new Parts();
    p.box(1.8, 0.1, 0.5, 0x8a5a36, 0, 0.5, 0); p.box(1.8, 0.4, 0.08, 0x8a5a36, 0, 0.8, -0.24, 0.15);
    for (const s of [-1, 1]) p.box(0.1, 0.5, 0.45, 0x2a2e33, s * 0.75, 0.25, 0);
    return p;
  }
  function bush(rnd) { const p = new Parts(); p.ball(0.6 + rnd() * 0.3, [0x5f9a44, 0x4f8a3c, 0x6fae4c][Math.floor(rnd() * 3)], 0, 0.5, 0, 1, 1.2, 0.8, 1); return p; }
  function hydrant() { const p = new Parts(); p.cyl(0.18, 0.2, 0.7, 8, PAL.red, 0, 0.35, 0); p.ball(0.2, PAL.red, 0, 0.75, 0, 1); p.box(0.5, 0.12, 0.12, PAL.red, 0, 0.5, 0); return p; }
  function mailbox() { const p = new Parts(); p.box(0.1, 0.9, 0.1, 0x3a3f46, 0, 0.45, 0); p.box(0.5, 0.35, 0.3, PAL.blue, 0, 1.0, 0); p.box(0.52, 0.06, 0.32, PAL.red, 0, 1.2, 0); return p; }
  function pallet() { const p = new Parts(); p.box(1.6, 0.14, 1.6, 0x9a7448, 0, 0.1, 0); for (let i = 0; i < 3; i++) p.box(1.6, 0.1, 0.25, 0x7a5a38, 0, 0.02, -0.6 + i * 0.6); return p; }

  // ---- sky: cumulus clouds, a hazy skyline, hills --------------------------------------------------------
  function cloud(rnd) {
    const p = new Parts(), n = 5 + Math.floor(rnd() * 3), puffs = [];
    for (let i = 0; i < n; i++) puffs.push([(i - (n - 1) / 2) * 1.9 + (rnd() - 0.5) * 0.6, 0, (rnd() - 0.5) * 1.8, 1.5 + rnd() * 0.7]);
    const m = 2 + Math.floor(rnd() * 2);
    for (let i = 0; i < m; i++) puffs.push([(i - (m - 1) / 2) * 2.4 + (rnd() - 0.5), 1.3 + rnd() * 0.5, (rnd() - 0.5), 2.0 + rnd() * 0.8]);
    for (const [x, y, z, r] of puffs) p.ball(r, 0xffffff, x, y, z, 1);
    const g = p.build(), pos = g.attributes.position, col = g.attributes.color, nor = g.attributes.normal;
    const lo = new T.Color(0xb9c9dc), hi = new T.Color(0xffffff), c = new T.Color();
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i);
      if (y < -0.35) { y = -0.35; pos.setY(i, y); nor.setXYZ(i, 0, -1, 0); }
      c.copy(lo).lerp(hi, clamp01((y + 0.35) / 2.6)); col.setXYZ(i, c.r, c.g, c.b);
    }
    g.computeBoundingSphere();
    return new T.Mesh(g, MAT.cloud);
  }
  function skylineParts(rnd, n, r0, r1, cz) {
    const p = new Parts(), tones = [0xdfeaf4, 0xd4e2ef, 0xe8f0f7, 0xcadbea];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + rnd() * 0.05, r = r0 + rnd() * (r1 - r0), w = 8 + rnd() * 12, d = 8 + rnd() * 10, h = 14 + Math.pow(rnd(), 1.8) * 44;
      const x = Math.cos(a) * r, z = Math.sin(a) * r + cz, tone = tones[i % tones.length];
      p.box(w, h, d, tone, x, h / 2, z);
      if (rnd() < 0.6) { const h2 = 4 + rnd() * 12; p.box(w * 0.7, h2, d * 0.7, tone, x, h + h2 / 2, z); if (rnd() < 0.5) p.box(w * 0.4, 4, d * 0.4, tone, x, h + h2 + 2, z); }
    }
    return p;
  }
  function hillsParts(rnd, n, r0, cz) {
    const p = new Parts(), greens = [0x86ad6a, 0x7aa25f, 0x93b877];
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = r0 + rnd() * 60, s = 40 + rnd() * 50; p.ball(s, greens[i % 3], Math.cos(a) * r, -s * 0.72, Math.sin(a) * r + cz, 1, 1.6, 0.6 + rnd() * 0.3, 1.2); }
    return p;
  }

  window.MODELS = { T, PAL, PARCEL, PCOL, CAR, MAT, Parts, mesh, van, parcel, parcelGeo, car, cone, houseParts, depotParts, signMesh, tree, lamp, bench, bush, hydrant, mailbox, pallet, cloud, skylineParts, hillsParts, WALL, ROOF, DOOR };
})();
