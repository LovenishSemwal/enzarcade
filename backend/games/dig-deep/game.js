// PROTOTYPE - NOT FOR PRODUCTION
// Question: is one more block deeper, with the tank nearly dry and a rare ore glinting, a gamble players keep taking?
// Date: 2026-11-26
// Screen, saving, controls, sound, and the 3D mine that shows what the rules in sim.js are doing.
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => (typeof CONFIG[k] === 'object' ? CONFIG[k].value : CONFIG[k]) });
const P = tune;
const STEP = 1 / 60, W = 1280, H = 720;
const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", Arial, sans-serif';
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const CHEAP = params.get('render') === 'cheap';
const events = []; // window.game.events
let vseed = 41;
function vr() { vseed = (vseed + 0x6D2B79F5) | 0; let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); };

// ---- Screen ---------------------------------------------------------------------------------
const stage = document.getElementById('stage'), worldCanvas = document.getElementById('world'), canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const T = THREE, MOD = window.MODELS;
const renderer = new T.WebGLRenderer({ canvas: worldCanvas, antialias: !CHEAP });
renderer.shadowMap.enabled = !CHEAP; renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(42, W / H, 0.5, 300);
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H), cw = Math.round(W * k), ch = Math.round(H * k);
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px'; stage.style.marginTop = Math.max(0, Math.floor((innerHeight - ch) / 2)) + 'px';
  const r = k * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; ctx.setTransform(r, 0, 0, r, 0, 0);
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(2, devicePixelRatio || 1)); renderer.setSize(cw, ch, false); worldCanvas.style.width = cw + 'px'; worldCanvas.style.height = ch + 'px';
}
addEventListener('resize', fit); fit();

// ---- Saved in this browser, no login ------------------------------------------------------------
const SAVE_KEY = 'dig-deep-save-v1';
let stored = null;
try { stored = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* private mode */ }
let muted = !!(stored && stored.muted), saveT = 0;
if (params.get('seed')) CONFIG.seed = Number(params.get('seed'));
let S = SIM.create(stored && stored.game, P);
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ game: SIM.toSave(S), muted })); } catch (e) { /* private mode */ } }
addEventListener('pagehide', () => persist());

// ---- Controls: arrows or WASD, or drag anywhere for a joystick ----------------------------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code);
let stick = null, buttons = [];
const taps = [];
function button(x, y, w, h, fn) { buttons.push({ x, y, w, h, fn }); }
const hitButton = p => { for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; } return null; };
const toHud = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
addEventListener('keydown', e => { startAudio(); if (!e.repeat) { down.add(e.code); hit.add(e.code); } if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => down.delete(e.code));
canvas.addEventListener('pointerdown', e => {
  startAudio(); e.preventDefault();
  const p = toHud(e), b = hitButton(p);
  if (b) { taps.push(b); return; }
  if (!stick) { stick = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } }
});
canvas.addEventListener('pointermove', e => {
  if (!stick || stick.id !== e.pointerId) return;
  const p = toHud(e); stick.x = p.x; stick.y = p.y;
  const dx = p.x - stick.ox, dy = p.y - stick.oy, d = Math.hypot(dx, dy);
  if (d > 90) { stick.ox += dx * (1 - 90 / d); stick.oy += dy * (1 - 90 / d); }
});
const endStick = e => { if (stick && stick.id === e.pointerId) stick = null; };
addEventListener('pointerup', endStick); addEventListener('pointercancel', endStick);
addEventListener('blur', () => { down.clear(); stick = null; });
function readInput() {
  let x = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
  let y = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') || down.has('Space') ? 1 : 0);
  if (stick) { const dx = (stick.x - stick.ox) / 60, dy = (stick.y - stick.oy) / 60; if (Math.hypot(dx, dy) > 0.25) { x = Math.abs(dx) > 0.35 ? clamp(dx, -1, 1) : 0; y = Math.abs(dy) > 0.45 ? Math.sign(dy) : 0; } }
  return { x, y };
}

