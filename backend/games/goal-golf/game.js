// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// Screen, saving, input, sound, the 3D world and the match. Menus, coins and ads are in ui.js.
'use strict';
const params = new URLSearchParams(location.search);
const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });
const STEP = 1 / 60;
const W = 1280, H = 720;
const FONT = '"Fredoka", "Trebuchet MS", "Segoe UI", Arial, sans-serif';
if (document.fonts) document.fonts.load('600 20px Fredoka');
const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
const CHEAP = params.get('render') === 'cheap';
let vseed = 977; // looks only: gameplay is fully deterministic
function vr() { vseed = (vseed + 0x6D2B79F5) | 0; let t = Math.imul(vseed ^ (vseed >>> 15), vseed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const events = [];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const HOLES = SIM.HOLES, R = SIM.BALL_R;
const worldOf = i => (i < 12 ? 0 : i < 24 ? 1 : i < 36 ? 2 : 3);
const isBoss = i => i % 12 === 11;
const dayNumber = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };

// ---- Screen: a 16:9 stage, the 3D world under a 2D HUD ---------------------------------------
const stage = document.getElementById('stage');
const worldCanvas = document.getElementById('world');
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const T = THREE, MOD = window.MODELS;
const renderer = new T.WebGLRenderer({ canvas: worldCanvas, antialias: !CHEAP });
renderer.shadowMap.enabled = !CHEAP; renderer.shadowMap.type = T.PCFShadowMap;
const camera = new T.PerspectiveCamera(46, W / H, 0.5, 600);
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H), cw = Math.round(W * k), ch = Math.round(H * k);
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

