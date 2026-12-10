const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const { root } = require('../catalog.cjs');

function inlineSprite(file, id) {
  assert(/^assets\/sprites\/[a-z]+\/[a-z0-9-]+\.(gif|webp|png)$/.test(file), 'Bad sprite path for ' + id);
  const bytes = fs.readFileSync(path.join(root, file));
  return 'data:image/' + path.extname(file).slice(1) + ';base64,' + bytes.toString('base64');
}

module.exports = { inlineSprite };
