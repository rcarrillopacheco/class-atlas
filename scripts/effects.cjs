// Turns one line of an armor (or, later, accessory) bonus into stat effects.
// Effect keys are flat so every equipment slot can add to the same totals:
//   defense, damage.<class>, crit.<class>, speed.<all|melee|whip>, manaMax, manaCost (percent cheaper),
//   minions, sentries, stealth, moveSpeed, lifeMax, lifeRegen (HP per second), damageReduction,
//   armorPenetration, ammoSave (percent chance), velocity.<all|rogue>, whipRange, aggro
// where <class> is all, melee, ranged, magic, summon or rogue. Lines that match nothing stay as notes.
const CLASS = '(?:melee|ranged|magic|summon|minion|rogue)';
const CLASSES = '(' + CLASS + '(?:(?:\\s*,\\s*and|\\s*,|\\s+and)\\s+' + CLASS + ')*)';
const NUMBER = '([+-]?\\d+(?:\\.\\d+)?)';
const classesIn = text => text ? text.split(/\s*,\s*and\s+|\s*,\s*|\s+and\s+/).map(name => name === 'minion' ? 'summon' : name) : ['all'];
const each = (prefix, list, value) => list.map(name => [prefix + '.' + name, value]);

const RULES = [
  // Summary style, as in "The full set grants": "+25% magic damage".
  [new RegExp('^' + NUMBER + ' defense$'), m => [['defense', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (?:' + CLASSES + ' )?damage and critical strike chance$'), m => [...each('damage', classesIn(m[2]), +m[1]), ...each('crit', classesIn(m[2]), +m[1])]],
  [new RegExp('^' + NUMBER + '% (?:' + CLASSES + ' )?damage$'), m => each('damage', classesIn(m[2]), +m[1])],
  [new RegExp('^' + NUMBER + '% (?:' + CLASSES + ' )?critical strike chance$'), m => each('crit', classesIn(m[2]), +m[1])],
  [new RegExp('^' + NUMBER + '% movement speed$'), m => [['moveSpeed', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (melee|attack|whip) speed$'), m => [['speed.' + (m[2] === 'attack' ? 'all' : m[2]), +m[1]]]],
  [new RegExp('^' + NUMBER + ' max(?:imum)? mana$'), m => [['manaMax', +m[1]]]],
  [new RegExp('^' + NUMBER + '% mana (?:cost|usage) reduction$'), m => [['manaCost', +m[1]]]],
  [new RegExp('^' + NUMBER + '% mana (?:cost|usage)$'), m => [['manaCost', -m[1]]]],
  [new RegExp('^' + NUMBER + ' (?:max(?:imum)? )?(?:number of )?minions?(?: slots?)?$'), m => [['minions', +m[1]]]],
  [new RegExp('^' + NUMBER + ' (?:max(?:imum)? )?(?:number of )?sentr(?:y|ies)(?: slots?)?$'), m => [['sentries', +m[1]]]],
  [new RegExp('^' + NUMBER + ' (?:max(?:imum)? |rogue )?stealth$'), m => [['stealth', +m[1]]]],
  [new RegExp('^\u00d7' + NUMBER + ' whip speed$'), m => [['speed.whip', Math.round((m[1] - 1) * 1000) / 10]]],
  [new RegExp('^' + NUMBER + ' max(?:imum)? (?:life|health)$'), m => [['lifeMax', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (?:increased )?damage reduction$'), m => [['damageReduction', +m[1]]]],
  [new RegExp('^' + NUMBER + ' armor penetration$'), m => [['armorPenetration', +m[1]]]],
  [new RegExp('^' + NUMBER + ' ?(?:hp/s(?:econd)? )?(?:life|health) regen(?:eration)?$'), m => [['lifeRegen', +m[1]]]],
  [new RegExp('^' + NUMBER + ' hp/s$'), m => [['lifeRegen', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (?:chance to (?:not consume|save) ammo(?:unition)?|ammo (?:conservation|cost reduction))$'), m => [['ammoSave', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (rogue )?(?:projectile )?velocity$'), m => [[m[2] ? 'velocity.rogue' : 'velocity.all', +m[1]]]],
  [new RegExp('^' + NUMBER + '% whip range$'), m => [['whipRange', +m[1]]]],
  [new RegExp('^' + NUMBER + ' aggro$'), m => [['aggro', +m[1]]]],
  // Tooltip style: "7% increased magic damage and critical strike chance".
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?damage and critical strike chance$'), m => [...each('damage', classesIn(m[2]), +m[1]), ...each('crit', classesIn(m[2]), +m[1])]],
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?damage$'), m => each('damage', classesIn(m[2]), +m[1])],
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?critical strike chance$'), m => each('crit', classesIn(m[2]), +m[1])],
  [new RegExp('^' + NUMBER + '% increased movement speed$'), m => [['moveSpeed', +m[1]]]],
  [new RegExp('^' + NUMBER + '% increased melee and movement speed$'), m => [['speed.melee', +m[1]], ['moveSpeed', +m[1]]]],
  [new RegExp('^increases (?:' + CLASSES + ' )?damage by ' + NUMBER + '%$'), m => each('damage', classesIn(m[1]), +m[2])],
  [new RegExp('^' + NUMBER + '% increased (melee|attack|whip) speed$'), m => [['speed.' + (m[2] === 'attack' ? 'all' : m[2]), +m[1]]]],
  [new RegExp('^increases maximum mana by ' + NUMBER + '$'), m => [['manaMax', +m[1]]]],
  [new RegExp('^' + NUMBER + '% reduced mana (?:cost|usage)$'), m => [['manaCost', +m[1]]]],
  [new RegExp('^increases (?:your )?(?:the )?max(?:imum)? number of minions by ' + NUMBER + '$'), m => [['minions', +m[1]]]],
  [new RegExp('^increases (?:your )?(?:the )?max(?:imum)? number of sentries by ' + NUMBER + '$'), m => [['sentries', +m[1]]]],
  [new RegExp('^increases maximum stealth by ' + NUMBER + '$'), m => [['stealth', +m[1]]]],
];

// "+17% melee damage (+10% melee; +7% for all damage types)": the class part and the general part
// are kept apart, since the general part also helps other classes.
const WITH_GENERAL = new RegExp('^' + NUMBER + '% (' + CLASS + ') (damage|critical strike chance) \\(' + NUMBER + '% ' + CLASS + '; ' + NUMBER + '% for all damage types\\)$');
function parseEffect(line) {
  const text = line.toLowerCase().replace(/\.$/, '').replace(/\s+/g, ' ').trim().replace(/ \(does not affect summon weapons\)$/, '');
  const split = WITH_GENERAL.exec(text);
  if (split) {
    const stat = split[3] === 'damage' ? 'damage' : 'crit', own = split[2] === 'minion' ? 'summon' : split[2];
    return [[stat + '.' + own, +split[4]], [stat + '.all', +split[5]]];
  }
  for (const [pattern, make] of RULES) {
    const match = pattern.exec(text);
    if (match) return make(match);
  }
  return null;
}
// Splits "a and b" tooltip lines such as "5% increased magic damage and 10% reduced mana usage".
function parseLine(line) {
  const whole = parseEffect(line);
  if (whole) return whole;
  const parts = line.split(/\s+and\s+(?=[+-]?\d)|;\s*/);
  if (parts.length > 1) {
    const parsed = parts.map(parseEffect);
    if (parsed.every(Boolean)) return parsed.flat();
  }
  return null;
}

// Every key parseLine can produce. The build checks fetched and hand-written effects against it.
const EFFECT_KEY = /^(?:defense|manaMax|manaCost|minions|sentries|stealth|moveSpeed|lifeMax|lifeRegen|damageReduction|armorPenetration|ammoSave|whipRange|aggro|(?:damage|crit)\.(?:all|melee|ranged|magic|summon|rogue)|speed\.(?:all|melee|whip)|velocity\.(?:all|rogue))$/;

module.exports = { parseLine, EFFECT_KEY };
