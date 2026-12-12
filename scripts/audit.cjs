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
const report = {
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
