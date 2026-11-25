// Ground and object ids, and what each object does.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};

  var G = {
    GRASS: 0, FOREST: 1, DIRT: 2, ROAD: 3, ROAD_LX: 4, ROAD_LY: 5, PAVE: 6, LOT: 7,
    LOT_LINE: 8, WOOD: 9, TILE: 10, CONC: 11, CARPET: 12, PATH: 13, ASH: 14
  };

  var O = {
    NONE: 0, WALL: 1, DOOR: 2, WINDOW: 3, TREE: 4, BUSH: 5, CAR: 6, LAMP: 7, FENCE: 8,
    BENCH: 9, BIN: 10, CUPBOARD: 11, FRIDGE: 12, WARDROBE: 13, DESK: 14, SHELF: 15,
    LOCKER: 16, CRATE: 17, MEDCAB: 18, COUNTER: 19, BED: 20, SOFA: 21, TABLE: 22,
    STOVE: 23, TOILET: 24, PUMP: 25, CAMPFIRE: 26, DROP: 27, LURE: 28,
    BARRIER: 29, SANDBAG: 30, STAIRS: 31
  };

  // planks: how many planks dismantling gives (0 = cannot be dismantled)
  var OBJ = [];
  function def(id, name, solid, container, planks) {
    OBJ[id] = { name: name, solid: solid, container: !!container, planks: planks || 0 };
  }
  def(O.NONE, '', false);
  def(O.WALL, 'Wall', true);
  def(O.DOOR, 'Door', true);
  def(O.WINDOW, 'Window', true);
  def(O.TREE, 'Tree', true);
  def(O.BUSH, 'Bush', false);
  def(O.CAR, 'Car', true, true);
  def(O.LAMP, 'Streetlight', false);
  def(O.FENCE, 'Fence', true, false, 1);
  def(O.BENCH, 'Bench', true, false, 2);
  def(O.BIN, 'Bin', true, true);
  def(O.CUPBOARD, 'Cupboard', true, true, 2);
  def(O.FRIDGE, 'Fridge', true, true);
  def(O.WARDROBE, 'Wardrobe', true, true, 3);
  def(O.DESK, 'Desk', true, true, 2);
  def(O.SHELF, 'Shelves', true, true, 2);
  def(O.LOCKER, 'Locker', true, true);
  def(O.CRATE, 'Crate', true, true, 2);
  def(O.MEDCAB, 'Medicine cabinet', true, true);
  def(O.COUNTER, 'Counter', true, true, 2);
  def(O.BED, 'Bed', true, false, 2);
  def(O.SOFA, 'Sofa', true, false, 1);
  def(O.TABLE, 'Table', true, false, 2);
  def(O.STOVE, 'Stove', true);
  def(O.TOILET, 'Toilet', true);
  def(O.PUMP, 'Fuel pump', true);
  def(O.CAMPFIRE, 'Campfire', true);
  def(O.DROP, 'Supply crate', true, true);
  def(O.LURE, 'Noise maker', false);
  def(O.BARRIER, 'Police barrier', true, false, 1);
  def(O.SANDBAG, 'Sandbags', true);
  def(O.STAIRS, 'Stairs', false);

  // furniture that can be pushed around, and that zombies will smash through
  [O.CUPBOARD, O.FRIDGE, O.WARDROBE, O.DESK, O.SHELF, O.LOCKER, O.CRATE, O.COUNTER, O.BED, O.SOFA, O.TABLE, O.BENCH, O.BIN]
    .forEach(function (id) { OBJ[id].move = true; OBJ[id].hp = 50 + (OBJ[id].planks || 1) * 25; });

  DD.T = { G: G, O: O, OBJ: OBJ };
})(typeof window !== 'undefined' ? window : globalThis);
