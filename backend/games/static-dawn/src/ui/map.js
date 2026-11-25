// The town map (M): a top-down plan that fills the panel,
// only where you have been, with landmarks you have seen and supply drops.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var K = DD.UIK, TG = DD.T.G, O = DD.T.O;

  var M = { base: null, seed: -1, canvas: null, node: null, t: 0 };
  var S = 4;   // pixels per tile; set per world in makeBase

  var GCOL = {};
  GCOL[TG.GRASS] = [58, 70, 40]; GCOL[TG.FOREST] = [36, 50, 28]; GCOL[TG.DIRT] = [78, 64, 46];
  GCOL[TG.ROAD] = [44, 45, 48]; GCOL[TG.ROAD_LX] = [70, 66, 40]; GCOL[TG.ROAD_LY] = [70, 66, 40];
  GCOL[TG.PAVE] = [92, 90, 84]; GCOL[TG.LOT] = [54, 55, 58]; GCOL[TG.LOT_LINE] = [80, 80, 78];
  GCOL[TG.PATH] = [96, 84, 66];
  var BCOL = { house: [150, 120, 84], apartment: [140, 84, 66], grocery: [80, 120, 150], supermarket: [80, 120, 150],
    pharmacy: [90, 150, 120], clinic: [200, 200, 196], police: [60, 80, 140], hardware: [160, 130, 60], gas: [170, 70, 60], warehouse: [110, 112, 108] };
  var LABEL = { apartment: 'Apartments', grocery: 'Grocery', supermarket: 'Supermarket', pharmacy: 'Pharmacy', clinic: 'Clinic',
    police: 'Police', hardware: 'Hardware', gas: 'Gas station', warehouse: 'Warehouse' };

  function build(rootEl) {
    var p = K.el('div', 'panel hidden');
    p.id = 'p-map';
    p.innerHTML = '<div class="hd"><span>Map</span><span class="sp"></span><span class="x">[close]</span></div><div class="bd"><canvas id="mapc"></canvas>' +
      '<div class="legend"><span><i style="background:#c8382a"></i>You</span><span><i style="background:#e8c07a"></i>Keys you hold</span><span><i style="background:#e8d060"></i>Supply drop</span>' +
      '<span><i style="background:#96784f"></i>House</span><span><i style="background:#5078a0"></i>Shop</span><span><i style="background:#3c508c"></i>Police</span>' +
      '<span><i style="background:#c8c8c4"></i>Clinic</span><span><i style="background:#5a9a78"></i>Pharmacy</span><span><i style="background:#a08a3c"></i>Hardware</span><span>Black: unexplored</span></div></div>';
    p.querySelector('.x').addEventListener('click', function () { DD.Panels.close('map'); });
    rootEl.appendChild(p);
    M.node = p;
    M.canvas = p.querySelector('canvas');
    DD.Panels.P.nodes.map = { root: p, bd: p.querySelector('.bd'), hd: p.querySelector('.hd span') };
  }

  function makeBase(G) {
    var w = G.world, N = w.size;
    S = Math.max(2, Math.min(8, Math.floor(1000 / N)));
    var W = N * S, Hh = N * S;
    var c = document.createElement('canvas'); c.width = W; c.height = Hh;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(W, Hh), d = img.data;
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var i = y * N + x, col;
        var o = w.obj[i], b = w.bld[i];
        if (b) {
          var bc = BCOL[w.buildings[b - 1].type] || [120, 120, 120];
          col = (o === O.WALL || o === O.DOOR || o === O.WINDOW) ? [bc[0] * 0.45, bc[1] * 0.45, bc[2] * 0.45] : bc;
          if (o === O.DOOR) col = [200, 170, 110];
        } else {
          col = GCOL[w.ground[i]] || [60, 60, 60];
          if (o === O.TREE) col = [26, 40, 22];
          else if (o === O.CAR) col = [110, 60, 50];
          else if (o === O.FENCE) col = [90, 76, 58];
        }
        for (var py = 0; py < S; py++) for (var px = 0; px < S; px++) {
          var X = x * S + px, Y = y * S + py;
          var q = (Y * W + X) * 4;
          d[q] = col[0]; d[q + 1] = col[1]; d[q + 2] = col[2]; d[q + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    M.base = c; M.seed = G.seed;
  }

  function proj(N, x, y) { return [x * S, y * S]; }

  function draw(G) {
    if (!M.base || M.seed !== G.seed) makeBase(G);
    var w = G.world, N = w.size, cv = M.canvas;
    cv.width = M.base.width; cv.height = M.base.height;
    var ctx = cv.getContext('2d');
    ctx.drawImage(M.base, 0, 0);
    // fog over unexplored cells
    var cells = w.exploreCells, E = DD.World.EXPLORE_CELL;
    ctx.fillStyle = 'rgba(8,8,7,0.94)';
    for (var cy = 0; cy < cells; cy++) for (var cx = 0; cx < cells; cx++) {
      if (w.explored[cy * cells + cx]) continue;
      var x0 = cx * E, y0 = cy * E, x1 = x0 + E, y1 = y0 + E;
      ctx.fillRect(x0 * S, y0 * S, E * S, E * S);
    }
    // landmarks
    var fs = Math.round(Math.max(11, S * 3.2));
    ctx.font = 'bold ' + fs + 'px "Courier New", monospace';
    ctx.textAlign = 'center';
    for (var k = 0; k < w.buildings.length; k++) {
      var bd = w.buildings[k];
      if (!DD.World.isExplored(w, bd.door.x, bd.door.y)) continue;
      var label = LABEL[bd.type] || (bd.id === w.home ? 'Home' : null);
      if (!label) continue;
      var pc = proj(N, bd.x + bd.w / 2, bd.y + bd.h / 2);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      var tw = ctx.measureText(label).width;
      ctx.fillRect(pc[0] - tw / 2 - 3, pc[1] - fs + 2, tw + 6, fs + 3);
      ctx.fillStyle = bd.id === w.home ? '#e8c07a' : '#d9cfb6';
      ctx.fillText(label, pc[0], pc[1]);
    }
    // buildings you hold keys for
    var held = {};
    G.player.inv.forEach(function (e) { if (e.id === 'keys' && e.bld) held[e.bld] = 1; });
    for (var hb in held) {
      var kb = w.buildings[hb - 1];
      if (!kb || kb.id === w.home) continue;
      var kc = proj(N, kb.x + kb.w / 2, kb.y + kb.h / 2 + 1.5);
      ctx.fillStyle = '#e8c07a'; ctx.fillRect(kc[0] - 3, kc[1] - 2, 4, 4); ctx.fillRect(kc[0], kc[1] - 1, 6, 2); ctx.fillRect(kc[0] + 4, kc[1], 1, 2);
    }
    var drops = G.events.drops || [];
    for (k = 0; k < drops.length; k++) {
      var dp = drops[k], ds = proj(N, dp.x + 0.5, dp.y + 0.5);
      if (w.obj[dp.i] !== O.DROP) continue;
      ctx.strokeStyle = '#e8d060'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ds[0] - 5, ds[1] - 5); ctx.lineTo(ds[0] + 5, ds[1] + 5); ctx.moveTo(ds[0] + 5, ds[1] - 5); ctx.lineTo(ds[0] - 5, ds[1] + 5); ctx.stroke();
      ctx.fillStyle = '#e8d060'; ctx.fillText('Drop', ds[0], ds[1] - 8);
    }
    var mk = DD.Mission.mark(G);
    if (mk) {
      var mp = proj(N, mk.x, mk.y), pr = 0.5 + 0.5 * Math.sin(M.t / 4);
      ctx.strokeStyle = '#3fd0c9'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(mp[0], mp[1], S * 3 + pr * S, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#3fd0c9'; ctx.beginPath(); ctx.arc(mp[0], mp[1], S * 1.2, 0, 6.29); ctx.fill();
      var ml = G.mission.step === 0 ? 'Radio' : 'Landing zone', mw = ctx.measureText(ml).width;
      ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(mp[0] - mw / 2 - 3, mp[1] - S * 5 - fs + 2, mw + 6, fs + 3);
      ctx.fillStyle = '#3fd0c9'; ctx.fillText(ml, mp[0], mp[1] - S * 5);
    }
    var p = G.player, ps = proj(N, p.x, p.y);
    M.t += 1;
    ctx.fillStyle = (M.t >> 3) % 2 ? '#ff4a3a' : '#a01a10';
    ctx.beginPath(); ctx.arc(ps[0], ps[1], S * 1.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ps[0], ps[1]); ctx.lineTo(ps[0] + Math.cos(p.aim) * S * 5, ps[1] + Math.sin(p.aim) * S * 5); ctx.stroke();
    // fit the screen
    var side = Math.max(240, Math.min(window.innerWidth - 60, window.innerHeight - 210));
    cv.style.width = side + 'px'; cv.style.height = side + 'px';
  }

  var tick = 0;
  function update(G) {
    if (!DD.Panels.isOpen('map')) return;
    if (tick++ % 6 === 0) draw(G);
  }
  function show(G) { M.node.classList.remove('hidden'); draw(G); }
  function hide() { M.node.classList.add('hidden'); }

  DD.MapUI = { build: build, update: update, show: show, hide: hide };
})(typeof window !== 'undefined' ? window : globalThis);
