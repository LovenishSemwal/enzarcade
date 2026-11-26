// PROTOTYPE - NOT FOR PRODUCTION
// Question: is bending a football round walls, windmills and keepers satisfying enough to play the next hole?
// Date: 2026-11-26
// Menus and HUD, plus what keeps a player coming back: coins, the shop, helpers, the daily hole,
// the daily chest and the website's reward ads. Uses the globals from game.js.
'use strict';

// ---- What coins buy ------------------------------------------------------------------------------
const BALLS = [
  { id: 'classic', name: 'Classic', cost: 0 }, { id: 'gold', name: 'Gold', cost: 400, stars: 20 }, { id: 'neon', name: 'Neon', cost: 500 },
  { id: 'fire', name: 'Fire', cost: 900, stars: 60 }, { id: 'candy', name: 'Candy', cost: 350 }, { id: 'galaxy', name: 'Galaxy', cost: 800, stars: 100 },
];
Object.assign(MODELS.SKINS, { candy: { base: '#ffd1e8', patch: '#e0348c' }, galaxy: { base: '#2c2670', patch: '#7ff0ff' } });
const TRAILS = [
  { id: 'none', name: 'Grass', cost: 0 }, { id: 'flame', name: 'Flame', cost: 300, colors: [0xff5a1f, 0xffb224, 0xffe36a], fall: -3 },
  { id: 'frost', name: 'Frost', cost: 300, colors: [0xffffff, 0xbfeaff, 0x6ecbff], fall: 2 }, { id: 'rainbow', name: 'Rainbow', cost: 450, colors: [0xff4a6a, 0xffb224, 0x5ee06a, 0x4fb6ff, 0xb48cff], fall: 0 },
  { id: 'stars', name: 'Stardust', cost: 600, colors: [0xfff2b0, 0xffd23a, 0xffffff], fall: 0 },
];
const PARTIES = [{ id: 'confetti', name: 'Confetti', cost: 0 }, { id: 'fireworks', name: 'Fireworks', cost: 450 }, { id: 'goldrain', name: 'Gold Rain', cost: 700 }];
const HELPERS = [
  { id: 'aim', name: 'Full Aim', cost: 80, text: 'Shows the whole flight of your next kick, keepers and traffic included.' },
  { id: 'undo', name: 'Undo', cost: 60, text: 'Take back your last kick.' },
  { id: 'kick', name: '+1 Kick', cost: 70, text: 'One more kick on this hole.' },
];
const SKIP_COST = 200;
const SHOP_TABS = [['BALLS', 'balls', BALLS, 'skin'], ['TRAILS', 'trails', TRAILS, 'trail'], ['GOALS', 'party', PARTIES, 'party'], ['HELPERS', 'helpers', HELPERS, null]];
const owns = (kind, item) => !item.cost || !!(save.owned[kind] && save.owned[kind].includes(item.id)) || (item.stars && totalStars() >= item.stars);
function spend(n) { if (save.coins < n) { sfx('buzz'); if (state) popup('NOT ENOUGH COINS', 'Score goals to earn more', '#ff9a7a', 1.1); return false; } save.coins -= n; persist(); sfx('buy'); return true; }
function earn(n) { save.coins += n; persist(); }

// What a goal is worth: stars pay the first time and when you improve; replays pay a little.
function awardGoal(stars) {
  const i = state.hole;
  save.goals++;
  if (state.daily) {
    let prize = 0;
    if (save.daily.last !== state.daily) {
      save.daily.streak = save.daily.last === state.daily - 1 ? save.daily.streak + 1 : 1;
      save.daily.last = state.daily;
      prize = tune.dailyCoins + 20 * Math.min(10, save.daily.streak - 1);
    }
    state.reward = prize; earn(prize);
    return;
  }
  const before = save.stars[i] || 0, starsBefore = totalStars();
  let coins = before ? Math.max(5, (stars - before) * 15) : 20 + 15 * stars;
  if (!before && isBoss(i)) coins += 100;
  save.stars[i] = Math.max(before, stars); save.best[i] = Math.min(save.best[i] || 99, state.kicks); save.fails[i] = 0;
  const wasUnlocked = save.unlocked;
  save.unlocked = Math.max(save.unlocked, Math.min(HOLES.length, i + 2));
  if (i === HOLES.length - 1) save.finished++;
  const ball = BALLS.find(b => b.stars && starsBefore < b.stars && totalStars() >= b.stars);
  state.newUnlock = ball ? `New ball unlocked: ${ball.name}!` : save.unlocked > wasUnlocked && isBoss(i) && i < HOLES.length - 1 ? `New world: ${SIM.WORLDS[worldOf(i) + 1].name}!` : '';
  state.reward = coins; earn(coins);
}

// ---- Helpers and rewards --------------------------------------------------------------------------
function canUndo() { return !!state.undo && !state.daily && (state.mode === 'aim' || scene === 'fail'); }
function applyHelper(id) {
  if (id === 'aim') { state.fullAim = true; popup('FULL AIM', 'Wait for your moment, then kick', '#9ff58a', 1.3); return true; }
  if (id === 'undo') {
    const u = state.undo; if (!u) return false;
    state.ball = { ...u.ball, rest: 1, ai: u.ball.ai ? u.ball.ai.map(a => ({ ...a })) : null };
    state.kicks = u.kicks; state.undo = null; state.mode = 'aim'; state.modeT = 0; scene = 'play'; popup('UNDONE', '', '#9ff58a', 0.9); return true;
  }
  if (id === 'kick') { state.maxKicks++; popup('+1 KICK', '', '#9ff58a', 0.9); return true; }
  return false;
}
// A helper comes from the bag first; with an empty bag it is bought with coins.
function useHelper(id) {
  if (state.mode !== 'aim' && scene !== 'fail') return;
  if (id === 'aim' && state.fullAim) return;
  if (id === 'undo' && !canUndo()) { sfx('buzz'); return; }
  const h = HELPERS.find(x => x.id === id);
  if (save.helpers[id] > 0) { save.helpers[id]--; persist(); sfx('unlock'); applyHelper(id); }
  else if (spend(h.cost)) applyHelper(id);
}