// ---- Sound: CC0 recordings (assets/audio/CREDITS.md) ----------------------------------------------
const SOUND_FILES = { drill: 3, ore: 2, coin: 1, cash: 1, land: 2, hurt: 2, gas: 1, lava: 1, warn: 1, upgrade: 1, click: 1, buzz: 1, win: 1, tow: 1, revive: 1, refill: 1, hard: 1 };
const SOUND_VOL = { drill: 0.38, ore: 0.5, coin: 0.32, cash: 0.55, land: 0.5, hurt: 0.6, gas: 0.85, lava: 0.5, warn: 0.45, upgrade: 0.7, click: 0.45, buzz: 0.4, win: 0.8, tow: 0.7, revive: 0.75, refill: 0.6, hard: 0.5 };
const SOUND_GAP = { drill: 0.09, ore: 0.05, coin: 0.04, land: 0.15, hurt: 0.2, lava: 0.5, warn: 1.2, hard: 0.5 };
const LOOPS = ['engine', 'thrust', 'whine'];
const names = []; for (const [k, n] of Object.entries(SOUND_FILES)) for (let i = 1; i <= n; i++) names.push(n === 1 ? k : k + i);
names.push(...LOOPS.map(l => 'loop-' + l));
const url = n => `assets/audio/${n}.mp3`;
const raw = {};
const fetched = location.protocol === 'file:' ? Promise.resolve(false) : Promise.all(names.map(n => fetch(url(n)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => { raw[n] = b; }))).then(() => true, () => false);
let audio = null, voices = 0, adMuted = false;
const buffers = {}, elements = {}, lastSfx = {}, music = {}, loops = {};
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume; out.connect(ac.destination); audio = { ac, out, mode: 'loading' };
    const useElements = () => { for (const n of names) { const el = new Audio(url(n)); el.preload = 'auto'; elements[n] = el; } for (const l of LOOPS) { const el = elements['loop-' + l]; el.loop = true; el.volume = 0; loops[l] = { el, vol: 0 }; } audio.mode = 'elements'; };
    fetched.then(ok => {
      if (!ok) { useElements(); return; }
      Promise.all(names.map(n => ac.decodeAudioData(raw[n].slice(0)).then(b => { buffers[n] = b; }))).then(() => {
        for (const l of LOOPS) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buffers['loop-' + l]; src.loop = true; g.gain.value = 0; src.connect(g).connect(out); src.start(); loops[l] = { src, g, vol: 0 }; }
        audio.mode = 'buffers';
      }, useElements);
    });
    for (const k of ['surface', 'deep']) { const el = new Audio(); el.src = url('music-' + k); el.loop = true; el.preload = 'none'; el.volume = 0; music[k] = el; }
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
  updateMusic();
}
function sfx(name, { vol = 1, rate = 0, delay = 0 } = {}) {
  if (!audio || muted || adMuted || audio.mode === 'loading') return;
  const now = clock.now(), gap = SOUND_GAP[name] || 0;
  if (!delay && lastSfx[name] && now - lastSfx[name] < gap) return;
  lastSfx[name] = now;
  const n = SOUND_FILES[name]; if (!n) return;
  const file = n === 1 ? name : name + (1 + Math.floor(vr() * n)), r = rate || (n > 1 ? 0.93 + vr() * 0.14 : 1), v = vol * SOUND_VOL[name];
  if (audio.mode === 'buffers') {
    const b = buffers[file]; if (!b || voices > 22) return;
    const src = audio.ac.createBufferSource(), g = audio.ac.createGain(); src.buffer = b; src.playbackRate.value = r; g.gain.value = v; src.connect(g).connect(audio.out); voices++; src.onended = () => { voices--; }; src.start(audio.ac.currentTime + delay);
  } else { const el = elements[file]; if (!el) return; const go = () => { const c = el.cloneNode(); c.volume = clamp(v * tune.volume, 0, 1); c.playbackRate = r; c.play().catch(() => {}); }; delay ? setTimeout(go, delay * 1000) : go(); }
}
function setLoop(name, vol, rate = 1) { // engine, thruster and drill whine follow the rig
  const l = loops[name]; if (!l) return;
  const v = muted || adMuted || document.hidden ? 0 : vol; l.vol = lerp(l.vol, v, 0.2);
  if (l.g) { l.g.gain.value = l.vol; l.src.playbackRate.value = rate; }
  else if (l.el) { l.el.volume = clamp(l.vol * tune.volume, 0, 1); l.el.playbackRate = clamp(rate, 0.5, 2); if (l.vol > 0.01 && l.el.paused) l.el.play().catch(() => {}); if (l.vol <= 0.01 && !l.el.paused) l.el.pause(); }
}
function updateMusic() {
  if (!audio) return;
  const want = S.rig.y < -14 ? 'deep' : 'surface', hidden = document.visibilityState === 'hidden';
  for (const [k, el] of Object.entries(music)) {
    const on = k === want && !muted && !adMuted && !hidden;
    el.volume = on ? clamp(0.2 * tune.volume, 0, 1) : 0;
    if (on && el.paused) el.play().catch(() => {});
    if (!on && !el.paused) el.pause();
  }
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = muted || adMuted ? 0 : tune.volume; updateMusic(); persist(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); stick = null; down.clear(); } updateMusic(); });

