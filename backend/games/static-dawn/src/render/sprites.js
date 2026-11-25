// Every image in the game, drawn in code once at start-up: ground tiles,
// wall and furniture blocks, trees, cars, corpses and the item icons.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, TG = DD.T.G, O = DD.T.O;
  var H = C.WALL_H;

  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function shade(hex, f) {
    var c = rgb(hex);
    return 'rgb(' + Math.min(255, Math.round(c[0] * f)) + ',' + Math.min(255, Math.round(c[1] * f)) + ',' + Math.min(255, Math.round(c[2] * f)) + ')';
  }

  // Hard alpha edges plus a little grit on every opaque pixel.
  function crisp(c, grit, seed) {
    var ctx = c.getContext('2d');
    var img = ctx.getImageData(0, 0, c.width, c.height), d = img.data;
    var rng = DD.Rng.create(seed || 7);
    for (var i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 110) { d[i + 3] = 0; continue; }
      d[i + 3] = 255;
      if (grit) {
        var n = (rng() - 0.5) * grit;
        d[i] = Math.max(0, Math.min(255, d[i] + n));
        d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
        d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // A one-pixel near-black outline around everything opaque: the house style
  // for props, trees and cars, so they read as drawn objects, not renders.
  var OUTLINE = [18, 13, 11];
  function outline(c, alpha) {
    var ctx = c.getContext('2d'), W = c.width, Hh = c.height;
    var img = ctx.getImageData(0, 0, W, Hh), d = img.data;
    var src = new Uint8Array(W * Hh), i, x, y;
    for (i = 0; i < W * Hh; i++) src[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    for (y = 0; y < Hh; y++) for (x = 0; x < W; x++) {
      i = y * W + x;
      if (src[i]) continue;
      if ((x > 0 && src[i - 1]) || (x < W - 1 && src[i + 1]) || (y > 0 && src[i - W]) || (y < Hh - 1 && src[i + W])) {
        d[i * 4] = OUTLINE[0]; d[i * 4 + 1] = OUTLINE[1]; d[i * 4 + 2] = OUTLINE[2]; d[i * 4 + 3] = alpha || 235;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // ---------- iso drawing helpers ----------
  // Coordinates are tile-local (0..1 per tile, may exceed for big things),
  // z is pixels up. (ox, oy) is where the tile's top vertex sits on the canvas.
  function Iso(ctx, ox, oy) {
    this.ctx = ctx; this.ox = ox; this.oy = oy;
  }
  Iso.prototype.P = function (x, y, z) {
    return [this.ox + (x - y) * 16, this.oy + (x + y) * 8 - (z || 0)];
  };
  Iso.prototype.quad = function (a, b, c, d, fill) {
    var ctx = this.ctx;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]);
    ctx.closePath(); ctx.fill();
  };
  // A box. cols: [top, left (+y face), right (+x face)]
  Iso.prototype.box = function (x0, y0, x1, y1, z0, z1, cols) {
    var P = this.P.bind(this);
    this.quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), cols[1]);
    this.quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), cols[2]);
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), cols[0]);
  };
  // A rectangle painted on the +y face (y = yy) between x0..x1 and z0..z1.
  Iso.prototype.onLeft = function (yy, x0, x1, z0, z1, fill) {
    var P = this.P.bind(this);
    this.quad(P(x0, yy, z0), P(x1, yy, z0), P(x1, yy, z1), P(x0, yy, z1), fill);
  };
  // On the +x face (x = xx) between y0..y1.
  Iso.prototype.onRight = function (xx, y0, y1, z0, z1, fill) {
    var P = this.P.bind(this);
    this.quad(P(xx, y0, z0), P(xx, y1, z0), P(xx, y1, z1), P(xx, y0, z1), fill);
  };
  Iso.prototype.onTop = function (x0, y0, x1, y1, z, fill) {
    var P = this.P.bind(this);
    this.quad(P(x0, y0, z), P(x1, y0, z), P(x1, y1, z), P(x0, y1, z), fill);
  };

  function boxCols(hex) { return [shade(hex, 1.12), shade(hex, 0.78), shade(hex, 0.6)]; }

  // ---------- ground ----------
  var GROUND = {};
  GROUND[TG.GRASS] = '#4a5a32'; GROUND[TG.FOREST] = '#334224'; GROUND[TG.DIRT] = '#5e4c37';
  GROUND[TG.ROAD] = '#323337'; GROUND[TG.ROAD_LX] = '#323337'; GROUND[TG.ROAD_LY] = '#323337';
  GROUND[TG.PAVE] = '#6c6a64'; GROUND[TG.LOT] = '#3b3c3f'; GROUND[TG.LOT_LINE] = '#3b3c3f';
  GROUND[TG.WOOD] = '#6e4c2f'; GROUND[TG.TILE] = '#8d8f88'; GROUND[TG.CONC] = '#5e5e5a';
  GROUND[TG.CARPET] = '#5b3a3c'; GROUND[TG.PATH] = '#6e604d'; GROUND[TG.ASH] = '#35312e';

  function groundTile(g, v) {
    var c = canvas(32, 16), ctx = c.getContext('2d');
    var img = ctx.createImageData(32, 16), d = img.data;
    var base = rgb(GROUND[g]);
    var rng = DD.Rng.create(g * 977 + v * 131 + 5);
    for (var py = 0; py < 16; py++) {
      for (var px = 0; px < 32; px++) {
        var sx = px + 0.5 - 16, sy = py + 0.5;
        var lx = (sx / 16 + sy / 8) / 2, ly = (sy / 8 - sx / 16) / 2;
        if (lx < 0 || ly < 0 || lx >= 1 || ly >= 1) continue;
        var f = 1 + (rng() - 0.5) * 0.14, add = [0, 0, 0];
        switch (g) {
          case TG.GRASS: case TG.FOREST:
            if (rng() < 0.12) f *= 1.22;
            if (rng() < 0.08) f *= 0.75;
            if (g === TG.GRASS && v === 3 && rng() < 0.015) add = [60, 50, -10];
            // dead, unmown patches
            if (g === TG.GRASS && v === 2 && Math.sin(lx * 7 + ly * 5) > 0.2) add = [26, 14, -6];
            if (g === TG.FOREST && rng() < 0.05) add = [10, -6, -8];
            break;
          case TG.DIRT: case TG.PATH:
            if (rng() < 0.1) f *= 0.8;
            if (rng() < 0.04) f *= 1.3;
            break;
          case TG.ROAD: case TG.ROAD_LX: case TG.ROAD_LY: case TG.LOT: case TG.LOT_LINE:
            f = 1 + (rng() - 0.5) * 0.18;
            if (v === 1 && Math.abs(lx - ly * 0.6 - 0.3) < 0.025) f *= 0.65;   // crack
            if (v === 2 && rng() < 0.03) f *= 0.6;
            if (g === TG.ROAD_LY && lx > 0.86) { add = [95, 80, 20]; f = 1 + (rng() - 0.5) * 0.3; }
            if (g === TG.ROAD_LX && ly > 0.86) { add = [95, 80, 20]; f = 1 + (rng() - 0.5) * 0.3; }
            if (g === TG.LOT_LINE && lx < 0.1) { add = [80, 80, 76]; }
            break;
          case TG.PAVE:
            if (lx < 0.06 || ly < 0.06) f *= 0.78;
            if (v === 2 && Math.abs(lx - 0.5) < 0.03 && ly > 0.3) f *= 0.8;
            break;
          case TG.WOOD:
            var pl = ly * 4;
            if (pl - Math.floor(pl) < 0.13) f *= 0.7;
            else f *= 0.92 + ((Math.floor(pl) * 7 + v) % 3) * 0.06;
            if (Math.abs(lx - ((Math.floor(pl) * 0.37 + v * 0.21) % 1)) < 0.02) f *= 0.75;
            break;
          case TG.TILE:
            if ((lx * 2) % 1 < 0.07 || (ly * 2) % 1 < 0.07) f *= 0.72;
            else if ((Math.floor(lx * 2) + Math.floor(ly * 2)) % 2) f *= 0.9;
            break;
          case TG.CONC:
            if (lx < 0.03 || ly < 0.03) f *= 0.82;
            if (rng() < 0.05) f *= 0.85;
            break;
          case TG.ASH:
            if (rng() < 0.12) f *= 0.6;
            if (rng() < 0.012) add = [90, 30, -10];
            if ((lx * 3) % 1 < 0.05) f *= 0.7;
            break;
          case TG.CARPET:
            if ((Math.floor(lx * 8) + Math.floor(ly * 8)) % 2) f *= 0.94;
            break;
        }
        var o = (py * 32 + px) * 4;
        d[o] = Math.max(0, Math.min(255, base[0] * f + add[0]));
        d[o + 1] = Math.max(0, Math.min(255, base[1] * f + add[1]));
        d[o + 2] = Math.max(0, Math.min(255, base[2] * f + add[2]));
        d[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // ---------- walls, doors, windows ----------
  // wall palettes: house siding, apartment brick, shop stucco, industrial metal
  var WALLS = [
    { face: '#8b8576', top: '#3a3631', trim: '#5c564c', kind: 'siding' },
    { face: '#7a4636', top: '#3b2a24', trim: '#5b3328', kind: 'brick' },
    { face: '#9b9a90', top: '#45443f', trim: '#4c5a5f', kind: 'stucco' },
    { face: '#5d665e', top: '#2f3431', trim: '#3c443e', kind: 'metal' },
    { face: '#3e3834', top: '#151312', trim: '#241f1c', kind: 'charred' }
  ];

  function wallTexture(iso, pal, h, faces) {
    var ctx = iso.ctx, k, line = shade(pal.face, 0.82);
    for (k = 0; k < faces.length; k++) {
      var f = faces[k];
      if (pal.kind === 'siding') {
        for (var z = 3; z < h; z += 4) f === 'L' ? iso.onLeft(1, 0, 1, z, z + 1, line) : iso.onRight(1, 0, 1, z, z + 1, line);
      } else if (pal.kind === 'brick') {
        for (var zb = 2; zb < h; zb += 3) f === 'L' ? iso.onLeft(1, 0, 1, zb, zb + 1, shade(pal.face, 0.75)) : iso.onRight(1, 0, 1, zb, zb + 1, shade(pal.face, 0.75));
      } else if (pal.kind === 'charred') {
        for (var q = 0; q < 6; q++) {
          var u0 = ((q * 37 + h) % 17) / 17;
          f === 'L' ? iso.onLeft(1, u0, u0 + 0.06, h * 0.35, h, '#1a1614') : iso.onRight(1, u0, u0 + 0.06, h * 0.35, h, '#1a1614');
        }
        f === 'L' ? iso.onLeft(1, 0, 1, h - 6, h, '#141110') : iso.onRight(1, 0, 1, h - 6, h, '#141110');
      } else if (pal.kind === 'metal') {
        for (var u = 0.06; u < 1; u += 0.125) f === 'L' ? iso.onLeft(1, u, u + 0.03, 0, h, line) : iso.onRight(1, u, u + 0.03, 0, h, line);
      } else {
        f === 'L' ? iso.onLeft(1, 0, 1, 0, 3, pal.trim) : iso.onRight(1, 0, 1, 0, 3, pal.trim);
      }
    }
    void ctx;
  }

  // kind: 'wall' | 'door' | 'doorOpen' | 'doorBroken' | 'win' | 'winOpen' | 'winBroken'
  // orient 0: wall runs along x (opening on the +y face), 1: along y (+x face)
  function wallBlock(palI, kind, orient, h, roof) {
    var pal = WALLS[palI];
    var c = canvas(32, 16 + h), ctx = c.getContext('2d');
    var iso = new Iso(ctx, 16, h);
    var cols = [roof || pal.top, shade(pal.face, 0.95), shade(pal.face, 0.72)];
    iso.box(0, 0, 1, 1, 0, h, cols);
    wallTexture(iso, pal, h, ['L', 'R']);
    var on = orient === 0 ? function (a, b, z0, z1, f) { iso.onLeft(1, a, b, z0, z1, f); }
      : function (a, b, z0, z1, f) { iso.onRight(1, a, b, z0, z1, f); };
    var zTop = Math.min(h, h * 0.86);
    if (h > 8) {
      if (kind === 'door' || kind === 'doorOpen' || kind === 'doorBroken') {
        on(0.12, 0.88, 0, zTop, '#2a2420');
        if (kind === 'door') {
          on(0.17, 0.83, 0, zTop - 2, '#6a4528');
          on(0.22, 0.78, zTop * 0.55, zTop - 5, '#5a3a22');
          on(0.22, 0.78, 3, zTop * 0.45, '#5a3a22');
          on(0.7, 0.75, zTop * 0.45, zTop * 0.5, '#c9b46a');
        } else if (kind === 'doorOpen') {
          on(0.12, 0.88, 0, zTop, '#15120f');
          on(0.12, 0.2, 0, zTop - 1, '#6a4528');
        } else {
          on(0.12, 0.88, 0, zTop, '#15120f');
          on(0.14, 0.3, 0, zTop * 0.6, '#5d3d24');
          on(0.6, 0.86, zTop * 0.3, zTop * 0.8, '#4d321e');
        }
      } else if (kind === 'win' || kind === 'winOpen' || kind === 'winBroken') {
        var z0 = h * 0.33, z1 = h * 0.8;
        on(0.14, 0.86, z0 - 2, z1 + 1, '#d8d2c0');
        if (kind === 'win') {
          on(0.2, 0.8, z0, z1 - 1, '#3e5866');
          on(0.24, 0.42, z0 + 3, z1 - 3, '#6f8f9c');
          on(0.49, 0.51, z0, z1 - 1, '#d8d2c0');
        } else if (kind === 'winOpen') {
          on(0.2, 0.8, z0, z1 - 1, '#111416');
          on(0.2, 0.8, z1 - 5, z1 - 1, '#3e5866');
        } else {
          on(0.2, 0.8, z0, z1 - 1, '#0e1012');
          on(0.2, 0.32, z0, z0 + 6, '#5b7a87');
          on(0.6, 0.8, z1 - 7, z1 - 1, '#5b7a87');
          on(0.36, 0.44, z0, z0 + 3, '#5b7a87');
        }
      }
    } else if (kind !== 'wall') {
      // cutaway stub: a hint of what is there
      var hint = kind.indexOf('door') === 0 ? '#6a4528' : '#6f8f9c';
      iso.onTop(orient === 0 ? 0.15 : 0.3, orient === 0 ? 0.3 : 0.15, orient === 0 ? 0.85 : 0.7, orient === 0 ? 0.7 : 0.85, h, hint);
    }
    return crisp(c, 10, palI * 31 + h);
  }

  // ---------- roofs ----------
  var ROOFS = ['#5a2f2a', '#3d4048', '#4b3b2e', '#2f3b3a', '#555049', '#2a2522'];
  function roofTile(col, part, flat, burnt) {
    // part: 0 = plain, 1 = ridge, 2 = eave edge darker
    var c = canvas(32, 16), ctx = c.getContext('2d');
    var iso = new Iso(ctx, 16, 0);
    var f = part === 2 ? 0.8 : 1;
    iso.onTop(0, 0, 1, 1, 0, shade(col, f));
    if (flat) {
      iso.onTop(0.05, 0.05, 0.95, 0.95, 0, shade(col, f * 1.08));
    } else {
      for (var s = 0.25; s < 1; s += 0.25) iso.onTop(0, s, 1, s + 0.06, 0, shade(col, f * 0.82));
      if (part === 1) iso.onTop(0, 0.42, 1, 0.58, 0, shade(col, 1.3));
    }
    if (burnt) {
      // the roof has fallen in: black holes and bare rafters
      if (part !== 1) iso.onTop(0.15, 0.2, 0.75, 0.8, 0, '#0a0908');
      for (var b = 0.1; b < 1; b += 0.3) iso.onTop(b, 0, b + 0.07, 1, 0, '#3a2a1e');
      iso.onTop(0.55, 0.05, 0.9, 0.3, 0, '#4a3a2a');
    }
    return crisp(c, 14, part + 3);
  }

  // ---------- furniture and props ----------
  function prop(draw, w, h, ax, ay, seed) {
    var c = canvas(w, h), ctx = c.getContext('2d');
    var iso = new Iso(ctx, ax, ay);
    draw(iso, ctx);
    return { c: outline(crisp(c, 9, seed || 3)), ax: ax, ay: ay };
  }

  function furniture() {
    var S = {};
    var WOOD = '#6b4a30', DWOOD = '#4a3322', WHITE = '#c9c6bc', METAL = '#6e7377';
    S[O.CUPBOARD] = prop(function (iso) {
      iso.box(0.08, 0.08, 0.92, 0.92, 0, 15, boxCols(WOOD));
      iso.onLeft(0.92, 0.48, 0.52, 1, 14, shade(WOOD, 0.5));
      iso.onRight(0.92, 0.48, 0.52, 1, 14, shade(WOOD, 0.4));
      iso.onTop(0.08, 0.08, 0.92, 0.92, 15, '#8a8070');
    }, 32, 34, 16, 18, 11);
    S[O.FRIDGE] = prop(function (iso) {
      iso.box(0.1, 0.1, 0.9, 0.9, 0, 26, boxCols(WHITE));
      iso.onLeft(0.9, 0.1, 0.9, 16, 17, shade(WHITE, 0.55));
      iso.onLeft(0.9, 0.75, 0.8, 18, 24, '#555');
      iso.onLeft(0.9, 0.75, 0.8, 6, 14, '#555');
    }, 32, 44, 16, 28, 12);
    S[O.WARDROBE] = prop(function (iso) {
      iso.box(0.06, 0.12, 0.94, 0.88, 0, 28, boxCols(DWOOD));
      iso.onLeft(0.88, 0.48, 0.52, 1, 27, '#20160f');
      iso.onRight(0.94, 0.48, 0.52, 1, 27, '#20160f');
      iso.onLeft(0.88, 0.4, 0.45, 13, 16, '#b49a5a');
    }, 32, 46, 16, 30, 13);
    S[O.DESK] = prop(function (iso) {
      iso.box(0.1, 0.1, 0.9, 0.9, 0, 11, boxCols(WOOD));
      iso.onTop(0.1, 0.1, 0.9, 0.9, 11, '#8a6643');
      iso.onTop(0.25, 0.25, 0.5, 0.5, 11, '#d8d2c0');
      iso.onLeft(0.9, 0.2, 0.5, 3, 9, shade(WOOD, 0.55));
    }, 32, 30, 16, 14, 14);
    S[O.SHELF] = prop(function (iso) {
      iso.box(0.12, 0.12, 0.88, 0.88, 0, 24, boxCols(METAL));
      var cols = ['#a33a2a', '#c9a24a', '#3c6a8a', '#6a8a3c', '#d8d2c0'];
      for (var k = 0; k < 3; k++) {
        var z = 3 + k * 7;
        iso.onLeft(0.88, 0.14, 0.86, z, z + 5, '#26282a');
        iso.onRight(0.88, 0.14, 0.86, z, z + 5, '#1d1f20');
        for (var j = 0; j < 3; j++) iso.onLeft(0.88, 0.18 + j * 0.24, 0.34 + j * 0.24, z, z + 4, cols[(k * 3 + j) % 5]);
        for (var q = 0; q < 2; q++) iso.onRight(0.88, 0.2 + q * 0.35, 0.42 + q * 0.35, z, z + 4, cols[(k + q * 2 + 1) % 5]);
      }
    }, 32, 42, 16, 26, 15);
    S[O.LOCKER] = prop(function (iso) {
      iso.box(0.15, 0.1, 0.85, 0.9, 0, 28, boxCols('#4f5d45'));
      for (var k = 0; k < 3; k++) iso.onLeft(0.9, 0.3, 0.7, 20 + k * 2, 21 + k * 2, '#2a3125');
      iso.onLeft(0.9, 0.7, 0.75, 10, 14, '#aaa');
    }, 32, 46, 16, 30, 16);
    S[O.CRATE] = prop(function (iso) {
      iso.box(0.12, 0.12, 0.88, 0.88, 0, 14, boxCols('#7a5d3a'));
      iso.onLeft(0.88, 0.12, 0.88, 6, 8, '#5a4428');
      iso.onRight(0.88, 0.12, 0.88, 6, 8, '#4a3820');
      iso.onTop(0.12, 0.45, 0.88, 0.55, 14, '#5a4428');
    }, 32, 32, 16, 16, 17);
    S[O.MEDCAB] = prop(function (iso) {
      iso.box(0.2, 0.2, 0.8, 0.8, 8, 22, boxCols(WHITE));
      iso.onLeft(0.8, 0.44, 0.56, 11, 19, '#b02a2a');
      iso.onLeft(0.8, 0.36, 0.64, 14, 16, '#b02a2a');
    }, 32, 42, 16, 26, 18);
    S[O.COUNTER] = prop(function (iso) {
      iso.box(0.05, 0.05, 0.95, 0.95, 0, 13, boxCols('#5d5348'));
      iso.onTop(0.05, 0.05, 0.95, 0.95, 13, '#3a3836');
      iso.onTop(0.3, 0.3, 0.6, 0.6, 13, '#5a6e5a');
    }, 32, 32, 16, 16, 19);
    S[O.BED] = prop(function (iso) {
      iso.box(0.05, 0.05, 0.95, 0.95, 0, 7, boxCols('#4a3322'));
      iso.onTop(0.08, 0.08, 0.92, 0.92, 7, '#c8c2b2');
      iso.onTop(0.08, 0.4, 0.92, 0.92, 7, '#4a5d7a');
      iso.box(0.15, 0.1, 0.85, 0.32, 7, 10, boxCols('#e2ddd0'));
    }, 32, 30, 16, 14, 20);
    S[O.SOFA] = prop(function (iso) {
      iso.box(0.08, 0.1, 0.92, 0.9, 0, 7, boxCols('#5a4a6a'));
      iso.box(0.08, 0.1, 0.92, 0.32, 7, 14, boxCols('#4e4060'));
      iso.box(0.08, 0.32, 0.25, 0.9, 7, 10, boxCols('#4e4060'));
    }, 32, 34, 16, 18, 21);
    S[O.TABLE] = prop(function (iso) {
      iso.box(0.18, 0.18, 0.26, 0.26, 0, 9, boxCols(DWOOD));
      iso.box(0.74, 0.74, 0.82, 0.82, 0, 9, boxCols(DWOOD));
      iso.box(0.74, 0.18, 0.82, 0.26, 0, 9, boxCols(DWOOD));
      iso.box(0.18, 0.74, 0.26, 0.82, 0, 9, boxCols(DWOOD));
      iso.box(0.12, 0.12, 0.88, 0.88, 9, 11, boxCols('#7a5838'));
    }, 32, 30, 16, 14, 22);
    S[O.STOVE] = prop(function (iso) {
      iso.box(0.1, 0.1, 0.9, 0.9, 0, 14, boxCols('#b9b5aa'));
      iso.onTop(0.1, 0.1, 0.9, 0.9, 14, '#2a2a2a');
      iso.onTop(0.2, 0.2, 0.4, 0.4, 14, '#555');
      iso.onTop(0.6, 0.6, 0.8, 0.8, 14, '#555');
      iso.onLeft(0.9, 0.2, 0.8, 3, 10, '#3a3a3a');
    }, 32, 32, 16, 16, 23);
    S[O.TOILET] = prop(function (iso) {
      iso.box(0.3, 0.2, 0.7, 0.4, 0, 14, boxCols(WHITE));
      iso.box(0.3, 0.4, 0.7, 0.8, 0, 6, boxCols(WHITE));
      iso.onTop(0.36, 0.46, 0.64, 0.74, 6, '#7f8c90');
    }, 32, 32, 16, 16, 24);
    S[O.PUMP] = prop(function (iso) {
      iso.box(0.25, 0.3, 0.75, 0.7, 0, 24, boxCols('#a8322a'));
      iso.onLeft(0.7, 0.32, 0.68, 14, 20, '#20242a');
      iso.box(0.2, 0.25, 0.8, 0.75, 24, 26, boxCols('#ddd'));
    }, 32, 42, 16, 26, 25);
    S[O.BIN] = prop(function (iso) {
      iso.box(0.25, 0.25, 0.75, 0.75, 0, 12, boxCols('#2f4a35'));
      iso.box(0.22, 0.22, 0.78, 0.78, 12, 14, boxCols('#243a29'));
    }, 32, 30, 16, 16, 26);
    S[O.DROP] = prop(function (iso) {
      iso.box(0.08, 0.08, 0.92, 0.92, 0, 16, boxCols('#4b5a32'));
      iso.onLeft(0.92, 0.45, 0.55, 0, 16, '#d8d2c0');
      iso.onRight(0.92, 0.45, 0.55, 0, 16, '#c8c2b0');
      iso.onTop(0.08, 0.45, 0.92, 0.55, 16, '#d8d2c0');
      iso.onTop(0.45, 0.08, 0.55, 0.92, 16, '#d8d2c0');
      iso.onLeft(0.92, 0.15, 0.3, 9, 13, '#c43');
    }, 32, 34, 16, 18, 27);
    return S;
  }

  function benchSprite(orient) {
    return prop(function (iso) {
      var cols = boxCols('#5a4128');
      if (orient === 0) { iso.box(0.05, 0.35, 0.95, 0.65, 4, 6, cols); iso.box(0.05, 0.3, 0.95, 0.38, 6, 12, cols); iso.box(0.1, 0.4, 0.2, 0.6, 0, 4, boxCols('#333')); iso.box(0.8, 0.4, 0.9, 0.6, 0, 4, boxCols('#333')); }
      else { iso.box(0.35, 0.05, 0.65, 0.95, 4, 6, cols); iso.box(0.3, 0.05, 0.38, 0.95, 6, 12, cols); iso.box(0.4, 0.1, 0.6, 0.2, 0, 4, boxCols('#333')); iso.box(0.4, 0.8, 0.6, 0.9, 0, 4, boxCols('#333')); }
    }, 32, 30, 16, 14, 30 + orient);
  }

  function fenceSprite(orient) {
    return prop(function (iso) {
      var cols = boxCols('#6a5a44');
      if (orient === 0) {
        iso.box(0, 0.45, 1, 0.55, 3, 5, cols); iso.box(0, 0.45, 1, 0.55, 9, 11, cols);
        for (var k = 0; k < 4; k++) iso.box(k * 0.25 + 0.02, 0.42, k * 0.25 + 0.12, 0.58, 0, 14, cols);
      } else {
        iso.box(0.45, 0, 0.55, 1, 3, 5, cols); iso.box(0.45, 0, 0.55, 1, 9, 11, cols);
        for (var j = 0; j < 4; j++) iso.box(0.42, j * 0.25 + 0.02, 0.58, j * 0.25 + 0.12, 0, 14, cols);
      }
    }, 32, 34, 16, 18, 32 + orient);
  }

  function lampSprite(lit) {
    return prop(function (iso, ctx) {
      iso.box(0.44, 0.44, 0.56, 0.56, 0, 50, boxCols('#3c3f42'));
      iso.box(0.44, 0.1, 0.56, 0.56, 48, 51, boxCols('#3c3f42'));
      iso.box(0.38, 0.04, 0.62, 0.24, 45, 49, boxCols(lit ? '#ffe9a8' : '#5a5a50'));
      void ctx;
    }, 40, 76, 20, 60, 35 + (lit ? 1 : 0));
  }

  function treeSprite(v) {
    var w = 52, h = 70;
    var c = canvas(w, h), ctx = c.getContext('2d');
    var rng = DD.Rng.create(400 + v);
    var ax = 26, ay = 62;
    ctx.fillStyle = '#3d2c1e'; ctx.fillRect(ax - 2, ay - 22, 4, 22);
    ctx.fillStyle = '#2d2016'; ctx.fillRect(ax + 1, ay - 22, 1, 22);
    var greens = v === 3 ? ['#3f3a22', '#55502c', '#6a6234', '#2e2a18'] : ['#24361c', '#2f4722', '#3d5a2a', '#1b2914'];
    var blobs = 16;
    if (v === 4) {
      // dead tree: bare branches
      ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = 2;
      for (var br = 0; br < 7; br++) {
        var a0 = -Math.PI / 2 + (rng() - 0.5) * 2.2, len = 12 + rng() * 12, by0 = ay - 16 - rng() * 14;
        ctx.beginPath(); ctx.moveTo(ax, by0); ctx.lineTo(ax + Math.cos(a0) * len, by0 + Math.sin(a0) * len); ctx.stroke();
      }
      blobs = 0;
    }
    for (var k = 0; k < blobs; k++) {
      var bx = ax + (rng() - 0.5) * 30, by = ay - 34 + (rng() - 0.5) * 26;
      var r = 6 + rng() * 6;
      ctx.fillStyle = greens[k % 3];
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    }
    for (var j = 0; j < 40; j++) {
      ctx.fillStyle = rng() < 0.5 ? greens[3] : greens[2];
      ctx.fillRect(Math.floor(ax + (rng() - 0.5) * 34), Math.floor(ay - 34 + (rng() - 0.5) * 30), 2, 2);
    }
    crisp(c, 12, 50 + v);
    outline(c, 200);
    return { c: c, ax: ax, ay: ay };
  }

  function bushSprite(v) {
    var c = canvas(28, 22), ctx = c.getContext('2d');
    var rng = DD.Rng.create(600 + v);
    var cols = ['#2a3d1f', '#365029', '#45632f'];
    for (var k = 0; k < 9; k++) {
      ctx.fillStyle = cols[k % 3];
      ctx.beginPath(); ctx.arc(14 + (rng() - 0.5) * 14, 12 + (rng() - 0.5) * 6, 4 + rng() * 3, 0, Math.PI * 2); ctx.fill();
    }
    if (v === 1) { ctx.fillStyle = '#8a2d2d'; for (var j = 0; j < 5; j++) ctx.fillRect(8 + rng() * 12, 8 + rng() * 8, 1, 1); }
    crisp(c, 10, 70 + v);
    outline(c, 200);
    return { c: c, ax: 14, ay: 17 };
  }

  var CAR_COLS = ['#6b2a26', '#2f4a62', '#7b7562', '#3c4a36'];
  function carSprite(dir, colI, burnt) {
    var col = burnt ? '#3a2e28' : CAR_COLS[colI];
    return prop(function (iso) {
      var x0, y0, x1, y1;
      if (dir === 0) { x0 = 0.08; x1 = 1.92; y0 = 0.14; y1 = 0.86; } else { x0 = 0.14; x1 = 0.86; y0 = 0.08; y1 = 1.92; }
      var wc = boxCols(burnt ? '#2a2420' : '#151515');
      if (dir === 0) {
        iso.box(0.3, 0.1, 0.55, 0.2, 0, 6, wc); iso.box(1.45, 0.1, 1.7, 0.2, 0, 6, wc);
        iso.box(0.3, 0.8, 0.55, 0.9, 0, 6, wc); iso.box(1.45, 0.8, 1.7, 0.9, 0, 6, wc);
      } else {
        iso.box(0.1, 0.3, 0.2, 0.55, 0, 6, wc); iso.box(0.1, 1.45, 0.2, 1.7, 0, 6, wc);
        iso.box(0.8, 0.3, 0.9, 0.55, 0, 6, wc); iso.box(0.8, 1.45, 0.9, 1.7, 0, 6, wc);
      }
      iso.box(x0, y0, x1, y1, 3, 11, boxCols(col));
      var gl = burnt ? ['#0e0c0b', '#0a0908', '#121010'] : ['#2a3a44', '#1e2a32', '#33454f'];
      if (dir === 0) {
        iso.box(0.55, 0.2, 1.45, 0.8, 11, 18, gl);
        iso.box(0.62, 0.22, 1.38, 0.78, 18, 19, boxCols(col));
        if (!burnt) { iso.onLeft(0.86, 1.75, 1.88, 6, 9, '#c9b46a'); iso.onLeft(0.86, 0.6, 0.8, 5, 9, shade(col, 0.6)); }
        else { iso.onLeft(0.86, 0.2, 0.7, 4, 9, '#6a3a20'); iso.onLeft(0.86, 1.1, 1.4, 6, 10, '#5a3420'); }
      } else {
        iso.box(0.2, 0.55, 0.8, 1.45, 11, 18, gl);
        iso.box(0.22, 0.62, 0.78, 1.38, 18, 19, boxCols(col));
        if (!burnt) iso.onRight(0.86, 1.75, 1.88, 6, 9, '#c9b46a');
        else { iso.onRight(0.86, 0.2, 0.7, 4, 9, '#6a3a20'); iso.onRight(0.86, 1.1, 1.4, 6, 10, '#5a3420'); }
      }
      if (!burnt) {
        // a door left hanging open, dust on the bonnet
        if (dir === 0) iso.onTop(1.5, 0.2, 1.85, 0.8, 11, shade(col, 1.25));
        else iso.onTop(0.2, 1.5, 0.8, 1.85, 11, shade(col, 1.25));
      }
    }, 72, 56, 36, 24, 80 + dir * 4 + colI + (burnt ? 20 : 0));
  }

  function corpseSprite(type, flip) {
    var c = canvas(24, 14), ctx = c.getContext('2d');
    var skin = type === 'tank' ? '#6f7a5a' : type === 'runner' ? '#7d6a5a' : '#6c7560';
    var cloth = type === 'tank' ? '#3a3a44' : type === 'runner' ? '#5a2a2a' : '#44503c';
    ctx.fillStyle = '#4a0f0f'; ctx.fillRect(4, 6, 16, 6); ctx.fillRect(7, 4, 10, 9);
    ctx.fillStyle = '#5c1414'; ctx.fillRect(6, 7, 12, 4);
    var sx = flip ? -1 : 1;
    ctx.save(); if (flip) { ctx.translate(24, 0); ctx.scale(-1, 1); }
    ctx.fillStyle = cloth; ctx.fillRect(7, 5, 8, 4);
    ctx.fillStyle = shade(cloth, 0.7); ctx.fillRect(15, 5, 5, 2); ctx.fillRect(15, 8, 5, 2);
    ctx.fillStyle = skin; ctx.fillRect(3, 5, 4, 4); ctx.fillRect(9, 2, 2, 3); ctx.fillRect(11, 9, 2, 3);
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(4, 6, 1, 1);
    ctx.restore();
    void sx;
    return crisp(c, 8, 90 + (flip ? 1 : 0));
  }

  function barrierSprite(orient) {
    return prop(function (iso) {
      var leg = boxCols('#3a3a3a');
      if (orient === 0) {
        iso.box(0.1, 0.4, 0.18, 0.6, 0, 10, leg); iso.box(0.82, 0.4, 0.9, 0.6, 0, 10, leg);
        iso.box(0.02, 0.45, 0.98, 0.55, 10, 15, boxCols('#d8d0c0'));
        for (var k = 0; k < 4; k++) iso.onLeft(0.55, 0.06 + k * 0.24, 0.18 + k * 0.24, 10, 15, '#b83228');
      } else {
        iso.box(0.4, 0.1, 0.6, 0.18, 0, 10, leg); iso.box(0.4, 0.82, 0.6, 0.9, 0, 10, leg);
        iso.box(0.45, 0.02, 0.55, 0.98, 10, 15, boxCols('#d8d0c0'));
        for (var j = 0; j < 4; j++) iso.onRight(0.55, 0.06 + j * 0.24, 0.18 + j * 0.24, 10, 15, '#b83228');
      }
    }, 32, 36, 16, 20, 300 + orient);
  }
  function sandbagSprite(v) {
    return prop(function (iso) {
      var cols = [['#8a7a58', '#6e6046', '#52462e'], ['#7e7050', '#625640', '#4a4030']];
      for (var row = 0; row < 3; row++) for (var k = 0; k < 3; k++) {
        var x0 = 0.05 + k * 0.31 + (row % 2) * 0.12, y0 = 0.2;
        iso.box(x0, y0, Math.min(0.95, x0 + 0.3), 0.8, row * 4, row * 4 + 4, cols[(row + k + v) % 2]);
      }
    }, 32, 34, 16, 18, 310 + v);
  }
  function stairsSprite() {
    return prop(function (iso) {
      for (var k = 0; k < 5; k++) iso.box(0.1, 0.1 + k * 0.16, 0.9, 0.26 + k * 0.16, 0, 24 - k * 5, boxCols('#6a5038'));
      iso.box(0.06, 0.1, 0.12, 0.9, 0, 30, boxCols('#4a3626'));
    }, 32, 50, 16, 34, 320);
  }

  // ---------- drivable cars: rotated boxes, 16 headings ----------
  function rbox(ctx, ox, oy, a, u0, u1, v0, v1, z0, z1, hex) {
    var c = Math.cos(a), s = Math.sin(a);
    function W(u, v, z) { var dx = u * c - v * s, dy = u * s + v * c; return [ox + (dx - dy) * 16, oy + (dx + dy) * 8 - z]; }
    var faces = [
      { n: [c, s], q: [[u1, v0], [u1, v1]] }, { n: [-c, -s], q: [[u0, v1], [u0, v0]] },
      { n: [-s, c], q: [[u1, v1], [u0, v1]] }, { n: [s, -c], q: [[u0, v0], [u1, v0]] }
    ];
    faces.sort(function (A, B) { return (A.n[0] + A.n[1]) - (B.n[0] + B.n[1]); });
    for (var k = 0; k < 4; k++) {
      var f = faces[k];
      if (f.n[0] + f.n[1] <= 0.02) continue;
      var lit = 0.62 + 0.3 * Math.max(0, f.n[1] - f.n[0] * 0.5);
      var a0 = W(f.q[0][0], f.q[0][1], z0), b0 = W(f.q[1][0], f.q[1][1], z0), b1 = W(f.q[1][0], f.q[1][1], z1), a1 = W(f.q[0][0], f.q[0][1], z1);
      ctx.fillStyle = shade(hex, lit);
      ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(b0[0], b0[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(a1[0], a1[1]); ctx.closePath(); ctx.fill();
    }
    var t0 = W(u0, v0, z1), t1 = W(u1, v0, z1), t2 = W(u1, v1, z1), t3 = W(u0, v1, z1);
    ctx.fillStyle = shade(hex, 1.1);
    ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]); ctx.lineTo(t3[0], t3[1]); ctx.closePath(); ctx.fill();
  }
  function driveSprite(colI, burnt, k) {
    var a = k / 16 * Math.PI * 2, c = canvas(80, 60), ctx = c.getContext('2d'), ox = 40, oy = 34;
    var body = burnt ? '#3a2e28' : CAR_COLS[colI];
    var depth = function (u, v) { return u * Math.cos(a) - v * Math.sin(a) + u * Math.sin(a) + v * Math.cos(a); };
    var wheels = [[0.62, 0.4], [0.62, -0.4], [-0.62, 0.4], [-0.62, -0.4]];
    wheels.sort(function (A, B) { return depth(A[0], A[1]) - depth(B[0], B[1]); });
    function wheel(wv) { rbox(ctx, ox, oy, a, wv[0] - 0.16, wv[0] + 0.16, wv[1] - 0.07, wv[1] + 0.07, 0, 6, '#151515'); }
    wheel(wheels[0]); wheel(wheels[1]);
    rbox(ctx, ox, oy, a, -0.95, 0.95, -0.42, 0.42, 3, 11, body);
    wheel(wheels[2]); wheel(wheels[3]);
    rbox(ctx, ox, oy, a, -0.42, 0.35, -0.36, 0.36, 11, 17, burnt ? '#100e0c' : '#2a3a44');
    rbox(ctx, ox, oy, a, -0.38, 0.3, -0.33, 0.33, 17, 18, body);
    if (!burnt) {
      rbox(ctx, ox, oy, a, 0.9, 0.97, 0.22, 0.36, 7, 9, '#f0e0a0');
      rbox(ctx, ox, oy, a, 0.9, 0.97, -0.36, -0.22, 7, 9, '#f0e0a0');
      rbox(ctx, ox, oy, a, -0.97, -0.9, 0.22, 0.36, 7, 9, '#a02018');
      rbox(ctx, ox, oy, a, -0.97, -0.9, -0.36, -0.22, 7, 9, '#a02018');
    }
    return { c: outline(crisp(c, 8, 900 + colI * 16 + k)), ax: ox, ay: oy };
  }

  // Flat junk on the ground: the town after everyone left in a hurry.
  function litterSprites() {
    var L = {};
    function mk(w, h, draw) { var c = canvas(w, h), x = c.getContext('2d'); draw(function (a, b, ww, hh, col) { x.fillStyle = col; x.fillRect(a, b, ww, hh); }, x); return crisp(c, 8, w * 7 + h); }
    L.bag = [mk(14, 9, function (r) { r(2, 2, 10, 6, '#1c1c20'); r(3, 1, 7, 2, '#26262c'); r(4, 3, 3, 1, '#3a3a44'); r(11, 1, 2, 2, '#1c1c20'); r(1, 7, 12, 1, 'rgba(0,0,0,0.4)'); }),
      mk(14, 9, function (r) { r(1, 3, 6, 5, '#1c1c20'); r(7, 2, 6, 6, '#22222a'); r(8, 3, 2, 1, '#3a3a44'); r(5, 1, 2, 2, '#c8c0a0'); })];
    L.paper = [mk(12, 7, function (r) { r(1, 2, 4, 2, '#cfc8b8'); r(6, 4, 3, 2, '#bdb6a4'); r(8, 1, 3, 2, '#d8d0c0'); r(2, 5, 2, 1, '#a8a090'); }),
      mk(10, 6, function (r) { r(1, 1, 5, 3, '#d8d0c0'); r(2, 2, 3, 1, '#7a7468'); r(6, 3, 3, 2, '#c4bca8'); })];
    L.box = [mk(12, 9, function (r) { r(1, 3, 9, 5, '#8a6a42'); r(1, 2, 9, 2, '#a07c4e'); r(4, 1, 3, 2, '#b08a58'); r(1, 7, 9, 1, '#5a4228'); })];
    L.can = [mk(6, 4, function (r) { r(1, 1, 4, 2, '#a8a8a0'); r(1, 1, 1, 2, '#c84a3a'); })];
    L.glass = [mk(12, 6, function (r) { r(1, 2, 2, 1, '#9ab8c4'); r(5, 1, 1, 1, '#c8e0e8'); r(8, 3, 2, 1, '#8aa8b4'); r(3, 4, 1, 1, '#d8eef4'); r(10, 1, 1, 1, '#9ab8c4'); })];
    L.case = [mk(14, 9, function (r) { r(2, 2, 10, 6, '#4a3a5a'); r(2, 2, 10, 1, '#5e4e70'); r(6, 1, 3, 1, '#222'); r(3, 4, 1, 3, '#2e2438'); })];
    L.shoe = [mk(6, 4, function (r) { r(0, 1, 5, 2, '#5a3a2a'); r(0, 2, 2, 1, '#2a1a12'); })];
    L.weed = [mk(10, 8, function (r) { r(4, 2, 1, 5, '#56703a'); r(2, 3, 1, 4, '#466030'); r(6, 1, 1, 6, '#6a8444'); r(7, 4, 2, 1, '#56703a'); r(1, 6, 8, 1, '#3a4a26'); }),
      mk(8, 6, function (r) { r(2, 1, 1, 4, '#5a6e38'); r(4, 2, 1, 3, '#6e8242'); r(5, 0, 1, 5, '#4a5e30'); })];
    L.leaves = [mk(14, 8, function (r) { var c = ['#7a5a2a', '#8a4a22', '#6a4a2a', '#9a7a3a']; for (var k = 0; k < 9; k++) r((k * 5) % 13, (k * 3) % 7, 2, 1, c[k % 4]); })];
    L.casings = [mk(10, 5, function (r) { r(1, 1, 2, 1, '#c8a040'); r(4, 3, 2, 1, '#b89030'); r(7, 1, 2, 1, '#d8b050'); })];
    L.blood = [mk(18, 9, function (r) { r(3, 3, 12, 4, '#3e0a0a'); r(6, 2, 6, 6, '#4a0c0c'); r(1, 5, 3, 2, '#3e0a0a'); r(15, 2, 2, 2, '#4a0c0c'); }),
      mk(20, 8, function (r) { r(1, 3, 4, 2, '#4a0c0c'); r(6, 4, 3, 2, '#3e0a0a'); r(11, 3, 3, 2, '#4a0c0c'); r(16, 4, 3, 2, '#3e0a0a'); })];
    L.char = [mk(30, 15, function (r, x) { x.fillStyle = 'rgba(12,10,9,0.75)'; x.beginPath(); x.ellipse(15, 7.5, 14, 7, 0, 0, 6.29); x.fill(); x.fillStyle = 'rgba(20,16,14,0.9)'; x.beginPath(); x.ellipse(14, 7, 8, 4, 0, 0, 6.29); x.fill(); })];
    L.oil = [mk(16, 8, function (r, x) { x.fillStyle = '#121214'; x.beginPath(); x.ellipse(8, 4, 7, 3, 0, 0, 6.29); x.fill(); r(5, 3, 2, 1, '#3a3450'); })];
    return L;
  }

  // ---------- item icons (16x16) ----------
  function icon(draw) {
    var c = canvas(16, 16), ctx = c.getContext('2d');
    function r(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
    draw(r, ctx);
    return c;
  }
  function can(r, label, band) {
    r(4, 3, 8, 11, '#9a9a96'); r(4, 3, 8, 1, '#c8c8c2'); r(4, 13, 8, 1, '#6a6a66');
    r(4, 6, 8, 5, label); r(4, 8, 8, 1, band); r(5, 6, 1, 5, 'rgba(255,255,255,0.25)');
  }
  function stick(r, col, dark, x, y, n) {
    for (var k = 0; k < n; k++) { r(x + k, y - k, 2, 2, col); r(x + k + 1, y - k + 1, 1, 1, dark); }
  }
  var ICONS = {
    beans: function (r) { can(r, '#a8452a', '#e0c070'); },
    veg: function (r) { can(r, '#4a7a32', '#e8e0c0'); },
    chips: function (r) { r(3, 2, 10, 12, '#d8a22a'); r(3, 2, 10, 2, '#b8321a'); r(5, 6, 6, 4, '#f0d070'); r(3, 13, 10, 1, '#b8321a'); },
    packaged: function (r) { r(2, 4, 12, 9, '#6a5a8a'); r(2, 4, 12, 2, '#8a7aaa'); r(4, 7, 8, 4, '#e0d0b0'); r(6, 8, 4, 2, '#a0502a'); },
    spoiled: function (r) { r(2, 4, 12, 9, '#4a5a3a'); r(4, 7, 8, 4, '#6a7a3a'); r(5, 8, 2, 2, '#2a3a1a'); r(9, 9, 2, 1, '#2a3a1a'); },
    water: function (r) { r(6, 1, 4, 2, '#2a6aaa'); r(5, 3, 6, 11, '#8ab8d8'); r(5, 6, 6, 4, '#e0ecf0'); r(6, 4, 1, 9, 'rgba(255,255,255,0.5)'); },
    soda: function (r) { r(5, 2, 6, 12, '#b8221a'); r(5, 2, 6, 1, '#ccc'); r(5, 7, 6, 2, '#f0f0f0'); r(6, 3, 1, 10, 'rgba(255,255,255,0.3)'); },
    bandage: function (r) { r(3, 5, 10, 7, '#e8e4da'); r(3, 5, 3, 7, '#c8c4b8'); r(4, 7, 1, 3, '#a8a49a'); r(12, 10, 3, 2, '#e8e4da'); },
    cleanbandage: function (r) { r(3, 5, 10, 7, '#e8f0ea'); r(3, 5, 3, 7, '#b8d8c4'); r(9, 6, 2, 5, '#3a8a5a'); r(8, 7, 4, 3, '#3a8a5a'); },
    firstaid: function (r) { r(2, 4, 12, 10, '#c8302a'); r(2, 4, 12, 2, '#e04a3a'); r(6, 3, 4, 2, '#555'); r(7, 6, 2, 6, '#fff'); r(5, 8, 6, 2, '#fff'); },
    painkillers: function (r) { r(5, 2, 6, 3, '#eee'); r(5, 5, 6, 9, '#d07a2a'); r(5, 8, 6, 3, '#f0e0c0'); },
    antiseptic: function (r) { r(6, 1, 4, 3, '#222'); r(5, 4, 6, 10, '#6a3a1a'); r(5, 7, 6, 4, '#e0e0d0'); r(7, 8, 2, 2, '#c33'); },
    medsupplies: function (r) { r(2, 5, 12, 8, '#e0e0e0'); r(2, 5, 12, 2, '#3a6aaa'); r(7, 8, 2, 4, '#3a6aaa'); r(6, 9, 4, 2, '#3a6aaa'); },
    bat: function (r) { stick(r, '#a8783a', '#7a5428', 2, 13, 10); r(11, 2, 3, 3, '#b8884a'); },
    spikedbat: function (r) { stick(r, '#a8783a', '#7a5428', 2, 13, 10); r(11, 2, 3, 3, '#b8884a'); r(9, 2, 1, 2, '#ccc'); r(13, 6, 2, 1, '#ccc'); r(7, 5, 1, 2, '#ccc'); r(11, 8, 2, 1, '#ccc'); },
    knife: function (r) { r(2, 12, 2, 2, '#3a2a1a'); r(3, 11, 2, 2, '#3a2a1a'); r(4, 10, 2, 2, '#4a3a2a'); stick(r, '#d0d4d8', '#8a9096', 6, 9, 7); },
    crowbar: function (r) { stick(r, '#a8221a', '#6a1410', 3, 13, 9); r(12, 3, 2, 2, '#a8221a'); r(13, 5, 2, 1, '#a8221a'); },
    axe: function (r) { stick(r, '#8a6a3a', '#5a4428', 2, 13, 9); r(9, 1, 5, 6, '#9aa0a6'); r(13, 1, 1, 6, '#e0e4e8'); },
    hammer: function (r) { stick(r, '#8a6a3a', '#5a4428', 3, 13, 7); r(8, 2, 6, 3, '#6a6e72'); r(12, 1, 2, 5, '#5a5e62'); },
    pistol: function (r) { r(2, 5, 11, 4, '#2a2c2e'); r(2, 5, 11, 1, '#4a4c4e'); r(8, 9, 4, 5, '#3a2c22'); r(6, 9, 2, 2, '#2a2c2e'); },
    shotgun: function (r) { r(1, 6, 14, 2, '#2a2c2e'); r(1, 8, 9, 2, '#3a3c3e'); r(9, 8, 6, 4, '#6a4428'); r(5, 10, 3, 1, '#6a4428'); },
    ammo9: function (r) { for (var k = 0; k < 3; k++) { r(3 + k * 4, 5, 3, 3, '#a8a8a8'); r(3 + k * 4, 8, 3, 5, '#c8a040'); } },
    shells: function (r) { for (var k = 0; k < 3; k++) { r(3 + k * 4, 3, 3, 7, '#b8221a'); r(3 + k * 4, 10, 3, 3, '#c8a040'); } },
    screwdriver: function (r) { r(2, 11, 3, 3, '#c8a020'); r(4, 10, 2, 2, '#c8a020'); stick(r, '#a0a4a8', '#707478', 6, 9, 6); },
    saw: function (r) { r(2, 5, 4, 5, '#7a4a2a'); r(6, 6, 9, 5, '#b0b4b8'); for (var k = 0; k < 4; k++) r(7 + k * 2, 11, 1, 1, '#808488'); },
    canopener: function (r) { r(3, 9, 8, 3, '#b8221a'); r(10, 5, 3, 5, '#a0a4a8'); r(11, 4, 3, 2, '#c0c4c8'); },
    flashlight: function (r) { r(2, 7, 9, 4, '#3a3c3e'); r(11, 6, 3, 6, '#5a5c5e'); r(14, 7, 1, 4, '#ffe9a8'); r(4, 8, 2, 2, '#c8a020'); },
    batteries: function (r) { r(3, 4, 4, 9, '#2a2a2a'); r(3, 4, 4, 3, '#c8a020'); r(9, 4, 4, 9, '#2a2a2a'); r(9, 4, 4, 3, '#c8a020'); r(4, 3, 2, 1, '#aaa'); r(10, 3, 2, 1, '#aaa'); },
    plank: function (r) { stick(r, '#a0784a', '#7a5838', 1, 13, 12); r(3, 10, 1, 1, '#5a3a20'); },
    boards: function (r) { stick(r, '#a0784a', '#7a5838', 1, 11, 11); stick(r, '#94703f', '#6a4a2c', 3, 14, 11); r(4, 8, 1, 1, '#ccc'); r(10, 4, 1, 1, '#ccc'); r(7, 10, 1, 1, '#ccc'); },
    nails: function (r) { for (var k = 0; k < 4; k++) { r(3 + k * 3, 3 + (k % 2) * 2, 3, 1, '#aaa'); r(4 + k * 3, 4 + (k % 2) * 2, 1, 8, '#8a8e92'); } },
    cloth: function (r) { r(2, 5, 12, 8, '#8a7a6a'); r(3, 6, 4, 3, '#a8988a'); r(9, 9, 4, 3, '#6a5a4a'); r(2, 12, 3, 2, '#8a7a6a'); },
    rope: function (r, ctx) { ctx.strokeStyle = '#b8a070'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(8, 8, 5, 0, 6.28); ctx.stroke(); r(7, 7, 2, 2, '#8a7448'); },
    scrap: function (r) { r(3, 5, 10, 7, '#3a5a3a'); r(4, 6, 2, 2, '#c8a020'); r(8, 7, 3, 2, '#222'); r(2, 9, 4, 1, '#c33'); r(11, 4, 3, 1, '#33c'); },
    schoolbag: function (r) { r(3, 3, 10, 11, '#2a4a7a'); r(3, 3, 10, 3, '#3a5a8a'); r(5, 8, 6, 4, '#1a3a6a'); r(6, 1, 4, 2, '#222'); },
    hikingpack: function (r) { r(3, 2, 10, 12, '#5a5a2a'); r(3, 2, 10, 3, '#6a6a3a'); r(4, 7, 8, 5, '#4a4a1a'); r(2, 9, 1, 4, '#333'); r(13, 9, 1, 4, '#333'); r(5, 13, 6, 2, '#8a2a1a'); },
    jacket: function (r) { r(3, 3, 10, 11, '#3a2a1e'); r(1, 4, 3, 8, '#3a2a1e'); r(12, 4, 3, 8, '#3a2a1e'); r(7, 3, 2, 11, '#22180f'); r(6, 3, 4, 2, '#5a4430'); },
    shirt: function (r) { r(4, 3, 8, 11, '#6a7a8a'); r(1, 3, 4, 4, '#6a7a8a'); r(11, 3, 4, 4, '#6a7a8a'); r(7, 3, 2, 2, '#4a5a6a'); },
    gloves: function (r) { r(2, 5, 5, 8, '#a08040'); r(2, 3, 1, 3, '#a08040'); r(4, 2, 1, 3, '#a08040'); r(9, 5, 5, 8, '#907030'); r(13, 3, 1, 3, '#907030'); },
    matches: function (r) { r(3, 5, 10, 7, '#c8a040'); r(3, 5, 10, 2, '#a8221a'); r(5, 8, 6, 2, '#5a3a20'); },
    lighter: function (r) { r(5, 4, 6, 10, '#2a7a8a'); r(5, 2, 6, 3, '#aaa'); r(7, 1, 2, 1, '#e8a020'); },
    keys: function (r) { r(3, 3, 5, 5, '#c8a040'); r(4, 4, 3, 3, 'rgba(0,0,0,0)'); r(7, 7, 2, 7, '#c8a040'); r(9, 11, 2, 1, '#c8a040'); r(9, 13, 2, 1, '#c8a040'); },
    campfirekit: function (r) { stick(r, '#8a6a3a', '#5a4428', 2, 13, 11); r(2, 10, 12, 3, '#7a5a30'); r(5, 6, 6, 2, '#a07a4a'); },
    cratekit: function (r) { r(2, 4, 12, 10, '#7a5d3a'); r(2, 8, 12, 2, '#5a4428'); r(7, 4, 2, 10, '#5a4428'); },
    noisemaker: function (r) { r(3, 5, 10, 7, '#3a3a3a'); r(5, 7, 3, 3, '#888'); r(10, 6, 2, 2, '#c33'); r(13, 3, 1, 4, '#aaa'); }
  };

  var icons = {}, iconURLs = {};
  function iconURL(id) {
    if (!iconURLs[id]) {
      var c = icons[id];
      var big = canvas(32, 32), bx = big.getContext('2d');
      bx.imageSmoothingEnabled = false;
      bx.drawImage(c, 0, 0, 32, 32);
      iconURLs[id] = big.toDataURL();
    }
    return iconURLs[id];
  }

  // ---------- build everything ----------
  var S = { ground: {}, walls: {}, stubs: {}, roofs: [], props: null, trees: [], bushes: [], cars: {},
    corpses: {}, bench: [], fence: [], lamp: [], icons: icons };

  function init() {
    var g, v, k;
    for (g in GROUND) { S.ground[g] = []; for (v = 0; v < 4; v++) S.ground[g].push(groundTile(+g, v)); }
    var kinds = ['wall', 'door', 'doorOpen', 'doorBroken', 'win', 'winOpen', 'winBroken'];
    for (var p = 0; p < WALLS.length; p++) {
      for (k = 0; k < kinds.length; k++) {
        for (var o = 0; o < 2; o++) {
          S.walls[p + kinds[k] + o] = wallBlock(p, kinds[k], o, H);
          S.stubs[p + kinds[k] + o] = wallBlock(p, kinds[k], o, 5);
              for (var r = 0; r < ROOFS.length; r++) S.walls[p + kinds[k] + o + 'r' + r] = wallBlock(p, kinds[k], o, H, shade(ROOFS[r], 0.7));
        }
      }
    }
    for (var ri = 0; ri < ROOFS.length; ri++) {
      var bt = ri === 5;
      S.roofs.push([roofTile(ROOFS[ri], 0, false, bt), roofTile(ROOFS[ri], 1, false, bt), roofTile(ROOFS[ri], 2, false, bt), roofTile(ROOFS[ri], 0, true, bt), roofTile(ROOFS[ri], 2, true, bt)]);
    }
    S.props = furniture();
    for (v = 0; v < 4; v++) S.trees.push(treeSprite(v));
    for (v = 0; v < 2; v++) S.bushes.push(bushSprite(v));
    for (var d = 0; d < 2; d++) for (var ci = 0; ci < 4; ci++) { S.cars[d + '_' + ci] = carSprite(d, ci); S.cars[d + '_' + ci + 'b'] = carSprite(d, ci, true); }
    S.trees.push(treeSprite(4));
    S.drive = {};
    for (var dc = 0; dc < 4; dc++) for (var dk = 0; dk < 16; dk++) { S.drive[dc + '_' + dk] = driveSprite(dc, false, dk); }
    for (var bk = 0; bk < 16; bk++) S.drive['b_' + bk] = driveSprite(0, true, bk);
    S.barrier = [barrierSprite(0), barrierSprite(1)];
    S.sandbag = [sandbagSprite(0), sandbagSprite(1)];
    S.stairs = stairsSprite();
    S.litter = litterSprites();
    ['regular', 'runner', 'tank'].forEach(function (t) { S.corpses[t] = [corpseSprite(t, 0), corpseSprite(t, 1)]; });
    S.bench = [benchSprite(0), benchSprite(1)];
    S.fence = [fenceSprite(0), fenceSprite(1)];
    S.lamp = [lampSprite(false), lampSprite(true)];
    for (var id in DD.Items.ITEMS) {
      icons[id] = icon(ICONS[id] || function (rr) { rr(4, 4, 8, 8, '#888'); });
    }
  }

  DD.Sprites = { S: S, init: init, iconURL: iconURL, shade: shade, Iso: Iso, ROOFS: ROOFS, WALLS: WALLS };
})(typeof window !== 'undefined' ? window : globalThis);
