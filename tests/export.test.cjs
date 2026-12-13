const test = require('node:test');
const assert = require('node:assert/strict');
const game = require('../data/game/registry.json');
const validate = require('../scripts/validate-export.cjs');

test('supported registry references and baseline coverage', () => {
  validate(game);
  assert.equal(game.items.length, 8247);
  assert.equal(game.recipes.length, 4967);
  assert.equal(game.projectiles.length, 3250);
  assert.equal(game.npcs.length, 993);
  const links = require('../data/equipment/accessories.json').entries;
  assert.equal(new Set(Object.values(links)).size, 202);
  assert.equal(links['Fairy Boots'], 'FairyBoots');
});

test('immediate accessory samples distinguish hook coverage from absent effects', () => {
  const samples = new Map(game.accessorySamples.map(row => [row.id, row]));
  assert.equal(samples.size, 691);
  assert.equal(samples.get('WarriorEmblem').effects['damage.melee'], 15);
  assert.equal(samples.get('Aglet').effects.moveSpeed, 5);
  assert.equal(samples.get('CalamityMod/FrozenCube').functionalHook, false);
  for (const patch of [{ functionalHook: false }, { effects: { defense: NaN } }]) {
    assert.throws(() => validate({ ...game, accessorySamples: game.accessorySamples.map(row =>
      row.id === 'Aglet' ? { ...row, ...patch } : row) }));
  }
  assert.throws(() => validate({ ...game, accessorySamples: game.accessorySamples.slice(1) }));
});

test('reject mismatched versions, missing domains and stale references', () => {
  for (const patch of [
    { items: game.items.map(item => item.exhume ? { ...item, exhume: 'missing' } : item) },
    { items: game.items.map(({ exhume, ...item }) => item) },
    { items: game.items.map(item => item.id === 'CalamityMod/FeatherCrown' ? { ...item, conflicts: ['missing'] } : item) },
    { schema: 1 }, { mods: {} }, { drops: [] }, { shops: [] },
    { npcs: [...game.npcs, game.npcs[0]] },
    { items: [{ id: 'test', usesAmmo: 'missing' }] },
    { shops: [{ id: 'shop', entries: [{ id: 'missing' }] }] }
  ]) assert.throws(() => validate({ ...game, ...patch }), assert.AssertionError);
});

test('weapon prefix samples preserve distinct identities, rejection and zero-weight cases', () => {
  const prefixes = new Map(game.weaponPrefixes.map(row => [row.id, row]));
  assert.equal(prefixes.get('CalamityMod/Horrible').weight, 0);
  assert.equal(prefixes.get('CalamityMod/Serrated').effects.speed, 0.9);
  assert(!prefixes.get('CalamityMod/Glorious').eligible.includes('CalamityMod/WulfrumKnife'));
  assert.equal(prefixes.get('Legendary2').vanilla, 84);
  assert.equal(prefixes.get('Legendary').vanilla, 81);
  const [first, ...rest] = game.weaponPrefixes;
  for (const patch of [{ weight: 0 }, { effects: { speed: NaN } }, { eligible: ['unknown'] }]) {
    assert.throws(() => validate({ ...game, weaponPrefixes: [{ ...first, ...patch }, ...rest] }));
  }
});

test('accessory identities and sampled prefix effects match the supported release', () => {
  const prefixes = new Map(game.accessoryPrefixes.map(row => [row.id, row]));
  assert.deepEqual(prefixes.get('Warding').effects, { defense: 4 });
  assert.deepEqual(prefixes.get('Armored').effects, { defense: 2, damageReduction: 1.5 });
  assert.deepEqual(prefixes.get('Arcane').effects, { 'damage.magic': 2, manaMax: 20, manaCost: 2 });
  assert.deepEqual(prefixes.get('CalamityMod/Silent').effects, { stealthGeneration: 8 });
  assert(!prefixes.has('ModLoader/UnloadedPrefix'));
  const links = require('../data/equipment/accessories.json').entries;
  const excluded = require('../data/equipment/accessory-exclusions.json').entries;
  for (const { name } of require('../data/loadout/accessories.json').accessories) {
    assert.notEqual(Boolean(links[name]), Boolean(excluded[name]), name);
  }
  for (const prefix of prefixes.values()) {
    assert(!prefix.eligible.includes('CritterShampoo'));
    assert(prefix.eligible.includes(links['Warrior Emblem']));
  }
});
