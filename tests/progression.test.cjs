const test = require('node:test');
const assert = require('node:assert/strict');
const { resolve } = require('../scripts/progression.cjs');
const { analyze } = require('../scripts/analyze-progression.cjs');

test('pre-boss Rogue crafts resolve from gathered materials and available stations', () => {
  const { explain } = analyze('Classic');
  for (const [name, needs] of [
    ['ThrowingBrick', ['RedBrick', 'ClayBlock', 'tile:Furnaces', 'tile:WorkBenches']],
    ['NastyCholla', ['Cactus', 'tile:WorkBenches']],
    ['WebBall', ['Cobweb']],
    ['Crystalline', ['CalamityMod/WulfrumKnife', 'Diamond', 'FallenStar']]
  ]) {
    const route = explain('CalamityMod/' + name);
    assert.equal(route.current, 'Pre-boss');
    assert.equal(route.status, 'matches');
    for (const id of needs) assert(route.path.some(step => step.id === id), id);
  }
});

test('Profaned Partisan uses Underworld drops before Providence', () => {
  const route = analyze('Classic').explain('CalamityMod/ProfanedPartisan');
  assert.equal(route.candidate, 'Moon Lord');
  for (const id of ['CalamityMod/SpearofPaleolith', 'npc:CalamityMod/ImpiousImmolator']) {
    assert(route.path.some(step => step.id === id));
  }
});

test('Rogue victory rewards use the completed encounter and difficulty-specific source', () => {
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    const { explain } = analyze(difficulty);
    for (const [id, stage, bag] of [
      ['Whitewater', 'Leviathan and Anahita', 'LeviathanBag'],
      ['RegulusRiot', 'Astrum Deus', 'AstrumDeusBag'],
      ['CraniumSmasher', 'Ravager', 'RavagerBag'],
      ['DimensionTearingDisk', 'The Devourer of Gods', 'DevourerofGodsBag']
    ]) {
      const route = explain('CalamityMod/' + id);
      assert.equal(route.candidate, stage);
      assert.equal(route.current, stage);
      assert.equal(route.path.some(step => step.id === 'CalamityMod/' + bag), difficulty !== 'Classic');
    }
  }
});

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
  assert.equal(rogue.current, 'Aquatic Scourge');
  assert.equal(rogue.candidate, 'Aquatic Scourge');
  assert.equal(rogue.status, 'matches');
  const shop = explain('CalamityMod/ArcticBearPaw');
  assert.equal(shop.candidate, null);
  assert(shop.alternatives.some(r => r.blocked.includes('Conditions.DownedMechBossAll')));
  const [set] = [...targets].find(([, row]) => row.name === 'Gold armor');
  const gold = explain(set);
  assert.equal(gold.candidate, 'Pre-boss');
  for (const id of ['GoldGreaves', 'GoldChainmail', 'GoldHelmet']) assert(gold.path.some(step => step.id === id));
});

test('Rogue boss drops and Jungle plague recipes follow the difficulty-specific route', () => {
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    const { explain } = analyze(difficulty);
    for (const [weapon, boss, bag, stage] of [
      ['ScourgeoftheSeas', 'AquaticScourgeHead', 'AquaticScourgeBag', 'Aquatic Scourge'],
      ['ToxicantTwister', 'OldDuke', 'OldDukeBag', 'Old Duke']
    ]) {
      const row = explain('CalamityMod/' + weapon);
      assert.equal(row.approximate, false);
      assert.equal(row.current, stage);
      assert.equal(row.candidate, stage);
      assert.deepEqual(row.path.slice(1).map(step => step.id), [
        ...(difficulty === 'Classic' ? [] : ['CalamityMod/' + bag]), 'npc:CalamityMod/' + boss
      ]);
    }
    const grenade = explain('CalamityMod/Plaguenade');
    assert.equal(grenade.candidate, 'Golem');
    assert.equal(grenade.status, 'matches');
    assert.deepEqual(grenade.path[0].inputs, [['Beenade', 100], ['CalamityMod/PlagueCellCanister', 15]]);
    assert(grenade.path.some(step => step.id === 'tile:MythrilAnvil'));
    assert(grenade.path.some(step => step.id === 'npc:CalamityMod/Melter'));
    assert(!grenade.path.some(step => step.id === 'npc:CalamityMod/PlaguebringerGoliath'));
    assert.equal(grenade.path.some(step => step.id === 'QueenBeeBossBag'), difficulty !== 'Classic');
  }
  assert.throws(() => analyze('Unknown'), /Expected Classic/);
});

test('every Rogue milestone has a guide path or a trace with explicit player requirements', () => {
  const weapons = require('../data/equipment/rogue/weapons.json').entries;
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    const { explain, found } = analyze(difficulty);
    for (const { gameId, stage, approximate } of weapons) {
      const row = explain(gameId);
      assert.equal(approximate, false, gameId);
      assert.equal(row.candidate ?? row.conditionalStage, stage, difficulty + ' ' + gameId);
      if (row.status === 'conditional') {
        assert(!found.has(gameId));
        assert(row.assumptions.length, gameId);
      } else assert.equal(row.status, 'matches', gameId);
    }
    const lemon = explain('CalamityMod/LemonNade');
    assert.equal(lemon.candidate, null);
    assert(lemon.assumptions.includes('Goblin Tinkerer rescued'));
    assert(lemon.assumptions.includes('Demolitionist moved in'));
    const system = explain('CalamityMod/SystemBane');
    assert.equal(system.conditionalStage, 'The Plaguebringer Goliath');
    assert(system.assumptions.some(gate => gate.includes('jungle')));
    assert(system.path.some(step => step.id === 'CalamityMod/InfectedArmorPlating'));
  }
});
