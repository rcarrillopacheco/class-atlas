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
  const weapons = new Set(game.items.filter(item => item.damage > 0 && !item.accessory).map(item => item.id));
  assert.equal(keys(game.weaponPrefixes).size, 82, 'Review weapon prefix inventory');
  let pairs = 0;
  for (const { id, vanilla, name, weight, eligible, effects } of game.weaponPrefixes) {
    assert(name && Number.isInteger(vanilla) && vanilla >= 0 && vanilla <= 84, id);
    assert.equal(weight, id === 'CalamityMod/Horrible' ? 0 : 1, id);
    assert(Array.isArray(eligible) && eligible.length && new Set(eligible).size === eligible.length &&
      eligible.every(key => weapons.has(key)), 'Invalid weapon prefix eligibility for ' + id);
    assert(effects && Object.keys(effects).length && Object.entries(effects).every(([field, value]) =>
      ['damage', 'speed', 'knockback', 'mana', 'velocity', 'size', 'stealth', 'crit'].includes(field) &&
      Number.isFinite(value) && (field === 'crit' ? Number.isInteger(value) : value > 0)), id);
    pairs += eligible.length;
  }
  assert.equal(pairs, 42629, 'Review changed weapon prefix eligibility');
  const accessories = new Set(game.items.filter(item => item.accessory && !item.vanity).map(item => item.id));
  assert.equal(keys(game.accessorySamples).size, accessories.size, 'Incomplete accessory sampling');
  for (const { id, functionalHook, effects, restriction } of game.accessorySamples) {
    assert(accessories.has(id) && restriction === undefined, 'Review accessory restrictions for ' + id);
    assert.equal(functionalHook, id.includes('/') ? id === 'CalamityMod/ElementalGauntlet' : id !== 'SporeSac', 'Unexpected hook coverage for ' + id);
    assert(effects && typeof effects === 'object' && !Array.isArray(effects) &&
      Object.values(effects).every(Number.isFinite), 'Invalid accessory sample for ' + id);
  }
  assert.equal(keys(game.accessoryPrefixes).size, 23, 'Unexpected accessory prefix count');
  for (const { id, name, effects, eligible } of game.accessoryPrefixes) {
    assert(name && Object.keys(effects).length && Object.values(effects).every(Number.isFinite), id);
    assert(eligible.length === 536 && new Set(eligible).size === eligible.length && eligible.every(key => accessories.has(key)), id);
  }
  const conflicts = new Map(game.items.filter(item => item.conflicts).map(item => [item.id, item.conflicts]));
  assert.equal(conflicts.size, 4, 'Review changed accessory conflicts');
  for (const [id, others] of conflicts) {
    assert(accessories.has(id) && Array.isArray(others) && others.length && new Set(others).size === others.length, id);
    for (const other of others) assert(id !== other && conflicts.get(other)?.includes(id), 'Asymmetric conflict for ' + id);
  }
  const categories = new Map(game.items.map(item => [item.id, item.ammo]));
  const byId = new Map(game.items.map(item => [item.id, item]));
  assert.equal(keys(game.ammoSelections).size, game.items.filter(item => item.usesAmmo).length);
  for (const row of game.ammoSelections) {
    const weapon = byId.get(row.id);
    assert(weapon?.usesAmmo && [row.arrow, row.consumeAmmoOnFirstShotOnly, row.consumeAmmoOnLastShotOnly]
      .every(value => typeof value === 'boolean'), row.id);
    assert(!(row.consumeAmmoOnFirstShotOnly && row.consumeAmmoOnLastShotOnly), row.id);
    assert.equal(keys(row.choices).size, game.items.filter(item => item.ammo === weapon.usesAmmo).length);
    for (const choice of row.choices) {
      const ammo = byId.get(choice.id);
      assert(ammo?.ammo === weapon.usesAmmo && choice.compatible === true && projectiles.has(choice.projectile),
        'Review ammunition for ' + row.id + '/' + choice.id);
      assert([choice.damage, choice.speed, choice.knockback].every(Number.isFinite));
      if (weapon.damage < 0) continue;
      const extra = weapon.projectile === 'SandBallGun' ? ammo.sandAmmo?.damage || 0 : 0;
      assert.equal(choice.damage, weapon.damage + ammo.damage + extra, row.id);
      assert(Math.abs(choice.speed - weapon.shootSpeed - ammo.shootSpeed) < 0.001 &&
        Math.abs(choice.knockback - weapon.knockBack - ammo.knockBack) < 0.001, row.id);
    }
  }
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
