// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// The eight stages (their track settings and look), and the code that turns a physics track into a mountain: terrain
// chunks, backdrop ridges, trees and rocks, gates, signs, coins, clouds, weather and the sky.
(function () {
  'use strict';
  const T = THREE, MOD = window.MODELS, P = window.BikePhys;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const sstep = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const col = c => new T.Color(c);

  // ---- The stages ------------------------------------------------------------------------------------------------
  // track: the generator's settings (physics.js makeTrack); par and score are filled by the game from the generated track
  const STAGES = [
    { id: 'foothills', par: 48, score: 8600, name: 'Sunrise Foothills', blurb: 'Warm up on rolling hills and friendly kickers.', theme: 'meadow', track: { seed: 101, length: 880, slope: 8.5, jumps: { small: 5, medium: 2.5, big: 0.2, huge: 0 }, density: 1.1, whoops: 0.2 } },
    { id: 'pines', par: 55, score: 10100, name: 'Pine Ridge', blurb: 'Dark forest, longer jumps, a first row of whoops.', theme: 'pine', track: { seed: 202, length: 1040, slope: 9.5, jumps: { small: 3, medium: 4, big: 1, huge: 0 }, density: 1.1, whoops: 0.45 } },
    { id: 'canyon', par: 62, score: 12800, name: 'Red Canyon', blurb: 'Hot rock and big air over the washouts.', theme: 'canyon', track: { seed: 303, length: 1180, slope: 10, jumps: { small: 1.5, medium: 4, big: 2.4, huge: 0.3 }, density: 1.15, whoops: 0.5 } },
    { id: 'frost', par: 67, score: 19000, name: 'Frost Pass', blurb: 'Icy whoops and snowy kickers high in the mountains.', theme: 'snow', track: { seed: 404, length: 1260, slope: 10.5, jumps: { small: 2, medium: 4, big: 2.5, huge: 0.5 }, density: 1.2, whoops: 0.8 } },
    { id: 'cliffs', par: 72, score: 14700, name: 'Sunset Cliffs', blurb: 'Huge jumps off the cliff edge at golden hour.', theme: 'sunset', track: { seed: 505, length: 1340, slope: 11, jumps: { small: 1, medium: 3, big: 3.5, huge: 1.4 }, density: 1.25, whoops: 0.5 } },
    { id: 'obsidian', par: 78, score: 15500, name: 'Obsidian Run', blurb: 'Rivers of lava glow below the black rock.', theme: 'volcano', track: { seed: 606, length: 1440, slope: 11.5, jumps: { small: 1, medium: 3, big: 3.5, huge: 2 }, density: 1.3, whoops: 0.7 } },
    { id: 'aurora', par: 84, score: 23700, name: 'Aurora Summit', blurb: 'A night descent under the northern lights.', theme: 'aurora', track: { seed: 707, length: 1540, slope: 12, jumps: { small: 0.5, medium: 3, big: 4, huge: 2.5 }, density: 1.35, whoops: 0.8 } },
    { id: 'thunder', par: 94, score: 20300, name: 'Thunder Peak', blurb: 'The storm run: the steepest slope and the biggest air.', theme: 'storm', track: { seed: 808, length: 1700, slope: 12.5, jumps: { small: 0.2, medium: 2.5, big: 4, huge: 3.5 }, density: 1.4, whoops: 0.9 } },
  ];

  const THEMES = {
    meadow:  { sky: ['#4aa8ff', '#a9dcff', '#fff4d6'], fog: 0xcfe6f2, fogD: 0.0042, sun: 0xfff0d0, sunI: 2.7, hemi: [0xcfe8ff, 0x6d8c4e, 1.5], track: 0xa1703f, edge: 0x74a84c, rock: 0x8c8a84, ridge: ['#6f9bb4', '#86abc2', '#a1c0d2', '#bcd4e0'], trees: 'pine', treeCols: [0x2f7a3a, 0x3d9447], tdens: 0.35, flowers: true, sunPos: [0.72, 0.2] },
    pine:    { sky: ['#6b9fc0', '#b5d3dd', '#e8eadb'], fog: 0xb4cbcf, fogD: 0.0062, sun: 0xffe6c0, sunI: 2.2, hemi: [0xbad4e0, 0x44603c, 1.35], track: 0x7c5a3a, edge: 0x4d7a3e, rock: 0x70706c, ridge: ['#4e6f7a', '#668892', '#81a1aa', '#a0bcc3'], trees: 'pine', treeCols: [0x1f5a35, 0x2b6e3f], tdens: 0.9, mist: true, sunPos: [0.66, 0.22] },
    canyon:  { sky: ['#3f8fe8', '#9fd0f2', '#ffe2b0'], fog: 0xf0d2a8, fogD: 0.0048, sun: 0xffd9a0, sunI: 3.0, hemi: [0xffe6c4, 0xa0623a, 1.45], track: 0xb06a3a, edge: 0xc6824a, rock: 0xb4623a, ridge: ['#b8704a', '#c9825a', '#dc9b72', '#edba96'], trees: 'cactus', treeCols: [0x3f8f4a], tdens: 0.22, mesas: true, sunPos: [0.74, 0.2] },
    snow:    { sky: ['#7fb2e8', '#cfe5f7', '#f4f8fc'], fog: 0xdbe8f2, fogD: 0.0062, sun: 0xf4f8ff, sunI: 2.5, hemi: [0xe4f0ff, 0xaab8c8, 1.7], track: 0xe4ecf2, edge: 0xf4f8fc, rock: 0x8a96a2, ridge: ['#9bb0c6', '#b4c6d8', '#cddae7', '#e3ecf4'], trees: 'snowpine', treeCols: [0x2c6a52, 0x377a60], tdens: 0.6, snowfall: true, ice: true, sunPos: [0.62, 0.2] },
    sunset:  { sky: ['#3a3f86', '#e0668a', '#ffb25a'], fog: 0xf0b488, fogD: 0.0048, sun: 0xff9a5a, sunI: 2.8, hemi: [0xffc6a0, 0x7a4a5a, 1.25], track: 0x8a5a3a, edge: 0x9a6a46, rock: 0x6a5048, ridge: ['#6a4a6a', '#8a5a72', '#b87482', '#e09a92'], trees: 'pine', treeCols: [0x3a5a3a, 0x4a6a40], tdens: 0.3, sunPos: [0.76, 0.5], sunBig: true },
    volcano: { sky: ['#1a0e16', '#4a1a22', '#c24a22'], fog: 0x4a2220, fogD: 0.0062, sun: 0xff9a5a, sunI: 1.6, hemi: [0xff8a5a, 0x2a1210, 1.1], track: 0x3a302c, edge: 0x2a2220, rock: 0x2c2624, ridge: ['#2a1a1c', '#3a1e1c', '#5a2a1e', '#7a3a22'], trees: 'crystal', treeCols: [0xff6a2a, 0xff9a3a], tdens: 0.28, lava: true, embers: true, sunPos: [0.62, 0.42] },
    aurora:  { sky: ['#050a22', '#102a4a', '#1f4a62'], fog: 0x14304a, fogD: 0.0058, sun: 0xa9c8ff, sunI: 1.4, hemi: [0x6a8ac8, 0x1a2a3a, 1.3], track: 0xb0c0d4, edge: 0xdce6f2, rock: 0x4a5668, ridge: ['#16283e', '#1e3a54', '#2a4c68', '#386078'], trees: 'snowpine', treeCols: [0x1c4a48, 0x246058], tdens: 0.5, snowfall: true, stars: true, aurora: true, night: true, sunPos: [0.8, 0.18] },
    storm:   { sky: ['#1a1f2a', '#3a4452', '#6a7482'], fog: 0x4a5462, fogD: 0.0082, sun: 0xc8d6ea, sunI: 1.5, hemi: [0x9ab0c8, 0x2a3038, 1.2], track: 0x4a4038, edge: 0x3a4a3a, rock: 0x4a4e54, ridge: ['#2a323c', '#363f4b', '#454f5c', '#586472'], trees: 'pine', treeCols: [0x1e3c2c, 0x274a36], tdens: 0.5, lightning: true, rain: true, sunPos: null },
  };

  // ---- Noise ------------------------------------------------------------------------------------------------------
  function hash(x, y) { let h = Math.imul(Math.floor(x) * 374761393 + Math.floor(y) * 668265263, 1274126177); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = sstep(x - xi), yf = sstep(y - yi); return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), xf), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), xf), yf); }
  const fbm = (x, y, o = 4) => { let a = 0.5, f = 1, s = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5; } return s; };

  // ---- Texture helpers -------------------------------------------------------------------------------------------
  function gradTex(stops, w = 4, h = 512, stars = false, seed = 5) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, h);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function skyTex(th) {
    const w = 1024, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, h);
    th.sky.forEach((s, i) => g.addColorStop(i / (th.sky.length - 1) * 0.85, s)); g.addColorStop(1, th.sky[th.sky.length - 1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (th.stars) { let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; for (let i = 0; i < 380; i++) { const y = r() * h * 0.7, a = 0.3 + r() * 0.7, rad = 0.4 + r() * 1.4; x.fillStyle = `rgba(255,255,255,${a * (1 - y / (h * 0.8))})`; x.beginPath(); x.arc(r() * w, y, rad, 0, 7); x.fill(); } }
    if (th.sunPos) { const sx = th.sunPos[0] * w, sy = th.sunPos[1] * h, R = (th.sunBig ? 210 : 130), g2 = x.createRadialGradient(sx, sy, 0, sx, sy, R), c0 = th.night ? '230,238,255' : (th.sunBig ? '255,170,90' : '255,244,214'); g2.addColorStop(0, `rgba(${c0},0.95)`); g2.addColorStop(0.12, `rgba(${c0},0.55)`); g2.addColorStop(1, `rgba(${c0},0)`); x.fillStyle = g2; x.fillRect(0, 0, w, h); x.beginPath(); x.arc(sx, sy, th.sunBig ? 34 : 20, 0, 7); x.fillStyle = th.night ? '#f4f8ff' : '#fffbe8'; x.fill(); if (th.night) { x.fillStyle = 'rgba(20,40,80,0.35)'; x.beginPath(); x.arc(sx + 7, sy - 4, 17, 0, 7); x.fill(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function glowTex(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, inner); g.addColorStop(0.35, inner.replace(/[\d.]+\)$/, '0.5)')); g.addColorStop(1, outer); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
  }
  function groundTex() { // fine speckle so the ground is not flat colour
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
    let s = 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 2400; i++) { const v = 200 + r() * 55; x.fillStyle = `rgba(${v - 40},${v - 40},${v - 40},${0.25 + r() * 0.4})`; x.fillRect(r() * 256, r() * 256, 1 + r() * 3, 1 + r() * 2); }
    for (let i = 0; i < 700; i++) { x.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.3})`; x.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }

  // ---- The world builder ---------------------------------------------------------------------------------------
  const TW = 3.4; // half width of the track
  const ZROWS = [-72, -46, -30, -19, -12, -8, -5.8, -4.6, -3.8, -3.4, -2, 0, 2, 3.4, 4.2, 5.4, 7.5, 11, 17, 26];
  function build(trk, themeKey, opts = {}) {
    const th = THEMES[themeKey], CHEAP = !!opts.cheap, rnd = (() => { let s = (trk.def.seed * 7919) | 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
    const group = new T.Group(), dyn = { coins: null, clouds: [], aurora: null, snow: null, flags: [], lava: [] };
    const xEnd = trk.endX + 60, seed = trk.def.seed;
    const gH = (x, z) => { // the ground height at world (x, z)
      const base = trk.y(x), tz = Math.abs(z);
      if (tz <= TW) return base;
      const u = tz - TW;
      if (z < 0) { const n = fbm(x * 0.03 + 11, z * 0.03, 4), n2 = fbm(x * 0.012 + 40, z * 0.02, 3); return base + u * (0.045 + 0.045 * n) + (u < 1.4 ? Math.sin(u / 1.4 * Math.PI) * 0.22 : 0) + Math.min(1, u / 40) * (n2 - 0.35) * 6; }
      const n = fbm(x * 0.04 + 5, z * 0.04, 3); return base - Math.pow(u, 1.05) * (0.2 + n * 0.22) - (u < 1.2 ? -Math.sin(u / 1.2 * Math.PI) * 0.1 : 0);
    };
    // terrain chunks
    const CH = 80, nCh = Math.ceil(xEnd / CH), DXC = 0.25;
    const tex = groundTex(), tMat = new T.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 });
    const cTrack = col(th.track), cEdge = col(th.edge), cRock = col(th.rock), tmp = col(0);
    const terrain = [];
    for (let ci = 0; ci < nCh; ci++) {
      const x0 = ci * CH, nx = Math.round(CH / DXC) + 1, rows = ZROWS.length, pos = new Float32Array(nx * rows * 3), colr = new Float32Array(nx * rows * 3), uv = new Float32Array(nx * rows * 2), idx = [];
      for (let i = 0; i < nx; i++) for (let j = 0; j < rows; j++) {
        const x = x0 + i * DXC, z = ZROWS[j], y = gH(x, z), k = (i * rows + j), tz = Math.abs(z);
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = x * 0.12; uv[k * 2 + 1] = z * 0.12;
        // colour: track dirt in the middle, edge colour beyond, rock where it is steep or high
        const eg = sstep((tz - TW + 0.3) / 1.3), steep = clamp((gH(x, z) - gH(x, z + (z < 0 ? 1.5 : -1.5))) * (z < 0 ? 1 : -1) / 1.5 - 0.4, 0, 1), n = fbm(x * 0.2, z * 0.2, 3), rut = tz < TW ? 1 - 0.14 * Math.exp(-Math.pow((tz - 0.7) / 0.28, 2)) : 1;
        tmp.copy(cTrack).lerp(cEdge, eg).lerp(cRock, clamp(steep * 0.9 + (tz > 30 ? 0.18 : 0), 0, 0.85)); const big = fbm(x * 0.018 + 9, z * 0.03, 3), sh = (0.78 + 0.34 * n) * rut * (tz > TW ? 0.82 + 0.4 * big : 1);
        colr[k * 3] = tmp.r * sh; colr[k * 3 + 1] = tmp.g * sh; colr[k * 3 + 2] = tmp.b * sh;
      }
      for (let i = 0; i < nx - 1; i++) for (let j = 0; j < rows - 1; j++) { const a = i * rows + j, b = a + 1, c = a + rows, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(colr, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
      // the ground beyond the track must face up: flip if the winding made normals point down
      const m = new T.Mesh(g, tMat); m.receiveShadow = !CHEAP; if (g.attributes.normal.getY(Math.floor(nx / 2) * rows + 11) < 0) { g.setIndex(idx.map((v, q) => (q % 3 === 1 ? idx[q + 1] : q % 3 === 2 ? idx[q - 1] : v))); g.computeVertexNormals(); }
      m.userData.x0 = x0; group.add(m); terrain.push(m);
    }
    // backdrop ridges: curtains that follow the descent
    const smoothY = x => { let s = 0; for (let k = -4; k <= 4; k++) s += trk.y(clamp(x + k * 60, 0, xEnd)); return s / 9; };
    const ridges = [];
    const layers = [{ z: -110, h: 38, amp: 46, f: 0.0052, c: 0 }, { z: -190, h: 70, amp: 70, f: 0.0035, c: 1 }, { z: -300, h: 110, amp: 100, f: 0.0024, c: 2 }, { z: -450, h: 150, amp: 130, f: 0.0016, c: 3 }];
    layers.forEach((L, li) => {
      const step = 8, n = Math.ceil((xEnd + 1200) / step), pos = new Float32Array(n * 2 * 3), cl = new Float32Array(n * 2 * 3), cc = col(th.ridge[L.c]), top = cc.clone().lerp(col(th.snow ? 0xffffff : (themeKey === 'snow' || themeKey === 'aurora' ? 0xe8f0ff : th.ridge[L.c])), (themeKey === 'snow' || themeKey === 'aurora' || themeKey === 'storm') ? 0.55 : 0.0), idx = [];
      for (let i = 0; i < n; i++) {
        const x = -400 + i * step, yb = smoothY(clamp(x, 0, xEnd)) + L.h, hh = yb + (fbm(x * L.f + li * 17, li * 3.3, 5) - 0.35) * L.amp * 1.6 + Math.pow(Math.abs(Math.sin(x * L.f * 1.7 + li)), 2.2) * L.amp * 0.5;
        pos.set([x, hh, L.z, x, hh - 380, L.z], i * 6); const t = clamp((hh - yb) / L.amp + 0.4, 0, 1), lc = cc.clone().lerp(top, t * t);
        cl.set([lc.r, lc.g, lc.b, cc.r * 0.6, cc.g * 0.6, cc.b * 0.6], i * 6);
        if (i < n - 1) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, fog: true })); m.frustumCulled = false; group.add(m); ridges.push(m);
    });
    // mesas for the canyon: tiered rock blocks in the near backdrop
    const SP = new MOD.Parts(), RP = new MOD.Parts(); // scenery: batched per chunk below
    const chunkParts = {};
    const partsFor = x => { const k = Math.floor(x / 120); return chunkParts[k] || (chunkParts[k] = new MOD.Parts()); };
    // trees, rocks, plants
    for (let x = 6; x < xEnd - 10; x += 2.6) {
      const dens = th.tdens;
      for (let side = 0; side < 3; side++) {
        if (rnd() > dens * (side === 0 ? 0.5 : side === 1 ? 1.1 : 0.5)) continue;
        const z = side === 0 ? -(TW + 1.4 + rnd() * 4) : side === 1 ? -(TW + 9 + rnd() * 44) : (TW + 2 + rnd() * 4.5);
        const xx = x + (rnd() - 0.5) * 2.4, y = gH(xx, z), Pp = partsFor(xx);
        if (z > 0) { if (rnd() < 0.5) MOD.rock(Pp, xx, y, z, 0.25 + rnd() * 0.3, rnd, th.rock); else MOD.rock(Pp, xx, y, z, 0.2 + rnd() * 0.2, rnd, th.edge); continue; }
        const s = side === 0 ? 0.35 + rnd() * 0.35 : 1.1 + rnd() * 1.4;
        if (side === 0) { if (rnd() < 0.55) MOD.rock(Pp, xx, y, z, 0.3 + rnd() * 0.55, rnd, th.rock); else if (th.trees === 'cactus') MOD.cactus(Pp, xx, y, z, 0.5 + rnd() * 0.4, rnd); else if (th.trees === 'crystal') MOD.crystal(Pp, xx, y, z, 0.4 + rnd() * 0.5, rnd, th.treeCols[0]); else MOD.pine(Pp, xx, y, z, s, rnd, th.treeCols[0], th.treeCols[1], th.trees === 'snowpine'); continue; }
        if (th.trees === 'pine') MOD.pine(Pp, xx, y, z, s * 1.2, rnd, th.treeCols[0], th.treeCols[1], false);
        else if (th.trees === 'snowpine') MOD.pine(Pp, xx, y, z, s * 1.2, rnd, th.treeCols[0], th.treeCols[1], true);
        else if (th.trees === 'cactus') { if (rnd() < 0.6) MOD.cactus(Pp, xx, y, z, s * 1.1, rnd); else MOD.rock(Pp, xx, y, z, s * 1.3, rnd, th.rock); }
        else if (th.trees === 'crystal') { const n = 2 + Math.floor(rnd() * 3); for (let q = 0; q < n; q++) MOD.crystal(Pp, xx + (rnd() - 0.5) * 1.6, y, z + (rnd() - 0.5) * 1.6, s * (0.6 + rnd() * 0.9), rnd, rnd() < 0.5 ? th.treeCols[0] : th.treeCols[1]); MOD.rock(Pp, xx, y, z + 0.5, s * 0.9, rnd, th.rock); }
        if (rnd() < 0.3) MOD.rock(Pp, xx + 1.2, gH(xx + 1.2, z + 1), z + 1, 0.5 + rnd() * 1.1, rnd, th.rock);
      }
      if (th.mesas && rnd() < 0.05) { const z = -(26 + rnd() * 40), y = gH(x, z); MOD.mesa(partsFor(x), x, y - 2, z, 7 + rnd() * 9, 12 + rnd() * 14, 6 + rnd() * 8, 0xb8603a, 0xc87848, rnd); }
      if (th.flowers && rnd() < 0.3) { const z = rnd() < 0.5 ? -(TW + 0.6 + rnd() * 4) : (TW + 0.8 + rnd() * 3), y = gH(x, z), Pp = partsFor(x); for (let q = 0; q < 4; q++) Pp.add(MOD.G.ico0, [0xffe14a, 0xffffff, 0xff7aa8, 0xb48cff][Math.floor(rnd() * 4)], MOD.M4(x + (rnd() - 0.5) * 1.4, y + 0.14, z + (rnd() - 0.5) * 1.4, 0, 0, 0, 0.1, 0.1, 0.1), 0.2, rnd); }
    }
    const sMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
    for (const k of Object.keys(chunkParts)) { const m = new T.Mesh(chunkParts[k].build(), sMat); m.castShadow = false; m.receiveShadow = false; group.add(m); }
    // track dressing: edge stakes, hay bales and chevrons before each jump, banners, gates, checkpoints
    const dress = new MOD.Parts();
    for (let x = 12; x < trk.finishX + 40; x += 14) { for (const z of [-TW + 0.2, TW - 0.2]) { const y = trk.y(x); dress.add(MOD.G.cyl, 0xe8e6e0, MOD.M4(x, y + 0.35, z, 0, 0, 0, 0.045, 0.7, 0.045), 0, rnd); dress.add(MOD.G.cyl, z < 0 ? 0xff7a1a : 0xff7a1a, MOD.M4(x, y + 0.66, z, 0, 0, 0, 0.06, 0.12, 0.06), 0, rnd); } }
    for (const j of trk.jumps) {
      for (const z of [-TW - 0.3, TW + 0.3]) for (let q = 0; q < 2; q++) { const xx = j.lipX - 1.5 - q * 1.1, y = trk.y(xx); dress.add(MOD.G.cyl, 0xe0b84a, MOD.M4(xx, y + 0.3, z, Math.PI / 2, 0, 0, 0.3, 0.8, 0.3), 0.15, rnd); }
      for (const z of [-TW - 0.9]) for (let q = 0; q < 3; q++) { const xx = j.landX + 4 + q * 0.7, y = trk.y(xx); dress.add(MOD.G.cyl, 0x2a2a2e, MOD.M4(xx, y + 0.28, z, Math.PI / 2, 0, 0, 0.3, 0.5, 0.3), 0.1, rnd); }
    }
    const dm = new T.Mesh(dress.build(), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true })); dm.castShadow = false; group.add(dm);
    const signs = [];
    for (const j of trk.jumps) { const g = MOD.chevron(0xffc21a); const x = j.rampX - 14; g.position.set(x, trk.y(x), -TW - 0.8); g.rotation.y = 0; g.rotation.z = trk.slope(x) * 0.0; group.add(g); signs.push(g); }
    // gates facing the camera: a banner on two posts behind the line
    function banner(x, text, color, flag, w = 9.5) {
      const g = new T.Group(), y = trk.y(x), post = MOD.std(0xdad6cc, { r: 0.6 });
      for (const dx of [-w / 2, w / 2]) { const p = MOD.mesh(new T.CylinderGeometry(0.14, 0.18, 6.4, 10), post); p.position.set(dx, 3.2, -2.6); g.add(p); }
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 192; const c = cv.getContext('2d');
      if (flag === 'check') { const s = 24; for (let i = 0; i * s < 1024; i++) for (let j = 0; j * s < 192; j++) { c.fillStyle = (i + j) % 2 ? '#15151a' : '#f4f4ef'; c.fillRect(i * s, j * s, s, s); } c.fillStyle = 'rgba(255,255,255,0.88)'; c.fillRect(150, 22, 724, 148); }
      else { const gr = c.createLinearGradient(0, 0, 0, 192); gr.addColorStop(0, '#' + col(color).getHexString()); gr.addColorStop(1, '#' + col(color).multiplyScalar(0.62).getHexString()); c.fillStyle = gr; c.fillRect(0, 0, 1024, 192); c.fillStyle = '#ffffffaa'; c.fillRect(0, 0, 1024, 12); c.fillRect(0, 180, 1024, 12); }
      c.font = 'bold 128px Fredoka, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 20; c.strokeStyle = '#26190c'; c.strokeText(text, 512, 100); c.fillStyle = '#fff6dc'; c.fillText(text, 512, 100);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const ban = new T.Mesh(new T.PlaneGeometry(w + 0.6, w * 192 / 1024 * 1.05), new T.MeshStandardMaterial({ map: tx, roughness: 0.7, side: T.DoubleSide })); ban.position.set(0, 5.2, -2.5); ban.castShadow = !CHEAP; g.add(ban);
      g.position.set(x, y, 0); g.userData.tx = tx; return g;
    }
    const gates = {};
    gates.start = banner(trk.startX + 2, 'START', 0xd23a2c, false); group.add(gates.start);
    gates.finish = banner(trk.finishX, 'FINISH', 0x222, 'check'); group.add(gates.finish);
    function lineAt(x, color, chk) { // a strip across the track, laid on the slope
      const w = new T.Mesh(new T.PlaneGeometry(0.9, TW * 2), chk ? new T.MeshBasicMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const q = c.getContext('2d'); for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) { q.fillStyle = (i + j) % 2 ? '#15151a' : '#f4f4ef'; q.fillRect(i * 16, j * 16, 16, 16); } const tx = new T.CanvasTexture(c); tx.magFilter = T.NearestFilter; return tx; })(), transparent: true, opacity: 0.95 }) : new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 }));
      w.rotation.x = -Math.PI / 2; w.rotation.z = 0; const s = trk.slope(x); const grp = new T.Group(); grp.add(w); grp.position.set(x, trk.y(x) + 0.05, 0); grp.rotation.z = s; return grp;
    }
    group.add(lineAt(trk.startX + 2, 0xffffff, false)); group.add(lineAt(trk.finishX, 0, true));
    const cps = trk.checkpoints.map((c, i) => { const g = MOD.flag(0x2a9a3a); g.position.set(c.x, trk.y(c.x), -TW + 0.3); const g2 = MOD.flag(0x2a9a3a); g2.position.set(c.x, trk.y(c.x), TW - 0.3); g.scale.setScalar(1); group.add(g, g2); dyn.flags.push(g.userData.flag, g2.userData.flag); return { x: c.x, flagA: g, flagB: g2, banner: null, reached: false }; });
    // checkpoint banner
    for (const c of cps) { const b = banner(c.x, 'CHECKPOINT', 0x2a9a3a, false, 8); b.scale.setScalar(0.8); group.add(b); c.banner = b; }
    // coins: one instanced mesh
    const cn = trk.coins.length, cg = (() => { const Pc = new MOD.Parts(); Pc.add(new T.CylinderGeometry(0.34, 0.34, 0.07, 22).rotateX(Math.PI / 2), 0xffc21a, new T.Matrix4(), 0); Pc.add(new T.TorusGeometry(0.31, 0.04, 6, 22), 0xfff0a0, new T.Matrix4(), 0); Pc.add(new T.BoxGeometry(0.1, 0.34, 0.1), 0xb87a10, MOD.M4(0, 0, 0.04, 0, 0, 0.35), 0); Pc.add(new T.BoxGeometry(0.1, 0.34, 0.1), 0xb87a10, MOD.M4(0, 0, -0.04, 0, 0, 0.35), 0); return Pc.build(); })();
    const coinMesh = new T.InstancedMesh(cg, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.85, emissive: 0x6a4000, emissiveIntensity: 0.55 }), Math.max(1, cn)); coinMesh.frustumCulled = false; coinMesh.castShadow = false; group.add(coinMesh);
    const coins = trk.coins.map(c => ({ x: c.x, y: c.y, taken: false, t: rnd() * 6 }));
    // clouds
    const cloudMat = new T.MeshLambertMaterial({ color: th.night ? 0x30405a : (themeKey === 'storm' ? 0x5a6470 : 0xffffff), emissive: th.night ? 0x0a1224 : (themeKey === 'storm' ? 0x10151c : 0x666a70), transparent: true, opacity: th.night ? 0.5 : 0.92, fog: true });
    for (let x = -200; x < xEnd + 800; x += 150 + rnd() * 130) {
      const Pc = new MOD.Parts(), n = 4 + Math.floor(rnd() * 4), z = -200 - rnd() * 220, y = smoothY(clamp(x, 0, xEnd)) + 90 + rnd() * 90;
      for (let q = 0; q < n; q++) Pc.add(MOD.G.sph, 0xffffff, MOD.M4((q - n / 2) * 18 + (rnd() - 0.5) * 8, rnd() * 8, rnd() * 14, 0, 0, 0, 20 + rnd() * 14, 9 + rnd() * 6, 14 + rnd() * 8), 0, rnd);
      const m = new T.Mesh(Pc.build(), cloudMat); m.position.set(x, y, z); m.userData.v = 0.4 + rnd() * 0.8; group.add(m); dyn.clouds.push(m);
    }
    // lava rivers for the volcano: glowing strips in the ground beside the track
    if (th.lava) {
      const lm = new T.MeshBasicMaterial({ color: 0xff6a1a, fog: true });
      for (let x = 20; x < xEnd - 40; x += 70 + rnd() * 80) { const len = 30 + rnd() * 40, z = -(TW + 6 + rnd() * 16), g = new T.PlaneGeometry(len, 2.6 + rnd() * 2, 14, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const wx = x + p.getX(i); p.setZ(i, gH(wx, z + p.getY(i)) + 0.12 - 0); p.setX(i, wx); p.setY(i, 0); } p.needsUpdate = true; const m = new T.Mesh(g, lm); const pos = g.attributes.position; for (let i = 0; i < pos.count; i++) { const wz = z + (i < 15 ? -1 : (i < 30 ? 0 : 1)) * 1.6; } m.rotation.x = 0; group.add(m); }
      // simpler and reliable: glowing pools as flat discs on the near ground behind the track
      for (let x = 30; x < xEnd - 40; x += 55 + rnd() * 60) { const z = -(TW + 5 + rnd() * 22), r = 2.5 + rnd() * 4, d = new T.Mesh(new T.CircleGeometry(r, 18), new T.MeshBasicMaterial({ color: rnd() < 0.5 ? 0xff7a1a : 0xffa030 })); d.rotation.x = -Math.PI / 2; d.position.set(x, gH(x, z) + 0.2, z); group.add(d); dyn.lava.push(d); }
    }
    // weather: snow / embers / rain around the camera
    let weather = null;
    if (th.snowfall || th.embers || th.rain) {
      const N = th.rain ? 500 : 420, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) { pos[i * 3] = (rnd() - 0.5) * 70; pos[i * 3 + 1] = rnd() * 30 - 8; pos[i * 3 + 2] = (rnd() - 0.5) * 50 - 6; vel[i * 3] = (rnd() - 0.5) * 1.5; vel[i * 3 + 1] = th.embers ? 0.8 + rnd() * 2 : (th.rain ? -(18 + rnd() * 8) : -(1.2 + rnd() * 1.4)); vel[i * 3 + 2] = (rnd() - 0.5) * 0.6; }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
      const pm = new T.PointsMaterial({ size: th.rain ? 0.14 : th.embers ? 0.32 : 0.28, map: glowTex(th.embers ? 'rgba(255,170,60,1)' : th.rain ? 'rgba(200,220,255,0.9)' : 'rgba(255,255,255,1)'), transparent: true, depthWrite: false, blending: th.embers ? T.AdditiveBlending : T.NormalBlending, opacity: th.rain ? 0.55 : 0.9, fog: false });
      weather = new T.Points(g, pm); weather.frustumCulled = false; group.add(weather); dyn.weather = { pts: weather, vel, N, rain: !!th.rain, emb: !!th.embers };
    }
    // aurora: wavy additive ribbons far behind
    if (th.aurora) {
      const rs = [];
      [[0x40ffa0, 0x20c0ff, 300, 120], [0x8a60ff, 0x30ffb0, 380, 160], [0x30ffc8, 0x4080ff, 250, 90]].forEach(([c1, c2, z, h], i) => {
        const g = new T.PlaneGeometry(1400, h, 60, 6), cs = new Float32Array(g.attributes.position.count * 4), p = g.attributes.position, a = col(c1), b = col(c2);
        for (let k = 0; k < p.count; k++) { const v = (p.getY(k) / h + 0.5), al = Math.pow(Math.sin(v * Math.PI), 1.4) * 0.55; const cc = a.clone().lerp(b, v); cs[k * 4] = cc.r; cs[k * 4 + 1] = cc.g; cs[k * 4 + 2] = cc.b; cs[k * 4 + 3] = al; }
        g.setAttribute('color', new T.BufferAttribute(cs, 4)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide })); m.userData = { z, h, i, base: Float32Array.from(p.array) }; m.frustumCulled = false; group.add(m); rs.push(m);
      });
      dyn.aurora = rs;
    }
    group.userData = { th, gH, gates, cps, coins, coinMesh, dyn, ridges, signs, terrain, themeKey };
    return { group, th, gH, gates, cps, coins, coinMesh, dyn, ridges, signs, terrain, banner, trk };
  }

  // per-frame upkeep (camera x for the sky and weather, time for flags and coins)
  const _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _e = new T.Euler();
  function update(W, t, dt, cam, bikeX) {
    const { coins, coinMesh, dyn } = W;
    for (let i = 0; i < coins.length; i++) {
      const c = coins[i]; const vis = !c.taken && Math.abs(c.x - bikeX) < 120; _e.set(0, t * 3 + c.t, 0); _q.setFromEuler(_e); _p.set(c.x, c.y + Math.sin(t * 2 + c.t) * 0.08, 0); _s.setScalar(vis ? 1 : 0); _m.compose(_p, _q, _s); coinMesh.setMatrixAt(i, _m);
    }
    coinMesh.instanceMatrix.needsUpdate = true;
    for (const f of dyn.flags) { const p = f.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, Math.sin(t * 5 + x * 3) * 0.12 * (x + 0.9)); } p.needsUpdate = true; }
    for (const m of dyn.clouds) m.position.x += m.userData.v * dt;
    if (dyn.aurora) for (const m of dyn.aurora) { const p = m.geometry.attributes.position, b = m.userData.base; for (let k = 0; k < p.count; k++) { const x = b[k * 3], y = b[k * 3 + 1]; p.setY(k, y + Math.sin(x * 0.012 + t * 0.35 + m.userData.i) * 26 + Math.sin(x * 0.03 - t * 0.5) * 8); } p.needsUpdate = true; m.position.set(cam.x + 80, cam.y + 55 + m.userData.i * 22, -m.userData.z); }
    for (const d of dyn.lava) d.material.color.setHSL(0.07 + 0.02 * Math.sin(t * 2 + d.position.x), 1, 0.5 + 0.08 * Math.sin(t * 3 + d.position.x));
    if (dyn.weather) { const { pts, vel, N, rain, emb } = dyn.weather, p = pts.geometry.attributes.position; for (let i = 0; i < N; i++) { let x = p.getX(i) + vel[i * 3] * dt, y = p.getY(i) + vel[i * 3 + 1] * dt, z = p.getZ(i) + vel[i * 3 + 2] * dt; if (rain) x -= 6 * dt; const cx = cam.x, cy = cam.y; if (y < cy - 12) y += 30; if (y > cy + 18) y -= 30; if (x < cx - 38) x += 76; if (x > cx + 38) x -= 76; if (!rain && !emb) x += Math.sin(t + i) * 0.01; p.setXYZ(i, x, y, z); } p.needsUpdate = true; }
  }

  // sky: the background, the sun or moon, and the lights
  function dress(scene, sceneCam, th, themeKey, CHEAP) {
    scene.background = skyTex(th); scene.fog = new T.FogExp2(th.fog, th.fogD);
    const hemi = new T.HemisphereLight(th.hemi[0], th.hemi[1], th.hemi[2]), sun = new T.DirectionalLight(th.sun, th.sunI);
    sun.castShadow = !CHEAP; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 16, bottom: -12, near: 1, far: 120 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; scene.add(hemi, sun, sun.target);
    return { hemi, sun };
  }
  window.WORLD = { STAGES, THEMES, build, update, dress, TW, fbm, glowTex };
})();
