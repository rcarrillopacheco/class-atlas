const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { root } = require('./catalog.cjs');
const work = path.join(root, 'reference/game-files/export-work');
const cwd = path.join(work, 'run');
const args = ['tModLoader.dll', '-server', '-nosteam', '-tmlsavedirectory', path.join(work, 'profile'),
  '-savedirectory', path.join(work, 'save')];
function run(extra, output = '') {
  execFileSync(path.join(cwd, 'dotnet/dotnet.exe'), [...args, ...extra], {
    cwd, stdio: 'inherit', env: { ...process.env, CLASS_ATLAS_EXPORT: output }
  });
}
run(['-build', path.join(root, 'tools/AtlasExport')]);
run(['-language', 'en-US'], path.join(work, 'candidate.json'));
