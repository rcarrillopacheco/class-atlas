(() => {
  const { phases, classes, crafting = { recipes: {}, materials: {} }, loadout = { weapons: {}, armor: {}, modifiers: [], sets: {}, accessories: [] } } =
    JSON.parse(document.querySelector('#catalog').textContent);
  const classFilter=document.querySelector('#player-class');
  const includeWeapons = document.querySelector('#include-weapons'), includeArmor = document.querySelector('#include-armor');
  const includeAccessories = document.querySelector('#include-accessories');
  const weaponKind = document.querySelector('#weapon-kind'), weaponKindField = document.querySelector('#weapon-kind-field');
  const labels={Minion:'Minions',Sentry:'Sentries',Whip:'Whips',Special:'Special summons',
    Bow:'Bows and repeaters',Gun:'Guns',Launcher:'Launchers',Flamethrower:'Flamethrowers',Other:'Other ranged',Bomb:'Bombs',Boomerang:'Boomerangs',Dagger:'Daggers',Javelin:'Javelins','Spiky Ball':'Spiky balls','Other Rogue':'Other rogue',
    Sword:'Swords',Yoyo:'Yoyos',Spear:'Spears',Flail:'Flails',Thrown:'Thrown melee','Other Melee':'Other melee'};
  const weaponKinds={summoner:['Minion','Sentry','Whip','Special'],ranged:['Bow','Gun','Launcher','Flamethrower','Other'],rogue:['Bomb','Boomerang','Dagger','Javelin','Spiky Ball','Other Rogue'],
    melee:['Sword','Yoyo','Spear','Boomerang','Flail','Thrown','Other Melee']};
  const classLabel = key => key[0].toUpperCase() + key.slice(1);
  const stageOrder = Object.values(phases).flat();
  const phaseNames = Object.keys(phases);
  const byName = (a, b) => a.name.localeCompare(b.name, 'en');
  function resetEquipmentTypes() {
    includeWeapons.checked = includeArmor.checked = true;
    includeAccessories.checked = false;
    weaponKind.value = '';
  }
  function changeClass() {
    const kinds = weaponKinds[classFilter.value] || [];
    const previous = weaponKind.value;
    weaponKind.replaceChildren(new Option('All weapon types', ''), ...kinds.map(kind => new Option(labels[kind], kind)));
    weaponKind.value = kinds.includes(previous) ? previous : '';
    render();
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
  const mechOrder = {'The Twins':'First mechanical boss','The Destroyer':'Second mechanical boss','Skeletron Prime':'All three mechanical bosses'};
  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }
  function stageOptions(select, emptyLabel) {
    select.replaceChildren(new Option(emptyLabel, ''));
    for (const [phase, stages] of Object.entries(phases)) {
      const group = document.createElement('optgroup');
      group.label = phase;
      for (const name of stages) group.append(new Option(name, name));
      select.append(group);
    }
  }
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

  // Crafting data. Atlas weapons used as ingredients reuse their own entries and sprites.
  const atlasItems = new Map();
  for (const [playerClass, data] of Object.entries(classes)) {
    for (const item of data.weapons) {
      if (!atlasItems.has(item.name)) atlasItems.set(item.name, []);
      atlasItems.get(item.name).push({ item, playerClass });
    }
  }
  const sourceLabels = {'calamitymod.wiki.gg':'the Calamity wiki','terraria.wiki.gg':'the Terraria wiki',override:'a manual correction'};
  function material(name) {
    const owner = atlasItems.get(name)?.[0];
    if (owner) return { name, label: name, url: owner.item.url, sprite: owner.item.sprite, origin: owner.item.origin, owner };
    const entry = crafting.materials[name] || {};
    const sprite = entry.sprite || (entry.members ? material(entry.members[0]).sprite : '');
    return { name, label: entry.label || name, url: entry.url, sprite, origin: entry.origin, members: entry.members, verb: entry.verb };
  }
  // Guide index: every concrete material or station, with the atlas recipes that accept it.
  const uses = new Map(), stations = new Set();
  for (const [result, recipes] of Object.entries(crafting.recipes)) {
    const owners = atlasItems.get(result);
    if (!owners) continue;
    for (const recipe of recipes) {
      const add = name => {
        if (!uses.has(name)) uses.set(name, []);
        const entries = uses.get(name);
        if (!entries.some(use => use.recipe === recipe)) entries.push({ owners, recipe });
      };
      for (const entry of recipe.ingredients) {
        for (const name of entry.any || [entry.name]) for (const member of material(name).members || [name]) add(member);
      }
      for (const station of recipe.stations) if (station !== 'By Hand') { add(station); stations.add(station); }
    }
  }
  const accepts = (name, target) => name === target || (material(name).members || []).includes(target);
  function icon(info, className) {
    const box = element('span', className + (info.sprite ? '' : ' missing'));
    box.setAttribute('aria-hidden', 'true');
    if (info.sprite) {
      const img = element('img'); img.alt = ''; img.src = info.sprite; box.append(img);
    } else box.textContent = info.label.slice(0, 1);
    return box;
  }
  function chip(name, amount, current) {
    const info = material(name);
    const target = info.members ? info.members[0] : name;
    const button = element('button', 'chip' + (current && accepts(name, current) ? ' current' : ''));
    button.type = 'button';
    button.dataset.material = target;
    button.title = 'Show ' + info.label + ' in the crafting guide';
    button.append(icon(info, 'chip-icon'), element('span', 'chip-name', info.label));
    if (amount !== undefined) button.append(element('span', 'amount', '×' + amount));
    button.addEventListener('click', () => openCrafting(target));
    return button;
  }
  function recipeBlock(recipe, heading, current) {
    const block = element('div', 'recipe');
    if (heading) block.append(element('p', 'recipe-label', heading));
    const parts = element('div', 'recipe-line');
    for (const entry of recipe.ingredients) {
      if (!entry.any) { parts.append(chip(entry.name, entry.amount, current)); continue; }
      const alternatives = element('span', 'alt');
      entry.any.forEach((name, i) => {
        if (i) alternatives.append(element('span', 'or', 'or'));
        alternatives.append(chip(name, entry.amount, current));
      });
      parts.append(alternatives);
    }
    const station = element('div', 'station-line'), places = recipe.stations.filter(name => name !== 'By Hand');
    if (!places.length) station.append(element('span', null, 'Crafted by hand'));
    else {
      station.append(element('span', null, material(places[0]).verb || 'Craft at'));
      places.forEach((name, i) => {
        if (i) station.append(element('span', 'or', 'and'));
        station.append(chip(name, undefined, current));
      });
    }
    if (recipe.amount > 1) station.append(element('span', 'yield', 'Makes ' + recipe.amount));
    block.append(parts, station);
    return block;
  }
  let expandRecipe = '';
  function recipeDropdown(weapon) {
    const recipes = crafting.recipes[weapon.name];
    if (!recipes || !atlasItems.get(weapon.name)?.some(owner => owner.item === weapon)) return null;
    const details = element('details', 'recipes');
    details.append(element('summary', null, recipes.length > 1 ? recipes.length + ' recipes' : 'Recipe'));
    const fill = () => {
      if (details.children.length > 1) return;
      details.append(...recipes.map((recipe, i) => recipeBlock(recipe, recipes.length > 1 ? 'Recipe ' + (i + 1) : '')));
      const sources = [...new Set(recipes.map(recipe => sourceLabels[recipe.source] || recipe.source))];
      details.append(element('p', 'recipe-source', 'Recipe data from ' + sources.join(' and ') + '.'));
    };
    details.addEventListener('toggle', () => { if (details.open) fill(); });
    if (expandRecipe === weapon.name) { fill(); details.open = true; }
    return details;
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
    const recipes = recipeDropdown(item);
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
  const isAtlasWeapon = item => atlasItems.get(item.name)?.some(owner => owner.item === item);
  const weaponStats = item => isAtlasWeapon(item) ? loadout.weapons[item.name] : undefined;
  const accessoryDamage = item => (item.effects['damage.all'] || 0) + (item.effects['damage.' + classDamage[classFilter.value]] || 0);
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
  const normalize = value => value.normalize('NFKD').replace(/[‘’']/g,'').toLowerCase().trim();
  function render() {
    const weapons = includeWeapons.checked, armor = includeArmor.checked, accessories = includeAccessories.checked;
    const hasMilestoneItems = weapons || armor;
    const selected = hasMilestoneItems ? stage.value : '', term = normalize(query.value);
    weaponKindField.hidden = !weapons || !weaponKinds[classFilter.value]?.length;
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

  // Views: the equipment index, the crafting guide and the loadout tool.
  const views = { equipment: document.querySelector('#equipment-view'), crafting: document.querySelector('#crafting-view'), loadout: document.querySelector('#loadout-view') };
  const viewButtons = { equipment: document.querySelector('#view-equipment'), crafting: document.querySelector('#view-crafting'), loadout: document.querySelector('#view-loadout') };
  const viewSwitch = document.querySelector('#views');
  function prepareLoadout() {
    if (loadoutClass.dataset.ready) return false;
    loadoutClass.dataset.ready = 'true';
    loadoutClass.value = classFilter.value;
    return true;
  }
  function setView(name) {
    for (const key of Object.keys(views)) {
      views[key].hidden = key !== name;
      viewButtons[key].setAttribute('aria-pressed', String(key === name));
    }
    if (name === 'crafting') renderCrafting();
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
  const craftingQuery = document.querySelector('#material-query');
  const craftingClass = document.querySelector('#crafting-class'), craftingStage = document.querySelector('#crafting-stage');
  const materialList = document.querySelector('#material-list'), usesPanel = document.querySelector('#uses');
  craftingClass.replaceChildren(new Option('All classes', ''), ...Object.keys(classes).map(key => new Option(classLabel(key), key)));
  stageOptions(craftingStage, 'Any milestone');
  let selectedMaterial = '';
  // Milestones reached by the chosen one, including the combined milestones it completes.
  function reachedStages(select = craftingStage) {
    const selected = select.value;
    if (!selected) return null;
    const reached = new Set(stageOrder.slice(0, stageOrder.indexOf(selected) + 1));
    if (selected in mechOrder) reached.add(mechOrder[selected]);
    if (selected === 'Hive Mind' || selected === 'The Perforators') reached.add('Hive Mind or Perforators');
    return reached;
  }
  function visibleUses(name, reached = reachedStages()) {
    return (uses.get(name) || []).flatMap(({ owners, recipe }) => {
      const owner = owners.find(entry => (!craftingClass.value || entry.playerClass === craftingClass.value) &&
        (!reached || reached.has(entry.item.stage)));
      return owner ? [{ owner, recipe }] : [];
    });
  }
  const matchesSearch = name => {
    const term = normalize(craftingQuery.value);
    return normalize(material(name).label).includes(term) || normalize(name).includes(term);
  };
  function renderCrafting() {
    const reached = reachedStages();
    const entries = [...uses.keys()].filter(matchesSearch)
      .map(name => ({ name, info: material(name), count: new Set(visibleUses(name, reached).map(use => use.owner.item.name)).size }))
      .filter(entry => entry.count)
      .sort((a, b) => a.info.label.localeCompare(b.info.label, 'en'));
    materialList.replaceChildren();
    const sections = [
      ['Crafting stations', entries.filter(e => stations.has(e.name))],
      ['Materials', entries.filter(e => !stations.has(e.name) && !e.info.owner)],
      ['Weapons used as ingredients', entries.filter(e => !stations.has(e.name) && e.info.owner)],
    ];
    for (const [title, rows] of sections) {
      if (!rows.length) continue;
      const section = element('section', 'material-group'), ul = element('ul', 'materials');
      section.append(element('h3', null, title + ' · ' + rows.length));
      for (const entry of rows) {
        const li = element('li'), button = element('button', 'material');
        button.type = 'button';
        button.dataset.material = entry.name;
        button.setAttribute('aria-pressed', String(entry.name === selectedMaterial));
        button.append(icon(entry.info, 'chip-icon'), element('span', 'material-name', entry.info.label),
          element('span', 'count', String(entry.count)));
        button.title = entry.count + ' atlas weapon' + (entry.count === 1 ? '' : 's');
        button.addEventListener('click', () => selectMaterial(entry.name));
        li.append(button); ul.append(li);
      }
      section.append(ul); materialList.append(section);
    }
    if (!entries.length) materialList.append(element('p', 'empty-note', 'No materials or stations match these filters.'));
    document.querySelector('#material-summary').textContent = entries.length + ' of ' + uses.size + ' ingredients and stations';
    renderUses();
  }
  function renderUses() {
    usesPanel.replaceChildren();
    if (!selectedMaterial) {
      usesPanel.append(element('p', 'uses-empty', 'Select an ingredient or station to see the atlas weapons that use it.'));
      return;
    }
    const info = material(selectedMaterial), station = stations.has(selectedMaterial);
    const head = element('div', 'uses-head'), title = element('div', 'uses-title');
    title.append(element('h3', null, info.label));
    const meta = element('p', 'uses-meta');
    if (info.origin) meta.append(element('span', 'origin' + (info.origin === 'Calamity' ? ' mod' : ''), info.origin));
    if (info.url) {
      const link = element('a', null, 'Wiki page'); link.href = info.url; link.target = '_blank'; link.rel = 'noopener'; meta.append(link);
    }
    if (info.owner) {
      const show = element('button', 'show-in-atlas', 'Show in atlas'); show.type = 'button';
      show.addEventListener('click', () => showInAtlas(info.owner)); meta.append(show);
    }
    title.append(meta);
    head.append(icon(info, 'tile'), title);
    usesPanel.append(head);
    const byItem = new Map();
    for (const use of visibleUses(selectedMaterial)) {
      if (!byItem.has(use.owner.item.name)) byItem.set(use.owner.item.name, { owner: use.owner, recipes: [] });
      byItem.get(use.owner.item.name).recipes.push(use.recipe);
    }
    const items = [...byItem.values()].sort((a, b) => stageOrder.indexOf(a.owner.item.stage) - stageOrder.indexOf(b.owner.item.stage) ||
      a.owner.item.name.localeCompare(b.owner.item.name, 'en'));
    if (!items.length) {
      const empty = element('div', 'uses-empty');
      empty.append(element('p', null, 'No atlas weapons in these filters use ' + info.label + '.'));
      const reset = element('button', 'reset', 'Show every class and milestone'); reset.type = 'button';
      reset.addEventListener('click', () => { craftingClass.value = ''; craftingStage.value = ''; renderCrafting(); });
      empty.append(reset); usesPanel.append(empty);
      return;
    }
    usesPanel.append(element('p', 'uses-count', items.length + ' atlas weapon' + (items.length === 1 ? (station ? ' is' : ' uses this') : (station ? 's are' : 's use this')) +
      (station ? ' crafted here.' : '.')));
    const ul = element('ul', 'weapons uses-list');
    for (const { owner, recipes } of items) {
      const li = element('li', 'use'), top = element('div', 'weapon');
      li.dataset.result = owner.item.name;
      const tile = element('span', 'tile'); tile.setAttribute('aria-hidden', 'true');
      const img = element('img'); img.alt = ''; img.src = owner.item.sprite; tile.append(img);
      const link = element('a', null, owner.item.name); link.href = owner.item.url; link.target = '_blank'; link.rel = 'noopener';
      top.append(tile, link, element('small', 'item-kind', classLabel(owner.playerClass) + ' · ' + owner.item.stage));
      const show = element('button', 'show-in-atlas', 'Show in atlas'); show.type = 'button';
      show.addEventListener('click', () => showInAtlas(owner));
      top.append(show);
      li.append(top, ...recipes.map(recipe => recipeBlock(recipe, '', selectedMaterial)));
      ul.append(li);
    }
    usesPanel.append(ul);
  }
  // Keep the selected material's heading in view without moving the page when it is already visible.
  function revealUses() {
    if (typeof usesPanel.getBoundingClientRect !== 'function') return;
    const top = usesPanel.getBoundingClientRect().top;
    if (top < 0 || top > innerHeight * 0.7) usesPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function selectMaterial(name) {
    selectedMaterial = name;
    if (!matchesSearch(name)) craftingQuery.value = '';
    renderCrafting();
    revealUses();
  }
  function openCrafting(name) {
    if (views.crafting.hidden) {
      setView('crafting');
      viewSwitch.scrollIntoView?.({ block: 'start' });
    }
    selectMaterial(name);
  }
  function showInAtlas(owner) {
    classFilter.value = owner.playerClass;
    resetEquipmentTypes();
    changeClass();
    phaseFilter.value = ''; source.value = ''; query.value = owner.item.name;
    expandRecipe = owner.item.name;
    setView('equipment');
    phaseChanged();
    viewSwitch.scrollIntoView?.({ block: 'start' });
  }

  // Loadout: one weapon with a modifier and an armor set. Armor bonuses use the same flat effect keys
  // that accessories will use, so later equipment only has to add its effects to the totals.
  const loadoutClass = document.querySelector('#loadout-class'), loadoutStage = document.querySelector('#loadout-stage');
  const loadoutWeapon = document.querySelector('#loadout-weapon'), loadoutModifier = document.querySelector('#loadout-modifier');
  const loadoutArmor = document.querySelector('#loadout-armor'), loadoutHead = document.querySelector('#loadout-head');
  const headField = document.querySelector('#loadout-head-field');
  const loadoutResult = document.querySelector('#loadout-result'), loadoutBonuses = document.querySelector('#loadout-bonuses');
  const loadoutCompare = document.querySelector('#loadout-compare'), compareNote = document.querySelector('#compare-note');
  const loadoutSort = document.querySelector('#loadout-sort');
  loadoutClass.replaceChildren(...Object.keys(classes).map(key => new Option(classLabel(key), key)));
  stageOptions(loadoutStage, 'Any milestone');
  const modifierById = new Map(loadout.modifiers.map(modifier => [modifier.id, modifier]));
  const classDamage = { mage: 'magic', summoner: 'summon', ranged: 'ranged', melee: 'melee', rogue: 'rogue' };
  const selfAttacking = new Set(['Minion', 'Sentry', 'Special']);

  // Terraria applies modifiers in single precision and rounds with .NET Math.Round, which rounds halves to even.
  function roundEven(value) {
    const floor = Math.floor(value), rest = value - floor;
    return rest > 0.5 || (rest === 0.5 && floor % 2) ? floor + 1 : floor;
  }
  const scaled = (base, multiplier) => roundEven(Math.fround(base * Math.fround(multiplier)));
  // Terraria rerolls a modifier that would change nothing, such as a knockback modifier on a weapon without knockback.
  function canRoll(stats, modifier) {
    if (modifier.group === 'rogue') return true;
    const unchanged = (base = 0, multiplier) => multiplier !== undefined && multiplier !== 1 && scaled(base, multiplier) === base;
    return !unchanged(stats.damage, modifier.damage) && !unchanged(stats.useTime, modifier.speed) && !unchanged(stats.mana, modifier.mana) &&
      !(modifier.knockback !== undefined && modifier.knockback !== 1 && !stats.knockback);
  }
  const modifiersFor = stats => loadout.modifiers.filter(modifier => (loadout.sets[stats.modifiers] || []).includes(modifier.group) && canRoll(stats, modifier))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));
  function totals(sources) {
    const sum = {};
    for (const effects of sources) for (const [key, value] of Object.entries(effects)) sum[key] = (sum[key] || 0) + value;
    return sum;
  }
  // Final stats for a weapon with an optional modifier and the summed equipment effects.
  function finalStats(weapon, modifier, effects) {
    const stats = loadout.weapons[weapon.name], type = stats.damageType, bonus = key => effects[key] || 0, mod = modifier || {};
    const whip = weapon.kind === 'Whip';
    const itemDamage = mod.damage ? scaled(stats.damage, mod.damage) : stats.damage;
    const damageBonus = bonus('damage.all') + bonus('damage.' + type);
    const damage = Math.floor(itemDamage * (1 + damageBonus / 100) + 1e-6);
    // Summon damage, whips included, cannot critically strike. Infoboxes leave out the usual 4%.
    const canCrit = type !== 'summon', baseCrit = stats.crit ?? 4;
    const critBonus = bonus('crit.all') + bonus('crit.' + type);
    const crit = canCrit ? baseCrit + (mod.crit || 0) + critBonus : null;
    const itemUseTime = mod.speed ? scaled(stats.useTime, mod.speed) : stats.useTime;
    const speedBonus = bonus('speed.all') + (type === 'melee' || whip ? bonus('speed.melee') : 0) + (whip ? bonus('speed.whip') : 0);
    const useTime = Math.max(1, Math.floor(itemUseTime / (1 + speedBonus / 100) + 1e-6));
    const itemMana = stats.mana ? (mod.mana ? scaled(stats.mana, mod.mana) : stats.mana) : 0;
    const manaCost = bonus('manaCost'), mana = itemMana ? Math.floor(itemMana * Math.max(0, 1 - manaCost / 100) + 1e-6) : null;
    const velocityBonus = bonus('velocity.all') + (type === 'rogue' ? bonus('velocity.rogue') : 0);
    const velocity = stats.velocity === undefined ? null : stats.velocity * (mod.velocity || 1) * (1 + velocityBonus / 100);
    const estimate = selfAttacking.has(weapon.kind) ? null : damage * (1 + Math.min(crit || 0, 100) / 100) * 60 / useTime;
    return { stats, type, whip, itemDamage, damageBonus, damage, canCrit, baseCrit, critBonus, crit, itemUseTime, speedBonus, useTime,
      knockback: stats.knockback * (mod.knockback || 1), itemMana, manaCost, mana, velocityBonus, velocity, estimate };
  }
  const round = (value, digits = 2) => String(Math.round(value * 10 ** digits) / 10 ** digits);
  const signed = (value, unit = '') => (value > 0 ? '+' : value < 0 ? '−' : '') + round(Math.abs(value)) + unit;
  function modifierSummary(modifier, fields = ['damage', 'speed', 'crit', 'mana', 'knockback', 'velocity', 'size', 'stealth']) {
    const labels = { damage: 'damage', speed: 'speed', crit: 'crit', mana: 'mana cost', knockback: 'knockback', velocity: 'velocity', size: 'size', stealth: 'stealth' };
    return fields.filter(field => modifier[field] !== undefined).map(field => {
      const change = field === 'crit' ? modifier.crit : Math.round((field === 'speed' ? 1 - modifier.speed : modifier[field] - 1) * 1000) / 10;
      return change ? signed(change, '%') + ' ' + labels[field] : '';
    }).filter(Boolean).join(', ');
  }
  const effectNames = { defense: 'Defense', manaMax: 'Maximum mana', manaCost: 'Mana cost', minions: 'Minion slots', sentries: 'Sentry slots',
    stealth: 'Maximum stealth', ammoSave: 'Chance to save ammo', whipRange: 'Whip range', moveSpeed: 'Movement speed', lifeMax: 'Maximum life',
    lifeRegen: 'Life regeneration', damageReduction: 'Damage reduction', armorPenetration: 'Armor penetration', aggro: 'Aggro',
    'speed.all': 'Attack speed', 'speed.melee': 'Melee speed', 'speed.whip': 'Whip speed', 'velocity.all': 'Projectile velocity', 'velocity.rogue': 'Rogue velocity' };
  const effectOrder = ['defense', 'damage', 'crit', 'speed', 'manaMax', 'manaCost', 'minions', 'sentries', 'stealth', 'ammoSave', 'velocity', 'whipRange',
    'moveSpeed', 'lifeMax', 'lifeRegen', 'damageReduction', 'armorPenetration', 'aggro'];
  const scopeOrder = ['all', 'melee', 'ranged', 'magic', 'summon', 'rogue', 'whip'];
  function effectLabel(key) {
    const [stat, scope] = key.split('.');
    if (stat === 'damage') return scope === 'all' ? 'Damage' : classLabel(scope) + ' damage';
    if (stat === 'crit') return (scope === 'all' ? 'Critical' : classLabel(scope) + ' critical') + ' strike chance';
    return effectNames[key] || key;
  }
  function effectValue(key, value) {
    if (key === 'defense') return round(value);
    if (key === 'manaCost') return signed(-value, '%');
    return signed(value, /^(?:damage|crit|speed|velocity)\.|^(?:moveSpeed|damageReduction|ammoSave|whipRange)$/.test(key) ? '%' : key === 'lifeRegen' ? ' HP/s' : '');
  }
  const effectRank = key => {
    const [stat, scope = 'all'] = key.split('.');
    return effectOrder.indexOf(stat) * 10 + scopeOrder.indexOf(scope);
  };
  // Effects that change the shown weapon's numbers.
  function affectsWeapon(key, result) {
    const [stat, scope] = key.split('.');
    if (stat === 'damage' || stat === 'crit') return (scope === 'all' || scope === result.type) && (stat === 'damage' || result.canCrit);
    if (stat === 'speed') return scope === 'all' || (scope === 'melee' && (result.type === 'melee' || result.whip)) || (scope === 'whip' && result.whip);
    if (stat === 'velocity') return result.velocity !== null && (scope === 'all' || scope === result.type);
    return key === 'manaCost' && result.mana !== null;
  }

  function loadoutItems(kind, table) {
    const reached = reachedStages(loadoutStage);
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
  function fillLoadout(keepHead = true, preferredWeapon = loadoutWeapon.value) {
    const weapons = loadoutItems('weapons', loadout.weapons), armor = loadoutItems('armor', loadout.armor);
    const previousArmor = loadoutArmor.value;
    loadoutOptions(loadoutWeapon, weapons, stageOrder, 'stage');
    loadoutWeapon.value = weapons.some(item => item.name === preferredWeapon) ? preferredWeapon : weapons[0]?.name || '';
    loadoutOptions(loadoutArmor, armor, stageOrder, 'stage', new Option('No armor', ''));
    loadoutArmor.value = armor.some(item => item.name === previousArmor) ? previousArmor : '';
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
    return weapon ? loadout.weapons[weapon.name].damageType : classDamage[loadoutClass.value];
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
  const dockTarget = document.querySelector('#dock-target'), dockTargetField = document.querySelector('#dock-target-field');
  const dockStatus = document.querySelector('#dock-status'), dockEditor = document.querySelector('#dock-editor');
  const dockReturn = document.querySelector('#dock-return');
  const dockWeapon = document.querySelector('#dock-weapon'), dockAccessories = document.querySelector('#dock-accessories');
  let equipmentScroll = 0;
  let equipped = [];
  const accessoryCapacity = () => Number(slotCount.value) || 5;
  function updateDock(weapon) {
    const count = accessoryCapacity(), filled = equipped.filter(Boolean).length;
    dockWeapon.textContent = weapon?.name || 'No weapon selected';
    dockAccessories.textContent = filled + ' of ' + count + ' accessories';
    const previousTarget = dockTarget.value;
    dockTarget.replaceChildren(new Option(filled === count ? 'All slots full' : 'First empty slot', ''),
      ...Array.from({ length: count }, (_, i) => new Option('Slot ' + (i + 1) + ' · ' + (equipped[i] || 'Empty'), String(i))));
    dockTarget.value = previousTarget && Number(previousTarget) < count ? previousTarget : '';
  }
  function equipWeapon(item) {
    prepareLoadout();
    const classChanged = loadoutClass.value !== classFilter.value;
    loadoutClass.value = classFilter.value;
    const reached = reachedStages(loadoutStage);
    const later = reached && !reached.has(item.stage);
    if (later) loadoutStage.value = item.stage;
    fillLoadout(!classChanged, item.name);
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
  function accessorySummary(item) {
    const keys = Object.keys(item.effects).sort((a, b) => effectRank(a) - effectRank(b));
    if (!keys.length) return item.notes[0] || '';
    const parts = keys.slice(0, 3).map(key => effectValue(key, item.effects[key]) + ' ' + effectLabel(key).toLowerCase());
    return parts.join(', ') + (keys.length > 3 ? ', and more' : '');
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

  function statBox(label, value, detail) {
    const box = element('div', 'stat');
    const dd = element('dd');
    dd.append(element('strong', null, value));
    if (detail) dd.append(element('span', 'stat-detail', detail));
    box.append(element('dt', null, label), dd);
    return box;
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
  function renderResult(weapon, modifier, result) {
    loadoutResult.replaceChildren();
    if (!weapon) {
      loadoutResult.append(element('p', 'uses-empty', 'No weapons with stats are obtainable by this milestone. Choose a later milestone.'));
      return;
    }
    const head = element('div', 'loadout-weapon'), title = element('div');
    const tile = element('span', 'tile'); tile.setAttribute('aria-hidden', 'true');
    const img = element('img'); img.alt = ''; img.src = weapon.sprite; tile.append(img);
    const link = element('a', null, (modifier ? modifier.name + ' ' : '') + weapon.name); link.href = weapon.url; link.target = '_blank'; link.rel = 'noopener';
    title.append(link, element('small', 'item-kind', [weapon.kind, classLabel(result.type) + ' damage', weapon.stage].filter(Boolean).join(' · ')));
    head.append(tile, title, element('span', 'origin' + (weapon.origin === 'Calamity' ? ' mod' : ''), weapon.origin));
    const { stats } = result;
    const grid = element('dl', 'stat-grid');
    grid.append(statBox('Damage', String(result.damage), result.damage !== stats.damage ? stats.damage + ' base' : 'Base'));
    if (result.canCrit) grid.append(statBox('Critical chance', round(result.crit) + '%', result.crit !== result.baseCrit ? result.baseCrit + '% base' : 'Base'));
    grid.append(statBox('Use time', result.useTime + ' frames', round(60 / result.useTime) + ' uses per second' + (result.useTime !== stats.useTime ? ' · ' + stats.useTime + ' base' : '')));
    grid.append(statBox('Knockback', round(result.knockback), result.knockback !== stats.knockback ? round(stats.knockback) + ' base' : 'Base'));
    if (result.mana !== null) grid.append(statBox('Mana cost', String(result.mana), result.mana !== stats.mana ? stats.mana + ' base' : 'Base'));
    if (result.velocity !== null) grid.append(statBox('Velocity', round(result.velocity), result.velocity !== stats.velocity ? round(stats.velocity) + ' base' : 'Base'));
    if (modifier?.size) grid.append(statBox('Size', signed(Math.round((modifier.size - 1) * 1000) / 10, '%'), 'From ' + modifier.name));
    if (modifier?.stealth) grid.append(statBox('Stealth generation', signed(Math.round((modifier.stealth - 1) * 1000) / 10, '%'), 'From ' + modifier.name));
    const estimate = element('div', 'estimate');
    if (result.estimate === null) estimate.append(element('p', null, 'Minions and sentries attack on their own, so there is no per-use estimate. Their damage per hit is shown above.'));
    else {
      estimate.append(element('span', 'estimate-label', 'Estimated damage per second'), element('strong', null, String(Math.round(result.estimate))));
      estimate.append(element('p', null, 'Counts expected critical strikes. Assumes one hit per use against an enemy with no defense' +
        (result.type === 'ranged' ? ', before ammo damage.' : result.type === 'rogue' ? ', without stealth strikes.' : '.')));
    }
    const steps = element('ul', 'breakdown');
    const step = text => steps.append(element('li', null, text));
    if (modifier?.damage || result.damageBonus) {
      step('Damage: ' + stats.damage + (modifier?.damage ? ' × ' + modifier.damage + ' (' + modifier.name + ') = ' + result.itemDamage : '') +
        (result.damageBonus ? ', then ' + signed(result.damageBonus, '%') + ' ' + result.type + ' damage = ' + result.damage : ''));
    }
    if (result.canCrit && result.crit !== result.baseCrit) {
      step('Critical chance: ' + result.baseCrit + '% base' + (modifier?.crit ? ' ' + signed(modifier.crit, '%') + ' ' + modifier.name : '') +
        (result.critBonus ? ' ' + signed(result.critBonus, '%') + ' equipment' : '') + ' = ' + round(result.crit) + '%');
    }
    if (modifier?.speed || result.speedBonus) {
      step('Use time: ' + stats.useTime + (modifier?.speed ? ' × ' + modifier.speed + ' (' + modifier.name + ') = ' + result.itemUseTime : '') +
        (result.speedBonus ? ', then ÷ ' + round(1 + result.speedBonus / 100) + ' for ' + signed(result.speedBonus, '%') + ' speed = ' + result.useTime : '') + ' frames');
    }
    if (result.mana !== null && result.mana !== stats.mana) {
      step('Mana cost: ' + stats.mana + (modifier?.mana ? ' × ' + modifier.mana + ' (' + modifier.name + ') = ' + result.itemMana : '') +
        (result.mana !== result.itemMana ? ', then ' + signed(-result.manaCost, '%') + ' mana cost = ' + result.mana : ''));
    }
    const source = element('p', 'recipe-source', 'Stats from ' + (sourceLabels[stats.source] || 'the wikis') + (stats.corrected ? ', with a manual correction' : '') + '.');
    loadoutResult.append(head);
    if (stats.note) loadoutResult.append(element('p', 'loadout-note', stats.note));
    loadoutResult.append(grid, estimate);
    if (steps.children.length) loadoutResult.append(steps);
    loadoutResult.append(source);
  }
  function renderBonuses(armor, accessories, effects, result) {
    loadoutBonuses.replaceChildren(element('h3', null, 'Equipment bonuses'));
    const sources = [...(armor ? [{ name: armor.name, effects: armor.variant.effects, notes: armor.variant.notes, source: armor.entry.source }] : []),
      ...accessories.map(item => ({ name: item.name, effects: item.effects, notes: item.notes, source: item.source }))];
    if (!sources.length) {
      loadoutBonuses.append(element('p', 'loadout-empty', 'No armor or accessories selected. Choose them above to add their bonuses.'));
      return;
    }
    if (armor) loadoutBonuses.append(element('p', 'loadout-armor-name', armor.name + (armor.variant.name ? ' · with ' + armor.variant.name : '')));
    if (accessories.length) loadoutBonuses.append(element('p', 'loadout-accessory-names', accessories.map(item => item.name).join(' · ')));
    const keys = Object.keys(effects).filter(key => effects[key]).sort((a, b) => effectRank(a) - effectRank(b));
    if (keys.length) {
      const ul = element('ul', 'effects');
      for (const key of keys) {
        const li = element('li', result && affectsWeapon(key, result) ? 'applies' : null);
        li.dataset.effect = key;
        // Hovering a total shows where it comes from.
        li.title = sources.filter(source => source.effects[key]).map(source => source.name + ' ' + effectValue(key, source.effects[key])).join(', ');
        li.append(element('span', null, effectLabel(key)), element('strong', null, effectValue(key, effects[key])));
        ul.append(li);
      }
      loadoutBonuses.append(ul);
      if (result && keys.some(key => affectsWeapon(key, result))) loadoutBonuses.append(element('p', 'effects-key', 'Highlighted bonuses change this weapon’s stats.'));
    }
    for (const source of sources.filter(entry => entry.notes.length)) {
      loadoutBonuses.append(element('h4', null, source === sources[0] && armor ? 'Other ' + armor.name + ' effects' : source.name));
      const notes = element('ul', 'armor-notes');
      for (const note of source.notes) notes.append(element('li', null, note));
      loadoutBonuses.append(notes);
    }
    const hosts = [...new Set(sources.map(source => sourceLabels[source.source] || 'the wikis'))];
    loadoutBonuses.append(element('p', 'recipe-source', 'Bonuses from ' + hosts.join(' and ') + '.'));
  }
  function renderCompare(weapon, current, effects) {
    loadoutCompare.replaceChildren();
    if (!weapon) { compareNote.textContent = ''; return; }
    const options = modifiersFor(loadout.weapons[weapon.name]);
    if (!options.length) {
      compareNote.textContent = 'This weapon cannot have modifiers.';
      return;
    }
    const rows = [null, ...options].map(modifier => ({ modifier, result: finalStats(weapon, modifier, effects) }));
    const perSecond = rows[0].result.estimate !== null;
    const score = row => perSecond ? row.result.estimate : row.result.damage;
    const baseline = score(rows[0]);
    rows.sort((a, b) => score(b) - score(a) || (a.modifier?.name || '').localeCompare(b.modifier?.name || '', 'en'));
    compareNote.textContent = options.length + ' modifiers this weapon can roll, with the equipment above, sorted by ' +
      (perSecond ? 'estimated damage per second.' : 'damage.') + ' Select one to equip it.';
    const canCrit = rows[0].result.canCrit, mana = rows[0].result.mana !== null;
    const otherFields = ['velocity', 'size', 'stealth'], other = options.some(modifier => modifierSummary(modifier, otherFields));
    const table = element('table', 'compare-table'), head = element('tr');
    for (const label of ['Modifier', 'Damage', ...(canCrit ? ['Crit'] : []), 'Use time', 'Knockback', ...(mana ? ['Mana'] : []), ...(other ? ['Other'] : []),
      perSecond ? 'Est. DPS' : 'Change']) {
      const th = element('th', label === 'Other' ? 'other' : null, label); th.scope = 'col'; head.append(th);
    }
    const thead = element('thead'); thead.append(head);
    const tbody = element('tbody');
    for (const { modifier, result } of rows) {
      const tr = element('tr', (modifier?.id || '') === (current?.id || '') ? 'current' : null);
      tr.dataset.modifier = modifier?.id || '';
      const pick = element('button', 'pick', modifier ? modifier.name : 'None');
      pick.type = 'button';
      pick.title = modifier ? modifierSummary(modifier) : 'No modifier';
      pick.addEventListener('click', () => { loadoutModifier.value = modifier?.id || ''; renderLoadout(); });
      const name = element('td'); name.append(pick); tr.append(name);
      const cell = text => tr.append(element('td', null, text));
      cell(String(result.damage));
      if (canCrit) cell(round(result.crit) + '%');
      cell(String(result.useTime));
      cell(round(result.knockback));
      if (mana) cell(String(result.mana));
      if (other) tr.append(element('td', 'other', (modifier && modifierSummary(modifier, otherFields)) || '—'));
      const change = baseline ? Math.round((score({ result }) / baseline - 1) * 1000) / 10 : 0;
      const last = element('td', 'score');
      if (perSecond) last.append(element('strong', null, String(Math.round(result.estimate))), ' ');
      last.append(element('span', 'change' + (change > 0 ? ' up' : change < 0 ? ' down' : ''), change ? signed(change, '%') : '±0%'));
      tr.append(last);
      tbody.append(tr);
    }
    table.append(thead, tbody);
    loadoutCompare.append(table);
  }

  stage.addEventListener('change',stageChanged);
  for (const filter of [includeWeapons, includeArmor, includeAccessories, weaponKind]) filter.addEventListener('change', render);
  equipmentSort.addEventListener('change',render);
  phaseFilter.addEventListener('change',phaseChanged);
  both.addEventListener('change',render);
  source.addEventListener('change',render);order.addEventListener('change',render);query.addEventListener('input',render);
  for (const key of Object.keys(views)) viewButtons[key].addEventListener('click', () => setView(key));
  craftingQuery.addEventListener('input', renderCrafting);
  craftingClass.addEventListener('change', renderCrafting);
  craftingStage.addEventListener('change', renderCrafting);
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
  const guide=document.querySelector('#guide');
  document.querySelector('#notes').addEventListener('click',()=>guide.showModal());
  guide.querySelector('.close').addEventListener('click',()=>guide.close());
  classFilter.addEventListener('change',changeClass);
  setView('equipment');
  changeClass();
  phaseChanged();
})();
