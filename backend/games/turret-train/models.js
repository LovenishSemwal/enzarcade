// PROTOTYPE - NOT FOR PRODUCTION
// Question: is it fun to watch a growing train shred swarms while you only choose upgrades, specials and repairs?
// Date: 2026-11-25
// Low-poly models built from three.js primitives, flat shaded. Everything faces +x (the way the
// train travels). Palette: train red with brass and dark iron; raiders sand-grey and rust with
// yellow danger stripes; shots and pickups in bright accents.
'use strict';
(function () {
  const T = THREE;
  const PAL = {
    red: 0xc2362b, redDark: 0x8e2620, brass: 0xd9a441, iron: 0x2e3136, ironLight: 0x4b5058,
    wood: 0x8a5a36, sand: 0xe6c58f, sandbag: 0xc9ac78, rust: 0xa4532c, raider: 0x9c9586,
    raiderDark: 0x5e5a52, stripe: 0xf2c218, black: 0x1d1d20, leather: 0x4a3326, skin: 0xc58c64,
    glass: 0x2a3a44, cream: 0xf1e4c8, roof: 0xa63a2a, teal: 0x5fc6c0, copper: 0xc8743a,
    mesa: 0xd9773e, mesaDark: 0xb85a30, mesaLight: 0xeaa060, cactus: 0x5f8a3c, rock: 0xb08a66,
  };
  const mats = new Map();
  function M(color, extra) { // shared flat-shaded material per colour
    const key = color + (extra ? JSON.stringify(extra) : '');
    if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial(Object.assign({ color, flatShading: true }, extra || {})));
    return mats.get(key);
  }
  function glow(color, opacity = 1) {
    const key = 'glow' + color + opacity;
    if (!mats.has(key)) mats.set(key, new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity }));
    return mats.get(key);
  }
  const geos = new Map();
  function G(key, make) { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); }
  function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m); return m;
  }
  const box = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), mat, x, y, z, rx, ry, rz);
  const cyl = (p, rt, rb, h, seg, mat, x, y, z, rx, ry, rz) => add(p, G(`c${rt},${rb},${h},${seg}`, () => new T.CylinderGeometry(rt, rb, h, seg)), mat, x, y, z, rx, ry, rz);
  // a wheel: axis along z
  const wheel = (p, r, w, mat, x, y, z, seg = 10) => cyl(p, r, r, w, seg, mat, x, y, z, Math.PI / 2, 0, 0);
  // a horizontal cylinder along x
  const tubeX = (p, r, len, seg, mat, x, y, z) => cyl(p, r, r, len, seg, mat, x, y, z, 0, 0, Math.PI / 2);
  const torus = (p, r, tube, mat, x, y, z, rx = 0, ry = 0) => add(p, G(`t${r},${tube}`, () => new T.TorusGeometry(r, tube, 5, 12)), mat, x, y, z, rx, ry, 0);
  const ico = (p, r, mat, x, y, z) => add(p, G(`i${r}`, () => new T.IcosahedronGeometry(r, 0)), mat, x, y, z);
  const dodeca = (p, r, mat, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = add(p, G(`d${r}`, () => new T.DodecahedronGeometry(r, 0)), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
  const cone = (p, r, h, seg, mat, x, y, z, rx, ry, rz) => add(p, G(`k${r},${h},${seg}`, () => new T.ConeGeometry(r, h, seg)), mat, x, y, z, rx, ry, rz);
  // yellow and black hazard stripes on a panel facing +z (or -z)
  function stripes(p, w, h, x, y, z, side = 1, n = 4) {
    const g = new T.Group(); g.position.set(x, y, z); p.add(g);
    const sw = w / n;
    for (let i = 0; i < n; i++) box(g, sw, h, 0.04, M(i % 2 ? PAL.black : PAL.stripe), -w / 2 + sw * (i + 0.5), 0, 0, 0, 0, side * 0.0);
    g.rotation.z = 0;
    return g;
  }
  function chevron(p, x, y, z, side) { // slanted danger stripes, three bars
    for (let i = 0; i < 3; i++) box(p, 0.16, 0.5, 0.04, M(i % 2 ? PAL.black : PAL.stripe), x + i * 0.2, y, z, 0, 0, 0.5 * side);
  }

  // ---------- The train ----------
  function engine() {
    const g = new T.Group(); const parts = { wheels: [] };
    box(g, 7, 0.5, 2.2, M(PAL.iron), 0, 0.95, 0);
    for (const x of [-2.6, -1, 0.6]) for (const z of [-1.15, 1.15]) {
      const w = wheel(g, 0.78, 0.28, M(PAL.red), x, 0.78, z, 12); parts.wheels.push(w);
      wheel(g, 0.26, 0.32, M(PAL.brass), x, 0.78, z, 8);
    }
    for (const z of [-1.2, 1.2]) box(g, 3.6, 0.12, 0.1, M(PAL.ironLight), -1, 0.78, z * 1.04); // connecting rods
    for (const z of [-1.15, 1.15]) { const w = wheel(g, 0.45, 0.26, M(PAL.iron), 2.6, 0.5, z); parts.wheels.push(w); }
    tubeX(g, 1.0, 4.3, 12, M(PAL.red), 0.9, 2.1, 0);
    for (const x of [-0.6, 0.6, 1.8]) torus(g, 1.02, 0.07, M(PAL.brass), x, 2.1, 0, 0, Math.PI / 2);
    tubeX(g, 1.04, 0.8, 12, M(PAL.iron), 3.3, 2.1, 0);
    cyl(g, 0.7, 0.7, 0.12, 12, M(PAL.ironLight), 3.72, 2.1, 0, 0, 0, Math.PI / 2);
    cyl(g, 0.12, 0.12, 0.14, 8, M(PAL.brass), 3.8, 2.1, 0, 0, 0, Math.PI / 2);
    cyl(g, 0.34, 0.44, 1.3, 10, M(PAL.iron), 2.9, 3.55, 0);
    cyl(g, 0.58, 0.4, 0.3, 10, M(PAL.iron), 2.9, 4.3, 0);
    cyl(g, 0.42, 0.48, 0.55, 10, M(PAL.brass), 1.1, 3.25, 0);
    cone(g, 0.42, 0.3, 10, M(PAL.brass), 1.1, 3.67, 0);
    cyl(g, 0.12, 0.12, 0.7, 6, M(PAL.brass), 0.1, 3.35, 0); // whistle
    box(g, 2.4, 2.3, 2.4, M(PAL.red), -2.3, 2.35, 0);
    box(g, 2.9, 0.22, 2.8, M(PAL.iron), -2.3, 3.6, 0);
    for (const z of [-1.21, 1.21]) {
      box(g, 0.9, 0.8, 0.04, M(PAL.glass), -2.1, 2.8, z);
      box(g, 2.4, 0.12, 0.05, M(PAL.brass), -2.3, 1.85, z);
    }
    box(g, 0.04, 0.8, 1.6, M(PAL.glass), -1.08, 2.8, 0);
    // cowcatcher: a wedge of iron bars
    const cc = cone(g, 1.05, 1.0, 3, M(PAL.iron), 3.85, 0.65, 0, 0, 0, -Math.PI / 2); cc.scale.set(1, 1, 1.2);
    for (const z of [-0.7, 0, 0.7]) box(g, 0.08, 0.9, 0.08, M(PAL.brass), 4.2, 0.6, z, 0, 0, 0.5);
    // headlamp and its beam (the signature)
    cyl(g, 0.32, 0.36, 0.5, 10, M(PAL.brass), 3.55, 3.15, 0, 0, 0, Math.PI / 2);
    cyl(g, 0.25, 0.25, 0.06, 10, glow(0xfff2b0), 3.82, 3.15, 0, 0, 0, Math.PI / 2);
    const beamMat = new T.MeshBasicMaterial({ color: 0xffe8a0, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
    const beam = new T.Mesh(new T.CylinderGeometry(0.28, 2.4, 12, 14, 1, true), beamMat);
    beam.rotation.z = -Math.PI / 2 - 0.06; beam.position.set(3.85 + 6, 2.8, 0); g.add(beam); parts.beam = beam;
    // armour plates riveted on the boiler sides
    for (const z of [-1.02, 1.02]) for (const x of [0, 1.4]) {
      box(g, 1.1, 0.9, 0.1, M(PAL.redDark), x, 1.7, z);
      for (const dx of [-0.42, 0.42]) for (const dy of [-0.32, 0.32]) box(g, 0.08, 0.08, 0.06, M(PAL.brass), x + dx, 1.7 + dy, z * 1.05);
    }
    parts.chimney = new T.Vector3(2.9, 4.5, 0);
    g.userData = parts; return g;
  }

  function flatcar(g, parts) {
    box(g, 6.6, 0.45, 2.1, M(PAL.iron), 0, 0.88, 0);
    for (const bx of [-2.2, 2.2]) {
      box(g, 1.9, 0.35, 2.3, M(PAL.ironLight), bx, 0.55, 0);
      for (const dx of [-0.55, 0.55]) for (const z of [-1.15, 1.15]) {
        const w = wheel(g, 0.44, 0.22, M(PAL.iron), bx + dx, 0.45, z); parts.wheels.push(w);
        wheel(g, 0.16, 0.26, M(PAL.brass), bx + dx, 0.45, z, 6);
      }
    }
    box(g, 6.4, 0.25, 2.4, M(PAL.wood), 0, 1.22, 0);
    for (const z of [-1.17, 1.17]) {
      box(g, 6.4, 0.5, 0.14, M(PAL.red), 0, 1.58, z);
      box(g, 6.45, 0.1, 0.2, M(PAL.brass), 0, 1.86, z);
      for (const x of [-2.6, -0.9, 0.9, 2.6]) box(g, 0.08, 0.08, 0.06, M(PAL.brass), x, 1.62, z * 1.06);
    }
    for (const x of [-3.2, 3.2]) box(g, 0.12, 0.5, 2.4, M(PAL.red), x, 1.58, 0);
    // sandbags and ammo crates in the corners
    for (const [x, z] of [[-2.5, -0.6], [-2.5, 0.6], [2.5, -0.6]]) dodeca(g, 0.42, M(PAL.sandbag), x, 1.55, z, 1, 0.5, 0.75);
    box(g, 0.7, 0.45, 0.55, M(PAL.wood), 2.5, 1.58, 0.6);
    box(g, 0.72, 0.06, 0.57, M(PAL.iron), 2.5, 1.82, 0.6);
    cyl(g, 1.05, 1.2, 0.45, 10, M(PAL.iron), 0, 1.55, 0);
    torus(g, 1.1, 0.06, M(PAL.brass), 0, 1.8, 0, Math.PI / 2, 0);
  }

  function wagon(type) {
    const g = new T.Group(); const parts = { wheels: [], type };
    flatcar(g, parts);
    const yaw = new T.Group(); yaw.position.set(0, 1.85, 0); yaw.scale.setScalar(1.3); g.add(yaw); parts.yaw = yaw;
    const pitch = new T.Group(); pitch.position.set(0, 0.55, 0); yaw.add(pitch); parts.pitch = pitch;
    parts.muzzle = new T.Vector3(2.2, 0, 0); // in pitch space
    if (type === 'gatling') {
      box(yaw, 1.3, 0.8, 1.2, M(PAL.redDark), -0.1, 0.45, 0);
      box(yaw, 0.18, 1.2, 1.7, M(PAL.brass), 0.55, 0.55, 0); // shield plate
      box(yaw, 0.6, 0.5, 0.5, M(PAL.iron), -0.7, 0.4, 0.55);  // ammo drum
      const spin = new T.Group(); spin.position.set(0.7, 0, 0); pitch.add(spin); parts.spin = spin;
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; tubeX(spin, 0.065, 1.9, 6, M(PAL.iron), 0.95, Math.cos(a) * 0.2, Math.sin(a) * 0.2); }
      torus(spin, 0.24, 0.05, M(PAL.brass), 1.7, 0, 0, 0, Math.PI / 2);
      torus(spin, 0.24, 0.05, M(PAL.brass), 0.4, 0, 0, 0, Math.PI / 2);
      parts.muzzle.set(2.6, 0, 0);
    } else if (type === 'flak') {
      cyl(yaw, 0.85, 0.95, 0.75, 8, M(PAL.redDark), 0, 0.4, 0);
      box(yaw, 1.2, 0.9, 0.12, M(PAL.brass), 0.1, 0.65, 0.85);
      box(yaw, 1.2, 0.9, 0.12, M(PAL.brass), 0.1, 0.65, -0.85);
      for (const z of [-0.3, 0.3]) { tubeX(pitch, 0.11, 2.6, 8, M(PAL.iron), 1.2, 0.1, z); tubeX(pitch, 0.17, 0.35, 8, M(PAL.ironLight), 2.45, 0.1, z); }
      box(pitch, 0.6, 0.5, 0.9, M(PAL.iron), 0, 0.1, 0);
      parts.muzzle.set(2.7, 0.1, 0); parts.flak = true;
    } else if (type === 'cannon') {
      cyl(yaw, 1.05, 1.15, 0.95, 8, M(PAL.red), 0, 0.45, 0);
      cyl(yaw, 0.9, 1.05, 0.25, 8, M(PAL.iron), 0, 1.02, 0);
      box(yaw, 0.5, 0.75, 1.2, M(PAL.iron), 1.0, 0.5, 0); // mantlet
      for (const z of [-0.95, 0.95]) for (const x of [-0.5, 0.5]) box(yaw, 0.1, 0.1, 0.05, M(PAL.brass), x, 0.55, z * 1.08);
      tubeX(pitch, 0.2, 3.2, 10, M(PAL.iron), 1.9, 0, 0);
      box(pitch, 0.45, 0.38, 0.38, M(PAL.ironLight), 3.55, 0, 0);
      torus(pitch, 0.23, 0.06, M(PAL.brass), 1.0, 0, 0, 0, Math.PI / 2);
      parts.muzzle.set(3.8, 0, 0);
    } else if (type === 'tesla') {
      cyl(yaw, 0.7, 0.9, 0.5, 8, M(PAL.iron), 0, 0.25, 0);
      cyl(yaw, 0.14, 0.18, 2.4, 8, M(PAL.copper), 0, 1.6, 0);
      for (const [y, r] of [[0.9, 0.62], [1.45, 0.5], [2.0, 0.38]]) torus(yaw, r, 0.12, M(PAL.copper), 0, y, 0, Math.PI / 2, 0);
      const orb = ico(yaw, 0.48, glow(0x8ef3ff), 0, 3.0, 0); parts.orb = orb;
      const ring = new T.Group(); ring.position.set(0, 3.0, 0); yaw.add(ring); parts.spin = ring;
      torus(ring, 0.75, 0.04, glow(0x5ad8ff), 0, 0, 0, 0.5, 0);
      for (const z of [-0.6, 0.6]) box(yaw, 0.3, 0.9, 0.12, M(PAL.brass), 0, 0.6, z);
      parts.muzzle.set(0, 2.45, 0); parts.tesla = true;
    }
    g.userData = parts; return g;
  }

  // ---------- The raiders ----------
  function rider(p, x, y, lean = 0.35) {
    const r = new T.Group(); r.position.set(x, y, 0); r.rotation.z = -lean; p.add(r);
    box(r, 0.35, 0.65, 0.45, M(PAL.leather), 0, 0.33, 0);
    box(r, 0.45, 0.16, 0.5, M(PAL.raiderDark), -0.05, 0.05, 0);
    ico(r, 0.19, M(PAL.skin), 0.05, 0.8, 0);
    cyl(r, 0.22, 0.24, 0.2, 8, M(PAL.stripe), 0.02, 0.92, 0); // yellow helmet
    box(r, 0.08, 0.06, 0.32, M(PAL.black), 0.2, 0.82, 0);     // goggles
    box(r, 0.4, 0.1, 0.1, M(PAL.rust), 0.2, 0.5, 0.25, 0, 0, -0.6); // arm and scarf
    box(r, 0.4, 0.1, 0.1, M(PAL.rust), 0.2, 0.5, -0.25, 0, 0, -0.6);
    return r;
  }
  function bike() {
    const g = new T.Group(); const parts = { wheels: [] };
    for (const x of [-0.75, 0.75]) { parts.wheels.push(wheel(g, 0.38, 0.16, M(PAL.black), x, 0.38, 0, 10)); wheel(g, 0.14, 0.2, M(PAL.ironLight), x, 0.38, 0, 6); }
    box(g, 1.3, 0.25, 0.22, M(PAL.raiderDark), 0, 0.72, 0, 0, 0, 0.12);
    box(g, 0.6, 0.32, 0.4, M(PAL.rust), 0.2, 0.92, 0);
    box(g, 0.6, 0.08, 0.42, M(PAL.stripe), 0.2, 1.1, 0);
    box(g, 0.08, 0.5, 0.08, M(PAL.iron), 0.7, 0.9, 0, 0, 0, -0.3);
    box(g, 0.08, 0.08, 0.7, M(PAL.iron), 0.78, 1.15, 0);
    tubeX(g, 0.06, 0.5, 6, M(PAL.ironLight), -0.55, 0.55, 0.18); // exhaust
    rider(g, -0.1, 1.0);
    box(g, 0.55, 0.08, 0.08, M(PAL.iron), 0.15, 1.45, 0.3); // gun
    g.userData = parts; return g;
  }
  function buggy() {
    const g = new T.Group(); const parts = { wheels: [] };
    box(g, 2.7, 0.45, 1.5, M(PAL.raider), 0, 0.75, 0);
    box(g, 0.9, 0.3, 1.5, M(PAL.rust), 1.15, 0.95, 0, 0, 0, -0.25); // sloped nose
    for (const x of [-0.95, 0.95]) for (const z of [-0.95, 0.95]) { parts.wheels.push(wheel(g, 0.52, 0.42, M(PAL.black), x, 0.52, z, 10)); wheel(g, 0.2, 0.46, M(PAL.rust), x, 0.52, z, 6); }
    for (const [x, z] of [[0.35, -0.65], [0.35, 0.65], [-0.75, -0.65], [-0.75, 0.65]]) box(g, 0.08, 1.0, 0.08, M(PAL.iron), x, 1.45, z);
    box(g, 1.2, 0.08, 0.08, M(PAL.iron), -0.2, 1.95, -0.65); box(g, 1.2, 0.08, 0.08, M(PAL.iron), -0.2, 1.95, 0.65);
    box(g, 0.08, 0.08, 1.38, M(PAL.iron), 0.35, 1.95, 0); box(g, 0.08, 0.08, 1.38, M(PAL.iron), -0.75, 1.95, 0);
    rider(g, -0.2, 1.0, 0.1);
    // rear-mounted gun
    box(g, 0.4, 0.35, 0.4, M(PAL.iron), -1.0, 1.25, 0);
    tubeX(g, 0.07, 0.9, 6, M(PAL.iron), -0.5, 1.4, 0);
    for (const z of [-0.77, 0.77]) chevron(g, 1.0, 0.85, z, Math.sign(z));
    box(g, 0.15, 0.4, 1.6, M(PAL.stripe), 1.45, 0.65, 0); // bumper
    g.userData = parts; return g;
  }
  function drone() {
    const g = new T.Group(); const parts = { rotors: [] };
    const body = add(g, G('oct', () => new T.OctahedronGeometry(0.6, 0)), M(PAL.raider), 0, 0, 0); body.scale.set(1.3, 0.55, 1);
    box(g, 0.5, 0.18, 0.5, M(PAL.raiderDark), 0, 0.28, 0);
    box(g, 0.14, 0.12, 0.2, glow(0xff3b2f), 0.72, -0.02, 0); // red eye
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2; const ax = Math.cos(a) * 0.95, az = Math.sin(a) * 0.95;
      box(g, 1.2, 0.08, 0.12, M(i % 2 ? PAL.stripe : PAL.raiderDark), ax / 2, 0.05, az / 2, 0, -a, 0);
      cyl(g, 0.12, 0.14, 0.25, 6, M(PAL.iron), ax, 0.15, az);
      const rotor = new T.Group(); rotor.position.set(ax, 0.3, az); g.add(rotor);
      box(rotor, 0.95, 0.03, 0.12, M(PAL.black), 0, 0, 0); box(rotor, 0.12, 0.03, 0.95, M(PAL.black), 0, 0, 0);
      parts.rotors.push(rotor);
    }
    tubeX(g, 0.06, 0.6, 6, M(PAL.iron), 0.3, -0.38, 0);
    box(g, 0.3, 0.2, 0.25, M(PAL.iron), 0, -0.32, 0);
    g.userData = parts; return g;
  }
  function tank() {
    const g = new T.Group(); const parts = { wheels: [] };
    box(g, 4.0, 1.0, 2.4, M(PAL.raider), 0, 1.15, 0);
    box(g, 1.0, 0.7, 2.4, M(PAL.raider), 2.2, 0.95, 0, 0, 0, -0.55);
    for (const z of [-1.4, 1.4]) {
      box(g, 4.6, 0.85, 0.6, M(PAL.black), 0, 0.55, z);
      for (const x of [-1.6, -0.55, 0.55, 1.6]) parts.wheels.push(wheel(g, 0.36, 0.64, M(PAL.raiderDark), x, 0.5, z, 8));
      box(g, 4.7, 0.12, 0.7, M(PAL.rust), 0, 1.02, z);
    }
    for (const z of [-1.21, 1.21]) stripes(g, 1.8, 0.35, -0.9, 1.3, z, 1, 6);
    const tur = new T.Group(); tur.position.set(-0.2, 1.95, 0); g.add(tur); parts.turret = tur;
    cyl(tur, 0.95, 1.15, 0.7, 6, M(PAL.raiderDark), 0, 0, 0);
    box(tur, 0.6, 0.35, 0.6, M(PAL.rust), -0.5, 0.45, 0.3);
    tubeX(tur, 0.17, 3.0, 8, M(PAL.iron), 2.1, 0.1, 0);
    box(tur, 0.4, 0.32, 0.32, M(PAL.iron), 3.6, 0.1, 0);
    dodeca(g, 0.4, M(PAL.rust), -1.6, 1.8, 0.7, 1, 0.6, 1); // scrap pile
    g.userData = parts; return g;
  }
  function warRig() {
    const g = new T.Group(); const parts = { wheels: [], guns: [] };
    // cab
    box(g, 3.2, 2.6, 2.9, M(PAL.rust), 4.6, 2.3, 0);
    box(g, 1.0, 1.0, 2.6, M(PAL.glass), 5.55, 3.0, 0);
    box(g, 0.3, 1.6, 2.7, M(PAL.brass), 6.3, 1.6, 0); // grille
    for (const z of [-1.0, -0.33, 0.33, 1.0]) cone(g, 0.22, 0.9, 5, M(PAL.ironLight), 6.8, 1.1, z, 0, 0, -Math.PI / 2); // ram spikes
    box(g, 0.5, 0.6, 3.4, M(PAL.stripe), 6.4, 0.75, 0);
    for (const z of [-1.5, 1.5]) cyl(g, 0.16, 0.16, 2.6, 8, M(PAL.iron), 3.3, 4.1, z * 0.8);
    // trailer
    box(g, 10, 2.2, 3.2, M(PAL.raider), -2.6, 2.2, 0);
    box(g, 10.2, 0.35, 3.4, M(PAL.raiderDark), -2.6, 1.05, 0);
    for (const z of [-1.62, 1.62]) {
      for (const x of [-6.5, -4.3, -2.1, 0.1]) box(g, 1.9, 1.6, 0.12, M(PAL.raiderDark), x, 2.3, z);
      stripes(g, 3, 0.35, -4.5, 3.05, z, 1, 8);
    }
    for (const x of [-6.2, -5.0, -1.0, 3.3, 5.3]) for (const z of [-1.45, 1.45]) parts.wheels.push(wheel(g, 0.85, 0.5, M(PAL.black), x, 0.85, z, 10));
    // two cannon turrets on the trailer
    for (const x of [-5.4, -0.6]) {
      const tur = new T.Group(); tur.position.set(x, 3.5, 0); g.add(tur); parts.guns.push(tur);
      cyl(tur, 0.9, 1.1, 0.7, 6, M(PAL.rust), 0, 0, 0);
      tubeX(tur, 0.2, 2.6, 8, M(PAL.iron), 1.6, 0.15, -0.25); tubeX(tur, 0.2, 2.6, 8, M(PAL.iron), 1.6, 0.15, 0.25);
    }
    // a flag
    cyl(g, 0.05, 0.05, 2.6, 5, M(PAL.iron), -7.3, 4.4, 0);
    box(g, 1.1, 0.7, 0.03, M(0xb0201a), -6.7, 5.3, 0);
    g.userData = parts; return g;
  }

  // ---------- The world ----------
  function signTexture(text) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#3b2416'; x.fillRect(0, 0, 512, 128);
    x.strokeStyle = '#d9a441'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 112);
    x.fillStyle = '#f1e4c8'; x.font = 'bold 58px "Trebuchet MS", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text.toUpperCase(), 256, 68);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function station(name) {
    const g = new T.Group();
    box(g, 44, 0.9, 5, M(0xcdb48a), 0, 0.45, -4.6);
    box(g, 44, 0.12, 0.3, M(PAL.stripe), 0, 0.92, -2.25);
    const house = new T.Group(); house.position.set(-4, 0, -11); g.add(house);
    box(house, 11, 4, 6, M(PAL.cream), 0, 2, 0);
    const roof = cyl(house, 3.9, 3.9, 12, 3, M(PAL.roof), 0, 4.9, 0, 0, 0, Math.PI / 2); roof.scale.set(1, 1, 0.9);
    for (const x of [-3.5, 0, 3.5]) { box(house, 1.3, 1.5, 0.1, M(PAL.glass), x, 2.4, 3.02); box(house, 1.5, 0.15, 0.2, M(PAL.wood), x, 3.25, 3.05); }
    box(house, 1.3, 2.4, 0.1, M(PAL.wood), 5.2, 1.2, 3.02);
    cyl(house, 0.3, 0.3, 2, 6, M(PAL.iron), 3.2, 6.3, 0);
    // sign on two posts
    for (const x of [-3, 3]) cyl(g, 0.12, 0.12, 3.8, 6, M(PAL.wood), x, 2.4, -6.6);
    const sign = new T.Mesh(new T.PlaneGeometry(7, 1.75), new T.MeshBasicMaterial({ map: signTexture(name) }));
    sign.position.set(0, 3.9, -6.5); g.add(sign);
    // water tower
    const wt = new T.Group(); wt.position.set(13, 0, -8); g.add(wt);
    for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) box(wt, 0.25, 6, 0.25, M(PAL.wood), x, 3, z);
    cyl(wt, 2.0, 2.0, 2.8, 10, M(PAL.wood), 0, 7.3, 0);
    for (const y of [6.3, 8.2]) torus(wt, 2.02, 0.07, M(PAL.iron), 0, y, 0, Math.PI / 2, 0);
    cone(wt, 2.3, 1.3, 10, M(PAL.roof), 0, 9.35, 0);
    for (const x of [-16, -8, 8, 18]) { cyl(g, 0.1, 0.12, 3.6, 6, M(PAL.iron), x, 2.7, -3.2); box(g, 0.5, 0.4, 0.5, glow(0xffd98a), x, 4.6, -3.2); }
    return g;
  }
  function mesa(rng) {
    const g = new T.Group();
    const r = 6 + rng() * 10, h = 7 + rng() * 14;
    const seg = 6 + Math.floor(rng() * 3);
    cyl(g, r * 0.95, r * 1.2, h * 0.55, seg, M(PAL.mesaDark), 0, h * 0.275, 0, 0, rng() * 3, 0);
    cyl(g, r * 0.8, r * 0.95, h * 0.3, seg, M(PAL.mesa), 0, h * 0.7, 0, 0, rng() * 3, 0);
    cyl(g, r * 0.72, r * 0.8, h * 0.18, seg, M(PAL.mesaLight), 0, h * 0.94, 0, 0, rng() * 3, 0);
    g.children.forEach((m) => { m.castShadow = false; });
    return g;
  }
  function cactus(rng) {
    const g = new T.Group(); const h = 1.6 + rng() * 1.8;
    cyl(g, 0.22, 0.26, h, 7, M(PAL.cactus), 0, h / 2, 0);
    const arm = (s) => { const y = h * (0.4 + rng() * 0.3); box(g, 0.6, 0.3, 0.3, M(PAL.cactus), s * 0.4, y, 0); cyl(g, 0.16, 0.16, 0.8, 6, M(PAL.cactus), s * 0.65, y + 0.4, 0); };
    arm(1); if (rng() < 0.7) arm(-1);
    return g;
  }
  function rock(rng) {
    const g = new T.Group();
    dodeca(g, 0.6 + rng() * 1.2, M(rng() < 0.5 ? PAL.rock : PAL.mesaDark), 0, 0.3, 0, 1, 0.6 + rng() * 0.4, 1);
    return g;
  }
  function dune(rng) { // a low drift of paler or darker sand
    const g = new T.Group();
    const m = dodeca(g, 2 + rng() * 4, M(rng() < 0.5 ? 0xf3dcae : 0xdcb987), 0, 0, 0, 1.6, 0.08, 1);
    m.castShadow = false; return g;
  }
  function scrub(rng) { // a dry desert bush
    const g = new T.Group();
    for (let i = 0; i < 4; i++) { const m = add(g, G('scrub', () => new T.TetrahedronGeometry(0.45, 0)), M(i % 2 ? 0x9a8a4a : 0x7d7a3c), (rng() - 0.5) * 0.7, 0.25, (rng() - 0.5) * 0.7); m.rotation.set(rng() * 3, rng() * 3, 0); }
    return g;
  }
  function pole() {
    const g = new T.Group();
    cyl(g, 0.1, 0.13, 6, 6, M(PAL.wood), 0, 3, 0);
    box(g, 0.12, 0.12, 1.6, M(PAL.wood), 0, 5.6, 0);
    for (const z of [-0.6, 0.6]) cyl(g, 0.07, 0.07, 0.2, 6, M(PAL.teal), 0, 5.75, z);
    return g;
  }
  function plane() { // the airstrike's bomber
    const g = new T.Group();
    tubeX(g, 0.45, 4.5, 8, M(PAL.ironLight), 0, 0, 0);
    cone(g, 0.45, 0.9, 8, M(PAL.brass), 2.7, 0, 0, 0, 0, -Math.PI / 2);
    box(g, 1.3, 0.12, 7, M(PAL.red), 0.3, 0, 0);
    box(g, 0.9, 0.1, 2.4, M(PAL.red), -2.0, 0.1, 0);
    box(g, 0.8, 1.0, 0.1, M(PAL.red), -2.0, 0.5, 0);
    for (const z of [-1.8, 1.8]) { cyl(g, 0.3, 0.3, 0.9, 8, M(PAL.iron), 0.9, -0.1, z, 0, 0, Math.PI / 2); box(g, 0.05, 1.2, 0.15, M(PAL.black), 1.38, -0.1, z); }
    return g;
  }
  function shell() { const g = new T.Group(); tubeX(g, 0.16, 0.6, 6, M(PAL.brass), 0, 0, 0); cone(g, 0.16, 0.3, 6, M(PAL.iron), 0.45, 0, 0, 0, 0, -Math.PI / 2); return g; }
  function bomb() { const g = new T.Group(); cyl(g, 0.3, 0.3, 1.0, 8, M(PAL.iron), 0, 0, 0); cone(g, 0.3, 0.5, 8, M(PAL.iron), 0, -0.75, 0, Math.PI); box(g, 0.05, 0.4, 0.7, M(PAL.stripe), 0, 0.6, 0); box(g, 0.7, 0.4, 0.05, M(PAL.stripe), 0, 0.6, 0); return g; }

  window.MODELS = { PAL, M, glow, engine, wagon, bike, buggy, drone, tank, warRig, station, mesa, cactus, rock, dune, scrub, pole, plane, shell, bomb };
})();