// ---- The world ----------------------------------------------------------------------------------
const world = new T.Scene();
const SKY = new T.Color(0x8fd3ff), DEEP = new T.Color(0x07050a);
world.background = SKY.clone(); world.fog = new T.Fog(0x8fd3ff, 30, 90);
const hemi = new T.HemisphereLight(0xffffff, 0x8a6a4a, 1.5); world.add(hemi);
const sun = new T.DirectionalLight(0xfff0d6, 1.7);
sun.castShadow = !CHEAP; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006;
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 14, bottom: -14, near: 1, far: 60 });
world.add(sun, sun.target);
const headlight = new T.PointLight(0xfff0c8, 0, 15, 1.4); world.add(headlight);
const { COLS, ROWS } = SIM;
const cellX = c => c + 0.5, cellY = r => -r - 0.5;

// The surface: grass beyond the mine, the Depot, trees, hills, clouds.
const surface = new T.Group(); world.add(surface);
{
  const grass = MOD.M(0x7cc85a), soilSide = MOD.M(0x6b4527);
  for (const [x0, x1] of [[-60, 0], [COLS, COLS + 60]]) {
    const w = x1 - x0, m = new T.Mesh(new T.BoxGeometry(w, 0.4, 30), grass); m.position.set((x0 + x1) / 2, -0.2, -13); m.receiveShadow = true; surface.add(m);
  }
  const back = new T.Mesh(new T.BoxGeometry(COLS, 0.4, 28.5), grass); back.position.set(COLS / 2, -0.2, -15.3); back.receiveShadow = true; surface.add(back);
  // rock either side of the mine, all the way down: the edges of the mine shaft
  for (const L of SIM.LAYERS) {
    const next = SIM.LAYERS[SIM.LAYERS.indexOf(L) + 1], h = (next ? next.from : ROWS) - L.from;
    const mat = new T.MeshLambertMaterial({ color: new T.Color(MOD.ROCK[L.mat]).multiplyScalar(0.62), map: MOD.rockTex });
    for (const [x0, x1] of [[-40, 0], [COLS, COLS + 40]]) { const m = new T.Mesh(new T.BoxGeometry(x1 - x0, h, 3), mat); m.position.set((x0 + x1) / 2, -L.from - h / 2, -0.95); surface.add(m); m.receiveShadow = true; }
  }
  const lip = MOD.M(0x5a8f3a); for (const x of [-0.25, COLS + 0.25]) { const m = new T.Mesh(new T.BoxGeometry(0.5, 0.42, 1.2), lip); m.position.set(x, 0.01, 0); surface.add(m); }
  void soilSide;
  const dep = MOD.depot(); surface.add(dep);
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) { const x = i < 13 ? -3 - r() * 30 : COLS + 2 + r() * 30, t = r() < 0.5 ? MOD.tree([0x51cf66, 0x40c057, 0x69db7c][i % 3]) : MOD.pine(); t.position.set(x, 0, -2 - r() * 12); t.scale.setScalar(0.9 + r() * 0.6); surface.add(t); }
  for (let i = 0; i < 8; i++) { const t = MOD.pine(0x37b24d); t.position.set(7 + i * 2.2 + r(), 0, -6 - r() * 6); t.scale.setScalar(0.8 + r() * 0.4); surface.add(t); }
  for (let i = 0; i < 9; i++) { const m = MOD.mountain(8 + r() * 10, [0x6c8fb0, 0x7c9cbc, 0x5e7f9e][i % 3]); m.position.set(-30 + i * 11 + r() * 4, 0, -34 - r() * 8); surface.add(m); }
  for (let i = 0; i < 6; i++) { const c = MOD.cloud(); c.position.set(-20 + i * 13, 12 + r() * 5, -24 - r() * 8); c.scale.setScalar(1.4 + r()); c.userData.v = 0.3 + r() * 0.4; surface.add(c); c.userData.cloud = true; }
  for (let i = 0; i < 5; i++) { const p = MOD.rockPile(0x8a8f99); p.position.set(COLS + 2 + i * 6 + r() * 3, 0, -1.5 - r() * 3); surface.add(p); }
}

