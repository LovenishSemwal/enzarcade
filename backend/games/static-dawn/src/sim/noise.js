// Noise: anything loud is recorded here and zombies react to it next tick.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};

  function emit(G, x, y, radius, kind) {
    if (G.weather && G.weather.raining) radius *= 0.8;   // rain masks sound
    G.noises.push({ x: x, y: y, r: radius, kind: kind || '', lv: G.world.level || 0 });
  }

  DD.Noise = { emit: emit };
})(typeof window !== 'undefined' ? window : globalThis);
