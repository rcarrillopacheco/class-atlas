const assert = require('node:assert/strict');
const { readJson } = require('../catalog.cjs');

const game = readJson('data/game/registry.json');
const items = new Map(game.items.map(item => [item.id, item]));
const origin = id => id.startsWith('CalamityMod/') ? 'Calamity' : 'Terraria';
const damageTypes = {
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
    crit: 4 + item.crit
  };
  if (item.useLimitPerAnimation != null) stats.useLimitPerAnimation = item.useLimitPerAnimation;
  if (item.usesAmmo) {
    stats.usesAmmo = item.usesAmmo;
    if (item.launcherMatches) stats.launcherMatches = item.launcherMatches;
    if (item.projectile === 'SandBallGun') stats.sandgun = true;
  }
  if (item.mana) stats.mana = item.mana;
  if (item.shootSpeed) stats.velocity = item.shootSpeed;
  return stats;
}

module.exports = { game, items, origin, gameWeaponStats };
