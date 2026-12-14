const assert = require('node:assert/strict');
const { readJson, registry } = require('./catalog.cjs');
const { loadEquipment } = require('./build/equipment.cjs');
const { loadLoadout } = require('./build/loadout.cjs');

function estimateReport() {
  const phases = readJson('data/phases.json');
  const classes = loadEquipment(phases, registry);
  const { weapons } = loadLoadout(phases, classes);
  const overrides = readJson('data/stats-overrides.json').weapons;
  const counts = () => ({ total: 0, reviewed: 0, basic: 0, perHit: 0 });
  const totals = counts(), byClass = {}, byId = {};
  const trials = { tested:0, available:0, bySize:{16:0,32:0,64:0}, unavailable:[] };
  const unknownTiming = [], unsupportedContributions = [], missingReasons = [];
  const orphanedOverrides = Object.keys(overrides).filter(name => !Object.hasOwn(weapons, name));
  for (const [id, group] of Object.entries(classes)) {
    const milestones = {};
    byClass[id] = { totals: counts(), milestones };
    const seen = new Set();
    for (const { name, gameId, stage } of group.weapons) {
      if (seen.has(gameId)) continue;
      seen.add(gameId);
      const stats = weapons[name];
      const { classification, timing, channel, extraDamage, projectilePattern, channelTiming } = stats;
      assert(['basic', 'reviewed', 'perHit'].includes(classification), 'Missing classification for ' + name);
      const buckets = [byClass[id].totals, milestones[stage] ??= counts()];
      if (!Object.hasOwn(byId, gameId)) {
        buckets.push(totals);
        const reason = channelTiming || projectilePattern || stats.timingSource || (timing === 'autonomous'
          ? 'Independent attack interval unknown' : classification === 'basic'
            ? 'Assumes one direct hit per use' : stats.contact ? 'One direct hit per animation' : 'Reviewed timing and projectile counts');
        const excluded = extraDamage || (classification === 'basic' ? 'Extra hits and lingering damage' : undefined);
        byId[gameId] = { name, classification, timing, channel, reason, excluded };
        if (stats.trial) {
          trials.tested++;
          const sizes = Object.keys(trials.bySize).filter(size => Array.isArray(stats.trial.trials[size]));
          for (const size of sizes) trials.bySize[size]++;
          if (sizes.length) trials.available++;
          else trials.unavailable.push(gameId);
          byId[gameId].labSizes = sizes.map(Number);
        }
        if (timing === 'unknown' || timing === 'autonomous') unknownTiming.push(gameId);
        if (excluded || (projectilePattern && timing !== 'simulation')) unsupportedContributions.push(gameId);
        if (!reason.trim()) missingReasons.push(gameId);
      }
      for (const bucket of buckets) {
        bucket.total++;
        bucket[classification]++;
      }
    }
  }
  return { totals, trials, byClass, unknownTiming, unsupportedContributions, missingReasons, orphanedOverrides, byId };
}

if (require.main === module) console.log(JSON.stringify(estimateReport(), null, 2));
module.exports = estimateReport;
