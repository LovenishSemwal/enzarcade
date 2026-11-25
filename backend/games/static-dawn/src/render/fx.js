// Short-lived visual effects: blood, debris, tracers, muzzle flashes,
// rain, and the screen-edge warnings for pain and low health.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C, VW = C.VW, VH = C.VH;

  function create() {
    return { parts: [], tracers: [], flashes: [], drops: [], hurtT: 0, sleepFade: 0 };
  }

  function spawn(fx, x, y, n, cols, speed, up) {
    for (var k = 0; k < n; k++) {
      if (fx.parts.length > 400) fx.parts.shift();
      var a = Math.random() * Math.PI * 2, s = (0.4 + Math.random()) * speed;
      fx.parts.push({ x: x, y: y, z: 10 + Math.random() * 6, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        vz: up * (0.5 + Math.random()), life: 0.8 + Math.random() * 0.6, col: cols[k % cols.length], s: Math.random() < 0.3 ? 2 : 1 });
    }
  }

  // Reacts to what the simulation reported this frame.
  function consume(fx, G, events) {
    for (var k = 0; k < events.length; k++) {
      var e = events[k];
      if (e.type === 'blood') spawn(fx, e.x, e.y, e.n * 3, ['#7a1010', '#5a0a0a', '#9a1a14'], e.crit ? 3 : 2, 40);
      else if (e.type === 'debris') spawn(fx, e.x, e.y, 14, ['#8a6a42', '#b8c8d0', '#6a5030'], 2.4, 50);
      else if (e.type === 'shot') fx.tracers.push({ x0: e.x0, y0: e.y0, x1: e.x1, y1: e.y1, t: 0.07 });
      else if (e.type === 'muzzle') { fx.flashes.push({ x: e.x, y: e.y, t: 0.08 }); DD.View.R.shake = Math.max(DD.View.R.shake, 3); }
      else if (e.type === 'hurt') { fx.hurtT = 0.5; DD.View.R.shake = Math.max(DD.View.R.shake, 4); }
    }
  }

  function smoke(fx, G, R, ctx, dt) {
    var w = G.world, b = R.bounds;
    if (!w.smokes) return;
    fx.smoke = fx.smoke || [];
    for (var k = 0; k < w.smokes.length; k++) {
      var s = w.smokes[k];
      if (s.x < b.x0 - 6 || s.x > b.x1 + 6 || s.y < b.y0 - 6 || s.y > b.y1 + 6) continue;
      if (Math.random() < dt * 7 * s.s && fx.smoke.length < 220) {
        fx.smoke.push({ x: s.x + (Math.random() - 0.5) * s.s, y: s.y + (Math.random() - 0.5) * s.s, z: 8, r: 3 + Math.random() * 3, life: 0, max: 5 + Math.random() * 3, s: s.s });
      }
    }
    var L = DD.Time.daylight(G);
    var base = Math.round(40 + 50 * L);
    for (var i = fx.smoke.length - 1; i >= 0; i--) {
      var p = fx.smoke[i];
      p.life += dt;
      if (p.life > p.max) { fx.smoke.splice(i, 1); continue; }
      p.z += dt * 14; p.r += dt * 3.2;
      var sc = DD.View.toScreen(p.x, p.y);
      var x = sc[0] + p.life * 9, y = sc[1] - p.z;
      if (x < -40 || x > VW + 40 || y < -40 || y > VH + 40) continue;
      var a = Math.min(1, p.life * 2) * (1 - p.life / p.max) * 0.38;
      ctx.fillStyle = 'rgba(' + base + ',' + (base - 2) + ',' + (base - 4) + ',' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(Math.round(x), Math.round(y), p.r, 0, 6.29); ctx.fill();
      if (p.life < 0.6 && p.s > 1) { ctx.fillStyle = 'rgba(255,120,40,' + (0.5 - p.life * 0.8).toFixed(2) + ')'; ctx.fillRect(Math.round(sc[0]), Math.round(sc[1] - 8 - p.z * 0.3), 1, 1); }
    }
  }

  function draw(G, ctx, R, dt) {
    var fx = this, k;
    smoke(fx, G, R, ctx, dt);
    // particles
    for (k = fx.parts.length - 1; k >= 0; k--) {
      var p = fx.parts[k];
      p.life -= dt;
      if (p.z > 0) { p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= 160 * dt; p.z = Math.max(0, p.z + p.vz * dt); }
      if (p.life <= 0) { fx.parts.splice(k, 1); continue; }
      var s = DD.View.toScreen(p.x, p.y);
      ctx.fillStyle = p.col;
      ctx.fillRect(Math.round(s[0]), Math.round(s[1] - p.z), p.s, p.s);
    }
    // tracers
    for (k = fx.tracers.length - 1; k >= 0; k--) {
      var t = fx.tracers[k];
      t.t -= dt;
      if (t.t <= 0) { fx.tracers.splice(k, 1); continue; }
      var a = DD.View.toScreen(t.x0, t.y0), b = DD.View.toScreen(t.x1, t.y1);
      ctx.strokeStyle = 'rgba(255,230,160,' + (t.t / 0.07 * 0.8).toFixed(2) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(a[0], a[1] - 10); ctx.lineTo(b[0], b[1] - 10); ctx.stroke();
    }
    for (k = fx.flashes.length - 1; k >= 0; k--) {
      var f = fx.flashes[k];
      f.t -= dt;
      if (f.t <= 0) { fx.flashes.splice(k, 1); continue; }
      var fs = DD.View.toScreen(f.x, f.y);
      ctx.fillStyle = '#fff2b0';
      ctx.fillRect(Math.round(fs[0]) - 2, Math.round(fs[1]) - 12, 4, 3);
      ctx.fillStyle = '#ffb040';
      ctx.fillRect(Math.round(fs[0]) - 1, Math.round(fs[1]) - 13, 2, 5);
    }
    // rain
    var rain = G.weather.rain;
    var want = Math.floor(rain * 220);
    while (fx.drops.length < want) fx.drops.push({ x: Math.random() * (VW + 60), y: Math.random() * VH, v: 260 + Math.random() * 120 });
    if (fx.drops.length > want) fx.drops.length = want;
    if (want > 0) {
      var inside = R.playerB !== 0;
      ctx.strokeStyle = inside ? 'rgba(150,170,200,0.12)' : 'rgba(170,190,220,0.35)';
      ctx.beginPath();
      for (k = 0; k < fx.drops.length; k++) {
        var d = fx.drops[k];
        d.y += d.v * dt; d.x -= d.v * 0.25 * dt;
        if (d.y > VH) { d.y = -8; d.x = Math.random() * (VW + 60); }
        ctx.moveTo(Math.round(d.x), Math.round(d.y)); ctx.lineTo(Math.round(d.x + 2), Math.round(d.y - 7));
      }
      ctx.stroke();
    }
    // pain and danger at the screen edge
    var pl = G.player;
    if (fx.hurtT > 0) fx.hurtT -= dt;
    var edge = Math.max(fx.hurtT * 1.2, pl.health < 35 ? (0.25 + 0.15 * Math.sin(R.time * 5)) * (1 - pl.health / 35) : 0);
    if (edge > 0.01) {
      var g = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.3, VW / 2, VH / 2, VW * 0.6);
      g.addColorStop(0, 'rgba(120,0,0,0)'); g.addColorStop(1, 'rgba(140,0,0,' + Math.min(0.7, edge).toFixed(2) + ')');
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    if (pl.fatigue > 85 && !pl.asleep) {
      ctx.fillStyle = 'rgba(0,0,0,' + ((pl.fatigue - 85) / 15 * 0.35 * (0.7 + 0.3 * Math.sin(R.time * 0.8))).toFixed(2) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }
    var sleepTarget = pl.asleep ? 0.88 : 0;
    fx.sleepFade += (sleepTarget - fx.sleepFade) * Math.min(1, dt * 2);
    if (fx.sleepFade > 0.01) { ctx.fillStyle = 'rgba(0,0,0,' + fx.sleepFade.toFixed(2) + ')'; ctx.fillRect(0, 0, VW, VH); }
  }

  DD.FX = { create: function () { var f = create(); f.draw = draw; return f; }, consume: consume };
})(typeof window !== 'undefined' ? window : globalThis);