// The mine, in chunks of 8 rows; a chunk is rebuilt when a block in it is dug.
const CH = 8, chunks = new Map(), dirty = new Set();
const rockMat = new T.MeshLambertMaterial({ map: MOD.rockTex });
const lavaMat = new T.MeshLambertMaterial({ color: 0xff5a12, emissive: 0xff3a00, emissiveIntensity: 0.9, map: MOD.rockTex });
const heartMat = new T.MeshLambertMaterial({ color: 0xffd36a, emissive: 0xff9a20, emissiveIntensity: 0.8, map: MOD.rockTex });
const grassMat = MOD.M(0x7cc85a);
const _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _c = new T.Color();
function cellColor(cl, r, c) {
  _c.setHex(cl.lava ? MOD.ROCK.lava : MOD.ROCK[cl.mat]);
  const n = ((r * 73856093) ^ (c * 19349663)) >>> 0, j = ((n % 1000) / 1000 - 0.5) * 0.14;
  _c.offsetHSL(0, 0, j);
  if (cl.gas) _c.lerp(new T.Color(0x9bbf3a), 0.24); // gas pockets read as sickly green-tinged rock
  return _c;
}
function buildChunk(k) {
  const g = new T.Group(); g.userData.k = k;
  const r0 = k * CH, r1 = Math.min(ROWS, r0 + CH), groups = { rock: [], lava: [], heart: [] }, gems = {}, grass = [];
  for (let r = r0; r < r1; r++) for (let c = 0; c < COLS; c++) {
    const cl = S.cells[r * COLS + c]; if (!cl) continue;
    (cl.lava ? groups.lava : cl.mat === 'heart' ? groups.heart : groups.rock).push([r, c, cl]);
    if (cl.ore) (gems[cl.ore] || (gems[cl.ore] = [])).push([r, c]);
    if (r === 0 && cl.mat === 'loam') grass.push(c);
  }
  const geo = MOD.blockGeo();
  for (const [key, list] of Object.entries(groups)) {
    if (!list.length) continue;
    const im = new T.InstancedMesh(geo, key === 'lava' ? lavaMat : key === 'heart' ? heartMat : rockMat, list.length);
    list.forEach(([r, c, cl], i) => {
      _p.set(cellX(c), cellY(r) - (cl.lava ? 0.08 : 0), 0); _s.set(1, cl.lava ? 0.84 : 1, 1); _q.identity(); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m);
      im.setColorAt(i, cellColor(cl, r, c));
    });
    im.castShadow = false; im.receiveShadow = true; g.add(im);
  }
  for (const [ore, list] of Object.entries(gems)) {
    const im = new T.InstancedMesh(MOD.gemGeo(ore), MOD.gemMat(ore, SIM.ORES[ore].color), list.length * 3);
    let i = 0;
    for (const [r, c] of list) for (let j = 0; j < 3; j++) {
      const n = (r * 31 + c * 17 + j * 7) % 97;
      _p.set(cellX(c) + [-0.22, 0.18, 0.02][j] + (n % 7 - 3) * 0.02, cellY(r) + [0.16, 0.1, -0.2][j], 0.5); _e.set(n * 0.3, n * 0.7, n * 0.11); _q.setFromEuler(_e); _s.setScalar([1.1, 0.85, 0.95][j]); _m.compose(_p, _q, _s); im.setMatrixAt(i++, _m);
    }
    g.add(im); g.userData.gems = (g.userData.gems || []).concat(im);
  }
  if (grass.length) {
    const im = new T.InstancedMesh(MOD.roundBox(1.0, 0.2, 1.04, 0.08), grassMat, grass.length);
    grass.forEach((c, i) => { _p.set(cellX(c), 0.02, 0); _q.identity(); _s.set(1, 1, 1); _m.compose(_p, _q, _s); im.setMatrixAt(i, _m); });
    im.receiveShadow = true; g.add(im);
  }
  // the back wall, seen wherever rock has been dug away, in its layer's darker colour
  for (let r = r0; r < r1; r++) {
    const L = SIM.layerAt(r), m = new T.Mesh(rowWallGeo, wallMat(L.id)); m.position.set(COLS / 2, cellY(r), -0.5); m.receiveShadow = true; g.add(m);
  }
  return g;
}
const rowWallGeo = new T.PlaneGeometry(COLS, 1.001);
const wallMats = {};
function wallMat(id) { return wallMats[id] || (wallMats[id] = new T.MeshLambertMaterial({ color: MOD.WALL[id], map: MOD.rockTex })); }
function disposeChunk(g) { for (const o of g.children) if (o.isInstancedMesh) o.dispose(); }
function markDirty(r) { dirty.add(Math.floor(r / CH)); if (r % CH === 0) dirty.add(Math.floor(r / CH) - 1); if (r % CH === CH - 1) dirty.add(Math.floor(r / CH) + 1); }
function syncChunks() {
  const row = Math.max(0, -camAt.y), k0 = Math.floor(row / CH) - 2, k1 = Math.floor(row / CH) + 3;
  for (const [k, g] of chunks) if (k < k0 - 1 || k > k1 + 1) { world.remove(g); disposeChunk(g); chunks.delete(k); }
  for (let k = Math.max(0, k0); k <= Math.min(Math.floor((ROWS - 1) / CH), k1); k++) {
    if (chunks.has(k) && !dirty.has(k)) continue;
    if (chunks.has(k)) { world.remove(chunks.get(k)); disposeChunk(chunks.get(k)); }
    const g = buildChunk(k); chunks.set(k, g); world.add(g);
  }
  dirty.clear();
}
function rebuildAll() { for (const [, g] of chunks) { world.remove(g); disposeChunk(g); } chunks.clear(); }

