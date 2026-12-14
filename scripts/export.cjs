const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { root } = require('./catalog.cjs');
const work = path.join(root, 'reference/game-files/export-work');
const cwd = path.join(work, 'run');
const args = ['tModLoader.dll', '-server', '-nosteam', '-tmlsavedirectory', path.join(work, 'profile'),
  '-savedirectory', path.join(work, 'save')];
function run(extra, output = '', effects = '', gear = '', attacks = '') {
  execFileSync(path.join(cwd, 'dotnet/dotnet.exe'), [...args, ...extra], {
    cwd, stdio: ['ignore', 'inherit', 'inherit'], timeout: 600000,
    env: { ...process.env, CLASS_ATLAS_ATTACKS: attacks, CLASS_ATLAS_EXPORT: output, CLASS_ATLAS_EFFECTS: effects, CLASS_ATLAS_GEAR: gear,
      CLASS_ATLAS_VERIFY_ATTACKS: process.argv.includes('--verify') ? '1' : '',
      CLASS_ATLAS_UTILITY: gear ? require('./catalog.cjs').readJson('data/equipment/utility-tools.json').join(',') : '' }
  });
}
run(['-build', path.join(root, 'tools/AtlasExport')]);
if (process.argv.includes('--attacks')) {
  const fs = require('node:fs');
  const { plan, normalize, verify, verificationPlan } = require('./attack-samples.cjs');
  const checking = process.argv.includes('--verify');
  const { records } = require('./catalog.cjs').readJson('data/game/attack-samples.json');
  const file = path.join(fs.mkdtempSync(path.join(work,'attacks-')), 'trial');
  fs.writeFileSync(file + '.txt', checking ? verificationPlan(records) : plan(records));
  run(['-language','en-US'], '', '', '', file);
  if (checking) {
    console.table(verify(file,records));
    console.log('Review', file + '-checks.json');
  } else {
    normalize(file);
    console.log('Review', file + '-candidate.json');
  }
} else if (process.argv.includes('--gear')) {
  const dir = require('node:fs').mkdtempSync(path.join(work, 'gear-'));
  console.log('Gear directory:',dir);
  run(['-language', 'en-US'], '', '', dir);
} else if (process.argv.includes('--effects')) {
  const fs = require('node:fs');
  const dir = fs.mkdtempSync(path.join(work, 'effects-'));
  const plans = require('./measure-effects.cjs').plans();
  fs.writeFileSync(path.join(dir, 'plans.json'), JSON.stringify(plans));
  console.log('Disposable equipment test:', dir);
  run(['-language', 'en-US', '-ip', '127.0.0.1', '-noupnp', '-world', path.join(dir, 'lab.wld'),
    '-autocreate', '2', '-seed', '184720', '-difficulty', '0'], '', dir);
  require('./measure-effects.cjs').review(dir, plans);
} else run(['-language', 'en-US'], path.join(work, 'candidate.json'));
