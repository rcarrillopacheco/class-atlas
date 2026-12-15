const assert = require('node:assert/strict');
const { openAtlas, find, completes } = require('./support/atlas.cjs');
const { classes, phases, crafting, get, select, chooseEquipment, names } = openAtlas();

// Recipes and the crafting guide.
const {recipes,materials}=crafting;
const stageOrder=Object.values(phases).flat();
const atlas=new Map();
for(const [playerClass,data] of Object.entries(classes)) for(const item of data.weapons){
 if(!atlas.has(item.name)) atlas.set(item.name,[]);
 atlas.get(item.name).push({item,playerClass});
}
const namesIn=recipe=>[...recipe.stations,...Object.values(recipe.locations),...recipe.ingredients.flatMap(entry=>entry.any||[entry.name])];
assert(Object.keys(recipes).length>0,'Expected embedded recipes');
for(const [result,list] of Object.entries(recipes)){
 assert(atlas.has(result),result+' has a recipe but is not an atlas weapon');
 for(const recipe of list) for(const name of namesIn(recipe)) assert(atlas.has(name)||materials[name],'Unresolved recipe material '+name+' in '+result);
}
for(const entry of Object.values(materials)) for(const member of entry.members||[]) assert(atlas.has(member)||materials[member],'Unresolved group member '+member);
assert(get('player-class').children.some(option=>option.value==='melee'&&option.text==='Melee'));
const melee=classes.melee;
assert.equal(melee.weapons.length,361);
assert.equal(melee.armor.length,39);
assert(melee.weapons.every(item=>item.sprite.startsWith('data:image/')));
assert.equal(melee.weapons.find(item=>item.name==='Zenith').stage,'Yharon');
assert.equal(melee.weapons.find(item=>item.name==="True Night's Edge").stage,'All three mechanical bosses');
assert(!melee.weapons.some(item=>['Flint','Slime Spear','True Copper Shortsword'].includes(item.name)));
assert(recipes['Orange Phasesaber'][0].ingredients.some(ingredient=>ingredient.name==='Orange Phaseblade'));
assert(!recipes['Format:C']);
assert(!recipes['Ice Boomerang']);
assert.deepEqual([...recipes['Mirror of Kalandra'][0].conditions], ['Near shimmer']);
assert(recipes['Mirror of Kalandra'].every(recipe => !recipe.stations.includes('Shimmer')));
assert(recipes['P-LSR: Aerial Tracker'][0].conditions.some(text => text.includes('Sunken Sea')));
assert(materials['Any Wood'].members.includes('Driftwood'));
assert(recipes['Terragrim'].some(recipe => recipe.stations.includes('Shimmer')));
assert(melee.weapons.filter(item=>/^(Craft with|Combine .* by hand|Transmute )/.test(item.note)).every(item=>recipes[item.name]?.length));
select('player-class','melee');chooseEquipment('Sword');select('source','Terraria');select('stage-to','Pre-boss');
assert(names().includes('Copper Shortsword')&&!names().includes('Zenith')&&!names().includes('Acidwood Sword'));
select('source','');select('stage-to','');
const chipsIn=root=>find(root,node=>node.tag==='button'&&/^chip( |$)/.test(node.className));

select('stage','');select('query','','input');select('source','');
for(const playerClass of Object.keys(classes)){
 select('player-class',playerClass);chooseEquipment('Weapons');
 const crafted=classes[playerClass].weapons.filter(item=>recipes[item.name]);
 const dropdowns=find(get('list'),node=>node.className==='recipes');
 assert.equal(dropdowns.length,crafted.length,playerClass+' rows with a recipe dropdown');
}
select('player-class','ranged');chooseEquipment('Weapons');
const rows=find(get('list'),node=>node.className==='row');
const sampleRow=rows.find(row=>find(row,node=>node.className==='recipes').length);
const sampleName=sampleRow.children[0].children[1].textContent;
const dropdown=find(sampleRow,node=>node.className==='recipes')[0];
assert.equal(dropdown.children.length,1,'Recipe contents are built when first opened');
dropdown.open=true;dropdown.dispatchEvent(new Event('toggle'));
const blocks=find(dropdown,node=>node.className==='recipe');
assert.equal(blocks.length,recipes[sampleName].length);
assert.equal(chipsIn(blocks[0]).length,namesIn(recipes[sampleName][0]).filter(name=>name!=='By Hand').length);

