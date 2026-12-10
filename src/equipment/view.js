function createEquipmentView(atlas, { recipeDropdown, equipWeapon, equipAccessory }) {
  const { classes, phases, registry, loadout, phaseNames, classOptions, stageOptions, isAtlasWeapon } = atlas;
  const classFilter=document.querySelector('#player-class');
  const includeWeapons = document.querySelector('#include-weapons'), includeArmor = document.querySelector('#include-armor');
  const includeAccessories = document.querySelector('#include-accessories');
  const weaponKind = document.querySelector('#weapon-kind'), weaponKindField = document.querySelector('#weapon-kind-field');
  const dockTargetField = document.querySelector('#dock-target-field');
  const selectedClass = classFilter.value;
  classFilter.replaceChildren(...classOptions());
  classFilter.value = Object.hasOwn(classes, selectedClass) ? selectedClass : Object.keys(classes)[0];
  let expandRecipe = '';

  function resetEquipmentTypes() {
    includeWeapons.checked = includeArmor.checked = true;
    includeAccessories.checked = false;
    weaponKind.value = '';
  }
  function updateWeaponKinds() {
    const labels = registry[classFilter.value].kinds;
    const kinds = Object.keys(labels);
    const previous = weaponKind.value;
    weaponKind.replaceChildren(new Option('All weapon types', ''), ...kinds.map(kind => new Option(labels[kind], kind)));
    weaponKind.value = kinds.includes(previous) ? previous : '';
  }
  const phaseFilter = document.querySelector('#phase');
  const stage = document.querySelector('#stage'), source = document.querySelector('#source');
  const query = document.querySelector('#query'), list = document.querySelector('#list');
  const equipmentSort = document.querySelector('#equipment-sort');
  const equipmentStageField = document.querySelector('#equipment-stage-field');
  const foldAll = document.querySelector('#fold-all');
  const collapsed = new Set();
  function updateFoldAll() {
    foldAll.hidden = !list.querySelector('details.group');
    foldAll.textContent = list.querySelector('details.group[open]') ? 'Collapse all' : 'Expand all';
  }
  function rememberFold(group) {
    if (group.open) collapsed.delete(group.dataset.milestone);
    else collapsed.add(group.dataset.milestone);
  }
  foldAll.addEventListener('click', () => {
    const expand = !list.querySelector('details.group[open]');
    for (const group of list.querySelectorAll('details.group')) {
      group.open = expand;
      rememberFold(group);
    }
    updateFoldAll();
  });
  const both = document.querySelector('#both'), endgame = document.querySelector('#endgame-field');
  const order = document.querySelector('#mech-order'), orderField = document.querySelector('#order-field');
  phaseFilter.replaceChildren(
    new Option('All phases', ''),
    ...Object.keys(phases).map(phase => new Option(phase, phase))
  );
  function phaseChanged() {
    if (phaseFilter.value) {
      stage.replaceChildren(new Option('All milestones', ''));
      for (const name of phases[phaseFilter.value]) stage.add(new Option(name, name));
    } else stageOptions(stage, 'All milestones');
    stageChanged();
  }

  function rowFor(item, sort = 'progression') {
    const row = element('li','row'), identity = element('div','weapon');
    const tile = icon({ label: item.name, sprite: item.sprite }, 'tile');
    const link=element('a',null,item.name);link.href=item.url;link.target='_blank';link.rel='noopener';
    identity.append(tile,link);
    const meta = [item.kind, sort !== 'progression' && (item.stage || item.phase)].filter(Boolean);
    const metric = equipmentSorts[sort]?.metric?.(item);
    if (metric !== undefined) meta.push(equipmentSorts[sort].format(metric));
    if (meta.length) identity.append(element('small','item-kind',meta.join(' · ')));
    const note=element('div','route',item.phase ? accessorySummary(item) : item.note);
    if (item.reference && item.reference !== item.url) {
      const ref=element('a',null,'Source');ref.href=item.reference;ref.target='_blank';ref.rel='noopener';note.append(' ',ref);
    }
    const recipes = recipeDropdown(item, expandRecipe === item.name);
    if (recipes) note.append(recipes);
    const actions = element('div', 'equipment-actions');
    actions.append(element('span','origin'+(item.origin==='Calamity'?' mod':''),item.origin));
    if (item.phase || isAtlasWeapon(item)) {
      const button = element('button', 'equip-button', 'Equip');
      button.type = 'button';
      button.setAttribute('aria-label', 'Equip ' + item.name);
      button.addEventListener('click', () => item.phase ? equipAccessory(item) : equipWeapon(item));
      actions.append(button);
    }
    row.append(identity,note,actions);
    return row;
  }
  const weaponStats = item => isAtlasWeapon(item) ? loadout.weapons[item.name] : undefined;
  const accessoryDamage = item => (item.effects['damage.all'] || 0) + (item.effects['damage.' + registry[classFilter.value].damageType] || 0);
  const equipmentSorts = {
    name: { label: 'Name A-Z' },
    damage: { label: 'Base damage (highest first)', metric: item => weaponStats(item)?.damage, format: value => value + ' base damage' },
    speed: { label: 'Use time (fastest first)', metric: item => weaponStats(item)?.useTime, format: value => value + ' frames' },
    bonus: { label: 'Class damage bonus (highest first)', metric: item => item.phase ? accessoryDamage(item) : undefined,
      format: value => signed(value, '%') + ' damage' },
    defense: { label: 'Defense bonus (highest first)', metric: item => item.phase ? item.effects.defense || 0 : undefined,
      format: value => value + ' defense' }
  };
  function updateEquipmentSort(weapons, accessories) {
    const keys = ['name', ...(weapons ? ['damage', 'speed'] : []), ...(accessories ? ['bonus', 'defense'] : [])];
    const kinds = keys.join(',');
    if (equipmentSort.dataset.kinds === kinds) return;
    const previous = equipmentSort.value;
    equipmentSort.replaceChildren(new Option('Progression', 'progression'), ...keys.map(key => new Option(equipmentSorts[key].label, key)));
    equipmentSort.value = keys.includes(previous) ? previous : 'progression';
    equipmentSort.dataset.kinds = kinds;
  }
  function render() {
    const weapons = includeWeapons.checked, armor = includeArmor.checked, accessories = includeAccessories.checked;
    const hasMilestoneItems = weapons || armor;
    const selected = hasMilestoneItems ? stage.value : '', term = normalize(query.value);
    weaponKindField.hidden = !weapons || !Object.keys(registry[classFilter.value].kinds).length;
    equipmentStageField.hidden = !hasMilestoneItems;
    dockTargetField.hidden = !accessories;
    orderField.hidden = !(selected in mechOrder);
    endgame.hidden = !['Supreme Calamitas','Exo Mechs'].includes(selected);
    updateEquipmentSort(weapons, accessories);
    const sort = equipmentSort.value;
    const included=new Set([selected]);
    if(selected in mechOrder) included.add(order.value);
    if(!endgame.hidden && both.checked) included.add('Exo Mechs and Supreme Calamitas');
    if(selected==='Hive Mind' || selected==='The Perforators') included.add('Hive Mind or Perforators');
    const phaseStages = phases[phaseFilter.value];
    const accessoryPhase = phaseFilter.value || phaseNames.find(phase => phases[phase].includes(selected));
    const items = classes[classFilter.value];
    const catalog = [
      ...(weapons ? items.weapons.filter(item => !weaponKind.value || item.kind === weaponKind.value) : []),
      ...(armor ? items.armor : []),
      ...(accessories ? loadout.accessories : [])
    ];
    const matches = catalog.filter(item => {
      const progressionMatches = item.phase ? !accessoryPhase || item.phase === accessoryPhase :
        (!phaseStages || phaseStages.includes(item.stage)) && (!selected || included.has(item.stage));
      return progressionMatches && (!source.value || item.origin === source.value) && normalize(item.name).includes(term);
    });
    document.querySelector('#heading').textContent = selected && !accessories ?
      (classFilter.value === 'rogue' ? 'Rogue progression (some estimates)' : 'Newly obtainable') : 'Equipment index';
    document.querySelector('#summary').textContent=matches.length+' of '+catalog.length+' entries';
    list.replaceChildren();
    if (sort !== 'progression' && matches.length) {
      const { metric } = equipmentSorts[sort];
      const direction = sort === 'speed' ? -1 : 1;
      const score = item => {
        const value = metric?.(item);
        return value === undefined ? -Infinity : direction * value;
      };
      matches.sort((a, b) => score(b) - score(a) || byName(a, b));
      const group = element('section', 'group');
      const ul = element('ul', 'weapons');
      ul.append(...matches.map(item => rowFor(item, sort)));
      group.append(ul);
      list.append(group);
    }
    if (sort === 'progression') {
      matches.sort(byName);
      for (const [phase, stages] of Object.entries(phases)) {
        for (const name of stages) {
          appendEquipmentGroup(matches.filter(item => item.stage === name), name, phase, selected ? '' : name);
        }
        appendEquipmentGroup(matches.filter(item => item.phase === phase), hasMilestoneItems ? 'Accessories' : phase,
          hasMilestoneItems ? phase : '', 'accessories:' + phase);
      }
    }
    expandRecipe = '';
    updateFoldAll();
    if(!matches.length) {
      const empty=element('div','empty');
      const stageOnly=selected && !accessories && !source.value && !term;
      empty.append(element('strong',null,stageOnly?'No new equipment here':'No items found'),element('p',null,
        !hasMilestoneItems && !accessories ? 'Select at least one equipment type.' :
          stageOnly ? 'This catalog has no new equipment at this milestone.' : 'No items in this catalog match your current filters.'));
      const reset=element('button','reset','Clear filters');
      reset.addEventListener('click',()=>{resetEquipmentTypes();phaseFilter.value='';source.value='';query.value='';phaseChanged();phaseFilter.focus()});
      empty.append(reset);list.append(empty);
    }
  }
  function appendEquipmentGroup(rows, title, phase, foldKey) {
    if (!rows.length) return;
    const group = element(foldKey ? 'details' : 'section', 'group');
    const head = element(foldKey ? 'summary' : 'div', 'group-head'), left = element('div');
    if (foldKey) {
      group.dataset.milestone = foldKey;
      group.open = !collapsed.has(foldKey);
      group.addEventListener('toggle', () => {
        if (!group.isConnected) return;
        rememberFold(group);
        updateFoldAll();
      });
    }
    left.append(element('span', foldKey ? 'chevron' : 'gem'), element('h3', null, title));
    head.append(left);
    if (phase) head.append(element('span', 'phase', phase));
    const ul = element('ul', 'weapons');
    ul.append(...rows.map(item => rowFor(item)));
    group.append(head, ul);
    list.append(group);
  }
  function stageChanged() {
    orderField.hidden=!(stage.value in mechOrder);
    if(!orderField.hidden)order.value=mechOrder[stage.value];
    endgame.hidden=!['Supreme Calamitas','Exo Mechs'].includes(stage.value);
    both.checked=false;
    if(!endgame.hidden)document.querySelector('#other-boss').textContent='I’ve also defeated '+(stage.value==='Exo Mechs'?'Supreme Calamitas':'the Exo Mechs');
    render();
  }

  function showInAtlas(owner) {
    classFilter.value = owner.playerClass;
    resetEquipmentTypes();
    updateWeaponKinds();
    phaseFilter.value = ''; source.value = ''; query.value = owner.item.name;
    expandRecipe = owner.item.name;
    phaseChanged();
  }

  stage.addEventListener('change',stageChanged);
  for (const filter of [includeWeapons, includeArmor, includeAccessories, weaponKind]) filter.addEventListener('change', render);
  equipmentSort.addEventListener('change',render);
  phaseFilter.addEventListener('change',phaseChanged);
  both.addEventListener('change',render);
  source.addEventListener('change',render);order.addEventListener('change',render);query.addEventListener('input',render);
  classFilter.addEventListener('change', () => {
    updateWeaponKinds();
    render();
  });
  updateWeaponKinds();
  phaseChanged();

  return { selectedClass: () => classFilter.value, showInAtlas };
}
