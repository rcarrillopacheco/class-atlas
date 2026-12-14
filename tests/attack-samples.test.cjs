const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { openAtlas } = require('./support/atlas.cjs');
const { plan, normalize, verificationPlan, verify } = require('../scripts/attack-samples.cjs');
const samples = require('../data/game/attack-samples.json');
const audit = require('../scripts/audit-estimates.cjs');

const click = node => node.dispatchEvent(new Event('click'));
function enable(get) {
  const toggle = get('use-trials');
  toggle.checked = true;
  toggle.dispatchEvent(new Event('change'));
}

test('all per-hit IDs have a lab outcome without changing reviewed coverage', () => {
  const { totals, trials, byId } = audit();
  assert.equal(totals.reviewed,711);
  assert.equal(trials.tested,totals.perHit);
  assert.deepEqual(trials.bySize,{16:454,32:454,64:454});
  assert.equal(trials.available + trials.unavailable.length,trials.tested);
  for (const [id,record] of Object.entries(samples.records)) {
    assert.equal(byId[id].classification,'perHit');
    assert.deepEqual(byId[id].labSizes,[16,32,64].filter(size => Array.isArray(record.trials[size])));
  }
});

test('every recorded size projects finite base DPS or falls back to per-hit comparison', () => {
  const { loadout } = openAtlas();
  const createStatCalculator = require('node:vm').runInNewContext(
    fs.readFileSync(require.resolve('../src/loadout/stats.js'),'utf8') + '\ncreateStatCalculator',
    { createAttackSimulation:require('../src/loadout/simulation.js').createAttackSimulation });
  for (const size of [16,32,64]) {
    const calc = createStatCalculator(loadout,undefined,() => size,() => true);
    for (const [name,{trial}] of Object.entries(loadout.weapons)) {
      if (!trial) continue;
      const rows = trial.trials[size];
      const result = calc.finalStats({name},null,{},trial.ammo);
      if (!Array.isArray(rows)) {
        assert.equal(result.estimate,null,name);
        assert.equal(result.hitsPerSecond,null,name);
        continue;
      }
      const expected = rows.reduce((sum,row) => sum + row[1],0) / 30 * result.critMultiplier;
      assert(Math.abs(result.estimate - expected) < 1e-7,name);
    }
  }
});

test('trial imports isolate misses and errors and reject mismatched plans', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'atlas-trials-'));
  t.after(() => fs.rmSync(dir,{ recursive:true, force:true }));
  const base = path.join(dir,'trial');
  const { records, ...header } = samples;
  const input = plan({ MagicMissile:records.MagicMissile });
  const lines = input.split('\n').map((row,i) => row + (i === 3 ? '|0|0' : i === 8 ? '|error|test' : '|1|10'));
  fs.writeFileSync(base+'.json',JSON.stringify(header));
  fs.writeFileSync(base+'.txt',input);
  fs.writeFileSync(base+'.log',lines.join('\n'));
  normalize(base);
  assert.deepEqual(require(base+'-candidate.json').records.MagicMissile.trials,
    {16:'miss',32:[[1,10],[1,10],[1,10]],64:'error'});
  fs.writeFileSync(base+'.log',lines.reverse().join('\n'));
  assert.throws(() => normalize(base),/Unexpected attack sample/);
});

test('extended checks compare unadjusted hits to life lost and isolate the trial duration', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'atlas-verification-'));
  t.after(() => fs.rmSync(dir,{ recursive:true, force:true }));
  const base = path.join(dir,'trial');
  const { records, ...header } = samples;
  const input = verificationPlan(records);
  const rows = input.split('\n').map(line => line + '|2|200|300|300');
  assert.equal(rows.length,60);
  fs.writeFileSync(base+'.json',JSON.stringify({...header, seconds:30}));
  fs.writeFileSync(base+'.txt',input);
  fs.writeFileSync(base+'.log',rows.join('\n'));
  assert.equal(Object.values(verify(base,records))[0].thirtySeconds,7);
  assert.throws(() => normalize(base));
  rows[0] = rows[0].replace(/300$/, '301');
  fs.writeFileSync(base+'.log',rows.join('\n'));
  assert.throws(() => verify(base,records),/life loss/);
});

test('lab comparisons opt in, scale damage and crits, and persist target size', () => {
  const store = new Map();
  const env = { localStorage:{getItem:k => store.get(k),setItem:(k,v) => store.set(k,v)} };
  const { get, select, loadout } = openAtlas(undefined,env);
  click(get('view-loadout'));
  select('loadout-weapon','Magic Missile');
  assert.match(get('estimate').textContent,/damage per hit/);
  assert.match(get('target-summary').textContent,/137\.5 before crits.*Three 10-second runs/);
  enable(get);
  assert.match(get('estimate').textContent,/^143 DPS · lab/);
  select('loadout-modifier',loadout.modifiers.find(m => m.name === 'Mythical').id);
  assert(parseInt(get('estimate').textContent) > 145);
  select('loadout-modifier','');
  select('loadout-weapon','Slime Staff');
  assert.match(get('estimate').textContent,/^32 DPS/);
  click(get('target-buttons').children[0]);
  assert.match(get('estimate').textContent,/^28 DPS · lab · 16 px/);
  assert.equal(openAtlas(undefined,env).get('estimate').textContent,get('estimate').textContent);
});

test('mismatched ammo falls back to damage per hit and switching attacks restores lab comparisons', () => {
  const { get, select } = openAtlas();
  click(get('view-loadout'));
  select('loadout-weapon','Pew-matic Horn');
  assert.equal(get('use-trials').disabled,true);
  select('loadout-ammo','MusketBall');
  assert.equal(get('use-trials').disabled,false);
  enable(get);
  assert.match(get('estimate').textContent,/DPS · lab/);
  select('loadout-ammo','MeteorShot');
  assert.match(get('estimate').textContent,/damage per hit/);
  select('loadout-weapon','Art Attack');
  assert.equal(get('use-trials').disabled,false);
  assert.match(get('target-summary').textContent,/circle every 90 ticks/);
  assert.match(get('estimate').textContent,/DPS · lab/);
  select('loadout-weapon',"Ares' Exoskeleton");
  assert.match(get('target-summary').textContent,/one plasma cannon/);
  select('loadout-weapon','Universe Splitter');
  assert.match(get('target-summary').textContent,/30-second check averaged 31200 DPS/);
  click(get('target-buttons').children[0]);
  assert.doesNotMatch(get('target-summary').textContent,/30-second check/);
});
