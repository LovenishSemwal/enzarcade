// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// Shared basics: tuning access, the fixed step, the screen, input, sound and music (reused from the Delivery Drift build).
// ---- Built to be checked ----------------------------------------------------------------
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value }); // live: tune.speed is CONFIG.speed.value
const STEP = 1 / 60;            // simulation step in seconds; motion is per second, never per frame
const W = 1280, H = 720;        // logical size of the HUD: landscape
const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", Arial, sans-serif';
if (document.fonts) document.fonts.load('600 20px Fredoka');
const TITLE = 'Downhill Bike';
const CONTROLS = ['W / Up: gas', 'S / Down: brake', 'A / Left: lean back  ·  D / Right: lean forward', 'Space / Shift: boost', 'P: pause  ·  M: mute'];
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 }; // a check may inject one
const CHEAP = params.get('render') === 'cheap'; // a headless shot or check: 3D draws cheap; players never see it
let seed;
function rng() { // mulberry32; every gameplay random call reads this, never Math.random
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
let vseed = 977; // looks only (smoke, confetti, scenery): its own stream, so gameplay stays the same
function vr() { vseed = (vseed + 0x6D2B79F5) | 0; let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const events = []; // window.game.events: anything the game wants a run to see
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const fmt = n => Math.round(n).toLocaleString('en-US');
const fmtTime = t => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

// ---- Screen: a 16:9 stage, the 3D world under a 2D HUD ---------------------------------------
const stage = document.getElementById('stage');
const worldCanvas = document.getElementById('world');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const T = THREE, MOD = window.MODELS;
const renderer = new T.WebGLRenderer({ canvas: worldCanvas, antialias: !CHEAP });
renderer.shadowMap.enabled = !CHEAP; renderer.shadowMap.type = T.PCFShadowMap;
const camera = new T.PerspectiveCamera(38, W / H, 0.5, 1800);
function fit() { // fills the window at 16:9 at any size and pixel ratio
  const k = Math.min(innerWidth / W, innerHeight / H);
  const cw = Math.round(W * k), ch = Math.round(H * k);
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
  stage.style.marginTop = Math.max(0, Math.floor((innerHeight - ch) / 2)) + 'px';
  const r = k * (devicePixelRatio || 1);
  canvas.width = Math.round(W * r); canvas.height = Math.round(H * r);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  ctx.setTransform(r, 0, 0, r, 0, 0);
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(2, devicePixelRatio || 1));
  renderer.setSize(cw, ch, false);
  worldCanvas.style.width = cw + 'px'; worldCanvas.style.height = ch + 'px';
}
addEventListener('resize', fit); fit();
function text(s, x, y, size, c, align = 'center', weight = 'bold', outline = 0) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(30,20,10,0.85)'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = c; ctx.fillText(s, x, y);
}