// ---- Saved progress: this browser only, no login. Old saves keep their progress. ------------------
const SAVE_KEY = 'goal-golf-save-v1';
function loadSave() {
  const base = { unlocked: 1, stars: {}, best: {}, skin: 'classic', goals: 0, finished: 0, muted: false,
    coins: 100, trail: 'none', party: 'confetti', owned: {}, helpers: { aim: 2, undo: 2, kick: 1 }, fails: {}, daily: { last: 0, streak: 0 }, chestDay: 0 };
  let s = null;
  try { s = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { /* private mode */ }
  const out = s && typeof s === 'object' ? { ...base, ...s } : base;
  out.helpers = { ...base.helpers, ...out.helpers }; out.daily = { ...base.daily, ...out.daily };
  // players who finished the first 12 holes carry straight on into the second world
  if (out.stars[11] && out.unlocked < 13) out.unlocked = 13;
  return out;
}
let save = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
addEventListener('pagehide', persist);
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

// ---- Input: drag anywhere to aim, the bend bar, keys ------------------------------------------
const down = new Set(), hit = new Set();
const pressed = code => hit.has(code);
const taps = [];
let drag = null, bendDrag = null;
const BEND = { x: 420, y: 646, w: 440, h: 44 };
const TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
let buttons = [];
function button(x, y, w, h, fn) { buttons.push({ x, y, w, h, fn }); }
const inRect = (p, z, pad = 0) => p.x >= z.x - pad && p.x <= z.x + z.w + pad && p.y >= z.y - pad && p.y <= z.y + z.h + pad;
function takeTaps() {
  while (taps.length) {
    const t = taps.shift();
    for (let i = buttons.length - 1; i >= 0; i--) { if (inRect(t, buttons[i])) { buttons[i].fn(); break; } }
  }
}
function toHud(e) { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
addEventListener('keydown', e => {
  startAudio();
  if (!e.repeat) { down.add(e.code); hit.add(e.code); }
  if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => down.delete(e.code));
const setBend = x => { const v = clamp((x - (BEND.x + BEND.w / 2)) / (BEND.w / 2 - 22), -1, 1); state.curve = Math.abs(v) < 0.07 ? 0 : v; };
canvas.addEventListener('pointerdown', e => {
  startAudio(); e.preventDefault();
  const p = toHud(e);
  if (scene === 'play') {
    if (state.mode === 'intro') { state.introT = 99; return; }
    if (buttons.some(b => inRect(p, b))) { taps.push(p); return; }
    if (inRect(p, BEND, 14)) { bendDrag = e.pointerId; setBend(p.x); return; }
    if (state.mode === 'aim' && !drag) { drag = { id: e.pointerId, sx: p.x, sy: p.y, x: p.x, y: p.y }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic event */ } }
    return;
  }
  taps.push(p);
});
canvas.addEventListener('pointermove', e => {
  const p = toHud(e);
  if (bendDrag === e.pointerId) setBend(p.x);
  if (drag && drag.id === e.pointerId) { drag.x = p.x; drag.y = p.y; }
});
addEventListener('pointerup', e => {
  if (bendDrag === e.pointerId) { bendDrag = null; sfx('click'); }
  if (drag && drag.id === e.pointerId) {
    const a = aimFromDrag(); drag = null;
    if (a && scene === 'play' && state.mode === 'aim') doKick(a.angle, a.power);
  }
});
addEventListener('pointercancel', () => { drag = null; bendDrag = null; });
addEventListener('blur', () => { down.clear(); drag = null; bendDrag = null; });
function aimFromDrag() { // pull back like a catapult: the kick goes the opposite way
  if (!drag) return null;
  const dx = drag.sx - drag.x, dy = drag.sy - drag.y, len = Math.hypot(dx, dy);
  if (len < tune.dragDead) return null;
  return { angle: Math.atan2(dx, -dy), power: clamp((len - tune.dragDead) / (tune.dragFull - tune.dragDead), 0, 1) };
}
function toggleChip() { if (state.mode !== 'aim') return; state.chip = !state.chip; sfx('click'); }

// ---- Audio: CC0 recordings (assets/audio/CREDITS.md) -------------------------------------------
const SOUND_FILES = { kick: 3, board: 2, wall: 2, post: 1, keeper: 2, dummy: 2, mill: 2, mud: 2, net: 1, goal: 1, star: 1, fail: 1, click: 1, buzz: 1, swish: 1, unlock: 1, cup: 1, whistle: 1, bumper: 1, portal: 1, land: 1, coin: 1, buy: 1 };
const SOUND_VOL = { kick: 0.85, board: 0.45, wall: 0.6, post: 0.65, keeper: 0.75, dummy: 0.6, mill: 0.65, mud: 0.45, net: 0.7, goal: 0.85, star: 0.55, fail: 0.6, click: 0.4, buzz: 0.4, swish: 0.4, unlock: 0.6, cup: 0.8, whistle: 0.45, bumper: 0.55, portal: 0.55, land: 0.5, coin: 0.4, buy: 0.6 };
const MUSIC = ['menu', 'play', 'street', 'beach', 'snow', 'space'];
const soundNames = [];
for (const [k, n] of Object.entries(SOUND_FILES)) for (let i = 1; i <= n; i++) soundNames.push(n === 1 ? k : k + i);
const soundUrl = n => `assets/audio/${n}.mp3`;
const rawSounds = {};
const soundsFetched = location.protocol === 'file:' ? Promise.resolve(false)
  : Promise.all(soundNames.map(n => fetch(soundUrl(n)).then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n)))).then(b => { rawSounds[n] = b; }))).then(() => true, () => false);
