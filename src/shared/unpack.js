// Only the large, repetitive tables use positional rows. Field names travel
// with the file so optional source and weapon fields survive a round trip.
function unpackCatalog(catalog) {
  const { columns, values } = catalog.pools;
  const expand = row => {
    const fields = columns[row[0]];
    const item = {};
    for (let i = 0; i < fields.length; i++) {
      const value = row[i + 1];
      item[fields[i]] = value?.ref === undefined ? value : values[value.ref];
    }
    return item;
  };
  const { index, materials } = catalog.crafting;
  for (const table of [index.recipes, index.sources]) {
    for (const id of Object.keys(table)) table[id] = table[id].map(expand);
  }
  const { loadout } = catalog;
  for (const table of [materials, loadout.weapons]) {
    for (const name of Object.keys(table)) table[name] = expand(table[name]);
  }
  loadout.accessories = loadout.accessories.map(expand);
  loadout.supplies = loadout.supplies.map(expand);
  for (const group of Object.values(catalog.classes)) {
    group.weapons = group.weapons.map(expand);
    group.armor = group.armor.map(expand);
  }
  delete catalog.pools;
  return catalog;
}

if (typeof module !== 'undefined') module.exports = { unpackCatalog };
