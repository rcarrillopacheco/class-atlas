const round = (value, digits = 2) => String(Math.round(value * 10 ** digits) / 10 ** digits);
const signed = (value, unit = '') => (value > 0 ? '+' : value < 0 ? '−' : '') + round(Math.abs(value)) + unit;
function modifierSummary(modifier, fields = ['damage', 'speed', 'crit', 'mana', 'knockback', 'velocity', 'size', 'stealth']) {
  const labels = { damage: 'damage', speed: 'speed', crit: 'crit', mana: 'mana cost', knockback: 'knockback', velocity: 'velocity', size: 'size', stealth: 'stealth strike damage' };
  return fields.filter(field => modifier[field] !== undefined).map(field => {
    const change = field === 'crit' ? modifier.crit : Math.round((field === 'speed' ? 1 - modifier.speed : modifier[field] - 1) * 1000) / 10;
    return change ? signed(change, '%') + ' ' + labels[field] : '';
  }).filter(Boolean).join(', ');
}
const effectNames = { arrowSave: 'Chance to save arrows', woodenArrowBonus: 'Wooden arrow damage', defense: 'Defense', manaMax: 'Maximum mana', manaCost: 'Mana cost', minions: 'Minion slots', sentries: 'Sentry slots',
  stealth: 'Maximum stealth', ammoSave: 'Chance to save ammo', whipRange: 'Whip range', moveSpeed: 'Movement speed', lifeMax: 'Maximum life', lifePer100: 'Life per full 100 base HP', lifeMultiplier: 'Maximum life multiplier', wingTime: 'Flight time',
  friendlyMinions: 'Friendly pigeons', partialLifeRegen: 'Partial life regeneration', luck: 'Luck', stealthGeneration: 'Stealth generation',
  lifeRegen: 'Life regeneration', damageReduction: 'Damage reduction', armorPenetration: 'Armor penetration', aggro: 'Aggro',
  'speed.all': 'Attack speed', 'speed.melee': 'Melee speed', 'speed.whip': 'Whip speed', 'velocity.all': 'Projectile velocity', 'velocity.rogue': 'Rogue velocity' };
const effectOrder = ['defense', 'damage', 'crit', 'speed', 'manaMax', 'manaCost', 'minions', 'sentries', 'stealth', 'ammoSave', 'arrowSave', 'woodenArrowBonus', 'velocity', 'whipRange',
  'moveSpeed', 'lifeMax', 'lifePer100', 'lifeMultiplier', 'wingTime', 'lifeRegen', 'damageReduction', 'armorPenetration', 'aggro', 'friendlyMinions', 'partialLifeRegen', 'luck', 'stealthGeneration'];
const scopeOrder = ['all', 'melee', 'trueMelee', 'ranged', 'arrow', 'magic', 'summon', 'rogue', 'whip'];
function effectLabel(key) {
  const [stat, scope] = key.split('.');
  if (key === 'damage.trueMelee') return 'True melee damage';
  if (stat === 'damage') return scope === 'all' ? 'Damage' : capitalize(scope) + ' damage';
  if (stat === 'crit') return (scope === 'all' ? 'Critical' : capitalize(scope) + ' critical') + ' strike chance';
  return effectNames[key] || key;
}
function effectValue(key, value) {
  if (key === 'wingTime') return signed(value / 60, ' s');
  if (key === 'lifeMultiplier') return '×' + round(value);
  if (key === 'defense') return round(value);
  if (key === 'manaCost') return signed(-value, '%');
  return signed(value, /^(?:damage|crit|speed|velocity)\.|^(?:moveSpeed|damageReduction|ammoSave|arrowSave|whipRange|stealthGeneration)$/.test(key) ? '%' : key === 'lifeRegen' ? ' HP/s' : '');
}
const effectRank = key => {
  const [stat, scope = 'all'] = key.split('.');
  return effectOrder.indexOf(stat) * 10 + scopeOrder.indexOf(scope);
};
// AverageDamageClass.GetModifierInheritance in Calamity 2.2.4.
const averageClasses = ['melee','ranged','magic','summon','rogue'];
function classBonus(key, type, effects, allClasses = false) {
  if (!allClasses && type !== 'average') return effects[key + '.' + type] || 0;
  return averageClasses.reduce((total, name) => total + (effects[key + '.' + name] || 0), 0) / (allClasses ? 1 : 5);
}
// Effects that change the shown weapon's numbers.
function affectsWeapon(key, result) {
  const [stat, scope] = key.split('.');
  if (key === 'damage.arrow') return !!result.stats.arrow;
  if (key === 'woodenArrowBonus') return !!result.ignited;
  if (key === 'damage.trueMelee') return !!result.stats.trueMelee;
  if (stat === 'speed' && result.stats.noSpeed && result.stats.simulation?.type !== 'yoyo') return false;
  if ((result.type === 'average' || result.stats.allClasses) && averageClasses.includes(scope)) return ['damage','crit','speed'].includes(stat);
  if (stat === 'damage' || stat === 'crit') return (scope === 'all' || scope === result.type) && (stat === 'damage' || result.canCrit);
  if (stat === 'speed') return scope === 'all' || (scope === 'melee' && (result.type === 'melee' || result.whip)) || (scope === 'whip' && result.whip);
  if (stat === 'velocity') return result.velocity !== null && (scope === 'all' || scope === result.type);
  return key === 'manaCost' && result.mana !== null;
}

