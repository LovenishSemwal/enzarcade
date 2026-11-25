// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// Low-poly football models built from three.js primitives. The goal is at -z, the player kicks from +z.
'use strict';
(function () {
  const T = THREE;
  const mats = new Map();
  function M(color, extra) {
    const key = color + (extra ? JSON.stringify(extra) : '');
    if (!mats.has(key)) mats.set(key, new T.MeshLambertMaterial(Object.assign({ color, flatShading: true }, extra || {})));
    return mats.get(key);
  }
  function add(p, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true; p.add(m); return m;
  }
  const box = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, new T.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz);
  const cyl = (p, rt, rb, h, seg, mat, x, y, z, rx, ry, rz) => add(p, new T.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, rx, ry, rz);
  const ico = (p, r, mat, x, y, z, d = 1) => add(p, new T.IcosahedronGeometry(r, d), mat, x, y, z);
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // ---------- The football: panels coloured by closeness to the 12 points of an icosahedron ----------
  const SKINS = {
    classic: { base: '#f7f5ee', patch: '#1d1f26' },
    gold: { base: '#ffd84a', patch: '#7a4a00' },
    neon: { base: '#7df9ff', patch: '#7a1fa2' },
    fire: { base: '#ff7a2a', patch: '#3a0d05' },
  };
  function ball(r, skin) {
    const s = SKINS[skin] || SKINS.classic;
    const geo = new T.IcosahedronGeometry(r, 6); // already non-indexed: one colour per face
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
    const phi = (1 + Math.sqrt(5)) / 2, pts = [];
    for (const a of [-1, 1]) for (const b of [-phi, phi]) pts.push(new T.Vector3(0, a, b), new T.Vector3(a, b, 0), new T.Vector3(b, 0, a));
    pts.forEach(p => p.normalize());
    const base = new T.Color(s.base), patch = new T.Color(s.patch), seam = base.clone().multiplyScalar(0.62), c = new T.Vector3(), v = new T.Vector3();
    for (let i = 0; i < pos.count; i += 3) {
      c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(pos, i + k)); c.normalize();
      const near = pts.map(p => p.angleTo(c)).sort((a, b) => a - b);
      const colour = near[0] < 0.34 ? patch : near[1] - near[0] < 0.05 ? seam : base;
      for (let k = 0; k < 3; k++) colour.toArray(col, (i + k) * 3);
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = true; return m;
  }

  // ---------- Players and obstacles ----------
  function keeper() {
    const g = new T.Group(), body = new T.Group(); g.add(body);
    for (const s of [-1, 1]) {
      box(body, 0.22, 0.62, 0.24, M(0xf0b48a), s * 0.23, 0.45, 0, 0, 0, s * 0.14);
      box(body, 0.24, 0.34, 0.26, M(0xf4f4f4), s * 0.26, 0.24, 0, 0, 0, s * 0.14);
      box(body, 0.26, 0.15, 0.42, M(0x17181c), s * 0.31, 0.08, 0.07);
    }
    box(body, 0.66, 0.3, 0.38, M(0x1d2b52), 0, 0.84, 0);
    box(body, 0.74, 0.72, 0.4, M(0x2fd06a), 0, 1.34, 0);
    box(body, 0.76, 0.1, 0.42, M(0x14873f), 0, 1.04, 0);
    box(body, 0.2, 0.34, 0.03, M(0xffffff), 0, 1.4, 0.215);
    for (const s of [-1, 1]) {
      box(body, 0.52, 0.2, 0.22, M(0x2fd06a), s * 0.58, 1.5, 0, 0, 0, s * 0.3);
      box(body, 0.34, 0.16, 0.18, M(0xf0b48a), s * 0.92, 1.62, 0, 0, 0, s * 0.42);
      box(body, 0.28, 0.34, 0.2, M(0xffc21a), s * 1.1, 1.72, 0.03, 0, 0, s * 0.42);
      box(body, 0.08, 0.22, 0.21, M(0x17181c), s * 1.1, 1.72, 0.04, 0, 0, s * 0.42);
    }
    cyl(body, 0.11, 0.13, 0.14, 8, M(0xf0b48a), 0, 1.76, 0);
    ico(body, 0.26, M(0xf0b48a), 0, 2.02, 0);
    ico(body, 0.275, M(0x3a2416), 0, 2.09, -0.04).scale.set(1, 0.78, 1);
    for (const s of [-1, 1]) box(body, 0.05, 0.05, 0.03, M(0x17181c), s * 0.09, 2.03, 0.245);
    g.userData.body = body; return g;
  }
  function dummy() { // a flat training mannequin on a weighted base
    const g = new T.Group();
    const shape = new T.Shape();
    shape.moveTo(-0.2, 0); shape.lineTo(-0.28, 0.75); shape.lineTo(-0.46, 1.2); shape.lineTo(-0.42, 1.5); shape.lineTo(-0.18, 1.6);
    shape.lineTo(-0.1, 1.68); shape.absarc(0, 1.9, 0.23, Math.PI * 1.3, -Math.PI * 0.3, true); shape.lineTo(0.18, 1.6); shape.lineTo(0.42, 1.5);
    shape.lineTo(0.46, 1.2); shape.lineTo(0.28, 0.75); shape.lineTo(0.2, 0); shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
    add(g, geo, M(0xffd21f), 0, 0.14, -0.07);
    box(g, 0.34, 0.16, 0.03, M(0x1d2b52), 0, 1.28, 0.11);
    cyl(g, 0.42, 0.48, 0.16, 12, M(0x2a2c33), 0, 0.08, 0);
    return g;
  }
  function boardTexture(label, bg, fg) {
    return canvasTex(512, 96, (x, w, h) => {
      x.fillStyle = bg; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 0, w, 10);
      x.fillStyle = fg; x.font = '600 52px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fontKerning = 'none'; x.letterSpacing = '3px';
      x.fillText(label, w / 2, h / 2 + 4);
    });
  }
  const ADS = [['ENZ ARCADE', '#16233f', '#ffb224'], ['GOAL GOLF', '#c8202c', '#ffffff'], ['PLAY FREE', '#0f7a45', '#ffffff'], ['BEND IT', '#ffb224', '#1d1200']];
  const adCache = [];
  function adMat(i) { if (!adCache[i]) adCache[i] = new T.MeshLambertMaterial({ map: boardTexture(...ADS[i]) }); return adCache[i]; }
  // An advertising board: the printed faces front and back, a dark frame round them.
  function board(w, d, i, h = 0.95) {
    const g = new T.Group(), side = M(0x242a38);
    const face = adMat(((i % ADS.length) + ADS.length) % ADS.length);
    const geo = new T.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv, rep = Math.max(1, Math.round(w / 4.2));
    for (let k = 16; k < 24; k++) uv.setX(k, uv.getX(k) * rep);
    if (face.map) { face.map.wrapS = T.RepeatWrapping; }
    add(g, geo, [side, side, side, side, face, face], 0, h / 2, 0);
    box(g, w + 0.06, 0.1, d + 0.08, M(0xe9edf5), 0, h + 0.02, 0);
    return g;
  }
  function mover(w, d) { // a rolling hazard board with chevrons, on little wheels
    const g = new T.Group();
    const tex = canvasTex(256, 64, (x, cw, ch) => {
      x.fillStyle = '#ffc21a'; x.fillRect(0, 0, cw, ch); x.fillStyle = '#1b1c22';
      for (let sx = -ch; sx < cw + ch; sx += 48) { x.beginPath(); x.moveTo(sx, ch); x.lineTo(sx + 24, ch); x.lineTo(sx + 24 + ch, 0); x.lineTo(sx + ch, 0); x.closePath(); x.fill(); }
    });
    const face = new T.MeshLambertMaterial({ map: tex }), side = M(0x1b1c22);
    add(g, new T.BoxGeometry(w, 0.8, d), [side, side, side, side, face, face], 0, 0.62, 0);
    for (const s of [-1, 1]) for (const z of [-1, 1]) cyl(g, 0.17, 0.17, 0.12, 10, M(0x111215), s * (w / 2 - 0.35), 0.17, z * (d / 2), Math.PI / 2, 0, 0);
    box(g, w + 0.08, 0.1, d + 0.08, M(0xd7262f), 0, 1.07, 0);
    return g;
  }
  function windmill(arm) {
    const g = new T.Group();
    cyl(g, 0.5, 0.58, 0.5, 10, M(0xe9edf5), 0, 0.25, 0);
    const sails = new T.Group(); sails.position.y = 0.55; g.add(sails);
    for (let q = 0; q < 4; q++) {
      const a = new T.Group(); a.rotation.y = -q * Math.PI / 2; sails.add(a);
      const n = 5, seg = (arm - 0.4) / n;
      for (let i = 0; i < n; i++) box(a, seg, 0.5, 0.44, M(i % 2 ? 0xffffff : 0xd7262f), 0.4 + seg * (i + 0.5), 0, 0);
      box(a, 0.16, 0.62, 0.52, M(0x242a38), arm - 0.06, 0, 0);
    }
    // a little mill house on top, clear of the sails
    cyl(g, 0.28, 0.44, 1.5, 8, M(0xf1e4c8), 0, 1.55, 0);
    add(g, new T.ConeGeometry(0.44, 0.55, 8), M(0xc2362b), 0, 2.56, 0);
    box(g, 0.2, 0.3, 0.05, M(0x5a3420), 0, 1.25, 0.4);
    const top = new T.Group(); top.position.set(0, 2.05, 0.42); g.add(top);
    for (let q = 0; q < 4; q++) { const a = new T.Group(); a.rotation.z = q * Math.PI / 2; top.add(a); box(a, 0.12, 0.9, 0.04, M(0x8a5a36), 0, 0.5, 0); box(a, 0.3, 0.6, 0.03, M(0xfff6e0), 0.17, 0.62, 0); }
    ico(top, 0.1, M(0x242a38), 0, 0, 0.03);
    g.userData = { sails, top }; return g;
  }
  function mud(r, rnd) {
    const g = new T.Group();
    const blob = (rr, y, color) => {
      const s = new T.Shape(), n = 22;
      for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, k = rr * (0.93 + (i % n === 0 ? 0 : rnd() * 0.13)); i ? s.lineTo(Math.cos(a) * k, Math.sin(a) * k) : s.moveTo(rr * 0.93 * Math.cos(a), rr * 0.93 * Math.sin(a)); }
      const m = add(g, new T.ShapeGeometry(s), M(color), 0, y, 0, -Math.PI / 2, 0, 0); m.castShadow = false;
    };
    blob(r * 1.04, 0.016, 0x7a6a38); blob(r * 0.92, 0.022, 0x6b4a2a);
    for (let i = 0; i < 6; i++) { const a = rnd() * 6.28, d = rnd() * r * 0.65; const p = add(g, new T.CircleGeometry(0.14 + rnd() * 0.35, 10), M(0x4a311c), Math.cos(a) * d, 0.028, Math.sin(a) * d, -Math.PI / 2, 0, 0); p.castShadow = false; }
    return g;
  }
  function goal(w, depth) {
    const g = new T.Group(), white = M(0xffffff), H = 2.5;
    for (const s of [-1, 1]) {
      cyl(g, 0.13, 0.13, H, 12, white, s * w / 2, H / 2, 0);
      cyl(g, 0.06, 0.06, H * 0.62, 8, white, s * w / 2, H * 0.31, -depth);
      cyl(g, 0.05, 0.05, Math.hypot(depth, H * 0.38), 8, white, s * w / 2, H * 0.81, -depth / 2, -Math.atan2(depth, H * 0.38), 0, 0);
    }
    cyl(g, 0.13, 0.13, w + 0.26, 12, white, 0, H, 0, 0, 0, Math.PI / 2);
    cyl(g, 0.05, 0.05, w, 8, white, 0, H * 0.62, -depth, 0, 0, Math.PI / 2);
    // the net: thin lines on the back, roof and sides
    const pts = [], step = 0.36;
    const quad = (a, b, c, d, nu, nv) => {
      const L = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
      for (let i = 0; i <= nu; i++) pts.push(...L(a, b, i / nu), ...L(d, c, i / nu));
      for (let j = 0; j <= nv; j++) pts.push(...L(a, d, j / nv), ...L(b, c, j / nv));
    };
    const nw = Math.round(w / step), A = [-w / 2, H, 0], B = [w / 2, H, 0], C = [w / 2, H * 0.62, -depth], D = [-w / 2, H * 0.62, -depth], E = [w / 2, 0, -depth], F = [-w / 2, 0, -depth];
    quad(A, B, C, D, nw, 4); quad(D, C, E, F, nw, 5);
    for (const s of [-1, 1]) quad([s * w / 2, H, 0], [s * w / 2, H * 0.62, -depth], [s * w / 2, 0, -depth], [s * w / 2, 0, 0], 5, 7);
    const net = new T.BufferGeometry(); net.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    const lines = new T.LineSegments(net, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); g.add(lines);
    g.userData.net = lines; return g;
  }

  // ---------- The ground and the stadium ----------
  function pitch(w, len) { // mown stripes and white lines, painted to the hole's size
    const g = new T.Group(), px = 48;
    const tex = canvasTex(Math.round(w * px), Math.round(len * px), (x, cw, ch) => {
      const bands = Math.max(6, Math.round(len / 2.6));
      for (let i = 0; i < bands; i++) { x.fillStyle = i % 2 ? '#3f9b3a' : '#48ab42'; x.fillRect(0, Math.floor(i * ch / bands), cw, Math.ceil(ch / bands)); }
      let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < cw * ch / 90; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,40,0,0.08)'; x.fillRect(r() * cw, r() * ch, 2, 5); }
      x.strokeStyle = 'rgba(255,255,255,0.82)'; x.lineWidth = 6;
      x.strokeRect(14, 14, cw - 28, ch - 28);
      x.beginPath(); x.moveTo(14, ch / 2); x.lineTo(cw - 14, ch / 2); x.stroke();
      x.beginPath(); x.arc(cw / 2, ch / 2, 2.6 * px, 0, 7); x.stroke();
    });
    const top = add(g, new T.PlaneGeometry(w, len), new T.MeshLambertMaterial({ map: tex }), 0, 0, 0, -Math.PI / 2, 0, 0); top.castShadow = false;
    return g;
  }
  function penaltyBox(gw) {
    const g = new T.Group(), line = new T.MeshBasicMaterial({ color: 0xf2f5ee, transparent: true, opacity: 0.85 });
    const w = gw + 3.2, d = 4.2;
    for (const [bw, bd, x, z] of [[0.12, d, -w / 2, d / 2], [0.12, d, w / 2, d / 2], [w, 0.12, 0, d]]) { const m = add(g, new T.PlaneGeometry(bw, bd), line, x, 0.012, z, -Math.PI / 2, 0, 0); m.castShadow = false; m.receiveShadow = false; }
    return g;
  }
  // Tiers of seats full of fans (instanced, so a whole crowd costs two draw calls). userData.wave(t, excite) animates them.
  function stand(length, rows, rnd) {
    const g = new T.Group(), seatGap = 0.62, per = Math.floor(length / seatGap), n = per * rows;
    for (let r = 0; r < rows; r++) box(g, length + 0.6, 0.55 + r * 0.55, 0.9, M(r % 2 ? 0x56607a : 0x48516a), 0, (0.55 + r * 0.55) / 2, -r * 0.9);
    box(g, length + 0.9, 0.3, 0.6, M(0x2b3248), 0, rows * 0.55 + 1.0, -rows * 0.9);
    const bodies = new T.InstancedMesh(new T.BoxGeometry(0.38, 0.5, 0.3), new T.MeshLambertMaterial(), n);
    const heads = new T.InstancedMesh(new T.IcosahedronGeometry(0.17, 0), new T.MeshLambertMaterial({ flatShading: true }), n);
    const shirts = [0xe63946, 0xffb224, 0x2a9dd6, 0xffffff, 0x3ec46d, 0x8d5fd3, 0xf4772e, 0x1d3557], skins = [0xf2c29b, 0xd99a6c, 0xa86d45, 0x7a4a2c];
    const fans = [], m4 = new T.Matrix4(), col = new T.Color();
    let i = 0;
    for (let r = 0; r < rows; r++) for (let s = 0; s < per; s++, i++) {
      const f = { x: -length / 2 + seatGap * (s + 0.5) + (rnd() - 0.5) * 0.12, y: 0.8 + r * 0.55, z: -r * 0.9 + 0.05, ph: rnd() * 6.28, k: 0.5 + rnd() * 0.7 };
      fans.push(f);
      bodies.setColorAt(i, col.setHex(shirts[Math.floor(rnd() * shirts.length)])); heads.setColorAt(i, col.setHex(skins[Math.floor(rnd() * skins.length)]));
    }
    const place = (t, excite) => {
      for (let k = 0; k < fans.length; k++) {
        const f = fans[k], hop = Math.max(0, Math.sin(t * (3 + f.k * 5 * excite) + f.ph)) * (0.03 + 0.34 * excite * f.k);
        bodies.setMatrixAt(k, m4.makeTranslation(f.x, f.y + hop, f.z)); heads.setMatrixAt(k, m4.makeTranslation(f.x, f.y + 0.4 + hop, f.z));
      }
      bodies.instanceMatrix.needsUpdate = true; heads.instanceMatrix.needsUpdate = true;
    };
    place(0, 0); bodies.frustumCulled = false; heads.frustumCulled = false; g.add(bodies, heads);
    g.userData.wave = place; return g;
  }
  function floodlight() {
    const g = new T.Group();
    cyl(g, 0.16, 0.24, 11, 8, M(0x8c95ab), 0, 5.5, 0);
    const head = new T.Group(); head.position.y = 11.2; head.rotation.x = 0.5; g.add(head);
    box(head, 2.6, 1.3, 0.3, M(0x2b3248), 0, 0, 0);
    const lamp = new T.MeshBasicMaterial({ color: 0xfff6d0 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) add(head, new T.CircleGeometry(0.24, 10), lamp, -0.9 + i * 0.6, -0.28 + j * 0.56, 0.17);
    return g;
  }
  function flag() {
    const g = new T.Group();
    cyl(g, 0.03, 0.03, 1.3, 6, M(0xffffff), 0, 0.65, 0);
    const s = new T.Shape(); s.moveTo(0, 0); s.lineTo(0.55, -0.18); s.lineTo(0, -0.36); s.closePath();
    add(g, new T.ShapeGeometry(s), M(0xffb224, { side: T.DoubleSide }), 0.03, 1.28, 0);
    return g;
  }

  window.MODELS = { M, ball, SKINS, keeper, dummy, board, mover, windmill, mud, goal, pitch, penaltyBox, stand, floodlight, flag };
})();
