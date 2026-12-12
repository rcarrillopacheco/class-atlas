const assert = require('node:assert/strict');
const { resolve, indexRoutes } = require('../src/shared/progression.js');

function guideRoutes(game, index, guide, difficulty = 'Classic') {
  const items = new Set(game.items.map(i => i.id));
  const npcs = new Set(game.npcs.map(i => i.id));
  for (const [id, { tools }] of Object.entries(guide.mining)) {
    assert(items.has(id), id);
    for (const tool of tools) assert(items.has(tool), tool);
  }
  for (const id of Object.values(guide.resources).flat()) assert(items.has(id), id);
  for (const id of Object.values(guide.encounters).flat()) assert(npcs.has(id), id);
  return indexRoutes(index, guide, difficulty);
}

module.exports = { resolve, guideRoutes };
