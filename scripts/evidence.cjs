const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { root, registry, readEquipment, readJson, readSharedArmor, targetVersions } = require('./catalog.cjs');
const { WIKIS, chunks, pageFromUrl, plainText, wikitexts } = require('./wiki.cjs');
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const directory = path.join(root, 'reference/game-files/wiki-evidence');

function inventory() {
  const { game, items } = require('./build/game-items.cjs');
  const { sources } = require('./build/acquisition.cjs').acquisitionIndex({}, id => id);
  const recipes = new Map();
  for (const row of game.recipes) {
    if (!recipes.has(row.result)) recipes.set(row.result, []);
    recipes.get(row.result).push(row);
  }
  const rows = new Map();
  const reviews = new Set(readJson('data/stats-overrides.json').weaponReviews.flatMap(review => review.items));
  function add(id, entry, weapon = false) {
    if (!id || !items.has(id)) return;
    const reasons = new Set(rows.get(id)?.reasons);
    if (!recipes.has(id) && !sources[id]) reasons.add('No indexed acquisition');
    if (entry.approximate) reasons.add('Approximate milestone');
    if (weapon && !reviews.has(entry.name)) reasons.add('Missing attack review');
    const url = entry.url;
    const page = pageFromUrl(url);
    const supported = page && Object.values(WIKIS).some(wiki => wiki.host === page.host) && !/[|\r\n]/.test(page.title);
    const fingerprint = hash([targetVersions, url, items.get(id), recipes.get(id), sources[id]]);
    rows.set(id, { id, url, page: supported ? page : null, reasons: [...reasons], fingerprint });
  }
  for (const key of Object.keys(registry)) for (const item of readEquipment(key, 'weapons')) add(item.gameId, item, true);
  for (const set of readSharedArmor()) for (const id of set.gameIds) add(id, set);
  const links = readJson('data/equipment/accessories.json');
  for (const item of readJson('data/loadout/accessories.json').accessories) add(links[item.name], item);
  return [...rows.values()];
}

function cached(row, dir) {
  const file = path.join(dir, hash(row.id) + '.json');
  if (!fs.existsSync(file)) return 'missing';
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (data.id !== row.id || !Number.isSafeInteger(data.revision) || !data.text || hash(data.text) !== data.digest) return 'invalid';
    return data.fingerprint === row.fingerprint && data.url === row.url ? 'current' : 'changed';
  } catch { return 'invalid'; }
}

async function run(args, rows = inventory(), dir = directory, fetchPages = wikitexts) {
  const [command, option, id] = args;
  const gaps = command === 'gaps' && args.length === 1;
  const changed = command === 'refresh' && option === '--changed' && args.length === 2;
  const single = command === 'refresh' && option === '--item' && args.length === 3;
  if (!gaps && !changed && !single) throw Error('Choose gaps, refresh --changed or refresh --item <persistent ID>');
  if (single && !rows.some(row => row.id === id)) throw Error('No catalog wiki link for ' + id);
  const report = [], pending = new Map();
  for (const row of rows) {
    if (single && row.id !== id) continue;
    const cache = cached(row, dir);
    if (changed && cache !== 'changed') continue;
    if (gaps && !row.reasons.length && !['invalid', 'changed'].includes(cache)) continue;
    const record = { id: row.id, url: row.url, reasons: row.reasons, cache };
    report.push(record);
    if (!row.page) record.error = 'Unsupported wiki link';
    if (gaps || record.error) continue;
    if (!pending.has(row.page.host)) pending.set(row.page.host, []);
    pending.get(row.page.host).push({ row, record });
  }
  for (const [host, entries] of pending) {
    for (const batch of chunks(entries, 20)) {
      let pages;
      try { pages = await fetchPages(host, [...new Set(batch.map(({ row }) => row.page.title))]); }
      catch (error) {
        for (const { record } of batch) record.error = error.message;
        continue;
      }
      for (const { row, record } of batch) {
        const page = pages.get(row.page.title);
        if (!page?.text?.trim() || !Number.isSafeInteger(page.revision) || page.revision < 1) {
          record.error = 'No revision with readable content';
          continue;
        }
        const excerpt = plainText(page.text.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')).slice(0, 800);
        const evidence = { id: row.id, url: row.url, title: page.title, revision: page.revision,
          revisionDate: page.timestamp, retrieved: new Date().toISOString(), targetVersions,
          status: 'Requires release review', fingerprint: row.fingerprint, digest: hash(page.text), excerpt, text: page.text };
        fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, hash(row.id) + '.json');
        fs.writeFileSync(file + '.tmp', JSON.stringify(evidence, null, 2));
        fs.renameSync(file + '.tmp', file);
        Object.assign(record, { cache: 'current', revision: page.revision, file, status: evidence.status });
      }
    }
  }
  return { targetVersions, count: report.length, records: report };
}

module.exports = { run, inventory };
if (require.main === module) run(process.argv.slice(2)).then(report => {
  console.log(JSON.stringify(report, null, 2));
  if (process.argv[2] === 'refresh' && report.records.some(record => record.error)) process.exitCode = 1;
}).catch(error => { console.error(error.message); process.exitCode = 1; });
