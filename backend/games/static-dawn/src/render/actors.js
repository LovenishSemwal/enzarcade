// People and zombies. Each figure is hand-placed pixel by pixel from a small
// palette with hue-shifted shading, outlined in near-black, and cached per
// look / facing / pose / frame. Weapons and swinging arms are drawn live on top.
//
// Identity: the survivor always wears a dark beanie and a red scarf. Zombies
// are recognisable people from the town gone wrong: office workers, medics,
// police, road crews, joggers, people in bathrobes, and bloated tanks.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var ITEMS = DD.Items.ITEMS;

  var CW = 34, CH = 46, FX = 17, FY = 43;     // sprite canvas and feet anchor
  var OUTLINE = '#120d0b';

  // ---------- palette (ramps go highlight, base, shadow; shadows lean purple) ----------
  var SKIN_LIVE = ['#e2b48c', '#c48d68', '#8f5a4a'];
  var SKIN_Z = [['#a6ad8a', '#838c6c', '#5a5a52'], ['#b5ae96', '#918a74', '#615754'], ['#a39a7a', '#7f7658', '#585046'], ['#9fa69b', '#7b827a', '#545462']];
  var SKIN_TANK = ['#c4b9a0', '#a0947c', '#6e6062'];
  var BLOOD = '#6e1414', BLOOD_D = '#430a0e', GORE = '#8a2a20';

  var R = {
    denim: ['#5a6e88', '#43546c', '#2f364c'], slate: ['#6a6c74', '#4e5058', '#363440'], khaki: ['#9a8a64', '#7a6a4a', '#544632'],
    white: ['#d8d2c4', '#b4ad9e', '#7e7484'], navy: ['#3c4a6c', '#2c3854', '#1e2236'], teal: ['#5a9a92', '#407a74', '#2a5258'],
    orange: ['#e88a2a', '#c4661a', '#8a3e1c'], pink: ['#c48a92', '#a06a74', '#6e4658'], red: ['#b84a3a', '#923428', '#5e2026'],
    olive: ['#6e7448', '#535834', '#363a2a'], brown: ['#7a5236', '#5c3c26', '#3c2620'], plaid: ['#8a3a34', '#6a2a28', '#46202a'],
    mustard: ['#b8963c', '#94742a', '#62482a'], grey: ['#8a8a86', '#6a6a68', '#46464e'], black: ['#3c3a3c', '#2a282c', '#1a181e']
  };
  var HAIR = ['#2a1e16', '#4a3220', '#6e5034', '#1a1a1e', '#8a8478', '#5a2a1a', '#b8a06a'];

  // world direction -> screen direction
  function screenAngle(a) {
    var wx = Math.cos(a), wy = Math.sin(a);
    return Math.atan2((wx + wy) * 8, (wx - wy) * 16);
  }
  // 0 front (down), 1 right, 2 back (up), 3 left
  function facing(sa) {
    var c = Math.cos(sa), s = Math.sin(sa);
    if (Math.abs(c) > Math.abs(s) * 1.1) return c > 0 ? 1 : 3;
    return s > 0 ? 0 : 2;
  }

  // ---------- drawing one figure ----------
  function figure(ctx, L, f, frame, pose) {
    function P(x, y, w, h, c) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); }
    var Z = L.zombie, big = L.big;
    var sk = L.skin;

    if (pose === 'down') { lying(P, L); return; }

    var crouch = pose === 'crouch' ? 3 : 0;
    var walking = frame > 0 || pose === 'walk';
    var bob = walking && frame % 2 === 1 ? -1 : 0;
    if (Z && !big) bob = frame === 1 ? -1 : 0;           // shamble: one heavy step
    var legH = 8 - crouch;
    var hip = FY - legH + bob;
    var tw = big ? 7 : (f === 1 ? 3 : 5);                 // half torso width
    var tH = big ? 10 : 9;
    var top = hip - tH;
    var hunch = Z ? 1 : 0;
    var lean = (L.runner && walking) ? 1 : 0;

    // ----- legs -----
    var pantsC = L.legsSkin ? sk : L.bottom;
    if (f === 1) {
      var step = [0, 2, 0, -2][frame];
      if (Z && !L.runner) step = [0, 2, 1, 0][frame];
      var backX = FX - 2 - step + lean, frontX = FX - 1 + step + lean;
      P(backX, hip, 3, legH, pantsC[2]);
      P(backX, FY - 1, 4, 1, L.shoes);
      P(frontX, hip, 3, legH - (step > 0 ? 1 : 0), pantsC[1]);
      P(frontX, hip, 1, legH - (step > 0 ? 1 : 0), pantsC[0]);
      P(frontX, FY - 1 - (step > 0 ? 1 : 0), 4, 1, L.shoes);
      if (L.shorts) { P(backX, hip, 3, 3, L.bottom[2]); P(frontX, hip, 3, 3, L.bottom[1]); }
    } else {
      var lUp = walking && frame === 1 ? 1 : 0, rUp = walking && frame === 3 ? 1 : 0;
      if (Z && !L.runner) rUp = 0;                         // the dragging leg never lifts
      var lx = FX - 4 - (big ? 1 : 0), rx = FX + 1 + (big ? 1 : 0);
      P(lx, hip, 3, legH - lUp, pantsC[1]); P(lx, hip, 1, legH - lUp, pantsC[0]);
      P(rx, hip, 3, legH - rUp, pantsC[1]); P(rx + 2, hip, 1, legH - rUp, pantsC[2]);
      P(lx, FY - 1 - lUp, 3, 1, L.shoes); P(rx, FY - 1 - rUp, 3, 1, L.shoes);
      if (L.shorts) { P(lx, hip, 3, 3, L.bottom[1]); P(rx, hip, 3, 3, L.bottom[1]); }
      if (L.torn && f === 0) P(rx + 1, hip + 3, 1, 2, sk[1]);
    }

    // ----- back arm (side view) and bag -----
    var armA = walking ? [0, 1, 0, -1][frame] : 0;
    if (f === 1 && L.bag) { P(FX - 5 + lean, top + 1, 3, 7, L.bag[1]); P(FX - 5 + lean, top + 6, 3, 2, L.bag[2]); }

    // ----- torso -----
    var tx0 = FX - tw + (f === 1 ? lean : 0);
    var tw2 = tw * 2;
    var tC = L.top;
    P(tx0, top, tw2, tH, tC[1]);
    P(tx0, top, 1, tH, tC[0]);
    P(tx0 + tw2 - (f === 1 ? 1 : 2), top, f === 1 ? 1 : 2, tH, tC[2]);
    P(tx0, hip - 1, tw2, 1, L.robe ? tC[1] : (L.belt || tC[2]));
    if (L.robe) { P(tx0, hip, tw2, legH - 3, tC[1]); P(tx0 + tw2 - 2, hip, 2, legH - 3, tC[2]); P(tx0, hip, 1, legH - 3, tC[0]); }
    if (big) { P(tx0 - 1, top + 4, 1, 4, tC[1]); P(tx0 + tw2, top + 4, 1, 4, tC[2]); P(FX - 3, top + 5, 6, 3, sk[1]); P(FX - 3, top + 7, 6, 1, sk[2]); }
    if (f === 0) {
      if (L.tie) { P(FX - 1, top + 1, 2, 5, L.tie); P(FX - 1, top + 6, 2, 1, BLOOD_D); }
      if (L.vneck) { P(FX - 1, top, 2, 2, sk[1]); }
      if (L.vest) { P(tx0, top + 1, 3, tH - 2, L.vest[1]); P(tx0 + tw2 - 3, top + 1, 3, tH - 2, L.vest[2]); P(tx0, top + 5, tw2, 1, '#d8d4c4'); }
      if (L.badge) P(FX + 2, top + 2, 1, 1, '#e8c860');
      if (L.torn) { P(FX + 1, top + 3, 2, 2, sk[1]); P(FX + 2, top + 4, 1, 1, sk[2]); }
      if (L.wound) { P(FX - 3, top + 4, 2, 2, BLOOD); P(FX - 2, top + 6, 1, 2, BLOOD_D); }
      if (L.stain) { P(FX, top + 1, 2, 3, BLOOD_D); }
    } else if (f === 2) {
      if (L.bag) { P(FX - 3, top + 1, 6, 7, L.bag[1]); P(FX - 3, top + 1, 6, 1, L.bag[0]); P(FX - 3, top + 6, 6, 2, L.bag[2]); P(FX - 4, top, 1, 3, L.bag[2]); P(FX + 3, top, 1, 3, L.bag[2]); }
      if (L.vest) { P(tx0, top + 1, tw2, tH - 2, L.vest[1]); P(tx0, top + 5, tw2, 1, '#d8d4c4'); }
      if (L.wound) P(FX + 1, top + 2, 2, 3, BLOOD);
    } else {
      if (L.vest) { P(tx0, top + 1, tw2, tH - 2, L.vest[1]); P(tx0, top + 5, tw2, 1, '#d8d4c4'); }
      if (L.wound) P(tx0 + 2, top + 3, 2, 2, BLOOD);
    }

    // ----- scarf -----
    if (L.scarf) {
      P(tx0, top, tw2, 2, L.scarf[1]); P(tx0, top, tw2, 1, L.scarf[0]);
      if (f === 0) P(FX + 1, top + 2, 2, 3, L.scarf[2]);
      else if (f === 2) P(FX - 3, top + 2, 2, 2, L.scarf[2]);
      else P(tx0 - 1, top + 1, 2, 3 + (walking ? frame % 2 : 0), L.scarf[2]);
    }

    // ----- arms -----
    var armW = big ? 3 : 2, armL = 7;
    var reach = pose === 'reach', push = pose === 'push', armed = pose === 'armed';
    function sleeve(x, y, h, side) {
      P(x, y, armW, h, side ? tC[2] : tC[1]);
      if (L.bareArms) P(x, y + 2, armW, h - 2, side ? sk[2] : sk[1]);
    }
    if (f === 0 || f === 2) {
      var lax = tx0 - armW, rax = tx0 + tw2;
      if (reach || push) {
        if (f === 0) {
          if (!L.oneArm) { sleeve(lax, top + 1, 4, 0); P(FX - 4, top + 4, 3, 2, sk[1]); P(FX - 4, top + 5, 3, 1, sk[2]); }
          sleeve(rax, top + 1, 4, 1); P(FX + 1, top + 4, 3, 2, sk[1]); P(FX + 1, top + 5, 3, 1, sk[2]);
        } else {
          if (!L.oneArm) sleeve(lax, top + 1, 3, 0);
          sleeve(rax, top + 1, 3, 1);
        }
      } else {
        if (!L.oneArm) { sleeve(lax, top + 1 + armA, armL - 2, 0); P(lax, top + armL - 1 + armA, armW, 2, sk[1]); }
        else P(lax + 1, top + 1, 1, 2, GORE);
        if (!armed) { sleeve(rax, top + 1 - armA, armL - 2, 1); P(rax, top + armL - 1 - armA, armW, 2, sk[2]); }
      }
    } else {
      if (reach || push) {
        var ay = top + 2;
        P(FX - 1 + lean, ay, 6, 2, tC[1]); P(FX + 5 + lean, ay, 3, 2, sk[1]); P(FX + 5 + lean, ay + 1, 3, 1, sk[2]);
      } else if (!armed) {
        var sw = walking ? [0, 1, 0, -1][frame] : 0;
        P(FX - 1 + sw + lean, top + 1, 2, armL - 2, tC[2]); P(FX - 1 + sw + lean, top + armL - 1, 2, 2, sk[1]);
      }
    }

    // ----- head -----
    var hx = FX - 4 + (f === 1 ? hunch + lean : 0), hy = top - 8 + hunch;
    if (big) hy += 1;
    P(hx, hy, 8, 8, sk[1]);
    P(hx, hy, 1, 8, sk[0]);
    P(hx + 7, hy, 1, 8, sk[2]);
    P(hx, hy + 7, 8, 1, sk[2]);
    var hair = L.hair;
    if (f === 0) {
      if (!L.bald) { P(hx, hy, 8, 2, hair); P(hx, hy + 2, 1, 2, hair); P(hx + 7, hy + 2, 1, 2, hair); }
      else P(hx + 1, hy, 6, 1, sk[0]);
      if (Z) {
        P(hx + 1, hy + 3, 2, 2, sk[2]); P(hx + 5, hy + 3, 2, 2, sk[2]);
        P(hx + 2, hy + 4, 1, 1, '#e8e0b0'); P(hx + 5, hy + 4, 1, 1, '#e8e0b0');
        P(hx + 2, hy + 6, 4, 1, BLOOD_D); P(hx + 3, hy + 6, 2, 1, '#1a0a0a');
        if (L.gash) { P(hx + 6, hy + 2, 1, 3, BLOOD); }
        P(hx + 3, hy + 7, 1, 2, BLOOD);
      } else {
        P(hx + 2, hy + 4, 1, 1, '#2a1a14'); P(hx + 5, hy + 4, 1, 1, '#2a1a14');
        P(hx + 2, hy + 3, 1, 1, sk[2]); P(hx + 5, hy + 3, 1, 1, sk[2]);
        P(hx + 3, hy + 6, 2, 1, sk[2]);
      }
    } else if (f === 2) {
      if (!L.bald) { P(hx, hy, 8, 6, hair); P(hx + 7, hy, 1, 6, '#00000033'); }
      if (L.gash && Z) P(hx + 2, hy + 2, 2, 2, BLOOD);
    } else {
      if (!L.bald) { P(hx, hy, 8, 2, hair); P(hx, hy, 4, 5, hair); }
      if (Z) { P(hx + 5, hy + 3, 2, 2, sk[2]); P(hx + 6, hy + 4, 1, 1, '#e8e0b0'); P(hx + 5, hy + 6, 3, 1, BLOOD_D); P(hx + 6, hy + 7, 1, 2, BLOOD); }
      else { P(hx + 6, hy + 4, 1, 1, '#2a1a14'); P(hx + 8, hy + 4, 1, 2, sk[1]); }
    }
    // headwear
    if (L.hat === 'beanie') {
      P(hx - (f === 1 ? 0 : 0), hy - 2, 8, 4, L.hatC[1]); P(hx, hy - 2, 8, 1, L.hatC[0]); P(hx, hy + 1, 8, 1, L.hatC[2]);
      if (f === 1) P(hx - 1, hy - 1, 1, 3, L.hatC[2]);
    } else if (L.hat === 'cap') {
      P(hx, hy - 1, 8, 3, L.hatC[1]); P(hx, hy - 1, 8, 1, L.hatC[0]);
      if (f === 0) P(hx + 1, hy + 2, 6, 1, L.hatC[2]);
      else if (f === 1) P(hx + 6, hy + 1, 4, 1, L.hatC[2]);
    } else if (L.hat === 'hard') {
      P(hx - 1, hy - 1, 10, 3, '#d8b030'); P(hx - 1, hy - 1, 10, 1, '#f0d060'); P(hx - 1, hy + 1, 10, 1, '#94741a');
    }
    if (L.mask && f !== 2) P(f === 1 ? hx + 4 : hx + 1, hy + 5, f === 1 ? 4 : 6, 3, '#b8d0c8');
  }

  // A body on the ground, head to the left.
  function lying(P, L) {
    var y = FY - 5, x = FX - 11, sk = L.skin;
    P(x + 12, y + 1, 9, 3, L.legsSkin ? sk[1] : L.bottom[1]);
    P(x + 12, y + 3, 9, 1, L.legsSkin ? sk[2] : L.bottom[2]);
    P(x + 20, y, 2, 2, L.shoes); P(x + 20, y + 3, 2, 2, L.shoes);
    P(x + 4, y, 9, 5, L.top[1]); P(x + 4, y + 4, 9, 1, L.top[2]); P(x + 4, y, 9, 1, L.top[0]);
    if (L.vest) P(x + 7, y, 2, 5, L.vest[1]);
    if (L.scarf) P(x + 4, y, 2, 5, L.scarf[1]);
    P(x + 6, y - 2, 3, 2, L.top[1]); P(x + 8, y - 3, 2, 2, sk[1]);
    P(x, y, 5, 5, sk[1]); P(x, y + 4, 5, 1, sk[2]);
    if (!L.bald) P(x, y, 2, 5, L.hair);
    if (L.zombie) { P(x + 3, y + 1, 1, 1, '#1a0a0a'); P(x + 6, y + 2, 2, 2, BLOOD); }
  }

  // ---------- outlined, cached sprites ----------
  var cache = {}, cacheN = 0;
  function sprite(L, f, frame, pose, key) {
    var k = key + '|' + f + '|' + frame + '|' + pose;
    var hit = cache[k];
    if (hit) return hit;
    if (cacheN > 3000) { cache = {}; cacheN = 0; }
    var flip = f === 3;
    var c = document.createElement('canvas'); c.width = CW; c.height = CH;
    var cx = c.getContext('2d');
    if (flip) { cx.translate(CW, 0); cx.scale(-1, 1); }
    figure(cx, L, flip ? 1 : f, frame, pose);
    if (flip) cx.setTransform(1, 0, 0, 1, 0, 0);
    // silhouette for the outline and for the hit flash
    var sil = document.createElement('canvas'); sil.width = CW; sil.height = CH;
    var sx = sil.getContext('2d');
    sx.drawImage(c, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = OUTLINE; sx.fillRect(0, 0, CW, CH);
    var out = document.createElement('canvas'); out.width = CW; out.height = CH;
    var ox = out.getContext('2d');
    ox.drawImage(sil, -1, 0); ox.drawImage(sil, 1, 0); ox.drawImage(sil, 0, -1); ox.drawImage(sil, 0, 1);
    ox.drawImage(c, 0, 0);
    var white = document.createElement('canvas'); white.width = CW; white.height = CH;
    var wx = white.getContext('2d');
    wx.drawImage(out, 0, 0); wx.globalCompositeOperation = 'source-in'; wx.fillStyle = '#f4ece0'; wx.fillRect(0, 0, CW, CH);
    var shade = document.createElement('canvas'); shade.width = CW; shade.height = CH;
    var hx = shade.getContext('2d');
    hx.drawImage(out, 0, 0); hx.globalCompositeOperation = 'source-in'; hx.fillStyle = '#0a0812'; hx.fillRect(0, 0, CW, CH);
    hit = { c: out, flash: white, sil: shade };
    cache[k] = hit; cacheN++;
    return hit;
  }

  // ---------- weapons ----------
  function weaponLook(id) {
    var d = id && ITEMS[id];
    if (!d) return null;
    if (d.gun) return { gun: true, len: id === 'shotgun' ? 11 : 6, col: '#2a2c30', hi: '#5a5e66', w: 2 };
    var cols = { bat: ['#c8965a', '#8a6038'], spikedbat: ['#b8864a', '#7a5030'], knife: ['#dfe4e8', '#8a9096'], crowbar: ['#b83a2a', '#6e1e16'],
      axe: ['#9a7448', '#644628'], hammer: ['#8a6a44', '#5a4228'] };
    var lens = { bat: 11, spikedbat: 11, knife: 5, crowbar: 10, axe: 11, hammer: 7 };
    var c = cols[id] || ['#999', '#666'];
    return { gun: false, len: lens[id] || 8, col: c[0], hi: c[1], w: 2, head: id === 'axe' ? '#c0c6cc' : id === 'hammer' ? '#6a6e74' : id === 'spikedbat' ? '#d0d0d0' : null };
  }

  function stroke(ctx, x0, y0, ang, len, col, w) {
    var c = Math.cos(ang), s = Math.sin(ang);
    ctx.fillStyle = col;
    for (var t = 0; t <= len; t += 0.6) ctx.fillRect(Math.round(x0 + c * t - (w - 1) / 2), Math.round(y0 + s * t - (w - 1) / 2), w, w);
  }
  // an outlined line: dark first, then colour
  function oline(ctx, x0, y0, ang, len, col, w) {
    stroke(ctx, x0, y0, ang, len + 0.6, OUTLINE, w + 2);
    stroke(ctx, x0, y0, ang, len, col, w);
  }

  // ---------- public: draw a person ----------
  // o: { L (look), key, dir, walk, moving, crouch, reach, swing (0..1 or -1), push, weapon, flash, aiming, asleep, down }
  function human(ctx, sx, sy, o) {
    var sa = screenAngle(o.dir), f = facing(sa);
    var frame = o.moving ? (Math.floor(o.walk * (o.L.zombie ? 2.6 : 3.2)) % 4) : 0;
    var wl = weaponLook(o.weapon);
    var swinging = o.swing >= 0;
    var showWeapon = wl && (o.aiming || swinging || wl.gun);
    var pose = o.down ? 'down' : o.reach ? 'reach' : o.push > 0 ? 'push' : (showWeapon ? 'armed' : (o.crouch ? 'crouch' : (o.moving ? 'walk' : 'idle')));
    if (o.crouch && pose === 'armed') pose = 'armed';
    var spr = sprite(o.L, o.down ? (o.flip ? 3 : 1) : f, o.down ? 0 : frame, pose, o.key);
    var x = Math.round(sx) - FX, y = Math.round(sy) - FY;
    var behind = f === 2;

    function weapon() {
      if (!showWeapon) return;
      var crouch = o.crouch ? 3 : 0;
      var top = sy - 17 + crouch;
      var shx = sx + (f === 3 ? -3 : f === 1 ? 1 : 4), shy = top + 2;
      var ang = sa;
      if (swinging && !wl.gun) ang = sa - 1.5 + o.swing * 3.0;
      else if (swinging) ang = sa - 0.2 + o.swing * 0.4;
      // arm
      oline(ctx, shx, shy, ang, 4, o.L.top[1], 2);
      var hx = shx + Math.cos(ang) * 4, hy = shy + Math.sin(ang) * 4;
      ctx.fillStyle = o.L.skin[1]; ctx.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2);
      var wa = wl.gun ? sa : ang - 0.15;
      oline(ctx, hx, hy, wa, wl.len, wl.col, wl.w);
      stroke(ctx, hx + Math.cos(wa) * 1, hy + Math.sin(wa) * 1 + 1, wa, wl.len - 2, wl.hi, 1);
      if (wl.head) {
        var ex = hx + Math.cos(wa) * wl.len, ey = hy + Math.sin(wa) * wl.len;
        ctx.fillStyle = OUTLINE; ctx.fillRect(Math.round(ex) - 2, Math.round(ey) - 2, 5, 5);
        ctx.fillStyle = wl.head; ctx.fillRect(Math.round(ex) - 1, Math.round(ey) - 1, 3, 3);
      }
    }

    if (behind) weapon();
    ctx.drawImage(o.flash ? spr.flash : spr.c, x, y);
    if (!behind) weapon();
  }

  // The figure's own silhouette, sheared onto the ground along the sun.
  function shadow(sctx, sx, sy, o, ox, oy) {
    if (!o || o.down) { sctx.beginPath(); sctx.ellipse(sx, sy, 9, 3, 0, 0, 6.29); sctx.fill(); return; }
    var sa = screenAngle(o.dir), f = facing(sa);
    var frame = o.moving ? (Math.floor(o.walk * (o.L.zombie ? 2.6 : 3.2)) % 4) : 0;
    var pose = o.reach ? 'reach' : o.push > 0 ? 'push' : (o.crouch ? 'crouch' : (o.moving ? 'walk' : 'idle'));
    var spr = sprite(o.L, f, frame, pose, o.key);
    var bx = Math.round(sx), by = Math.round(sy);
    sctx.save();
    sctx.setTransform(1, 0, -ox, -oy, bx - FX + FY * ox, by + FY * oy);
    sctx.drawImage(spr.sil, 0, 0);
    sctx.restore();
  }

  // ---------- looks ----------
  function hashOf(n) { return (Math.imul(n | 0, 2654435761) >>> 0); }

  var playerLooks = {};
  function playerLook(G) {
    var p = G.player, a = p.action, an = p.anim;
    var body = p.equip.body ? p.equip.body.id : 'none';
    var bag = p.equip.bag ? p.equip.bag.id : 'none';
    var key = 'P' + body + bag;
    var L = playerLooks[key];
    if (!L) {
      var top = body === 'jacket' ? R.brown : body === 'shirt' ? R.slate : R.white;
      L = playerLooks[key] = {
        skin: SKIN_LIVE, hair: '#3a2618', top: top, bottom: R.denim, shoes: '#2a201c', belt: '#2a201c',
        hat: 'beanie', hatC: ['#4a4c52', '#34363c', '#22232a'], scarf: ['#d8483a', '#b0302a', '#781c1e'],
        bag: bag === 'hikingpack' ? R.olive : bag === 'schoolbag' ? R.navy : null, zombie: false
      };
    }
    var sw = -1;
    if (a && a.type === 'swing') sw = Math.min(1, a.t / a.dur);
    return {
      L: L, key: key, dir: p.aim, walk: an.walk, moving: p.moving, crouch: p.gait === 'sneak', swing: sw, push: an.push,
      weapon: p.equip.hand ? p.equip.hand.id : null, flash: an.hurt > 0.25, aiming: true
    };
  }

  var ARCH = ['civilian', 'civilian', 'office', 'medic', 'police', 'worker', 'robe', 'civilian2'];
  var zLooks = {};
  function zombieLookOf(type, h) {
    var arch = type === 'tank' ? 'tank' : type === 'runner' ? (h % 3 === 0 ? 'civilian2' : 'jogger') : ARCH[h % ARCH.length];
    var skinI = (h >>> 3) % SKIN_Z.length;
    var key = 'Z' + arch + skinI + ((h >>> 6) % 4) + ((h >>> 9) % 2) + ((h >>> 11) % 2);
    var L = zLooks[key];
    if (L) return { L: L, key: key };
    var pick = function (list, s) { return list[(h >>> s) % list.length]; };
    L = { zombie: true, skin: type === 'tank' ? SKIN_TANK : SKIN_Z[skinI], hair: pick(HAIR, 13), shoes: '#221a18',
      wound: (h >>> 9) % 2 === 0, gash: (h >>> 11) % 2 === 0, torn: (h >>> 10) % 3 === 0, oneArm: arch === 'civilian2' && (h >>> 14) % 4 === 0 };
    switch (arch) {
      case 'office': L.top = R.white; L.bottom = R.slate; L.tie = pick(['#7a2a2a', '#2a3a6a', '#3a3a3a'], 6); L.bald = (h >>> 7) % 2 === 0; L.stain = true; break;
      case 'medic': L.top = R.teal; L.bottom = R.teal; L.vneck = true; L.mask = (h >>> 7) % 2 === 0; break;
      case 'police': L.top = R.navy; L.bottom = R.navy; L.hat = 'cap'; L.hatC = R.navy; L.badge = true; L.belt = '#1a1a1a'; break;
      case 'worker': L.top = R.grey; L.bottom = R.khaki; L.vest = R.orange; L.hat = (h >>> 7) % 2 === 0 ? 'hard' : null; L.bareArms = true; break;
      case 'robe': L.top = pick([R.pink, R.white, R.teal], 6); L.bottom = L.top; L.robe = true; L.legsSkin = true; L.shoes = '#6e5a5a'; break;
      case 'jogger': L.top = pick([R.red, R.orange, R.white], 6); L.bottom = R.black; L.shorts = true; L.legsSkin = true; L.bareArms = true; L.runner = true; break;
      case 'tank': L.top = pick([R.white, R.mustard, R.plaid], 6); L.bottom = R.denim; L.big = true; L.torn = true; L.bareArms = true; L.bald = true; break;
      case 'civilian2': L.top = pick([R.plaid, R.mustard, R.olive, R.brown], 6); L.bottom = pick([R.denim, R.khaki, R.black], 8); L.runner = type === 'runner'; break;
      default: L.top = pick([R.red, R.olive, R.denim, R.mustard, R.grey, R.brown, R.khaki], 6); L.bottom = pick([R.denim, R.khaki, R.slate, R.black], 8);
    }
    zLooks[key] = L;
    return { L: L, key: key };
  }

  function zombieLook(z) {
    var lk = zombieLookOf(z.type, hashOf(z.id));
    var chasing = z.state === 'chase' || z.state === 'breach' || z.windup > 0;
    return {
      L: lk.L, key: lk.key, dir: z.dir, walk: z.walk, moving: z.moving, reach: chasing, swing: -1,
      push: z.lunge > 0 ? 1 : 0, weapon: null, flash: z.hitFlash > 0.04, down: z.stun > 0.5
    };
  }

  // a corpse on the ground (h: the zombie's look hash, or the player)
  function corpse(ctx, sx, sy, type, h, flip, player) {
    var lk = player ? { L: playerLooks[Object.keys(playerLooks)[0]] || zombieLookOf('regular', 1).L, key: 'Pdead' } : zombieLookOf(type, h >>> 0);
    var spr = sprite(lk.L, flip ? 3 : 1, 0, 'down', lk.key);
    ctx.drawImage(spr.c, Math.round(sx) - FX, Math.round(sy) - FY + 3);
  }

  DD.Actors = { human: human, shadow: shadow, playerLook: playerLook, zombieLook: zombieLook, corpse: corpse, screenAngle: screenAngle,
    facing: facing, hashOf: hashOf, FX: FX, FY: FY };
})(typeof window !== 'undefined' ? window : globalThis);
