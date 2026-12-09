// Rebuilds data/recipes.json and data/materials.json from the Terraria and Calamity wikis,
// then downloads any missing material icons into assets/sprites/materials/.
//
//   node scripts/fetch-recipes.cjs                 fetch recipes, materials and missing icons
//   node scripts/fetch-recipes.cjs --skip-icons    fetch recipes and materials only
//   node scripts/fetch-recipes.cjs --refresh-icons download every icon again
//
// Generated files are replaced on every run. Put manual fixes in data/recipe-overrides.json,
// which the build applies on top, so they survive a re-fetch.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const flags = new Set(process.argv.slice(2));
const USER_AGENT = 'ClassAtlasFetcher/1.0 (personal fan project)';
const DELAY_MS = 1200;
const ICON_LIMIT = { pixels: 96, bytes: 60000 };
const ICON_DIR = 'assets/sprites/materials';

// Every source turns its wiki rows into the shared recipe shape. A new source, such as an
// in-game export, can produce the same shape and replace or join these.
const WIKIS = {
  Calamity: {
    host: 'calamitymod.wiki.gg', separator: '‡',
    fields: 'result,amount,station,ings,version,historical',
    current: row => !row.historical || row.historical === '0',
  },
  Terraria: {
    host: 'terraria.wiki.gg', separator: '¦',
    fields: 'result,amount,station,ings,version,legacy',
    // The Terraria wiki keeps rows for old consoles, 3DS and removed recipes.
    current: row => row.legacy !== '1' && (!row.version || row.version.split(' ').includes('desktop')),
  },
};

