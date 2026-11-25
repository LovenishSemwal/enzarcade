// The in-game panels: inventory, container loot, crafting, character status,
// help, and the action menu. They do not pause the game.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var K = DD.UIK, el = K.el, esc = K.esc, icon = K.icon;
  var ITEMS = DD.Items.ITEMS, Inv = DD.Inv;

  var P = { open: {}, nodes: {}, sel: null, sig: {}, getG: null, refreshT: 0, actionsT: null };

  function panel(id, title, extraHd) {
    var p = el('div', 'panel hidden');
    p.id = 'p-' + id;
    p.innerHTML = '<div class="hd"><span>' + title + '</span><span class="sp"></span>' + (extraHd || '') + '<span class="x" data-close="' + id + '">[close]</span></div><div class="bd"></div>';
    p.querySelector('[data-close]').addEventListener('click', function () { close(id); });
    P.nodes[id] = { root: p, bd: p.querySelector('.bd'), hd: p.querySelector('.hd span') };
    return p;
  }

  function build(rootEl, getG) {
    P.getG = getG;
    ['inv:Inventory', 'loot:Container', 'craft:Crafting', 'char:Character', 'help:Survival guide', 'actions:Actions'].forEach(function (s) {
      var a = s.split(':');
      rootEl.appendChild(panel(a[0], a[1]));
    });
    P.nodes.actions.root.querySelector('.bd').style.padding = '4px 0';
  }

  function isOpen(id) { return !!P.open[id]; }
  function anyOpen() { for (var k in P.open) if (P.open[k]) return true; return false; }
  function openP(id) {
    // map, character, crafting and help share the middle of the screen
    if (id === 'craft' || id === 'char' || id === 'help' || id === 'map') {
      ['craft', 'char', 'help', 'map'].forEach(function (o) { if (o !== id) close(o); });
      if (id !== 'map') { close('loot'); }
    }
    P.open[id] = true;
    var Gt = P.getG();
    if (Gt && Gt.tut) Gt.tut.flags[id] = true;
    if (P.nodes[id]) P.nodes[id].root.classList.remove('hidden');
    P.sig[id] = null;
    refresh(true);
    DD.Audio.play('ui');
  }
  function close(id) {
    if (!P.open[id]) return;
    P.open[id] = false;
    if (P.nodes[id]) P.nodes[id].root.classList.add('hidden');
    if (id === 'loot') { var G = P.getG(); if (G) { G.lootIdx = -1; G.lootCar = 0; } }
    if (id === 'map' && DD.MapUI) DD.MapUI.hide();
  }
  function toggle(id) { if (P.open[id]) close(id); else openP(id); }
  function closeAll() { for (var k in P.open) close(k); }

  // ---------- item cells ----------
  function cell(e, src, idx) {
    var d = ITEMS[e.id];
    var c = el('div', 'cell' + (e.eq ? ' eq' : '') + (P.sel && P.sel.e === e ? ' sel' : ''));
    var h = icon(e.id);
    if (e.n > 1) h += '<span class="n">' + e.n + '</span>';
    if (e.eq) h += '<span class="eqm">E</span>';
    if (d.melee && e.dur !== undefined) h += '<span class="dur"><i style="width:' + Math.round(e.dur / d.melee.dur * 100) + '%"></i></span>';
    else if (d.gun) h += '<span class="n">' + e.ammo + '/' + d.gun.mag + '</span>';
    else if (d.light) h += '<span class="dur"><i style="width:' + Math.round(e.charge) + '%;background:#d0c060"></i></span>';
    else if (d.uses) h += '<span class="n">' + e.uses + 'u</span>';
    c.innerHTML = h;
    c.title = DD.Items.label(e, P.getG() && P.getG().world);
    c.draggable = true;
    c.addEventListener('dragstart', function (ev) { ev.dataTransfer.setData('text/plain', src + ':' + idx); ev.dataTransfer.effectAllowed = 'move'; P.drag = { src: src, e: e }; });
    c.addEventListener('dragend', function () { P.drag = null; clearDrop(); });
    c.addEventListener('click', function (ev) {
      var G = P.getG();
      if (ev.shiftKey && isOpen('loot')) { move(G, src, e, e.n); return; }
      P.sel = { src: src, e: e }; refresh(true);
    });
    c.addEventListener('dblclick', function () {
      var G = P.getG();
      if (isOpen('loot')) { move(G, src, e, 1); return; }
      if (src === 'inv') {
        var info = Inv.useInfo(G, e);
        if (Inv.slotOf(e.id)) { if (e.eq) Inv.unequip(G, e); else Inv.equip(G, e); }
        else if (info && !info.why) Inv.use(G, e);
        refresh(true);
      }
    });
    return c;
  }

  function lootList(G) {
    if (G.lootCar) { var car = DD.Vehicles.byId(G, G.lootCar); return car ? car.items : null; }
    if (G.lootIdx < 0) return null;
    var m = G.world.meta[G.lootIdx];
    return m && m.t === 'con' ? m.items : null;
  }

  function move(G, src, e, n) {
    var list = lootList(G);
    if (!list) return;
    if (src === 'inv') Inv.transfer(G, G.player.inv, list, e, n, false);
    else Inv.transfer(G, list, G.player.inv, e, n, true);
    if (P.sel && P.sel.e === e && e.n <= 0) P.sel = null;
    refresh(true);
  }

  function dropZone(node, accept) {
    node.addEventListener('dragover', function (ev) {
      if (!P.drag || !accept(P.drag)) return;
      ev.preventDefault(); node.classList.add('drop-ok');
    });
    node.addEventListener('dragleave', function () { node.classList.remove('drop-ok'); });
    node.addEventListener('drop', function (ev) {
      ev.preventDefault(); node.classList.remove('drop-ok');
      if (P.drag && accept(P.drag)) node._onDrop(P.drag, ev);
      P.drag = null;
    });
  }
  function clearDrop() { var n = document.querySelectorAll('.drop-ok'); for (var i = 0; i < n.length; i++) n[i].classList.remove('drop-ok'); }

  // ---------- inventory ----------
  var SLOTS = [['hand', 'Hand'], ['body', 'Body'], ['hands', 'Hands'], ['bag', 'Back']];

  function invSig(G) {
    var p = G.player, s = '';
    for (var i = 0; i < p.inv.length; i++) { var e = p.inv[i]; s += e.id + e.n + (e.eq ? 'e' : '') + (e.dur || '') + ':' + (e.ammo || '') + (e.uses || '') + Math.round(e.charge || 0) + ';'; }
    var l = lootList(G);
    if (l) for (var j = 0; j < l.length; j++) s += '|' + l[j].id + l[j].n;
    s += '#' + (P.sel ? P.sel.e.id + P.sel.e.n + P.sel.src : '') + p.wounds.length + (p.action ? 'a' : '');
    return s;
  }

  function renderInv(G) {
    var p = G.player, bd = P.nodes.inv.bd;
    var wt = Inv.weight(p.inv), cap = Inv.capacity(p);
    P.nodes.inv.hd.textContent = 'Inventory';
    bd.innerHTML = '';
    bd.appendChild(el('div', 'sub', 'Carrying ' + wt.toFixed(1) + ' / ' + cap.toFixed(0) + ' kg' + (wt > cap ? ' — overloaded, slow and tiring' : '')));
    var wb = el('div', 'wbar' + (wt > cap ? ' over' : ''), '<span class="fill" style="width:' + Math.min(100, wt / cap * 100) + '%"></span>');
    bd.appendChild(wb);

    var eq = el('div', 'equip');
    SLOTS.forEach(function (s) {
      var e = p.equip[s[0]];
      var n = el('div', 'eslot' + (e ? ' has' : ''), e ? icon(e.id) + '<span>' + s[1] + '</span>' : '<span>' + s[1] + '</span><span>empty</span>');
      n.title = e ? ITEMS[e.id].name + ' — click to take off' : 'Drag an item here to equip';
      n.addEventListener('click', function () { if (e) { Inv.unequip(G, e); refresh(true); } });
      n._onDrop = function (dr) {
        if (dr.src === 'loot') { var l = lootList(G); if (!l) return; Inv.transfer(G, l, p.inv, dr.e, 1, true); var got = p.inv[p.inv.length - 1]; if (got && got.id === dr.e.id) Inv.equip(G, got); }
        else Inv.equip(G, dr.e);
        refresh(true);
      };
      dropZone(n, function (dr) { return Inv.slotOf(dr.e.id) === s[0]; });
      eq.appendChild(n);
    });
    bd.appendChild(eq);

    var grid = el('div', 'grid');
    var order = DD.Items.CATS, i;
    var idx = p.inv.map(function (e, k) { return k; });
    idx.sort(function (a, b) {
      var ca = order.indexOf(ITEMS[p.inv[a].id].cat), cb = order.indexOf(ITEMS[p.inv[b].id].cat);
      return ca - cb || (p.inv[a].id < p.inv[b].id ? -1 : p.inv[a].id > p.inv[b].id ? 1 : a - b);
    });
    for (i = 0; i < idx.length; i++) grid.appendChild(cell(p.inv[idx[i]], 'inv', idx[i]));
    if (!p.inv.length) grid.appendChild(el('div', 'sub', '&nbsp;Nothing. You should go looking.'));
    grid._onDrop = function (dr) { if (dr.src === 'loot') move(G, 'loot', dr.e, dr.e.n); };
    dropZone(grid, function (dr) { return dr.src === 'loot'; });
    bd.appendChild(grid);

    bd.appendChild(detail(G));
  }

  function statsLine(e) {
    var d = ITEMS[e.id], s = [];
    s.push(DD.Items.CAT_NAMES[d.cat]);
    s.push((d.w * e.n).toFixed(2) + ' kg');
    if (d.melee) s.push('Damage ' + d.melee.dmg + ', reach ' + d.melee.reach + ', condition ' + e.dur + '/' + d.melee.dur);
    if (d.gun) s.push('Damage ' + d.gun.dmg + (d.gun.pellets > 1 ? ' x' + d.gun.pellets : '') + ', loaded ' + e.ammo + '/' + d.gun.mag);
    if (d.food) s.push('Hunger -' + d.food.hunger + (d.food.thirst ? ', thirst ' + (d.food.thirst > 0 ? '-' : '+') + Math.abs(d.food.thirst) : ''));
    if (d.uses) s.push(e.uses + ' uses left');
    if (d.light) s.push('Charge ' + Math.round(e.charge) + '%');
    if (d.bag) s.push('+' + d.bag + ' kg capacity');
    if (d.wear) s.push('Warmth ' + d.wear.warmth + ', bite protection ' + Math.round(d.wear.protect * 100) + '%');
    return s.join(' · ');
  }

  function detail(G) {
    var box = el('div', 'detail');
    var sel = P.sel;
    var p = G.player, list = sel ? (sel.src === 'inv' ? p.inv : lootList(G)) : null;
    if (!sel || !list || list.indexOf(sel.e) < 0) { P.sel = null; box.innerHTML = document.body.classList.contains('touch') ? '<div class="sub">Tap an item to see what it is, then use the buttons below it to eat, equip, take, store or drop it.</div>'
      : '<div class="sub">Select an item to see what it is.<br>' + (DD.touch() ? 'Tap an item, then use the buttons below it. With a container open, use Take / Store.' : 'Double-click to use or equip; with a container open, double-click or drag to move items. Shift-click moves a whole stack.') + '</div>'; return box; }
    var e = sel.e, d = ITEMS[e.id];
    box.innerHTML = '<div class="top">' + icon(e.id) + '<div><div class="nm">' + esc(DD.Items.label(e, G.world)) + (e.n > 1 ? ' ×' + e.n : '') + '</div><div class="ds">' + esc(d.desc) + '</div><div class="st">' + statsLine(e) + '</div></div></div>';
    var btns = el('div', 'btns');
    function b(label, fn, dis, red) {
      var n = el('button', 'btn' + (red ? ' red' : ''), label);
      if (dis) n.disabled = true; else n.addEventListener('click', function () { fn(); refresh(true); });
      btns.appendChild(n);
      return n;
    }
    var why = null;
    if (sel.src === 'inv') {
      if (Inv.slotOf(e.id)) b(e.eq ? 'Unequip' : 'Equip', function () { if (e.eq) Inv.unequip(G, e); else Inv.equip(G, e); });
      var info = Inv.useInfo(G, e);
      if (info) { b(info.label, function () { Inv.use(G, e); }, !!info.why); if (info.why) why = info.why; }
      if (d.gun) {
        var spare = Inv.count(p.inv, d.gun.ammo);
        b('Reload', function () { if (!e.eq) Inv.equip(G, e); DD.Combat.startReload(G); }, spare <= 0 || e.ammo >= d.gun.mag);
        b('Unload', function () { Inv.add(p.inv, d.gun.ammo, e.ammo); e.ammo = 0; }, e.ammo <= 0);
      }
      // combine: any recipe this item goes into
      DD.Crafting.RECIPES.forEach(function (r) {
        if (!r.in.some(function (ing) { return ing[0] === e.id; })) return;
        var st = DD.Crafting.status(G, r);
        b('Make ' + r.name, function () { DD.Crafting.craft(G, r); }, !st.can);
      });
      if (isOpen('loot')) {
        b('Store', function () { move(G, 'inv', e, 1); });
        if (e.n > 1) b('Store all', function () { move(G, 'inv', e, e.n); });
      }
      b('Drop', function () { Inv.drop(G, e, 1); P.sel = null; }, false, true);
      if (e.n > 1) b('Drop all', function () { Inv.drop(G, e, e.n); P.sel = null; }, false, true);
    } else {
      b('Take', function () { move(G, 'loot', e, 1); });
      if (e.n > 1) b('Take all ' + e.n, function () { move(G, 'loot', e, e.n); });
      if (Inv.slotOf(e.id)) b('Take and equip', function () {
        var l = lootList(G); Inv.transfer(G, l, p.inv, e, 1, true);
        var got = p.inv[p.inv.length - 1]; if (got && got.id === e.id) Inv.equip(G, got);
      });
    }
    box.appendChild(btns);
    if (why) box.appendChild(el('div', 'why', esc(why)));
    return box;
  }

  // ---------- loot ----------
  function renderLoot(G) {
    var bd = P.nodes.loot.bd, w = G.world;
    var i = G.lootIdx, m = G.lootCar ? { items: lootList(G) } : w.meta[i];
    if (!m || !m.items || (!G.lootCar && m.t !== 'con')) { close('loot'); return; }
    var name = G.lootCar ? 'Car boot' : DD.T.OBJ[w.obj[i]].name;
    P.nodes.loot.hd.textContent = name;
    bd.innerHTML = '';
    var items = m.items || [];
    bd.appendChild(el('div', 'sub', items.length ? items.length + ' thing' + (items.length > 1 ? 's' : '') + ' inside · ' + Inv.weight(items).toFixed(1) + ' kg' : 'Empty.'));
    var grid = el('div', 'grid');
    grid.style.marginTop = '6px';
    for (var k = 0; k < items.length; k++) grid.appendChild(cell(items[k], 'loot', k));
    grid._onDrop = function (dr) { if (dr.src === 'inv') move(G, 'inv', dr.e, dr.e.n); };
    dropZone(grid, function (dr) { return dr.src === 'inv'; });
    bd.appendChild(grid);
    var btns = el('div', 'btns');
    var ta = el('button', 'btn', 'Take all');
    ta.disabled = !items.length;
    ta.addEventListener('click', function () {
      for (var j = items.length - 1; j >= 0; j--) Inv.transfer(G, items, G.player.inv, items[j], items[j].n, true);
      refresh(true);
    });
    btns.appendChild(ta);
    var cl = el('button', 'btn', 'Close');
    cl.addEventListener('click', function () { close('loot'); });
    btns.appendChild(cl);
    bd.appendChild(btns);
    if (P.sel && P.sel.src === 'loot') bd.appendChild(detail(G));
  }

  function openLoot(G, i, car) {
    G.lootIdx = i; G.lootCar = car || 0;
    P.sel = null;
    openP('inv');
    openP('loot');
  }

  // ---------- crafting ----------
  function renderCraft(G) {
    var bd = P.nodes.craft.bd;
    bd.innerHTML = '';
    bd.appendChild(el('div', 'sub', 'Ingredients are used up; tools are not. Red means you are missing it.'));
    DD.Crafting.RECIPES.forEach(function (r) {
      var st = DD.Crafting.status(G, r);
      var row = el('div', 'recipe' + (st.can ? '' : ' cant'));
      var req = st.ins.map(function (x) { return '<span class="' + (x.ok ? 'ok' : 'no') + '">' + esc(x.name) + ' ' + Math.min(x.have, x.need) + '/' + x.need + '</span>'; }).join(', ');
      if (st.tools.length) req += ' &nbsp;·&nbsp; Tools: ' + st.tools.map(function (t) { return '<span class="' + (t.ok ? 'ok' : 'no') + '">' + esc(t.name) + '</span>'; }).join(', ');
      row.innerHTML = icon(r.out[0]) + '<div><div class="nm">' + esc(r.name) + (r.out[1] > 1 ? ' ×' + r.out[1] : '') + '</div><div class="sub">' + esc(r.desc) + '</div><div class="req">' + req + '</div></div>';
      var btn = el('button', 'btn' + (st.can ? ' red' : ''), 'Craft');
      if (!st.can) btn.disabled = true;
      btn.addEventListener('click', function () { DD.Crafting.craft(G, r); refresh(true); });
      row.appendChild(btn);
      bd.appendChild(row);
    });
    bd.appendChild(el('div', 'sub', '<br>Barricades: stand at a door or window with a hammer, a plank and 2 nails, and ' + (DD.touch() ? 'tap MORE → Barricade.' : 'press Q → Barricade.') + ' Planks come from hardware stores, warehouses, or dismantling furniture with a saw or axe.'));
  }

  // ---------- character ----------
  function word(v, list) { for (var i = 0; i < list.length; i++) if (v <= list[i][0]) return list[i][1]; return list[list.length - 1][1]; }

  function renderChar(G) {
    var p = G.player, bd = P.nodes.char.bd;
    var feels = DD.Survival.envTemp(G) + DD.Survival.warmth(p) * 0.4;
    var lived = G.time - (G.t0 || DD.C.START), days = Math.floor(lived / 1440), hrs = Math.floor((lived % 1440) / 60);
    var inf = !p.infected ? 'No sign of it.' : p.infection < 0.35 ? 'A bite. You feel... fine. For now.' : p.infection < 0.7 ? 'Fever. The bite is turning black.' : 'Burning up. Not long now.';
    var rows = [
      ['Health', Math.round(p.health) + ' · ' + word(p.health, [[15, 'Near death'], [40, 'Badly hurt'], [75, 'Hurt'], [100, 'Healthy']])],
      ['Hunger', Math.round(p.hunger) + ' · ' + word(p.hunger, [[25, 'Full'], [50, 'Peckish'], [75, 'Hungry'], [99, 'Very hungry'], [100, 'Starving']])],
      ['Thirst', Math.round(p.thirst) + ' · ' + word(p.thirst, [[25, 'Fine'], [50, 'Dry mouth'], [75, 'Thirsty'], [99, 'Parched'], [100, 'Dehydrated']])],
      ['Fatigue', Math.round(p.fatigue) + ' · ' + word(p.fatigue, [[30, 'Rested'], [60, 'Tired'], [85, 'Very tired'], [100, 'Exhausted']])],
      ['Stamina', Math.round(p.stamina) + ' / ' + Math.round(DD.Survival.maxStamina(p))],
      ['Body temp', feels.toFixed(0) + '°C felt · ' + word(p.cold, [[20, 'Comfortable'], [50, 'Chilly'], [80, 'Cold'], [100, 'Freezing']])],
      ['Stress', Math.round(p.stress) + ' · ' + word(p.stress, [[25, 'Calm'], [50, 'Uneasy'], [75, 'Anxious'], [100, 'Panicked']])],
      ['Pain', Math.round(p.pain) + ' · ' + word(p.pain, [[5, 'None'], [35, 'Aching'], [65, 'Hurting'], [100, 'Agony']]) + (p.painkiller > 0 ? ' (painkillers ' + Math.round(p.painkiller / 60) + 'h)' : '')],
      ['Bleeding', p.bleeding > 0 ? 'Losing ' + (p.bleeding * 60).toFixed(0) + ' health an hour' : 'No'],
      ['Infection', inf]
    ];
    var html = '<div class="cgrid"><div><div style="display:flex;gap:12px;margin-bottom:8px"><canvas class="portrait" width="34" height="46"></canvas><div>' +
      '<div class="nm" style="font-weight:bold;letter-spacing:2px">SURVIVOR</div><div class="sub">Day ' + DD.Time.day(G) + ' · survived ' + days + 'd ' + hrs + 'h</div>' +
      '<div class="sub">Zombies killed: ' + G.stats.kills + '</div><div class="sub">Carrying ' + Inv.weight(p.inv).toFixed(1) + ' / ' + Inv.capacity(p) + ' kg</div>' +
      '<div class="sub">Protection ' + Math.round(DD.Survival.protection(p) * 100) + '% · warmth ' + DD.Survival.warmth(p) + '</div></div></div>';
    rows.forEach(function (r) { html += '<div class="stat"><span class="k">' + r[0] + '</span><span>' + esc(r[1]) + '</span></div>'; });
    html += '</div><div><div class="cat">Wounds</div>';
    if (!p.wounds.length) html += '<div class="sub">None.</div>';
    p.wounds.forEach(function (wd) {
      var def = DD.Survival.WOUND[wd.type];
      html += '<div class="wound">' + def.name + ' — ' + (wd.bleed > 0 ? '<span class="no">bleeding</span>' : wd.bandaged ? '<span class="ok">bandaged</span>' : 'open') + (wd.septic ? ', <span class="no">infected</span>' : wd.clean ? ', clean' : '') + '</div>';
    });
    html += '<div class="cat">Conditions</div>';
    var cs = DD.Survival.conditions(G);
    html += cs.length ? cs.map(function (c) { return '<span class="chip' + (c.bad ? ' bad' : '') + '">' + c.name + '</span> '; }).join('') : '<div class="sub">Nothing pressing.</div>';
    html += '<div class="cat">What helps</div><div class="sub" style="line-height:1.5">';
    var tips = [];
    if (p.hunger > 50) tips.push('Eat. Kitchens, fridges and grocery shelves.');
    if (p.thirst > 50) tips.push('Drink. Bottled water and soda are in fridges and shops.');
    if (p.fatigue > 60) tips.push('Sleep in a bed or on a sofa (fatigue over 30). Barricade first.');
    if (p.bleeding > 0) tips.push('Apply a bandage, or tear clothing into cloth and make one.');
    if (p.cold > 50) tips.push('Get indoors, wear a jacket, or light a campfire.');
    if (p.pain > 40) tips.push('Painkillers, or medical supplies.');
    p.wounds.forEach(function (wd) { if (wd.septic) tips.push('Antiseptic or a sterile bandage for the infected wound.'); });
    if (p.stress > 60) tips.push('Find a lit, quiet room away from them.');
    html += (tips.length ? tips.map(esc).join('<br>') : 'Keep moving. Keep quiet.') + '</div></div></div>';
    bd.innerHTML = html;
    var cv = bd.querySelector('canvas'), cx = cv.getContext('2d');
    var look = DD.Actors.playerLook(G); look.dir = Math.PI / 4; look.moving = false; look.swing = -1; look.flash = false; look.aiming = false;
    DD.Actors.human(cx, 17, 43, look);
  }

  // ---------- help ----------
  function renderHelp() {
    var bd = P.nodes.help.bd;
    var keys = DD.touch() ? DD.TOUCH_KEYS : [
      ['W A S D', 'Move'], ['Shift', 'Sprint (uses stamina, loud)'], ['Ctrl (hold) or C (toggle)', 'Sneak (quiet, harder to see)'],
      ['E', 'Interact: doors, windows, containers, beds, items on the floor'], ['Q', 'All actions for what is in front of you (lock, barricade, smash, climb, dismantle)'],
      ['Left mouse', 'Attack / shoot toward the cursor'], ['Right mouse (hold)', 'Aim: slower, steadier, shows range'],
      ['Space', 'Push zombies away'], ['R', 'Reload'], ['F', 'Flashlight'], ['1 – 4', 'Quick-equip weapons'],
      ['E on a car', 'Get in. Then W/S drive, A/D steer, F lights, Space horn, E out'], ['I', 'Inventory'], ['B', 'Crafting'], ['Tab', 'Character status'], ['M', 'Map'], ['H', 'This guide'], ['Esc', 'Pause / close panels']
    ];
    var html = '<div class="kv">';
    keys.forEach(function (k) { html += '<span class="k"><span class="key">' + k[0] + '</span></span><span class="v">' + k[1] + '</span>'; });
    html += '</div><div class="cat">How to stay alive</div><div class="sub" style="line-height:1.6">' +
      'Everything you do makes noise: running, doors, fighting, and above all guns. Zombies hear it and come to look.<br>' +
      'They see in a cone in front of them, much less at night. Sneak behind them. Close doors behind you.<br>' +
      'Search kitchens and fridges for food, bathrooms and pharmacies for medicine, hardware stores and warehouses for tools, planks and nails, the police station for guns.<br>' +
      'Buildings are dark inside at night. Carry a flashlight and spare batteries.<br>' +
      'Before you sleep, barricade windows and lock the door. Things find sleepers.<br>' +
      'A bite is a death sentence. Scratches bleed: bandage them. Push (' + (DD.touch() ? 'SHOVE' : 'Space') + ') when they get close.<br>' +
      'The power will fail in a few days. Hordes cross town. Supply drops land somewhere — check the map.</div>';
    bd.innerHTML = html;
  }

  // ---------- actions menu (Q) ----------
  function showActions(G) {
    var t = DD.Building.target(G);
    var acts = t ? DD.Building.actions(G, t) : [];
    if (!acts.length) { close('actions'); return; }
    P.actionsT = t;
    var node = P.nodes.actions, bd = node.bd;
    node.hd.textContent = t.kind === 'item' ? 'On the floor' : DD.T.OBJ[t.o].name;
    bd.innerHTML = '';
    acts.forEach(function (a, k) {
      var it = el('div', 'item', '<span class="key">' + (k + 1) + '</span>' + esc(a.label));
      if (a.id === 'barricade') {
        var miss = DD.Building.barricadeNeeds(G);
        if (miss.length) it.innerHTML += ' <span class="no" style="font-size:10px">(need ' + esc(miss.join(', ')) + ')</span>';
      }
      it.addEventListener('click', function () { runAction(G, k); });
      bd.appendChild(it);
    });
    node.root.style.left = 'calc(50% - 105px)';
    node.root.style.bottom = '150px';
    node.root.style.top = 'auto';
    P.open.actions = true;
    node.root.classList.remove('hidden');
  }
  function runAction(G, k) {
    var t = P.actionsT;
    close('actions');
    if (!t) return;
    var acts = DD.Building.actions(G, t);
    if (acts[k]) DD.Building.act(G, t, acts[k].id);
  }

  // ---------- refresh ----------
  function refresh(force) {
    var G = P.getG();
    if (!G) return;
    if (isOpen('loot') && G.lootCar) {
      var lc = DD.Vehicles.byId(G, G.lootCar);
      if (!lc || Math.hypot(lc.x - G.player.x, lc.y - G.player.y) > 2.6 || G.player.driving) close('loot');
    } else if (isOpen('loot')) {
      var lm = G.world.meta[G.lootIdx];
      var x = G.lootIdx % G.world.size, y = (G.lootIdx - x) / G.world.size;
      var dd = Math.hypot(x + 0.5 - G.player.x, y + 0.5 - G.player.y);
      // a car's other half counts too
      if (!lm || lm.t !== 'con' || dd > 2.6) close('loot');
    }
    var s = invSig(G);
    if (isOpen('inv') && (force || P.sig.inv !== s)) { P.sig.inv = s; renderInv(G); }
    if (isOpen('loot') && (force || P.sig.loot !== s)) { P.sig.loot = s; renderLoot(G); }
    if (isOpen('craft') && (force || P.sig.craft !== s)) { P.sig.craft = s; renderCraft(G); }
    var hs = DD.touch() ? 2 : 1;
    if (isOpen('help') && P.sig.help !== hs) { P.sig.help = hs; renderHelp(); }
    if (isOpen('actions') && P.actionsT) {
      var t = DD.Building.target(G);
      if (!t || (t.kind === 'tile' && t.i !== P.actionsT.i) || (t.kind === 'item' && t.gi !== P.actionsT.gi)) close('actions');
    }
  }

  function update(G, dt) {
    P.refreshT -= dt;
    refresh(false);
    if (isOpen('char') && P.refreshT <= 0) renderChar(G);
    if (P.refreshT <= 0) P.refreshT = 0.5;
  }

  DD.Panels = { P: P, build: build, toggle: toggle, open: openP, close: close, closeAll: closeAll, isOpen: isOpen, anyOpen: anyOpen,
    update: update, refresh: refresh, openLoot: openLoot, showActions: showActions, runAction: runAction };
})(typeof window !== 'undefined' ? window : globalThis);
