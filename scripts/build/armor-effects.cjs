const assert = require('node:assert/strict');
const { catalogDeltas } = require('../measure-effects.cjs');

// Only split imported totals for reviewed combinations. A new release must
// reproduce both the complete set and each component's contribution.
function armorEffects(overrides, variantIds, observations) {
  const reviewed = overrides.armorClassSplits.entries;
  const known = new Set(Object.values(variantIds).flatMap(row => Object.values(row)));
  const pieces = new Map(observations.samples.filter(row => row.kind === 'piece' && row.effects)
    .map(row => [row.ids[0], catalogDeltas(row.effects)]));
  for (const id of Object.keys(reviewed)) assert(known.has(id), 'Stale armor correction ' + id);
  return function resolveArmor(name, variant) {
    const id = variantIds[name]?.[variant.name];
    const split = reviewed[id];
    if (!split) return variant.effects || {};
    const rows = observations.samples.filter(row => row.kind === 'combination' && row.ids.includes(id));
    assert(rows.length === 1 && rows[0].effects, 'Review armor measurements for ' + id);
    const [row] = rows;
    const measured = catalogDeltas(row.effects);
    const effects = { ...variant.effects };
    for (const stat of ['damage', 'crit']) {
      const generic = stat + '.all', specific = stat + '.' + split.class;
      const message = 'Review ' + stat + ' split for ' + id;
      assert(!effects[generic] && split[stat] === measured[generic], message);
      const omitted = stat === 'crit' && split.class === 'summon';
      if (omitted) assert(!effects[specific] && !measured[specific], message);
      else assert.equal(effects[specific], split[stat] + (measured[specific] || 0), message);
      for (const key of [generic, specific]) {
        const sum = row.ids.reduce((total, piece) => total + (pieces.get(piece)[key] || 0), 0);
        const setBonus = key === specific ? split.setBonus?.[stat] || 0 : 0;
        assert.equal(sum + setBonus, measured[key] || 0, message);
      }
      effects[generic] = split[stat];
      if (measured[specific]) effects[specific] = measured[specific];
      else delete effects[specific];
    }
    return effects;
  };
}

module.exports = { armorEffects };
