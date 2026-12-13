const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const { root } = require('../catalog.cjs');

function inlineSprite(file, id) {
  assert(/^assets\/sprites\/[a-z]+\/[a-z0-9-]+\.(gif|webp|png)$/.test(file), 'Bad sprite path for ' + id);
  const bytes = fs.readFileSync(path.join(root, file));
  // Some imported files have a PNG filename but contain WebP data.
  const signature = bytes.toString('ascii', 0, 12);
  const format = bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' ? 'png' :
    /^GIF8[79]a/.test(signature) ? 'gif' :
    signature.startsWith('RIFF') && signature.endsWith('WEBP') ? 'webp' : null;
  assert(format, 'Invalid sprite for ' + id);
  return 'data:image/' + format + ';base64,' + bytes.toString('base64');
}

module.exports = { inlineSprite };
