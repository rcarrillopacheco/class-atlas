const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { openAtlas } = require('./support/atlas.cjs');
const { renderPage } = require('../scripts/build/page.cjs');
const { unpackCatalog } = require('../src/shared/unpack.js');
const { versions, registry, readJson } = require('../scripts/catalog.cjs');
const { loadEquipment } = require('../scripts/build/equipment.cjs');
const { loadCrafting } = require('../scripts/build/crafting.cjs');
const { loadLoadout } = require('../scripts/build/loadout.cjs');

const html = fs.readFileSync('dist/Class Atlas.html', 'utf8');
const encoded = page => page.match(/<script id="catalog"[^>]*>(.*?)<\/script>/s)[1];

test('the offline payload restores the display catalog without raw evidence', () => {
  const phases = readJson('data/phases.json');
  const classes = loadEquipment(phases, registry);
  const catalog = { phases, classes, registry, versions, guide: readJson('data/progression/guide.json'),
    crafting: loadCrafting(classes), loadout: loadLoadout(phases, classes) };
  const original = JSON.stringify(catalog);
  assert.deepEqual(unpackCatalog(JSON.parse(encoded(html))), JSON.parse(original));
  assert(Buffer.byteLength(encoded(html)) < Buffer.byteLength(original));
  assert.doesNotMatch(html, /<script[^>]+\bsrc=|<link[^>]+rel="stylesheet"|@import\s|url\(\s*["']?https?:/i);
  assert.doesNotMatch(encoded(html), /"weaponReviews":|"worldEffects":|"rawHtml":|"wikiText":/);
  const attack = '</script><script>alert("unsafe")</script><!-- APP -->$&';
  classes.mage.weapons[0].note = attack;
  const data = encoded(renderPage(catalog));
  assert(!data.includes('<'));
  assert.equal(unpackCatalog(JSON.parse(data)).classes.mage.weapons[0].note, attack);
});

test('every sprite is embedded once and the media type matches its bytes', () => {
  const images = encoded(html).match(/data:image\/[^"]+/g);
  const bytes = new Set();
  for (const image of images) {
    const [type, data] = image.split(',');
    const signature = Buffer.from(data, 'base64').subarray(0, 4).toString('hex');
    const format = { '89504e47': 'png', '47494638': 'gif', '52494646': 'webp' }[signature];
    assert.equal(type, 'data:image/' + format + ';base64');
    bytes.add(data);
  }
  assert.equal(bytes.size, images.length);
});

test('rapid filtering cancels stale equipment, material and picker batches', () => {
  const frames = new Map();
  let token = 0;
  const { get, select, names, classes } = openAtlas(undefined, {
    requestAnimationFrame(callback) { frames.set(++token, callback); return token; },
    cancelAnimationFrame(id) { frames.delete(id); }
  });
  function flush() {
    for (const [id, run] of frames) {
      frames.delete(id);
      run();
    }
  }
  assert(names().length > 0 && names().length < classes.mage.weapons.length);
  select('player-class', 'melee');
  select('query', 'Zenith', 'input');
  flush();
  assert.deepEqual(names(), ['Zenith']);
  select('query', '', 'input');
  flush();
  assert.equal(names().length, classes.melee.weapons.length + classes.melee.armor.length);
  get('view-crafting').dispatchEvent(new Event('click'));
  assert.equal(get('material-list').getAttribute('aria-busy'), 'true');
  select('material-query', 'Gold Bar', 'input');
  flush();
  assert.equal(get('material-list').getAttribute('aria-busy'), 'false');
  get('view-loadout').dispatchEvent(new Event('click'));
  select('loadout-class', 'melee');
  get('loadout-weapon-button').dispatchEvent(new Event('click'));
  select('picker-search', 'Zenith', 'input');
  flush();
  const rows = get('picker-list').children.flatMap(group => group.children.filter(row => row.dataset.value));
  assert.deepEqual(rows.map(row => row.dataset.value), ['Zenith']);
});
