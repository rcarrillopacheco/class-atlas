const test = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('../scripts/progression.cjs');
const { analyze } = require('../scripts/analyze-progression.cjs');

test('cycles require an independent source and every dependency must be available', () => {
  const routes = [
    { id: 'a', needs: ['b'] }, { id: 'b', needs: ['a'] },
    { id: 'tool', needs: ['b', 'station'] },
    { id: 'station', needs: [], stage: 'late' },
    { id: 'conditional', needs: ['a'], blocked: ['unknown event'] }
  ];
  const stages = ['early', 'late'];
  assert.deepEqual([...resolve(stages, routes).keys()], ['station']);
  routes.push({ id: 'a', needs: [], stage: 'late' }, { id: 'a', needs: [], stage: 'early' });
  const found = resolve(stages, routes);
  assert.equal(found.get('b').stage, 'early');
  assert.equal(found.get('tool').stage, 'late');
  assert(!found.has('conditional'));
  assert.throws(() => resolve(stages, [{ id: 'bad', needs: [], stage: 'unknown' }]));
});

test('ordered guide traces recipe groups, ore gates and boss drops independently of catalog stages', () => {
  const { found, explain, targets } = analyze();
  const dagger = explain('CalamityMod/GildedDagger');
  assert.equal(dagger.candidate, 'Pre-boss');
  for (const id of ['GoldBar', 'GoldOre', 'tile:Anvils', 'Furnace', 'Torch', 'npc:BlueSlime']) {
    assert(dagger.path.some(step => step.id === id), id);
  }
  assert(explain('Aglet').path.some(step => step.id === 'group:AnyCopperBar'));
  for (const id of ['DemonBow', 'TendonBow']) {
    const bow = explain(id);
    assert.equal(bow.candidate, 'Pre-boss');
    assert(bow.path.some(step => step.id === 'GoldPickaxe' || step.id === 'PlatinumPickaxe'));
  }
  assert.equal(found.get('MythrilAnvil').stage, 'First mechanical boss');
  assert.equal(found.get('TitaniumOre').stage, 'Second mechanical boss');
  const rogue = explain('CalamityMod/ScourgeoftheSeas');
  assert.equal(rogue.current, 'First mechanical boss');
  assert.equal(rogue.candidate, 'Aquatic Scourge');
  assert.equal(rogue.status, 'differs');
  const shop = explain('CalamityMod/ArcticBearPaw');
  assert.equal(shop.candidate, null);
  assert(shop.alternatives.some(r => r.blocked.includes('Conditions.DownedMechBossAll')));
  const [set] = [...targets].find(([, row]) => row.name === 'Gold armor');
  const gold = explain(set);
  assert.equal(gold.candidate, 'Pre-boss');
  for (const id of ['GoldGreaves', 'GoldChainmail', 'GoldHelmet']) assert(gold.path.some(step => step.id === id));
});
