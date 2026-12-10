(() => {
  const { phases, classes, crafting = { recipes: {}, materials: {} } } = JSON.parse(document.querySelector('#catalog').textContent);
  const typeFilter=document.querySelector('#category');
  const classFilter=document.querySelector('#player-class');
  const labels={Combined:'Combined',Weapons:'Weapons',Armor:'Armor',Minion:'Minions',Sentry:'Sentries',Whip:'Whips',Special:'Special summons',
    Bow:'Bows and repeaters',Gun:'Guns',Launcher:'Launchers',Flamethrower:'Flamethrowers',Other:'Other ranged',Bomb:'Bombs',Boomerang:'Boomerangs',Dagger:'Daggers',Javelin:'Javelins','Spiky Ball':'Spiky balls','Other Rogue':'Other rogue',
    Sword:'Swords',Yoyo:'Yoyos',Spear:'Spears',Flail:'Flails',Thrown:'Thrown melee','Other Melee':'Other melee'};
  const weaponKinds={summoner:['Minion','Sentry','Whip','Special'],ranged:['Bow','Gun','Launcher','Flamethrower','Other'],rogue:['Bomb','Boomerang','Dagger','Javelin','Spiky Ball','Other Rogue'],
    melee:['Sword','Yoyo','Spear','Boomerang','Flail','Thrown','Other Melee']};
  const classLabel = key => key[0].toUpperCase() + key.slice(1);
  const stageOrder = Object.values(phases).flat();
  let catalogs;
  function changeClass() {
    const items=classes[classFilter.value];
    catalogs={Combined:[...items.weapons,...items.armor].sort((a,b)=>a.name.localeCompare(b.name,'en')),Weapons:items.weapons,Armor:items.armor};
    for(const kind of weaponKinds[classFilter.value]||[]) catalogs[kind]=items.weapons.filter(item=>item.kind===kind);
    const previous=typeFilter.value;
    typeFilter.replaceChildren(...Object.keys(catalogs).map(key=>new Option(labels[key],key)));
    typeFilter.value=Object.hasOwn(catalogs,previous)?previous:'Combined';
    render();
  }
  const phaseFilter = document.querySelector('#phase');
  const stage = document.querySelector('#stage'), source = document.querySelector('#source');
  const query = document.querySelector('#query'), list = document.querySelector('#list');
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

  function rowFor(weapon) {
    const row = element('li','row'), identity = element('div','weapon');
    const tile=element('span','tile');tile.setAttribute('aria-hidden','true');
    const img=element('img');img.alt='';img.src=weapon.sprite;tile.append(img);
    const link=element('a',null,weapon.name);link.href=weapon.url;link.target='_blank';link.rel='noopener';
    identity.append(tile,link);
    if(weapon.kind) identity.append(element('small','item-kind',weapon.kind));
    const note=element('div','route',weapon.note);
    if(weapon.reference && weapon.reference!==weapon.url){
      const ref=element('a',null,'Source');ref.href=weapon.reference;ref.target='_blank';ref.rel='noopener';note.append(' ',ref);
    }
    const recipes = recipeDropdown(weapon);
    if (recipes) note.append(recipes);
    row.append(identity,note,element('span','origin'+(weapon.origin==='Calamity'?' mod':''),weapon.origin));
    return row;
  }
  const normalize = value => value.normalize('NFKD').replace(/[‘’']/g,'').toLowerCase().trim();
  function render() {
    const selected=stage.value, term=normalize(query.value);
    const included=new Set([selected]);
    if(selected in mechOrder) included.add(order.value);
    if(!endgame.hidden && both.checked) included.add('Exo Mechs and Supreme Calamitas');
    if(selected==='Hive Mind' || selected==='The Perforators') included.add('Hive Mind or Perforators');
    const phaseStages=phases[phaseFilter.value];
    const catalog=catalogs[typeFilter.value];
    const matches=catalog.filter(w=>(!phaseStages || phaseStages.includes(w.stage)) && (!selected || included.has(w.stage)) &&
      (!source.value || w.origin===source.value) && normalize(w.name).includes(term));
    document.querySelector('#heading').textContent=selected?(classFilter.value==='rogue'?'Rogue progression (some estimates)':'Newly obtainable'):typeFilter.value==='Combined'?'Equipment index':typeFilter.value;
    document.querySelector('#summary').textContent=matches.length+' of '+catalog.length+' entries';
    list.replaceChildren();
    for(const [phase,stages] of Object.entries(phases)) {
      for(const name of stages) {
        const rows=matches.filter(w=>w.stage===name);
        if(!rows.length)continue;
        const group=element(selected?'section':'details','group');
        const head=element(selected?'div':'summary','group-head'), left=element('div');
        if (!selected) {
          group.dataset.milestone=name;
          group.open=!collapsed.has(name);
          group.addEventListener('toggle', () => {
            if (!group.isConnected) return;
            rememberFold(group);
            updateFoldAll();
          });
        }
        left.append(element('span',selected?'gem':'chevron'),element('h3',null,name));
        head.append(left,element('span','phase',phase));
        const ul=element('ul','weapons');
        ul.append(...rows.map(rowFor));group.append(head,ul);list.append(group);
      }
    }
    expandRecipe = '';
    updateFoldAll();
    if(!matches.length) {
      const empty=element('div','empty');
      const stageOnly=selected && !source.value && !term;
      empty.append(element('strong',null,stageOnly?'No new equipment here':'No items found'),element('p',null,stageOnly?'This catalog has no new equipment at this milestone.':'No items in this catalog match your current filters.'));
      const reset=element('button','reset','Clear filters');
      reset.addEventListener('click',()=>{typeFilter.value='Combined';phaseFilter.value='';source.value='';query.value='';phaseChanged();phaseFilter.focus()});
      empty.append(reset);list.append(empty);
    }
  }
  function stageChanged() {
    orderField.hidden=!(stage.value in mechOrder);
    if(!orderField.hidden)order.value=mechOrder[stage.value];
    endgame.hidden=!['Supreme Calamitas','Exo Mechs'].includes(stage.value);
    both.checked=false;
    if(!endgame.hidden)document.querySelector('#other-boss').textContent='I’ve also defeated '+(stage.value==='Exo Mechs'?'Supreme Calamitas':'the Exo Mechs');
    render();
  }

  // Views: the equipment index and the crafting guide.
  const views = { equipment: document.querySelector('#equipment-view'), crafting: document.querySelector('#crafting-view') };
  const viewButtons = { equipment: document.querySelector('#view-equipment'), crafting: document.querySelector('#view-crafting') };
  const viewSwitch = document.querySelector('#views');
  function setView(name) {
    for (const key of Object.keys(views)) {
      views[key].hidden = key !== name;
      viewButtons[key].setAttribute('aria-pressed', String(key === name));
    }
    if (name === 'crafting') renderCrafting();
  }
  const craftingQuery = document.querySelector('#material-query');
  const craftingClass = document.querySelector('#crafting-class'), craftingStage = document.querySelector('#crafting-stage');
  const materialList = document.querySelector('#material-list'), usesPanel = document.querySelector('#uses');
  craftingClass.replaceChildren(new Option('All classes', ''), ...Object.keys(classes).map(key => new Option(classLabel(key), key)));
  stageOptions(craftingStage, 'Any milestone');
  let selectedMaterial = '';
  // Milestones reached by the chosen one, including the combined milestones it completes.
  function reachedStages() {
    const selected = craftingStage.value;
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
    changeClass();
    typeFilter.value = 'Combined'; phaseFilter.value = ''; source.value = ''; query.value = owner.item.name;
    expandRecipe = owner.item.name;
    setView('equipment');
    phaseChanged();
    viewSwitch.scrollIntoView?.({ block: 'start' });
  }

  stage.addEventListener('change',stageChanged);
  typeFilter.addEventListener('change',render);
  phaseFilter.addEventListener('change',phaseChanged);
  both.addEventListener('change',render);
  source.addEventListener('change',render);order.addEventListener('change',render);query.addEventListener('input',render);
  for (const key of Object.keys(views)) viewButtons[key].addEventListener('click', () => setView(key));
  craftingQuery.addEventListener('input', renderCrafting);
  craftingClass.addEventListener('change', renderCrafting);
  craftingStage.addEventListener('change', renderCrafting);
  const guide=document.querySelector('#guide');
  document.querySelector('#notes').addEventListener('click',()=>guide.showModal());
  guide.querySelector('.close').addEventListener('click',()=>guide.close());
  classFilter.addEventListener('change',changeClass);
  setView('equipment');
  changeClass();
  phaseChanged();
})();
