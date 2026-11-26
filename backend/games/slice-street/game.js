// PROTOTYPE - NOT FOR PRODUCTION
// Question: is carrying ingredients, baking and serving while the pizzeria grows fun enough to keep unlocking?
// Date: 2026-11-26
// Screen, saving, controls, sound, and the 3D pizzeria that shows what the rules in sim.js are doing.
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const P = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const STEP = 1 / 60, W = 1280, H = 720;
const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", Arial, sans-serif';
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const CHEAP = params.get('render') === 'cheap';
let vseed = 31;
function vr() { vseed = (vseed + 0x6D2B79F5) | 0; let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const fmt = n => { n = Math.floor(n); return n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : String(n); };

// ---- Screen ---------------------------------------------------------------------------------
const stage = document.getElementById('stage'), worldCanvas = document.getElementById('world'), canvas = document.getElementById('game'), ctx = canvas.getContext('2d');
const T = THREE, MOD = window.MODELS;
const renderer = new T.WebGLRenderer({ canvas: worldCanvas, antialias: !CHEAP });
renderer.shadowMap.enabled = !CHEAP; renderer.shadowMap.type = T.PCFSoftShadowMap;
const camera = new T.PerspectiveCamera(38, W / H, 0.5, 400);
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H), cw = Math.round(W * k), ch = Math.round(H * k);
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px'; stage.style.marginTop = Math.max(0, Math.floor((innerHeight - ch) / 2)) + 'px';
  const r = k * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; ctx.setTransform(r, 0, 0, r, 0, 0);
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(2, devicePixelRatio || 1)); renderer.setSize(cw, ch, false); worldCanvas.style.width = cw + 'px'; worldCanvas.style.height = ch + 'px';
}
addEventListener('resize', fit); fit();

// ---- Saved in this browser, no login ------------------------------------------------------------
const SAVE_KEY = 'slice-street-save-v1';
let stored = null;
try { stored = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* private mode */ }
let muted = !!(stored && stored.muted), S = SIM.create(stored && stored.game, P), saveT = 0;
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ game: SIM.toSave(S), muted, seen: Date.now() })); } catch (e) { /* private mode */ } }
addEventListener('pagehide', () => persist());
// Money earned while away: only with a hired cashier, a share of what a busy shop would make.
function offlineEarnings() {
  if (!stored || !stored.seen || !S.built.includes('cashier')) return 0;
  const minutes = Math.min(P.offlineCapMin, (Date.now() - stored.seen) / 60000);
  if (minutes < 3) return 0;
  const perMinute = SIM.priceOf(S, S.built.includes('oven3') ? 'veggie' : S.built.includes('oven2') ? 'cheesy' : 'pizza') * 2 * (60 / Math.max(1.6, P.arriveGap - S.built.length * 0.16));
  // never more than a couple of unlocks' worth: being away must not finish the shop for you
  const goal = SIM.nextUnlocks(S)[0] || SIM.UNLOCKS[SIM.UNLOCKS.length - 1];
  return Math.round(Math.min(perMinute * minutes * P.offlineShare * (S.built.includes('farmer') ? 1 : 0.3), SIM.costOf(S, goal) * P.offlineMaxUnlocks));
}

// ---- Controls: drag anywhere for a joystick (touch or mouse), or WASD / arrows ---------------------
const down = new Set();
let stick = null; // {id, ox, oy, x, y}
let buttons = [];
const taps = [];
function button(x, y, w, h, fn) { buttons.push({ x, y, w, h, fn }); }
const hitButton = p => { for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return b; } return null; };
const toHud = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
addEventListener('keydown', e => { startAudio(); down.add(e.code); if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (!e.repeat) onKey(e.code); });
addEventListener('keyup', e => down.delete(e.code));
canvas.addEventListener('pointerdown', e => {
  startAudio(); e.preventDefault();
  const p = toHud(e), b = hitButton(p);
  if (b) { taps.push(b); return; }
  if (screen === 'play' && !stick) { stick = { id: e.pointerId, ox: p.x, oy: p.y, x: p.x, y: p.y }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic */ } }
});
canvas.addEventListener('pointermove', e => {
  if (!stick || stick.id !== e.pointerId) return;
  const p = toHud(e); stick.x = p.x; stick.y = p.y;
  const dx = p.x - stick.ox, dy = p.y - stick.oy, d = Math.hypot(dx, dy);
  if (d > 90) { stick.ox += dx * (1 - 90 / d); stick.oy += dy * (1 - 90 / d); } // the base follows a long drag
});
const endStick = e => { if (stick && stick.id === e.pointerId) stick = null; };
addEventListener('pointerup', endStick); addEventListener('pointercancel', endStick);
addEventListener('blur', () => { down.clear(); stick = null; });
function readInput() {
  let x = (down.has('KeyD') || down.has('ArrowRight') ? 1 : 0) - (down.has('KeyA') || down.has('ArrowLeft') ? 1 : 0);
  let z = (down.has('KeyS') || down.has('ArrowDown') ? 1 : 0) - (down.has('KeyW') || down.has('ArrowUp') ? 1 : 0);
  if (stick) { const dx = (stick.x - stick.ox) / 70, dy = (stick.y - stick.oy) / 70; if (Math.hypot(dx, dy) > 0.18) { x = clamp(dx, -1, 1); z = clamp(dy, -1, 1); } }
  return { x, z };
}

