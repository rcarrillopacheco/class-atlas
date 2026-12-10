function createLoadoutView(atlas, { equipmentClass, setView }) {
  const { loadout, classes, registry, phases, phaseNames, stageOrder, stageOptions, reachedStages, classOptions } = atlas;
  const calculator = createStatCalculator(loadout);
  const { modifiersFor, totals, finalStats } = calculator;
  const loadoutClass = document.querySelector('#loadout-class'), loadoutStage = document.querySelector('#loadout-stage');
  const loadoutWeapon = document.querySelector('#loadout-weapon'), loadoutModifier = document.querySelector('#loadout-modifier');
  const loadoutArmor = document.querySelector('#loadout-armor'), loadoutHead = document.querySelector('#loadout-head');
  const headField = document.querySelector('#loadout-head-field');
  const loadoutSort = document.querySelector('#loadout-sort');
  loadoutClass.replaceChildren(...classOptions());
  stageOptions(loadoutStage, 'Any milestone');
  const modifierById = new Map(loadout.modifiers.map(modifier => [modifier.id, modifier]));
  const { renderResult, renderBonuses, renderCompare } = createLoadoutResults(atlas, calculator, id => {
    loadoutModifier.value = id;
    renderLoadout();
  });

  function prepareLoadout() {
    if (loadoutClass.dataset.ready) return false;
    loadoutClass.dataset.ready = 'true';
    loadoutClass.value = equipmentClass();
    return true;
  }

  function loadoutItems(kind, table) {
    const reached = reachedStages(loadoutStage.value);
    return classes[loadoutClass.value][kind].filter(item => table[item.name] && (!reached || reached.has(item.stage)));
  }
  function loadoutOptions(select, items, groups, groupKey, first) {
    select.replaceChildren(...(first ? [first] : []));
    const option = item => new Option(item.name, item.name);
    if (loadoutSort.value === 'name') {
      select.append(...[...items].sort(byName).map(option));
      return;
    }
    for (const name of groups) {
      const rows = items.filter(item => item[groupKey] === name);
      if (!rows.length) continue;
      const group = document.createElement('optgroup');
      group.label = name;
      group.append(...rows.map(option));
      select.append(group);
    }
  }
  const loadoutWeaponItem = () => classes[loadoutClass.value].weapons.find(item => item.name === loadoutWeapon.value && loadout.weapons[item.name]);
  // keepHead keeps the chosen headpiece when the armor set stays the same.
  function fillLoadout(keepHead = true, { weapon: preferredWeapon = loadoutWeapon.value, armor: preferredArmor = loadoutArmor.value } = {}) {
    const weapons = loadoutItems('weapons', loadout.weapons), armor = loadoutItems('armor', loadout.armor);
    const previousArmor = loadoutArmor.value;
    loadoutOptions(loadoutWeapon, weapons, stageOrder, 'stage');
    loadoutWeapon.value = weapons.some(item => item.name === preferredWeapon) ? preferredWeapon : weapons[0]?.name || '';
    loadoutOptions(loadoutArmor, armor, stageOrder, 'stage', new Option('No armor', ''));
    loadoutArmor.value = armor.some(item => item.name === preferredArmor) ? preferredArmor : '';
    document.querySelector('#loadout-summary').textContent = weapons.length + ' weapons and ' + armor.length + ' armor choices';
    fillModifiers();
    fillHeads(keepHead && loadoutArmor.value === previousArmor);
    equipped = equipped.map(name => name && phaseAllowed(accessoryByName.get(name)) ? name : '');
    renderSlots();
    renderLoadout();
  }
  function fillModifiers() {
    const weapon = loadoutWeaponItem();
    const previous = modifierById.get(loadoutModifier.value)?.name;
    const options = weapon ? modifiersFor(loadout.weapons[weapon.name]) : [];
    loadoutModifier.replaceChildren(new Option(weapon && !options.length ? 'Cannot have modifiers' : 'No modifier', ''),
      ...options.map(modifier => new Option(modifier.name + ' · ' + modifierSummary(modifier), modifier.id)));
    loadoutModifier.value = options.find(modifier => modifier.name === previous)?.id || '';
    loadoutModifier.disabled = !options.length;
  }
  // Effects that belong to one damage class without naming it, such as mana for magic.
  const classExtras = { magic: ['manaMax', 'manaCost'], summon: ['minions', 'sentries', 'speed.whip', 'whipRange'], ranged: ['ammoSave'],
    rogue: ['stealth', 'velocity.rogue'], melee: ['speed.melee'] };
  const loadoutType = () => {
    const weapon = loadoutWeaponItem();
    return weapon ? loadout.weapons[weapon.name].damageType : registry[loadoutClass.value].damageType;
  };
  // Multi-class sets open on the headpiece that suits the weapon's damage class.
  function suitedVariant(variants) {
    const type = loadoutType();
    const score = variant => Object.entries(variant.effects).filter(([, value]) => value > 0)
      .reduce((sum, [key]) => sum + (key.endsWith('.' + type) ? 3 : 0) + (classExtras[type].includes(key) ? 1 : 0), 0);
    return variants.reduce((best, variant, i) => score(variant) > score(variants[best]) ? i : best, 0);
  }
  function fillHeads(keep) {
    const variants = loadout.armor[loadoutArmor.value]?.variants || [];
    const previous = loadoutHead.value;
    headField.hidden = variants.length < 2;
    loadoutHead.replaceChildren(...variants.map((variant, i) => new Option(variant.name || 'Full set', String(i))));
    loadoutHead.value = keep && Number(previous) < variants.length && previous !== '' ? previous : String(suitedVariant(variants));
  }
  function currentArmor() {
    const entry = loadout.armor[loadoutArmor.value];
    return entry ? { name: loadoutArmor.value, entry, variant: entry.variants[Number(loadoutHead.value) || 0] } : null;
  }

  // Accessories use the same effect keys as armor, so their bonuses add to the same totals. Each one can be
  // equipped once, and only one pair of wings at a time, as in the game.
  const accessoryByName = new Map(loadout.accessories.map(item => [item.name, item]));
  const slotCount = document.querySelector('#accessory-slots'), relevantOnly = document.querySelector('#accessory-relevant');
  const slotList = document.querySelector('#accessory-list');
  const dockTarget = document.querySelector('#dock-target');
  const dockStatus = document.querySelector('#dock-status'), dockEditor = document.querySelector('#dock-editor');
  const dockReturn = document.querySelector('#dock-return');
  const dockWeapon = document.querySelector('#dock-weapon'), dockAccessories = document.querySelector('#dock-accessories');
  const dockArmor = document.querySelector('#dock-armor');
  let equipmentScroll = 0;
  let equipped = [];
  const accessoryCapacity = () => Number(slotCount.value) || 5;
  function updateDock(weapon) {
    const count = accessoryCapacity(), filled = equipped.filter(Boolean).length;
    dockWeapon.textContent = weapon?.name || 'No weapon selected';
    dockArmor.textContent = loadoutArmor.value || 'No armor';
    dockAccessories.textContent = filled + ' of ' + count + ' accessories';
    const previousTarget = dockTarget.value;
    dockTarget.replaceChildren(new Option(filled === count ? 'All slots full' : 'First empty slot', ''),
      ...Array.from({ length: count }, (_, i) => new Option('Slot ' + (i + 1) + ' · ' + (equipped[i] || 'Empty'), String(i))));
    dockTarget.value = previousTarget && Number(previousTarget) < count ? previousTarget : '';
  }
  function equipItem(item) {
    if (item.phase) return equipAccessory(item);
    prepareLoadout();
    const classChanged = loadoutClass.value !== equipmentClass();
    loadoutClass.value = equipmentClass();
    const reached = reachedStages(loadoutStage.value);
    const later = reached && !reached.has(item.stage);
    if (later) loadoutStage.value = item.stage;
    fillLoadout(!classChanged, atlas.isAtlasWeapon(item) ? { weapon: item.name } : { armor: item.name });
    dockStatus.textContent = 'Equipped ' + item.name + (later ? '. Loadout milestone moved to ' + item.stage : '') + '.';
  }
  function equipAccessory(item) {
    const existing = equipped.indexOf(item.name);
    if (existing >= 0) {
      dockStatus.textContent = item.name + ' is already in slot ' + (existing + 1) + '.';
      return;
    }
    const slots = Array.from({ length: accessoryCapacity() }, (_, i) => equipped[i] || '');
    const target = dockTarget.value === '' ? slots.indexOf('') : Number(dockTarget.value);
    if (target < 0) {
      dockStatus.textContent = 'All accessory slots are full. Choose a slot to replace.';
      return;
    }
    if (item.wings && slots.some((name, i) => i !== target && accessoryByName.get(name)?.wings)) {
      dockStatus.textContent = 'Only one pair of wings can be equipped. Choose the slot that holds your wings.';
      return;
    }
    const firstVisit = prepareLoadout();
    const later = !phaseAllowed(item);
    if (later) loadoutStage.value = phases[item.phase][0];
    slots[target] = item.name;
    equipped = slots;
    dockTarget.value = '';
    fillLoadout(!firstVisit);
    dockStatus.textContent = 'Equipped ' + item.name + ' in slot ' + (target + 1) +
      (later ? '. Loadout milestone moved to ' + loadoutStage.value : '') + '.';
  }
  // Accessories have a game phase rather than a milestone, so a milestone allows its whole phase.
  function phaseAllowed(item) {
    if (!item) return false;
    const phase = phaseNames.find(name => phases[name].includes(loadoutStage.value));
    return !phase || phaseNames.indexOf(item.phase) <= phaseNames.indexOf(phase);
  }
  const classWords = { melee: /\bmelee\b/i, ranged: /\branged\b|\barrows?\b|\bbullets?\b|\bammo/i, magic: /\bmagic\b|\bmana\b/i,
    summon: /summon|minion|sentr|\bwhips?\b/i, rogue: /\brogue\b|stealth/i };
  // An accessory suits the weapon when it changes the weapon's numbers or concerns its damage class.
  function suitsWeapon(item, probe, type) {
    const keys = Object.keys(item.effects);
    return keys.some(key => (probe && affectsWeapon(key, probe)) || key.endsWith('.' + type) || classExtras[type].includes(key)) ||
      item.notes.some(note => classWords[type].test(note));
  }
  function renderSlots(focus = -1) {
    const count = accessoryCapacity();
    equipped = Array.from({ length: count }, (_, i) => equipped[i] || '');
    const weapon = loadoutWeaponItem(), type = loadoutType();
    const probe = weapon ? finalStats(weapon, null, {}) : null;
    slotList.replaceChildren();
    const selects = equipped.map((name, i) => {
      const chosen = accessoryByName.get(name);
      const wingsElsewhere = equipped.some((other, j) => j !== i && accessoryByName.get(other)?.wings);
      const options = loadout.accessories.filter(item => item.name === name || (phaseAllowed(item) && !equipped.includes(item.name) &&
        !(item.wings && wingsElsewhere) && (!relevantOnly.checked || suitsWeapon(item, probe, type))));
      const select = element('select');
      select.id = 'accessory-slot-' + (i + 1);
      loadoutOptions(select, options, phaseNames, 'phase', new Option('Empty', ''));
      select.value = name;
      select.addEventListener('change', () => { equipped[i] = select.value; renderSlots(i); renderLoadout(); });
      const label = element('label', null, 'Slot ' + (i + 1));
      label.htmlFor = select.id;
      const control = element('div', 'control select');
      control.append(select);
      const body = element('div', 'slot-body');
      body.append(label, control);
      if (chosen) body.append(element('p', 'slot-effects', accessorySummary(chosen)));
      const slot = element('div', 'slot' + (chosen ? ' filled' : ''));
      slot.dataset.slot = String(i + 1);
      slot.append(chosen ? icon({ label: chosen.name, sprite: chosen.sprite }, 'tile') : element('span', 'tile empty-slot'), body);
      slotList.append(slot);
      return select;
    });
    if (focus >= 0) selects[focus].focus();
  }

  function renderLoadout() {
    const weapon = loadoutWeaponItem(), armor = currentArmor();
    updateDock(weapon);
    const accessories = equipped.map(name => accessoryByName.get(name)).filter(Boolean);
    const effects = totals([...(armor ? [armor.variant.effects] : []), ...accessories.map(item => item.effects)]);
    const modifier = modifierById.get(loadoutModifier.value);
    const result = weapon ? finalStats(weapon, modifier, effects) : null;
    renderResult(weapon, modifier, result);
    renderBonuses(armor, accessories, effects, result);
    renderCompare(weapon, modifier, effects);
  }

  function viewChanged(name) {
    if (name === 'loadout' && prepareLoadout()) fillLoadout(false);
    if (name !== 'equipment') dockStatus.textContent = '';
    if (name !== 'loadout' && !dockReturn.hidden) {
      dockReturn.hidden = true;
      if (name === 'equipment') {
        dockEditor.focus({ preventScroll: true });
        if (document.scrollingElement) document.scrollingElement.scrollTop = equipmentScroll;
      }
    }
  }

  loadoutClass.addEventListener('change', () => fillLoadout(false));
  loadoutStage.addEventListener('change', () => fillLoadout());
  loadoutSort.addEventListener('change', () => fillLoadout());
  loadoutWeapon.addEventListener('change', () => { fillModifiers(); renderSlots(); renderLoadout(); });
  loadoutModifier.addEventListener('change', renderLoadout);
  loadoutArmor.addEventListener('change', () => { fillHeads(false); renderLoadout(); });
  loadoutHead.addEventListener('change', renderLoadout);
  slotCount.addEventListener('change', () => { renderSlots(); renderLoadout(); });
  relevantOnly.addEventListener('change', () => renderSlots());
  dockEditor.addEventListener('click', () => {
    equipmentScroll = document.scrollingElement?.scrollTop || 0;
    dockReturn.hidden = false;
    setView('loadout');
    dockReturn.focus();
  });
  dockReturn.addEventListener('click', () => setView('equipment'));
  dockReturn.hidden = true;
  updateDock();

  return { equipItem, viewChanged };
}
