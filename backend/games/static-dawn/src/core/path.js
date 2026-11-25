// A* on the tile grid. Doors, windows and barricades are passable at a cost:
// a zombie whose path crosses one stops there and breaks it down.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var O = DD.T.O, OBJ = DD.T.OBJ;

  var cap = 0, gScore, cameFrom, stamp, closedStamp, run = 0;
  var heapIdx = [], heapF = [], heapN = 0;

  function ensure(n) {
    if (cap >= n) return;
    cap = n;
    gScore = new Float32Array(n);
    cameFrom = new Int32Array(n);
    stamp = new Uint32Array(n);
    closedStamp = new Uint32Array(n);
  }

  function push(i, f) {
    var n = heapN++;
    while (n > 0) {
      var p = (n - 1) >> 1;
      if (heapF[p] <= f) break;
      heapIdx[n] = heapIdx[p]; heapF[n] = heapF[p];
      n = p;
    }
    heapIdx[n] = i; heapF[n] = f;
  }

  function pop() {
    var top = heapIdx[0];
    heapN--;
    if (heapN > 0) {
      var li = heapIdx[heapN], lf = heapF[heapN];
      var n = 0;
      for (;;) {
        var c = n * 2 + 1;
        if (c >= heapN) break;
        if (c + 1 < heapN && heapF[c + 1] < heapF[c]) c++;
        if (heapF[c] >= lf) break;
        heapIdx[n] = heapIdx[c]; heapF[n] = heapF[c];
        n = c;
      }
      heapIdx[n] = li; heapF[n] = lf;
    }
    return top;
  }

  // 0 = cannot pass. 1 = open ground. More = something to break or climb.
  function cost(w, i) {
    var o = w.obj[i];
    if (o === 0) return 1;
    var m;
    if (o === O.DOOR) {
      m = w.meta[i];
      if (m.bar === 0 && (m.open || m.broken)) return 1;
      return 8 + m.bar * 8;
    }
    if (o === O.WINDOW) {
      m = w.meta[i];
      if (m.bar === 0 && (m.open || m.broken)) return 4;
      return 10 + m.bar * 8;
    }
    if (OBJ[o].move) return 30;
    return OBJ[o].solid ? 0 : 1;
  }

  var DX = [1, -1, 0, 0, 1, 1, -1, -1];
  var DY = [0, 0, 1, -1, 1, -1, 1, -1];

  // Returns tile indices from the first step to the goal, or null.
  function find(w, sx, sy, tx, ty, budget) {
    var N = w.size;
    if (sx < 0 || sy < 0 || tx < 0 || ty < 0 || sx >= N || sy >= N || tx >= N || ty >= N) return null;
    ensure(N * N);
    run++;
    if (run > 4000000000) { run = 1; stamp.fill(0); closedStamp.fill(0); }
    var start = sy * N + sx, goal = ty * N + tx;
    if (start === goal) return [];
    heapN = 0;
    gScore[start] = 0; stamp[start] = run; cameFrom[start] = -1;
    push(start, 0);
    var left = budget || 2500;

    while (heapN > 0 && left-- > 0) {
      var cur = pop();
      if (cur === goal) {
        var out = [];
        while (cur !== start) { out.push(cur); cur = cameFrom[cur]; }
        out.reverse();
        return out;
      }
      if (closedStamp[cur] === run) continue;
      closedStamp[cur] = run;
      var cx = cur % N, cy = (cur - cx) / N;
      var g = gScore[cur];

      for (var d = 0; d < 8; d++) {
        var nx = cx + DX[d], ny = cy + DY[d];
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        var ni = ny * N + nx;
        if (closedStamp[ni] === run) continue;
        var c = ni === goal ? Math.max(1, cost(w, ni)) : cost(w, ni);
        if (c === 0) continue;
        var step = 1;
        if (d >= 4) {
          // no cutting corners, and no entering an obstacle diagonally
          if (c !== 1 || cost(w, cy * N + nx) !== 1 || cost(w, ny * N + cx) !== 1) continue;
          step = 1.4142;
        }
        var ng = g + step * c;
        if (stamp[ni] === run && gScore[ni] <= ng) continue;
        stamp[ni] = run; gScore[ni] = ng; cameFrom[ni] = cur;
        var hx = Math.abs(nx - tx), hy = Math.abs(ny - ty);
        var h = (hx > hy ? hx + 0.4142 * hy : hy + 0.4142 * hx);
        push(ni, ng + h);
      }
    }
    return null;
  }

  DD.Path = { find: find, cost: cost };
})(typeof window !== 'undefined' ? window : globalThis);
