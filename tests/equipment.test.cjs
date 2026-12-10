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
get('catalog').textContent=encoded;get('player-class').value='mage';
get('include-weapons').checked=get('include-armor').checked=true;
get('include-accessories').checked=false;
get('accessory-slots').value='5';get('accessory-relevant').checked=true;
// A browser-saved copy can already contain the dynamically generated options.
get('phase').append(...['',...Object.keys(phases)].map(value=>({value})));
vm.runInNewContext(html.split('<script>').at(-1).split('</script>')[0],{document,Option:class{constructor(label,value){this.text=label;this.value=value}}});
function select(id,value,type='change'){const e=get(id);e.value=value;e.dispatchEvent(new Event(type))}
function chooseEquipment(category){
 const kind=!['Combined','Weapons','Armor','Accessories'].includes(category);
 get('include-weapons').checked=kind||category==='Combined'||category==='Weapons';
 get('include-armor').checked=category==='Combined'||category==='Armor';
 get('include-accessories').checked=category==='Accessories';
 select('weapon-kind',kind?category:'');
}
assert.deepEqual(get('phase').children.map(option=>option.value),['',...Object.keys(phases)]);
function names(){return get('list').children.filter(g=>g.className==='group').flatMap(g=>g.children.at(-1).children.map(r=>r.children[0].children[1].textContent))}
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
const weaponKinds={summoner:['Minion','Sentry','Whip','Special'],ranged:['Bow','Gun','Launcher','Flamethrower','Other'],rogue:['Bomb','Boomerang','Dagger','Javelin','Spiky Ball','Other Rogue'],
 melee:['Sword','Yoyo','Spear','Boomerang','Flail','Thrown','Other Melee']};
