// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// Every screen: the HUD while riding, the main menu, stage select, garage, pause, crash and results; the Enz Arcade hooks,
// the main loop and what a check can read and drive.
const fmtT = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`; };
function adTag(x, y) { rr(x - 24, y - 15, 48, 30, 8); ctx.fillStyle = '#e03131'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); text('AD', x, y + 1, 18, '#fff', 'center', 'bold', 0); }
function starIcon(x, y, s, on) { goldIcon('star', x, y, s, !on); }
function pill(x, y, w, h, label, val, icon_) { plate(x, y, w, h, { r: h / 2 }); if (icon_ === 'coin') coinBig(x + h / 2, y + h / 2, h * 0.34); else goldIcon(icon_, x + h / 2, y + h / 2, h * 0.5); bigText(val, x + w - 16, y + h / 2 + 1, h * 0.52, '#fff6dc', 'right'); }

// ---- The HUD while riding -------------------------------------------------------------------------------------------
function profileBar(x, y, w, h) {
  plate(x, y, w, h, { r: 14 });
  const x0 = x + 18, x1 = x + w - 18, yb = y + h - 12, yt = y + 12, L = trk.finishX + 20, b = state.bike;
  let lo = 1e9, hi = -1e9; const N = 60, pts = [];
  for (let i = 0; i <= N; i++) { const xx = i / N * L, yy = trk.y(xx); pts.push(yy); lo = Math.min(lo, yy); hi = Math.max(hi, yy); }
  ctx.save(); rr(x + 5, y + 5, w - 10, h - 10, 10); ctx.clip();
  ctx.beginPath(); pts.forEach((yy, i) => { const px = x0 + (x1 - x0) * i / N, py = yb - (yy - lo) / (hi - lo + 1) * (yb - yt); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); });
  const prog = clamp(b.x / L, 0, 1); ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.stroke();
  ctx.beginPath(); pts.forEach((yy, i) => { if (i / N > prog) return; const px = x0 + (x1 - x0) * i / N, py = yb - (yy - lo) / (hi - lo + 1) * (yb - yt); i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }); ctx.lineWidth = 4.5; ctx.strokeStyle = '#ffd23a'; ctx.stroke();
  for (const j of trk.jumps) { const px = x0 + (x1 - x0) * j.lipX / L, py = yb - (trk.y(j.lipX) - lo) / (hi - lo + 1) * (yb - yt); ctx.beginPath(); ctx.arc(px, py, j.size === 'huge' ? 5 : j.size === 'big' ? 4 : 3, 0, 7); ctx.fillStyle = j.lipX < b.x ? 'rgba(255,255,255,0.4)' : '#ff8a4a'; ctx.fill(); }
  ctx.restore();
  for (const c of WD.cps) { const px = x0 + (x1 - x0) * c.x / L; ctx.fillStyle = c.reached ? '#7cff7a' : '#e8e6e0'; ctx.fillRect(px - 1.5, y + 7, 3, 12); ctx.beginPath(); ctx.moveTo(px + 1.5, y + 7); ctx.lineTo(px + 9, y + 11); ctx.lineTo(px + 1.5, y + 15); ctx.fill(); }
  const fx = x0 + (x1 - x0) * trk.finishX / L; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = (i + j) % 2 ? '#15151a' : '#fff'; ctx.fillRect(fx + i * 4, y + 8 + j * 4, 4, 4); }
  const bx = x0 + (x1 - x0) * prog, by = yb - (trk.y(b.x) - lo) / (hi - lo + 1) * (yb - yt);
  ctx.beginPath(); ctx.arc(bx, by, 7, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(bx, by, 3, 0, 7); ctx.fillStyle = '#e8452c'; ctx.fill();
}
function attitudeDial(cx, cy) { // in the air: the slope you will land on against the way the bike points
  const s = state, b = s.bike; if (b.gnd || s.mode !== 'run' || b.air < 0.15) return; const L = predictLanding(b); if (!L) return;
  const r = 40, err = Math.abs(wrapA(b.a + b.w * L.t * 0.4 - L.slope)) * 180 / Math.PI, ok = err < b.sp.landTol, per = err < b.sp.perfectTol;
  medallion(cx, cy, r + 8, SKINS.dark);
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, 7); ctx.clip();
  ctx.fillStyle = per ? 'rgba(255,230,106,0.35)' : ok ? 'rgba(124,255,122,0.28)' : 'rgba(255,90,70,0.22)'; ctx.fillRect(cx - r, cy - r, 2 * r, 2 * r);
  const sl = -L.slope; ctx.translate(cx, cy); ctx.lineCap = 'round';
  ctx.rotate(sl); ctx.fillStyle = '#9a7a52'; ctx.fillRect(-r, 8, 2 * r, r); ctx.fillStyle = '#c9a070'; ctx.fillRect(-r, 8, 2 * r, 4); ctx.rotate(-sl);
  ctx.rotate(-b.a); ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(26, 0); ctx.stroke(); ctx.strokeStyle = per ? '#ffe66a' : ok ? '#8fff8a' : '#ff9a6a'; ctx.lineWidth = 5; ctx.stroke(); ctx.beginPath(); ctx.arc(26, 0, 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
  ctx.restore();
  text(per ? 'PERFECT' : ok ? 'CLEAN' : 'LINE IT UP', cx, cy + r + 24, 17, per ? '#ffe66a' : ok ? '#9ff58a' : '#ffb08a', 'center', 'bold', 5);
}
function drawRunHud() {
  const s = state, b = s.bike, t = s.time + s.penalty;
  // top left: the clock
  plate(18, 14, 262, 96, { r: 20 }); goldIcon('clock', 54, 50, 40); bigText(fmtT(t), 250, 48, 46, '#fff6dc', 'right'); text(`PAR ${fmtT(s.par)}`, 262, 90, 18, t <= s.par ? '#9ff58a' : '#ffb08a', 'right', 'bold', 4);
  if (s.penalty > 0) text(`+${s.penalty}s crashes`, 60, 90, 16, '#ff9a6a', 'left', 'bold', 4);
  clockPops.forEach(p => { if (p.s === 'saved') { } });
  profileBar(300, 16, 680, 50);
  // top right: coins and score
  plate(1000, 14, 262, 96, { r: 20 }); coinBig(1036, 44, 19); bigText(fmt(s.coinsRun), 1244, 42, 36, '#fff6dc', 'right'); goldIcon('star', 1036, 84, 24); bigText(fmt(s.score), 1244, 82, 30, 'gold', 'right');
  attitudeDial(640, 140);
  // bottom left: boost tank, pending charge and the combo
  const bx = touchMode ? 18 : 22, by = touchMode ? 118 : 590, bw = touchMode ? 360 : 410; // on touch screens the buttons own the bottom edge
  plate(bx, by, bw, 108, { r: 20 }); goldIcon('bolt', bx + 36, by + 34, 34); bigText('BOOST', bx + 62, by + 32, 24, '#fff6dc', 'left');
  const cap = b.sp.boostCap, tank = b.boost / cap, pend = Math.min(1 - tank, b.pending / cap); const pulse = 0.6 + 0.4 * Math.sin(s.t * 12);
  segBar(bx + 20, by + 56, bw - 150, 30, tank, b.boosting ? 'amber' : 'cyan');
  if (pend > 0.004) { ctx.save(); rr(bx + 20, by + 56, bw - 150, 30, 12); ctx.clip(); const px = bx + 20 + (bw - 150) * tank, pw = (bw - 150) * pend; ctx.fillStyle = `rgba(255,214,80,${0.45 + 0.35 * pulse})`; ctx.fillRect(px, by + 56, pw, 30); ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = -30; k < pw + 30; k += 12) { ctx.beginPath(); ctx.moveTo(px + k, by + 86); ctx.lineTo(px + k + 14, by + 56); ctx.lineTo(px + k + 20, by + 56); ctx.lineTo(px + k + 6, by + 86); ctx.fill(); } ctx.restore(); text(`+${Math.round(b.pending)} if you land clean`, bx + 20, by + 100, 14, '#ffe27a', 'left', 'bold', 4); }
  if (s.combo > 0) { medallion(bx + bw - 54, by + 54, 38, SKINS.red); bigText(`x${s.combo}`, bx + bw - 54, by + 56, 34, 'gold'); text('COMBO', bx + bw - 54, by + 92, 13, '#fff6dc', 'center', 'bold', 4); }
  else if (!(pend > 0.004)) { text(b.boost > 3 ? (touchMode ? 'Hold BOOST to use it' : 'SHIFT / SPACE to boost') : 'Flip, land clean: earn boost', bx + 20, by + 100, 14, '#c9d6e8', 'left', 'bold', 3); }
  // bottom right: speed
  if (!touchMode) { plate(1080, 628, 180, 70, { r: 18 }); bigText(fmt(b.speed * 3.6), 1190, 658, 44, '#fff6dc', 'right'); text('km/h', 1234, 668, 16, '#c9d6e8', 'right', 'bold', 3); }
  // speed lines when boosting
  if (b.boosting) { ctx.save(); ctx.globalAlpha = 0.35; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; for (let i = 0; i < 22; i++) { const yy = 120 + ((i * 73 + s.t * 900) % 520), xx = (i * 211 + s.t * 1400) % 1280, l = 60 + (i % 5) * 40; ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx - l, yy); ctx.stroke(); } ctx.restore(); }
  // popups
  popups.forEach((p, i) => { const k = p.t / 1.9, y = 218 + i * 0 - ease(Math.min(1, p.t * 4)) * 0 + (i - popups.length + 1) * 70 - k * 18; ctx.globalAlpha = k < 0.1 ? k / 0.1 : (k > 0.8 ? (1 - k) / 0.2 : 1); const sc = 1 + 0.25 * Math.max(0, 1 - p.t * 7); bigText(p.big, W / 2, y, 52 * sc, p.color === 'gold' ? 'gold' : p.color); if (p.small) bigText(p.small, W / 2, y + 38, 22, '#fff6dc'); ctx.globalAlpha = 1; });
  // countdown
  if (s.mode === 'countdown') { const n = Math.ceil(s.cd), f = s.cd - Math.floor(s.cd); if (n >= 1 && n <= 3) { ctx.globalAlpha = 0.4 + 0.6 * (1 - f); bigText(String(n), W / 2, 280, 170 * (1 + f * 0.25), 'gold'); ctx.globalAlpha = 1; } else bigText('READY', W / 2, 280, 80, 'gold'); }
  if (s.hint && s.mode === 'run') { const a = 0.85 + 0.15 * Math.sin(s.t * 5); ctx.globalAlpha = a; ctx.font = `bold 26px ${FONT}`; const hw = Math.min(900, ctx.measureText(s.hint.text).width + 70); plate(W / 2 - hw / 2, 300, hw, 52, { r: 16, skin: 'blue' }); bigText(s.hint.text, W / 2, 327, 26, '#fff6dc'); ctx.globalAlpha = 1; }
  if (s.mode === 'run' && s.time < 14 && !touchMode) { ctx.globalAlpha = clamp((14 - s.time) / 3, 0, 0.95); text('W gas  ·  S brake  ·  A / D lean back and forward (flip in the air)  ·  SPACE boost', W / 2, H - 16, 19, '#fff6dc', 'center', 'bold', 5); ctx.globalAlpha = 1; }
  if (touchMode) drawTouch();
  // pause button
  if (scene === 'play') { plate(1214, 118, 48, 44, { r: 12 }); ctx.fillStyle = '#fff3c4'; ctx.fillRect(1228, 130, 7, 20); ctx.fillRect(1241, 130, 7, 20); button(1206, 112, 64, 56, () => { scene = 'pause'; }); }
}
function drawTouch() {
  const held = new Set(touchHeld.values());
  for (const [k, z] of Object.entries(TZ)) {
    const on = held.has(k), cx = z.x + z.w / 2, cy = z.y + z.h / 2;
    ctx.globalAlpha = on ? 0.95 : 0.68; plate(z.x, z.y, z.w, z.h, { r: 24, skin: on ? 'green' : 'dark' });
    if (k === 'back') { goldIcon('left', cx, cy - 12, 52); text('LEAN BACK', cx, cy + 50, 17, '#fff6dc', 'center', 'bold', 4); } else if (k === 'fwd') { goldIcon('right', cx, cy - 12, 52); text('LEAN FWD', cx, cy + 50, 17, '#fff6dc', 'center', 'bold', 4); }
    else if (k === 'gas') { goldIcon('pedal', cx, cy - 14, 66); text('GAS', cx, cy + 62, 24, '#fff6dc', 'center', 'bold', 4); }
    else if (k === 'brake') { goldIcon('brake', cx, cy - 10, 38); text('BRAKE', cx, cy + 32, 17, '#fff6dc', 'center', 'bold', 4); } else { goldIcon('bolt', cx, cy - 10, 40); text('BOOST', cx, cy + 32, 17, '#fff6dc', 'center', 'bold', 4); }
    ctx.globalAlpha = 1;
  }
}

// ---- Pause, wipe-out and results ---------------------------------------------------------------------------------------
function toMenu() { bankCoinsOnQuit(); sfx('click'); enterMenu('title'); }
function drawPause() {
  drawRunHud(); buttons = []; dim(0.55);
  const w = 540, x = W / 2 - w / 2, y = 130;
  modal(x, y, w, 470, 'PAUSED');
  btn3d(x + 70, y + 66, w - 140, 84, 'RESUME', 'green', 36, () => { scene = 'play'; });
  btn3d(x + 70, y + 164, w - 140, 68, 'RESTART STAGE', 'gold', 26, () => { restartStage(); });
  btn3d(x + 70, y + 246, w - 140, 68, muted ? 'SOUND: OFF' : 'SOUND: ON', 'blue', 26, () => setMuted(!muted));
  btn3d(x + 70, y + 328, w - 140, 68, 'MAIN MENU', 'red', 28, () => toMenu());
  inkText('P to resume  ·  M to mute', W / 2, y + 434, 20);
}
function drawCrash() {
  const s = state; drawRunHud(); buttons = []; dim(0.25);
  const ad = enz.reward && !s.adUsed && s.crashJump, w = 520, x = W - w - 40, h = ad ? 470 : 360, y = 120; modal(x, y, w, h, 'WIPEOUT!');
  inkText(`+${tune.crashPenalty}s added to your time`, x + w / 2, y + 62, 21, '#a8362c');
  let by = y + 90;
  if (ad) { btn3d(x + 40, by, w - 80, 100, '', 'green', 26, () => { if (enz.pending) return; enz.pending = 'respawn'; enz.reward = false; enzPost('rewardShow'); }); bigText('AD: BACK AT THE JUMP', x + w / 2 - 14, by + 36, 28, '#fffaf0'); text(`respawn on the jump you crashed on, +${tune.adRespawnBoost} boost`, x + w / 2 - 14, by + 72, 16, '#e8ffe0', 'center', 'bold', 4); adTag(x + w - 72, by + 24); by += 116; }
  btn3d(x + 40, by, w - 80, 80, s.lastCp ? 'RETRY FROM CHECKPOINT' : 'RETRY FROM START', 'gold', 26, () => { respawn(s.lastCp ? 'cp' : 'start'); });
  btn3d(x + 40, by + 96, (w - 100) / 2, 64, 'RESTART', 'blue', 22, () => restartStage()); btn3d(x + 60 + (w - 100) / 2, by + 96, (w - 100) / 2, 64, 'MAIN MENU', 'red', 22, () => toMenu());
  inkText('Enter: retry  ·  R: restart', x + w / 2, y + h - 28, 18, '#6a5a48');
}
function drawResults() {
  const s = state; buttons = []; dim(0.3);
  const w = 760, x = W / 2 - w / 2, y = 62, h = 600; modal(x, y, w, h, s.rec ? 'NEW BEST!' : 'STAGE CLEAR');
  const t = s.time + s.penalty;
  for (let i = 0; i < 3; i++) { const sx = W / 2 + (i - 1) * 110, on = i < s.stars && s.resultT > 0.3 + i * 0.35; ctx.save(); const k = on ? 1 + 0.3 * Math.max(0, 1 - (s.resultT - 0.3 - i * 0.35) * 5) : 1; ctx.translate(sx, y + 106); ctx.scale(k, k); goldIcon('star', 0, 0, 96, !on); ctx.restore(); if (on && !s['st' + i]) { s['st' + i] = true; sfx('star', { vol: 0.8 }); sparkle(0, 0, 0); } }
  const rows = [['Finished', 'done', true], [`Time under par (${fmtT(s.par)})`, fmtT(t), t <= s.par], [`Stunt score (${fmt(s.scoreTarget)} for the star)`, fmt(s.score), s.score >= s.scoreTarget], ['Flips  ·  best air', `${s.flips}  ·  ${s.bestAir.toFixed(1)}s`, null], ['Crashes', `${s.crashes} (+${s.penalty}s)`, null]];
  rows.forEach(([a, b, ok], i) => { const ry = y + 190 + i * 44; rr(x + 36, ry - 18, w - 72, 36, 10); ctx.fillStyle = i % 2 ? 'rgba(60,70,90,0.07)' : 'rgba(60,70,90,0.14)'; ctx.fill(); inkText(a, x + 58, ry + 1, 21, '#3a2a1a', 'left'); bigText(b, x + w - 92, ry, 26, 'gold', 'right'); if (ok !== null) goldIcon(ok ? 'check' : 'lock', x + w - 60, ry, 26, !ok); });
  const ry = y + 190 + 5 * 44 + 34; coinBig(x + 110, ry, 32); bigText(`+${fmt(s.coinsEarned)}`, x + 160, ry - 6, 50, 'gold', 'left'); inkText(`${fmt(s.coinsRun)} picked up  ·  you now have ${fmt(save.coins)}`, x + 162, ry + 32, 19, '#3a2a1a', 'left');
  const by = y + h - 92, next = stageIdx + 1 < STAGES.length && unlocked(stageIdx + 1);
  btn3d(x + 28, by, 210, 70, 'MENU', 'blue', 28, () => toMenu()); btn3d(x + 252, by, 210, 70, 'RETRY', 'gold', 28, () => restartStage());
  if (next) btn3d(x + 476, by, 256, 70, 'NEXT STAGE', 'green', 28, () => { newRun(stageIdx + 1); }); else btn3d(x + 476, by, 256, 70, 'STAGES', 'green', 28, () => { scene = 'stages'; updateMusic(); });
  if (s.doubled) bigText('Coins doubled!', W / 2, y + h + 32, 30, '#9ff58a');
  else if (enz.reward && s.coinsEarned > 0) { btn3d(W / 2 - 270, y + h + 8, 540, 56, '', 'green', 22, () => { if (enz.pending) return; enz.pending = 'double'; enz.reward = false; enzPost('rewardShow'); }); coinBig(W / 2 - 230, y + h + 36, 17); bigText(`Watch an ad: double your coins (+${fmt(Math.min(s.coinsEarned, tune.adDoubleMax))})`, W / 2 + 18, y + h + 36, 22, '#fffaf0'); }
}

// ---- Menus: the bike on the start line under a slow camera --------------------------------------------------------------
function enterMenu(which) {
  if (!WD || which === 'title') { /* keep the chosen stage's world */ }
  newRun(stageIdx); menuPlace(); scene = which; camState.init = false; updateMusic();
}
function menuPlace() { state.mode = 'menu'; state.bike = P.newBike(trk, trk.startX + 20, 0, bikeSpecs()); }
function menuCamera(t, mode) {
  const b = state.bike, c = _v.set(b.x, b.y, 0);
  if (mode === 'garage') { const a = 0.55 + Math.sin(t * 0.35) * 0.9; camera.position.set(c.x + Math.sin(a) * 6.6, c.y + 1.0, Math.cos(a) * 6.6); camera.lookAt(c.x + 1.5, c.y + 0.1, 0); camera.fov = 36; }
  else { const a = 0.9 + Math.sin(t * 0.25) * 0.25; camera.position.set(c.x + Math.sin(a) * 8.2 + 1, c.y + 1.6, Math.cos(a) * 8.2); camera.lookAt(c.x - 2.3, c.y + 0.5, 0); camera.fov = 36; }
  camera.updateProjectionMatrix();
  if (lights) { lights.sun.position.set(c.x - 8, c.y + 20, 16); lights.sun.target.position.set(c.x, c.y, 0); lights.sun.target.updateMatrixWorld(); }
}
function menuTick(dt) {
  const s = state, b = s.bike; s.t += dt; b.vx = b.vy = 0; b.w = 0; P.step(trk, b, { thr: 0, lean: 0, brake: 1, boost: false }, dt); b.vx = b.vy = 0; b.events.length = 0;
  s.leanV += (Math.sin(s.t * 0.7) * 0.2 - s.leanV) * 0.05; s.standV = 0; s.tuckV = 0; b.wheel[0].rot += 0; updateFx(dt); WLD.update(WD, s.t, dt, camera.position, b.x);
  if (rag) { world.remove(rag.g); rag = null; }
}
function drawMenuBike() { const s = state; bikeM.visible = true; bikeM.position.set(s.bike.x, s.bike.y, 0); bikeM.rotation.set(0, 0, s.bike.a); const b = s.bike; const toLocal = w => { const dx = w.hx - b.x, dy = w.hy - b.y, c = Math.cos(-b.a), sn = Math.sin(-b.a); return [dx * c - dy * sn, dx * sn + dy * c]; }; MOD.poseBike(bikeM, toLocal(b.wheel[0]), toLocal(b.wheel[1])); if (riderR && riderOK) { riderR.root.parent !== bikeM && bikeM.add(riderR.root); RIDER.pose(riderR, bikeM, { lean: s.leanV, stand: 0, tuck: 0 }); } lm.visible = false; }

function drawTitle() {
  buttons = []; menuCamera(state.t, 'title'); drawMenuBike(); renderer.render(world, camera); ctx.clearRect(0, 0, W, H);
  bigText('DOWNHILL', 330, 120, 112, 'gold'); bigText('BIKE', 330, 222, 112, '#fff6dc'); bigText('Flip the jumps. Land clean. Keep your boost.', 330, 300, 26, '#fff6dc');
  plate(40, 344, 240, 62, { r: 31 }); coinBig(76, 375, 23); bigText(fmt(save.coins), 262, 376, 34, '#fff6dc', 'right');
  btn3d(40, 436, 440, 110, 'PLAY', 'red', 60, () => { sfx('click'); scene = 'stages'; });
  btn3d(40, 566, 212, 76, 'GARAGE', 'blue', 30, () => { sfx('click'); scene = 'garage'; });
  btn3d(268, 566, 212, 76, muted ? 'SOUND OFF' : 'SOUND ON', 'gold', 24, () => setMuted(!muted));
  const tot = STAGES.reduce((a, S) => a + (save.stages[S.id] ? save.stages[S.id].stars : 0), 0); text(`${tot} of ${STAGES.length * 3} stars  ·  ${save.flips} flips so far`, 260, 672, 19, '#fff6dc', 'center', 'bold', 5);
  text('Enter to play', 260, 698, 16, '#fff6dc', 'center', 'bold', 4);
}
function drawStages() {
  buttons = []; menuCamera(state.t, 'title'); drawMenuBike(); renderer.render(world, camera); ctx.clearRect(0, 0, W, H); dim(0.55);
  bigText('CHOOSE A STAGE', W / 2, 52, 52, 'gold');
  STAGES.forEach((S, i) => {
    const cw = 292, ch = 252, x = 40 + (i % 4) * (cw + 22), y = 100 + Math.floor(i / 4) * (ch + 22), open = unlocked(i), rec = save.stages[S.id] || { stars: 0, best: 0, score: 0 }, th = WLD.THEMES[S.theme];
    plate(x, y, cw, ch, { r: 20, skin: 'parch' });
    ctx.save(); rr(x + 12, y + 12, cw - 24, 96, 12); ctx.clip(); const g = ctx.createLinearGradient(0, y + 12, 0, y + 108); th.sky.forEach((c, k) => g.addColorStop(k / (th.sky.length - 1), c)); ctx.fillStyle = g; ctx.fillRect(x + 12, y + 12, cw - 24, 96);
    ctx.fillStyle = '#' + new T.Color(th.ridge[1]).getHexString(); ctx.beginPath(); ctx.moveTo(x + 12, y + 108); for (let k = 0; k <= 12; k++) ctx.lineTo(x + 12 + (cw - 24) * k / 12, y + 66 - 22 * Math.abs(Math.sin(k * 1.3 + i * 2)) - (k % 3) * 4); ctx.lineTo(x + cw - 12, y + 108); ctx.fill();
    ctx.fillStyle = '#' + new T.Color(th.edge).getHexString(); ctx.beginPath(); ctx.moveTo(x + 12, y + 92); ctx.lineTo(x + cw - 12, y + 70); ctx.lineTo(x + cw - 12, y + 108); ctx.lineTo(x + 12, y + 108); ctx.fill();
    ctx.fillStyle = '#' + new T.Color(th.track).getHexString(); ctx.beginPath(); ctx.moveTo(x + 12, y + 94); ctx.lineTo(x + cw - 12, y + 72); ctx.lineTo(x + cw - 12, y + 80); ctx.lineTo(x + 12, y + 102); ctx.fill();
    if (!open) { ctx.fillStyle = 'rgba(20,24,34,0.6)'; ctx.fillRect(x + 12, y + 12, cw - 24, 96); }
    ctx.restore(); rr(x + 12, y + 12, cw - 24, 96, 12); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    medallion(x + 40, y + 40, 24, SKINS.dark); bigText(String(i + 1), x + 40, y + 41, 26, 'gold');
    if (!open) goldIcon('lock', x + cw / 2, y + 60, 50);
    inkText(S.name, x + cw / 2, y + 130, 24, '#3a2a1a'); wrap(S.blurb, x + cw / 2, y + 156, cw - 36, 15, '#6a5a48', 18);
    for (let k = 0; k < 3; k++) starIcon(x + cw / 2 + (k - 1) * 40, y + 210, 36, k < rec.stars);
    if (rec.best) text(fmtT(rec.best), x + cw - 18, y + 232, 15, '#6a5a48', 'right', 'bold', 0);
    if (open) button(x, y, cw, ch, () => { sfx('click'); if (i !== stageIdx) { loadStage(i); } newRun(i); });
  });
  btn3d(40, 640, 200, 60, 'BACK', 'blue', 26, () => { sfx('click'); scene = 'title'; });
}
function drawGarage() {
  buttons = []; menuCamera(state.t, 'garage'); drawMenuBike(); renderer.render(world, camera); ctx.clearRect(0, 0, W, H);
  bigText('GARAGE', 250, 56, 64, 'gold'); plate(500, 22, 240, 62, { r: 31 }); coinBig(536, 53, 23); bigText(fmt(save.coins), 722, 54, 34, '#fff6dc', 'right');
  // paint swatches
  text('PAINT', 66, 626, 18, '#fff6dc', 'center', 'bold', 5);
  MOD.PAINTS.forEach((p, i) => { const x = 40 + i * 62, y = 660, sel = save.paint === i; ctx.beginPath(); ctx.arc(x + 24, y, 24, 0, 7); ctx.fillStyle = '#' + p.body.toString(16).padStart(6, '0'); ctx.fill(); ctx.lineWidth = sel ? 6 : 3; ctx.strokeStyle = sel ? '#ffe66a' : INK; ctx.stroke(); button(x, y - 26, 52, 52, () => { save.paint = i; persist(); sfx('click'); rebuildBike(); drawMenuBike(); }); });
  UPG.forEach((u, i) => {
    const w = 300, h = 270, x = 660 + (i % 2) * 316, y = 70 + Math.floor(i / 2) * 290, lvl = save.up[u.id], cost = upCost(lvl), can = lvl < 5 && save.coins >= cost;
    plate(x, y, w, h, { r: 22, skin: 'parch' }); hazardBand(x + 14, y + 12, w - 28, 8);
    medallion(x + 52, y + 68, 36); goldIcon(u.icon, x + 52, y + 70, 44); bigText(u.name, x + 100, y + 56, 27, '#fff6dc', 'left');
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(x + 112 + k * 24, y + 90, 8, 0, 7); ctx.fillStyle = k < lvl ? vgrad(y + 82, y + 98, GOLD) : 'rgba(60,40,20,0.25)'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = INK; ctx.stroke(); }
    wrap(u.text, x + w / 2, y + 140, w - 36, 17, '#4a2c14', 22);
    if (lvl >= 5) btn3d(x + 40, y + h - 70, w - 80, 52, 'MAXED', 'grey', 24);
    else if (!can && canAdUpgrade(i)) { btn3d(x + 40, y + h - 70, w - 80, 52, 'AD: GET IT NOW', 'green', 22, () => { if (enz.pending) return; enz.pending = 'upgrade' + i; enz.reward = false; enzPost('rewardShow'); }); adTag(x + w - 44, y + h - 70); }
    else { btn3d(x + 40, y + h - 70, w - 80, 52, '', can ? 'gold' : 'grey', 24, () => buyUpgrade(i)); coinBig(x + w / 2 - 46, y + h - 44, 15); bigText(fmt(cost), x + w / 2 - 22, y + h - 43, 26, '#fffaf0', 'left'); }
    keyTag(x + w - 22, y + 24, `${i + 1}`); button(x, y, w, h - 72, () => buyUpgrade(i));
  });
  btn3d(40, 96, 200, 60, 'BACK', 'blue', 26, () => { sfx('click'); scene = 'title'; });
}
function canAdUpgrade(i) { const lvl = save.up[UPG[i].id]; return enz.reward && !state.adUpgrade && lvl < 5 && save.coins >= upCost(lvl) * 0.5; }
function freeUpgrade(i) { const u = UPG[i]; if (!u || save.up[u.id] >= 5) return; state.adUpgrade = true; save.up[u.id]++; persist(); rebuildBike(); sfx('buy'); sfx('record', { delay: 0.15 }); }
function buyUpgrade(i) {
  const u = UPG[i]; if (!u) return; const lvl = save.up[u.id], cost = upCost(lvl);
  if (lvl >= 5 || save.coins < cost) { sfx('buzz'); return; }
  save.coins -= cost; save.up[u.id]++; persist(); rebuildBike(); state.bike.sp = bikeSpecs(); sfx('buy'); sfx('coin', { delay: 0.1 });
}

// ---- Scenes ---------------------------------------------------------------------------------------------------------------
const scenes = {
  title: { update(dt) { menuTick(dt); takeTaps(); if (pressed('Enter') || pressed('Space')) { scene = 'stages'; sfx('click'); } }, draw: drawTitle },
  stages: { update(dt) { menuTick(dt); takeTaps(); if (pressed('Escape')) scene = 'title'; if (pressed('Enter')) { newRun(Math.min(stageIdx, STAGES.length - 1)); } }, draw: drawStages },
  garage: { update(dt) { menuTick(dt); takeTaps(); ['Digit1', 'Digit2', 'Digit3', 'Digit4'].forEach((k, i) => { if (pressed(k)) buyUpgrade(i); }); if (pressed('Escape')) scene = 'title'; }, draw: drawGarage },
  play: { update(dt) { takeTaps(); updateRun(dt); if (state && state.mode !== 'crash' && scene === 'play') { } }, draw() { syncAll(false, 1 / 60); render3d(); drawRunHud(); } },
  pause: { update() { takeTaps(); if (pressed('KeyP') || pressed('Escape')) scene = 'play'; }, draw() { syncAll(false, 0); render3d(); drawPause(); } },
  crash: { update(dt) { const s = state; s.t += dt; s.crashT += dt; updateRag(dt); updateFx(dt); takeTaps(); WLD.update(WD, s.t, dt, camera.position, s.bike.x); P.step(trk, s.bike, { thr: 0, lean: 0, brake: 0, boost: false }, dt); s.bike.events.length = 0; if (pressed('Enter')) respawn(s.lastCp ? 'cp' : 'start'); if (pressed('KeyR')) restartStage(); }, draw() { syncAll(false, 1 / 60); render3d(); drawCrash(); } },
  results: { update(dt) { const s = state; s.t += dt; s.resultT = (s.resultT || 0) + dt; updateFx(dt); takeTaps(); P.step(trk, s.bike, { thr: 0, lean: 0, brake: 1, boost: false }, dt); s.bike.events.length = 0; if (pressed('Enter')) { if (stageIdx + 1 < STAGES.length && unlocked(stageIdx + 1)) newRun(stageIdx + 1); else restartStage(); } }, draw() { syncAll(false, 1 / 60); render3d(); drawResults(); } },
};

// ---- Enz Arcade website (the game runs in its iframe): a reward ad, quiet during ads, no breaks in play ----
const HOST = window.parent !== window;
const enz = { reward: false, pending: null, adPaused: false, wasMuted: false, unpause: false };
function enzPost(type, extra) { if (HOST) window.parent.postMessage({ source: 'enz', type, ...extra }, '*'); }
function enzScene() { enzPost('rewardCheck'); }
addEventListener('message', e => {
  if (!HOST || e.source !== window.parent || !e.data || e.data.source !== 'enz') return;
  const t = e.data.type;
  if (t === 'pause' && !enz.adPaused) { enz.adPaused = true; enz.wasMuted = muted; setMuted(true); if (scene === 'play') { scene = 'pause'; enz.unpause = true; } }
  else if (t === 'resume' && enz.adPaused) { enz.adPaused = false; setMuted(enz.wasMuted); if (enz.unpause && scene === 'pause') scene = 'play'; enz.unpause = false; }
  else if (t === 'rewardReady') enz.reward = !!e.data.ready;
  else if (t === 'rewardDone') {
    const kind = enz.pending; enz.pending = null; enz.reward = false; setTimeout(() => enzPost('rewardCheck'), 1500);
    if (kind && kind.startsWith('upgrade') && scene === 'garage') { if (e.data.ok) freeUpgrade(Number(kind.slice(7))); return; }
    if (kind === 'respawn' && scene === 'crash') { if (e.data.ok && !state.adUsed) { state.adUsed = true; respawn('jump'); } return; }
    if (kind === 'double' && e.data.ok && !state.doubled && scene === 'results') { state.doubled = true; const extra = Math.min(state.coinsEarned, tune.adDoubleMax); save.coins += extra; state.coinsEarned += extra; persist(); sfx('coin'); sfx('record', { delay: 0.2 }); }
  }
});

// ---- Loop: fixed step, frame time clamped ---------------------------------------------
let musicScene = null;
function step() {
  if (scene !== musicScene) { musicScene = scene; updateMusic(); enzScene(); }
  updateLoops();
  if (pressed('KeyM')) { setMuted(!muted); hit.delete('KeyM'); }
  scenes[scene].update(STEP); hit.clear();
  if (state && (scene === 'play' || scene === 'crash' || scene === 'results')) updateCamera(STEP, false);
}
let last, acc = 0, ALPHA = 1;
function tick() {
  const now = clock.now();
  acc += Math.min(now - last, 0.25); last = now;
  while (acc >= STEP) { step(); acc -= STEP; }
  ALPHA = acc / STEP;
  drawFrame();
}
function drawFrame() { scenes[scene].draw(); }
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) { persist(); if (scene === 'play') scene = 'pause'; } });

// ---- What a check can read and drive (?manual=1 stops the loop; players never see it) ----
window.game = {
  get scene() { return scene; },
  get state() { return state; },
  get save() { return save; },
  get track() { return trk; },
  press(code) { hit.add(code); },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  start(i) { newRun(i); },
  get events() { return events; },
  step(n = 1, draw = true) { for (let i = 0; i < n; i++) step(); if (draw) drawFrame(); },
};

// ---- Boot ---------------------------------------------------------------------------------------------------------
seed = Number(params.get('seed')) || tune.seed;
const startStage = clamp(Number(params.get('stage') || 1) - 1, 0, STAGES.length - 1);
loadStage(startStage); newRun(startStage); menuPlace(); scene = params.get('scene') || 'title';
if (scene === 'play') { newRun(startStage); }
last = clock.now();
function boot() {
  syncAll(true); drawFrame();
  if (params.get('manual') === '1') return;
  requestAnimationFrame(frame); setInterval(timer, 50);
}
(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(boot);
