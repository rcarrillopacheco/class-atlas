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

test('reject mismatched versions, missing domains and stale references', () => {
  for (const patch of [
    { items: game.items.map(item => item.exhume ? { ...item, exhume: 'missing' } : item) },
    { items: game.items.map(({ exhume, ...item }) => item) },
    { schema: 1 }, { mods: {} }, { drops: [] }, { shops: [] },
    { npcs: [...game.npcs, game.npcs[0]] },
    { items: [{ id: 'test', usesAmmo: 'missing' }] },
    { shops: [{ id: 'shop', entries: [{ id: 'missing' }] }] }
  ]) assert.throws(() => validate({ ...game, ...patch }), assert.AssertionError);
});
