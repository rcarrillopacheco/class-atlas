const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, find, walk } = require('./support/atlas.cjs');
const estimateReport = require('../scripts/audit-estimates.cjs');
const { classifyWeapons } = require('../scripts/build/estimates.cjs');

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

test('held primary attacks use their own intervals and combined ammo damage', () => {
  const { get, select, loadout } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'ranged');
  select('loadout-stage', '');
  const card = () => find(get('loadout-result'), n => n.className === 'estimate')[0];
  const dps = () => Number(card().children[1].textContent);
  for (const [name, ticks, damage] of [
    ['Chicken Cannon', 33, 277], ['Mineral Mortar', 60, 85], ['Surge Driver', 28, 140 * 4]
  ]) {
    select('loadout-weapon', name);
    assert.equal(dps(), Math.round(damage * 1.04 * 60 / ticks), name);
    assert(walk(card()).some(n => n.tag === 'li' && n.textContent.includes(ticks + ' ticks')));
  }
  select('loadout-ammo', 'MusketBall');
  const expected = Math.round((140 + loadout.ammunition.MusketBall.damage) * 4 * 1.04 * 60 / 28);
  assert.equal(dps(), expected);
  select('world-mode', 'My World');
  for (const view of ['crafting', 'equipment', 'loadout']) get('view-' + view).dispatchEvent(new Event('click'));
  assert.equal(get('world-mode').value, 'My World');
  assert.equal(get('loadout-ammo').value, 'MusketBall');
  assert.equal(dps(), expected);
  select('world-mode', 'Guide');
  for (const name of ['Barracuda Gun', 'Riftburst', 'Contagion']) {
    select('loadout-weapon', name);
    assert.equal(loadout.weapons[name].classification, 'perHit');
    assert.equal(card().children[0].textContent, loadout.weapons[name].channelTiming);
    assert.match(get('compare-note').textContent, /sorted by damage per hit/);
  }
});

test('estimate totals count shared weapons once and preserve reviewed cooldowns', () => {
  const report = estimateReport();
  assert.deepEqual(report.totals, { total: 1074, reviewed: 179, basic: 511, perHit: 384 });
  assert.deepEqual(report.missingReasons, []);
  assert.deepEqual(report.orphanedOverrides, []);
  assert.equal(report.byId.MagicMissile.timing, 'unknown');
  assert.equal(report.byId['CalamityMod/WildfireBloom'].timing, 'holdout');
  assert.equal(Object.values(report.byClass).reduce((n, group) => n + group.totals.total, 0), 1075);
});

test('missing channel flags and conflicting shared attack models fail the build', () => {
  const weapon = { name: 'Sample', gameId: 'Sample' };
  const classes = { mage: { weapons: [weapon] } };
  assert.throws(() => classifyWeapons(classes, { Sample: {} }), /Missing registry timing/);
  classes.summoner = { weapons: [{ ...weapon, kind: 'Minion' }] };
  assert.throws(() => classifyWeapons(classes, { Sample: { channel: false } }), /Conflicting/);
});
