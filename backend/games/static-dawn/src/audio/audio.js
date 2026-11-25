// Every sound is synthesised with Web Audio. Positional sounds are panned by
// where they are on screen, quieter with distance, and muffled through walls,
// so you hear zombies moving in the next room before you see them.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};

  var A = { ctx: null, master: null, sfx: null, amb: null, noise: null, wind: null, windF: null, rain: null,
    muted: false, held: false, groanT: 2, beatT: 0, vol: { master: 0.8, sfx: 0.9, amb: 0.6 }, G: null };

  function init() {
    if (A.ctx) return;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    var ctx = A.ctx = new AC();
    A.master = ctx.createGain(); A.master.connect(ctx.destination);
    var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
    comp.connect(A.master);
    A.sfx = ctx.createGain(); A.sfx.connect(comp);
    A.amb = ctx.createGain(); A.amb.connect(comp);
    // a short echo for gunshots and bangs
    A.verb = ctx.createDelay(1); A.verb.delayTime.value = 0.13;
    var fb = ctx.createGain(); fb.gain.value = 0.32;
    var vf = ctx.createBiquadFilter(); vf.type = 'lowpass'; vf.frequency.value = 1800;
    A.verb.connect(vf); vf.connect(fb); fb.connect(A.verb); vf.connect(A.sfx);
    var len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    A.noise = buf;
    // wind bed
    var wn = ctx.createBufferSource(); wn.buffer = buf; wn.loop = true;
    A.windF = ctx.createBiquadFilter(); A.windF.type = 'lowpass'; A.windF.frequency.value = 420; A.windF.Q.value = 3;
    A.wind = ctx.createGain(); A.wind.gain.value = 0.0;
    wn.connect(A.windF); A.windF.connect(A.wind); A.wind.connect(A.amb); wn.start();
    // rain bed
    var rn = ctx.createBufferSource(); rn.buffer = buf; rn.loop = true; rn.playbackRate.value = 0.8;
    var rf = ctx.createBiquadFilter(); rf.type = 'highpass'; rf.frequency.value = 1400;
    A.rainF = ctx.createBiquadFilter(); A.rainF.type = 'lowpass'; A.rainF.frequency.value = 7000;
    A.rain = ctx.createGain(); A.rain.gain.value = 0;
    rn.connect(rf); rf.connect(A.rainF); A.rainF.connect(A.rain); A.rain.connect(A.amb); rn.start();
    setVolumes(A.vol);
  }

  function resume() { if (A.ctx && !A.held && A.ctx.state === 'suspended') A.ctx.resume(); }
  // YouTube pause: stop all audio processing until resumed
  function hold(on) { A.held = on; if (A.ctx) { if (on) A.ctx.suspend(); else resume(); } }
  // YouTube's own mute setting: silence everything
  function setMuted(m) { A.muted = m; setVolumes(A.vol); }

  function setVolumes(v) {
    A.vol = v;
    if (!A.ctx) return;
    A.master.gain.value = A.muted ? 0 : v.master;
    A.sfx.gain.value = v.sfx;
    A.amb.gain.value = v.amb;
  }

  // ---------- building blocks ----------
  function out(pan, muffle, verb) {
    var ctx = A.ctx, node = A.sfx;
    var p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p) { p.pan.value = Math.max(-1, Math.min(1, pan || 0)); p.connect(node); node = p; }
    if (muffle) {
      var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = muffle; f.connect(node); node = f;
    }
    if (verb) {
      var g = ctx.createGain(); g.gain.value = verb; g.connect(A.verb);
      var split = ctx.createGain(); split.connect(node); split.connect(g); node = split;
    }
    return node;
  }

  function burst(o, dest, t0) {
    var ctx = A.ctx, t = t0 || ctx.currentTime;
    var s = ctx.createBufferSource(); s.buffer = A.noise; s.playbackRate.value = o.rate || 1;
    var f = ctx.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.value = o.f || 800; f.Q.value = o.q || 1;
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + (o.atk || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + o.dur + 0.05);
  }

  function tone(o, dest, t0) {
    var ctx = A.ctx, t = t0 || ctx.currentTime;
    var osc = ctx.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f1) osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + (o.atk || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    var node = g;
    if (o.lp) { var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; g.connect(f); node = f; }
    osc.connect(g); node.connect(dest);
    osc.start(t); osc.stop(t + o.dur + 0.05);
  }

  function groan(dest, o) {
    var ctx = A.ctx, t = ctx.currentTime + (o.delay || 0);
    var dur = o.dur || (1 + Math.random() * 1.4);
    var f0 = (o.pitch || 1) * (70 + Math.random() * 60);
    var osc = ctx.createOscillator(); osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.linearRampToValueAtTime(f0 * (0.7 + Math.random() * 0.25), t + dur);
    var lfo = ctx.createOscillator(); lfo.frequency.value = 5 + Math.random() * 4;
    var lg = ctx.createGain(); lg.gain.value = f0 * 0.06;
    lfo.connect(lg); lg.connect(osc.frequency);
    var form = ctx.createBiquadFilter(); form.type = 'bandpass'; form.Q.value = 4;
    form.frequency.setValueAtTime(380 + Math.random() * 250, t);
    form.frequency.linearRampToValueAtTime(600 + Math.random() * 300, t + dur * 0.4);
    form.frequency.linearRampToValueAtTime(300, t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(o.vol, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(form); form.connect(g); g.connect(dest);
    var n = ctx.createBufferSource(); n.buffer = A.noise;
    var nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 900; nf.Q.value = 1;
    var ng = ctx.createGain(); ng.gain.value = o.vol * 0.25;
    n.connect(nf); nf.connect(ng); ng.connect(g);
    osc.start(t); lfo.start(t); n.start(t, Math.random()); osc.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1); n.stop(t + dur + 0.1);
  }

  // ---------- where a sound is ----------
  function place(x, y) {
    var G = A.G;
    if (!G || x === undefined) return { vol: 1, pan: 0, muffle: 0 };
    var p = G.player, dx = x - p.x, dy = y - p.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    var vol = 1 / (1 + d * d * 0.012);
    var pan = Math.max(-1, Math.min(1, (dx - dy) / 14));
    var muffle = 0;
    if (d > 1.5 && !DD.World.los(G.world, p.x, p.y, x, y)) muffle = 650;
    return { vol: vol, pan: pan, muffle: muffle, d: d };
  }

  function play(name, e) {
    if (!A.ctx || A.ctx.state !== 'running') return;
    e = e || {};
    var pl = place(e.x, e.y), v = pl.vol;
    if (v < 0.02) return;
    var dest = out(pl.pan, pl.muffle, (name === 'pistol' || name === 'shotgun' || name === 'bang' || name === 'doorBreak' || name === 'glass') ? 0.5 : 0);
    var t = A.ctx.currentTime, k;
    switch (name) {
      case 'step':
        var sv = e.gait === 'run' ? 0.22 : e.gait === 'sneak' ? 0.05 : 0.12;
        if (e.surface === 'wood') { burst({ f: 500, q: 2, vol: sv, dur: 0.07, filter: 'bandpass' }, dest); tone({ f: 120, f1: 80, vol: sv * 0.5, dur: 0.05 }, dest); }
        else if (e.surface === 'soft') burst({ f: 700, vol: sv * 0.8, dur: 0.08 }, dest);
        else burst({ f: 1800, q: 1.5, vol: sv * 0.7, dur: 0.05, filter: 'bandpass' }, dest);
        break;
      case 'swing': burst({ f: 600, f1: 2400, filter: 'bandpass', q: 1.2, vol: 0.18, dur: 0.16, atk: 0.04 }, dest); break;
      case 'hit':
        burst({ f: 380, vol: 0.5 * v, dur: 0.12 }, dest);
        tone({ f: 110, f1: 50, vol: 0.45 * v, dur: 0.14 }, dest);
        burst({ f: 1200, filter: 'bandpass', q: 3, vol: 0.12 * v, dur: 0.18 }, dest, t + 0.03);
        break;
      case 'zdie': groan(dest, { vol: 0.25 * v, dur: 0.7, pitch: 0.7 }); tone({ f: 70, f1: 40, vol: 0.4 * v, dur: 0.3 }, dest, t + 0.25); burst({ f: 300, vol: 0.3 * v, dur: 0.2 }, dest, t + 0.25); break;
      case 'bite': burst({ f: 1600, filter: 'bandpass', q: 2, vol: 0.5, dur: 0.15 }, dest); groan(dest, { vol: 0.35, dur: 0.5, pitch: 1.3 }); break;
      case 'lunge': groan(dest, { vol: 0.22 * v, dur: 0.45, pitch: 1.2 }); break;
      case 'alert': groan(dest, { vol: 0.4 * v, dur: 0.9, pitch: 1.5 }); break;
      case 'doorOpen': tone({ type: 'sawtooth', f: 190, f1: 330, vol: 0.06 * v, dur: 0.45, lp: 900 }, dest); burst({ f: 250, vol: 0.12 * v, dur: 0.08 }, dest); break;
      case 'doorClose': tone({ type: 'sawtooth', f: 300, f1: 200, vol: 0.05 * v, dur: 0.25, lp: 900 }, dest); burst({ f: 220, vol: 0.45 * v, dur: 0.12 }, dest, t + 0.22); tone({ f: 80, f1: 50, vol: 0.3 * v, dur: 0.12 }, dest, t + 0.22); break;
      case 'locked': for (k = 0; k < 3; k++) burst({ f: 3000, filter: 'bandpass', q: 6, vol: 0.18 * v, dur: 0.03 }, dest, t + k * 0.07); break;
      case 'bang': tone({ f: 70, f1: 40, vol: 0.6 * v, dur: 0.22 }, dest); burst({ f: 260, vol: 0.5 * v, dur: 0.18 }, dest); break;
      case 'doorBreak': case 'plankBreak': case 'break':
        burst({ f: 2200, filter: 'bandpass', q: 0.8, vol: 0.6 * v, dur: 0.25 }, dest);
        tone({ f: 90, f1: 35, vol: 0.6 * v, dur: 0.3 }, dest);
        for (k = 0; k < 4; k++) burst({ f: 1200 + k * 400, filter: 'bandpass', q: 4, vol: 0.2 * v, dur: 0.05 }, dest, t + 0.05 + k * 0.04);
        break;
      case 'glass':
        burst({ f: 4000, filter: 'highpass', vol: 0.55 * v, dur: 0.35 }, dest);
        for (k = 0; k < 7; k++) tone({ f: 2500 + Math.random() * 3500, vol: 0.06 * v, dur: 0.2 + Math.random() * 0.4 }, dest, t + Math.random() * 0.3);
        break;
      case 'plank': case 'hammer':
        tone({ type: 'square', f: 420, f1: 260, vol: 0.12 * v, dur: 0.05, lp: 2000 }, dest);
        burst({ f: 900, filter: 'bandpass', q: 2, vol: 0.35 * v, dur: 0.06 }, dest);
        break;
      case 'horn': tone({ type: 'square', f: 392, vol: 0.12, dur: 0.5, lp: 1800 }, dest); tone({ type: 'square', f: 494, vol: 0.1, dur: 0.5, lp: 1800 }, dest); break;
      case 'drag': burst({ f: 260, f1: 420, filter: 'bandpass', q: 2, vol: 0.35 * v, dur: 0.45, atk: 0.08 }, dest); burst({ f: 1400, filter: 'bandpass', q: 6, vol: 0.06 * v, dur: 0.3 }, dest, t + 0.1); break;
      case 'engine': tone({ type: 'sawtooth', f: 48 + (e.rpm || 0) * 50, vol: 0.05, dur: 0.18, lp: 360 }, dest); break;
      case 'crash': burst({ f: 900, vol: 0.8, dur: 0.4 }, dest); tone({ f: 70, f1: 30, vol: 0.7, dur: 0.35 }, dest); for (k = 0; k < 4; k++) tone({ f: 2000 + Math.random() * 2000, vol: 0.05, dur: 0.25 }, dest, t + Math.random() * 0.1); break;
      case 'carStart': tone({ type: 'sawtooth', f: 30, f1: 70, vol: 0.18, dur: 1.0, lp: 500 }, dest); burst({ f: 300, vol: 0.2, dur: 0.6, atk: 0.2 }, dest); break;
      case 'carFail': for (k = 0; k < 3; k++) tone({ type: 'sawtooth', f: 35, f1: 25, vol: 0.12, dur: 0.25, lp: 400 }, dest, t + k * 0.3); break;
      case 'thud': burst({ f: 300, vol: 0.6 * v, dur: 0.15 }, dest); tone({ f: 90, f1: 40, vol: 0.5 * v, dur: 0.2 }, dest); break;
      case 'stairs': for (k = 0; k < 4; k++) burst({ f: 450, filter: 'bandpass', q: 2, vol: 0.14, dur: 0.06 }, dest, t + k * 0.18); break;
      case 'saw': for (k = 0; k < 3; k++) burst({ f: 2600, filter: 'bandpass', q: 3, vol: 0.14, dur: 0.12, atk: 0.05 }, dest, t + k * 0.16); break;
      case 'pistol':
        burst({ f: 3000, vol: 0.9, dur: 0.18 }, dest); tone({ f: 160, f1: 45, vol: 0.8, dur: 0.22 }, dest);
        break;
      case 'shotgun':
        burst({ f: 2200, vol: 1.0, dur: 0.35 }, dest); tone({ f: 110, f1: 30, vol: 1.0, dur: 0.35 }, dest);
        burst({ f: 500, vol: 0.4, dur: 0.6 }, dest, t + 0.03);
        break;
      case 'distantShot':
        var dd = out(pl.pan, 500, 0.6);
        for (k = 0; k < (e.n || 1); k++) { burst({ f: 900, vol: 0.35, dur: 0.3 }, dd, t + k * (0.25 + Math.random() * 0.2)); tone({ f: 90, f1: 40, vol: 0.3, dur: 0.3 }, dd, t + k * 0.3); }
        break;
      case 'click': burst({ f: 3500, filter: 'bandpass', q: 8, vol: 0.2, dur: 0.025 }, dest); break;
      case 'reload': for (k = 0; k < 2; k++) burst({ f: 2600, filter: 'bandpass', q: 6, vol: 0.25, dur: 0.04 }, dest, t + k * 0.25); break;
      case 'reloadDone': burst({ f: 1800, filter: 'bandpass', q: 4, vol: 0.35, dur: 0.06 }, dest); tone({ f: 300, f1: 200, vol: 0.12, dur: 0.06 }, dest, t + 0.02); break;
      case 'equip': case 'pickup': case 'drop': case 'cloth': burst({ f: 1100, filter: 'bandpass', q: 0.8, vol: 0.14, dur: 0.1, atk: 0.02 }, dest); break;
      case 'rummage': for (k = 0; k < 3; k++) burst({ f: 1400 + Math.random() * 800, filter: 'bandpass', q: 1, vol: 0.12, dur: 0.08 }, dest, t + k * 0.11); break;
      case 'eat': for (k = 0; k < 2; k++) burst({ f: 2600, filter: 'bandpass', q: 2, vol: 0.12, dur: 0.06 }, dest, t + k * 0.15); break;
      case 'craft': burst({ f: 1300, filter: 'bandpass', q: 1, vol: 0.15, dur: 0.12 }, dest); break;
      case 'shove': burst({ f: 500, f1: 1500, filter: 'bandpass', vol: 0.25, dur: 0.12 }, dest); tone({ f: 100, f1: 60, vol: 0.4, dur: 0.12 }, dest, t + 0.05); break;
      case 'throw': burst({ f: 800, f1: 2400, filter: 'bandpass', vol: 0.18, dur: 0.2, atk: 0.05 }, dest); break;
      case 'lure': for (k = 0; k < 3; k++) tone({ type: 'square', f: k % 2 ? 1500 : 1100, vol: 0.12 * v, dur: 0.12, lp: 3000 }, dest, t + k * 0.14); break;
      case 'horde':
        var hd = out(pl.pan, 700, 0);
        for (k = 0; k < 7; k++) groan(hd, { vol: 0.25, dur: 2 + Math.random() * 2, pitch: 0.8 + Math.random() * 0.4, delay: Math.random() * 2.5 });
        break;
      case 'helicopter':
        var hn = A.ctx.createBufferSource(); hn.buffer = A.noise; hn.loop = true;
        var hf = A.ctx.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 300;
        var hg = A.ctx.createGain(); hg.gain.value = 0;
        var am = A.ctx.createOscillator(); am.frequency.value = 13; var amg = A.ctx.createGain(); amg.gain.value = 0.35;
        am.connect(amg); amg.connect(hg.gain);
        var env = A.ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.9, t + 2.5); env.gain.exponentialRampToValueAtTime(0.0001, t + 8);
        hn.connect(hf); hf.connect(hg); hg.connect(env); env.connect(out(pl.pan, 0, 0));
        hn.start(t); am.start(t); hn.stop(t + 8.2); am.stop(t + 8.2);
        break;
      case 'powerDown': tone({ type: 'sawtooth', f: 120, f1: 25, vol: 0.2, dur: 2.5, lp: 400 }, dest); break;
      case 'heart': tone({ f: 60, f1: 40, vol: 0.5, dur: 0.12 }, dest); tone({ f: 55, f1: 38, vol: 0.4, dur: 0.12 }, dest, t + 0.2); break;
      case 'ui': tone({ type: 'triangle', f: 600, f1: 500, vol: 0.06, dur: 0.05 }, dest); break;
    }
  }

  // ambience, groans of nearby zombies, the heartbeat
  function update(G, dt) {
    A.G = G;
    if (!A.ctx || A.ctx.state !== 'running' || !G) return;
    var p = G.player, inside = DD.World.buildingAt(G.world, p.x, p.y) !== 0;
    var t = A.ctx.currentTime;
    var night = 1 - DD.Time.daylight(G);
    var windTarget = (inside ? 0.05 : 0.14) * (0.7 + 0.3 * Math.sin(t * 0.13) + 0.2 * night);
    A.wind.gain.setTargetAtTime(windTarget, t, 0.8);
    A.windF.frequency.setTargetAtTime(320 + 260 * (0.5 + 0.5 * Math.sin(t * 0.21)), t, 1.2);
    A.rain.gain.setTargetAtTime(G.weather.rain * (inside ? 0.08 : 0.22), t, 0.5);
    A.rainF.frequency.setTargetAtTime(inside ? 1600 : 7000, t, 0.3);

    A.groanT -= dt;
    if (A.groanT <= 0) {
      A.groanT = 1.2 + Math.random() * 3;
      var near = DD.Zombies.query(G, p.x, p.y, 24);
      if (near.length) {
        var z = near[Math.floor(Math.random() * near.length)];
        var pl = place(z.x, z.y);
        var active = z.state === 'chase' || z.state === 'investigate' || z.state === 'breach';
        if (pl.vol > 0.03 && (active || Math.random() < 0.6)) {
          groan(out(pl.pan, pl.muffle || (pl.d > 12 ? 1200 : 0), 0), { vol: (active ? 0.3 : 0.18) * pl.vol, pitch: z.type === 'tank' ? 0.65 : z.type === 'runner' ? 1.3 : 1 });
        }
        if (near.length > 6) A.groanT *= 0.6;
      } else if (night > 0.5 && Math.random() < 0.3) {
        groan(out(Math.random() * 2 - 1, 500, 0), { vol: 0.06, pitch: 0.8 });
      }
    }
    // engine drone while you drive
    var car = p.driving && DD.Vehicles.byId(G, p.driving);
    if (car && car.engine) {
      if (!A.eng) {
        A.eng = A.ctx.createOscillator(); A.eng.type = 'sawtooth';
        var ef = A.ctx.createBiquadFilter(); ef.type = 'lowpass'; ef.frequency.value = 420;
        A.engG = A.ctx.createGain(); A.engG.gain.value = 0;
        A.eng.connect(ef); ef.connect(A.engG); A.engG.connect(A.sfx); A.eng.start();
      }
      A.eng.frequency.setTargetAtTime(38 + Math.abs(car.speed) * 9, t, 0.1);
      A.engG.gain.setTargetAtTime(0.07 + Math.abs(car.speed) * 0.006, t, 0.1);
    } else if (A.engG) A.engG.gain.setTargetAtTime(0, t, 0.15);
    var scared = p.stress > 70 || p.health < 30;
    if (scared && !p.dead) {
      A.beatT -= dt;
      if (A.beatT <= 0) { A.beatT = p.health < 30 ? 0.75 : 0.9; play('heart'); }
    }
  }

  DD.Audio = { init: init, resume: resume, hold: hold, setMuted: setMuted, play: play, update: update, setVolumes: setVolumes, A: A };
})(typeof window !== 'undefined' ? window : globalThis);
