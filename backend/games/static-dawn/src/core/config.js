// Static Dawn — tuning numbers shared by every system.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};

  DD.C = {
    MAP: 192,            // tiles per side
    TW: 32, TH: 16,      // isometric tile size in pixels
    VW: 640, VH: 360,    // internal resolution
    WALL_H: 30,

    // player
    PR: 0.3,
    WALK: 2.6, RUN: 4.4, SNEAK: 1.3, AIM_SLOW: 0.55,
    REACH: 1.5,          // interaction distance in tiles
    CLIMB_TIME: 1.2,
    CARRY: 12,

    // time: one real second is one game minute, so a day is 24 real minutes
    MIN_PER_SEC: 1,
    DAY: 1440,
    START: 9 * 60,
    SLEEP_SPEED: 40,

    // noise radii in tiles
    NOISE: {
      sneak: 1.5, walk: 4, run: 9, door: 5, melee: 5, smash: 14,
      pistol: 28, shotgun: 40, bang: 7, hammer: 7, search: 2, lure: 30
    },

    // zombies
    ZR: 0.28,
    Z: {
      regular: { hp: 100, speed: 1.5, dmg: 8, breach: 9, kb: 1, score: 1 },
      runner: { hp: 60, speed: 3.6, dmg: 7, breach: 7, kb: 1.2, score: 2 },
      tank: { hp: 400, speed: 1.1, dmg: 16, breach: 20, kb: 0.35, score: 5 }
    },
    POP: { low: 110, normal: 180, high: 260 },
    POP_GROWTH: 0.06,
    SIGHT_DAY: 11, SIGHT_NIGHT: 6, SIGHT_CONE: 110,
    FAR: 45,             // beyond this zombies run a cheap update
    NO_SPAWN: 25,        // never spawn closer than this to the player

    DOOR_HP: 100, IDOOR_HP: 60, WINDOW_HP: 30, BAR_HP: 100, BAR_MAX: 4,

    SAVE_KEY: 'deadDays.save.v2',
    SETTINGS_KEY: 'deadDays.settings.v1'
  };

  // A line for the on-screen log. kind: 'info' | 'warn' | 'bad' | 'good'
  DD.say = function (G, text, kind) {
    var last = G.msgs[G.msgs.length - 1];
    if (last && last.text === text && G.real - last.at < 1.5) return;
    G.msgs.push({ text: text, kind: kind || 'info', at: G.real });
    if (G.msgs.length > 40) G.msgs.shift();
  };
})(typeof window !== 'undefined' ? window : globalThis);
