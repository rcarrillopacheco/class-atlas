const assert = require('node:assert/strict');
const fs = require('node:fs');
const { readJson } = require('./catalog.cjs');
const { game } = require('./build/game-items.cjs');

const sizes = [32,16,64], seeds = [42,184720,777];
const protocol = 2;
const inputs = {
  hold:'continuous use', once:'one use', pulse:'45 ticks on, 15 off',
  above:'aimed 128 px above target', place:'one use aimed 64 px behind player',
  circle:'110 px radius circle every 90 ticks', offset:'aimed 48 px beyond target, 100 ticks on, 80 off',
  charge:'95 ticks on, 25 off', burst:'110 ticks on, 90 off',
  mech:'mech laser mode after deployment', air:'one use with target 128 px above placement'
};
const configurations = {
  'CalamityMod/BrokenBiomeBlade':'Cold attunement',
  'CalamityMod/TrueBiomeBlade':'True Cold attunement',
  'CalamityMod/OmegaBiomeBlade':'Whirlwind attunement',
  'CalamityMod/AresExoskeleton':'one plasma cannon'
};
// These minions consume inventory bullets after summoning, outside Item.useAmmo.
const bulletSummons = new Set(['CalamityMod/BlackHawkRemote','CalamityMod/TacticalPlagueEngine','CalamityMod/CosmicViperEngine']);

function plan(records, widths = sizes) {
  const rows = [];
  for (const [id, { distance, mode, ammo }] of Object.entries(records)) {
    for (const size of widths) for (const seed of seeds) {
      rows.push([id,size,seed,ammo,mode,distance].join('|'));
    }
  }
  return rows.join('\n');
}

function readRun(path, seconds) {
  const meta = JSON.parse(fs.readFileSync(path + '.json','utf8'));
  assert.equal(meta.protocol, protocol);
  assert.equal(meta.seconds, seconds);
  assert.equal(meta.terraria, 'v' + game.targetVersions.terraria);
  assert.deepEqual(meta.mods, game.mods);
  const input = fs.readFileSync(path + '.txt','utf8').trim();
  const rows = fs.readFileSync(path + '.log','utf8').trim().split(/\r?\n/);
  const expected = input.split(/\r?\n/);
  assert.equal(rows.length, expected.length, 'Incomplete attack sample');
  for (const [index,line] of rows.entries()) {
    assert(line.startsWith(expected[index] + '|'), 'Unexpected attack sample at row ' + (index+1));
  }
  return { meta, rows, expected };
}

const averageDps = rows => rows.reduce((n,row) => n + row[1],0) / (10 * rows.length);

function verificationPlan(records) {
  const ranked = Object.entries(records).filter(([,r]) => Array.isArray(r.trials[32]))
    .sort(([,a],[,b]) => averageDps(b.trials[32]) - averageDps(a.trials[32]));
  return plan(Object.fromEntries(ranked.slice(0,20)),[32]);
}

function verify(path, records) {
  const { meta, rows } = readRun(path,30);
  const checks = { targetVersions:game.targetVersions, ...meta, rows };
  const report = summarizeChecks(checks,records);
  fs.writeFileSync(path+'-checks.json',JSON.stringify(checks,null,2)+'\n');
  return report;
}

function summarizeChecks(checks,records) {
  assert.equal(checks.protocol,protocol);
  assert.equal(checks.terraria,'v'+game.targetVersions.terraria);
  assert.deepEqual(checks.mods,game.mods);
  assert.equal(checks.seconds,30);
  const rows = checks.rows.map(line => line.split('|'));
  const expected = rows.map(row => row.slice(0,6).join('|'));
  assert.equal(expected.join('\n'), verificationPlan(records),'Refresh extended attack checks');
  const report = {};
  for (const row of rows) {
    const [id,,,,,,hits,total,raw,lost] = row;
    assert(row.length === 10 && [hits,total,raw,lost].every(value => /^[1-9]\d*$/.test(value)) && Number(raw) >= Number(total),id);
    assert.equal(raw,lost,'Hit events disagree with target life loss for ' + id);
    const result = report[id] ??= { tenSeconds:Math.round(averageDps(records[id].trials[32])), thirtySeconds:0 };
    result.thirtySeconds += Number(total);
  }
  for (const result of Object.values(report)) result.thirtySeconds = Math.round(result.thirtySeconds / (30 * seeds.length));
  return report;
}

function normalize(path) {
  const { meta, rows, expected } = readRun(path,10);
  const records = {};
  for (const line of rows) {
    const [id,size,seed,ammo,mode,distance,hits,damage] = line.split('|');
    const record = records[id] ??= { distance:Number(distance), mode, ammo, trials:{} };
    const group = record.trials[size] ??= [];
    assert.equal(Number(seed), seeds[group.length], id);
    if (hits === 'error') group.push(null);
    else {
      assert(/^\d+$/.test(hits) && /^\d+$/.test(damage), id);
      group.push([Number(hits),Number(damage)]);
    }
  }
  assert.equal(plan(records), expected.join('\n'), 'Unexpected trial plan');
  for (const record of Object.values(records)) {
    for (const size of sizes) {
      const group = record.trials[size];
      if (group.includes(null)) record.trials[size] = 'error';
      else if (group.some(([hits,damage]) => !hits || !damage)) record.trials[size] = 'miss';
    }
  }
  const lines = Object.entries(records).map(([id,record]) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(record));
  const header = { targetVersions:game.targetVersions, ...meta, seeds };
  fs.writeFileSync(path + '-candidate.json', JSON.stringify(header,null,2).slice(0,-2) +
    ',\n  "records": {\n' + lines.join(',\n') + '\n  }\n}\n');
}

function attachTrials(classes, weapons, ammunition) {
  const data = readJson('data/game/attack-samples.json');
  assert.deepEqual(data.targetVersions, game.targetVersions);
  assert.equal(data.terraria, 'v' + game.targetVersions.terraria);
  assert.deepEqual(data.mods, game.mods);
  assert.deepEqual(data.seeds, seeds);
  assert.equal(data.protocol, protocol);
  assert.equal(data.seconds, 10);
  const checks = summarizeChecks(readJson('data/game/attack-checks.json'),data.records);
  const seen = new Set();
  for (const { name,gameId } of Object.values(classes).flatMap(group => group.weapons)) {
    const record = data.records[gameId];
    if (!record) continue;
    seen.add(gameId);
    const stats = weapons[name];
    const { distance,ammo,mode,trials } = record;
    assert(stats.classification === 'perHit' && [32,48,96,160,256,384].includes(distance) &&
      Object.hasOwn(inputs,mode), 'Review attack sample for ' + name);
    if (bulletSummons.has(gameId)) assert.equal(ammo,'MusketBall');
    else assert(stats.usesAmmo ? ammunition[ammo]?.ammo === stats.usesAmmo : !ammo, name);
    for (const size of sizes) {
      const rows = trials[size];
      assert(['miss','error'].includes(rows) || (Array.isArray(rows) && rows.length === seeds.length &&
        rows.every(row => row.length === 2 && row.every(n => Number.isSafeInteger(n) && n > 0))), name);
    }
    stats.trial = { ...record, seconds:data.seconds, extendedDps:checks[gameId]?.thirtySeconds,
      input:[inputs[mode],configurations[gameId]].filter(Boolean).join(' · ') };
  }
  assert.equal(seen.size,Object.keys(data.records).length,'Orphaned attack samples');
}

module.exports = { plan, normalize, attachTrials, verificationPlan, verify };