// ---- The website (the game runs in its iframe): ad breaks, reward ads, quiet during ads ----------
const HOST = window.parent !== window;
const enz = { reward: false, pending: null, adPaused: false, wasMuted: false, unpause: false };
function enzPost(type, extra) { if (HOST) window.parent.postMessage({ source: 'enz', type, ...extra }, '*'); }
function watchAd(kind) { if (!enz.reward) return; enz.pending = kind; enzPost('rewardShow'); }
function extraKicks() { state.usedExtra = true; state.maxKicks += tune.rewardShots; state.mode = 'aim'; state.modeT = 0; state.ball.rest = 1; state.ball.vx = 0; state.ball.vz = 0; scene = 'play'; popup(`+${tune.rewardShots} KICKS`, '', '#9ff58a'); sfx('unlock'); }
function skipHole() { const i = state.hole; save.unlocked = Math.max(save.unlocked, Math.min(HOLES.length, i + 2)); save.fails[i] = 0; persist(); sfx('unlock'); startHole(Math.min(HOLES.length - 1, i + 1)); }
function giveReward(kind) {
  if (kind === 'kicks' && scene === 'fail') extraKicks();
  else if (kind === 'undo' && canUndo()) applyHelper('undo');
  else if (kind === 'aim' && state.mode === 'aim') applyHelper('aim');
  else if (kind === 'skip' && scene === 'fail') skipHole();
  else if (kind === 'double' && scene === 'results' && !state.doubled) { state.doubled = true; earn(state.reward); state.reward *= 2; sfx('coin'); sfx('unlock', { delay: 0.2 }); }
  else if (kind === 'chest') { earn(tune.chestCoins); sfx('unlock'); chestNote = `+${tune.chestCoins} more coins!`; }
}
addEventListener('message', e => {
  if (!HOST || e.source !== window.parent || !e.data || e.data.source !== 'enz') return;
  const t = e.data.type;
  if (t === 'pause' && !enz.adPaused) { enz.adPaused = true; enz.wasMuted = muted; setMuted(true); if (scene === 'play') { scene = 'pause'; enz.unpause = true; } }
  else if (t === 'resume' && enz.adPaused) { enz.adPaused = false; setMuted(enz.wasMuted); if (enz.unpause && scene === 'pause') scene = 'play'; enz.unpause = false; }
  else if (t === 'rewardReady') enz.reward = !!e.data.ready;
  else if (t === 'rewardDone') {
    const kind = enz.pending; enz.pending = null; enz.reward = false;
    if (e.data.ok && kind) giveReward(kind);
    setTimeout(() => enzPost('rewardCheck'), 1500);
  }
});
function nextHole() {
  if (state.daily) { enzPost('adBreak', { name: 'daily-done' }); toMenu(); return; }
  const n = state.hole + 1;
  if (n % tune.adEveryHoles === 0) enzPost('adBreak', { name: 'between-holes' });
  if (n >= HOLES.length) toMenu(); else startHole(n);
}
function retryHole() { if (state.lastResult === 'fail') enzPost('adBreak', { name: 'retry' }); startHole(state.hole, state.daily); }
function openResult() {
  scene = 'results'; state.modeT = 0; state.lastResult = 'goal';
  if (state.newUnlock) sfx('unlock', { delay: 0.9 });
  for (let k = 0; k < state.stars; k++) sfx('star', { delay: 0.25 + k * 0.28, rate: 1 + k * 0.12 });
  if (state.reward) sfx('coin', { delay: 1.15 });
  if (isBoss(state.hole) && !state.daily) sfx('cup', { delay: 1.3 });
}
function openFail() { scene = 'fail'; state.modeT = 0; state.lastResult = 'fail'; if (!state.daily) { save.fails[state.hole] = (save.fails[state.hole] || 0) + 1; persist(); } }

