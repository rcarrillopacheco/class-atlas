const assert = require('node:assert/strict');
const autonomous = new Set(['Minion', 'Sentry', 'Special']);
const { game, items } = require('./game-items.cjs');
const projectiles = new Map(game.projectiles.map(p => [p.id, p]));
const specialYoyos = new Set([
  'Terrarian', 'HiveFive', 'RiptideYoyo', 'SmokingCometYoyo', 'AortaYoyo', 'AirSpinnerYoyo',
  'GodsGambitYoyo', 'YinYoyo', 'ShimmersparkYoyo', 'OblivionYoyo', 'QuagmireYoyo', 'FaultLineYoyo',
  'PandemicYoyo', 'MicrowaveYoyo', 'BurningRevelationYoyo', 'LaceratorYoyo', 'ObliteratorYoyo',
  'OracleYoyo', 'OzzathothYoyo'
]);

function simulationProfile(id, kind, stats) {
  const item = items.get(id), p = projectiles.get(item.projectile);
  const { type, speed, attack, radius } = stats.simulation;
  const check = condition => assert(condition, 'Review simulation for ' + id);
  check(stats.channel && stats.projectilePattern && stats.reviewedFields?.includes('simulation') &&
    stats.timingSource?.trim() && !stats.channelTiming && !stats.hitLimit && !stats.contact &&
    stats.velocity > 0 && p?.usesLocalNPCImmunity && !p.usesIDStaticNPCImmunity &&
    p.penetrate === -1);
  // SulphurousGrabberYoyo sets both values in AI, after the registry snapshot.
  if (id === 'CalamityMod/SulphurousGrabber') {
    check(type === 'yoyo' && attack === 'SulphurousGrabberYoyo' && p.id === 'CalamityMod/' + attack &&
      kind === 'Yoyo' && stats.noSpeed && speed === 32 && radius === 9 &&
      p.extraUpdates === 0 && p.localNPCHitCooldown === -2);
    return { type, speed, attack, radius, cooldown:24, updates:2 };
  }
  const cooldown = p.localNPCHitCooldown;
  check(cooldown > 0);
  if (type === 'yoyo') {
    check(kind === 'Yoyo' && stats.noSpeed && Number.isFinite(speed) && speed > 0);
    if (attack || id.includes('/') || id === 'Terrarian' || id === 'HiveFive') {
      check(specialYoyos.has(attack) && attack === p.id.split('/').at(-1) &&
        (radius === undefined || Number.isInteger(radius) && radius > 0));
      return { type, speed, attack, radius:radius ?? 8, cooldown, updates:1 + p.extraUpdates };
    }
    check(radius === undefined);
    return { type, speed, cooldown, updates: 1 + p.extraUpdates };
  }
  const star = projectiles.get('CalamityMod/SnowflakeIceStar');
  check(type === 'snowstorm' && id === 'CalamityMod/SnowstormStaff' && p.id === 'CalamityMod/Snowflake' &&
    item.autoReuse && stats.useTime === stats.useAnimation && !stats.reuseDelay &&
    !p.extraUpdates && p.timeLeft === 280 && star?.penetrate === 1 && !star.extraUpdates &&
    star.timeLeft === 300 && !star.usesIDStaticNPCImmunity && !star.usesLocalNPCImmunity);
  return { type, cooldown, lifetime: p.timeLeft, starLifetime: star.timeLeft };
}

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
    if (stats.simulation !== undefined) {
      assert(!independent && !fixed, 'Conflicting simulation for ' + name);
      stats.simulation = simulationProfile(gameId, kind, stats);
      stats.timing = 'simulation';
      stats.classification = 'reviewed';
      continue;
    } else if (independent) {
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
