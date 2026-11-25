// Darkness and light. A darkness layer is painted per tile (outdoor,
// indoor, out of sight) and lights are cut out of it, then warm glows are
// added on top. The flashlight beam is ray-cast so walls stop it.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, O = DD.T.O, World = DD.World;
  var VW = C.VW, VH = C.VH;

  var dark = null, dctx = null, vignette = null;
  var LEVELS = 14, paths = [];
  var TILE_PX = 22.6;

  function ensure() {
    if (dark) return;
    dark = document.createElement('canvas'); dark.width = VW; dark.height = VH;
    dctx = dark.getContext('2d');
    vignette = document.createElement('canvas'); vignette.width = VW; vignette.height = VH;
    var v = vignette.getContext('2d');
    var g = v.createRadialGradient(VW / 2, VH / 2, VH * 0.35, VW / 2, VH / 2, VW * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.42)');
    v.fillStyle = g; v.fillRect(0, 0, VW, VH);
  }

  function hole(ctx, sx, sy, rTiles, strength) {
    if (sx < -rTiles * TILE_PX || sx > VW + rTiles * TILE_PX || sy < -rTiles * 12 || sy > VH + rTiles * 12) return;
    var r = rTiles * TILE_PX;
    ctx.save();
    ctx.translate(sx, sy); ctx.scale(1, 0.5);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
    g.addColorStop(0.55, 'rgba(0,0,0,' + (strength * 0.65) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  function glow(ctx, sx, sy, rTiles, col, a) {
    var r = rTiles * TILE_PX;
    if (sx < -r || sx > VW + r || sy < -r || sy > VH + r) return;
    ctx.save();
    ctx.translate(sx, sy); ctx.scale(1, 0.5);
    var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(' + col + ',' + a + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }

  // The flashlight beam as a polygon of ray hits, in screen space.
  function beam(G, R) {
    var p = G.player, w = G.world;
    var pts = [], half = 0.42, n = 22, len = 10;
    var ps = DD.View.toScreen(p.x, p.y);
    pts.push(ps);
    for (var k = 0; k <= n; k++) {
      var a = p.aim - half + (k / n) * half * 2;
      var c = Math.cos(a), s = Math.sin(a), t = 0.3, x = p.x, y = p.y;
      for (; t < len; t += 0.3) {
        x = p.x + c * t; y = p.y + s * t;
        if (World.opaque(w, Math.floor(x), Math.floor(y))) { t += 0.5; x = p.x + c * t; y = p.y + s * t; break; }
      }
      pts.push(DD.View.toScreen(x, y));
    }
    if (R.up) for (var q = 0; q < pts.length; q++) pts[q][1] -= C.WALL_H;
    return pts;
  }

  function carBeam(G, car) {
    var w = G.world, pts = [], half = 0.35, n = 16, len = 12;
    var fx0 = car.x + Math.cos(car.ang) * 0.95, fy0 = car.y + Math.sin(car.ang) * 0.95;
    pts.push(DD.View.toScreen(fx0, fy0));
    for (var k = 0; k <= n; k++) {
      var a = car.ang - half + (k / n) * half * 2, c = Math.cos(a), s = Math.sin(a), t = 0.3, x = fx0, y = fy0;
      for (; t < len; t += 0.35) { x = fx0 + c * t; y = fy0 + s * t; if (World.opaque(w, Math.floor(x), Math.floor(y))) break; }
      pts.push(DD.View.toScreen(x, y));
    }
    return pts;
  }

  function draw(G, ctx, R, fx) {
    ensure();
    var w = G.levels ? G.levels[0] : G.world, N = w.size, p = G.player, b = R.bounds;
    var L = DD.Time.daylight(G), rain = G.weather.rain;
    var outA = (1 - L) * 0.82 + rain * 0.1;
    var inA = Math.min(0.97, 0.16 + (1 - L) * 0.8 + rain * 0.05);
    var inside = R.playerB !== 0;

    dctx.globalCompositeOperation = 'source-over';
    dctx.clearRect(0, 0, VW, VH);
    var k;
    for (k = 0; k < LEVELS; k++) paths[k] = new Path2D();
    var d0 = b.x0 + b.y0, d1 = b.x1 + b.y1, tx, ty, d;
    for (d = d0; d <= d1; d++) {
      var xa = Math.max(b.x0, d - b.y1), xb = Math.min(b.x1, d - b.y0);
      for (tx = xa; tx <= xb; tx++) {
        ty = d - tx;
        var sx = (tx - ty) * 16 - R.ox, sy = (tx + ty) * 8 - R.oy;
        if (sx < -34 || sx > VW + 34 || sy < -40 || sy > VH + 20) continue;
        var i = ty * N + tx, bi = w.bld[i];
        var a = (bi && bi === R.playerB) ? inA : outA;
        if (R.up && !(bi && bi === R.playerB)) a = a + (1 - a) * 0.3;     // from upstairs: the street below, evenly dim
        else if (!(R.vis[i] === R.visStamp)) {
          if (!(bi && bi !== R.playerB)) a = a + (1 - a) * (inside ? 0.45 : 0.28);
        }
        var lv = Math.min(LEVELS - 1, Math.round(a * (LEVELS - 1)));
        if (lv <= 0) continue;
        var path = paths[lv];
        if (R.up && bi && bi === R.playerB) sy -= C.WALL_H;
        path.moveTo(sx, sy - 0.5); path.lineTo(sx + 16.5, sy + 8); path.lineTo(sx, sy + 16.5); path.lineTo(sx - 16.5, sy + 8);
        path.closePath();
      }
    }
    var tint = L < 0.5 ? '6,9,20' : '8,8,12';
    for (k = 1; k < LEVELS; k++) {
      dctx.fillStyle = 'rgba(' + tint + ',' + (k / (LEVELS - 1)).toFixed(3) + ')';
      dctx.fill(paths[k]);
    }

    // cut the lights out
    dctx.globalCompositeOperation = 'destination-out';
    var ps = DD.View.toScreen(p.x, p.y);
    if (R.up) ps[1] -= C.WALL_H;
    if (!p.dead) hole(dctx, ps[0], ps[1] - 6, p.asleep ? 1.5 : 2.6, 0.55);
    var lampsOn = G.power && L < 0.75;
    var lampList = [];
    if (lampsOn) {
      for (k = 0; k < w.lamps.length; k++) {
        var li = w.lamps[k], lx = li % N, ly = (li - lx) / N;
        if (lx < b.x0 - 6 || lx > b.x1 + 6 || ly < b.y0 - 6 || ly > b.y1 + 6) continue;
        var ls = DD.View.toScreen(lx + 0.5, ly + 0.5);
        hole(dctx, ls[0], ls[1], 6, 0.85 * (1 - L));
        lampList.push(ls);
      }
    }
    var fires = [];
    for (k = 0; k < w.placed.length; k++) {
      var fi = w.placed[k];
      var fo = w.obj[fi];
      var fxx = fi % N, fyy = (fi - fxx) / N;
      if (fxx < b.x0 - 6 || fxx > b.x1 + 6 || fyy < b.y0 - 6 || fyy > b.y1 + 6) continue;
      if (fo === O.CAMPFIRE && w.meta[fi] && w.meta[fi].fuel > 0) {
        var fs = DD.View.toScreen(fxx + 0.5, fyy + 0.5);
        var fl = 1 + Math.sin(R.time * 9 + fi) * 0.06 + Math.sin(R.time * 23) * 0.04;
        hole(dctx, fs[0], fs[1], 5.5 * fl, 0.95);
        fires.push([fs, fl]);
      } else if (fo === O.DROP) {
        var ds = DD.View.toScreen(fxx + 0.5, fyy + 0.5);
        hole(dctx, ds[0], ds[1], 2.2, 0.6);
        fires.push([ds, 0.4, true]);
      }
    }
    var beamPts = null;
    if (p.light && !p.dead && !p.asleep) {
      beamPts = beam(G, R);
      dctx.save();
      dctx.translate(ps[0], ps[1] - 4); dctx.scale(1, 0.5);
      var gr = dctx.createRadialGradient(0, 0, 4, 0, 0, 10 * TILE_PX);
      gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.7, 'rgba(0,0,0,0.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = gr;
      dctx.beginPath();
      dctx.moveTo(0, 0);
      for (k = 1; k < beamPts.length; k++) dctx.lineTo(beamPts[k][0] - ps[0], (beamPts[k][1] - ps[1] + 4) * 2);
      dctx.closePath(); dctx.fill();
      dctx.restore();
      hole(dctx, ps[0], ps[1] - 6, 1.8, 0.5);
    }
    var cars = w.vehicles || [];
    for (k = 0; k < cars.length; k++) {
      var cv = cars[k];
      if (!cv.lights || !cv.engine) continue;
      var pts = carBeam(G, cv), cs0 = pts[0];
      dctx.save(); dctx.translate(cs0[0], cs0[1]); dctx.scale(1, 0.5);
      var cg = dctx.createRadialGradient(0, 0, 4, 0, 0, 12 * TILE_PX);
      cg.addColorStop(0, 'rgba(0,0,0,0.95)'); cg.addColorStop(0.7, 'rgba(0,0,0,0.7)'); cg.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = cg; dctx.beginPath(); dctx.moveTo(0, 0);
      for (var q = 1; q < pts.length; q++) dctx.lineTo(pts[q][0] - cs0[0], (pts[q][1] - cs0[1]) * 2);
      dctx.closePath(); dctx.fill(); dctx.restore();
    }
    for (k = 0; k < fx.flashes.length; k++) {
      var f = fx.flashes[k], s = DD.View.toScreen(f.x, f.y);
      hole(dctx, s[0], s[1], 7, Math.min(1, f.t / 0.07) * 0.9);
    }
    for (k = 0; k < G.lures.length; k++) {
      if (Math.floor(R.time * 4) % 2) { var lu = DD.View.toScreen(G.lures[k].x, G.lures[k].y); hole(dctx, lu[0], lu[1], 1.2, 0.6); }
    }

    ctx.drawImage(dark, 0, 0);

    // warm glows on top
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (k = 0; k < lampList.length; k++) glow(ctx, lampList[k][0], lampList[k][1], 4.5, '255,190,110', 0.13 * (1 - L));
    for (k = 0; k < fires.length; k++) {
      if (fires[k][2]) glow(ctx, fires[k][0][0], fires[k][0][1], 2.2, '255,60,40', 0.18 + 0.1 * Math.sin(R.time * 6));
      else glow(ctx, fires[k][0][0], fires[k][0][1], 5 * fires[k][1], '255,130,40', 0.22);
    }
    if (beamPts && L < 0.6) glow(ctx, ps[0], ps[1], 2, '255,240,200', 0.05);
    for (k = 0; k < fx.flashes.length; k++) {
      var ff = fx.flashes[k], fs2 = DD.View.toScreen(ff.x, ff.y);
      glow(ctx, fs2[0], fs2[1] - 8, 3, '255,200,120', Math.min(1, ff.t / 0.07) * 0.5);
    }
    ctx.restore();

    // colour of the hour
    var ph = DD.Time.hour(G);
    if (ph > 18.3 && ph < 21) { ctx.fillStyle = 'rgba(255,110,40,' + (0.09 * Math.sin((ph - 18.3) / 2.7 * Math.PI)).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (ph > 5.6 && ph < 8) { ctx.fillStyle = 'rgba(255,160,120,' + (0.07 * Math.sin((ph - 5.6) / 2.4 * Math.PI)).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (rain > 0.02) { ctx.fillStyle = 'rgba(60,70,90,' + (0.12 * rain).toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
    // the look of the place: drained colour with a cold teal cast (the Static Dawn grade)
    ctx.save();
    ctx.globalCompositeOperation = 'saturation';
    ctx.fillStyle = 'rgba(128,128,128,0.32)'; ctx.fillRect(0, 0, VW, VH);
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillStyle = 'rgba(52,104,128,0.42)'; ctx.fillRect(0, 0, VW, VH);
    ctx.restore();
    ctx.drawImage(vignette, 0, 0);
  }

  DD.Lighting = { draw: draw };
})(typeof window !== 'undefined' ? window : globalThis);
