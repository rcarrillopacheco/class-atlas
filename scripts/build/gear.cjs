const assert = require('node:assert/strict');
const { readJson } = require('../catalog.cjs');
const { items } = require('./game-items.cjs');
const { inlineSprite } = require('./sprites.cjs');

// Item text can contain game-only controls and dynamic placeholders. Keep
// the source lines in the snapshot, and omit unresolved lines in the UI.
function description(lines) {
  return lines.map(line => line.replace(/\[(?:cbuff(?:plr)?|i):(?:CalamityMod\/)?(\w+)\]/g,
    (_, name) => name.replace(/([a-z])([A-Z])/g, '$1 $2'))
    .replace(/\[c\/[0-9a-f]+:([^\]]+)\]/gi, '$1'))
    .filter(line => line && !/[\[\]{}]/.test(line)).join(' · ');
}

// The same reviewed route applies to a wiki accessory and a registry supply.
function applyProgression(item, phases, milestones) {
  const row = milestones[item.gameId];
  assert(row, 'Missing gear route for ' + item.gameId);
  if (row.tracks) {
    item.phase = 'Music tracks';
    item.requirement = 'Matching music. See sources for alternatives.';
  } else {
    item.stage = row.stage;
    item.phase = Object.keys(phases).find(phase => phases[phase].includes(row.stage));
    assert(item.phase, 'Unknown gear stage for ' + item.gameId);
    const requirements = [...new Set([row.limit, ...(row.assumptions || [])].filter(Boolean))];
    if (requirements.length) item.requirement = requirements.join(' · ');
    if (row.fallbackStage) item.fallbackStage = row.fallbackStage;
  }
  if (row.referenceOnly) item.requirement = 'Special seed · Get fixed boi only';
  if (row.limit) item.limit = row.limit;
}

function gearCatalog() {
  const reviews = readJson('data/stats-overrides.json').gearEffects;
  const milestones = readJson('data/progression/gear.json');
  const phases = readJson('data/phases.json');
  const { samples, baseline } = readJson('data/game/equipment-effects.json');
  const observations = new Map(samples
    .filter(row => row.kind === 'accessory' && ['default','stock:0'].includes(row.state))
    .map(row => [row.ids[0], row.effects]));
  const accessories = [], supplies = [];
  const excluded = readJson('data/equipment/gear-exclusions.json');
  for (const [gameId, entry] of Object.entries(readJson('data/equipment/gear.json'))) {
    if (excluded[gameId]) continue;
    const item = items.get(gameId);
    assert(item, 'Orphaned gear ' + gameId);
    const { name, pick, axe, hammer, fishingPole, ammo, wingSlot } = item;
    const origin = gameId.startsWith('CalamityMod') ? 'Calamity' :
      gameId.startsWith('ModLoader/') ? 'tModLoader' : 'Terraria';
    const base = { gameId, name, origin, sprite: inlineSprite(entry.sprite, gameId) };
    applyProgression(base, phases, milestones);
    const text = description(entry.lines);
    if (item.accessory && !item.vanity) {
      const sampled = observations.get(gameId);
      assert(sampled, 'Missing observation ' + gameId);
      // Other deltas can depend on boss kills, health or movement state.
      const effects = sampled.wingTime && wingSlot > 0 ? { wingTime: sampled.wingTime } : {};
      const notes = [text || (wingSlot > 0 ? 'Flight accessory' : 'Accessory')];
      const review = reviews[gameId];
      if (Object.keys(sampled).some(k => !(k in effects))) assert(review?.reference, 'Unreviewed effects '+gameId);
      if (review) {
        for (const [key, value] of Object.entries(review.effects)) {
          const expected = key === 'moveSpeed' ? value * baseline.moveSpeed / 100 :
            key === 'lifePer100' ? value * Math.floor(baseline.lifeMax / 100) : value;
          assert.equal(sampled[key === 'lifePer100' ? 'lifeMax' : key], expected, 'Stale observation '+gameId+' '+key);
          effects[key] = value;
        }
        const excludedKeys = Object.keys(sampled).filter(k => !(k in effects) && !(k === 'lifeMax' && effects.lifePer100));
        assert.deepEqual(excludedKeys.sort(), [...(review.descriptive || [])].sort(), 'Unaccounted effects '+gameId);
        if (review.note) notes.push(review.note);
      }
      accessories.push({ ...base, kind: wingSlot > 0 ? 'Wings' : 'Accessory', wings: wingSlot > 0,
        effects, notes, conflicts: item.conflicts, source: 'registry' });
    }
    if (pick || axe || hammer || fishingPole || ammo || entry.utility) {
      const powers = [pick && pick+'% pickaxe power', axe && axe*5+'% axe power',
        hammer && hammer+'% hammer power', fishingPole && fishingPole+'% fishing power',
        ammo && 'Ammo group · '+items.get(ammo).name, ammo && item.damage>0 && item.damage+' base damage'];
      supplies.push({ ...base, kind: ammo ? 'Ammunition' : 'Tool', supply: true,
        note: [...powers, text].filter(Boolean).join(' · ') });
    }
  }
  return { accessories, supplies };
}
module.exports = { gearCatalog, applyProgression };
