// PROTOTYPE - NOT FOR PRODUCTION
// Question: is carrying ingredients, baking and serving while the pizzeria grows fun enough to keep unlocking?
// Date: 2026-11-26
// HUD, bubbles over the shop, panels, the guide, the website's ads, and the loop. Uses game.js globals.
'use strict';
let screen = 'title'; // title | play | upgrades | away | complete | pause
let deskDismissed = false, away = 0, awayDoubled = false, toast = null, bigPop = null;
const moneyPops = [];
let moneyShown = 0, moneyPulse = 0;

// ---- Website (the game runs in its iframe): the only ads are rewards the player chooses ------------
const HOST = window.parent !== window;
const enz = { reward: false, pending: null, adPaused: false };
function enzPost(type, extra) { if (HOST) window.parent.postMessage({ source: 'enz', type, ...extra }, '*'); }
function watchAd(kind) { if (!enz.reward) return; enz.pending = kind; enzPost('rewardShow'); }
function giveReward(kind) {
  if (kind === 'speed') { S.boost.speed = P.boostSeconds; say('Roller skates on!'); sfx('boost'); }
  else if (kind === 'money') { S.boost.money = P.boostSeconds; say('Double cash!'); sfx('boost'); }
  else if (kind === 'drop') { const amount = SIM.priceOf(S, 'pizza') * P.cashDrop; S.money += amount; S.earned += amount; cashPop(amount, S.player); sfx('delivered'); }
  else if (kind === 'finish') { const u = SIM.nextUnlocks(S).find(x => x.id === S.paying || x.id === adPad()?.id); if (u) { const need = SIM.costOf(S, u) - (S.paid[u.id] || 0); S.money += need; S.earned += need; cashPop(need, S.player); sfx('delivered'); } }
  else if (kind === 'away' && !awayDoubled) { awayDoubled = true; away *= 2; sfx('upgrade'); }
  persist();
}
addEventListener('message', e => {
  if (!HOST || e.source !== window.parent || !e.data || e.data.source !== 'enz') return;
  const t = e.data.type;
  if (t === 'pause' && !enz.adPaused) { enz.adPaused = true; adMuted = true; if (audio) audio.out.gain.value = 0; updateMusic(); }
  else if (t === 'resume' && enz.adPaused) { enz.adPaused = false; adMuted = false; setMuted(muted); }
  else if (t === 'rewardReady') enz.reward = !!e.data.ready;
  else if (t === 'rewardDone') { const k = enz.pending; enz.pending = null; enz.reward = false; if (e.data.ok && k) giveReward(k); setTimeout(() => enzPost('rewardCheck'), 1500); }
});
setInterval(() => { if (!enz.reward && !enz.pending) enzPost('rewardCheck'); }, 20000);
setTimeout(() => enzPost('rewardCheck'), 1000);

// the unlock square the chef stands on, when half of what it still needs is saved
function adPad() { const p = S.player; for (const u of SIM.nextUnlocks(S)) { const at = SIM.padOf(S, u.id), left = SIM.costOf(S, u) - (S.paid[u.id] || 0); if (Math.abs(p.x - at.x) < 1.25 && Math.abs(p.z - at.z) < 1.05 && S.money < left && (S.paid[u.id] || 0) + S.money >= SIM.costOf(S, u) * P.adFinishShare) return u; } return null; }
function say(text, time = 2.2) { toast = { text, t: time, max: time }; }
function cashPop(amount, at) { moneyPops.push({ text: '+' + fmt(amount), x: at.x, z: at.z, t: 1.1 }); }

