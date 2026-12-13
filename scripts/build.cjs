const fs = require('node:fs');
const path = require('node:path');
const { root, readJson, registry, versions } = require('./catalog.cjs');
const { loadEquipment } = require('./build/equipment.cjs');
const { loadCrafting } = require('./build/crafting.cjs');
const { loadLoadout } = require('./build/loadout.cjs');
const { renderPage } = require('./build/page.cjs');

const phases = readJson('data/phases.json');
const classes = loadEquipment(phases, registry);
const crafting = loadCrafting(classes);
const loadout = loadLoadout(phases, classes);
const catalog = { phases, classes, crafting, loadout, registry, versions, guide: readJson('data/progression/guide.json') };
const html = renderPage(catalog);

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, {recursive:true});
fs.writeFileSync(path.join(dist, 'Class Atlas.html'), html);
console.log('Built Class Atlas for ' + Object.keys(catalog.classes).join(', ') + ' (' + Buffer.byteLength(html) + ' bytes).');
const recipeCount = Object.values(crafting.recipes).flat().length;
const iconCount = Object.values(crafting.materials).filter(entry => entry.sprite).length;
console.log('Embedded ' + recipeCount + ' recipes for ' + Object.keys(crafting.recipes).length + ' weapons, using ' +
  Object.keys(crafting.materials).length + ' materials and stations (' + iconCount + ' with icons).');
console.log('Embedded loadout stats for ' + Object.keys(loadout.weapons).length + ' weapons, ' + Object.keys(loadout.armor).length +
  ' armor entries, ' + loadout.modifiers.length + ' modifiers and ' + loadout.accessories.length + ' accessories.');
