const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { readSharedArmor, readJson } = require('./catalog.cjs');
const game = readJson('data/game/registry.json');

function plans() {
  const items = new Map(game.items.map(item => [item.id, item]));
  const cases = [['baseline', []]];
  for (const item of game.items) {
    if (item.armorSlot) cases.push(['piece', [item.id]]);
    if (item.accessory && !item.vanity) cases.push(['accessory', [item.id]]);
  }
  for (const entry of readSharedArmor()) {
    let variants = [[]];
    for (const slot of ['head', 'body', 'legs']) {
      const choices = entry.gameIds.filter(id => items.get(id).armorSlot === slot);
      if (choices.length) variants = variants.flatMap(ids => choices.map(id => [...ids, id]));
    }
    for (const ids of variants) if (ids.length > 1) cases.push(['combination', ids]);
  }
  // ForbiddenCirclet.IsArmorSet requires the registered Forbidden shirt and pants.
  cases.push(['combination', ['CalamityMod/ForbiddenCirclet', 'AncientBattleArmorShirt', 'AncientBattleArmorPants']]);
  cases.push(['stack', ['MagicQuiver', 'MoltenQuiver', 'StalkersQuiver']]);
  cases.push(['stack', ['CelestialStone', 'CelestialShell']], ['stack', ['FireGauntlet', 'MechanicalGlove']],
    ['stack', ['TitanGlove', 'CalamityMod/ElementalGauntlet']]);
  return cases.map(([kind, ids]) => ({ kind, ids }));
}

function normalize(raw, cases) {
  assert.equal(raw.protocol, 1);
  assert.deepEqual(raw.mods, game.mods);
  assert.equal(raw.terraria.replace(/^v/, ''), game.targetVersions.terraria);
  assert.equal(raw.rows.length, cases.length);
  const baseline = raw.rows[0].readings?.[1];
  assert(baseline && baseline.defense === 0 && baseline['damage.all'] === 100 && baseline['crit.all'] === 4,
    'Invalid unequipped baseline');
  const keys = Object.keys(baseline).sort();
  function delta(reading) {
    assert.deepEqual(Object.keys(reading).sort(), keys);
    const effects = {};
    for (const key of keys) {
      assert(Number.isFinite(reading[key]), key);
      const value = Number((reading[key] - baseline[key]).toFixed(4));
      if (value) effects[key] = value;
    }
    return effects;
  }
  const entries = raw.rows.map(({ ids, error, readings }, index) => {
    const plan = cases[index];
    assert.deepEqual(ids, plan.ids);
    if (error) return { ...plan, limitation: 'Hook failed' };
    assert.equal(readings.length, 2);
    const effects = delta(readings[1]);
    const earlier = delta(readings[0]);
    const unstable = keys.filter(key => earlier[key] !== effects[key]);
    if (unstable.length) return { ...plan, limitation: 'Unstable readings', unstable };
    return { ...plan, effects };
  });
  assert.deepEqual(entries[0].effects, {});
  return { targetVersions: game.targetVersions, mods: raw.mods, protocol: raw.protocol, baseline, samples: entries };
}

function review(dir, cases) {
  const raw = JSON.parse(fs.readFileSync(path.join(dir, 'observations.json')));
  const data = normalize(raw, cases);
  const { samples, ...meta } = data;
  const output = JSON.stringify(meta, null, 2).slice(0, -2) + ',\n  "samples": [\n' +
    samples.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]\n}\n';
  fs.writeFileSync(path.join(dir, 'candidate.json'), output);
  console.log('Equipment cases:', samples.length, 'limitations:', samples.filter(row => row.limitation).length);
  console.log('Review', path.join(dir, 'candidate.json'));
}

function validate(data) {
  assert.equal(data.protocol, 1);
  assert.deepEqual(data.mods, game.mods);
  assert.deepEqual(data.targetVersions, game.targetVersions);
  assert.deepEqual(data.samples.map(({ kind, ids }) => ({ kind, ids })), plans(), 'Stale equipment cases');
  for (const { effects, limitation, unstable } of data.samples) {
    if (limitation) {
      assert(!effects && (limitation === 'Hook failed' || (limitation === 'Unstable readings' && unstable?.length)));
    } else {
      assert(effects && Object.entries(effects).every(([key, value]) =>
        Object.hasOwn(data.baseline, key) && Number.isFinite(value)));
    }
  }
}

module.exports = { plans, review, normalize, validate };
