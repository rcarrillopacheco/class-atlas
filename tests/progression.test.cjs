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
  assert.equal(shop.conditionalStage, 'All three mechanical bosses');
  assert(shop.assumptions.includes('Archmage moved in'));
  const [set] = [...targets].find(([, row]) => row.name === 'Gold armor');
  const gold = explain(set);
  assert.equal(gold.candidate, 'Pre-boss');
  for (const id of ['GoldGreaves', 'GoldChainmail', 'AncientGoldHelmet', 'npc:Skeleton']) assert(gold.path.some(step => step.id === id));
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
      assert.equal(row.candidate ?? row.fallbackStage ?? row.conditionalStage, stage, difficulty + ' ' + gameId);
      if (row.status === 'conditional') {
        assert.equal(found.get(gameId)?.stage, row.fallbackStage);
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

test('each weapon has a supported route, an independent encounter or an explicit profile restriction', () => {
  for (const difficulty of ['Classic','Expert','Master']) {
    const { targets, explain } = analyze(difficulty);
    const restricted = [], independent = [];
    for (const [id, target] of targets) {
      if (!target.classes?.length) continue;
      const row = explain(id);
      if (row.status === 'restricted' || row.status === 'encounter') {
        assert(row.limitation && row.alternatives.length, id);
        (row.status === 'restricted' ? restricted : independent).push(id);
        continue;
      }
      assert(['matches', 'conditional'].includes(row.status), difficulty + ' ' + id);
      assert(row.path.length && row.path[0].id === id);
      assert([row.candidate, row.conditionalStage, row.fallbackStage].includes(row.current), difficulty + ' ' + id);
      if (row.status === 'conditional') assert(row.assumptions.length, id);
      if (row.fallbackStage) assert.equal(row.fallbackPath[0].stage, row.fallbackStage);
    }
    assert.deepEqual(independent, ['CalamityMod/HalibutCannon']);
    assert.deepEqual(restricted.sort(), difficulty === 'Classic' ?
      ['Arkhalis','CalamityMod/GaelsGreatsword','RedsYoyo','ValkyrieYoyo','WaffleIron'] : ['WaffleIron']);
  }
});

test('early discoveries and ordinary fallback routes keep separate evidence', () => {
  const { explain } = analyze();
  for (const [id, early, access, later] of [
    ['SpaceGun','Pre-boss','Deep Gold Chest near the Underworld','Eater of Worlds or Brain of Cthulhu'],
    ['CalamityMod/HellwingStaff','Pre-boss','Ashen Chest loot in the Brimstone Crag','Eater of Worlds or Brain of Cthulhu'],
    ['Starfury','Pre-boss','Skyware Chest loot','Hive Mind or Perforators'],
    ['MeteorStaff','Wall of Flesh','Underground Hallow enemies','Queen Slime']
  ]) {
    const row = explain(id);
    assert.equal(row.conditionalStage, early, id);
    assert.equal(row.fallbackStage, later, id);
    assert(row.assumptions.includes(access), id);
    assert(row.fallbackPath.every(step => !step.assumptions));
  }
  const blade = explain('CalamityMod/TrueBiomeBlade');
  assert.equal(blade.candidate, 'All three mechanical bosses');
  for (const id of ['SoulofFright','SoulofMight','SoulofSight']) assert(blade.path.some(s => s.id === id));
  assert.equal(explain('CalamityMod/SanctifiedSpark').candidate, 'Moon Lord');
  assert.equal(explain('CalamityMod/Swordsplosion').candidate, 'Moon Lord');
  assert.equal(explain('CalamityMod/StormSurge').candidate, 'Desert Scourge');
});

test('armor milestones have a matching route or an explicit world restriction', () => {
  for (const difficulty of ['Classic','Expert','Master']) {
    const { targets, describe, explain } = analyze(difficulty);
    const sets = [...targets.keys()].filter(id => id.startsWith('set:')).map(describe);
    assert.equal(sets.length, 120);
    for (const row of sets) {
      if (row.id === 'set:MoonLordLegs') {
        assert.equal(row.status, 'restricted');
        assert.match(row.limitation, /Drunk world/);
      } else {
        assert([row.candidate, row.conditionalStage, row.fallbackStage].includes(row.current), row.name);
      }
    }
    const pieces = [...targets.keys()].map(describe).filter(row => row.pieceOf);
    assert.equal(pieces.length, 378);
    assert.deepEqual(pieces.filter(row => !row.candidate && !row.conditionalStage).map(row => row.id), ['MoonLordLegs']);
    assert(explain('SpookyWood').assumptions.includes('Pumpkin Moon'));
    assert(explain('GreenCap').assumptions.includes('Guide named Andrew defeated'));
  }
});
