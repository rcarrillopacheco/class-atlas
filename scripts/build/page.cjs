const assert = require('node:assert/strict');
const { read } = require('../catalog.cjs');

const views = ['equipment', 'crafting', 'loadout'];
const appScripts = [
  'shared/dom', 'shared/catalog', 'shared/progression', 'shared/world',
  'loadout/stats', 'loadout/results', 'loadout/picker',
  'crafting/explorer', 'crafting/view', 'loadout/view', 'equipment/view',
  'app',
];

function renderPage(catalog) {
  const styles = ['styles', ...views.map(view => view + '/styles')].map(name => read('src/' + name + '.css'));
  const app = appScripts.map(name => read('src/' + name + '.js')).join('\n');
  const blocks = {
    VERSIONS: 'Terraria ' + catalog.versions.targetVersions.terraria + ' and Calamity ' + catalog.versions.targetVersions.calamity,
    STYLES: '<style>' + styles.join('\n') + '</style>',
    THEME: '<script>' + read('src/theme.js') + '</script>',
    ART: '<script>' + read('src/art.js') + '</script>',
    APP: '<script>(() => {\n' + app + '\n})();</script>',
    CATALOG: '<script id="catalog" type="application/json">' + JSON.stringify(catalog).replaceAll('<', '\\u003c') + '</script>',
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

module.exports = { renderPage };
