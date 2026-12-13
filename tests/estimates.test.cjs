const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, find } = require('./support/atlas.cjs');

test('a single estimate follows the selected equipment and expected critical damage', () => {
  const { get, select } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'melee');
  select('loadout-weapon', 'Wooden Sword');
  select('loadout-armor', '');
  select('loadout-modifier', '');
  const dps = () => {
    const cards = find(get('loadout-result'), node => node.className === 'estimate');
    assert.equal(cards.length, 1);
    return Number(cards[0].children[1].textContent);
  };
  const base = Math.round(7 * 60 / 20 * 1.04);
  assert.equal(dps(), base);
  select('loadout-armor', 'Molten armor');
  assert(dps() > base);
  select('loadout-armor', '');
  assert.equal(dps(), base);
});

test('autonomous attacks keep their damage stat and explain the missing attack rate', () => {
  const { get, select } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'summoner');
  select('loadout-weapon', 'Slime Staff');
  const result = get('loadout-result');
  const damage = find(result, n => n.className === 'stat' && n.children[0].textContent === 'Damage')[0];
  assert(Number(damage.children[1].children[0].textContent) > 0);
  const card = find(result, n => n.className === 'estimate')[0];
  assert.match(card.children[0].textContent, /attack on their own/);
  assert(!card.children.some(n => n.tag === 'strong'));
});
