// Crafting recipes and the rules for whether one can be made right now.
(function (root) {
  'use strict';
  var DD = root.DD = root.DD || {};
  var Inv = DD.Inv, ITEMS = DD.Items.ITEMS;

  // in: [item, count] or [item, count, 'use'] to spend one use instead of the item.
  // tools: item ids, tool names or flags (see Inv.findTool); they are not consumed.
  var RECIPES = [
    { id: 'bandage', name: 'Bandage', out: ['bandage', 1], in: [['cloth', 1]], tools: [], time: 2,
      desc: 'Cloth torn into a strip.' },
    { id: 'ripshirt', name: 'Tear up a shirt', out: ['cloth', 2], in: [['shirt', 1]], tools: [], time: 2,
      desc: 'Two pieces of cloth from one shirt.' },
    { id: 'ripjacket', name: 'Cut up a jacket', out: ['cloth', 4], in: [['jacket', 1]], tools: ['cutter'], time: 4,
      desc: 'A waste of a good jacket.' },
    { id: 'cleanbandage', name: 'Sterile bandage', out: ['cleanbandage', 1], in: [['bandage', 1], ['antiseptic', 1, 'use']],
      tools: [], time: 2, desc: 'A bandage soaked in antiseptic.' },
    { id: 'boards', name: 'Wooden barricade boards', out: ['boards', 1], in: [['plank', 1], ['nails', 2]], tools: ['saw'], time: 3,
      desc: 'Cut and prepare a barricade board so it goes up in a second when they are at the door.' },
    { id: 'medsupplies', name: 'Splint and dressing', out: ['medsupplies', 1], in: [['cloth', 2], ['plank', 1]], tools: [],
      time: 4, desc: 'Basic medical supplies.' },
    { id: 'spikedbat', name: 'Spiked bat', out: ['spikedbat', 1], in: [['bat', 1], ['nails', 8]], tools: ['hammer'], time: 5,
      desc: 'Drive nails through a baseball bat.' },
    { id: 'campfirekit', name: 'Campfire', out: ['campfirekit', 1], in: [['plank', 3]], tools: [], time: 4,
      desc: 'Stacked wood, ready to light. Needs matches or a lighter to place.' },
    { id: 'cratekit', name: 'Storage crate', out: ['cratekit', 1], in: [['plank', 4], ['nails', 4]], tools: ['hammer'], time: 6,
      desc: 'A box to keep supplies in at your base.' },
    { id: 'noisemaker', name: 'Noise maker', out: ['noisemaker', 1], in: [['scrap', 1], ['batteries', 1]], tools: ['screwdriver'],
      time: 5, desc: 'A shrieking lure you can throw.' }
  ];

  var TOOL_NAMES = { hammer: 'Hammer', saw: 'Saw', screwdriver: 'Screwdriver', cutter: 'Knife', fire: 'Matches or lighter' };

  function have(inv, ing) {
    if (ing[2] === 'use') {
      var n = 0;
      for (var i = 0; i < inv.length; i++) if (inv[i].id === ing[0]) n += inv[i].uses || 0;
      return n;
    }
    return Inv.count(inv, ing[0]);
  }

  function status(G, r) {
    var inv = G.player.inv, can = true, ins = [], tools = [], i;
    for (i = 0; i < r.in.length; i++) {
      var h = have(inv, r.in[i]);
      var ok = h >= r.in[i][1];
      if (!ok) can = false;
      ins.push({ id: r.in[i][0], name: ITEMS[r.in[i][0]].name, need: r.in[i][1], have: h, ok: ok });
    }
    for (i = 0; i < r.tools.length; i++) {
      var t = !!Inv.findTool(inv, r.tools[i]);
      if (!t) can = false;
      tools.push({ name: TOOL_NAMES[r.tools[i]] || r.tools[i], ok: t });
    }
    return { can: can, ins: ins, tools: tools };
  }

  function consume(G, r) {
    var p = G.player, inv = p.inv, i, k;
    for (i = 0; i < r.in.length; i++) {
      var ing = r.in[i];
      if (ing[2] === 'use') {
        for (k = 0; k < inv.length; k++) if (inv[k].id === ing[0] && inv[k].uses > 0) {
          inv[k].uses -= 1;
          if (inv[k].uses <= 0) Inv.removeEntry(inv, inv[k], 1);
          break;
        }
        continue;
      }
      var got = Inv.take(inv, ing[0], ing[1]);
      // fall back to equipped copies if that is all there is
      for (k = inv.length - 1; k >= 0 && got < ing[1]; k--) {
        if (inv[k].id === ing[0] && inv[k].eq) { Inv.unequip(G, inv[k]); Inv.removeEntry(inv, inv[k], 1); got++; }
      }
    }
  }

  function craft(G, r) {
    var p = G.player;
    if (!status(G, r).can) { DD.say(G, 'You do not have what that needs.', 'warn'); return false; }
    if (p.action && !p.action.cancel) return false;
    DD.Player.startAction(G, {
      type: 'work', label: 'Making ' + r.name.toLowerCase(), dur: r.time, cancel: true, sfx: 'craft',
      done: function () {
        if (!status(G, r).can) return;
        consume(G, r);
        Inv.add(p.inv, r.out[0], r.out[1]);
        DD.say(G, 'Made: ' + ITEMS[r.out[0]].name + (r.out[1] > 1 ? ' x' + r.out[1] : '') + '.', 'good');
        G.out.push({ type: 'crafted', id: r.id });
      }
    });
    return true;
  }

  function byId(id) {
    for (var i = 0; i < RECIPES.length; i++) if (RECIPES[i].id === id) return RECIPES[i];
    return null;
  }

  DD.Crafting = { RECIPES: RECIPES, status: status, craft: craft, byId: byId };
})(typeof window !== 'undefined' ? window : globalThis);
