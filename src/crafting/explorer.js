// Follow one edge per click. Cyclic conversions never expand recursively.
function createRecipeExplorer(index, openGuide, world, planningTools) {
  const { labels, members, recipes, sources } = index;
  const yields = new Map();
  const panel = document.querySelector('#recipe-explorer');
  const query = document.querySelector('#recipe-search');
  const results = document.querySelector('#recipe-results');
  const detail = document.querySelector('#recipe-detail');
  const history = [];
  const uses = new Map();
  let entries;
  function prepare() {
    if (entries) return;
    entries = Object.keys(labels).sort((a,b) => labels[a].localeCompare(labels[b], 'en'))
      .map(id => ({ id, term: normalize(labels[id]) }));
    for (const [result, rows] of Object.entries(sources)) {
      for (const { from, kind, key } of rows) {
        if (key) {
          if (!yields.has(key)) yields.set(key, new Map());
          if (!yields.get(key).has('unlock')) yields.get(key).set('unlock', new Set());
          yields.get(key).get('unlock').add(result);
        }
        if (!yields.has(from)) yields.set(from, new Map());
        const groups = yields.get(from);
        if (!groups.has(kind)) groups.set(kind, new Set());
        groups.get(kind).add(result);
      }
    }
    for (const [result, rows] of Object.entries(recipes)) {
      for (const row of rows) {
        for (const id of [...row.inputs.map(([key]) => key), ...row.stations]) {
          for (const key of [id, ...(members[id] || [])]) {
            if (!uses.has(key)) uses.set(key, new Set());
            uses.get(key).add(result);
          }
        }
      }
    }
  }
  function button(label, click) {
    const node = element('button', 'chip', label);
    node.type = 'button';
    node.addEventListener('click', click);
    return node;
  }
  function link(id, amount) {
    const node = button(labels[id] + (amount ? ' × ' + amount : ''), () => visit(id));
    node.dataset.key = id;
    return node;
  }
  function search() {
    prepare();
    const term = normalize(query.value);
    results.replaceChildren();
    if (!term) return;
    const matches = entries.filter(entry => entry.term.includes(term)).map(entry => entry.id);
    let offset = 0;
    function page() {
      const next = matches.slice(offset, offset + 30);
      offset += next.length;
      results.append(...next.map(id => link(id)));
      if (offset < matches.length) {
        const more = button('More results', () => { more.remove(); page(); });
        results.append(more);
      }
    }
    if (!matches.length) results.append(element('p', null, 'No registered matches.'));
    page();
  }
  function conditionText(key) {
    const name = key.split(/[.+]/).at(-1);
    const known = {
      HalloweenWeapons: 'Halloween · eligible weak enemies',
      YoyoCascade: 'Before Hardmode · after Skeletron · near the bottom of the world',
      YoyosAmarok: 'Hardmode · Snow biome', YoyosYelets: 'Hardmode · Jungle · after any mechanical boss',
      YoyosKraken: 'Hardmode · Dungeon · after Plantera',
      YoyosHelFire: 'Hardmode · deep Cavern or Underworld · outside the Dungeon',
      JungleKeyCondition: 'Hardmode · Jungle', CorruptKeyCondition: 'Hardmode · Corruption',
      CrimsonKeyCondition: 'Hardmode · Crimson', HallowKeyCondition: 'Hardmode · Hallow',
      FrozenKeyCondition: 'Hardmode · Snow', DesertKeyCondition: 'Hardmode · Desert',
      IsExpert: 'Expert or Master', NotExpert: 'Below Expert', IsMasterMode: 'Master mode',
      NotMasterMode: 'Below Master', DownedMechBossAll: 'All three mechanical bosses defeated',
      DownedMechBossAny: 'At least one mechanical boss defeated',
      PlayerCarriesItem: 'Requires an item in inventory (item unspecified)',
      NpcIsPresent: 'Requires another NPC (unspecified)'
    };
    if (known[name]) return known[name];
    if (/Lambda|SimpleItemDropRuleCondition/.test(name)) return 'Custom condition awaiting review';
    return name.replace(/^LegacyHack_/, '').replace(/([a-z])([A-Z])/g, '$1 $2');
  }
  const relatedRows = createRowRenderer(detail);
  function related(pendingLinks, heading, ids) {
    const section = element('div', 'related-items');
    for (const id of ids) pendingLinks.push(() => section.append(link(id)));
    detail.append(element('h4', null, heading), section);
  }
  function showSources(id, pendingLinks) {
    const verbs = { gather: 'Gather from', structure: 'Find in', altar: 'Transform at an altar with', patron: 'Supporter set from', record: 'Record with', growth: 'Harvest', global: 'Rule', developer: 'Developer reward from', chest: 'Loot', fish: 'Catch', travel: 'Rotating stock', quest: 'Reward', npc: 'Dropped by', item: 'Open', shop: 'Sold by', shimmer: 'Shimmer input', exhume: 'Exhume input' };
    const headings = { gather: 'Gathered items', structure: 'Possible furniture', altar: 'Altar conversion', patron: 'Possible supporter sets', record: 'Recordable tracks', growth: 'Possible growth', global: 'Conditional rewards', developer: 'Possible developer rewards', chest: 'Possible loot', unlock: 'Unlocks', fish: 'Possible catches', travel: 'Possible stock', quest: 'Quest rewards', npc: 'Reported drops', item: 'Possible contents', shop: 'Registered stock', shimmer: 'Shimmer output', exhume: 'Exhume output' };
    if (sources[id]) {
      detail.append(element('h4', null, 'Possible sources'));
      const shown = new Set();
      for (const source of sources[id]) {
        const { from, kind, quantity, conditions = [], specialCurrency } = source;
        const notes = conditions.map(conditionText);
        if (source.victory) notes.push('Complete the entire boss encounter');
        if (source.requiresBoss) notes.push('After ' + labels[source.requiresBoss].split(' · ')[0]);
        if (kind === 'altar') notes.push('Drop the Pwnhammer on a Demon or Crimson Altar and wait for it to transform.');
        if (kind === 'record') notes.push('Equip a blank Music Box while the matching track plays. Recording takes a random amount of time.');
        if (kind === 'global') notes.push('Eligible enemies only');
        if (source.access) {
          if (['npc', 'item', 'shop', 'global', 'shimmer'].includes(kind)) notes.push(source.access);
          if (source.evil) notes.push(source.evil + ' world');
          if (source.useStage) notes.push('Usable after ' + source.useStage);
          if (source.key && world.active() && !world.route(source.key)) notes.push('Key still needed');
          if (source.quest) notes.push('Quest ' + source.quest);
          if (source.stage) notes.push('After ' + source.stage);
          if (source.beforeHardmode) notes.push('Pre-Hardmode only');
          if (source.any) notes.push((source.any.length === 1 ? 'Requires ' : 'Defeat one of ') + source.any.join(', '));
          if (source.requirement) notes.push(source.requirement);

          if (!source.referenceOnly && world.active() && !world.meetsSource(source)) notes.unshift('Access or progress still needed');
        }
        if (source.note) notes.push(source.note);
        if (!world.compatible(conditions)) notes.unshift('Outside your world settings');
        if (kind === 'exhume') notes.push('Enchant with Calamitas');
        if (specialCurrency) notes.push('Special currency');
        const text = [quantity && 'Yield × ' + quantity, ...notes].filter(Boolean).join(' · ');
        const key = JSON.stringify([kind, from, text]);
        if (shown.has(key)) continue;
        shown.add(key);
        const row = element('div', 'source-row');
        row.append(element('span', null, verbs[kind]), link(from), element('small', null, text));
        if (source.tool) row.append(element('span', null, 'Use'), link(source.tool));
        if (source.seed) row.append(element('span', null, 'Plant'), link(source.seed));
        if (source.key) row.append(element('span', null, 'Requires'), link(source.key));
        detail.append(row);
      }
    }
    for (const [kind, results] of yields.get(id) || []) {
      related(pendingLinks, headings[kind], results);
    }
  }
  function visit(id, scroll = true) {
    prepare();
    history.push(id);
    const pendingLinks = [];
    detail.replaceChildren();
    if (history.length > 1) detail.append(button('← Back', () => {
      history.pop();
      visit(history.pop());
    }));
    detail.append(element('h3', null, labels[id]));
    detail.append(planningTools(id));
    if (world.active()) detail.append(element('p', null, world.route(id) ?
      'My World · Modeled route found' : 'My World · No confirmed route. Showing reference information.'));
    if (members[id]?.length) {
      detail.append(element('p', null, id.startsWith('tile:') ? 'Items placing this tile' : 'Accepted alternatives'));
      detail.append(...members[id].map(key => link(key)));
    }
    for (const row of recipes[id] || []) {
      const block = element('div', 'recipe');
      block.append(element('strong', null, 'Makes ' + row.amount),
        ...row.inputs.map(([key, amount]) => link(key, amount)),
        element('p', null, row.stations.length ? 'Required stations' : 'By hand'),
        ...row.stations.map(key => link(key)));
      for (const condition of row.conditions) block.append(element('p', null,
        (world.missingDiscovery(condition) ? 'Still needed · ' : '') + condition));
      detail.append(block);
    }
    showSources(id, pendingLinks);
    if (!recipes[id] && !members[id] && !sources[id] && !yields.has(id)) {
      detail.append(element('p', null, 'No registered source here. World generation and other methods may apply.'));
    }
    if (uses.has(id)) {
      related(pendingLinks, 'Used to make', uses.get(id));
    }
    relatedRows.render(pendingLinks);
    if (scroll && panel.open && !document.querySelector('#crafting-view').hidden) detail.scrollIntoView?.({ block: 'nearest' });
  }
  query.addEventListener('input', search);
  function equipmentRecipes(item) {
    const ids = (item.gameIds || [item.gameId]).filter(id => recipes[id] || sources[id]);
    if (!ids.length) return null;
    const box = element('div', 'recipe-links');
    for (const id of ids) box.append(button((recipes[id] ? 'Recipe · ' : 'Sources · ') + labels[id], () => {
      openGuide();
      panel.open = true;
      history.length = 0;
      query.value = '';
      results.replaceChildren();
      visit(id);
      panel.scrollIntoView?.({ block: 'start' });
    }));
    return box;
  }
  function open(id) {
    openGuide();
    history.length = 0;
    query.value = '';
    results.replaceChildren();
    visit(id);
    panel.scrollIntoView?.({block:'start'});
  }
  return { open, equipmentRecipes, refresh() { if (history.length) visit(history.pop(), false); } };
}
