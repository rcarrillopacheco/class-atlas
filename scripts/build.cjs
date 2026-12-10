const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const phases = JSON.parse(read('data/phases.json'));
const stages = Object.values(phases).flat();
assert.equal(new Set(stages).size, stages.length, 'Milestone names must be unique');

const origins = ['Terraria', 'Calamity'];
function inlineSprite(file, id) {
  assert(/^assets\/sprites\/[a-z]+\/[a-z0-9-]+\.(gif|webp|png)$/.test(file), 'Bad sprite path for ' + id);
  const bytes = fs.readFileSync(path.join(root, file));
  return 'data:image/' + path.extname(file).slice(1) + ';base64,' + bytes.toString('base64');
}

function loadItems(category) {
  const items = JSON.parse(read('data/' + category + '.json'));
  const names = new Set();
  for (const item of items) {
    const id = item.origin + '/' + item.name;
    assert(!names.has(id), 'Duplicate entry: ' + id);
    names.add(id);
    assert(stages.includes(item.stage), 'Unknown milestone for ' + id);
    assert(item.note && item.name && origins.includes(item.origin), id);
    item.sprite = inlineSprite(item.sprite, id);
  }
  return items.sort((a,b) => stages.indexOf(a.stage) - stages.indexOf(b.stage) || a.name.localeCompare(b.name, 'en'));
}

const mage = { weapons: loadItems('mage-weapons'), armor: loadItems('mage-armor') };
// Other classes reuse the shared armor entries in mage-armor.json and supply their own notes.
function sharedArmor(category) {
  return JSON.parse(read('data/' + category + '.json')).map(({name,origin,note}) => {
    const item = mage.armor.find(row => row.name === name && row.origin === origin);
    assert(item, 'Unknown shared armor in ' + category + ': ' + name);
    return { ...item, note };
  });
}
const summoner = { weapons: loadItems('summoner-weapons'), armor: sharedArmor('summoner-armor') };
const ranged = { weapons: loadItems('ranged-weapons'), armor: sharedArmor('ranged-armor') };
const rogue = { weapons: loadItems('rogue-weapons'), armor: sharedArmor('rogue-armor') };
const melee = { weapons: loadItems('melee-weapons'), armor: sharedArmor('melee-armor') };
const classes = { mage, ranged, summoner, rogue, melee };