let audio = null, muted = save.muted, voices = 0;
const buffers = {}, elements = {}, lastSfx = {}, music = {};
function startAudio() {
  if (!audio) {
    const ac = window.GAME_AUDIO || new (window.AudioContext || window.webkitAudioContext)();
    const out = ac.createGain(); out.gain.value = muted ? 0 : tune.volume;
    out.connect(ac.destination); audio = { ac, out, mode: 'loading' };
    const useElements = () => { for (const n of soundNames) { const el = new Audio(soundUrl(n)); el.preload = 'auto'; elements[n] = el; } audio.mode = 'elements'; };
    soundsFetched.then(ok => {
      if (!ok) { useElements(); return; }
      Promise.all(soundNames.map(n => ac.decodeAudioData(rawSounds[n].slice(0)).then(b => { buffers[n] = b; }))).then(() => { audio.mode = 'buffers'; }, useElements);
    });
    for (const k of MUSIC) { const el = new Audio(); el.src = soundUrl('music-' + k); el.loop = true; el.preload = 'none'; el.volume = 0; music[k] = el; }
  }
  if (audio.ac.state === 'suspended') audio.ac.resume();
  updateMusic();
}
function sfx(name, { vol = 1, rate = 0, delay = 0 } = {}) {
  if (!audio || muted || audio.mode === 'loading') return;
  const now = clock.now();
  if (!delay && lastSfx[name] && now - lastSfx[name] < 0.08) return;
  lastSfx[name] = now;
  const n = SOUND_FILES[name]; if (!n) return;
  const file = n === 1 ? name : name + (1 + Math.floor(vr() * n)), r = rate || (n > 1 ? 0.93 + vr() * 0.14 : 1), v = vol * SOUND_VOL[name];
  if (audio.mode === 'buffers') {
    const b = buffers[file]; if (!b || voices > 24) return;
    const src = audio.ac.createBufferSource(), g = audio.ac.createGain();
    src.buffer = b; src.playbackRate.value = r; g.gain.value = v; src.connect(g).connect(audio.out);
    voices++; src.onended = () => { voices--; }; src.start(audio.ac.currentTime + delay);
  } else {
    const el = elements[file]; if (!el) return;
    const go = () => { const c = el.cloneNode(); c.volume = clamp(v * tune.volume, 0, 1); c.playbackRate = r; c.play().catch(() => {}); };
    delay ? setTimeout(go, delay * 1000) : go();
  }
}
function updateMusic() {
  if (!audio || !music.menu) return;
  const want = (scene === 'play' || scene === 'pause') && state ? ART.THEMES[state.theme].music : 'menu', hidden = document.visibilityState === 'hidden';
  for (const [k, el] of Object.entries(music)) {
    const on = k === want && !muted && !hidden;
    el.volume = on ? clamp((scene === 'pause' ? 0.12 : k === 'menu' ? 0.34 : 0.22) * tune.volume, 0, 1) : 0;
    if (on && el.paused) el.play().catch(() => {});
    if (!on && !el.paused) el.pause();
  }
}
function setMuted(m) { muted = m; if (audio) audio.out.gain.value = m ? 0 : tune.volume; updateMusic(); }
function toggleSound() { setMuted(!muted); if (!enz.adPaused) { save.muted = muted; persist(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); drag = null; if (scene === 'play') scene = 'pause'; } updateMusic(); });

// ---- The 3D world -------------------------------------------------------------------------------
const world = new T.Scene();
world.fog = new T.Fog(0x587fb8, 70, 190);
const hemi = new T.HemisphereLight(0xe8f2ff, 0x3d6b3a, 1.5); world.add(hemi);
const sun = new T.DirectionalLight(0xfff1d6, 2.1);
sun.castShadow = !CHEAP; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006;
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 30, bottom: -30, near: 1, far: 90 });
sun.position.set(-14, 30, 12); world.add(sun); world.add(sun.target);
const apron = new T.Mesh(new T.PlaneGeometry(400, 400), new T.MeshLambertMaterial({ color: 0x2f7a33 })); apron.rotation.x = -Math.PI / 2; apron.position.y = -0.03; apron.receiveShadow = true; world.add(apron);
const skies = {};
let holeGroup = null, view = null;
function srand(s) { return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function buildHole(def, theme, index) {
  if (holeGroup) { world.remove(holeGroup); holeGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  holeGroup = new T.Group(); world.add(holeGroup);
  const th = ART.THEMES[theme];
  world.background = skies[theme] || (skies[theme] = ART.sky(theme));
  world.fog.color.setHex(th.fog); hemi.color.setHex(th.hemi[0]); hemi.groundColor.setHex(th.hemi[1]); hemi.intensity = th.hemi[2];
  sun.color.setHex(th.sun[0]); sun.intensity = th.sun[1];
  apron.visible = theme !== 'space'; apron.material.color.setHex(th.ground);
  view = ART.build(def, theme, holeGroup, srand(101 + index * 77));
}

const ballRoot = new T.Group(); world.add(ballRoot);
let ballMesh = null, ballSkin = '';
function dressBall() {
  if (ballSkin === save.skin && ballMesh) return;
  if (ballMesh) { ballRoot.remove(ballMesh); ballMesh.geometry.dispose(); }
  ballSkin = save.skin; ballMesh = MOD.ball(R, save.skin); ballMesh.scale.setScalar(1.16); ballRoot.add(ballMesh);
}
const ringMesh = new T.Mesh(new T.RingGeometry(R * 1.7, R * 2.15, 40), new T.MeshBasicMaterial({ color: 0xffe36a, transparent: true, opacity: 0.9, depthWrite: false }));
ringMesh.rotation.x = -Math.PI / 2; world.add(ringMesh);
const ballShadow = new T.Mesh(new T.CircleGeometry(R * 1.1, 20), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false }));
ballShadow.rotation.x = -Math.PI / 2; world.add(ballShadow);
const dots = [];
for (let i = 0; i < 46; i++) { const m = new T.Mesh(new T.SphereGeometry(0.11, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); m.visible = false; world.add(m); dots.push(m); }
const bits = [];
const bitGeo = new T.PlaneGeometry(0.16, 0.24);
for (let i = 0; i < 300; i++) { const m = new T.Mesh(bitGeo, new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, transparent: true })); m.visible = false; world.add(m); bits.push({ mesh: m, life: 0 }); }
let bitNext = 0;
function burst(x, y, z, n, colors, speed, up, size = 1, life = 1.4, gravity = 9) {
  for (let i = 0; i < n; i++) {
    const b = bits[bitNext = (bitNext + 1) % bits.length];
    Object.assign(b, { x, y, z, vx: (vr() - 0.5) * speed, vy: up * (0.4 + vr()), vz: (vr() - 0.5) * speed, life: life * (0.6 + vr() * 0.6), spin: 3 + vr() * 9, g: gravity });
    b.mesh.material.color.setHex(colors[Math.floor(vr() * colors.length)]); b.mesh.scale.setScalar(size * (0.6 + vr() * 0.7)); b.mesh.visible = true;
  }
}
function updateBits(dt) {
  for (const b of bits) {
    if (b.life <= 0) continue;
    b.life -= dt; if (b.life <= 0) { b.mesh.visible = false; continue; }
    b.vy -= b.g * dt; b.vx *= 0.985; b.vz *= 0.985; b.x += b.vx * dt; b.y = Math.max(0.03, b.y + b.vy * dt); b.z += b.vz * dt;
    b.mesh.position.set(b.x, b.y, b.z); b.mesh.rotation.x += b.spin * dt; b.mesh.rotation.y += b.spin * 0.7 * dt;
    b.mesh.material.opacity = Math.min(1, b.life * 2.5);
  }
}

