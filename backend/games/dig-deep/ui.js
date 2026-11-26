// PROTOTYPE - NOT FOR PRODUCTION
// Question: is one more block deeper, with the tank nearly dry and a rare ore glinting, a gamble players keep taking?
// Date: 2026-11-26
// HUD, the Depot, the out-of-fuel and wreck screens, the website's reward ads, and the loop. Uses game.js globals.
'use strict';
let scene = 'title'; // title | play | depot | pause | offer | towed | win | figures
let toast = null, bigPop = null, offerT = 0, towInfo = null, saleShow = null, doubledSale = false, hintSeen = {};
const flyers = [], pops = [];
let moneyShown = S.money, moneyPulse = 0, warnT = 0;

// ---- Website (the game runs in its iframe): the only ads are rewards the player chooses ---------
const HOST = window.parent !== window;
const enz = { reward: false, pending: null, adPaused: false };
function enzPost(type, extra) { if (HOST) window.parent.postMessage({ source: 'enz', type, ...extra }, '*'); }
function watchAd(kind) { if (!enz.reward || enz.pending) return; enz.pending = kind; enz.reward = false; enzPost('rewardShow'); }
function giveReward(kind, ok) {
  if (kind === 'revive' && scene === 'offer' && S.mode === 'wreck') { if (ok) { SIM.secondLife(S, P); scene = 'play'; sfx('revive'); bigPop = { text: 'SECOND LIFE!', sub: 'cargo kept', t: 1.8, max: 1.8 }; } else tow(); }
  else if (kind === 'fuel' && scene === 'offer' && S.mode === 'dry') { if (ok) { SIM.refill(S, P); scene = 'play'; sfx('refill'); bigPop = { text: 'FULL TANK!', sub: 'keep digging', t: 1.8, max: 1.8 }; } else tow(); }
  else if (kind === 'double' && ok && scene === 'depot' && saleShow && !doubledSale) { doubledSale = true; S.money += saleShow.value; S.earned += saleShow.value; saleShow.value *= 2; moneyPulse = 1; sfx('cash'); persist(); }
}
addEventListener('message', e => {
  if (!HOST || e.source !== window.parent || !e.data || e.data.source !== 'enz') return;
  const t = e.data.type;
  if (t === 'pause' && !enz.adPaused) { enz.adPaused = true; adMuted = true; if (audio) audio.out.gain.value = 0; updateMusic(); }
  else if (t === 'resume' && enz.adPaused) { enz.adPaused = false; adMuted = false; setMuted(muted); }
  else if (t === 'rewardReady') enz.reward = !!e.data.ready;
  else if (t === 'rewardDone') { const k = enz.pending; enz.pending = null; enz.reward = false; if (k) giveReward(k, !!e.data.ok); setTimeout(() => enzPost('rewardCheck'), 1500); }
});
setTimeout(() => enzPost('rewardCheck'), 1000);
setInterval(() => { if (!enz.reward && !enz.pending) enzPost('rewardCheck'); }, 20000);

function say(text, time = 2.4, color = '#fff3bf') { toast = { text, t: time, max: time, color }; }
function tow() { const wrecked = S.mode === 'wreck'; SIM.towHome(S, P, wrecked); handleEvents(); scene = 'towed'; offerT = 0; rebuildCam = true; persist(); }
let rebuildCam = false;

// ---- The rules' events, seen and heard ---------------------------------------------------------
function handleEvents() {
  for (const e of S.events) {
    events.push(e);
    if (e.type === 'broke') {
      markDirty(e.r);
      const col = MOD.ROCK[e.mat] || 0x888888;
      burst(cellX(e.c), cellY(e.r), 0.4, 10, [col, 0xd8c8b0, col], 5, 4, 1.1, 0.7);
      sfx('drill', { rate: 0.8 + Math.random() * 0.1 });
      if (!hintSeen.dug) hintSeen.dug = true;
    } else if (e.type === 'ore') {
      sfx('ore', { rate: 0.9 + SIM.ORE_LIST.indexOf(e.ore) * 0.05 });
      const s = toScreen(cellX(e.c), cellY(e.r));
      flyers.push({ ore: e.ore, x: s.x, y: s.y, t: 0 });
      pops.push({ text: `+${SIM.ORES[e.ore].name}`, x: cellX(e.c), y: cellY(e.r) + 0.4, t: 1.2, color: '#' + SIM.ORES[e.ore].color.toString(16).padStart(6, '0') });
      burst(cellX(e.c), cellY(e.r), 0.5, 12, [SIM.ORES[e.ore].color, 0xffffff], 3, 4, 0.7, 0.8, 8, true);
    } else if (e.type === 'full') { say('Cargo bay full! Fly up and sell.', 2.6, '#ffc9c9'); sfx('buzz'); }
    else if (e.type === 'tooHard') { say(`${SIM.MATS[e.mat].name}: needs Drill ${SIM.DRILL_NAMES[SIM.MATS[e.mat].tier]}`, 2.4, '#ffc9c9'); sfx('hard'); }
    else if (e.type === 'gas') { sfx('gas'); rigShake = 1.2; for (let i = 0; i < 6; i++) smoke(cellX(e.c) + (vr() - 0.5) * 2, cellY(e.r) + (vr() - 0.5), 0.4, 0xb5d36a, 0.9, 1.4); burst(cellX(e.c), cellY(e.r), 0.4, 30, [0xffd43b, 0xff922b, 0xb5d36a], 9, 6, 1, 0.8, 10, true); for (const [dr, dc] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) markDirty(e.r + dr); say('Gas pocket! Green-tinged rock is gas.', 2.8, '#d8f5a2'); }
    else if (e.type === 'hurt') { if (e.why === 'fall') { sfx('hurt'); rigShake = 0.8; } if (e.why === 'lava') sfx('lava'); }
    else if (e.type === 'land') { sfx('land', { vol: clamp(e.speed / 12, 0.3, 1) }); burst(S.rig.x, S.rig.y - 0.4, 0.3, 6, [0xa89880], 3, 2, 0.8, 0.5); }
    else if (e.type === 'depot') openDepot(e);
    else if (e.type === 'dry') { scene = 'offer'; offerT = 0; sfx('warn'); stick = null; }
    else if (e.type === 'wreck') { scene = 'offer'; offerT = 0; sfx('gas'); rigShake = 1.5; burst(S.rig.x, S.rig.y, 0.5, 40, [0xffc21a, 0x2b2a30, 0xff922b], 8, 7, 1.2, 1); stick = null; }
    else if (e.type === 'towed') { towInfo = e; sfx('tow'); }
    else if (e.type === 'heart') { sfx('win'); burst(S.rig.x, S.rig.y - 1, 0.5, 80, [0xffd36a, 0xff9a20, 0xffffff], 10, 8, 1.2, 1.6, 6, true); setTimeout(() => { scene = 'win'; stick = null; }, 1600); persist(); }
    else if (e.type === 'upgrade') { sfx('upgrade'); persist(); if (tut && tut.step === 6) tutNext(); }
  }
  S.events.length = 0;
}
function openDepot(e) {
  scene = 'depot'; stick = null; doubledSale = false;
  saleShow = { items: e.items.slice(), value: e.value, fuel: e.fuel, hull: e.hull, t: 0, shown: 0 };
  persist();
  enzPost('rewardCheck');
}

