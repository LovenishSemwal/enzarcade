// YouTube Playables glue and save storage (DD.Store).
// Outside YouTube (no ytgame, or not IN_PLAYABLES_ENV) everything falls back to
// localStorage and the SDK calls are skipped, so the same build runs anywhere.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var inYT = typeof ytgame !== 'undefined' && !!ytgame.IN_PLAYABLES_ENV;
  var cache = {}, loaded = false, busy = false, dirty = false;

  // One cloud blob {key: string}. saveData is async, so keep one write in flight
  // and send the latest cache when it finishes. Saving before loadData is rejected by YouTube.
  function flush() {
    if (!inYT || !loaded) return;
    if (busy) { dirty = true; return; }
    busy = true; dirty = false;
    new Promise(function (ok) { ok(ytgame.game.saveData(JSON.stringify(cache))); })
      .catch(function () { /* best effort: the next save retries */ })
      .then(function () { busy = false; if (dirty) flush(); });
  }

  DD.Store = {
    get: function (k) {
      if (inYT) return Object.prototype.hasOwnProperty.call(cache, k) ? cache[k] : null;
      try { return localStorage.getItem(k); } catch (e) { return null; }
    },
    set: function (k, v) { if (inYT) { cache[k] = v; flush(); } else localStorage.setItem(k, v); },
    remove: function (k) { if (inYT) { delete cache[k]; flush(); } else { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } } }
  };

  function sdk(fn) { if (inYT) { try { fn(); } catch (e) { /* SDK unavailable */ } } }

  // opts: { onPause, onResume }. cb runs once the saved data is loaded.
  function init(opts, cb) {
    if (!inYT) { cb(); return; }
    sdk(function () {
      ytgame.system.onPause(opts.onPause);
      ytgame.system.onResume(opts.onResume);
      ytgame.system.onAudioEnabledChange(function (on) { DD.Audio.setMuted(!on); });
      DD.Audio.setMuted(!ytgame.system.isAudioEnabled());
    });
    function done() { loaded = true; cb(); }
    new Promise(function (ok) { ok(ytgame.game.loadData()); }).then(function (s) {
      try { var o = s ? JSON.parse(s) : null; if (o && typeof o === 'object') cache = o; } catch (e) { /* unreadable: start empty */ }
      done();
    }, done);
  }

  DD.YT = {
    inYT: inYT, init: init,
    firstFrameReady: function () { sdk(function () { ytgame.game.firstFrameReady(); }); },
    gameReady: function () { sdk(function () { ytgame.game.gameReady(); }); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