// ---- HUD drawing kit -----------------------------------------------------------------------------
const INK = '#121a2c';
const GOLD = ['#fff5b0', '#ffd23a', '#e8a400', '#8a5c00'];
const STEEL = ['#8a93a8', '#525a6e'];
const SKINBG = { dark: ['#2c3a5c', '#141c30'], pitch: ['#2f9a52', '#146034'], locked: ['#3a4155', '#232838'] };
const BTN = { gold: ['#ffe680', '#ffc21a', '#c88a00'], green: ['#8ff09a', '#33b354', '#1d7432'], red: ['#ff8a6a', '#d8402a', '#8e2014'], blue: ['#8fd0ff', '#3388d8', '#1d4f8e'], grey: ['#9aa2b4', '#6a7284', '#484f60'], purple: ['#d2b0ff', '#8d5fd3', '#56308f'] };
function text(s, x, y, size, c, align = 'center', outline = 0) {
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(10,16,30,0.85)'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = c; ctx.fillText(s, x, y);
}
function wrapText(s, x, y, maxW, size, color, lh) {
  ctx.font = `600 ${size}px ${FONT}`; const words = s.split(' '); let line = '', yy = y;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { text(line, x, yy, size, color); line = w; yy += lh; } else line = t; }
  if (line) text(line, x, yy, size, color);
}
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function vgrad(y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
function plate(x, y, w, h, { r = 16, skin = 'dark', rim = GOLD } = {}) {
  rr(x, y + 5, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  rr(x, y, w, h, r); ctx.fillStyle = vgrad(y, y + h, rim); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  rr(x + 4, y + 4, w - 8, h - 8, Math.max(2, r - 4)); ctx.fillStyle = vgrad(y + 4, y + h - 4, SKINBG[skin]); ctx.fill();
}
function bigText(s, x, y, size, fill = '#fff6dc', align = 'center') {
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.fontKerning = 'none'; ctx.letterSpacing = Math.round(size * 0.05) + 'px'; // Fredoka's kerning closes narrow letters under a thick outline
  ctx.lineWidth = Math.max(3, size * 0.17); ctx.strokeStyle = INK; ctx.strokeText(s, x, y + Math.max(2, size * 0.08)); ctx.strokeText(s, x, y);
  ctx.fillStyle = fill === 'gold' ? vgrad(y - size * 0.45, y + size * 0.45, ['#fffbe0', '#ffd84a', '#f0a000']) : fill; ctx.fillText(s, x, y);
  ctx.letterSpacing = '0px'; ctx.fontKerning = 'auto';
}
function btn3d(x, y, w, h, label, kind = 'gold', size = 30, fn = null) {
  const r = Math.min(18, h / 3);
  rr(x, y + 6, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = INK; ctx.fill();
  rr(x + 3, y + 3, w - 6, h - 6, r - 2); ctx.fillStyle = vgrad(y + 3, y + h - 3, BTN[kind]); ctx.fill();
  rr(x + 9, y + 8, w - 18, (h - 16) * 0.42, r - 6); ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fill();
  if (label) bigText(label, x + w / 2, y + h / 2 + 2, size, '#fffaf0'); if (fn) button(x, y, w, h, () => { sfx('click'); fn(); });
}
function star(x, y, r, lit) {
  ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * 0.46 : r; i ? ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k) : ctx.moveTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
  ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, r * 0.16); ctx.strokeStyle = INK; ctx.stroke();
  ctx.fillStyle = lit ? vgrad(y - r, y + r, ['#fff6b0', '#ffc928', '#e08c00']) : '#4a5268'; ctx.fill();
}
function coin(x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = vgrad(y - r, y + r, ['#fff3a0', '#f5c030', '#b8781a']); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.66, 0, 7); ctx.lineWidth = r * 0.16; ctx.strokeStyle = '#b4761a'; ctx.stroke(); star(x, y, r * 0.38, true);
}
function coinBar(x, y, w) { plate(x, y, w, 46, { r: 23 }); coin(x + 26, y + 23, 15); bigText(String(save.coins), x + w - 18, y + 25, 24, '#fffaf0', 'right'); }
function price(x, y, n, size = 20) { const s = String(n); ctx.font = `600 ${size}px ${FONT}`; const w = ctx.measureText(s).width + size * 1.5; coin(x - w / 2 + size * 0.55, y, size * 0.55); bigText(s, x - w / 2 + size * 1.4, y + 1, size, '#fffaf0', 'left'); }
function ballIcon(x, y, r, skin = 'classic', dimmed = false) {
  const s = MODELS.SKINS[skin] || MODELS.SKINS.classic;
  ctx.globalAlpha = dimmed ? 0.28 : 1;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = s.base; ctx.fill();
  const pent = (px, py, pr) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.4; i ? ctx.lineTo(px + Math.cos(a) * pr, py + Math.sin(a) * pr) : ctx.moveTo(px + Math.cos(a) * pr, py + Math.sin(a) * pr); } ctx.closePath(); ctx.fillStyle = s.patch; ctx.fill(); };
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); pent(x, y, r * 0.38); for (let i = 0; i < 5; i++) { const a = Math.PI / 2 + i * Math.PI * 0.4; pent(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98, r * 0.3); } ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
  ctx.globalAlpha = 1;
}
function lockIcon(x, y, s) { ctx.strokeStyle = '#c3cbdd'; ctx.fillStyle = '#c3cbdd'; ctx.lineWidth = s * 0.16; ctx.beginPath(); ctx.arc(x, y - s * 0.12, s * 0.26, Math.PI, 0); ctx.stroke(); rr(x - s * 0.38, y - s * 0.12, s * 0.76, s * 0.56, s * 0.1); ctx.fill(); }
function helperIcon(id, x, y, s, color = '#fffaf0') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40); ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (id === 'aim') { ctx.beginPath(); ctx.arc(0, 0, 12, 0, 7); ctx.stroke(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.beginPath(); ctx.moveTo(a * 8, b * 8); ctx.lineTo(a * 18, b * 18); ctx.stroke(); } }
  else if (id === 'undo') { ctx.beginPath(); ctx.arc(2, 3, 12, -Math.PI * 0.75, Math.PI * 0.75); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-17, -6); ctx.lineTo(-3, -13); ctx.lineTo(-4, 3); ctx.closePath(); ctx.fill(); }
  else { ctx.fillRect(-4, -15, 8, 30); ctx.fillRect(-15, -4, 30, 8); }
  ctx.restore();
}
function dim(a) { ctx.fillStyle = `rgba(8,12,28,${a})`; ctx.fillRect(0, 0, W, H); }
function adTag(x, y) { rr(x - 20, y - 12, 40, 24, 7); ctx.fillStyle = '#e8402a'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); text('AD', x, y + 1, 15, '#fff'); }