for(const [playerClass,kinds] of Object.entries(weaponKinds)){
 select('player-class',playerClass);
 const data=classes[playerClass];
 assert(data.weapons.every(i=>kinds.includes(i.kind)),'Every '+playerClass+' weapon needs a known kind');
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
assert.match(html, /<option value="rogue">Rogue<\/option>/);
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
select('player-class','melee');chooseEquipment('Sword');select('source','Terraria');select('stage','Pre-boss');
assert(names().includes('Copper Shortsword')&&!names().includes('Zenith')&&!names().includes('Acidwood Sword'));
select('source','');select('stage','');
const walk=(node,found=[])=>{if(node&&typeof node==='object'){found.push(node);for(const child of node.children||[])walk(child,found)}return found};
const find=(root,test)=>walk(root).filter(node=>typeof node.className==='string'&&test(node));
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

// Loadout: bundled stats, modifier rules, the stat math and the view's controls.
const {loadout}=JSON.parse(encoded);
for(const [playerClass,data] of Object.entries(classes)){
 for(const item of data.weapons){
  const stats=loadout.weapons[item.name];
  assert(stats,'Loadout stats for '+item.name);
  assert(Number.isFinite(stats.damage)&&stats.useTime>0&&loadout.sets[stats.modifiers],'Usable stats for '+item.name);
 }
 for(const item of data.armor) assert(loadout.armor[item.name]?.variants.length,'Armor effects for '+item.name+' ('+playerClass+')');
}
const roundEven=value=>{const floor=Math.floor(value),rest=value-floor;return rest>0.5||(rest===0.5&&floor%2)?floor+1:floor};
const scaled=(base,multiplier)=>roundEven(Math.fround(base*Math.fround(multiplier)));
const unchanged=(base=0,multiplier)=>multiplier!==undefined&&multiplier!==1&&scaled(base,multiplier)===base;
const rollable=stats=>loadout.modifiers.filter(m=>loadout.sets[stats.modifiers].includes(m.group)&&(m.group==='rogue'||
 (!unchanged(stats.damage,m.damage)&&!unchanged(stats.useTime,m.speed)&&!unchanged(stats.mana,m.mana)&&!(m.knockback!==undefined&&m.knockback!==1&&!stats.knockback))));
const modifier=(name,group)=>loadout.modifiers.find(m=>m.name===name&&(!group||m.group===group));
assert.equal(loadout.weapons.Terrarian.modifiers,'terrarian');
assert(rollable(loadout.weapons.Terrarian).some(m=>m.id==='84')&&!rollable(loadout.weapons.Terrarian).some(m=>m.id==='81'));
assert.deepEqual(new Set(rollable(loadout.weapons['Wulfrum Knife']).map(m=>m.group)),new Set(['rogue']));
assert(rollable(loadout.weapons["Night's Edge"]).some(m=>m.id==='81'),'Swords roll melee modifiers');
assert(!rollable(loadout.weapons['Wand of Sparking']).some(m=>m.knockback),'No knockback modifiers without knockback');
assert(!rollable(loadout.weapons['Wand of Sparking']).some(m=>m.mana),'No mana modifiers that would round to no change');
assert.equal(loadout.weapons['Coin Gun'].damage,0);assert(loadout.weapons['Coin Gun'].corrected);
// Terraria 1.4.4.9 summon staves cost mana (1.4.5 removed it), so they can roll mana modifiers. Tavernkeep sentries never did.
assert.deepEqual(['Imp Staff','Pygmy Staff','Flinx Staff'].map(name=>loadout.weapons[name].mana),[10,10,5]);
assert(rollable(loadout.weapons['Imp Staff']).some(m=>m.name==='Mythical'));
assert.equal(loadout.weapons['Ballista Cane'].mana,undefined);

const options=id=>get(id).children.flatMap(child=>child.tag==='optgroup'?child.children:[child]);
const stat=label=>find(get('loadout-result'),node=>node.className==='stat').find(node=>node.children[0].textContent===label)?.children[1].children[0].textContent;
const tableRows=()=>walk(get('loadout-compare')).filter(node=>node.tag==='tr'&&node.dataset.modifier!==undefined);
select('player-class','mage');
get('view-loadout').dispatchEvent(new Event('click'));
assert.equal(get('loadout-view').hidden,false);assert.equal(get('equipment-view').hidden,true);assert.equal(get('crafting-view').hidden,true);
assert.equal(get('loadout-class').value,'mage');
assert.deepEqual(options('loadout-weapon').map(o=>o.value).sort(),classes.mage.weapons.map(i=>i.name).sort());
select('loadout-weapon','Spectre Staff');
const staff=loadout.weapons['Spectre Staff'];
assert.deepEqual(options('loadout-modifier').slice(1).map(o=>o.value).sort(),rollable(staff).map(m=>m.id).sort());
const mythical=modifier('Mythical');
select('loadout-modifier',mythical.id);
select('loadout-armor','Spectre armor');
assert.equal(get('loadout-head-field').hidden,false);
assert.deepEqual(options('loadout-head').map(o=>o.text),['Mask','Hood']);
assert.equal(get('loadout-head').value,'0','Magic weapons start on the Spectre Mask');
// Mythical Spectre Staff with the Spectre Mask set, worked by hand: damage 65 x 1.15 = 74.75 -> 75, then +25% magic = 93.
// Mana 15 x 0.9 is exactly 13.5 in single precision, which rounds to even (14), then 13% cheaper = 12.18 -> 12.
assert.deepEqual([staff.damage,staff.useTime,staff.mana,staff.crit],[65,24,15,4],'The worked example below assumes these base stats');
assert.equal(stat('Damage'),'93');
assert.equal(stat('Critical chance'),'26%');
assert.equal(stat('Use time'),'22 frames');
assert.equal(stat('Mana cost'),'12');
assert.equal(stat('Knockback'),'6.9');
const estimate=find(get('loadout-result'),node=>node.className==='estimate')[0];
assert.equal(estimate.children[1].textContent,String(Math.round(93*1.26*60/22)));
const effectRows=walk(get('loadout-bonuses')).filter(node=>node.tag==='li'&&node.dataset.effect);
assert.equal(effectRows.find(node=>node.dataset.effect==='damage.magic').className,'applies');
assert.notEqual(effectRows.find(node=>node.dataset.effect==='defense').className,'applies');
// The compare table lists the unmodified weapon and every rollable modifier, best estimate first.
let compared=tableRows();
assert.equal(compared.length,rollable(staff).length+1);
const scores=compared.map(row=>Number(find(row,node=>node.className==='score')[0].children[0].textContent));
assert.deepEqual(scores,[...scores].sort((a,b)=>b-a));
assert.equal(compared.find(row=>row.className==='current').dataset.modifier,mythical.id);
const other=compared.find(row=>row.dataset.modifier&&row.dataset.modifier!==mythical.id);
find(other,node=>node.className==='pick')[0].dispatchEvent(new Event('click'));
assert.equal(get('loadout-modifier').value,other.dataset.modifier);
assert.equal(tableRows().find(row=>row.className==='current').dataset.modifier,other.dataset.modifier);
select('loadout-head','1');
assert(find(get('loadout-bonuses'),node=>node.className==='loadout-armor-name')[0].textContent.endsWith('with Hood'));
select('loadout-armor','');
assert.equal(get('loadout-head-field').hidden,true);
assert(find(get('loadout-bonuses'),node=>node.className==='loadout-empty').length);
const picked=loadout.modifiers.find(m=>m.id===get('loadout-modifier').value);
assert.equal(stat('Damage'),String(picked.damage?scaled(65,picked.damage):65),'Without armor only the modifier changes damage');

// A shared set stays equipped across classes and switches to that class's headpiece.
select('loadout-armor','Hallowed armor');
select('loadout-class','melee');
assert.equal(get('loadout-armor').value,'Hallowed armor');
assert.equal(options('loadout-head')[Number(get('loadout-head').value)].text,'Mask');
// Milestones limit the weapons and armor on offer.
const reachedBy=stageName=>new Set([...stageOrder.slice(0,stageOrder.indexOf(stageName)+1),completes[stageName]]);
select('loadout-stage','Plantera');
assert(options('loadout-weapon').every(o=>reachedBy('Plantera').has(classes.melee.weapons.find(i=>i.name===o.value).stage)));
assert(options('loadout-armor').slice(1).every(o=>reachedBy('Plantera').has(classes.melee.armor.find(i=>i.name===o.value).stage)));
select('loadout-stage','');
// Minions cannot crit and attack on their own; whips take melee modifiers.
select('loadout-class','summoner');
const minion=classes.summoner.weapons.find(i=>i.kind==='Minion').name;
select('loadout-weapon',minion);
assert.equal(stat('Critical chance'),undefined);
assert(!find(get('loadout-result'),node=>node.className==='estimate-label').length);
assert.equal(walk(get('loadout-compare')).filter(node=>node.tag==='th').at(-1).textContent,'Change');
select('loadout-weapon','Leather Whip');
assert.deepEqual(options('loadout-modifier').slice(1).map(o=>o.value).sort(),rollable(loadout.weapons['Leather Whip']).map(m=>m.id).sort());
assert(options('loadout-modifier').some(o=>o.value==='81'),'Whips can be Legendary');
select('loadout-class','rogue');
select('loadout-weapon','Wulfrum Knife');
assert(options('loadout-modifier').slice(1).every(o=>o.value.startsWith('rogue-')));
// Accessories: bundled data, slot rules, and their bonuses in the totals.
const {accessories}=loadout;
assert(accessories.length>100,'Expected the combat accessory list');
assert.equal(new Set(accessories.map(item=>item.name)).size,accessories.length);
assert(accessories.every(item=>item.sprite.startsWith('data:image/')&&Object.keys(phases).includes(item.phase)&&/^https:\/\//.test(item.url)));
const accessory=name=>accessories.find(item=>item.name===name);
assert.deepEqual(accessory('Warrior Emblem').effects,{'damage.melee':15});
assert.deepEqual(accessory('Destroyer Emblem').effects,{'damage.all':10,'crit.all':8});
assert.equal(accessory('Mechanical Glove').effects['speed.melee'],12,'"12% increased melee damage and speed" covers both');
assert.deepEqual(accessory('Magic Quiver').effects,{ammoSave:20});
assert(accessory('Magic Quiver').notes.some(note=>/arrow damage by 10%/.test(note)),'Bonuses the tool cannot add up stay as text');
assert(!Object.keys(accessory('Sun Stone').effects).length&&accessory('Sun Stone').notes.length,'Daytime-only bonuses are kept as text');
assert.equal(accessory('Band of Starpower').effects.manaMax,20,'Terraria 1.4.4.9 numbers, as Calamity uses');
assert.equal(accessory('Band of Starpower').source,'override');
assert(!accessory('Catalyst Band'),'Terraria 1.4.5 accessories are left out');
const slots=()=>walk(get('accessory-list')).filter(node=>node.tag==='select');
const slotOptions=node=>node.children.flatMap(child=>child.tag==='optgroup'?child.children:[child]).map(option=>option.value);
const equip=(index,name)=>{const node=slots()[index];node.value=name;node.dispatchEvent(new Event('change'))};
const totalRow=key=>walk(get('loadout-bonuses')).find(node=>node.tag==='li'&&node.dataset.effect===key);
select('loadout-class','melee');select('loadout-stage','');select('loadout-weapon',"Night's Edge");select('loadout-modifier','');select('loadout-armor','');
assert.equal(slots().length,5);
const edge=loadout.weapons["Night's Edge"];
assert.equal(stat('Damage'),String(edge.damage));
equip(0,'Warrior Emblem');
assert.equal(stat('Damage'),String(Math.floor(edge.damage*1.15+1e-6)));
assert(!slotOptions(slots()[1]).includes('Warrior Emblem'),'An equipped accessory is not offered again');
equip(1,'Destroyer Emblem');
assert.equal(stat('Damage'),String(Math.floor(edge.damage*1.25+1e-6)),'Damage bonuses from accessories add together');
assert.equal(stat('Critical chance'),(edge.crit??4)+8+'%');
assert.equal(totalRow('damage.melee').className,'applies');
assert.match(totalRow('crit.all').title,/Destroyer Emblem \+8%/);
assert.deepEqual(walk(get('accessory-list')).filter(node=>node.className==='slot filled').map(node=>node.dataset.slot),['1','2']);
// The class filter hides other classes' accessories unless it is turned off.
const relevant=get('accessory-relevant');
select('loadout-class','mage');
assert.deepEqual(slots().slice(0,2).map(node=>node.value),['Warrior Emblem','Destroyer Emblem'],'Equipped accessories stay across classes');
assert(slotOptions(slots()[2]).includes('Sorcerer Emblem')&&!slotOptions(slots()[2]).includes('Ranger Emblem'));
relevant.checked=false;relevant.dispatchEvent(new Event('change'));
assert(slotOptions(slots()[2]).includes('Ranger Emblem'));
// Wings: one pair at a time.
const wings=accessories.filter(item=>item.wings);
if(wings.length>1){
 equip(2,wings[0].name);
 assert(!slotOptions(slots()[3]).some(name=>accessory(name)?.wings),'Only one pair of wings');
 equip(2,'');
}
relevant.checked=true;relevant.dispatchEvent(new Event('change'));
// A Pre-Hardmode milestone removes Hardmode accessories and offers Pre-Hardmode ones only.
select('loadout-stage','Skeletron');
assert(slots().every(node=>node.value===''),'Hardmode emblems are unequipped before Hardmode');
assert(slots().every(node=>slotOptions(node).slice(1).every(name=>accessory(name).phase==='Pre-Hardmode')));
select('loadout-stage','');
// More slots, then fewer: accessories in removed slots come off.
select('accessory-slots','7');assert.equal(slots().length,7);
equip(6,'Sorcerer Emblem');
assert(totalRow('damage.magic'));
select('accessory-slots','5');assert.equal(slots().length,5);
assert(!totalRow('damage.magic'),'The seventh slot is gone with its emblem');
assert(find(get('loadout-bonuses'),node=>node.className==='loadout-empty').length);
console.log('Accessory checks passed.',{accessories:accessories.length,withStats:accessories.filter(item=>Object.keys(item.effects).length).length,wings:wings.length});

// Equipment can change the same loadout while preserving its catalog filters.
const click=id=>get(id).dispatchEvent(new Event('click'));
const equipmentRows=()=>find(get('list'),node=>node.className==='row');
const rowNames=()=>equipmentRows().map(row=>row.children[0].children[1].textContent);
const checkEquipment=(id,checked)=>{
 get('include-'+id).checked=checked;
 get('include-'+id).dispatchEvent(new Event('change'));
};
const equipFromIndex=name=>{
 const row=equipmentRows().find(row=>row.children[0].children[1].textContent===name);
 const button=find(row,node=>node.className==='equip-button')[0];
 assert(button,'Equipment action for '+name);
 button.dispatchEvent(new Event('click'));
};
click('view-equipment');
select('player-class','melee');
select('phase','');select('source','');select('query','','input');
chooseEquipment('Sword');
checkEquipment('accessories',true);
assert.equal(get('dock-target-field').hidden,false);
assert.equal(get('weapon-kind-field').hidden,false);
const meleeSwords=classes.melee.weapons.filter(item=>item.kind==='Sword');
assert.deepEqual(rowNames().sort(),[...meleeSwords,...accessories].map(item=>item.name).sort());
select('stage','Skeletron');
assert.deepEqual(rowNames().sort(),[...meleeSwords.filter(item=>item.stage==='Skeletron'),
 ...accessories.filter(item=>item.phase==='Pre-Hardmode')].map(item=>item.name).sort());
select('stage','');
select('equipment-sort','speed');
const sortedSwords=[...meleeSwords].sort((a,b)=>loadout.weapons[a.name].useTime-loadout.weapons[b.name].useTime||a.name.localeCompare(b.name,'en'));
assert.deepEqual(rowNames().slice(0,meleeSwords.length),sortedSwords.map(item=>item.name));
assert.equal(rowNames().length,meleeSwords.length+accessories.length);
checkEquipment('weapons',false);
assert.equal(get('equipment-stage-field').hidden,true);
assert.equal(get('weapon-kind-field').hidden,true);
assert.deepEqual(rowNames().sort(),accessories.map(item=>item.name).sort());
checkEquipment('accessories',false);
assert.deepEqual(rowNames(),[]);
find(get('list'),node=>node.className==='reset')[0].dispatchEvent(new Event('click'));
assert(get('include-weapons').checked&&get('include-armor').checked&&!get('include-accessories').checked);
chooseEquipment('Weapons');
select('equipment-sort','damage');
const meleeNames=classes.melee.weapons.map(item=>item.name);
const alphabetical=(a,b)=>a.localeCompare(b,'en');
assert.deepEqual(rowNames(),[...meleeNames].sort((a,b)=>loadout.weapons[b].damage-loadout.weapons[a].damage||alphabetical(a,b)));
select('equipment-sort','speed');
assert.deepEqual(rowNames(),[...meleeNames].sort((a,b)=>loadout.weapons[a].useTime-loadout.weapons[b].useTime||alphabetical(a,b)));
select('loadout-class','mage');select('loadout-stage','Skeletron');
select('query','terrarian','input');
equipFromIndex('Terrarian');
assert.equal(get('equipment-view').hidden,false);
assert.equal(get('query').value,'terrarian');
assert.equal(get('loadout-class').value,'melee');
assert.equal(get('loadout-stage').value,classes.melee.weapons.find(item=>item.name==='Terrarian').stage);
assert.equal(get('loadout-weapon').value,'Terrarian');
assert.equal(get('dock-weapon').textContent,'Terrarian');

select('query','','input');chooseEquipment('Accessories');
assert.equal(get('equipment-stage-field').hidden,true);
assert.equal(get('dock-target-field').hidden,false);
select('phase','Hardmode');select('source','Terraria');
assert.deepEqual(rowNames().sort(),accessories.filter(item=>item.phase==='Hardmode'&&item.origin==='Terraria').map(item=>item.name).sort());
select('equipment-sort','bonus');
const meleeBonus=item=>(item.effects['damage.all']||0)+(item.effects['damage.melee']||0);
assert.deepEqual(rowNames(),accessories.filter(item=>item.phase==='Hardmode'&&item.origin==='Terraria')
 .sort((a,b)=>meleeBonus(b)-meleeBonus(a)||alphabetical(a.name,b.name)).map(item=>item.name));
select('loadout-stage','Skeletron');
equipFromIndex('Warrior Emblem');
assert.equal(get('loadout-stage').value,phases.Hardmode[0]);
assert.equal(slots()[0].value,'Warrior Emblem');
assert.equal(totalRow('damage.melee').children[1].textContent,'+15%');
equipFromIndex('Warrior Emblem');
assert.match(get('dock-status').textContent,/already in slot 1/);
assert.equal(get('dock-accessories').textContent,'1 of 5 accessories');
select('dock-target','0');
equipFromIndex('Destroyer Emblem');
assert.equal(slots()[0].value,'Destroyer Emblem');
assert.equal(get('dock-target').value,'');
get('accessory-relevant').checked=false;
get('accessory-relevant').dispatchEvent(new Event('change'));
select('phase','');select('source','');
select('equipment-sort','defense');
assert.deepEqual(rowNames(),[...accessories].sort((a,b)=>(b.effects.defense||0)-(a.effects.defense||0)||alphabetical(a.name,b.name)).map(item=>item.name));
for(const name of ['Aglet','Anklet of the Wind','Band of Starpower','Warrior Emblem']) equipFromIndex(name);
assert.equal(get('dock-accessories').textContent,'5 of 5 accessories');
equipFromIndex('Magic Quiver');
assert.match(get('dock-status').textContent,/All accessory slots are full/);
assert(!slots().some(node=>node.value==='Magic Quiver'));

click('dock-editor');assert.equal(get('loadout-view').hidden,false);
assert.equal(get('dock-return').hidden,false);
select('loadout-sort','name');
assert.deepEqual(options('loadout-weapon').map(o=>o.value),options('loadout-weapon').map(o=>o.value).sort(alphabetical));
assert.deepEqual(slotOptions(slots()[0]).slice(1),slotOptions(slots()[0]).slice(1).sort(alphabetical));
assert.equal(slots()[0].value,'Destroyer Emblem');
select('loadout-sort','progression');
click('dock-return');assert.equal(get('equipment-view').hidden,false);
assert.equal(get('include-accessories').checked,true);assert.equal(get('equipment-sort').value,'defense');
click('view-loadout');
select('loadout-stage','');
for(let i=0;i<slots().length;i++){
 const slot=slots()[i];
 slot.value='';
 slot.dispatchEvent(new Event('change'));
}
get('accessory-relevant').checked=true;
get('accessory-relevant').dispatchEvent(new Event('change'));
console.log('Equipment-to-loadout and sorting checks passed.');

// Every weapon in every class renders without missing numbers.
let rendered=0;
for(const playerClass of Object.keys(classes)){
 select('loadout-class',playerClass);
 for(const option of options('loadout-weapon')){
  select('loadout-weapon',option.value);
  const text=walk(get('loadout-result')).map(node=>node.textContent||'').join(' ')+walk(get('loadout-compare')).map(node=>typeof node==='string'?node:node.textContent||'').join(' ');
  assert(!/\b(?:undefined|NaN|null)\b/.test(text),'Loadout for '+option.value+' shows: '+(text.match(/.{0,60}\b(?:undefined|NaN|null)\b.{0,30}/)||[])[0]);
  rendered++;
 }
}
console.log('Loadout checks passed.',{weapons:Object.keys(loadout.weapons).length,armor:Object.keys(loadout.armor).length,modifiers:loadout.modifiers.length,rendered});
