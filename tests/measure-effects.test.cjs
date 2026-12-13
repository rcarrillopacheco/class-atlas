const test = require('node:test');
const assert = require('node:assert/strict');
const { plans, normalize, validate, catalogDeltas, controlledChanges } = require('../scripts/measure-effects.cjs');
const data = require('../data/game/equipment-effects.json');
const { openAtlas, walk } = require('./support/atlas.cjs');

test('world audit reconciles reviewed conditions separately from passive effects', () => {
  const { execFileSync } = require('node:child_process');
  const output = execFileSync(process.execPath, [require.resolve('../scripts/audit.cjs')], {
    encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
  });
  const { worldEffects: audit, classifications, counts, noKnownSource } = JSON.parse(output);
  assert.equal(new Set(Object.values(classifications).flat()).size, counts.items);
  assert.equal(classifications.weapon.length, counts.weapons);
  assert.equal(classifications.tool.length, counts.tools);
  assert.deepEqual(noKnownSource, []);
  assert.deepEqual(audit.differences, []);
  assert.deepEqual(audit.unobserved, []);
  assert.equal(audit.descriptive.length, 8);
  assert.deepEqual([...new Set(audit.descriptive.map(row => row.id))].sort(), ['CalamityMod/TheCommunity','EmpressFlightBooster']);
  for (const row of audit.descriptive) assert(row.reason);
  const harpy = audit.scaledMovement.find(row => row.ids[0] === 'CalamityMod/HarpyRing');
  assert.equal(harpy.catalog, 20);
  assert.equal(harpy.observed, 30);
  const overrides = require('../data/stats-overrides.json').accessories;
  const ids = require('../data/equipment/accessories.json').entries;
  for (const [name, fix] of Object.entries(overrides)) {
    if (!fix?.conditionalSample) continue;
    const { condition, extra } = fix.conditionalSample;
    assert(condition && fix.reason);
    for (const key of Object.keys(extra)) {
      const match = audit.conditional.find(row => row.ids[0] === ids[name] && row.key === key);
      assert.equal(match?.condition, condition, name + ' ' + key);
      assert.equal(match.observed, match.catalog);
    }
  }
  assert.equal(audit.conditional.filter(row => row.ids[0] === 'SunStone').length, 4);
  assert.deepEqual(audit.scaledLife.map(row => row.ids[0]).sort(), [
    'CalamityMod/Affliction', 'CalamityMod/BloodPact', 'CalamityMod/ChaliceOfTheBloodGod',
    'CalamityMod/ShatteredCommunity', 'CalamityMod/ThePact'
  ]);
});

test('reviewed armor splits keep shared bonuses when changing weapon classes', () => {
  const { loadout, get, select } = openAtlas();
  const overrides = require('../data/stats-overrides.json');
  const ids = require('../data/equipment/armor-variants.json').entries;
  const resolve = require('../scripts/build/armor-effects.cjs').armorEffects(overrides, ids, data);
  assert.throws(() => resolve('Statigel armor', { name: 'Helm', effects: { 'damage.melee': 100 } }));
  assert.equal(Object.values(loadout.armor).flatMap(x => x.variants).filter(x => x.reviewedSplit).length, 40);
  const hood = loadout.armor['Statigel armor'].variants.find(v => v.name === 'Hood');
  assert.equal(hood.effects['damage.summon'], 20);
  assert.equal(hood.effects['crit.all'], 5);
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'mage');
  select('loadout-weapon', 'Spectre Staff');
  select('loadout-armor', 'Statigel armor');
  const damage = () => walk(get('loadout-result')).find(x => x.className === 'stat').children[1].children[0].textContent;
  assert.equal(damage(), '82');
  select('loadout-head', '0');
  assert.equal(damage(), '75');
});

test('reviewed full sets preserve raw reduction and off-class penalties', () => {
  const { armor } = openAtlas().loadout;
  const effects = name => armor[name + ' armor'].variants[0].effects;
  assert.equal(effects('Platinum').damageReduction, 10);
  assert.deepEqual(armor['Magic Hat'].variants[0].effects, { defense: 2, 'crit.magic': 6 });
  assert.equal(armor.Gi.variants[0].effects['speed.melee'], undefined);
  assert.equal(armor['Beetle armor'].variants.find(v => v.name === 'Shell').effects.aggro, 900);
  assert.equal(effects('Tin')['crit.all'], 10);
  assert.equal(armor['Moon Lord Legs'].variants[0].effects.moveSpeed, 25);
  assert.equal(effects('Mollusk').minions, 4);
  assert.match(armor['Mollusk armor'].variants[0].notes.join(' '), /occupying all four/);
  assert.deepEqual(armor['Spectre armor'].variants.map(v => v.effects['damage.magic']), [25, -5]);
  const prism = effects('Prismatic');
  assert.equal(prism['damage.all'], -60);
  assert.equal(prism['damage.all'] + prism['damage.magic'], 40);
});

test('gem robes use loaded mana bonuses and the circlet can be worn separately', () => {
  const { loadout, get, select } = openAtlas();
  for (const gem of ['Amber', 'Amethyst', 'Diamond', 'Emerald', 'Ruby', 'Sapphire', 'Topaz']) {
    const piece = data.samples.find(row => row.kind === 'piece' && row.ids[0] === gem + 'Robe');
    assert.deepEqual(loadout.armor[gem + ' Robe'].variants[0].effects, piece.effects);
  }
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'mage');
  select('loadout-armor', 'Forbidden Circlet');
  const defense = () => walk(get('loadout-bonuses')).find(x => x.dataset?.effect === 'defense').children[1].textContent;
  assert.equal(defense(), '21');
  select('loadout-head', '1');
  assert.equal(defense(), '1');
  select('world-mode', 'My World');
  assert.match(get('world-loadout').textContent, /Circlet only/);
  select('loadout-head', '0');
  assert.match(get('world-loadout').textContent, /Full set/);
});

