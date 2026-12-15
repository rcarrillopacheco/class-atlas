const assert = require('node:assert/strict');
const { openAtlas, walk, find, completes } = require('./support/atlas.cjs');
const { classes, phases, loadout, get, select, chooseEquipment } = openAtlas();
const stageOrder = Object.values(phases).flat();

// Loadout: bundled stats, modifier rules, the stat math and the view's controls.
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
const rollable=stats=>loadout.modifiers.filter(m=>loadout.prefixPools[stats.prefixPool].includes(m.id));
const modifier=(name,group)=>loadout.modifiers.find(m=>m.name===name&&(!group||m.group===group));
const sharedBreaker = [classes.melee, classes.ranged].map(group => group.weapons.find(w => w.name === 'Prismatic Breaker').gameId);
assert.deepEqual(sharedBreaker, ['CalamityMod/PrismaticBreaker', 'CalamityMod/PrismaticBreaker']);
assert.equal(classes.ranged.weapons.find(w => w.name === "Jack O' Lantern Launcher").gameId, 'JackOLanternLauncher');
assert.equal(loadout.weapons.Terrarian.modifiers,'terrarian');
assert(rollable(loadout.weapons.Terrarian).some(m=>m.id==='84')&&!rollable(loadout.weapons.Terrarian).some(m=>m.id==='81'));
assert.deepEqual(new Set(rollable(loadout.weapons['Wulfrum Knife']).map(m=>m.group)),new Set(['rogue']));
assert(rollable(loadout.weapons["Night's Edge"]).some(m=>m.id==='81'),'Swords roll melee modifiers');
// Loaded Calamity accepts modifiers even when one component has no effect.
assert(rollable(loadout.weapons['Wand of Sparking']).some(m=>m.id==='83'));
assert(!rollable(loadout.weapons['Coin Gun']).length);
assert(!rollable(loadout.weapons['Wulfrum Knife']).some(m=>m.id==='rogue-glorious'));
assert.equal(modifier('Serrated').speed, 0.9);
assert(rollable(loadout.weapons['Imp Staff']).some(m=>m.name==='Mythical'));
assert.equal(loadout.weapons['Ballista Cane'].mana,10);

const options=id=>get(id).children.flatMap(child=>child.tag==='optgroup'?child.children:[child]).filter(o=>!o.hidden);
const stat=label=>find(get('loadout-result'),node=>node.className==='stat').find(node=>node.children[0].textContent===label)?.children[1].children[0].textContent;
const tableRows=()=>walk(get('loadout-compare')).filter(node=>node.tag==='tr'&&node.dataset.modifier!==undefined);
select('player-class','mage');
get('view-loadout').dispatchEvent(new Event('click'));
assert.equal(get('loadout-view').hidden,false);assert.equal(get('equipment-view').hidden,true);assert.equal(get('crafting-view').hidden,true);
assert.equal(get('loadout-class').value,'');
assert.equal(get('loadout-weapon').value,'');
select('loadout-class','mage');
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
// Mythical Spectre Staff with the Spectre Mask set, worked by hand: damage 72 x 1.15 = 82.8 -> 83, then +25% magic = 103.
// Mana 15 x 0.9 is exactly 13.5 in single precision, which rounds to even (14), then 13% cheaper = 12.18 -> 12.
assert.deepEqual([staff.damage,staff.useTime,staff.mana,staff.crit],[72,24,15,4],'The worked example below assumes these base stats');
assert.equal(stat('Damage'),'103');
assert.equal(stat('Critical chance'),'26%');
assert.equal(stat('Use time'),'22 frames');
assert.equal(stat('Mana cost'),'12');
assert.equal(stat('Knockback'),'6.9');
const estimate=find(get('loadout-result'),node=>node.className==='estimate')[0];
assert.equal(estimate.children[1].textContent,String(Math.round(103*1.26*60/22)));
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
assert.equal(stat('Damage'),String(picked.damage?scaled(72,picked.damage):72),'Without armor only the modifier changes damage');

