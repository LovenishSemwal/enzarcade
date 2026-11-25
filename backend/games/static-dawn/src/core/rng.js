// Seeded random numbers. The state is a single integer so it can be saved.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};

  function create(seed) {
    var s = seed >>> 0;
    function rng() {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    rng.int = function (a, b) { return a + Math.floor(rng() * (b - a + 1)); };
    rng.range = function (a, b) { return a + rng() * (b - a); };
    rng.pick = function (arr) { return arr[Math.floor(rng() * arr.length)]; };
    rng.chance = function (p) { return rng() < p; };
    rng.shuffle = function (arr) {
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1));
        var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
      }
      return arr;
    };
    rng.getState = function () { return s; };
    rng.setState = function (v) { s = v >>> 0; };
    return rng;
  }

  // Stable 32-bit mix of two integers: used for per-tile seeds and variants.
  function hash(a, b) {
    var h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return (h ^ (h >>> 16)) >>> 0;
  }

  DD.Rng = { create: create, hash: hash };
})(typeof window !== 'undefined' ? window : globalThis);
