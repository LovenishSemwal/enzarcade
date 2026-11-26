// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// The game: save and shop, stage loading, the run (physics steps, tricks, landings, coins, checkpoints, crashes, respawns),
// the camera, the rider and the effects. Drawing the menus and the HUD is screens.js.
const P = window.BikePhys, WLD = window.WORLD;
const STAGES = WLD.STAGES;

// ---- Saved between visits: coins, garage upgrades, paint, stage results (this browser only) -------------------------
const SAVE_KEY = 'downhill-bike-save-v1';
function loadSave() {
  const base = { coins: 0, up: { engine: 0, tyres: 0, suspension: 0, boost: 0 }, paint: 0, stages: {}, flips: 0, bestAir: 0, runs: 0, seen: {} };
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) return { ...base, ...s, up: { ...base.up, ...s.up }, seen: { ...base.seen, ...s.seen } }; } catch (e) { /* private mode */ }
  return base;
}
let save = loadSave();
function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* private mode */ } }
addEventListener('pagehide', persist);
const UPG = [
  { id: 'engine', name: 'Engine', icon: 'engine', text: 'More punch and a higher top speed on every level.' },
  { id: 'tyres', name: 'Tyres', icon: 'tyre', text: 'Knobbier rubber: more grip on dirt, snow and ice.' },
  { id: 'suspension', name: 'Suspension', icon: 'susp', text: 'Softer landings: a wider window for a clean landing.' },
  { id: 'boost', name: 'Boost Tank', icon: 'tank', text: 'A bigger tank and a harder push when you boost.' },
];
const upCost = lvl => Math.round(tune.upgradeCost * Math.pow(lvl + 1, 1.45) / 5) * 5;
const stageRec = id => save.stages[id] || (save.stages[id] = { stars: 0, best: 0, score: 0 });
const unlocked = i => i === 0 || (save.stages[STAGES[i - 1].id] && save.stages[STAGES[i - 1].id].stars >= 1);
function tuneObj() { const o = {}; for (const k of ['power', 'topSpeed', 'grip', 'airTorque', 'boostPush', 'boostTop', 'boostTank', 'boostBurn', 'landClean', 'landPerfect', 'flipCharge', 'airCharge']) o[k] = tune[k]; return o; }
const bikeSpecs = () => P.specs(save.up, tuneObj());

// ---- State -----------------------------------------------------------------------------------------------------
let scene = 'title', state = null;
const world = new T.Scene(); world.add(camera);
let WD = null, stageIdx = 0, trk = null, lights = null, sceneHolder = null;
let bikeM = null, riderR = null, riderOK = false, rag = null;
const stageCache = {};
const camState = { x: 0, y: 0, z: 0, dist: 20, fov: 38, shake: 0, init: false };
const popups = [], clockPops = [];
function popup(big, small, color) { popups.push({ big, small, color, t: 0 }); if (popups.length > 4) popups.shift(); }

