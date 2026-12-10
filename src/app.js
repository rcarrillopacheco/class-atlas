function startAtlas() {
  const atlas = createAtlas(JSON.parse(document.querySelector('#catalog').textContent));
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
  const loadout = createLoadoutView(atlas, { equipmentClass: () => equipment.selectedClass(), setView });
  const equipment = createEquipmentView(atlas, {
    recipeDropdown: crafting.recipeDropdown,
    equipWeapon: loadout.equipWeapon,
    equipAccessory: loadout.equipAccessory,
  });

  for (const name of names) buttons[name].addEventListener('click', () => setView(name));
  const guide = document.querySelector('#guide');
  document.querySelector('#notes').addEventListener('click', () => guide.showModal());
  guide.querySelector('.close').addEventListener('click', () => guide.close());
  setView('equipment');
}

startAtlas();