// ---- What to do next: one short hint while you learn ---------------------------------------------
function homeFuel() { return Math.max(0, -S.rig.y) / (P.climbSpeed * (1 + 0.12 * S.upg.engine)) * P.fuelThrust * 1.15; }
function hint() {
  const g = S.rig, d = SIM.depth(S);
  if (g.fuel < homeFuel() + 4 && d > 3) return 'Fuel low: hold UP to fly back to the Depot!';
  if (g.cargo.length >= SIM.cargoMax(S, P)) return 'Bay full: fly up and land on the Depot pad';
  if (S.trips === 0 && !hintSeen.dug) return TOUCH ? 'Drag down to drill' : 'Hold DOWN (or S) to drill';
  if (S.trips === 0 && g.cargo.length === 0 && d < 6) return 'Drill sideways into the glinting ore';
  if (S.trips === 0 && g.cargo.length >= 3) return TOUCH ? 'Drag up to fly, land on the yellow Depot pad' : 'Hold UP to fly, land on the yellow Depot pad';
  return null;
}

// ---- Drawing kit ---------------------------------------------------------------------------------
const INK = '#1d1a22';
const BTN = { green: ['#8ce99a', '#37b24d', '#1f7a32'], red: ['#ff8787', '#e03131', '#9a1b1b'], blue: ['#74c0fc', '#1c7ed6', '#125a9c'], gold: ['#ffe066', '#fab005', '#c07f00'], grey: ['#ced4da', '#868e96', '#555b63'], purple: ['#d0bfff', '#7950f2', '#4c2fb5'] };
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function vgrad(y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
function text(s, x, y, size, color, align = 'center', outline = 0) { ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(20,16,24,0.88)'; ctx.strokeText(s, x, y); } ctx.fillStyle = color; ctx.fillText(s, x, y); }
function bigText(s, x, y, size, fill = '#fffaf0', align = 'center') {
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.fontKerning = 'none'; ctx.letterSpacing = Math.round(size * 0.04) + 'px';
  ctx.lineWidth = Math.max(3, size * 0.17); ctx.strokeStyle = INK; ctx.strokeText(s, x, y + Math.max(2, size * 0.08)); ctx.strokeText(s, x, y);
  ctx.fillStyle = fill === 'gold' ? vgrad(y - size * 0.45, y + size * 0.45, ['#fff3bf', '#ffd43b', '#f59f00']) : fill; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; ctx.fontKerning = 'auto';
}
function panel(x, y, w, h, r = 18, fill = 'rgba(22,20,30,0.86)', rim = '#ffc21a') { rr(x, y + 5, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = rim; ctx.stroke(); }
function card(x, y, w, h, r = 24) { rr(x, y + 7, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = '#fff6e6'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#1d1a22'; ctx.stroke(); rr(x + 10, y + 10, w - 20, 16, 8); ctx.save(); ctx.clip(); for (let i = -2; i < w / 28; i++) { ctx.fillStyle = i % 2 ? '#ffc21a' : '#1d1a22'; ctx.beginPath(); ctx.moveTo(x + 10 + i * 28, y + 26); ctx.lineTo(x + 24 + i * 28, y + 10); ctx.lineTo(x + 38 + i * 28, y + 10); ctx.lineTo(x + 24 + i * 28, y + 26); ctx.fill(); } ctx.restore(); }
function btn(x, y, w, h, label, kind = 'green', size = 28, fn = null) {
  const c = BTN[kind], r = Math.min(18, h / 2.6);
  rr(x, y + 6, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = INK; ctx.fill();
  rr(x + 3, y + 3, w - 6, h - 6, r - 2); ctx.fillStyle = vgrad(y + 3, y + h - 3, c); ctx.fill();
  rr(x + 9, y + 8, w - 18, (h - 16) * 0.4, r - 7); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
  if (label) bigText(label, x + w / 2, y + h / 2 + 2, size); if (fn) button(x, y, w, h, () => { sfx('click'); fn(); });
}
const adTag = (x, y) => { rr(x - 22, y - 13, 44, 26, 7); ctx.fillStyle = '#e03131'; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke(); text('AD', x, y + 1, 16, '#fff'); };
const dim = a => { ctx.fillStyle = `rgba(8,6,12,${a})`; ctx.fillRect(0, 0, W, H); };
function coin(x, y, s) { ctx.beginPath(); ctx.arc(x, y, s, 0, 7); ctx.fillStyle = vgrad(y - s, y + s, ['#fff3bf', '#ffc21a', '#d48a00']); ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.18); ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, s * 0.55, 0, 7); ctx.strokeStyle = 'rgba(150,90,0,0.7)'; ctx.lineWidth = Math.max(1.5, s * 0.12); ctx.stroke(); }
function oreIcon(ore, x, y, s) { const i = icons[ore]; if (i && i.complete) ctx.drawImage(i, x - s / 2, y - s / 2, s, s); }
function gauge(x, y, w, h, k, colors, label, mark = -1) {
  rr(x, y, w, h, h / 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  if (k > 0) { rr(x + 3, y + 3, Math.max(h - 6, (w - 6) * clamp(k, 0, 1)), h - 6, (h - 6) / 2); ctx.fillStyle = vgrad(y, y + h, colors); ctx.fill(); }
  if (mark >= 0 && mark <= 1) { const mx = x + 3 + (w - 6) * mark; ctx.fillStyle = '#ffffff'; ctx.fillRect(mx - 2, y - 4, 4, h + 8); ctx.beginPath(); ctx.moveTo(mx - 7, y - 10); ctx.lineTo(mx + 7, y - 10); ctx.lineTo(mx, y - 3); ctx.fill(); }
  text(label, x + w / 2, y + h / 2 + 1, Math.round(h * 0.6), '#fff', 'center', 4);
}
function icon(kind, x, y, s) { // small HUD pictograms drawn in code
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#fff6e6'; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  if (kind === 'fuel') { rr(-s * 0.4, -s * 0.45, s * 0.7, s * 0.9, 4); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff922b'; ctx.beginPath(); ctx.moveTo(-s * 0.05, -s * 0.2); ctx.quadraticCurveTo(s * 0.22, s * 0.05, -s * 0.05, s * 0.28); ctx.quadraticCurveTo(-s * 0.32, s * 0.05, -s * 0.05, -s * 0.2); ctx.fill(); ctx.fillStyle = '#fff6e6'; ctx.fillRect(s * 0.3, -s * 0.3, s * 0.12, s * 0.45); }
  else if (kind === 'hull') { ctx.beginPath(); ctx.moveTo(0, -s * 0.5); ctx.lineTo(s * 0.42, -s * 0.32); ctx.lineTo(s * 0.36, s * 0.15); ctx.lineTo(0, s * 0.5); ctx.lineTo(-s * 0.36, s * 0.15); ctx.lineTo(-s * 0.42, -s * 0.32); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#4dabf7'; ctx.fillRect(-s * 0.08, -s * 0.28, s * 0.16, s * 0.5); ctx.fillRect(-s * 0.25, -s * 0.11, s * 0.5, s * 0.16); }
  else if (kind === 'drill') { ctx.beginPath(); ctx.moveTo(-s * 0.4, -s * 0.3); ctx.lineTo(s * 0.5, 0); ctx.lineTo(-s * 0.4, s * 0.3); ctx.closePath(); ctx.fill(); ctx.stroke(); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-s * 0.25 + i * s * 0.22, -s * 0.24 + i * 0.07 * s); ctx.lineTo(-s * 0.15 + i * s * 0.22, s * 0.24 - i * 0.07 * s); ctx.stroke(); } }
  else if (kind === 'engine') { ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fill(); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = '#e03131'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(s * 0.25, -s * 0.2); ctx.stroke(); }
  else if (kind === 'tank') { rr(-s * 0.32, -s * 0.48, s * 0.64, s * 0.96, s * 0.25); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff922b'; rr(-s * 0.2, -s * 0.05, s * 0.4, s * 0.4, 5); ctx.fill(); }
  else if (kind === 'cargo') { rr(-s * 0.45, -s * 0.3, s * 0.9, s * 0.65, 5); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#22d17a'; ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.5); ctx.lineTo(s * 0.08, -s * 0.28); ctx.lineTo(-s * 0.1, -s * 0.1); ctx.lineTo(-s * 0.28, -s * 0.28); ctx.fill(); }
  ctx.restore();
}
const UP_ICON = { drill: 'drill', engine: 'engine', tank: 'tank', hull: 'hull', cargo: 'cargo' };

// ---- HUD -----------------------------------------------------------------------------------------
function drawHud() {
  buttons = [];
  const g = S.rig;
  // fuel and hull, top left; the white notch is the fuel you need to fly home
  panel(16, 14, 330, 104);
  icon('fuel', 44, 46, 30); const fk = g.fuel / SIM.fuelMax(S, P), low = g.fuel < homeFuel() + 4 && SIM.depth(S) > 3;
  gauge(66, 32, 262, 28, fk, low && Math.floor(S.t * 4) % 2 ? ['#ff8787', '#e03131', '#9a1b1b'] : ['#ffd8a8', '#ff922b', '#d9480f'], `${Math.ceil(g.fuel)} L`, g.y < -0.5 ? Math.max(0.02, homeFuel() / SIM.fuelMax(S, P)) : -1);
  icon('hull', 44, 90, 30); gauge(66, 76, 262, 28, g.hull / SIM.hullMax(S, P), g.hull < SIM.hullMax(S, P) * 0.3 ? ['#ff8787', '#e03131', '#9a1b1b'] : ['#a5d8ff', '#339af0', '#1864ab'], `${Math.ceil(g.hull)} hull`);
  // depth and layer, top centre
  const d = SIM.depth(S), L = SIM.layerAt(Math.max(0, d));
  panel(W / 2 - 120, 14, 240, 78);
  bigText(`${d} m`, W / 2, 46, 40, 'gold'); text(g.y > -0.5 ? 'Surface' : L.name, W / 2, 78, 17, '#e9e2f5');
  // money, top right
  const s = 1 + moneyPulse * 0.08; ctx.save(); ctx.translate(W - 250, 48); ctx.scale(s, s); panel(-82, -34, 190, 68); coin(-52, 0, 18); bigText(fmt(moneyShown), 26, 2, 32); ctx.restore();
  btn(W - 152, 16, 62, 62, '', 'gold', 20, () => { scene = 'pause'; stick = null; });
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(W - 131, 32, 8, 28); ctx.fillRect(W - 117, 32, 8, 28);
  btn(W - 80, 16, 62, 62, '', muted ? 'grey' : 'blue', 20, () => setMuted(!muted)); speaker(W - 49, 47, muted);
  // the cargo bay, bottom left
  const cap = SIM.cargoMax(S, P), per = Math.min(cap, 14), cw = 34, bw = 32 + per * cw;
  panel(16, H - 96, Math.max(230, bw), 80, 18, 'rgba(22,20,30,0.86)', g.cargo.length >= cap ? '#ff6b6b' : '#ffc21a');
  icon('cargo', 40, H - 72, 26); text(`${g.cargo.length}/${cap}`, 60, H - 72, 20, g.cargo.length >= cap ? '#ff8787' : '#fff', 'left', 4);
  text(`worth ${fmt(SIM.sellValue(S))}`, 150, H - 72, 16, '#ffe066', 'left', 4);
  for (let i = 0; i < per; i++) { const x = 34 + i * cw + cw / 2, y = H - 38; rr(x - 15, y - 15, 30, 30, 7); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fill(); const o = g.cargo[i + Math.max(0, g.cargo.length - per)]; if (o) oreIcon(o, x, y, 34); }
  // the depth strip down the right edge: layers, your best, the Heart at the bottom
  const sx = W - 34, sy0 = 112, sy1 = H - 30, sh = sy1 - sy0;
  rr(sx - 10, sy0 - 6, 20, sh + 12, 10); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill();
  SIM.LAYERS.forEach((l, i) => { const n = SIM.LAYERS[i + 1], a = sy0 + sh * l.from / ROWS, b = sy0 + sh * (n ? n.from : ROWS) / ROWS; ctx.fillStyle = '#' + MOD.ROCK[l.mat].toString(16).padStart(6, '0'); ctx.fillRect(sx - 6, a, 12, b - a); });
  ctx.fillStyle = '#ffd36a'; ctx.beginPath(); ctx.arc(sx, sy1 - 8, 7, 0, 7); ctx.fill();
  const by = sy0 + sh * S.best / ROWS; ctx.fillStyle = '#fff'; ctx.fillRect(sx - 12, by - 1, 24, 3);
  const ry = sy0 + sh * clamp(d / ROWS, 0, 1); ctx.fillStyle = '#ffc21a'; ctx.beginPath(); ctx.moveTo(sx - 18, ry - 8); ctx.lineTo(sx - 8, ry); ctx.lineTo(sx - 18, ry + 8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
  // hint, toast, popups
  const h = tut ? null : hint();
  if (h) { ctx.font = `600 22px ${FONT}`; const w = ctx.measureText(h).width + 48; panel(W / 2 - w / 2, H - 70, w, 46, 23, 'rgba(22,20,30,0.9)', h.startsWith('Fuel low') ? '#ff6b6b' : '#ffc21a'); text(h, W / 2, H - 46, 22, h.startsWith('Fuel low') ? '#ffc9c9' : '#fff'); }
  if (toast) { ctx.globalAlpha = clamp(Math.min(toast.t, toast.max - toast.t) * 5, 0, 1); ctx.font = `600 24px ${FONT}`; const w = ctx.measureText(toast.text).width + 50; panel(W / 2 - w / 2, 104, w, 48, 24, 'rgba(22,20,30,0.92)', toast.color); text(toast.text, W / 2, 129, 24, toast.color); ctx.globalAlpha = 1; }
  for (const p of pops) { const s = toScreen(p.x, p.y + (1.2 - p.t) * 1.2); ctx.globalAlpha = clamp(p.t * 2, 0, 1); bigText(p.text, s.x, s.y, 24, p.color); ctx.globalAlpha = 1; }
  for (const f of flyers) { const k = clamp(f.t / 0.55, 0, 1), e = k * k * (3 - 2 * k), slot = Math.min(per - 1, g.cargo.length - 1), tx = 34 + Math.max(0, slot) * cw + cw / 2, ty = H - 38; oreIcon(f.ore, lerp(f.x, tx, e), lerp(f.y, ty, e) - Math.sin(k * Math.PI) * 120, 46 - 12 * k); }
  if (scene === 'play') drawTutorial();
  if (bigPop) { const k = clamp((bigPop.max - bigPop.t) * 6, 0, 1); ctx.globalAlpha = clamp(bigPop.t * 3, 0, 1); ctx.save(); ctx.translate(W / 2, 230); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); bigText(bigPop.text, 0, 0, 62, 'gold'); if (bigPop.sub) bigText(bigPop.sub, 0, 52, 26, '#d3f9d8'); ctx.restore(); ctx.globalAlpha = 1; }
  if (stick) { ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 70, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.stroke(); const dx = stick.x - stick.ox, dy = stick.y - stick.oy, dd = Math.hypot(dx, dy) || 1, kk = Math.min(dd, 58) / dd; ctx.beginPath(); ctx.arc(stick.ox + dx * kk, stick.oy + dy * kk, 30, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.88)'; ctx.fill(); }
}
// ---- The tutorial: the first trip, one step at a time, each done by doing it ----------------------
let tut = null;
const tutArrow = new T.Group();
{ const mat = new T.MeshBasicMaterial({ color: 0xffd43b }), ink = new T.MeshBasicMaterial({ color: 0x1d1a22 }); const c = new T.Mesh(new T.ConeGeometry(0.34, 0.5, 4), mat); c.rotation.x = Math.PI; const s = new T.Mesh(new T.BoxGeometry(0.2, 0.42, 0.2), mat); s.position.y = 0.44; const o = new T.Mesh(new T.ConeGeometry(0.4, 0.58, 4), ink); o.rotation.x = Math.PI; o.position.z = -0.05; tutArrow.add(o, c, s); tutArrow.visible = false; world.add(tutArrow); }
const TUT = [
  { title: 'Drill down', text: () => (TOUCH ? 'Drag DOWN and hold to drill into the ground.' : 'Hold DOWN (or S) to drill into the ground.'), key: 'down' },
  { title: 'Keep going', text: () => 'Drill 3 blocks down. Soft dirt breaks fast.', key: 'down' },
  { title: 'Grab the ore', text: () => (TOUCH ? 'Drag LEFT or RIGHT into the shiny copper.' : 'Hold LEFT or RIGHT into the shiny copper.'), key: 'side' },
  { title: 'Watch your fuel', text: () => 'Digging and flying burn fuel. The white mark is what you need to get home.', key: null, wait: 4.5 },
  { title: 'Fly home', text: () => (underHole() ? (TOUCH ? 'Drag UP and hold to fly out of the hole.' : 'Hold UP (or Space) to fly out of the hole.') : 'Drive back under your hole first: rock blocks the way up.'), key: () => (underHole() ? 'up' : SIM.colOf(S.rig.x) > tut.col ? 'left' : 'right') },
  { title: 'Land on the Depot', text: () => 'Fly LEFT and land on the yellow pad to sell your ore.', key: 'left' },
  { title: 'Upgrade your rig', text: () => 'Buy an upgrade, then press DIG! to go deeper.', key: null },
];
function underHole() { return !tut || tut.col === undefined || Math.abs(S.rig.x - (tut.col + 0.5)) < 0.45; }
function startTutorial() {
  tut = { step: 0, t: 0 };
  Object.assign(S.rig, { x: 9.5, y: 0.45, vx: 0, vy: 0, face: 1 }); // a clear spot away from the Depot
}
function tutNext() {
  if (!tut) return;
  tut.step++; tut.t = 0; sfx('refill');
  if (tut.step === 2) { // make sure the first ore is right beside the hole
    const c = SIM.colOf(S.rig.x), r = SIM.rowOf(S.rig.y);
    for (const cc of [c - 1, c + 1]) { const cl = SIM.cellAt(S, r, cc); if (cl && cl.mat === 'loam') { cl.ore = 'copper'; cl.gas = false; markDirty(r); } }
  }
  if (tut.step === 6) { const any = Math.max(...SIM.UPGRADES.map(u => SIM.upgradeCost(S, P, u))); if (S.money < any) { S.money = any; moneyPulse = 1; } } // the first upgrade is on the house
  if (tut.step >= TUT.length) endTutorial(true);
}
function endTutorial(finished) { tut = null; tutArrow.visible = false; S.tut = true; persist(); if (finished) { bigPop = { text: 'YOU ARE READY!', sub: 'The Planet Heart waits at 240 m.', t: 3, max: 3 }; sfx('upgrade'); } }
function updateTutorial(dt) {
  if (!tut) return;
  tut.t += dt;
  const g = S.rig, row = SIM.rowOf(g.y), st = tut.step;
  if (st === 0 && row >= 0) { tut.col = SIM.colOf(g.x); tutNext(); }
  else if (st === 1 && row >= 2 && g.ground) tutNext();
  else if (st === 2 && g.cargo.length > 0) tutNext();
  else if (st === 3 && tut.t > TUT[3].wait) tutNext();
  else if (st === 4 && g.y > -0.1) tutNext();
  else if (st === 5 && scene === 'depot') tutNext();
  // the arrow points at what to do next
  let at = null;
  if (st <= 1) at = { x: SIM.colOf(g.x) + 0.5, y: g.y - 0.6 + 1.9 };
  else if (st === 2) { const c = SIM.colOf(g.x), r = SIM.rowOf(g.y); const side = [c + 1, c - 1].find(cc => { const cl = SIM.cellAt(S, r, cc); return cl && cl.ore; }); if (side !== undefined) at = { x: side + 0.5, y: -r - 0.5 + 1.0 }; }
  else if (st === 4) at = underHole() ? { x: g.x, y: Math.max(g.y + 1.6, 1.4) } : { x: tut.col + 0.5, y: g.y + 1.2 };
  else if (st === 5) at = { x: 2.5, y: 1.7 };
  tutArrow.visible = !!at && scene === 'play';
  if (at) { tutArrow.position.set(at.x, at.y + Math.abs(Math.sin(clock.now() * 5)) * 0.3, 0.9); tutArrow.rotation.y = clock.now() * 2; }
}
function keyCap(x, y, dir) { // a drawn key with a drawn arrow
  rr(x - 26, y - 26, 52, 52, 10); ctx.fillStyle = '#2b2a30'; ctx.fill(); rr(x - 26, y - 30, 52, 50, 10); ctx.fillStyle = '#f1ece2'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  const a = { down: Math.PI / 2, up: -Math.PI / 2, left: Math.PI, right: 0 }[dir];
  ctx.save(); ctx.translate(x, y - 5); ctx.rotate(a); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(0, -12); ctx.lineTo(0, -5); ctx.lineTo(-13, -5); ctx.lineTo(-13, 5); ctx.lineTo(0, 5); ctx.lineTo(0, 12); ctx.closePath(); ctx.fill(); ctx.restore();
}
function drawTutorial() {
  if (!tut) return;
  const s = TUT[tut.step], txt = s.text(), w = 600, x = W / 2 - w / 2, y = 104;
  ctx.globalAlpha = clamp(tut.t * 5, 0, 1);
  panel(x, y, w, 104, 20, 'rgba(22,20,30,0.94)', '#ffc21a');
  text('TUTORIAL ' + (tut.step + 1) + '/' + TUT.length, x + 22, y + 22, 15, '#ffc21a', 'left');
  bigText(s.title, x + 22, y + 52, 30, '#fffaf0', 'left');
  text(txt, x + 22, y + 84, 17, '#e9e2f5', 'left');
  const key = typeof s.key === 'function' ? s.key() : s.key, keys = TOUCH ? [] : key === 'side' ? ['left', 'right'] : key ? [key] : [];
  keys.forEach((d, i) => keyCap(x + w - 44 - (keys.length - 1 - i) * 62, y + 56, d));
  if (tut.step === 3) { // point at the fuel bar and its mark
    const bob = Math.sin(clock.now() * 6) * 6; ctx.fillStyle = '#ffd43b'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(352 + bob, 46); ctx.lineTo(384 + bob, 30); ctx.lineTo(384 + bob, 40); ctx.lineTo(422 + bob, 40); ctx.lineTo(422 + bob, 52); ctx.lineTo(384 + bob, 52); ctx.lineTo(384 + bob, 62); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  btn(x + w - 96, y + 114, 96, 36, 'SKIP', 'grey', 16, () => endTutorial(false));
  ctx.globalAlpha = 1;
}
function speaker(x, y, off) { ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 15, y - 6); ctx.lineTo(x - 7, y - 6); ctx.lineTo(x + 3, y - 14); ctx.lineTo(x + 3, y + 14); ctx.lineTo(x - 7, y + 6); ctx.lineTo(x - 15, y + 6); ctx.closePath(); ctx.fill(); if (off) { ctx.beginPath(); ctx.moveTo(x + 8, y - 7); ctx.lineTo(x + 18, y + 7); ctx.moveTo(x + 18, y - 7); ctx.lineTo(x + 8, y + 7); ctx.stroke(); } else for (const r of [9, 16]) { ctx.beginPath(); ctx.arc(x + 4, y, r, -0.9, 0.9); ctx.stroke(); } }

// ---- The Depot: the sale, the pumps, the upgrades ----------------------------------------------------
function drawDepot(dt) {
  drawHud(); buttons = []; dim(0.45);
  const x = 150, y = 90, w = W - 300, h = 560;
  card(x, y, w, h);
  bigText('THE DEPOT', W / 2, y + 62, 46, 'gold');
  // the sale, one ore at a time
  const sv = saleShow;
  if (sv) {
    sv.t += dt; const n = Math.min(sv.items.length, Math.floor(sv.t / 0.07));
    if (n > sv.shown) { sv.shown = n; sfx('coin', { rate: 0.9 + n * 0.02 }); }
    const shownValue = sv.items.slice(0, n).reduce((a, o) => a + SIM.ORES[o].value, 0) * (doubledSale ? 2 : 1);
    if (n >= sv.items.length && !sv.done && sv.items.length) { sv.done = true; sfx('cash'); moneyPulse = 1; }
    const cols = Math.min(16, Math.max(1, sv.items.length));
    sv.items.slice(0, n).forEach((o, i) => oreIcon(o, W / 2 - cols * 19 + (i % 16) * 38 + 19, y + 118 + Math.floor(i / 16) * 36, 40));
    if (!sv.items.length) text('No ore this trip.', W / 2, y + 118, 22, '#6a5a48');
    const row = y + 118 + Math.ceil(Math.max(1, sv.items.length) / 16) * 36;
    text(`Sold for`, W / 2 - 60, row, 22, '#5a4a38', 'right'); coin(W / 2 - 34, row, 14); bigText(fmt(n >= sv.items.length ? sv.value : shownValue), W / 2 - 14, row, 30, '#ffe066', 'left');
    text(`Fuel ${sv.fuel ? '-' + fmt(sv.fuel) : 'free'}  ·  Repairs ${sv.hull ? '-' + fmt(sv.hull) : 'free'}`, W / 2, row + 32, 17, '#7a6a58');
    if (enz.reward && sv.value >= 40 && !doubledSale && n >= sv.items.length) { btn(W / 2 + 150, row - 26, 250, 52, `DOUBLE IT +${fmt(sv.value)}`, 'blue', 20, () => watchAd('double')); adTag(W / 2 + 390, row - 24); }
    else if (doubledSale) bigText('Doubled!', W / 2 + 270, row, 26, '#8ce99a');
  }
  // upgrades
  const cw = (w - 80) / 5;
  SIM.UPGRADES.forEach((u, i) => {
    const cx = x + 40 + i * cw, cy = y + 280, lvl = S.upg[u.id], max = lvl >= SIM.MAX_LVL, cost = SIM.upgradeCost(S, P, u), can = !max && S.money >= cost;
    rr(cx + 6, cy, cw - 12, 200, 16); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = can ? '#37b24d' : '#d9c7a8'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + cw / 2, cy + 42, 28, 0, 7); ctx.fillStyle = '#2b2a30'; ctx.fill(); icon(UP_ICON[u.id], cx + cw / 2, cy + 42, 34);
    text(u.id === 'drill' ? `Drill ${SIM.DRILL_NAMES[lvl]}` : u.name, cx + cw / 2, cy + 86, 20, '#2a1a12');
    text(u.text, cx + cw / 2, cy + 112, 14, '#7a6a58');
    for (let k = 0; k < SIM.MAX_LVL; k++) { rr(cx + cw / 2 - 58 + k * 24, cy + 128, 18, 10, 4); ctx.fillStyle = k < lvl ? '#fab005' : '#e9dcc4'; ctx.fill(); }
    if (max) text('MAXED', cx + cw / 2, cy + 168, 22, '#2f9e44');
    else { btn(cx + 16, cy + 146, cw - 32, 44, '', can ? 'green' : 'grey', 20, () => { if (!SIM.buyUpgrade(S, P, u.id)) sfx('buzz'); else handleEvents(); }); coin(cx + cw / 2 - 30, cy + 168, 11); bigText(fmt(cost), cx + cw / 2 - 14, cy + 170, 22, '#fffaf0', 'left'); }
  });
  btn(W / 2 - 150, y + h - 72, 300, 60, 'DIG!', 'red', 32, leaveDepot);
  if (tut && tut.step === 6) { panel(W / 2 - 250, y + 226, 500, 40, 18, 'rgba(22,20,30,0.94)', '#ffc21a'); text('TUTORIAL: your first upgrade is on us, pick one!', W / 2, y + 246, 18, '#fff'); }
  text(TOUCH ? '' : 'Enter or any arrow key', W / 2, y + h + 24, 15, '#e9e2f5', 'center', 3);
}
function leaveDepot() { scene = 'play'; saleShow = null; persist(); if (tut && tut.step >= 5) endTutorial(true); }

// ---- Out of fuel, wrecked: the reward ad's moment -------------------------------------------------
function drawOffer() {
  drawHud(); buttons = []; dim(0.5);
  const wreck = S.mode === 'wreck', g = S.rig, left = Math.max(0, P.offerSeconds - offerT), ad = enz.reward || enz.pending;
  const x = W / 2 - 300, y = 150, w = 600, h = ad ? 420 : 340;
  card(x, y, w, h);
  bigText(wreck ? 'RIG WRECKED!' : 'OUT OF FUEL!', W / 2, y + 66, 46, wreck ? '#ff8787' : 'gold');
  text(`${SIM.depth(S)} m down with ${g.cargo.length} ore worth ${fmt(SIM.sellValue(S))}.`, W / 2, y + 116, 22, '#3a2a1a');
  text(wreck ? 'The tow truck can fetch the rig, but the cargo is lost.' : `The tow truck can fetch you, but ${Math.round(P.towLoss * 100)}% of the cargo falls out.`, W / 2, y + 146, 18, '#7a6a58');
  if (ad) {
    ctx.beginPath(); ctx.arc(W / 2, y + 208, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left / P.offerSeconds); ctx.lineWidth = 8; ctx.strokeStyle = '#ffc21a'; ctx.stroke();
    icon(wreck ? 'hull' : 'fuel', W / 2, y + 208, 40);
    btn(x + 60, y + 262, w - 120, 70, wreck ? 'SECOND LIFE: KEEP THE CARGO' : 'FULL TANK: KEEP DIGGING', 'green', 24, () => watchAd(wreck ? 'revive' : 'fuel'));
    adTag(x + w - 82, y + 268);
    btn(x + 170, y + 344, w - 340, 50, 'CALL THE TOW TRUCK', 'grey', 18, () => { if (!enz.pending) tow(); });
  } else {
    icon(wreck ? 'hull' : 'fuel', W / 2, y + 206, 44);
    btn(x + 140, y + 254, w - 280, 64, 'CALL THE TOW TRUCK', 'blue', 22, () => tow());
  }
}
function drawTowed() {
  drawHud(); buttons = []; dim(0.35);
  const x = W / 2 - 280, y = 200, w = 560, h = 250, ti = towInfo || { lost: 0, wrecked: false };
  card(x, y, w, h);
  bigText('BACK AT THE DEPOT', W / 2, y + 66, 38, 'gold');
  text(ti.lost ? `${ti.lost} ore lost on the way up.` : 'Nothing lost this time.', W / 2, y + 116, 22, '#3a2a1a');
  text('Your money, upgrades and tunnels are all kept.', W / 2, y + 146, 18, '#7a6a58');
  btn(x + 150, y + 172, w - 300, 56, 'OK', 'green', 26, () => { scene = 'play'; });
}

// ---- Title, pause, win, figures ---------------------------------------------------------------------
function drawTitle() {
  buttons = [];
  const g = ctx.createLinearGradient(0, 0, 720, 0); g.addColorStop(0, 'rgba(20,12,6,0.82)'); g.addColorStop(0.7, 'rgba(20,12,6,0.4)'); g.addColorStop(1, 'rgba(20,12,6,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 760, H);
  bigText('DIG', 320, 150, 140, '#fffaf0'); bigText('DEEP', 320, 280, 140, 'gold');
  text('Drill down. Grab the ore. Get back before the tank runs dry.', 320, 370, 22, '#fff3e0', 'center', 5);
  const started = S.trips > 0 || S.best > 0;
  btn(140, 412, 360, 92, started ? 'KEEP DIGGING' : 'START DIGGING', 'green', 36, startPlay);
  if (started) text(`Deepest ${S.best} m  ·  ${fmt(S.money)} cash  ·  ${S.heart ? 'Planet Heart reached' : 'the Heart lies at ' + (ROWS - 8) + ' m'}`, 320, 536, 19, '#fff3e0', 'center', 5);
  text(TOUCH ? 'Drag to drive. Drag down to drill, up to fly.' : 'Arrows or WASD: drive. Down: drill. Up or Space: fly.', 320, 620, 20, '#fff3e0', 'center', 5);
  text('Your mine is saved in this browser. No login.', 320, 652, 17, '#ffd8a8', 'center', 4);
}
function startPlay() { if (!S.tut && S.trips === 0) startTutorial(); else S.tut = true; scene = 'play'; startAudio(); updateMusic(); enzPost('rewardCheck'); }
function drawPause() {
  drawHud(); buttons = []; dim(0.55);
  card(W / 2 - 230, 150, 460, 420);
  bigText('PAUSED', W / 2, 220, 54, 'gold');
  btn(W / 2 - 160, 272, 320, 66, 'KEEP DIGGING', 'green', 28, () => { scene = 'play'; });
  btn(W / 2 - 160, 354, 320, 66, muted ? 'SOUND OFF' : 'SOUND ON', muted ? 'grey' : 'blue', 28, () => setMuted(!muted));
  btn(W / 2 - 160, 436, 320, 66, 'MAIN MENU', 'gold', 28, () => { persist(); scene = 'title'; });
  text(`Deepest ${S.best} m  ·  ${S.trips} trips  ·  ${fmt(S.earned)} earned`, W / 2, 540, 18, '#7a6a58');
}
function drawWin() {
  drawHud(); buttons = []; dim(0.55);
  card(W / 2 - 320, 120, 640, 470);
  bigText('THE PLANET HEART!', W / 2, 196, 50, 'gold');
  text(`You drilled ${ROWS - 8} m to the core.`, W / 2, 252, 24, '#3a2a1a');
  coin(W / 2 - 110, 318, 26); bigText(`+${fmt(P.heartBonus)}`, W / 2 - 74, 320, 50, '#ffe066', 'left');
  text(`${S.trips} trips  ·  ${fmt(S.earned)} earned  ·  upgrades ${Object.values(S.upg).reduce((a, b) => a + b, 0)}/25`, W / 2, 390, 20, '#7a6a58');
  text('The mine is yours: keep digging for the rarest ore.', W / 2, 430, 20, '#7a6a58');
  btn(W / 2 - 180, 476, 360, 76, 'KEEP DIGGING', 'green', 30, () => { scene = 'play'; });
}
function drawFigures() { // every model side by side with its name, for the outline check (?scene=figures)
  buttons = [];
  const list = [['Drill rig', 'rig'], ...SIM.ORE_LIST.map(o => [SIM.ORES[o].name, o])];
  ctx.fillStyle = '#1d1a22'; ctx.fillRect(0, 0, W, H);
  bigText('Dig Deep: every figure', W / 2, 50, 34, 'gold');
  list.forEach(([name, id], i) => { const x = 120 + (i % 5) * 260, y = 190 + Math.floor(i / 5) * 230; if (id === 'rig') { ctx.drawImage(worldCanvas, worldCanvas.width / 2 - worldCanvas.height * 0.2, worldCanvas.height * 0.3, worldCanvas.height * 0.4, worldCanvas.height * 0.4, x - 80, y - 80, 160, 160); } else oreIcon(id, x, y, 130); text(name, x, y + 90, 22, '#fff'); });
}

// ---- Loop ----------------------------------------------------------------------------------------
function update(dt) {
  while (taps.length) taps.shift().fn();
  if (pressed('KeyM')) setMuted(!muted);
  if (scene === 'title') { if (pressed('Enter') || pressed('Space')) startPlay(); }
  else if (scene === 'play') {
    if (pressed('KeyP') || pressed('Escape')) { scene = 'pause'; stick = null; }
    else { SIM.step(S, P, dt, readInput()); handleEvents(); updateTutorial(dt); }
    saveT -= dt; if (saveT <= 0) { saveT = 5; persist(); }
    const g = S.rig;
    warnT -= dt; if (g.fuel < homeFuel() + 4 && SIM.depth(S) > 3 && warnT <= 0) { warnT = 2.5; sfx('warn'); }
  } else if (scene === 'depot') { updateTutorial(dt); if (pressed('Enter') || pressed('Escape') || ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'].some(pressed)) { if (saleShow && saleShow.t > 0.4) leaveDepot(); } }
  else if (scene === 'pause') { if (pressed('KeyP') || pressed('Escape')) scene = 'play'; }
  else if (scene === 'offer') { offerT += dt; if (!enz.pending && !enz.adPaused && (!(enz.reward) ? offerT > 2.2 : offerT > P.offerSeconds)) tow(); }
  else if (scene === 'towed') { offerT += dt; if (offerT > 0.5 && (pressed('Enter') || pressed('Space'))) scene = 'play'; }
  else if (scene === 'win') { if (pressed('Enter')) scene = 'play'; }
  hit.clear();
  // the rig's sounds
  const g = S.rig, active = scene === 'play';
  setLoop('engine', active ? 0.12 + Math.min(0.25, Math.abs(g.vx) * 0.05) : 0, 0.8 + Math.abs(g.vx) * 0.08);
  setLoop('thrust', active && g.thrust ? 0.45 : 0, 1);
  setLoop('whine', active && g.drilling && !g.drilling.blocked ? 0.28 : 0, 1.1 + S.upg.drill * 0.08);
  if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
  if (bigPop) { bigPop.t -= dt; if (bigPop.t <= 0) bigPop = null; }
  for (let i = pops.length - 1; i >= 0; i--) { pops[i].t -= dt; if (pops[i].t <= 0) pops.splice(i, 1); }
  for (let i = flyers.length - 1; i >= 0; i--) { flyers[i].t += dt; if (flyers[i].t > 0.55) flyers.splice(i, 1); }
  moneyPulse = Math.max(0, moneyPulse - dt * 4);
  moneyShown = Math.abs(S.money - moneyShown) < 1 ? S.money : lerp(moneyShown, S.money, 1 - Math.exp(-dt * 10));
  syncWorld(dt); updateFx(dt);
  if (scene !== lastMusicScene || Math.floor(S.t) % 2 === 0) { lastMusicScene = scene; updateMusic(); }
}
let lastMusicScene = '';
function draw(dt) {
  updateCamera(dt, scene === 'title'); syncChunks(); renderer.render(world, camera); ctx.clearRect(0, 0, W, H);
  if (scene === 'title') drawTitle();
  else if (scene === 'play') drawHud();
  else if (scene === 'depot') drawDepot(dt);
  else if (scene === 'offer') drawOffer();
  else if (scene === 'towed') drawTowed();
  else if (scene === 'win') drawWin();
  else if (scene === 'figures') drawFigures();
  else drawPause();
}
let last = 0, acc = 0, drawT = 0;
function tick() {
  const now = clock.now(); acc += Math.min(0.1, now - last); last = now;
  let n = 0; while (acc >= STEP && n++ < 6) { update(STEP); acc -= STEP; }
  draw(clamp(now - drawT, 0, 0.1)); drawT = now;
}
function frame() { tick(); requestAnimationFrame(frame); }
window.game = {
  get scene() { return scene; }, get state() { return S; }, get events() { return events; },
  press(code) { hit.add(code); }, hold(code, on) { on ? down.add(code) : down.delete(code); },
  step(n = 1, render = true) { for (let i = 0; i < n; i++) update(STEP); if (render) draw(0.1); },
};
function boot() {
  makeIcons(); camAt.set(9, 1.2, 0); syncChunks(); moneyShown = S.money; last = clock.now();
  if (params.get('scene') === 'figures') { scene = 'figures'; rigModel.position.set(camAt.x, camAt.y - 0.3, 0); }
  if (params.get('manual') === '1') draw(0.1);
  else { requestAnimationFrame(frame); setInterval(() => { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }, 50); }
}
(document.fonts ? Promise.all([document.fonts.load('600 40px Fredoka')]).catch(() => {}) : Promise.resolve()).then(boot);
