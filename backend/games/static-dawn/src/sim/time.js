// The clock, daylight and weather.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var C = DD.C;

  function day(G) { return Math.floor(G.time / C.DAY) + 1; }
  function hour(G) { return (G.time % C.DAY) / 60; }

  function clock(G) {
    var m = Math.floor(G.time % C.DAY);
    var h = Math.floor(m / 60), mm = m % 60;
    return (h < 10 ? '0' : '') + h + ':' + (mm < 10 ? '0' : '') + mm;
  }

  // 0 = full night, 1 = full day. Sunrise 06:00-07:30, sunset 19:00-20:30.
  function daylight(G) {
    var h = hour(G);
    if (h < 6 || h >= 20.5) return 0;
    if (h < 7.5) return (h - 6) / 1.5;
    if (h < 19) return 1;
    return 1 - (h - 19) / 1.5;
  }

  function isNight(G) { return daylight(G) < 0.3; }

  function phase(G) {
    var h = hour(G);
    if (h < 6 || h >= 20.5) return 'Night';
    if (h < 7.5) return 'Sunrise';
    if (h < 19) return 'Day';
    return 'Sunset';
  }

  function update(G, dtMin) {
    G.time += dtMin;
    var wth = G.weather;
    if (G.time >= wth.next) {
      wth.raining = !wth.raining && G.rng.chance(0.75);
      wth.next = G.time + (wth.raining ? G.rng.range(40, 130) : G.rng.range(160, 520));
    }
    // intensity eases in and out so rain does not snap on
    var target = wth.raining ? 1 : 0;
    wth.rain += Math.max(-dtMin / 6, Math.min(dtMin / 6, target - wth.rain));
  }

  DD.Time = { day: day, hour: hour, clock: clock, daylight: daylight, isNight: isNight, phase: phase, update: update };
})(typeof window !== 'undefined' ? window : globalThis);