// Clicking an ingredient opens the crafting guide on it.
const firstChip=chipsIn(blocks[0])[0];
firstChip.dispatchEvent(new Event('click'));
assert.equal(get('crafting-view').hidden,false);assert.equal(get('equipment-view').hidden,true);
function expectedUses(name,playerClass='',stage=''){
 const reached=new Set([...stageOrder.slice(0,stageOrder.indexOf(stage)+1),completes[stage]]);
 return Object.entries(recipes).filter(([result,list])=>{
  const owners=atlas.get(result);
  return owners.some(owner=>(!playerClass||owner.playerClass===playerClass)&&(!stage||reached.has(owner.item.stage)))&&
   list.some(recipe=>recipe.stations.includes(name)||Object.values(recipe.locations).includes(name)||recipe.ingredients.some(entry=>(entry.any||[entry.name]).some(n=>n===name||(materials[n]?.members||[]).includes(name))));
 }).map(([result])=>result).sort();
}
const shownUses=()=>find(get('uses'),node=>node.className==='use').map(node=>node.dataset.result).sort();
select('crafting-class','');
assert.deepEqual(shownUses(),expectedUses(firstChip.dataset.material));
assert(shownUses().includes(sampleName));
const listed=()=>find(get('material-list'),node=>node.className==='material');
let checked=0;
for(const [playerClass,stage] of [['',''],['summoner',''],['rogue',''],['','Skeletron'],['mage','Plantera'],['','The Twins'],['ranged','Hive Mind'],['melee',''],['melee','Plantera']]){
 select('crafting-class',playerClass);select('crafting-stage',stage);
 const buttons=listed();
 const all=[...new Set(Object.values(recipes).flat().flatMap(namesIn).flatMap(name=>materials[name]?.members||[name]))].filter(name=>name!=='By Hand');
 assert.deepEqual(buttons.map(b=>b.dataset.material).sort(),all.filter(name=>expectedUses(name,playerClass,stage).length).sort(),'Listed materials for '+(playerClass||'all')+' / '+(stage||'any'));
 for(const button of buttons){
  const name=button.dataset.material;
  button.dispatchEvent(new Event('click'));
  assert.deepEqual(shownUses(),expectedUses(name,playerClass,stage),'Uses of '+name);
  assert.equal(button.children[2].textContent,String(expectedUses(name,playerClass,stage).length));
  checked++;
 }
}
select('crafting-class','melee');select('crafting-stage','');
listed().find(button=>button.dataset.material==='Endothermic Energy').dispatchEvent(new Event('click'));
const hybrid=find(get('uses'),node=>node.className==='use'&&node.dataset.result==='Prismatic Breaker')[0];
assert(hybrid,'The melee crafting filter includes the hybrid weapon');
find(hybrid,node=>node.className==='show-in-atlas')[0].dispatchEvent(new Event('click'));
assert.equal(get('player-class').value,'melee');
assert.deepEqual(names(),['Prismatic Breaker']);
assert(find(get('list'),node=>node.className==='recipes'&&node.open).length);
select('crafting-class','');select('crafting-stage','');
select('material-query','bar','input');
assert(listed().length&&listed().every(button=>/bar/i.test(button.children[1].textContent)));
select('material-query','','input');

// Show in atlas returns to the equipment index with that weapon's recipe open.
firstChip.dispatchEvent(new Event('click'));
const show=find(get('uses'),node=>node.className==='use'&&node.dataset.result===sampleName).flatMap(node=>find(node,n=>n.className==='show-in-atlas'))[0];
show.dispatchEvent(new Event('click'));
assert.equal(get('equipment-view').hidden,false);assert.equal(get('crafting-view').hidden,true);
assert.equal(get('player-class').value,'ranged');assert.equal(get('query').value,sampleName);
assert(names().includes(sampleName));
const reopened=find(get('list'),node=>node.className==='recipes'&&node.open);
assert(reopened.length>=1&&find(reopened[0],node=>node.className==='recipe').length,'The weapon recipe opens after Show in atlas');
console.log('Recipe and crafting guide checks passed.',{recipes:Object.values(recipes).flat().length,crafted:Object.keys(recipes).length,materials:Object.keys(materials).length,materialChecks:checked});