// ---- Input: keys by position, taps on HUD buttons, and held touch buttons on phones ------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code);
const taps = [];
let touchMode = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
const TZ = { back: { x: 24, y: 520, w: 150, h: 170 }, fwd: { x: 190, y: 520, w: 150, h: 170 }, boost: { x: 800, y: 470, w: 140, h: 100 }, brake: { x: 800, y: 585, w: 140, h: 100 }, gas: { x: 960, y: 500, w: 296, h: 190 } };
const touchHeld = new Map(); // pointer id -> zone name
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
function toHud(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
const inRect = (p, z) => p.x >= z.x && p.x <= z.x + z.w && p.y >= z.y && p.y <= z.y + z.h;
canvas.addEventListener('pointerdown', e => {
  startAudio();
  if (e.pointerType === 'touch') touchMode = true;
  const p = toHud(e);
  if (scene === 'play' && touchMode) for (const [k, z] of Object.entries(TZ)) if (inRect(p, z)) { touchHeld.set(e.pointerId, k); e.preventDefault(); return; }
  taps.push(p); e.preventDefault();
});
const releasePointer = e => touchHeld.delete(e.pointerId);
addEventListener('pointerup', releasePointer); addEventListener('pointercancel', releasePointer);
addEventListener('blur', () => { down.clear(); touchHeld.clear(); });
let buttons = []; // rebuilt by each draw: {x, y, w, h, fn}
function button(x, y, w, h, fn) { buttons.push({ x, y, w, h, fn }); }
function takeTaps() { // the topmost button under each tap runs
  while (taps.length) {
    const t = taps.shift();
    for (let i = buttons.length - 1; i >= 0; i--) { const b = buttons[i]; if (t.x >= b.x && t.x <= b.x + b.w && t.y >= b.y && t.y <= b.y + b.h) { b.fn(); break; } }
  }
}
function readInput() {
  let thr = 0, lean = 0, boost = false;
  if (down.has('KeyW') || down.has('ArrowUp')) thr += 1;
  if (down.has('KeyS') || down.has('ArrowDown')) thr -= 1;
  if (down.has('KeyA') || down.has('ArrowLeft')) lean -= 1;
  if (down.has('KeyD') || down.has('ArrowRight')) lean += 1;
  if (down.has('Space') || down.has('ShiftLeft') || down.has('ShiftRight')) boost = true;
  for (const k of touchHeld.values()) { if (k === 'gas') thr += 1; else if (k === 'brake') thr -= 1; else if (k === 'back') lean -= 1; else if (k === 'fwd') lean += 1; else if (k === 'boost') boost = true; }
  return { thr: clamp(thr, -1, 1), lean: clamp(lean, -1, 1), boost };
}

// ---- Audio: CC0 recordings (assets/audio/CREDITS.md), started on first input, mute on M --------
const SOUND_FILES = { boost: 1, drift: 1, bump: 1, crash: 1, clank: 1, coin: 1, buy: 1, click: 1, tick: 1, warn: 1, buzz: 1, go: 1, finish: 1, fail: 1, record: 1, win: 1, star: 1, chime: 1, confirm: 1 };
const SOUND_VOL = { boost: 0.5, drift: 0.4, bump: 0.7, crash: 0.9, clank: 0.5, coin: 0.28, buy: 0.6, click: 0.5, tick: 0.35, warn: 0.5, buzz: 0.45, go: 0.55, finish: 0.8, fail: 0.7, record: 0.7, win: 0.6, star: 0.6, chime: 0.55, confirm: 0.5 };
const SOUND_GAP = { bump: 0.12, crash: 0.25, clank: 0.15, tick: 0.2, coin: 0.05, drift: 0.2 };
const VARY = new Set(['bump', 'crash', 'clank', 'coin']);
const soundNames = ['engine'];
for (const [k, n] of Object.entries(SOUND_FILES)) for (let i = 1; i <= n; i++) soundNames.push(n === 1 ? k : k + i);
const soundUrl = n => `assets/audio/${n}.mp3`;
const rawSounds = {};
const soundsFetched = location.protocol === 'file:' ? Promise.resolve(false)
  : Promise.all(soundNames.map(n => fetch(soundUrl(n)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => { rawSounds[n] = b; }))).then(() => true, () => false);
let audio = null, muted = false;
const buffers = {}, elements = {}, lastSfx = {}, music = {};
let voices = 0, loops = null;
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)(); // a check may inject one
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination); audio = { ac, out, mode: 'loading' };
    const useElements = () => { for (const n of soundNames) { const el = new Audio(soundUrl(n)); el.preload = 'auto'; elements[n] = el; } audio.mode = 'elements'; startLoops(); };
    soundsFetched.then(ok => {
      if (!ok) { useElements(); return; }
      Promise.all(soundNames.map(n => ac.decodeAudioData(rawSounds[n].slice(0)).then(b => { buffers[n] = b; }))).then(() => { audio.mode = 'buffers'; startLoops(); }, useElements);
    });
    for (const k of ['drive', 'garage']) { const el = new Audio(soundUrl('music-' + k)); el.loop = true; el.preload = 'auto'; el.volume = 0; music[k] = el; }
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
  updateMusic();
}
function play(file, { vol = 1, rate = 1, delay = 0 } = {}) {
  if (!audio || muted) return;
  if (audio.mode === 'buffers') {
    const b = buffers[file]; if (!b || voices > 28) return;
    const ac = audio.ac, src = ac.createBufferSource(), g = ac.createGain();
    src.buffer = b; src.playbackRate.value = rate; g.gain.value = vol;
    src.connect(g).connect(audio.out); voices++; src.onended = () => { voices--; };
    src.start(ac.currentTime + delay);
  } else if (audio.mode === 'elements') {
    const el = elements[file]; if (!el) return;
    const go = () => { const c = el.cloneNode(); c.volume = clamp(vol * tune.volume, 0, 1); c.preservesPitch = false; c.playbackRate = rate; c.play().catch(() => {}); };
    delay ? setTimeout(go, delay * 1000) : go();
  }
}
function sfx(name, { vol = 1, rate = 0, delay = 0 } = {}) {
  if (!audio || muted || audio.mode === 'loading') return;
  const now = clock.now(), gap = SOUND_GAP[name] || 0;
  if (lastSfx[name] && now - lastSfx[name] < gap && !delay) return;
  lastSfx[name] = now;
  const r = rate || (VARY.has(name) ? 0.92 + vr() * 0.16 : 1), n = SOUND_FILES[name]; if (!n) return;
  play(n === 1 ? name : name + (1 + Math.floor(vr() * n)), { vol: vol * (SOUND_VOL[name] || 0.5), rate: r, delay });
}
function startLoops() { // the engine loops under everything and follows the bike
  loops = {};
  for (const n of ['engine']) {
    if (audio.mode === 'buffers') {
      const src = audio.ac.createBufferSource(); src.buffer = buffers[n]; src.loop = true;
      const g = audio.ac.createGain(); g.gain.value = 0; src.connect(g).connect(audio.out); src.start(); loops[n] = { src, g };
    } else { const el = elements[n].cloneNode(); el.loop = true; el.preservesPitch = false; el.volume = 0; el.play().catch(() => {}); loops[n] = { el }; }
  }
}
function setLoop(n, vol, rate) {
  const l = loops && loops[n]; if (!l) return;
  if (l.src) { l.src.playbackRate.value = rate; l.g.gain.value = muted ? 0 : vol; } else { l.el.playbackRate = rate; l.el.volume = muted ? 0 : clamp(vol * tune.volume, 0, 1); }
}
function updateLoops() {
  if (!loops) return;
  if ((scene === 'play') && state && state.bike) {
    const b = state.bike, k = clamp(b.speed / 30, 0, 1.3), rpm = clamp(0.35 + 0.55 * k + 0.35 * b.thr + (b.gnd ? 0 : 0.25 * b.thr) + (b.boosting ? 0.2 : 0), 0.3, 1.6);
    setLoop('engine', state.mode === 'crash' ? 0.03 : 0.07 + 0.16 * Math.max(b.thr, 0.25 * k) + (b.boosting ? 0.08 : 0), 0.5 + 0.75 * rpm);
  } else setLoop('engine', scene === 'title' || scene === 'garage' || scene === 'stages' ? 0.035 : 0, 0.6);
}
function updateMusic() { // the drive tune on the road, the garage tune everywhere else
  if (!audio || !music.drive) return;
  const want = scene === 'play' || scene === 'pause' || scene === 'crash' ? 'drive' : 'garage', hidden = document.visibilityState === 'hidden';
  for (const [k, el] of Object.entries(music)) {
    const on = k === want && !muted && !hidden;
    el.volume = on ? clamp(tune.musicVolume * (scene === 'pause' ? 0.4 : 1), 0, 1) : 0;
    if (on && el.paused) el.play().catch(() => {});
    if (!on && !el.paused) el.pause();
  }
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; updateMusic(); updateLoops(); }
addEventListener('tune', () => setMuted(muted));
document.addEventListener('visibilitychange', () => updateMusic());