// ---- Turning the rules' events into things you see and hear --------------------------------------
const posOf = id => { const st = S.stations[id]; return st ? { x: st.x, z: st.z } : { x: 0, z: 0 }; };
function handleEvents() {
  for (const e of S.events) {
    if (e.type === 'pick') {
      const mine = e.who === S.player, from = S.stations[e.from];
      let at = V(from.x, 0.9, from.z);
      if (from.kind === 'machine') at = V(from.x + from.w / 2 - 0.15, 0.4 + from.ready * 0.18, from.z + from.d / 2);
      else if (views.get(e.from)?.plants[e.plot]) { views.get(e.from).plants[e.plot].getWorldPosition(at); at.y = 0.9; burst(at.x, at.y, at.z, 4, e.item === 'tomato' ? [0x69db7c, 0xff8787] : [0xffe066, 0xd9a520], 2, 2, 0.6, 0.4); }
      fly(itemClone(e.item), at, () => handOf(e.who), 0.18, 0.9);
      if (mine) sfx('pick', { rate: 0.92 + Math.min(14, S.player.carry.length) * 0.025 });
    } else if (e.type === 'drop') {
      const st = S.stations[e.to]; if (!st) continue;
      const to = st.kind === 'machine' ? V(st.x - st.w / 2, 0.5, st.z + st.d / 2) : st.kind === 'counter' ? V(st.x - 1.7 + SIM.PIZZAS.indexOf(e.item) * 1.7, 1.6, st.z) : V(st.x + 2.4, 0.8, st.z - 1.2);
      fly(itemClone(e.item), handOf(e.who), to, 0.18, 0.9);
      if (e.who === S.player) sfx('drop');
    } else if (e.type === 'made') { const st = posOf(e.at); burst(st.x + 1.2, 1.4, st.z + 1, 8, [0xffd43b, 0xffffff, 0xff922b], 2.4, 2.5, 0.6, 0.5); if (Math.hypot(st.x - S.player.x, st.z - S.player.z) < 9) sfx('made'); }
    else if (e.type === 'sale') { sfx('serve'); const r = S.stations.register; cashPop(e.amount, { x: r.x + 2.7, z: r.z }); for (let i = 0; i < 4; i++) { const b = MOD.bill(); setTimeout(() => fly(b, V(r.x, 1.7, r.z), V(r.x + 2.75, 0.8, r.z - 0.2), 0.28, 1.1), i * 55); } }
    else if (e.type === 'cash') { sfx('cash'); sfx('coin', { delay: 0.08 }); cashPop(e.amount, e.at); moneyPulse = 1; const n = clamp(Math.round(e.amount / (8 * SIM.SHOPS[S.shop].mult)), 5, 16); for (let i = 0; i < n; i++) setTimeout(() => fly(MOD.bill(), V(e.at.x + (vr() - 0.5), 0.6, e.at.z + (vr() - 0.5)), () => V(S.player.x, 1.5, S.player.z), 0.26, 1.8), i * 32); }
    else if (e.type === 'unlock') { sfx('unlock'); burst(e.at.x, 1.2, e.at.z, 60, [0xffd43b, 0x69db7c, 0x4dabf7, 0xff6b6b, 0xffffff], 8, 6, 1, 1.4); bigPop = { text: e.label, sub: 'NEW', t: 1.9, max: 1.9 }; persist(); }
    else if (e.type === 'upgrade') sfx('upgrade');
    else if (e.type === 'order') { sfx('order'); say(`Delivery order: ${S.order.count} x ${SIM.NAMES[S.order.item]}`, 3.2); }
    else if (e.type === 'delivered') { sfx('delivered'); say('Order sent out! Collect your pay.'); }
    else if (e.type === 'clean') { sfx('clean'); burst(e.at.x, 1.3, e.at.z, 12, [0xffffff, 0x8ce9ff], 3, 2.5, 0.7, 0.6); }
    else if (e.type === 'complete') { setTimeout(() => { screen = 'complete'; sfx('win'); stick = null; enzPost('rewardCheck'); }, 2200); }
  }
  if (S.paying) { sfx('pay', { rate: 0.9 + (S.paid[S.paying] || 0) / SIM.costOf(S, SIM.UNLOCKS.find(u => u.id === S.paying)) * 0.7 }); const u = SIM.padOf(S, S.paying); if (vr() < 0.35) fly(MOD.bill(), V(S.player.x, 1.6, S.player.z), V(u.x, 0.3, u.z), 0.25, 1.1); }
}

