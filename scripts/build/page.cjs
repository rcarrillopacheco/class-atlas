const assert = require('node:assert/strict');
const { read } = require('../catalog.cjs');

const views = ['equipment', 'crafting', 'loadout'];
const appScripts = [
  'shared/unpack', 'shared/dom', 'shared/catalog', 'shared/browse', 'shared/progression', 'shared/world',
  'loadout/yoyos', 'loadout/simulation', 'loadout/stats', 'loadout/results', 'loadout/picker',
  'crafting/explorer', 'crafting/view', 'loadout/view', 'equipment/view',
  'planner', 'app',
];

function packCatalog(catalog) {
  const columns = [], values = [], layouts = new Map(), pool = new Map();
  const shared = new Set(['sprite', 'reviewSources', 'reviewedFields', 'conditions', 'projectilePattern', 'channelTiming', 'timingSource', 'extraDamage', 'projectiles']);
  function pack(item) {
    const fields = Object.keys(item).filter(key => item[key] !== undefined);
    const layout = JSON.stringify(fields);
    if (!layouts.has(layout)) layouts.set(layout, columns.push(fields) - 1);
    const row = [layouts.get(layout)];
    for (const field of fields) {
      const value = item[field];
      if (shared.has(field) && value?.length) {
        const key = JSON.stringify(value);
        if (!pool.has(key)) pool.set(key, values.push(value) - 1);
        row.push({ ref: pool.get(key) });
      } else {
        assert(value?.ref === undefined, 'Reserved catalog reference in ' + field);
        row.push(value);
      }
    }
    return row;
  }
  const map = (table, convert) => Object.fromEntries(Object.entries(table).map(([key, value]) => [key, convert(value)]));
  const rows = entries => entries.map(pack);
  const { crafting, loadout } = catalog;
  const { index } = crafting;
  return {
    ...catalog, pools: { columns, values },
    classes: map(catalog.classes, group => ({ ...group, weapons: rows(group.weapons), armor: rows(group.armor) })),
    crafting: { ...crafting, materials: map(crafting.materials, pack),
      index: { ...index, recipes: map(index.recipes, rows), sources: map(index.sources, rows) } },
    loadout: { ...loadout, accessories: rows(loadout.accessories), supplies: rows(loadout.supplies), weapons: map(loadout.weapons, pack) }
  };
}

function renderPage(catalog) {
  const styles = ['styles', ...views.map(view => view + '/styles'), 'guide'].map(name => read('src/' + name + '.css'));
  const app = appScripts.map(name => read('src/' + name + '.js')).join('\n');
  const blocks = {
    SNAPSHOT: 'Terraria ' + catalog.versions.targetVersions.terraria + ' · Calamity ' + catalog.versions.targetVersions.calamity,
    VERSIONS: 'Terraria ' + catalog.versions.targetVersions.terraria + ' and Calamity ' + catalog.versions.targetVersions.calamity,
    STYLES: '<style>' + styles.join('\n') + '</style>',
    THEME: '<script>' + read('src/theme.js') + '</script>',
    ART: '<script>' + read('src/art.js') + '</script>',
    APP: '<script>(() => {\n' + app + '\n})();</script>',
    CATALOG: '<script id="catalog" type="application/json">' + JSON.stringify(packCatalog(catalog)).replaceAll('<', '\\u003c') + '</script>',
  };
  for (const view of views) blocks[view.toUpperCase()] = read('src/' + view + '/view.html').trimEnd();

  let html = read('src/index.html');
  for (const [marker, body] of Object.entries(blocks)) {
    const token = '<!-- ' + marker + ' -->';
    assert.equal(html.split(token).length, 2, 'Missing or repeated template marker: ' + marker);
    html = html.replace(token, () => body);
  }
  return html;
}

module.exports = { renderPage, packCatalog };
