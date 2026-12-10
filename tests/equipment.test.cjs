const assert = require('node:assert/strict');
const { openAtlas } = require('./support/atlas.cjs');
const { classes, phases, registry, get, select, chooseEquipment, names } = openAtlas();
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

select('phase','');select('query','','input');select('source','');
assert.deepEqual(get('player-class').children.map(option=>option.value),Object.keys(registry));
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
assert.equal(rogue.weapons.length,84);
assert.equal(rogue.armor.length,20);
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
const group=get('list').children[0];const tile=group.children[1].children[0].children[0].children[0];
assert.equal(tile.children[0].src,rogue.weapons.find(i=>i.name==='Wulfrum Knife').sprite);
select('query','','input');
if(get('list').children.some(g=>g.open)) get('fold-all').dispatchEvent(new Event('click'));
assert(get('list').children.every(g=>!g.open));
get('fold-all').dispatchEvent(new Event('click'));assert(get('list').children.every(g=>g.open));
chooseEquipment('Dagger');select('player-class','ranged');assert.equal(get('weapon-kind').value,'');assert.equal(get('include-armor').checked,false);
console.log('Rogue checks passed.',{weapons:rogue.weapons.length,armor:rogue.armor.length,estimatedMilestones:rogue.weapons.filter(i=>i.approximate).length});