// ---- The guide: the single most useful thing to do next ------------------------------------------
function guide() {
  return nextJob() || savingFor();
}
function savingFor() {
  const next = SIM.nextUnlocks(S)[0]; if (!next) return null;
  return { text: `Keep serving: ${fmt(SIM.costOf(S, next) - (S.paid[next.id] || 0) - S.money)} more for ${next.label}`, at: null };
}
function nextJob() {
  const st = S.stations, p = S.player, z = id => SIM.zones(st[id]), has = i => p.carry.includes(i), staff = r => S.staff.some(w => w.role === r);
  const cap = SIM.capacity(S, P);
  const next = SIM.nextUnlocks(S)[0];
  if (next && S.money >= SIM.costOf(S, next) - (S.paid[next.id] || 0)) return { text: `Stand on the green square: ${next.label}`, at: SIM.padOf(S, next.id) };
  if (S.cash.register >= SIM.priceOf(S, 'pizza') * 2 || (S.cash.register > 0 && S.money < SIM.priceOf(S, 'pizza'))) return { text: 'Walk over your cash to collect it', at: z('register').cash };
  if (st.delivery && S.cash.delivery > 0) return { text: 'Collect your delivery pay', at: z('delivery').cash };
  const head = S.queue[0];
  if (!staff('cashier') && head && !head.moving && st.counter.stock[head.want.item] >= head.want.count) return { text: 'Stand behind the register to serve', at: z('register').serve };
  const dirty = Object.values(st).find(s => s.kind === 'table' && s.state === 'dirty');
  if (dirty && !staff('waiter')) return { text: 'Clean the table and take your tip', at: dirty };
  if (SIM.PIZZAS.some(has)) { if (st.delivery && S.order && has(S.order.item)) return { text: 'Load the delivery order', at: z('delivery').in }; return { text: 'Put your pizzas on the counter', at: z('counter').in }; }
  if (has('dough')) { const o = ['oven', 'oven2', 'oven3'].find(id => st[id] && SIM.room(S, st[id], 'dough', P) > 0); if (o) return { text: 'Put the dough in an oven', at: z(o).in }; }
  for (const [item, id] of [['tomato', 'oven'], ['cheese', 'oven2'], ['mushroom', 'oven3'], ['milk', 'press'], ['wheat', 'mixer'], ['wheat', 'cows']]) if (has(item) && st[id] && SIM.room(S, st[id], item, P) > 0) return { text: `Take the ${SIM.NAMES[item].toLowerCase()} to the ${id === 'cows' ? 'cow pen' : id === 'mixer' ? 'dough mixer' : id === 'press' ? 'cheese press' : 'oven'}`, at: z(id).in };
  if (p.carry.length >= cap) return null;
  for (const id of ['oven', 'oven2', 'oven3']) if (st[id] && st[id].ready >= (staff('baker') ? 6 : 2) && SIM.demand(S, st[id].out, P) > 0) return { text: 'Your pizza is ready: pick it up', at: z(id).out };
  const o = st.oven;
  if (staff('farmer')) return null;
  if (o.have.dough < 2) { if (st.mixer.ready > 0) return { text: 'Pick up the dough', at: z('mixer').out }; if (st.mixer.have.wheat < 2) return { text: 'Walk into the wheat field to pick wheat', at: st.wheat }; }
  if (o.have.tomato < 2) return { text: 'Pick some tomatoes', at: st.tomato };
  if (st.oven2 && st.oven2.have.cheese < 2) { if (st.press.ready > 0) return { text: 'Pick up the cheese', at: z('press').out }; if (st.press.have.milk < 1 && st.cows.ready > 0) return { text: 'Collect the milk', at: z('cows').out }; if (st.cows.have.wheat < 1) return { text: 'The cows are hungry: bring wheat', at: st.wheat }; }
  if (st.oven3 && st.oven3.have.mushroom < 2) return { text: 'Pick some mushrooms', at: st.mushroom };
  return null;
}

