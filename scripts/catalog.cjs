const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const versions = JSON.parse(read('data/versions.json'));
const { targetVersions } = versions;
for (const game of ['terraria', 'calamity']) {
  assert(/^\d+(?:\.\d+){2,3}$/.test(targetVersions[game]), 'Invalid target version for ' + game);
}
function readJson(file) {
  const data = JSON.parse(read(file));
  assert.deepEqual(data.targetVersions, targetVersions, file + ' must target the releases in data/versions.json');
  if (file.startsWith('data/crafting/') || file.startsWith('data/loadout/')) {
    const { about, targetVersions: target, ...records } = data;
    const digest = createHash('sha256').update(JSON.stringify(records)).digest('hex');
    assert.equal(digest, versions.wikiImports[file], file + ' changed. Review the wiki changes for the target releases, then record SHA-256 ' + digest + ' in data/versions.json.');
  }
  return data.entries ?? data;
}
const readOptionalJson = file => Object.hasOwn(versions.wikiImports, file) || fs.existsSync(path.join(root, file)) ? readJson(file) : {};
const registry = readJson('data/classes.json');
const damageTypes = new Set(['melee', 'ranged', 'magic', 'summon', 'rogue', 'average']);
const origins = ['Terraria', 'Calamity'];

function readEquipment(id, kind) {
  if (id === 'classless' && kind === 'armor') {
    // All classes contribute. Reuse the first existing acquisition note for each set.
    const shared = new Map();
    for (const key of Object.keys(registry)) if (key !== id) {
      for (const row of readEquipment(key, kind)) if (!shared.has(row.name)) shared.set(row.name, row);
    }
    return [...shared.values()];
  }
  return readJson('data/equipment/' + id + '/' + kind + '.json');
}
const readSharedArmor = () => readJson('data/equipment/armor.json');

module.exports = { root, read, readJson, readOptionalJson, versions, targetVersions, registry, damageTypes, origins, readEquipment, readSharedArmor };
