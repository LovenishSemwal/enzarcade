// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// The five looks (stadium, street, beach, snow, space), the newer obstacles, and the builder that
// turns a hole's data into a scene. Uses the shared models in models.js.
'use strict';
(function () {
  const T = THREE, MOD = window.MODELS, M = MOD.M;
  function add(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; p.add(m); return m;
  }
  const box = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const cyl = (p, rt, rb, h, seg, mat, x, y, z, rx, ry, rz) => add(p, new T.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
  const ico = (p, r, mat, x, y, z, d = 0) => add(p, new T.IcosahedronGeometry(r, d), mat, x, y, z);
  const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: T.DoubleSide });
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  const THEMES = {
    stadium: { sky: ['#0e2250', '#3f6fb5', '#f2b87a'], fog: 0x587fb8, ground: 0x2f7a33, hemi: [0xe8f2ff, 0x3d6b3a, 1.5], sun: [0xfff1d6, 2.1], music: 'play', pitch: ['#48ab42', '#3f9b3a'], line: 'rgba(255,255,255,0.82)', grass: [0x5fc24a, 0x3f9b3a, 0x8fdc6a] },
    street: { sky: ['#2b2350', '#d9606a', '#ffc27a'], fog: 0xb86f78, ground: 0x4a4650, hemi: [0xffe3d0, 0x4a3a55, 1.45], sun: [0xffc08a, 2.2], music: 'street', pitch: ['#5d6270', '#555a68'], line: 'rgba(255,214,90,0.9)', grass: [0x9aa0b0, 0x787e8e, 0xc5cad6] },
    beach: { sky: ['#2f8fe0', '#8fd6f5', '#fff0c8'], fog: 0xbfe4ee, ground: 0xe8cf96, hemi: [0xffffff, 0xcfae70, 1.5], sun: [0xfff0cc, 2.2], music: 'beach', pitch: ['#59b86a', '#4eab5f'], line: 'rgba(255,255,255,0.9)', grass: [0xf0d79e, 0x59b86a, 0xffe9bc] },
    snow: { sky: ['#31507f', '#8fb4dc', '#e8f2fb'], fog: 0xc9dcec, ground: 0xe9f2fa, hemi: [0xf2f8ff, 0x8aa5c4, 1.55], sun: [0xe8f2ff, 1.8], music: 'snow', pitch: ['#4f9d7a', '#468f6f'], line: 'rgba(240,250,255,0.95)', grass: [0xffffff, 0xdcecfa, 0xbfd8ee] },
    space: { sky: ['#02030c', '#0b0f2e', '#2a1552'], fog: 0x0b0f2e, ground: 0x151433, hemi: [0xbfc8ff, 0x2a1a55, 1.55], sun: [0xcfd6ff, 1.9], music: 'space', pitch: ['#22306a', '#1d2a5e'], line: 'rgba(96,235,255,0.95)', grass: [0x60ebff, 0xb48cff, 0xffffff] },
  };
  const themeOf = i => (i < 12 ? 'stadium' : i < 24 ? 'street' : i < 30 ? 'beach' : i < 36 ? 'snow' : 'space');

  function sky(theme) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512), s = THEMES[theme].sky;
    g.addColorStop(0, s[0]); g.addColorStop(0.55, s[1]); g.addColorStop(1, s[2]); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    if (theme === 'space') { let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) { x.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; x.fillRect(r() * 512, r() * 512, r() < 0.06 ? 2 : 1, r() < 0.06 ? 2 : 1); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }

  function pitch(w, len, theme) {
    const g = new T.Group(), px = 40, th = THEMES[theme];
    const tex = canvasTex(Math.round(w * px), Math.round(len * px), (x, cw, ch) => {
      const bands = Math.max(6, Math.round(len / 2.6));
      for (let i = 0; i < bands; i++) { x.fillStyle = th.pitch[i % 2]; x.fillRect(0, Math.floor(i * ch / bands), cw, Math.ceil(ch / bands)); }
      let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < cw * ch / 90; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,10,20,0.09)'; x.fillRect(r() * cw, r() * ch, 2, theme === 'street' || theme === 'space' ? 2 : 5); }
      if (theme === 'space') { x.strokeStyle = 'rgba(96,235,255,0.14)'; x.lineWidth = 2; for (let k = px * 2; k < cw; k += px * 2) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k, ch); x.stroke(); } for (let k = px * 2; k < ch; k += px * 2) { x.beginPath(); x.moveTo(0, k); x.lineTo(cw, k); x.stroke(); } }
      x.strokeStyle = th.line; x.lineWidth = 5; x.strokeRect(12, 12, cw - 24, ch - 24);
      x.beginPath(); x.moveTo(12, ch / 2); x.lineTo(cw - 12, ch / 2); x.stroke();
      x.beginPath(); x.arc(cw / 2, ch / 2, 2.6 * px, 0, 7); x.stroke();
    });
    const top = add(g, new T.PlaneGeometry(w, len), new T.MeshLambertMaterial({ map: tex }), 0, 0, 0, -Math.PI / 2); top.castShadow = false;
    return g;
  }

  // ---------- Newer obstacles ----------
  function recolour(model, map) { model.traverse(o => { if (o.isMesh && o.material.color) { const hex = o.material.color.getHex(); if (map[hex] !== undefined) o.material = M(map[hex]); } }); return model; }
  const KITS = {
    keeper: {},
    smart: { 0x2fd06a: 0xff8a1f, 0x14873f: 0xc25a00 },
    boss: { 0x2fd06a: 0x7a2fd0, 0x14873f: 0xffc21a, 0x1d2b52: 0x17102e, 0xffc21a: 0xff3b3b },
    chaser: { 0x2fd06a: 0xe63946, 0x14873f: 0x9a1b26, 0xffc21a: 0xf0b48a },
    jumper: { 0x2fd06a: 0x2a7be0, 0x14873f: 0x14468a, 0xffc21a: 0xf0b48a },
  };
  function player(kind) {
    const p = recolour(MOD.keeper(), KITS[kind] || {});
    if (kind === 'boss') { p.scale.set(1.35, 1.25, 1.2); const crown = new T.Group(); crown.position.y = 2.36; p.userData.body.add(crown); cyl(crown, 0.2, 0.2, 0.1, 8, M(0xffd23a), 0, 0, 0); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; add(crown, new T.ConeGeometry(0.06, 0.2, 5), M(0xffd23a), Math.cos(a) * 0.16, 0.13, Math.sin(a) * 0.16); } }
    if (kind === 'chaser' || kind === 'jumper') p.scale.set(0.68, 0.92, 0.85);
    return p;
  }
  function tallFence(w, d, theme) {
    const g = new T.Group(), n = Math.max(2, Math.round(w / 1.4)), post = M(theme === 'space' ? 0x9aa6ff : 0xd7dde8);
    for (let i = 0; i <= n; i++) cyl(g, 0.09, 0.09, 3.2, 8, post, -w / 2 + (w / n) * i, 1.6, 0);
    const tex = canvasTex(256, 128, (x, cw, ch) => {
      x.clearRect(0, 0, cw, ch); x.strokeStyle = theme === 'space' ? 'rgba(120,235,255,0.95)' : 'rgba(236,240,250,0.95)'; x.lineWidth = 3;
      for (let k = -ch; k < cw + ch; k += 22) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + ch, ch); x.stroke(); x.beginPath(); x.moveTo(k + ch, 0); x.lineTo(k, ch); x.stroke(); }
    });
    tex.wrapS = T.RepeatWrapping; tex.repeat.x = Math.max(1, w / 3);
    const net = add(g, new T.PlaneGeometry(w, 2.1), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false }), 0, 1.95, 0); net.castShadow = false;
    box(g, w + 0.1, 0.9, d, M(theme === 'space' ? 0x2b2f6e : 0x243252), 0, 0.45, 0);
    box(g, w + 0.14, 0.12, d + 0.06, M(0xffb224), 0, 0.96, 0);
    box(g, w + 0.1, 0.12, 0.14, post, 0, 3.1, 0);
    return g;
  }
  function car(colour) {
    const g = new T.Group();
    box(g, 2.7, 0.55, 1.4, M(colour), 0, 0.58, 0);
    box(g, 1.45, 0.55, 1.3, M(colour), -0.2, 1.1, 0);
    box(g, 1.3, 0.38, 1.34, M(0x1c2a3a), -0.2, 1.14, 0);
    box(g, 1.5, 0.1, 1.36, M(colour), -0.2, 1.42, 0);
    for (const x of [-0.9, 0.9]) for (const z of [-0.7, 0.7]) { cyl(g, 0.34, 0.34, 0.26, 12, M(0x14151a), x, 0.34, z, Math.PI / 2); cyl(g, 0.14, 0.14, 0.28, 8, M(0xd7dde8), x, 0.34, z, Math.PI / 2); }
    for (const z of [-0.45, 0.45]) { box(g, 0.08, 0.18, 0.28, glow(0xfff3b0), 1.37, 0.62, z); box(g, 0.08, 0.16, 0.26, glow(0xff3b30), -1.37, 0.62, z); }
    box(g, 0.14, 0.18, 1.46, M(0x2b2f3a), 1.36, 0.36, 0); box(g, 0.14, 0.18, 1.46, M(0x2b2f3a), -1.36, 0.36, 0);
    return g;
  }
  function bumper(r, theme) {
    const g = new T.Group();
    if (theme === 'space') { const rock = ico(g, r * 1.05, M(0x7d6f9e), 0, r * 0.65, 0); rock.scale.y = 0.85; for (let i = 0; i < 4; i++) ico(g, r * 0.28, M(0x5a4f78), Math.cos(i * 1.7) * r * 0.75, r * (0.45 + (i % 2) * 0.5), Math.sin(i * 1.7) * r * 0.75); }
    else if (theme === 'beach') { const cols = [0xff4a4a, 0xffffff, 0x2a9dd6, 0xffd23a]; for (let i = 0; i < 8; i++) add(g, new T.SphereGeometry(r, 6, 10, i * Math.PI / 4, Math.PI / 4), M(cols[i % 4]), 0, r, 0); }
    else { cyl(g, r, r * 1.05, 0.6, 20, M(0xe63946), 0, 0.3, 0); cyl(g, r * 0.84, r * 0.84, 0.16, 20, M(0xffffff), 0, 0.68, 0); cyl(g, r * 0.5, r * 0.5, 0.2, 16, M(0xffb224), 0, 0.76, 0); }
    const halo = add(g, new T.RingGeometry(r * 1.08, r * 1.28, 28), glow(theme === 'space' ? 0xb48cff : 0xffe36a, 0.55), 0, 0.03, 0, -Math.PI / 2); halo.castShadow = false;
    g.userData.halo = halo; return g;
  }
  function ramp(w, d) { // a wedge that rises toward the goal, with chevrons
    const g = new T.Group(), s = new T.Shape();
    s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(d / 2, 0.55); s.closePath();
    const geo = new T.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
    add(g, geo, M(0xc8892f), -w / 2, 0, 0, 0, Math.PI / 2);
    const slope = Math.atan2(0.55, d);
    const tex = canvasTex(128, 128, (x) => { x.fillStyle = '#2b2f3a'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#ffd23a'; x.lineWidth = 16; for (const y of [30, 74, 118]) { x.beginPath(); x.moveTo(14, y); x.lineTo(64, y - 26); x.lineTo(114, y); x.stroke(); } });
    const top = add(g, new T.PlaneGeometry(w * 0.94, Math.hypot(d, 0.55) * 0.94), new T.MeshLambertMaterial({ map: tex }), 0, 0.29, 0, -Math.PI / 2 + slope); top.castShadow = false;
    return g;
  }
  function patch(r, color, y, rnd, opacity = 1) {
    const s = new T.Shape(), n = 22, first = [r, 0];
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = i === 0 || i === n ? r : r * (0.93 + rnd() * 0.13); i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(...first); }
    const m = new T.Mesh(new T.ShapeGeometry(s), opacity < 1 ? new T.MeshLambertMaterial({ color, transparent: true, opacity, depthWrite: false }) : M(color));
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; return m;
  }
  function ice(r, rnd) {
    const g = new T.Group();
    g.add(patch(r * 1.04, 0xdff4ff, 0.014, rnd, 0.9), patch(r * 0.93, 0x9fd8f5, 0.02, rnd, 0.85));
    for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = rnd() * r * 0.75; const streak = add(g, new T.PlaneGeometry(0.4 + rnd() * 1.4, 0.07), glow(0xffffff, 0.75), Math.cos(a) * d, 0.03, Math.sin(a) * d, -Math.PI / 2, 0, 0.6); streak.castShadow = false; }
    return g;
  }
  function hazard(r, theme, rnd) { // the slow patch: mud, sand, snow or space goo
    if (theme === 'stadium' || theme === 'street') return MOD.mud(r, rnd);
    const cols = { beach: [0xd9b26a, 0xf3dda6, 0xcc9f55], snow: [0xcfe2f2, 0xffffff, 0xdcecf8], space: [0x5a2f9e, 0x7a45c8, 0xb98cff] }[theme];
    const g = new T.Group(); g.add(patch(r * 1.04, cols[0], 0.016, rnd), patch(r * 0.9, cols[1], 0.022, rnd));
    for (let i = 0; i < 12; i++) { const a = rnd() * 6.28, d = rnd() * r * 0.75; const lump = ico(g, 0.14 + rnd() * 0.26, M(cols[2]), Math.cos(a) * d, 0.04, Math.sin(a) * d); lump.scale.y = 0.35; }
    return g;
  }
  function portal(color) {
    const g = new T.Group();
    const disc = add(g, new T.CircleGeometry(0.85, 36), glow(color, 0.45), 0, 0.03, 0, -Math.PI / 2); disc.castShadow = false;
    const spin = new T.Group(); g.add(spin);
    for (const [r, y] of [[0.95, 0.12], [0.68, 0.32], [0.44, 0.5]]) { const t = add(spin, new T.TorusGeometry(r, 0.07, 8, 36, Math.PI * 1.65), glow(color), 0, y, 0, Math.PI / 2, 0, r * 5); t.castShadow = false; }
    const beam = add(g, new T.CylinderGeometry(0.8, 0.95, 2.2, 24, 1, true), glow(color, 0.16), 0, 1.1, 0); beam.castShadow = false;
    g.userData.spin = spin; return g;
  }

  // ---------- Scenery round the pitch ----------
  function building(rnd) {
    const g = new T.Group(), w = 3 + rnd() * 2.5, h = 4 + rnd() * 7, d = 3 + rnd() * 2;
    const cols = ['#7a4a6e', '#42557e', '#8a5a48', '#4a6a70', '#9a7250'];
    const base = cols[Math.floor(rnd() * cols.length)];
    const tex = canvasTex(128, 256, (x) => { x.fillStyle = base; x.fillRect(0, 0, 128, 256); for (let r = 0; r < 8; r++) for (let c = 0; c < 4; c++) { x.fillStyle = rnd() < 0.55 ? '#ffd98a' : '#1d2440'; x.fillRect(12 + c * 29, 12 + r * 31, 17, 20); } });
    const wall = new T.MeshLambertMaterial({ map: tex }), roof = M(0x2b2438);
    add(g, new T.BoxGeometry(w, h, d), [wall, wall, roof, roof, wall, wall], 0, h / 2, 0);
    box(g, w + 0.25, 0.25, d + 0.25, roof, 0, h + 0.1, 0);
    if (rnd() < 0.6) box(g, 0.9, 0.6, 0.9, M(0x8a8f9c), (rnd() - 0.5) * w * 0.5, h + 0.5, 0);
    return g;
  }
  function lamp() { const g = new T.Group(); cyl(g, 0.08, 0.12, 4.4, 8, M(0x2f3446), 0, 2.2, 0); box(g, 0.9, 0.1, 0.1, M(0x2f3446), 0.4, 4.35, 0); ico(g, 0.22, glow(0xffe6a0), 0.82, 4.2, 0, 1); return g; }
  function palm(rnd) {
    const g = new T.Group(); let x = 0, y = 0; const lean = (rnd() - 0.5) * 0.28;
    for (let i = 0; i < 6; i++) { const s = cyl(g, 0.17 - i * 0.012, 0.2 - i * 0.012, 0.8, 7, M(i % 2 ? 0x9a6a3a : 0x8a5c30), x, y + 0.4, 0, 0, 0, -lean * i * 0.35); y += 0.74; x += lean * i * 0.14; s.castShadow = true; }
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, leaf = new T.Group(); leaf.position.set(x, y + 0.15, 0); leaf.rotation.y = a; g.add(leaf); box(leaf, 1.3, 0.07, 0.5, M(i % 2 ? 0x2f9e52 : 0x3cb564), 0.65, 0, 0, 0, 0, -0.22); box(leaf, 1.0, 0.06, 0.34, M(0x2f9e52), 1.7, -0.36, 0, 0, 0, -0.55); }
    for (let i = 0; i < 3; i++) ico(g, 0.17, M(0x6a4420), x + Math.cos(i * 2.1) * 0.22, y, Math.sin(i * 2.1) * 0.22);
    return g;
  }
  function umbrella(rnd) {
    const g = new T.Group(), c = [0xe63946, 0x2a9dd6, 0xffb224, 0x8d5fd3][Math.floor(rnd() * 4)];
    cyl(g, 0.05, 0.05, 1.9, 6, M(0xf2f2f2), 0, 0.95, 0);
    for (let i = 0; i < 8; i++) add(g, new T.ConeGeometry(1.2, 0.55, 2, 1, true, i * Math.PI / 4, Math.PI / 4), M(i % 2 ? c : 0xffffff, { side: T.DoubleSide }), 0, 1.95, 0);
    box(g, 1.5, 0.05, 0.8, M(c), 1.3, 0.04, 0.4, 0, 0.3);
    return g;
  }
  function pine(rnd) {
    const g = new T.Group(), s = 0.8 + rnd() * 0.7;
    cyl(g, 0.16, 0.22, 0.9, 7, M(0x6a4a30), 0, 0.45, 0);
    for (let i = 0; i < 3; i++) { add(g, new T.ConeGeometry(1.15 - i * 0.28, 1.25, 8), M(0x1f6a55), 0, 1.35 + i * 0.7, 0); add(g, new T.ConeGeometry((1.15 - i * 0.28) * 0.55, 0.5, 8), M(0xffffff), 0, 1.75 + i * 0.7, 0); }
    g.scale.setScalar(s); return g;
  }
  function snowman() {
    const g = new T.Group();
    ico(g, 0.62, M(0xffffff), 0, 0.55, 0, 1); ico(g, 0.44, M(0xffffff), 0, 1.38, 0, 1); ico(g, 0.3, M(0xffffff), 0, 1.98, 0, 1);
    add(g, new T.ConeGeometry(0.07, 0.34, 6), M(0xff8a1f), 0, 1.98, 0.42, Math.PI / 2);
    cyl(g, 0.22, 0.22, 0.34, 10, M(0x1b1c26), 0, 2.38, 0); cyl(g, 0.36, 0.36, 0.05, 12, M(0x1b1c26), 0, 2.22, 0);
    box(g, 0.74, 0.14, 0.7, M(0xe63946), 0, 1.7, 0);
    return g;
  }
  function planet(r, color, ringed) {
    const g = new T.Group(); const b = ico(g, r, new T.MeshLambertMaterial({ color, flatShading: true, emissive: color, emissiveIntensity: 0.25, fog: false }), 0, 0, 0, 3); b.castShadow = false;
    if (ringed) { const ring = add(g, new T.RingGeometry(r * 1.4, r * 2, 48), new T.MeshBasicMaterial({ color: 0xffd9a0, side: T.DoubleSide, transparent: true, opacity: 0.7, fog: false }), 0, 0, 0, Math.PI / 2.5); ring.castShadow = false; }
    return g;
  }

  // Builds everything for one hole into `group`; returns the parts that move.
  function build(h, theme, group, rnd) {
    const view = { movers: [], mills: [], keepers: [], reactive: [], jumpers: [], cars: [], bumpers: [], portals: [], stands: [], floaters: [] };
    const put = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; group.add(m); return m; };
    const gz = -h.len / 2;
    put(pitch(h.w, h.len, theme), 0, 0, 0);
    put(MOD.penaltyBox(h.goal.w), h.goal.x, 0, gz);
    const edge = (len, x, z, ry, k) => put(MOD.board(len, 0.3, k, 0.55), x, 0, z, ry);
    edge(h.len + 0.6, -h.w / 2 - 0.16, 0, Math.PI / 2, 0); edge(h.len + 0.6, h.w / 2 + 0.16, 0, Math.PI / 2, 2); edge(h.w, 0, h.len / 2 + 0.16, 0, 1);
    const lw = h.goal.x - h.goal.w / 2 + h.w / 2, rw = h.w / 2 - (h.goal.x + h.goal.w / 2);
    if (lw > 0.2) edge(lw, -h.w / 2 + lw / 2, gz - 0.16, 0, 3);
    if (rw > 0.2) edge(rw, h.w / 2 - rw / 2, gz - 0.16, 0, 1);
    view.goal = put(MOD.goal(h.goal.w, SIM.GOAL_DEPTH), h.goal.x, 0, gz);
    (h.walls || []).forEach(([x, z, w, d, turn = 0], k) => put(MOD.board(w, d, k + 1), x, 0, z, -turn));
    (h.tall || []).forEach(([x, z, w, d, turn = 0]) => put(tallFence(w, d, theme), x, 0, z, -turn));
    (h.movers || []).forEach(([x, z, w, d]) => view.movers.push(put(MOD.mover(w, d), x, 0, z)));
    (h.mills || []).forEach(([x, z, arm]) => view.mills.push(put(MOD.windmill(arm), x, 0, z)));
    (h.keepers || []).forEach(([x, z]) => view.keepers.push(put(player('keeper'), x, 0, z)));
    SIM.reactive(h).forEach(r => view.reactive.push(put(player(r.kind), r.x, 0, r.z)));
    (h.jumpers || []).forEach(([x, z]) => view.jumpers.push(put(player('jumper'), x, 0, z)));
    const paint = [0xe63946, 0x2a9dd6, 0xffb224, 0x3ec46d, 0x8d5fd3];
    (h.cars || []).forEach(([z, speed], k) => view.cars.push(put(car(paint[(k + Math.floor(rnd() * 5)) % 5]), 0, 0, z, speed < 0 ? Math.PI : 0)));
    (h.dummies || []).forEach(([x, z]) => put(MOD.dummy(), x, 0, z));
    (h.mud || []).forEach(([x, z, r]) => put(hazard(r, theme, rnd), x, 0, z));
    (h.ice || []).forEach(([x, z, r]) => put(ice(r, rnd), x, 0, z));
    (h.bumpers || []).forEach(([x, z, r]) => view.bumpers.push(put(bumper(r, theme), x, 0, z)));
    (h.ramps || []).forEach(([x, z, w, d]) => put(ramp(w, d), x, 0, z));
    (h.portals || []).forEach(([ax, az, bx, bz]) => { view.portals.push(put(portal(0x3fd0ff), ax, 0, az), put(portal(0xff9a2a), bx, 0, bz)); });
    for (const sx of [-1, 1]) put(MOD.flag(), sx * (h.w / 2 - 0.15), 0, h.len / 2 - 0.15);

    // ----- the surroundings -----
    const side = (k, z) => k * (h.w / 2 + z);
    if (theme === 'stadium') {
      const behind = MOD.stand(h.w + 14, 6, rnd); put(behind, 0, 0, gz - 6); view.stands.push(behind);
      for (const s of [-1, 1]) { const st = MOD.stand(h.len + 8, 4, rnd); put(st, s * (h.w / 2 + 4.2), 0, 0, -s * Math.PI / 2); view.stands.push(st); }
      for (const s of [-1, 1]) for (const [z, k] of [[gz - 9, 1], [h.len * 0.2, 0.9]]) { const f = MOD.floodlight(); f.scale.setScalar(k); put(f, side(s, 9.5), 0, z, s > 0 ? -0.5 : 0.5); }
    } else if (theme === 'street') {
      for (let z = h.len / 2 + 4; z > gz - 10; z -= 5.4) for (const s of [-1, 1]) put(building(rnd), side(s, 6.5 + rnd() * 1.5), 0, z, -s * Math.PI / 2);
      for (let x = -h.w; x <= h.w; x += 5.2) put(building(rnd), x, 0, gz - 9);
      for (let z = h.len / 2; z > gz; z -= 9) for (const s of [-1, 1]) put(lamp(), side(s, 2), 0, z, s > 0 ? Math.PI : 0);
      for (const [z] of h.cars || []) for (const s of [-1, 1]) { const road = add(group, new T.PlaneGeometry(14, 2.2), M(0x2f2d36), side(s, 7.3), -0.012, z, -Math.PI / 2); road.castShadow = false; }
      const watch = MOD.stand(h.w, 2, rnd); put(watch, 0, 0, gz - 4.4); view.stands.push(watch);
    } else if (theme === 'beach') {
      const sea = add(group, new T.PlaneGeometry(140, 70), M(0x2aa6c8), 0, -0.015, gz - 48, -Math.PI / 2); sea.castShadow = false;
      for (let i = 0; i < 6; i++) { const foam = add(group, new T.PlaneGeometry(10 + rnd() * 20, 0.3), glow(0xffffff, 0.7), (rnd() - 0.5) * 50, -0.005, gz - 13.5 - i * 1.7, -Math.PI / 2); foam.castShadow = false; view.floaters.push({ m: foam, x: foam.position.x, amp: 1.2, ph: i }); }
      for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1; put(palm(rnd), side(s, 3.5 + rnd() * 9), 0, h.len / 2 - rnd() * (h.len + 8), rnd() * 6); }
      for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; put(umbrella(rnd), side(s, 2.4 + rnd() * 6), 0, h.len / 2 - 2 - rnd() * (h.len - 2), rnd() * 6); }
      const fans = MOD.stand(h.w, 2, rnd); put(fans, 0, 0, gz - 5); view.stands.push(fans);
    } else if (theme === 'snow') {
      for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1; put(pine(rnd), side(s, 2.6 + rnd() * 14), 0, h.len / 2 + 2 - rnd() * (h.len + 16), rnd() * 6); }
      for (let i = 0; i < 18; i++) put(pine(rnd), (rnd() - 0.5) * (h.w + 20), 0, gz - 6 - rnd() * 10);
      for (let i = 0; i < 4; i++) put(snowman(), side(i % 2 ? 1 : -1, 1.5 + rnd() * 1.2), 0, h.len / 2 - 4 - rnd() * (h.len - 8), (i % 2 ? -1 : 1) * 1.2);
      for (let i = 0; i < 22; i++) { const m = ico(group, 2 + rnd() * 3, M(0xf4f9ff), side(i % 2 ? 1 : -1, 9 + rnd() * 12), -0.6, h.len / 2 - rnd() * (h.len + 10)); m.scale.y = 0.34; }
    } else {
      // a floating pitch: neon rim, drifting rocks and planets
      for (const [w, d, x, z] of [[0.22, h.len + 0.9, -h.w / 2 - 0.42, 0], [0.22, h.len + 0.9, h.w / 2 + 0.42, 0], [h.w + 1.06, 0.22, 0, h.len / 2 + 0.42]]) { const rim = box(group, w, 0.14, d, glow(0x60ebff), x, 0.05, z); rim.castShadow = false; }
      for (let i = 0; i < 34; i++) { const s = i % 2 ? 1 : -1, r = ico(group, 0.3 + rnd() * 1.3, M(rnd() < 0.5 ? 0x6a5a92 : 0x4a4272), side(s, 3 + rnd() * 13), 0.4 + rnd() * 3, h.len / 2 - rnd() * (h.len + 12)); view.floaters.push({ m: r, y: r.position.y, amp: 0.4 + rnd() * 0.5, ph: rnd() * 6, spin: 0.2 + rnd() * 0.5 }); }
      put(planet(5.5, 0xd9825a, true), -h.w / 2 - 15, 3, gz - 9);
      put(planet(3, 0x4a86d9, false), h.w / 2 + 13, 5, gz - 3);
      put(planet(1.4, 0xb9a6ff, false), h.w / 2 + 7, 2, gz + 12);
    }
    return view;
  }

  window.ART = { THEMES, themeOf, sky, build };
})();
