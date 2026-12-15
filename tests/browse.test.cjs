const test = require('node:test');
const assert = require('node:assert/strict');
const {openAtlas,walk,find} = require('./support/atlas.cjs');
const click = button => button.dispatchEvent(new Event('click'));
const press = (root,label) => click(walk(root).find(node=>node.tag==='button' && node.textContent===label));

test('Guide stage bounds stay in sync with the timeline, tabs, search and sorting',()=>{
  const {get,select,names} = openAtlas();
  assert.equal(get('stage-range').hidden,false);
  select('equipment-sort','dps');
  select('query','staff','input');
  const all = names();
  select('stage-to','Plantera');
  select('stage','Skeletron');
  assert(names().length && names().length < all.length);
  assert.match(get('progress-button').textContent,/Skeletron → Plantera/);
  assert.equal(get('crafting-stage').value,'Plantera');
  assert.equal(get('loadout-stage').value,'Plantera');
  click(get('next-stage'));
  assert.equal(get('stage').value,'Skeletron');
  assert.notEqual(get('stage-to').value,'Plantera');
  click(get('clear-range'));
  assert.equal(get('stage').value,'');
  assert.equal(get('stage-to').value,'');
  assert.equal(get('equipment-sort').value,'dps');
  assert.equal(get('query').value,'staff');
  assert.deepEqual(names(),all);
  select('world-mode','My World');
  assert.equal(get('stage-range').hidden,true);
  select('world-mode','Guide');
  assert.equal(get('stage-range').hidden,false);
  select('stage-to','Skeletron');
  get('spoilers').checked=true;
  get('spoilers').dispatchEvent(new Event('change'));
  for(const id of ['stage','stage-to']) assert(!walk(get(id)).some(n=>n.value==='Moon Lord'));
  select('stage','Queen Bee');
  click(get('clear-range'));
  assert.equal(get('stage-to').value,'Skeletron');
});

test('progression panel shares the endpoint and keeps the equipment range local',()=>{
  const {get,names,classes,phases} = openAtlas();
  press(get('classes'),'Ranged');
  click(get('progress-button'));
  press(get('timeline'),'Plantera');
  assert.equal(names().length,186);
  assert.equal(get('list').children[0].children.at(-1).children.length,22);
  assert.equal(get('crafting-stage').value,'Plantera');
  assert.equal(get('loadout-stage').value,'Plantera');
  click(get('progress-button'));
  press(get('scope'),'New here');
  assert.equal(names().length,22);
  press(get('scope'),'Range');
  press(get('timeline'),'Plantera');
  press(get('timeline'),'Skeletron');
  const stages=Object.values(phases).flat();
  const range=stages.slice(stages.indexOf('Skeletron'),stages.indexOf('Plantera')+1);
  assert.deepEqual(names().sort(),[...classes.ranged.weapons,...classes.ranged.armor]
    .filter(item=>range.includes(item.stage)).map(item=>item.name).sort());
  click(get('view-loadout'));
  assert.equal(get('progress-button').textContent,'Through Plantera ▾');
  click(get('view-equipment'));
  assert.match(get('progress-button').textContent,/Skeletron → Plantera/);
});

test('Loadout ranges filter gear without changing the build or mixing DPS with damage per hit',()=>{
  const {get,select,classes,phases} = openAtlas();
  click(get('view-loadout'));
  const rows = () => find(get('picker-list'),node=>node.className.startsWith('picker-option') && node.dataset.value);
  const stages = Object.values(phases).flat();
  const range = stages.slice(stages.indexOf('Skeletron'), stages.indexOf('Plantera')+1);
  const expected = kind => new Set(Object.values(classes).flatMap(group=>group[kind])
    .filter(item=>range.includes(item.stage)).map(item=>item.name));
  select('loadout-through','Plantera');
  select('loadout-from','Skeletron');
  assert.match(get('progress-button').textContent,/Skeletron → Plantera/);
  assert.equal(get('stage').value,'');
  assert.equal(get('stage-to').value,'Plantera');
  assert.deepEqual(new Set(rows().map(row=>row.dataset.value)),expected('weapons'));
  for (const sort of ['dps','dps-asc']) {
    select('loadout-sort',sort);
    const scores = rows().map(row=>find(row,n=>n.className==='picker-score')[0].textContent);
    const dps = scores.filter(text=>text.includes(' DPS')).map(text=>parseInt(text));
    assert(dps.length > 1 && dps.length < scores.length);
    assert(scores.slice(dps.length).every(text=>text.includes('damage per hit')));
    assert.deepEqual(dps,[...dps].sort((a,b)=>sort==='dps'?b-a:a-b));
  }
  const weapon = rows()[0].dataset.value;
  click(rows()[0]);
  press(get('browse-tabs'),'Armor');
  assert.deepEqual(new Set(rows().map(row=>row.dataset.value)),expected('armor'));
  select('loadout-from','Moon Lord');
  assert.equal(get('loadout-through').value,'Moon Lord');
  assert.equal(get('loadout-weapon').value,weapon);
  select('loadout-through','Skeletron');
  assert.equal(get('loadout-from').value,'Skeletron');
  select('picker-search','copper','input');
  click(get('loadout-clear-range'));
  assert.equal(get('loadout-from').value,'');
  assert.equal(get('loadout-through').value,'');
  assert.equal(get('picker-search').value,'copper');
  assert.equal(get('loadout-sort').value,'dps-asc');
});

test('continuous equipping preserves search, undo, progress and a restored build',()=>{
  const store=new Map();
  const environment={localStorage:{getItem:key=>store.get(key),setItem:(key,value)=>store.set(key,value)}};
  const {get,select}=openAtlas(undefined,environment);
  press(get('classes'),'Ranged');
  click(get('view-loadout'));
  const rows=()=>find(get('picker-list'),n=>n.className.startsWith('picker-option') && n.dataset.value);
  select('picker-search','Blossom Flux','input');
  click(rows()[0]);
  assert.equal(get('picker-search').value,'Blossom Flux');
  assert.equal(get('loadout-weapon').value,'Blossom Flux');
  press(get('browse-tabs'),'Accessories');
  for(let i=0;i<5;i++) click(rows()[0]);
  assert.equal(get('dock-accessories').textContent,'5 of 5 accessories');
  click(get('undo'));
  assert.equal(get('dock-accessories').textContent,'4 of 5 accessories');
  click(get('progress-button'));
  press(get('timeline'),'Pre-boss');
  assert.equal(get('loadout-weapon').value,'Blossom Flux');
  assert.match(get('outside').textContent,/Blossom Flux/);
  const restored=openAtlas(undefined,environment);
  assert.equal(restored.get('dock-weapon').textContent,'Blossom Flux');
  assert.equal(restored.get('dock-accessories').textContent,'4 of 5 accessories');
  assert.equal(restored.get('progress-button').textContent,'Through Pre-boss ▾');
});

test('stat chips apply and clear without changing the progression context',()=>{
  const {get,names,loadout}=openAtlas();
  press(get('classes'),'Melee');
  const minimum=walk(get('gear-filter')).find(n=>n.type==='number');
  minimum.value='150';
  minimum.dispatchEvent(new Event('input'));
  const count=names().length;
  assert(count && names().every(n=>loadout.weapons[n].damage>=150));
  click(get('active-filters').children[0]);
  assert(names().length>count);
  assert.equal(get('player-class').value,'melee');
});
