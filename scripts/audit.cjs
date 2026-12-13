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
const gear = readJson('data/equipment/gear.json');
const gearStages = readJson('data/progression/gear.json');
const excludedGear = readJson('data/equipment/gear-exclusions.json');
const extra = game.items.filter(i => gear[i.id] && !excludedGear[i.id]);
const addedAccessories = extra.filter(i => i.accessory && !i.vanity);
for (const row of extra) displayed.add(row.id);
const missing = game.items.filter(i => !displayed.has(i.id) && !excludedGear[i.id]);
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
const worldEffects = { matches: 0, descriptive: [], scaledMovement: [], adjustedReduction: [], scaledLife: [], conditional: [], differences: [], unobserved: [], limitations: [], variantReview: [] };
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
  if (row.kind === 'accessory') {
    current = catalogEffects.get(accessoryNames.get(id));
    if (!current && gear[id] && !excludedGear[id]) {
      current = { ...overrides.gearEffects[id]?.effects };
      if (row.effects.wingTime && game.items.find(item => item.id === id)?.wingSlot > 0)
        current.wingTime = row.effects.wingTime;
    }
  }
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
    const review = row.kind === 'accessory' && overrides.gearEffects[id];
    if (review?.descriptive?.includes(key)) {
      worldEffects.descriptive.push({ id, key, observed, reason: review.note });
      continue;
    }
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
// Keep all roles for hybrids. Registry flags alone cannot distinguish every
// non-combat tool or prove that a research-only item is unobtainable.
const weaponIds = new Set(weapons.map(w => w.gameId));
const armorIds = new Set(armor.flatMap(a => a.gameIds));
const classifications = {};
for (const i of game.items) {
  const roles = [];
  if (excludedGear[i.id]) roles.push('excluded');
  else {
    if (weaponIds.has(i.id)) roles.push('weapon');
    if (armorIds.has(i.id)) roles.push('armor');
    if (i.accessory && !i.vanity) roles.push(i.wingSlot > 0 ? 'wings' : 'accessory');
    if (i.ammo) roles.push('ammunition');
    if (i.pick || i.hammer || i.axe || i.fishingPole || gear[i.id]?.utility) roles.push('tool');
    if (i.vanity) roles.push('vanity');
    if (i.material) roles.push('material');
    if (i.tile || i.createWall > 0) roles.push('placeable');
    if (i.consumable) roles.push('consumable');
    if (!displayed.has(i.id) && (i.damage > 0 || i.usesAmmo)) roles.push('review use');
    if (!roles.length) roles.push(i.projectile ? 'other projectile item' : 'other registry item');
  }
  for (const role of roles) (classifications[role] ??= []).push(i.id);
}
const report = {
  classifications,
  estimates: require('./audit-estimates.cjs')(),
  worldEffects,
  accessoryReview,
  versions: game.targetVersions,
  counts: { items: game.items.length, recipes: game.recipes.length, weapons: new Set(weapons.map(w => w.gameId)).size,
    armor: armor.length, accessories: accessories.length + addedAccessories.length,
    wings: extra.filter(i => i.wingSlot > 0).length, ammunition: extra.filter(i => i.ammo).length,
    tools: extra.filter(i => i.pick || i.axe || i.hammer || i.fishingPole || gear[i.id].utility).length, reviews: overrides.weaponReviews.length },
  gearPendingReview: [...extra.map(i => i.id), ...Object.values(links)].filter(id => !gearStages[id]),
  gearRoutes: {
    total: Object.keys(gearStages).length,
    conditional: Object.values(gearStages).filter(row => row.assumptions).length,
    tracks: Object.values(gearStages).filter(row => row.tracks).length,
    restricted: Object.values(gearStages).filter(row => row.limit).length,
    referenceOnly: Object.values(gearStages).filter(row => row.referenceOnly).length
  },
  importedFiles: Object.keys(versions.wikiImports),
  ambiguousNames: Object.fromEntries([...names].filter(([, matches]) => matches.length > 1)),
  transformations: require('./build/transformations.cjs').compareTransformations(displayed),
  approximate: weapons.filter(w => w.approximate).map(w => w.gameId),
  excludedAccessories,
  excludedGear,
  unlinkedAccessories: accessories.filter(a => !links[a.name]).map(a => a.name),
  missingSprites: [...weapons, ...armor, ...accessories, ...extra.map(i => ({name:i.name, sprite:gear[i.id].sprite}))].filter(i => !i.sprite || !fs.existsSync(path.join(root, i.sprite))).map(i => i.name),
  candidates: {
    // Triage damaging items separately from ammunition and powered tools.
    attacks: ids(missing.filter(i => i.damage > 0 && !i.ammo && !i.accessory && !i.armorSlot &&
      i.damageClass !== 'Terraria/DefaultDamageClass')),
    rogue: ids(missing.filter(i => i.damageClass === 'CalamityMod/RogueDamageClass')),
    accessories: ids(missing.filter(i => i.accessory && !i.vanity)),
    ammunition: ids(missing.filter(i => i.ammo)),
    tools: ids(missing.filter(i => i.pick || i.axe || i.hammer || i.fishingPole))
  },
  noRegisteredSource: [...displayed].filter(id => !recipes.has(id) && !acquisition.sources[id]?.some(row => !row.reference)),
  noKnownSource: [...displayed].filter(id => !sources.has(id)),
  craftablePiecesAndAccessories: [...armor.flatMap(a => a.gameIds), ...Object.values(links), ...addedAccessories.map(i=>i.id)].filter(id => recipes.has(id)),
  omittedDropOutcomes: acquisition.omitted.length,
  unreportedDropRules: game.drops.filter(d => !d.results.length).length,
  staleWeaponOverrides: Object.keys(overrides.weapons).filter(name => !weapons.some(w => w.name === name))
};
console.log(JSON.stringify(report, null, 2));
