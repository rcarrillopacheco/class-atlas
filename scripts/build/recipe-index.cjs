const assert = require('node:assert/strict');
const { game, items } = require('./game-items.cjs');

// Keep tile and group identities distinct from similarly named items.
function recipeIndex() {
  const labels = {}, members = {}, recipes = {}, tiles = new Set();
  const counts = new Map();
  for (const { name } of game.items) counts.set(name, (counts.get(name) || 0) + 1);
  function item(id) {
    const { name } = items.get(id);
    labels[id] = !name ? id : counts.get(name) > 1 ? name + ' (' + id + ')' : name;
    return id;
  }
  for (const [key, group] of Object.entries(game.groups)) {
    labels['group:' + key] = group.name;
    members['group:' + key] = group.members.map(item);
  }
  for (const row of game.recipes) {
    const inputs = row.ingredients.map(({ id, amount }) => {
      const matches = row.groups.filter(key => game.groups[key].members.includes(id));
      assert(matches.length <= 1, 'Ambiguous recipe group for ' + id);
      return [matches.length ? 'group:' + matches[0] : item(id), amount];
    });
    const stations = row.stations.map(tile => {
      tiles.add(tile);
      return 'tile:' + tile;
    });
    (recipes[item(row.result)] ??= []).push({
      amount: row.amount, inputs, stations, conditions: row.conditions.map(c => c.text)
    });
  }
  for (const tile of tiles) {
    const key = 'tile:' + tile;
    const variants = game.items.filter(i => i.tile === tile).map(i => item(i.id));
    members[key] = variants;
    const label = tile.split('/').at(-1).replace(/([a-z])([A-Z])/g, '$1 $2');
    labels[key] = (variants.length === 1 ? labels[variants[0]] : label) + ' · station';
  }
  const { sources } = require('./acquisition.cjs').acquisitionIndex(labels, item);
  return { labels, members, recipes, sources };
}
module.exports = { recipeIndex };
