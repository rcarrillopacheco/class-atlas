const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, find } = require('./support/atlas.cjs');

function world() {
  const atlas = openAtlas();
  const { get, select } = atlas;
  select('world-mode', 'My World');
  const check = name => {
    const box = find(get('world-checks'), el => el.value === name)[0];
    assert(box, name);
    box.checked = !box.checked;
    box.dispatchEvent(new Event('change'));
  };
  const inspect = id => {
    select('recipe-search', atlas.crafting.index.labels[id], 'input');
    const hit = find(get('recipe-results'), el => el.dataset.key === id)[0];
    assert(hit, id);
    hit.dispatchEvent(new Event('click'));
    return get('recipe-detail').children.some(node => node.textContent?.includes('Modeled route found'));
  };
  return { ...atlas, check, inspect };
}

test('Rogue jungle crafting is open before Desert Scourge and Prism-Back drops wait for the boss', () => {
  const { check, inspect, select } = world();
  const gated = ['PrismShard', 'SeafoamBomb', 'FishboneBoomerang', 'ScourgeoftheDesert'];
  assert(inspect('CalamityMod/SporeKnife'));
  for (const name of gated) assert(!inspect('CalamityMod/' + name), name);
  check('Desert Scourge');
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    select('world-difficulty', difficulty);
    for (const name of gated) assert(inspect('CalamityMod/' + name), name);
  }
});

test('early Rogue drops distinguish fishing conditions, chest access and boss requirements', () => {
  const { inspect, check } = world();
  const possible = name => inspect('CalamityMod/' + name);
  assert(possible('AntlionSkewer'));
  assert(!possible('BouncingEyeball'));
  check('Fishing in water during a Blood Moon');
  assert(possible('BouncingEyeball'));
  assert(!possible('Kylie'));
  check('Wooden Chest loot');
  assert(possible('Kylie'));
  check('Wooden Chest loot');
  check('Fishing for crates in water');
  assert(inspect('WoodenCrate') && !inspect('WoodenCrateHard') && possible('Kylie'));
  check('Wall of Flesh');
  assert(!inspect('WoodenCrate') && inspect('WoodenCrateHard') && possible('Kylie'));
  assert(!possible('Mycoroot') && !possible('InfestedClawmerang'));
  check('Crabulon');
  assert(possible('Mycoroot') && possible('InfestedClawmerang'));
  check('Skeletron');
  assert(!possible('EnchantedAxe'));
  check('Desert Scourge');
  assert(possible('EnchantedAxe'));
});

test('Hardmode Rogue drops follow the selected underground evil', () => {
  const { inspect, check, select } = world();
  const dagger = () => inspect('CalamityMod/CursedDagger');
  const spear = () => inspect('CalamityMod/IchorSpear');
  assert(!dagger() && !spear());
  check('Wall of Flesh');
  assert(dagger() && spear());
  select('world-evil', 'Corruption');
  assert(dagger() && !spear());
  select('world-evil', 'Crimson');
  assert(!dagger() && spear());
});

test('Equipment dock follows character slots before opening Loadout', () => {
  const { get, select, check } = world();
  select('world-difficulty', 'Master');
  assert.equal(get('dock-target').children.length, 7);
  check('Demon Heart slot (also Onion used in Master)');
  assert.equal(get('dock-target').children.length, 8);
  select('dock-target', '6');
  select('world-difficulty', 'Classic');
  assert.equal(get('dock-target').value, '');
  assert.equal(get('dock-target').children.length, 6);
});

test('My World evaluates distinct mechanical wins and altar progression independently', () => {
  const { select, check, inspect } = world();
  check('Wall of Flesh');
  assert(inspect('CobaltOre'));
  assert(!inspect('MythrilOre'));
  check('Skeletron Prime');
  assert(inspect('MythrilOre'));
  assert(!inspect('TitaniumOre'));
  check('The Twins');
  assert(inspect('TitaniumOre'));
  select('world-ore', 'Vanilla altars');
  assert(!inspect('TitaniumOre'));
  check('Third altar');
  assert(inspect('TitaniumOre'));
  check('Wall of Flesh');
  assert(!inspect('TitaniumOre'));
});

