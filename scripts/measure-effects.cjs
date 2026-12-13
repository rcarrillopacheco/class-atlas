const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { readSharedArmor, readJson } = require('./catalog.cjs');
const game = readJson('data/game/registry.json');
const ammoRolls = ['ammo.huntress', 'ammo.chlorophyte', 'ammo.20', 'ammo.25', 'ammo.calamity'];

function validateBaseline(baseline) {
  for (const key of ['aggro', 'crit.throwing', ...ammoRolls]) assert.equal(baseline[key], 0, 'Review baseline ' + key);
  for (const key of ['whipRange', 'speed.whip', 'damage.throwing', 'velocity.rogue']) {
    assert.equal(baseline[key], 100, 'Review baseline ' + key);
  }
}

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
  const stocks = 'CalamityMod/FishStocks';
  const plan = cases.map(([kind, ids]) => ({ kind, ids, state: kind === 'combination' ? 'zeroStealth' :
    ids[0] === stocks ? 'stock:0' : 'default' }));
  plan.push({ kind: 'control', ids: [], state: 'zeroStealth' });
  plan.push({ kind: 'control', ids: [], state: 'belowFullLife' });
  for (const head of ['GodSlayerHeadRogue', 'AuricTeslaHeadRogue', 'GemTechHeadgear']) {
    const row = plan.find(item => item.kind === 'combination' && item.ids[0] === 'CalamityMod/' + head);
    assert(row, 'Missing conditional control for ' + head);
    plan.push({ ...row, kind: 'conditional' });
    row.state = head === 'GemTechHeadgear' ? 'gemsInactive' : 'belowFullLife';
  }
  for (const power of [-2, 2]) plan.push({ kind: 'conditional', ids: [stocks], state: 'stock:' + power });
  return plan;
}

function normalize(raw, cases) {
  assert.equal(raw.protocol, 2);
  assert.deepEqual(raw.mods, game.mods);
  assert.equal(raw.terraria.replace(/^v/, ''), game.targetVersions.terraria);
  assert.equal(raw.rows.length, cases.length);
  const baseline = raw.rows[0].readings?.[1];
  assert(baseline && baseline.defense === 0 && baseline['damage.all'] === 100 && baseline['crit.all'] === 4,
    'Invalid unequipped baseline');
  validateBaseline(baseline);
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
  const entries = raw.rows.map(({ ids, state, error, readings }, index) => {
    const plan = cases[index];
    assert.deepEqual(ids, plan.ids);
    assert.equal(state, plan.state);
    if (error) return { ...plan, limitation: 'Hook failed' };
    assert.equal(readings.length, 2);
    const effects = delta(readings[1]);
    const earlier = delta(readings[0]);
    const unstable = keys.filter(key => earlier[key] !== effects[key]);
    if (unstable.length) return { ...plan, limitation: 'Unstable readings', unstable };
    return { ...plan, effects };
  });
  assert.deepEqual(entries[0].effects, {});
  for (const row of entries.filter(row => row.kind === 'control')) assert.deepEqual(row.effects, {});
  return { targetVersions: game.targetVersions, mods: raw.mods, protocol: raw.protocol, baseline, samples: entries };
}

// Compare the lab's individual hooks with the combined values shown in Loadout.
// Keep raw Throwing and Rogue deltas separate in the stored evidence.
function catalogDeltas(effects) {
  const result = { ...effects };
  for (const stat of ['damage', 'crit']) {
    const throwing = stat + '.throwing', rogue = stat + '.rogue';
    if (!Object.hasOwn(result, throwing)) continue;
    const total = (result[rogue] ?? 0) + result[throwing];
    delete result[throwing];
    if (total) result[rogue] = Number(total.toFixed(4));
    else delete result[rogue];
  }
  // Player.IsAmmoFreeThisShot rolls each active flag independently.
  let spent = 1;
  for (const key of ammoRolls) {
    if (!Object.hasOwn(result, key)) continue;
    spent *= 1 - result[key] / 100;
    delete result[key];
  }
  if (spent !== 1) result.ammoSave = Number(((1 - spent) * 100).toFixed(4));
  return result;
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
  assert.equal(data.protocol, 2);
  validateBaseline(data.baseline);
  assert.deepEqual(data.mods, game.mods);
  assert.deepEqual(data.targetVersions, game.targetVersions);
  assert.deepEqual(data.samples.map(({ kind, ids, state }) => ({ kind, ids, state })), plans(), 'Stale equipment cases');
  for (const row of data.samples.filter(r => r.kind === 'baseline' || r.kind === 'control')) {
    assert.deepEqual(row.effects, {}, 'Review unequipped control ' + row.state);
  }
  for (const { effects, limitation, unstable } of data.samples) {
    if (limitation) {
      assert(!effects && (limitation === 'Hook failed' || (limitation === 'Unstable readings' && unstable?.length)));
    } else {
      assert(effects && Object.entries(effects).every(([key, value]) =>
        Object.hasOwn(data.baseline, key) && Number.isFinite(value)));
    }
  }
}

// These pairs are evidence of situational changes, never passive Loadout stats.
function controlledChanges(data) {
  return data.samples.filter(row => row.kind === 'conditional').map(row => {
    const base = data.samples.find(other => ['accessory', 'combination'].includes(other.kind) &&
      other.ids.length === row.ids.length && other.ids.every((id, i) => row.ids[i] === id));
    assert(base && base.effects && row.effects, 'Missing control for ' + row.ids[0]);
    const before = catalogDeltas(base.effects), after = catalogDeltas(row.effects);
    const changes = {};
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
      const delta = (after[key] ?? 0) - (before[key] ?? 0);
      if (delta) changes[key] = Number(delta.toFixed(4));
    }
    const condition = base.state === 'belowFullLife' ? 'fullLife' :
      base.state === 'gemsInactive' ? 'allGemsActive' : row.state;
    return { ids: row.ids, baseline: base.state, condition, changes };
  });
}

module.exports = { plans, review, normalize, validate, catalogDeltas, controlledChanges };
