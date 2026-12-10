const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const readJson = file => JSON.parse(read(file));
const readOptionalJson = file => fs.existsSync(path.join(root, file)) ? readJson(file) : {};
const registry = readJson('data/classes.json');
const damageTypes = new Set(['melee', 'ranged', 'magic', 'summon', 'rogue']);
const origins = ['Terraria', 'Calamity'];

const readEquipment = (id, kind) => readJson('data/equipment/' + id + '/' + kind + '.json');
const readSharedArmor = () => readJson('data/equipment/armor.json');

module.exports = { root, read, readJson, readOptionalJson, registry, damageTypes, origins, readEquipment, readSharedArmor };
