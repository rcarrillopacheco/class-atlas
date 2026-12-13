const { readJson, readEquipment, readSharedArmor, registry, root, versions } = require('./catalog.cjs');
const fs = require('node:fs');
const path = require('node:path');
const game = readJson('data/game/registry.json');
require('./validate-export.cjs')(game);
const weapons = Object.keys(registry).flatMap(id => readEquipment(id, 'weapons'));
const armor = readSharedArmor();
const excludedAccessories = readJson('data/equipment/accessory-exclusions.json');
const accessories = readJson('data/loadout/accessories.json').accessories.filter(item => !excludedAccessories[item.name]);
const links = readJson('data/equipment/accessories.json');
const overrides = readJson('data/stats-overrides.json');
const displayed = new Set([...weapons.map(w => w.gameId), ...armor.flatMap(a => a.gameIds), ...Object.values(links)]);
const missing = game.items.filter(i => !displayed.has(i.id));
const recipes = new Set(game.recipes.map(r => r.result));
const acquisition = require('./build/acquisition.cjs').acquisitionIndex({}, id => id);
const sources = new Set([...recipes, ...Object.keys(acquisition.sources)]);
const names = new Map();
for (const item of game.items) {
  if (!names.has(item.name)) names.set(item.name, []);
  names.get(item.name).push(item.id);
}
const ids = rows => rows.map(i => i.id);
// A missing delta can reflect a later hook or a conditional buff. Never infer zero.
const samples = new Map(game.accessorySamples.map(row => [row.id, row]));
const accessoryReview = { functionalHookPending: [], explained: [], differences: [], unobserved: [], matches: 0 };
for (const { name, effects } of accessories) {
  const id = links[name], sample = samples.get(id);
  if (!sample) continue;
  if (!sample.functionalHook) accessoryReview.functionalHookPending.push(id);
  const current = overrides.accessories?.[name]?.effects ?? effects;
  for (const [key, observed] of Object.entries(sample.effects)) {
    if (current[key] === observed) accessoryReview.matches++;
    else if (overrides.accessories?.[name]?.immediate?.[key] === observed) {
      accessoryReview.explained.push({ id, key, observed, reason: overrides.accessories[name].reason });
    } else accessoryReview.differences.push({ id, key, observed, catalog: current[key] ?? null });
  }
  const keys = Object.keys(current).filter(key => !Object.hasOwn(sample.effects, key));
  if (keys.length) accessoryReview.unobserved.push({ id, keys });
}
const observations = readJson('data/game/equipment-effects.json');
const { validate, catalogDeltas, controlledChanges } = require('./measure-effects.cjs');
validate(observations);
const { effectiveReduction } = require('../src/loadout/stats.js');
const worldEffects = { matches: 0, scaledMovement: [], adjustedReduction: [], scaledLife: [], conditional: [], differences: [], unobserved: [], limitations: [], variantReview: [] };
worldEffects.controlledChanges = controlledChanges(observations);
const accessoryNames = new Map(Object.entries(links).map(([name, id]) => [id, name]));
const catalogEffects = new Map(accessories.map(item => [item.name, overrides.accessories?.[item.name]?.effects ?? item.effects]));
const armorStats = readJson('data/loadout/armor-stats.json').armor;
const variantIds = readJson('data/equipment/armor-variants.json');
const resolveArmor = require('./build/armor-effects.cjs').armorEffects(overrides, variantIds, observations);
for (const row of observations.samples) {
  if (row.limitation) { worldEffects.limitations.push(row); continue; }
  const [id] = row.ids;
  let current;
  if (row.kind === 'accessory') current = catalogEffects.get(accessoryNames.get(id));
  if (row.kind === 'combination' || row.kind === 'piece') {
    const samePieces = variant => variant.requires?.length === row.ids.length && variant.requires.every(key => row.ids.includes(key));
    const entry = armor.find(item => row.ids.every(key => item.gameIds.includes(key)) ||
      overrides.armor?.[item.name]?.variants.some(samePieces));
    if (!entry || (row.kind === 'piece' && entry.gameIds.length > 1)) continue;
    const variants = (overrides.armor?.[entry.name] ?? armorStats[entry.name])?.variants;
    const matches = variants?.length === 1 ? variants : variants?.filter(v =>
      samePieces(v) || row.ids.includes(variantIds[entry.name]?.[v.name]));
    if (matches?.length !== 1) { worldEffects.variantReview.push(row.ids); continue; }
    current = resolveArmor(entry.name, matches[0]);
  }
  if (!current) continue;
  const deltas = catalogDeltas(row.effects);
  const conditional = row.kind === 'accessory' && overrides.accessories?.[accessoryNames.get(id)]?.conditionalSample;
  const scaledLife = current.lifePer100 || current.lifeMultiplier;
  for (const [key, observed] of Object.entries(deltas)) {
    if (conditional && Object.hasOwn(conditional.extra, key)) {
      const raw = (current[key] ?? 0) + conditional.extra[key];
      const catalog = key === 'moveSpeed' ? raw * observations.baseline.moveSpeed / 100 : raw;
      const record = { ids: row.ids, key, observed, catalog, condition: conditional.condition };
      if (observed === catalog) worldEffects.conditional.push(record);
      else worldEffects.differences.push(record);
      continue;
    }
    if (key === 'lifeMax' && scaledLife) {
      const base = observations.baseline.lifeMax;
      const catalog = Math.trunc((base + (current.lifeMax ?? 0) + Math.floor(base / 100) * (current.lifePer100 ?? 0)) *
        (current.lifeMultiplier ?? 1)) - base;
      const record = { ids: row.ids, key, observed, catalog, base };
      if (observed === catalog) worldEffects.scaledLife.push(record);
      else worldEffects.differences.push(record);
      continue;
    }
    // CalamityPlayer.PostUpdateMiscEffects multiplies movement by DefaultMoveSpeedBoost.
    if (key === 'moveSpeed' && Math.abs(current[key] * observations.baseline.moveSpeed / 100 - observed) < 0.0001) {
      worldEffects.scaledMovement.push({ ids: row.ids, observed, catalog: current[key] });
    } else if (key === 'damageReduction' && Math.abs(effectiveReduction(current[key]) - observed) < 0.0001) {
      worldEffects.adjustedReduction.push({ ids: row.ids, observed, catalog: current[key] });
    } else if (current[key] === observed) worldEffects.matches++;
    else worldEffects.differences.push({ ids: row.ids, key, observed, catalog: current[key] ?? null });
  }
  const keys = Object.keys(current).filter(key => !Object.hasOwn(deltas,
    key === 'lifePer100' || key === 'lifeMultiplier' ? 'lifeMax' : key));
  if (conditional) for (const key of Object.keys(conditional.extra)) {
    if (!Object.hasOwn(deltas, key) && !keys.includes(key)) keys.push(key);
  }
  if (keys.length) worldEffects.unobserved.push({ ids: row.ids, keys });
}
const report = {
  benchmarks: require('./benchmark-results.cjs').coverage(weapons),
  worldEffects,
  accessoryReview,
  versions: game.targetVersions,
  counts: { items: game.items.length, recipes: game.recipes.length, weapons: new Set(weapons.map(w => w.gameId)).size,
    armor: armor.length, accessories: accessories.length, reviews: overrides.weaponReviews.length },
  importedFiles: Object.keys(versions.wikiImports),
  ambiguousNames: Object.fromEntries([...names].filter(([, matches]) => matches.length > 1)),
  transformations: require('./build/transformations.cjs').compareTransformations(displayed),
  approximate: weapons.filter(w => w.approximate).map(w => w.gameId),
  excludedAccessories,
  unlinkedAccessories: accessories.filter(a => !links[a.name]).map(a => a.name),
  missingSprites: [...weapons, ...armor, ...accessories].filter(i => !i.sprite || !fs.existsSync(path.join(root, i.sprite))).map(i => i.name),
  candidates: {
    rogue: ids(missing.filter(i => i.damageClass === 'CalamityMod/RogueDamageClass')),
    accessories: ids(missing.filter(i => i.accessory && !i.vanity)),
    ammunition: ids(missing.filter(i => i.ammo)),
    tools: ids(missing.filter(i => i.pick || i.axe || i.hammer || i.fishingPole))
  },
  noRegisteredSource: [...displayed].filter(id => !recipes.has(id) && !acquisition.sources[id]?.some(row => !row.reference)),
  noKnownSource: [...displayed].filter(id => !sources.has(id)),
  craftablePiecesAndAccessories: [...armor.flatMap(a => a.gameIds), ...Object.values(links)].filter(id => recipes.has(id)),
  omittedDropOutcomes: acquisition.omitted.length,
  unreportedDropRules: game.drops.filter(d => !d.results.length).length,
  staleWeaponOverrides: Object.keys(overrides.weapons).filter(name => !weapons.some(w => w.name === name))
};
console.log(JSON.stringify(report, null, 2));
