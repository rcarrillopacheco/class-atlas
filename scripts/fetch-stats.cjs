// Rebuilds the loadout data from the Terraria and Calamity wikis:
//   data/weapon-stats.json  base stats and modifier set for every atlas weapon
//   data/armor-stats.json   full-set effects for every shared armor entry, per headpiece
//   data/modifiers.json     weapon modifiers and the sets of them each weapon type can roll
//
//   node scripts/fetch-stats.cjs
//
// Generated files are replaced on every run. Put manual fixes in data/stats-overrides.json,
// which the build applies on top, so they survive a re-fetch.
const fs = require('node:fs');
const path = require('node:path');
const { WIKIS, api, chunks, pageFromUrl, cargoString, wikitexts, expandSnippets, templateParams, plainText, firstNumber } = require('./wiki.cjs');
const { parseLine } = require('./effects.cjs');

const root = path.resolve(__dirname, '..');
const readJson = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const problems = [];

// Weapon modifier groups each set can roll. Terraria 1.4.4 gives summon weapons the magic set;
// Terraria 1.4.5 summon modifiers (IDs 85 and up) are left out.
const SETS = {
  none: [], universal: ['universal'], common: ['universal', 'common'],
  melee: ['universal', 'common', 'melee'], ranged: ['universal', 'common', 'ranged'], magic: ['universal', 'common', 'magic'],
  rogue: ['rogue'], terrarian: ['universal', 'terrarian'],
};
// Item pages name their modifier situation with {{modifier|key}}. Keys about knockback or low damage
// say nothing about the set, so those weapons use their class default.
const TAG_SETS = {
  none: 'none', melee: 'melee', harvest: 'melee', harvestalt: 'melee',
  whip: 'melee', meleealt: 'universal', meleealtlate: 'universal', harvestmech: 'universal', speedy: 'common',
  ranged: 'ranged', rangedalt: 'ranged', rangednokb: 'ranged',
  magic: 'magic', magicalt: 'magic', magicalt2: 'magic', magicnokb: 'magic', magiclow: 'magic', magiclownokb: 'magic', magicsummon: 'magic',
  summon: 'magic', summonnokb: 'magic', summonalt: 'magic', summonactive: 'magic', rogue: 'rogue',
};
const CLASS_DEFAULT_TAGS = new Set(['nokb', 'nokbalt', 'lowdamage']);
function defaultSet(playerClass, kind) {
  if (playerClass === 'melee') return kind === 'Sword' ? 'melee' : 'universal';
  if (playerClass === 'summoner') return kind === 'Whip' ? 'melee' : 'magic';
  return { ranged: 'ranged', mage: 'magic', rogue: 'rogue' }[playerClass] || 'universal';
}
// Vanilla modifier groups by ID, following Terraria's PrefixID ranges.
function modifierGroup(id) {
  if (id <= 15 || id === 81) return 'melee';
  if (id <= 25 || id === 58 || id === 82) return 'ranged';
  if (id <= 35 || id === 52 || id === 83) return 'magic';
  if (id >= 42 && id <= 51) return 'common';
  if (id >= 62 && id <= 80) return 'accessory';
  if (id === 84) return 'terrarian';
  return 'universal';
}

// "Magic", "True melee" or "Summon" from an infobox, as one of the damage classes armor bonuses name.
const DAMAGE_CLASSES = new Set(['melee', 'ranged', 'magic', 'summon', 'rogue']);
function damageClass(text) {
  const word = (plainText(text || '').toLowerCase().match(/[a-z]+/g) || []).find(part => part === 'true' || DAMAGE_CLASSES.has(part));
  return word === 'true' ? 'melee' : word || null;
}
const CLASS_DAMAGE = { mage: 'magic', summoner: 'summon', ranged: 'ranged', melee: 'melee', rogue: 'rogue' };
const compact = record => Object.fromEntries(Object.entries(record).filter(([, value]) => value !== null && value !== undefined && value !== ''));
// The first unnamed parameter of {{modifier|...}}, skipping ones like plural=y.
function tagOf(text) {
  const match = /\{\{\s*modifier\s*((?:\|[^{}|]*)*)\}\}/i.exec(text || '');
  const key = match && match[1].split('|').map(part => part.trim()).find(part => part && !part.includes('='));
  return key ? key.toLowerCase() : null;
}
function infoboxStats(text) {
  const box = templateParams(text, 'item infobox');
  if (!box || firstNumber(box.damage) === null) return null;
  return {
    damage: firstNumber(box.damage), useTime: firstNumber(box.use ?? box.usetime), knockback: firstNumber(box.knockback),
    crit: firstNumber(box.critical), mana: firstNumber(box.mana), velocity: firstNumber(box.velocity),
    damageType: damageClass(box.damagetype),
  };
}
async function cargoItems(names, fields) {
  const rows = [];
  for (const chunk of chunks(names, 40)) {
    const data = await api(WIKIS.Terraria.host, { action: 'cargoquery', tables: 'Items', fields, where: 'name IN (' + chunk.map(cargoString).join(',') + ')', limit: 500 });
    rows.push(...(data.cargoquery || []).map(entry => entry.title));
  }
  return rows;
}

