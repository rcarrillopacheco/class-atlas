const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, find, walk } = require('./support/atlas.cjs');
const estimateReport = require('../scripts/audit-estimates.cjs');
const { classifyWeapons } = require('../scripts/build/estimates.cjs');

test('Equipment displays and sorts base DPS across weapons, mixed results and searches', () => {
  const { get, select, chooseEquipment, names } = openAtlas();
  const rows = () => walk(get('list')).filter(n => n.className === 'row');
  const meta = row => row.children[0].children[2].textContent;
  const scores = () => rows().map(row => Number(meta(row).match(/≈(\d+) DPS/)?.[1]));
  select('player-class','');
  chooseEquipment('Weapons');
  assert.match(meta(rows()[names().indexOf('Snowstorm Staff')]),/≈249 DPS/);
  select('equipment-sort','dps');
  assert.equal(get('equipment-dps-note').hidden,false);
  const all = scores();
  assert.equal(all.length,1165);
  assert(all.every(Number.isFinite));
  assert.deepEqual(all,[...all].sort((a,b) => b-a));
  assert.match(meta(rows()[names().indexOf('Magic Missile')]),/≈143 DPS \(lab\)/);
  const horn = rows()[names().indexOf('Pew-matic Horn')];
  assert(walk(horn).some(n => n.textContent?.includes('Musket Ball')));
  chooseEquipment('Combined');
  const mixed = scores();
  assert.deepEqual(mixed.slice(0,all.length),all);
  assert(mixed.length > all.length && mixed.slice(all.length).every(Number.isNaN));
  select('query','staff','input');
  const filtered = scores().filter(Number.isFinite);
  assert(filtered.length > 1);
  assert.deepEqual(filtered,[...filtered].sort((a,b) => b-a));
  chooseEquipment('Armor');
  assert.equal(get('equipment-sort').value,'progression');
  assert.equal(get('equipment-dps-note').hidden,true);
});

test('pre-boss Rogue recipes and normal throws use the pinned item defaults', () => {
  const { get, select, loadout, crafting } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'rogue');
  select('loadout-stage', 'Pre-boss');
  for (const [name, material, quantity, yieldCount, damage, crit, ticks] of [
    ['Nasty Cholla', 'Cactus', 8, 1, 10, 4, 20],
    ['Throwing Brick', 'Red Brick', 1, 10, 14, 24, 25],
    ['Web Ball', 'Cobweb', 30, 1, 11, 4, 20]
  ]) {
    const [recipe] = crafting.recipes[name];
    assert.deepEqual(recipe.ingredients, [{ name: material, amount: quantity }]);
    assert.equal(recipe.amount, yieldCount);
    assert.deepEqual(recipe.stations, [name === 'Web Ball' ? 'By Hand' : 'Work Bench']);
    const stats = loadout.weapons[name];
    assert.equal(stats.classification, 'reviewed');
    assert.equal(loadout.prefixPools[stats.prefixPool].length, name === 'Throwing Brick' ? 0 : 16);
    select('loadout-weapon', name);
    const estimate = find(get('loadout-result'), n => n.className === 'estimate')[0];
    assert.equal(Number(estimate.children[1].textContent), Math.round(damage * (1 + crit / 100) * 60 / ticks));
    assert.match(estimate.children[2].textContent, /zero stealth/);
  }
  assert.equal(loadout.weapons['Web Ball'].hitLimit, 6);
  assert(crafting.index.sources['CalamityMod/ThrowingBrick'].some(row =>
    row.from === 'CalamityMod/StarterBag' && row.quantity === '150'));
});

test('return limits withhold boomerang DPS while normal Rogue throws count one impact', () => {
  const { get, select, loadout, crafting } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'rogue');
  select('loadout-stage', 'Desert Scourge');
  const name = 'Fishbone Boomerang';
  const [recipe] = crafting.recipes[name];
  assert.deepEqual(recipe.ingredients, [{ name: 'Sea Remains', amount: 2 }]);
  assert.deepEqual(recipe.stations, ['Iron Anvil']);
  assert(loadout.prefixPools[loadout.weapons[name].prefixPool].length);
  select('loadout-weapon', name);
  const card = () => find(get('loadout-result'), node => node.className === 'estimate')[0];
  assert.match(card().children[0].textContent, /three boomerangs/);
  assert.match(get('compare-note').textContent, /damage per hit/);
  for (const [weapon, damage, ticks] of [
    ['Spore Knife', 18, 20], ['Seafoam Bomb', 12, 25], ['Scourge of the Desert', 12, 24]
  ]) {
    select('loadout-weapon', weapon);
    assert.equal(+card().children[1].textContent, Math.round(damage * 1.04 * 60 / ticks));
  }
});

