const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { root } = require('./catalog.cjs');
const game = require('../data/game/registry.json');
const { ids, inputs: paths, fingerprint, checkTrial, summarize, coverage } = require('./benchmark-results.cjs');
const work = path.join(root, 'reference/game-files/export-work');
const cwd = path.join(work, 'run');
const exe = path.join(cwd, 'dotnet/dotnet.exe');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function inputs(dir) {
  return Object.fromEntries(paths.map(file => {
    const base = file.endsWith('.dll') ? cwd : path.join(dir, 'profile', file.endsWith('.tmod') ? 'Mods' : '');
    return [file, createHash('sha256').update(fs.readFileSync(path.join(base, file))).digest('hex')];
  }));
}

function stamp(dir) {
  fs.writeFileSync(path.join(dir, 'inputs.json'), JSON.stringify(inputs(dir), null, 2));
  fs.writeFileSync(path.join(dir, 'protocol.txt'), fingerprint);
}

function launch(dir, args, variables, server = true) {
  execFileSync(exe, ['tModLoader.dll', ...(server ? ['-server', '-nosteam'] : []),
    '-tmlsavedirectory', path.join(dir, 'profile'), '-savedirectory', path.join(dir, 'save'),
    '-language', 'en-US', ...args], {
    cwd, windowsHide: server, timeout: 600000, stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, CLASS_ATLAS_EXPORT: '', CLASS_ATLAS_EFFECTS: '', CLASS_ATLAS_PREPARE: '',
      CLASS_ATLAS_BENCHMARK: '', ...variables }
  });
}

function verify(dir) {
  const info = read(path.join(dir, 'prepared.json'));
  assert.deepEqual(info.mods, game.mods);
  assert.equal(info.terraria.replace(/^v/, ''), game.targetVersions.terraria);
  assert.equal(info.world, 'AtlasLab');
  for (const [folder, extension] of [['Players', '.plr'], ['Worlds', '.wld']]) {
    const location = path.join(dir, 'profile', folder);
    const files = fs.readdirSync(location).filter(f => f.endsWith(extension));
    assert.deepEqual(files, ['AtlasLab' + extension], 'Expected only the disposable save in ' + folder);
    assert(fs.statSync(path.join(location, files[0])).size > 0);
  }
}

function prepare() {
  const dir = fs.mkdtempSync(path.join(work, 'benchmark-'));
  console.log('Isolated benchmark:', dir);
  const mods = path.join(dir, 'profile/Mods');
  fs.mkdirSync(mods, { recursive: true });
  fs.mkdirSync(path.join(dir, 'profile/Worlds'));
  fs.mkdirSync(path.join(dir, 'profile/Players'));
  for (const file of ['CalamityMod.tmod', 'CalamityModMusic.tmod', 'enabled.json']) {
    fs.copyFileSync(path.join(work, 'profile/Mods', file), path.join(mods, file));
  }
  launch(dir, ['-build', path.join(root, 'tools/AtlasExport')], {});
  launch(dir, ['-ip', '127.0.0.1', '-noupnp', '-world', path.join(dir, 'profile/Worlds/AtlasLab.wld'),
    '-worldname', 'AtlasLab', '-autocreate', '2', '-seed', '184720', '-difficulty', '0'],
  { CLASS_ATLAS_PREPARE: dir });
  verify(dir);
  stamp(dir);
  console.log('Prepared', path.basename(dir));
}

function run(name, selected, count) {
  assert(/^benchmark-[a-zA-Z0-9]{6}$/.test(name) && selected.every(id => ids.includes(id)), 'Use a prepared directory and a supported pilot ID');
  const dir = path.join(work, name);
  assert.equal(fs.realpathSync(dir), dir);
  verify(dir);
  if (!count) {
    assert(!fs.readdirSync(dir).some(file => /-\d+\.json$/.test(file)), 'Prepare a fresh profile for a different protocol');
    const trial = path.join(dir, 'trial.json');
    if (fs.existsSync(trial)) {
      assert(read(trial).error, 'Review pending successful trial before rebuilding');
      fs.renameSync(trial, path.join(dir, 'failed-' + Date.now() + '.log'));
    }
    launch(dir, ['-build', path.join(root, 'tools/AtlasExport')], {});
    stamp(dir);
    return;
  }
  assert.equal(fs.readFileSync(path.join(dir, 'protocol.txt'), 'utf8'), fingerprint, 'Prepare a new isolated profile');
  const hashes = read(path.join(dir, 'inputs.json'));
  assert.deepEqual(inputs(dir), hashes, 'Benchmark files changed. Prepare a new profile');
  const pending = [];
  const file = key => path.join(dir, key + '.json');
  for (const id of selected) for (let i = 1; i <= count; i++) {
    const key = id + '-' + i;
    if (!fs.existsSync(file(key))) pending.push(key);
    else checkTrial(id, read(file(key)), i);
  }
  if (pending.length) {
    const config = path.join(dir, 'profile/config.json');
    const preferences = fs.existsSync(config) ? read(config) : {};
    fs.writeFileSync(config, JSON.stringify({ ...preferences, ThrottleWhenInactive: false,
      SeenFirstLaunchModderWelcomeMessage: true, AutoPause: false, AutoSave: false,
      Fullscreen: false, SoundVolume: 0, MusicVolume: 0, AmbientVolume: 0 }, null, 2));
    if (fs.existsSync(file('trial'))) {
      assert(read(file('trial')).error);
      fs.renameSync(file('trial'), path.join(dir, 'failed-' + Date.now() + '.log'));
    }
    try {
      launch(dir, ['-skipselect'], { CLASS_ATLAS_BENCHMARK: dir, CLASS_ATLAS_CASES: JSON.stringify(pending) }, false);
    } catch (error) {
      if (fs.existsSync(file('trial'))) console.error(read(file('trial')));
      throw error;
    }
    if (fs.existsSync(file('trial'))) throw new Error('Trial stopped: ' + read(file('trial')).error);
  }
  for (const id of selected) {
    const trials = Array.from({ length: count }, (_, i) => read(file(id + '-' + (i + 1))));
    trials.forEach((record, i) => console.log(id, 'trial', i + 1, checkTrial(id, record, i + 1), 'DPS'));
    if (count !== 5) continue;
    const summary = summarize(id, trials);
    assert.deepEqual(inputs(dir), hashes, 'Benchmark files changed during the run');
    fs.writeFileSync(path.join(dir, id + '-candidate.json'), JSON.stringify({ fingerprint, hashes, trials, summary }, null, 2));
    console.log('Candidate for review', summary);
  }
}

const [command, name, id] = process.argv.slice(2);
if (!command || command === 'status') {
  const { registry, readEquipment } = require('./catalog.cjs');
  const { measured, reasons, gaps } = coverage(Object.keys(registry).flatMap(key => readEquipment(key, 'weapons')));
  console.log('Reviewed measurements:', measured.length, measured.join(', '));
  for (const [key, items] of Object.entries(gaps)) console.log(items.length, reasons[key]);
  console.log('For a local pilot, see docs/benchmarks.md');
}
else if (command === 'prepare') prepare();
else if (command === 'rebuild') run(name, [], 0);
else if (command === 'pilot' || command === 'run') run(name, id === 'all' ? ids : [id], command === 'pilot' ? 1 : 5);
else console.log('npm run benchmark -- prepare | rebuild <directory> | pilot|run <directory> WoodenSword|IronBroadsword|all');
