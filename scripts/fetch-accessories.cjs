// Rebuilds data/loadout/accessories.json and the icons in assets/sprites/accessories/ from the Terraria and
// Calamity wikis. It keeps combat accessories: those with a bonus the loadout tool adds up, such as damage,
// critical strike chance, attack speed, mana, minion slots or defense, and those whose effects mention
// combat stats it cannot add up, such as arrow damage. Movement, mining, fishing and vanity items are left out.
//
//   node scripts/fetch-accessories.cjs                  fetch accessories and missing icons
//   node scripts/fetch-accessories.cjs --skip-icons     fetch accessories only
//   node scripts/fetch-accessories.cjs --refresh-icons  download every icon again
//
// The generated file is replaced on every run. Put manual fixes under "accessories" in
// data/stats-overrides.json, which the build applies on top.
const fs = require('node:fs');
const path = require('node:path');
const { WIKIS, api, request, chunks, wikitexts, templateParams, plainText, firstNumber } = require('./wiki.cjs');
const { setBonusTabs, expandNumbers, variant } = require('./effects.cjs');

const root = path.resolve(__dirname, '..');
const ICON_DIR = 'assets/sprites/accessories';
const ICON_LIMIT = { pixels: 128, bytes: 60000 };
const flags = new Set(process.argv.slice(2));
const problems = [];
const fileSlug = name => name.toLowerCase().normalize('NFKD').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const pageUrl = (host, title) => 'https://' + host + '/wiki/' + encodeURIComponent(title.replaceAll(' ', '_')).replace(/%2F/g, '/').replace(/%3A/g, ':').replace(/%27/g, "'");
// Accessory pages summarize their bonuses in a bullet list after this phrase.
const SUMMARY = /grants the following effects/i;
// Terraria 1.4.5 items are left out, since Calamity runs on Terraria 1.4.4.9.
// The shared wings history names other wings ("Introduced Chippy's Cloak, ..."), so only a bare "Introduced" counts.
const NEWER = /\{\{\s*history\s*\|\s*Desktop 1\.4\.5[.\d]*\s*\|\s*Introduced\s*(?:[.,]|\}\})/i;
// Tooltip words that make a bonus conditional, so a page's unconditional stat list should not stand in for it.
const CONDITION = /\b(?:day|daytime|night|nighttime|while|when|below|above|after|during)\b/i;
// Combat words in bonus text the tool cannot add up, such as "Increases arrow damage by 10%".
const COMBAT = /(?:melee|ranged|magic|summon|minion|rogue|arrow|true melee) damage|increased damage|more damage|damage (?:reduction|taken)|critical|\bcrit\b|attack speed|melee speed|\bmana\b|minion|sentr|defense|life regen|regenerat|stealth|armor penetration|knockback|\bammo|arrows/i;
// Terraria 1.4.5 changes to an accessory's stats, such as "Defense increased from 4 to 5.", which Calamity's
// Terraria 1.4.4.9 does not have. They are reported until stats-overrides.json restores the older values.
const CHANGED = /\bfrom [+-]?[\d.]+%? to [+-]?[\d.]+%?|\badded [\d.]+|\bnow (?:grants|gives|provides|inherits)\b|\breworked\b/i;
function newerChanges(text) {
  const changes = [];
  for (const match of text.matchAll(/\{\{\s*history\s*\|\s*Desktop 1\.4\.5[.\d]*\s*\|/gi)) {
    let depth = 0, end = match.index;
    while (end < text.length) {
      if (text.startsWith('{{', end)) { depth++; end += 2; } else if (text.startsWith('}}', end)) { end += 2; if (--depth === 0) break; } else end++;
    }
    const body = text.slice(match.index + match[0].length, end - 2);
    for (const item of body.split(/\n\s*\*+\s*/)) if (CHANGED.test(item)) changes.push(plainText(item).trim());
  }
  return changes;
}
// Bullets between a page's infobox and its first heading.
function leadBullets(text) {
  const heading = text.search(/^==/m);
  const lead = heading >= 0 ? text.slice(0, heading) : text;
  return lead.split('\n').filter(line => /^\*(?!\*)/.test(line)).map(line => line.replace(/^\*\s*/, '').trim()).filter(Boolean);
}

async function terrariaAccessories() {
  const rows = [];
  for (let offset = 0; ; offset += 500) {
    const data = await api(WIKIS.Terraria.host, { action: 'cargoquery', tables: 'Items', fields: 'name,type,rare,hardmode,defense,tooltip,imagefile,unobtainable',
      where: "type HOLDS 'accessory'", limit: 500, offset });
    rows.push(...data.cargoquery.map(entry => entry.title));
    if (data.cargoquery.length < 500) break;
  }
  const unique = new Map();
  for (const row of rows) if (row.unobtainable !== '1' && !unique.has(row.name)) unique.set(row.name, row);
  return [...unique.values()];
}

async function calamityTitles() {
  const titles = new Set(), categories = ['Category:Accessory items'], seen = new Set();
  while (categories.length) {
    const category = categories.shift();
    if (seen.has(category)) continue;
    seen.add(category);
    let next = {};
    for (;;) {
      const data = await api(WIKIS.Calamity.host, { action: 'query', list: 'categorymembers', cmtitle: category, cmlimit: 500, cmtype: 'page|subcat', ...next });
      for (const member of data.query.categorymembers) {
        if (member.ns === 14 && !/vanity/i.test(member.title)) categories.push(member.title);
        if (member.ns === 0) titles.add(member.title);
      }
      if (!data.continue) break;
      next = data.continue;
    }
  }
  return [...titles];
}

// Phases follow the game's own flags: Hardmode items, and post-Moon Lord items, which the Terraria
// data marks only through rarity (Red and above).
const phaseOf = ({ hardmode, postml, rare }) => postml || rare >= 10 ? 'Post-Moon Lord' : hardmode ? 'Hardmode' : 'Pre-Hardmode';
const isWings = text => /\bwings?\b/i.test(text || '');

async function main() {
  const accessories = new Map();

  // Calamity accessories, and vanilla accessories that Calamity documents on its own pages.
  const vanilla = await terrariaAccessories();
  const titles = await calamityTitles();
  console.log('Found ' + vanilla.length + ' Terraria and ' + titles.length + ' Calamity accessory pages.');
  const calamityPages = await wikitexts(WIKIS.Calamity.host, [...titles, ...vanilla.map(row => row.name)]);
  const calamity = [];
  for (const [title, page] of calamityPages) {
    if (!page.text || accessories.has(page.title)) continue;
    const box = templateParams(page.text, 'item infobox');
    if (!box || !/accessory|wings/i.test((box.type || '') + ' ' + (box.type2 || ''))) continue;
    const tabs = setBonusTabs(page.text, SUMMARY);
    const lines = tabs && tabs[0].lines.length ? tabs[0].lines : plainText(box.tooltip || '').split('\n');
    calamity.push({ title: page.title, vanilla: !titles.includes(title), box, tab: { name: '', lines } });
  }
  await expandNumbers(WIKIS.Calamity.host, calamity.map(entry => entry.tab));
  for (const { title, vanilla: isVanilla, box, tab } of calamity) {
    const found = variant('', tab.lines.map(plainText).map(line => line.trim()).filter(Boolean), firstNumber(box.defense));
    accessories.set(title, {
      name: title, origin: isVanilla ? 'Terraria' : 'Calamity', url: pageUrl(WIKIS.Calamity.host, title),
      phase: phaseOf({ hardmode: /yes/i.test(box.hardmode || ''), postml: /yes/i.test(box.postml || ''), rare: firstNumber(box.rare) }),
      wings: isWings(box.type) || isWings(box.type2) || undefined, image: (/^[^|{}]+?\.(?:png|gif|webp)/i.exec(plainText(box.image || '')) || [title + '.png'])[0],
      effects: found.effects, notes: found.notes, source: WIKIS.Calamity.host,
    });
  }

  // The remaining vanilla accessories, from the Terraria wiki's item data. Vanilla pages often list exact
  // numbers under the introduction where the tooltip only says "minor increase", so those bullets are used
  // when the tooltip gives no numbers and no condition such as daytime or low health.
  const rows = vanilla.filter(row => !accessories.has(row.name));
  const terrariaPages = await wikitexts(WIKIS.Terraria.host, rows.filter(row => !/vanity|furniture/.test(row.type)).map(row => row.name));
  let newer = 0;
  for (const row of rows) {
    const text = terrariaPages.get(row.name)?.text || '';
    if (NEWER.test(text)) { newer++; continue; }
    let lines = plainText(row.tooltip || '').split('\n').map(line => line.trim()).filter(Boolean);
    let found = variant('', lines, firstNumber(row.defense));
    if (!Object.keys(found.effects).length && !CONDITION.test(lines.join(' '))) {
      const lead = leadBullets(text).map(plainText).filter(Boolean);
      const fromPage = variant('', lead, firstNumber(row.defense));
      if (Object.keys(fromPage.effects).length) found = fromPage;
    }
    accessories.set(row.name, {
      name: row.name, origin: 'Terraria', url: pageUrl(WIKIS.Terraria.host, row.name),
      phase: phaseOf({ hardmode: row.hardmode === '1', rare: Number(row.rare) }), wings: isWings(row.type) || undefined,
      image: row.imagefile || row.name + '.png', effects: found.effects, notes: found.notes?.length ? found.notes : undefined, source: WIKIS.Terraria.host,
      changes: newerChanges(text),
    });
  }

  // Keep accessories with a stat bonus, and those whose text is about combat stats the tool does not add
  // up, such as arrow damage, so they can still be equipped and their effects read.
  const kept = [...accessories.values()].filter(item => Object.keys(item.effects).length || (item.notes || []).some(note => COMBAT.test(note)));
  console.log('Kept ' + kept.length + ' accessories (' + kept.filter(item => Object.keys(item.effects).length).length + ' with stat bonuses; ' +
    newer + ' Terraria 1.4.5 additions left out).');
  const corrected = JSON.parse(fs.readFileSync(path.join(root, 'data/stats-overrides.json'), 'utf8')).accessories || {};
  for (const item of kept) {
    if (item.changes?.length && !Object.hasOwn(corrected, item.name)) {
      problems.push('Terraria 1.4.5 changed "' + item.name + '"; add its 1.4.4.9 values to stats-overrides.json if they differ: ' + item.changes.join(' '));
    }
  }

  // Icons, from the wiki that documents each accessory.
  fs.mkdirSync(path.join(root, ICON_DIR), { recursive: true });
  const existing = new Map(fs.readdirSync(path.join(root, ICON_DIR)).map(file => [file.replace(/\.[a-z]+$/, ''), file]));
  if (!flags.has('--skip-icons')) {
    const missing = kept.filter(item => flags.has('--refresh-icons') || !existing.has(fileSlug(item.name)));
    console.log('Downloading ' + missing.length + ' accessory icons (' + (kept.length - missing.length) + ' already saved).');
    for (const host of [WIKIS.Terraria.host, WIKIS.Calamity.host]) {
      const batch = missing.filter(item => item.source === host);
      for (const chunk of chunks(batch, 50)) {
        const files = chunk.map(item => 'File:' + item.image);
        const data = await api(host, { action: 'query', titles: files.join('|'), prop: 'imageinfo', iiprop: 'url|size|mime', redirects: 1 });
        const normalized = new Map((data.query.normalized || []).map(entry => [entry.from, entry.to]));
        const redirects = new Map((data.query.redirects || []).map(entry => [entry.from, entry.to]));
        const pages = Object.values(data.query.pages || {});
        for (const [i, item] of chunk.entries()) {
          const asked = normalized.get(files[i]) || files[i];
          const page = pages.find(entry => entry.title === (redirects.get(asked) || asked));
          const image = page && page.imageinfo && page.imageinfo[0];
          const extension = image && { 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' }[image.mime];
          if (!extension || image.width > ICON_LIMIT.pixels || image.height > ICON_LIMIT.pixels || image.size > ICON_LIMIT.bytes) {
            problems.push('No usable icon for "' + item.name + '"' + (image ? ' (only ' + image.mime + ', ' + image.width + '×' + image.height + ', ' + image.size + ' bytes)' : ''));
            continue;
          }
          const response = await request(image.url);
          if (!response) { problems.push('Icon download failed for "' + item.name + '"'); continue; }
          const old = existing.get(fileSlug(item.name));
          if (old) fs.rmSync(path.join(root, ICON_DIR, old));
          const file = fileSlug(item.name) + '.' + extension;
          fs.writeFileSync(path.join(root, ICON_DIR, file), Buffer.from(await response.arrayBuffer()));
          existing.set(fileSlug(item.name), file);
        }
      }
    }
  }

  const phases = Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'data/phases.json'), 'utf8')));
  const out = kept.map(({ image, changes, ...item }) => {
    const file = existing.get(fileSlug(item.name));
    if (!file) problems.push('No icon saved for "' + item.name + '"');
    return Object.fromEntries(Object.entries({ ...item, sprite: file ? ICON_DIR + '/' + file : undefined }).filter(([, value]) => value !== undefined));
  }).sort((a, b) => phases.indexOf(a.phase) - phases.indexOf(b.phase) || a.name.localeCompare(b.name, 'en'));
  const used = new Set(out.map(item => item.sprite && path.basename(item.sprite)));
  const unused = [...existing.values()].filter(file => !used.has(file));
  if (unused.length) problems.push('Unused icons in ' + ICON_DIR + ': ' + unused.join(', '));

  const about = 'Generated by scripts/fetch-accessories.cjs on ' + new Date().toISOString().slice(0, 10) +
    '. Put manual fixes under "accessories" in stats-overrides.json.';
  fs.writeFileSync(path.join(root, 'data/loadout/accessories.json'), JSON.stringify({ about, accessories: out }, null, 2) + '\n');
  const unparsed = out.reduce((sum, item) => sum + (item.notes || []).length, 0);
  console.log('Wrote ' + out.length + ' accessories (' + out.filter(item => item.origin === 'Calamity').length + ' Calamity, ' +
    out.filter(item => item.origin === 'Terraria').length + ' Terraria; ' + unparsed + ' bonus lines kept as notes).');
  if (problems.length) console.log('Check these:\n- ' + [...new Set(problems)].join('\n- '));
}

main().catch(error => { console.error(error); process.exit(1); });