function accessorySummary(item) {
  const keys = Object.keys(item.effects).sort((a, b) => effectRank(a) - effectRank(b));
  if (!keys.length) return item.notes[0] || '';
  const parts = keys.slice(0, 3).map(key => effectValue(key, item.effects[key]) + ' ' + effectLabel(key).toLowerCase());
  return parts.join(', ') + (keys.length > 3 ? ', and more' : '');
}

// CalamityPlayer.Limits applies this once to the player's combined positive endurance.
function effectiveReduction(percent) {
  return percent > 0 ? 100 * percent / (100 + percent) : percent;
}

if (typeof module !== 'undefined') module.exports = { effectiveReduction };

function createStatCalculator(loadout, selectedAmmo = () => '', targetSize = () => 32, useTrials = () => false) {
  const simulate = createAttackSimulation();

  // Terraria applies modifiers in single precision and rounds with .NET Math.Round, which rounds halves to even.
  function roundEven(value) {
    const floor = Math.floor(value), rest = value - floor;
    return rest > 0.5 || (rest === 0.5 && floor % 2) ? floor + 1 : floor;
  }
  const scaled = (base, multiplier) => roundEven(Math.fround(base * Math.fround(multiplier)));
  const modifiersFor = stats => loadout.modifiers.filter(modifier => loadout.prefixPools[stats.prefixPool].includes(modifier.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  function totals(sources) {
    const sum = {};
    for (const effects of sources) for (const [key, value] of Object.entries(effects)) {
      if (key === 'lifeMultiplier') sum[key] = (sum[key] ?? 1) * value;
      else if (key === 'ammoSave') sum[key] = 100 - (100 - (sum[key] ?? 0)) * (1 - value / 100);
      else sum[key] = (sum[key] || 0) + value;
    }
    return sum;
  }
  // Final stats for a weapon with an optional modifier and the summed equipment effects.
  function finalStats(weapon, modifier, effects, ammoId = selectedAmmo()) {
    const stats = loadout.weapons[weapon.name], type = stats.damageType, bonus = key => effects[key] || 0, mod = modifier || {};
    const whip = weapon.kind === 'Whip';
    const itemDamage = mod.damage ? scaled(stats.damage, mod.damage) : stats.damage;
    const arrowBonus = stats.arrow ? bonus('damage.arrow') : 0;
    const damageBonus = arrowBonus + bonus('damage.all') + classBonus('damage', type, effects, stats.allClasses) + (stats.trueMelee ? bonus('damage.trueMelee') : 0);
    const choice = loadout.ammunition[ammoId];
    const ammo = stats.usesAmmo && choice?.ammo === stats.usesAmmo ? choice : null;
    // Player.PickAmmo adds the separately scaled ammo after weapon damage has been rounded.
    const ammoBonus = arrowBonus + bonus('damage.all') + (ammo?.ranged ? bonus('damage.ranged') : 0);
    const sand = stats.sandgun && ammo?.sandAmmo;
    const selected = stats.ammoProjectiles?.[ammo?.id] || ammo?.projectile;
    const ignited = selected === 'WoodenArrowFriendly' && bonus('woodenArrowBonus') > 0;
    const converted = ignited ? 'FireArrow' : stats.ammoProjectiles?.[ammo?.id];
    const quiver = stats.arrow && bonus('arrowSave') ? 1.1 : 1;
    const ammoDamage = ammo ? Math.floor(ammo.damage * (1 + ammoBonus / 100) + 5e-6) + (sand?.damage || 0) + (ignited ? bonus('woodenArrowBonus') : 0) : 0;
    const weaponDamage = Math.floor(itemDamage * (1 + damageBonus / 100) + 1e-6);
    const damage = weaponDamage + ammoDamage;
    // Summon damage, whips included, cannot critically strike. The registry-derived total includes the player’s base 4%.
    const canCrit = type !== 'summon', baseCrit = stats.crit ?? 4;
    const critBonus = bonus('crit.all') + classBonus('crit', type, effects, stats.allClasses);
    const crit = canCrit ? baseCrit + (mod.crit || 0) + critBonus : null;
    const itemUseTime = mod.speed ? scaled(stats.useTime, mod.speed) : stats.useTime;
    const speedBonus = stats.noSpeed ? 0 : bonus('speed.all') + (type === 'average' || stats.allClasses ? classBonus('speed', type, effects, stats.allClasses) :
      type === 'melee' || whip ? bonus('speed.melee') : 0) + (whip ? bonus('speed.whip') : 0);
    const speed = (1 + speedBonus / 100) * (stats.primaryUseSpeed ?? 1);
    const useTime = Math.max(1, Math.floor(itemUseTime / speed + 1e-6));
    const itemMana = stats.mana ? (mod.mana ? scaled(stats.mana, mod.mana) : stats.mana) : 0;
    const manaCost = bonus('manaCost'), mana = itemMana ? Math.floor(itemMana * Math.max(0, 1 - manaCost / 100) + 1e-6) : null;
    const velocityBonus = bonus('velocity.all') + (type === 'rogue' ? bonus('velocity.rogue') : 0);
    // Player.ItemCheck_Shoot scales these yoyos' launch speed even though their item timer ignores speed.
    const yoyo = stats.simulation?.type === 'yoyo';
    const meleeSpeed = yoyo ? 1 + (bonus('speed.all') + bonus('speed.melee')) / 100 : 1;
    const velocity = stats.velocity === undefined ? null : (stats.velocity * (mod.velocity || 1) * (1 + velocityBonus / 100) + (ammo?.shootSpeed || 0)) * (ammo ? quiver : meleeSpeed);
    const itemAnimation = stats.useAnimation ?? stats.useTime;
    const animation = mod.speed ? scaled(itemAnimation, mod.speed) : itemAnimation;
    // tModLoader scales the animation in proportion to the rounded use time.
    const animationFrames = Math.max(1, Math.floor(useTime * animation / itemUseTime));
    // A direct attack can connect once even if the animation spans multiple item timers.
    const uses = stats.contact ? 1 : Math.min(stats.useLimitPerAnimation ?? Infinity, Math.ceil(animationFrames / useTime));
    const held = stats.timing === 'holdout';
    const cycleUses = held ? 1 : uses;
    const cycleFrames = !held ? animationFrames + Math.floor((stats.reuseDelay || 0) / speed + 1e-6)
      : stats.holdoutInterval === 'animation' ? animation
      : stats.holdoutInterval === 'useTime' ? useTime
      : stats.holdoutInterval ?? (itemUseTime + stats.holdoutCooldownExtraFrames);
    const usesPerSecond = stats.timing === 'unknown' || yoyo ? null : 60 * cycleUses / cycleFrames;
    const critMultiplier = 1 + Math.min(crit || 0, 100) / 100;
    const common = { stats, ammo, converted, ignited, quiverSave: stats.arrow && bonus('arrowSave'), ammoDamage, weaponDamage, type, whip, itemDamage, damageBonus, damage, canCrit, baseCrit, critBonus, crit, itemUseTime, speedBonus, useTime,
      knockback: stats.knockback * (mod.knockback || 1) * (ammo ? quiver : 1) + (ammo?.knockBack || 0), itemMana, manaCost, mana, velocityBonus, velocity, usesPerSecond,
      cycleUses, cycleFrames, critMultiplier };
    if (stats.simulation) {
      const sample = simulate(stats.simulation, targetSize(), velocity, cycleFrames, meleeSpeed);
      const hitsPerSecond = simulatedHitCount(sample) * 60 / sample.ticks;
      const meanHit = simulatedMeanHit(sample, damage, critMultiplier);
      return { ...common, sample, hitsPerSecond, meanHit, estimate: meanHit * hitsPerSecond };
    }
    // Keep the observed cadence fixed. Only extrapolate damage and expected crits
    // when the selected ammunition matches the isolated trial.
    if (stats.trial && useTrials()) {
      const size = targetSize(), rows = stats.trial.trials[size];
      if (Array.isArray(rows) && (!stats.usesAmmo || stats.trial.ammo === ammo?.id) && !ignited) {
        const hits = rows.reduce((n,row) => n + row[0],0);
        const total = rows.reduce((n,row) => n + row[1],0);
        const hitsPerSecond = hits / (stats.trial.seconds * rows.length);
        const meanHit = total / hits * damage / (stats.damage + (ammo?.damage || 0)) * critMultiplier;
        return { ...common, trialSize:size, hitsPerSecond, meanHit, estimate:meanHit * hitsPerSecond };
      }
    }
    // Reviewed weapons list what each use releases. Every projectile is assumed to hit, at its share of the
    // shown damage, up to the hits per second one target can take. Other weapons count one hit per use.
    const shots = stats.projectiles || [{ count: 1 }];
    const hitsPerUse = shots.reduce((sum, shot) => sum + shot.count / (shot.every || 1), 0);
    const damagePerUse = shots.reduce((sum, shot) => {
      const share = shot.damage ?? 1;
      // Some attacks truncate each projectile's damage before applying critical hits.
      const weight = shot.floorDamage && damage ? Math.floor(damage * share) / damage : share;
      return sum + shot.count / (shot.every || 1) * weight;
    }, 0);
    const hitsPerSecond = stats.classification === 'perHit' ? null : Math.min(usesPerSecond * hitsPerUse, stats.hitLimit ?? Infinity);
    const meanHit = damage * (damagePerUse / hitsPerUse) * critMultiplier;
    const estimate = hitsPerSecond === null ? null : meanHit * hitsPerSecond;
    return { ...common, hitsPerUse, hitsPerSecond, meanHit, damagePerUse,
      limited: hitsPerSecond !== null && hitsPerSecond < usesPerSecond * hitsPerUse, estimate };
  }

  return { modifiersFor, totals, finalStats };
}