// Crafting data: fetched recipes and materials, with recipe-overrides.json applied on top.
// Only recipes for atlas weapons are embedded; others can stay in the data for later use.
function loadCrafting() {
  const optional = (file, fallback) => fs.existsSync(path.join(root, file)) ? JSON.parse(read(file)) : fallback;
  const atlas = new Map();
  for (const data of Object.values(classes)) {
    for (const item of data.weapons) {
      assert(!atlas.has(item.name) || atlas.get(item.name).origin === item.origin, 'Two atlas weapons are named ' + item.name);
      atlas.set(item.name, item);
    }
  }
  const overrides = optional('data/recipe-overrides.json', {});
  const materials = { ...optional('data/materials.json', {}).materials };
  for (const [name, fields] of Object.entries(overrides.materials || {})) materials[name] = { ...materials[name], ...fields };
  const byResult = {};
  for (const recipe of optional('data/recipes.json', {}).recipes || []) (byResult[recipe.result] ??= []).push(recipe);
  for (const [result, list] of Object.entries(overrides.recipes || {})) {
    if (list === null) delete byResult[result];
    else byResult[result] = list.map(recipe => ({ source: 'override', ...recipe, result }));
  }
  const recipes = {};
  const used = [];
  for (const [result, list] of Object.entries(byResult)) {
    const shown = list.map(({ amount = 1, station, ingredients, source }) => {
      const id = 'Recipe for ' + result;
      assert(Number.isInteger(amount) && amount > 0, id + ' needs a positive whole amount');
      // A station is one name, or a list when the recipe needs several, such as an anvil inside Ecto Mist.
      const stations = [].concat(station);
      assert(stations.length && stations.every(name => typeof name === 'string' && name), id + ' needs a station');
      assert(Array.isArray(ingredients) && ingredients.length, id + ' needs ingredients');
      for (const entry of ingredients) {
        const names = entry.any || [entry.name];
        assert(Array.isArray(names) && names.length && names.every(name => typeof name === 'string' && name), id + ' has an unnamed ingredient');
        assert(Number.isInteger(entry.amount) && entry.amount > 0, id + ' needs whole ingredient amounts');
      }
      return { amount, stations, ingredients, source: source || 'unknown' };
    });
    if (!atlas.has(result)) continue;
    recipes[result] = shown;
    for (const recipe of shown) used.push(...recipe.stations, ...recipe.ingredients.flatMap(entry => entry.any || [entry.name]));
  }
  const embedded = {};
  for (const name of used) {
    if (atlas.has(name) || embedded[name]) continue;
    const entry = materials[name];
    assert(entry, 'Unknown recipe material or station: ' + name + '. Add it to materials in recipe-overrides.json.');
    const out = {};
    if (entry.label) out.label = String(entry.label);
    if (entry.verb) out.verb = String(entry.verb);
    if (entry.origin) { assert(origins.includes(entry.origin), 'Unknown origin for material ' + name); out.origin = entry.origin; }
    if (entry.url) { assert(/^https:\/\//.test(entry.url), 'Material links must use https: ' + name); out.url = entry.url; }
    if (entry.members) {
      assert(Array.isArray(entry.members) && entry.members.length, 'Recipe group needs members: ' + name);
      out.members = entry.members;
      used.push(...entry.members);
    }
    if (entry.sprite) out.sprite = inlineSprite(entry.sprite, name);
    embedded[name] = out;
  }
  return { recipes, materials: Object.fromEntries(Object.entries(embedded).sort(([a], [b]) => a.localeCompare(b, 'en'))) };
}
const crafting = loadCrafting();

// Loadout data: weapon stats, armor set effects and modifiers from scripts/fetch-stats.cjs, with
// stats-overrides.json applied on top. Only atlas weapons and armor are embedded.
function loadLoadout() {
  const { EFFECT_KEY } = require('./effects.cjs');
  const optional = (file, fallback) => fs.existsSync(path.join(root, file)) ? JSON.parse(read(file)) : fallback;
  const overrides = optional('data/stats-overrides.json', {});
  const { sets = {}, modifiers = [] } = optional('data/modifiers.json', {});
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

  const fetchedWeapons = optional('data/weapon-stats.json', {}).weapons || {};
  const weaponStats = {};
  for (const name of new Set(Object.values(classes).flatMap(data => data.weapons.map(item => item.name)))) {
    const fix = overrides.weapons?.[name];
    if (fix === null) continue;
    const stats = { ...fetchedWeapons[name], ...fix };
    if (fix) stats.corrected = true;
    const id = 'Weapon stats for ' + name;
    assert(Number.isFinite(stats.damage) && stats.damage >= 0, id + ' need a damage value. Run npm run fetch-stats or add one to stats-overrides.json.');
    assert(Number.isFinite(stats.useTime) && stats.useTime > 0, id + ' need a use time');
    assert(['melee', 'ranged', 'magic', 'summon', 'rogue'].includes(stats.damageType), id + ' need a damage class');
    assert(Object.hasOwn(sets, stats.modifiers), id + ' name an unknown modifier set');
    for (const field of ['knockback', 'crit', 'mana', 'velocity']) {
      assert(stats[field] === undefined || Number.isFinite(stats[field]), id + ' need a numeric ' + field);
    }
    weaponStats[name] = stats;
  }

  const fetchedArmor = optional('data/armor-stats.json', {}).armor || {};
  const armorStats = {};
  for (const item of mage.armor) {
    const fix = overrides.armor?.[item.name];
    if (fix === null) continue;
    const entry = fix ? { source: 'override', ...fix } : fetchedArmor[item.name];
    const id = 'Armor effects for ' + item.name;
    assert(entry && Array.isArray(entry.variants) && entry.variants.length, id + ' are missing. Run npm run fetch-stats or add them to stats-overrides.json.');
    for (const variant of entry.variants) {
      for (const [key, value] of Object.entries(variant.effects || {})) {
        assert(EFFECT_KEY.test(key) && Number.isFinite(value), id + ' have an unknown effect ' + key);
      }
      assert(!variant.notes || variant.notes.every(note => typeof note === 'string'), id + ' need text notes');
    }
    assert(entry.variants.length === 1 || entry.variants.every(variant => variant.name), id + ' need a name for each headpiece');
    armorStats[item.name] = { source: entry.source, variants: entry.variants.map(({ name = '', effects = {}, notes = [] }) => ({ name, effects, notes })) };
  }
  // Accessories: data/accessories.json from scripts/fetch-accessories.cjs. An override replaces the named
  // fields, or adds a whole accessory when the fetch does not list it.
  const accessories = new Map((optional('data/accessories.json', {}).accessories || []).map(item => [item.name, item]));
  for (const [name, fix] of Object.entries(overrides.accessories || {})) {
    if (fix === null) accessories.delete(name);
    else accessories.set(name, { ...accessories.get(name), ...fix, name, corrected: true });
  }
  const phaseNames = Object.keys(phases);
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
    if (item.wings) out.wings = true;
    return out;
  }).sort((a, b) => phaseNames.indexOf(a.phase) - phaseNames.indexOf(b.phase) || a.name.localeCompare(b.name, 'en'));
  return { weapons: weaponStats, armor: armorStats, modifiers, sets, accessories: accessoryList };
}
const loadout = loadLoadout();
const catalog = { phases, classes, crafting, loadout };
const blocks = {
  STYLES: '<style>' + read('src/styles.css') + '</style>',
  CATALOG: '<script id="catalog" type="application/json">' + JSON.stringify(catalog).replaceAll('<', '\\u003c') + '</script>'
};
for (const script of ['theme', 'art', 'app']) {
  blocks[script.toUpperCase()] = '<script>' + read('src/' + script + '.js') + '</script>';
}
let html = read('src/index.html');
for (const [marker, body] of Object.entries(blocks)) {
  const token = '<!-- ' + marker + ' -->';
  assert.equal(html.split(token).length, 2, 'Missing or repeated template marker: ' + marker);
  html = html.replace(token, () => body);
}
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, {recursive:true});
fs.writeFileSync(path.join(dist, 'Class Atlas.html'), html);
console.log('Built Class Atlas for ' + Object.keys(catalog.classes).join(', ') + '.');
const recipeCount = Object.values(crafting.recipes).flat().length;
const iconCount = Object.values(crafting.materials).filter(entry => entry.sprite).length;
console.log('Embedded ' + recipeCount + ' recipes for ' + Object.keys(crafting.recipes).length + ' weapons, using ' +
  Object.keys(crafting.materials).length + ' materials and stations (' + iconCount + ' with icons).');
console.log('Embedded loadout stats for ' + Object.keys(loadout.weapons).length + ' weapons, ' + Object.keys(loadout.armor).length +
  ' armor entries, ' + loadout.modifiers.length + ' modifiers and ' + loadout.accessories.length + ' accessories.');
