const assert = require('node:assert/strict');
const { damageTypes, origins, readEquipment, readSharedArmor } = require('../catalog.cjs');
const { inlineSprite } = require('./sprites.cjs');

function prepareItems(items, stages) {
  const names = new Set();
  for (const item of items) {
    const id = item.origin + '/' + item.name;
    assert(!names.has(id), 'Duplicate entry: ' + id);
    names.add(id);
    assert(stages.includes(item.stage), 'Unknown milestone for ' + id);
    assert(item.name && origins.includes(item.origin), id);
    item.sprite = inlineSprite(item.sprite, id);
  }
  return items.sort((a,b) => stages.indexOf(a.stage) - stages.indexOf(b.stage) || a.name.localeCompare(b.name, 'en'));
}

function classArmor(id, shared) {
  const seen = new Set();
  return readEquipment(id, 'armor').map(({ name, origin, note }) => {
    const key = origin + '/' + name;
    const item = shared.get(key);
    assert(item, 'Unknown shared armor for ' + id + ': ' + key);
    assert(note, 'Missing armor note for ' + id + ': ' + key);
    assert(!seen.has(key), 'Duplicate armor for ' + id + ': ' + key);
    seen.add(key);
    return { ...item, note };
  });
}

function loadEquipment(phases, registry) {
  const stages = Object.values(phases).flat();
  assert.equal(new Set(stages).size, stages.length, 'Milestone names must be unique');
  const armor = prepareItems(readSharedArmor(), stages);
  const shared = new Map(armor.map(item => [item.origin + '/' + item.name, item]));
  const classes = {};
  for (const [id, definition] of Object.entries(registry)) {
    assert(/^[a-z][a-z0-9-]*$/.test(id), 'Invalid class ID: ' + id);
    assert(typeof definition.label === 'string' && definition.label.trim(), 'Missing display label for ' + id);
    assert(damageTypes.has(definition.damageType), 'Unknown damage type for ' + id);
    assert(definition.kinds && typeof definition.kinds === 'object' && !Array.isArray(definition.kinds), 'Invalid weapon kinds for ' + id);
    for (const [kind, label] of Object.entries(definition.kinds)) {
      assert(kind.trim() && typeof label === 'string' && label.trim(), 'Missing weapon kind or label for ' + id);
    }
    const weapons = prepareItems(readEquipment(id, 'weapons'), stages);
    const hasKinds = Object.keys(definition.kinds).length > 0;
    for (const item of weapons) {
      assert(item.note, 'Missing acquisition note for ' + item.name);
      assert(!hasKinds || Object.hasOwn(definition.kinds, item.kind), 'Unknown ' + id + ' weapon kind for ' + item.name);
    }
    classes[id] = { weapons, armor: classArmor(id, shared) };
  }
  return classes;
}

module.exports = { loadEquipment };
