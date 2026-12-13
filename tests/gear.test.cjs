const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, find, walk } = require('./support/atlas.cjs');
const { analyze } = require('../scripts/analyze-progression.cjs');
const game = require('../data/game/registry.json');

test('each functional accessory, powered tool and ammo ID has a local sprite and registered recipes', () => {
  const { loadout, crafting } = openAtlas();
  const ids = rows => rows.map(i => i.gameId || i.id).sort();
  assert.deepEqual(ids(loadout.accessories), ids(game.items.filter(i => i.accessory && !i.vanity &&
    i.id !== 'CalamityModMusic/BossRushTier5MusicBox')));
  assert.deepEqual(ids(loadout.supplies), ids(game.items.filter(i => i.pick || i.axe || i.hammer || i.fishingPole ||
    i.ammo || require('../data/equipment/utility-tools.json').entries.includes(i.id))));
  assert.deepEqual(ids(loadout.supplies.filter(i => i.kind === 'Ammunition')), Object.keys(loadout.ammunition).sort());
  const observations = require('../data/game/equipment-effects.json').samples;
  for (const item of [...loadout.accessories, ...loadout.supplies]) {
    assert.match(item.sprite, /^data:image\//);
    if (item.wings) {
      const row = observations.find(s => s.kind === 'accessory' && s.ids[0] === item.gameId);
      assert.equal(item.effects.wingTime, row.effects.wingTime);
      assert(item.effects.wingTime > 0);
    }
    const recipes = game.recipes.filter(row => row.result === item.gameId);
    assert.equal(crafting.index.recipes[item.gameId]?.length || 0, recipes.length, item.gameId);
  }
});

test('equipment tools and ammo lead to crafting without an accessory action', () => {
  const { get, select } = openAtlas();
  for (const [filter, name] of [['tools','Iron Pickaxe'], ['ammo','Wooden Arrow']]) {
    get('include-' + filter).checked = true;
    select('query', name, 'input');
    const row = find(get('list'), n => n.className === 'row' && n.children[0].children[1].textContent === name)[0];
    assert(row);
    assert.equal(find(row, n => n.className === 'equip-button').length, 0);
    assert.equal(find(row, n => n.className === 'recipe-links').length, 1);
  }
});

test('access to a vendor or enemy remains conditional in guide traces', () => {
  const { explain } = analyze('Classic');
  for (const [id, access] of [['RocketBoots','Goblin Tinkerer rescued'], ['MusketBall','Arms Dealer moved in'],
    ['DemonWings','Harpy encounters'], ['SpellTome','Wizard rescued']]) {
    const route = explain(id);
    assert.equal(route.status, 'conditional', id);
    assert(route.assumptions.includes(access), id);
  }
});

test('classless attacks average class bonuses while Evil Smasher inherits each in full', () => {
  const { get, select } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  for (const [type, weapon, expected] of [['classless','Claret Cannon',515], ['melee','Evil Smasher',230]]) {
    select('loadout-class',type);
    select('loadout-weapon',weapon);
    select('loadout-armor','');
    select('loadout-modifier','');
    const slot = walk(get('accessory-list')).find(n => n.id === 'accessory-slot-1');
    slot.value = 'Warrior Emblem';
    slot.dispatchEvent(new Event('change'));
    const damage = find(get('loadout-result'), n => n.className === 'stat' && n.children[0].textContent === 'Damage')[0];
    assert.equal(damage.children[1].children[0].textContent, String(expected), weapon);
  }
  const { crafting } = openAtlas();
  for (const [id, from] of [['RodOfHarmony','RodofDiscord'], ['Clentaminator2','Clentaminator']]) {
    const [row] = crafting.index.sources[id];
    assert.equal(row.from, from);
    assert.equal(row.access, 'Shimmer access');
    assert.equal(row.stage, 'Moon Lord');
  }
  const route = analyze('Classic').explain('CalamityMod/EvilSmasher');
  assert.equal(route.status, 'conditional');
  assert(route.assumptions.includes('Demon or Crimson Altar available'));
});

test('reviewed gear stages retain their supporting route in the ordered guide', () => {
  const { loadout } = openAtlas();
  const gear = new Map([...loadout.accessories,...loadout.supplies].map(i => [i.gameId, i]));
  const classic = analyze(), expert = analyze('Expert'), master = analyze('Master');
  const rows = require('../data/progression/gear.json').entries;
  assert.deepEqual(Object.keys(rows).sort(), [...gear.keys()].sort());
  for (const [id, review] of Object.entries(rows)) {
    const trace = (review.limit ? expert : classic).explain(id);
    if (review.limit) {
      assert.equal(classic.describe(id).status, 'restricted', id);
      assert.equal(master.describe(id).conditionalStage ?? master.describe(id).candidate, review.stage, id);
      assert(trace.path.some(row => row.conditions?.some(c => c.endsWith('+IsExpert') || c === 'Revengeance or Death Mode')), id);
    }
    assert.equal(gear.get(id).stage, review.stage, id);
    assert.equal(gear.get(id).limit, review.limit, id);
    if (review.referenceOnly) {
      assert.equal(trace.status, 'restricted');
      assert.match(trace.limitation, /Get fixed boi/);
      assert.equal(trace.alternatives[0].method, review.method);
      continue;
    }
    if (review.tracks) {
      assert.equal(gear.get(id).phase, 'Music tracks', id);
      assert(trace.path.some(step => step.method === 'record'), id);
    } else {
      assert.equal(review.assumptions ? trace.conditionalStage : trace.fallbackStage ?? trace.candidate, review.stage, id);
    }
    if (review.assumptions) {
      assert.deepEqual(trace.assumptions, review.assumptions, id);
      assert.equal(trace.fallbackStage, review.fallbackStage, id);
      if (review.fallbackStage) {
        assert.equal(trace.fallbackPath[0].method, review.fallbackMethod, id);
        assert.deepEqual(trace.fallbackPath[0].needs, review.fallbackNeeds, id);
      }
    }
    const step = (review.assumptions ? trace.path : trace.fallbackPath ?? trace.path)[0];
    assert.equal(step.method, review.method, id);
    assert.deepEqual(step.needs, review.needs, id);
  }
  assert.equal(gear.get('SoulofLight').stage, 'Wall of Flesh');
  assert.match(gear.get('SoulofLight').requirement, /Underground Hallow/);
});

test('additional accessory observations retain units and keep state-dependent changes descriptive', () => {
  const { loadout } = openAtlas();
  const byId = id => loadout.accessories.find(a => a.gameId === id);
  assert.equal(byId('CalamityMod/BloodPact').effects.lifePer100, 25);
  assert.equal(byId('CalamityMod/AeroStone').effects.wingTime, 50);
  assert.equal(byId('CalamityMod/OldDie').effects.luck, 0.2);
  assert.equal(byId('CalamityMod/MOAB').effects.luck, 0.05);
  assert.equal(byId('CalamityMod/MoonWalkers').effects.moveSpeed, 14);
  for (const id of ['CalamityMod/TheCommunity','EmpressFlightBooster']) {
    assert.deepEqual(byId(id).effects, {});
    assert.match(byId(id).notes.join(' '), /excluded/);
  }
  assert(!loadout.accessories.some(a => a.notes.some(note => note.includes('need review'))));
});
