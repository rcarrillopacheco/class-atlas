const assert = require('node:assert/strict');
const { readOptionalJson, origins } = require('../catalog.cjs');
const { inlineSprite } = require('./sprites.cjs');
const { gameRecipes } = require('./game-recipes.cjs');

// Combine registered recipes with independently sourced transformations before applying corrections.
// The filtered guide covers weapons. The separate ID index includes every registered recipe.
function loadCrafting(classes) {
  const atlas = new Map();
  for (const data of Object.values(classes)) {
    for (const item of data.weapons) {
      assert(!atlas.has(item.name) || atlas.get(item.name).origin === item.origin, 'Two atlas weapons are named ' + item.name);
      atlas.set(item.name, item);
    }
  }
  const overrides = readOptionalJson('data/recipe-overrides.json');
  const materials = { ...readOptionalJson('data/crafting/materials.json').materials };
  const registered = gameRecipes(atlas, materials);
  for (const [name, fields] of Object.entries(overrides.materials || {})) materials[name] = { ...materials[name], ...fields };
  const byResult = {};
  const transformations = readOptionalJson('data/crafting/transformations.json').recipes;
  for (const recipe of [...registered, ...transformations]) (byResult[recipe.result] ??= []).push(recipe);
  for (const [result, list] of Object.entries(overrides.recipes || {})) {
    if (list === null) delete byResult[result];
    else byResult[result] = list.map(recipe => ({ source: 'override', ...recipe, result }));
  }
  const recipes = {};
  const used = [];
  for (const [result, list] of Object.entries(byResult)) {
    const shown = list.map(({ amount = 1, station, ingredients, conditions = [], locations = {}, source }) => {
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
      assert(Array.isArray(conditions) && conditions.every(text => typeof text === 'string' && text), id + ' has an empty condition');
      return { amount, stations, ingredients, conditions, locations, source: source || 'unknown' };
    });
    if (!atlas.has(result)) continue;
    recipes[result] = shown;
    for (const recipe of shown) used.push(...recipe.stations, ...Object.values(recipe.locations), ...recipe.ingredients.flatMap(entry => entry.any || [entry.name]));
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
  return { index: require('./recipe-index.cjs').recipeIndex(), recipes, materials: Object.fromEntries(Object.entries(embedded).sort(([a], [b]) => a.localeCompare(b, 'en'))) };
}

module.exports = { loadCrafting };
