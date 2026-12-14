const test = require('node:test');
const assert = require('node:assert/strict');
const { openAtlas, walk } = require('./support/atlas.cjs');
const { createAttackSimulation, simulatedMeanHit, simulatedHitCount, targetSizes } = require('../src/loadout/simulation.js');
const { classifyWeapons } = require('../scripts/build/estimates.cjs');

const click = node => node.dispatchEvent(new Event('click'));
const text = node => walk(node).map(n => n.textContent).filter(Boolean).join(' ');
const staff = 'Snowstorm Staff';

test('snowflake cohorts respect local hit and burst cooldowns, including delayed stars', () => {
  const { loadout } = openAtlas();
  const profile = loadout.weapons[staff].simulation;
  const run = createAttackSimulation();
  const large = run(profile, 64, 7, 70, 1);
  // A first hit before tick 40 leaves room for seven contacts and two volleys.
  assert.equal(large.hits, 7 * large.casts);
  assert.equal(large.volleys, 2 * large.casts);
  assert.equal(large.stars, 6 * large.casts);
  assert.equal(large.ticks, 2100);
  assert.equal(simulatedMeanHit(large, 39, 1), (7 * 39 + 6 * 19) / 13);
  assert.equal(simulatedMeanHit(large, 39, 1, 40), (7 * 19 + 6) / 13);
  assert.strictEqual(run(profile, 64, 7, 70, 1), large);
  for (const size of targetSizes) {
    for (const [speed, ticks] of [[7,70],[7,63],[8.4,70],[6.3,77]]) {
      const sample = run(profile, size, speed, ticks, 1);
      assert.equal(sample.ticks, sample.casts * ticks);
      assert(sample.hits > 0 && sample.hits <= sample.casts * 7);
      assert(sample.volleys <= sample.casts * 2 && sample.stars <= sample.volleys * 3);
      assert.deepEqual(sample, createAttackSimulation()(profile, size, speed, ticks, 1));
    }
  }
});

test('packaged staff estimates follow size, modifier, defense, undo and persisted builds', () => {
  const store = new Map();
  const env = { localStorage: { getItem:k => store.get(k), setItem:(k,v) => store.set(k,v) } };
  const { get, select, loadout } = openAtlas(undefined, env);
  click(get('view-loadout'));
  select('loadout-class', 'mage');
  select('loadout-weapon', staff);
  assert.equal(get('pilot-target').hidden, false);
  assert.match(get('estimate').textContent, /^249 DPS · 32 px/);
  assert.match(text(get('loadout-result')), /111 star hits at 19 damage/);
  assert.match(get('compare-note').textContent, /estimated damage per second/);
  const buttons = get('target-buttons').children;
  click(buttons[0]);
  assert.match(get('estimate').textContent, /^198 DPS · 16 px/);
  click(buttons[2]);
  assert.equal(buttons[2].getAttribute('aria-pressed'), 'true');
  assert.match(get('estimate').textContent, /^345 DPS · 64 px/);
  click(get('scenario'));
  const defense = walk(get('plan-body')).find(n => n.type === 'number');
  defense.value = '40';
  defense.dispatchEvent(new Event('change'));
  assert.match(text(get('plan-body')), /123.91 estimated DPS/);
  click(get('plan-close'));
  click(get('undo'));
  assert.equal(get('target-size').value, '16');
  click(buttons[1]);
  select('loadout-modifier', loadout.modifiers.find(m => m.name === 'Mythical').id);
  assert.match(get('estimate').textContent, /^340 DPS/);
  assert.match(text(get('loadout-result')), /every 63 ticks/);
  assert.match(text(get('loadout-result')), /star hits at 22 damage/);
  click(buttons[2]);
  const restored = openAtlas(undefined, env);
  assert.equal(restored.get('estimate').textContent, get('estimate').textContent);
  assert.equal(restored.get('target-size').value, '64');
  select('loadout-weapon', 'Magic Missile');
  assert.equal(get('trial-option').hidden, false);
  assert.match(get('estimate').textContent, /damage per hit/);
});

