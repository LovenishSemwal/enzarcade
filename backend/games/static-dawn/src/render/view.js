// The isometric view: camera, field of view, and drawing the world in
// depth order (ground, decals, then objects and characters by diagonal).
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, O = DD.T.O, OBJ = DD.T.OBJ, World = DD.World;
  var VW = C.VW, VH = C.VH, H = C.WALL_H;

  var R = {
    ctx: null, cam: { x: 0, y: 0 }, ox: 0, oy: 0, shake: 0, vis: null, visStamp: 0, visSize: 0,
    playerB: 0, bounds: null, buckets: [], time: 0, hover: null
  };

  function init(ctx) { R.ctx = ctx; }

  function toScreen(x, y) { return [(x - y) * 16 - R.ox, (x + y) * 8 - R.oy]; }
  function toWorld(sx, sy) {
    var u = (sx + R.ox) / 16, v = (sy + R.oy) / 8;
    return [(u + v) / 2, (v - u) / 2];
  }

  function snapCamera(G) { R.cam.x = G.player.x; R.cam.y = G.player.y; }

  function updateCamera(G, dt, input) {
    var p = G.player;
    var tx = p.x, ty = p.y;
    if (input && input.aim && !p.dead) { tx += (p.aimX - p.x) * 0.3; ty += (p.aimY - p.y) * 0.3; }
    if (p.driving) { var dv = DD.Vehicles.byId(G, p.driving); if (dv) { tx += Math.cos(dv.ang) * dv.speed * 0.45; ty += Math.sin(dv.ang) * dv.speed * 0.45; } }
    var k = Math.min(1, dt * 6);
    R.cam.x += (tx - R.cam.x) * k; R.cam.y += (ty - R.cam.y) * k;
    if (R.shake > 0) R.shake = Math.max(0, R.shake - dt * 18);
    var sx = R.shake > 0 ? Math.round((Math.random() - 0.5) * R.shake) : 0;
    var sy = R.shake > 0 ? Math.round((Math.random() - 0.5) * R.shake) : 0;
    R.ox = Math.round((R.cam.x - R.cam.y) * 16 - VW / 2) + sx;
    R.camLift = (R.camLift || 0) + (((p.lv ? H : 0) - (R.camLift || 0)) * Math.min(1, dt * 8));
    R.oy = Math.round((R.cam.x + R.cam.y) * 8 - VH / 2 - 10 - R.camLift) + sy;
  }

  // ---------- field of view ----------
  function computeFOV(G) {
    var w = G.world, N = w.size, p = G.player;
    if (!R.vis || R.visSize !== N) { R.vis = new Uint32Array(N * N); R.visSize = N; }
    R.visStamp++;
    var st = R.visStamp, vis = R.vis;
    var RAD = 26, RAYS = 400;
    var px = p.x, py = p.y;
    for (var k = 0; k < RAYS; k++) {
      var a = k / RAYS * Math.PI * 2, c = Math.cos(a) * 0.34, s = Math.sin(a) * 0.34;
      var x = px, y = py;
      for (var t = 0; t < RAD; t += 0.34) {
        var tx = Math.floor(x), ty = Math.floor(y);
        if (tx < 0 || ty < 0 || tx >= N || ty >= N) break;
        var i = ty * N + tx;
        vis[i] = st;
        if (t > 0.5 && World.opaque(w, tx, ty)) {
          // walls are seen, and so is their far face from a corner
          break;
        }
        x += c; y += s;
      }
    }
    // the tiles around the player are always known
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      var xx = Math.floor(px) + dx, yy = Math.floor(py) + dy;
      if (xx >= 0 && yy >= 0 && xx < N && yy < N) vis[yy * N + xx] = st;
    }
  }
  function visible(G, tx, ty) {
    var N = G.world.size;
    if (tx < 0 || ty < 0 || tx >= N || ty >= N) return false;
    return R.vis[ty * N + tx] === R.visStamp;
  }

  // ---------- helpers ----------
  function palOf(w, i) {
    var b = w.bld[i];
    if (!b) return 0;
    if (w.buildings[b - 1].burned) return 4;
    return DD.Gen.TYPES[w.buildings[b - 1].type].wall;
  }
  function roofOf(w, b) {
    var bd = w.buildings[b - 1];
    if (!bd.roof) {
      var t = bd.type;
      var flat = !(t === 'house');
      var col = t === 'house' ? (bd.id * 7) % 3 : t === 'apartment' ? 1 : t === 'warehouse' ? 3 : 4;
      if (t === 'police' || t === 'clinic') col = 1;
      if (bd.burned) { col = 5; flat = false; }
      bd.roof = { col: col, flat: flat, ridgeAlongX: bd.w >= bd.h };
    }
    return bd.roof;
  }
  function roofed(b) { return b !== 0 && b !== R.playerB; }
  // ground-floor things you cannot see: under a roof, or under the floor you stand on
  function hidden(b) { return b !== 0 && (b !== R.playerB || R.up); }

  function wallKind(o, m) {
    if (o === O.WALL) return 'wall';
    if (o === O.DOOR) return m.broken ? 'doorBroken' : m.open ? 'doorOpen' : 'door';
    return m.broken ? 'winBroken' : m.open ? 'winOpen' : 'win';
  }

  function drawPlanks(ctx, sx, sy, orient, bar, h, hp) {
    var Iso = new DD.Sprites.Iso(ctx, sx, sy);
    var col = hp ? '#8a6a42' : '#7a5a38';
    for (var k = 0; k < bar; k++) {
      var z = h * (0.22 + k * 0.2);
      var a = k % 2 ? -0.18 : 0.18;
      var P = Iso.P.bind(Iso);
      var y0 = z - 2 + a * h * 0.5, y1 = z - 2 - a * h * 0.5;
      if (orient === 0) Iso.quad(P(-0.02, 1.02, y0), P(1.02, 1.02, y1), P(1.02, 1.02, y1 + 4), P(-0.02, 1.02, y0 + 4), col);
      else Iso.quad(P(1.02, -0.02, y0), P(1.02, 1.02, y1), P(1.02, 1.02, y1 + 4), P(1.02, -0.02, y0 + 4), col);
      ctx.fillStyle = '#c8c8c0';
      var n1 = orient === 0 ? P(0.12, 1.02, y0 + 2 - a * h * 0.1) : P(1.02, 0.12, y0 + 2 - a * h * 0.1);
      var n2 = orient === 0 ? P(0.88, 1.02, y1 + 2 + a * h * 0.1) : P(1.02, 0.88, y1 + 2 + a * h * 0.1);
      ctx.fillRect(Math.round(n1[0]), Math.round(n1[1]), 1, 1);
      ctx.fillRect(Math.round(n2[0]), Math.round(n2[1]), 1, 1);
    }
  }

  // ---------- 3x5 pixel font for graffiti and roof paint ----------
  var FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
    F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', K: '101101110101101',
    L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010',
    W: '101101111111101', X: '101101010101101', Y: '101101010010010', '?': '110001010000010', ' ': '000000000000000'
  };
  // Paints text in a plane: (ux,uy) is one font pixel along the text, (vx,vy) one pixel down.
  function planeText(ctx, text, X, Y, ux, uy, vx, vy, col, drip) {
    ctx.save();
    ctx.setTransform(ux, uy, vx, vy, X, Y);
    ctx.fillStyle = col;
    for (var c = 0; c < text.length; c++) {
      var g = FONT[text.charAt(c)] || FONT[' '];
      for (var j = 0; j < 15; j++) {
        if (g.charAt(j) !== '1') continue;
        var gx = c * 4 + (j % 3), gy = Math.floor(j / 3);
        ctx.fillRect(gx, gy, 1.05, 1.05);
        if (drip && gy === 4 && ((c * 7 + j) % 5) === 0) ctx.fillRect(gx, gy + 1, 0.6, 2);
      }
    }
    ctx.restore();
  }
  function clipQuad(ctx, a, b, c, d) {
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.clip();
  }
  function P3(x, y, z) { return [(x - y) * 16 - R.ox, (x + y) * 8 - (z || 0) - R.oy]; }

  function drawWallTags(ctx, list, tx, ty, h) {
    for (var k = 0; k < list.length; k++) {
      var d = list[k];
      if (d.type !== 'wall') continue;
      var tg = d.tag, len = tg.text.length * 4 * 0.06;
      ctx.save();
      ctx.globalAlpha = 0.82;
      if (tg.face === 'L') {
        clipQuad(ctx, P3(tx, ty + 1, 0), P3(tx + 1, ty + 1, 0), P3(tx + 1, ty + 1, h), P3(tx, ty + 1, h));
        var o = P3(tg.x + 0.1, tg.y + 1, tg.z + 6);
        planeText(ctx, tg.text, o[0], o[1], 0.96, 0.48, 0, 1, tg.col, true);
      } else {
        clipQuad(ctx, P3(tx + 1, ty, 0), P3(tx + 1, ty + 1, 0), P3(tx + 1, ty + 1, h), P3(tx + 1, ty, h));
        var o2 = P3(tg.x + 1, tg.y + 0.1 + len, tg.z + 6);
        planeText(ctx, tg.text, o2[0], o2[1], 0.96, -0.48, 0, 1, tg.col, true);
      }
      ctx.restore();
    }
  }
  function drawRoofTags(ctx, w, list, tx, ty, zH) {
    for (var k = 0; k < list.length; k++) {
      var d = list[k];
      if (d.type !== 'roof') continue;
      var tg = d.tag, bd = w.buildings[tg.b - 1];
      var sc = Math.min(0.42, (bd.w - 2.4) / (tg.text.length * 4));
      ctx.save();
      ctx.globalAlpha = 0.75;
      clipQuad(ctx, P3(tx, ty, zH), P3(tx + 1, ty, zH), P3(tx + 1, ty + 1, zH), P3(tx, ty + 1, zH));
      var o = P3(tg.x, tg.y, zH);
      planeText(ctx, tg.text, o[0], o[1], 16 * sc, 8 * sc, -16 * sc * 0.9, 8 * sc * 0.9, tg.col, false);
      ctx.restore();
    }
  }

  // ---------- shadows ----------
  var shadowC = null, sctx = null;
  function sun(G) {
    var h = DD.Time.hour(G), L = DD.Time.daylight(G), rain = G.weather.rain;
    if (L < 0.08) return { ox: 0.12, oy: 0.08, a: 0.22, night: true };
    var t = Math.max(0, Math.min(1, (h - 6) / 14.5));
    var th = Math.PI * (0.86 - 0.72 * t), el = Math.sin(Math.PI * t);
    var k = 0.55 + (1 - el) * 2.3;
    return { ox: Math.cos(th) * k, oy: Math.sin(th) * k * 0.5 + 0.05, a: (0.26 + 0.24 * L) * (1 - rain * 0.6), night: false };
  }
  var hullPts = [];
  function hull(pts) {
    pts.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    var lo = [], up = [], i;
    for (i = 0; i < pts.length; i++) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], pts[i]) <= 0) lo.pop(); lo.push(pts[i]); }
    for (i = pts.length - 1; i >= 0; i--) { while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], pts[i]) <= 0) up.pop(); up.push(pts[i]); }
    up.pop(); lo.pop();
    return lo.concat(up);
  }
  // the shadow of a box standing on the ground
  function sweep(x0, y0, x1, y1, h, sv) {
    var ox = sv.ox * h, oy = sv.oy * h;
    var a = P3(x0, y0), b = P3(x1, y0), c = P3(x1, y1), d = P3(x0, y1);
    hullPts.length = 0;
    hullPts.push(a, b, c, d, [a[0] + ox, a[1] + oy], [b[0] + ox, b[1] + oy], [c[0] + ox, c[1] + oy], [d[0] + ox, d[1] + oy]);
    var hp = hull(hullPts);
    sctx.beginPath(); sctx.moveTo(hp[0][0], hp[0][1]);
    for (var k = 1; k < hp.length; k++) sctx.lineTo(hp[k][0], hp[k][1]);
    sctx.closePath(); sctx.fill();
  }
  var PROP_H = {};
  function propHeights() {
    PROP_H[O.CUPBOARD] = 15; PROP_H[O.FRIDGE] = 26; PROP_H[O.WARDROBE] = 28; PROP_H[O.DESK] = 11; PROP_H[O.SHELF] = 24; PROP_H[O.LOCKER] = 28;
    PROP_H[O.CRATE] = 14; PROP_H[O.COUNTER] = 13; PROP_H[O.BED] = 8; PROP_H[O.SOFA] = 14; PROP_H[O.TABLE] = 11; PROP_H[O.STOVE] = 14;
    PROP_H[O.TOILET] = 12; PROP_H[O.PUMP] = 26; PROP_H[O.BIN] = 14; PROP_H[O.DROP] = 16; PROP_H[O.BENCH] = 10; PROP_H[O.FENCE] = 14;
    PROP_H[O.BARRIER] = 15; PROP_H[O.SANDBAG] = 12; PROP_H[O.STAIRS] = 20;
  }

  function drawShadows(G, ctx, sv) {
    var w = G.levels ? G.levels[0] : G.world, N = w.size, b = R.bounds, p = G.player;
    if (!shadowC) { shadowC = document.createElement('canvas'); shadowC.width = VW; shadowC.height = VH; sctx = shadowC.getContext('2d'); propHeights(); }
    R.shadowC = shadowC;
    sctx.clearRect(0, 0, VW, VH);
    sctx.fillStyle = '#0a0812';
    var k, i, tx, ty;
    // whole buildings (roofs on) cast one shadow each
    var seen = {};
    for (ty = b.y0; ty <= b.y1; ty += 2) for (tx = b.x0; tx <= b.x1; tx += 2) {
      var bid = w.bld[ty * N + tx];
      if (!bid || seen[bid]) continue;
      seen[bid] = 1;
      if (bid === R.playerB && !R.up) continue;
      var bd = w.buildings[bid - 1];
      if (!sv.night) sweep(bd.x, bd.y, bd.x + bd.w, bd.y + bd.h, H * (bd.floors || 1), sv);
    }
    // the building you are in: every wall throws its own shadow inside
    var in2 = sv.night ? { ox: 0.1, oy: 0.07 } : { ox: sv.ox * 0.35, oy: sv.oy * 0.35 };
    var x0 = b.x0, x1 = b.x1, y0 = b.y0, y1 = b.y1;
    for (ty = y0; ty <= y1; ty++) for (tx = x0; tx <= x1; tx++) {
      i = ty * N + tx;
      var o = w.obj[i];
      if (o === 0 || o === O.BUSH || o === O.LAMP && sv.night) continue;
      var bi = w.bld[i];
      if (bi && (bi !== R.playerB || R.up)) continue;
      var sx = (tx - ty) * 16 - R.ox, sy = (tx + ty) * 8 - R.oy;
      if (sx < -140 || sx > VW + 140 || sy < -90 || sy > VH + 30) continue;
      var vv = bi ? in2 : sv;
      if (o === O.WALL || o === O.DOOR || o === O.WINDOW) {
        var cut = bi && tx + ty > Math.floor(p.x) + Math.floor(p.y);
        sweep(tx, ty, tx + 1, ty + 1, cut ? 5 : H, vv);
      } else if (o === O.TREE) {
        if (sv.night) { sctx.beginPath(); sctx.ellipse(sx, sy + 8, 10, 4, 0, 0, 6.29); sctx.fill(); continue; }
        sweep(tx + 0.42, ty + 0.42, tx + 0.58, ty + 0.58, 24, sv);
        if ((w.variant[i] & 7) !== 4) { sctx.beginPath(); sctx.ellipse(sx + sv.ox * 36, sy + 8 + sv.oy * 36, 15, 8, 0, 0, 6.29); sctx.fill(); }
      } else if (o === O.LAMP) {
        sweep(tx + 0.45, ty + 0.45, tx + 0.55, ty + 0.55, 50, sv);
      } else if (o === O.CAR) {
        if (w.variant[i] & 2) continue;
        var dir = w.variant[i] & 1;
        sweep(tx + 0.1, ty + 0.12, tx + (dir ? 0.9 : 1.9), ty + (dir ? 1.9 : 0.88), 16, vv);
      } else if (PROP_H[o]) {
        sweep(tx + 0.1, ty + 0.1, tx + 0.9, ty + 0.9, PROP_H[o], vv);
      }
    }
    // people and zombies: their own silhouettes laid on the ground
    for (k = 0; k < R.ents.length; k++) {
      var en = R.ents[k];
      if (en.kind === 'lure' || en.lift) continue;
      var s = toScreen(en.x, en.y);
      if (en.kind === 'car') {
        var ca = en.e, c1 = Math.cos(ca.ang), s1 = Math.sin(ca.ang);
        var pts = [[-0.95, -0.42], [0.95, -0.42], [0.95, 0.42], [-0.95, 0.42]].map(function (q) { return [ca.x + q[0] * c1 - q[1] * s1, ca.y + q[0] * s1 + q[1] * c1]; });
        var vv = sv.night ? { ox: 0.1, oy: 0.07 } : sv, hh = 16;
        hullPts.length = 0;
        pts.forEach(function (q) { var a = P3(q[0], q[1]); hullPts.push(a, [a[0] + vv.ox * hh, a[1] + vv.oy * hh]); });
        var hp = hull(hullPts);
        sctx.beginPath(); sctx.moveTo(hp[0][0], hp[0][1]); for (var q = 1; q < hp.length; q++) sctx.lineTo(hp[q][0], hp[q][1]); sctx.closePath(); sctx.fill();
        continue;
      }
      var inside = w.bld[Math.floor(en.y) * N + Math.floor(en.x)] !== 0;
      if (sv.night || inside) { sctx.beginPath(); sctx.ellipse(s[0] + 1, s[1], en.big ? 8 : 6, en.big ? 3 : 2.5, 0, 0, 6.29); sctx.fill(); }
      else DD.Actors.shadow(sctx, s[0], s[1], en.look, sv.ox, sv.oy);
    }
    ctx.save();
    ctx.globalAlpha = sv.a;
    ctx.drawImage(shadowC, 0, 0);
    ctx.restore();
  }

  function drawLitter(G, ctx) {
    var w = G.levels ? G.levels[0] : G.world, b = R.bounds, L = DD.Sprites.S.litter;
    if (!w.litter) return;
    var cs = w.litterCell, cells = Math.ceil(w.size / cs);
    var cx0 = Math.max(0, Math.floor(b.x0 / cs)), cx1 = Math.min(cells - 1, Math.floor(b.x1 / cs));
    var cy0 = Math.max(0, Math.floor(b.y0 / cs)), cy1 = Math.min(cells - 1, Math.floor(b.y1 / cs));
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var list = w.litter[cy * cells + cx];
      for (var k = 0; k < list.length; k++) {
        var it = list[k];
        if (hidden(World.buildingAt(w, it.x, it.y))) continue;
        var s = toScreen(it.x, it.y);
        if (s[0] < -24 || s[0] > VW + 24 || s[1] < -16 || s[1] > VH + 16) continue;
        var set = L[it.k], spr = set[it.v % set.length];
        ctx.drawImage(spr, Math.round(s[0] - spr.width / 2), Math.round(s[1] - spr.height / 2));
      }
    }
  }

  // ---------- the frame ----------
  function draw(G, dt, input, fx) {
    var W0 = G.levels ? G.levels[0] : G.world, W1 = G.levels ? G.levels[1] : null;
    var ctx = R.ctx, w = W0, N = w.size, p = G.player, S = DD.Sprites.S;
    R.time += dt;
    R.up = !!p.lv;
    R.playerB = World.buildingAt(G.world, p.x, p.y);
    if (p.action && p.action.type === 'climb') R.playerB = World.buildingAt(G.world, p.action.tx, p.action.ty) || World.buildingAt(G.world, p.action.fx, p.action.fy);
    computeFOV(G);

    ctx.fillStyle = '#0b0c0e';
    ctx.fillRect(0, 0, VW, VH);

    // visible tile bounds (with margin for tall things below the screen)
    var c0 = toWorld(-40, -40), c1 = toWorld(VW + 40, -40), c2 = toWorld(-40, VH + 90), c3 = toWorld(VW + 40, VH + 90);
    var x0 = Math.max(0, Math.floor(Math.min(c0[0], c1[0], c2[0], c3[0])));
    var x1 = Math.min(N - 1, Math.ceil(Math.max(c0[0], c1[0], c2[0], c3[0])));
    var y0 = Math.max(0, Math.floor(Math.min(c0[1], c1[1], c2[1], c3[1])));
    var y1 = Math.min(N - 1, Math.ceil(Math.max(c0[1], c1[1], c2[1], c3[1])));
    R.bounds = { x0: x0, x1: x1, y0: y0, y1: y1 };
    var d0 = x0 + y0, d1 = x1 + y1;
    var tx, ty, d, i, sx, sy;

    // ground
    for (d = d0; d <= d1; d++) {
      var xa = Math.max(x0, d - y1), xb = Math.min(x1, d - y0);
      for (tx = xa; tx <= xb; tx++) {
        ty = d - tx;
        sx = (tx - ty) * 16 - R.ox; sy = (tx + ty) * 8 - R.oy;
        if (sx < -32 || sx > VW + 32 || sy < -20 || sy > VH + 4) continue;
        i = ty * N + tx;
        if (R.up && w.bld[i] && w.bld[i] === R.playerB) {
          if (W1.obj[i] !== O.VOID) ctx.drawImage(S.ground[W1.ground[i]][DD.Rng.hash(tx, ty) & 3], sx - 16, sy - H);
          continue;
        }
        if (roofed(w.bld[i])) continue;
        var gs = S.ground[w.ground[i]];
        ctx.drawImage(gs[DD.Rng.hash(tx, ty) & 3], sx - 16, sy);
      }
    }

    // decals: blood, corpses, items on the ground
    var k;
    for (k = 0; k < w.splats.length; k++) {
      var sp = w.splats[k];
      if (hidden(World.buildingAt(w, sp.x, sp.y))) continue;
      var ss = toScreen(sp.x, sp.y);
      if (ss[0] < -20 || ss[0] > VW + 20 || ss[1] < -20 || ss[1] > VH + 20) continue;
      var hsh = DD.Rng.hash(Math.round(sp.x * 10), Math.round(sp.y * 10));
      ctx.fillStyle = (hsh & 1) ? '#4a0c0c' : '#3a0909';
      var r = sp.s;
      ctx.fillRect(Math.round(ss[0] - r), Math.round(ss[1] - r / 2), r * 2, r);
      ctx.fillRect(Math.round(ss[0] - r / 2), Math.round(ss[1] - r), r, r * 2 > 3 ? Math.round(r * 1.5) : 1);
      ctx.fillStyle = '#5a1010';
      ctx.fillRect(Math.round(ss[0] + ((hsh >> 3) & 7) - 4), Math.round(ss[1] + ((hsh >> 6) & 3) - 2), 2, 1);
    }
    drawLitter(G, ctx);
    for (k = 0; k < w.corpses.length; k++) {
      var co = w.corpses[k];
      if (hidden(World.buildingAt(w, co.x, co.y))) continue;
      var cs = toScreen(co.x, co.y);
      if (cs[0] < -20 || cs[0] > VW + 20 || cs[1] < -20 || cs[1] > VH + 20) continue;
      if (!co.old) { ctx.fillStyle = '#3a0909'; ctx.fillRect(Math.round(cs[0]) - 8, Math.round(cs[1]) - 1, 16, 4); ctx.fillRect(Math.round(cs[0]) - 5, Math.round(cs[1]) - 3, 10, 7); }
      DD.Actors.corpse(ctx, cs[0], cs[1], co.type, DD.Actors.hashOf(co.id || (k + 1)), co.flip);
    }
    for (k = 0; k < w.groundItems.length; k++) {
      var gi = w.groundItems[k];
      if (hidden(World.buildingAt(w, gi.x, gi.y))) continue;
      var gsn = toScreen(gi.x, gi.y);
      if (gsn[0] < -20 || gsn[0] > VW + 20 || gsn[1] < -20 || gsn[1] > VH + 20) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(Math.round(gsn[0] - 6), Math.round(gsn[1] + 1), 12, 3);
      ctx.drawImage(S.icons[gi.e.id], Math.round(gsn[0] - 6), Math.round(gsn[1] - 10), 12, 12);
    }

    // what lies on the upper floor you are on
    if (R.up) {
      var uc = W1.corpses, ui = W1.groundItems;
      for (k = 0; k < uc.length; k++) { var uco = toScreen(uc[k].x, uc[k].y); DD.Actors.corpse(ctx, uco[0], uco[1] - H, uc[k].type, DD.Actors.hashOf(uc[k].id || k + 1), uc[k].flip); }
      for (k = 0; k < ui.length; k++) { var uis = toScreen(ui[k].x, ui[k].y); ctx.drawImage(S.icons[ui[k].e.id], Math.round(uis[0] - 6), Math.round(uis[1] - 10 - H), 12, 12); }
    }

    // bucket characters by diagonal
    var nb = d1 - d0 + 1;
    while (R.buckets.length < nb) R.buckets.push([]);
    for (k = 0; k < nb; k++) R.buckets[k].length = 0;
    R.ents = [];
    function addEnt(e, kind, ex, ey) {
      var dd = Math.floor(ex) + Math.floor(ey) - d0;
      if (dd < 0 || dd >= nb) return;
      var en = { e: e, kind: kind, x: ex, y: ey, look: null, big: false, lift: 0 };
      if ((kind === 'player' && R.up) || (kind === 'zombie' && e.lv === 1)) en.lift = H;
      if (kind === 'player') en.look = DD.Actors.playerLook(G);
      else if (kind === 'zombie') { en.look = DD.Actors.zombieLook(e); en.big = e.type === 'tank'; }
      R.buckets[dd].push(en);
      R.ents.push(en);
    }
    addEnt(p, 'player', p.x, p.y);
    var zs = G.zombies;
    for (k = 0; k < zs.length; k++) {
      var z = zs[k];
      if (z.hp <= 0) continue;
      if (z.lunge > 0) z.lunge -= dt;
      var ztx = Math.floor(z.x), zty = Math.floor(z.y);
      if (ztx < x0 || ztx > x1 || zty < y0 || zty > y1) continue;
      var zb = w.bld[zty * N + ztx];
      if ((z.lv || 0) === 1) { if (!R.up || zb !== R.playerB) continue; }
      else if (hidden(zb)) continue;
      if (!visible(G, ztx, zty) && !G.debugSeeAll) continue;
      addEnt(z, 'zombie', z.x, z.y);
    }
    for (k = 0; k < G.lures.length; k++) addEnt(G.lures[k], 'lure', G.lures[k].x, G.lures[k].y);
    var cars = w.vehicles || [];
    for (k = 0; k < cars.length; k++) {
      if (cars[k].x < x0 - 2 || cars[k].x > x1 + 2 || cars[k].y < y0 - 2 || cars[k].y > y1 + 2) continue;
      addEnt(cars[k], 'car', cars[k].x, cars[k].y);
    }

    var sv = sun(G), shadowLen = 0;
    drawShadows(G, ctx, sv);

    // objects and characters, back to front
    for (d = d0; d <= d1; d++) {
      var xs = Math.max(x0, d - y1), xe = Math.min(x1, d - y0);
      for (tx = xs; tx <= xe; tx++) {
        ty = d - tx;
        sx = (tx - ty) * 16 - R.ox; sy = (tx + ty) * 8 - R.oy;
        if (sx < -48 || sx > VW + 48 || sy < -40 || sy > VH + 90) continue;
        i = ty * N + tx;
        var o = w.obj[i], b = w.bld[i];
        var bd2 = b ? w.buildings[b - 1] : null, edge2 = bd2 && (tx === bd2.x || ty === bd2.y || tx === bd2.x + bd2.w - 1 || ty === bd2.y + bd2.h - 1);
        if (R.up && b && b === R.playerB) {
          // standing upstairs: the outside of the ground floor, then the floor you are on
          if (edge2) { ctx.drawImage(S.walls[palOf(w, i) + wallKind(o, w.meta[i]) + (o === O.WALL ? 0 : w.variant[i])], sx - 16, sy - H); if (w.decor && w.decor[i]) drawWallTags(ctx, w.decor[i], tx, ty, H); }
          var uo = W1.obj[i];
          if (uo !== 0 && uo !== O.VOID) drawObject(G, ctx, i, uo, tx, ty, sx, sy - H, W1);
          continue;
        }
        if (roofed(b) && bd2.floors === 2 && W1) {
          var rf2 = roofOf(w, b);
          if (edge2) {
            ctx.drawImage(S.walls[palOf(w, i) + wallKind(o, w.meta[i]) + (o === O.WALL ? 0 : w.variant[i])], sx - 16, sy - H);
            if (w.meta[i] && w.meta[i].bar > 0) drawPlanks(ctx, sx, sy, w.variant[i], w.meta[i].bar, H, true);
            if (w.decor && w.decor[i]) drawWallTags(ctx, w.decor[i], tx, ty, H);
            var u2 = W1.obj[i];
            ctx.drawImage(S.walls[palOf(w, i) + wallKind(u2 === O.WINDOW ? u2 : O.WALL, W1.meta[i]) + (u2 === O.WINDOW ? W1.variant[i] : 0) + 'r' + rf2.col], sx - 16, sy - 2 * H);
          } else {
            ctx.drawImage(S.roofs[rf2.col][rf2.flat ? 3 : 0], sx - 16, sy - 2 * H);
            if (w.decor && w.decor[i]) drawRoofTags(ctx, w, w.decor[i], tx, ty, 2 * H);
          }
          continue;
        }
        if (roofed(b)) {
          var rf = roofOf(w, b);
          if (o === O.WALL || o === O.DOOR || o === O.WINDOW) {
            var m = w.meta[i];
            var key = palOf(w, i) + wallKind(o, m) + (o === O.WALL ? 0 : w.variant[i]) + 'r' + rf.col;
            ctx.drawImage(S.walls[key], sx - 16, sy - H);
            if (m && m.bar > 0) drawPlanks(ctx, sx, sy, w.variant[i], m.bar, H, true);
            if (w.decor && w.decor[i]) drawWallTags(ctx, w.decor[i], tx, ty, H);
          } else {
            var bd = w.buildings[b - 1];
            var part;
            if (rf.flat) part = (tx === bd.x + 1 || ty === bd.y + 1 || tx === bd.x + bd.w - 2 || ty === bd.y + bd.h - 2) ? 4 : 3;
            else {
              var mid = rf.ridgeAlongX ? (bd.y + bd.y + bd.h - 1) / 2 : (bd.x + bd.x + bd.w - 1) / 2;
              var dist = Math.abs((rf.ridgeAlongX ? ty : tx) - mid);
              part = dist < 0.6 ? 1 : ((rf.ridgeAlongX ? ty : tx) > mid ? 2 : 0);
            }
            ctx.drawImage(S.roofs[rf.col][part], sx - 16, sy - H);
            if (w.decor && w.decor[i]) drawRoofTags(ctx, w, w.decor[i], tx, ty, H);
          }
          continue;
        }
        if (o !== 0) drawObject(G, ctx, i, o, tx, ty, sx, sy, w);
      }
      var bk = R.buckets[d - d0];
      if (bk.length > 1) bk.sort(function (a, c) { return (a.x + a.y) - (c.x + c.y); });
      for (k = 0; k < bk.length; k++) drawEnt(G, ctx, bk[k]);
    }

    // the player is never lost behind a wall: a faint silhouette on top
    if (!p.dead) {
      var ps = toScreen(p.x, p.y);
      ps[1] -= R.up ? H : 0;
      if (!p.asleep && !(p.driving)) {
        ctx.globalAlpha = 0.28;
        DD.Actors.human(ctx, ps[0], ps[1], DD.Actors.playerLook(G));
        ctx.globalAlpha = 1;
      }
    }

    // target highlight
    var t = DD.Building.target(G);
    R.hover = t;
    if (t && t.kind === 'tile' && !p.dead && !p.asleep) {
      var hs = toScreen(t.x, t.y);
      if (R.up) hs[1] -= H;
      ctx.strokeStyle = 'rgba(232,220,180,0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hs[0] + 0.5, hs[1] + 0.5); ctx.lineTo(hs[0] + 16.5, hs[1] + 8.5);
      ctx.lineTo(hs[0] + 0.5, hs[1] + 16.5); ctx.lineTo(hs[0] - 15.5, hs[1] + 8.5); ctx.closePath();
      ctx.stroke();
    }

    DD.Lighting.draw(G, ctx, R, fx);
    fx.draw(G, ctx, R, dt);
    drawAim(G, ctx, input);
  }

  function drawObject(G, ctx, i, o, tx, ty, sx, sy, wArg) {
    var w = wArg || G.world, S = DD.Sprites.S, m, key, sp;
    var p = G.player;
    if (o === O.WALL || o === O.DOOR || o === O.WINDOW) {
      m = w.meta[i];
      var pal = palOf(w, i), orient = o === O.WALL ? 0 : w.variant[i];
      key = pal + wallKind(o, m) + orient;
      var cut = R.playerB && w.bld[i] === R.playerB && tx + ty > Math.floor(p.x) + Math.floor(p.y);
      // walls just in front of the player outside get cut down too, so you can see yourself
      if (!cut && !R.playerB && w.bld[i]) {
        var dx = tx + 0.5 - p.x, dy = ty + 0.5 - p.y;
        if (dx + dy > 0 && dx + dy < 3 && Math.abs(dx - dy) < 2.2) cut = true;
      }
      if (cut) {
        ctx.drawImage(S.stubs[key], sx - 16, sy - 5);
        if (m && m.bar > 0) drawPlanks(ctx, sx, sy, orient, Math.min(m.bar, 1), 6, false);
      } else {
        ctx.drawImage(S.walls[key], sx - 16, sy - H);
        if (m && m.bar > 0) drawPlanks(ctx, sx, sy, orient, m.bar, H, false);
        if (w.decor && w.decor[i]) drawWallTags(ctx, w.decor[i], tx, ty, H);
      }
      return;
    }
    if (o === O.TREE) {
      sp = S.trees[(w.variant[i] & 7) === 4 ? 4 : w.variant[i] & 3];
      // trees in front of the player go see-through
      var tdx = tx + 0.5 - p.x, tdy = ty + 0.5 - p.y;
      var fade = tdx + tdy > 0 && tdx + tdy < 4 && Math.abs(tdx - tdy) < 2.5;
      if (fade) ctx.globalAlpha = 0.45;
      ctx.drawImage(sp.c, sx - sp.ax, sy + 8 - sp.ay);
      ctx.globalAlpha = 1;
      return;
    }
    if (o === O.BUSH) { sp = S.bushes[w.variant[i] & 1]; ctx.drawImage(sp.c, sx - sp.ax, sy + 8 - sp.ay); return; }
    if (o === O.CAR) {
      var v = w.variant[i];
      if (!(v & 2)) return;               // drawn from its second tile
      var dir = v & 1, col = (v >> 2) & 3;
      sp = S.cars[dir + '_' + col + ((v & 16) ? 'b' : '')];
      var axs = dir === 0 ? sx - 16 : sx + 16, ays = dir === 0 ? sy - 8 : sy - 8;
      ctx.drawImage(sp.c, axs - sp.ax, ays - sp.ay);
      return;
    }
    if (o === O.LAMP) {
      sp = S.lamp[G.power && DD.Time.daylight(G) < 0.7 ? 1 : 0];
      ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay);
      return;
    }
    if (o === O.FENCE) { sp = S.fence[w.variant[i] & 1]; ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay); return; }
    if (o === O.BENCH) { sp = S.bench[w.variant[i] & 1]; ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay); return; }
    if (o === O.CAMPFIRE) { drawFire(G, ctx, i, sx, sy); return; }
    if (o === O.BARRIER) { sp = S.barrier[w.variant[i] & 1]; ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay); return; }
    if (o === O.SANDBAG) { sp = S.sandbag[w.variant[i] & 1]; ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay); return; }
    if (o === O.STAIRS) { sp = S.stairs; ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay); return; }
    sp = S.props[o];
    if (sp) {
      ctx.drawImage(sp.c, sx - sp.ax, sy - sp.ay);
      m = w.meta[i];
      if (m && m.t === 'con' && m.items && m.items.length === 0) {
        // searched and empty: a small mark
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(sx - 2, sy + 6, 4, 2);
      }
    }
  }

  function drawFire(G, ctx, i, sx, sy) {
    var m = G.world.meta[i], t = R.time;
    ctx.fillStyle = '#4a4a46';
    for (var k = 0; k < 8; k++) {
      var a = k / 8 * Math.PI * 2;
      ctx.fillRect(Math.round(sx + Math.cos(a) * 8) - 1, Math.round(sy + 8 + Math.sin(a) * 4) - 1, 3, 2);
    }
    ctx.fillStyle = '#3a2614'; ctx.fillRect(sx - 6, sy + 6, 12, 3); ctx.fillRect(sx - 2, sy + 4, 4, 6);
    if (m && m.fuel > 0) {
      var fl = [['#ff9a2a', 7], ['#ffd24a', 4], ['#fff2b0', 2]];
      for (var j = 0; j < fl.length; j++) {
        for (var q = 0; q < 4; q++) {
          var hgt = fl[j][1] + Math.sin(t * 13 + q * 1.7 + j) * 2.5 + 3;
          ctx.fillStyle = fl[j][0];
          ctx.fillRect(Math.round(sx - 4 + q * 2 + j), Math.round(sy + 7 - hgt), 2, Math.round(hgt));
        }
      }
    }
  }

  function drawEnt(G, ctx, en) {
    var s = toScreen(en.x, en.y);
    if (en.lift) {
      s[1] -= en.lift;
      ctx.fillStyle = 'rgba(10,8,18,0.35)'; ctx.beginPath(); ctx.ellipse(s[0] + 1, s[1], en.big ? 8 : 6, 2.5, 0, 0, 6.29); ctx.fill();
    }
    if (en.kind === 'car') {
      var car = en.e, kk = ((Math.round(car.ang / (Math.PI * 2) * 16) % 16) + 16) % 16;
      var spc = DD.Sprites.S.drive[(car.hp <= 0 ? 'b' : car.col) + '_' + kk];
      var shake = car.engine ? (Math.random() < 0.5 ? 0 : 1) * (Math.abs(car.speed) < 0.5 ? 1 : 0) : 0;
      ctx.drawImage(spc.c, Math.round(s[0]) - spc.ax, Math.round(s[1]) - spc.ay - shake);
      return;
    }
    if (en.kind === 'lure') {
      ctx.fillStyle = '#120d0b'; ctx.fillRect(Math.round(s[0]) - 3, Math.round(s[1]) - 4, 7, 5);
      ctx.fillStyle = '#3a3a3a'; ctx.fillRect(Math.round(s[0]) - 2, Math.round(s[1]) - 3, 5, 3);
      if (Math.floor(R.time * 4) % 2) { ctx.fillStyle = '#ff3a2a'; ctx.fillRect(Math.round(s[0]), Math.round(s[1]) - 4, 1, 1); }
      return;
    }
    if (en.kind === 'player') {
      var p = en.e;
      if (p.dead) { ctx.fillStyle = '#3a0909'; ctx.fillRect(Math.round(s[0]) - 10, Math.round(s[1]) - 2, 20, 5); DD.Actors.corpse(ctx, s[0], s[1], null, 0, 0, true); return; }
      if (p.driving) return;
      if (p.asleep) { var lk = en.look; lk.down = true; DD.Actors.human(ctx, s[0], s[1], lk); return; }
      DD.Actors.human(ctx, s[0], s[1], en.look);
    } else {
      var z = en.e;
      var cl = z.climb;
      var lift = cl ? Math.sin(Math.min(1, cl.t / cl.dur) * Math.PI) * 6 : 0;
      DD.Actors.human(ctx, s[0], s[1] - lift, en.look);
    }
  }

  function drawAim(G, ctx, input) {
    var p = G.player;
    if (p.dead || p.asleep || !input) return;
    var e = p.equip.hand, d = e ? DD.Items.ITEMS[e.id] : null;
    if (input.aim) {
      var ps = toScreen(p.x, p.y - 0.0);
      if (d && d.gun) {
        var rng = d.gun.range;
        ctx.fillStyle = 'rgba(255,90,60,0.55)';
        for (var t = 1; t < rng; t += 0.5) {
          var wx = p.x + Math.cos(p.aim) * t, wy = p.y + Math.sin(p.aim) * t;
          if (World.opaque(G.world, Math.floor(wx), Math.floor(wy))) break;
          var s = toScreen(wx, wy);
          ctx.fillRect(Math.round(s[0]), Math.round(s[1]) - 10, 1, 1);
        }
      } else {
        var reach = d && d.melee ? d.melee.reach : DD.Combat.FIST.reach;
        ctx.strokeStyle = 'rgba(232,220,180,0.4)';
        ctx.beginPath();
        for (var a = -0.96; a <= 0.96; a += 0.12) {
          var ax = p.x + Math.cos(p.aim + a) * (reach + 0.28), ay = p.y + Math.sin(p.aim + a) * (reach + 0.28);
          var as = toScreen(ax, ay);
          if (a === -0.96) ctx.moveTo(as[0], as[1]); else ctx.lineTo(as[0], as[1]);
        }
        ctx.stroke();
      }
      void ps;
    }
  }

  function aimLift() { return R.up ? H : 0; }

  DD.View = { aimLift: aimLift, R: R, init: init, draw: draw, toScreen: toScreen, toWorld: toWorld, updateCamera: updateCamera,
    snapCamera: snapCamera, visible: visible };
})(typeof window !== 'undefined' ? window : globalThis);