function stageTrack(i) {
  if (stageCache[i]) return stageCache[i];
  const S = STAGES[i], t = P.makeTrack(S.track);
  const par = S.par || Math.round(t.finishX / 17.8 + 6), jumps = t.jumps.length;
  stageCache[i] = { trk: t, par, scoreTarget: S.score || Math.round(jumps * 420 / 50) * 50 };
  return stageCache[i];
}
function disposeWorld() {
  if (!WD) return;
  world.remove(WD.group); if (lights) { world.remove(lights.hemi, lights.sun, lights.sun.target); camera.remove(...camera.children); }
  WD.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { if (m.map) m.map.dispose(); m.dispose(); } } });
  WD = null;
}
function loadStage(i) {
  stageIdx = i; const S = STAGES[i], d = stageTrack(i); trk = d.trk;
  disposeWorld();
  WD = WLD.build(trk, S.theme, { cheap: CHEAP }); world.add(WD.group);
  lights = WLD.dress(world, camera, WD.th, S.theme, CHEAP);
  world.fog.color.set(WD.th.fog); renderer.setClearColor(WD.th.fog);
  rebuildBike();
}
function rebuildBike() {
  if (bikeM) { world.remove(bikeM); bikeM.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  bikeM = MOD.bike(save.paint, save.up); world.add(bikeM);
  bikeM.traverse(o => { if (o.isMesh) o.castShadow = !CHEAP; });
  if (riderOK) { riderR = RIDER.setup(riderGltf, { suit: MOD.PAINTS[save.paint].body, pants: 0x23262b }); bikeM.add(riderR.root); riderR.root.traverse(o => { if (o.isMesh) o.castShadow = !CHEAP; }); }
  rag = null; bikeM.visible = true;
}
let riderGltf = null;
RIDER.load().then(g => { riderGltf = g; riderOK = true; if (bikeM) rebuildBike(); }, e => console.error('rider', e));

// ---- Effects: dust, sparks, boost flame, confetti (sprites from one pool) --------------------------------------------
const glow = WLD.glowTex();
const fxPool = [];
for (let i = 0; i < 180; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, fog: true })); s.visible = false; s.userData = { t: 0, life: 0 }; world.add(s); fxPool.push(s); }
let fxI = 0;
function emit(x, y, z, o) {
  const s = fxPool[fxI]; fxI = (fxI + 1) % fxPool.length; const u = s.userData;
  Object.assign(u, { vx: 0, vy: 0, vz: 0, g: 0, s0: 0.4, s1: 1.2, a0: 0.6, life: 0.8, t: 0, add: false, color: 0xffffff, drag: 1 }, o);
  s.position.set(x, y, z); s.visible = true; s.material.color.set(u.color); s.material.blending = u.add ? T.AdditiveBlending : T.NormalBlending; s.material.needsUpdate = true; s.scale.setScalar(u.s0); s.material.opacity = u.a0;
}
function updateFx(dt) {
  for (const s of fxPool) { if (!s.visible) continue; const u = s.userData; u.t += dt; if (u.t >= u.life) { s.visible = false; continue; } const k = u.t / u.life; u.vy -= u.g * dt; const dr = Math.pow(u.drag, dt); u.vx *= dr; u.vy *= dr; u.vz *= dr; s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt; s.scale.setScalar(u.s0 + (u.s1 - u.s0) * k); s.material.opacity = u.a0 * (1 - k) * (k < 0.1 ? k / 0.1 : 1); }
}
function dust(x, y, n, spd = 1, color) { const c = color !== undefined ? color : (WD ? WD.th.track : 0xaa8866); for (let i = 0; i < n; i++) emit(x + (vr() - 0.5) * 0.6, y + 0.1, (vr() - 0.5) * 1.6, { vx: (vr() - 0.7) * 5 * spd, vy: 0.8 + vr() * 2.4 * spd, vz: (vr() - 0.5) * 2, s0: 0.4, s1: 1.5 + vr(), a0: 0.45, life: 0.7 + vr() * 0.5, color, drag: 0.4 }); }
function sparkle(x, y, n = 8, color = 0xffe46a) { for (let i = 0; i < n; i++) { const a = vr() * 6.283, sp = 2 + vr() * 4; emit(x, y, 0.3, { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vz: (vr() - 0.5) * 3, s0: 0.35, s1: 0.05, a0: 1, life: 0.5 + vr() * 0.3, add: true, color, drag: 0.2 }); } }
function confetti(x, y, n = 40) { const cols = [0xe84a5f, 0xf2c218, 0x2f9edb, 0x3ab86a, 0xf28ac0, 0xffffff]; for (let i = 0; i < n; i++) { const a = vr() * 6.283, sp = 3 + vr() * 7; emit(x, y + 2, 0.5, { vx: Math.cos(a) * sp, vy: Math.abs(Math.sin(a)) * sp + 3, vz: (vr() - 0.5) * 6, g: 9, s0: 0.3, s1: 0.28, a0: 1, life: 1.4 + vr(), color: cols[i % cols.length], drag: 0.6 }); } }
function flameFx(b, dt) { // boost flame out of the exhaust
  const r = P.rot(b.a, -0.98, 0.18);
  for (let i = 0; i < 2; i++) emit(b.x + r[0], b.y + r[1], 0.2, { vx: -b.vx * 0.25 - 6 * Math.cos(b.a) + (vr() - 0.5), vy: -6 * Math.sin(b.a) + (vr() - 0.5) * 1.5, vz: (vr() - 0.5), s0: 0.7, s1: 0.1, a0: 0.9, life: 0.28 + vr() * 0.12, add: true, color: i ? 0xffd25a : 0xff7a22, drag: 0.1 });
}

