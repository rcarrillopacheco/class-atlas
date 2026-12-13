const assert = require('node:assert/strict');
const { readJson } = require('../catalog.cjs');

const game = readJson('data/game/registry.json');
const items = new Map(game.items.map(item => [item.id, item]));
const ammoSelections = new Map(game.ammoSelections.map(row => [row.id, row]));
// Player.IsAmmoFreeThisShot checks independent of armor, ammo buffs and special seeds.
const ammoSavings = new Map([
  ['Minishark', 1 / 3], ['CandyCornRifle', 1 / 3], ['Megashark', 0.5], ['ChainGun', 0.5],
  ['Gatligator', 0.5], ['Celeb2', 0.5], ['SDMG', 2 / 3], ['VortexBeater', 2 / 3], ['Phantasm', 2 / 3]
]);
const origin = id => id.startsWith('CalamityMod/') ? 'Calamity' : 'Terraria';
const damageTypes = {
  'CalamityMod/AllClassDamageClass': 'melee',
  'CalamityMod/AverageDamageClass': 'average',
  'Terraria/MeleeDamageClass': 'melee',
  'Terraria/MeleeNoSpeedDamageClass': 'melee',
  'CalamityMod/TrueMeleeDamageClass': 'melee',
  'CalamityMod/TrueMeleeNoSpeedDamageClass': 'melee',
  'CalamityMod/MeleeRangedHybridDamageClass': 'melee',
  'Terraria/RangedDamageClass': 'ranged',
  'Terraria/MagicDamageClass': 'magic',
  'Terraria/SummonDamageClass': 'summon',
  'Terraria/SummonMeleeSpeedDamageClass': 'summon',
  'CalamityMod/RogueDamageClass': 'rogue'
};

function gameWeaponStats(id) {
  const item = items.get(id);
  assert(item && damageTypes[item.damageClass], 'Unknown game weapon or damage class for ' + id);
  const stats = {
    damage: item.damage, damageType: damageTypes[item.damageClass], knockback: item.knockBack,
    useTime: item.useTime, useAnimation: item.useAnimation, reuseDelay: item.reuseDelay,
    channel: item.channel, crit: 4 + item.crit
  };
  if (['CalamityMod/TrueMeleeDamageClass', 'CalamityMod/TrueMeleeNoSpeedDamageClass'].includes(item.damageClass)) stats.trueMelee = true;
  if (['Terraria/MeleeNoSpeedDamageClass', 'CalamityMod/TrueMeleeNoSpeedDamageClass'].includes(item.damageClass)) stats.noSpeed = true;
  if (item.useLimitPerAnimation != null) stats.useLimitPerAnimation = item.useLimitPerAnimation;
  if (item.usesAmmo) {
    stats.usesAmmo = item.usesAmmo;
    const row = ammoSelections.get(id);
    assert(row?.choices.length && row.choices.every(choice => choice.compatible), 'Review ammo selection for ' + id);
    const changed = row.choices.filter(choice => choice.projectile !== items.get(choice.id).projectile);
    if (changed.length) stats.ammoProjectiles = Object.fromEntries(changed.map(choice => [choice.id, choice.projectile]));
    if (row.consumeAmmoOnFirstShotOnly) stats.ammoTiming = 'first';
    if (row.consumeAmmoOnLastShotOnly) stats.ammoTiming = 'last';
    if (ammoSavings.has(id)) stats.ammoSavings = ammoSavings.get(id);
    if (row.arrow) stats.arrow = true;
    if (item.projectile === 'SandBallGun') stats.sandgun = true;
  }
  if (item.damageClass === 'CalamityMod/AllClassDamageClass') stats.allClasses = true;
  if (item.mana) stats.mana = item.mana;
  if (item.shootSpeed) stats.velocity = item.shootSpeed;
  return stats;
}

module.exports = { game, items, origin, gameWeaponStats };
