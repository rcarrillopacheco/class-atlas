const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { read, readJson } = require('./catalog.cjs');
const game = require('../data/game/registry.json');
const ids = ['WoodenSword', 'IronBroadsword'];
const inputs = ['tModLoader.dll', 'AtlasExport.tmod', 'CalamityMod.tmod', 'CalamityModMusic.tmod',
  'Worlds/AtlasLab.wld', 'Worlds/AtlasLab.twld'];
const protocol = 'contact-v1';
const fingerprint = createHash('sha256')
  .update(JSON.stringify([protocol, game.mods, game.targetVersions, game.items.filter(i => ids.includes(i.id))]))
  .update(read('tools/AtlasExport/ContactBenchmark.cs').replace(/\r\n/g, '\n'))
  .update(read('tools/AtlasExport/BenchmarkWorld.cs').replace(/\r\n/g, '\n')).digest('hex');

function checkTrial(id, trial, index) {
  assert(Number.isInteger(trial.trial) && trial.trial >= 1 && trial.trial <= 5 && trial.trial === index);
  assert(ids.includes(id) && trial.id === id, 'Unsupported contact case');
  assert.equal(trial.protocol, protocol);
  assert.equal(trial.terraria.replace(/^v/, ''), game.targetVersions.terraria);
  assert.deepEqual(trial.mods, game.mods);
  assert.equal(trial.target, 'BlueSlime');
  assert.equal(trial.distance, 24);
  assert.equal(trial.warmupTicks, 300);
  assert.equal(trial.ticks, 1800);
  assert(!trial.error && !trial.failure);
  for (const field of ['damage', 'hits', 'warmupHits', 'lastTick']) {
    assert(Number.isSafeInteger(trial[field]) && trial[field] > 0, 'Invalid ' + field);
  }
  assert(trial.lastTick >= 2099 && trial.hits <= trial.ticks && trial.damage >= trial.hits);
  return trial.damage * 60 / trial.ticks;
}

function summarize(id, trials) {
  assert.equal(trials.length, 5, 'Five trials required');
  const rates = trials.map((t, i) => checkTrial(id, t, i + 1));
  const mean = trials.reduce((sum, trial) => sum + trial.damage, 0) * 60 / (trials.length * trials[0].ticks);
  const min = Math.min(...rates), max = Math.max(...rates);
  const review = [];
  if (max - min > mean * 0.25) review.push('Wide DPS range');
  if (trials.some(t => Math.abs(t.hits - 90) > 5 || Math.abs(t.warmupHits - 15) > 1)) review.push('Check contact timing');
  return { protocol, mean, min, max, review };
}

function published(records = readJson('data/benchmarks/contact.json')) {
  const output = {};
  for (const [id, record] of Object.entries(records)) {
    assert.equal(record.fingerprint, fingerprint, 'Stale benchmark for ' + id);
    for (const key of inputs) assert(/^[0-9a-f]{64}$/.test(record.hashes?.[key]), 'Missing input hash for ' + key);
    assert(typeof record.reviewed === 'string' && record.reviewed.trim(), 'Review required');
    const { review, ...summary } = summarize(id, record.trials);
    assert.deepEqual(review, [], 'Review benchmark for ' + id);
    output[id] = summary;
  }
  return output;
}

const reasons = {
  pilot: 'The contact pilot has no reviewed five-trial series for this release.',
  summon: 'A summon test needs controlled targeting and a verified number of active summons.',
  whip: 'Whip reach and tag damage need a separate test.',
  ammo: 'The contact test does not measure ammunition or projectile hits.',
  channel: 'This attack needs a timed hold and release test.',
  rogue: 'The test must separate ordinary attacks from stealth strikes.',
  magic: 'A magic test needs controlled mana and hit attribution.',
  projectile: 'Projectile hits need separate attribution and a fixed test distance.',
  contact: 'This item has no reviewed attack distance or hit timing yet.'
};
const items = new Map(game.items.map(item => [item.id, item]));
function coverage(weapons, results = published()) {
  const gaps = {};
  const seen = new Set();
  for (const { gameId, kind } of weapons) {
    if (seen.has(gameId)) continue;
    seen.add(gameId);
    if (results[gameId]) continue;
    const item = items.get(gameId);
    const reason = ids.includes(gameId) ? 'pilot' :
      ['Minion', 'Sentry'].includes(kind) ? 'summon' :
      kind === 'Whip' ? 'whip' : item.usesAmmo ? 'ammo' : item.channel ? 'channel' :
      item.damageClass === 'CalamityMod/RogueDamageClass' ? 'rogue' :
      item.mana ? 'magic' : item.projectile ? 'projectile' : 'contact';
    (gaps[reason] ??= []).push(gameId);
  }
  const measured = Object.keys(results);
  for (const id of measured) assert(seen.has(id), 'Orphaned benchmark ' + id);
  return { measured, reasons, gaps };
}

module.exports = { ids, inputs, fingerprint, checkTrial, summarize, published, coverage };