// ---- The run ---------------------------------------------------------------------------------------------------
function newRun(i) {
  if (i !== stageIdx || !WD) loadStage(i);
  const d = stageTrack(i);
  state = {
    mode: 'countdown', t: 0, cd: 3.2, time: 0, penalty: 0, score: 0, coinsRun: 0, flips: 0, bestAir: 0, crashes: 0, combo: 0, bestCombo: 0, lastQuality: '',
    bike: P.newBike(trk, trk.startX + 1, 0, bikeSpecs()), inp: { thr: 0, lean: 0, boost: false }, leanV: 0, standV: 0, tuckV: 0, pitchV: 0,
    lastCp: null, crashX: 0, crashJump: null, crashT: 0, finishT: 0, doubled: false, adUsed: false, par: d.par, scoreTarget: d.scoreTarget, stars: 0, rec: false, hint: null, airHint: false, coinChain: 0, coinChainT: 0,
    jumpIdx: -1, startedAir: false, pick: [],
  };
  state.bike.boost = 0; popups.length = 0; clockPops.length = 0;
  for (const c of WD.coins) c.taken = false; for (const c of WD.cps) { c.reached = false; }
  riderToBike(); WD.coinMesh.visible = true; camState.init = false; scene = 'play'; sfx('click'); updateMusic();
  if (!save.seen.start) state.hint = { text: (touchMode ? 'GAS to ride  ·  tap LEAN in the air to flip' : 'W to ride  ·  tap A / D in the air to flip'), t: 0 };
}
function riderToBike() {
  if (!riderR || !riderOK) return;
  if (rag) { world.remove(rag.g); rag = null; }
  bikeM.add(riderR.root); bikeM.visible = true;
}
function respawn(kind) { // 'cp' (last checkpoint), 'jump' (reward: the jump you crashed on) or 'start'
  const s = state; let x = trk.startX + 1, v = 0, boost = 0;
  if (kind === 'cp' && s.lastCp) { x = s.lastCp.x; v = 15; }
  else if (kind === 'jump') { const j = s.crashJump; x = j ? j.rampX - 18 : (s.lastCp ? s.lastCp.x : trk.startX + 1); v = j ? 17 : 0; boost = tune.adRespawnBoost; }
  s.bike = P.newBike(trk, x, v, bikeSpecs()); s.bike.boost = Math.min(boost, s.bike.sp.boostCap); s.mode = kind === 'start' ? 'countdown' : 'run'; s.cd = kind === 'start' ? 3.2 : 0;
  s.combo = 0; s.leanV = 0; riderToBike(); camState.init = false; s.crashT = 0; if (kind !== 'start') { sfx('go', { vol: 0.8 }); popup(kind === 'jump' ? 'BACK AT THE JUMP' : 'BACK IN', kind === 'jump' ? 'full speed + a boost' : 'from the checkpoint', '#9ff58a'); }
  scene = 'play';
}
function finishRun() {
  const s = state; s.mode = 'finish'; s.finishT = 0; const t = s.time + s.penalty;
  s.stars = 1 + (t <= s.par ? 1 : 0) + (s.score >= s.scoreTarget ? 1 : 0);
  popup('FINISH!', '', 'gold'); sfx('finish'); confetti(s.bike.x, s.bike.y, 60);
}
function bankResults() {
  const s = state, rec = stageRec(STAGES[stageIdx].id), t = s.time + s.penalty;
  const prevStars = rec.stars; s.rec = !rec.best || t < rec.best;
  const newStars = Math.max(0, s.stars - prevStars);
  s.coinsEarned = s.coinsRun + tune.finishCoins + Math.round(s.score / tune.scoreCoinDiv) + newStars * tune.starCoins;
  save.coins += s.coinsEarned; if (s.rec) rec.best = Math.round(t * 100) / 100; rec.stars = Math.max(rec.stars, s.stars); rec.score = Math.max(rec.score, s.score);
  save.flips += s.flips; save.bestAir = Math.max(save.bestAir, s.bestAir); save.runs++; persist(); s.banked = true;
}
function bankCoinsOnQuit() { if (state && state.coinsRun && !state.banked && state.mode !== 'finish') { save.coins += Math.round(state.coinsRun); persist(); state.banked = true; } }

