// Start-up, input, scaling, the fixed-timestep loop, saving and loading.
(function (root) {
  'use strict';
  var DD = root.DD;
  var C = DD.C, K = DD.UIK;

  var canvas, ctx, uiRoot, fx;
  var G = null, paused = true, scale = 2;
  var keys = {}, mouse = { x: C.VW / 2, y: C.VH / 2, l: false, r: false, lPressed: false, over: false };
  var pressed = {};          // one-shot keys this frame
  var sneakToggle = false;
  var pending = { push: false, interact: false, reload: false, light: false, quick: 0, attackPressed: false };
  var settings = { master: 0.8, sfx: 0.9, amb: 0.6, shake: true, fps: false };

  // ---------- settings and saves ----------
  function loadSettings() {
    try { var s = JSON.parse(DD.Store.get(C.SETTINGS_KEY)); if (s) for (var k in settings) if (k in s) settings[k] = s[k]; } catch (e) { /* defaults */ }
  }
  function applySettings(s) {
    settings = s;
    try { DD.Store.set(C.SETTINGS_KEY, JSON.stringify(s)); } catch (e) { /* private mode */ }
    DD.Audio.setVolumes({ master: s.master, sfx: s.sfx, amb: s.amb });
  }

  function save() {
    if (!G || G.player.dead || (G.mission && G.mission.result)) return false;
    try {
      DD.Store.set(C.SAVE_KEY, JSON.stringify(DD.Save.serialize(G)));
      return true;
    } catch (e) {
      DD.say(G, 'Could not save: ' + e.message, 'bad');
      return false;
    }
  }
  function saveInfo() {
    var raw;
    try { raw = DD.Store.get(C.SAVE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try {
      var d = JSON.parse(raw);
      if (d.v !== DD.Save.VERSION) return { error: 'Your save is from another version and cannot be loaded.', day: '?', clock: '?', at: Date.now() };
      var day = Math.floor(d.time / C.DAY) + 1, m = Math.floor(d.time % C.DAY);
      return { day: day, clock: (m / 60 < 10 ? '0' : '') + Math.floor(m / 60) + ':' + (m % 60 < 10 ? '0' : '') + (m % 60), at: d.savedAt };
    } catch (e) { return { error: 'Your save is damaged and cannot be loaded.', day: '?', clock: '?', at: Date.now() }; }
  }

  // ---------- starting and stopping ----------
  function startGame(g) {
    G = g;
    fx = DD.FX.create();
    DD.View.snapCamera(G);
    DD.Panels.closeAll();
    DD.Menus.hide();
    DD.HUD.show(true);
    DD.Touch.show(true);
    if (DD.Touch.T.on) {
      for (var k = 0; k < G.msgs.length; k++) if (G.msgs[k].text.indexOf('WASD') === 0) G.msgs[k].text = 'Left thumb moves (drag far to run). ATTACK aims itself. USE does what it says. ? for help.';
    }
    paused = false;
    keys = {}; pressed = {};
  }
  function newGame(seed, pop, tutorial, mode) {
    DD.Audio.init(); DD.Audio.resume();
    var g = DD.Game.create(seed, { population: pop, tutorial: tutorial !== false, mode: mode });
    startGame(g);
    save();
  }
  function continueGame() {
    DD.Audio.init(); DD.Audio.resume();
    try {
      var g = DD.Save.deserialize(JSON.parse(DD.Store.get(C.SAVE_KEY)));
      startGame(g);
    } catch (e) {
      console.error(e);
      alertBox('Could not load the save: ' + e.message);
    }
  }
  function alertBox(msg) {
    var t = K.el('div', 'toast', K.esc(msg));
    uiRoot.appendChild(t);
    setTimeout(function () { t.remove(); }, 3000);
  }
  function pause() {
    if (!G || G.player.dead) return;
    paused = true;
    DD.Panels.close('actions');
    DD.Touch.show(false);
    document.getElementById('tut').classList.add('hidden');
    DD.Menus.showPause();
    keys = {};
  }
  function resume() { paused = false; DD.Menus.hide(); DD.Touch.show(true); keys = {}; }
  function toMenu() {
    if (G && !G.player.dead) save();   // save() skips a finished mission
    paused = true;
    DD.Panels.closeAll();
    DD.HUD.show(false);
    DD.Touch.show(false);
    document.getElementById('tut').classList.add('hidden');
    DD.Menus.showMenu();
  }

  // ---------- input ----------
  function code(e) { return e.code || e.key; }
  function onKey(e, down) {
    var c = code(e);
    if (down && !keys[c]) pressed[c] = true;
    keys[c] = down;
    var block = ['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'KeyF', 'KeyS', 'KeyW', 'KeyD', 'KeyA', 'KeyR', 'KeyM', 'KeyI', 'KeyH', 'KeyB', 'KeyE', 'KeyQ'];
    if (G && !paused && (block.indexOf(c) >= 0 || e.ctrlKey) && !(e.target && e.target.tagName === 'INPUT')) e.preventDefault();
    if (!down) return;
    if (c === 'Escape') {
      e.preventDefault();
      if (!G || G.player.dead) return;
      if (paused) { if (DD.Menus.current() === 'pause') resume(); else if (DD.Menus.current() === 'settings' || DD.Menus.current() === 'controls') DD.Menus.showPause(); return; }
      if (DD.Panels.anyOpen()) DD.Panels.closeAll(); else pause();
    }
  }

  function pointer(e) {
    var r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width * C.VW;
    mouse.y = (e.clientY - r.top) / r.height * C.VH;
  }

  function wire() {
    window.addEventListener('keydown', function (e) { onKey(e, true); });
    window.addEventListener('keyup', function (e) { onKey(e, false); });
    window.addEventListener('blur', function () { keys = {}; mouse.l = mouse.r = false; if (!DD.YT.inYT && G && !paused && !G.player.dead && !DD.Main.noAutoPause) pause(); });
    // YouTube requires onPause/onResume instead of the Page Visibility API or unload handlers
    if (!DD.YT.inYT) {
      document.addEventListener('visibilitychange', function () { if (document.hidden && G && !paused && !G.player.dead) { save(); if (!DD.Main.noAutoPause) pause(); } });
      window.addEventListener('beforeunload', function (e) {
        if (G && !G.player.dead && !paused) { save(); e.preventDefault(); e.returnValue = ''; }
        else if (G && !G.player.dead) save();
      });
    }
    window.addEventListener('mousemove', pointer);
    canvas.addEventListener('mousedown', function (e) {
      if (DD.Touch.T.on && (e.sourceCapabilities ? e.sourceCapabilities.firesTouchEvents : true)) return;   // a tap, not a click
      pointer(e);
      DD.Audio.resume();
      if (e.button === 0) { mouse.l = true; mouse.lPressed = true; DD.Panels.close('actions'); }
      if (e.button === 2) mouse.r = true;
    });
    window.addEventListener('mouseup', function (e) { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    canvas.addEventListener('mouseenter', function () { mouse.over = true; });
    canvas.addEventListener('mouseleave', function () { mouse.over = false; });
    // dropping an item from a panel onto the world drops it on the floor
    canvas.addEventListener('dragover', function (e) { if (DD.Panels.P.drag) e.preventDefault(); });
    canvas.addEventListener('drop', function (e) {
      e.preventDefault();
      var dr = DD.Panels.P.drag;
      if (!dr || !G) return;
      if (dr.src === 'inv') DD.Inv.drop(G, dr.e, dr.e.n);
      DD.Panels.P.drag = null;
      DD.Panels.refresh(true);
    });
    window.addEventListener('resize', resize);
  }

  function buildInput() {
    var inp = DD.Game.blankInput();
    if (!G) return inp;
    var w = DD.View.toWorld(mouse.x, mouse.y + 10 + DD.View.aimLift());
    inp.aimX = w[0]; inp.aimY = w[1];
    var typing = document.activeElement && document.activeElement.tagName === 'INPUT';
    if (typing) return inp;
    if (keys.KeyW || keys.ArrowUp) inp.my -= 1;
    if (keys.KeyS || keys.ArrowDown) inp.my += 1;
    if (keys.KeyA || keys.ArrowLeft) inp.mx -= 1;
    if (keys.KeyD || keys.ArrowRight) inp.mx += 1;
    inp.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
    if (pressed.KeyC) sneakToggle = !sneakToggle;
    if (inp.sprint && (inp.mx || inp.my)) sneakToggle = false;
    inp.sneak = !!(keys.ControlLeft || keys.ControlRight) || sneakToggle;
    inp.attack = mouse.l;
    // one-shot presses wait in `pending` until a simulation step has used them
    if (mouse.lPressed) pending.attackPressed = true;
    if (pressed.Space) pending.push = true;
    if (pressed.KeyE) pending.interact = true;
    if (pressed.KeyR) pending.reload = true;
    if (pressed.KeyF) pending.light = true;
    for (var q = 1; q <= 4; q++) if (pressed['Digit' + q] && !DD.Panels.isOpen('actions')) pending.quick = q;
    DD.Touch.take(pending, G);
    inp.attackPressed = pending.attackPressed;
    inp.aim = mouse.r;
    inp.push = pending.push; inp.interact = pending.interact; inp.reload = pending.reload;
    inp.light = pending.light; inp.quick = pending.quick;
    G.touch = DD.Touch.apply(G, inp, 1 / 60);
    return inp;
  }

  function handleUIKeys() {
    if (pressed.KeyI) DD.Panels.toggle('inv');
    if (pressed.KeyB) DD.Panels.toggle('craft');
    if (pressed.Tab) DD.Panels.toggle('char');
    if (pressed.KeyM) DD.Panels.toggle('map');
    if (pressed.KeyH) DD.Panels.toggle('help');
    if (pressed.KeyQ) { if (DD.Panels.isOpen('actions')) DD.Panels.close('actions'); else DD.Panels.showActions(G); }
    if (DD.Panels.isOpen('actions')) {
      // a number picks an action here, and must not also switch weapons
      for (var n = 1; n <= 9; n++) if (pressed['Digit' + n]) { DD.Panels.runAction(G, n - 1); pressed['Digit' + n] = false; }
    }
  }

  // ---------- events from the simulation ----------
  function consume() {
    var out = G.out;
    DD.FX.consume(fx, G, out);
    for (var k = 0; k < out.length; k++) {
      var e = out[k];
      if (e.type === 'sfx') DD.Audio.play(e.name, e);
      else if (e.type === 'openLoot') DD.Panels.openLoot(G, e.car ? -1 : e.i, e.car);
      else if (e.type === 'sleep') { DD.Panels.closeAll(); save(); }
      else if (e.type === 'death') onDeath();
      else if (e.type === 'mission') onMission(e.result);
    }
    if (!settings.shake) DD.View.R.shake = 0;
    out.length = 0;
    if (G.wantSave) { G.wantSave = false; if (save()) DD.say(G, 'Game saved.', 'info'); }
  }

  // One Night finished (extracted, or dawn came): drop the save and show the result
  function onMission(result) {
    DD.Store.remove(C.SAVE_KEY);
    DD.Panels.closeAll();
    setTimeout(function () {
      if (!G || G.player.dead) return;   // death screen takes over
      paused = true; DD.HUD.show(false); DD.Touch.show(false); document.getElementById('tut').classList.add('hidden');
      DD.Menus.showEnd(G, result);
    }, result === 'win' ? 800 : 400);
  }

  function onDeath() {
    try { DD.Store.remove(C.SAVE_KEY); } catch (e) { /* ignore */ }
    DD.Panels.closeAll();
    setTimeout(function () { if (G && G.player.dead) { DD.HUD.show(false); DD.Touch.show(false); document.getElementById('tut').classList.add('hidden'); DD.Menus.showDeath(G); } }, 2500);
  }

  // ---------- loop ----------
  var STEP = 1 / 60, acc = 0, last = 0, fpsN = 0, fpsT = 0, fps = 60;
  var held = false, looping = true;   // held: YouTube paused us, so run nothing
  function frame(t) {
    if (held) { looping = false; return; }
    requestAnimationFrame(frame);
    var dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    fpsN++; fpsT += dt;
    if (fpsT >= 1) { fps = fpsN; fpsN = 0; fpsT = 0; }

    if (G && !paused) {
      handleUIKeys();
      acc += dt;
      var input = buildInput();
      var n = 0;
      while (acc >= STEP && n < 6) {
        DD.Game.step(G, input, STEP);
        // one-shot inputs only count once
        input.push = input.interact = input.reload = input.light = false; input.quick = 0; input.attackPressed = false;
        pending = { push: false, interact: false, reload: false, light: false, quick: 0, attackPressed: false };
        acc -= STEP; n++;
      }
      if (n >= 6) acc = 0;
      mouse.lPressed = false;
      consume();
      DD.View.updateCamera(G, dt, input);
      DD.View.draw(G, dt, input, fx);
      DD.TutorialUI.drawMarker(G, ctx, DD.View.R.time);
      drawCursor();
      DD.HUD.update(G, settings, fps);
      DD.Touch.update(G);
      DD.TutorialUI.update(G);
      DD.Panels.update(G, dt);
      DD.MapUI.update(G);
      DD.Audio.update(G, dt);
    } else if (G) {
      // paused: keep the last frame, dimmed by the menu
      DD.Audio.update(null, dt);
    } else {
      drawTitleBackdrop(dt);
    }
    pressed = {};
  }

  function drawCursor() {
    if (!mouse.over || DD.Touch.T.on) return;
    var x = Math.round(mouse.x), y = Math.round(mouse.y);
    var aiming = mouse.r;
    ctx.fillStyle = aiming ? '#ff5a3c' : '#e8dcb4';
    ctx.fillRect(x - 5, y, 3, 1); ctx.fillRect(x + 3, y, 3, 1);
    ctx.fillRect(x, y - 5, 1, 3); ctx.fillRect(x, y + 3, 1, 3);
    if (aiming) ctx.fillRect(x, y, 1, 1);
  }

  // drifting fog behind the title menu
  var fog = [], fogT = 0;
  function drawTitleBackdrop(dt) {
    fogT += dt;
    ctx.fillStyle = '#0a0b0c'; ctx.fillRect(0, 0, C.VW, C.VH);
    if (!fog.length) for (var k = 0; k < 40; k++) fog.push({ x: Math.random() * C.VW, y: Math.random() * C.VH, r: 30 + Math.random() * 70, v: 4 + Math.random() * 10 });
    for (var i = 0; i < fog.length; i++) {
      var f = fog[i];
      f.x += f.v * dt; if (f.x - f.r > C.VW) f.x = -f.r;
      var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
      g.addColorStop(0, 'rgba(60,62,66,0.10)'); g.addColorStop(1, 'rgba(60,62,66,0)');
      ctx.fillStyle = g; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    // a skyline of dead houses
    ctx.fillStyle = '#050506';
    var base = C.VH - 60;
    for (var x = 0; x < C.VW; x += 46) {
      var h = 30 + ((x * 7919) % 50);
      ctx.fillRect(x, base - h, 40, h + 60);
      ctx.beginPath(); ctx.moveTo(x - 3, base - h); ctx.lineTo(x + 20, base - h - 16); ctx.lineTo(x + 43, base - h); ctx.fill();
      if ((x / 46) % 3 === 1 && Math.sin(fogT * 3 + x) > -0.6) { ctx.fillStyle = 'rgba(200,150,70,0.5)'; ctx.fillRect(x + 12, base - h + 12, 5, 6); ctx.fillStyle = '#050506'; }
    }
    // shamblers on the horizon
    for (var z = 0; z < 6; z++) {
      var zx = ((fogT * (6 + z)) + z * 120) % (C.VW + 40) - 20, zy = base + 30 + (z % 3) * 6;
      ctx.fillStyle = '#020203';
      ctx.fillRect(Math.round(zx), zy - 18, 6, 12); ctx.fillRect(Math.round(zx) + 1, zy - 23, 4, 5);
      ctx.fillRect(Math.round(zx) + 5, zy - 16, 5, 2);
      var ph = Math.sin(fogT * 4 + z);
      ctx.fillRect(Math.round(zx) + (ph > 0 ? 0 : 2), zy - 6, 2, 6); ctx.fillRect(Math.round(zx) + (ph > 0 ? 4 : 3), zy - 6, 2, 6);
    }
  }

  function resize() {
    var sw = window.innerWidth, sh = window.innerHeight;
    scale = Math.max(1, Math.min(Math.floor(sw / C.VW), Math.floor(sh / C.VH)));
    // fill the window: if integer scaling leaves big borders, use a fractional fit
    var fit = Math.min(sw / C.VW, sh / C.VH);
    if (fit - scale > 0.35) scale = fit;
    var w = Math.round(C.VW * scale), h = Math.round(C.VH * scale);
    canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
    canvas.style.left = Math.round((sw - w) / 2) + 'px'; canvas.style.top = Math.round((sh - h) / 2) + 'px';
  }

  // YouTube pause: save, show the pause menu, stop the loop and the audio. Resume restarts them.
  function ytPause() {
    if (G && !G.player.dead) save();
    pause();
    held = true;
    DD.Audio.hold(true);
  }
  function ytResume() {
    held = false;
    DD.Audio.hold(false);
    if (!looping) { looping = true; last = 0; requestAnimationFrame(frame); }
  }

  // fullscreen button for desktop (touch has its own in the top bar; YouTube provides its own)
  function addFullscreen() {
    var d = document.documentElement;
    if (DD.YT.inYT || !d.requestFullscreen) return;
    var b = K.el('div', 'pe', '[ ]'); b.id = 'fs'; b.title = 'Fullscreen';
    b.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen(); else d.requestFullscreen().catch(function () { /* blocked by the host page */ });
    });
    uiRoot.appendChild(b);
  }

  function boot() {
    canvas = document.getElementById('game');
    canvas.width = C.VW; canvas.height = C.VH;
    ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    uiRoot = document.getElementById('ui');
    DD.Sprites.init();
    DD.View.init(ctx);
    DD.HUD.build(uiRoot);
    DD.Panels.build(uiRoot, function () { return G; });
    DD.MapUI.build(uiRoot);
    DD.Touch.build(uiRoot, canvas);
    DD.TutorialUI.build(uiRoot);
    DD.Menus.build(uiRoot, {
      newGame: newGame, continueGame: continueGame, saveInfo: saveInfo, save: save, toMenu: toMenu, resume: resume,
      settings: function () { return settings; }, applySettings: applySettings, inGame: function () { return !!G && !G.player.dead; },
      game: function () { return G; }
    });
    DD.HUD.show(false);
    wire();
    addFullscreen();
    resize();
    requestAnimationFrame(frame);
    // loading screen is up: tell YouTube, load the cloud save, then show the menu and report ready
    DD.YT.firstFrameReady();
    DD.YT.init({ onPause: ytPause, onResume: ytResume }, function () {
      loadSettings();
      DD.Audio.setVolumes({ master: settings.master, sfx: settings.sfx, amb: settings.amb });
      DD.Menus.showMenu();
      var b = document.getElementById('boot'); if (b) b.remove();
      DD.YT.gameReady();
    });
  }

  // handy for testing from the console
  DD.Main = {
    game: function () { return G; }, save: save, newGame: newGame, continueGame: continueGame, pause: pause, resume: resume, ytPause: ytPause, ytResume: ytResume,
    // advance n frames by hand (for automated checks when the page is hidden)
    debugFrames: function (n, opts) {
      var raf = root.requestAnimationFrame;
      root.requestAnimationFrame = function () { return 0; };
      try {
        for (var i = 0; i < (n || 1); i++) {
          if (opts && opts.keys) for (var k in opts.keys) keys[k] = opts.keys[k];
          if (opts && opts.press) for (var j = 0; j < opts.press.length; j++) pressed[opts.press[j]] = true;
          if (opts && opts.mouse) { for (var m in opts.mouse) mouse[m] = opts.mouse[m]; }
          frame(last + 1000 / 60);
        }
      } finally { root.requestAnimationFrame = raf; if (opts && opts.keys) keys = {}; }
    }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(typeof window !== 'undefined' ? window : globalThis);