// ---- The main menu -------------------------------------------------------------------------------
let menuWorld = 0, chestNote = '';
function drawTitle() {
  buttons = [];
  const g = ctx.createLinearGradient(0, 0, 780, 0); g.addColorStop(0, 'rgba(8,14,30,0.86)'); g.addColorStop(0.78, 'rgba(8,14,30,0.6)'); g.addColorStop(1, 'rgba(8,14,30,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 780, H);
  bigText('GOAL GOLF', 360, 54, 70, 'gold');
  // world tabs
  SIM.WORLDS.forEach((w, i) => {
    const x = 40 + i * 162, open = save.unlocked > i * 12;
    plate(x, 104, 152, 50, { r: 14, skin: !open ? 'locked' : menuWorld === i ? 'pitch' : 'dark', rim: menuWorld === i ? GOLD : STEEL });
    if (!open) lockIcon(x + 22, 128, 22);
    text(w.name, x + (open ? 76 : 88), 130, w.name.length > 9 ? 17 : 20, open ? '#fffaf0' : '#c3cbdd');
    button(x, 104, 152, 50, () => { sfx(open ? 'click' : 'buzz'); if (open) menuWorld = i; });
  });
  for (let k = 0; k < 12; k++) {
    const i = menuWorld * 12 + k, cx = 44 + (k % 4) * 162, cy = 170 + Math.floor(k / 4) * 98, open = i < save.unlocked, current = i === Math.min(save.unlocked, HOLES.length) - 1, boss = isBoss(i);
    plate(cx, cy, 144, 84, { skin: open ? (current ? 'pitch' : 'dark') : 'locked', rim: !open ? STEEL : boss ? ['#ffb0a0', '#e8402a', '#8e2014'] : GOLD });
    if (open) {
      bigText(boss ? 'BOSS' : String(i + 1), cx + 72, cy + 31, boss ? 28 : 36, boss ? 'gold' : '#fffaf0');
      for (let s = 0; s < 3; s++) star(cx + 44 + s * 28, cy + 65, 11, (save.stars[i] || 0) > s);
      button(cx, cy, 144, 84, () => { sfx('click'); startHole(i); });
    } else { lockIcon(cx + 72, cy + 32, 32); text(boss ? 'Boss' : String(i + 1), cx + 72, cy + 64, 18, '#c3cbdd'); }
  }
  const next = Math.min(save.unlocked, HOLES.length) - 1;
  btn3d(44, 474, 306, 76, save.goals ? `PLAY HOLE ${next + 1}` : 'KICK OFF!', 'green', 34, () => startHole(next));
  // the daily hole
  const day = dayNumber(), done = save.daily.last === day, streak = save.daily.last >= day - 1 ? save.daily.streak : 0;
  btn3d(366, 474, 308, 76, '', 'purple', 24, () => startHole(SIM.dailyIndex(day), day));
  bigText('DAILY HOLE', 520, 499, 28, '#fffaf0');
  if (done) text(`Done today  ·  streak ${streak}`, 520, 530, 17, '#e9dcff'); else { price(486, 531, tune.dailyCoins + 20 * Math.min(10, streak), 19); text(streak ? `streak ${streak}` : 'new today', 588, 532, 16, '#e9dcff'); }
  btn3d(44, 568, 200, 66, 'SHOP', 'gold', 30, () => { scene = 'shop'; });
  const chest = save.chestDay !== day;
  btn3d(260, 568, 232, 66, chest ? 'FREE CHEST' : chestNote ? 'CHEST OPEN' : 'CHEST: TOMORROW', chest ? 'red' : 'grey', chest ? 25 : 19, () => {
    if (!chest) { sfx('buzz'); return; }
    save.chestDay = day; earn(tune.chestCoins); chestNote = `+${tune.chestCoins} coins!`; sfx('unlock'); sfx('coin', { delay: 0.2 });
  });
  btn3d(508, 568, 166, 66, muted ? 'SOUND OFF' : 'SOUND ON', muted ? 'grey' : 'blue', 20, toggleSound);
  if (chestNote) text(chestNote, 376, 652, 20, '#9ff58a', 'center', 5);
  if (!chest && chestNote.startsWith(`+${tune.chestCoins} coins`) && enz.reward) { btn3d(500, 636, 174, 40, 'AD: DOUBLE IT', 'blue', 18, () => watchAd('chest')); }
  coinBar(44, 660, 180); star(262, 683, 15, true); bigText(`${totalStars()} / ${HOLES.length * 3}`, 286, 685, 24, '#fffaf0', 'left');
}

// ---- The shop ------------------------------------------------------------------------------------
let shopTab = 0;
function drawShop() {
  buttons = []; dim(0.72);
  bigText('SHOP', W / 2, 52, 62, 'gold'); coinBar(W - 250, 28, 210);
  btn3d(40, 24, 150, 58, 'BACK', 'red', 26, () => { scene = 'title'; });
  SHOP_TABS.forEach(([label], i) => btn3d(250 + i * 200, 106, 180, 58, label, shopTab === i ? 'green' : 'grey', 24, () => { shopTab = i; }));
  const [, kind, items, slot] = SHOP_TABS[shopTab];
  const cols = kind === 'helpers' ? 3 : Math.min(3, items.length), cw = 340, ch = kind === 'helpers' ? 330 : items.length > 3 ? 224 : 300;
  items.forEach((it, n) => {
    const x = W / 2 - (cols * (cw + 20) - 20) / 2 + (n % cols) * (cw + 20), y = 190 + Math.floor(n / cols) * (ch + 22);
    const mine = slot ? owns(kind, it) : false, using = slot && save[slot] === it.id;
    plate(x, y, cw, ch, { r: 20, rim: using ? ['#c8ffd0', '#33b354', '#1d7432'] : GOLD });
    const icy = y + (ch > 250 ? 84 : 66);
    if (kind === 'balls') ballIcon(x + cw / 2, icy, ch > 250 ? 46 : 38, it.id, false);
    else if (kind === 'helpers') helperIcon(it.id, x + cw / 2, icy, 84, '#ffd23a');
    else { const colours = it.colors ? it.colors.map(c => '#' + c.toString(16).padStart(6, '0')) : it.id === 'goldrain' ? ['#ffd23a', '#fff0a0', '#e8a400'] : kind === 'trails' ? ['#7fd65e', '#bdf09a', '#3f9b3a'] : ['#ffd23a', '#ff5a4a', '#4fd2e6', '#ffffff', '#7ad35a'];
      for (let k = 0; k < 18; k++) { const a = k * 2.39996, d = kind === 'trails' ? 0 : 10 + (k % 5) * 9; ctx.fillStyle = colours[k % colours.length]; ctx.save(); ctx.translate(kind === 'trails' ? x + cw / 2 - 90 + k * 10 : x + cw / 2 + Math.cos(a) * d, kind === 'trails' ? icy + Math.sin(k * 0.8) * 14 : icy + Math.sin(a) * d); ctx.rotate(a); const s = kind === 'trails' ? 5 + k * 0.7 : 12; ctx.fillRect(-s / 2, -s / 2, s, s * 0.7); ctx.restore(); }
      if (kind === 'trails') ballIcon(x + cw / 2 + 100, icy, 24, save.skin); }
    bigText(it.name, x + cw / 2, y + (ch > 250 ? 166 : 128), 28, '#fffaf0');
    if (kind === 'helpers') { wrapText(it.text, x + cw / 2, y + 204, cw - 44, 18, '#c8d3ee', 23); text(`You have ${save.helpers[it.id]}`, x + cw / 2, y + 262, 20, '#9ff58a'); }
    const by = y + ch - 60;
    if (kind === 'helpers') { btn3d(x + 60, by, cw - 120, 46, '', save.coins >= it.cost ? 'blue' : 'grey', 20, () => { if (spend(it.cost)) { save.helpers[it.id]++; persist(); } }); price(x + cw / 2, by + 24, it.cost, 24); }
    else if (using) btn3d(x + 60, by, cw - 120, 46, 'IN USE', 'green', 22);
    else if (mine) btn3d(x + 60, by, cw - 120, 46, 'USE', 'blue', 24, () => { save[slot] = it.id; persist(); dressBall(); });
    else {
      btn3d(x + 60, by, cw - 120, 46, '', save.coins >= it.cost ? 'gold' : 'grey', 20, () => { if (spend(it.cost)) { (save.owned[kind] = save.owned[kind] || []).push(it.id); save[slot] = it.id; persist(); dressBall(); } });
      price(x + cw / 2, by + 24, it.cost, 24);
      if (it.stars) { star(x + 34, y + 34, 12, true); text(`or ${it.stars}`, x + 52, y + 35, 16, '#fff6dc', 'left'); }
    }
  });
}

// ---- During a hole -------------------------------------------------------------------------------
function drawRunHud() {
  buttons = [];
  const def = state.def;
  plate(18, 16, 330, 82);
  bigText(state.daily ? 'DAILY' : `HOLE ${state.hole + 1}`, 38, 43, 30, 'gold', 'left');
  text(state.daily ? 'mirrored' : SIM.WORLDS[worldOf(state.hole)].name, 326, 44, 17, '#b9c6e4', 'right');
  text(def.name, 38, 76, def.name.length > 16 ? 18 : 20, '#fff6dc', 'left'); text(`PAR ${def.par}`, 326, 76, 20, '#ffd23a', 'right');
  const n = state.maxKicks, left = n - state.kicks, pw = Math.max(230, n * 40 + 40);
  plate(W / 2 - pw / 2, 16, pw, 82);
  text(left === 1 ? 'LAST KICK' : `${left} KICKS LEFT`, W / 2, 38, 17, left <= 1 ? '#ff9a7a' : '#fff6dc');
  for (let i = 0; i < n; i++) ballIcon(W / 2 - (n - 1) * 20 + i * 40, 70, 14, save.skin, i >= left);
  btn3d(W - 98, 18, 78, 74, '', 'blue', 20, () => { scene = 'pause'; drag = null; });
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(W - 71, 40, 9, 30); ctx.fillRect(W - 54, 40, 9, 30);
  coinBar(W - 270, 30, 156);
  if (def.wind) { // an arrow and strength, so the wind can be read before kicking
    const [wx, wz] = def.wind, mag = Math.hypot(wx, wz);
    plate(18, 108, 204, 48, { r: 24 }); ctx.save(); ctx.translate(46, 132); ctx.rotate(Math.atan2(wz, wx)); ctx.fillStyle = '#8fe8ff'; ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(1, -12); ctx.lineTo(1, -5); ctx.lineTo(-17, -5); ctx.lineTo(-17, 5); ctx.lineTo(1, 5); ctx.lineTo(1, 12); ctx.closePath(); ctx.fill(); ctx.restore();
    text(`WIND ${mag < 3 ? 'LIGHT' : mag < 4.5 ? 'STRONG' : 'FIERCE'}`, 74, 134, 17, '#fff6dc', 'left');
  }
  if (state.mode === 'intro') {
    const a = clamp(Math.min(state.introT * 3, (2.6 - state.introT) * 3), 0, 1); ctx.globalAlpha = a;
    bigText(def.name.toUpperCase(), W / 2, 560, 56, 'gold'); text(state.daily ? `Daily hole  ·  Par ${def.par}  ·  tap to skip` : `${SIM.WORLDS[worldOf(state.hole)].name}  ·  Hole ${state.hole + 1}  ·  Par ${def.par}  ·  tap to skip`, W / 2, 612, 24, '#fff6dc', 'center', 6); ctx.globalAlpha = 1;
    return;
  }
  // the goal marker, when the goal is further than the view reaches
  if (goalOff && state.mode === 'aim') {
    const s = toScreen(def.goal.x, 1.2, -def.len / 2), x = clamp(s.x, 240, W - 240), dist = Math.round(Math.hypot(def.goal.x - state.ball.x, -def.len / 2 - state.ball.z));
    plate(x - 76, 108, 152, 42, { r: 21 }); ctx.fillStyle = '#ffd23a'; ctx.beginPath(); ctx.moveTo(x - 48, 120); ctx.lineTo(x - 58, 136); ctx.lineTo(x - 38, 136); ctx.closePath(); ctx.fill();
    text(`GOAL ${dist} m`, x + 14, 130, 20, '#fff6dc');
  }
  // the bend bar
  const cx = BEND.x + BEND.w / 2, cy = BEND.y + BEND.h / 2;
  plate(BEND.x - 12, BEND.y - 28, BEND.w + 24, BEND.h + 44, { r: 22 });
  text(state.curve === 0 ? 'BEND: STRAIGHT' : `BEND ${state.curve < 0 ? 'LEFT' : 'RIGHT'} ${Math.round(Math.abs(state.curve) * 100)}%`, cx, BEND.y - 10, 17, '#fff6dc');
  rr(BEND.x + 8, cy - 6, BEND.w - 16, 22, 11); ctx.fillStyle = '#0c1222'; ctx.fill();
  const kx = cx + state.curve * (BEND.w / 2 - 22);
  rr(Math.min(cx, kx), cy - 2, Math.abs(kx - cx), 14, 6); ctx.fillStyle = '#4fd2e6'; ctx.fill();
  ctx.fillStyle = '#b9c6e4'; ctx.fillRect(cx - 2, cy - 9, 4, 28);
  ctx.beginPath(); ctx.arc(kx, cy + 5, 20, 0, 7); ctx.fillStyle = vgrad(cy - 15, cy + 25, GOLD); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  for (const [dir, ax] of [[-1, BEND.x + 24], [1, BEND.x + BEND.w - 24]]) { ctx.beginPath(); ctx.moveTo(ax + dir * 9, BEND.y - 10); ctx.lineTo(ax - dir * 5, BEND.y - 19); ctx.lineTo(ax - dir * 5, BEND.y - 1); ctx.closePath(); ctx.fillStyle = '#ffd23a'; ctx.fill(); }
  // ground or chip
  const by = 616;
  btn3d(220, by, 168, 84, '', state.chip ? 'blue' : 'green', 20, toggleChip);
  bigText(state.chip ? 'CHIP' : 'GROUND', 304, by + 32, 28, '#fffaf0');
  ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash(state.chip ? [2, 9] : []); ctx.beginPath(); ctx.moveTo(262, by + 66); if (state.chip) ctx.quadraticCurveTo(304, by + 40, 346, by + 66); else ctx.lineTo(346, by + 66); ctx.stroke(); ctx.setLineDash([]);
  if (state.hole >= 2 && state.mode === 'aim' && state.kicks === 0 && state.hole === 2 && !state.chip && Math.sin(state.t * 6) > 0) { ctx.lineWidth = 5; ctx.strokeStyle = '#fff36a'; rr(214, by - 6, 180, 96, 22); ctx.stroke(); }
  // helpers
  ['aim', 'undo', 'kick'].forEach((id, k) => {
    const h = HELPERS[k], x = 892 + k * 100;
    const usable = (state.mode === 'aim') && (id !== 'undo' || canUndo()) && !(id === 'aim' && state.fullAim) && !(state.daily && id !== 'aim');
    ctx.globalAlpha = usable ? 1 : 0.45;
    btn3d(x, by, 90, 84, '', id === 'aim' && state.fullAim ? 'green' : 'grey', 18, usable ? () => useHelper(id) : null);
    helperIcon(id, x + 45, by + 28, 34);
    if (save.helpers[id] > 0) text(`x${save.helpers[id]}`, x + 45, by + 64, 20, '#fffaf0', 'center', 4); else price(x + 45, by + 64, h.cost, 18);
    ctx.globalAlpha = 1;
    if (usable && enz.reward && save.helpers[id] === 0 && id !== 'kick') { adTag(x + 74, by - 8); button(x + 50, by - 24, 50, 34, () => watchAd(id)); }
  });
  // drag guide and power
  const a = aimFromDrag();
  if (drag) {
    ctx.beginPath(); ctx.arc(drag.sx, drag.sy, 16, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(drag.sx, drag.sy); ctx.lineTo(drag.x, drag.y); ctx.lineCap = 'round'; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(drag.x, drag.y, 24, 0, 7); ctx.fillStyle = a ? 'rgba(255,210,58,0.92)' : 'rgba(255,255,255,0.4)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
  }
  const show = a || (state.usedKeys && state.mode === 'aim' ? { power: state.keyPower } : null);
  if (show) {
    const s = toScreen(state.ball.x, R, state.ball.z), px = clamp(s.x + 58, 20, W - 60), py = clamp(s.y - 110, 170, 400);
    rr(px - 4, py - 4, 34, 138, 12); ctx.fillStyle = INK; ctx.fill();
    const fh = 130 * show.power; ctx.save(); rr(px, py, 26, 130, 8); ctx.clip(); ctx.fillStyle = '#0c1222'; ctx.fillRect(px, py, 26, 130); ctx.fillStyle = vgrad(py, py + 130, ['#ff5a3a', '#ffc21a', '#7ad35a']); ctx.fillRect(px, py + 130 - fh, 26, fh); ctx.restore();
    bigText(`${Math.round(show.power * 100)}`, px + 13, py + 154, 22, '#fffaf0');
  }
  if (state.mode === 'aim' && state.tipT > 0 && !drag) {
    ctx.font = `600 23px ${FONT}`; const tw = ctx.measureText(def.tip).width + 56, ty = goalOff ? 162 : 114;
    ctx.globalAlpha = clamp(state.tipT * 1.5, 0, 1); plate(W / 2 - tw / 2, ty, tw, 52, { r: 26 }); text(def.tip, W / 2, ty + 27, 23, '#fff6dc'); ctx.globalAlpha = 1;
  }
  if (state.popup) {
    const p = state.popup, k = clamp((p.max - p.t) * 7, 0, 1), s = 0.6 + 0.4 * ease(k), big = p.title === 'GOAL!', py = big ? 170 : 260;
    ctx.globalAlpha = clamp(p.t * 4, 0, 1);
    ctx.save(); ctx.translate(W / 2, py); ctx.scale(s, s); bigText(p.title, 0, 0, big ? 130 : 58, p.color); ctx.restore();
    if (p.sub) bigText(p.sub, W / 2, py + (big ? 92 : 52), 26, '#fff6dc');
    ctx.globalAlpha = 1;
  }
}
function drawPause() {
  drawRunHud(); buttons = []; dim(0.62);
  plate(W / 2 - 210, 130, 420, 470, { r: 26 });
  bigText('PAUSED', W / 2, 190, 58, 'gold');
  btn3d(W / 2 - 150, 250, 300, 68, 'RESUME', 'green', 32, () => { scene = 'play'; });
  btn3d(W / 2 - 150, 336, 300, 68, 'RESTART HOLE', 'gold', 27, () => startHole(state.hole, state.daily));
  btn3d(W / 2 - 150, 422, 300, 68, muted ? 'SOUND OFF' : 'SOUND ON', muted ? 'grey' : 'blue', 27, toggleSound);
  btn3d(W / 2 - 150, 508, 300, 68, 'ALL HOLES', 'red', 27, toMenu);
  if (!TOUCH) text('Keys: arrows aim  ·  Q/E bend  ·  C chip  ·  Space kick  ·  X full aim  ·  Z undo  ·  R restart  ·  M mute', W / 2, 640, 18, '#fff6dc', 'center', 5);
}
function drawResults() {
  buttons = []; dim(0.35);
  const last = state.hole === HOLES.length - 1 && !state.daily, boss = isBoss(state.hole) && !state.daily;
  plate(60, 56, 500, 620, { r: 28 });
  const head = last ? 'CHAMPION!' : boss ? 'BOSS BEATEN!' : state.daily ? 'DAILY DONE!' : 'GOAL!';
  bigText(head, 310, 122, head.length > 6 ? 52 : 74, 'gold');
  text(state.daily ? `Today's hole: ${state.def.name}` : `Hole ${state.hole + 1}: ${state.def.name}`, 310, 176, 23, '#fff6dc');
  for (let s = 0; s < 3; s++) { const shown = state.modeT > 0.25 + s * 0.28, pop = shown ? 1 + Math.max(0, 0.45 - (state.modeT - 0.25 - s * 0.28)) : 1; star(190 + s * 120, 262 - (s === 1 ? 18 : 0), (s === 1 ? 58 : 46) * pop, shown && state.stars > s); }
  bigText(`${state.kicks} ${state.kicks === 1 ? 'KICK' : 'KICKS'}  ·  PAR ${state.def.par}`, 310, 350, 28, '#fffaf0');
  if (state.reward) { price(310, 402, `+${state.reward}`, 34); } else text('Already collected today', 310, 402, 20, '#b9c6e4');
  const note = state.newUnlock || (state.daily ? `Streak: ${save.daily.streak} ${save.daily.streak === 1 ? 'day' : 'days'}. Come back tomorrow.` : last ? `All ${HOLES.length} holes done  ·  ${totalStars()} stars` : state.stars === 3 ? 'Perfect finish!' : `Finish under ${state.def.par} kicks for 3 stars`);
  text(note, 310, 444, 20, state.newUnlock ? '#9ff58a' : '#b9c6e4');
  let y = 472;
  if (enz.reward && state.reward && !state.doubled) { btn3d(100, y, 420, 54, 'WATCH AD: DOUBLE COINS', 'blue', 23, () => watchAd('double')); y += 68; }
  btn3d(100, y, 420, 66, state.daily || last ? 'ALL HOLES' : 'NEXT HOLE', 'green', 34, nextHole);
  btn3d(100, y + 78, 200, 50, 'REPLAY', 'gold', 23, retryHole);
  btn3d(320, y + 78, 200, 50, 'MENU', 'grey', 23, toMenu);
  coinBar(W - 240, 28, 200);
}
function drawFail() {
  buttons = []; dim(0.55);
  const i = state.hole, canSkip = !state.daily && i < HOLES.length - 1 && i === save.unlocked - 1 && (save.fails[i] || 0) >= tune.failsToSkip;
  const rows = [];
  if (!state.usedExtra && enz.reward) rows.push([`WATCH AD: +${tune.rewardShots} KICKS`, 'blue', () => watchAd('kicks')]);
  rows.push(['TRY AGAIN', 'green', retryHole]);
  const extra = [];
  if (!state.daily) {
    extra.push(['+1 KICK', 'kick', () => { if (save.helpers.kick > 0) save.helpers.kick--; else if (!spend(HELPERS[2].cost)) return; persist(); state.maxKicks++; state.mode = 'aim'; state.modeT = 0; state.ball.rest = 1; state.ball.vx = 0; state.ball.vz = 0; scene = 'play'; sfx('unlock'); }]);
    if (state.undo) extra.push(['UNDO KICK', 'undo', () => useHelper('undo')]);
  }
  if (canSkip) rows.push(['SKIP THIS HOLE', 'red', () => { if (enz.reward) watchAd('skip'); else if (spend(SKIP_COST)) skipHole(); }, enz.reward ? 'ad' : SKIP_COST]);
  rows.push(['ALL HOLES', 'grey', toMenu]);
  const h = 190 + rows.length * 78 + (extra.length ? 78 : 0);
  const top = Math.max(60, (H - h) / 2);
  plate(W / 2 - 260, top, 520, h, { r: 28 });
  bigText('NO GOAL', W / 2, top + 66, 62, '#ff9a7a');
  wrapText(state.def.tip, W / 2, top + 126, 460, 19, '#c8d3ee', 24);
  let y = top + 170;
  rows.forEach(([label, kind, fn, cost], n) => {
    btn3d(W / 2 - 200, y, 400, 64, cost && cost !== 'ad' ? '' : label, kind, 28, fn);
    if (cost === 'ad') adTag(W / 2 + 168, y + 6); else if (cost) { bigText(label, W / 2 - 50, y + 34, 24, '#fffaf0'); price(W / 2 + 130, y + 33, cost, 24); }
    y += 78;
    if (extra.length && label === 'TRY AGAIN') {
      const ew = extra.length === 2 ? 192 : 400;
      extra.forEach(([lab, id, efn], k) => { const x = W / 2 - 200 + k * 208, hp = HELPERS.find(q => q.id === id); btn3d(x, y, ew, 62, '', 'gold', 20, efn); helperIcon(id, x + 30, y + 31, 28); bigText(lab, x + ew / 2 + 14, y + 22, 21, '#fffaf0'); if (save.helpers[id] > 0) text(`you have ${save.helpers[id]}`, x + ew / 2 + 14, y + 45, 15, '#3a2600'); else price(x + ew / 2 + 14, y + 45, hp.cost, 16); });
      y += 78;
    }
  });
  coinBar(W - 240, 28, 200);
}

// ---- Scenes and loop ----------------------------------------------------------------------------
const scenes = {
  title: {
    update(dt) { state.t += dt; updateBits(dt); takeTaps(); if (scene === 'title' && (pressed('Enter') || pressed('Space'))) startHole(Math.min(save.unlocked, HOLES.length) - 1); },
    draw() { render3d(); drawTitle(); },
  },
  shop: { update(dt) { state.t += dt; takeTaps(); if (scene === 'shop' && pressed('Escape')) scene = 'title'; }, draw() { render3d(); drawShop(); } },
  play: { update: updatePlay, draw() { render3d(); drawRunHud(); } },
  pause: { update() { takeTaps(); if (scene === 'pause' && (pressed('KeyP') || pressed('Escape'))) scene = 'play'; }, draw() { render3d(); drawPause(); } },
  results: {
    update(dt) { state.t += dt; state.modeT += dt; updateBits(dt); state.excite = Math.max(0.25, state.excite - dt * 0.2); takeTaps(); if (scene === 'results' && (pressed('Enter') || pressed('Space'))) nextHole(); if (scene === 'results' && pressed('KeyR')) retryHole(); },
    draw() { render3d(); drawResults(); },
  },
  fail: {
    update(dt) { state.t += dt; updateBits(dt); takeTaps(); if (scene === 'fail' && (pressed('Enter') || pressed('KeyR'))) retryHole(); },
    draw() { render3d(); drawFail(); },
  },
};
let musicScene = null;
function step() {
  if (scene !== musicScene) { musicScene = scene; updateMusic(); if (scene === 'play' || scene === 'fail' || scene === 'results' || scene === 'title') enzPost('rewardCheck'); }
  if (pressed('KeyM')) toggleSound();
  scenes[scene].update(STEP);
  hit.clear();
}
let last, acc = 0;
function drawFrame() { scenes[scene].draw(); canvas.style.cursor = scene === 'play' ? (drag ? 'grabbing' : 'grab') : 'default'; }
function tick() {
  const now = clock.now(); acc += Math.min(0.1, now - last); last = now;
  let n = 0; while (acc >= STEP && n++ < 6) { step(); acc -= STEP; }
  drawFrame();
}
function frame() { tick(); requestAnimationFrame(frame); }
function timer() { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }

window.game = {
  get scene() { return scene; }, get state() { return state; }, get events() { return events; }, get save() { return save; },
  press(code) { hit.add(code); }, hold(code, on) { on ? down.add(code) : down.delete(code); },
  step(n = 1, draw = true) { for (let i = 0; i < n; i++) step(); if (draw) drawFrame(); },
};
function boot() {
  toMenu();
  if (params.get('hole')) startHole(clamp(Number(params.get('hole')) - 1, 0, HOLES.length - 1));
  last = clock.now();
  if (params.get('manual') === '1') drawFrame();
  else { requestAnimationFrame(frame); setInterval(timer, 50); }
}
// the boards are printed with the game's font, so wait for it before building the first hole
(document.fonts ? document.fonts.load('600 52px Fredoka').catch(() => {}) : Promise.resolve()).then(boot);
