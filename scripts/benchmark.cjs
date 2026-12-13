const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { root } = require('./catalog.cjs');
const game = require('../data/game/registry.json');
const work = path.join(root, 'reference/game-files/export-work');
const cwd = path.join(work, 'run');
const exe = path.join(cwd, 'dotnet/dotnet.exe');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

function launch(dir, args, variables, server = true) {
  execFileSync(exe, ['tModLoader.dll', ...(server ? ['-server', '-nosteam'] : []),
    '-tmlsavedirectory', path.join(dir, 'profile'), '-savedirectory', path.join(dir, 'save'),
    '-language', 'en-US', ...args], {
    cwd, windowsHide: true, timeout: 600000, stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, CLASS_ATLAS_EXPORT: '', CLASS_ATLAS_EFFECTS: '', CLASS_ATLAS_PREPARE: '',
      CLASS_ATLAS_BENCHMARK: '', ...variables }
  });
}

function verify(dir) {
  const info = read(path.join(dir, 'prepared.json'));
  assert.deepEqual(info.mods, game.mods);
  assert.equal(info.terraria.replace(/^v/, ''), game.targetVersions.terraria);
  assert.equal(info.world, 'AtlasLab');
  for (const file of ['Players/AtlasLab.plr', 'Worlds/AtlasLab.wld']) {
    assert(fs.statSync(path.join(dir, 'profile', file)).size > 0, file);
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
  console.log('Prepared', path.basename(dir));
}

if (process.argv[2] === 'prepare') prepare();
else console.log('npm run benchmark -- prepare');