function handleEvents(s, b) {
  for (const e of b.events) {
    if (e.t === 'flip') {
      const pts = Math.round(tune.flipPoints * Math.min(2, 1 + (e.n - 1) * 0.5)); s.flips++; s.airScore = (s.airScore || 0) + pts;
      popup(`${e.dir === 'back' ? 'BACK' : 'FRONT'} FLIP${e.n > 1 ? ' x' + e.n : ''}`, `+${pts} stunt points (not banked until you land)`, '#ffe66a'); sfx('drift', { vol: 1 }); sfx('chime', { delay: 0.05, vol: 0.6 }); state.hintDone = true;
    } else if (e.t === 'land') {
      const air = e.air, pts = Math.round(air * tune.airPoints + (s.airScore || 0)), q = e.quality; s.airScore = 0; s.bestAir = Math.max(s.bestAir, air);
      if (q === 'perfect' || q === 'clean') {
        s.combo = Math.min(tune.comboMax, s.combo + 1); s.bestCombo = Math.max(s.bestCombo, s.combo);
        const keep = q === 'perfect' ? tune.perfectKeep : tune.cleanKeep, gain = b.pending * keep, tot = Math.round(pts * s.combo);
        b.boost = Math.min(b.sp.boostCap, b.boost + gain); s.score += tot; b.pending = 0;
        popup(q === 'perfect' ? 'PERFECT LANDING' : 'CLEAN LANDING', `+${tot}  ·  boost +${Math.round(gain)}${s.combo > 1 ? '  ·  combo x' + s.combo : ''}`, q === 'perfect' ? 'gold' : '#9ff58a');
        sfx(q === 'perfect' ? 'star' : 'win', { vol: q === 'perfect' ? 0.9 : 0.55 }); sfx('bump'); dust(b.x, b.y - 0.6, q === 'perfect' ? 14 : 9); if (q === 'perfect') sparkle(b.x, b.y, 14); camState.shake = Math.max(camState.shake, 0.18);
      } else {
        const lost = b.boost * tune.sloppyLose; b.boost -= lost; const had = b.pending; b.pending = 0; s.combo = 0; s.score += Math.round(pts * 0.25);
        popup(q === 'sloppy' ? 'SLOPPY LANDING' : 'HARD LANDING', had > 3 || lost > 3 ? 'boost lost: land flat to the slope' : 'line up with the slope before you land', '#ff9a6a'); sfx('buzz'); sfx('bump'); dust(b.x, b.y - 0.6, 12); camState.shake = Math.max(camState.shake, 0.4);
      }
      s.lastQuality = q; s.hasLanded = true; save.seen.start = true;
    } else if (e.t === 'crash') {
      s.mode = 'crash'; s.crashT = 0; s.crashes++; s.penalty += tune.crashPenalty; s.combo = 0; s.airScore = 0; b.pending = 0; s.crashX = b.x;
      s.crashJump = null; for (const j of trk.jumps) if (b.x > j.rampX - 20 && b.x < j.endX + 6) s.crashJump = j; if (!s.crashJump) { let best = null; for (const j of trk.jumps) if (j.rampX < b.x) best = j; s.crashJump = best; }
      sfx('crash'); sfx('clank', { delay: 0.05 }); camState.shake = 0.9; dust(b.x, b.y - 0.5, 18, 1.5); throwRider(b);
    }
  }
  b.events.length = 0;
}
function throwRider(b) {
  if (!riderR || !riderOK) return;
  const g = new T.Group(); world.add(g); g.position.set(b.x, b.y + 0.9, 0); g.add(riderR.root); riderR.root.rotation.set(0, Math.PI / 2, 0);
  const sp = Math.hypot(b.vx, b.vy); rag = { g, x: b.x, y: b.y + 0.9, vx: b.vx * 1.05 + 1, vy: b.vy + 3.5, a: b.a, w: -b.w * 0.8 + 3, rest: false, t: 0, lay: 0 };
}
function updateRag(dt) {
  if (!rag) return; rag.t += dt;
  if (!rag.rest) {
    rag.vy -= P.G * dt; rag.x += rag.vx * dt; rag.y += rag.vy * dt; rag.a += rag.w * dt;
    const gy = trk.y(rag.x) + 0.45, sl = trk.slope(rag.x);
    if (rag.y < gy) { rag.y = gy; const nx = -Math.sin(sl), ny = Math.cos(sl), vn = rag.vx * nx + rag.vy * ny; if (vn < 0) { rag.vx -= (1.3) * vn * nx; rag.vy -= 1.3 * vn * ny; } rag.vx *= 1 - 3.2 * dt; rag.w *= 1 - 2.0 * dt; if (Math.abs(vn) > 3.5) { dust(rag.x, gy - 0.3, 4); if (rag.t - (rag.lastThump || 0) > 0.2) { sfx('bump', { vol: 0.5 }); rag.lastThump = rag.t; } } if (Math.hypot(rag.vx, rag.vy) < 1.2) { rag.rest = true; rag.restA = sl; } }
  } else { rag.a += (rag.restA + 1.35 - rag.a) * Math.min(1, dt * 6); }
  rag.g.position.set(rag.x, rag.y, 0); rag.g.rotation.z = rag.a;
}
// where the bike will land: step the centre of mass along its flight until it meets the ground
function predictLanding(b) {
  let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
  for (let t = 0.04; t < 4.5; t += 0.04) { x += vx * 0.04; vy -= P.G * 0.04; y += vy * 0.04; if (y - 0.72 < trk.y(x) + 0.02) return { x, y: trk.y(x), t, slope: trk.slope(x) }; }
  return null;
}

