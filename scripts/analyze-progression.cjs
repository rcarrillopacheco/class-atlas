const assert = require('node:assert/strict');
const { readJson, readEquipment, readSharedArmor, registry, targetVersions } = require('./catalog.cjs');
const { game, items } = require('./build/game-items.cjs');
const { recipeIndex } = require('./build/recipe-index.cjs');
const { resolve, guideRoutes } = require('./progression.cjs');

// A separate trace can explain what a player must confirm when the guide
// alone has no route. Do not promote conditional results into guide roots.
function withAccess(stages, routes) {
  const pass = stages.map(stage => ({ id: 'access:' + stage, stage, needs: [], method: 'access milestone' }));
  for (const route of routes) {
    const { source, blocked } = route;
    if (source?.access) {
      if (source.referenceOnly || source.beforeHardmode || source.evil || source.key) continue;
      if (blocked.some(condition => condition !== source.access)) continue;
      const gates = [source.stage, source.access];
      if (source.any) gates.push(stages.find(stage => source.any.includes(stage)));
      const stage = stages.findLast(name => gates.includes(name)) || 'Pre-boss';
      const needs = [...route.needs];
      if (needs.length && stage !== 'Pre-boss') needs.push('access:' + stage);
      pass.push({ ...route, stage, needs, assumptions: blocked, blocked: [] });
    } else if (route.method === 'recipe' && blocked.length &&
        blocked.every(c => c === 'Near water' || /^(View an unencrypted|Decrypt a) schematic from the lab /.test(c))) {
      pass.push({ ...route, assumptions: blocked, blocked: [] });
    } else {
      pass.push(route);
    }
  }
  const found = resolve(stages, pass);
  // Supreme Calamitas comes second in the guide, but the two fights may
  // occur in either order. Preserve the combined milestone for both gates.
  const needsExo = new Map();
  function usesExo(id) {
    if (!needsExo.has(id)) {
      const step = found.get(id);
      needsExo.set(id, step.stage === 'Exo Mechs' || step.needs.some(usesExo));
    }
    return needsExo.get(id);
  }
  for (const step of found.values()) {
    if (step.stage === 'Supreme Calamitas' && usesExo(step.id)) step.stage = 'Exo Mechs and Supreme Calamitas';
  }
  return found;
}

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
  const conditional = withAccess(stages, routes);
  const byId = new Map();
  for (const route of routes) {
    if (!byId.has(route.id)) byId.set(route.id, []);
    byId.get(route.id).push(route);
  }
  function describe(id) {
    const target = targets.get(id) || { name: index.labels[id] || items.get(id)?.name };
    assert(target.name, 'Unknown item ID ' + id);
    const candidate = found.get(id)?.stage || null;
    if (!candidate) {
      const conditionalStage = conditional.get(id)?.stage;
      return { id, ...target, candidate, conditionalStage, status: conditionalStage ? 'conditional' : 'unresolved' };
    }
    const status = !target.current ? 'candidate' :
      candidate === target.current ? 'matches' : 'differs';
    return { id, ...target, candidate, status };
  }
  function explain(id) {
    const path = new Map();
    const model = found.has(id) ? found : conditional;
    function trace(key) {
      const step = model.get(key);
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
      result.conditionalStage ? 'Requires the listed player access or discoveries. Verify them in My World.' :
      !result.candidate ? 'All modeled routes have missing prerequisites or unverified conditions' :
      result.status === 'differs' ? 'Earliest modeled route differs from catalog. Check omitted alternatives and requirements.' :
      'Earliest modeled route under guide assumptions';
    const assumptions = [...new Set([...path.values()].flatMap(step => step.assumptions || []))];
    return { ...result, reason, assumptions, path: [...path.values()], alternatives };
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
