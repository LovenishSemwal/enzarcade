// Enz Arcade host integration. Outside the website's iframe it does nothing.
(function () {
  'use strict';
  if (window.parent === window) return;
  function post(msg) { msg.source = 'enz'; window.parent.postMessage(msg, '*'); }
  // The page pauses the game around ads, using the same hooks the game already has for pausing.
  window.addEventListener('message', function (e) {
    if (e.source !== window.parent || !e.data || e.data.source !== 'enz') return;
    if (e.data.type === 'pause') DD.Main.ytPause();
    else if (e.data.type === 'resume') DD.Main.ytResume();
  });
  // The game saves when the page hides or closes, but not every browser runs that when the site removes
  // the game (and none do after a crash), so also save every 10 seconds of play.
  setInterval(function () { if (DD.Main.game() && !DD.Menus.current()) DD.Main.save(); }, 10000);
  // One ad break when a night ends: death, extraction or dawn.
  ['showDeath', 'showEnd'].forEach(function (name) {
    var show = DD.Menus[name];
    DD.Menus[name] = function () {
      var result = show.apply(this, arguments);
      post({ type: 'adBreak', name: 'run-finished' });
      return result;
    };
  });
})();
