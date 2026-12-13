// Rebuilds the loadout data from the Terraria and Calamity wikis:
//   data/loadout/weapon-modifiers.json  modifier set for every atlas weapon
//   data/loadout/armor-stats.json   full-set effects for every shared armor entry, per headpiece
//   data/loadout/modifiers.json     weapon modifiers and the sets of them each weapon type can roll
//
//   node scripts/fetch-stats.cjs
//
// Generated files are replaced on every run. Put manual fixes in data/stats-overrides.json,
// which the build applies on top, so they survive a re-fetch.
const fs = require('node:fs');
const path = require('node:path');
const { WIKIS, api, chunks, pageFromUrl, cargoString, wikitexts, templateParams, plainText, firstNumber } = require('./wiki.cjs');
const { setBonusTabs, expandNumbers, variant } = require('./effects.cjs');

const { root, registry, readEquipment, readSharedArmor, targetVersions } = require('./catalog.cjs');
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
function defaultSet(damageType, kind) {
  if (damageType === 'melee') return kind === 'Sword' ? 'melee' : 'universal';
  if (damageType === 'summon') return kind === 'Whip' ? 'melee' : 'magic';
  return damageType;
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

const compact = record => Object.fromEntries(Object.entries(record).filter(([, value]) => value !== null && value !== undefined && value !== ''));
// The first unnamed parameter of {{modifier|...}}, skipping ones like plural=y.
function tagOf(text) {
  const match = /\{\{\s*modifier\s*((?:\|[^{}|]*)*)\}\}/i.exec(text || '');
  const key = match && match[1].split('|').map(part => part.trim()).find(part => part && !part.includes('='));
  return key ? key.toLowerCase() : null;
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
  for (const playerClass of Object.keys(registry).sort()) {
    for (const item of readEquipment(playerClass, 'weapons')) {
      if (!weapons.has(item.name)) weapons.set(item.name, { ...item, classes: [] });
      weapons.get(item.name).classes.push({ playerClass, kind: item.kind });
    }
  }
  const all = [...weapons.values()];
  console.log('Looking up modifier sets for ' + all.length + ' atlas weapons.');
  const calamityTitles = all.map(item => item.origin === 'Calamity' ? pageFromUrl(item.url).title : item.name);
  const calamityPages = await wikitexts(WIKIS.Calamity.host, calamityTitles);
  const vanilla = all.filter(item => item.origin === 'Terraria');
  const terrariaPages = await wikitexts(WIKIS.Terraria.host, vanilla.map(item => pageFromUrl(item.url).title));

  const out = {};
  for (const item of all) {
    const calamity = calamityPages.get(item.origin === 'Calamity' ? pageFromUrl(item.url).title : item.name);
    const terraria = item.origin === 'Terraria' ? terrariaPages.get(pageFromUrl(item.url).title) : null;
    const tag = tagOf(calamity && calamity.text) || tagOf(terraria && terraria.text);
    const { playerClass, kind } = item.classes[0];
    let modifiers = item.name === 'Terrarian' ? 'terrarian' : TAG_SETS[tag];
    if (!modifiers) {
      if (tag && !CLASS_DEFAULT_TAGS.has(tag)) problems.push('Unknown modifier tag "' + tag + '" on "' + item.name + '"');
      modifiers = defaultSet(registry[playerClass].damageType, kind);
    }
    out[item.gameId] = modifiers;
  }
  return out;
}

async function fetchArmor() {
  const entries = readSharedArmor();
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
  const write = (file, body) => fs.writeFileSync(path.join(root, file), JSON.stringify({ targetVersions, about, ...body }, null, 2) + '\n');
  write('data/loadout/weapon-modifiers.json', { weapons });
  write('data/loadout/armor-stats.json', { armor });
  write('data/loadout/modifiers.json', { sets: SETS, modifiers });
  const unparsed = Object.values(armor).flatMap(entry => entry.variants.flatMap(item => item.notes || [])).length;
  console.log('Wrote stats for ' + Object.keys(weapons).length + ' weapons, ' + Object.keys(armor).length + ' armor entries (' + unparsed +
    ' bonus lines kept as notes) and ' + modifiers.length + ' modifiers.');
  if (problems.length) console.log('Check these:\n- ' + [...new Set(problems)].join('\n- '));
}

main().catch(error => { console.error(error); process.exit(1); });