// ---- Step of the run -------------------------------------------------------------------------------------------
function updateRun(dt) {
  const s = state, b = s.bike; s.t += dt;
  const inp = readInput(); s.inp = inp;
  if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; return; }
  if (pressed('KeyR') && s.mode !== 'finish') { s.mode = 'crash'; /* handled below by a restart choice */ restartStage(); return; }
  if (s.mode === 'countdown') {
    const prev = Math.ceil(s.cd); s.cd -= dt; if (Math.ceil(s.cd) !== prev && s.cd > 0) sfx('tick', { vol: 0.8 }); if (s.cd <= 0) { s.mode = 'run'; sfx('go'); popup('GO!', '', 'gold'); }
  }
  const drive = s.mode === 'run' ? inp : s.mode === 'finish' ? { thr: 0, lean: inp.lean, brake: 1, boost: false } : s.mode === 'countdown' ? { thr: 0, lean: 0, brake: 1, boost: false } : { thr: 0, lean: 0, brake: 0, boost: false };
  if (s.mode === 'run' || s.mode === 'finish') { if (s.mode === 'run') s.time += dt; }
  const sub = 4; for (let k = 0; k < sub; k++) P.step(trk, b, drive, dt / sub);
  if (s.mode === 'countdown') { b.vx *= 0.9; b.vy *= 0.9; }
  handleEvents(s, b);
  if (b.boosting && s.mode === 'run') { flameFx(b, dt); if (s.t - (s.boostSnd || 0) > 0.5) { sfx('boost', { vol: 0.5 }); s.boostSnd = s.t; } }
  if (b.gnd && b.rearGnd && drive.thr > 0.2 && b.speed > 4 && vr() < 0.7) { const w = b.wheel[0]; dust(w.hx - 0.2, w.hy - 0.35, 1, 0.7); }
  // coins
  for (const c of WD.coins) { if (c.taken) continue; const dx = c.x - b.x; if (Math.abs(dx) > 2.2) continue; if (Math.hypot(dx, c.y - b.y) < 1.35) { c.taken = true; s.coinsRun += tune.coinValue; s.coinChain = Math.min(8, s.coinChainT > 0 ? s.coinChain + 1 : 0); s.coinChainT = 0.7; sfx('coin', { rate: 1 + s.coinChain * 0.06 }); sparkle(c.x, c.y, 5); } }
  s.coinChainT = Math.max(0, s.coinChainT - dt);
  // checkpoints
  for (const c of WD.cps) if (!c.reached && b.x > c.x && s.mode === 'run') { c.reached = true; s.lastCp = c; popup('CHECKPOINT', 'you restart here after a crash', '#9ff58a'); sfx('chime'); clockPops.push({ s: 'saved', t: 0 }); for (const g of [c.flagA, c.flagB]) if (g && g.userData.flag) g.userData.flag.material.color.set(0x7cff7a); }
  if (s.mode === 'run' && b.x > trk.finishX) finishRun();
  if (s.mode === 'finish') { s.finishT += dt; if (s.finishT > 2.4) { bankResults(); scene = 'results'; state.resultT = 0; sfx(s.stars >= 3 ? 'record' : 'win'); } }
  if (s.mode === 'crash') { s.crashT += dt; updateRag(dt); if (s.crashT > 1.5) { scene = 'crash'; } }
  // lean needs to ease for the rider's body
  s.leanV += (inp.lean - s.leanV) * Math.min(1, dt * 7); s.standV += ((b.gnd ? 0 : 1) - s.standV) * Math.min(1, dt * 5); s.tuckV += ((b.boosting ? 1 : 0) - s.tuckV) * Math.min(1, dt * 6);
  // hint: the first time in the air
  if (!b.gnd && b.air > 0.35 && !save.seen.air && s.mode === 'run') { s.hint = { text: (touchMode ? 'LEAN turns the bike in the air: aim to match the slope' : 'A / D turns the bike in the air: aim to match the slope'), t: 0 }; save.seen.air = true; }
  if (s.hint) { s.hint.t += dt; if (s.hint.t > 5.5 || s.hintDone) s.hint = null; }
  popups.forEach(p => { p.t += dt; }); while (popups.length && popups[0].t > 1.9) popups.shift();
  clockPops.forEach(p => { p.t += dt; }); while (clockPops.length && clockPops[0].t > 1.6) clockPops.shift();
  updateFx(dt); WLD.update(WD, s.t, dt, camera.position, b.x);
}
function restartStage() { newRun(stageIdx); }