test('Rogue primary fire respects integer side shots, speed multipliers and recovery', () => {
  const { get, select, crafting } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'rogue');
  select('loadout-stage', '');
  for (const [name, damage, ticks, crit = 4] of [
    ['Cursed Dagger', 45 + 22 + 22, 18], ['Kylie', 12, 25, 20],
    ['Malachite', 52, 7], ['Ghoulish Gouger', 204 * 4, 20 + 15],
    ['Lunar Kunai', 102 * 3, 10], ['Mycoroot', 12, 6]
  ]) {
    select('loadout-weapon', name);
    const card = find(get('loadout-result'), node => node.className === 'estimate')[0];
    assert.equal(+card.children[1].textContent, Math.round(damage * (1 + crit / 100) * 60 / ticks), name);
  }
  const axes = crafting.recipes['Enchanted Axe'];
  assert.deepEqual(axes.map(r => r.ingredients[0].name).sort(), ['Iron Francisca', 'Lead Tomahawk']);
  for (const recipe of axes) assert(recipe.ingredients.some(i => i.name === 'Bone' && i.amount === 30));
});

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
  assert.deepEqual(report.totals, { total: 1165, reviewed: 711, basic: 0, perHit: 454 });
  assert.deepEqual(report.missingReasons, []);
  assert.deepEqual(report.orphanedOverrides, []);
  for (const id of ['MagicMissile', 'WoodenBoomerang', 'CalamityMod/MantisClaws', 'CalamityMod/Terratomere', 'CalamityMod/MawOfInfinity']) {
    assert.equal(report.byId[id].timing, 'unknown', id);
  }
  assert.equal(report.byId['CalamityMod/WildfireBloom'].timing, 'holdout');
  assert.equal(Object.values(report.byClass).reduce((n, group) => n + group.totals.total, 0), 1166);
});

test('missing channel flags and conflicting shared attack models fail the build', () => {
  const weapon = { name: 'Sample', gameId: 'Sample' };
  const classes = { mage: { weapons: [weapon] } };
  assert.throws(() => classifyWeapons(classes, { Sample: {} }), /Missing registry timing/);
  classes.summoner = { weapons: [{ ...weapon, kind: 'Minion' }] };
  assert.throws(() => classifyWeapons(classes, { Sample: { channel: false } }), /Conflicting/);
});

test('alternating Rogue attacks average the normal throws and held attacks retain per-hit estimates', () => {
  const { get, select, loadout } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'rogue');
  select('loadout-stage', 'The Devourer of Gods');
  for (const [name, expected] of [
    ['Spear of Destiny', 70 * 3 * 1.04 * 60 / 41],
    ['Hypothermia', 148 * 4.5 * 1.2 * 60 / 13]
  ]) {
    select('loadout-weapon', name);
    const estimate = find(get('loadout-result'), n => n.className === 'estimate')[0];
    assert.equal(Number(estimate.children[1].textContent), Math.round(expected), name);
  }
  for (const name of ["Lemon 'nade", 'Elephant Killer', 'Sand Dollar', 'Pumpkaboom', 'R-PLS: Pulse Grenade']) {
    assert.equal(loadout.weapons[name].classification, 'perHit', name);
  }
});

test('every Rogue attack has reviewed defaults, launch behavior and timing evidence', () => {
  const { classes, loadout } = openAtlas();
  const registry = new Map(require('../data/game/registry.json').items.map(item => [item.id, item]));
  for (const { name, gameId } of classes.rogue.weapons) {
    const item = registry.get(gameId);
    const stats = loadout.weapons[name];
    assert(stats.reviewSources?.length && stats.note && stats.projectiles?.length, name);
    for (const field of ['damage', 'knockback', 'useTime', 'useAnimation', 'crit', 'velocity', 'projectiles']) {
      assert(stats.reviewedFields.includes(field), name + ' ' + field);
    }
    assert.deepEqual([stats.useTime, stats.useAnimation, stats.reuseDelay, stats.useLimitPerAnimation],
      [item.useTime, item.useAnimation, item.reuseDelay, item.useLimitPerAnimation], name);
    if (stats.classification === 'perHit') assert(stats.channelTiming && !stats.holdoutInterval, name);
    else assert.equal(stats.classification, 'reviewed', name);
  }
});