test('standard yoyos count eligible contacts in projectile updates, independent of item uses', () => {
  const { classes, loadout, get, select } = openAtlas();
  click(get('view-loadout'));
  select('loadout-class', 'melee');
  const run = createAttackSimulation();
  const profiles = [
    // Top speed, updates per tick, cooldown in updates, contacts per second.
    ['Wooden Yoyo',14,1,20,3], ['Rally',20,1,20,3], ['Amazon',20,1,20,3],
    ['Artery',22,1,20,3], ['Malaise',22,1,20,3], ['Code 1',25,2,30,4],
    ['Cascade',28,2,30,4,'On Fire!'], ['Valor',36,2,30,4],
    ['Amarok',28,2,24,5,'Frostbite'], ['Chik',32,2,24,5], ['Format:C',36,2,24,5],
    ['Gradient',36,2,24,5], ['Hel-Fire',42,3,36,5,'Hellfire'],
    ["Red's Throw",42,3,36,5], ['Valkyrie Yoyo',42,3,36,5], ['Code 2',42,2,24,5],
    ['Yelets',36,2,24,5], ['Kraken',54,3,30,6], ['The Eye of Cthulhu',36,2,24,5]
  ];
  const yoyos = classes.melee.weapons.filter(w => w.kind === 'Yoyo');
  const simulated = yoyos.filter(w => !loadout.weapons[w.name].simulation?.attack);
  assert.deepEqual(simulated.map(w => w.name).sort(), profiles.map(([name]) => name).sort());
  for (const [name, speed, updates, cooldown, rate, excluded] of profiles) {
    const stats = loadout.weapons[name];
    assert.deepEqual(stats.simulation, { type:'yoyo', speed, updates, cooldown }, name);
    select('loadout-weapon', name);
    assert.equal(get('pilot-target').hidden, false, name);
    assert.match(get('compare-note').textContent, /estimated damage per second/);
    const details = text(get('loadout-result'));
    assert.match(details, /Held continuously/);
    assert.match(details, /RebalanceYoyo/);
    if (excluded) assert.ok(details.includes('Not counted: Damage over time from ' + excluded), name);
    for (const size of targetSizes) {
      select('target-size', String(size));
      const sample = run(stats.simulation, size, stats.velocity, stats.useTime, 1);
      assert.equal(sample.hits, rate * 5, name);
      assert.equal(sample.hits * 60 / sample.ticks, rate);
      const dps = Math.round(stats.damage * (1 + stats.crit/100) * rate);
      assert.ok(get('estimate').textContent.startsWith(dps + ' DPS · ' + size + ' px'), name);
    }
  }
  select('loadout-weapon', 'Flying Knife');
  assert.equal(get('trial-option').hidden, false);
  assert.match(get('compare-note').textContent, /damage per hit/);
});

test('all special yoyos show their simulated contacts at each target size in the packaged app', () => {
  const { classes, loadout, get, select } = openAtlas();
  const yoyos = classes.melee.weapons.filter(w => w.kind === 'Yoyo');
  assert.equal(yoyos.length, 39);
  const run = createAttackSimulation();
  click(get('view-loadout'));
  select('loadout-class', 'melee');
  for (const { name } of yoyos) {
    const stats = loadout.weapons[name];
    assert.equal(stats.timing, 'simulation', name);
    if (!stats.simulation.attack) continue;
    select('loadout-weapon', name);
    for (const size of targetSizes) {
      select('target-size', String(size));
      const args = [stats.simulation, size, stats.velocity, stats.useTime, 1];
      const sample = run(...args);
      assert.deepEqual(sample, createAttackSimulation()(...args), name);
      const count = simulatedHitCount(sample);
      assert.ok(count > 0 && sample.ticks > 0, name);
      const dps = simulatedMeanHit(sample, stats.damage, 1 + stats.crit/100) * count * 60 / sample.ticks;
      assert.ok(get('estimate').textContent.startsWith(Math.round(dps) + ' DPS · ' + size + ' px'), name);
      assert.equal(get('pilot-target').hidden, false, name);
      assert.match(get('compare-note').textContent, /estimated damage per second/);
      const details = text(get('loadout-result'));
      assert.ok(details.includes(stats.projectilePattern), name);
      for (const part of sample.extras) assert.ok(details.includes(part.label), name);
      if (stats.extraDamage) assert.ok(details.includes(stats.extraDamage), name);
    }
  }
});