// A shared set stays equipped across classes and retains its headpiece.
select('loadout-armor','Hallowed armor');
const headBefore=get('loadout-head').value;
select('loadout-class','melee');
assert.equal(get('loadout-armor').value,'Hallowed armor');
assert.equal(get('loadout-head').value,headBefore);
select('loadout-armor', 'Ancient Hallowed armor');
assert.deepEqual(options('loadout-head').map(o=>o.text), ['Mask', 'Helmet', 'Headgear', 'Hood']);
assert.equal(loadout.armor['Ancient Hallowed armor'].variants[3].pieceId, 'AncientHallowedHood');
select('loadout-armor', 'Chlorophyte armor');
assert.deepEqual(options('loadout-head').map(o=>o.text), ['Mask', 'Helmet', 'Headgear']);
assert.equal(loadout.armor['Beetle armor'].variants.find(v=>v.name==='Shell').pieceId, 'BeetleShell');
select('loadout-armor', 'Hallowed armor');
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
assert(!options('loadout-modifier').some(o=>o.value==='rogue-glorious'));
select('loadout-modifier','rogue-serrated');
assert.equal(stat('Use time'), scaled(loadout.weapons['Wulfrum Knife'].useTime, 0.9) + ' frames');
select('loadout-modifier','');
const prefixExport = require('../data/game/registry.json').weaponPrefixes;
for (const row of loadout.modifiers) {
 const sample = prefixExport.find(prefix=>prefix.id===row.gameId);
 assert(sample.weight>0);
 const accepted = new Set(sample.eligible);
 for (const [key, group] of Object.entries(classes)) for (const weapon of group.weapons) {
  const stats = loadout.weapons[weapon.name];
  const expected = accepted.has(weapon.gameId) && (row.group==='rogue')===(stats.damageType==='rogue');
  assert.equal(loadout.prefixPools[stats.prefixPool].includes(row.id), expected, weapon.name+' '+row.id);
 }
}
// Accessories: bundled data, slot rules, and their bonuses in the totals.
const {accessories}=loadout;
assert(accessories.length>100,'Expected the combat accessory list');
assert.equal(new Set(accessories.map(item=>item.name)).size,accessories.length);
assert(accessories.every(item=>item.sprite.startsWith('data:image/')&&
  (item.source==='registry' ? (item.phase==='Music tracks' && item.requirement || phases[item.phase]?.includes(item.stage)) && item.gameId :
    Object.keys(phases).includes(item.phase)&&/^https:\/\//.test(item.url))));
const accessory=name=>accessories.find(item=>item.name===name);
assert.deepEqual(accessory('Warrior Emblem').effects,{'damage.melee':15});
assert.deepEqual(accessory('Destroyer Emblem').effects,{'damage.all':10,'crit.all':8});
assert.equal(accessory('Mechanical Glove').effects['speed.melee'],12,'"12% increased melee damage and speed" covers both');
assert.deepEqual(accessory('Magic Quiver').effects,{'damage.arrow':10,arrowSave:20});
assert.deepEqual(accessory('Angelic Alliance').effects, { minions: 2, 'damage.all': 8, 'damage.summon': 7 });
assert(accessory('Magic Quiver').notes.some(note=>/single ammo saving roll/.test(note)),'Shared conservation is explained');
assert(!Object.keys(accessory('Sun Stone').effects).length&&accessory('Sun Stone').notes.length,'Daytime-only bonuses are kept as text');
assert.equal(accessory('Band of Starpower').effects.manaMax,20,'Terraria 1.4.4.9 numbers, as Calamity uses');
assert.equal(accessory('Band of Starpower').source,'override');
assert(!accessory('Catalyst Band'),'Terraria 1.4.5 accessories are left out');
const slots=()=>walk(get('accessory-list')).filter(node=>node.tag==='select' && node.id.startsWith('accessory-slot-'));
const slotOptions=node=>node.children.flatMap(child=>child.tag==='optgroup'?child.children:[child]).map(option=>option.value);
const equip=(index,name)=>{const node=slots()[index];node.value=name;node.dispatchEvent(new Event('change'))};
const totalRow=key=>walk(get('loadout-bonuses')).find(node=>node.tag==='li'&&node.dataset.effect===key);
select('loadout-class','melee');select('loadout-stage','');select('loadout-weapon',"Night's Edge");select('loadout-modifier','');select('loadout-armor','');
assert.equal(slots().length,5);
const edge=loadout.weapons["Night's Edge"];
assert.equal(stat('Damage'),String(edge.damage));
equip(0, 'Affliction');
assert.equal(stat('Damage'), String(Math.floor(edge.damage * 1.1 + 1e-6)));
assert.match(totalRow('lifePer100').title, /^Affliction \+10$/);
equip(1, 'Chalice of the Blood God');
assert.equal(totalRow('lifePer100').children[1].textContent, '+35');
equip(2, 'The Pact');
assert.equal(totalRow('lifeMultiplier').children[1].textContent, '×2');
assert(!totalRow('lifeMax'));
equip(2, '');
equip(1, '');
equip(0, 'Ascendant Insignia');
assert.equal(totalRow('wingTime').children[1].textContent, '+4 s');
equip(0, 'Profaned Soul Artifact');
assert.equal(totalRow('minions').children[1].textContent, '+1');
for (const name of ['Sun Stone', 'Frost Flare', 'Radiant Ooze', 'Ambrosial Ampoule', 'Radiance', 'Abyssal Diving Suit']) {
  assert.deepEqual(accessory(name).effects, {}, name);
  assert(accessory(name).notes.length);
}
assert.deepEqual(accessory('Mana Polarizer').effects, { manaMax: 40 });
assert.equal(accessory('Dark Sun Ring').effects.lifeRegen, 0.5);
equip(0, '');
equip(0,'Warrior Emblem');
assert.equal(stat('Damage'),String(Math.floor(edge.damage*1.15+1e-6)));
assert(!slotOptions(slots()[1]).includes('Warrior Emblem'),'An equipped accessory is not offered again');
equip(1,'Destroyer Emblem');
assert.equal(stat('Damage'),String(Math.floor(edge.damage*1.25+1e-6)),'Damage bonuses from accessories add together');
assert.equal(stat('Critical chance'),(edge.crit??4)+8+'%');
assert.equal(totalRow('damage.melee').className,'applies');
assert.match(totalRow('crit.all').title,/Destroyer Emblem \+8%/);
const prefixSlot = index => walk(get('accessory-list')).find(node => node.id === 'accessory-prefix-' + index);
function setPrefix(index, value) {
 const input = prefixSlot(index);
 assert(slotOptions(input).includes(value));
 input.value = value;
 input.dispatchEvent(new Event('change'));
}
assert.equal(prefixSlot(1).children.length, 24);
setPrefix(1, 'Menacing');
setPrefix(2, 'Menacing');
assert.equal(stat('Damage'), String(Math.floor(edge.damage * 1.33 + 1e-6)));
assert.match(totalRow('damage.all').title, /Menacing · Warrior Emblem/);
setPrefix(1, 'Warding');
setPrefix(2, 'Armored');
assert.equal(totalRow('defense').children[1].textContent, '6');
assert.equal(totalRow('damageReduction').children[1].textContent, '+1.48%');
equip(2, 'Worm Scarf');
assert.equal(totalRow('damageReduction').children[1].textContent, '+15.61%');
assert.match(totalRow('damageReduction').title, /Worm Scarf \+17%/);
equip(2, '');
select('accessory-slots','6');
assert.equal(prefixSlot(1).value, 'Warding');
equip(0, 'Mechanical Glove');
assert.equal(prefixSlot(1).value, '');
equip(0, 'Warrior Emblem');
assert.equal(prefixSlot(1).value, '');
equip(1, '');
assert(!prefixSlot(2) && !totalRow('damageReduction'));
equip(1, 'Destroyer Emblem');
select('accessory-slots','5');
assert.equal(prefixSlot(2).value, '');
assert.deepEqual(walk(get('accessory-list')).filter(node=>node.className==='slot filled').map(node=>node.dataset.slot),['1','2']);
assert.deepEqual(accessory('Arcane Flower').effects, { manaCost: 8, 'damage.magic': 5, aggro: -400 });
assert.deepEqual(accessory('Sniper Scope').effects, { 'crit.ranged': 12 });
assert.deepEqual(accessory('Recon Scope').effects, { 'damage.ranged': 15, 'crit.ranged': 5, aggro: -400 });
equip(2, 'Feral Claws');
assert.match(totalRow('speed.melee').title, /10%/);
equip(3, 'Fire Gauntlet');
assert.match(totalRow('speed.melee').title, /^Fire Gauntlet .*14%$/);
assert.match(totalRow('damage.melee').title, /Fire Gauntlet .*14%/);
setPrefix(3, 'Warding');
assert(totalRow('defense'));
equip(3, '');
assert.match(totalRow('speed.melee').title, /Feral Claws/);
equip(2, 'Celestial Shell');
assert(!totalRow('speed.melee'));
equip(3, 'Celestial Stone');
assert.equal(totalRow('defense').children[1].textContent, '4');
assert.match(totalRow('speed.melee').title, /Celestial Shell .*10%/);
equip(2, '');
assert(!totalRow('speed.melee'));
equip(3, '');
// True melee glove damage is shared even when the gloves have different speed tiers.
equip(0, '');
equip(1, '');
equip(0, 'Flesh Knuckles');
equip(1, "Berserker's Glove");
equip(2, 'Hero Shield');
assert.match(totalRow('lifeMax').title, /^Flesh Knuckles .*25$/);
equip(0, '');
assert.match(totalRow('lifeMax').title, /^Berserker's Glove .*25$/);
equip(1, '');
assert.match(totalRow('lifeMax').title, /^Hero Shield .*25$/);
equip(2, '');
select('loadout-weapon', 'Volcano');
equip(0, 'Titan Glove');
assert.equal(stat('Damage'), '44');
equip(1, 'Fire Gauntlet');
assert.equal(stat('Damage'), '49');
equip(2, 'Elemental Gauntlet');
assert.equal(stat('Damage'), '59');
assert.match(totalRow('damage.trueMelee').title, /^Elemental Gauntlet .*20%$/);
assert.match(totalRow('speed.melee').title, /^Elemental Gauntlet .*15%$/);
select('loadout-weapon', 'Arkhalis');
assert.equal(stat('Damage'), '37');
assert.equal(stat('Use time'), loadout.weapons.Arkhalis.useTime + ' frames');
assert.equal(totalRow('damage.trueMelee').className, 'applies');
assert.notEqual(totalRow('speed.melee').className, 'applies');
select('loadout-weapon', 'Enchanted Boomerang');
assert.equal(stat('Damage'), '27');
assert.notEqual(totalRow('damage.trueMelee').className, 'applies');
assert.equal(stat('Use time'), loadout.weapons['Enchanted Boomerang'].useTime + ' frames');
equip(2, '');
equip(1, 'Destroyer Emblem');
equip(0, 'Warrior Emblem');
select('loadout-weapon', "Night's Edge");
// The class filter hides other classes' accessories unless it is turned off.
const relevant=get('accessory-relevant');
select('loadout-class','mage');
select('loadout-weapon','Spectre Staff');
assert.deepEqual(slots().slice(0,2).map(node=>node.value),['Warrior Emblem','Destroyer Emblem'],'Equipped accessories stay across classes');
assert(slotOptions(slots()[2]).includes('Sorcerer Emblem')&&!slotOptions(slots()[2]).includes('Ranger Emblem'));
relevant.checked=false;relevant.dispatchEvent(new Event('change'));
assert(slotOptions(slots()[2]).includes('Ranger Emblem'));
// A conflicting item may replace its counterpart but cannot occupy another slot.
for (const [first, second] of [['Feather Crown','Moonstone Crown'], ['Profaned Soul Artifact','Profaned Soul Crystal']]) {
 equip(2,first);
 assert(!slotOptions(slots()[3]).includes(second));
 assert(slotOptions(slots()[2]).includes(second));
 equip(3,second);
 assert.equal(slots()[3].value,'');
 equip(2,second);
 assert(!slotOptions(slots()[3]).includes(first));
 equip(2,'');
}
// Wings: one pair at a time.
const wings=accessories.filter(item=>item.wings);
if(wings.length>1){
 equip(2,wings[0].name);
 assert(!slotOptions(slots()[3]).some(name=>accessory(name)?.wings),'Only one pair of wings');
 equip(2,'');
}
relevant.checked=true;relevant.dispatchEvent(new Event('change'));
// Earlier milestones retain equipped items, but narrow replacement choices.
const kept=slots().map(s=>s.value);
select('loadout-stage','Skeletron');
assert.deepEqual(slots().map(s=>s.value),kept);
kept.forEach((name,i)=>{if(name)equip(i,'')});
assert(slots().every(node=>slotOptions(node).slice(1).every(name=>accessory(name).phase==='Pre-Hardmode')));
select('loadout-stage','');
// More slots, then fewer: accessories in removed slots come off.
select('accessory-slots','7');assert.equal(slots().length,7);
equip(6,'Sorcerer Emblem');
setPrefix(7, 'Warding');
assert(totalRow('damage.magic'));
select('accessory-slots','5');assert.equal(slots().length,5);
assert(!totalRow('damage.magic'),'The seventh slot is gone with its emblem');
assert(find(get('loadout-bonuses'),node=>node.className==='loadout-empty').length);
select('world-mode', 'My World');
const toggleUpgrade = label => {
 const box = find(get('world-checks'), node => node.value === label)[0];
 box.checked = !box.checked;
 box.dispatchEvent(new Event('change'));
};
assert(get('manual-slots').hidden);
toggleUpgrade('Demon Heart slot (also Onion used in Master)');
assert.equal(slots().length, 5);
select('world-difficulty', 'Expert');
assert.equal(slots().length, 6);
toggleUpgrade('Celestial Onion used outside Master');
assert.equal(slots().length, 7);
assert.equal(prefixSlot(7).value, 'Warding');
assert(totalRow('damage.magic'));
select('world-difficulty', 'Master');
assert.equal(slots().length, 7);
toggleUpgrade('Demon Heart slot (also Onion used in Master)');
assert.equal(slots().length, 6);
assert(!totalRow('damage.magic'));
get('inactive-accessories').children[0].dispatchEvent(new Event('click'));
select('world-mode', 'Guide');
select('accessory-slots', '7');
assert(!prefixSlot(7));
assert(!totalRow('damage.magic'));
select('accessory-slots', '5');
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
assert.deepEqual(rowNames().sort(),[...meleeSwords,...accessories.filter(item=>!item.wings)].map(item=>item.name).sort());
select('stage','Skeletron');select('stage-to','Skeletron');
assert.deepEqual(rowNames().sort(),[...meleeSwords.filter(item=>item.stage==='Skeletron'),
 ...accessories.filter(item=>!item.wings && (item.stage ? item.stage==='Skeletron' : item.phase==='Pre-Hardmode'))].map(item=>item.name).sort());
select('stage','');select('stage-to','');
select('equipment-sort','speed');
const sortedSwords=[...meleeSwords].sort((a,b)=>loadout.weapons[a.name].useTime-loadout.weapons[b.name].useTime||a.name.localeCompare(b.name,'en'));
assert.deepEqual(rowNames().slice(0,meleeSwords.length),sortedSwords.map(item=>item.name));
assert.equal(rowNames().length,meleeSwords.length+accessories.filter(item=>!item.wings).length);
checkEquipment('weapons',false);
assert.equal(get('stage-range').hidden,false);
assert.equal(get('weapon-kind-field').hidden,true);
assert.deepEqual(rowNames().sort(),accessories.filter(item=>!item.wings).map(item=>item.name).sort());
checkEquipment('wings',true);
assert.deepEqual(rowNames().sort(),accessories.map(item=>item.name).sort());
checkEquipment('wings',false);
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
assert.equal(get('stage-range').hidden,false);
assert.equal(get('dock-target-field').hidden,false);
equipFromIndex('Feather Crown');
equipFromIndex('Moonstone Crown');
assert.match(get('dock-status').textContent,/cannot be equipped with Feather Crown/);
select('dock-target','0');
equipFromIndex('Moonstone Crown');
assert.equal(slots()[0].value,'Moonstone Crown');
equip(0,'');
select('phase','Hardmode');select('source','Terraria');
assert.deepEqual(rowNames().sort(),accessories.filter(item=>!item.wings&&item.phase==='Hardmode'&&item.origin==='Terraria').map(item=>item.name).sort());
select('equipment-sort','bonus');
const meleeBonus=item=>(item.effects['damage.all']||0)+(item.effects['damage.melee']||0);
assert.deepEqual(rowNames(),accessories.filter(item=>!item.wings&&item.phase==='Hardmode'&&item.origin==='Terraria')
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
assert.equal(get('loadout-stage').value,'Golem');
assert.equal(slots()[0].value,'Destroyer Emblem');
assert.equal(get('dock-target').value,'');
get('accessory-relevant').checked=false;
get('accessory-relevant').dispatchEvent(new Event('change'));
select('phase','');select('source','');
select('equipment-sort','defense');
assert.deepEqual(rowNames(),accessories.filter(item=>!item.wings).sort((a,b)=>(b.effects.defense||0)-(a.effects.defense||0)||alphabetical(a.name,b.name)).map(item=>item.name));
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
chooseEquipment('Armor');
select('query','Hallowed armor','input');
const previousWeapon=get('loadout-weapon').value;
const previousModifier=get('loadout-modifier').value;
equipFromIndex('Hallowed armor');
assert.equal(get('loadout-stage').value,'Golem','Earlier armor preserves the Destroyer Emblem milestone');
assert.equal(get('loadout-armor').value,'Hallowed armor');
assert.equal(get('dock-armor').textContent,'Hallowed armor');
assert.equal(options('loadout-head')[Number(get('loadout-head').value)].text,'Mask');
assert.equal(get('loadout-weapon').value,previousWeapon);
assert.equal(get('loadout-modifier').value,previousModifier);
assert.equal(slots()[0].value,'Destroyer Emblem');
assert.match(get('dock-status').textContent,/Equipped Hallowed armor/);
assert.equal(get('equipment-view').hidden,false);
assert.equal(get('query').value,'Hallowed armor');
select('loadout-head','1');
equipFromIndex('Hallowed armor');
assert.equal(get('loadout-head').value,'1');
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

// Controls: rows of buttons for short choices, and a searchable chooser for long lists.
const buttonsIn=id=>get(id).children;
const pressed=id=>buttonsIn(id).filter(button=>button.getAttribute('aria-pressed')==='true').map(button=>button.dataset.value);
const press=(id,value)=>buttonsIn(id).find(button=>button.dataset.value===value).dispatchEvent(new Event('click'));
click('view-loadout');
press('loadout-class-buttons','melee');
assert.equal(get('loadout-class').value,'melee');
assert.deepEqual(pressed('loadout-class-buttons'),['melee']);
assert.deepEqual(buttonsIn('loadout-phase-buttons').map(button=>button.textContent),['All phases',...Object.keys(phases)]);
assert.deepEqual(pressed('loadout-phase-buttons'),['']);
// A phase lists that phase's weapons and armor up to the milestone. Accessories carry over from earlier phases.
press('loadout-phase-buttons','Hardmode');
assert.deepEqual(options('loadout-stage').map(o=>o.value),['',...phases.Hardmode]);
assert.equal(options('loadout-stage')[0].text,'End of Hardmode');
const stageOf=name=>classes.melee.weapons.find(item=>item.name===name).stage;
assert(options('loadout-weapon').length&&options('loadout-weapon').every(o=>phases.Hardmode.includes(stageOf(o.value))));
assert(options('loadout-armor').slice(1).every(o=>phases.Hardmode.includes(classes.melee.armor.find(item=>item.name===o.value).stage)));
assert.match(get('loadout-summary').textContent,/ in Hardmode$/);
select('loadout-stage','Plantera');
assert(options('loadout-weapon').every(o=>phases.Hardmode.includes(stageOf(o.value))&&reachedBy('Plantera').has(stageOf(o.value))));
assert(slotOptions(slots()[0]).slice(1).some(name=>accessory(name).phase==='Pre-Hardmode'));
assert(slotOptions(slots()[0]).slice(1).every(name=>accessory(name).phase!=='Post-Moon Lord'));
press('loadout-phase-buttons','Post-Moon Lord');
assert.equal(get('loadout-stage').value,'','A milestone outside the new phase is cleared');
press('loadout-phase-buttons','Hardmode');select('loadout-stage','Plantera');

// The chooser lists the hidden select's options with their milestone groups, icons and estimates.
const picker=get('loadout-picker'),search=get('picker-search');
const pickerRows=()=>find(get('picker-list'),node=>node.className.startsWith('picker-option'));
const rowText=(row,className)=>find(row,node=>node.className===className)[0]?.textContent;
const searchFor=text=>{search.value=text;search.dispatchEvent(new Event('input'))};
const estimateNumber=()=>find(get('loadout-result'),node=>node.className==='estimate')[0].children[1].textContent;
select('loadout-modifier','');select('loadout-armor','');
// Start from a weapon with a per-second estimate.
select('loadout-weapon',options('loadout-weapon').find(o=>loadout.weapons[o.value].classification==='reviewed').value);
click('loadout-weapon-button');
assert(!picker.hidden);
assert.equal(get('picker-title').textContent,'Choose a weapon');
assert.equal(get('picker-sort-field').hidden,false);
assert.deepEqual(pickerRows().map(row=>row.dataset.value),options('loadout-weapon').map(o=>o.value));
assert.deepEqual(find(get('picker-list'),node=>node.className==='picker-group').map(group=>group.children[0].textContent),
 get('loadout-weapon').children.filter(o=>!o.hidden).map(group=>group.label));
const current=pickerRows().find(row=>row.className==='picker-option selected');
assert.equal(current.dataset.value,get('loadout-weapon').value);
const targetLabel=loadout.weapons[current.dataset.value].simulation?' · '+get('target-size').value+' px target':'';
assert.equal(rowText(current,'picker-score'),estimateNumber()+' DPS'+targetLabel,'Without a modifier the row shows the same estimate as the result');
assert.match(get('picker-count').textContent,new RegExp('^'+options('loadout-weapon').length+' weapons\\. '));
// Sorting re-lists the open chooser.
select('loadout-sort','name');
assert.deepEqual(pickerRows().map(row=>row.dataset.value),options('loadout-weapon').map(o=>o.value).sort(alphabetical));
select('loadout-sort','progression');
searchFor('zzzz');
assert.equal(pickerRows().length,0);
assert(find(get('picker-list'),node=>node.className==='picker-empty').length);
const target=options('loadout-weapon').find(o=>o.value!==get('loadout-weapon').value && loadout.weapons[o.value].classification!=='perHit').value;
const plain=text=>text.normalize('NFKD').replace(/[‘’']/g,'').toLowerCase();
searchFor(target.toUpperCase());
assert(pickerRows().some(row=>row.dataset.value===target)&&pickerRows().every(row=>plain(rowText(row,'picker-name')+' '+rowText(row,'picker-meta')).includes(plain(target))));
assert.match(get('picker-count').textContent,/^\d+ of \d+ weapons/);
pickerRows().find(row=>row.dataset.value===target).dispatchEvent(new Event('click'));
assert.equal(search.value,target.toUpperCase());
assert.equal(get('loadout-weapon').value,target);
assert.equal(rowText(get('loadout-weapon-button'),'picker-name'),target);
// Modifiers have no sort, and the blank option stays first.
click('loadout-modifier-button');
assert.equal(get('picker-sort-field').hidden,true);
assert.deepEqual(pickerRows().map(row=>row.dataset.value),options('loadout-modifier').map(o=>o.value));
const strongest=pickerRows().slice(1).sort((a,b)=>parseInt(rowText(b,'picker-score'))-parseInt(rowText(a,'picker-score')))[0];
strongest.dispatchEvent(new Event('click'));
assert.equal(get('loadout-modifier').value,strongest.dataset.value);
assert.equal(parseInt(rowText(strongest,'picker-score')),Number(estimateNumber()));
assert.equal(rowText(get('loadout-modifier-button'),'picker-name'),loadout.modifiers.find(m=>m.id===strongest.dataset.value).name);
// Armor: choosing a multi-class set shows its headpiece buttons.
click('loadout-armor-button');
assert.deepEqual(pickerRows().map(row=>row.dataset.value),options('loadout-armor').map(o=>o.value));
const multi=pickerRows().find(row=>loadout.armor[row.dataset.value]?.variants.length>1);
multi.dispatchEvent(new Event('click'));
assert.equal(get('loadout-armor').value,multi.dataset.value);
assert.equal(get('loadout-head-field').hidden,false);
assert.deepEqual(buttonsIn('loadout-head-buttons').map(button=>button.textContent),options('loadout-head').map(o=>o.text));
press('loadout-head-buttons','1');
assert.equal(get('loadout-head').value,'1');
assert.deepEqual(pressed('loadout-head-buttons'),['1']);
select('loadout-armor','');select('loadout-modifier','');
// Accessory slots open the same chooser, and a filled slot has a remove button.
const slotButtons=()=>find(get('accessory-list'),node=>node.className==='slot-button');
slotButtons()[1].dispatchEvent(new Event('click'));
assert.equal(get('picker-title').textContent,'Add to slot 2');
assert.deepEqual(pickerRows().map(row=>row.dataset.value),slotOptions(slots()[1]).filter(n=>!accessory(n)?.wings));
const firstAccessory=pickerRows()[1];
firstAccessory.dispatchEvent(new Event('click'));
assert.equal(slots()[1].value,firstAccessory.dataset.value);
assert.equal(rowText(slotButtons()[1],'slot-name'),firstAccessory.dataset.value);
find(get('accessory-list'),node=>node.className==='slot-remove')[0].dispatchEvent(new Event('click'));
assert.equal(slots()[1].value,'');
press('accessory-slot-buttons','6');
assert.equal(slots().length,6);
press('accessory-slot-buttons','5');

// Suggestions rank accessories by how much each raises the estimate, and Add puts one in the first empty slot.
const suggestions=()=>find(get('accessory-suggestions'),node=>node.className==='suggestion');
const gainOf=entry=>parseFloat(find(entry,node=>node.className==='change up')[0].textContent.replace('+',''));
press('loadout-phase-buttons','');select('loadout-stage','');
select('loadout-weapon',"Night's Edge");
assert.equal(get('accessory-suggestions').hidden,false);
assert(suggestions().length>0&&suggestions().length<=4);
assert.deepEqual(suggestions().map(gainOf),suggestions().map(gainOf).sort((a,b)=>b-a));
assert(suggestions().every(entry=>gainOf(entry)>0&&Object.keys(accessory(entry.dataset.accessory).effects).length));
const best=suggestions()[0],before=Number(estimateNumber());
find(best,node=>node.className==='suggestion-add')[0].dispatchEvent(new Event('click'));
assert.equal(slots()[0].value,best.dataset.accessory);
// The shown estimates are whole numbers, so allow for their rounding.
assert(Math.abs((Number(estimateNumber())/before-1)*100-gainOf(best))<100/before+0.1,'The listed gain matches the new estimate');
assert(!suggestions().some(entry=>entry.dataset.accessory===best.dataset.accessory),'An equipped accessory is not suggested again');
while(slots().some(node=>node.value==='')&&suggestions().length) find(suggestions()[0],node=>node.className==='suggestion-add')[0].dispatchEvent(new Event('click'));
if(slots().every(node=>node.value)) assert(suggestions().every(entry=>find(entry,node=>node.className==='suggestion-add')[0].disabled),'Add is unavailable when every slot is full');
for(const node of slots()){node.value='';node.dispatchEvent(new Event('change'))}
select('loadout-weapon','Flying Knife');
const perHitBase=Number(stat('Damage'));
const perHitSuggestions=suggestions();
assert(perHitSuggestions.length);
assert.deepEqual(perHitSuggestions.map(gainOf),perHitSuggestions.map(gainOf).sort((a,b)=>b-a));
for(const entry of perHitSuggestions){
 const item=accessory(entry.dataset.accessory);
 assert(item.effects['damage.all'] || item.effects['damage.melee'],item.name);
}
const first=perHitSuggestions[0];
find(first,node=>node.className==='suggestion-add')[0].dispatchEvent(new Event('click'));
assert.equal(gainOf(first),Math.round((Number(stat('Damage'))/perHitBase-1)*1000)/10);
slots()[0].value=''; slots()[0].dispatchEvent(new Event('change'));
select('loadout-weapon',"Night's Edge");
select('loadout-stage','Skeletron');
assert(suggestions().every(entry=>accessory(entry.dataset.accessory).phase==='Pre-Hardmode'));
select('loadout-stage','');

// Equipping from the index widens the loadout's range so nothing equipped drops out.
press('loadout-phase-buttons','Hardmode');
const earlier=classes.melee.weapons.find(item=>loadout.weapons[item.name]&&phases['Pre-Hardmode'].includes(item.stage));
click('view-equipment');select('player-class','melee');chooseEquipment('Weapons');select('query',earlier.name,'input');
equipFromIndex(earlier.name);
assert.equal(get('loadout-phase').value,'');
assert.equal(get('loadout-stage').value,phases.Hardmode.at(-1),'The phase’s end stays the cap');
assert.equal(get('loadout-weapon').value,earlier.name);
assert.match(get('dock-status').textContent,/now shows every phase/);
click('view-loadout');press('loadout-phase-buttons','Pre-Hardmode');select('loadout-stage','Skeletron');
const later=classes.melee.weapons.find(item=>loadout.weapons[item.name]&&phases.Hardmode.includes(item.stage));
click('view-equipment');select('query',later.name,'input');
equipFromIndex(later.name);
assert.equal(get('loadout-phase').value,'');
assert.equal(get('loadout-stage').value,later.stage);
assert(get('dock-status').textContent.endsWith('milestone moved to '+later.stage+', with every phase shown.'));
select('query','','input');
click('view-loadout');select('loadout-stage','');
console.log('Loadout control checks passed.');

// Every weapon in every class renders without missing numbers.
select('loadout-class','ranged');
for (const [name, frames, rate] of [['Animosity',31,'1.46'], ["Havoc's Breath",5,'7.64'],
 ['Marksman Bow',5,'7.2'], ['Blossom Flux',4,'15'], ['Elf Melter',6,'10'], ['Wildfire Bloom',8,'6.67']]) {
 select('loadout-weapon', name);
 select('loadout-modifier', '');
 assert.equal(stat('Use time'), frames + ' frames');
 assert(walk(get('loadout-result')).some(node => node.textContent === rate + ' uses per second'), 'Sustained rate for ' + name);
}
// Projectiles per use: extra shots raise the estimate, partial shots count by how often they fire, and a shared hit cooldown caps it.
const estimateBox=()=>find(get('loadout-result'),node=>node.className==='estimate')[0];
const estimateLines=()=>walk(estimateBox()).filter(node=>node.tag==='p').map(node=>node.textContent);
const reviewLine=()=>walk(get('loadout-result')).find(node=>node.className==='recipe-source');
const expected=hitsPerUse=>Math.round(Number(stat('Damage'))*(1+parseFloat(stat('Critical chance'))/100)*60/parseInt(stat('Use time'))*hitsPerUse);
const hitRate=hitsPerUse=>String(Math.round(60/parseInt(stat('Use time'))*hitsPerUse*100)/100);
select('loadout-modifier','');
select('loadout-weapon','Tactical Shotgun');
assert.equal(estimateBox().children[1].textContent,String(expected(6)));
assert(estimateLines().includes('Each use fires 6 bullets ('+hitRate(6)+' hits per second).'),estimateLines().join(' | '));
assert(reviewLine().children.some(child=>typeof child==='string'&&child.includes('projectiles per use checked')));
select('loadout-weapon','Chlorophyte Shotbow');
assert.equal(estimateBox().children[1].textContent,String(expected(7/3)));
assert(estimateLines().includes('Each use fires 2 arrows and a third arrow one time in three, at random ('+hitRate(7/3)+' hits per second).'));
select('loadout-weapon','Eternal Blizzard');
// One arrow at full damage plus an icicle arrow at 70%.
assert.equal(estimateBox().children[1].textContent,String(expected(1.7)));
assert(estimateLines().some(line=>line.startsWith('Not counted: after its first hit, the icicle arrow')));
select('loadout-weapon',"Havoc's Breath");
// 7.64 uses per second x 4 flames is about 30 hits, but the flames share a 5-frame cooldown on each enemy: 60 / 5 = 12 hits per second.
const capped=Math.round(Number(stat('Damage'))*(1+parseFloat(stat('Critical chance'))/100)*12);
assert.equal(estimateBox().children[1].textContent,String(capped));
assert(estimateLines().includes('Each use fires 4 flames (12 hits per second).'));
assert(estimateLines().includes('One enemy can take at most 12 hits per second from it, so the estimate stops there.'));
select('loadout-class','mage');
select('loadout-weapon','Spectre Staff');
assert(estimateLines().includes('Each use fires 1 homing spirit.'));
assert(estimateLines().includes('Not counted: repeat hits as the spirit homes back in.'));
select('loadout-class','ranged');
for (const name of ['Piranha Gun', 'Arc Nova Diffuser']) {
 select('loadout-weapon',name);
 assert(walk(get('loadout-result')).some(node=>node.textContent===loadout.weapons[name].channelTiming));
 assert(!walk(get('loadout-result')).some(node=>node.textContent==='Estimated damage per second'));
 assert(get('compare-note').textContent.includes('sorted by damage per hit.'));
}

let rendered=0;
for(const playerClass of Object.keys(classes)){
 select('loadout-class',playerClass);
 for(const option of options('loadout-weapon')){
  select('loadout-weapon',option.value);
  const stats = loadout.weapons[option.value];
  const hasDps = walk(get('loadout-result')).some(node=>node.textContent==='Estimated damage per second');
  assert.equal(hasDps, stats.classification !== 'perHit', option.value);
  if (stats.classification === 'perHit' && loadout.prefixPools[stats.prefixPool].length) {
    assert(get('compare-note').textContent.includes('sorted by damage per hit.'), option.value);
    click('loadout-modifier-button');
    assert.equal(rowText(pickerRows()[0],'picker-score').split(' (')[0],stat('Damage')+' damage per hit',option.value);
    pickerRows()[0].dispatchEvent(new Event('click'));
  }
  const text=walk(get('loadout-result')).map(node=>node.textContent||'').join(' ')+walk(get('loadout-compare')).map(node=>typeof node==='string'?node:node.textContent||'').join(' ');
  assert(!/\b(?:undefined|NaN|null)\b/.test(text),'Loadout for '+option.value+' shows: '+(text.match(/.{0,60}\b(?:undefined|NaN|null)\b.{0,30}/)||[])[0]);
  rendered++;
 }
}
assert.equal(rendered,1166);
console.log('Loadout checks passed.',{weapons:Object.keys(loadout.weapons).length,armor:Object.keys(loadout.armor).length,modifiers:loadout.modifiers.length,rendered});
