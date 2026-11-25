// The objective card and the marker in the world for the first-play tutorial.
// Hints name the keys you actually have: keyboard on desktop, buttons on touch.
(function (root) {
  'use strict';
  var DD = root.DD;
  var K = DD.UIK;

  // [title, desktop hint, touch hint]
  var TEXT = {
    move: ['Get your bearings', 'Walk around the house with W A S D.', 'Drag your left thumb to walk.'],
    search: ['Search the kitchen', 'Walk up to the marked cupboard and press E to search it.', 'Walk up to the marked cupboard and tap USE.'],
    take: ['Take the supplies', 'Double-click the bottled water to take it (or select it, then Take).', 'Tap the bottled water, then tap Take.'],
    eat: ['Eat or drink something', 'Press I, select food or water and press Eat or Drink. Hunger and thirst never stop rising.', 'Tap BAG, tap food or water, then Eat or Drink. Hunger and thirst never stop rising.'],
    status: ['Check on yourself', 'Press Tab: health, hunger, temperature, wounds and what helps.', 'Tap ME: health, hunger, temperature, wounds and what helps.'],
    light: ['Turn on your flashlight', 'Press F. Inside, at night, it is pitch black. Batteries run down.', 'Tap LIGHT. Inside, at night, it is pitch black. Batteries run down.'],
    tools: ['Pick up the tools', 'Someone left a hammer, planks, nails and cloth on the floor. Press E on them.', 'Someone left a hammer, planks, nails and cloth on the floor. Tap USE on them.'],
    barricade: ['Board up a window', 'At the marked window press Q and choose Barricade. Zombies come in through windows.', 'At the marked window tap MORE and choose Barricade. Zombies come in through windows.'],
    craft: ['Make a bandage', 'Press B and make a bandage from cloth. Bandages stop bleeding.', 'Tap CRAFT and make a bandage from cloth. Bandages stop bleeding.'],
    map: ['Look at the map', 'Press M. Only places you have seen are drawn.', 'Tap MAP. Only places you have seen are drawn.'],
    sneak: ['Go outside, quietly', 'Go out the front door and walk a few steps sneaking (hold Ctrl, or press C). Running is loud.', 'Go out the front door, tap SNEAK and walk a few steps. Running is loud.'],
    kill: ['Put down the shambler', 'One zombie down the street. Sneak up behind it and swing (left click). If it grabs you, Space shoves it. Gunshots bring the others.', 'One zombie down the street. Sneak up and hold ATTACK. If it grabs you, SHOVE. Gunshots bring the others.'],
    lock: ['Lock yourself in', 'Go home and lock the front door from inside (Q at the door, Lock). Before dark: food, water, boarded windows.', 'Go home and lock the front door from inside (MORE at the door, Lock). Before dark: food, water, boarded windows.']
  };

  var U = { card: null, last: '' };

  function build(uiRoot) {
    var c = K.el('div', 'hidden pe');
    c.id = 'tut';
    c.innerHTML = '<div class="tt"><span class="n"></span><span class="sp"></span><span class="skip">skip tutorial</span></div>' +
      '<div class="ti"></div><div class="th"></div><div class="tp"></div>';
    c.querySelector('.skip').addEventListener('click', function () {
      var G = DD.Main.game();
      if (G) { DD.Tutorial.skip(G); DD.say(G, 'Tutorial skipped. Press H any time for the survival guide.', 'info'); }
      c.classList.add('hidden');
    });
    uiRoot.appendChild(c);
    U.card = c;
  }

  function showMission(ms) {
    var c = U.card;
    c.classList.remove('hidden'); c.classList.add('mis');
    c.querySelector('.n').textContent = 'ONE NIGHT  ' + (ms.step + 1) + ' / ' + ms.of + '  ·  DAWN IN ' + ms.dawn;
    c.querySelector('.ti').textContent = ms.title;
    c.querySelector('.th').textContent = ms.hint;
    var bar = '';
    for (var k = 0; k < ms.of; k++) bar += '<i class="' + (k < ms.step ? 'd' : k === ms.step ? 'c' : '') + '"></i>';
    c.querySelector('.tp').innerHTML = bar;
    if (U.mstep !== ms.step) { U.mstep = ms.step; c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
    U.last = '';
  }

  function update(G) {
    var ms = G && !G.player.dead && DD.Mission ? DD.Mission.status(G) : null;
    if (ms) { showMission(ms); return; }
    U.card.classList.remove('mis');
    var T = G && G.tut;
    var show = T && T.on && !T.done && !G.player.dead;
    U.card.classList.toggle('hidden', !show);
    if (!show) return;
    var ORDER = DD.Tutorial.ORDER, id = ORDER[T.step], tx = TEXT[id];
    var touch = DD.Touch && DD.Touch.T.on;
    var sig = id + touch;
    if (sig === U.last) return;
    U.last = sig;
    U.card.querySelector('.n').textContent = 'TUTORIAL  ' + (T.step + 1) + ' / ' + ORDER.length;
    U.card.querySelector('.ti').textContent = tx[0];
    U.card.querySelector('.th').textContent = touch ? tx[2] : tx[1];
    var bar = '';
    for (var k = 0; k < ORDER.length; k++) bar += '<i class="' + (k < T.step ? 'd' : k === T.step ? 'c' : '') + '"></i>';
    U.card.querySelector('.tp').innerHTML = bar;
    U.card.classList.remove('flash'); void U.card.offsetWidth; U.card.classList.add('flash');
  }

  // A pulsing marker over the thing to use, or an arrow at the screen edge.
  function drawMarker(G, ctx, t) {
    var m = DD.Mission.mark(G) || DD.Tutorial.mark(G);
    if (!m) return;
    var s = DD.View.toScreen(m.x, m.y);
    if (G.player.lv) s[1] -= DD.C.WALL_H;
    var VW = DD.C.VW, VH = DD.C.VH, pulse = 0.5 + 0.5 * Math.sin(t * 5);
    var y = s[1] - (m.z ? 30 : 20) - pulse * 3;
    if (s[0] > 12 && s[0] < VW - 12 && y > 12 && y < VH - 12) {
      ctx.fillStyle = '#120d0b';
      ctx.beginPath(); ctx.moveTo(s[0] - 6, y - 7); ctx.lineTo(s[0] + 6, y - 7); ctx.lineTo(s[0], y + 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgb(' + Math.round(60 + 20 * pulse) + ',' + Math.round(190 + 50 * pulse) + ',200)';
      ctx.beginPath(); ctx.moveTo(s[0] - 4, y - 6); ctx.lineTo(s[0] + 4, y - 6); ctx.lineTo(s[0], y - 1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(90,230,225,' + (0.35 + 0.4 * pulse).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(s[0], s[1], 10 + pulse * 3, 5 + pulse * 1.5, 0, 0, 6.29); ctx.stroke();
    } else {
      // off screen: an arrow on the edge pointing at it
      var cx = VW / 2, cy = VH / 2, dx = s[0] - cx, dy = s[1] - cy;
      var k = Math.min((VW / 2 - 18) / Math.abs(dx || 1e-6), (VH / 2 - 18) / Math.abs(dy || 1e-6));
      var ex = cx + dx * k, ey = cy + dy * k, a = Math.atan2(dy, dx);
      ctx.save(); ctx.translate(ex, ey); ctx.rotate(a);
      ctx.fillStyle = '#120d0b'; ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -7); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgb(' + Math.round(60 + 20 * pulse) + ',' + Math.round(190 + 50 * pulse) + ',200)'; ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }

  DD.TutorialUI = { build: build, update: update, drawMarker: drawMarker, TEXT: TEXT };
})(typeof window !== 'undefined' ? window : globalThis);
