const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync('dist/Class Atlas.html','utf8');
const encoded=html.match(/<script id="catalog"[^>]*>(.*?)<\/script>/s)[1];
const {classes,phases,crafting}=JSON.parse(encoded);
const {weapons,armor}=classes.mage;
class Element extends EventTarget {
  constructor(tag){super();this.tag=tag;this.value='';this.children=[];this.dataset={};this.isConnected=true}
  append(...items){this.children.push(...items)}
  add(item){this.append(item)}
  replaceChildren(...items){this.children=items;this.value=''}
  // The app only asks the list for its milestone groups, optionally the open ones.
  querySelectorAll(selector){return this.children.filter(e=>e.tag==='details'&&e.className==='group'&&(!selector.includes('[open]')||e.open))}
  querySelector(selector){return selector==='.close'?new Element('button'):this.querySelectorAll(selector)[0]}
  focus(){} setAttribute(){}
}
const nodes=new Map();
const document={createElement:t=>new Element(t),querySelector(id){if(!nodes.has(id))nodes.set(id,new Element(id));return nodes.get(id)}};
const get=id=>document.querySelector('#'+id);
get('catalog').textContent=encoded;get('category').value='Combined';get('player-class').value='mage';
// A browser-saved copy can already contain the dynamically generated options.
get('phase').append(...['',...Object.keys(phases)].map(value=>({value})));
vm.runInNewContext(html.split('<script>').at(-1).split('</script>')[0],{document,Option:class{constructor(label,value){this.text=label;this.value=value}}});
function select(id,value,type='change'){const e=get(id);e.value=value;e.dispatchEvent(new Event(type))}
assert.deepEqual(get('phase').children.map(option=>option.value),['',...Object.keys(phases)]);
function names(){return get('list').children.filter(g=>g.className==='group').flatMap(g=>g.children[1].children.map(r=>r.children[0].children[1].textContent))}
for(const [category,all] of Object.entries({Armor:armor,Weapons:weapons,Combined:[...weapons,...armor]})){
 select('category',category);
 for(const phase of ['',...Object.keys(phases)]){
  select('phase',phase);
  for(const origin of ['','Calamity','Terraria']){
   select('source',origin);
   const expected=all.filter(i=>(!origin||i.origin===origin)&&(!phase||phases[phase].includes(i.stage)));
   assert.deepEqual(names().sort(),expected.map(x=>x.name).sort());
  }
 }
}
select('phase','');select('source','');select('category','Armor');
const sample=armor[0];select('stage',sample.stage);select('query',sample.name,'input');assert(names().includes(sample.name));
select('stage','');get('fold-all').dispatchEvent(new Event('click'));assert(get('list').children.every(g=>!g.open));
assert.equal(new Set(armor.map(i=>i.origin+'|'+i.name)).size,armor.length);
console.log('All category, phase, source, search, milestone and folding checks passed.',{weapons:weapons.length,armor:armor.length});

select('phase','');select('query','','input');select('source','');
const weaponKinds={summoner:['Minion','Sentry','Whip','Special'],ranged:['Bow','Gun','Launcher','Flamethrower','Other'],rogue:['Bomb','Boomerang','Dagger','Javelin','Spiky Ball','Other Rogue'],
 melee:['Sword','Yoyo','Spear','Boomerang','Flail','Thrown','Other Melee']};
for(const [playerClass,kinds] of Object.entries(weaponKinds)){
 select('player-class',playerClass);
 const data=classes[playerClass];
 assert(data.weapons.every(i=>kinds.includes(i.kind)),'Every '+playerClass+' weapon needs a known kind');
 assert.deepEqual(get('category').children.map(option=>option.value),['Combined','Weapons','Armor',...kinds]);
 for(const category of ['Combined','Weapons','Armor',...kinds]){
  select('category',category);
  const expected=category==='Combined'?[...data.weapons,...data.armor]:category==='Weapons'?data.weapons:category==='Armor'?data.armor:data.weapons.filter(i=>i.kind===category);
  assert.deepEqual(names().sort(),expected.map(i=>i.name).sort());
 }
}
select('player-class','mage');assert.equal(get('category').value,'Combined');assert.equal(names().length,weapons.length+armor.length);
console.log('Class checks passed.',{ranged:classes.ranged.weapons.length+' weapons, '+classes.ranged.armor.length+' armor',summoner:classes.summoner.weapons.length+' weapons, '+classes.summoner.armor.length+' armor'});