// The crack decal on the block being drilled.
const crack = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: MOD.crackTex[0], transparent: true, depthWrite: false }));
crack.renderOrder = 3; crack.visible = false; world.add(crack);
// A "too hard" marker: a red frame on rock the drill cannot cut.
const hardMark = new T.Mesh(new T.RingGeometry(0.42, 0.5, 4, 1), new T.MeshBasicMaterial({ color: 0xff4040, transparent: true })); hardMark.rotation.z = Math.PI / 4; hardMark.visible = false; world.add(hardMark);

// The rig.
const rigModel = MOD.rig(); world.add(rigModel);
let rigShake = 0;

// ---------- particles: rock flakes, sparks, smoke, flames ----------
const flakeGeo = new T.BoxGeometry(0.12, 0.12, 0.12), bits = [];
for (let i = 0; i < 260; i++) { const m = new T.Mesh(flakeGeo, new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, emissive: 0x000000 })); m.visible = false; world.add(m); bits.push({ m, life: 0 }); }
let bitNext = 0;
function burst(x, y, z, n, colors, speed, up, size = 1, life = 0.8, gravity = 14, glowing = false) {
  for (let i = 0; i < n; i++) {
    const b = bits[bitNext = (bitNext + 1) % bits.length];
    Object.assign(b, { x, y, z, vx: (vr() - 0.5) * speed, vy: up * (0.3 + vr()), vz: 0.6 + vr() * speed * 0.3, life: life * (0.6 + vr() * 0.6), g: gravity, spin: 4 + vr() * 10 });
    const col = colors[Math.floor(vr() * colors.length)]; b.m.material.color.setHex(col); b.m.material.emissive.setHex(glowing ? col : 0); b.m.scale.setScalar(size * (0.5 + vr() * 0.8)); b.m.visible = true;
  }
}
const puffs = [], puffGeo = new T.SphereGeometry(0.3, 8, 6);
function smoke(x, y, z, color = 0xd9d4cc, s = 1, life = 1.2) { const m = new T.Mesh(puffGeo, new T.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(s); world.add(m); puffs.push({ m, life, max: life }); }
function updateFx(dt) {
  for (const b of bits) { if (b.life <= 0) continue; b.life -= dt; if (b.life <= 0) { b.m.visible = false; continue; } b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.spin * dt; b.m.rotation.y += b.spin * 0.7 * dt; b.m.material.opacity = Math.min(1, b.life * 3); }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life -= dt; p.m.position.y += dt * 0.9; p.m.scale.multiplyScalar(1 + dt * 1.2); p.m.material.opacity = Math.max(0, p.life / p.max * 0.55); if (p.life <= 0) { world.remove(p.m); p.m.material.dispose(); puffs.splice(i, 1); } }
}

