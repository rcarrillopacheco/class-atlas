const assert = require('node:assert/strict');
const { readJson, readEquipment, readSharedArmor, registry, targetVersions } = require('./catalog.cjs');
const { game, items } = require('./build/game-items.cjs');
const { recipeIndex } = require('./build/recipe-index.cjs');
const { resolve, guideRoutes } = require('./progression.cjs');

// Keep access assumptions separate even when a later ordinary route exists.
function withAccess(stages, routes, difficulty) {
  const pass = stages.map(stage => ({ id: 'access:' + stage, stage, needs: [], method: 'access milestone' }));
  for (const route of routes) {
    const { source, blocked } = route;
    if (source?.access) {
      if (source.replacement || source.referenceOnly || source.independentEncounter || (source.evil && !source.key && source.kind !== 'shop')) continue;
      if (blocked.some(condition => condition !== source.access && !(difficulty !== 'Classic' && condition === 'Revengeance or Death Mode'))) continue;
      const gates = [source.stage, source.access, source.useStage];
      if (source.any) gates.push(stages.find(stage => source.any.includes(stage)));
      const stage = stages.findLast(name => gates.includes(name)) || 'Pre-boss';
      const needs = [...route.needs];
      if (source.key && source.kind === 'chest') {
        const gate = 'key:' + source.key;
        pass.push({ id: gate, stage: 'Pre-boss', method: 'key obtained', needs: [], assumptions: [source.key + ' obtained'] });
        needs[needs.indexOf(source.key)] = gate;
      }
      if (needs.length && stage !== 'Pre-boss') needs.push('access:' + stage);
      pass.push({ ...route, stage, needs, assumptions: [...blocked, source.requirement, source.evil].filter(Boolean), blocked: [] });
    } else if (difficulty !== 'Classic' && blocked?.length === 1 && blocked[0] === 'Death Mode') {
      pass.push({ ...route, assumptions: blocked, blocked: [] });
    } else if (route.method === 'recipe' && blocked.length &&
        blocked.every(c => ['Near water', 'Near honey', 'Near shimmer', 'Near lava', 'In a Graveyard biome'].includes(c) || c === 'Not in a Remix world' || /^(View an unencrypted|Decrypt a) schematic from the lab /.test(c))) {
      pass.push({ ...route, assumptions: blocked, blocked: [] });
    } else {
      pass.push(route);
    }
  }
  return ordered(stages, pass);
}

// A path can require several specific wins in addition to a tier. Only the
// ordered guide combines them. My World uses the player's actual victories.
function ordered(stages, routes) {
  const found = resolve(stages, routes);
  const gates = new Map();
  for (const [id, step] of found) {
    const needs = new Set([step.stage]);
    for (const key of step.needs) for (const gate of gates.get(key)) needs.add(gate);
    gates.set(id, needs);
    // In guide order the Twins already satisfy the first ore tier. Keep
    // their identity when an item also requires their own reward.
    if (step.stage === 'First mechanical boss' && needs.has('The Twins'))
      step.stage = 'The Twins';
    if (step.stage === 'Supreme Calamitas' && needs.has('Exo Mechs'))
      step.stage = 'Exo Mechs and Supreme Calamitas';
    if (step.stage === 'Skeletron Prime' && needs.has('The Twins') && needs.has('The Destroyer'))
      step.stage = 'All three mechanical bosses';
  }
  return found;
}