// Rogue: check the real selector option, catalog metadata, all filters and embedded PNG sprites.
assert.match(html, /<option value="rogue">Rogue<\/option>/);
const rogue=classes.rogue;
assert.equal(rogue.weapons.length,84);
assert.equal(rogue.armor.length,20);
assert(rogue.weapons.every(i=>typeof i.approximate==='boolean' && (!i.approximate || i.note.includes('Earliest unlock not verified.'))));
assert(rogue.weapons.every(i=>typeof i.sprite==='string' && i.sprite.startsWith('data:image/png;base64,')));
assert(rogue.armor.every(i=>i.sprite.startsWith('data:image/')));
select('player-class','rogue');select('category','Combined');
for(const phase of ['',...Object.keys(phases)]){
 select('phase',phase);
 for(const origin of ['','Calamity','Terraria']){
  select('source',origin);
  const expected=[...rogue.weapons,...rogue.armor].filter(i=>(!origin||i.origin===origin)&&(!phase||phases[phase].includes(i.stage)));
  assert.deepEqual(names().sort(),expected.map(i=>i.name).sort());
 }
}
select('source','');select('phase','');select('category','Weapons');
select('stage','Queen Bee');assert(names().includes('Hardened Honeycomb'));
select('stage','');select('query','wulfrum knife','input');assert.deepEqual(names(),['Wulfrum Knife']);
const group=get('list').children[0];const tile=group.children[1].children[0].children[0].children[0];
assert.equal(tile.children[0].src,rogue.weapons.find(i=>i.name==='Wulfrum Knife').sprite);
select('query','','input');
if(get('list').children.some(g=>g.open)) get('fold-all').dispatchEvent(new Event('click'));
assert(get('list').children.every(g=>!g.open));
get('fold-all').dispatchEvent(new Event('click'));assert(get('list').children.every(g=>g.open));
select('category','Dagger');select('player-class','ranged');assert.equal(get('category').value,'Combined');
console.log('Rogue checks passed.',{weapons:rogue.weapons.length,armor:rogue.armor.length,estimatedMilestones:rogue.weapons.filter(i=>i.approximate).length});

// Recipes and the crafting guide.
const {recipes,materials}=crafting;
const stageOrder=Object.values(phases).flat();
const atlas=new Map();
for(const [playerClass,data] of Object.entries(classes)) for(const item of data.weapons){
 if(!atlas.has(item.name)) atlas.set(item.name,[]);
 atlas.get(item.name).push({item,playerClass});
}
const namesIn=recipe=>[...recipe.stations,...recipe.ingredients.flatMap(entry=>entry.any||[entry.name])];
assert(Object.keys(recipes).length>0,'Expected embedded recipes');
for(const [result,list] of Object.entries(recipes)){
 assert(atlas.has(result),result+' has a recipe but is not an atlas weapon');
 for(const recipe of list) for(const name of namesIn(recipe)) assert(atlas.has(name)||materials[name],'Unresolved recipe material '+name+' in '+result);
}
for(const entry of Object.values(materials)) for(const member of entry.members||[]) assert(atlas.has(member)||materials[member],'Unresolved group member '+member);
assert.match(html, /<option value="melee">Melee<\/option>/);
const melee=classes.melee;
assert.equal(melee.weapons.length,360);
assert.equal(melee.armor.length,39);
assert(melee.weapons.every(item=>item.sprite.startsWith('data:image/')));
assert.equal(melee.weapons.find(item=>item.name==='Zenith').stage,'Yharon');
assert.equal(melee.weapons.find(item=>item.name==="True Night's Edge").stage,'All three mechanical bosses');
assert(!melee.weapons.some(item=>['Flint','Slime Spear','True Copper Shortsword'].includes(item.name)));
assert(recipes['Orange Phasesaber'][0].ingredients.some(ingredient=>ingredient.name==='Orange Phaseblade'));
assert(!recipes['Format:C']);
assert(!recipes['Ice Boomerang']);
assert(melee.weapons.filter(item=>/^(Craft with|Combine .* by hand|Transmute )/.test(item.note)).every(item=>recipes[item.name]?.length));
select('player-class','melee');select('category','Sword');select('source','Terraria');select('stage','Pre-boss');
assert(names().includes('Copper Shortsword')&&!names().includes('Zenith')&&!names().includes('Acidwood Sword'));
select('source','');select('stage','');
const walk=(node,found=[])=>{if(node&&typeof node==='object'){found.push(node);for(const child of node.children||[])walk(child,found)}return found};
const find=(root,test)=>walk(root).filter(node=>typeof node.className==='string'&&test(node));
const chipsIn=root=>find(root,node=>node.tag==='button'&&/^chip( |$)/.test(node.className));

select('stage','');select('query','','input');select('source','');
for(const playerClass of Object.keys(classes)){
 select('player-class',playerClass);select('category','Weapons');
 const crafted=classes[playerClass].weapons.filter(item=>recipes[item.name]);
 const dropdowns=find(get('list'),node=>node.className==='recipes');
 assert.equal(dropdowns.length,crafted.length,playerClass+' rows with a recipe dropdown');
}
select('player-class','ranged');select('category','Weapons');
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
const completes={'The Twins':'First mechanical boss','The Destroyer':'Second mechanical boss','Skeletron Prime':'All three mechanical bosses',
 'Hive Mind':'Hive Mind or Perforators','The Perforators':'Hive Mind or Perforators'};
function expectedUses(name,playerClass='',stage=''){
 const reached=new Set([...stageOrder.slice(0,stageOrder.indexOf(stage)+1),completes[stage]]);
 return Object.entries(recipes).filter(([result,list])=>{
  const owners=atlas.get(result);
  return owners.some(owner=>(!playerClass||owner.playerClass===playerClass)&&(!stage||reached.has(owner.item.stage)))&&
   list.some(recipe=>recipe.stations.includes(name)||recipe.ingredients.some(entry=>(entry.any||[entry.name]).some(n=>n===name||(materials[n]?.members||[]).includes(name))));
 }).map(([result])=>result).sort();
}
const shownUses=()=>find(get('uses'),node=>node.className==='use').map(node=>node.dataset.result).sort();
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
