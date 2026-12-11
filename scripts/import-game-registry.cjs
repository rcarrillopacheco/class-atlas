// Format a dedicated-server export for review, with one record per line.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { root, targetVersions } = require('./catalog.cjs');

const raw = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const target = { terraria: raw.terraria.replace(/^v/, ''), calamity: raw.mods.CalamityMod };
assert.deepEqual(target, targetVersions, 'The loaded game must match data/versions.json');
assert.deepEqual(Object.keys(raw.mods).sort(), ['AtlasExport', 'CalamityMod', 'CalamityModMusic', 'ModLoader']);
const ids = new Set(raw.items.map(item => item.id));
assert(raw.items.length && ids.size === raw.items.length && raw.recipes.length, 'Incomplete registry');
for (const group of Object.values(raw.groups)) assert(group.members.every(id => ids.has(id)));
for (const recipe of raw.recipes) {
  assert(ids.has(recipe.result) && recipe.ingredients.every(item => ids.has(item.id)));
  assert(recipe.groups.every(name => Object.hasOwn(raw.groups, name)));
}
const rows = entries => entries.map(entry => '    ' + JSON.stringify(entry)).join(',\n');
const groups = Object.entries(raw.groups).sort(([a], [b]) => a.localeCompare(b, 'en'));
const output = [
  '{', '  "targetVersions": ' + JSON.stringify(target) + ',',
  '  "mods": ' + JSON.stringify(raw.mods) + ',',
  '  "items": [', rows(raw.items), '  ],',
  '  "groups": {', groups.map(([id, group]) => '    ' + JSON.stringify(id) + ': ' + JSON.stringify(group)).join(',\n'), '  },',
  '  "recipes": [', rows(raw.recipes), '  ]', '}', ''
].join('\n');
const destination = path.join(root, 'data/game/registry.json');
fs.mkdirSync(path.dirname(destination), { recursive: true });
fs.writeFileSync(destination + '.tmp', output);
fs.renameSync(destination + '.tmp', destination);
console.log('Imported ' + ids.size + ' items and ' + raw.recipes.length + ' recipes.');
