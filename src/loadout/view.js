function createLoadoutView(atlas, { equipmentClass, setView, equipmentRecipes }) {
  const { loadout, classes, registry, phases, phaseNames, stageOrder, stageOptions, classOptions } = atlas;
  const byClass = Object.fromEntries(Object.entries(classes).map(([id, group]) => [id, {
    weapons: new Map(group.weapons.map(item => [item.name, item])),
    armor: new Map(group.armor.map(item => [item.name, item]))
  }]));
  byClass[''] = { weapons:new Map(classes[''].weapons.map(i=>[i.name,i])), armor:new Map(classes[''].armor.map(i=>[i.name,i])) };
  const ammoGear = new Map(loadout.supplies.filter(item => item.kind === 'Ammunition').map(item => [item.gameId, item]));
  function wikiLink(item) {
    const material = atlas.crafting.materials[item.name];
    const page = item.url || (material?.origin === item.origin && material.url);
    const host = item.origin === 'Calamity' ? 'calamitymod' : 'terraria';
    const link = element('a', 'gear-wiki', 'Wiki ↗');
    link.href = page || 'https://' + host + '.wiki.gg/wiki/Special:Search?search=' + encodeURIComponent(item.name);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = (page ? 'Open wiki page for ' : 'Search the wiki for ') + item.name + ' (new tab)';
    link.setAttribute('aria-label', link.title);
    return link;
  }
  const ammoByType = groupItems(Object.values(loadout.ammunition).sort(byName), item => item.ammo);
  const ammoSelect = document.querySelector('#loadout-ammo');
  const targetSize = ui('target-size');
  targetSize.replaceChildren(...targetSizes.map((size, i) =>
    new Option(['Small', 'Medium', 'Large'][i], String(size))));
  const useTrials = ui('use-trials');
  const calculator = createStatCalculator(loadout, () => ammoSelect.value, () => Number(targetSize.value), () => useTrials.checked);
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
  loadoutClass.replaceChildren(new Option('All classes',''), ...classOptions());
  loadoutPhase.replaceChildren(new Option('All phases', ''), ...phaseNames.map(name => new Option(name, name)));
  const modifierById = new Map(loadout.modifiers.map(modifier => [modifier.id, modifier]));
  let visible = false, matchedVariants;
  let category = 'Weapons', target = -1, ready = false, previous, latest;
  const filter = gearFilter(atlas,ui('build-filter'),ui('build-chips'),() => picker.refresh());
  const picker = createPicker(() => {
    const accepts = filter.prepare(loadoutClass.value, category === 'Weapons', ['Accessories','Armor','Wings'].includes(category));
    matchedVariants = accepts.variants;
    return name => {
      if (!name) return true;
      if (category === 'Weapons') return accepts(byClass[loadoutClass.value].weapons.get(name));
      if (category === 'Armor') return accepts(byClass[''].armor.get(name));
      if (category === 'Accessories' || category === 'Wings') {
        const item = accessoryByName.get(name);
        return !!item.wings === (category === 'Wings') && accepts(item);
      }
      return true;
    };
  }, () => {
    if (target >= 0) {
      target = -1;
      renderLoadout();
    }
  });

  const { renderResult, renderBonuses, renderCompare } = createLoadoutResults(atlas, calculator, id => {
    loadoutModifier.value = id;
    renderLoadout();
  });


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
    const cap = progressCap(), reached = atlas.browse.reached(cap);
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

  function aboveLowerBound(item) {
    const from = ui('loadout-from').value;
    return !from || atlas.world.active() || stageOrder.indexOf(item.stage) >= stageOrder.indexOf(from);
  }

  function loadoutItems(kind, table) {
    const reached = atlas.browse.reached(progressCap()), phase = loadoutPhase.value;
    const selected = kind === 'weapons' ? loadoutWeapon.value : loadoutArmor.value;
    return classes[loadoutClass.value][kind].filter(item => table[item.name] && aboveLowerBound(item) && (!reached || reached.has(item.stage)) &&
      (item.name === selected || atlas.world.allows(item)) &&
      (!phase || phases[phase].includes(item.stage)));
  }
  function loadoutOptions(select, items, groups, groupKey, first) {
    select.replaceChildren(...(first ? [first] : []));
    const option = item => new Option(item.name, item.name);
    const previous = select === loadoutWeapon || select === loadoutArmor ? select.dataset.preferred : '';
    if (previous && !items.some(item => item.name === previous)) {
      const held = new Option(previous, previous);
      held.hidden = true;
      select.append(held);
    }
    if (['name','dps','dps-asc'].includes(loadoutSort.value)) {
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
  const loadoutWeaponItem = () => byClass[''].weapons.get(loadoutWeapon.value);
  // keepHead keeps the chosen headpiece when the armor set stays the same.
  function fillLoadout(keepHead = true, { weapon: preferredWeapon = loadoutWeapon.value, armor: preferredArmor = loadoutArmor.value } = {}) {
    const weapons = loadoutItems('weapons', loadout.weapons), armor = loadoutItems('armor', loadout.armor);
    const previousArmor = loadoutArmor.value;
    loadoutWeapon.dataset.preferred = preferredWeapon;
    loadoutArmor.dataset.preferred = preferredArmor;
    loadoutOptions(loadoutWeapon, weapons, stageOrder, 'stage');
    loadoutWeapon.value = preferredWeapon;
    loadoutOptions(loadoutArmor, armor, stageOrder, 'stage', new Option('No armor', ''));
    loadoutArmor.value = preferredArmor;
    document.querySelector('#loadout-summary').textContent = weapons.length + ' weapons and ' + armor.length + ' armor choices' +
      (loadoutPhase.value ? ' in ' + loadoutPhase.value : '');
    fillModifiers();
    fillHeads(keepHead && loadoutArmor.value === previousArmor);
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
      const blocked = i >= count ? 'locked' : equipped[i] ? 'occupied' :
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
  function equipItem(item,variant) {
    if (item.phase) return equipAccessory(item);
    const classChanged = loadoutClass.value !== equipmentClass();
    loadoutClass.value = equipmentClass();
    const moved = reveal(item.stage);
    fillLoadout(!classChanged, atlas.isAtlasWeapon(item) ? { weapon: item.name } : { armor: item.name });
    if (variant) pick(loadoutHead, String(loadout.armor[item.name].variants.indexOf(variant)));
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
    const moved = phaseAllowed(item) ? '' : reveal(item.stage || phases[item.phase]?.[0] || '');
    slots[target] = item.name;
    equipped = slots;
    dockTarget.value = '';
    fillLoadout();
    dockStatus.textContent = 'Equipped ' + item.name + ' in slot ' + (target + 1) + moved + '.';
  }
  // Recordings depend on tracks and have no fixed milestone.
  function phaseAllowed(item) {
    if (!item || !aboveLowerBound(item)) return false;
    if (item.stage && progressCap()) return atlas.browse.reached(progressCap()).has(item.stage);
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
        !conflict(item, i) && (item.wings || !relevantOnly.checked || suitsWeapon(item, probe, type))));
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
      button.setAttribute('aria-controls', 'picker-list');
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
        slot.append(remove, wikiLink(chosen));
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
  const sameUnits = (a,b) => (a.estimate === null) === (b.estimate === null);
  const scoreText = result => result.estimate !== null ? Math.round(result.estimate) + ' DPS' +
    (result.trialSize ? ' · lab · ' + result.trialSize + ' px target' :
      result.sample ? ' · ' + result.sample.size + ' px target' : '') : result.damage + ' damage per hit';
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
  function compareScore(next) {
    const current = estimate();
    if (!current || !sameUnits(next,current)) return scoreText(next);
    const diff = Math.round(scoreOf(next))-Math.round(scoreOf(current));
    return scoreText(next) + (diff ? ' (' + signed(diff,'') + ')' : '');
  }
  function scoreFor(choices) {
    const result = estimate(choices);
    return result ? { score: compareScore(result), dps: result.estimate } : {};
  }

  function weaponInfo(name, withScore) {
    const item = byClass[loadoutClass.value].weapons.get(name) || byClass[''].weapons.get(name);
    if (!item) return { label:'Choose a weapon', meta:'Browse weapons', empty:true };
    const stats = loadout.weapons[name];
    return { item, label: name, sprite: item.sprite, meta: [item.kind, stats.damage + ' damage', withScore ? '' : item.stage].filter(Boolean).join(' · '),
      ...withScore && scoreFor({ weapon: item, modifier: modifiersFor(stats).find(m=>m.id === loadoutModifier.value) || null }) };
  }
  function modifierInfo(id, withScore) {
    const modifier = modifierById.get(id);
    if (!modifier) return { label: loadoutModifier.disabled ? 'Cannot have modifiers' : 'No modifier', meta: 'Base stats', disabled: loadoutModifier.disabled,
      ...withScore && scoreFor({ modifier: null }) };
    return { label: modifier.name, meta: modifierSummary(modifier), ...withScore && scoreFor({ modifier }) };
  }
  function armorInfo(name, withScore) {
    const entry = loadout.armor[name];
    if (!entry) return { label: 'No armor', meta: 'No set bonus', empty: true, ...withScore && scoreFor({ effects: gearEffects({ armor: null }) }) };
    const item = byClass[''].armor.get(name);
    const variant = name === loadoutArmor.value ? currentArmor().variant :
      matchedVariants?.get(item) || entry.variants[suitedVariant(entry.variants)];
    return { item, label: name, sprite: item?.sprite, meta: [variant.name,accessorySummary(variant) || 'Set bonus listed as text'].filter(Boolean).join(' · '),
      ...withScore && scoreFor({ effects: gearEffects({ armor: variant }) }) };
  }
  function accessoryInfo(name, slot) {
    const item = accessoryByName.get(name);
    const accessories = equipped.map((other, i) => i === slot ? name : other);
    const score = scoreFor({ effects: gearEffects({ accessories }) });
    if (!item) return { label: 'Empty', meta: 'No accessory in this slot', empty: true, ...score };
    return { item, label: name, sprite: item.sprite, meta: accessorySummary(item), ...score };
  }
  function snapshot() {
    const id = name => accessoryByName.get(name)?.gameId;
    return { weapon: loadoutWeaponItem()?.gameId, armor: byClass[''].armor.get(loadoutArmor.value)?.gameIds,
      targetSize: Number(targetSize.value),
      useTrials: useTrials.checked,
      variant: currentArmor()?.variant.name, modifier: loadoutModifier.value, ammo: ammoSelect.value,
      slots: String(slotCount.value), equipped: equipped.map(id), inactive: [...inactive].map(([i,n]) => [i,id(n)]),
      prefixes: [...prefixes].map(([key,p]) => [key,p.id]) };
  }
  function restore(data) {
    targetSize.value = String(targetSizes.includes(data.targetSize) ? data.targetSize : 32);
    useTrials.checked = data.useTrials === true;
    const byId = new Map(loadout.accessories.map(a=>[a.gameId,a]));
    prefixes.clear(); inactive.clear(); equipped = [];
    slotCount.value = ['5','6','7'].includes(data.slots) ? data.slots : '5';
    const entries = Array.isArray(data.equipped) ? data.equipped.slice(0,7).map((v,i)=>[i,v]) : [];
    for (const entry of entries.concat(Array.isArray(data.inactive) ? data.inactive : [])) {
      if (!Array.isArray(entry)) continue;
      const [i,id] = entry, item = byId.get(id);
      if (Number.isInteger(i) && i >= 0 && i < 7 && item && !conflict(item,i)) equipped[i] = item.name;
    }
    for (const pair of Array.isArray(data.prefixes) ? data.prefixes : []) {
      if (!Array.isArray(pair)) continue;
      const p = loadout.accessoryPrefixes.find(p=>p.id === pair[1] && !p.excludedIds.includes(pair[0]));
      if (p) prefixes.set(pair[0],p);
    }
    const weapon = classes[''].weapons.find(w=>w.gameId === data.weapon);
    const armor = classes[''].armor.find(a=>Array.isArray(data.armor) && a.gameIds.join() === data.armor.join());
    ready = false;
    target = -1;
    fillLoadout(false,{weapon:weapon?.name || '',armor:armor?.name || ''});
    const index = loadout.armor[armor?.name]?.variants.findIndex(v=>v.name === data.variant);
    if (index >= 0) loadoutHead.value = String(index);
    loadoutModifier.value = [...loadoutModifier.children].some(o=>o.value === data.modifier) ? data.modifier : '';
    ammoSelect.value = [...ammoSelect.children].some(o=>o.value === data.ammo) ? data.ammo : '';
    ready = true;
    renderSlots();
    renderLoadout();
  }
  function saveBuild() {
    const next = snapshot();
    if (JSON.stringify(latest) !== JSON.stringify(next)) {
      previous = latest;
      latest = next;
      saveLocal('build-v1',next);
    }
    ui('undo').disabled = !previous;
  }
  ui('undo').addEventListener('click', () => {
    if (!previous) return;
    const old = previous;
    latest = previous = null;
    restore(old);
  });
  ui('clear-build').addEventListener('click', () => {
    if (confirm('Remove all equipped items and modifiers?')) restore({slots:slotCount.value});
  });
  function isEquipped(item) {
    return equipped.includes(item.name) || item.name === loadoutWeapon.value || item.name === loadoutArmor.value;
  }
  function browse(kind, slot = -1, keep = false) {
    category = kind;
    target = slot;
    ui('loadout-picker').dataset.category = kind;
    const index = slot >= 0 ? slot : equipped.indexOf('');
    slotButtons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === index && ['Accessories','Wings'].includes(kind))));
    const tabs = ui('browse-tabs');
    tabs.replaceChildren();
    for (const name of ['Weapons','Armor','Accessories','Wings','Ammo']) {
      if (name === 'Ammo' && ui('loadout-ammo-field').hidden) continue;
      tabs.append(action(name,()=>browse(name),name === kind));
    }
    if (!keep) renderSuggestions(loadoutWeaponItem(),estimate());
    const configs = {
      Weapons: ['Choose a weapon','weapon','weapons',loadoutWeapon, name=>weaponInfo(name,true)],
      Armor: ['Choose armor','armor set','armor sets',loadoutArmor, name=>armorInfo(name,true)],
      Modifier: ['Choose a modifier','modifier','modifiers',loadoutModifier, id=>modifierInfo(id,true)],
      Ammo: ['Choose ammunition','ammo','ammo',ammoSelect, id => {
        const item = ammoGear.get(id);
        const weapon = loadoutWeaponItem();
        return {item,label:loadout.ammunition[id]?.name || 'Base weapon only',sprite:item?.sprite,
          meta:atlas.world.status(item),score:weapon ? compareScore(finalStats(weapon,modifierById.get(loadoutModifier.value),gearEffects(),id)) : ''};
      }]
    };
    const accessory = !configs[kind];
    if (accessory && index < 0) {
      for (const [i,name] of equipped.entries()) tabs.append(action('Replace '+name,()=>browse(kind,i,true)));
    }
    if (accessory && slot < 0 && index >= 0) {
      const wings = equipped.findIndex(name=>accessoryByName.get(name)?.wings);
      if (kind === 'Wings' && wings >= 0) tabs.append(action('Replace '+equipped[wings],()=>browse(kind,wings,true)));
    }
    if (slot >= 0) tabs.append(action('Cancel replacement',()=>browse(kind,-1,true)));
    const config = configs[kind] || [index < 0 ? 'Full · choose a slot to replace' :
      (equipped[index] ? 'Replace '+equipped[index] : 'Add to slot '+(index+1)), 'accessory','accessories',
      slotSelects[index] || element('select'), name=>accessoryInfo(name,index)];
    const [title,noun,nouns,select,describe] = config;
    ui('build-refine').hidden = kind === 'Ammo' || kind === 'Modifier';
    ui('loadout-range').hidden = atlas.world.active() || ui('build-refine').hidden;
    picker.open({ title,noun,nouns,wikiLink,select:()=>select,sort:loadoutSort.value,sortable:kind !== 'Modifier' && kind !== 'Ammo',
      describe:option=>describe(option.value),verb:accessory ? equipped[index] ? 'Replace' : 'Add' : 'Equip',
      note:accessory ? 'Select an occupied slot to replace conflicting gear.' : '' },keep);
  }
  weaponButton.addEventListener('click',()=>browse('Weapons'));
  modifierButton.addEventListener('click',()=>browse('Modifier'));
  armorButton.addEventListener('click',()=>browse('Armor'));
  function openSlot(i) { browse(accessoryByName.get(equipped[i])?.wings ? 'Wings' : 'Accessories',i); }
  // Suggestions rank the accessories available at this point by how much each raises the weapon's estimate with the
  // current gear. Bonuses that are only text cannot be ranked, so they are left to the slot lists.
  function renderSuggestions(weapon, result) {
    suggestionBox.replaceChildren();
    suggestionButtons = [];
    suggestionBox.hidden = !weapon;
    if (!weapon) return;
    const base = scoreOf(result), free = target >= 0 ? target : equipped.indexOf(''), perSecond = result.estimate !== null;

    const ranked = loadout.accessories
      .filter(item => phaseAllowed(item) && atlas.world.allows(item) && !conflict(item,free) && !equipped.includes(item.name) && Object.keys(item.effects).length)
      .map(item => {
        const next = estimate({ effects: gearEffects({ accessories: equipped.map((n,i)=>i===free ? item.name : n) }) });
        return { item, gain: base && sameUnits(next,result) ? scoreOf(next) / base - 1 : 0 };
      })
      .filter(entry => entry.gain >= 0.0005)
      .sort((a, b) => b.gain - a.gain || byName(a.item, b.item))
      .slice(0, 4);
    const head = element('div', 'suggestions-head');
    head.append(element('h4', null, 'Suggested for ' + weapon.name),
      element('p', null, (free < 0 ? 'Select a slot to compare replacements. ' : '') + 'Ranked by how much each raises ' +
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
      const add = element('button', 'suggestion-add', equipped[free] ? 'Replace' : 'Add');
      add.type = 'button';
      add.disabled = free < 0;
      add.setAttribute('aria-label', 'Add ' + item.name + (free < 0 ? '' : ' to slot ' + (free + 1)));
      add.addEventListener('click', () => addSuggestion(item.name));
      entry.append(icon({ label: item.name, sprite: item.sprite }, 'tile'), text, wikiLink(item), add);
      list.append(entry);
      suggestionButtons.push(add);
    }
    suggestionBox.append(list);
  }
  function addSuggestion(name) {
    const slot = target >= 0 ? target : equipped.indexOf('');
    if (slot < 0 || conflict(accessoryByName.get(name),slot)) return;
    equipped[slot] = name;
    target = -1;
    renderSlots();
    renderLoadout();
    (suggestionButtons.find(button => !button.disabled) || slotButtons[slot]).focus();
  }

  const syncClass = segmented(document.querySelector('#loadout-class-buttons'), loadoutClass);
  const syncPhase = segmented(document.querySelector('#loadout-phase-buttons'), loadoutPhase);
  const syncHead = segmented(document.querySelector('#loadout-head-buttons'), loadoutHead);
  const syncSlots = segmented(document.querySelector('#accessory-slot-buttons'), slotCount);
  const syncTarget = segmented(ui('target-buttons'), targetSize);
  function syncControls() {
    syncClass();
    syncPhase();
    syncHead();
    syncSlots();
    syncTarget();
    for (const [kind, item] of [['weapon', loadoutWeaponItem()], ['armor', byClass[''].armor.get(loadoutArmor.value)], ['ammo', ammoGear.get(ammoSelect.value)]]) {
      ui('loadout-' + kind + '-wiki').replaceChildren(...(item ? [wikiLink(item)] : []));
    }
    showChoice(weaponButton, weaponInfo(loadoutWeapon.value, false));
    showChoice(modifierButton, modifierInfo(loadoutModifier.value, false));
    showChoice(armorButton, armorInfo(loadoutArmor.value, false));
  }

  function trialSummary(trial, result) {
    const size = targetSize.value, rows = trial.trials[size];
    const ammo = loadout.ammunition[trial.ammo];
    const conditions = size + ' px target at ' + trial.distance + ' px initially · ' + trial.input +
      (ammo ? ' · ' + ammo.name : '');
    const matches = (!result.stats.usesAmmo || trial.ammo === result.ammo?.id) && !result.ignited;
    useTrials.disabled = !Array.isArray(rows) || !matches;
    if (!Array.isArray(rows)) {
      const alternatives = targetSizes.filter(width => Array.isArray(trial.trials[width]));
      return conditions + '. ' + (rows === 'error'
        ? 'The headless test could not run this attack.' : 'Hits were not repeatable across three trials.') +
        ' Comparing per hit.' + (alternatives.length ? ' Lab DPS available at ' + alternatives.join(' or ') + ' px.' : '');
    }
    const values = rows.map(([,total]) => total / trial.seconds);
    const average = values.reduce((a,b) => a+b,0) / values.length;
    const extended = trial.extendedDps && Number(size) === 32
      ? ' The 30-second check averaged ' + trial.extendedDps + ' DPS before crits. Comparisons use the first 10 seconds.' : '';
    return 'Base lab DPS ' + round(average,1) + ' before crits · ' + conditions +
      '. Three ' + trial.seconds + '-second runs ranged from ' + round(Math.min(...values),1) + ' to ' + round(Math.max(...values),1) +
      ' DPS.' + extended + ' ' + (matches ? 'Comparisons scale damage and crits at the recorded hit rate.' :
        'Use ' + ammo.name + ' without conversion to compare lab DPS.');
  }

  function renderLoadout() {
    const weapon = loadoutWeaponItem(), armor = currentArmor();
    updateDock(weapon);
    const accessories = accessoryContributions(equipped);
    const notice = document.querySelector('#world-loadout');
    notice.hidden = !atlas.world.active();
    if (!notice.hidden) {
      const set = byClass[''].armor.get(loadoutArmor.value);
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
    const sample = result?.sample;
    const trial = result?.stats.trial;
    ui('pilot-target').hidden = !sample && !trial;
    ui('trial-option').hidden = !trial;
    ui('target-summary').textContent = trial ? trialSummary(trial,result) : sample ? 'Simulated at ' + sample.distance + ' px · ' +
      (sample.casts ? sample.hits + ' snowflake hits and ' + sample.stars + ' star hits over ' + sample.casts + ' casts.'
        : sample.hits + ' direct hits' + (sample.extras.length ? ' and ' + round(simulatedHitCount(sample) - sample.hits) +
          ' expected additional hits' : '') + ' in ' + round(sample.ticks / 60) + ' seconds' +
          (sample.recovery ? ' including recovery.' : ' with one held yoyo.')) : '';
    renderResult(weapon, modifier, result, effects.ammoSave);
    if (result?.ammo) {
      const link = equipmentRecipes({ gameId: result.ammo.id });
      if (link) document.querySelector('#loadout-result').append(link);
    }
    renderBonuses(armor, accessories, effects, result, prefixes);
    renderCompare(weapon, modifier, effects);
    if (target >= equipped.length) target = -1;
    if (category === 'Ammo' && ui('loadout-ammo-field').hidden) category = 'Weapons';
    ui('estimate').textContent = (result ? scoreText(result) : 'Choose a weapon') + ' · ' + (effects.defense || 0) + ' defense';
    const outside = [weapon, byClass[''].armor.get(loadoutArmor.value), ammoGear.get(ammoSelect.value), ...accessories].filter(i => i &&
      (!phaseAllowed(i) || !atlas.world.allows(i) || (i.stage && !i.phase && !i.supply && loadoutClass.value &&
      !atlas.browse.owners(i).some(o=>o.id===loadoutClass.value))));
    ui('outside').textContent = outside.length ? 'Outside filters · ' + outside.map(i=>i.name).join(', ') : '';
    renderSuggestions(weapon, result);
    if (ready) {
      saveBuild();
      if (visible) browse(category,target,true);
    }
    syncControls();
  }

  function viewChanged(name) {
    visible = name === 'loadout';
    if (visible) browse(category,target,true);
    if (name !== 'equipment') dockStatus.textContent = '';
    if (name !== 'loadout' && !dockReturn.hidden) {
      dockReturn.hidden = true;
      if (name === 'equipment') {
        dockEditor.focus({ preventScroll: true });
        if (document.scrollingElement) document.scrollingElement.scrollTop = equipmentScroll;
      }
    }
  }

  loadoutClass.addEventListener('change', () => fillLoadout(true));
  loadoutPhase.addEventListener('change', () => { stageChoices(); fillLoadout(); });
  loadoutStage.addEventListener('change', () => fillLoadout());
  loadoutSort.addEventListener('change', () => { fillLoadout(); ui('picker-list').scrollTop = 0; });
  loadoutWeapon.addEventListener('change', () => { fillModifiers(); renderSlots(); renderLoadout(); });
  ammoSelect.addEventListener('change', renderLoadout);
  targetSize.addEventListener('change', renderLoadout);
  useTrials.addEventListener('change', renderLoadout);
  loadoutModifier.addEventListener('change', renderLoadout);
  loadoutArmor.addEventListener('change', () => {
    fillHeads(false);
    const item = byClass[''].armor.get(loadoutArmor.value);
    const match = matchedVariants?.get(item);
    if (match) loadoutHead.value = String(loadout.armor[item.name].variants.indexOf(match));
    renderLoadout();
  });
  loadoutHead.addEventListener('change', renderLoadout);
  slotCount.addEventListener('change', () => { renderSlots(); renderLoadout(); });
  relevantOnly.addEventListener('change', () => { renderSlots(); renderLoadout(); });
  dockEditor.addEventListener('click', () => {
    equipmentScroll = document.scrollingElement?.scrollTop || 0;
    dockReturn.hidden = false;
    setView('loadout');
    dockReturn.focus();
  });
  dockReturn.addEventListener('click', () => setView('equipment'));
  dockReturn.hidden = true;
  updateDock();

  loadoutClass.value = '';
  restore(readLocal('build-v1'));
  function relevantAccessory(item,player) {
    if (!player || item.wings || item.supply || !item.phase) return true;
    const type = registry[player].damageType;
    return suitsWeapon(item,null,type) || Object.keys(item.effects).some(k=>k.endsWith('.all'));
  }
  function scenario(damage,crit) {
    const effects = gearEffects();
    for (const [key,value] of [['damage.all',damage],['crit.all',crit]]) effects[key]=(effects[key] || 0)+value;
    return estimate({effects});
  }
  function report() {
    const result = estimate(), effects = gearEffects();
    const gear = [loadoutWeapon.value, modifierById.get(loadoutModifier.value)?.name,
      loadout.ammunition[ammoSelect.value]?.name, loadoutArmor.value, currentArmor()?.variant.name,
      ...equipped.map(name => [prefixes.get(accessoryByName.get(name)?.gameId)?.name,name].filter(Boolean).join(' '))];
    return { gear: gear.filter(Boolean), stats: {
      DPS: result?.estimate == null ? null : Math.round(result.estimate),
      'Target size (px)': result?.sample?.size ?? result?.trialSize,
      'Damage per hit': result?.damage, 'Critical %': result?.crit,
      Defense: effects.defense || 0, 'Movement bonus %': effects.moveSpeed || 0,
      'Flat life bonus': effects.lifeMax || 0, 'Minion slots added': effects.minions || 0
    }};
  }

  function upgrades() {
    const rows = [], base = estimate(), effects = gearEffects();
    const compare = (title, candidates, metric, current, unit) => {
      const best = candidates.filter(row => metric(row) > current).sort((a,b) => metric(b)-metric(a))[0];
      if (best) rows.push({ item: best.item, reason: title + ' · ' + signed(metric(best)-current,unit) });
    };
    if (base) {
      const weapons = loadoutItems('weapons',loadout.weapons)
        .filter(item => item.name !== loadoutWeapon.value && atlas.world.allows(item))
        .map(item => ({ item, result: estimate({ weapon:item,
          modifier: modifiersFor(loadout.weapons[item.name]).find(m => m.id === loadoutModifier.value) || null }) }))
        .filter(row => sameUnits(row.result,base));
      compare('Weapon', weapons, row => scoreOf(row.result), scoreOf(base), base.estimate === null ? ' per hit' : ' DPS');
    }
    const armor = loadoutItems('armor',loadout.armor).filter(item => atlas.world.allows(item)).map(item => {
      const variants = loadout.armor[item.name].variants;
      const variant = variants[suitedVariant(variants)];
      return {item, effects:gearEffects({armor:variant})};
    });
    compare('Armor',armor,row => row.effects.defense || 0,effects.defense || 0,' defense');
    const slot = equipped.indexOf('');
    if (slot >= 0) {
      const options = loadout.accessories.filter(item => phaseAllowed(item) && atlas.world.allows(item) &&
        !conflict(item,slot) && !equipped.includes(item.name)).map(item => {
        const next = gearEffects({accessories:equipped.map((name,i) => i === slot ? item.name : name)});
        return {item, effects:next, result:estimate({effects:next})};
      });
      compare('Mobility',options,row => row.effects.moveSpeed || 0,effects.moveSpeed || 0,'% movement');
      if (base) compare('Accessory',options.filter(row => sameUnits(row.result,base)),
        row => scoreOf(row.result),scoreOf(base),base.estimate === null ? ' per hit' : ' DPS');
    }
    return rows;
  }
  return { snapshot, restore, report, upgrades, scenario, isEquipped, relevantAccessory, equipItem, viewChanged, worldChanged() { fillLoadout(); } };
}