// ---- Drawing kit ---------------------------------------------------------------------------------
const INK = '#2a1a12';
const BTN = { green: ['#8ce99a', '#37b24d', '#1f7a32'], red: ['#ff8787', '#e03131', '#9a1b1b'], blue: ['#74c0fc', '#1c7ed6', '#125a9c'], gold: ['#ffe066', '#fab005', '#c07f00'], grey: ['#ced4da', '#868e96', '#555b63'], purple: ['#d0bfff', '#7950f2', '#4c2fb5'] };
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function vgrad(y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
function text(s, x, y, size, color, align = 'center', outline = 0) { ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = outline; ctx.strokeStyle = 'rgba(42,26,18,0.85)'; ctx.strokeText(s, x, y); } ctx.fillStyle = color; ctx.fillText(s, x, y); }
function bigText(s, x, y, size, fill = '#fffaf0', align = 'center') {
  ctx.font = `600 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.fontKerning = 'none'; ctx.letterSpacing = Math.round(size * 0.04) + 'px';
  ctx.lineWidth = Math.max(3, size * 0.17); ctx.strokeStyle = INK; ctx.strokeText(s, x, y + Math.max(2, size * 0.08)); ctx.strokeText(s, x, y);
  ctx.fillStyle = fill === 'gold' ? vgrad(y - size * 0.45, y + size * 0.45, ['#fff3bf', '#ffd43b', '#f59f00']) : fill; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; ctx.fontKerning = 'auto';
}
function card(x, y, w, h, r = 20, fill = '#fff8ec', rim = '#e8590c') { rr(x, y + 6, w, h, r); ctx.fillStyle = 'rgba(40,20,5,0.28)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = rim; ctx.stroke(); }
function btn(x, y, w, h, label, kind = 'green', size = 28, fn = null) {
  const c = BTN[kind], r = Math.min(20, h / 2.6);
  rr(x, y + 6, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = INK; ctx.fill();
  rr(x + 3, y + 3, w - 6, h - 6, r - 2); ctx.fillStyle = vgrad(y + 3, y + h - 3, c); ctx.fill();
  rr(x + 9, y + 8, w - 18, (h - 16) * 0.4, r - 7); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fill();
  if (label) bigText(label, x + w / 2, y + h / 2 + 2, size); if (fn) button(x, y, w, h, () => { sfx('click'); fn(); });
}
function billIcon(x, y, s) { rr(x - s, y - s * 0.62, s * 2, s * 1.24, s * 0.22); ctx.fillStyle = '#37b24d'; ctx.fill(); ctx.lineWidth = Math.max(2, s * 0.14); ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, s * 0.36, 0, 7); ctx.fillStyle = '#d3f9d8'; ctx.fill(); }
function itemIcon(type, x, y, s) { const i = icons[type]; if (i && i.complete) ctx.drawImage(i, x - s / 2, y - s / 2, s, s); }
const adTag = (x, y) => { rr(x - 19, y - 12, 38, 24, 7); ctx.fillStyle = '#e03131'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke(); text('AD', x, y + 1, 15, '#fff'); };
const dim = a => { ctx.fillStyle = `rgba(35,18,8,${a})`; ctx.fillRect(0, 0, W, H); };

// ---- Bubbles over the shop -----------------------------------------------------------------------
function bubble(x, y, w, h, tail = true) {
  rr(x - w / 2, y - h, w, h, 14); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(42,26,18,0.6)'; ctx.stroke();
  if (tail) { ctx.beginPath(); ctx.moveTo(x - 9, y - 1); ctx.lineTo(x, y + 11); ctx.lineTo(x + 9, y - 1); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill(); }
}
function drawWorldLabels() {
  // only the two customers at the front say what they want; the second leans aside so the bubbles never stack up
  S.queue.slice(0, 2).forEach((c, i) => { if (c.moving && i > 0) return; const s = toScreen(c.x, 2.75, c.z); if (!s.front) return; const big = i === 0, x = s.x - (i ? 86 : 0), y = s.y + (i ? 8 : 0); bubble(x, y, big ? 92 : 74, big ? 46 : 38, !i); itemIcon(c.want.item, x - (big ? 20 : 17), y - (big ? 23 : 19), big ? 46 : 36); text(`x${c.want.count}`, x + (big ? 22 : 18), y - (big ? 22 : 18), big ? 23 : 19, '#2a1a12'); });
  for (const st of Object.values(S.stations)) {
    if (st.kind === 'machine') {
      const near = Math.hypot(st.x - S.player.x, st.z - S.player.z) < 9.5; if (!near) continue;
      const needs = Object.keys(st.need), s = toScreen(st.x - st.w * 0.12, 3.35, st.z), w = needs.length * 66 + 12;
      bubble(s.x, s.y, w, 40, false);
      needs.forEach((n, k) => { const x = s.x - w / 2 + 28 + k * 66; itemIcon(n, x, s.y - 20, 36); text(String(st.have[n]), x + 27, s.y - 19, 19, st.have[n] ? '#2f9e44' : '#e03131'); });
      if (st.work > 0) { const q = toScreen(st.x + st.w * 0.3, 2.9, st.z + 0.8); ctx.beginPath(); ctx.arc(q.x, q.y, 18, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill(); ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.arc(q.x, q.y, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - st.work / st.time)); ctx.closePath(); ctx.fillStyle = '#69db7c'; ctx.fill(); itemIcon(st.out, q.x, q.y, 28); }
    }
    if (st.kind === 'table' && st.state === 'dirty') { const s = toScreen(st.x, 2.6, st.z); bubble(s.x, s.y, 80, 38); billIcon(s.x - 18, s.y - 19, 12); text('TIP', s.x + 17, s.y - 18, 18, '#2f9e44'); }
    if (st.kind === 'delivery' && S.order) { const s = toScreen(st.x + 1.2, 4.4, st.z); bubble(s.x, s.y, 150, 62); itemIcon(S.order.item, s.x - 44, s.y - 33, 48); text(`${S.order.got}/${S.order.count}`, s.x + 14, s.y - 41, 24, '#2a1a12'); billIcon(s.x - 4, s.y - 15, 10); text(fmt(S.order.pay), s.x + 12, s.y - 14, 18, '#2f9e44', 'left'); }
    if (st.kind === 'register' && !S.serving && S.queue[0] && !S.queue[0].moving && !S.staff.some(w => w.role === 'cashier')) { const z = SIM.zones(st).serve, s = toScreen(z.x, 0.1, z.z); ctx.beginPath(); ctx.ellipse(s.x, s.y, 38, 22, 0, 0, 7); ctx.setLineDash([9, 7]); ctx.lineWidth = 4; ctx.strokeStyle = '#ffffff'; ctx.stroke(); ctx.setLineDash([]); text('SERVE', s.x, s.y, 17, '#fff', 'center', 4); }
  }
  const p = S.player;
  if (p.carry.length >= SIM.capacity(S, P)) { const s = toScreen(p.x, 2.9 + p.carry.length * 0.2, p.z); bigText('MAX', s.x, s.y, 26, '#ffe066'); }
  for (const m of moneyPops) { const s = toScreen(m.x, 2 + (1.1 - m.t) * 2, m.z); ctx.globalAlpha = clamp(m.t * 2, 0, 1); billIcon(s.x - 34, s.y, 14); bigText(m.text, s.x - 14, s.y, 28, '#b2f2bb', 'left'); ctx.globalAlpha = 1; }
}

// ---- HUD -----------------------------------------------------------------------------------------
function moneyBar() {
  const s = 1 + moneyPulse * 0.07;
  ctx.save(); ctx.translate(126, 48); ctx.scale(s, s); card(-108, -28, 216, 56, 28, '#fff8ec', '#2f9e44'); billIcon(-76, 0, 22); bigText(fmt(moneyShown), 14, 2, 34, '#fffaf0'); ctx.restore();
}
function drawHud() {
  buttons = [];
  drawWorldLabels();
  moneyBar();
  const done = S.built.length, total = SIM.UNLOCKS.length;
  card(250, 22, 250, 52, 18);
  text(SIM.SHOPS[S.shop].name, 266, 40, 19, '#2a1a12', 'left');
  rr(266, 54, 180, 11, 6); ctx.fillStyle = '#e9dcc4'; ctx.fill(); rr(266, 54, Math.max(11, 180 * done / total), 11, 6); ctx.fillStyle = '#40c057'; ctx.fill();
  text(`${done}/${total}`, 486, 59, 15, '#7a5a3a', 'right');
  btn(W - 84, 20, 64, 58, '', muted ? 'grey' : 'blue', 20, () => setMuted(!muted));
  speaker(W - 52, 49, muted);
  btn(W - 158, 20, 64, 58, '', 'gold', 20, () => { screen = 'pause'; stick = null; });
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(W - 137, 35, 8, 28); ctx.fillRect(W - 123, 35, 8, 28);
  if (S.stations.desk) btn(W - 328, 20, 156, 58, 'UPGRADES', 'purple', 21, () => { screen = 'upgrades'; stick = null; });
  // boosts, offered only when the website has a reward ad ready
  const offers = [['speed', 'SKATES', S.boost.speed], ['money', '2x CASH', S.boost.money], ['drop', 'CASH DROP', 0]];
  let y = 104;
  for (const [kind, label, left] of offers) {
    if (left > 0) { card(W - 164, y, 144, 54, 16, '#fff3bf', '#f59f00'); text(label, W - 92, y + 18, 18, '#2a1a12'); text(`${Math.ceil(left)}s`, W - 92, y + 39, 18, '#d9480f'); y += 68; }
    else if (enz.reward) { btn(W - 164, y, 144, 54, label, 'blue', 18, () => watchAd(kind)); adTag(W - 30, y + 2); y += 68; }
  }
  const pad = screen === 'play' && enz.reward ? adPad() : null;
  if (pad) { btn(W / 2 - 200, H - 150, 400, 64, '', 'green', 22, () => watchAd('finish')); adTag(W / 2 + 180, H - 148); bigText(`AD: BUILD ${pad.label.toUpperCase()} NOW`, W / 2, H - 116, 22); }
  const g = screen === 'play' ? guide() : null;
  arrow.visible = !!(g && g.at) && screen === 'play';
  if (g) {
    ctx.font = `600 22px ${FONT}`; const w = ctx.measureText(g.text).width + 52;
    card(W / 2 - w / 2, H - 70, w, 46, 23); text(g.text, W / 2, H - 46, 22, '#2a1a12');
  }
  if (g && g.at) {
    arrow.position.set(g.at.x, 3.1 + Math.sin(clock.now() * 6) * 0.25, g.at.z); arrow.rotation.y = clock.now() * 2;
    const s = toScreen(g.at.x, 1.5, g.at.z);
    if (s.x < 30 || s.x > W - 30 || s.y < 100 || s.y > H - 90) { const cx = W / 2, cy = H / 2, a = Math.atan2(s.y - cy, s.x - cx), ex = clamp(cx + Math.cos(a) * 520, 60, W - 60), ey = clamp(cy + Math.sin(a) * 250, 120, H - 120); ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(-6, -22); ctx.lineTo(-6, -9); ctx.lineTo(-28, -9); ctx.lineTo(-28, 9); ctx.lineTo(-6, 9); ctx.lineTo(-6, 22); ctx.closePath(); ctx.fillStyle = '#ffd43b'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); ctx.restore(); }
  }
  if (stick) { ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 74, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.stroke(); const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy) || 1, k = Math.min(d, 62) / d; ctx.beginPath(); ctx.arc(stick.ox + dx * k, stick.oy + dy * k, 32, 0, 7); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill(); ctx.stroke(); }
  if (toast) { ctx.globalAlpha = clamp(Math.min(toast.t, toast.max - toast.t) * 5, 0, 1); ctx.font = `600 25px ${FONT}`; const w = ctx.measureText(toast.text).width + 56; card(W / 2 - w / 2, 96, w, 52, 26, '#fff3bf', '#f59f00'); text(toast.text, W / 2, 123, 25, '#2a1a12'); ctx.globalAlpha = 1; }
  if (bigPop) { const k = clamp((bigPop.max - bigPop.t) * 6, 0, 1); ctx.globalAlpha = clamp(bigPop.t * 3, 0, 1); ctx.save(); ctx.translate(W / 2, 220); ctx.scale(0.6 + 0.4 * k, 0.6 + 0.4 * k); bigText(bigPop.sub, 0, -46, 30, '#b2f2bb'); bigText(bigPop.text.toUpperCase(), 0, 8, 60, 'gold'); ctx.restore(); ctx.globalAlpha = 1; }
}
function speaker(x, y, off) { ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#fffaf0'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 15, y - 6); ctx.lineTo(x - 7, y - 6); ctx.lineTo(x + 3, y - 14); ctx.lineTo(x + 3, y + 14); ctx.lineTo(x - 7, y + 6); ctx.lineTo(x - 15, y + 6); ctx.closePath(); ctx.fill(); if (off) { ctx.beginPath(); ctx.moveTo(x + 8, y - 7); ctx.lineTo(x + 18, y + 7); ctx.moveTo(x + 18, y - 7); ctx.lineTo(x + 8, y + 7); ctx.stroke(); } else for (const r of [9, 16]) { ctx.beginPath(); ctx.arc(x + 4, y, r, -0.9, 0.9); ctx.stroke(); } }

function drawTitle() {
  buttons = [];
  const g = ctx.createLinearGradient(0, 0, 700, 0); g.addColorStop(0, 'rgba(45,20,8,0.82)'); g.addColorStop(0.7, 'rgba(45,20,8,0.45)'); g.addColorStop(1, 'rgba(45,20,8,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 760, H);
  bigText('SLICE', 330, 168, 128, '#fffaf0'); bigText('STREET', 330, 288, 128, 'gold');
  text('Grow it, bake it, serve it.', 330, 376, 30, '#fff3e0', 'center', 6);
  const started = S.served > 0 || S.built.length > 0;
  btn(150, 430, 360, 92, started ? 'KEEP COOKING' : 'OPEN UP!', 'green', 38, play);
  if (started) text(`${SIM.SHOPS[S.shop].name}  ·  ${S.built.length}/${SIM.UNLOCKS.length} built  ·  ${fmt(S.money)} cash`, 330, 556, 22, '#fff3e0', 'center', 5);
  text(TOUCH ? 'Drag anywhere to walk.' : 'Walk with WASD, the arrow keys, or by dragging.', 330, 620, 20, '#fff3e0', 'center', 5);
  text('Picking up and serving happen by themselves.', 330, 648, 20, '#fff3e0', 'center', 5);
  text('Your pizzeria is saved in this browser. No login.', 330, 680, 17, '#ffd8a8', 'center', 4);
}
function play() { screen = 'play'; if (away === 0 && !play.checked) { play.checked = true; away = offlineEarnings(); if (away > 0) { screen = 'away'; enzPost('rewardCheck'); } } updateMusic(); enzPost('rewardCheck'); }
function drawAway() {
  drawHud(); buttons = []; dim(0.55);
  card(W / 2 - 270, 150, 540, enz.reward && !awayDoubled ? 420 : 370, 30);
  bigText('WELCOME BACK', W / 2, 220, 50, 'gold');
  text('Your cashier kept the shop open.', W / 2, 282, 24, '#5a3a22');
  billIcon(W / 2 - 92, 356, 34); bigText(fmt(away), W / 2 - 40, 358, 62, '#b2f2bb', 'left');
  let y = 420;
  if (enz.reward && !awayDoubled) { btn(W / 2 - 170, y, 340, 60, 'WATCH AD: DOUBLE', 'blue', 24, () => watchAd('away')); y += 74; }
  btn(W / 2 - 170, y, 340, 66, 'COLLECT', 'green', 32, () => { S.money += away; S.earned += away; sfx('cash'); moneyPulse = 1; away = 0; screen = 'play'; persist(); });
}
function drawUpgrades() {
  drawHud(); buttons = []; dim(0.55); arrow.visible = false;
  card(W / 2 - 520, 92, 1040, 540, 30);
  bigText('UPGRADE DESK', W / 2, 152, 46, 'gold');
  btn(W / 2 + 432, 112, 66, 58, '✕', 'red', 30, closeDesk);
  SIM.UPGRADES.forEach((u, i) => {
    const x = W / 2 - 490 + i * 198, y = 205, w = 186, lvl = S.upg[u.id], max = lvl >= u.max, cost = SIM.upgradeCost(S, u), can = !max && S.money >= cost;
    card(x, y, w, 390, 20, '#ffffff', can ? '#37b24d' : '#d9c7a8');
    upgradeIcon(u.id, x + w / 2, y + 80);
    text(u.name, x + w / 2, y + 168, 22, '#2a1a12');
    const words = u.text.split(' '); let line = '', yy = y + 204; ctx.font = `600 17px ${FONT}`; for (const word of words) { const next = line ? line + ' ' + word : word; if (ctx.measureText(next).width > w - 24 && line) { text(line, x + w / 2, yy, 17, '#7a5a3a'); line = word; yy += 22; ctx.font = `600 17px ${FONT}`; } else line = next; } text(line, x + w / 2, yy, 17, '#7a5a3a');
    for (let k = 0; k < u.max; k++) { rr(x + w / 2 - u.max * 12 + k * 24 + 3, y + 282, 18, 14, 5); ctx.fillStyle = k < lvl ? '#fab005' : '#e9dcc4'; ctx.fill(); }
    if (max) text('MAXED', x + w / 2, y + 344, 24, '#2f9e44');
    else { btn(x + 16, y + 318, w - 32, 54, '', can ? 'green' : 'grey', 22, () => { if (!SIM.buyUpgrade(S, u.id)) sfx('buzz'); else { sfx('upgrade'); persist(); } }); billIcon(x + w / 2 - 34, y + 345, 15); bigText(fmt(cost), x + w / 2 - 12, y + 347, 25, '#fffaf0', 'left'); }
  });
}
function upgradeIcon(id, x, y) {
  ctx.beginPath(); ctx.arc(x, y, 52, 0, 7); ctx.fillStyle = '#ffe8cc'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#e8590c'; ctx.stroke();
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#d9480f'; ctx.strokeStyle = '#d9480f'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const P2 = pts => { ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fill(); };
  if (id === 'speed') { P2([[-8, -22], [10, -22], [10, 2], [28, 10], [28, 22], [-14, 22], [-14, 4], [-8, -2]]); ctx.beginPath(); ctx.moveTo(-28, -8); ctx.lineTo(-16, -8); ctx.moveTo(-32, 6); ctx.lineTo(-20, 6); ctx.stroke(); }
  else if (id === 'carry') for (let i = 0; i < 3; i++) { rr(-24 + i * 2, 12 - i * 17, 44, 13, 5); ctx.fill(); }
  else if (id === 'staff') for (const [a, s] of [[-15, 0.85], [15, 0.85], [0, 1]]) { ctx.beginPath(); ctx.arc(a, -10 * s, 10 * s, 0, 7); ctx.fill(); rr(a - 13 * s, 4, 26 * s, 20 * s, 9); ctx.fill(); }
  else if (id === 'ovens') { P2([[0, -28], [18, -2], [20, 14], [8, 26], [-8, 26], [-20, 14], [-16, -4], [-6, 4]]); ctx.fillStyle = '#ffd43b'; P2([[0, 0], [10, 14], [4, 24], [-6, 22], [-9, 12]]); }
  else { ctx.restore(); itemIcon('cheesy', x, y, 92); return; }
  ctx.restore();
}
function closeDesk() { screen = 'play'; deskDismissed = true; }
function drawPause() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  card(W / 2 - 220, 150, 440, 420, 30);
  bigText('PAUSED', W / 2, 214, 54, 'gold');
  btn(W / 2 - 150, 270, 300, 68, 'KEEP COOKING', 'green', 28, () => { screen = 'play'; });
  btn(W / 2 - 150, 356, 300, 68, muted ? 'SOUND OFF' : 'SOUND ON', muted ? 'grey' : 'blue', 28, () => setMuted(!muted));
  btn(W / 2 - 150, 442, 300, 68, 'MAIN MENU', 'gold', 28, () => { persist(); screen = 'title'; });
  text(`${S.served} orders served  ·  ${fmt(S.earned)} earned`, W / 2, 540, 18, '#7a5a3a');
}
function drawComplete() {
  drawHud(); buttons = []; dim(0.6); arrow.visible = false;
  const last = S.shop >= SIM.SHOPS.length - 1;
  card(W / 2 - 300, 130, 600, 460, 32);
  bigText(last ? 'PIZZA LEGEND!' : 'SHOP COMPLETE!', W / 2, 206, 52, 'gold');
  text(`${SIM.SHOPS[S.shop].name} is the talk of the town.`, W / 2, 268, 24, '#5a3a22');
  for (let i = 0; i < 3; i++) itemIcon(SIM.PIZZAS[i], W / 2 - 130 + i * 130, 350, 118);
  text(`${S.served} orders served  ·  ${fmt(S.earned)} earned`, W / 2, 434, 22, '#7a5a3a');
  if (!last) btn(W / 2 - 220, 470, 440, 76, `OPEN ${SIM.SHOPS[S.shop + 1].name.toUpperCase()}`, 'green', 28, () => { const next = SIM.nextShop(S, P); if (next) { S = next; persist(); buildWorld(); screen = 'play'; updateMusic(); say(`Welcome to ${SIM.SHOPS[S.shop].name}!`, 3); } });
  else btn(W / 2 - 220, 470, 440, 76, 'KEEP COOKING', 'green', 30, () => { screen = 'play'; });
}

// ---- Loop ----------------------------------------------------------------------------------------
function onKey(code) {
  if (code === 'KeyM') setMuted(!muted);
  if (code === 'KeyP' || code === 'Escape') { if (screen === 'play') { screen = 'pause'; stick = null; } else if (screen === 'pause') screen = 'play'; else if (screen === 'upgrades') closeDesk(); }
  if ((code === 'Enter' || code === 'Space') && screen === 'title') play();
}
let lastScreen = '';
function update(dt) {
  while (taps.length) taps.shift().fn();
  if (screen !== lastScreen) { lastScreen = screen; updateMusic(); }
  if (screen === 'play') {
    SIM.step(S, P, dt, readInput()); handleEvents();
    const desk = S.stations.desk;
    if (desk) { const at = SIM.zones(desk).use, on = (S.player.x - at.x) ** 2 + (S.player.z - at.z) ** 2 < at.r * at.r; if (!on) deskDismissed = false; else if (!deskDismissed && Math.hypot(S.player.vx, S.player.vz) < 1) { screen = 'upgrades'; stick = null; } }
    saveT -= dt; if (saveT <= 0) { saveT = 4; persist(); }
  } else if (screen === 'title') { SIM.step(S, P, dt, { x: 0, z: 0 }); if (S.events.some(e => e.type !== 'cash')) S.events.length = 0; }
  if (toast) { toast.t -= dt; if (toast.t <= 0) toast = null; }
  if (bigPop) { bigPop.t -= dt; if (bigPop.t <= 0) bigPop = null; }
  for (let i = moneyPops.length - 1; i >= 0; i--) { moneyPops[i].t -= dt; if (moneyPops[i].t <= 0) moneyPops.splice(i, 1); }
  moneyPulse = Math.max(0, moneyPulse - dt * 4);
  moneyShown = Math.abs(S.money - moneyShown) < 1 ? S.money : lerp(moneyShown, S.money, 1 - Math.exp(-dt * 14));
  syncWorld(dt); updateFx(dt);
}
function draw(dt) {
  updateCamera(dt); renderer.render(world, camera); ctx.clearRect(0, 0, W, H);
  if (screen === 'title') { arrow.visible = false; drawTitle(); }
  else if (screen === 'play') drawHud();
  else if (screen === 'upgrades') drawUpgrades();
  else if (screen === 'away') drawAway();
  else if (screen === 'complete') drawComplete();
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
  get scene() { return screen; }, get state() { return S; },
  hold(code, on) { on ? down.add(code) : down.delete(code); },
  step(n = 1, render = true) { for (let i = 0; i < n; i++) update(STEP); if (render) draw(0.1); },
};
function boot() {
  makeIcons(); buildWorld(); moneyShown = S.money; last = clock.now();
  if (params.get('manual') === '1') draw(0.1);
  else { requestAnimationFrame(frame); setInterval(() => { if (document.visibilityState === 'visible' && clock.now() - last > 0.1) tick(); }, 50); }
}
(document.fonts ? Promise.all([document.fonts.load('600 40px Fredoka')]).catch(() => {}) : Promise.resolve()).then(boot);