// ---- Sound: CC0 recordings (assets/audio/CREDITS.md) ----------------------------------------------
const SOUND_FILES = { pick: 3, drop: 3, cash: 2, coin: 1, pay: 1, unlock: 1, made: 1, order: 1, delivered: 1, clean: 1, click: 1, buzz: 1, upgrade: 1, serve: 1, win: 1, step: 2, boost: 1 };
const SOUND_VOL = { pick: 0.32, drop: 0.3, cash: 0.42, coin: 0.28, pay: 0.2, unlock: 0.75, made: 0.3, order: 0.55, delivered: 0.65, clean: 0.45, click: 0.4, buzz: 0.4, upgrade: 0.65, serve: 0.38, win: 0.8, step: 0.14, boost: 0.6 };
const SOUND_GAP = { pick: 0.07, drop: 0.07, cash: 0.1, coin: 0.05, pay: 0.09, made: 0.35, serve: 0.15, step: 0.24, clean: 0.2 };
const names = []; for (const [k, n] of Object.entries(SOUND_FILES)) for (let i = 1; i <= n; i++) names.push(n === 1 ? k : k + i);
const url = n => `assets/audio/${n}.mp3`;
const raw = {};
const fetched = location.protocol === 'file:' ? Promise.resolve(false) : Promise.all(names.map(n => fetch(url(n)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => { raw[n] = b; }))).then(() => true, () => false);
let audio = null, voices = 0, adMuted = false;
const buffers = {}, elements = {}, lastSfx = {}, music = {};
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume; out.connect(ac.destination); audio = { ac, out, mode: 'loading' };
    const useElements = () => { for (const n of names) { const el = new Audio(url(n)); el.preload = 'auto'; elements[n] = el; } audio.mode = 'elements'; };
    fetched.then(ok => { if (!ok) { useElements(); return; } Promise.all(names.map(n => ac.decodeAudioData(raw[n].slice(0)).then(b => { buffers[n] = b; }))).then(() => { audio.mode = 'buffers'; }, useElements); });
    for (const shop of SIM.SHOPS) { const el = new Audio(); el.src = url('music-' + shop.id); el.loop = true; el.preload = 'none'; el.volume = 0; music[shop.id] = el; }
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
  const file = n === 1 ? name : name + (1 + Math.floor(vr() * n)), r = rate || (n > 1 ? 0.94 + vr() * 0.12 : 1), v = vol * SOUND_VOL[name];
  if (audio.mode === 'buffers') {
    const b = buffers[file]; if (!b || voices > 20) return;
    const src = audio.ac.createBufferSource(), g = audio.ac.createGain(); src.buffer = b; src.playbackRate.value = r; g.gain.value = v; src.connect(g).connect(audio.out); voices++; src.onended = () => { voices--; }; src.start(audio.ac.currentTime + delay);
  } else { const el = elements[file]; if (!el) return; const go = () => { const c = el.cloneNode(); c.volume = clamp(v * tune.volume, 0, 1); c.playbackRate = r; c.play().catch(() => {}); }; delay ? setTimeout(go, delay * 1000) : go(); }
}
function updateMusic() {
  if (!audio) return;
  const want = SIM.SHOPS[S.shop].id, hidden = document.visibilityState === 'hidden';
  for (const [k, el] of Object.entries(music)) {
    const on = k === want && !muted && !adMuted && !hidden;
    el.volume = on ? clamp(0.22 * tune.volume * (screen === 'play' ? 1 : 0.6), 0, 1) : 0;
    if (on && el.paused) el.play().catch(() => {});
    if (!on && !el.paused) el.pause();
  }
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = muted || adMuted ? 0 : tune.volume; updateMusic(); persist(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); stick = null; down.clear(); } updateMusic(); });

// ---- The world ----------------------------------------------------------------------------------
const world = new T.Scene();
world.fog = new T.Fog(0xbfe3ff, 70, 150);
const hemi = new T.HemisphereLight(0xffffff, 0xb08a66, 1.55); world.add(hemi);
const sun = new T.DirectionalLight(0xfff0d6, 1.9);
sun.castShadow = !CHEAP; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 20, bottom: -20, near: 1, far: 80 });
world.add(sun, sun.target);

const THEMES = {
  street: { sky: 0xbfe3ff, fog: 0xbfe3ff, outer: 0x8fd46a, farm: 0x9bdc72, floor: ['#f2cf9d', '#eac18a'], patio: ['#d9d2c5', '#cfc7b8'], road: 0x555b66, hemi: [0xffffff, 0xb08a66, 1.55], sun: [0xfff0d6, 1.9], wall: 0xfff4e0, trim: 0xe03131 },
  beach: { sky: 0x9fe3f5, fog: 0xbdeaf2, outer: 0xf3dba4, farm: 0xa5d96f, floor: ['#e8f4f6', '#cde8ee'], patio: ['#d8a86a', '#cc9a5c'], road: 0xe3c386, hemi: [0xffffff, 0xcfae70, 1.65], sun: [0xfff4cf, 2.0], wall: 0xffffff, trim: 0x1098ad },
  roof: { sky: 0x171335, fog: 0x1d1844, outer: 0x141029, farm: 0x35506a, floor: ['#6d5a86', '#62507a'], patio: ['#4c4466', '#453d5e'], road: 0x2b2548, hemi: [0xcfc2ff, 0x3a2a60, 1.55], sun: [0xffc9a0, 1.5], wall: 0x4a3c6e, trim: 0xff6ec7 },
};

