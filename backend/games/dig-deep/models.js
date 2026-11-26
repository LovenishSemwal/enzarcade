// PROTOTYPE - NOT FOR PRODUCTION
// Question: is one more block deeper, with the tank nearly dry and a rare ore glinting, a gamble players keep taking?
// Date: 2026-11-26
// Low-poly models: the drill rig, the Depot and the surface, chunky rock blocks, glinting ore.
'use strict';
(function () {
  const T = THREE;
  const mats = new Map();
  function M(color, extra) { const key = color + (extra ? JSON.stringify(extra) : ''); if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial(Object.assign({ color }, extra || {}))); return mats.get(key); }
  const glow = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
  const geos = new Map();
  const G = (key, make) => { if (!geos.has(key)) geos.set(key, make()); return geos.get(key); };
  function add(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; }
  const box = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, G(`b${w},${h},${d}`, () => new T.BoxGeometry(w, h, d)), mat, x, y, z, rx, ry, rz);
  const cyl = (p, rt, rb, h, seg, mat, x, y, z, rx, ry, rz) => add(p, G(`c${rt},${rb},${h},${seg}`, () => new T.CylinderGeometry(rt, rb, h, seg)), mat, x, y, z, rx, ry, rz);
  const ball = (p, r, mat, x, y, z, seg = 12) => add(p, G(`s${r},${seg}`, () => new T.SphereGeometry(r, seg, Math.max(6, seg - 3))), mat, x, y, z);
  const cone = (p, r, h, seg, mat, x, y, z, rx, ry, rz) => add(p, G(`n${r},${h},${seg}`, () => new T.ConeGeometry(r, h, seg)), mat, x, y, z, rx, ry, rz);
  const torus = (p, r, t, mat, x, y, z, rx, ry, rz) => add(p, G(`t${r},${t}`, () => new T.TorusGeometry(r, t, 8, 20)), mat, x, y, z, rx, ry, rz);
  function roundBox(w, h, d, r, seg = 2) {
    return G(`r${w},${h},${d},${r},${seg}`, () => {
      const s = new T.Shape(), x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
      const g = new T.ExtrudeGeometry(s, { depth: d - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: seg, curveSegments: 4 });
      g.translate(0, 0, -(d - 0.12) / 2); return g;
    });
  }
  const rbox = (p, w, h, d, r, mat, x, y, z, rx = 0, ry = 0, rz = 0) => add(p, roundBox(w, h, d, r), mat, x, y, z, rx, ry, rz);
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.userData = { canvas: c }; return t; }

  // ---------- Rock ----------
  // One chunky bevelled block shape for every rock; colour comes per instance.
  const blockGeo = () => roundBox(0.98, 0.98, 1.0, 0.14, 1);
  // A speckled stone face, multiplied over each block's colour.
  const rockTex = canvasTex(128, 128, (x) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 170; i++) { const v = 200 + Math.floor(r() * 55); x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(r() * 128, r() * 128, 2 + r() * 9, 2 + r() * 6, r() * 3, 0, 7); x.fill(); }
    for (let i = 0; i < 60; i++) { x.fillStyle = 'rgba(255,255,255,0.7)'; x.fillRect(r() * 128, r() * 128, 2, 2); }
  });
  rockTex.wrapS = rockTex.wrapT = T.RepeatWrapping;
  const ROCK = { // colour, and how much it glows (crystal, lava)
    loam: 0x8a5a36, clay: 0xb5533a, stone: 0x7d7f86, granite: 0x9a8f9e, crystal: 0x5b4a8c, basalt: 0x5a4f5e, obsidian: 0x3d2f55,
    shell: 0x6e5a3a, heart: 0xffb347, concrete: 0xa9a49a, bedrock: 0x1a1618, lava: 0xff5a12,
  };
  const WALL = { topsoil: 0x4a311c, clay: 0x5a2a1f, stone: 0x3a3b42, crystal: 0x352c5c, magma: 0x3a2228, core: 0x3e2a1c };
  // A crack overlay: drawn in steps as a block is drilled.
  const crackTex = [1, 2, 3, 4].map(n => canvasTex(128, 128, (x) => {
    x.strokeStyle = 'rgba(20,10,5,0.9)'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
    let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < n * 2; k++) { x.beginPath(); let px = 64, py = 64; x.moveTo(px, py); const a = k * 2.4 + r(); for (let j = 0; j < 4; j++) { px += Math.cos(a + (r() - 0.5)) * 15; py += Math.sin(a + (r() - 0.5)) * 15; x.lineTo(px, py); } x.stroke(); }
  }));
  // Ore: faceted gems pressed into the rock face; each kind its own cut.
  function gemGeo(kind) {
    return G('gem' + kind, () => {
      if (kind === 'coal') return new T.DodecahedronGeometry(0.15, 0);
      if (kind === 'copper' || kind === 'iron' || kind === 'silver' || kind === 'platinum') return new T.IcosahedronGeometry(0.14, 0);
      if (kind === 'gold') { const g = new T.OctahedronGeometry(0.15, 0); g.scale(1.2, 0.8, 1); return g; }
      if (kind === 'diamond') return new T.OctahedronGeometry(0.17, 0);
      const g = new T.CylinderGeometry(0.06, 0.11, 0.34, 6); return g; // emerald and ruby: long crystals
    });
  }
  const GEM_MAT = {};
  function gemMat(kind, color) { return GEM_MAT[kind] || (GEM_MAT[kind] = new T.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: kind === 'coal' ? 0 : 0.32, shininess: 90, specular: 0xffffff, flatShading: true })); }

  // ---------- The rig ----------
  function rig() {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    const yellow = M(0xffc21a), dark = M(0x2b2a30), steel = M(0x9aa3ad);
    // treads
    for (const z of [-0.33, 0.33]) {
      rbox(body, 0.92, 0.28, 0.18, 0.12, dark, 0, -0.27, z);
      for (const x of [-0.32, 0, 0.32]) cyl(body, 0.1, 0.1, 0.2, 10, steel, x, -0.27, z, Math.PI / 2);
    }
    rbox(body, 0.82, 0.36, 0.62, 0.1, yellow, -0.02, 0.0, 0);           // chassis
    rbox(body, 0.42, 0.34, 0.5, 0.1, yellow, -0.16, 0.33, 0);           // cab
    box(body, 0.36, 0.2, 0.52, glow(0x9be7ff), -0.12, 0.36, 0);          // windows
    box(body, 0.84, 0.06, 0.64, M(0x1d1d22), -0.02, 0.15, 0);            // hazard band base
    for (let i = 0; i < 5; i++) box(body, 0.09, 0.062, 0.65, M(0xffd43b), -0.36 + i * 0.17, 0.15, 0, 0, 0, 0.6);
    cyl(body, 0.03, 0.03, 0.4, 6, dark, -0.3, 0.68, 0.18);              // antenna with a flag
    box(body, 0.16, 0.1, 0.02, M(0xe03131), -0.22, 0.82, 0.18);
    const lamp = cyl(body, 0.06, 0.08, 0.1, 10, glow(0xfff6c8), 0.12, 0.42, 0.18, 0, 0, -Math.PI / 2);
    // the drill: an arm that swings to point down or forward, and a bit that spins
    const arm = new T.Group(); arm.position.set(0.2, -0.02, 0); body.add(arm);
    box(arm, 0.14, 0.14, 0.3, steel, 0.16, 0, 0);
    const bit = new T.Group(); bit.position.set(0.42, 0, 0); arm.add(bit);
    cone(bit, 0.19, 0.46, 12, M(0xb8c2cc), 0.2, 0, 0, 0, 0, -Math.PI / 2);
    for (let i = 0; i < 3; i++) torus(bit, 0.15 - i * 0.045, 0.022, M(0x6c757d), 0.05 + i * 0.12, 0, 0, 0, Math.PI / 2, 0);
    // thrusters under the chassis, with flames shown while flying
    const flames = new T.Group(); body.add(flames);
    for (const z of [-0.2, 0.2]) {
      cyl(body, 0.08, 0.11, 0.12, 10, dark, -0.18, -0.42, z);
      const f = new T.Group(); f.position.set(-0.18, -0.5, z); flames.add(f);
      cone(f, 0.08, 0.36, 8, glow(0xff8a1a, 0.9), 0, -0.16, 0, Math.PI, 0, 0).castShadow = false;
      cone(f, 0.045, 0.22, 8, glow(0xfff1a8), 0, -0.1, 0, Math.PI, 0, 0).castShadow = false;
    }
    g.userData = { body, arm, bit, flames, lamp };
    return g;
  }

  // ---------- The surface ----------
  function depot() {
    const g = new T.Group();
    rbox(g, 4.6, 0.3, 2.4, 0.12, M(0xb8b3a7), 2.5, 0.13, -0.2);                 // the landing pad
    for (let i = 0; i < 6; i++) box(g, 0.3, 0.02, 2.2, M(i % 2 ? 0x2b2a30 : 0xffc21a), 0.55 + i * 0.78, 0.29, -0.2, 0, 0, 0);
    const shed = new T.Group(); shed.position.set(2.2, 0, -3.1); g.add(shed);
    rbox(shed, 5.2, 3.0, 2.4, 0.12, M(0xd2553c), 0, 1.5, 0);
    for (let i = 0; i < 9; i++) box(shed, 0.05, 2.8, 0.04, M(0xa8402c), -2.4 + i * 0.6, 1.5, 1.21);
    box(shed, 2.0, 2.0, 0.08, M(0x4b4f58), -0.6, 1.0, 1.22);                     // the garage door
    for (let i = 0; i < 6; i++) box(shed, 2.0, 0.04, 0.1, M(0x3a3d44), -0.6, 0.2 + i * 0.32, 1.27);
    // a roof
    const roof = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 5.6, 3, 1, false), M(0x4a4e57)); roof.rotation.z = Math.PI / 2; roof.position.set(0, 3.3, 0); roof.scale.set(1, 1, 0.9); roof.castShadow = true; shed.add(roof);
    const sign = canvasTex(512, 128, (x) => {
      x.fillStyle = '#1f2530'; x.fillRect(0, 0, 512, 128); x.strokeStyle = '#ffc21a'; x.lineWidth = 10; x.strokeRect(8, 8, 496, 112);
      x.fillStyle = '#ffc21a'; x.font = '600 72px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DEPOT', 256, 68);
    });
    const board = new T.Mesh(new T.BoxGeometry(3.0, 0.75, 0.12), [M(0x1f2530), M(0x1f2530), M(0x1f2530), M(0x1f2530), new T.MeshBasicMaterial({ map: sign }), M(0x1f2530)]);
    board.position.set(0, 4.15, 0.95); shed.add(board);
    // a fuel pump and a crane hook beside the pad
    const pump = new T.Group(); pump.position.set(4.9, 0, -1.4); g.add(pump);
    rbox(pump, 0.6, 1.3, 0.5, 0.1, M(0xe03131), 0, 0.65, 0); box(pump, 0.4, 0.3, 0.04, glow(0x8ce99a), 0, 0.95, 0.26); cyl(pump, 0.05, 0.05, 0.7, 6, M(0x2b2a30), 0.36, 0.7, 0.1, 0, 0, 0.4);
    // an ore buyer's cart full of gems
    const cart = new T.Group(); cart.position.set(-0.6, 0, -1.2); g.add(cart);
    rbox(cart, 1.2, 0.55, 0.8, 0.1, M(0x7c4a2d), 0, 0.55, 0); for (const x of [-0.4, 0.4]) cyl(cart, 0.2, 0.2, 0.9, 12, M(0x2b2a30), x, 0.22, 0, Math.PI / 2);
    [0xffc928, 0x22d17a, 0xf0304a, 0xbff4ff].forEach((c, i) => { const m = add(cart, gemGeo(['gold', 'emerald', 'ruby', 'diamond'][i]), gemMat(['gold', 'emerald', 'ruby', 'diamond'][i], c), -0.35 + i * 0.24, 0.92, (i % 2) * 0.2 - 0.1, i, i * 2, 0); m.scale.setScalar(1.3); });
    return g;
  }
  function tree(color = 0x51cf66) { const g = new T.Group(); cyl(g, 0.16, 0.22, 1.2, 7, M(0x7a4a26), 0, 0.6, 0); ball(g, 0.9, M(color), 0, 1.8, 0, 9); ball(g, 0.6, M(color), 0.5, 1.5, 0.2, 8); ball(g, 0.55, M(color), -0.5, 1.55, -0.1, 8); return g; }
  function pine(color = 0x2f9e44) { const g = new T.Group(); cyl(g, 0.14, 0.18, 0.8, 6, M(0x7a4a26), 0, 0.4, 0); for (let i = 0; i < 3; i++) cone(g, 1.0 - i * 0.25, 1.2, 8, M(color), 0, 1.1 + i * 0.6, 0); return g; }
  function cloud() { const g = new T.Group(); for (const [x, y, s] of [[0, 0, 1], [0.9, -0.1, 0.75], [-0.9, -0.15, 0.7], [0.3, 0.35, 0.7]]) { const b = ball(g, s, M(0xffffff, { emissive: 0xdde8f2 }), x, y, 0, 10); b.castShadow = false; b.scale.y = 0.7; } return g; }
  function mountain(h, color) { const g = new T.Group(); const m = cone(g, h * 0.9, h, 7, M(color), 0, h / 2, 0); m.castShadow = false; const cap = cone(g, h * 0.27, h * 0.3, 7, M(0xf8f9fa), 0, h * 0.85, 0); cap.castShadow = false; return g; }
  function rockPile(color) { const g = new T.Group(); for (let i = 0; i < 4; i++) { const m = add(g, new T.DodecahedronGeometry(0.3 + (i % 2) * 0.15, 0), M(color), (i - 1.5) * 0.4, 0.2, (i % 2) * 0.3); m.rotation.set(i, i * 2, 0); } return g; }

  window.MODELS = { M, glow, box, cyl, ball, cone, rbox, roundBox, canvasTex, blockGeo, rockTex, ROCK, WALL, crackTex, gemGeo, gemMat, rig, depot, tree, pine, cloud, mountain, rockPile };
})();
