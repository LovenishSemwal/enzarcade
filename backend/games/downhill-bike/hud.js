// PROTOTYPE - NOT FOR PRODUCTION
// Question: is flipping off jumps and landing clean to keep your boost fun enough to want one more run?
// Date: 2026-11-27
// The HUD drawing kit: plates with gold rims, chunky outlined text, bars, icons (reused from the Delivery Drift build).
// ---- HUD drawing kit: steel plates with gold rims, chunky outlined text ---------------------------------
const INK = '#26190c';
const GOLD = ['#fff5b0', '#ffd23a', '#e8a400', '#8a5c00'];
const IRON = ['#7a828c', '#4a5059', '#262a30'];
const SKINS = { dark: ['#3b4048', '#1f2328'], red: ['#a8362c', '#5a1812'], parch: ['#fbf6ea', '#e6dccb'], blue: ['#4f9fd8', '#1f5f9a'], green: ['#5cc070', '#24803a'], ready: ['#6a4520', '#2e1c0c'] };
const BTN = { gold: ['#ffe680', '#ffc21a', '#c88a00'], green: ['#8ff09a', '#33b354', '#1d7432'], red: ['#ff8a6a', '#d8402a', '#8e2014'], blue: ['#8fd0ff', '#3388d8', '#1d4f8e'], grey: ['#b2aca4', '#7e7872', '#55504b'] };
const BARS = { green: ['#c4f77a', '#5cc43a', '#2e7f22'], amber: ['#ffe27a', '#f2a218', '#9a5a08'], red: ['#ff7a6a', '#d8262a', '#7a0e12'], gold: ['#fff2a0', '#ffc21a', '#b07800'], cyan: ['#d0fcff', '#4fd2e6', '#1d7c90'] };
function rr(x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function vgrad(y0, y1, stops) { const g = ctx.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; }
function plate(x, y, w, h, { r = 16, skin = 'dark', rim = 'gold' } = {}) {
  rr(x, y + 5, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  rr(x, y, w, h, r); ctx.fillStyle = vgrad(y, y + h, rim === 'gold' ? GOLD : IRON); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  const b = 5; rr(x + b, y + b, w - 2 * b, h - 2 * b, Math.max(2, r - b)); ctx.fillStyle = vgrad(y + b, y + h - b, SKINS[skin]); ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + r, y + b + 2); ctx.lineTo(x + w - r, y + b + 2); ctx.lineWidth = 2; ctx.strokeStyle = skin === 'parch' ? 'rgba(255,255,255,0.8)' : 'rgba(255,255,255,0.14)'; ctx.stroke();
}
function hazardBand(x, y, w, h) {
  ctx.save(); rr(x, y, w, h, 4); ctx.clip(); ctx.fillStyle = '#ffc21a'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#26190c';
  for (let sx = x - h * 2; sx < x + w + h; sx += h * 1.8) { ctx.beginPath(); ctx.moveTo(sx, y + h); ctx.lineTo(sx + h * 0.9, y + h); ctx.lineTo(sx + h * 1.8, y); ctx.lineTo(sx + h * 0.9, y); ctx.closePath(); ctx.fill(); }
  ctx.restore(); rr(x, y, w, h, 4); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
}
function medallion(x, y, r, inner = SKINS.dark) {
  ctx.beginPath(); ctx.arc(x, y + 4, r, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = vgrad(y - r, y + r, GOLD); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 7); ctx.fillStyle = vgrad(y - r, y + r, inner); ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.stroke();
}
function bigText(s, x, y, size, fill = '#fff6dc', align = 'center') {
  ctx.font = `bold ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  ctx.fontKerning = 'none'; ctx.letterSpacing = Math.round(size * 0.05) + 'px'; // Fredoka kerns I into V: with the thick outline DELIVERY read as DELVERY
  ctx.lineWidth = Math.max(3, size * 0.17); ctx.strokeStyle = INK; ctx.strokeText(s, x, y + Math.max(2, size * 0.08)); ctx.strokeText(s, x, y);
  ctx.fillStyle = fill === 'gold' ? vgrad(y - size * 0.45, y + size * 0.45, ['#fffbe0', '#ffd84a', '#f0a000']) : fill; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; ctx.fontKerning = 'auto';
}
function inkText(s, x, y, size, color = '#3a2a1a', align = 'center') { text(s, x, y, size, color, align, 'bold', 0); }
function btn3d(x, y, w, h, label, kind = 'gold', size = 30, fn = null) {
  const c = BTN[kind], r = Math.min(18, h / 3);
  rr(x, y + 6, w, h, r); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = INK; ctx.fill();
  rr(x + 3, y + 3, w - 6, h - 6, r - 2); ctx.fillStyle = vgrad(y + 3, y + h - 3, c); ctx.fill();
  rr(x + 9, y + 8, w - 18, (h - 16) * 0.42, r - 6); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fill();
  if (label) bigText(label, x + w / 2, y + h / 2 + 2, size, '#fffaf0'); if (fn) button(x, y, w, h, fn);
}
function keyTag(x, y, k) { rr(x - 13, y - 13, 26, 26, 6); ctx.fillStyle = INK; ctx.fill(); rr(x - 11, y - 11, 22, 22, 5); ctx.fillStyle = vgrad(y - 11, y + 11, SKINS.dark); ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#d9a441'; ctx.stroke(); bigText(k, x, y + 1, 15, '#fff3c4'); }
function segBar(x, y, w, h, k, kind = 'green') {
  const C = BARS[kind], r = h / 2.4;
  rr(x - 3, y - 3, w + 6, h + 6, r + 2); ctx.fillStyle = INK; ctx.fill(); rr(x, y, w, h, r); ctx.fillStyle = '#1a1612'; ctx.fill();
  const fw = w * clamp(k, 0, 1);
  if (fw > 0.5) { ctx.save(); rr(x, y, w, h, r); ctx.clip(); ctx.fillStyle = vgrad(y, y + h, C); ctx.fillRect(x, y, fw, h); ctx.fillStyle = 'rgba(0,0,0,0.22)'; for (let sx = x + h; sx < x + fw - 1; sx += h) ctx.fillRect(sx, y, 2, h); ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fillRect(x, y + 1, fw, h * 0.3); ctx.restore(); }
}
function coinBig(x, y, r) {
  ctx.beginPath(); ctx.arc(x, y + 3, r, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = vgrad(y - r, y + r, ['#fff3a0', '#f5c030', '#b8781a']); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0, 7); ctx.lineWidth = r * 0.1; ctx.strokeStyle = '#c4861e'; ctx.stroke(); bigText('C', x, y + 1, r * 1.05, 'gold');
}
function wrap(s, x, y, maxW, size, color, lh, outline = 0) {
  ctx.font = `bold ${size}px ${FONT}`; const words = s.split(' '); let line = '', yy = y;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { text(line, x, yy, size, color, 'center', 'bold', outline); line = w; yy += lh; } else line = t; }
  if (line) text(line, x, yy, size, color, 'center', 'bold', outline);
}
function icon(name, x, y, s, color = '#fff6dc', hole = INK) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 40, s / 40);
  const fill = color === 'gold' ? (() => { const g = ctx.createLinearGradient(0, -20, 0, 20); g.addColorStop(0, '#fff6c0'); g.addColorStop(0.5, '#ffcc33'); g.addColorStop(1, '#d08a00'); return g; })() : color;
  ctx.fillStyle = fill; ctx.strokeStyle = fill; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const Pp = (pts, close = true, doFill = true) => { ctx.beginPath(); pts.forEach(([a, b], i) => i ? ctx.lineTo(a, b) : ctx.moveTo(a, b)); if (close) ctx.closePath(); doFill ? ctx.fill() : ctx.stroke(); };
  const dot = (a, b, r, c = hole) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill(); ctx.fillStyle = fill; };
  switch (name) {
    case 'clock': ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(0, 1, 15, 0, 7); ctx.stroke(); ctx.fillRect(-2, -14, 4, 8); ctx.fillRect(-2.5, -10, 16, 3.5); ctx.fillRect(-4, -19, 8, 4); break;
    case 'parcel': ctx.fillRect(-15, -11, 30, 24); ctx.fillStyle = hole; ctx.fillRect(-3, -11, 6, 24); ctx.fillRect(-15, -1, 30, 3); break;
    case 'tyre': ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill(); dot(0, 0, 9); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill(); for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillStyle = hole; ctx.fillRect(-1.5, -17, 3, 5); ctx.restore(); } break;
    case 'rack': ctx.fillRect(-18, 2, 36, 5); for (const x of [-15, -2, 11]) ctx.fillRect(x, -6, 4, 9); ctx.fillRect(-18, -8, 36, 3.5); ctx.fillRect(-12, 9, 24, 6); break;
    case 'engine': ctx.fillRect(-14, -4, 28, 16); ctx.fillRect(-10, -12, 7, 9); ctx.fillRect(3, -12, 7, 9); ctx.fillRect(-18, 0, 5, 8); ctx.fillRect(13, 0, 5, 8); dot(0, 4, 4); break;
    case 'van': ctx.fillRect(-18, -10, 22, 20); Pp([[6, -3], [18, -3], [20, 4], [20, 10], [6, 10]]); dot(-9, 12, 5.5); dot(11, 12, 5.5); ctx.fillStyle = hole; ctx.fillRect(8, -1, 8, 4); break;
    case 'arrow': Pp([[0, -18], [14, 4], [5, 4], [5, 16], [-5, 16], [-5, 4], [-14, 4]]); break;
    case 'drift': ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(-4, 4, 13, Math.PI * 1.1, Math.PI * 1.95); ctx.stroke(); Pp([[10, -10], [18, 2], [6, 2]]); break;
    case 'bolt': Pp([[4, -18], [-10, 3], [-1, 3], [-5, 18], [10, -4], [1, -4]]); break;
    case 'pin': ctx.beginPath(); ctx.arc(0, -6, 12, Math.PI * 0.85, Math.PI * 2.15); ctx.lineTo(0, 18); ctx.closePath(); ctx.fill(); dot(0, -6, 5); break;
    case 'home': Pp([[-17, 0], [0, -16], [17, 0]]); ctx.fillRect(-12, 0, 24, 15); ctx.fillStyle = hole; ctx.fillRect(-3.5, 5, 7, 10); break;
    case 'star': Pp(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 8 : 18; return [Math.cos(a) * r, Math.sin(a) * r]; })); break;
    case 'gear': for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillRect(-4.5, -19, 9, 10); ctx.restore(); } ctx.beginPath(); ctx.arc(0, 0, 13.5, 0, 7); ctx.fill(); dot(0, 0, 6); break;
    case 'lock': ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -6, 9, Math.PI, 0); ctx.stroke(); ctx.fillRect(-13, -6, 26, 22); dot(0, 4, 3.5); break;
    case 'left': Pp([[8, -16], [-10, 0], [8, 16]]); break;
    case 'right': Pp([[-8, -16], [10, 0], [-8, 16]]); break;
    case 'pedal': ctx.fillRect(-10, -16, 20, 32); ctx.fillStyle = hole; for (let i = 0; i < 4; i++) ctx.fillRect(-7, -11 + i * 7, 14, 2.5); break;
    case 'flip': ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 2, 13, Math.PI * 0.2, Math.PI * 1.75); ctx.stroke(); Pp([[10, -18], [18, -4], [4, -6]]); break;
    case 'susp': ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-8, -17); for (let i = 0; i < 6; i++) ctx.lineTo(i % 2 ? -8 : 8, -12 + i * 6); ctx.lineTo(0, 17); ctx.stroke(); break;
    case 'tank': ctx.fillRect(-14, -8, 28, 22); ctx.fillRect(-6, -17, 12, 9); ctx.fillStyle = hole; Pp([[3, -3], [-5, 5], [0, 5], [-3, 12], [6, 2], [1, 2]]); ctx.fillStyle = fill; break;
    case 'bike': ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(-12, 8, 8, 0, 7); ctx.stroke(); ctx.beginPath(); ctx.arc(13, 8, 8, 0, 7); ctx.stroke(); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-12, 8); ctx.lineTo(-3, -4); ctx.lineTo(8, -4); ctx.lineTo(13, 8); ctx.moveTo(8, -4); ctx.lineTo(6, -11); ctx.lineTo(13, -11); ctx.stroke(); ctx.fillRect(-8, -9, 12, 4); break;
    case 'check': ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-12, 2); ctx.lineTo(-3, 11); ctx.lineTo(13, -9); ctx.stroke(); break;
    case 'sound': Pp([[-14, -6], [-6, -6], [4, -14], [4, 14], [-6, 6], [-14, 6]]); ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(4, 0, 8, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(4, 0, 14, -0.9, 0.9); ctx.stroke(); break;
    case 'mute': Pp([[-14, -6], [-6, -6], [4, -14], [4, 14], [-6, 6], [-14, 6]]); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(9, -8); ctx.lineTo(19, 8); ctx.moveTo(19, -8); ctx.lineTo(9, 8); ctx.stroke(); break;
    case 'brake': ctx.beginPath(); ctx.arc(0, 0, 14, 0, 7); ctx.fill(); ctx.fillStyle = hole; ctx.fillRect(-2, -9, 4, 11); ctx.beginPath(); ctx.arc(0, 7, 2.5, 0, 7); ctx.fill(); break;
  }
  ctx.restore();
}
function goldIcon(name, x, y, s, dimmed = false) { for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 3]]) icon(name, x + dx, y + dy, s, INK, INK); icon(name, x, y, s, dimmed ? '#b9ab90' : 'gold'); }
function dim(a = 0.4) { ctx.fillStyle = `rgba(16,24,36,${a})`; ctx.fillRect(0, 0, W, H); }
function modal(x, y, w, h, title) { plate(x, y, w, h, { r: 22, skin: 'parch' }); hazardBand(x + 14, y + 12, w - 28, 12); if (title) { plate(x + w / 2 - 230, y - 34, 460, 72, { r: 18 }); bigText(title, x + w / 2, y + 2, 38, 'gold'); } }
