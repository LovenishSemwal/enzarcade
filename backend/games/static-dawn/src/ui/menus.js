// Full-screen menus: title, new game, settings, controls, pause, death.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var K = DD.UIK, el = K.el, esc = K.esc;

  var M = { root: null, api: null, cur: null, back: 'menu' };

  function build(rootEl, api) {
    M.api = api;
    M.root = el('div', 'screen hidden');
    rootEl.appendChild(M.root);
  }

  function btn(label, fn, cls, dis) {
    var b = el('button', 'btn' + (cls ? ' ' + cls : ''), label);
    if (dis) b.disabled = true;
    else b.addEventListener('click', function () { DD.Audio.play('ui'); fn(); });
    return b;
  }

  function ago(ms) {
    var s = Math.round((Date.now() - ms) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' days ago';
  }

  function screen(id, bodyFn) {
    M.cur = id;
    M.root.className = 'screen';
    M.root.id = 's-' + (id === 'menu' || id === 'new' || id === 'settings' || id === 'controls' || id === 'exit' ? (M.api.inGame() && id !== 'menu' ? 'pause' : 'menu') : id);
    M.root.innerHTML = '';
    var box = el('div', 'menu');
    bodyFn(box);
    M.root.appendChild(box);
  }

  function title(box) {
    box.appendChild(el('div', 'title', 'STATIC <span>DAWN</span>'));
    box.appendChild(el('div', 'tag', 'One night. One signal.'));
  }

  function showMenu() {
    M.back = 'menu';
    screen('menu', function (box) {
      title(box);
      var info = M.api.saveInfo();
      box.appendChild(btn('New game', showNew, 'red'));
      box.appendChild(btn('Continue', function () { M.api.continueGame(); }, '', !info));
      if (info) box.appendChild(el('div', 'save', 'Day ' + info.day + ', ' + info.clock + ' · saved ' + ago(info.at)));
      if (info && info.error) box.appendChild(el('div', 'why', esc(info.error)));
      box.appendChild(btn('Settings', function () { showSettings('menu'); }));
      box.appendChild(btn('Controls', function () { showControls('menu'); }));
      box.appendChild(el('div', 'note', 'Reach the radio. Light the flare. Hold out until the helicopter lands.<br>One night, about ten minutes. Or play the endless sandbox.'));
    });
  }

  function showNew() {
    screen('new', function (box) {
      box.appendChild(el('div', 'title', 'NEW <span>GAME</span>'));
      box.appendChild(el('div', 'tag', 'Pick your town'));
      var f = el('div', 'form');
      var seed = Math.floor(Math.random() * 1e6);
      f.innerHTML = '<label>Mode</label><select id="f-mode"><option value="night" selected>One Night: escape by helicopter (about 10 min)</option><option value="sandbox">Sandbox: survive as many days as you can</option></select>' +
        '<label>Town seed</label><input type="text" id="f-seed" value="' + seed + '">' +
        '<label>Zombie population</label><select id="f-pop"><option value="low">Low — about 110</option><option value="normal" selected>Normal — about 180</option><option value="high">High — about 260</option></select>' +
        '<label class="chk" style="margin-top:12px"><input type="checkbox" id="f-tut" checked> Tutorial (sandbox only)</label>' +
        '<div class="sub" style="margin-top:8px">Sandbox: population grows every day and a day lasts 24 real minutes.</div>';
      box.appendChild(f);
      if (M.api.saveInfo()) box.appendChild(el('div', 'why', 'Starting a new game replaces your saved game.'));
      box.appendChild(btn('Start', function () {
        var s = document.getElementById('f-seed').value.trim();
        var n = /^\d+$/.test(s) ? +s : hashStr(s || 'static dawn');
        var mode = document.getElementById('f-mode').value;
        M.api.newGame(n >>> 0, document.getElementById('f-pop').value, mode === 'sandbox' && document.getElementById('f-tut').checked, mode);
      }, 'red'));
      box.appendChild(btn('Back', showMenu));
    });
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function showSettings(back) {
    M.back = back;
    var st = M.api.settings();
    screen('settings', function (box) {
      box.appendChild(el('div', 'title', 'SET<span>TINGS</span>'));
      box.appendChild(el('div', 'tag', '&nbsp;'));
      var f = el('div', 'form');
      f.innerHTML =
        '<label>Master volume</label><input type="range" min="0" max="100" id="s-master" value="' + Math.round(st.master * 100) + '">' +
        '<label>Effects volume</label><input type="range" min="0" max="100" id="s-sfx" value="' + Math.round(st.sfx * 100) + '">' +
        '<label>Ambience volume</label><input type="range" min="0" max="100" id="s-amb" value="' + Math.round(st.amb * 100) + '">' +
        '<label class="chk"><input type="checkbox" id="s-shake"' + (st.shake ? ' checked' : '') + '> Screen shake</label>' +
        '<label class="chk"><input type="checkbox" id="s-fps"' + (st.fps ? ' checked' : '') + '> Show FPS and zombie count</label>';
      box.appendChild(f);
      function apply() {
        st.master = +document.getElementById('s-master').value / 100;
        st.sfx = +document.getElementById('s-sfx').value / 100;
        st.amb = +document.getElementById('s-amb').value / 100;
        st.shake = document.getElementById('s-shake').checked;
        st.fps = document.getElementById('s-fps').checked;
        M.api.applySettings(st);
      }
      f.addEventListener('input', apply);
      f.addEventListener('change', apply);
      box.appendChild(btn('Back', function () { back === 'pause' ? showPause() : showMenu(); }));
    });
  }

  function showControls(back) {
    screen('controls', function (box) {
      box.style.width = '560px';
      box.appendChild(el('div', 'title', 'CON<span>TROLS</span>'));
      box.appendChild(el('div', 'tag', '&nbsp;'));
      var f = el('div', 'form');
      var keys = DD.touch() ? DD.TOUCH_KEYS : [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Ctrl hold / C toggle', 'Sneak'], ['E', 'Interact'], ['Q', 'More actions (lock, barricade, smash, climb...)'],
        ['Left mouse', 'Attack / shoot'], ['Right mouse', 'Aim'], ['Space', 'Push zombies away'], ['R', 'Reload'], ['F', 'Flashlight'],
        ['1 - 4', 'Quick-equip weapon'], ['I', 'Inventory'], ['B', 'Crafting'], ['Tab', 'Character'], ['M', 'Map'], ['H', 'Survival guide'], ['Esc', 'Pause / close']];
      var h = '<div class="kv">';
      keys.forEach(function (k) { h += '<span class="k"><span class="key">' + k[0] + '</span></span><span class="v">' + k[1] + '</span>'; });
      f.innerHTML = h + '</div>';
      box.appendChild(f);
      box.appendChild(btn('Back', function () { back === 'pause' ? showPause() : showMenu(); }));
    });
  }

  function showExit() {
    screen('exit', function (box) {
      title(box);
      box.appendChild(el('div', 'note', 'A web page cannot close itself.<br>Close this tab when you are done. Your last save will be waiting.'));
      box.appendChild(btn('Back to the title', showMenu));
    });
  }

  function showPause() {
    M.back = 'pause';
    screen('pause', function (box) {
      box.appendChild(el('div', 'title', 'PAUSED'));
      var G = M.api.game();
      box.appendChild(el('div', 'tag', G ? 'Day ' + DD.Time.day(G) + ' · ' + DD.Time.clock(G) : ''));
      box.appendChild(btn('Resume', function () { M.api.resume(); }, 'red'));
      var sv = btn('Save game', function () { var ok = M.api.save(); sv.textContent = ok ? 'Saved' : 'Save failed'; setTimeout(function () { sv.textContent = 'Save game'; }, 1200); });
      box.appendChild(sv);
      box.appendChild(btn('Settings', function () { showSettings('pause'); }));
      box.appendChild(btn('Controls', function () { showControls('pause'); }));
      box.appendChild(btn('Main menu', function () { M.api.toMenu(); }));
      box.appendChild(el('div', 'note', 'The game also saves itself every two in-game hours and when you sleep.'));
    });
  }

  function showDeath(G) {
    screen('death', function (box) {
      box.style.width = '520px';
      box.appendChild(el('div', 'dead', 'YOU DIED'));
      box.appendChild(el('div', 'cause', esc(G.death ? G.death.cause : 'Dead')));
      var lived = (G.death ? G.death.time : G.time) - (G.t0 || DD.C.START);
      var days = Math.floor(lived / 1440), hrs = Math.floor((lived % 1440) / 60);
      box.appendChild(el('div', 'summary', 'You survived ' + days + ' day' + (days === 1 ? '' : 's') + ' and ' + hrs + ' hour' + (hrs === 1 ? '' : 's') + '.<br>' +
        'Zombies killed: ' + G.stats.kills + '<br>Hordes that crossed town: ' + (G.stats.hordes || 0) + '<br>Town seed: ' + G.seed));
      box.appendChild(btn('Try again', showNew, 'red'));
      box.appendChild(btn('Main menu', function () { M.api.toMenu(); }));
    });
  }

  function showEnd(G, result) {
    screen('death', function (box) {
      box.style.width = '520px';
      var win = result === 'win';
      box.appendChild(el('div', win ? 'won' : 'dead', win ? 'EXTRACTED' : 'THE SUN IS UP'));
      box.appendChild(el('div', 'cause', win ? 'The helicopter lifts off with you aboard.' : 'The helicopter left without you.'));
      var secs = Math.round((G.time - (G.t0 || DD.C.START)) / DD.C.MIN_PER_SEC), mm = Math.floor(secs / 60), ss = secs % 60;
      box.appendChild(el('div', 'summary', 'Night length: ' + mm + ':' + (ss < 10 ? '0' : '') + ss + '<br>Zombies killed: ' + G.stats.kills + '<br>Hordes that crossed town: ' + (G.stats.hordes || 0) + '<br>Town seed: ' + G.seed));
      box.appendChild(btn('Play again', showNew, 'red'));
      box.appendChild(btn('Main menu', function () { M.api.toMenu(); }));
    });
  }

  function hide() { M.cur = null; M.root.className = 'screen hidden'; M.root.innerHTML = ''; }
  function current() { return M.cur; }

  DD.Menus = { build: build, showMenu: showMenu, showPause: showPause, showDeath: showDeath, showEnd: showEnd, showSettings: showSettings, hide: hide, current: current };
})(typeof window !== 'undefined' ? window : globalThis);
