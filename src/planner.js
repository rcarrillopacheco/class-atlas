// Allocate stock once per target, carrying surplus from multi-output recipes.
function planIngredients(index, root, choices, owned, quantity = 1) {
  const stock = new Map(Object.entries(owned)), missing = new Map(), rows = [];
  const path = new Set();
  function visit(id, amount, depth) {
    if (rows.length >= 500 || depth > 32 || !Number.isSafeInteger(amount)) throw Error('Simplify this plan or reduce the quantity.');
    const have = Math.min(stock.get(id) || 0, amount);
    stock.set(id,(stock.get(id) || 0)-have);
    const need = amount-have;
    const cycle = path.has(id);
    const recipes = index.recipes[id] || [];
    const options = index.members[id] || [];
    const choice = choices[id] ?? (depth ? -1 : 0);
    const row = {id, amount, have, depth, cycle, recipes, options, choice};
    rows.push(row);
    if (!need) return;
    path.add(id);
    if (!cycle && recipes[choice]) {
      const recipe = recipes[choice];
      row.batches = Math.ceil(need / recipe.amount);
      for (const [part,n] of recipe.inputs) visit(part,n * row.batches,depth+1);
      stock.set(id,(stock.get(id) || 0)+row.batches*recipe.amount-need);
    } else if (!cycle && options[choice]) visit(options[choice],need,depth+1);
    else missing.set(id,(missing.get(id) || 0)+need);
    if (!cycle) path.delete(id);
  }
  visit(root,quantity,0);
  return { rows, missing };
}

if (typeof module !== 'undefined') module.exports = {planIngredients};

