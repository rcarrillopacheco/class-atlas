const assert = require('node:assert/strict');
const { game } = require('./game-items.cjs');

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
  for (const { kind, source, results, rule } of game.drops) {
    for (const { id, stackMin, stackMax, dropRate, conditions = [] } of results) {
      if (dropRate <= 0 || conditions.some(c => c.endsWith('+NeverTrue'))) {
        omitted.push({ kind, source, id, rule, dropRate, conditions });
        continue;
      }
      add(id, { from: kind === 'npc' ? npc(source, kind) : item(source), kind,
        quantity: stackMin === stackMax ? String(stackMin) : stackMin + '–' + stackMax,
        conditions });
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
  for (const { id, shimmer } of game.items) {
    if (shimmer) add(shimmer, { kind: 'shimmer', from: item(id) });
  }
  return { sources, omitted };
}

module.exports = { acquisitionIndex };
if (require.main === module) {
  const labels = {};
  const index = acquisitionIndex(labels, id => id);
  console.log(JSON.stringify({ targetVersions: game.targetVersions, labels, ...index }, null, 2));
}
