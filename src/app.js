function startAtlas() {
  const atlas = createAtlas(unpackCatalog(JSON.parse(document.querySelector('#catalog').textContent)));
  atlas.world = createWorld(atlas);
  const viewSwitch = document.querySelector('#views');
  const names = ['equipment', 'crafting', 'loadout'];
  const views = Object.fromEntries(names.map(name => [name, document.querySelector('#' + name + '-view')]));
  const buttons = Object.fromEntries(names.map(name => [name, document.querySelector('#view-' + name)]));

  function setView(name) {
    for (const key of names) {
      views[key].hidden = key !== name;
      buttons[key].setAttribute('aria-pressed', String(key === name));
    }
    if (name === 'crafting') crafting.render();
    loadout.viewChanged(name);
  }

  const crafting = createCraftingView(atlas, {
    openGuide() {
      if (views.crafting.hidden) {
        setView('crafting');
        viewSwitch.scrollIntoView?.({ block: 'start' });
      }
    },
    showInAtlas(owner) {
      setView('equipment');
      equipment.showInAtlas(owner);
      viewSwitch.scrollIntoView?.({ block: 'start' });
    },
  });
  const loadout = createLoadoutView(atlas, { equipmentRecipes: crafting.equipmentRecipes, equipmentClass: () => equipment.selectedClass(), setView });
  const equipment = createEquipmentView(atlas, {
    recipeDropdown: crafting.recipeDropdown,
    equipItem: loadout.equipItem,
  });

  atlas.world.listen(() => {
    equipment.render();
    crafting.worldChanged();
    loadout.worldChanged();
  });
  for (const name of names) buttons[name].addEventListener('click', () => setView(name));
  const guide = document.querySelector('#guide');
  document.querySelector('#notes').addEventListener('click', () => guide.showModal());
  guide.querySelector('.close').addEventListener('click', () => guide.close());
  setView('equipment');
}

startAtlas();
