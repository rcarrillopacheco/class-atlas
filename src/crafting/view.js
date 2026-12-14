function createCraftingView(atlas, { openGuide, showInAtlas }) {
  const { crafting, registry, stageOrder, atlasItems, isAtlasWeapon, classOptions, stageOptions, reachedStages } = atlas;
  const craftingQuery = document.querySelector('#material-query');
  const craftingClass = document.querySelector('#crafting-class'), craftingStage = document.querySelector('#crafting-stage');
  const materialList = document.querySelector('#material-list'), usesPanel = document.querySelector('#uses');
  craftingClass.replaceChildren(new Option('All classes', ''), ...classOptions());
  stageOptions(craftingStage, 'Any milestone');
  const materialRows = createRowRenderer(materialList), resultRows = createRowRenderer(usesPanel);
  let selectedMaterial = '';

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
      for (const place of [...recipe.stations, ...Object.values(recipe.locations)]) {
        if (place !== 'By Hand') { add(place); stations.add(place); }
      }
    }
  }
  const accepts = (name, target) => name === target || (material(name).members || []).includes(target);
  function chip(name, amount, current, label) {
    const info = material(name);
    const target = info.members ? info.members[0] : name;
    const button = element('button', 'chip' + (current && accepts(name, current) ? ' current' : ''));
    button.type = 'button';
    button.dataset.material = target;
    button.title = 'Show ' + info.label + ' in the crafting guide';
    button.append(icon(info, 'chip-icon'), element('span', 'chip-name', label || info.label));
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
    for (const condition of recipe.conditions) {
      const location = recipe.locations[condition];
      block.append(location ? chip(location, undefined, current, condition) : element('p', 'recipe-label', condition));
    }
    return block;
  }
  function mode(recipes) {
    ui('recipe-explorer').hidden = !recipes;
    ui('recipe-explorer').open = recipes;
    ui('materials-mode').hidden = recipes;
    ui('find-recipes').setAttribute('aria-pressed',String(recipes));
    ui('browse-materials').setAttribute('aria-pressed',String(!recipes));
  }
  ui('find-recipes').addEventListener('click',()=>mode(true));
  ui('browse-materials').addEventListener('click',()=>mode(false));
  mode(false);
  const { equipmentRecipes, refresh, open } = createRecipeExplorer(crafting.index, () => { openGuide(); mode(true); }, atlas.world, id => atlas.planner.tools(id));
  function recipeDropdown(weapon, expanded) {
    if (!isAtlasWeapon(weapon)) return equipmentRecipes(weapon);
    const recipes = crafting.recipes[weapon.name];
    if (!recipes) return equipmentRecipes(weapon);
    const details = element('details', 'recipes');
    details.append(element('summary', null, recipes.length > 1 ? recipes.length + ' recipes' : 'Recipe'));
    const fill = () => {
      if (details.children.length > 1) return;
      details.append(...recipes.map((recipe, i) => recipeBlock(recipe, recipes.length > 1 ? 'Recipe ' + (i + 1) : '')));
      const sources = [...new Set(recipes.map(recipe => sourceLabels[recipe.source] || recipe.source))];
      details.append(element('p', 'recipe-source', 'Recipe data from ' + sources.join(' and ') + '.'));
      const chain = equipmentRecipes(weapon);
      if (chain) details.append(chain);
    };
    details.addEventListener('toggle', () => { if (details.open) fill(); });
    if (expanded) { fill(); details.open = true; }
    return details;
  }

  function visibleUses(name, reached = atlas.browse.reached(craftingStage.value)) {
    return (uses.get(name) || []).flatMap(({ owners, recipe }) => {
      const owner = owners.find(entry => (!craftingClass.value || entry.playerClass === craftingClass.value) &&
        atlas.world.allows(entry.item) && (!reached || reached.has(entry.item.stage)));
      return owner ? [{ owner, recipe }] : [];
    });
  }
  const matchesSearch = name => {
    const term = normalize(craftingQuery.value);
    return normalize(material(name).label).includes(term) || normalize(name).includes(term);
  };
  function renderCrafting() {
    const reached = atlas.browse.reached(craftingStage.value);
    const entries = [...uses.keys()].filter(matchesSearch)
      .map(name => ({ name, info: material(name), count: new Set(visibleUses(name, reached).map(use => use.owner.item.name)).size }))
      .filter(entry => entry.count)
      .sort((a, b) => a.info.label.localeCompare(b.info.label, 'en'));
    const pending = [];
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
      for (const entry of rows) pending.push(() => {
        const li = element('li'), button = element('button', 'material');
        button.type = 'button';
        button.dataset.material = entry.name;
        button.setAttribute('aria-pressed', String(entry.name === selectedMaterial));
        button.append(icon(entry.info, 'chip-icon'), element('span', 'material-name', entry.info.label),
          element('span', 'count', String(entry.count)));
        button.title = entry.count + ' atlas weapon' + (entry.count === 1 ? '' : 's');
        button.addEventListener('click', () => selectMaterial(entry.name));
        li.append(button); ul.append(li);
      });
      section.append(ul); materialList.append(section);
    }
    materialRows.render(pending);
    if (!entries.length) materialList.append(element('p', 'empty-note', 'No materials or stations match these filters.'));
    document.querySelector('#material-summary').textContent = entries.length + ' of ' + uses.size + ' ingredients and stations';
    renderUses();
  }
  function renderUses() {
    resultRows.render([]);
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
    if (info.owner && atlas.world.allows(info.owner.item)) {
      const show = element('button', 'show-in-atlas', 'Show in atlas'); show.type = 'button';
      show.addEventListener('click', () => showInAtlas(info.owner)); meta.append(show);
    }
    const id = info.owner?.item.gameId || atlas.planner?.idFor(info.label);
    if (id && crafting.index.labels[id]) {
      meta.append(action('How to obtain', () => open(id)));
      for (const recipe of crafting.index.recipes[id] || []) {
        title.append(element('p','uses-meta','Makes '+recipe.amount+' · '+recipe.inputs.map(([k,n])=>
          crafting.index.labels[k]+' × '+n).join(', ')+' · '+(recipe.stations.map(k=>crafting.index.labels[k]).join(', ') || 'By hand')));
      }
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
      reset.addEventListener('click', () => { atlas.browse.reset(); });
      empty.append(reset); usesPanel.append(empty);
      return;
    }
    usesPanel.append(element('p', 'uses-count', items.length + ' atlas weapon' + (items.length === 1 ? (station ? ' is' : ' uses this') : (station ? 's are' : 's use this')) +
      (station ? ' crafted here.' : '.')));
    const ul = element('ul', 'weapons uses-list');
    resultRows.render(items.map(({ owner, recipes }) => () => {
      const li = element('li', 'use'), top = element('div', 'weapon');
      li.dataset.result = owner.item.name;
      const tile = element('span', 'tile'); tile.setAttribute('aria-hidden', 'true');
      const img = element('img'); img.alt = ''; img.src = owner.item.sprite; tile.append(img);
      const link = element('a', null, owner.item.name); link.href = owner.item.url; link.target = '_blank'; link.rel = 'noopener';
      top.append(tile, link, element('small', 'item-kind', registry[owner.playerClass].label + ' · ' + owner.item.stage));
      const show = element('button', 'show-in-atlas', 'Show in atlas'); show.type = 'button';
      show.addEventListener('click', () => showInAtlas(owner));
      top.append(show);
      li.append(top, ...recipes.map(recipe => recipeBlock(recipe, '', selectedMaterial)));
      ul.append(li);
    }));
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
    openGuide();
    mode(false);
    selectMaterial(name);
  }

  craftingQuery.addEventListener('input', renderCrafting);
  craftingClass.addEventListener('change', renderCrafting);
  craftingStage.addEventListener('change', renderCrafting);

  return { open, render: renderCrafting, recipeDropdown, equipmentRecipes, worldChanged() { refresh(); renderCrafting(); } };
}