// ---------- keeping the 3D scene in step with the rules ----------
const camAt = new T.Vector3(10, -2, 0);
let lightK = 1;
function syncWorld(dt) {
  const g = S.rig, u = rigModel.userData, t = S.t;
  rigShake = Math.max(0, rigShake - dt * 3);
  const drilling = g.drilling && !g.drilling.blocked;
  rigModel.position.set(g.x + (drilling ? (vr() - 0.5) * 0.04 : 0) + (vr() - 0.5) * rigShake * 0.2, g.y + (drilling ? (vr() - 0.5) * 0.03 : 0), 0);
  // face left or right; the drill arm points where it is cutting
  const face = g.face < 0 ? Math.PI : 0; rigModel.rotation.y = lerp(rigModel.rotation.y, face, 1 - Math.exp(-dt * 14));
  const armAim = drilling && g.drilling.dir === 'down' ? -Math.PI / 2 : drilling ? 0 : -0.55;
  u.arm.rotation.z = lerp(u.arm.rotation.z, armAim, 1 - Math.exp(-dt * 12));
  u.bit.rotation.x += dt * (drilling ? 30 : 2);
  u.flames.visible = g.thrust; u.flames.children.forEach((f, i) => { f.scale.y = 0.8 + Math.abs(Math.sin(t * 40 + i)) * 0.5; });
  u.body.rotation.z = lerp(u.body.rotation.z, g.ground ? 0 : clamp(-g.vx * 0.04, -0.2, 0.2), 1 - Math.exp(-dt * 8));
  if (g.thrust && vr() < 0.5) smoke(g.x - g.face * 0.18 + (vr() - 0.5) * 0.3, g.y - 0.75, 0.2, 0xffb36b, 0.35, 0.45);
  if (g.lavaT > 0 && vr() < 0.4) smoke(g.x + (vr() - 0.5) * 0.6, g.y + 0.2, 0.3, 0x3a3434, 0.6, 1);
  // the crack on the block being drilled, and dust from the bit
  if (g.drilling) {
    const d = g.drilling, cl = SIM.cellAt(S, d.r, d.c);
    if (d.blocked) { crack.visible = false; hardMark.visible = true; hardMark.position.set(cellX(d.c), cellY(d.r), 0.56); hardMark.material.opacity = 0.6 + Math.sin(t * 12) * 0.4; }
    else {
      hardMark.visible = false; crack.visible = true; crack.position.set(cellX(d.c), cellY(d.r), 0.57);
      crack.material.map = MOD.crackTex[clamp(Math.floor(d.k * 4), 0, 3)]; crack.material.needsUpdate = true;
      if (cl && vr() < 0.5) { const col = cellColor(cl, d.r, d.c).getHex(); burst(cellX(d.c) + (d.dir === 'down' ? (vr() - 0.5) * 0.6 : -Math.sign(cellX(d.c) - g.x) * 0.45), cellY(d.r) + (d.dir === 'down' ? 0.5 : (vr() - 0.5) * 0.5), 0.45, 1, [col, 0xd8c8b0], 3, 3, 0.9, 0.5); }
    }
  } else { crack.visible = false; hardMark.visible = false; }
  // light: daylight fades as the rig goes down; the headlight takes over
  const depthK = clamp(-g.y / 30, 0, 1);
  lightK = lerp(lightK, 1 - depthK, 1 - Math.exp(-dt * 3));
  hemi.intensity = 0.55 + 0.95 * lightK; sun.intensity = 1.7 * lightK;
  headlight.intensity = 45 * (1 - lightK) + 2; headlight.position.set(g.x + g.face * 0.6, g.y + 0.6, 2.2);
  world.background.copy(SKY).lerp(DEEP, 1 - lightK); world.fog.color.copy(world.background);
  world.fog.near = lerp(30, 14, 1 - lightK); world.fog.far = lerp(90, 34, 1 - lightK);
  lavaMat.emissiveIntensity = 0.75 + Math.sin(t * 3) * 0.2; heartMat.emissiveIntensity = 0.7 + Math.sin(t * 2) * 0.3;
  // ore glints when the rig is near
  for (const [, ch] of chunks) for (const im of ch.userData.gems || []) im.material.emissiveIntensity = 0.25 + Math.max(0, Math.sin(t * 4 + ch.userData.k)) * 0.35;
  for (const c of surface.children) if (c.userData.cloud) { c.position.x += c.userData.v * dt; if (c.position.x > 80) c.position.x = -40; }
}

