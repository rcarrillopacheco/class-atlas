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