test('world evil, difficulty, boss bags and reset', () => {
  const { select, check, inspect, get } = world();
  select('world-evil', 'Crimson');
  assert(inspect('CrimtaneOre'));
  assert(!inspect('DemoniteOre'));
  check('Burrower encountered in the Cavern layer');
  assert(inspect('DemoniteOre'));
  check('Burrower encountered in the Cavern layer');
  assert(!inspect('DemoniteOre'));
  check('Old Duke');
  assert(!inspect('CalamityMod/OldDukeBag'));
  select('world-difficulty', 'Expert');
  select('world-calamity', 'Death');
  assert(inspect('CalamityMod/OldDukeBag'));
  select('world-difficulty', 'Classic');
  assert.equal(get('world-calamity').value, 'Standard');
  assert(get('world-calamity').disabled);
  get('world-reset').dispatchEvent(new Event('click'));
  assert.equal(get('world-mode').value, 'Guide');
});

test('world changes retain a chosen weapon for comparison and filter other views', () => {
  const { get, check, select, names, chooseEquipment } = world();
  select('player-class', 'rogue');
  chooseEquipment('Weapons');
  assert(!names().includes('Toxicant Twister'));
  check('Old Duke');
  assert(names().includes('Toxicant Twister'));
  const row = find(get('list'), node => node.className === 'row' && node.children[0].children[1].textContent === 'Toxicant Twister')[0];
  find(row, node => node.className === 'equip-button')[0].dispatchEvent(new Event('click'));
  check('Old Duke');
  assert(!names().includes('Toxicant Twister'));
  assert.equal(get('loadout-weapon').value, 'Toxicant Twister');
  assert.match(get('world-loadout').textContent, /Outside progress/);
  select('world-mode', 'Guide');
  assert(names().includes('Toxicant Twister'));
  assert(get('world-loadout').hidden);
});

test('modeled armor accepts alternate headpieces and discoveries update the open recipe', () => {
  const { get, chooseEquipment, select, check, inspect } = world();
  select('player-class', 'melee');
  chooseEquipment('Armor');
  const row = find(get('list'), el => el.className === 'row' && el.children[0].children[1].textContent === 'Gold armor')[0];
  assert(find(row, el => el.textContent?.includes('Modeled set')).length);
  inspect('CalamityMod/AerialTracker');
  const missing = () => get('recipe-detail').children.some(node => node.children.some(child => child.textContent?.includes('Still needed')));
  assert(missing());
  check('View an unencrypted schematic from the lab near the Sunken Sea');
  assert(!missing());
});

test('fishing access and Angler milestones are independent of boss and world evil settings', () => {
  const { check, inspect, select } = world();
  check('Fishing in the Sunken Sea');
  assert(!inspect('CalamityMod/SparklingEmpress'));
  check('Desert Scourge');
  assert(inspect('CalamityMod/SparklingEmpress'));
  check('Fishing in the Sunken Sea');
  assert(!inspect('CalamityMod/SparklingEmpress'));
  select('world-evil', 'Crimson');
  check('Fishing in the Corruption');
  assert(inspect('PurpleClubberfish'));
  assert(!inspect('Toxikarp'));
  check('Wall of Flesh');
  assert(inspect('Toxikarp'));
  assert(!inspect('AnglerHat'));
  check('15 Angler quests completed');
  assert(inspect('AnglerHat'));
  assert(inspect('AnglerVest'));
  assert(!inspect('AnglerPants'));
  check('20 Angler quests completed');
  assert(inspect('AnglerPants'));
});

test('merchant visits respect rotating stock gates and alternate mechanical boss orders', () => {
  const { check, inspect, select, chooseEquipment, names } = world();
  select('player-class', 'melee');
  chooseEquipment('Weapons');
  check('Eye of Cthulhu');
  assert(!inspect('Code1'));
  assert(!names().includes('Code 1'));
  check('Traveling Merchant visits');
  assert(inspect('Code1'));
  assert(names().includes('Code 1'));
  assert(inspect('ZapinatorGray'));
  assert(!inspect('ZapinatorOrange'));
  check('Wall of Flesh');
  assert(inspect('ZapinatorOrange'));
  assert(!inspect('ZapinatorGray'));
  assert(!inspect('Code2'));
  for (const boss of ['Skeletron Prime', 'The Destroyer', 'The Twins']) {
    check(boss);
    assert(inspect('Code2'));
    check(boss);
    assert(!inspect('Code2'));
  }
});

