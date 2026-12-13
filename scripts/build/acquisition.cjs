const assert = require('node:assert/strict');
const { readJson } = require('../catalog.cjs');
const { game, items } = require('./game-items.cjs');

// Reviewed Terraria 1.4.4.9 and Calamity 2.2.4 stock. Keep the shop's
// own condition separate from the requirements for a vendor to move in.
const earlyBoss = ['Eye of Cthulhu', 'Eater of Worlds or Brain of Cthulhu', 'Skeletron'];
const stock = [
  ['GoblinTinkerer', ['TinkerersWorkshop', 'SpikyBall'], 'Goblin Tinkerer rescued'],
  ['Demolitionist', ['Grenade'], 'Demolitionist moved in'],
  ['Merchant', ['Sickle'], 'Merchant moved in'],
  ['Dryad', ['PumpkinSeed'], 'Dryad moved in', { any: earlyBoss }],
  ['Dryad', ['HallowedSeeds'], 'Dryad moved in', { any: earlyBoss, stage: 'Wall of Flesh' }, 'Conditions.InHardmode'],
  ['Cyborg', ['Nanites'], 'Cyborg moved in', { stage: 'Plantera' }, 'Conditions.InHardmode'],
  ['CalamityMod/SeaKing', ['SandDollar', 'SnapClam'], 'Giant Clam defeated', { stage: 'Desert Scourge' }],
  ['CalamityMod/Bandit', ['Cinquedea', 'Glaive'], 'Bandit moved in', { stage: 'Skeletron' }],
  ['CalamityMod/Bandit', ['DeepWounder'], 'Bandit moved in', { stage: 'Skeletron', any: ['Calamitas Clone'] }, 'Mods.CalamityMod.Condition.Drops.DownedCal'],
  ['CalamityMod/Bandit', ['CelestialReaper'], 'Bandit moved in', { stage: 'Skeletron', any: ['Moon Lord'] }, 'Conditions.DownedMoonLord'],
  ['CalamityMod/Archmage', ['IceStar'], 'Archmage moved in', { stage: 'Cryogen' }],
  ['CalamityMod/Archmage', ['FrostyFlare'], 'Archmage moved in', { stage: 'Cryogen', any: ['All three mechanical bosses'] }, 'Conditions.DownedMechBossAll']
];

const simple = 'Terraria.GameContent.ItemDropRules.SimpleItemDropRuleCondition';
const lambda = 'CalamityMod.DropHelper+LambdaDropRuleCondition';
const rulePrefix = 'Terraria.GameContent.ItemDropRules.Conditions+';

// ModifyNPCLoot: match the exact source, reward and predicate. Keep difficulty
// checks on the drop, even when its progression test is known.
const bossDrops = [
  ['PrismBack', ['PrismShard'], 'CalamityMod/DesertScourgeHead'],
  ['ReaperShark', ['Valediction', 'ReaperTooth', 'DeepSeaDumbbell'], 'CalamityMod/Polterghast'],
  ['LuminousCorvina', ['Lumenyl', 'DepthCells'], 'CalamityMod/Leviathan'],
  ['InfernalCongealment', ['Bloodstone'], 'CalamityMod/Providence'],
  ['HeatSpirit', ['EssenceofHavoc'], 'WallofFlesh'],
  ['Clam', ['MolluskHusk'], 'WallofFlesh', lambda],
  ['GiantClam', ['MolluskHusk'], 'WallofFlesh'],
  ['Aries', ['StellarKnife'], 'CalamityMod/AstrumAureus', lambda]
];

// CalamityGlobalNPC.ModifyNPCLoot gates event materials on PostCal or PostDoG.
// Catastrophe checks that Cataclysm is absent. ShadySalesman checks Hardmode.
const encounters = [
  ['Vampire', 'SolarVeil', 'Solar Eclipse', 'Calamitas Clone'],
  ['Vampire', 'DarksunFragment', 'Solar Eclipse', 'The Devourer of Gods'],
  ['Pumpking', 'NightmareFuel', 'Pumpkin Moon', 'The Devourer of Gods'],
  ['IceQueen', 'EndothermicEnergy', 'Frost Moon', 'The Devourer of Gods'],
  ['Clown', 'BloodOrb', 'Blood Moon', 'Wall of Flesh', null],
  ['CalamityMod/ShadySalesman', 'ElephantKiller', 'Shady Salesman visits', 'Wall of Flesh'],
  ['CalamityMod/Catastrophe', 'CrushsawCrasher', 'Catastrophic Construct defeated last', 'Calamitas Clone', lambda]
];