function checker(w, d, a, b, tile) {
  const c = MOD.canvasTex(Math.round(w / tile) * 32, Math.round(d / tile) * 32, (x, cw, ch) => {
    for (let i = 0; i < cw / 32; i++) for (let j = 0; j < ch / 32; j++) { x.fillStyle = (i + j) % 2 ? a : b; x.fillRect(i * 32, j * 32, 32, 32); x.strokeStyle = 'rgba(80,50,20,0.14)'; x.strokeRect(i * 32 + 0.5, j * 32 + 0.5, 31, 31); }
  });
  const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshLambertMaterial({ map: c })); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}
const flat = (w, d, color) => { const m = new T.Mesh(new T.PlaneGeometry(w, d), MOD.M(color)); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; };

let root = null, scenery = null;
const views = new Map();   // station id -> its models
const people = new Map();  // sim object -> its model
const padViews = new Map();
let cars = [], waves = [];
function put(obj, x, y, z, ry = 0, parent = root) { obj.position.set(x, y, z); obj.rotation.y = ry; parent.add(obj); return obj; }

function buildWorld() {
  if (root) { world.remove(root); }
  root = new T.Group(); world.add(root); scenery = new T.Group(); root.add(scenery);
  views.clear(); people.clear(); padViews.clear(); cars = []; waves = [];
  const id = SIM.SHOPS[S.shop].id, th = THEMES[id];
  world.background = new T.Color(th.sky); world.fog.color.setHex(th.fog);
  hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = th.hemi[2]; sun.color.setHex(th.sun[0]); sun.intensity = th.sun[1];
  put(flat(220, 160, th.outer), 0, -0.04, 0, 0, scenery);
  put(flat(35.6, 10.6, th.farm), 0, 0.0, -8.4, 0, scenery);
  put(checker(35.6, 7, th.floor[0], th.floor[1], 1.2), 0, 0.012, 0.4, 0, scenery);
  put(checker(35.6, 10.2, th.patio[0], th.patio[1], 1.5), 0, 0.006, 9, 0, scenery);
  // kitchen walls: a low back-room wall at the sides, open in the middle to the farm
  const wall = (w, x, z, ry) => { put(MOD.rbox(new T.Group(), w, 1.1, 0.4, 0.08, MOD.M(th.wall), 0, 0, 0).parent, x, 0.55, z, ry, scenery); const cap = new T.Group(); MOD.box(cap, w, 0.16, 0.5, MOD.M(th.trim), 0, 0, 0); put(cap, x, 1.14, z, ry, scenery); };
  wall(10.4, -17.9, -0.6, Math.PI / 2); wall(10.4, 17.9, -0.6, Math.PI / 2);
  // stepping stones through the gaps in the fence, out to the farm
  for (const x of [-9.2, -2.6, 3.4, 9.1]) for (let i = 0; i < 4; i++) { const s = new T.Group(); MOD.cyl(s, 0.42 - (i % 2) * 0.07, 0.45 - (i % 2) * 0.07, 0.06, 9, MOD.M(0xcfc4ae), 0, 0, 0); put(s, x + (i % 2 ? 0.32 : -0.28), 0.03, -2.9 - i * 0.85, i, scenery); }
  for (const [x, len] of [[-12.4, 5.6], [-5.9, 4.4], [0.4, 3.6], [6.25, 3.5], [13.6, 6]]) put(MOD.fence(len), x, 0, -3.55, 0, scenery);
  put(MOD.fence(35.8), 0, 0, -13.5, 0, scenery);
  for (const sx of [-1, 1]) put(MOD.fence(10), sx * 18, 0, -8.4, Math.PI / 2, scenery);
  // the street front and its surroundings
  put(flat(220, 6, th.road), 0, -0.02, 20.4, 0, scenery);
  const rnd = (() => { let s = 77 + S.shop * 13; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  if (id === 'street') {
    for (let x = -34; x <= 34; x += 4.6) { put(MOD.tree(rnd() < 0.5 ? 0x51cf66 : 0x37b24d), x + rnd() * 2, 0, -16 - rnd() * 5, 0, scenery).scale.setScalar(0.9 + rnd() * 0.5); }
    for (let i = 0; i < 18; i++) put(i % 2 ? MOD.bush() : MOD.flowers(i), (i % 2 ? 1 : -1) * (19.5 + rnd() * 5), 0, -12 + rnd() * 26, rnd() * 6, scenery);
    for (let x = -30; x <= 30; x += 12) put(MOD.lamp(false), x, 0, 16.2, 0, scenery);
    for (let i = 0; i < 3; i++) { const c = put(MOD.car([0x4dabf7, 0xffd43b, 0x69db7c][i]), -30 + i * 22, 0, 19.2 + (i % 2) * 2.4, i % 2 ? Math.PI : 0, scenery); cars.push({ m: c, v: (i % 2 ? -1 : 1) * (6 + i) }); }
    for (let x = -30; x <= 30; x += 3) put(flat(1.4, 0.16, 0xf1f3f5), x, -0.005, 20.4, 0, scenery);
  } else if (id === 'beach') {
    put(flat(220, 40, 0x22b8cf), 0, -0.015, -38, 0, scenery);
    for (let i = 0; i < 9; i++) { const f = put(flat(8 + rnd() * 16, 0.28, 0xe3fafc), (rnd() - 0.5) * 70, -0.005, -18.5 - i * 1.6, 0, scenery); waves.push({ m: f, x: f.position.x, ph: i }); }
    for (let i = 0; i < 22; i++) { const s = i % 2 ? 1 : -1; put(MOD.palm(), s * (19.5 + rnd() * 10), 0, -14 + rnd() * 30, rnd() * 6, scenery); }
    for (let i = 0; i < 8; i++) put(MOD.umbrella([0xe03131, 0x1c7ed6, 0xf59f00, 0x7048e8][i % 4]), -26 + i * 7.4, 0, 19.5 + rnd() * 3, rnd() * 6, scenery);
    for (let x = -14; x <= 14; x += 14) put(MOD.umbrella(0x1098ad), x + 4, 0, 14.2, 0, scenery);
  } else {
    const cols = ['#3d3566', '#4a2f5e', '#2c3d68', '#53365c'];
    for (let i = 0; i < 44; i++) { const t = MOD.tower(7 + rnd() * 16, 3 + rnd() * 4, cols[i % 4]); const behind = i < 24; put(t, behind ? -46 + i * 4 + rnd() * 2 : (i % 2 ? 1 : -1) * (24 + rnd() * 18), -9 - rnd() * 4, behind ? -23 - rnd() * 16 : -16 + rnd() * 40, 0, scenery); }
    for (const [z, y] of [[-3.4, 4.6], [7.8, 4.9], [-13.2, 4.2]]) { put(MOD.stringLights(34), 0, y, z, 0, scenery); for (const x of [-17.4, 17.4]) { const pole = new T.Group(); MOD.cyl(pole, 0.09, 0.11, y, 8, MOD.M(0x2b2440), 0, y / 2, 0); put(pole, x, 0, z, 0, scenery); } }
    put(MOD.fence(35.8), 0, 0, 14.6, 0, scenery);
  }
  for (const x of [-17.2, 17.2]) for (const z of [3.4, 12.6]) put(MOD.flowers(z | 0), x, 0, z, 0, scenery);
  // the doormat where customers come in
  const welcome = new T.Mesh(new T.PlaneGeometry(3.4, 1.5), new T.MeshLambertMaterial({ transparent: true, map: MOD.canvasTex(408, 180, (x) => { x.fillStyle = '#' + th.trim.toString(16).padStart(6, '0'); x.beginPath(); x.roundRect(0, 0, 408, 180, 36); x.fill(); x.strokeStyle = '#fff4e0'; x.lineWidth = 8; x.beginPath(); x.roundRect(16, 16, 376, 148, 26); x.stroke(); x.fillStyle = '#fff4e0'; x.font = '600 62px Fredoka, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('WELCOME', 204, 94); }) }));
  welcome.rotation.x = -Math.PI / 2; welcome.position.set(SIM.DOOR.x, 0.05, 13); welcome.receiveShadow = true; scenery.add(welcome);
  syncStations(false);
  arrow.visible = false; for (const f of flyers) { world.remove(f.m); } flyers.length = 0;
  put(chefModel, S.player.x, 0, S.player.z);
}

// ---------- station models ----------
const chefModel = MOD.chef(); chefModel.scale.setScalar(1.08);
function popIn(m) { m.userData.pop = 0; popping.push(m); }
const popping = [];
function farmView(st) {
  const v = { group: new T.Group(), plants: [] }; const g = v.group; g.position.set(st.x, 0, st.z);
  g.add(MOD.soil(st.w, st.d, st.item === 'mushroom' ? 0x6a4a3a : 0x8a5a34));
  return v;
}
const plotAt = (i, n, st) => { const base = SIM.STATIONS[st.id].plots, cols = st.item === 'mushroom' ? 4 : 3, big = n > base; const rows = Math.ceil(n / (big ? cols * 2 : cols)), per = big ? cols * 2 : cols; return { x: -st.w / 2 + (st.w / per) * (i % per + 0.5), z: -st.d / 2 + (st.d / rows) * (Math.floor(i / per) + 0.5), s: big ? 0.8 : 1 }; };
function machineView(st) {
  const build = { mixer: MOD.mixer, press: MOD.press, oven: () => MOD.oven(0xe03131), oven2: () => MOD.oven(0xfab005), oven3: () => MOD.oven(0x2f9e44) };
  const g = new T.Group(); g.position.set(st.x, 0, st.z);
  let model;
  if (st.id === 'cows') {
    model = new T.Group(); model.add(MOD.soil(st.w, st.d, 0xc9a86a));
    const c1 = MOD.cow(); c1.position.set(-1.2, 0, -0.3); c1.rotation.y = -0.35; const c2 = MOD.cow(); c2.position.set(1.35, 0, 0.1); c2.rotation.y = Math.PI + 0.4; c2.scale.setScalar(0.92); model.add(c1, c2);
    const trough = new T.Group(); MOD.rbox(trough, 1.5, 0.35, 0.6, 0.12, MOD.M(0x8a5a2b), 0, 0.3, 0); trough.position.set(-1.5, 0, 1.5); model.add(trough);
    model.userData.cows = [c1, c2];
  } else model = build[st.id]();
  g.add(model);
  const inGroup = new T.Group(), outGroup = new T.Group(); g.add(inGroup, outGroup);
  return { group: g, model, inGroup, outGroup, sig: '', puffT: 0 };
}
function stationView(st) {
  if (st.kind === 'farm') return farmView(st);
  if (st.kind === 'machine') return machineView(st);
  const g = new T.Group(); g.position.set(st.x, 0, st.z);
  const v = { group: g, sig: '' };
  if (st.kind === 'counter') { v.model = MOD.counter(); g.add(v.model); v.stock = new T.Group(); g.add(v.stock); const aw = new T.Group(); for (const x of [-2.6, 2.6]) MOD.cyl(aw, 0.07, 0.07, 2.9, 8, MOD.M(0x495057), x, 1.45, -0.55); MOD.awning(aw, 5.6, 3.0, -0.25, 0xe03131, 0xfff4e0, 0.95); g.add(aw); aw.traverse(o => { o.castShadow = false; }); }
  else if (st.kind === 'register') { v.model = MOD.register(); g.add(v.model); const pal = MOD.pallet(); pal.position.set(2.75, 0, -0.2); g.add(pal); v.money = new T.Group(); v.money.position.set(2.75, 0.2, -0.2); g.add(v.money); }
  else if (st.kind === 'table') { v.model = MOD.table(); g.add(v.model); }
  else if (st.kind === 'delivery') { v.model = MOD.deliveryHut(); g.add(v.model); v.scooter = MOD.scooter(); v.scooter.position.set(-6, 0, 3); g.add(v.scooter); v.scootX = -9; v.boxes = new T.Group(); v.boxes.position.set(2.4, 0, -1.2); g.add(v.boxes); const pal = MOD.pallet(); pal.position.set(2.2, 0, 2.4); g.add(pal); v.money = new T.Group(); v.money.position.set(2.2, 0.2, 2.4); g.add(v.money); }
  else if (st.kind === 'desk') { v.model = MOD.desk(); g.add(v.model); }
  else if (st.kind === 'sign') { v.model = MOD.neonSign(); g.add(v.model); }
  return v;
}
function syncStations(animate) {
  for (const st of Object.values(S.stations)) if (!views.has(st.id)) { const v = stationView(st); views.set(st.id, v); root.add(v.group); if (animate) popIn(v.group); }
}

// ---------- people and what they carry ----------
function modelFor(a, kind) {
  let m = people.get(a);
  if (!m) { m = kind === 'staff' ? MOD.staff(a.role, a.id) : MOD.customer(a.look); people.set(a, m); root.add(m); m.position.set(a.x, 0, a.z); if (kind === 'staff') popIn(m); }
  return m;
}
const itemProto = {};
function itemClone(type) { return (itemProto[type] || (itemProto[type] = MOD.item(type))).clone(); }
// A stack in front of the chest that lags behind a little as its owner moves.
function syncStack(m, list, vx, vz, dt) {
  if (!m.userData.stack) { const s = new T.Group(); s.position.set(0, 0.92, 0.66); m.add(s); m.userData.stack = s; m.userData.lean = 0; }
  const s = m.userData.stack, sig = list.join();
  if (s.userData.sig !== sig) {
    s.userData.sig = sig; s.clear(); let y = 0;
    list.forEach((type, i) => { const it = itemClone(type); it.position.y = y; it.rotation.y = ((i * 37) % 9 - 4) * 0.04; y += MOD.item.h?.[type] || (itemProto[type].userData.h || 0.2); s.add(it); });
  }
  const sp = Math.hypot(vx, vz); m.userData.lean = lerp(m.userData.lean, clamp(sp / 14, 0, 0.5), 1 - Math.exp(-dt * 6));
  s.children.forEach((c, i) => { c.position.z = -m.userData.lean * i * i * 0.007 + Math.sin(clock.now() * 7 + i * 0.5) * 0.004 * i * (sp > 1 ? 1 : 0.15); });
}
function animatePerson(m, moving, speed, carrying, t, seed) {
  const u = m.userData, w = moving ? Math.sin(t * (speed * 1.75) + seed) : 0;
  u.legs[0].rotation.x = w * 0.75; u.legs[1].rotation.x = -w * 0.75;
  u.arms[0].rotation.x = carrying ? -1.35 : -w * 0.6; u.arms[1].rotation.x = carrying ? -1.35 : w * 0.6;
  u.body.position.y = moving ? Math.abs(w) * 0.08 : Math.sin(t * 2.2 + seed) * 0.012;
}
const turn = (m, face, dt) => { let d = face - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); m.rotation.y += d * (1 - Math.exp(-dt * 14)); };

// ---------- flying items, money and sparkle ----------
const flyers = [];
function fly(mesh, from, to, dur = 0.2, arc = 1.2, done) { const m = mesh; world.add(m); m.position.copy(from); flyers.push({ m, from: from.clone(), to, t: 0, dur, arc, done }); }
const bitGeo = new T.PlaneGeometry(0.2, 0.2), bits = [];
for (let i = 0; i < 240; i++) { const m = new T.Mesh(bitGeo, new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, transparent: true })); m.visible = false; world.add(m); bits.push({ m, life: 0 }); }
let bitNext = 0;
function burst(x, y, z, n, colors, speed, up, size = 1, life = 1, gravity = 9) {
  for (let i = 0; i < n; i++) { const b = bits[bitNext = (bitNext + 1) % bits.length]; Object.assign(b, { x, y, z, vx: (vr() - 0.5) * speed, vy: up * (0.4 + vr()), vz: (vr() - 0.5) * speed, life: life * (0.6 + vr() * 0.6), g: gravity, spin: 3 + vr() * 8 }); b.m.material.color.setHex(colors[Math.floor(vr() * colors.length)]); b.m.scale.setScalar(size * (0.6 + vr() * 0.7)); b.m.visible = true; }
}
const puffs = [];
const puffGeo = new T.SphereGeometry(0.22, 8, 6);
function smoke(x, y, z) { const m = new T.Mesh(puffGeo, new T.MeshBasicMaterial({ color: 0xf1f3f5, transparent: true, opacity: 0.5, depthWrite: false })); m.scale.setScalar(0.7); m.position.set(x, y, z); world.add(m); puffs.push({ m, life: 1.2 }); }
function updateFx(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) { const f = flyers[i]; f.t += dt; const k = clamp(f.t / f.dur, 0, 1), to = typeof f.to === 'function' ? f.to() : f.to; f.m.position.lerpVectors(f.from, to, k); f.m.position.y += Math.sin(k * Math.PI) * f.arc; f.m.rotation.y += dt * 8; if (k >= 1) { world.remove(f.m); flyers.splice(i, 1); if (f.done) f.done(); } }
  for (const b of bits) { if (b.life <= 0) continue; b.life -= dt; if (b.life <= 0) { b.m.visible = false; continue; } b.vy -= b.g * dt; b.vx *= 0.985; b.vz *= 0.985; b.x += b.vx * dt; b.y = Math.max(0.05, b.y + b.vy * dt); b.z += b.vz * dt; b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += b.spin * dt; b.m.rotation.y += b.spin * 0.7 * dt; b.m.material.opacity = Math.min(1, b.life * 2.5); }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.life -= dt; p.m.position.y += dt * 1.1; p.m.position.x += dt * 0.35; p.m.scale.multiplyScalar(1 + dt * 0.9); p.m.material.opacity = Math.max(0, p.life * 0.42); if (p.life <= 0) { world.remove(p.m); p.m.material.dispose(); puffs.splice(i, 1); } }
  for (let i = popping.length - 1; i >= 0; i--) { const m = popping[i]; m.userData.pop += dt * 2.6; const k = m.userData.pop; const base = m === chefModel ? 1.08 : 1; if (k >= 1) { m.scale.setScalar(base); popping.splice(i, 1); } else m.scale.setScalar(base * Math.max(0.01, 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.5 - Math.pow(1 - k, 3))); }
}

// ---------- unlock squares and the guide arrow ----------
const arrow = new T.Group();
{ const mat = new T.MeshBasicMaterial({ color: 0xffd43b }); const cone = new T.Mesh(new T.ConeGeometry(0.55, 0.8, 4), mat); cone.rotation.x = Math.PI; cone.position.y = 0.1; const shaft = new T.Mesh(new T.BoxGeometry(0.34, 0.65, 0.34), mat); shaft.position.y = 0.8; arrow.add(cone, shaft); }
world.add(arrow);
function padTexture(u, left, progress) {
  return MOD.canvasTex(320, 270, (x) => drawPad(x, u, left, progress));
}
function drawPad(x, u, left, progress) {
  x.clearRect(0, 0, 320, 270);
  x.beginPath(); x.roundRect(10, 10, 300, 250, 44); x.fillStyle = 'rgba(255,255,255,0.9)'; x.fill();
  if (progress > 0) { x.save(); x.beginPath(); x.roundRect(10, 10, 300, 250, 44); x.clip(); x.fillStyle = 'rgba(105,219,124,0.75)'; x.fillRect(10, 260 - 250 * progress, 300, 250 * progress); x.restore(); }
  x.setLineDash([26, 18]); x.lineWidth = 10; x.strokeStyle = '#2f9e44'; x.beginPath(); x.roundRect(22, 22, 276, 226, 34); x.stroke(); x.setLineDash([]);
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#212529';
  const words = u.label.split(' '), lines = u.label.length > 12 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : [u.label];
  x.font = '600 38px Fredoka, sans-serif'; lines.forEach((l, i) => x.fillText(l, 160, (lines.length > 1 ? 68 : 90) + i * 40));
  x.fillStyle = '#2f9e44'; x.beginPath(); x.roundRect(58, 168, 62, 38, 6); x.fill(); x.fillStyle = '#d3f9d8'; x.beginPath(); x.arc(89, 187, 11, 0, 7); x.fill();
  x.fillStyle = '#1b5e20'; x.font = '600 54px Fredoka, sans-serif'; x.textAlign = 'left'; x.fillText(fmt(left), 136, 190);
}
function syncPads() {
  const want = SIM.nextUnlocks(S), ids = new Set(want.map(u => u.id));
  for (const [id, p] of padViews) if (!ids.has(id)) { root.remove(p.mesh); padViews.delete(id); }
  for (const u of want) {
    const at = SIM.padOf(S, u.id), cost = SIM.costOf(S, u), left = cost - (S.paid[u.id] || 0);
    let p = padViews.get(u.id);
    if (!p) { const mesh = new T.Mesh(new T.PlaneGeometry(2.45, 2.07), new T.MeshBasicMaterial({ map: padTexture(u, left, 0), transparent: true, depthWrite: false })); mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, 0.24, at.z); mesh.renderOrder = 2; root.add(mesh); p = { mesh, left }; padViews.set(u.id, p); popIn(mesh); }
    if (p.left !== left) { p.left = left; drawPad(p.mesh.material.map.userData.canvas.getContext('2d'), u, left, 1 - left / cost); p.mesh.material.map.needsUpdate = true; }
  }
}

// ---------- keeping the 3D scene in step with the rules ----------
const V = (x, y, z) => new T.Vector3(x, y, z);
const handOf = a => V(a.x + Math.sin(a.face || 0) * 0.66, 1.1 + Math.min(a.carry ? a.carry.length : 0, 14) * 0.18, a.z + Math.cos(a.face || 0) * 0.66);
function stack(group, types, cols, dx, y0, gap) {
  group.clear();
  types.forEach((type, i) => { const it = itemClone(type); it.position.set((i % cols) * dx - (cols - 1) * dx / 2, y0 + Math.floor(i / cols) * gap, 0); group.add(it); });
}
function syncWorld(dt) {
  const t = S.t;
  syncStations(true); syncPads();
  for (const st of Object.values(S.stations)) {
    const v = views.get(st.id);
    if (st.kind === 'farm') {
      while (v.plants.length < st.plots.length) { const pl = MOD.plant(st.item); v.group.add(pl); v.plants.push(pl); v.layout = 0; }
      if (v.layout !== st.plots.length) { v.layout = st.plots.length; v.plants.forEach((pl, i) => { const at = plotAt(i, st.plots.length, st); pl.position.set(at.x, 0.18, at.z); pl.userData.base = at.s; pl.scale.setScalar(at.s); }); }
      v.plants.forEach((pl, i) => { const g = st.plots[i]; const f = pl.userData.fruit; f.scale.setScalar(g >= 1 ? 1 : 0.12 + g * 0.55); f.visible = g > 0.12; f.rotation.z = Math.sin(t * 1.8 + i) * 0.04; });
    } else if (st.kind === 'machine') {
      const needs = Object.keys(st.need), sig = needs.map(n => st.have[n]).join() + '|' + st.ready;
      if (v.sig !== sig) {
        v.sig = sig; v.inGroup.clear(); v.outGroup.clear();
        needs.forEach((n, k) => { for (let i = 0; i < Math.min(8, st.have[n]); i++) { const it = itemClone(n); it.position.set(-st.w / 2 - 0.05 + k * 0.62, 0.1 + Math.floor(i / 2) * (itemProto[n].userData.h || 0.2) * 0.9, st.d / 2 - 0.05 + (i % 2) * 0.45); it.scale.setScalar(0.72); v.inGroup.add(it); } });
        // finished food waits in two short piles
        for (let i = 0; i < st.ready; i++) { const it = itemClone(st.out); it.position.set(st.w / 2 - 0.5 + (i % 2) * 0.58, 0.12 + Math.floor(i / 2) * (itemProto[st.out].userData.h || 0.2), st.d / 2 + 0.1); it.scale.setScalar(0.85); v.outGroup.add(it); }
      }
      const busy = st.work > 0, u = v.model.userData;
      if (u.fire) { u.fire.visible = busy; u.fire.children.forEach((f, i) => { f.scale.y = 0.8 + Math.abs(Math.sin(t * 11 + i * 2)) * 0.55; }); v.puffT -= dt; if (busy && v.puffT <= 0) { v.puffT = 0.45; smoke(st.x + u.chimney.x, u.chimney.y, st.z + u.chimney.z); } }
      if (u.whisk && busy) { u.whisk.rotation.y += dt * 14; v.model.position.x = Math.sin(t * 45) * 0.012; }
      if (u.screw) { u.screw.position.y = 2.2 - (busy ? Math.abs(Math.sin(t * 5)) * 0.3 : 0); if (busy) u.screw.rotation.y += dt * 4; }
      if (u.cows) u.cows.forEach((c, i) => { c.userData.head.rotation.z = busy ? -0.5 + Math.sin(t * 6 + i * 2) * 0.12 : Math.sin(t * 1.3 + i * 3) * 0.08; });
    } else if (st.kind === 'counter') {
      const sig = SIM.PIZZAS.map(k => st.stock[k]).join();
      if (v.sig !== sig) { v.sig = sig; v.stock.clear(); SIM.PIZZAS.forEach((k, c) => { for (let i = 0; i < st.stock[k]; i++) { const it = itemClone(k); it.position.set(-1.7 + c * 1.7 + (i % 2) * 0.04, 1.14 + Math.floor(i / 2) * 0.17, i % 2 ? -0.3 : 0.3); it.scale.setScalar(0.88); v.stock.add(it); } }); }
    } else if (st.kind === 'register' || st.kind === 'delivery') {
      const key = st.kind === 'register' ? 'register' : 'delivery', n = Math.min(72, Math.ceil(S.cash[key] / (6 * SIM.SHOPS[S.shop].mult)));
      if (v.cashN !== n) { v.cashN = n; v.money.clear(); for (let i = 0; i < n; i++) { const b = MOD.bill(); b.position.set(-0.56 + (i % 3) * 0.56, 0.07 + Math.floor(i / 12) * 0.13, -0.5 + (Math.floor(i / 3) % 4) * 0.32); v.money.add(b); } }
      if (st.kind === 'delivery') {
        const o = S.order, target = o ? -3.4 : -16; v.scootX = lerp(v.scootX, target, 1 - Math.exp(-dt * 2.4)); v.scooter.position.set(v.scootX, o && Math.abs(v.scootX - target) > 0.5 ? Math.abs(Math.sin(t * 20)) * 0.04 : 0, 2.9); v.scooter.visible = v.scootX > -14;
        const sig = o ? o.item + o.got : ''; if (v.sig !== sig) { v.sig = sig; stack(v.boxes, o ? Array(o.got).fill(o.item) : [], 1, 0, 0.1, 0.17); }
      }
    } else if (st.kind === 'table') { v.model.userData.mess.visible = st.state === 'dirty'; v.model.userData.meal.visible = st.state === 'taken' && st.eat > 0; }
    else if (st.kind === 'desk') { v.model.userData.arrow.position.y = 2.35 + Math.sin(t * 3) * 0.14; v.model.userData.arrow.rotation.y = t * 1.5; }
    else if (st.kind === 'sign') v.model.userData.slice.rotation.z = t * 0.8;
  }
  // the chef
  const p = S.player;
  if (chefModel.parent !== root) root.add(chefModel);
  chefModel.position.set(p.x, 0, p.z); turn(chefModel, p.face, dt);
  const sp = Math.hypot(p.vx, p.vz);
  animatePerson(chefModel, p.moving, Math.max(4, sp), p.carry.length > 0, t, 0);
  syncStack(chefModel, p.carry, p.vx, p.vz, dt);
  if (p.moving && screen === 'play') { chefModel.userData.stepT = (chefModel.userData.stepT || 0) - dt; if (chefModel.userData.stepT <= 0) { chefModel.userData.stepT = 0.28; sfx('step'); if (S.boost.speed > 0) burst(p.x, 0.15, p.z, 3, [0x8ce9ff, 0xffffff], 1.5, 1, 0.8, 0.4); } }
  // staff and customers
  const alive = new Set([...S.staff, ...S.customers]);
  for (const [a, m] of people) if (!alive.has(a)) { root.remove(m); people.delete(a); }
  for (const w of S.staff) { const m = modelFor(w, 'staff'); m.position.set(w.x, 0, w.z); turn(m, w.face || 0, dt); animatePerson(m, w.moving, P.staffSpeed, w.carry.length > 0, t, w.id); syncStack(m, w.carry, w.moving ? 3 : 0, 0, dt); }
  for (const c of S.customers) {
    const m = modelFor(c, 'customer'), sitting = c.state === 'eat';
    m.position.set(c.x, sitting ? 0.05 : 0, c.z); turn(m, c.face || 0, dt); animatePerson(m, c.moving && !sitting, P.customerSpeed, c.state === 'leave' && !c.table, t, c.id);
    if (sitting) { m.userData.legs.forEach(l => { l.rotation.x = -1.4; }); m.userData.arms[0].rotation.x = -1.2 + Math.sin(t * 8 + c.id) * 0.4; }
    syncStack(m, c.state === 'leave' && !c.table ? Array(Math.min(3, c.want.count)).fill(c.want.item) : [], 0, 0, dt);
  }
  for (const c of cars) { c.m.position.x += c.v * dt; if (c.m.position.x > 36) c.m.position.x = -36; if (c.m.position.x < -36) c.m.position.x = 36; }
  for (const w of waves) w.m.position.x = w.x + Math.sin(t * 0.5 + w.ph) * 1.6;
}

// ---------- camera ----------
const camAt = new T.Vector3(-2, 0, 0.5);
let camZoom = 1;
function updateCamera(dt) {
  const p = S.player, title = screen === 'title';
  // on the title the shop sits right of the logo
  const want = title ? V(-9 + Math.sin(clock.now() * 0.12) * 3, 0, 0.5) :V(clamp(p.x, -9.5, 9.5), 0, clamp(p.z - 0.8, -6.5, 6.5));
  camAt.lerp(want, params.get('manual') === '1' ? 1 : 1 - Math.exp(-dt * 5));
  camZoom = lerp(camZoom, title ? 1.38 : 1, params.get('manual') === '1' ? 1 : 1 - Math.exp(-dt * 2.5));
  camera.position.set(camAt.x, 19.5 * camZoom, camAt.z + 15.5 * camZoom); camera.lookAt(camAt.x, 0, camAt.z);
  sun.position.set(camAt.x - 9, 24, camAt.z + 11); sun.target.position.set(camAt.x, 0, camAt.z);
}
const projV = new T.Vector3();
function toScreen(x, y, z) { projV.set(x, y, z).project(camera); return { x: (projV.x + 1) / 2 * W, y: (1 - projV.y) / 2 * H, front: projV.z < 1 }; }

// Small pictures of each food, rendered from the real models, for speech bubbles and signs.
const icons = {};
function makeIcons() {
  const size = 128, r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(size, size);
  const sc = new T.Scene(); sc.add(new T.HemisphereLight(0xffffff, 0x9a7a60, 1.8)); const d = new T.DirectionalLight(0xffffff, 1.6); d.position.set(-2, 4, 3); sc.add(d);
  const cam = new T.PerspectiveCamera(28, 1, 0.1, 20);
  for (const type of SIM.ITEMS) {
    const m = MOD.item(type); if (SIM.PIZZAS.includes(type)) m.rotation.y = 0.5; else if (type === 'wheat') m.rotation.y = 0.9;
    sc.add(m); const box = new T.Box3().setFromObject(m), c = box.getCenter(new T.Vector3()), s = box.getSize(new T.Vector3()).length();
    cam.position.set(c.x, c.y + s * 1.5, c.z + s * 1.55); cam.lookAt(c); r.render(sc, cam);
    const img = new Image(); img.src = r.domElement.toDataURL(); icons[type] = img; sc.remove(m);
  }
  r.dispose(); r.forceContextLoss();
}