test('Dungeon loot needs the chest, its key, Plantera and matching evil', () => {
  const { check, inspect, select, get, crafting } = world();
  select('world-evil', 'Crimson');
  check('Dungeon · Crimson Chest');
  check('Crimson Key');
  assert(!inspect('VampireKnives'));
  check('Plantera');
  assert(inspect('VampireKnives'));
  const detail = get('recipe-detail');
  const follow = id => find(detail, node => node.dataset.key === id)[0].dispatchEvent(new Event('click'));
  follow('CrimsonKey');
  follow('VampireKnives');
  check('Crimson Key');
  assert(!inspect('VampireKnives'));
  check('Crimson Key');
  select('world-evil', 'Corruption');
  assert(!inspect('VampireKnives'));
  check('Opposite-evil floating island chest');
  assert(inspect('VampireKnives'));
  assert(!inspect('ScourgeoftheCorruptor'));
  select('world-evil', 'Crimson');
  assert(inspect('ScourgeoftheCorruptor'));
  for (const [id, rows] of Object.entries(crafting.index.sources)) {
    for (const row of rows.filter(r => r.kind === 'chest' && r.key && !r.evil)) {
      check(row.access);
      assert(!inspect(id));
      check(crafting.index.labels[row.key]);
      assert(inspect(id));
    }
  }
});

test('chest access separates discovery from use and special seeds stay reference only', () => {
  const { check, inspect, select, chooseEquipment, names } = world();
  select('player-class', 'melee');
  chooseEquipment('Weapons');
  check('Underworld laboratory · Security Chest');
  assert(inspect('CalamityMod/Murasama'));
  assert(!names().includes('Murasama'));
  check('The Devourer of Gods');
  assert(names().includes('Murasama'));
  assert(!inspect('MoonLordLegs'));
  check('Wooden Chest loot');
  assert(inspect('Spear'));
  assert(inspect('Blowpipe'));
});

test('plant growth and developer bag routes require their own unlocks', () => {
  const { check, inspect, select } = world();
  check('Grass near a Tombstone');
  assert(inspect('AbigailsFlower'));
  check('Walled Brimstone Crag growth site');
  assert(!inspect('CalamityMod/LiliesOfFinality'));
  check('Yharon');
  assert(inspect('CalamityMod/LiliesOfFinality'));
  check('Cryogen');
  assert(!inspect('Arkhalis'));
  select('world-difficulty', 'Expert');
  assert(inspect('Arkhalis'));
  assert(!inspect('Yelets'));
});

test('Rogue catches, vendors and chests require access and the corresponding milestones', () => {
  const { check, inspect } = world();
  const available = id => inspect('CalamityMod/' + id);
  assert(available('Crystalline'));
  assert(!available('Spadefish'));
  check('Fishing in the Underground layer');
  assert(available('Spadefish'));
  for (const [access, boss, id] of [
    ['Dungeon · Astral Chest', 'Astrum Aureus', 'HeavenfallenStardisk'],
    ['Giant Clam defeated', 'Desert Scourge', 'SandDollar'],
    ['Bandit moved in', 'Skeletron', 'Cinquedea'],
    ['Archmage moved in', 'Cryogen', 'IceStar'],
    ['Shady Salesman visits', 'Wall of Flesh', 'ElephantKiller']
  ]) {
    check(access);
    assert(!available(id), id);
    check(boss);
    assert(available(id), id);
    check(access);
    assert(!available(id), id);
    check(access);
  }
  assert(available('SnapClam') && available('Glaive'));
  check('The Twins');
  check('The Destroyer');
  assert(!available('FrostyFlare'));
  check('Skeletron Prime');
  assert(available('FrostyFlare'));
  assert(!available('Valediction'));
  check('Polterghast');
  assert(available('Valediction'));
});

test('Exo rewards depend on the last mech in both direct and bag drops', () => {
  const { check, inspect, select } = world();
  const rotor = () => inspect('CalamityMod/RefractionRotor');
  const splitter = () => inspect('CalamityMod/TheAtomSplitter');
  check('Exo Mechs');
  assert(!rotor() && !splitter());
  check('Thanatos defeated last');
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    select('world-difficulty', difficulty);
    assert(rotor() && !splitter(), difficulty);
  }
  check('Artemis and Apollo defeated last');
  assert(splitter());
});

test('early Rogue crafting separates rescues, shops, planting and evil-boss materials', () => {
  const { check, inspect, select } = world();
  const available = id => inspect('CalamityMod/' + id);
  check('Demolitionist moved in');
  assert(!available('LemonNade'));
  check('Goblin Tinkerer rescued');
  assert(available('LemonNade'));
  check('Dryad moved in');
  check('Pumpkin patch on grass');
  assert(!available('Pumpkaboom'));
  check('Eye of Cthulhu');
  assert(available('Pumpkaboom'));
  check('Pumpkin patch on grass');
  assert(!available('Pumpkaboom'));
  assert(!available('SludgeSplotch'));
  check('Eater of Worlds or Brain of Cthulhu');
  for (const evil of ['Crimson', 'Corruption']) {
    select('world-evil', evil);
    assert(available('SludgeSplotch') && available('InfernalKris'));
  }
  check('Abyss · Ancient Treasure Chest');
  assert(!available('Lionfish'));
  check('Skeletron');
  assert(available('Lionfish') && available('MetalMonstrosity'));
});