test('Rogue normal shots account for split damage, bursts, first contact and alternating throws', () => {
  const { get, select, loadout } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'rogue');
  select('loadout-stage', 'Exo Mechs and Supreme Calamitas');
  // Damage before crit over a complete repeating cycle, with per-projectile truncation.
  for (const [name, damage, ticks] of [
    ['Urchin Stinger', 13 + 2 * 6, 17],
    ['Wulfrum Knife', 3 * 11, 10 + 24],
    ['Fantasy Talisman', 3 * 45, 25],
    ['Leviathan Teeth', 2 * 43 * 0.2, 9],
    ['Utensil Poker', 366 + 399 + 333, 45 + 15],
    ['Cosmic Kunai', 4 * 110, 12 + 1],
    ['Molten Amputator', 130, 25],
    ['Jaws of Oblivion', 6 * 159, 15],
    ['Reality Rupture', (3 + 4) * 420, 2 * 37],
    ['Toxicant Twister', 4 * 272, 40],
    ["Executioner's Blade", 3 * 165, 9]
  ]) {
    select('loadout-weapon', name);
    const estimate = find(get('loadout-result'), n => n.className === 'estimate')[0];
    assert.equal(Number(estimate.children[1].textContent), Math.round(damage * 1.04 * 60 / ticks), name);
  }
  for (const name of ['Gilded Dagger', 'Gleaming Dagger', 'P-LSR: Aerial Tracker', 'Lionfish', 'Crystal Piercer']) {
    assert.equal(loadout.weapons[name].hitLimit, 6, name);
  }
  for (const name of ['Samsara Slicer', 'System Bane', 'Walking Cane', 'Duststorm in a Bottle',
    'Sealed Singularity', 'The Final Dawn', 'Supernova']) {
    select('loadout-weapon', name);
    assert.equal(loadout.weapons[name].classification, 'perHit', name);
    assert.match(get('compare-note').textContent, /damage per hit/, name);
  }
});

test('Mage, Melee and Summoner reviews cover every milestone and retain registered defaults', () => {
  const { classes, loadout } = openAtlas();
  const registry = new Map(require('../data/game/registry.json').items.map(item => [item.id, item]));
  for (const group of ['mage', 'melee', 'summoner']) {
    for (const { name, gameId } of classes[group].weapons) {
      const item = registry.get(gameId), stats = loadout.weapons[name];
      assert(stats.reviewSources.length >= 2, name);
      const defaults = { damage: item.damage, useTime: item.useTime, useAnimation: item.useAnimation,
        knockback: item.knockBack, crit: item.crit + 4, reuseDelay: item.reuseDelay,
        velocity: item.shootSpeed, mana: item.mana, useLimitPerAnimation: item.useLimitPerAnimation };
      for (const [field, value] of Object.entries(defaults)) {
        if (!value && !['knockback', 'crit'].includes(field)) continue;
        assert.equal(stats[field], value, name + ' ' + field);
        assert(stats.reviewedFields.includes(field), name + ' ' + field);
      }
      const attack = stats.timing === 'simulation' ? 'simulation' :
        stats.classification === 'perHit' ? 'projectilePattern' : stats.contact ? 'contact' : 'projectiles';
      assert(stats[attack] && stats.reviewedFields.includes(attack), name);
      if (stats.channel && !['holdout','simulation'].includes(stats.timing)) assert.equal(stats.classification, 'perHit', name);
    }
  }
});

test('primary attacks distinguish shared caps, mixed volleys, recovery, held fire and direct strikes', () => {
  const { classes, get, select } = openAtlas();
  get('view-loadout').dispatchEvent(new Event('click'));
  for (const [group, name, expected] of [
    ['mage', 'Acid Gun', 18 * 1.04 * 6],
    ['mage', 'Black Anurian', (24 + 2 * 18) * 1.04 * 60 / 18],
    ['mage', 'Sky Fracture', 46 * 1.24 * 3 * 60 / (12 + 18)],
    ['mage', 'Infernal Rift', 50 * 1.29 * 15 * 60 / (30 + 36)],
    ['mage', 'Viscera', (229 + 274 + 320 + 366) * 1.04 * 60 / (22 + 40)],
    ['mage', 'Rainbow Party Cannon', 170 * 1.08 * 60 / 24],
    ['melee', 'Feller of Evergreens', 18 * 1.04 * 60 / 25],
    ['melee', 'Grax', 472 * 1.04 * 60 / 16],
    ['summoner', 'Leather Whip', 14 * 60 / 30]
  ]) {
    select('loadout-class', group);
    select('loadout-stage', classes[group].weapons.find(w => w.name === name).stage);
    select('loadout-weapon', name);
    const estimate = find(get('loadout-result'), n => n.className === 'estimate')[0];
    assert.equal(Number(estimate.children[1].textContent), Math.round(expected), name);
  }
});
