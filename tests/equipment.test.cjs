const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const html=fs.readFileSync('dist/Class Atlas.html','utf8');
const encoded=html.match(/<script id="catalog"[^>]*>(.*?)<\/script>/s)[1];
const {classes,phases}=JSON.parse(encoded);
const {weapons,armor}=classes.mage;
class Element extends EventTarget {
  constructor(tag){super();this.tag=tag;this.value='';this.children=[];this.dataset={};this.isConnected=true}
  append(...items){this.children.push(...items)}
  add(item){this.append(item)}
  replaceChildren(...items){this.children=items;this.value=''}
  querySelectorAll(selector){return this.children.filter(e=>e.tag==='details'&&(selector==='details'||e.open))}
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
const weaponKinds={summoner:['Minion','Sentry','Whip','Special'],ranged:['Bow','Gun','Launcher','Flamethrower','Other'],rogue:['Bomb','Boomerang','Dagger','Javelin','Spiky Ball','Other Rogue']};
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
if(!rogue.weapons.find(i=>i.name==='Wulfrum Knife').sprite) assert.equal(tile.textContent,'?');
select('query','','input');get('fold-all').dispatchEvent(new Event('click'));assert(get('list').children.every(g=>!g.open));
select('category','Dagger');select('player-class','ranged');assert.equal(get('category').value,'Combined');
console.log('Rogue checks passed.',{weapons:rogue.weapons.length,armor:rogue.armor.length,estimatedMilestones:rogue.weapons.filter(i=>i.approximate).length});