test('mechanical tier, specific Twins drops and lab access are independent', () => {
  const { check, inspect, select } = world();
  const pulse = () => inspect('CalamityMod/PulseGrenade');
  check('Wall of Flesh');
  check('The Destroyer');
  check('Draedon laboratory chest');
  assert(!pulse());
  check('Decrypt a schematic from the lab in the large planetoid in the sky');
  assert(!pulse());
  check('The Twins');
  assert(pulse());
  select('world-ore', 'Vanilla altars');
  assert(!pulse());
  check('Second altar');
  assert(pulse());
  check('Draedon laboratory chest');
  assert(!pulse());
});

test('all Rogue recipes and sources resolve in a fully progressed profile across difficulties', () => {
  const { check, inspect, select, get, classes } = world();
  const boxes = find(get('world-checks'), el => el.type === 'checkbox');
  assert.equal(new Set(boxes.map(box => box.value)).size, boxes.length);
  for (const box of boxes) box.checked = true;
  boxes[0].dispatchEvent(new Event('change'));
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    select('world-difficulty', difficulty);
    for (const weapon of classes.rogue.weapons) assert(inspect(weapon.gameId), difficulty + ' ' + weapon.name);
  }
  check('Exo Mechs');
  assert(!inspect('CalamityMod/ScarletDevil'));
  check('Exo Mechs');
  check('Supreme Calamitas');
  assert(!inspect('CalamityMod/ScarletDevil'));
  assert(inspect('CalamityMod/Supernova'));
  check('Solar Eclipse');
  assert(!inspect('CalamityMod/Supernova'));
});

test('altar conversion requires both the hammer and access to an altar', () => {
  const { check, inspect } = world();
  const id = 'CalamityMod/EvilSmasher';
  check('Demon or Crimson Altar available');
  assert(!inspect(id));
  check('Wall of Flesh');
  assert(inspect(id));
  check('Demon or Crimson Altar available');
  assert(!inspect(id));
});

test('world access, individual victories and Death mode restrict the correct rewards', () => {
  const { check, inspect, select } = world();
  check('Wall of Flesh');
  check('The Destroyer');
  assert(!inspect('OpticStaff'));
  check('The Twins');
  assert(inspect('OpticStaff'));
  check('Supreme Calamitas');
  select('world-difficulty','Expert');
  select('world-calamity','Revengeance');
  assert(!inspect('CalamityMod/GaelsGreatsword'));
  select('world-calamity','Death');
  assert(inspect('CalamityMod/GaelsGreatsword'));
  select('world-difficulty','Classic');
  assert(!inspect('CalamityMod/GaelsGreatsword'));
  check('Skeletron Prime');
  assert(!inspect('WaffleIron'));
  assert(!inspect('CalamityMod/HalibutCannon'));
  check('Primordial Wyrm defeated');
  assert(inspect('CalamityMod/HalibutCannon'));
});

test('crate fishing requires lockbox keys and the correct phase', () => {
  const { check, inspect } = world();
  check('Fishing in lava');
  assert(inspect('LavaCrate') && inspect('ObsidianLockbox'));
  assert(!inspect('Sunfury'));
  check('Fishing for crates in the Dungeon');
  assert(!inspect('DungeonFishingCrate'));
  check('Skeletron');
  assert(inspect('GoldenKey') && inspect('ShadowKey') && inspect('Sunfury'));
  check('Wall of Flesh');
  assert(!inspect('LavaCrate') && inspect('LavaCrateHard'));
  assert(inspect('DungeonFishingCrateHard') && inspect('Sunfury'));
});

test('conditional purchases, gathering, events and alternate routes are reversible', () => {
  const { check, inspect } = world();
  assert(!inspect('SpaceGun'));
  check('Deep Gold Chest near the Underworld');
  assert(inspect('SpaceGun'));
  check('Traveling Merchant visits');
  assert(!inspect('Revolver'));
  check('Shadow Orb or Crimson Heart broken');
  assert(inspect('Revolver'));
  check('Surface birds');
  assert(!inspect('BabyBirdStaff'));
  check('Merchant moved in');
  assert(inspect('BabyBirdStaff'));
  check('Acid Rain');
  assert(!inspect('CalamityMod/AcidGun'));
  check('Eye of Cthulhu');
  assert(inspect('CalamityMod/AcidGun'));
  assert(!inspect('CalamityMod/OrthoceraShell'));
  check('Aquatic Scourge');
  assert(inspect('CalamityMod/OrthoceraShell'));
  check('Solar Eclipse');
  assert(!inspect('DeadlySphereStaff'));
  check('Plantera');
  assert(inspect('DeadlySphereStaff'));
  check('Solar Eclipse');
  assert(!inspect('DeadlySphereStaff'));
});

