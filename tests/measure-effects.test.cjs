const test = require('node:test');
const assert = require('node:assert/strict');
const { plans, normalize, validate } = require('../scripts/measure-effects.cjs');
const data = require('../data/game/equipment-effects.json');

test('disposable equipment world covers all registered pieces and accessories', () => {
  validate(data);
  const rows = data.samples;
  assert.equal(rows.filter(x => x.kind === 'accessory').length, 691);
  assert.equal(rows.filter(x => x.kind === 'piece').length, 378);
  assert.equal(rows.filter(x => x.kind === 'combination').length, 163);
  assert.equal(rows.filter(x => x.limitation).length, 21);
  const effects = id => rows.find(x => x.ids.join(',') === id).effects;
  assert.equal(effects('IronHelmet,IronChainmail,IronGreaves').defense, 9);
  for (const head of ['Mask', 'Helmet', 'Headgear', 'Hood']) {
    assert.deepEqual(effects('AncientHallowed' + head + ',AncientHallowedPlateMail,AncientHallowedGreaves'),
      effects('Hallowed' + head + ',HallowedPlateMail,HallowedGreaves'));
  }
  assert.deepEqual(effects('MagicQuiver,MoltenQuiver,StalkersQuiver'),
    { arrowSave: 20, 'damage.arrow': 30, woodenArrowBonus: 2 });
  assert.equal(effects('WarriorEmblem')['damage.melee'], 15);
  assert.equal(effects('HallowedMask,HallowedPlateMail,HallowedGreaves').defense, 50);
  assert.equal(effects('TitanGlove,CalamityMod/ElementalGauntlet')['damage.trueMelee'], 20);
  assert.equal(effects('FireGauntlet,MechanicalGlove')['speed.melee'], 14);
  assert.equal(effects('CelestialStone,CelestialShell')['speed.melee'], -10);
});

test('unstable deltas stay out of results and invalid observations fail validation', () => {
  const cases = plans().slice(0, 2);
  const base = data.baseline;
  const raw = { protocol: 1, mods: data.mods, terraria: data.targetVersions.terraria,
    rows: cases.map(({ ids }) => ({ ids, readings: [base, base] })) };
  raw.rows[1].readings[1] = { ...base, defense: 4 };
  const result = normalize(raw, cases).samples[1];
  assert.deepEqual(result.unstable, ['defense']);
  assert(!result.effects);
  assert.throws(() => normalize({ ...raw, mods: {} }, cases));
  assert.throws(() => normalize({ ...raw, protocol: 2 }, cases));
  assert.throws(() => normalize(raw, cases.slice(1)));
  raw.rows[1].readings[1].defense = NaN;
  assert.throws(() => normalize(raw, cases));
});
