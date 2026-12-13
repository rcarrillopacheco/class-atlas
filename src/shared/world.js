function createWorld(atlas) {
  const { guide, crafting: { index }, stageOrder, phases } = atlas;
  const storageKey = 'class-atlas-world-v1';
  const control = id => document.querySelector('#world-' + id);
  const fields = {
    mode: ['Guide', 'My World'], evil: ['Either', 'Corruption', 'Crimson'],
    difficulty: ['Classic', 'Expert', 'Master'], calamity: ['Standard', 'Revengeance', 'Death'],
    ore: ['Calamity rework', 'Vanilla altars']
  };
  const tiers = Object.values(mechOrder);
  const combined = [...tiers, 'Hive Mind or Perforators', 'Exo Mechs and Supreme Calamitas', 'Pre-boss'];
  const flags = new Map();
  function section(label, names) {
    const group = element('fieldset', 'world-group');
    group.append(element('legend', null, label));
    for (const name of names) {
      const field = element('label', 'world-choice'), input = element('input', 'world-flag');
      input.type = 'checkbox';
      input.value = name;
      flags.set(name, input);
      field.append(input, element('span', null, name));
      group.append(field);
    }
    control('checks').append(group);
  }
  for (const [phase, stages] of Object.entries(phases)) section(phase, stages.filter(s => !combined.includes(s)));
  const heart = 'Demon Heart slot (also Onion used in Master)';
  const onion = 'Celestial Onion used outside Master';
  section('Character upgrades', [heart, onion]);
  const reviewed = Object.values(index.sources).flat().filter(row => row.access);
  const quests = reviewed.filter(row => row.quest).sort((a, b) => a.quest - b.quest);
  const exo = reviewed.filter(row => row.stage === 'Exo Mechs');
  section('Exo Mechs victories', [...new Set(exo.map(row => row.access))]);
  const accessFor = kinds => [...new Set(reviewed.filter(row =>
    kinds.includes(row.kind) && !flags.has(row.access)).map(row => row.access))];
  section('Fishing and travel', accessFor(['fish', 'travel']));
  section('Vendor access', accessFor(['shop']));
  section('Encounters and events', accessFor(['npc', 'global']));
  section('Crafting environment', ['Near water']);
  section('Angler progress · select highest reward reached', quests.map(row => row.access));
  section('Plant growth sites', reviewed.filter(row => row.kind === 'growth').map(row => row.access));
  const chests = reviewed.filter(row => row.kind === 'chest' && !row.referenceOnly);
  const keys = new Map(chests.filter(row => row.key).map(row => [row.key, index.labels[row.key]]));
  section('Chest access · confirm island chest opened', [...new Set(chests.map(row => row.access))]);
  section('Biome keys obtained', [...keys.values()]);
  const altarOres = new Set(['CobaltOre', 'PalladiumOre', 'MythrilOre', 'OrichalcumOre', 'AdamantiteOre', 'TitaniumOre']);
  const altars = ['First altar', 'Second altar', 'Third altar'];
  section('Hardmode altars', altars);
  const schematics = [...new Set(Object.values(index.recipes).flatMap(rows =>
    rows.flatMap(row => row.conditions.filter(text => /schematic/i.test(text)))))];
  section('Schematic discoveries', schematics);
  for (const [id, choices] of Object.entries(fields)) {
    control(id).replaceChildren(...choices.map(value => new Option(value, value)));
  }
  const defaults = { version: 1, completed: [] };
  for (const [key, choices] of Object.entries(fields)) defaults[key] = choices[0];
  let profile, reached, found;
  function restore(value) {
    if (value?.version !== 1 || !Array.isArray(value.completed) || value.completed.some(key => !flags.has(key)) ||
        Object.entries(fields).some(([key, choices]) => !choices.includes(value[key])) ||
        (value.difficulty === 'Classic' && value.calamity !== 'Standard')) throw new Error('Invalid world profile');
    for (const id of Object.keys(fields)) control(id).value = value[id];
    for (const [name, input] of flags) input.checked = value.completed.includes(name);
  }
  function active() { return profile.mode === 'My World'; }
  function compatible(conditions = []) {
    if (!active()) return true;
    const rules = {
      IsExpert: profile.difficulty !== 'Classic', NotExpert: profile.difficulty === 'Classic',
      IsMasterMode: profile.difficulty === 'Master', NotMasterMode: profile.difficulty !== 'Master',
      InRev: profile.calamity !== 'Standard', InRevOrMM: profile.calamity !== 'Standard' || profile.difficulty === 'Master',
      WorldCrimson: profile.evil !== 'Corruption', WorldCorrupt: profile.evil !== 'Crimson',
      IsCrimson: profile.evil !== 'Corruption', IsCorruption: profile.evil !== 'Crimson',
      IsCrimsonAndNotExpert: profile.evil !== 'Corruption' && profile.difficulty === 'Classic',
      IsCorruptionAndNotExpert: profile.evil !== 'Crimson' && profile.difficulty === 'Classic'
    };
    return conditions.every(key => rules[key.split(/[.+]/).at(-1)] !== false);
  }
  function meetsSource(row) {
    return !row.referenceOnly && (!row.evil || profile.evil === 'Either' || profile.evil === row.evil) &&
      reached.has(row.access) && (!row.stage || reached.has(row.stage)) &&
      (!row.beforeHardmode || !reached.has('Wall of Flesh')) && (!row.any || row.any.some(key => reached.has(key)));
  }
  function evaluate() {
    reached = new Set(['Pre-boss', ...profile.completed]);
    const highest = quests.findLast(row => reached.has(row.access));
    if (highest) for (const row of quests) if (row.quest <= highest.quest) reached.add(row.access);
    const hardmode = reached.has('Wall of Flesh');
    const count = Object.keys(mechOrder).filter(name => reached.has(name)).length;
    if (hardmode) tiers.slice(0, count).forEach(name => reached.add(name));
    if (reached.has('Hive Mind') || reached.has('The Perforators')) reached.add('Hive Mind or Perforators');
    if (reached.has('Exo Mechs') && reached.has('Supreme Calamitas')) reached.add('Exo Mechs and Supreme Calamitas');
    const routes = indexRoutes(index, guide, profile.difficulty).filter(route => {
      if (route.source?.access) {
        if (!meetsSource(route.source)) return false;
        route.blocked = route.blocked.filter(key => key !== route.source.access);
        route.stage = route.source.stage || 'Pre-boss';
      }
      if (route.conditions?.length && !compatible(route.conditions)) return false;
      if (route.conditions?.length && ['npc', 'item'].includes(route.method)) {
        route.blocked = route.blocked.filter(c => !/^Terraria\.GameContent\.ItemDropRules\.Conditions\+Is(Crimson|Corruption)(AndNotExpert)?$/.test(c));
      }
      if (route.biome && profile.evil !== 'Either' && route.biome !== profile.evil) return false;
      if (route.stage) {
        if (route.method === 'resource assumption' && profile.ore === 'Vanilla altars' && altarOres.has(route.id)) {
          const tier = ['Wall of Flesh', ...tiers].indexOf(route.stage);
          return hardmode && tier >= 0 && altars.slice(tier).some(key => reached.has(key));
        }
        return reached.has(route.stage);
      }
      if (route.method === 'recipe') {
        route.blocked = route.blocked.filter(key => !reached.has(key) && key !== 'Not in a Remix world');
      }
      return true;
    });
    for (const [id, label] of keys) {
      if (reached.has(label)) routes.push({ id, method: 'key obtained', stage: 'Pre-boss', needs: [] });
    }
    found = resolve(stageOrder, routes);
  }
  function update() {
    const classic = control('difficulty').value === 'Classic';
    control('calamity').disabled = classic;
    if (classic) control('calamity').value = 'Standard';
    const altarsEnabled = control('ore').value === 'Vanilla altars';
    for (const name of altars) flags.get(name).disabled = !altarsEnabled;
    profile = { version: 1, completed: [...flags].filter(([, input]) => input.checked).map(([key]) => key) };
    for (const id of Object.keys(fields)) profile[id] = control(id).value;
    control('settings').hidden = !active();
    if (active()) evaluate();
    control('summary').textContent = active() ? [profile.evil === 'Either' ? 'Either evil' : profile.evil,
      profile.difficulty, profile.calamity, profile.ore].join(' · ') : 'Ordered milestone guide';
    control('message').textContent = '';
    try { localStorage.setItem(storageKey, JSON.stringify(profile)); }
    catch { control('message').textContent = 'Local storage unavailable. Export to keep this profile.'; }
  }
  function status(item) {
    if (!active() || !item) return '';
    if (item.gameId && found.has(item.gameId)) {
      const useStage = found.get(item.gameId).source?.useStage;
      return useStage && !reached.has(useStage) ? 'Outside progress' : 'Modeled route';
    }
    if (item.slotChoices?.every(slot => slot.some(id => found.has(id)))) {
      return item.selectedPiece ? 'Modeled set' : 'Modeled set · check variant';
    }
    const outside = id => !index.recipes[id] && index.sources[id]?.length &&
      index.sources[id].every(row => {
        if (row.access) return !meetsSource(row) || (row.key && !found.has(row.key));
        const biome = row.kind === 'npc' && guide.encounterBiomes?.[row.from.slice(4)];
        return (biome && profile.evil !== 'Either' && profile.evil !== biome) || !compatible(row.conditions);
      });
    if (item.slotChoices?.some(slot => slot.every(outside))) return 'Outside progress';
    const recipes = index.recipes[item.gameId];
    const sources = index.sources[item.gameId] || [];
    if (recipes?.length && !sources.length && recipes.every(row =>
      row.conditions.some(key => flags.has(key) && !reached.has(key)))) return 'Outside progress';
    if (outside(item.gameId)) return 'Outside progress';
    const stage = item.stage || phases[item.phase]?.[0];
    if (stage && !reached.has(stage)) return 'Outside progress';
    if (item.approximate || item.phase) return 'Unverified';
    return 'Guide milestone only';
  }
  function allows(item) { return status(item) !== 'Outside progress'; }
  function listen(refresh) {
    function changed() { update(); refresh(); }
    for (const id of Object.keys(fields)) control(id).addEventListener('change', changed);
    control('mode').addEventListener('change', () => { control('settings').open = active(); });
    for (const input of flags.values()) input.addEventListener('change', changed);
    control('reset').addEventListener('click', () => { restore(defaults); changed(); });
    control('export').addEventListener('click', () => {
      const link = document.createElement('a');
      link.href = 'data:application/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(profile, null, 2));
      link.download = 'class-atlas-world.json';
      link.click();
    });
    control('import').addEventListener('change', async event => {
      const input = event.target, file = input.files[0];
      if (!file) return;
      try {
        if (file.size > 65536) throw new Error('Oversized profile');
        restore(JSON.parse(await file.text()));
      } catch {
        control('message').textContent = 'Could not read this profile. Your current settings are unchanged.';
        return;
      } finally { input.value = ''; }
      changed();
    });
  }
  try { restore(JSON.parse(localStorage.getItem(storageKey)) || defaults); }
  catch { restore(defaults); }
  update();
  // Player.IsItemSlotUnlockedAndUsable, ILChanges.MasterModeCelestialOnionCheck
  // and CelestialOnion.UseItem in the supported game.
  function accessorySlots() {
    const expertSlot = profile.difficulty !== 'Classic' && reached.has(heart);
    const masterSlot = profile.difficulty === 'Master' || reached.has(onion);
    return 5 + Number(expertSlot) + Number(masterSlot);
  }
  return { accessorySlots, status, allows, active, compatible, meetsSource, listen, route: id => active() && found.has(id),
    missingDiscovery: key => active() && flags.has(key) && !reached.has(key) };
}
