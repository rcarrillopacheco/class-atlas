const ui = id => document.querySelector('#' + id);
function action(label, run, selected) {
  const b = element('button', '', label);
  b.type = 'button';
  if (selected !== undefined) b.setAttribute('aria-pressed', String(selected));
  b.addEventListener('click', run);
  return b;
}
function readLocal(key) {
  try { return JSON.parse(localStorage.getItem('atlas-' + key)) || {}; } catch { return {}; }
}
function saveLocal(key, value) {
  try { localStorage.setItem('atlas-' + key, JSON.stringify(value)); } catch {}
}

function createBrowse(atlas) {
  const { classes, registry, stageOrder, phases } = atlas;
  const owners = new Map(), all = { weapons: [], armor: [] };
  for (const [id, group] of Object.entries(classes)) {
    for (const type of ['weapons','armor']) for (const item of group[type]) {
      const key = item.gameId || item.origin + ':' + item.name;
      if (!owners.has(key)) {
        all[type].push(item);
        owners.set(key, []);
      }
      owners.get(key).push({ id, item });
    }
  }
  // Keep the combined index out of class enumeration and the crafting ownership map.
  const kinds = Object.assign({}, ...Object.values(registry).map(c => c.kinds));
  Object.defineProperty(classes, '', { value: all });
  Object.defineProperty(registry, '', { value: { label:'All classes', damageType:'average', kinds } });
  const saved = readLocal('context-v1');
  let player = Object.hasOwn(classes, saved.player) ? saved.player : '';
  let cap = stageOrder.includes(saved.cap) ? saved.cap : '';
  let spoilers = !!saved.spoilers;
  ui('spoilers').checked = spoilers;
  if (spoilers && !cap) cap = stageOrder[0];
  ui('spoilers').addEventListener('change',()=>{
    spoilers = ui('spoilers').checked;
    apply(cap || (spoilers ? stageOrder[0] : ''));
  });
  let view = 'equipment', mode = 'Through', start = '', waiting = false;
  let order = Object.values(mechOrder).includes(saved.order) ? saved.order : mechOrder[cap];
  let both = !!saved.both;
  const panel = ui('progress-panel'), buttons = new Map();
  function profile() {
    ui('profile-button').textContent = atlas.world.active() ? 'My World ▾' : 'My World · Guide ▾';
  }
  const ranges = { equipment: ['stage','stage-to','clear-range'], loadout: ['loadout-from','loadout-through','loadout-clear-range'] };
  function range() {
    return ranges[view] ? ui(ranges[view][0]).value : '';
  }
  function label() {
    const from = range();
    return from ? from === cap ? 'New at ' + cap : from + ' → ' + (cap || 'End') :
      cap ? 'Through ' + cap : 'All milestones';
  }
  function paint() {
    ui('progress-button').textContent = label() + ' ▾';
    ui('prev-stage').disabled = !cap || cap === stageOrder[0];
    ui('next-stage').disabled = cap === stageOrder.at(-1);
    for (const b of ui('classes').children) b.setAttribute('aria-pressed', String(b.dataset.value === player));
    const query = normalize(ui('stage-query').value);
    ui('all-stages').hidden = spoilers;
    for (const [name,b] of buttons) {
      b.hidden = !normalize(name).includes(query) || (spoilers && stageOrder.indexOf(name)>stageOrder.indexOf(cap));
      b.setAttribute('aria-pressed', String(waiting ? name === start :
        !!(cap || range()) && stageOrder.indexOf(name) >= stageOrder.indexOf(range()) &&
        (!cap || stageOrder.indexOf(name) <= stageOrder.indexOf(cap))));
    }
    ui('stage-help').textContent = waiting ? 'Choose the other endpoint or From here.' : mode === 'Range' && !range() ? 'Choose the first endpoint.' : label();
    ui('scope').replaceChildren(...(ranges[view] ? ['Through','New here','Range'] : ['Through']).map(m =>
      action(m, () => {
        mode = m;
        waiting = false;
        if (m !== 'Range' && cap) apply(cap, m === 'New here' ? cap : '');
        paint();
      }, mode === m)));
    if (waiting) ui('scope').append(action('From here', () => apply('',start)));
  }
  function apply(end, from = '') {
    if (spoilers && !end) end = cap || stageOrder[0];
    if (cap !== end) { order = mechOrder[end]; both = false; }
    cap = end;
    waiting = false;
    mode = from ? from === end ? 'New here' : 'Range' : 'Through';
    ui('phase').value = '';
    const limit = spoilers ? cap : '';
    for (const [name, [lower, upper, reset]] of Object.entries(ranges)) {
      const low = ui(lower), high = ui(upper);
      let start = name === view ? from : low.value;
      if (cap && stageOrder.indexOf(start) > stageOrder.indexOf(cap)) start = cap;
      if (low.dataset.limit !== limit) {
        atlas.stageOptions(low, 'Beginning', limit);
        atlas.stageOptions(high, spoilers ? null : 'End', limit);
        low.dataset.limit = limit;
      }
      low.value = start;
      high.value = cap;
      ui(reset).disabled = !start && (!cap || spoilers);
    }
    ui('mech-order').value = order || '';
    ui('both').checked = both;
    sync();
  }
  function sync() {
    saveLocal('context-v1', {player, cap, order, both, spoilers});
    ui('player-class').value = player;
    ui('player-class').dispatchEvent(new Event('change'));
    ui('loadout-class').value = ui('crafting-class').value = player;
    pick(ui('loadout-phase'), '');
    for (const id of ['loadout-stage','crafting-stage']) {
      ui(id).value = cap;
      ui(id).dispatchEvent(new Event('change'));
    }
    paint();
  }
  function choose(name) {
    if (mode === 'Range') {
      if (!waiting) { start = name; waiting = true; ui('stage-query').value = ''; paint(); return; }
      const pair = [start,name].sort((a,b) => stageOrder.indexOf(a)-stageOrder.indexOf(b));
      apply(pair[1], pair[0]);
    } else apply(name, mode === 'New here' ? name : '');
    if (!(cap in mechOrder) && !['Exo Mechs','Supreme Calamitas'].includes(cap)) panel.close();
  }
  function connect() {
    // Keep the edited endpoint and bring the other one into range if they cross.
    for (const [lower, upper, reset] of Object.values(ranges)) {
      ui(lower).addEventListener('change', () => {
        const from = ui(lower).value;
        apply(cap && stageOrder.indexOf(from) > stageOrder.indexOf(cap) ? from : cap, from);
      });
      ui(upper).addEventListener('change', () => {
        const end = ui(upper).value, from = ui(lower).value;
        apply(end, end && stageOrder.indexOf(from) > stageOrder.indexOf(end) ? end : from);
      });
      ui(reset).addEventListener('click', () => apply(''));
    }
    ui('player-class').addEventListener('change', () => { player = ui('player-class').value; });
    for (const id of ['', ...Object.keys(classes)]) {
      const button = action(registry[id].label, () => { player = id; sync(); });
      button.dataset.value = id;
      ui('classes').append(button);
    }
    for (const [phase, stages] of Object.entries(phases)) {
      const col = element('div');
      col.append(action(phase, () => {
        const end = spoilers ? stages.filter(s=>stageOrder.indexOf(s)<=stageOrder.indexOf(cap)).at(-1) : stages.at(-1);
        if (end) { apply(end, ranges[view] ? stages[0] : ''); panel.close(); }
      }));
      for (const name of stages) {
        const b = action(name, () => choose(name));
        buttons.set(name,b);
        col.append(b);
      }
      ui('timeline').append(col);
    }
    ui('conditions').append(ui('order-field'),ui('endgame-field'));
    for (const id of ['mech-order','both']) ui(id).addEventListener('change', () => {
      order = ui('mech-order').value; both = ui('both').checked; sync();
    });
    ui('stage-query').addEventListener('input', paint);
    ui('progress-button').addEventListener('click', () => {
      ui('stage-query').value = '';
      waiting = false;
      mode = range() ? range() === cap ? 'New here' : 'Range' : 'Through';
      paint(); panel.showModal();
    });
    ui('progress-close').addEventListener('click', () => panel.close());
    ui('all-stages').addEventListener('click', () => { apply(''); panel.close(); });
    for (const [id,n] of [['prev-stage',-1],['next-stage',1]]) ui(id).addEventListener('click', () => {
      const end = stageOrder[stageOrder.indexOf(cap)+n];
      const from = range();
      if (end) apply(end, from && (from === cap || stageOrder.indexOf(end) < stageOrder.indexOf(from)) ? end : from);
    });
    ui('profile-button').addEventListener('click', () => ui('profile').showModal());
    ui('profile-close').addEventListener('click', () => ui('profile').close());
    profile();
    ui('player-class').value = player;
    apply(cap);
  }
  function reset() {
    player = '';
    for (const [lower] of Object.values(ranges)) ui(lower).value = '';
    apply('');
  }
  return { select(id,end) { player=id; apply(end); }, context: () => ({player,cap,spoilers}), connect, profile, apply, reset, owners: i => owners.get(i.gameId || i.origin + ':' + i.name) || [],
    enter(name) { view = name; paint(); },
    reached(selected) {
      const reached = atlas.reachedStages(selected);
      if (!selected || selected !== cap) return reached;
      if (selected in mechOrder && order) {
        const tiers = Object.values(mechOrder);
        for (const tier of tiers.slice(0,tiers.indexOf(order)+1)) reached.add(tier);
        if (order === tiers.at(-1)) Object.keys(mechOrder).forEach(k => reached.add(k));
      }
      if (both && ['Exo Mechs','Supreme Calamitas'].includes(cap)) {
        reached.add('Exo Mechs and Supreme Calamitas');
        reached.add('Supreme Calamitas');
      }
      return reached;
    }
  };
}
function gearFilter(atlas, host, chips, refresh) {
  const inputs = [], kinds = element('div','strip'), numbers = element('div','strip'), effects = element('div','strip');
  host.append(kinds,numbers,effects);
  let last;
  function field(box, label, key, type) {
    const el = element('input'), wrap = element('label');
    el.type = type;
    el.min = '0';
    el.addEventListener(type === 'number' ? 'input' : 'change',refresh);
    wrap.append(el,' '+label);
    box.append(wrap);
    inputs.push({el,label,key,box});
  }
  for (const [key,label] of Object.entries({damage:'Min damage',useTime:'Max use time',crit:'Min crit %',mana:'Max mana'}))
    field(numbers,label,key,'number');
  for (const [key,label] of Object.entries({damage:'Damage',defense:'Defense',crit:'Critical chance',moveSpeed:'Movement',life:'Life',mana:'Mana',minions:'Summons',stealth:'Stealth',ammoSave:'Ammo saving',wingTime:'Flight'}))
    field(effects,label,key,'checkbox');
  function reset() {
    for (const {el} of inputs) { el.value = ''; el.checked = false; }
  }
  function prepare(player, weapons, gear) {
    if (last !== player) {
      last = player;
      kinds.replaceChildren();
      while (inputs.at(-1)?.box === kinds) inputs.pop();
      for (const [key,label] of Object.entries(atlas.registry[player].kinds)) field(kinds,label,key,'checkbox');
    }
    kinds.hidden = numbers.hidden = !weapons;
    effects.hidden = !gear;
    const active = inputs.filter(({el,box}) => !box.hidden && (box === numbers ? el.value !== '' : el.checked));
    chips.replaceChildren(...active.map(({el,label,box}) => action(label + (box === numbers ? ' ' + el.value : '') + ' ×', () => {
      el.value = ''; el.checked = false; refresh();
    })));
    const types = active.filter(i=>i.box === kinds), stats = active.filter(i=>i.box === numbers), bonuses = active.filter(i=>i.box === effects);
    const has = (fx,key) => Object.keys(fx || {}).some(k => (k.startsWith(key) || key === 'minions' && k === 'sentries' ||
      key === 'ammoSave' && k === 'arrowSave') && fx[k] !== 0);
    const matched = new Map();
    function accept(item) {
      const weapon = atlas.isAtlasWeapon(item) && atlas.loadout.weapons[item.name];
      if (weapon) return (!bonuses.length || types.length || stats.length) && (!types.length || types.some(i=>i.key === item.kind)) &&
        stats.every(({key,el}) => ['mana','useTime'].includes(key) ? weapon[key] <= +el.value : weapon[key] >= +el.value);
      if (!bonuses.length) return !types.length && !stats.length;
      const variants = atlas.loadout.armor[item.name]?.variants || [item];
      const variant = variants.find(v => bonuses.every(i=>has(v.effects,i.key)));
      if (variant && variant !== item) matched.set(item,variant);
      return !!variant;
    }
    accept.variants = matched;
    return accept;
  }
  return { prepare, reset };
}
function searchGear(atlas,item,term) {
  if (!term) return true;
  const variants = atlas.loadout.armor[item.name]?.variants || [];
  return normalize([item.name,item.kind,item.effects && accessorySummary(item),...(item.notes || []),
    ...variants.map(v => [v.name,accessorySummary(v),...(v.notes || [])].join(' '))].join(' ')).includes(term);
}
