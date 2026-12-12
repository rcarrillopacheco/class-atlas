const assert = require('node:assert/strict');

// Introduce roots in milestone order. Each route needs every prerequisite,
// while separate routes to one result are alternatives. A completed route
// can only depend on earlier discoveries, even in mutually recursive recipes.
function resolve(stages, routes) {
  const pending = new Map(), roots = new Map(), found = new Map();
  for (const route of routes) {
    if (route.blocked?.length) continue;
    const needs = new Set(route.needs);
    if (!needs.size) {
      assert(stages.includes(route.stage), 'Missing starting milestone for ' + route.id);
      if (!roots.has(route.stage)) roots.set(route.stage, []);
      roots.get(route.stage).push(route);
      continue;
    }
    const waiting = { route, count: needs.size };
    for (const key of needs) {
      if (!pending.has(key)) pending.set(key, []);
      pending.get(key).push(waiting);
    }
  }
  for (const stage of stages) {
    const queue = [...(roots.get(stage) || [])];
    for (const route of queue) {
      if (found.has(route.id)) continue;
      found.set(route.id, { ...route, stage });
      for (const waiting of pending.get(route.id) || []) {
        if (--waiting.count === 0) queue.push(waiting.route);
      }
    }
  }
  return found;
}

function guideRoutes(game, index, guide) {
  const routes = [];
  const items = new Set(game.items.map(i => i.id));
  const npcs = new Set(game.npcs.map(i => i.id));
  for (const [id, { biome, tools, reference }] of Object.entries(guide.mining)) {
    assert(items.has(id), id);
    for (const tool of tools) {
      assert(items.has(tool), tool);
      routes.push({ id, method: 'mining assumption', biome, reference, needs: [tool] });
    }
  }
  for (const [stage, ids] of Object.entries(guide.resources)) for (const id of ids) {
    assert(items.has(id), id);
    routes.push({ id, stage, method: 'resource assumption', needs: [] });
  }
  for (const [stage, ids] of Object.entries(guide.encounters)) for (const id of ids) {
    assert(npcs.has(id), id);
    routes.push({ id: 'npc:' + id, stage, method: 'encounter', needs: [] });
  }
  for (const [id, alternatives] of Object.entries(index.members)) {
    for (const member of alternatives) routes.push({ id, method: 'alternative', needs: [member] });
  }
  for (const [id, rows] of Object.entries(index.recipes)) {
    for (const { inputs, stations, conditions } of rows) {
      routes.push({ id, method: 'recipe', needs: [...inputs.map(([key]) => key), ...stations], inputs, blocked: conditions });
    }
  }
  const classic = new Set(['NotExpert', 'NotMasterMode', 'NotFromStatue', 'NotRemixSeed',
    'LegacyHack_IsABoss', 'LegacyHack_IsBossAndNotExpert']);
  for (const [id, rows] of Object.entries(index.sources)) {
    for (const { kind, from, conditions = [] } of rows) {
      const blocked = conditions.filter(c => !c.startsWith('Terraria.GameContent.ItemDropRules.Conditions+') ||
        !classic.has(c.split('+').at(-1)));
      if (kind === 'shimmer') blocked.push('Shimmer access and conversion requirements');
      if (kind === 'shop') blocked.push('Vendor access and inventory');
      routes.push({ id, method: kind, needs: [from], blocked, conditions });
    }
  }
  return routes;
}

module.exports = { resolve, guideRoutes };
