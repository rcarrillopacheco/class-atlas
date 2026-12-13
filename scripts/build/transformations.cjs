const { game, items } = require('./game-items.cjs');
const { readJson } = require('../catalog.cjs');

function* transformations() {
  for (const item of game.items) {
    if (item.shimmer) yield { from: item.id, to: item.shimmer, kind: 'shimmer', station: 'Shimmer' };
    if (item.exhume) yield { from: item.id, to: item.exhume, kind: 'exhume', station: 'Exhume' };
  }
}

// Compare the pinned wiki snapshot without relying on names for published relationships.
function compareTransformations(displayed) {
  const rows = [...transformations()];
  const withheld = [], unresolved = [], confirmed = new Set();
  const decisions = readJson('data/recipe-overrides.json').withheldTransformations;
  for (const recipe of readJson('data/crafting/transformations.json').recipes) {
    const { station, result, ingredients, amount } = recipe;
    const input = ingredients[0]?.name;
    const matches = rows.filter(row => row.station === station && items.get(row.from).name === input &&
      items.get(row.to).name === result);
    if (matches.length === 1 && amount === 1 && ingredients.length === 1 && ingredients[0].amount === 1) {
      confirmed.add(matches[0]);
    } else {
      const decision = decisions.find(d => d.station === station && d.input === input && d.result === result);
      if (!matches.length && decision?.reason) withheld.push(decision);
      else unresolved.push({ station, input, result, matches: matches.length });
    }
  }
  return { confirmed: confirmed.size, unresolved, withheld,
    additional: rows.filter(row => displayed.has(row.to) && !confirmed.has(row)) };
}

module.exports = { transformations, compareTransformations };