async function fetchWeapons() {
  const weapons = new Map();
  for (const file of fs.readdirSync(path.join(root, 'data')).filter(name => name.endsWith('-weapons.json')).sort()) {
    const playerClass = file.replace('-weapons.json', '');
    for (const item of readJson('data/' + file)) {
      if (!weapons.has(item.name)) weapons.set(item.name, { ...item, classes: [] });
      weapons.get(item.name).classes.push({ playerClass, kind: item.kind });
    }
  }
  const all = [...weapons.values()];
  console.log('Looking up stats for ' + all.length + ' atlas weapons.');
  const calamityTitles = all.map(item => item.origin === 'Calamity' ? pageFromUrl(item.url).title : item.name);
  const calamityPages = await wikitexts(WIKIS.Calamity.host, calamityTitles);
  const vanilla = all.filter(item => item.origin === 'Terraria');
  const terrariaPages = await wikitexts(WIKIS.Terraria.host, vanilla.map(item => pageFromUrl(item.url).title));
  const cargo = await cargoItems(vanilla.map(item => item.name), 'name,damage,damagetype,usetime,knockback,critical,mana,velocity');

  const out = {};
  let restoredMana = 0;
  for (const item of all) {
    const calamity = calamityPages.get(item.origin === 'Calamity' ? pageFromUrl(item.url).title : item.name);
    const terraria = item.origin === 'Terraria' ? terrariaPages.get(pageFromUrl(item.url).title) : null;
    // A vanilla weapon with its own Calamity page has Calamity's stats there.
    let stats = calamity && calamity.text ? infoboxStats(calamity.text) : null;
    let source = stats ? WIKIS.Calamity.host : null;
    if (!stats && item.origin === 'Terraria') {
      // The Coin Gun has no damage of its own, so a use time is enough to count as stats.
      const row = cargo.find(entry => entry.name === item.name && (firstNumber(entry.damage) !== null || firstNumber(entry.usetime) !== null));
      if (row) {
        stats = { damage: firstNumber(row.damage), useTime: firstNumber(row.usetime), knockback: firstNumber(row.knockback), crit: firstNumber(row.critical),
          mana: firstNumber(row.mana), velocity: firstNumber(row.velocity), damageType: damageClass(row.damagetype) };
        source = WIKIS.Terraria.host;
      }
    }
    if (!stats) { problems.push('No stats for ' + item.origin + ' weapon "' + item.name + '"'); continue; }
    // Terraria 1.4.5 removed the mana cost of summon weapons. Their history notes keep the 1.4.4 cost.
    const before = stats.mana === null && terraria && /removed \[\[mana\]\] cost[^(\n]*\(cost (\d+) mana previously\)/i.exec(terraria.text || '');
    if (before) { stats.mana = Number(before[1]); restoredMana++; }
    if (stats.damage === null) problems.push('No damage for "' + item.name + '"');
    if (stats.useTime === null) problems.push('No use time for "' + item.name + '"');
    const tag = tagOf(calamity && calamity.text) || tagOf(terraria && terraria.text);
    const { playerClass, kind } = item.classes[0];
    if (!stats.damageType) stats.damageType = CLASS_DAMAGE[playerClass];
    let modifiers = item.name === 'Terrarian' ? 'terrarian' : TAG_SETS[tag];
    if (!modifiers) {
      if (tag && !CLASS_DEFAULT_TAGS.has(tag)) problems.push('Unknown modifier tag "' + tag + '" on "' + item.name + '"');
      modifiers = defaultSet(playerClass, kind);
    }
    out[item.name] = compact({ ...stats, modifiers, source });
  }
  console.log('Restored the Terraria 1.4.4 mana cost for ' + restoredMana + ' summon weapons.');
  return out;
}

// Armor pages list what the full set grants, with one tab per headpiece where there are several.
// Returns [{ name, lines }] with the bullet lines still in wikitext.
function setBonusTabs(text) {
  const start = text.search(/full set grants|grants the following effects while equipped/i);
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
function variant(name, lines, defense = null) {
  const effects = {}, notes = [];
  if (defense) effects.defense = defense;
  for (const line of lines) {
    const parsed = parseLine(line);
    if (!parsed) { if (!/^'.*'$/.test(line)) notes.push(line); continue; }
    for (const [key, value] of parsed) effects[key] = Math.round(((effects[key] || 0) + value) * 100) / 100;
  }
  return compact({ name, effects, notes: notes.length ? notes : null });
}

async function fetchArmor() {
  const entries = readJson('data/mage-armor.json');
  console.log('Looking up effects for ' + entries.length + ' armor entries.');
  const pages = {};
  for (const host of [WIKIS.Terraria.host, WIKIS.Calamity.host]) {
    pages[host] = await wikitexts(host, entries.map(entry => pageFromUrl(entry.url)).filter(page => page.host === host).map(page => page.title));
  }
  const singles = [], sets = [];
  const out = {};
  for (const entry of entries) {
    const page = pageFromUrl(entry.url);
    const text = pages[page.host]?.get(page.title)?.text;
    const tabs = text && setBonusTabs(text);
    if (tabs && tabs.some(tab => tab.lines.length)) sets.push({ entry, page, tabs });
    else singles.push({ entry, page, text });
  }
  for (const host of [WIKIS.Terraria.host, WIKIS.Calamity.host]) {
    await expandNumbers(host, sets.filter(set => set.page.host === host).flatMap(set => set.tabs));
  }
  for (const { entry, page, tabs } of sets) {
    const variants = tabs.map(tab => variant(tab.name, tab.lines.map(plainText).filter(Boolean)));
    if (variants.some(item => Object.keys(item.effects).length)) out[entry.name] = { source: page.host, variants };
    else singles.push({ entry, page, text: pages[page.host].get(page.title).text });
  }
  // Single pieces, such as robes and hats, keep their stats in the item itself.
  const cargo = await cargoItems(singles.filter(single => single.page.host === WIKIS.Terraria.host).map(single => single.entry.name), 'name,defense,tooltip');
  for (const { entry, page, text } of singles) {
    let defense = null, tooltip = '';
    if (page.host === WIKIS.Terraria.host) {
      const row = cargo.find(item => item.name === entry.name);
      if (row) { defense = firstNumber(row.defense); tooltip = row.tooltip || ''; }
    } else if (text) {
      const box = templateParams(text, 'item infobox') || {};
      defense = firstNumber(box.defense); tooltip = box.tooltip || '';
    }
    const lines = plainText(tooltip).split('\n').map(line => line.trim()).filter(Boolean);
    if (defense === null && !lines.length) { problems.push('No armor effects for "' + entry.name + '"'); continue; }
    out[entry.name] = { source: page.host, variants: [variant('', lines, defense)] };
  }
  return out;
}

async function fetchModifiers() {
  const data = await api(WIKIS.Terraria.host, { action: 'cargoquery', tables: 'Modifiers', fields: 'id,name,damage,speed,critical,knockback,mana,velocity,size', limit: 500 });
  const number = value => value === '' || value === undefined ? null : Number(value);
  const modifiers = [];
  for (const { title: row } of data.cargoquery) {
    const id = Number(row.id), group = modifierGroup(id);
    if (id > 84 || group === 'accessory') continue;
    modifiers.push(compact({ id: String(id), name: row.name, group, damage: number(row.damage), speed: number(row.speed), crit: number(row.critical),
      knockback: number(row.knockback), mana: number(row.mana), velocity: number(row.velocity), size: number(row.size) }));
  }
  // Calamity's rogue modifiers. Speed is listed as a percent faster, like the vanilla tables.
  const page = await api(WIKIS.Calamity.host, { action: 'parse', page: 'Modifiers', prop: 'wikitext' });
  const text = page.parse.wikitext['*'];
  const section = text.slice(text.indexOf('=== Rogue Weapon ==='), text.indexOf('=== Accessory ==='));
  const percent = value => { const match = /([+-]\d+(?:\.\d+)?)%/.exec(value); return match ? Number(match[1]) : 0; };
  for (const match of section.matchAll(/\{\{\/row\|'''([^']+)'''\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|([^|]*)\|/g)) {
    const [, name, damage, speed, crit, velocity, stealth] = match;
    const scale = value => percent(value) ? Math.round((1 + percent(value) / 100) * 1000) / 1000 : null;
    modifiers.push(compact({ id: 'rogue-' + name.toLowerCase(), name, group: 'rogue', damage: scale(damage),
      speed: percent(speed) ? Math.round((1 - percent(speed) / 100) * 1000) / 1000 : null, crit: percent(crit) || null,
      velocity: scale(velocity), stealth: scale(stealth) }));
  }
  if (!modifiers.some(item => item.group === 'rogue')) problems.push('No rogue modifiers found on the Calamity Modifiers page');
  return modifiers;
}

async function main() {
  const weapons = await fetchWeapons();
  const armor = await fetchArmor();
  const modifiers = await fetchModifiers();
  const today = new Date().toISOString().slice(0, 10);
  const about = 'Generated by scripts/fetch-stats.cjs on ' + today + '. Put manual fixes in stats-overrides.json.';
  const write = (file, body) => fs.writeFileSync(path.join(root, file), JSON.stringify({ about, ...body }, null, 2) + '\n');
  write('data/weapon-stats.json', { weapons });
  write('data/armor-stats.json', { armor });
  write('data/modifiers.json', { sets: SETS, modifiers });
  const unparsed = Object.values(armor).flatMap(entry => entry.variants.flatMap(item => item.notes || [])).length;
  console.log('Wrote stats for ' + Object.keys(weapons).length + ' weapons, ' + Object.keys(armor).length + ' armor entries (' + unparsed +
    ' bonus lines kept as notes) and ' + modifiers.length + ' modifiers.');
  if (problems.length) console.log('Check these:\n- ' + [...new Set(problems)].join('\n- '));
}

main().catch(error => { console.error(error); process.exit(1); });