// ---- The match ---------------------------------------------------------------------------------
let scene = 'title', state;
function freshState(i, daily) {
  const def = daily ? SIM.mirror(HOLES[i]) : HOLES[i];
  return { hole: i, def, daily: daily || 0, theme: ART.themeOf(i), t: 0, mode: 'aim', modeT: 0, introT: 0, ball: SIM.newBall(def.start[0], def.start[1]), kicks: 0, maxKicks: def.shots, curve: 0, chip: false,
    keyAngle: 0, keyPower: 0.6, usedKeys: false, popup: null, shake: 0, excite: 0, stars: 0, reward: 0, newUnlock: '', usedExtra: false, doubled: false, fullAim: false, undo: null, tipT: 7, trailT: 0, mudT: 0, netPulse: 0, partyT: 0, lastResult: null };
}
function startHole(i, daily) {
  state = freshState(i, daily); dressBall(); buildHole(state.def, state.theme, i);
  state.ball.rest = 1; state.mode = 'intro'; scene = 'play'; drag = null; sfx('whistle'); updateMusic(); events.push({ type: 'hole', n: i + 1 });
}
function toMenu() {
  scene = 'title'; drag = null;
  const i = clamp(save.unlocked, 1, HOLES.length) - 1;
  state = freshState(i); buildHole(state.def, state.theme, i); dressBall();
  menuWorld = worldOf(i);
}
function popup(title, sub = '', color = 'gold', time = 1.5) { state.popup = { title, sub, color, t: time, max: time }; }
function doKick(angle, power) {
  if (state.mode !== 'aim' || state.kicks >= state.maxKicks) return;
  const b = state.ball;
  state.undo = { ball: { ...b, ai: b.ai ? b.ai.map(a => ({ ...a })) : null }, kicks: state.kicks };
  SIM.kick(b, angle, power, state.curve, tune, state.chip);
  state.kicks++; state.mode = 'roll'; state.modeT = 0; state.tipT = 0; state.fullAim = false;
  sfx('kick', { vol: 0.55 + 0.45 * power }); if (power > 0.6 || state.chip) sfx('swish', { delay: 0.08 });
  burst(b.x, 0.1, b.z, 10 + Math.round(power * 14), ART.THEMES[state.theme].grass, 3 + power * 3, state.chip ? 4 : 2.5, 0.55, 0.6);
  events.push({ type: 'kick', angle, power, curve: state.curve, chip: state.chip });
}
const HIT_SOUND = { board: 'board', wall: 'wall', tall: 'wall', mover: 'wall', car: 'wall', keeper: 'keeper', smart: 'keeper', boss: 'keeper', chaser: 'dummy', jumper: 'dummy', dummy: 'dummy', mill: 'mill', hub: 'wall', post: 'post', bumper: 'bumper', ramp: 'swish', portal: 'portal', land: 'land' };
function onHits(hits) {
  for (const h of hits) {
    const k = HIT_SOUND[h.kind]; if (!k) continue;
    sfx(k, { vol: clamp(h.speed / 14, 0.25, 1) });
    if (h.kind === 'portal') { burst(h.x, 0.5, h.z, 18, [0x3fd0ff, 0xff9a2a, 0xffffff], 5, 3, 0.7, 0.6, 3); continue; }
    if (h.kind === 'land') { burst(h.x, 0.08, h.z, 10, ART.THEMES[state.theme].grass, 3, 2, 0.55, 0.5); continue; }
    if (h.speed > 6) { state.shake = Math.min(0.35, h.speed / 60); burst(h.x, h.y + 0.5, h.z, 6, [0xffffff, 0xffe36a], 4, 2, 0.4, 0.4); }
    if (state.mode === 'roll') {
      if ((h.kind === 'keeper' || h.kind === 'smart' || h.kind === 'boss') && h.speed > 3) { popup('SAVED!', h.kind === 'keeper' ? 'The keeper got there' : 'He read it. Bend it later', '#9ff58a', 1.1); state.excite = Math.max(state.excite, 0.45); }
      if (h.kind === 'post' && h.speed > 4) { popup('OFF THE POST!', '', '#ffffff', 1); state.excite = Math.max(state.excite, 0.5); }
    }
  }
}
function scoreGoal() {
  const def = state.def, stars = state.kicks < def.par ? 3 : state.kicks === def.par ? 2 : 1;
  state.mode = 'goal'; state.modeT = 0; state.stars = stars; state.excite = 1; state.netPulse = 1; state.shake = 0.4; state.partyT = 1.8;
  awardGoal(stars);
  popup('GOAL!', state.kicks === 1 ? 'First-time strike!' : `Scored in ${state.kicks} kicks`, 'gold', 2.4);
  sfx('net'); sfx('goal', { delay: 0.12 });
  celebrate(def.goal.x, -def.len / 2 + 1);
  events.push({ type: 'goal', hole: state.hole + 1, kicks: state.kicks, stars, daily: state.daily });
}
function celebrate(x, z) {
  if (save.party === 'fireworks') { for (let k = 0; k < 3; k++) burst(x + (k - 1) * 3.4, 4 + (k % 2) * 1.6, z - 1, 60, [[0xff4a6a, 0xffb0c0], [0x4fd2ff, 0xd0f4ff], [0xffd23a, 0xfff2b0]][k], 12, 3, 0.8, 1.6, 5); }
  else if (save.party === 'goldrain') { for (let k = 0; k < 7; k++) burst(x + (k - 3) * 1.5, 6.5, z + (vr() - 0.5) * 3, 24, [0xffd23a, 0xfff0a0, 0xe8a400], 3, 1.5, 1.1, 2.8, 4); }
  else burst(x, 2.6, z, 130, [0xffd23a, 0xff5a4a, 0x4fd2e6, 0xffffff, 0x7ad35a], 11, 6, 1.1, 2.6, 6);
}
function stepPhysics(dt) {
  const hits = [];
  const res = SIM.stepBall(state.def, state.ball, state.t, dt, tune, hits);
  onHits(hits);
  if (res === 'goal' && state.mode !== 'goal') scoreGoal();
}
function updatePlay(dt) {
  state.t += dt; state.modeT += dt;
  if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; drag = null; return; }
  takeTaps();
  if (scene !== 'play') return;
  if (state.popup) { state.popup.t -= dt; if (state.popup.t <= 0) state.popup = null; }
  state.shake = Math.max(0, state.shake - dt * 1.4); state.excite = Math.max(0, state.excite - dt * 0.28); state.netPulse = Math.max(0, state.netPulse - dt * 1.6);
  if (state.tipT > 0 && state.mode !== 'intro') state.tipT -= dt;
  updateBits(dt);
  if (state.mode === 'intro') { state.introT += dt; if (state.introT > 2.6 || pressed('Space') || pressed('Enter')) { state.mode = 'aim'; state.modeT = 0; } return; }
  const b = state.ball, def = state.def;
  if (state.mode === 'goal') { // the ball settles into the back of the net
    const back = -def.len / 2 - SIM.GOAL_DEPTH + R + 0.1;
    b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= Math.exp(-3 * dt); b.vz *= Math.exp(-3 * dt);
    b.y = Math.max(0, b.y + b.vy * dt); b.vy = b.y > 0 ? b.vy - 20 * dt : 0;
    if (b.z < back) { b.z = back; b.vz = Math.abs(b.vz) * 0.12; }
    b.x = clamp(b.x, def.goal.x - def.goal.w / 2 + R, def.goal.x + def.goal.w / 2 - R);
    state.partyT -= dt;
    if (save.party !== 'confetti' && state.partyT > 0 && Math.floor(state.partyT * 3) !== Math.floor((state.partyT + dt) * 3)) celebrate(def.goal.x + (vr() - 0.5) * 6, -def.len / 2 + 1);
    if (state.modeT > 2.5) openResult();
    return;
  }
  stepPhysics(dt);
  if (state.mode === 'goal') return;
  const sp = Math.hypot(b.vx, b.vz), air = b.y > 0.05;
  const inMud = !air && (def.mud || []).some(([x, z, r]) => (b.x - x) ** 2 + (b.z - z) ** 2 < r * r);
  state.trailT -= dt;
  if (state.mode === 'roll' && sp > 4 && state.trailT <= 0) {
    state.trailT = 0.032;
    const tr = TRAILS.find(t => t.id === save.trail);
    if (tr && tr.colors) burst(b.x, b.y + R, b.z, 3, tr.colors, 0.8, 0.6, 0.85, 0.5, tr.fall);
    else if (!air) burst(b.x, 0.08, b.z, 2, inMud ? [0x6b4a2a, 0x4a311c] : ART.THEMES[state.theme].grass, 1.6, 1.4, inMud ? 0.7 : 0.4, 0.45);
  }
  state.mudT -= dt; if (inMud && sp > 2 && state.mudT <= 0) { state.mudT = 0.22; sfx('mud'); }
  if (state.mode === 'roll') {
    if (b.rest > 0.35 || state.modeT > 14) {
      if (state.kicks >= state.maxKicks) { state.mode = 'fail'; state.modeT = 0; popup('OUT OF KICKS', '', '#ff8a6a', 1.5); sfx('fail'); }
      else { state.mode = 'aim'; state.modeT = 0; b.vx = 0; b.vz = 0; b.rest = Math.max(b.rest, 0.4); state.keyAngle = Math.atan2(def.goal.x - b.x, b.z + def.len / 2); }
    }
  } else if (state.mode === 'fail') { if (state.modeT > 1.6) openFail(); }
  else if (state.mode === 'aim') {
    if (b.rest === 0 && sp > 1.6) { state.mode = 'roll'; state.modeT = 0; drag = null; return; } // a sail or a car knocked it
    const turn = (down.has('ArrowRight') ? 1 : 0) - (down.has('ArrowLeft') ? 1 : 0), pow = (down.has('ArrowUp') ? 1 : 0) - (down.has('ArrowDown') ? 1 : 0);
    const bend = (down.has('KeyE') || down.has('KeyD') ? 1 : 0) - (down.has('KeyQ') || down.has('KeyA') ? 1 : 0);
    if (turn || pow) state.usedKeys = true;
    state.keyAngle += turn * tune.keyTurn * dt; state.keyPower = clamp(state.keyPower + pow * 0.7 * dt, 0, 1); state.curve = clamp(state.curve + bend * 1.2 * dt, -1, 1);
    if (pressed('KeyF')) state.curve = 0;
    if (pressed('KeyC')) toggleChip();
    if (pressed('KeyZ')) useHelper('undo');
    if (pressed('KeyX')) useHelper('aim');
    if (pressed('Space') || pressed('Enter')) { if (!state.usedKeys) { state.usedKeys = true; state.keyAngle = Math.atan2(def.goal.x - b.x, b.z + def.len / 2); } else doKick(state.keyAngle, state.keyPower); }
  }
  if (pressed('KeyR')) startHole(state.hole, state.daily);
}

