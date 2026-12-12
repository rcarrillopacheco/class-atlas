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
  for (const item of game.items) {
    for (const id of [item.ammo, item.usesAmmo, item.shimmer]) if (id) assert(items.has(id), id);
    if (item.projectile) assert(projectiles.has(item.projectile), item.projectile);
  }
  assert(game.drops.length);
  for (const drop of game.drops) {
    assert(['npc', 'item'].includes(drop.kind));
    assert((drop.kind === 'npc' ? npcs : items).has(drop.source), drop.source);
    for (const row of drop.results) assert(items.has(row.id) && Number.isFinite(row.dropRate), row.id);
  }
  for (const shop of game.shops) for (const row of shop.entries) assert(items.has(row.id), row.id);
  // Revisit the inventory together with the version pins on release upgrades.
  for (const [key, expected] of Object.entries({
    items: 8247, recipes: 4967, npcs: 993, projectiles: 3250, shops: 28, drops: 9623
  })) assert.equal(game[key].length, expected, 'Unexpected supported-release count for ' + key);
};
