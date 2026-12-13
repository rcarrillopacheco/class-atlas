const assert = require('node:assert/strict');
const { game, items, origin } = require('./game-items.cjs');

// Tile IDs identify station types. The material catalog supplies labels for equivalent stations.
const stations = {
  BoneWelder: 'Bone Welder',
  TinkerersWorkbench: "Tinkerer's Workshop",
  WorkBenches: 'Work Bench', Anvils: 'Iron Anvil', MythrilAnvil: 'Mythril Anvil',
  DemonAltar: 'Demon Altar', LunarCraftingStation: 'Ancient Manipulator', Bookcases: 'Bookcase',
  Furnaces: 'Furnace', Loom: 'Loom', AlchemyTable: 'Alchemy Table', Solidifier: 'Solidifier',
  'CalamityMod/CosmicAnvil': 'Cosmic Anvil', 'CalamityMod/DraedonsForge': "Draedon's Forge"
};
const nearbyMaterials = {
  'Conditions.NearHoney': 'Honey', 'Conditions.NearShimmer': 'Shimmer', 'Conditions.InGraveyard': 'Ecto Mist'
};

function gameRecipes(atlas, materials) {
  const source = 'Terraria ' + game.targetVersions.terraria + ' with Calamity ' + game.targetVersions.calamity;
  const atlasNames = new Map([...atlas.values()].map(item => [item.gameId, item.name]));
  function materialName(id) {
    const name = atlasNames.get(id) || items.get(id).name;
    assert(name, 'Missing material name for ' + id);
    materials[name] ??= { origin: origin(id) };
    return name;
  }
  const recipes = [];
  for (const row of game.recipes) {
    const result = atlasNames.get(row.result);
    if (!result) continue;
    const places = row.stations.map(id => {
      assert(stations[id], 'Map crafting tile ' + id + ' for ' + result);
      return stations[id];
    });
    const ingredients = row.ingredients.map(({ id, amount }) => {
      const groups = row.groups.map(key => game.groups[key]).filter(group => group.members.includes(id));
      if (!groups.length) return { name: materialName(id), amount };
      if (groups.length > 1) return { any: [...new Set(groups.flatMap(g => g.members.map(materialName)))], amount };
      const { name, members } = groups[0];
      materials[name] = { ...materials[name], members: members.map(materialName) };
      return { name, amount };
    });
    const locations = Object.fromEntries(row.conditions.filter(c => nearbyMaterials[c.key])
      .map(c => [c.text, nearbyMaterials[c.key]]));
    recipes.push({ result, amount: row.amount, station: places.length ? places : 'By Hand',
      ingredients, conditions: row.conditions.map(c => c.text), locations, source });
  }
  for (const { from, to, station } of require('./transformations.cjs').transformations()) {
    const result = atlasNames.get(to);
    if (result) recipes.push({ result, amount: 1, station, ingredients: [{ name: materialName(from), amount: 1 }], source });
  }
  return recipes;
}

module.exports = { gameRecipes };
