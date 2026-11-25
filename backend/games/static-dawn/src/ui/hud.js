// UI toolkit and the always-on HUD: needs bars, conditions, weapon and
// quick slots, clock, message log, interaction prompt and action progress.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var ITEMS = DD.Items.ITEMS;

  // ---------- tiny DOM kit ----------
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined) e.innerHTML = html;
    return e;
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function setText(e, s) { if (e._t !== s) { e._t = s; e.textContent = s; } }
  function setHTML(e, s) { if (e._h !== s) { e._h = s; e.innerHTML = s; } }
  function icon(id) { return '<img src="' + DD.Sprites.iconURL(id) + '" alt="">'; }

  // true on a phone or tablet (touch controls active); desktop otherwise
  DD.touch = function () { return !!(DD.Touch && DD.Touch.T.on); };

  DD.TOUCH_KEYS = [['Left thumb', 'Move: drag past the ring to run'], ['ATTACK', 'Hold to attack or shoot (aims at the nearest zombie); horn when driving'],
    ['USE', 'Interact: doors, containers, beds, items, cars'], ['MORE', 'All actions here (lock, barricade, smash, climb)'], ['SHOVE', 'Push zombies away'],
    ['RELOAD', 'Reload'], ['SWAP', 'Switch between bat and pistol'], ['LIGHT', 'Flashlight'], ['SNEAK', 'Toggle sneaking (quiet)'],
    ['BAG CRAFT ME MAP ?', 'Inventory, crafting, character, map, guide'], ['II', 'Pause']];

  DD.UIK = { el: el, $: $, esc: esc, setText: setText, setHTML: setHTML, icon: icon };

  // ---------- HUD ----------
  var H = {};
  var BARS = [
    ['health', 'HEALTH', '#b8382a'], ['food', 'FOOD', '#c8762a'], ['water', 'WATER', '#4d86b0'],
    ['rest', 'REST', '#7d6aa8'], ['stamina', 'STAMINA', '#a8b04a']
  ];

  function build(root) {
    var stats = el('div', '', '');
    stats.id = 'hud-stats';
    BARS.forEach(function (b) {
      var row = el('div', 'bar', '<span class="lbl">' + b[1] + '</span><span class="trk"><span class="fill" style="background:' + b[2] + '"></span></span><span class="num"></span>');
      stats.appendChild(row);
      H[b[0]] = { row: row, fill: row.querySelector('.fill'), num: row.querySelector('.num') };
    });
    H.cond = el('div'); H.cond.id = 'hud-cond'; stats.appendChild(H.cond);
    root.appendChild(stats);

    var wpn = el('div', 'pe'); wpn.id = 'hud-weapon';
    wpn.innerHTML = '<div class="row"><img><div><div class="name"></div><div class="sub"></div></div></div><div id="hud-slots"></div>';
    root.appendChild(wpn);
    H.wImg = wpn.querySelector('img'); H.wName = wpn.querySelector('.name'); H.wSub = wpn.querySelector('.sub'); H.slots = wpn.querySelector('#hud-slots');

    var clock = el('div'); clock.id = 'hud-clock';
    clock.innerHTML = '<div class="day"></div><div class="time"></div><div class="ph"></div>';
    root.appendChild(clock);
    H.day = clock.querySelector('.day'); H.time = clock.querySelector('.time'); H.ph = clock.querySelector('.ph');

    H.log = el('div'); H.log.id = 'hud-log'; root.appendChild(H.log);
    H.prompt = el('div'); H.prompt.id = 'hud-prompt'; root.appendChild(H.prompt);
    H.progress = el('div', 'hidden', '<div class="lb"></div><div class="trk"><div class="fill"></div></div>'); H.progress.id = 'hud-progress'; root.appendChild(H.progress);
    H.sleep = el('div', 'hidden', '<div class="big">SLEEPING</div><div class="small"></div>'); H.sleep.id = 'hud-sleep'; root.appendChild(H.sleep);
    H.fps = el('div'); H.fps.id = 'hud-fps'; root.appendChild(H.fps);
    H.root = [stats, wpn, clock, H.log, H.prompt];
  }

  function show(on) {
    H.root.forEach(function (e) { e.classList.toggle('hidden', !on); });
    if (!on) { H.progress.classList.add('hidden'); H.sleep.classList.add('hidden'); }
  }

  function bar(b, v) {
    v = Math.max(0, Math.min(100, v));
    var w = Math.round(v) + '%';
    if (b.fill._w !== w) { b.fill._w = w; b.fill.style.width = w; }
    setText(b.num, String(Math.round(v)));
    var low = v < 22;
    if (b.low !== low) { b.low = low; b.row.classList.toggle('low', low); }
  }

  var lastSlots = '';
  function update(G, settings, fps) {
    var p = G.player, k;
    bar(H.health, p.health);
    bar(H.food, 100 - p.hunger);
    bar(H.water, 100 - p.thirst);
    bar(H.rest, 100 - p.fatigue);
    bar(H.stamina, p.stamina);

    var cs = DD.Survival.conditions(G);
    if (p.light) cs.push({ name: 'Flashlight ' + Math.round((DD.Inv.findTool(p.inv, 'flashlight') || { charge: 0 }).charge) + '%' });
    if (p.gait === 'sneak') cs.push({ name: 'Sneaking' });
    var ch = '';
    for (k = 0; k < cs.length; k++) ch += '<span class="chip' + (cs[k].bad ? ' bad' : '') + '">' + cs[k].name + '</span>';
    setHTML(H.cond, ch);

    var e = p.equip.hand, d = e ? ITEMS[e.id] : null;
    var car = p.driving ? DD.Vehicles.byId(G, p.driving) : null;
    if (car) {
      H.wImg.style.visibility = 'hidden'; H.wImg._id = 'car';
      setText(H.wName, (car.engine ? 'Engine running' : 'Engine off') + (car.lights ? ' · lights' : ''));
      setText(H.wSub, Math.round(Math.abs(car.speed) * 3.6 * 3) + ' km/h · fuel ' + Math.round(car.fuel) + '% · condition ' + Math.round(car.hp) + '%');
    } else
    if (H.wImg._id !== (e ? e.id : '-')) { H.wImg._id = e ? e.id : '-'; if (e) H.wImg.src = DD.Sprites.iconURL(e.id); H.wImg.style.visibility = e ? 'visible' : 'hidden'; }
    if (!car) setText(H.wName, d ? d.name : 'Bare hands');
    var sub = 'Weak. Find a weapon.';
    if (d && d.gun) sub = 'Loaded ' + e.ammo + ' / ' + d.gun.mag + '   Spare ' + DD.Inv.count(p.inv, d.gun.ammo);
    else if (d && d.melee) sub = 'Condition ' + Math.round(e.dur / d.melee.dur * 100) + '%';
    if (p.action && p.action.type === 'reload') sub = 'Reloading...';
    if (!car) setText(H.wSub, sub);
    var bar4 = DD.Player.hotbar(p), sig = '';
    for (k = 0; k < 4; k++) sig += (bar4[k] ? bar4[k].id + (bar4[k] === e ? '*' : '') : '-') + ',';
    if (sig !== lastSlots) {
      lastSlots = sig;
      var html = '';
      for (k = 0; k < 4; k++) html += '<div class="slot' + (bar4[k] && bar4[k] === e ? ' on' : '') + '"><span class="k">' + (k + 1) + '</span>' + (bar4[k] ? icon(bar4[k].id) : '') + '</div>';
      H.slots.innerHTML = html;
    }

    setText(H.day, 'DAY ' + DD.Time.day(G));
    setText(H.time, DD.Time.clock(G));
    var temp = Math.round(DD.Survival.envTemp(G));
    setText(H.ph, DD.Time.phase(G) + (G.weather.rain > 0.3 ? ' · Rain' : '') + ' · ' + temp + '°C' + (G.power ? '' : ' · No power'));

    // log: last 4, fading
    var lh = '';
    var msgs = G.msgs;
    for (k = Math.max(0, msgs.length - 4); k < msgs.length; k++) {
      var age = G.real - msgs[k].at;
      var op = age < 8 ? 1 : Math.max(0, 1 - (age - 8) / 6);
      if (op <= 0) continue;
      lh += '<div class="' + msgs[k].kind + '" style="opacity:' + op.toFixed(2) + '">' + esc(msgs[k].text) + '</div>';
    }
    setHTML(H.log, lh);

    // prompt
    var pr = '';
    if (!p.dead && !p.asleep) {
      var t = DD.View.R.hover;
      var acts = t ? DD.Building.actions(G, t) : [];
      if (p.driving && DD.touch()) pr = 'Stick: drive and steer &nbsp;·&nbsp; ATTACK: horn &nbsp;·&nbsp; USE: get out';
      else if (p.driving) pr = '<span class="key">W</span>' + (car && car.engine ? 'Drive' : 'Start') + '&nbsp;&nbsp;<span class="key">A D</span>Steer&nbsp;&nbsp;<span class="key">S</span>Brake&nbsp;&nbsp;<span class="key">F</span>Lights&nbsp;&nbsp;<span class="key">Space</span>Horn&nbsp;&nbsp;<span class="key">E</span>Get out';
      else if (acts.length) {
        pr = '<span class="key">E</span>' + esc(acts[0].label);
        if (acts.length > 1) pr += '&nbsp;&nbsp;&nbsp;<span class="key">Q</span>More (' + (acts.length - 1) + ')';
      }
    }
    setHTML(H.prompt, pr);

    var a = p.action;
    var showProg = a && a.label && a.dur > 0.3;
    H.progress.classList.toggle('hidden', !showProg);
    if (showProg) {
      setText(H.progress.querySelector('.lb'), a.label + '...');
      H.progress.querySelector('.fill').style.width = Math.min(100, a.t / a.dur * 100) + '%';
    }
    H.sleep.classList.toggle('hidden', !p.asleep);
    if (p.asleep) setText(H.sleep.querySelector('.small'), DD.Time.clock(G) + (DD.touch() ? '  ·  tap USE to wake' : '  ·  press E to wake'));
    setText(H.fps, settings.fps ? fps + ' fps · ' + G.zombies.length + ' zombies' : '');
  }

  DD.HUD = { build: build, update: update, show: show };
})(typeof window !== 'undefined' ? window : globalThis);
