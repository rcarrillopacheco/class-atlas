const assert = require('node:assert/strict');
const autonomous = new Set(['Minion', 'Sentry', 'Special']);

function classifyWeapons(classes, weapons) {
  const names = new Map(), ids = new Map();
  for (const { gameId, name, kind } of Object.values(classes).flatMap(group => group.weapons)) {
    const stats = weapons[name];
    assert(gameId && typeof stats?.channel === 'boolean', 'Missing registry timing for ' + name);
    const independent = autonomous.has(kind);
    if (names.has(gameId) || ids.has(name)) {
      assert(names.get(gameId) === name && ids.get(name) === gameId &&
        independent === (stats.timing === 'autonomous'), 'Conflicting weapon identity or timing for ' + name);
      continue;
    }
    names.set(gameId, name);
    ids.set(name, gameId);
    const interval = stats.holdoutInterval;
    if (interval !== undefined) {
      assert(stats.channel && stats.holdoutCooldownExtraFrames === undefined && stats.timingSource?.trim() &&
        (['animation', 'useTime'].includes(interval) || (Number.isInteger(interval) && interval > 0)),
        'Invalid holdout interval for ' + name);
    }
    const fixed = stats.holdoutCooldownExtraFrames !== undefined || interval !== undefined;
    const reviewed = stats.projectiles && (!stats.channel || stats.reviewedFields?.includes('useTime'));
    assert(!fixed || (reviewed && !stats.channelTiming && !independent), 'Unsupported cooldown for ' + name);
    if (independent) {
      stats.timing = 'autonomous';
    } else if (stats.channelTiming || (stats.channel && !fixed)) {
      stats.timing = 'unknown';
      if (!stats.projectilePattern) {
        stats.channelTiming ||= 'Item use time alone does not establish how often this held attack hits. Compare damage per hit.';
      }
    } else {
      stats.timing = fixed ? 'holdout' : 'cycle';
    }
    stats.classification = independent || stats.timing === 'unknown' || stats.projectilePattern
      ? 'perHit' : (reviewed || stats.contact) ? 'reviewed' : 'basic';
  }
}

module.exports = { classifyWeapons };