// Recipe groups accept any one of their members. The Calamity wiki page below lists the groups in
// the modded game and is read on every run. These vanilla groups fill in the ones it leaves out.
const GROUP_PAGE = 'Alternative crafting ingredients';
const VANILLA_GROUPS = {
  'Any Iron Bar': ['Iron Bar', 'Lead Bar'],
  'Any Pressure Plate': ['Red Pressure Plate', 'Green Pressure Plate', 'Gray Pressure Plate', 'Brown Pressure Plate', 'Blue Pressure Plate', 'Yellow Pressure Plate', 'Lihzahrd Pressure Plate'],
  'Any Fragment': ['Solar Fragment', 'Vortex Fragment', 'Nebula Fragment', 'Stardust Fragment'],
};
// Wikis name a station after its first variant. Either variant works in game.
const STATION_LABELS = {
  'Iron Anvil': 'Iron or Lead Anvil', 'Mythril Anvil': 'Mythril or Orichalcum Anvil',
  'Adamantite Forge': 'Adamantite or Titanium Forge', 'Demon Altar': 'Demon or Crimson Altar', 'By Hand': 'By hand',
  'Ecto Mist': 'Ecto Mist (Graveyard)',
};
// The two wikis name some stations differently.
const STATION_ALIASES = { 'Shimmer Transmutation': 'Shimmer' };
// Shown before the station in place of "Craft at".
const STATION_VERBS = { 'Shimmer': 'Transmute in', 'Exhume': 'Enchant with' };
// "Copper Bar" and "Tin Bar" become "Copper or Tin Bar". Larger groups keep their "Any" name.
function groupLabel(name, members) {
  if (members.length !== 2) return name;
  const [a, b] = members.map(member => member.split(' '));
  let shared = 0;
  while (shared < Math.min(a.length, b.length) - 1 && a[a.length - 1 - shared] === b[b.length - 1 - shared]) shared++;
  if (!shared) return members.join(' or ');
  return a.slice(0, -shared).join(' ') + ' or ' + b.slice(0, -shared).join(' ') + ' ' + a.slice(-shared).join(' ');
}
async function recipeGroups() {
  const groups = { ...VANILLA_GROUPS };
  const data = await api(WIKIS.Calamity, { action: 'parse', page: GROUP_PAGE, prop: 'wikitext' });
  for (const section of data.parse.wikitext['*'].split(/^===\s*/m).slice(1)) {
    const name = section.slice(0, section.indexOf('===')).trim();
    const members = [...section.matchAll(/\{\{item\|([^|}]+)/g)].map(match => decode(match[1]).trim());
    if (name.startsWith('Any ') && members.length) groups[name] = members;
  }
  return groups;
}
// "Iron Anvil and Ecto Mist" needs both. "Alchemy Table only" excludes the Placed Bottle.
const splitStation = text => text.replace(/\s+only$/i, '').split(/\s+and\s+/).map(part => part.trim()).filter(Boolean)
  .map(name => STATION_ALIASES[name] || name);
const NO_ICON = new Set(['By Hand', 'None']);

const sleep = ms => new Promise(done => setTimeout(done, ms));
let lastRequest = 0;
async function request(url) {
  for (let attempt = 0; attempt < 7; attempt++) {
    const wait = lastRequest + DELAY_MS - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    let response;
    try {
      response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    } catch (error) {
      await sleep(5000 * (attempt + 1));
      continue;
    }
    if (response.ok) return response;
    if (response.status === 404) return null;
    if (response.status === 429 || response.status >= 500) {
      const retry = Number(response.headers.get('retry-after')) || 5 * 2 ** attempt;
      console.warn('  ' + response.status + ', waiting ' + retry + ' s');
      await sleep(retry * 1000);
      continue;
    }
    throw new Error(response.status + ' for ' + url);
  }
  throw new Error('Gave up on ' + url);
}
async function api(wiki, params) {
  const url = 'https://' + wiki.host + '/api.php?' + new URLSearchParams({ format: 'json', ...params });
  const data = await (await request(url)).json();
  if (data.error) throw new Error(wiki.host + ': ' + JSON.stringify(data.error));
  return data;
}
const decode = text => String(text ?? '').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
const pageUrl = (wiki, title) => 'https://' + wiki.host + '/wiki/' + encodeURIComponent(title.replaceAll(' ', '_')).replace(/%3A/g, ':').replace(/%2C/g, ',').replace(/'/g, '%27');
const fileSlug = name => name.toLowerCase().normalize('NFKD').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function cargoRecipes(wiki, names) {
  const rows = [];
  for (const chunk of chunks(names, 40)) {
    const where = 'result IN (' + chunk.map(name => "'" + name.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'").join(',') + ')';
    for (let offset = 0; ; offset += 500) {
      const data = await api(wiki, { action: 'cargoquery', tables: 'Recipes', fields: wiki.fields, where, limit: 500, offset });
      const page = (data.cargoquery || []).map(entry => entry.title);
      rows.push(...page);
      if (page.length < 500) break;
    }
  }
  return rows;
}

const problems = [];
function toRecipe(wiki, row) {
  const ingredients = [];
  for (const part of decode(row.ings).split('^').filter(Boolean)) {
    const pieces = part.split(wiki.separator).map(piece => piece.trim()).filter(Boolean);
    const amount = pieces.pop();
    if (!/^\d+$/.test(amount) || !pieces.length) {
      problems.push(decode(row.result) + ': unreadable ingredient "' + part + '"');
      return null;
    }
    ingredients.push(pieces.length > 1 ? { any: pieces, amount: Number(amount) } : { name: pieces[0], amount: Number(amount) });
  }
  if (!ingredients.length) return null;
  const stations = splitStation(decode(row.station));
  return {
    result: decode(row.result),
    amount: /^\d+$/.test(row.amount) ? Number(row.amount) : 1,
    station: stations.length > 1 ? stations : stations[0] || 'By Hand',
    ingredients,
    source: wiki.host,
  };
}
const signature = recipe => JSON.stringify([recipe.result, recipe.amount, recipe.station, recipe.ingredients]);
const stationsOf = recipe => [].concat(recipe.station);

// Resolves titles on one wiki. Returns title -> { title } for pages that exist, or { interwiki, title }
// when the wiki sends the title to another wiki.
async function findPages(wiki, titles) {
  const found = new Map();
  for (const chunk of chunks(titles, 50)) {
    const data = await api(wiki, { action: 'query', titles: chunk.join('|'), redirects: 1 });
    const normalized = new Map((data.query.normalized || []).map(entry => [entry.from, entry.to]));
    const redirects = new Map((data.query.redirects || []).map(entry => [entry.from, entry]));
    const pages = Object.values(data.query.pages || {});
    for (const name of chunk) {
      const asked = normalized.get(name) || name;
      const target = redirects.get(asked);
      if (target && target.tointerwiki) { found.set(name, { interwiki: true, title: target.to.replace(/^[a-z]+:/, '') }); continue; }
      const title = target ? target.to : asked;
      const page = pages.find(entry => entry.title === title);
      if (page && !('missing' in page) && !('invalid' in page)) found.set(name, { title });
    }
  }
  return found;
}
// File details for a list of "File:Name.png" titles. File redirects, such as .png to .gif, are followed.
async function imageInfo(wiki, files) {
  const found = new Map();
  for (const chunk of chunks(files, 50)) {
    const data = await api(wiki, { action: 'query', titles: chunk.join('|'), prop: 'imageinfo', iiprop: 'url|size|mime', redirects: 1 });
    const normalized = new Map((data.query.normalized || []).map(entry => [entry.from, entry.to]));
    const redirects = new Map((data.query.redirects || []).map(entry => [entry.from, entry.to]));
    const pages = Object.values(data.query.pages || {});
    for (const file of chunk) {
      const asked = normalized.get(file) || file;
      const page = pages.find(entry => entry.title === (redirects.get(asked) || asked)) || pages.find(entry => entry.title === asked);
      const image = page && page.imageinfo && page.imageinfo[0];
      if (image) found.set(file, image);
    }
  }
  return found;
}

async function main() {
  const items = new Map();
  for (const file of fs.readdirSync(path.join(root, 'data')).filter(name => name.endsWith('-weapons.json')).sort()) {
    for (const item of JSON.parse(fs.readFileSync(path.join(root, 'data', file), 'utf8'))) items.set(item.name, item.origin);
  }
  const names = [...items.keys()];
  console.log('Looking up recipes for ' + names.length + ' atlas weapons.');

  // Calamity rows describe the modded game, so they win for vanilla items too.
  const byResult = new Map();
  const add = (wiki, rows) => {
    const found = new Map();
    for (const row of rows) {
      if (!wiki.current(row)) continue;
      const recipe = toRecipe(wiki, row);
      if (!recipe || !items.has(recipe.result)) continue;
      if (!found.has(recipe.result)) found.set(recipe.result, new Map());
      found.get(recipe.result).set(signature(recipe), recipe);
    }
    for (const [result, recipes] of found) if (!byResult.has(result)) byResult.set(result, [...recipes.values()]);
  };
  add(WIKIS.Calamity, await cargoRecipes(WIKIS.Calamity, names));
  const changedVanilla = names.filter(name => items.get(name) === 'Terraria' && byResult.has(name));
  add(WIKIS.Terraria, await cargoRecipes(WIKIS.Terraria, names.filter(name => items.get(name) === 'Terraria' && !byResult.has(name))));
  const stationKey = recipe => stationsOf(recipe).join(' + ');
  const recipes = [...byResult.values()].flat().sort((a, b) => a.result.localeCompare(b.result, 'en') || stationKey(a).localeCompare(stationKey(b), 'en'));
  console.log(byResult.size + ' weapons have ' + recipes.length + ' recipes.');

  // Collect every ingredient and station that is not itself an atlas weapon.
  const groups = await recipeGroups();
  const vanillaNames = new Set(), needed = new Set(), materials = {};
  for (const recipe of recipes) {
    for (const name of [...stationsOf(recipe), ...recipe.ingredients.flatMap(entry => entry.any || [entry.name])]) {
      if (items.has(name)) continue;
      if (name.startsWith('Any ') && !groups[name]) problems.push('Unknown recipe group "' + name + '": add it to VANILLA_GROUPS');
      if (groups[name]) materials[name] = { label: groupLabel(name, groups[name]), members: groups[name] };
      for (const member of groups[name] || [name]) {
        if (items.has(member)) continue;
        needed.add(member);
        if (recipe.source === WIKIS.Terraria.host) vanillaNames.add(member);
      }
    }
  }

  // Find each name's page. Vanilla recipes only use vanilla items. The Calamity wiki sends most vanilla
  // names to the Terraria wiki; a vanilla item with its own Calamity page also has a Terraria page.
  const lookup = [...needed].filter(name => !NO_ICON.has(name));
  const onCalamity = await findPages(WIKIS.Calamity, lookup.filter(name => !vanillaNames.has(name)));
  const terrariaTitle = name => onCalamity.get(name)?.title || name;
  const onTerraria = await findPages(WIKIS.Terraria, [...new Set(lookup.filter(name => !onCalamity.get(name)?.interwiki).map(terrariaTitle))]);
  const pages = new Map();
  for (const name of lookup) {
    const calamity = onCalamity.get(name), terraria = calamity?.interwiki ? calamity : onTerraria.get(terrariaTitle(name));
    if (terraria) pages.set(name, { origin: 'Terraria', wiki: calamity && !calamity.interwiki ? 'Calamity' : 'Terraria', title: terraria.title });
    else if (calamity) pages.set(name, { origin: 'Calamity', wiki: 'Calamity', title: calamity.title });
    else problems.push('No wiki page for "' + name + '"');
  }
  for (const name of [...needed].sort()) {
    const entry = { ...(STATION_LABELS[name] ? { label: STATION_LABELS[name] } : {}), ...(STATION_VERBS[name] ? { verb: STATION_VERBS[name] } : {}) };
    const page = pages.get(name);
    // Linking the original name lets the wiki redirect to the right section of a shared page.
    if (page) Object.assign(entry, { origin: page.origin, url: pageUrl(WIKIS[page.wiki], name) });
    materials[name] = entry;
  }

  // Icons: try the item's own wiki, then the other one, by name and then by page title.
  fs.mkdirSync(path.join(root, ICON_DIR), { recursive: true });
  const existing = new Map(fs.readdirSync(path.join(root, ICON_DIR)).map(file => [file.replace(/\.[a-z]+$/, ''), file]));
  const candidates = new Map([...pages].map(([name, page]) => {
    const order = page.origin === 'Terraria' ? ['Terraria', 'Calamity'] : ['Calamity', 'Terraria'];
    const files = [...new Set([name, page.title])].map(title => 'File:' + title.replaceAll(':', '') + '.png');
    return [name, order.flatMap(wiki => files.map(file => ({ wiki, file })))];
  }));
  if (!flags.has('--skip-icons')) {
    let remaining = [...candidates.keys()].filter(name => flags.has('--refresh-icons') || !existing.has(fileSlug(name)));
    console.log('Downloading ' + remaining.length + ' material icons (' + (candidates.size - remaining.length) + ' already saved).');
    const rejected = new Map();
    for (let round = 0; ; round++) {
      const asking = remaining.filter(name => candidates.get(name)[round]);
      if (!asking.length) break;
      const done = new Set();
      for (const wiki of Object.keys(WIKIS)) {
        const batch = asking.filter(name => candidates.get(name)[round].wiki === wiki);
        const info = await imageInfo(WIKIS[wiki], batch.map(name => candidates.get(name)[round].file));
        for (const name of batch) {
          const image = info.get(candidates.get(name)[round].file);
          if (!image) continue;
          const extension = { 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' }[image.mime];
          if (!extension || image.width > ICON_LIMIT.pixels || image.height > ICON_LIMIT.pixels || image.size > ICON_LIMIT.bytes) {
            rejected.set(name, image.mime + ', ' + image.width + '×' + image.height + ', ' + image.size + ' bytes');
            continue;
          }
          const response = await request(image.url);
          if (!response) continue;
          const old = existing.get(fileSlug(name));
          if (old) fs.rmSync(path.join(root, ICON_DIR, old));
          const file = fileSlug(name) + '.' + extension;
          fs.writeFileSync(path.join(root, ICON_DIR, file), Buffer.from(await response.arrayBuffer()));
          existing.set(fileSlug(name), file);
          done.add(name);
        }
      }
      remaining = remaining.filter(name => !done.has(name));
    }
    for (const name of remaining) problems.push('No usable icon for "' + name + '"' + (rejected.has(name) ? ' (only ' + rejected.get(name) + ')' : ''));
  }
  for (const name of candidates.keys()) {
    const file = existing.get(fileSlug(name));
    if (file) materials[name].sprite = ICON_DIR + '/' + file;
  }
  // Icons are never deleted here, because an override may point at one placed by hand.
  const overrides = path.join(root, 'data/recipe-overrides.json');
  const kept = new Set([...Object.values(materials), ...Object.values(fs.existsSync(overrides) ? JSON.parse(fs.readFileSync(overrides, 'utf8')).materials || {} : {})]
    .map(entry => entry.sprite).filter(Boolean).map(sprite => path.basename(sprite)));
  const unused = [...existing.values()].filter(file => !kept.has(file));
  if (unused.length) problems.push('Unused icons in ' + ICON_DIR + ': ' + unused.join(', '));

  const sorted = Object.fromEntries(Object.entries(materials).sort(([a], [b]) => a.localeCompare(b, 'en')));
  const today = new Date().toISOString().slice(0, 10);
  const note = 'Generated by scripts/fetch-recipes.cjs on ' + today + '. Put manual fixes in recipe-overrides.json.';
  fs.writeFileSync(path.join(root, 'data/recipes.json'), JSON.stringify({ about: note, recipes }, null, 2) + '\n');
  fs.writeFileSync(path.join(root, 'data/materials.json'), JSON.stringify({ about: note, materials: sorted }, null, 2) + '\n');
  console.log('Wrote ' + recipes.length + ' recipes and ' + Object.keys(sorted).length + ' materials.');
  if (changedVanilla.length) console.log('Calamity wiki recipes used for ' + changedVanilla.length + ' Terraria weapons: ' + changedVanilla.join(', '));
  if (problems.length) console.log('Check these:\n- ' + [...new Set(problems)].join('\n- '));
}

main().catch(error => { console.error(error); process.exit(1); });
