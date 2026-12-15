const assert = require('node:assert/strict');
const { openAtlas } = require('./support/atlas.cjs');
const { classes, phases, registry, get, select, chooseEquipment, names } = openAtlas();
assert.equal(get('player-class').value,'');
assert.equal(names().length,1285);
select('player-class','mage');
const { weapons, armor } = classes.mage;

assert.deepEqual(get('phase').children.map(option=>option.value),['',...Object.keys(phases)]);
for(const [category,all] of Object.entries({Armor:armor,Weapons:weapons,Combined:[...weapons,...armor]})){
 chooseEquipment(category);
 for(const phase of ['',...Object.keys(phases)]){
  select('phase',phase);
  for(const origin of ['','Calamity','Terraria']){
   select('source',origin);
   const expected=all.filter(i=>(!origin||i.origin===origin)&&(!phase||phases[phase].includes(i.stage)));
   assert.deepEqual(names().sort(),expected.map(x=>x.name).sort());
  }
 }
}
select('phase','');select('source','');chooseEquipment('Armor');
const sample=armor[0];select('stage',sample.stage);select('query',sample.name,'input');assert(names().includes(sample.name));
select('stage','');get('fold-all').dispatchEvent(new Event('click'));assert(get('list').children.every(g=>!g.open));
assert.equal(new Set(armor.map(i=>i.origin+'|'+i.name)).size,armor.length);
console.log('All category, phase, source, search, milestone and folding checks passed.',{weapons:weapons.length,armor:armor.length});

// From alone leaves the upper end open. Equal bounds select one milestone.
select('phase','');select('source','');select('query','','input');chooseEquipment('Combined');
const stageOrder=Object.values(phases).flat(),mage=[...weapons,...armor];
const between=(first,last)=>stageOrder.slice(first?stageOrder.indexOf(first):0,(last?stageOrder.indexOf(last):stageOrder.length-1)+1);
const shown=stages=>mage.filter(i=>stages.includes(i.stage)).map(i=>i.name).sort();
select('stage','Skeletron');
assert.equal(get('stage-to').value,'');
assert.deepEqual(names().sort(),shown(between('Skeletron','')));
select('stage-to','Skeletron');
assert.deepEqual(names().sort(),shown(['Skeletron']));
assert.equal(get('heading').textContent,'Newly obtainable');
select('stage-to','Plantera');
assert.deepEqual(names().sort(),shown(between('Skeletron','Plantera')));
assert.equal(get('heading').textContent,'Newly obtainable from Skeletron to Plantera');
assert(get('list').children.every(group=>group.tag==='details'),'A range keeps one foldable group per milestone');
select('stage','Wall of Flesh');assert.equal(get('stage-to').value,'Plantera','A chosen To stays when From moves within it');
select('stage-to','Queen Bee');assert.equal(get('stage').value,'Queen Bee','A To before From moves From back');
// The last boss sets the mechanical boss order: the default order, then all three defeated.
select('stage','Wall of Flesh');select('stage-to','The Destroyer');
assert.equal(get('order-field').hidden,false);assert.equal(get('mech-order').value,'Second mechanical boss');
assert.deepEqual(names().sort(),shown([...between('Wall of Flesh','The Destroyer'),'Second mechanical boss']));
select('mech-order','All three mechanical bosses');
assert.deepEqual(names().sort(),shown([...between('Wall of Flesh','The Destroyer'),'Second mechanical boss','Skeletron Prime','All three mechanical bosses']));
// Either end can stay open.
select('stage','Moon Lord');select('stage-to','');
assert.deepEqual(names().sort(),shown(between('Moon Lord','')));
select('stage','');assert.equal(get('stage-to').value,'');assert.equal(names().length,mage.length);
select('stage-to','Eye of Cthulhu');
assert.deepEqual(names().sort(),shown(between('','Eye of Cthulhu')));
assert.equal(get('heading').textContent,'Newly obtainable up to Eye of Cthulhu');
select('stage-to','');assert.equal(names().length,mage.length);
console.log('Milestone range checks passed.');

