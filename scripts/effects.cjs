// Turns one line of an armor or accessory bonus into stat effects.
// Effect keys are flat so every equipment slot can add to the same totals:
//   defense, damage.<class>, crit.<class>, speed.<all|melee|whip>, manaMax, manaCost (percent cheaper),
//   minions, sentries, stealth, moveSpeed, lifeMax, lifePer100, lifeMultiplier, wingTime (ticks), lifeRegen (HP per second), damageReduction,
//   armorPenetration, ammoSave (percent chance), velocity.<all|rogue>, whipRange, aggro
// Reviewed true melee bonuses use damage.trueMelee.
// where <class> is all, melee, ranged, magic, summon or rogue. Lines that match nothing stay as notes.
const { expandSnippets, plainText } = require('./wiki.cjs');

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
  [new RegExp('^' + NUMBER + ' max(?:imum)? (?:life|health|hp)$'), m => [['lifeMax', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (?:increased )?damage reduction$'), m => [['damageReduction', +m[1]]]],
  [new RegExp('^' + NUMBER + ' armor penetration$'), m => [['armorPenetration', +m[1]]]],
  [new RegExp('^' + NUMBER + ' ?(?:hp/s(?:econd)? )?(?:life|health) regen(?:eration)?$'), m => [['lifeRegen', +m[1]]]],
  [new RegExp('^' + NUMBER + ' hp/s$'), m => [['lifeRegen', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (?:chance (?:to not|not to|to save) (?:consume )?(?:ammo(?:unition)?|arrows)|ammo (?:conservation|cost reduction)|reduced ammo usage)$'), m => [['ammoSave', +m[1]]]],
  [new RegExp('^' + NUMBER + '% (rogue )?(?:projectile )?velocity$'), m => [[m[2] ? 'velocity.rogue' : 'velocity.all', +m[1]]]],
  [new RegExp('^' + NUMBER + '% whip range$'), m => [['whipRange', +m[1]]]],
  [new RegExp('^' + NUMBER + ' aggro$'), m => [['aggro', +m[1]]]],
  // Tooltip style: "7% increased magic damage and critical strike chance".
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?damage and critical strike chance$'), m => [...each('damage', classesIn(m[2]), +m[1]), ...each('crit', classesIn(m[2]), +m[1])]],
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?damage$'), m => each('damage', classesIn(m[2]), +m[1])],
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?critical strike chance$'), m => each('crit', classesIn(m[2]), +m[1])],
  [new RegExp('^' + NUMBER + '% increased movement speed$'), m => [['moveSpeed', +m[1]]]],
  [new RegExp('^' + NUMBER + '% increased melee and movement speed$'), m => [['speed.melee', +m[1]], ['moveSpeed', +m[1]]]],
  // Jump speed and acceleration are not tracked: "+12% movement and jump speed".
  [new RegExp('^' + NUMBER + '% (?:increased )?movement (?:and jump speed|speed and acceleration)$'), m => [['moveSpeed', +m[1]]]],
  [new RegExp('^' + NUMBER + '% increased damage reduction and (?:' + CLASSES + ' )?damage$'), m => [['damageReduction', +m[1]], ...each('damage', classesIn(m[2]), +m[1])]],
  [new RegExp('^' + NUMBER + '% increased damage reduction, max movement speed,? and acceleration$'), m => [['damageReduction', +m[1]], ['moveSpeed', +m[1]]]],
  [new RegExp('^' + NUMBER + '% increased melee damage and (?:melee )?speed$'), m => [['damage.melee', +m[1]], ['speed.melee', +m[1]]]],
  [new RegExp('^' + NUMBER + '% increased (?:' + CLASSES + ' )?damage and movement speed$'), m => [...each('damage', classesIn(m[2]), +m[1]), ['moveSpeed', +m[1]]]],
  [new RegExp('^(?:increases|boosts) (?:your )?(?:' + CLASSES + ' )?damage and critical strike chance by ' + NUMBER + '%$'), m => [...each('damage', classesIn(m[1]), +m[2]), ...each('crit', classesIn(m[1]), +m[2])]],
  [new RegExp('^increases (?:your )?armor penetration by ' + NUMBER + '$'), m => [['armorPenetration', +m[1]]]],
  [new RegExp('^reduces damage taken by ' + NUMBER + '%$'), m => [['damageReduction', +m[1]]]],
  // Minion knockback is not tracked, so that part of Papyrus Scarab's line is dropped.
  [new RegExp('^increases (?:your )?(?:' + CLASSES + ' )?damage by ' + NUMBER + '%(?: and the knockback of your minions)?$'), m => each('damage', classesIn(m[1]), +m[2])],
  [new RegExp('^' + NUMBER + '% increased (melee|attack|whip) speed$'), m => [['speed.' + (m[2] === 'attack' ? 'all' : m[2]), +m[1]]]],
  [new RegExp('^increases maximum mana by ' + NUMBER + '$'), m => [['manaMax', +m[1]]]],
  [new RegExp('^' + NUMBER + '% reduced mana (?:cost|usage)$'), m => [['manaCost', +m[1]]]],
  [new RegExp('^increases? (?:your )?(?:the )?max(?:imum)? number of minions by ' + NUMBER + '$'), m => [['minions', +m[1]]]],
  [new RegExp('^increases? (?:your )?(?:the )?max(?:imum)? number of sentries by ' + NUMBER + '$'), m => [['sentries', +m[1]]]],
  [new RegExp('^increases maximum stealth by ' + NUMBER + '$'), m => [['stealth', +m[1]]]],
];

// "+17% melee damage (+10% melee; +7% for all damage types)": the class part and the general part
// are kept apart, since the general part also helps other classes.
const WITH_GENERAL = new RegExp('^' + NUMBER + '% (' + CLASS + ') (damage|critical strike chance) \\(' + NUMBER + '% ' + CLASS + '; ' + NUMBER + '% for all damage types\\)$');
function parseEffect(line) {
  // Asides that do not change the amount, such as "(does not stack with downgrades)", are dropped.
  const text = line.toLowerCase().replace(/\.$/, '').replace(/\s+/g, ' ').trim()
    .replace(/ \((?:does not affect summon weapons|does not stack with [^)]*|all (?:damage )?types)\)$/, '').replace(/\bcrit chance\b/, 'critical strike chance');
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
const EFFECT_KEY = /^(?:defense|manaMax|manaCost|minions|sentries|stealth|moveSpeed|lifeMax|lifePer100|lifeMultiplier|wingTime|lifeRegen|damageReduction|armorPenetration|ammoSave|whipRange|aggro|arrowSave|woodenArrowBonus|damage\.(?:trueMelee|arrow)|(?:damage|crit)\.(?:all|melee|ranged|magic|summon|rogue)|speed\.(?:all|melee|whip)|velocity\.(?:all|rogue))$/;

// Armor and accessory pages summarize what the item grants, and armor sets have one tab per headpiece
// where there are several.
// Returns [{ name, lines }] with the bullet lines still in wikitext.
function setBonusTabs(text, phrase = /full set grants|grants the following effects while equipped/i) {
  const start = text.search(phrase);
  if (start < 0) return null;
  let rest = text.slice(start);
  rest = rest.slice(rest.indexOf('\n') + 1);
  const stop = rest.search(/^==|^\{\{\s*(?:item infobox|infobox wrapper)/m);
  const block = stop >= 0 ? rest.slice(0, stop) : rest;
  const bullets = part => part.split('\n').filter(line => /^\*(?!\*)/.test(line)).map(line => line.replace(/^\*\s*/, '').trim()).filter(Boolean);
  const tabber = /<tabber>([\s\S]*?)<\/tabber>/i.exec(block);
  const shared = bullets(tabber ? block.slice(0, tabber.index) + block.slice(tabber.index + tabber[0].length) : block);
  if (!tabber) return [{ name: '', lines: shared }];
  return tabber[1].split(/\|-\|/).map(tab => tab.trim()).filter(tab => tab.includes('=')).map(tab => {
    const equals = tab.indexOf('=');
    return { name: plainText(tab.slice(0, equals)).replace(/^with\s+/i, ''), lines: [...bullets(tab.slice(equals + 1)), ...shared] };
  });
}
// Templates that stand in for a number, such as a set's total defense or a life regen amount.
const NUMBER_TEMPLATE = /\{\{\s*(?:getsetinfo|equipinfo|iteminfo|life ?regen)\s*\|/i;
async function expandNumbers(host, tabs) {
  const lines = [...new Set(tabs.flatMap(tab => tab.lines).filter(line => NUMBER_TEMPLATE.test(line)))];
  if (!lines.length) return;
  const expanded = new Map((await expandSnippets(host, lines)).map((text, i) => [lines[i], text]));
  for (const tab of tabs) tab.lines = tab.lines.map(line => expanded.get(line) ?? line);
}
// Effects and leftover notes from bonus lines. A defense value from the infobox is used when the
// lines do not already state it.
function variant(name, lines, defense = null) {
  const effects = {}, notes = [];
  for (const line of lines) {
    const parsed = parseLine(line);
    if (!parsed) { if (!/^'.*'$/.test(line)) notes.push(line); continue; }
    for (const [key, value] of parsed) effects[key] = Math.round(((effects[key] || 0) + value) * 100) / 100;
  }
  const out = { name, effects: defense && !effects.defense ? { defense, ...effects } : effects };
  if (!name) delete out.name;
  if (notes.length) out.notes = notes;
  return out;
}

module.exports = { parseLine, EFFECT_KEY, setBonusTabs, expandNumbers, variant };