function analyze(difficulty = 'Classic') {
  const stages = Object.values(readJson('data/phases.json')).flat();
  const index = recipeIndex();
  const routes = guideRoutes(game, index, readJson('data/progression/guide.json'), difficulty);
  const targets = new Map();
  const standalone = new Map();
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
    if (armor.gameIds.length === 1) standalone.set(set, armor.gameIds[0]);
    targets.set(set, { name: armor.name, current: armor.stage });
  }
  const gearStages = readJson('data/progression/gear.json');
  for (const [name, id] of Object.entries(readJson('data/equipment/accessories.json'))) {
    targets.set(id, { name, current: gearStages[id]?.stage });
  }
  const excluded = readJson('data/equipment/gear-exclusions.json');
  for (const id of Object.keys(readJson('data/equipment/gear.json'))) {
    if (excluded[id]) continue;
    if (!targets.has(id)) targets.set(id, { name: items.get(id).name, current: gearStages[id]?.stage });
  }
  for (const item of game.items) {
    if (item.damageClass === 'CalamityMod/RogueDamageClass' && !targets.has(item.id)) {
      targets.set(item.id, { name: item.name, classes: ['rogue'], classificationPending: true });
    }
  }
  const found = ordered(stages, routes);
  const conditional = withAccess(stages, routes, difficulty);
  const byId = new Map();
  for (const route of routes) {
    if (!byId.has(route.id)) byId.set(route.id, []);
    byId.get(route.id).push(route);
  }
  function describe(id) {
    const target = targets.get(id) || { name: index.labels[id] || items.get(id)?.name };
    assert(target.name, 'Unknown item ID ' + id);
    const candidate = found.get(id)?.stage || null;
    const conditionalStage = conditional.get(id)?.stage;
    if (candidate && conditionalStage && stages.indexOf(conditionalStage) < stages.indexOf(candidate)) {
      return { id, ...target, candidate: null, conditionalStage, fallbackStage: candidate, status: 'conditional' };
    }
    if (!candidate && !conditionalStage) {
      const choices = byId.get(standalone.get(id) || id) || [];
      const everyRoute = test => choices.length > 0 && choices.every(test);
      const requires = gate => everyRoute(route => route.blocked?.some(c => c.split('+').at(-1) === gate));
      if (everyRoute(route => route.source?.independentEncounter)) {
        return { id, ...target, candidate, status: 'encounter', requirements: choices.map(r => r.source.access),
          limitation: 'This encounter has no ordered boss prerequisite. Its catalog placement reflects difficulty.' };
      }
      const limitation = difficulty === 'Classic' && gearStages[id]?.limit ?
        'Reviewed route requires ' + gearStages[id].limit + '. Inspect with --difficulty Expert.' :
        everyRoute(route => route.source?.referenceOnly) ?
        choices.map(route => route.source.note).filter(Boolean).join(' / ') || 'Outside standard profiles.' :
        requires('MechdusaKill') ? 'Requires Mechdusa on the Get fixed boi seed, outside standard profiles.' :
        difficulty === 'Classic' && requires('IsExpert') ? 'Requires Expert or Master difficulty.' :
        difficulty === 'Classic' && requires('Death Mode') ? 'Death Mode cannot be selected in Classic.' : null;
      if (limitation) return { id, ...target, candidate, status: 'restricted', limitation };
    }
    if (!candidate) {
      return { id, ...target, candidate, conditionalStage, status: conditionalStage ? 'conditional' : 'unresolved' };
    }
    const status = !target.current ? 'candidate' :
      candidate === target.current ? 'matches' : 'differs';
    return { id, ...target, candidate, status };
  }
  function explain(id) {
    const path = new Map();
    const result = describe(id);
    const model = result.candidate ? found : conditional;
    function trace(key, selected = model) {
      const step = selected.get(key);
      if (!step || path.has(key)) return;
      path.set(key, step);
      for (const need of step.needs) trace(need, selected);
    }
    trace(id);
    const alternatives = (byId.get(id) || []).map(route => ({
      ...route, missing: route.needs.filter(key => !found.has(key))
    }));
    const reason = result.limitation || (!alternatives.length ? 'No modeled acquisition route' :
      result.conditionalStage ? 'Requires the listed player access or discoveries. Verify them in My World.' :
      !result.candidate ? 'All modeled routes have missing prerequisites or unverified conditions' :
      result.status === 'differs' ? 'Earliest modeled route differs from catalog. Check omitted alternatives and requirements.' :
      'Earliest modeled route under guide assumptions');
    const assumptions = [...new Set([...path.values()].flatMap(step => step.assumptions || []))];
    const resultPath = [...path.values()];
    let fallbackPath;
    if (result.fallbackStage) {
      path.clear();
      trace(id, found);
      fallbackPath = [...path.values()];
    }
    return { ...result, reason, assumptions, path: resultPath, fallbackPath, alternatives };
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