select('phase','');select('query','','input');select('source','');
assert.deepEqual(get('player-class').children.map(option=>option.value),['',...Object.keys(registry)]);
for(const [playerClass,definition] of Object.entries(registry)){
 const kinds=Object.keys(definition.kinds);
 select('player-class',playerClass);
 const data=classes[playerClass];
 assert(!kinds.length||data.weapons.every(i=>kinds.includes(i.kind)),'Every '+playerClass+' weapon needs a known kind');
 assert.deepEqual(get('weapon-kind').children.map(option=>option.value),['',...kinds]);
 for(const category of ['Combined','Weapons','Armor',...kinds]){
  chooseEquipment(category);
  const expected=category==='Combined'?[...data.weapons,...data.armor]:category==='Weapons'?data.weapons:category==='Armor'?data.armor:data.weapons.filter(i=>i.kind===category);
  assert.deepEqual(names().sort(),expected.map(i=>i.name).sort());
 }
}
select('player-class','mage');assert.equal(get('weapon-kind').value,'');assert.equal(names().length,weapons.length);
console.log('Class checks passed.',{ranged:classes.ranged.weapons.length+' weapons, '+classes.ranged.armor.length+' armor',summoner:classes.summoner.weapons.length+' weapons, '+classes.summoner.armor.length+' armor'});

// Rogue: check the real selector option, catalog metadata, all filters and embedded PNG sprites.
assert(get('player-class').children.some(option=>option.value==='rogue'&&option.text==='Rogue'));
const rogue=classes.rogue;
const registeredRogue = require('../data/game/registry.json').items.filter(i => i.damageClass === 'CalamityMod/RogueDamageClass');
assert.equal(registeredRogue.length,149);
assert.deepEqual(rogue.weapons.map(w=>w.gameId).sort(),registeredRogue.map(i=>i.id).sort());
assert.equal(rogue.armor.length,22);
for(const name of ['Forbidden Circlet','Gem Tech armor']) assert(rogue.armor.some(item=>item.name===name));
assert(rogue.weapons.every(i=>typeof i.approximate==='boolean' && (!i.approximate || i.note.includes('Earliest unlock not verified.'))));
assert(rogue.weapons.every(i=>typeof i.sprite==='string' && i.sprite.startsWith('data:image/png;base64,')));
assert(rogue.armor.every(i=>i.sprite.startsWith('data:image/')));
select('player-class','rogue');chooseEquipment('Combined');
for(const phase of ['',...Object.keys(phases)]){
 select('phase',phase);
 for(const origin of ['','Calamity','Terraria']){
  select('source',origin);
  const expected=[...rogue.weapons,...rogue.armor].filter(i=>(!origin||i.origin===origin)&&(!phase||phases[phase].includes(i.stage)));
  assert.deepEqual(names().sort(),expected.map(i=>i.name).sort());
 }
}
select('source','');select('phase','');chooseEquipment('Weapons');
select('stage','Queen Bee');assert(names().includes('Hardened Honeycomb'));
select('stage','');select('query','wulfrum knife','input');assert.deepEqual(names(),['Wulfrum Knife']);
const group=get('list').children[0];const tile=group.children.at(-1).children[0].children[0].children[0];
assert.equal(tile.children[0].src,rogue.weapons.find(i=>i.name==='Wulfrum Knife').sprite);
select('query','','input');
if(get('list').children.some(g=>g.open)) get('fold-all').dispatchEvent(new Event('click'));
assert(get('list').children.every(g=>!g.open));
get('fold-all').dispatchEvent(new Event('click'));assert(get('list').children.every(g=>g.open));
chooseEquipment('Dagger');select('player-class','ranged');assert.equal(get('weapon-kind').value,'');assert.equal(get('include-armor').checked,false);
console.log('Rogue checks passed.',{weapons:rogue.weapons.length,armor:rogue.armor.length,estimatedMilestones:rogue.weapons.filter(i=>i.approximate).length});
