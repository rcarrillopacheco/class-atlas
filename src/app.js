function startAtlas() {
  const atlas = createAtlas(unpackCatalog(JSON.parse(document.querySelector('#catalog').textContent)));
  atlas.world = createWorld(atlas);
  atlas.browse = createBrowse(atlas);
  const viewSwitch = document.querySelector('#views');
  const names = ['equipment', 'crafting', 'loadout'];
  const views = Object.fromEntries(names.map(name => [name, document.querySelector('#' + name + '-view')]));
  const buttons = Object.fromEntries(names.map(name => [name, document.querySelector('#view-' + name)]));

  const scroll = new Map();
  let current;
  function setView(name) {
    if (current && document.scrollingElement) scroll.set(current, document.scrollingElement.scrollTop);
    current = name;
    for (const key of names) {
      views[key].hidden = key !== name;
      buttons[key].setAttribute('aria-pressed', String(key === name));
    }
    atlas.browse.enter(name);
    if (name === 'equipment') equipment.refreshBadges();
    if (name === 'crafting') crafting.render();
    loadout.viewChanged(name);
    if (document.scrollingElement) document.scrollingElement.scrollTop = scroll.get(name) || 0;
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
    isEquipped: loadout.isEquipped,
    relevantAccessory: loadout.relevantAccessory,
  });

  atlas.planner = createPlanner(atlas,loadout,crafting,setView);
  atlas.browse.connect();
  atlas.world.listen(() => {
    atlas.browse.profile();
    equipment.render();
    crafting.worldChanged();
    loadout.worldChanged();
  });
  for (const name of names) buttons[name].addEventListener('click', () => setView(name));
  const guide = document.querySelector('#guide');
  document.querySelector('#notes').addEventListener('click', () => guide.showModal());
  guide.querySelector('.close').addEventListener('click', () => guide.close());
  setView('equipment');
  atlas.planner.start();
}

startAtlas();
