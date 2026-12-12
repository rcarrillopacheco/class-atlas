const assert = require('node:assert/strict');
const { readJson, readEquipment, readSharedArmor, registry, targetVersions } = require('./catalog.cjs');
const { game, items } = require('./build/game-items.cjs');
const { recipeIndex } = require('./build/recipe-index.cjs');
const { resolve, guideRoutes } = require('./progression.cjs');

function analyze(difficulty = 'Classic') {
  const stages = Object.values(readJson('data/phases.json')).flat();
  const index = recipeIndex();
  const routes = guideRoutes(game, index, readJson('data/progression/guide.json'), difficulty);
  const targets = new Map();
  for (const playerClass of Object.keys(registry)) {
    for (const weapon of readEquipment(playerClass, 'weapons')) {
      const { gameId, name, stage, approximate } = weapon;
      if (!targets.has(gameId)) targets.set(gameId, { name, current: stage, approximate, classes: [] });
      targets.get(gameId).classes.push(playerClass);
    }
  }
  for (const armor of readSharedArmor()) {
    const slots = new Map();
    for (const id of armor.gameIds) {
      const slot = items.get(id).armorSlot;
      if (!slots.has(slot)) slots.set(slot, []);
      slots.get(slot).push(id);
      targets.set(id, { name: items.get(id).name, pieceOf: armor.name });
    }
    // Require each occupied slot. Alternate headpieces retain their own routes.
    const set = 'set:' + [...armor.gameIds].sort().join('|');
    const needs = [];
    for (const [slot, pieces] of slots) {
      const key = set + ':' + slot;
      for (const piece of pieces) routes.push({ id: key, method: slot, needs: [piece] });
      needs.push(key);
    }
    routes.push({ id: set, method: 'armor', needs });
    targets.set(set, { name: armor.name, current: armor.stage });
  }
  for (const [name, id] of Object.entries(readJson('data/equipment/accessories.json'))) {
    targets.set(id, { name });
  }
  for (const item of game.items) {
    if (item.damageClass === 'CalamityMod/RogueDamageClass' && !targets.has(item.id)) {
      targets.set(item.id, { name: item.name, classes: ['rogue'], classificationPending: true });
    }
  }
  const found = resolve(stages, routes);
  const byId = new Map();
  for (const route of routes) {
    if (!byId.has(route.id)) byId.set(route.id, []);
    byId.get(route.id).push(route);
  }
  function describe(id) {
    const target = targets.get(id) || { name: index.labels[id] || items.get(id)?.name };
    assert(target.name, 'Unknown item ID ' + id);
    const candidate = found.get(id)?.stage || null;
    const status = !candidate ? 'unresolved' : !target.current ? 'candidate' :
      candidate === target.current ? 'matches' : 'differs';
    return { id, ...target, candidate, status };
  }
  function explain(id) {
    const path = new Map();
    function trace(key) {
      const step = found.get(key);
      if (!step || path.has(key)) return;
      path.set(key, step);
      step.needs.forEach(trace);
    }
    trace(id);
    const alternatives = (byId.get(id) || []).map(route => ({
      ...route, missing: route.needs.filter(key => !found.has(key))
    }));
    const result = describe(id);
    const reason = !alternatives.length ? 'No modeled acquisition route' :
      !result.candidate ? 'All modeled routes have missing prerequisites or unverified conditions' :
      result.status === 'differs' ? 'Earliest modeled route differs from catalog. Check omitted alternatives and requirements.' :
      'Earliest modeled route under guide assumptions';
    return { ...result, reason, path: [...path.values()], alternatives };
  }
  return { targets, describe, explain, found };
}

if (require.main === module) {
  const { values } = require('node:util').parseArgs({ options: {
    item: { type: 'string' }, class: { type: 'string' }, difficulty: { type: 'string', default: 'Classic' }
  } });
  const { item, class: playerClass, difficulty } = values;
  assert(!(item && playerClass) && (!playerClass || Object.hasOwn(registry, playerClass)),
    'Use --item <persistent ID> or --class <class ID>');
  const { targets, describe, explain } = analyze(difficulty);
  const report = { targetVersions, difficulty, assumptions: 'Ordered guide, default ore rework, alternative ore types considered. Candidates require review.' };
  if (item) report.item = explain(item);
  else {
    report.items = [...targets.keys()].map(describe).filter(row => !playerClass || row.classes?.includes(playerClass));
    report.totals = { catalog: {}, classificationPending: {} };
    for (const row of report.items) {
      const counts = row.classificationPending ? report.totals.classificationPending : report.totals.catalog;
      counts[row.status] = (counts[row.status] || 0) + 1;
    }
  }
  console.log(JSON.stringify(report, null, 2));
}
module.exports = { analyze };