test('disposable equipment world covers all registered pieces and accessories', () => {
  validate(data);
  assert.throws(() => validate({ ...data, baseline: { ...data.baseline, aggro: undefined } }), /baseline aggro/);
  const rows = data.samples;
  assert.equal(rows.filter(x => x.kind === 'accessory').length, 691);
  assert.equal(rows.filter(x => x.kind === 'piece').length, 378);
  assert.equal(rows.filter(x => x.kind === 'combination').length, 163);
  assert.deepEqual(rows.filter(x => x.limitation), []);
  const effects = id => rows.find(x => x.ids.join(',') === id).effects;
  assert.equal(effects('IronHelmet,IronChainmail,IronGreaves').defense, 9);
  for (const head of ['Mask', 'Helmet', 'Headgear', 'Hood']) {
    assert.deepEqual(effects('AncientHallowed' + head + ',AncientHallowedPlateMail,AncientHallowedGreaves'),
      effects('Hallowed' + head + ',HallowedPlateMail,HallowedGreaves'));
  }
  assert.deepEqual(effects('MagicQuiver,MoltenQuiver,StalkersQuiver'),
    { aggro: -400, arrowSave: 20, 'damage.arrow': 30, woodenArrowBonus: 2 });
  assert.equal(catalogDeltas(effects('CalamityMod/RogueEmblem'))['damage.rogue'], 15);
  assert.deepEqual(catalogDeltas({ 'damage.throwing': 5, 'damage.rogue': 3, 'damage.all': 2,
    'ammo.20': 20, 'ammo.calamity': 25 }), { 'damage.rogue': 8, 'damage.all': 2, ammoSave: 40 });
  assert.equal(effects('WarriorEmblem')['damage.melee'], 15);
  assert.equal(effects('HallowedMask,HallowedPlateMail,HallowedGreaves').defense, 50);
  assert.equal(effects('TitanGlove,CalamityMod/ElementalGauntlet')['damage.trueMelee'], 20);
  assert.equal(effects('FireGauntlet,MechanicalGlove')['speed.melee'], 14);
  assert.equal(effects('CelestialStone,CelestialShell')['speed.melee'], -10);
});

test('zero stealth isolates passive bonuses from full life, active gems and fluctuating stocks', () => {
  const changes = controlledChanges(data);
  const full = changes.filter(row => row.condition === 'fullLife');
  assert.equal(full.length, 2);
  for (const row of full) assert.deepEqual(row.changes, {
    'crit.rogue': 10, 'damage.rogue': 10, 'velocity.rogue': 10
  });
  const gems = changes.find(row => row.condition === 'allGemsActive').changes;
  assert.equal(gems.defense, 75);
  assert.equal(gems['damage.rogue'], 50);
  assert.equal(gems.stealth, 130);
  const stocks = data.samples.filter(row => row.ids[0] === 'CalamityMod/FishStocks');
  assert.deepEqual(stocks.map(row => row.effects['damage.all'] ?? 0), [0, -30, 30]);
  assert.deepEqual(stocks[0].effects, {});
  const { loadout } = openAtlas();
  const armor = name => loadout.armor[name + ' armor'].variants;
  assert.deepEqual(armor('Gem Tech')[0].effects, { defense: 69 });
  assert.equal(armor('Gladiator')[0].effects.stealth, 60);
  assert.equal(armor('Crystal Assassin')[0].effects.stealth, 90);
  for (const name of ['Monk', 'Shinobi Infiltrator']) {
    const effects = armor(name)[0].effects;
    assert.equal(effects['damage.rogue'], 20);
    assert.equal(effects['damage.melee'], undefined);
  }
  for (const [name, expected] of [['God Slayer', 36], ['Auric Tesla', 45]]) {
    const variant = armor(name).find(v => v.pieceId.endsWith('HeadRogue'));
    assert.equal(variant.effects['damage.all'] + variant.effects['damage.rogue'], expected);
    assert(!variant.effects['velocity.rogue']);
    assert(variant.notes.some(note => note.includes('full life')));
  }
});

test('unstable deltas stay out of results and invalid observations fail validation', () => {
  const cases = plans().slice(0, 2);
  const base = data.baseline;
  const raw = { protocol: 2, mods: data.mods, terraria: data.targetVersions.terraria,
    rows: cases.map(({ ids, state }) => ({ ids, state, readings: [base, base] })) };
  raw.rows[1].readings[1] = { ...base, defense: 4 };
  const result = normalize(raw, cases).samples[1];
  assert.deepEqual(result.unstable, ['defense']);
  assert(!result.effects);
  assert.throws(() => normalize({ ...raw, mods: {} }, cases));
  assert.throws(() => normalize({ ...raw, protocol: 1 }, cases));
  assert.throws(() => normalize(raw, cases.map(row => ({ ...row, state: 'wrong' }))));
  assert.throws(() => normalize(raw, cases.slice(1)));
  raw.rows[1].readings[1].defense = NaN;
  assert.throws(() => normalize(raw, cases));
});
