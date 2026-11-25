// Touch controls for phones and tablets. Turned on when the device has a
// touch screen and a coarse (finger) pointer, or the first time the screen is
// touched; never shown on a desktop with a mouse.
//
// Left half: a floating thumb-stick (push it to the edge to sprint).
// Right side: ATTACK (hold; aims itself at the nearest zombie you can see),
// USE (shows what it will do), SHOVE, RELOAD, SWAP weapon, LIGHT, SNEAK, MORE.
// Top: pause, inventory, crafting, character, map, fullscreen.
// Tapping the world aims there for a moment.
(function (root) {
  'use strict';
  var DD = root.DD;
  var K = DD.UIK;

  var T = {
    on: false, stick: null, mx: 0, my: 0, sprint: false, sneak: false, attack: false, aimFor: 0, aimSX: 0, aimSY: 0,
    pend: { interact: false, push: false, reload: false, light: false, swap: false, more: false },
    nodes: {}
  };

  function isTouchDevice() {
    var coarse = root.matchMedia && root.matchMedia('(pointer: coarse)').matches;
    var touch = ('ontouchstart' in root) || (navigator.maxTouchPoints || 0) > 0;
    return !!(coarse && touch);
  }

  function btn(cls, label, onDown, onUp) {
    var b = K.el('div', 't-btn pe ' + cls, label);
    b.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      b.classList.add('down');
      try { b.setPointerCapture(e.pointerId); } catch (err) { /* old browsers */ }
      if (onDown) onDown();
      DD.Audio.resume();
    });
    function up(e) { b.classList.remove('down'); if (onUp) onUp(); if (e) e.preventDefault(); }
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', function () { b.classList.remove('down'); if (onUp) onUp(); });
    return b;
  }

  function build(uiRoot, canvas) {
    var wrap = K.el('div', 'hidden');
    wrap.id = 'touch';
    // the stick zone
    var zone = K.el('div', 'pe'); zone.id = 't-zone';
    var base = K.el('div'); base.id = 't-base';
    var knob = K.el('div'); knob.id = 't-knob';
    base.appendChild(knob); zone.appendChild(base);
    wrap.appendChild(zone);
    T.nodes.base = base; T.nodes.knob = knob;
    zone.addEventListener('pointerdown', function (e) {
      if (T.stick) return;
      e.preventDefault();
      try { zone.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
      T.stick = { id: e.pointerId, x: e.clientX, y: e.clientY };
      base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px';
      base.classList.add('on');
      move(e);
      DD.Audio.resume();
    });
    function move(e) {
      if (!T.stick || e.pointerId !== T.stick.id) return;
      var R = 52, dx = e.clientX - T.stick.x, dy = e.clientY - T.stick.y, d = Math.hypot(dx, dy);
      var k = d > R ? R / d : 1;
      knob.style.transform = 'translate(' + (dx * k) + 'px,' + (dy * k) + 'px)';
      if (d < 8) { T.mx = 0; T.my = 0; T.sprint = false; return; }
      T.mx = dx / d; T.my = dy / d;
      T.sprint = d > R * 1.6;              // drag well past the ring to run
    }
    function end(e) {
      if (!T.stick || e.pointerId !== T.stick.id) return;
      T.stick = null; T.mx = 0; T.my = 0; T.sprint = false;
      knob.style.transform = ''; base.classList.remove('on');
    }
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    // action buttons
    var pad = K.el('div'); pad.id = 't-pad';
    T.nodes.attack = btn('t-attack', 'ATTACK', function () { T.attack = true; T.attackPressed = true; }, function () { T.attack = false; });
    T.nodes.use = btn('t-use', 'USE', function () { T.pend.interact = true; });
    pad.appendChild(T.nodes.attack);
    pad.appendChild(T.nodes.use);
    pad.appendChild(btn('t-shove', 'SHOVE', function () { T.pend.push = true; }));
    pad.appendChild(btn('t-reload', 'RELOAD', function () { T.pend.reload = true; }));
    pad.appendChild(btn('t-swap', 'SWAP', function () { T.pend.swap = true; }));
    pad.appendChild(btn('t-more', 'MORE', function () { T.pend.more = true; }));
    pad.appendChild(btn('t-light', 'LIGHT', function () { T.pend.light = true; }));
    T.nodes.sneak = btn('t-sneak', 'SNEAK', function () { T.sneak = !T.sneak; T.nodes.sneak.classList.toggle('lit', T.sneak); });
    pad.appendChild(T.nodes.sneak);
    wrap.appendChild(pad);

    // top bar
    var bar = K.el('div'); bar.id = 't-bar';
    [['II', function () { DD.Main.pause(); }], ['BAG', function () { DD.Panels.toggle('inv'); }], ['CRAFT', function () { DD.Panels.toggle('craft'); }],
      ['ME', function () { DD.Panels.toggle('char'); }], ['MAP', function () { DD.Panels.toggle('map'); }], ['?', function () { DD.Panels.toggle('help'); }],
      ['[ ]', fullscreen]].forEach(function (b) { if (b[0] === '[ ]' && (DD.YT.inYT || !document.documentElement.requestFullscreen)) return; bar.appendChild(btn('t-small', b[0], b[1])); });
    wrap.appendChild(bar);

    var rot = K.el('div', 'hidden', '<div>Turn your phone sideways</div><div class="sub">Static Dawn plays in landscape.</div>');
    rot.id = 't-rotate';
    uiRoot.appendChild(rot);
    T.nodes.rotate = rot;

    uiRoot.appendChild(wrap);
    T.nodes.wrap = wrap;

    // tapping the world aims there for a moment
    canvas.addEventListener('pointerdown', function (e) {
      if (!T.on || e.pointerType === 'mouse') return;
      var r = canvas.getBoundingClientRect();
      T.aimSX = (e.clientX - r.left) / r.width * DD.C.VW;
      T.aimSY = (e.clientY - r.top) / r.height * DD.C.VH;
      T.aimFor = 1.5;
    });

    // switch on for touch devices, or on the first real touch anywhere
    if (isTouchDevice()) enable();
    root.addEventListener('touchstart', function () { if (!T.on) enable(); }, { passive: true });
    root.addEventListener('resize', orient);
  }

  function enable() {
    T.on = true;
    document.body.classList.add('touch');
    orient();
  }

  function fullscreen() {
    var d = document.documentElement;
    if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); return; }
    if (d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(function () {
      if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () { /* not allowed */ });
    }).catch(function () { /* not allowed */ });
  }

  function orient() {
    if (!T.on) return;
    T.nodes.rotate.classList.toggle('hidden', !(root.innerHeight > root.innerWidth * 1.1));
  }

  // Show the controls only while playing.
  function show(on) { if (T.nodes.wrap) T.nodes.wrap.classList.toggle('hidden', !(on && T.on)); }

  // The nearest zombie you can actually see, for auto-aim.
  function autoTarget(G) {
    var p = G.player, best = null, bd = 7.5;
    var near = DD.Zombies.query(G, p.x, p.y, bd);
    for (var k = 0; k < near.length; k++) {
      var z = near[k], d = Math.hypot(z.x - p.x, z.y - p.y);
      if (d < bd && DD.World.los(G.world, p.x, p.y, z.x, z.y)) { bd = d; best = z; }
    }
    return best;
  }

  // Fills the game input from the touch state. Returns true when touch is driving the input.
  function apply(G, inp, dt) {
    if (!T.on || !G) return false;
    var p = G.player;
    if (T.mx || T.my) { inp.mx = T.mx; inp.my = T.my; inp.sprint = T.sprint && !T.sneak; }
    inp.sneak = inp.sneak || T.sneak;
    inp.attack = inp.attack || T.attack;
    var pressed = T.attackPressed; T.attackPressed = false;
    if (pressed) inp.attackPressed = true;
    if (p.driving) { inp.attack = false; if (pressed) inp.push = true; return true; }   // the big button is the horn
    // where to point: a tapped spot, else the nearest zombie in view, else where you are heading
    if (T.aimFor > 0) {
      T.aimFor -= dt;
      var wpt = DD.View.toWorld(T.aimSX, T.aimSY + 10 + DD.View.aimLift());
      inp.aimX = wpt[0]; inp.aimY = wpt[1];
    } else {
      var z = autoTarget(G);
      if (z && (T.attack || Math.hypot(z.x - p.x, z.y - p.y) < 4)) { inp.aimX = z.x; inp.aimY = z.y; }
      else if (T.mx || T.my) {
        var sx = T.mx, sy = T.my;
        var dx = (sx + sy) * Math.SQRT1_2, dy = (sy - sx) * Math.SQRT1_2;
        inp.aimX = p.x + dx * 3; inp.aimY = p.y + dy * 3;
      } else { inp.aimX = p.aimX; inp.aimY = p.aimY; }
    }
    var hand = p.equip.hand, gun = hand && DD.Items.ITEMS[hand.id].gun;
    inp.aim = !!(gun && T.attack);           // steadier shots while the trigger is held
    return true;
  }

  // One-shot buttons, handed to the main loop's pending input.
  function take(pending, G) {
    if (!T.on) return;
    if (T.pend.interact) pending.interact = true;
    if (T.pend.push) pending.push = true;
    if (T.pend.reload) pending.reload = true;
    if (T.pend.light) pending.light = true;
    if (T.pend.swap && G) {
      var bar = DD.Player.hotbar(G.player), cur = bar.indexOf(G.player.equip.hand);
      if (bar.length) pending.quick = ((cur + 1) % bar.length) + 1;
    }
    if (T.pend.more && G) { if (DD.Panels.isOpen('actions')) DD.Panels.close('actions'); else DD.Panels.showActions(G); }
    T.pend.interact = T.pend.push = T.pend.reload = T.pend.light = T.pend.swap = T.pend.more = false;
  }

  // The USE button says what it will do.
  var lastUse = '';
  function update(G) {
    if (!T.on || !G) return;
    var p = G.player, label = 'USE';
    if (p.asleep) label = 'WAKE';
    else if (p.driving) label = 'GET OUT';
    else {
      var t = DD.View.R.hover, acts = t ? DD.Building.actions(G, t) : [];
      if (acts.length) label = acts[0].label.split(' ').slice(0, 2).join(' ').toUpperCase();
    }
    if (label !== lastUse) { lastUse = label; T.nodes.use.textContent = label; }
    var hand = p.equip.hand;
    var al = p.driving ? 'HORN' : hand && DD.Items.ITEMS[hand.id].gun ? 'FIRE' : 'ATTACK';
    if (T.nodes.attack.textContent !== al) T.nodes.attack.textContent = al;
    if (p.driving) { /* hold FIRE/GAS to accelerate */ }
  }

  DD.Touch = { T: T, build: build, show: show, apply: apply, take: take, update: update, isTouchDevice: isTouchDevice, enable: enable };
})(typeof window !== 'undefined' ? window : globalThis);