function createPlanner(atlas, build, crafting, setView) {
  const {world, loadout, classes, stageOrder, browse} = atlas;
  const index = atlas.crafting.index;
  const key = item => item.gameId || 'set:' + item.name;
  const gear = new Map([...classes[''].weapons,...classes[''].armor,...loadout.accessories,...loadout.supplies]
    .map(item => [key(item),item]));
  const labels = new Map(Object.entries(index.labels));
  for (const [id,item] of gear) labels.set(id,item.name);
  const ids = new Map([...labels].map(([id,name]) => [normalize(name),id]));
  const idFor = name => ids.get(normalize(name));
  const state = {tracked:[], recent:[], compare:[], builds:[], worlds:[], owned:{}, plans:{}, ...readLocal('planner-v1')};
  const modal = ui('planner'), body = ui('plan-body');
  const note = text => element('p','',text);
  const heading = text => element('h3','',text);
  const strip = () => element('div','strip');
  function save() {
    try { localStorage.setItem('atlas-planner-v1',JSON.stringify(state)); }
    catch { ui('save-warning').hidden = false; }
  }
  function page(title) {
    ui('plan-title').textContent = title;
    body.replaceChildren();
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
  }
  function check(label,checked,change) {
    const wrap = element('label'), input = element('input');
    input.type = 'checkbox';
    input.checked = checked;
    input.addEventListener('change',()=>change(input.checked));
    wrap.append(input,' '+label);
    return wrap;
  }
  function field(label, value, change, min = 0) {
    const wrap = element('label','',label+' '), input = element('input');
    input.type = 'number'; input.min = min; input.max = 999999; input.value = value;
    input.addEventListener('change',()=>change(Math.min(999999,Math.max(min,Math.trunc(+input.value || 0)))));
    wrap.append(input);
    return wrap;
  }
  function status(id) {
    const item = gear.get(id);
    if (!item) return world.active() && world.route(id) ? 'Modeled route' : '';
    const reached = browse.reached(browse.context().cap);
    const locked = reached && !reached.has(item.stage);
    return [locked ? 'Outside milestone' : '', item.stage || item.phase, world.status(item),
      item.requirement && 'Requires '+item.requirement].filter(Boolean).join(' · ');
  }
  function toggle(id,list) {
    const i = list.indexOf(id);
    if (i === -1) list.push(id);
    else list.splice(i,1);
    save();
  }
  function toggleTracking(id) {
    toggle(id,state.tracked);
    const selected = state.tracked.includes(id);
    for (const button of document.querySelectorAll?.('[data-track]') || []) {
      if (button.dataset.track !== id) continue;
      button.textContent = selected ? 'Untrack' : 'Track';
      button.setAttribute('aria-pressed',String(selected));
    }
  }
  function trackingButton(id) {
    const selected = state.tracked.includes(id);
    const track = action(selected ? 'Untrack' : 'Track',()=>{
      toggleTracking(id);
      if (modal.open && ui('plan-title').textContent==='Tracked items') tracked();
    },selected);
    track.dataset.track = id;
    return track;
  }
  function tools(id) {
    const bar = strip();
    if (!labels.has(id)) return bar;
    bar.append(trackingButton(id),action('Plan',()=>plan(id)));
    if (gear.has(id)) bar.append(action('Compare',()=>{
      if (!state.compare.includes(id)) {
        state.compare.push(id);
        state.compare = state.compare.slice(-3);
        save();
      }
      compareItems();
    }));
    return bar;
  }
  function card(id,reason = '',upgrade = false) {
    const item = gear.get(id), row = element('section','plan-card');
    const title = strip();
    if (item?.sprite) title.append(icon({label:item.name,sprite:item.sprite},'tile'));
    title.append(element('strong','',labels.get(id)),element('small','',reason));
    row.append(title);
    if (status(id)) row.append(note(status(id)));
    const buttons = tools(id);
    if (upgrade && item && !item.supply && !build.isEquipped(item) && world.allows(item) &&
        (!browse.context().cap || browse.reached(browse.context().cap).has(item.stage))) {
      const tryItem = action('Try in loadout',()=>{
        build.equipItem(item);
        modal.close();
        setView('loadout');
      });
      tryItem.className = 'primary-action';
      buttons.append(tryItem);
    }
    if (index.labels[id]) buttons.append(action('Sources & uses',()=>open(id)));
    row.append(buttons);
    return row;
  }
  function open(id) {
    modal.close();
    crafting.open(id);
  }
  function remember(id) {
    state.recent = [id,...state.recent.filter(i=>i!==id)].slice(0,8);
    save();
  }
  function compareItems() {
    page('Compare equipment');
    body.append(note('Choose Compare on up to three items. Adding another replaces the oldest.'));
    const grid = element('div','compare-grid');
    for (const id of state.compare) {
      const item = gear.get(id);
      if (!item) continue;
      const row = card(id), stats = loadout.weapons[item.name];
      if (stats) row.append(note(stats.damage+' base damage · '+stats.useTime+' frames · '+(stats.mana || 0)+' mana'));
      for (const v of loadout.armor[item.name]?.variants || (item.effects ? [item] : []))
        row.append(note([v.name,accessorySummary(v),...(v.notes || [])].filter(Boolean).join(' · ')));
      if (item.note) row.append(note(item.note));
      row.append(action('Remove',()=>{toggle(id,state.compare);compareItems();}));
      grid.append(row);
    }
    body.append(grid,action('Find another item',()=>search()));
  }

  function plan(id) {
    remember(id);
    page(labels.get(id));
    const settings = state.plans[id] ||= {choices:{},quantity:1};
    const item = gear.get(id);
    const redraw = () => { const y = modal.scrollTop; save(); plan(id); modal.scrollTop = y; };
    const top = strip();
    top.append(trackingButton(id),
      action('Tracked items',tracked),action('Copy link',()=>copyLink('item',id)));
    if (index.labels[id]) top.append(action('Sources & uses',()=>open(id)));
    body.append(top,note(status(id)));
    if (item?.note) body.append(note(item.note));
    if (item?.effects) body.append(note(accessorySummary(item)));
    const upgrades = Object.entries(index.recipes).filter(([result,recipes])=>
      gear.has(result) && recipes.some(r=>r.inputs.some(([input])=>input===id || index.members[input]?.includes(id))));
    if (upgrades.length && !browse.context().spoilers) {
      const paths = element('details'), list = strip();
      paths.append(element('summary','','Equipment made from this · '+upgrades.length),list);
      for (const [next] of upgrades) list.append(action(labels.get(next),()=>plan(next)));
      body.append(paths);
    }
    if (item?.gameIds) {
      body.append(heading('Plan individual pieces and variants'));
      for (const piece of item.gameIds) if (labels.has(piece)) body.append(card(piece));
      return;
    }
    body.append(field('Target quantity',settings.quantity,n=>{settings.quantity=n;redraw();},1),
      note('Choose a recipe to expand each branch. Stock counts apply across this tree. Plans are independent. Check station and world requirements separately.'));
    let result;
    try { result = planIngredients(index,id,settings.choices,state.owned,settings.quantity); }
    catch (error) { body.append(note(error.message)); return; }
    for (const row of result.rows) {
      const line = element('div','plan-line'), bar = strip(), name = labels.get(row.id);
      line.style && (line.style.marginLeft = Math.min(6,row.depth)*10+'px');
      bar.append(element('strong','',name+' × '+row.amount),field('Owned',state.owned[row.id] || 0,n=>{
        state.owned[row.id]=n;redraw();
      }),action('Sources',()=>open(row.id)));
      line.append(bar);
      if (row.cycle) line.append(note('Circular recipe · obtain separately'));
      else if (row.amount === row.have) line.append(note('Covered by stock or surplus'));
      else if (row.recipes.length || row.options.length) {
        const select = element('select');
        select.setAttribute('aria-label','Source for '+name);
        select.add(new Option('Obtain separately','-1'));
        row.recipes.forEach((r,i)=>{
          const station = r.stations.map(k=>index.labels[k].replace(/ · station$/,'')).join(', ') || 'By hand';
          const summary = row.recipes.length > 1 ? ' · '+r.inputs.map(([k])=>labels.get(k)).join(' + ') : '';
          select.add(new Option('Recipe '+(i+1)+' · '+station+summary,String(i)));
        });
        row.options.forEach((k,i)=>select.add(new Option(labels.get(k),String(i))));
        select.value = String(row.choice);
        select.addEventListener('change',()=>{settings.choices[row.id]=+select.value;redraw();});
        line.append(select);
        if (row.batches) {
          const r = row.recipes[row.choice];
          const inputs = r.inputs.map(([part,n])=>labels.get(part)+' × '+n*row.batches).join(', ');
          const batches = row.batches===1 ? '1 craft' : row.batches+' crafts';
          line.append(element('p','recipe-inputs',[batches+' · '+inputs,...r.conditions].join(' · ')));
        }
      }
      body.append(line);
    }
    body.append(heading(result.missing.size ? 'Still needed' : 'All ingredients covered'));
    for (const [part,n] of result.missing) body.append(check(labels.get(part)+' × '+n,false,()=>{
      state.owned[part]=(state.owned[part] || 0)+n;redraw();
    }));
  }

  function tracked() {
    page('Tracked items');
    const bar = strip();
    bar.append(action('Find an item',()=>search()),action('Compare equipment',compareItems));
    body.append(bar,note('Open Plan to set a target and record stock. Track potions here for encounter preparation.'));
    for (const id of state.tracked.filter(id=>labels.has(id))) {
      const needed = state.plans[id]?.quantity || 1;
      const row = card(id,(state.owned[id] || 0)>=needed ? 'Collected' : 'Goal × '+needed);
      row.append(field('Owned',state.owned[id] || 0,n=>{state.owned[id]=n;save();tracked();}));
      body.append(row);
    }
    body.append(heading('Craftable from recorded stock'));
    const possible = Object.keys(index.recipes).filter(id=>index.recipes[id].some(r=>{
      const stock = Object.create(state.owned);
      return r.inputs.length && r.inputs.every(([key,n])=>{
        const part = (index.members[key] || [key]).find(k=>stock[k]>=n);
        if (!part) return false;
        stock[part]-=n;
        return true;
      });
    }));
    body.append(note(possible.length+' potential matches for one batch. Check stations and conditions in Plan.'));
    paginate(body,possible);
  }

  function paginate(host,items) {
    let offset = 0;
    function more() {
      const batch = items.slice(offset,offset+12);
      offset += batch.length;
      for (const id of batch) host.append(card(id));
      if (items.length > offset) {
        const button = action('More results',()=>{button.remove();more();});
        host.append(button);
      }
    }
    more();
  }
  function near(a,b) {
    if (Math.abs(a.length-b.length)>1) return false;
    let i=0;
    while (i<a.length && a[i]===b[i]) i++;
    return a.slice(i+1)===b.slice(i+1) || a.slice(i)===b.slice(i+1) || b.slice(i)===a.slice(i+1);
  }
  let entries;
  function find(term) {
    entries ||= [...labels].map(([id,label])=>{
      const name = normalize(label);
      return {id,name,abbr:name.split(/\s+/).map(s=>s[0]).join('')};
    });
    const matches = [];
    const {cap,spoilers} = browse.context();
    const allowed = spoilers && browse.reached(cap);
    for (const {id,name,abbr} of entries) {
      const item = gear.get(id);
      if (allowed && (!item || !allowed.has(item.stage) || !world.allows(item))) continue;
      const rank = name === term ? 0 : name.startsWith(term) ? 1 : name.includes(term) ? 2 :
        term.length>=2 && abbr===term ? 3 : term.length>=4 && near(name,term) ? 4 :
        item && (normalize(item.stage || '').includes(term) || searchGear(atlas,item,term)) ? 5 : -1;
      if (rank>=0) matches.push({id,rank});
    }
    return matches.sort((a,b)=>a.rank-b.rank).map(m=>m.id);
  }
  function suggest(host,term) {
    const match = find(term)[0];
    if (match) host.append(note('Across all filters · '+labels.get(match)+' · '+status(match)),
      action('View requirements',()=>plan(match)));
    host.append(action('Search everything',()=>search(term)));
  }
  function search(initial='') {
    page('Search everything');
    const input = element('input'), results = element('div');
    input.type = 'search'; input.placeholder = 'Item, effect, boss, station or vendor';
    input.setAttribute('aria-label',input.placeholder);
    input.value = initial;
    function render() {
      const term = normalize(input.value);
      const hits = term ? find(term) : state.recent.filter(id=>labels.has(id));
      results.replaceChildren(note(term ? hits.length+' matches across all classes and milestones' : 'Recently viewed plans'));
      paginate(results,hits);
    }
    input.addEventListener('input',render);
    body.append(input,results);
    render();
    input.focus();
  }

  function overview() {
    page('Playthrough overview');
    const {player,cap} = browse.context(), profile = world.snapshot();
    const stages = stageOrder.filter(s=>s!=='Pre-boss' && !Object.values(mechOrder).includes(s) &&
      !['Hive Mind or Perforators','Exo Mechs and Supreme Calamitas'].includes(s));
    const done = s=>world.active() ? world.completed(s) : cap && stageOrder.indexOf(s)<=stageOrder.indexOf(cap);
    const next = stages.find(s=>!done(s));
    const bar = strip();
    bar.append(action('Edit loadout',()=>{modal.close();setView('loadout');}),action('Saved builds',()=>library(false)),
      action('Tracked items',tracked),action('Copy progression link',()=>copyLink('progress',{player,cap})));
    if (!cap && !world.active()) {
      const intro = element('details');
      intro.append(element('summary','','New here? Start a playthrough'),
        note('1. Choose your class above Equipment. Pick the latest milestone you completed.'),
        note('2. Use New here to see unlocks. Open Acquisition & recipes to track an item.'),
        note('3. Equip a weapon and revisit Overview to compare upgrades. For a custom boss order, open My World.'));
      body.append(intro);
    }
    body.append(note([atlas.registry[player].label,cap || 'All milestones',world.active()?profile.difficulty+' · '+profile.calamity:'Guide'].join(' · ')),bar,
      heading('Current build'),note(build.report().gear.join(' · ') || 'Choose a weapon in Equipment to start comparing upgrades.'),
      note(ui('estimate').textContent),heading('Upgrade ideas'));
    if (!cap && !world.active()) body.append(note('Select a milestone to limit suggestions. All stages are currently included.'));
    body.append(note('Single changes ranked by one stat. Estimates assume zero target defense and compatible ammo and modifiers only. Check conditional bonuses and other tradeoffs in Loadout.'));
    for (const {item,reason} of build.upgrades()) body.append(card(key(item),reason,true));
    const progress = element('details');
    progress.append(element('summary','','Progression roadmap · '+stages.filter(done).length+' / '+stages.length));
    for (const s of stages) if (!browse.context().spoilers || done(s)) progress.append(note((done(s)?'✓ ':'○ ')+s));
    body.append(progress);
    if (next && !browse.context().spoilers) {
      body.append(heading('Prepare for '+next),note('First unchecked encounter in guide order. Optional encounters can be skipped.'));
      const prep = strip();
      prep.append(action('Explore encounter',()=>search(next)),action('Find potions',()=>search('potion')),
        action('Review objectives',()=>{modal.close();ui('profile').showModal();}));
      body.append(prep);
      for (const task of ['Check armor and movement','Pack healing and buffs','Check ammo or mana','Prepare arena']) {
        const tasks = state.prep ||= {};
        body.append(check(task,!!tasks[next+task],value=>{tasks[next+task]=value;save();}));
      }
    }
    if (cap) {
      body.append(heading('New at '+cap));
      paginate(body,[...classes[player].weapons,...classes[player].armor].filter(i=>i.stage===cap && world.allows(i)).map(key));
    }
  }

  function library(worlds) {
    const records = worlds ? state.worlds : state.builds;
    page(worlds?'Saved worlds':'Saved builds');
    const bar = strip();
    const input = element('input','snapshot-name');
    input.placeholder = worlds?'World name':'Build name';
    input.setAttribute('aria-label',input.placeholder);
    const refresh = ()=>{save();library(worlds);};
    bar.append(input,action('Save current',()=>{
      if (!input.value.trim()) {input.focus();return;}
      records.push({name:input.value.trim(),data:worlds?world.snapshot():build.snapshot(),report:worlds?null:build.report()});
      refresh();
    }));
    body.append(bar,note(worlds?'World snapshots contain settings and objectives only.':'Compare snapshots taken at save time. Loading applies current world restrictions. Save again under another name to keep a variant.'));
    if (!worlds) {
      const transfer = strip();
      transfer.append(action('Export current',()=>{
        const link = element('a');
        link.href = 'data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify({version:1,build:build.snapshot()}));
        link.download = 'class-atlas-build.json';
        link.click();
      }),action('Copy build link',()=>copyLink('build',build.snapshot())));
      const file = element('input');
      file.type = 'file'; file.accept = '.json';
      file.addEventListener('change',async()=>{
        try {
          if (file.files[0].size>65536) throw Error();
          const data = JSON.parse(await file.files[0].text());
          if (data.version!==1) throw Error();
          importBuild(data.build);
        } catch {body.append(note('Invalid build file.'));}
      });
      const importLabel = element('label','world-action','Import build');
      importLabel.append(file);
      transfer.append(importLabel);
      body.append(transfer);
      const table = element('table'), box = element('div','plan-table');
      box.tabIndex = 0;
      box.setAttribute('role','region');
      box.setAttribute('aria-label','Build comparison');
      const reports = [{name:'Current',report:build.report()},...records];
      for (const stat of ['Build',...Object.keys(reports[0].report.stats)]) {
        if (stat === 'Target size (px)' && !reports.some(r => r.report.stats[stat])) continue;
        const row = element('tr');
        row.append(element('th','',stat));
        for (const r of reports) row.append(element('td','',stat==='Build'?r.name:String(r.report.stats[stat] ?? '—')));
        table.append(row);
      }
      box.append(table);body.append(box);
    }
    records.forEach(({name,data,report},i)=>{
      const row = element('section','plan-card'), buttons = strip();
      buttons.append(action('Load',()=>{
        if (worlds) {
          if (!confirm('Replace current world progress with this snapshot?')) return;
          world.load(data);
          modal.close();
        } else { build.restore(data);modal.close();setView('loadout'); }
      }),action('Rename',()=>{
        const value = prompt('New name',name)?.trim();
        if (value) {records[i].name=value;refresh();}
      }),action('Duplicate',()=>{records.push({...records[i],name:name+' copy'});refresh();}),
      action('Delete',()=>{if(confirm('Delete '+name+'?')) {records.splice(i,1);refresh();}}));
      row.append(element('strong','',name),note(worlds?data.difficulty+' · '+data.completed.length+' objectives':report.gear.join(' · ')),buttons);
      body.append(row);
    });
  }
  function importBuild(data) {
    if (!data || !Array.isArray(data.equipped) || !['5','6','7'].includes(data.slots) ||
      (data.weapon && !classes[''].weapons.some(w=>w.gameId===data.weapon))) throw Error();
    if (confirm('Load this build in place of the current equipment?')) {
      build.restore(data);modal.close();setView('loadout');
    }
  }
  async function copyLink(type,data) {
    const base = location.protocol==='file:'?'https://rcarrillopacheco.github.io/class-atlas/':location.href.split('#')[0];
    const url = base+'#'+type+'='+encodeURIComponent(JSON.stringify(data));
    try {await navigator.clipboard.writeText(url);body.prepend(note('Link copied.'));}
    catch {prompt('Copy link',url);}
  }
  function scenario() {
    page('Combat scenario');
    const result = note(''), inputs = strip();
    const params = {defense:0,damage:0,crit:0};
    function update() {
      const r = build.scenario(params.damage,params.crit);
      if (!r) { result.textContent='Equip a weapon first.'; return; }
      const sample = r.sample;
      const hit = sample ? simulatedMeanHit(sample,r.damage,r.critMultiplier,params.defense) :
        Math.max(1,r.meanHit/r.critMultiplier - params.defense/2)*r.critMultiplier;
      result.textContent = round(hit)+' average damage per hit'+(r.hitsPerSecond===null?'':' · '+round(hit*r.hitsPerSecond)+' estimated DPS')+
        (sample ? ' · '+sample.size+' px stationary target' : r.trialSize ? ' · lab · '+r.trialSize+' px stationary target' : '');
    }
    for (const [key,label] of [['defense','Effective target defense'],['damage','Extra damage %'],['crit','Extra crit points']])
      inputs.append(field(label,0,n=>{params[key]=n;update();}));
    body.append(inputs,result,note('Enter defense after equipment penetration. Simulated attacks apply defense to each hit type before critical strikes. Enemy-specific rules and conditional effects can differ. This does not change your saved build.'));
    update();
  }
  function start() {
    ui('scenario').addEventListener('click',scenario);
    ui('plan-close').addEventListener('click',()=>modal.close());
    ui('overview').addEventListener('click',overview);
    ui('lookup').addEventListener('click',()=>search());
    ui('tracked').addEventListener('click',tracked);
    ui('builds').addEventListener('click',()=>library(false));
    ui('profiles').addEventListener('click',()=>library(true));
    document.addEventListener?.('keydown',event=>{
      if (event.key==='/' && !event.ctrlKey && !event.metaKey && !document.querySelector('dialog[open]') &&
        !['INPUT','TEXTAREA','SELECT'].includes(event.target.tagName)) {event.preventDefault();search();}
    });
    const hash = globalThis.location?.hash;
    if (!hash || hash.length>65536) return;
    try {
      const [type,value] = hash.slice(1).split('=');
      const data = JSON.parse(decodeURIComponent(value));
      if (type==='item' && labels.has(data)) plan(data);
      if (type==='build') importBuild(data);
      if (type==='progress' && Object.hasOwn(classes,data.player) && (!data.cap || stageOrder.includes(data.cap))
        && confirm('Apply this class and milestone?')) browse.select(data.player,data.cap);
    } catch {page('Invalid link');body.append(note('Check the link or search for the item.'));}
  }
  return {tools,key,idFor,suggest,start};
}
