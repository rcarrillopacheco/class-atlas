const assert = require('node:assert/strict');

module.exports = function validate(game) {
  assert.equal(game.schema, 2);
  assert.equal(game.mods.ModLoader, '2026.10.3.1');
  assert.equal(game.mods.CalamityModMusic, '2.1');
  function keys(table) {
    const ids = new Set(table.map(row => row.id));
    assert(ids.size && ids.size === table.length && [...ids].every(Boolean), 'Missing or duplicate ID');
    return ids;
  }
  const items = keys(game.items), npcs = keys(game.npcs), projectiles = keys(game.projectiles);
  keys(game.shops);
  const accessories = new Set(game.items.filter(item => item.accessory && !item.vanity).map(item => item.id));
  assert.equal(keys(game.accessoryPrefixes).size, 23, 'Unexpected accessory prefix count');
  for (const { id, name, effects, eligible } of game.accessoryPrefixes) {
    assert(name && Object.keys(effects).length && Object.values(effects).every(Number.isFinite), id);
    assert(eligible.length === 536 && new Set(eligible).size === eligible.length && eligible.every(key => accessories.has(key)), id);
  }
  const categories = new Map(game.items.map(item => [item.id, item.ammo]));
  let launcherPairs = 0, sandTypes = 0;
  for (const item of game.items) {
    for (const id of [item.ammo, item.usesAmmo, item.shimmer, item.exhume]) if (id) assert(items.has(id), id);
    for (const [ammo, projectile] of Object.entries(item.launcherMatches || {})) {
      assert(item.usesAmmo && categories.get(ammo) === item.usesAmmo && projectiles.has(projectile), item.id + '/' + ammo);
      launcherPairs++;
    }
    if (item.sandAmmo) {
      assert(item.ammo === 'SandBlock' && projectiles.has(item.sandAmmo.projectile) && Number.isInteger(item.sandAmmo.damage), item.id);
      sandTypes++;
    }
    if (item.projectile) assert(projectiles.has(item.projectile), item.projectile);
  }
  assert.equal(game.items.filter(item => item.exhume).length, 5, 'Unexpected Exhume mappings');
  assert.equal(launcherPairs, 60, 'Unexpected launcher mappings');
  assert.equal(sandTypes, 9, 'Unexpected Sandgun mappings');
  assert.equal(game.items.filter(item => item.developerBag).length, 30, 'Unexpected developer reward bags');
  assert.equal(game.drops.filter(row => row.kind === 'global').length, 23, 'Unexpected global rules');
  for (const drop of game.drops) {
    assert(['npc', 'item', 'global'].includes(drop.kind));
    assert(drop.kind === 'global' ? drop.source === 'all' : (drop.kind === 'npc' ? npcs : items).has(drop.source), drop.source);
    for (const row of drop.results) assert(items.has(row.id) && Number.isFinite(row.dropRate), row.id);
  }
  for (const shop of game.shops) for (const row of shop.entries) assert(items.has(row.id), row.id);
  // Revisit the inventory together with the version pins on release upgrades.
  for (const [key, expected] of Object.entries({
    items: 8247, recipes: 4967, npcs: 993, projectiles: 3250, shops: 28, drops: 9646
  })) assert.equal(game[key].length, expected, 'Unexpected supported-release count for ' + key);
};
