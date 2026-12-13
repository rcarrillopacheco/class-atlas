const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, find } = require('./support/atlas.cjs');

test('registered recipes include group alternatives, stations and intermediate recipes', () => {
  const { get, select, crafting, chooseEquipment } = openAtlas();
  const { recipes, labels } = crafting.index;
  assert.equal(Object.values(recipes).flat().length, 4967);
  for (const row of Object.values(recipes).flat()) {
    for (const id of [...row.stations, ...row.inputs.map(pair => pair[0])]) assert(labels[id], id);
  }
  const click = node => node.dispatchEvent(new Event('click'));
  const detail = get('recipe-detail');
  const follow = key => click(find(detail, node => node.dataset.key === key)[0]);
  chooseEquipment('Accessories');
  click(find(get('list'), node => node.textContent === 'Recipe · Aglet')[0]);
  assert(get('recipe-explorer').open);
  follow('group:AnyCopperBar');
  follow('CopperBar');
  follow('CopperHelmet');
  follow('tile:Anvils');
  assert(find(detail, node => node.dataset.key === 'Aglet').length);
  click(find(detail, node => node.textContent === '← Back')[0]);
  assert.equal(detail.children[1].textContent, 'Copper Helmet');
  select('recipe-search', 'gilded dagger', 'input');
  click(find(get('recipe-results'), node => node.dataset.key === 'CalamityMod/GildedDagger')[0]);
  follow('GoldBar');
  follow('GoldOre');
});

test('reported sources link to stock, loot and Shimmer outputs', () => {
  const { get, select, crafting } = openAtlas();
  const { sources, labels } = crafting.index;
  for (const [id, rows] of Object.entries(sources)) {
    assert(labels[id]);
    for (const row of rows) assert(labels[row.from], row.from);
  }
  const detail = get('recipe-detail');
  for (const [id, from] of [
    ['Gel', 'npc:BlueSlime'], ['UnluckyYarn', 'GoodieBag'],
    ['CalamityMod/ArcticBearPaw', 'shop:CalamityMod/Archmage'], ['TinOre', 'IronOre'],
    ['CalamityMod/ShatteredCommunity', 'CalamityMod/TheCommunity'], ['BabyBirdStaff', 'LivingWoodWand']
  ]) {
    select('recipe-search', labels[id], 'input');
    const follow = (root, key) => find(root, node => node.dataset.key === key)[0].dispatchEvent(new Event('click'));
    follow(get('recipe-results'), id);
    follow(detail, from);
    follow(detail, id);
    assert.equal(detail.children[1].textContent, labels[id]);
  }
  assert.equal(sources.SlimeStaff.filter(row => row.from === 'npc:BlueSlime').length, 2);
  const { omitted } = require('../scripts/build/acquisition.cjs').acquisitionIndex({}, id => id);
  assert(omitted.some(row => row.dropRate <= 0));
  assert(omitted.some(row => row.conditions.some(c => c.endsWith('+NeverTrue'))));
});

test('game transformations reconcile the wiki snapshot without inferring access', () => {
  const { crafting, guide } = openAtlas();
  const { compareTransformations } = require('../scripts/build/transformations.cjs');
  const report = compareTransformations(new Set(['BabyBirdStaff', 'CalamityMod/ShatteredCommunity']));
  assert.equal(report.confirmed, 26);
  assert.deepEqual(report.unresolved, []);
  assert.deepEqual(report.withheld, require("../data/recipe-overrides.json").withheldTransformations);
  assert.deepEqual(report.withheld.map(row => row.input), ['Ice Boomerang', 'Glacier Fang']);
  assert.deepEqual(report.additional.map(row => row.from).sort(), ['CalamityMod/TheCommunity', 'LivingWoodWand']);
  for (const row of report.withheld) {
    assert(!crafting.recipes[row.result]?.some(recipe => recipe.stations.includes(row.station)));
  }
  const conversions = Object.values(crafting.recipes).flat().filter(r => r.stations.some(s => ['Exhume', 'Shimmer'].includes(s)));
  assert.equal(conversions.length, 28);
  assert(crafting.recipes['Gacruxian Mollusk'].some(r => r.stations.includes('Shimmer') &&
    r.ingredients[0].name === 'Polaris Parrotfish'));
  assert(conversions.every(r => r.source === 'Terraria 1.4.4.9 with Calamity 2.2.4'));
  const { indexRoutes } = require('../src/shared/progression.js');
  const upgrades = indexRoutes(crafting.index, guide).filter(route => route.method === 'exhume');
  assert.equal(upgrades.length, 5);
  assert(upgrades.every(route => route.blocked.length));
});

test('conditional enemy drops stay separate from specific NPCs and developer rolls require obtainable bags', () => {
  const { crafting } = openAtlas();
  const { sources } = crafting.index;
  assert(sources.Yelets.some(row => row.kind === 'global' && row.reportedConditions[0].endsWith('+YoyosYelets') &&
    row.stage === 'First mechanical boss' && row.access === 'Hardmode Jungle enemies'));
  for (const id of ['RedsYoyo', 'ValkyrieYoyo', 'Arkhalis']) {
    const bags = sources[id].filter(row => row.kind === 'developer');
    assert.equal(bags.length, 29);
    assert(bags.some(row => row.from === 'DestroyerBossBag'));
    assert(!bags.some(row => row.from === 'CultistBossBag' || row.from === 'KingSlimeBossBag'));
    assert(bags.every(row => sources[row.from].some(source => source.kind === 'npc')));
  }
});