// ---- Camera and world sync --------------------------------------------------------------------
const camPos = new T.Vector3(0, 20, 28), camLook = new T.Vector3(), wantPos = new T.Vector3(), wantLook = new T.Vector3();
let camT = 0, goalOff = false;
// The path the kick would take. Normally it is short and ignores everything that moves; the Full Aim
// helper shows the true flight, traffic and keepers included.
function aimPath(a) {
  const b = state.ball, ghost = SIM.newBall(b.x, b.z, b);
  SIM.kick(ghost, a.angle, a.power, state.curve, tune, state.chip);
  const full = state.fullAim, def = full ? state.def : { ...state.def, keepers: [], mills: [], movers: [], cars: [], jumpers: [], smart: [], boss: [], chasers: [], _ai: [] };
  const steps = Math.round((full ? tune.fullAimTime : SIM.WORLDS[worldOf(state.hole)].aim) * 60), pts = [];
  let t = state.t;
  for (let i = 1; i <= steps; i++) {
    const done = SIM.stepBall(def, ghost, t, STEP, tune, null, !full) === 'goal'; t += STEP;
    if (i % (full ? 3 : 2) === 0) pts.push({ x: ghost.x, y: ghost.y, z: ghost.z, k: i / steps });
    if (done || ghost.rest > 0.1 || pts.length >= dots.length) break;
  }
  return pts;
}
function syncWorld() {
  const def = state.def, b = state.ball, gz = -def.len / 2, t = state.t;
  const now = clock.now(), dt = clamp(now - camT, 0, 0.1); camT = now;
  ballRoot.position.set(b.x, R * 1.16 + b.y, b.z);
  const dx = b.x - (ballRoot.userData.px ?? b.x), dz = b.z - (ballRoot.userData.pz ?? b.z), moved = Math.hypot(dx, dz);
  if (moved > 0.0001 && moved < 3) ballMesh.rotateOnWorldAxis(new T.Vector3(dz / moved, 0, -dx / moved), moved / R);
  ballRoot.userData.px = b.x; ballRoot.userData.pz = b.z;
  ballShadow.visible = b.y > 0.1; ballShadow.position.set(b.x, 0.045, b.z); ballShadow.scale.setScalar(1 / (1 + b.y * 0.2));
  ringMesh.visible = scene === 'play' && state.mode === 'aim'; ringMesh.position.set(b.x, 0.05, b.z); ringMesh.scale.setScalar(1 + 0.09 * Math.sin(t * 5));
  ringMesh.material.color.setHex(state.chip ? 0x6ef0ff : 0xffe36a);
  // everything that moves takes its place from the same maths the ball collides with
  const ob = SIM.obstacles(def, t, b);
  const of = (...kinds) => ob.boxes.filter(o => kinds.includes(o.kind));
  of('mover').forEach((o, i) => { view.movers[i].position.x = o.x; });
  of('car').forEach((o, i) => { view.cars[i].position.x = o.x; view.cars[i].position.y = Math.abs(Math.sin(t * 17 + i)) * 0.02; });
  const pose = (m, o) => { m.position.x = o.x; const body = m.userData.body; body.rotation.z = clamp(-o.vx * 0.07, -0.34, 0.34); body.position.y = Math.abs(Math.sin(t * 7 + o.z)) * 0.07; };
  of('keeper').forEach((o, i) => pose(view.keepers[i], o));
  of('smart', 'boss', 'chaser').forEach((o, i) => pose(view.reactive[i], o));
  of('jumper').forEach((o, i) => { const m = view.jumpers[i]; m.position.y = o.y0; m.userData.body.position.y = 0; });
  (def.mills || []).forEach(([, , , speed, phase], i) => { const m = view.mills[i]; m.userData.sails.rotation.y = -(t * speed + phase); m.userData.top.rotation.z = t * speed * 1.6; });
  view.portals.forEach((p, i) => { p.userData.spin.rotation.y = t * (i % 2 ? -3 : 3); });
  view.bumpers.forEach((m, i) => { m.userData.halo.scale.setScalar(1 + 0.08 * Math.sin(t * 4 + i)); });
  for (const f of view.floaters) { if (f.y !== undefined) { f.m.position.y = f.y + Math.sin(t * 0.6 + f.ph) * f.amp; f.m.rotation.x = t * f.spin; f.m.rotation.y = t * f.spin * 0.6; } else f.m.position.x = f.x + Math.sin(t * 0.5 + f.ph) * f.amp; }
  view.goal.userData.net.position.z = -Math.sin(state.netPulse * 14) * state.netPulse * 0.18;
  for (const s of view.stands) s.userData.wave(t, state.excite);
  const a = scene === 'play' && state.mode === 'aim' ? (aimFromDrag() || (state.usedKeys ? { angle: state.keyAngle, power: state.keyPower } : null)) : null;
  const pts = a ? aimPath(a) : [];
  dots.forEach((d, i) => {
    const p = pts[i]; d.visible = !!p; if (!p) return;
    d.position.set(p.x, 0.24 + p.y, p.z); d.scale.setScalar(state.fullAim ? 0.9 : 1.15 - 0.5 * p.k); d.material.opacity = state.fullAim ? 0.92 : 0.95 - 0.6 * p.k;
    d.material.color.setHSL(state.fullAim ? 0.38 : state.chip ? 0.52 : 0.14 - 0.14 * a.power, 1, 0.74 - 0.18 * a.power);
  });
  // camera: close behind the ball, looking up the pitch; a flyover opens each hole
  let snap = false;
  goalOff = false;
  if (scene === 'title' || scene === 'shop') {
    const s = Math.sin(t * 0.16);
    wantPos.set(s * 9, 12.5, def.len * 0.5 + 9); wantLook.set(-5.5, 0.5, -3); snap = true;
  } else {
    // The ball sits above the bend bar (screen y 590). The view reaches the goal when it is close
    // enough; further away it stays near the ball so it never looks tiny, and a marker points on.
    const tilt = 0.86, half = Math.tan(camera.fov * Math.PI / 360);
    const cot = y => 1 / Math.tan(tilt - Math.atan((1 - 2 * y / H) * half));
    const near = Math.max(b.z, gz + 9), whole = near - (gz - 0.6), span = clamp(whole, 14, 21);
    goalOff = whole > 22.5;
    const height = span / (cot(128) - cot(590)), cz = near + height * cot(590);
    const fx = clamp(b.x * 0.34, -2.8, 2.8);
    wantPos.set(fx, height, cz); wantLook.set(fx * 0.8, 0, cz - height / Math.tan(tilt));
    if (state.mode === 'intro') {
      const k = ease(clamp((state.introT - 0.5) / 1.8, 0, 1));
      wantPos.set(lerp(def.goal.x + 7, wantPos.x, k), lerp(6.5, wantPos.y, k), lerp(gz + 13, wantPos.z, k));
      wantLook.set(lerp(def.goal.x, wantLook.x, k), lerp(1.2, wantLook.y, k), lerp(gz, wantLook.z, k)); snap = true; goalOff = false;
    }
    if (state.mode === 'goal' || scene === 'results') {
      const k = ease(clamp(state.mode === 'goal' ? state.modeT / 1.1 : 1, 0, 1));
      wantPos.lerp(new T.Vector3(def.goal.x + 6.5, 5.2, gz + 10.5), k); wantLook.lerp(new T.Vector3(def.goal.x, 1.1, gz - 0.4), k); goalOff = false;
    }
  }
  const k = snap || params.get('manual') === '1' ? 1 : 1 - Math.exp(-dt * 4.5);
  camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
  const sh = state.shake;
  camera.position.set(camPos.x + (vr() - 0.5) * sh, camPos.y + (vr() - 0.5) * sh, camPos.z + (vr() - 0.5) * sh); camera.lookAt(camLook);
}
function render3d() { syncWorld(); renderer.render(world, camera); ctx.clearRect(0, 0, W, H); }
const projV = new T.Vector3();
function toScreen(x, y, z) { projV.set(x, y, z).project(camera); return { x: (projV.x + 1) / 2 * W, y: (1 - projV.y) / 2 * H }; }
