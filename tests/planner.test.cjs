const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, walk } = require('./support/atlas.cjs');
const click = node => node.dispatchEvent(new Event('click'));
const press = (node,label) => click(walk(node).find(b=>b.tag==='button' && b.textContent===label));
const content = node => walk(node).map(n=>n.textContent).filter(Boolean).join(' ');
const change = (node,value,type='change') => {
  node.value=value;
  node.dispatchEvent(new Event(type));
};

test('find a locked result, expand a recipe, track it and persist stock',()=>{
  const store = new Map();
  const env = {localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
  const {get,select} = openAtlas(undefined,env);
  const body = get('plan-body');
  press(get('timeline'),'Wall of Flesh');
  select('query','Terra Blade','input');
  assert.match(content(get('list')),/Outside milestone · Plantera/);
  press(get('list'),'View requirements');
  assert.match(content(body),/True Excalibur × 1/);
  const summary = () => walk(body).find(n=>n.className==='recipe-inputs').textContent;
  assert.match(summary(),/1 craft .*Living Shard × 12/);
  const quantity = () => walk(body).find(n=>n.type==='number');
  change(quantity(),'2');
  assert.match(summary(),/2 crafts .*Living Shard × 24/);
  change(quantity(),'1');
  press(body,'Track');
  change(walk(body).find(n=>n.getAttribute?.('aria-label')==='Source for True Excalibur'),'0');
  assert.match(content(body),/Chlorophyte Bar × 12/);
  const bar = walk(body).find(n=>n.className==='plan-line' && content(n).startsWith('Chlorophyte Bar'));
  change(walk(bar).find(n=>n.type==='number'),'4');
  assert.ok(walk(body).some(n=>n.children?.includes(' Chlorophyte Bar × 8')));
  const restored = openAtlas(undefined,env);
  click(restored.get('tracked'));
  assert.match(content(restored.get('plan-body')),/Terra Blade/);
  press(restored.get('plan-body'),'Plan');
  assert.ok(walk(restored.get('plan-body')).some(n=>n.children?.includes(' Chlorophyte Bar × 8')));
});

test('equipment comparison, recommendations, scenario and named build restoration',()=>{
  const {get,select} = openAtlas();
  const body = get('plan-body');
  press(get('classes'),'Melee');
  press(get('timeline'),'Plantera');
  select('query','Terra Blade','input');
  press(get('list'),'Equip');
  press(get('list'),'Compare');
  assert.match(content(body),/90 base damage/);
  click(get('overview'));
  assert.match(content(body),/Upgrade ideas.*defense.*Prepare for/);
  click(get('scenario'));
  assert.match(content(body),/312 estimated DPS/);
  change(walk(body).find(n=>n.type==='number'),'20');
  assert.notEqual(content(body).includes('312 estimated DPS'),true);
  click(get('builds'));
  walk(body).find(n=>n.placeholder==='Build name').value='Test build';
  press(body,'Save current');
  assert.match(content(body),/Test build/);
  const label = walk(body).find(n=>n.tag==='label' && n.textContent==='Import build');
  assert.equal(label.children[0].type,'file');
  assert.equal(walk(body).find(n=>n.className==='plan-table').tabIndex,0);
  select('loadout-weapon','Wooden Sword');
  click(get('builds'));
  press(body,'Load');
  assert.equal(get('loadout-weapon').value,'Terra Blade');
});

test('tracking from a plan keeps the equipment button in sync',()=>{
  const {get,select} = openAtlas();
  select('query','Terra Blade','input');
  const track = walk(get('list')).find(n=>n.dataset?.track==='TerraBlade');
  press(get('list'),'Plan');
  press(get('plan-body'),'Track');
  assert.equal(track.textContent,'Untrack');
  assert.equal(track.getAttribute('aria-pressed'),'true');
  press(get('plan-body'),'Untrack');
  assert.equal(track.textContent,'Track');
  assert.equal(track.getAttribute('aria-pressed'),'false');
});

test('world snapshots restore objectives and reset respects cancellation',()=>{
  let allow=false;
  const {get,select,worldState} = openAtlas(undefined,{confirm:()=>allow});
  select('world-mode','My World');
  const body=get('plan-body');
  const flag=walk(get('world-checks')).find(n=>n.value==='Plantera');
  flag.checked=true;
  change(flag,'Plantera');
  click(get('profiles'));
  walk(body).find(n=>n.placeholder==='World name').value='Jungle';
  press(body,'Save current');
  click(get('world-reset'));
  assert.equal(worldState.completed('Plantera'),true);
  allow=true;
  click(get('world-reset'));
  assert.equal(worldState.active(),false);
  press(body,'Load');
  assert.equal(worldState.active(),true);
  assert.equal(worldState.completed('Plantera'),true);
});

test('mobile filter disclosure, compact rows, global search and spoiler preferences',()=>{
  const {get} = openAtlas();
  click(get('filter-toggle'));
  assert.equal(get('filter-toggle').getAttribute('aria-expanded'),'true');
  click(get('density'));
  assert.equal(get('list').dataset.compact,'true');
  click(get('lookup'));
  const input = walk(get('plan-body')).find(n=>n.type==='search');
  change(input,'aglt','input');
  assert.match(content(get('plan-body')),/Aglet/);
  get('spoilers').checked=true;
  change(get('spoilers'),'on');
  change(input,'Terra Blade','input');
  assert.doesNotMatch(content(get('plan-body')),/Terra Blade/);
});

test('stock and batch surplus are consumed once, and cycles require an external source',()=>{
  const {planIngredients} = require('../src/planner.js');
  const recipes = {
    goal:[{amount:1,inputs:[['left',1],['right',1]]}],
    left:[{amount:1,inputs:[['bar',2]]}],
    right:[{amount:1,inputs:[['bar',2]]}],
    bar:[{amount:3,inputs:[['ore',5]]},{amount:1,inputs:[['goal',1]]}]
  };
  const index = {recipes,members:{}};
  const choices = {left:0,right:0,bar:0};
  const result = planIngredients(index,'goal',choices,{bar:1,ore:2});
  assert.deepEqual([...result.missing],[['ore',3]]);
  const cycle = planIngredients(index,'goal',{...choices,bar:1},{});
  assert.deepEqual([...cycle.missing],[['goal',4]]);
  assert.ok(cycle.rows.some(row=>row.cycle));
});

test('a shared target opens in the planner and leads to the registered recipe',()=>{
  const {get} = openAtlas(undefined,{location:{hash:'#item=%22TerraBlade%22'}});
  assert.equal(get('plan-title').textContent,'Terra Blade');
  press(get('plan-body'),'Sources & uses');
  assert.match(content(get('recipe-detail')),/True Excalibur/);
  assert.equal(get('planner').open,false);
  assert.equal(get('recipe-explorer').open,true);
});