// ---------- camera ----------
function updateCamera(dt, title = false) {
  const g = S.rig, snap = params.get('manual') === '1';
  const want = title ? new T.Vector3(9 + Math.sin(clock.now() * 0.15) * 2, 1.2, 0) : new T.Vector3(clamp(g.x, 8, COLS - 8), g.y + 0.8, 0);
  camAt.lerp(want, snap ? 1 : 1 - Math.exp(-dt * 6));
  const dist = title ? 17 : 13.5;
  camera.position.set(camAt.x, camAt.y + 2.2, dist); camera.lookAt(camAt.x, camAt.y - 0.3, 0);
  sun.position.set(camAt.x - 6, camAt.y + 18, 12); sun.target.position.set(camAt.x, camAt.y, 0);
}
const projV = new T.Vector3();
function toScreen(x, y, z = 0.5) { projV.set(x, y, z).project(camera); return { x: (projV.x + 1) / 2 * W, y: (1 - projV.y) / 2 * H, front: projV.z < 1 }; }

// ---------- ore icons for the HUD, drawn from the real gem models ----------
const icons = {};
function makeIcons() {
  const size = 96, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size);
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x555566, 1.6)); const d = new T.DirectionalLight(0xffffff, 2); d.position.set(-2, 3, 4); sc.add(d);
  const cam = new T.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 0.25, 1.4); cam.lookAt(0, 0, 0);
  for (const ore of SIM.ORE_LIST) {
    const g = new T.Group();
    for (const [x, y, s, a] of [[-0.12, 0.06, 1.2, 0.4], [0.14, 0.02, 1.0, 1.3], [0.0, -0.12, 0.9, 2.2]]) { const m = new T.Mesh(MOD.gemGeo(ore), MOD.gemMat(ore, SIM.ORES[ore].color).clone()); m.position.set(x, y, 0); m.rotation.set(a, a * 1.7, a * 0.4); m.scale.setScalar(s * 1.1); g.add(m); }
    sc.add(g); r.render(sc, cam); const img = new Image(); img.src = r.domElement.toDataURL(); icons[ore] = img; sc.remove(g);
  }
  r.dispose(); r.forceContextLoss();
}
