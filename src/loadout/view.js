function createLoadoutView(atlas, { equipmentClass, setView, equipmentRecipes }) {
  const { loadout, classes, registry, phases, phaseNames, stageOrder, stageOptions, reachedStages, classOptions } = atlas;
  const byClass = Object.fromEntries(Object.entries(classes).map(([id, group]) => [id, {
    weapons: new Map(group.weapons.map(item => [item.name, item])),
    armor: new Map(group.armor.map(item => [item.name, item]))
  }]));
  const ammoGear = new Map(loadout.supplies.filter(item => item.kind === 'Ammunition').map(item => [item.gameId, item]));
  const ammoByType = groupItems(Object.values(loadout.ammunition).sort(byName), item => item.ammo);
  const ammoSelect = document.querySelector('#loadout-ammo');
  const calculator = createStatCalculator(loadout, () => ammoSelect.value);
  function fillAmmo(weapon) {
    const category = weapon && loadout.weapons[weapon.name].usesAmmo;
    const previous = ammoSelect.value;
    const choices = ammoByType.get(category) || [];
    const options = choices.map(item => {
      const route = atlas.world.active() ? ' · ' + atlas.world.status(ammoGear.get(item.id)) : '';
      return new Option(item.name + (item.damage > 0 ? ' · +' + item.damage + ' damage' : '') + route, item.id);
    });
    ammoSelect.replaceChildren(new Option('Base weapon only', ''), ...options);
    ammoSelect.value = choices.some(item => item.id === previous) ? previous : '';
    document.querySelector('#loadout-ammo-field').hidden = !category;
  }
  const { modifiersFor, totals, finalStats } = calculator;
  const loadoutClass = document.querySelector('#loadout-class'), loadoutStage = document.querySelector('#loadout-stage');
  const loadoutPhase = document.querySelector('#loadout-phase');
  const loadoutWeapon = document.querySelector('#loadout-weapon'), loadoutModifier = document.querySelector('#loadout-modifier');
  const loadoutArmor = document.querySelector('#loadout-armor'), loadoutHead = document.querySelector('#loadout-head');
  const headField = document.querySelector('#loadout-head-field');
  const loadoutSort = document.querySelector('#loadout-sort');
  const weaponButton = document.querySelector('#loadout-weapon-button'), modifierButton = document.querySelector('#loadout-modifier-button');
  const armorButton = document.querySelector('#loadout-armor-button');
  loadoutClass.replaceChildren(...classOptions());
  loadoutPhase.replaceChildren(new Option('All phases', ''), ...phaseNames.map(name => new Option(name, name)));
  const modifierById = new Map(loadout.modifiers.map(modifier => [modifier.id, modifier]));
  const picker = createPicker();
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

  // Progress. The phase narrows weapons and armor to that part of the game, and the milestone caps the range. Without
  // a milestone the cap is the end of the phase. Accessories carry over between phases, so only the cap limits them.
  const phaseOf = stage => phaseNames.find(name => phases[name].includes(stage));
  const progressCap = () => loadoutStage.value || (loadoutPhase.value ? phases[loadoutPhase.value].at(-1) : '');
  function stageChoices() {
    const phase = loadoutPhase.value, keep = loadoutStage.value;
    if (phase) loadoutStage.replaceChildren(new Option('End of ' + phase, ''), ...phases[phase].map(name => new Option(name, name)));
    else stageOptions(loadoutStage, 'Any milestone');
    loadoutStage.value = !phase || phases[phase].includes(keep) ? keep : '';
  }
  stageChoices();
  // Brings an equipped item's milestone into range. A later milestone moves the cap, and one outside the phase shows
  // every phase, so nothing already equipped drops out. Returns the note for the status line.
  function reveal(stage) {
    if (!stage) {
      loadoutPhase.value = '';
      stageChoices();
      loadoutStage.value = '';
      return '. Loadout now shows every phase because this unlock is unverified';
    }
    const cap = progressCap(), reached = reachedStages(cap);
    const later = Boolean(reached && !reached.has(stage));
    const outside = Boolean(loadoutPhase.value && !phases[loadoutPhase.value].includes(stage));
    if (outside) {
      loadoutPhase.value = '';
      stageChoices();
      loadoutStage.value = cap;
    }
    if (later) loadoutStage.value = stage;
    return (later ? '. Loadout milestone moved to ' + stage : '') + (outside ? (later ? ', with every phase shown' : '. Loadout now shows every phase') : '');
  }

  function loadoutItems(kind, table) {
    const reached = reachedStages(progressCap()), phase = loadoutPhase.value;
    const selected = kind === 'weapons' ? loadoutWeapon.value : loadoutArmor.value;
    return classes[loadoutClass.value][kind].filter(item => table[item.name] && (!reached || reached.has(item.stage)) &&
      (item.name === selected || atlas.world.allows(item)) &&
      (!phase || phases[phase].includes(item.stage)));
  }
  function loadoutOptions(select, items, groups, groupKey, first) {
    select.replaceChildren(...(first ? [first] : []));
    const option = item => new Option(item.name, item.name);
    if (loadoutSort.value === 'name') {
      select.append(...[...items].sort(byName).map(option));
      return;
    }
    const byGroup = groupItems(items, item => item[groupKey]);
    for (const name of groups) {
      const rows = byGroup.get(name);
      if (!rows) continue;
      const group = document.createElement('optgroup');
      group.label = name;
      group.append(...rows.map(option));
      select.append(group);
    }
  }
  const loadoutWeaponItem = () => byClass[loadoutClass.value].weapons.get(loadoutWeapon.value);
  // keepHead keeps the chosen headpiece when the armor set stays the same.
  function fillLoadout(keepHead = true, { weapon: preferredWeapon = loadoutWeapon.value, armor: preferredArmor = loadoutArmor.value } = {}) {
    const weapons = loadoutItems('weapons', loadout.weapons), armor = loadoutItems('armor', loadout.armor);
    const previousArmor = loadoutArmor.value;
    loadoutOptions(loadoutWeapon, weapons, stageOrder, 'stage');
    loadoutWeapon.value = weapons.some(item => item.name === preferredWeapon) ? preferredWeapon : weapons[0]?.name || '';
    loadoutOptions(loadoutArmor, armor, stageOrder, 'stage', new Option('No armor', ''));
    loadoutArmor.value = armor.some(item => item.name === preferredArmor) ? preferredArmor : '';
    document.querySelector('#loadout-summary').textContent = weapons.length + ' weapons and ' + armor.length + ' armor choices' +
      (loadoutPhase.value ? ' in ' + loadoutPhase.value : '');
    fillModifiers();
    fillHeads(keepHead && loadoutArmor.value === previousArmor);
    equipped = equipped.map(name => name && phaseAllowed(accessoryByName.get(name)) ? name : '');
    renderSlots();
    renderLoadout();
  }
  function fillModifiers() {
    const weapon = loadoutWeaponItem();
    fillAmmo(weapon);
    const previous = loadoutModifier.value;
    const options = weapon ? modifiersFor(loadout.weapons[weapon.name]) : [];
    loadoutModifier.replaceChildren(new Option(weapon && !options.length ? 'Cannot have modifiers' : 'No modifier', ''),
      ...options.map(modifier => new Option(modifier.name + ' · ' + modifierSummary(modifier), modifier.id)));
    loadoutModifier.value = options.some(modifier => modifier.id === previous) ? previous : '';
    loadoutModifier.disabled = !options.length;
  }
  // Effects that belong to one damage class without naming it, such as mana for magic.
  const classExtras = { magic: ['manaMax', 'manaCost'], summon: ['minions', 'sentries', 'speed.whip', 'whipRange'], ranged: ['ammoSave'],
    rogue: ['stealth', 'velocity.rogue'], melee: ['speed.melee'], average: [] };
  const loadoutType = () => {
    const weapon = loadoutWeaponItem();
    return weapon ? loadout.weapons[weapon.name].damageType : registry[loadoutClass.value].damageType;
  };
  // Multi-class sets open on the headpiece that suits the weapon's damage class.
  function suitedVariant(variants) {
    if (atlas.world.active() && variants.some(v => v.requires)) {
      const available = variants.findIndex(v => v.requires.every(atlas.world.route));
      return available >= 0 ? available : variants.reduce((best, v, i) =>
        v.requires.length < variants[best].requires.length ? i : best, 0);
    }
    const type = loadoutType();
    const score = variant => Object.entries(variant.effects).filter(([, value]) => value > 0)
      .reduce((sum, [key]) => sum + (key.endsWith('.' + type) ? 3 : 0) + (classExtras[type].includes(key) ? 1 : 0), 0);
    return variants.reduce((best, variant, i) => score(variant) > score(variants[best]) ? i : best, 0);
  }
  function fillHeads(keep) {
    const variants = loadout.armor[loadoutArmor.value]?.variants || [];
    const previous = loadoutHead.value;
    headField.hidden = variants.length < 2;
    document.querySelector('#loadout-head-label').textContent = variants.some(v => v.requires) ? 'Equipment' : 'Armor variant';
    loadoutHead.replaceChildren(...variants.map((variant, i) => new Option(variant.name || 'Full set', String(i))));
    loadoutHead.value = keep && Number(previous) < variants.length && previous !== '' ? previous : String(suitedVariant(variants));
  }
  function currentArmor() {
    const entry = loadout.armor[loadoutArmor.value];
    return entry ? { name: loadoutArmor.value, entry, variant: entry.variants[Number(loadoutHead.value) || 0] } : null;
  }

  // Accessories use the same effect keys as armor, so their bonuses add to the same totals. Each one can be
  // equipped once, and only one pair of wings at a time, as in the game.
  const prefixes = new Map();
  const accessoryByName = new Map(loadout.accessories.map(item => [item.name, item]));
  const slotCount = document.querySelector('#accessory-slots'), relevantOnly = document.querySelector('#accessory-relevant');
  const slotList = document.querySelector('#accessory-list'), suggestionBox = document.querySelector('#accessory-suggestions');
  const dockTarget = document.querySelector('#dock-target');
  const dockStatus = document.querySelector('#dock-status'), dockEditor = document.querySelector('#dock-editor');
  const dockReturn = document.querySelector('#dock-return');
  const dockWeapon = document.querySelector('#dock-weapon'), dockAccessories = document.querySelector('#dock-accessories');
  const dockArmor = document.querySelector('#dock-armor');
  let equipmentScroll = 0;
  let equipped = [], slotSelects = [], slotButtons = [], suggestionButtons = [];
  slotCount.replaceChildren(...['5', '6', '7'].map(count => new Option(count, count)));
  slotCount.value = '5';
  const accessoryCapacity = () => atlas.world.active() ? atlas.world.accessorySlots() : Number(slotCount.value) || 5;
  const inactive = new Map();
  function resizeSlots(count) {
    const world = atlas.world.active();
    document.querySelector('#manual-slots').hidden = world;
    document.querySelector('#accessory-slots-hint').textContent = world
      ? count + ' active slots. Set character upgrades in My World. Locked slots contribute no bonuses.'
      : 'Choose a slot count for comparison. Equip an accessory to choose its modifier.';
    for (let i = count; i < equipped.length; i++) {
      if (equipped[i]) inactive.set(i, equipped[i]);
    }
    equipped = Array.from({ length: count }, (_, i) => equipped[i] || '');
    const list = document.querySelector('#inactive-accessories');
    list.replaceChildren();
    for (const [i, name] of inactive) {
      const item = accessoryByName.get(name);
      if (equipped.includes(name)) {
        inactive.delete(i);
        continue;
      }
      const blocked = i >= count ? 'locked' : equipped[i] ? 'occupied' : !phaseAllowed(item) ? 'outside phase' :
        conflict(item) ? 'incompatible' : '';
      if (!blocked) {
        equipped[i] = name;
        inactive.delete(i);
        continue;
      }
      const remove = element('button', 'slot-remove-inactive', 'Remove ' + name + ' (slot ' + (i + 1) + ' ' + blocked + ')');
      remove.type = 'button';
      remove.addEventListener('click', () => { inactive.delete(i); renderSlots(); renderLoadout(); });
      list.append(remove);
    }
  }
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
    const moved = reveal(item.stage);
    fillLoadout(!classChanged, atlas.isAtlasWeapon(item) ? { weapon: item.name } : { armor: item.name });
    dockStatus.textContent = 'Equipped ' + item.name + moved + '.';
  }
  function conflict(item, replacing = -1) {
    return equipped.find((name, i) => {
      if (!name || i === replacing) return false;
      const other = accessoryByName.get(name);
      return item.gameId === other.gameId || (item.wings && other.wings) || item.conflicts?.includes(other.gameId);
    });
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
    const blockedBy = conflict(item, target);
    if (blockedBy) {
      dockStatus.textContent = item.name + ' cannot be equipped with ' + blockedBy +
        '. Choose slot ' + (equipped.indexOf(blockedBy) + 1) + ' to replace it.';
      return;
    }
    const firstVisit = prepareLoadout();
    const moved = phaseAllowed(item) ? '' : reveal(item.stage || phases[item.phase]?.[0] || '');
    slots[target] = item.name;
    equipped = slots;
    dockTarget.value = '';
    fillLoadout(!firstVisit);
    dockStatus.textContent = 'Equipped ' + item.name + ' in slot ' + (target + 1) + moved + '.';
  }
  // Recordings depend on tracks and have no fixed milestone.
  function phaseAllowed(item) {
    if (!item) return false;
    if (item.stage && progressCap()) return reachedStages(progressCap()).has(item.stage);
    if (item.phase === 'Music tracks') return !progressCap();
    const phase = phaseOf(progressCap());
    return !phase || phaseNames.indexOf(item.phase) <= phaseNames.indexOf(phase);
  }
  const classWords = { melee: /\bmelee\b/i, ranged: /\branged\b|\barrows?\b|\bbullets?\b|\bammo/i, magic: /\bmagic\b|\bmana\b/i,
    summon: /summon|minion|sentr|\bwhips?\b/i, rogue: /\brogue\b|stealth/i };
  // An accessory suits the weapon when it changes the weapon's numbers or concerns its damage class.
  function suitsWeapon(item, probe, type) {
    const keys = Object.keys(item.effects);
    return keys.some(key => (probe && affectsWeapon(key, probe)) || key.endsWith('.' + type) || classExtras[type].includes(key)) ||
      item.notes.some(note => classWords[type]?.test(note));
  }
  function renderSlots(focus = -1) {
    const count = accessoryCapacity();
    resizeSlots(count);
    const activeIds = new Set([...equipped, ...inactive.values()].map(name => accessoryByName.get(name)?.gameId));
    for (const id of prefixes.keys()) if (!activeIds.has(id)) prefixes.delete(id);
    const weapon = loadoutWeaponItem(), type = loadoutType();
    const probe = weapon ? finalStats(weapon, null, {}) : null;
    slotList.replaceChildren();
    slotButtons = [];
    slotSelects = equipped.map((name, i) => {
      const chosen = accessoryByName.get(name);

      const options = loadout.accessories.filter(item => item.name === name || (phaseAllowed(item) && atlas.world.allows(item) &&
        !conflict(item, i) && (!relevantOnly.checked || suitsWeapon(item, probe, type))));
      const select = element('select');
      select.id = 'accessory-slot-' + (i + 1);
      select.hidden = true;
      loadoutOptions(select, options, [...phaseNames, 'Music tracks'], 'phase', new Option('Empty', ''));
      select.value = name;
      select.addEventListener('change', () => {
        const next = accessoryByName.get(select.value);
        if (next && conflict(next, i)) { select.value = name; return; }
        equipped[i] = select.value;
        renderSlots(i);
        renderLoadout();
      });
      const button = element('button', 'slot-button');
      button.type = 'button';
      button.setAttribute('aria-haspopup', 'dialog');
      button.setAttribute('aria-label', 'Slot ' + (i + 1) + ', ' + (chosen ? chosen.name : 'empty') + '. Choose an accessory');
      const body = element('span', 'slot-body');
      body.append(element('span', 'slot-label', 'Slot ' + (i + 1)), element('span', 'slot-name', chosen ? chosen.name : 'Choose an accessory'));
      if (chosen) body.append(element('span', 'slot-effects', accessorySummary(chosen)));
      button.append(chosen ? icon({ label: chosen.name, sprite: chosen.sprite }, 'tile') : element('span', 'tile empty-slot'), body);
      button.addEventListener('click', () => openSlot(i));
      const slot = element('div', 'slot' + (chosen ? ' filled' : ''));
      slot.dataset.slot = String(i + 1);
      slot.append(button);
      if (chosen) {
        const remove = element('button', 'slot-remove', '×');
        remove.type = 'button';
        remove.setAttribute('aria-label', 'Remove ' + chosen.name + ' from slot ' + (i + 1));
        remove.addEventListener('click', () => pick(select, ''));
        slot.append(remove);
        const choices = loadout.accessoryPrefixes.filter(prefix => !prefix.excludedIds.includes(chosen.gameId));
        if (choices.length) {
          const field = element('div', 'control select slot-prefix');
          const input = element('select');
          input.id = 'accessory-prefix-' + (i + 1);
          input.setAttribute('aria-label', 'Modifier for ' + chosen.name);
          input.replaceChildren(new Option('No modifier', ''), ...choices.map(prefix =>
            new Option(prefix.name + ' · ' + accessorySummary(prefix), prefix.id)));
          input.value = prefixes.get(chosen.gameId)?.id || '';
          input.addEventListener('change', () => {
            const prefix = choices.find(row => row.id === input.value);
            if (prefix) prefixes.set(chosen.gameId, prefix);
            else prefixes.delete(chosen.gameId);
            renderLoadout();
          });
          field.append(input);
          slot.append(field);
        }
      }
      slot.append(select);
      slotList.append(slot);
      slotButtons.push(button);
      return select;
    });
    if (focus >= 0) slotButtons[focus].focus();
  }

  // What-if estimates for the choosers and suggestions, using the current choices for everything not being swapped.
  const scoreOf = result => result.estimate ?? result.damage;
  const scoreText = result => result.estimate !== null ? Math.round(result.estimate) + ' DPS' : result.damage + ' damage per hit';
  const gloves = new Set(['FeralClaws', 'PowerGlove', 'BerserkerGlove', 'MechanicalGlove',
    'FireGauntlet', 'CalamityMod/ElementalGauntlet']);
  const knockbackGloves = new Set(['TitanGlove', 'PowerGlove', 'BerserkerGlove', 'MechanicalGlove',
    'FireGauntlet', 'CalamityMod/ElementalGauntlet']);
  const knuckles = new Set(['FleshKnuckles', 'BerserkerGlove', 'HeroShield']);
  function accessoryContributions(names) {
    const items = names.map(name => accessoryByName.get(name)).filter(Boolean);
    const strongest = items.filter(item => gloves.has(item.gameId))
      .sort((a, b) => b.effects['speed.melee'] - a.effects['speed.melee'])[0];
    const trueMeleeGlove = items.filter(item => knockbackGloves.has(item.gameId))
      .sort((a, b) => b.effects['damage.trueMelee'] - a.effects['damage.trueMelee'])[0];
    const quiver = items.find(item => item.effects.arrowSave);
    const lifeSource = items.find(item => knuckles.has(item.gameId));
    const hasStone = items.some(item => item.gameId === 'CelestialStone');
    return items.map(item => {
      if (item.effects.arrowSave && item !== quiver) {
        const effects = { ...item.effects };
        delete effects.arrowSave;
        return { ...item, effects };
      }
      const skipSpeed = gloves.has(item.gameId) && item !== strongest;
      const skipDamage = knockbackGloves.has(item.gameId) && item !== trueMeleeGlove;
      const skipLife = knuckles.has(item.gameId) && item !== lifeSource;
      if (skipSpeed || skipDamage || skipLife) {
        const effects = { ...item.effects };
        const notes = [...item.notes];
        if (skipLife) {
          delete effects.lifeMax;
          notes.push('The shared 25 maximum life bonus is already counted from ' + lifeSource.name + '.');
        }
        if (skipSpeed) {
          delete effects['speed.melee'];
          notes.push('Only the strongest glove speed applies.');
        }
        if (skipDamage) {
          delete effects['damage.trueMelee'];
          notes.push('The shared true melee bonus is already counted.');
        }
        return { ...item, effects, notes };
      }
      if (hasStone && item.gameId === 'CelestialShell') {
        return { ...item, effects: { 'speed.melee': -10 }, notes: [
          ...item.notes.filter(note => !note.startsWith('+')),
          'Celestial Stone already grants the shared bonuses. Equipping both reduces melee speed by 10%.'
        ] };
      }
      return item;
    });
  }
  function gearEffects({ armor = currentArmor()?.variant, accessories = equipped } = {}) {
    const effects = armor ? [armor.effects] : [];
    for (const item of accessoryContributions(accessories)) {
      effects.push(item.effects);
      const prefix = prefixes.get(item.gameId);
      if (prefix) effects.push(prefix.effects);
    }
    return totals(effects);
  }
  function estimate({ weapon = loadoutWeaponItem(), modifier = modifierById.get(loadoutModifier.value), effects = gearEffects() } = {}) {
    return weapon ? finalStats(weapon, modifier, effects) : null;
  }
  const scoreFor = choices => { const result = estimate(choices); return result ? scoreText(result) : ''; };

  function weaponInfo(name, withScore) {
    const item = byClass[loadoutClass.value].weapons.get(name);
    if (!item) return { label: 'No weapons obtainable yet', meta: 'Choose a later milestone', empty: true, disabled: true };
    const stats = loadout.weapons[name];
    return { label: name, sprite: item.sprite, meta: [item.kind, stats.damage + ' damage', withScore ? '' : item.stage].filter(Boolean).join(' · '),
      score: withScore ? scoreFor({ weapon: item, modifier: null }) : '' };
  }
  function modifierInfo(id, withScore) {
    const modifier = modifierById.get(id);
    if (!modifier) return { label: loadoutModifier.disabled ? 'Cannot have modifiers' : 'No modifier', meta: 'Base stats', disabled: loadoutModifier.disabled,
      score: withScore ? scoreFor({ modifier: null }) : '' };
    return { label: modifier.name, meta: modifierSummary(modifier), score: withScore ? scoreFor({ modifier }) : '' };
  }
  function armorInfo(name, withScore) {
    const entry = loadout.armor[name];
    if (!entry) return { label: 'No armor', meta: 'No set bonus', empty: true, score: withScore ? scoreFor({ effects: gearEffects({ armor: null }) }) : '' };
    const item = byClass[loadoutClass.value].armor.get(name);
    const variant = name === loadoutArmor.value ? currentArmor().variant : entry.variants[suitedVariant(entry.variants)];
    return { label: name, sprite: item?.sprite, meta: accessorySummary(variant) || 'Set bonus listed as text',
      score: withScore ? scoreFor({ effects: gearEffects({ armor: variant }) }) : '' };
  }
  function accessoryInfo(name, slot) {
    const item = accessoryByName.get(name);
    const accessories = equipped.map((other, i) => i === slot ? name : other);
    const score = scoreFor({ effects: gearEffects({ accessories }) });
    if (!item) return { label: 'Empty', meta: 'No accessory in this slot', empty: true, score };
    return { label: name, sprite: item.sprite, meta: accessorySummary(item), score };
  }
  const estimateNote = 'Estimates use the rest of your current loadout.';
  weaponButton.addEventListener('click', () => picker.open({ title: 'Choose a weapon', noun: 'weapon', nouns: 'weapons', sortable: true,
    select: () => loadoutWeapon, describe: option => weaponInfo(option.value, true), note: 'Estimates use your armor and accessories, without a modifier. Selected ammo applies to compatible weapons.' }));
  modifierButton.addEventListener('click', () => picker.open({ title: 'Choose a modifier', noun: 'modifier', nouns: 'modifiers',
    select: () => loadoutModifier, describe: option => modifierInfo(option.value, true), note: estimateNote }));
  armorButton.addEventListener('click', () => picker.open({ title: 'Choose armor', noun: 'armor set', nouns: 'armor sets', sortable: true,
    select: () => loadoutArmor, describe: option => armorInfo(option.value, true), note: estimateNote + ' Multi-class sets use the headpiece that suits the weapon.' }));
  function openSlot(i) {
    picker.open({ title: 'Choose an accessory for slot ' + (i + 1), noun: 'accessory', nouns: 'accessories', sortable: true,
      select: () => slotSelects[i], describe: option => accessoryInfo(option.value, i),
      note: estimateNote + (relevantOnly.checked ? ' Only accessories for this weapon’s class are listed.' : '') });
  }

  // Suggestions rank the accessories available at this point by how much each raises the weapon's estimate with the
  // current gear. Bonuses that are only text cannot be ranked, so they are left to the slot lists.
  function renderSuggestions(weapon, result) {
    suggestionBox.replaceChildren();
    suggestionButtons = [];
    suggestionBox.hidden = !weapon;
    if (!weapon) return;
    const base = scoreOf(result), free = equipped.indexOf(''), perSecond = result.estimate !== null;

    const ranked = loadout.accessories
      .filter(item => phaseAllowed(item) && atlas.world.allows(item) && !conflict(item) && Object.keys(item.effects).length)
      .map(item => ({ item, gain: base ? scoreOf(estimate({ effects: gearEffects({ accessories: [...equipped, item.name] }) })) / base - 1 : 0 }))
      .filter(entry => entry.gain >= 0.0005)
      .sort((a, b) => b.gain - a.gain || byName(a.item, b.item))
      .slice(0, 4);
    const head = element('div', 'suggestions-head');
    head.append(element('h4', null, 'Suggested for ' + weapon.name),
      element('p', null, (free < 0 ? 'All slots are full. Empty one to add a suggestion. ' : '') + 'Ranked by how much each raises ' +
        (perSecond ? 'the damage per second estimate' : 'damage per hit') + ' with your current gear. Bonuses shown only as text are not ranked.'));
    suggestionBox.append(head);
    if (!ranked.length) {
      suggestionBox.append(element('p', 'loadout-empty', 'No other accessory available at this point raises this weapon’s numbers.'));
      return;
    }
    const list = element('ul', 'suggestion-list');
    for (const { item, gain } of ranked) {
      const entry = element('li', 'suggestion');
      entry.dataset.accessory = item.name;
      const text = element('span', 'suggestion-text');
      const name = element('span', 'suggestion-name', item.name);
      name.title = accessorySummary(item);
      text.append(name, element('span', 'change up', signed(Math.round(gain * 1000) / 10, '%') + (perSecond ? ' DPS' : ' damage')));
      const add = element('button', 'suggestion-add', 'Add');
      add.type = 'button';
      add.disabled = free < 0;
      add.setAttribute('aria-label', 'Add ' + item.name + (free < 0 ? '' : ' to slot ' + (free + 1)));
      add.addEventListener('click', () => addSuggestion(item.name));
      entry.append(icon({ label: item.name, sprite: item.sprite }, 'tile'), text, add);
      list.append(entry);
      suggestionButtons.push(add);
    }
    suggestionBox.append(list);
  }
  function addSuggestion(name) {
    const slot = equipped.indexOf('');
    if (slot < 0 || conflict(accessoryByName.get(name))) return;
    equipped[slot] = name;
    renderSlots();
    renderLoadout();
    (suggestionButtons.find(button => !button.disabled) || slotButtons[slot]).focus();
  }

  const syncClass = segmented(document.querySelector('#loadout-class-buttons'), loadoutClass);
  const syncPhase = segmented(document.querySelector('#loadout-phase-buttons'), loadoutPhase);
  const syncHead = segmented(document.querySelector('#loadout-head-buttons'), loadoutHead);
  const syncSlots = segmented(document.querySelector('#accessory-slot-buttons'), slotCount);
  function syncControls() {
    syncClass();
    syncPhase();
    syncHead();
    syncSlots();
    showChoice(weaponButton, weaponInfo(loadoutWeapon.value, false));
    showChoice(modifierButton, modifierInfo(loadoutModifier.value, false));
    showChoice(armorButton, armorInfo(loadoutArmor.value, false));
  }

  function renderLoadout() {
    const weapon = loadoutWeaponItem(), armor = currentArmor();
    updateDock(weapon);
    const accessories = accessoryContributions(equipped);
    const notice = document.querySelector('#world-loadout');
    notice.hidden = !atlas.world.active();
    if (!notice.hidden) {
      const set = byClass[loadoutClass.value].armor.get(loadoutArmor.value);
      const piece = armor?.variant.pieceId;
      const required = armor?.variant.requires;
      const selectedSet = set && (piece || required) ? { ...set, name: set.name + ' · ' + armor.variant.name,
        selectedPiece: piece || required[0], slotChoices: required ? required.map(id => [id]) :
          set.slotChoices.map(slot => slot.includes(piece) ? [piece] : slot) } : set;
      const selected = [weapon, ammoGear.get(ammoSelect.value), selectedSet, ...accessories].filter(Boolean);
      notice.textContent = selected.map(item => item.name + ' — ' + atlas.world.status(item)).join(' · ');
    }
    const effects = gearEffects();
    const modifier = modifierById.get(loadoutModifier.value);
    const result = weapon ? finalStats(weapon, modifier, effects) : null;
    renderResult(weapon, modifier, result, effects.ammoSave);
    if (result?.ammo) {
      const link = equipmentRecipes({ gameId: result.ammo.id });
      if (link) document.querySelector('#loadout-result').append(link);
    }
    renderBonuses(armor, accessories, effects, result, prefixes);
    renderCompare(weapon, modifier, effects);
    renderSuggestions(weapon, result);
    syncControls();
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
  loadoutPhase.addEventListener('change', () => { stageChoices(); fillLoadout(); });
  loadoutStage.addEventListener('change', () => fillLoadout());
  loadoutSort.addEventListener('change', () => { fillLoadout(); picker.refresh(); });
  loadoutWeapon.addEventListener('change', () => { fillModifiers(); renderSlots(); renderLoadout(); });
  ammoSelect.addEventListener('change', renderLoadout);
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

  return { equipItem, viewChanged, worldChanged() { if (loadoutClass.dataset.ready) fillLoadout(); else updateDock(); } };
}