test('fully progressed profiles can follow every eligible gear route across views', () => {
  const { get, select, worldState, loadout, classes } = world();
  const boxes = find(get('world-checks'), el => el.type === 'checkbox');
  for (const box of boxes) box.checked = true;
  boxes[0].dispatchEvent(new Event('change'));
  for (const difficulty of ['Classic', 'Expert', 'Master']) {
    select('world-difficulty', difficulty);
    if (difficulty !== 'Classic') select('world-calamity', 'Death');
    for (const item of [...loadout.accessories, ...loadout.supplies]) {
      const eligible = item.gameId !== 'CalamityMod/ColdheartIcicle' && (difficulty !== 'Classic' || !item.limit);
      assert.equal(worldState.route(item.gameId), eligible, difficulty+' '+item.gameId);
      assert.equal(worldState.allows(item), eligible, difficulty+' '+item.gameId);
    }
    const misses = new Set(Object.values(classes).flatMap(row => row.weapons)
      .filter(item => !worldState.route(item.gameId)).map(item => item.gameId));
    // Gray Zapinator leaves the rotating shop in Hardmode. Mechdusa requires a special seed.
    const expected = ['ZapinatorGray','WaffleIron'];
    if (difficulty === 'Classic') expected.push('RedsYoyo','ValkyrieYoyo','Arkhalis','CalamityMod/GaelsGreatsword');
    assert.deepEqual(misses, new Set(expected));
  }
});

test('recordings, conditional stock, shrines and special materials require their own discoveries', () => {
  const { check, select, worldState, crafting } = world();
  const route = worldState.route;
  check('Merchant moved in');
  assert(!route('MusicBoxBoss1'));
  check(crafting.index.sources.MusicBoxBoss1.find(s => s.kind === 'record').access);
  assert(route('MusicBoxBoss1'));
  assert(!route('MusicBoxBoss2'));
  check('Merchant moved in');
  assert(!route('MusicBoxBoss1'));
  check('Shady Salesman visits');
  assert(!route('CalamityMod/GladiatorsLocket'));
  check('Marble Shrine chest');
  assert(route('CalamityMod/GladiatorsLocket'));
  check('Skeletron');
  check('Shady Salesman on odd moon phases');
  select('world-difficulty','Expert');
  assert(!route('CalamityMod/StressPills'));
  select('world-calamity','Revengeance');
  assert(route('CalamityMod/StressPills'));
  check('Ravager');
  assert(!route('CalamityMod/BloodflareCore'));
  check('Providence');
  assert(route('CalamityMod/BloodflareCore'));
  check('Wall of Flesh');
  check('The Destroyer');
  check('Steampunker during Blood Moon or eclipse');
  select('world-evil','Crimson');
  assert(route('RedSolution') && !route('PurpleSolution'));
  check('Steampunker in a Graveyard');
  assert(route('PurpleSolution'));
});

test('searching objectives preserves selections and reset clears the filter', () => {
  const { select, get, check, worldState } = world();
  check('Merchant moved in');
  select('world-query', 'Marble Shrine', 'input');
  const visible = find(get('world-checks'), node => node.className === 'world-choice' && !node.hidden);
  assert.deepEqual(visible.map(row => row.children[0].value), ['Marble Shrine chest']);
  assert(worldState.route('MusicBox'));
  select('world-query', 'missing objective', 'input');
  assert.equal(get('world-count').textContent, 'No matching objectives');
  get('world-reset').dispatchEvent(new Event('click'));
  assert.equal(get('world-query').value, '');
  assert.equal(worldState.active(), false);
});

test('golf scores are cumulative and reforge vouchers require the Goblin Army', () => {
  const { check, worldState } = world();
  check('Golfer rescued');
  assert(worldState.route('GolfClubStoneIron'));
  assert(!worldState.route('GolfClubIron'));
  check('Golf score over 1000');
  assert(worldState.route('GolfClubIron'));
  assert(worldState.route('GolfClubMythrilIron'));
  assert(!worldState.route('GolfClubTitaniumIron'));
  check('Shady Salesman on even moon phases');
  assert(!worldState.route('CalamityMod/HurriedVoucher'));
  check('Goblin Army');
  assert(worldState.route('CalamityMod/HurriedVoucher'));
  assert(!worldState.route('CalamityMod/OddVoucher'));
});