test('secondary yoyo attacks use their own intervals, paths and shared immunity', () => {
  const { loadout } = openAtlas(), run = createAttackSimulation();
  const sample = (name, size = 32) => {
    const s = loadout.weapons[name];
    return run(s.simulation, size, s.velocity, s.useTime, 1);
  };
  const count = (s, label) => s.extras.filter(p => p.label === label).reduce((n,p) => n + p.count, 0);
  for (const [name, period, share] of [
    ['Air Spinner',61,.25], ['Aorta',181,.25], ["The God's Gambit",31,.75], ['Shimmerspark',121,1]
  ]) {
    const s = sample(name);
    assert.equal(s.extras[0].count, Math.floor(720/period) - Math.floor(120/period), name);
    assert.equal(s.extras[0].share, share, name);
  }
  assert.equal(count(sample('Terrarian'),'Beams'), 150);
  assert.equal(count(sample('The Microwave'),'Microwave aura'), 30);
  assert.equal(count(sample('Fault Line'),'Explosions'), sample('Fault Line').hits);
  assert.equal(count(sample('The Obliterator'),'Dash hits'), 3);
  assert.equal(count(sample('Burning Revelation'),'Holy stars'), 48);
  assert.equal(count(sample('The Oracle'),'Lightning aura'), 25);
  assert.equal(count(sample('Ozzathoth'),'Cosmic orbs') > 0, true);
  assert.ok(Math.abs(count(sample('Ozzathoth'),'Orb strikes') - 900*55/72) < 1e-6);
  assert.ok(Math.abs(count(sample('Hive-Five'),'Bee hits') - 20*2/3) < 1e-6);
  assert.equal(sample('Pandemic').extras.length, 0);
  assert.equal(loadout.weapons['Sulphurous Grabber'].simulation.cooldown, 24);
  for (const name of ['Riptide','Sulphurous Grabber','Smoking Comet','Yin-Yo','The Oracle','Ozzathoth']) {
    assert.ok(simulatedHitCount(sample(name,16)) < simulatedHitCount(sample(name,64)), name);
  }
  for (const size of targetSizes) {
    const saw = sample('Lacerator', size);
    assert.equal(saw.hits + count(saw,'Saw hits'), 50);
    assert.equal(count(sample('Quagmire',size),'Spore clouds'), 30);
  }
  assert.ok(count(sample('Lacerator',64),'Saw hits') > 0);
});

test('mixed damage applies rounding, penetration, crits and recovery per component', () => {
  const { loadout, get, select } = openAtlas();
  const run = createAttackSimulation();
  const s = loadout.weapons.Oblivion;
  const cycle = run(s.simulation, 32, s.velocity, s.useTime, 1);
  assert.equal(cycle.recovery, 300);
  assert.equal(cycle.ticks, 754);
  assert.equal(cycle.extras.find(p => p.alwaysCrit).share, 50);
  const mixed = { hits:1, extras:[
    { count:1, share:.8, parent:.5, penetration:100 },
    { count:1, share:50, alwaysCrit:true }
  ] };
  assert.equal(simulatedMeanHit(mixed, 35, 1.25, 60), ((5 + 13) * 1.25 + 1720 * 2) / 3);
  click(get('view-loadout'));
  select('loadout-class','melee');
  select('loadout-weapon','Oblivion');
  assert.match(text(get('loadout-result')), /5 seconds of recovery.*Final blast.*Always crits/);
  click(get('scenario'));
  const defense = walk(get('plan-body')).find(n => n.type === 'number');
  defense.value = '60';
  defense.dispatchEvent(new Event('change'));
  const dps = simulatedMeanHit(cycle, 35, 1.04, 60) * simulatedHitCount(cycle) * 60 / cycle.ticks;
  assert.ok(text(get('plan-body')).includes(Math.round(dps * 100) / 100 + ' estimated DPS'));
});

test('a saved yoyo build restores the target, modifier and direct DPS comparison', () => {
  const { loadout, get, select } = openAtlas();
  click(get('view-loadout'));
  select('loadout-class','melee');
  select('loadout-weapon','Hel-Fire');
  select('loadout-modifier',loadout.modifiers.find(m => m.name === 'Godly').id);
  click(get('target-buttons').children[0]);
  const body = get('plan-body');
  const press = label => click(walk(body).find(n => n.tag === 'button' && n.textContent === label));
  click(get('builds'));
  walk(body).find(n => n.placeholder === 'Build name').value = 'Godly Hel-Fire';
  press('Save current');
  click(get('plan-close'));
  click(get('target-buttons').children[2]);
  select('loadout-weapon','Hive-Five');
  click(get('builds'));
  assert.match(text(body), /Target size \(px\).*16/);
  press('Load');
  assert.match(get('estimate').textContent, /^256 DPS · 16 px/);
  assert.match(text(get('loadout-result')), /Godly Hel-Fire.*25 direct hits in 5 seconds/);
  assert.match(text(get('loadout-compare')), /Godly 47 9% 25 5.18 256/);
});

test('simulation requires explicit review, supported projectile behavior and a matching family', () => {
  const { loadout } = openAtlas();
  const classes = { melee: { weapons: [{ name:'Rally', gameId:'Rally', kind:'Yoyo' }] } };
  const stats = loadout.weapons.Rally;
  for (const patch of [{ reviewedFields:[] }, { simulation:{type:'yoyo',speed:0} },
    { simulation:{type:'yoyo',speed:20,attack:'HiveFive'} },
    { simulation:{type:'yoyo',speed:20,attack:'Rally'} },
    { simulation:{type:'snowstorm'} }, { hitLimit:3 }]) {
    assert.throws(() => classifyWeapons(classes,{ Rally:{ ...stats,...patch } }), /Review simulation/);
  }
});
