const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, walk } = require('./support/atlas.cjs');
const game = require('../data/game/registry.json');
const items = new Map(game.items.map(item => [item.id, item]));

test('built prefix pools and ammunition match every displayed registry identity', () => {
  const { loadout, classes } = openAtlas();
  const ammo = new Map(game.ammoSelections.map(row => [row.id, row]));
  const prefixes = game.weaponPrefixes.filter(row => row.weight);
  assert.equal(prefixes.length, 81);
  assert.equal(loadout.modifiers.length, prefixes.length);
  const pools = new Map(prefixes.map(row => [row.id, new Set(row.eligible)]));
  const weapons = new Map(Object.values(classes).flatMap(c => c.weapons).map(w => [w.gameId, w.name]));
  assert.equal(weapons.size, Object.keys(loadout.weapons).length);
  for (const [id, name] of weapons) {
    const stats = loadout.weapons[name], item = items.get(id);
    const rogue = item.damageClass === 'CalamityMod/RogueDamageClass';
    const expected = loadout.modifiers.filter(m => (m.group === 'rogue') === rogue && pools.get(m.gameId).has(id));
    assert.deepEqual(loadout.prefixPools[stats.prefixPool], expected.map(m => m.id), id);
    assert.equal(stats.usesAmmo, item.usesAmmo, id);
    if (!stats.usesAmmo) continue;
    const choices = ammo.get(id).choices;
    const offered = Object.values(loadout.ammunition).filter(a => a.ammo === stats.usesAmmo);
    assert.deepEqual(offered.map(a => a.id).sort(), choices.filter(c => c.compatible).map(c => c.id).sort(), id);
    for (const choice of choices) {
      const projectile = stats.ammoProjectiles?.[choice.id] ?? loadout.ammunition[choice.id].projectile;
      assert.equal(projectile, choice.projectile, id + ' / ' + choice.id);
    }
  }
  assert.equal(loadout.accessoryPrefixes.length, game.accessoryPrefixes.length);
  for (const prefix of loadout.accessoryPrefixes) {
    const row = game.accessoryPrefixes.find(p => p.id === prefix.id);
    assert.deepEqual(prefix.effects, row.effects);
    for (const item of loadout.accessories) {
      assert.equal(prefix.excludedIds.includes(item.gameId), !row.eligible.includes(item.gameId));
    }
  }
  for (const item of loadout.accessories) {
    const row = items.get(item.gameId);
    assert.equal(!!item.wings, row.wingSlot > 0);
    assert.deepEqual(item.conflicts ?? [], row.conflicts ?? []);
  }
});

test('wing restriction applies even when the current catalog has no wing entries', () => {
  const wings = game.items.filter(i => i.accessory && !i.vanity && i.wingSlot > 0).slice(0, 2);
  assert.equal(wings.length, 2);
  const { get, select } = openAtlas(({ loadout }) => {
    for (const wing of wings) {
      if (!loadout.accessories.some(a => a.gameId === wing.id)) {
        loadout.accessories.push({ name: wing.name, gameId: wing.id, wings: true, phase: 'Hardmode',
          origin: 'Terraria', effects: {}, notes: [] });
      }
    }
  });
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-stage', '');
  get('accessory-relevant').checked = false;
  get('accessory-relevant').dispatchEvent(new Event('change'));
  const slot = n => walk(get('accessory-list')).find(node => node.id === 'accessory-slot-' + n);
  const offered = (n, wing) => walk(slot(n)).some(node => node.value === wing.name);
  assert(offered(2, wings[1]));
  slot(1).value = wings[0].name;
  slot(1).dispatchEvent(new Event('change'));
  assert.equal(slot(1).value, wings[0].name);
  assert(!offered(2, wings[1]));
  assert(offered(1, wings[1]));
});
