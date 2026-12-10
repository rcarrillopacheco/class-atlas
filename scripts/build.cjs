const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const phases = JSON.parse(read('data/phases.json'));
const stages = Object.values(phases).flat();
assert.equal(new Set(stages).size, stages.length, 'Milestone names must be unique');

function loadItems(category) {
  const items = JSON.parse(read('data/' + category + '.json'));
  const names = new Set();
  for (const item of items) {
    const id = item.origin + '/' + item.name;
    assert(!names.has(id), 'Duplicate entry: ' + id);
    names.add(id);
    assert(stages.includes(item.stage), 'Unknown milestone for ' + id);
    assert(item.note && item.name && ['Terraria', 'Calamity'].includes(item.origin), id);
    // A missing Rogue weapon sprite is explicit; never borrow an unrelated image.
    if (category === 'rogue-weapons' && item.sprite === null) continue;
    assert(/^assets\/sprites\/[a-z]+\/[a-z0-9-]+\.(gif|webp|png)$/.test(item.sprite), id);
    const format = path.extname(item.sprite).slice(1);
    const bytes = fs.readFileSync(path.join(root, item.sprite));
    item.sprite = 'data:image/' + format + ';base64,' + bytes.toString('base64');
  }
  return items.sort((a,b) => stages.indexOf(a.stage) - stages.indexOf(b.stage) || a.name.localeCompare(b.name, 'en'));
}

const mage = { weapons: loadItems('mage-weapons'), armor: loadItems('mage-armor') };
// Other classes reuse the shared armor entries in mage-armor.json and supply their own notes.
function sharedArmor(category) {
  return JSON.parse(read('data/' + category + '.json')).map(({name,origin,note}) => {
    const item = mage.armor.find(row => row.name === name && row.origin === origin);
    assert(item, 'Unknown shared armor in ' + category + ': ' + name);
    return { ...item, note };
  });
}
const summoner = { weapons: loadItems('summoner-weapons'), armor: sharedArmor('summoner-armor') };
const ranged = { weapons: loadItems('ranged-weapons'), armor: sharedArmor('ranged-armor') };
const rogue = { weapons: loadItems('rogue-weapons'), armor: sharedArmor('rogue-armor') };
const catalog = { phases, classes: { mage, ranged, summoner, rogue } };
const blocks = {
  STYLES: '<style>' + read('src/styles.css') + '</style>',
  CATALOG: '<script id="catalog" type="application/json">' + JSON.stringify(catalog).replaceAll('<', '\\u003c') + '</script>'
};
for (const script of ['theme', 'art', 'app']) {
  blocks[script.toUpperCase()] = '<script>' + read('src/' + script + '.js') + '</script>';
}
let html = read('src/index.html');
for (const [marker, body] of Object.entries(blocks)) {
  const token = '<!-- ' + marker + ' -->';
  assert.equal(html.split(token).length, 2, 'Missing or repeated template marker: ' + marker);
  html = html.replace(token, () => body);
}
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, {recursive:true});
fs.writeFileSync(path.join(dist, 'Class Atlas.html'), html);
console.log('Built Class Atlas for ' + Object.keys(catalog.classes).join(', ') + '.');