function reviewedDrop(source, id, conditions) {
  for (const [enemy, rewards, boss, predicate = simple] of bossDrops) {
    if (source !== 'CalamityMod/' + enemy || !rewards.some(key => id === 'CalamityMod/' + key)) continue;
    assert.equal(conditions[0], predicate);
    return { requiresBoss: 'npc:' + boss, conditions: conditions.slice(1) };
  }
  for (const [enemy, reward, access, stage, predicate = simple] of encounters) {
    if (source !== enemy || id !== 'CalamityMod/' + reward) continue;
    assert.deepEqual(conditions, predicate ? [predicate] : []);
    return { access, stage, conditions: [] };
  }
  // One Fire Imp branch applies before the evil boss, the other afterwards.
  if (source === 'FireImp' && id === 'CalamityMod/AshenStalactite') {
    assert.deepEqual(conditions, [lambda]);
    return { conditions: [] };
  }
  if (['Retinazer', 'Spazmatism'].includes(source) && ['SoulofSight', 'TwinsBossBag'].includes(id)) {
    assert.equal(conditions[0], rulePrefix + 'MissingTwin');
    return { conditions: conditions.slice(1), victory: true };
  }
}

// Conditions are reported by rule type or localization key. Neither captures
// arbitrary runtime predicates. Keep separate branches and avoid summing rates.
function acquisitionIndex(labels, item) {
  const sources = {}, npcs = new Map(game.npcs.map(n => [n.id, n.name]));
  const omitted = [];
  function add(id, row) {
    (sources[item(id)] ??= []).push(row);
  }
  function npc(id, kind) {
    assert(npcs.has(id), 'Unknown vendor or enemy ' + id);
    const key = kind + ':' + id;
    labels[key] = npcs.get(id) + (kind === 'npc' ? ' · drops' : ' · shop');
    return key;
  }
  labels['global:all'] = 'Conditional enemy drops';
  for (const { kind, source, results, rule } of game.drops) {
    for (const { id, stackMin, stackMax, dropRate, conditions = [] } of results) {
      if (dropRate <= 0 || conditions.some(c => c.endsWith('+NeverTrue'))) {
        omitted.push({ kind, source, id, rule, dropRate, conditions });
        continue;
      }
      const from = kind === 'global' ? 'global:all' : kind === 'npc' ? npc(source, kind) : item(source);
      const quantity = stackMin === stackMax ? String(stackMin) : stackMin + '–' + stackMax;
      const reviewed = kind === 'npc' && reviewedDrop(source, id, conditions);
      if (reviewed) {
        if (source === 'FireImp' && sources[id]?.some(row => row.from === from)) continue;
        add(id, { from, kind, quantity, ...reviewed });
        continue;
      }
      // Conditions.SoulOfLight and SoulOfNight require eligible underground kills.
      if (kind === 'global' && ['SoulofLight', 'SoulofNight'].includes(id)) {
        const light = id === 'SoulofLight';
        assert.deepEqual(conditions, [rulePrefix + (light ? 'SoulOfLight' : 'SoulOfNight')]);
        add(id, { from, kind, quantity, stage: 'Wall of Flesh', conditions: [],
          access: light ? 'Underground Hallow enemies' : 'Underground Corruption or Crimson enemies' });
        continue;
      }
      // Terraria 1.4.4.9 Projectile.FishingCheck_RollEnemySpawns, IDs 586 and 587.
      const bloodFishing = !conditions.length && kind === 'npc' && ['ZombieMerman', 'EyeballFlyingFish'].includes(source);
      // The Exo encounter and DraedonBag check which mech was defeated last.
      const last = id === 'CalamityMod/RefractionRotor' ? 'Thanatos defeated last' :
        id === 'CalamityMod/TheAtomSplitter' ? 'Artemis and Apollo defeated last' : null;
      if (last && ['CalamityMod/Apollo', 'CalamityMod/AresBody', 'CalamityMod/ThanatosHead', 'CalamityMod/DraedonBag'].includes(source)) {
        const mode = 'Terraria.GameContent.ItemDropRules.Conditions+NotExpert';
        assert.deepEqual(conditions, kind === 'item' ? [lambda] : [lambda, mode, lambda]);
        add(id, { from, kind, access: last, stage: 'Exo Mechs', quantity: String(stackMin),
          conditions: kind === 'item' ? [] : [mode] });
        continue;
      }
      // Leviathan.DefineAnahitaLeviathanLoot checks LastAnLStanding. AstrumDeusHead
      // checks !ShouldNotDropThings. The guide encounter means the full fight is over.
      const victory = kind === 'npc' && (
        (['CalamityMod/Apollo', 'CalamityMod/AresBody', 'CalamityMod/ThanatosHead'].includes(source) &&
          id === 'CalamityMod/ExoPrism') ||
        (['CalamityMod/Anahita', 'CalamityMod/Leviathan'].includes(source) &&
          ['CalamityMod/Whitewater', 'CalamityMod/LeviathanTeeth', 'CalamityMod/LeviathanBag'].includes(id)) ||
        (source === 'CalamityMod/AstrumDeusHead' &&
          ['CalamityMod/RegulusRiot', 'CalamityMod/AstrumDeusBag'].includes(id)));
      if (victory) assert.deepEqual(conditions, ['CalamityMod.DropHelper+LambdaDropRuleCondition',
        'Terraria.GameContent.ItemDropRules.Conditions+' + (id.endsWith('Bag') ? 'IsExpert' : 'NotExpert')]);
      add(id, { from, kind,
        ...(bloodFishing ? { access: 'Fishing in water during a Blood Moon' } : {}),
        quantity,
        ...(victory ? { conditions: conditions.slice(1), victory: true } : { conditions }) });
    }
  }
  // Player.OpenBossBag rolls developer rewards separately from the registered contents.
  // A bag flag alone does not demonstrate that a player can obtain the bag.
  for (const bag of game.items) {
    if (!bag.developerBag || !sources[bag.id]?.some(row => row.kind === 'npc')) continue;
    const expert = 'Terraria.GameContent.ItemDropRules.Conditions+IsExpert';
    const conditions = sources[bag.id].every(row => row.conditions?.includes(expert)) ? [expert] : [];
    for (const id of ['RedsYoyo', 'ValkyrieYoyo', 'Arkhalis']) {
      add(id, { kind: 'developer', from: item(bag.id), conditions,
        reference: 'Terraria/Player.cs · OpenBossBag and TryGettingDevArmor' });
    }
  }
  for (const shop of game.shops) {
    const vendor = shop.id.replace(/^Terraria\//, '').split('/').slice(0, -1).join('/');
    const from = npc(vendor, 'shop');
    for (const entry of shop.entries) {
      const reviewed = stock.find(([seller, ids]) => vendor === seller &&
        ids.some(id => entry.id === (vendor.includes('/') ? 'CalamityMod/' : '') + id));
      if (reviewed) {
        const [, , access, requirements, condition] = reviewed;
        assert.deepEqual(entry.conditions, condition ? [condition] : []);
        add(entry.id, { kind: 'shop', from, access, ...requirements });
        continue;
      }
      add(entry.id, { kind: 'shop', from, conditions: entry.conditions,
        specialCurrency: entry.shopSpecialCurrency !== -1 });
    }
  }
  for (const { from, to, kind } of require('./transformations.cjs').transformations()) {
    add(to, { kind, from: item(from) });
  }
  const stages = new Set(Object.values(readJson('data/phases.json')).flat());
  for (const { kind, id, label, reference, items: rewards } of readJson('data/progression/sources.json')) {
    const from = kind + ':' + id;
    assert(['travel', 'quest', 'fish', 'chest', 'growth'].includes(kind) && label && reference && !labels[from], from);
    assert(['fish', 'chest', 'growth'].includes(kind) || npcs.has(id), id);
    labels[from] = label;
    for (const [result, requirements] of Object.entries(rewards)) {
      assert(items.has(result), result);
      const { stage, any, quest, key, evil, useStage } = requirements;
      assert(!evil || ['Corruption', 'Crimson'].includes(evil), result);
      assert(!useStage || stages.has(useStage), result);
      if (requirements.seed) {
        assert(kind === 'growth' && items.has(requirements.seed), result);
        item(requirements.seed);
      }
      if (key) {
        assert(kind === 'chest' && items.has(key), result);
        item(key);
      }
      assert(!stage || stages.has(stage), result);
      assert(!any || (any.length && any.every(value => stages.has(value))), result);
      assert(kind === 'quest' ? Number.isInteger(quest) && quest > 0 : !quest, result);
      const access = quest ? quest + ' Angler quests completed' : label;
      add(result, { kind, from, reference, access, ...requirements });
    }
  }
  return { sources, omitted };
}

module.exports = { acquisitionIndex };
if (require.main === module) {
  const labels = {};
  const index = acquisitionIndex(labels, id => id);
  console.log(JSON.stringify({ targetVersions: game.targetVersions, labels, ...index }, null, 2));
}
