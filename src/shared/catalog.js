const capitalize = key => key[0].toUpperCase() + key.slice(1);
const byName = (a, b) => a.name.localeCompare(b.name, 'en');
const mechOrder = {'The Twins':'First mechanical boss','The Destroyer':'Second mechanical boss','Skeletron Prime':'All three mechanical bosses'};
const sourceLabels = {'calamitymod.wiki.gg':'the Calamity wiki','terraria.wiki.gg':'the Terraria wiki',override:'a manual correction'};
const normalize = value => value.normalize('NFKD').replace(/[‘’']/g,'').toLowerCase().trim();

function groupItems(items, keyOf) {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function createAtlas(catalog) {
  const { phases, classes, registry } = catalog;
  const stageOrder = Object.values(phases).flat();
  const phaseNames = Object.keys(phases);
  // Crafting data. Atlas weapons used as ingredients reuse their own entries and sprites.
  const atlasItems = new Map();
  for (const [playerClass, data] of Object.entries(classes)) {
    for (const item of data.weapons) {
      if (!atlasItems.has(item.name)) atlasItems.set(item.name, []);
      atlasItems.get(item.name).push({ item, playerClass });
    }
  }
  const isAtlasWeapon = item => atlasItems.get(item.name)?.some(owner => owner.item === item);
  const classOptions = () => Object.entries(registry).map(([id, { label }]) => new Option(label, id));

  function stageOptions(select, emptyLabel, last = '') {
    select.replaceChildren(...(emptyLabel ? [new Option(emptyLabel, '')] : []));
    for (const [phase, stages] of Object.entries(phases)) {
      const group = document.createElement('optgroup');
      group.label = phase;
      for (const name of stages) {
        group.append(new Option(name, name));
        if (name === last) break;
      }
      select.append(group);
      if (stages.includes(last)) break;
    }
  }
  // Milestones reached by the chosen one, including the combined milestones it completes.
  function reachedStages(selected) {
    if (!selected) return null;
    const reached = new Set(stageOrder.slice(0, stageOrder.indexOf(selected) + 1));
    if (selected in mechOrder) reached.add(mechOrder[selected]);
    if (selected === 'Hive Mind' || selected === 'The Perforators') reached.add('Hive Mind or Perforators');
    return reached;
  }

  return { ...catalog, stageOrder, phaseNames, atlasItems, isAtlasWeapon, classOptions, stageOptions, reachedStages };
}
