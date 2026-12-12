const assert = require('node:assert/strict');
const { readJson } = require('../catalog.cjs');
const { game, items } = require('./game-items.cjs');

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
      add(id, { from, kind,
        quantity: stackMin === stackMax ? String(stackMin) : stackMin + '–' + stackMax,
        conditions });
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