// ---- World sync: the bike, the rider, the camera --------------------------------------------------------------------
const _v = new T.Vector3();
function syncBike(snap = false, dt = 1 / 60) {
  const s = state, b = s.bike;
  bikeM.position.set(b.x, b.y, 0); bikeM.rotation.set(0, 0, b.a);
  const toLocal = w => { const dx = w.hx - b.x, dy = w.hy - b.y, c = Math.cos(-b.a), sn = Math.sin(-b.a); return [dx * c - dy * sn, dx * sn + dy * c]; };
  MOD.poseBike(bikeM, toLocal(b.wheel[0]), toLocal(b.wheel[1]));
  bikeM.userData.rw.rotation.z = -b.wheel[0].rot; bikeM.userData.fw.rotation.z = -b.wheel[1].rot;
  if (riderR && riderOK) { if (s.mode === 'crash' || scene === 'crash') { if (rag) { RIDER.limp(riderR, rag.g, s.t * 1.3 * (rag.rest ? 0.2 : 1)); } } else RIDER.pose(riderR, bikeM, { lean: s.leanV, stand: s.standV, tuck: s.tuckV, pitch: 0 }); }
  // the landing marker
  if (!b.gnd && s.mode === 'run' && b.air > 0.2) {
    const L = predictLanding(b);
    if (L) { const ang = b.a + b.w * L.t * 0.4, err = Math.abs(P.wrapA(ang - L.slope)) * 180 / Math.PI; lm.visible = true; lm.position.set(L.x, L.y + 0.08, 0); lm.rotation.z = L.slope; const ok = err < b.sp.landTol, per = err < b.sp.perfectTol; lm.userData.mat.color.set(per ? 0xffe66a : ok ? 0x7cff7a : err < b.sp.landTol + 20 ? 0xffa64a : 0xff5a4a); lm.userData.err = err; lm.userData.x = L.x; } else lm.visible = false;
  } else lm.visible = false;
}
const lm = (() => { // landing marker: a glowing chevron strip laid on the ground
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.clearRect(0, 0, 256, 128); x.lineWidth = 14; x.lineJoin = 'round'; x.strokeStyle = '#fff';
  for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(60 + i * 56, 18); x.lineTo(104 + i * 56, 64); x.lineTo(60 + i * 56, 110); x.stroke(); }
  const t = new T.CanvasTexture(c); const m = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9, side: T.DoubleSide, fog: false });
  const g = new T.Group(), p = new T.Mesh(new T.PlaneGeometry(6, 3), m); p.rotation.x = -Math.PI / 2; g.add(p); g.userData.mat = m; g.visible = false; world.add(g); return g;
})();
const camGoal = new T.Vector3();
function updateCamera(dt, snap) {
  const s = state, b = s.bike, cs = camState; let tx = b.x, ty = b.y, spd = b.speed;
  if (rag && (s.mode === 'crash' || scene === 'crash')) { tx = (b.x + rag.x) / 2; ty = (b.y + rag.y) / 2; spd = 8; }
  const look = clamp(b.vx * 0.32, 0, 9), air = !b.gnd ? clamp((b.y - trk.y(b.x)) / 14, 0, 0.5) : 0, dist = (15.5 + clamp(spd - 12, 0, 24) * 0.22 + air * 16) * tune.camZoom;
  camGoal.set(tx + look + 3 + (scene === 'crash' ? 7 : 0), ty + 1.7 + air * 2.5, 0);
  const k = snap || !cs.init ? 1 : 1 - Math.pow(0.0006, dt); cs.x += (camGoal.x - cs.x) * (snap || !cs.init ? 1 : 1 - Math.pow(0.003, dt)); cs.y += (camGoal.y - cs.y) * k; cs.dist += (dist - cs.dist) * (snap || !cs.init ? 1 : 1 - Math.pow(0.05, dt)); cs.init = true;
  cs.shake = Math.max(0, cs.shake - dt * 1.8); const sh = cs.shake * cs.shake;
  camera.position.set(cs.x - 4.2 + (vr() - 0.5) * sh * 0.6, cs.y + 0.5 + (vr() - 0.5) * sh * 0.6, cs.dist);
  camera.lookAt(cs.x + 0.8, cs.y - 0.2, 0);
  const fov = 38 + (b.boosting ? 7 : 0) + clamp(spd - 20, 0, 12) * 0.25; cs.fov += (fov - cs.fov) * Math.min(1, dt * 4); camera.fov = cs.fov; camera.updateProjectionMatrix();
  // lights follow the bike so the shadows stay sharp
  if (lights) { lights.sun.position.set(cs.x - 10, cs.y + 24, 18); lights.sun.target.position.set(cs.x, cs.y - 2, 0); lights.sun.target.updateMatrixWorld(); }
}
function syncAll(snap = false, dt = 1 / 60) { syncBike(snap, dt); if (snap) updateCamera(dt, true); }
function render3d() { renderer.render(world, camera); ctx.clearRect(0, 0, W, H); }
