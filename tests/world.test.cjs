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
    for (const row of rows.filter(r => r.key && !r.evil)) {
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
