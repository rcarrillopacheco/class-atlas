const assert = require('node:assert/strict');
const { readOptionalJson, origins, damageTypes } = require('../catalog.cjs');
const { inlineSprite } = require('./sprites.cjs');
const { EFFECT_KEY } = require('../effects.cjs');
const { gameWeaponStats, game, items } = require('./game-items.cjs');

function loadLoadout(phases, classes) {
  const overrides = readOptionalJson('data/stats-overrides.json');
  const { sets = {}, modifiers = [] } = readOptionalJson('data/loadout/modifiers.json');
  const groups = new Set(['universal', 'common', 'melee', 'ranged', 'magic', 'rogue', 'terrarian']);
  for (const [key, list] of Object.entries(sets)) {
    assert(Array.isArray(list) && list.every(group => groups.has(group)), 'Unknown modifier group in set ' + key);
  }
  const ids = new Set();
  for (const modifier of modifiers) {
    const id = 'Modifier ' + modifier.name;
    assert(modifier.id && modifier.name && !ids.has(modifier.id), id + ' needs a unique id');
    ids.add(modifier.id);
    assert(groups.has(modifier.group), id + ' has an unknown group');
    for (const field of ['damage', 'speed', 'knockback', 'mana', 'velocity', 'size', 'stealth']) {
      assert(modifier[field] === undefined || modifier[field] > 0, id + ' needs a positive ' + field + ' multiplier');
    }
    assert(modifier.crit === undefined || Number.isFinite(modifier.crit), id + ' needs a numeric crit bonus');
  }

  const prefixPools = [], poolIndex = new Map(), eligible = new Map();
  for (const row of game.weaponPrefixes) {
    if (!row.weight) continue;
    const id = row.vanilla ? String(row.vanilla) : 'rogue-' + row.id.split('/')[1].toLowerCase();
    const modifier = modifiers.find(entry => entry.id === id);
    assert(modifier && !modifier.gameId, 'Review weapon prefix ' + row.id);
    const { name, group, id: catalogId, ...effects } = modifier;
    assert.equal(name, row.name, row.id);
    assert.deepEqual({ ...effects, ...overrides.weaponPrefixes?.[row.id]?.effects }, row.effects, 'Review ' + row.id);
    Object.assign(modifier, row.effects, { gameId: row.id });
    eligible.set(id, new Set(row.eligible));
  }
  assert.equal(eligible.size, modifiers.length, 'Incomplete weapon prefix export');
  const modifierSets = readOptionalJson('data/loadout/weapon-modifiers.json').weapons || {};
  const weaponStats = {};
  for (const { name, gameId } of Object.values(classes).flatMap(data => data.weapons)) {
    if (Object.hasOwn(weaponStats, name)) continue;
    const fix = overrides.weapons?.[name];
    assert(fix !== null && !Object.hasOwn(fix || {}, 'channel'), 'Review weapon override for ' + name);
    const stats = { ...gameWeaponStats(gameId), modifiers: modifierSets[gameId], ...fix, source: 'registry' };
    // ReforgeChange.ChoosePrefix uses the Rogue pool even when the engine accepts universal prefixes.
    const rogue = items.get(gameId).damageClass === 'CalamityMod/RogueDamageClass';
    const pool = modifiers.filter(m => (m.group === 'rogue') === rogue && eligible.get(m.id).has(gameId)).map(m => m.id);
    const key = pool.join(',');
    if (!poolIndex.has(key)) poolIndex.set(key, prefixPools.push(pool) - 1);
    stats.prefixPool = poolIndex.get(key);
    if (fix) stats.corrected = true;
    const id = 'Weapon stats for ' + name;
    assert(Number.isFinite(stats.damage) && stats.damage >= 0, id + ' need a damage value. Check its game ID and registry sample.');
    assert(Number.isFinite(stats.useTime) && stats.useTime > 0, id + ' need a use time');
    for (const field of ['useAnimation', 'useLimitPerAnimation', 'reuseDelay']) {
      assert(stats[field] === undefined || (Number.isInteger(stats[field]) && stats[field] >= (field === 'reuseDelay' ? 0 : 1)), id + ' have invalid ' + field);
    }
    if (stats.channelTiming !== undefined) {
      assert(typeof stats.channelTiming === 'string' && stats.channelTiming.trim(), id + ' need a channel timing description');
    }
    if (stats.holdoutCooldownExtraFrames !== undefined) {
      assert(!stats.channelTiming && Number.isInteger(stats.holdoutCooldownExtraFrames) && stats.holdoutCooldownExtraFrames >= 0,
        id + ' need a nonnegative holdout cooldown with a fixed firing interval');
    }
    // What one use releases, for the damage-per-second estimate: each entry is a projectile count, an optional
    // share of the shown damage, how often it comes (once every N uses), and the phrase the page shows.
    if (stats.contact !== undefined) {
      assert(['swing', 'thrust', 'whip'].includes(stats.contact) && !stats.channel && !stats.projectiles &&
        !stats.projectilePattern && !stats.channelTiming, id + ' need a single direct attack per animation');
    }
    if (stats.projectilePattern !== undefined) {
      assert(!stats.projectiles && typeof stats.projectilePattern === 'string' && stats.projectilePattern.trim(), id + ' need one description of their variable projectile pattern');
    }
    if (stats.projectiles !== undefined) {
      assert(Array.isArray(stats.projectiles) && stats.projectiles.length, id + ' need a list of projectiles per use');
      for (const shot of stats.projectiles) {
        assert(Number.isInteger(shot.count) && shot.count > 0, id + ' need a whole projectile count');
        assert(shot.damage === undefined || (Number.isFinite(shot.damage) && shot.damage > 0), id + ' need a positive damage share');
        assert(shot.floorDamage === undefined || (shot.floorDamage === true && shot.damage !== undefined), id + ' need a damage share to round down');
        assert(shot.every === undefined || (Number.isInteger(shot.every) && shot.every > 1), id + ' need a whole number of uses per extra shot');
        assert(typeof shot.label === 'string' && shot.label.trim(), id + ' need a label for each projectile');
      }
    }
    assert(stats.hitLimit === undefined || (Number.isFinite(stats.hitLimit) && stats.hitLimit > 0), id + ' need a positive hit limit');
    assert(stats.extraDamage === undefined || (typeof stats.extraDamage === 'string' && stats.extraDamage.trim()), id + ' need text for damage left out');
    assert(damageTypes.has(stats.damageType), id + ' need a damage class');
    assert(Object.hasOwn(sets, stats.modifiers), id + ' name an unknown modifier set');
    for (const field of ['knockback', 'crit', 'mana', 'velocity']) {
      assert(stats[field] === undefined || Number.isFinite(stats[field]), id + ' need a numeric ' + field);
    }
    weaponStats[name] = stats;
  }
  // A weapon can be reviewed more than once, for example its stats and later its projectiles.
  const hasReviewedValue = (name, field) => {
    const value = weaponStats[name]?.[field];
    if (field === 'projectiles') return Array.isArray(value);
    if (field === 'simulation') return !!value?.type;
    if (field === 'contact' || field === 'projectilePattern') return typeof value === 'string' && value.trim();
    return Number.isFinite(value);
  };
  for (const review of overrides.weaponReviews || []) {
    assert(review.sources.length && review.sources.every(url => /^https:\/\//.test(url)), 'Weapon reviews need source links');
    for (const name of review.items) {
      assert(weaponStats[name] && review.fields.every(field => hasReviewedValue(name, field)), 'Missing reviewed value for ' + name);
      const stats = weaponStats[name];
      stats.reviewSources = [...new Set([...(stats.reviewSources || []), ...review.sources])];
      stats.reviewedFields = [...new Set([...(stats.reviewedFields || []), ...review.fields])];
    }
  }
  for (const [name, stats] of Object.entries(weaponStats)) {
    if (stats.primaryUseSpeed !== undefined) {
      assert(Number.isFinite(stats.primaryUseSpeed) && stats.primaryUseSpeed > 0 &&
        stats.reviewedFields?.includes('primaryUseSpeed'), 'Review primary use speed for ' + name);
    }
    assert(!stats.hitLimit || stats.reviewedFields?.includes('hitLimit'), 'Missing hit limit review for ' + name);
    assert(!stats.contact || stats.reviewedFields?.includes('contact'), 'Missing direct attack review for ' + name);
    assert(!stats.projectiles || stats.reviewedFields?.includes('projectiles'), 'Weapon stats for ' + name + ' need a review for their projectiles');
    assert(!stats.projectilePattern || stats.reviewedFields?.includes('projectilePattern'), 'Weapon stats for ' + name + ' need a review for their projectile pattern');
  }

  require('./estimates.cjs').classifyWeapons(classes, weaponStats);

  const fetchedArmor = readOptionalJson('data/loadout/armor-stats.json').armor || {};
  const variantIds = readOptionalJson('data/equipment/armor-variants.json');
  const resolveArmor = require('./armor-effects.cjs').armorEffects(overrides, variantIds, readOptionalJson('data/game/equipment-effects.json'));
  const armorStats = {};
  const armorSets = new Map(Object.values(classes).flatMap(data => data.armor.map(item => [item.name, item])));
  for (const [name, set] of armorSets) {
    const fix = overrides.armor?.[name];
    if (fix === null) continue;
    const entry = fix ? { source: 'override', ...fix } : fetchedArmor[name];
    const id = 'Armor effects for ' + name;
    assert(entry && Array.isArray(entry.variants) && entry.variants.length, id + ' are missing. Run npm run fetch-stats or add them to stats-overrides.json.');
    for (const variant of entry.variants) {
      for (const [key, value] of Object.entries(variant.effects || {})) {
        assert(EFFECT_KEY.test(key) && Number.isFinite(value), id + ' have an unknown effect ' + key);
      }
      assert(!variant.notes || variant.notes.every(note => typeof note === 'string'), id + ' need text notes');
    }
    assert(entry.variants.length === 1 || entry.variants.every(variant => variant.name), id + ' need a name for each headpiece');
    const choices = variantIds[name];
    if (entry.variants.some(v => v.requires)) {
      for (const variant of entry.variants) {
        assert(variant.requires?.length && set.gameIds.every(key => variant.requires.includes(key)), id);
        const slots = variant.requires.map(key => items.get(key)?.armorSlot);
        assert(slots.every(Boolean) && new Set(slots).size === slots.length, id);
      }
    } else if (entry.variants.length > 1) {
      const ids = entry.variants.map(variant => choices?.[variant.name]);
      assert(new Set(ids).size === ids.length && set.slotChoices.some(slot =>
        slot.length === ids.length && ids.every(id => slot.includes(id))), 'Review armor variants for ' + name);
    }
    armorStats[name] = { source: entry.source, variants: entry.variants.map(variant => ({
      name: variant.name || '', effects: resolveArmor(name, variant), notes: variant.notes || [],
      pieceId: choices?.[variant.name], requires: variant.requires,
      reviewedSplit: !!overrides.armorClassSplits.entries[choices?.[variant.name]]
    })) };
  }
  // Accessories: data/loadout/accessories.json from scripts/fetch-accessories.cjs. An override replaces the named
  // fields, or adds a whole accessory when the fetch does not list it.
  const accessories = new Map((readOptionalJson('data/loadout/accessories.json').accessories || []).map(item => [item.name, item]));
  for (const [name, fix] of Object.entries(overrides.accessories || {})) {
    if (fix === null) accessories.delete(name);
    else accessories.set(name, { ...accessories.get(name), ...fix, name, corrected: true });
  }
  const phaseNames = Object.keys(phases);
  const accessoryIds = require('../catalog.cjs').readJson('data/equipment/accessories.json');
  const excluded = require('../catalog.cjs').readJson('data/equipment/accessory-exclusions.json');
  for (const [name, reason] of Object.entries(excluded)) {
    assert(reason && !accessoryIds[name], 'Conflicting accessory exclusion for ' + name);
    accessories.delete(name);
  }
  assert.equal(new Set(Object.values(accessoryIds)).size, Object.keys(accessoryIds).length, 'Duplicate accessory ID');
  for (const [name, gameId] of Object.entries(accessoryIds)) {
    assert(accessories.has(name) && items.get(gameId)?.accessory && !items.get(gameId).vanity, 'Invalid accessory ID for ' + name);
  }
  const { gearCatalog, applyProgression } = require('./gear.cjs');
  const milestones = readOptionalJson('data/progression/gear.json');
  const accessoryList = [...accessories.values()].map(item => {
    const id = 'Accessory ' + item.name;
    assert(origins.includes(item.origin), id + ' needs an origin');
    assert(phaseNames.includes(item.phase), id + ' needs a phase from phases.json');
    assert(/^https:\/\//.test(item.url || ''), id + ' needs an https wiki link');
    assert(item.effects && typeof item.effects === 'object', id + ' needs effects');
    for (const [key, value] of Object.entries(item.effects)) assert(EFFECT_KEY.test(key) && Number.isFinite(value), id + ' has an unknown effect ' + key);
    assert(!item.notes || (Array.isArray(item.notes) && item.notes.every(note => typeof note === 'string')), id + ' needs text notes');
    const out = { name: item.name, origin: item.origin, url: item.url, sprite: inlineSprite(item.sprite || '', id), phase: item.phase, effects: item.effects,
      notes: item.notes || [], source: item.corrected ? 'override' : item.source };
    assert(accessoryIds[item.name], 'Review missing accessory ID for ' + item.name);
    out.gameId = accessoryIds[item.name];
    applyProgression(out, phases, milestones);
    const sample = items.get(out.gameId);
    if (sample.conflicts) out.conflicts = sample.conflicts;
    if (sample.wingSlot > 0) out.wings = true;
    return out;
  }).sort((a, b) => phaseNames.indexOf(a.phase) - phaseNames.indexOf(b.phase) || a.name.localeCompare(b.name, 'en'));
  const gear = gearCatalog();
  accessoryList.push(...gear.accessories.sort((a,b) => a.name.localeCompare(b.name,'en')));
  assert.equal(new Set(accessoryList.map(item => item.name)).size, accessoryList.length, 'Ambiguous accessory');
  const accessoryPrefixes = game.accessoryPrefixes.map(({ id, name, effects, eligible }) => {
    const allowed = new Set(eligible);
    const excludedIds = accessoryList.filter(item => !allowed.has(item.gameId)).map(item => item.gameId);
    for (const [key, value] of Object.entries(effects)) {
      assert((EFFECT_KEY.test(key) || ['luck', 'stealthGeneration', 'friendlyMinions', 'partialLifeRegen'].includes(key)) &&
        Number.isFinite(value), 'Review prefix effect ' + id + '/' + key);
    }
    return { id, name, effects, excludedIds };
  }).sort((a, b) => a.name.localeCompare(b.name, 'en'));
  const ammunition = {};
  for (const { id, name, ammo, damage, damageClass, knockBack, shootSpeed, projectile, sandAmmo, consumable } of items.values()) {
    if (!ammo) continue;
    assert(items.has(ammo) && [damage, knockBack, shootSpeed].every(Number.isFinite), 'Invalid ammunition ' + id);
    assert(['Terraria/DefaultDamageClass', 'Terraria/RangedDamageClass'].includes(damageClass), 'Review ammo scaling for ' + id);
    ammunition[id] = { id, name, ammo, damage, ranged: damageClass === 'Terraria/RangedDamageClass', knockBack, shootSpeed, projectile, sandAmmo, consumable };
  }
  const categories = new Set(Object.values(ammunition).map(item => item.ammo));
  require('../attack-samples.cjs').attachTrials(classes, weaponStats, ammunition);
  for (const [name, stats] of Object.entries(weaponStats)) {
    assert(!stats.usesAmmo || categories.has(stats.usesAmmo), 'Missing ammunition for ' + name);
  }
  return { accessoryPrefixes, ammunition, supplies: gear.supplies, weapons: weaponStats,
    armor: armorStats, modifiers, prefixPools, sets, accessories: accessoryList };
}

module.exports = { loadLoadout };
