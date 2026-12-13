const test = require('node:test');
const assert = require('node:assert/strict');
const { mods } = require('../data/game/registry.json');
const { inputs, fingerprint, checkTrial, summarize, published, coverage } = require('../scripts/benchmark-results.cjs');
const { openAtlas, find } = require('./support/atlas.cjs');

// Synthetic trials are test-only. Never write these values to the catalog.
const id = 'WoodenSword';
const trials = [600, 630, 660, 690, 720].map((damage, index) => ({
  trial: index + 1,
  id, protocol: 'contact-v1', terraria: 'v1.4.4.9', mods, target: 'BlueSlime',
  ticks: 1800, warmupTicks: 300, distance: 24, hits: 90, warmupHits: 15, lastTick: 2200, damage
}));
const hashes = Object.fromEntries(inputs.map(name => [name, 'a'.repeat(64)]));
const reviewed = { [id]: { fingerprint, hashes, trials, reviewed: 'synthetic test' } };
test('every loaded weapon has one benchmark or a documented reason for its absence', () => {
  const { classes, loadout } = openAtlas();
  const weapons = Object.values(classes).flatMap(c => c.weapons);
  const report = coverage(weapons);
  const ids = [...report.measured, ...Object.values(report.gaps).flat()];
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, Object.keys(loadout.weapons).length);
  for (const { gameId, name } of weapons) {
    const gap = loadout.weapons[name].benchmarkGap;
    if (gap) {
      assert(report.gaps[gap].includes(gameId));
      assert(loadout.benchmarkReasons[gap]);
    } else {
      assert(loadout.benchmarks[gameId]);
      assert(!('trials' in loadout.benchmarks[gameId]));
    }
  }
});
test('contact measurements require five clean, current and reviewed trials', () => {
  assert.deepEqual(summarize(id, trials), { protocol: 'contact-v1', mean: 22, min: 20, max: 24, review: [] });
  assert.throws(() => summarize(id, trials.slice(1)));
  assert.throws(() => summarize(id, [trials[1], ...trials.slice(1)]));
  assert.deepEqual(summarize(id, trials.map(t => ({ ...t, warmupHits: 3 }))).review, ['Check contact timing']);
  for (const change of [{ mods: {} }, { ticks: 1799 }, { hits: 0 }, { damage: NaN }, { error: 'Unattributed' },
    { id: 'IronBroadsword' }, { warmupTicks: 0 }, { distance: 0 }]) {
    assert.throws(() => checkTrial(id, { ...trials[0], ...change }, 1));
  }
  for (const invalid of [{ fingerprint: 'old' }, { reviewed: '' }, { hashes: {} },
    { trials: [...trials.slice(0, 4), { ...trials[4], damage: 5000 }] }]) {
    assert.throws(() => published({ [id]: { ...reviewed[id], ...invalid } }));
  }
});

test('benchmark is fixed when armor changes and absent for an untested item', () => {
  const { get, select } = openAtlas(catalog => { catalog.loadout.benchmarks = published(reviewed); });
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'melee');
  select('loadout-weapon', 'Wooden Sword');
  select('loadout-armor', '');
  const value = name => find(get('loadout-result'), node => node.className === name)[0].children[1].textContent;
  const estimate = value('estimate');
  assert.equal(value('benchmark'), '22 DPS');
  select('loadout-armor', 'Molten armor');
  assert.notEqual(value('estimate'), estimate);
  assert.equal(value('benchmark'), '22 DPS');
  select('loadout-weapon', 'Iron Broadsword');
  assert.equal(value('benchmark'), 'Unavailable');
});
