function createEquipmentView(atlas, { recipeDropdown, equipItem, isEquipped, relevantAccessory }) {
  const { classes, phases, registry, loadout, stageOrder, classOptions, stageOptions, isAtlasWeapon } = atlas;
  const classFilter=document.querySelector('#player-class');
  const includeWeapons = document.querySelector('#include-weapons'), includeArmor = document.querySelector('#include-armor');
  const includeAccessories = document.querySelector('#include-accessories');
  const wings = document.querySelector('#include-wings'), tools = document.querySelector('#include-tools');
  const ammo = document.querySelector('#include-ammo');
  const weaponKind = document.querySelector('#weapon-kind'), weaponKindField = document.querySelector('#weapon-kind-field');
  const dockTargetField = document.querySelector('#dock-target-field');
  const selectedClass = classFilter.value;
  classFilter.replaceChildren(new Option('All classes',''), ...classOptions());
  classFilter.value = Object.hasOwn(classes, selectedClass) ? selectedClass : Object.keys(classes)[0];
  const relevance = ui('gear-relevant');
  relevance.addEventListener('change',render);
  const filters = gearFilter(atlas,ui('gear-filter'),ui('active-filters'),render);
  const types = [includeWeapons,includeArmor,includeAccessories,wings,tools,ammo];
  ui('filter-toggle').addEventListener('click',()=>{
    const b = ui('filter-toggle');
    b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded') !== 'true'));
  });
  let solo = false;
  ui('solo').addEventListener('click', () => { solo = !solo; ui('solo').textContent = solo ? 'Choose one type…' : 'Only…'; });
  ui('everything').addEventListener('click', () => { types.forEach(t => t.checked = true); render(); });
  ui('core').addEventListener('click', () => { resetEquipmentTypes(); render(); });
  for (const t of types) t.addEventListener('change', () => {
    if (!solo) return;
    types.forEach(other => other.checked = other === t);
    solo = false; ui('solo').textContent = 'Only…';
  });
  let expandRecipe = '';

  function resetEquipmentTypes() {
    includeWeapons.checked = includeArmor.checked = true;
    includeAccessories.checked = wings.checked = tools.checked = ammo.checked = false;
    weaponKind.value = '';
    relevance.checked = false;
  }
  function updateWeaponKinds() {
    const labels = registry[classFilter.value].kinds;
    const kinds = Object.keys(labels);
    const previous = weaponKind.value;
    weaponKind.replaceChildren(new Option('All weapon types', ''), ...kinds.map(kind => new Option(labels[kind], kind)));
    weaponKind.value = kinds.includes(previous) ? previous : '';
  }
  const phaseFilter = document.querySelector('#phase');
  const stage = document.querySelector('#stage'), stageTo = document.querySelector('#stage-to'), source = document.querySelector('#source');
  const query = document.querySelector('#query'), list = document.querySelector('#list');
  const equipmentSort = document.querySelector('#equipment-sort');
  const equipmentStageField = document.querySelector('#equipment-stage-field'), stageToField = document.querySelector('#equipment-stage-to-field');
  const foldAll = document.querySelector('#fold-all');
  function density(compact) {
    list.dataset.compact = String(compact);
    ui('density').textContent = compact ? 'Detailed' : 'Compact';
    saveLocal('density',{compact});
  }
  density(!!readLocal('density').compact);
  ui('density').addEventListener('click',()=>density(list.dataset.compact !== 'true'));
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
    for (const select of [stage, stageTo]) {
      if (phaseFilter.value) {
        select.replaceChildren(new Option('Any milestone', ''));
        for (const name of phases[phaseFilter.value]) select.add(new Option(name, name));
      } else stageOptions(select, 'Any milestone');
    }
    previousFrom = '';
    stageChanged();
  }
  // The range runs from the first milestone through the last in progression order. Choosing only a first
  // milestone shows that milestone alone, as To follows From until it is moved past it.
  const position = name => stageOrder.indexOf(name);
  let previousFrom = '';
  function fromChanged() {
    if (!stageTo.value || stageTo.value === previousFrom || (stage.value && position(stageTo.value) < position(stage.value))) stageTo.value = stage.value;
    previousFrom = stage.value;
    stageChanged();
  }
  function toChanged() {
    if (stage.value && stageTo.value && position(stageTo.value) < position(stage.value)) stage.value = stageTo.value;
    previousFrom = stage.value;
    stageChanged();
  }
  // Milestones shown for the chosen range. A boss at the end of the range also completes the combined
  // milestones listed after it, such as the second mechanical boss, so those follow the extra controls.
  function milestonesBetween(from, to) {
    if (!from && !to) return null;
    const first = from ? position(from) : 0, last = to ? position(to) : stageOrder.length - 1;
    const single = from === to;
    const included = new Set(single ? [to] : stageOrder.slice(first, last + 1));
    const add = name => { if (single || position(name) >= first) included.add(name); };
    if (to in mechOrder) {
      const tiers = Object.values(mechOrder), reached = tiers.indexOf(order.value);
      if (single) add(order.value);
      else {
        tiers.slice(0, reached + 1).forEach(add);
        // After the third mechanical boss, the other two have been defeated as well.
        if (reached === tiers.length - 1) Object.keys(mechOrder).forEach(add);
      }
    }
    if (to === 'Hive Mind' || to === 'The Perforators') add('Hive Mind or Perforators');
    if (!endgame.hidden && both.checked) {
      add('Exo Mechs and Supreme Calamitas');
      if (!single && to === 'Exo Mechs') add('Supreme Calamitas');
    }
    return included;
  }

  const badges = new Map();
  function refreshBadges() {
    for (const [item,b] of badges) {
      b.disabled = isEquipped(item);
      b.textContent = b.disabled ? 'Equipped' : 'Equip';
    }
  }
  function rowFor(item, sort, expanded, variant) {
    const row = element('li','row'), identity = element('div','weapon');
    const tile = icon({ label: item.name, sprite: item.sprite }, 'tile');
    const link=element(item.url ? 'a' : 'strong',null,item.name);
    if (item.url) { link.href=item.url;link.target='_blank';link.rel='noopener'; }
    identity.append(tile,link);
    const owners = atlas.browse.owners(item);
    const stats = weaponStats(item);
    const dps = baseDps(item);
    const meta = [variant?.name, !classFilter.value && owners.length && owners.map(o=>registry[o.id].label).join(' / '),
      stats && stats.damage + ' damage', dps !== undefined && '≈' + Math.round(dps) + ' DPS' + (stats.trial ? ' (lab)' : ''),
      item.kind, (sort !== 'progression' || query.value) && (item.stage || item.phase)].filter(Boolean);
    if (atlas.world.active()) meta.push(atlas.world.status(item));
    const metric = item.supply || sort === 'dps' ? undefined : equipmentSorts[sort]?.metric?.(item);
    if (metric !== undefined) meta.push(equipmentSorts[sort].format(metric));
    if (meta.length) identity.append(element('small','item-kind',meta.join(' · ')));
    const note=element('div','route',item.supply || !item.phase ? item.note :
      item.source === 'registry' ? [Object.keys(item.effects).length && accessorySummary(item), ...item.notes].filter(Boolean).join(' · ') : accessorySummary(item));
    if (item.reference && item.reference !== item.url) {
      const ref=element('a',null,'Source');ref.href=item.reference;ref.target='_blank';ref.rel='noopener';note.append(' ',ref);
    }
    if (item.requirement) note.append(element('p', 'item-kind', 'Requires · ' + item.requirement));
    if (dps !== undefined) {
      const ammo = loadout.ammunition[stats.trial?.ammo || stats.usesAmmo];
      const assumptions = ['Estimated DPS without gear bonuses against zero defense',
        ammo ? ammo.name : stats.usesAmmo && 'base weapon only',
        (stats.simulation || stats.trial) && '32 px target',
        stats.trial && '10-second lab trial · ' + stats.trial.input];
      note.append(element('p','item-kind',assumptions.filter(Boolean).join(' · ')));
    }
    if (item.fallbackStage) note.append(element('p', 'item-kind', 'Also available after ' + item.fallbackStage));
    if (!classFilter.value && owners.length > 1) for (const owner of owners.slice(1))
      note.append(element('p','',registry[owner.id].label+' · '+owner.item.note));
    const recipes = recipeDropdown(item, expanded);
    if (recipes) note.append(recipes);
    const actions = element('div', 'equipment-actions');
    actions.append(element('span','origin'+(item.origin==='Calamity'?' mod':''),item.origin));
    const button = element('button', 'equip-button', 'Equip');
    button.type = 'button';
    button.setAttribute('aria-label', 'Equip ' + item.name);
    button.addEventListener('click', () => { equipItem(item,variant); refreshBadges(); });
    if (!item.supply) badges.set(item,button);
    if (!item.supply) actions.append(button);
    if (atlas.planner) note.append(atlas.planner.tools(atlas.planner.key(item)));
    const detail = element('details','item-detail');
    detail.open = expanded;
    detail.append(element('summary','',stats ? stats.useTime + ' frames · Acquisition & recipes' :
      item.effects && accessorySummary(item) || 'Details & sources'),note);
    if (isEquipped(item)) { button.textContent = 'Equipped'; button.disabled = true; }
    row.append(identity,detail,actions);
    return row;
  }
  const weaponStats = item => isAtlasWeapon(item) ? loadout.weapons[item.name] : undefined;
  // Equipment compares unmodified weapons independently of the saved build.
  const baseline = createStatCalculator(loadout, undefined, () => 32, () => true);
  const estimates = new Map();
  function baseDps(item) {
    const stats = weaponStats(item);
    if (!stats) return undefined;
    if (!estimates.has(stats)) {
      const ammoId = stats.trial?.ammo || stats.usesAmmo;
      const { estimate } = baseline.finalStats(item, null, {}, ammoId);
      estimates.set(stats, Number.isFinite(estimate) ? estimate : undefined);
    }
    return estimates.get(stats);
  }
  const accessoryDamage = item => (item.effects['damage.all'] || 0) + classBonus('damage', registry[classFilter.value].damageType, item.effects);
  const equipmentSorts = {
    newest: { label: 'Newest first' },
    name: { label: 'Name A-Z' },
    dps: { label: 'Estimated DPS (highest first)', metric: baseDps },
    damage: { label: 'Base damage (highest first)', metric: item => weaponStats(item)?.damage, format: value => value + ' base damage' },
    speed: { label: 'Use time (fastest first)', metric: item => weaponStats(item)?.useTime, format: value => value + ' frames' },
    bonus: { label: 'Class damage bonus (highest first)', metric: item => item.phase ? accessoryDamage(item) : undefined,
      format: value => signed(value, '%') + ' damage' },
    defense: { label: 'Defense bonus (highest first)', metric: item => item.phase ? item.effects.defense || 0 : undefined,
      format: value => value + ' defense' }
  };
  function updateEquipmentSort(weapons, accessories) {
    const keys = ['newest','name', ...(weapons ? ['damage', 'dps', 'speed'] : []), ...(accessories ? ['bonus', 'defense'] : [])];
    const kinds = keys.join(',');
    if (equipmentSort.dataset.kinds === kinds) return;
    const previous = equipmentSort.value;
    equipmentSort.replaceChildren(new Option('Progression', 'progression'), ...keys.map(key => new Option(equipmentSorts[key].label, key)));
    equipmentSort.value = keys.includes(previous) ? previous : 'progression';
    equipmentSort.dataset.kinds = kinds;
  }
  const rows = createRowRenderer(list);
  function render() {
    const weapons = includeWeapons.checked, armor = includeArmor.checked, accessories = includeAccessories.checked || wings.checked;
    const supplies = tools.checked || ammo.checked;
    const hasMilestoneItems = weapons || armor || accessories || supplies;
    const from = hasMilestoneItems ? stage.value : '', to = hasMilestoneItems ? stageTo.value : '', term = normalize(query.value);
    const ranged = Boolean(from || to), single = Boolean(from) && from === to;
    weaponKindField.hidden = !weapons || !Object.keys(registry[classFilter.value].kinds).length;
    equipmentStageField.hidden = stageToField.hidden = !hasMilestoneItems;
    dockTargetField.hidden = !accessories;
    orderField.hidden = !(to in mechOrder);
    endgame.hidden = !['Supreme Calamitas','Exo Mechs'].includes(to);
    updateEquipmentSort(weapons, accessories);
    const sort = equipmentSort.value;
    ui('equipment-dps-note').hidden = sort !== 'dps';
    const accept = filters.prepare(classFilter.value,weapons,armor || accessories);
    const chips = ui('active-filters');
    const relevant = classFilter.value && includeAccessories.checked;
    ui('relevant-field').hidden = !relevant;
    if (relevant && relevance.checked) chips.append(action('For my class ×',()=>{ relevance.checked=false; render(); }));
    for (const input of [source,phaseFilter]) if (input.value) chips.append(action(input.value+' ×',()=>pick(input,'')));
    if (chips.children.length || source.value || phaseFilter.value || ranged || term || !weapons || !armor || accessories || supplies || sort !== 'progression')
      chips.append(action('Clear filters', () => {
        resetEquipmentTypes(); filters.reset(); query.value = source.value = phaseFilter.value = '';
        equipmentSort.value = 'progression'; atlas.browse.apply('');
      }));
    const included = milestonesBetween(from, to);
    const phaseStages = phases[phaseFilter.value];
    const items = classes[classFilter.value];
    const catalog = [
      ...(weapons ? items.weapons.filter(item => !weaponKind.value || item.kind === weaponKind.value) : []),
      ...(armor ? items.armor : []),
      ...loadout.accessories.filter(i => i.wings ? wings.checked : includeAccessories.checked),
      ...loadout.supplies.filter(i => i.kind === 'Tool' ? tools.checked : ammo.checked)
    ];
    const matches = catalog.filter(item => {
      const progressionMatches = item.phase === 'Music tracks' ? !ranged && !phaseStages :
        (!phaseStages || phaseStages.includes(item.stage)) && (!included || included.has(item.stage));
      return atlas.world.allows(item) && progressionMatches && (!source.value || item.origin === source.value) &&
        (!relevant || !relevance.checked || relevantAccessory(item,classFilter.value)) && accept(item) && searchGear(atlas,item,term);
    });
    const span = single ? '' : from && to ? ' from ' + from + ' to ' + to : from ? ' from ' + from + ' on' : ' up to ' + to;
    document.querySelector('#heading').textContent = ranged && !accessories && !supplies ?
      'Newly obtainable' + span : 'Equipment index';
    document.querySelector('#summary').textContent=matches.length+' of '+catalog.length+' entries';
    badges.clear();
    const pending = [], expanded = expandRecipe;
    const queue = (ul, item) => pending.push(() => ul.append(rowFor(item, sort, item.name === expanded,accept.variants.get(item))));
    list.replaceChildren();
    const grouped = ['progression','newest'].includes(sort) && !term;
    if (!grouped && matches.length) {
      const { metric } = equipmentSorts[sort] || {};
      const direction = sort === 'speed' ? -1 : 1;
      const score = item => {
        const value = item.supply ? undefined : metric?.(item);
        return value === undefined ? -Infinity : direction * value;
      };
      const rank = item => !term || sort === 'dps' ? 0 : normalize(item.name) === term ? 3 : normalize(item.name).startsWith(term) ? 2 : normalize(item.name).includes(term) ? 1 : 0;
      matches.sort((a, b) => rank(b)-rank(a) || score(b) - score(a) || byName(a, b));
      const group = element('section', 'group');
      const ul = element('ul', 'weapons');
      for (const item of matches) queue(ul, item);
      group.append(ul);
      list.append(group);
    }
    if (grouped) {
      const reverse = sort === 'newest' || !!to;
      const byStage = groupItems(matches.sort(byName), item => item.stage || item.phase);
      for (const [phase, stages] of (reverse ? Object.entries(phases).reverse() : Object.entries(phases))) {
        for (const name of reverse ? [...stages].reverse() : stages) {
          appendEquipmentGroup(queue, byStage.get(name) || [], name, phase, single ? '' : name);
        }
      }
      appendEquipmentGroup(queue, byStage.get('Music tracks') || [], 'Music tracks', 'Recording conditions', 'tracks');
    }
    rows.render(pending);
    expandRecipe = '';
    updateFoldAll();
    if(!matches.length) {
      const empty=element('div','empty');
      const stageOnly=ranged && !accessories && !source.value && !term;
      empty.append(element('strong',null,stageOnly?'No new equipment here':'No items found'),element('p',null,
        !hasMilestoneItems && !accessories && !supplies ? 'Select at least one equipment type.' :
          stageOnly ? 'This catalog has no new equipment ' + (single ? 'at this milestone.' : 'in this range.') : 'No items in this catalog match your current filters.'));
      if (term && atlas.planner) atlas.planner.suggest(empty,term);
      if ((ranged || phaseStages) && term && catalog.some(i => i.phase === 'Music tracks' && normalize(i.name).includes(term))) {
        empty.append(element('p', '', 'Clear the phase and milestone filters to include music recordings.'));
      }
      if (term && !ranged && !phaseStages) {
        empty.append(action('Search every category and class', () => {
          types.forEach(t => t.checked = true);
          filters.reset(); relevance.checked = false; source.value = '';
          atlas.browse.reset();
        }));
      }
      const reset=element('button','reset','Clear filters');
      reset.addEventListener('click',()=>{filters.reset();resetEquipmentTypes();source.value=query.value='';atlas.browse.apply('');query.focus()});
      empty.append(reset);list.append(empty);
    }
  }
  function appendEquipmentGroup(queue, rows, title, phase, foldKey) {
    if (!rows.length) return;
    const group = element(foldKey ? 'details' : 'section', 'group');
    const head = element(foldKey ? 'summary' : 'div', 'group-head'), left = element('div');
    if (foldKey) {
      group.dataset.milestone = foldKey;
      group.open = !collapsed.has(foldKey) && (!list.children.length || !!stage.value);
      group.addEventListener('toggle', () => {
        if (!group.isConnected) return;
        rememberFold(group);
        updateFoldAll();
      });
    }
    left.append(element('span', foldKey ? 'chevron' : 'gem'), element('h3', null, title));
    head.append(left);
    if (phase) head.append(element('span', 'phase', phase + ' · ' + rows.length));
    const ul = element('ul', 'weapons');
    for (const item of rows) queue(ul, item);
    group.append(head, ul);
    list.append(group);
  }
  // The mechanical boss order and the endgame checkbox describe the last milestone in the range.
  function stageChanged() {
    const last = stageTo.value;
    orderField.hidden=!(last in mechOrder);
    if(!orderField.hidden)order.value=mechOrder[last];
    endgame.hidden=!['Supreme Calamitas','Exo Mechs'].includes(last);
    both.checked=false;
    if(!endgame.hidden)document.querySelector('#other-boss').textContent='I’ve also defeated '+(last==='Exo Mechs'?'Supreme Calamitas':'the Exo Mechs');
    render();
  }

  function showInAtlas(owner) {
    pick(classFilter,owner.playerClass);
    resetEquipmentTypes();
    updateWeaponKinds();
    phaseFilter.value = ''; source.value = ''; query.value = owner.item.name;
    filters.reset();
    atlas.browse.apply('');
    expandRecipe = owner.item.name;
    render();
  }

  stage.addEventListener('change',fromChanged);
  stageTo.addEventListener('change',toChanged);
  for (const filter of [includeWeapons, includeArmor, includeAccessories, wings, tools, ammo, weaponKind]) filter.addEventListener('change', render);
  equipmentSort.addEventListener('change',render);
  phaseFilter.addEventListener('change',render);
  both.addEventListener('change',render);
  source.addEventListener('change',render);order.addEventListener('change',render);query.addEventListener('input',render);
  classFilter.addEventListener('change', () => {
    updateWeaponKinds();
    render();
  });
  updateWeaponKinds();
  phaseChanged();

  return { refreshBadges, selectedClass: () => classFilter.value, showInAtlas, render };
}
