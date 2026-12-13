// Shared helpers for the wiki fetch scripts: polite requests, the MediaWiki API, and wikitext parsing.
const USER_AGENT = 'ClassAtlasFetcher/1.0 (personal fan project)';
const DELAY_MS = 1200;
const WIKIS = {
  Calamity: { host: 'calamitymod.wiki.gg' },
  Terraria: { host: 'terraria.wiki.gg' },
};

const sleep = ms => new Promise(done => setTimeout(done, ms));
let lastRequest = 0;
const check = require('./robots.cjs').guard(USER_AGENT, async url => {
  const response = await download(url, DELAY_MS);
  if (!response) throw Error('Missing robots.txt for ' + url);
  return response.text();
});
async function request(url) {
  return download(url, Math.max(DELAY_MS, await check(url)));
}
async function download(url, delay) {
  for (let attempt = 0; attempt < 7; attempt++) {
    const wait = lastRequest + delay - Date.now();
    if (wait > 0) await sleep(wait);
    lastRequest = Date.now();
    let response;
    try {
      response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(30000), headers: { 'User-Agent': USER_AGENT } });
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
async function api(host, params) {
  const url = 'https://' + host + '/api.php?' + new URLSearchParams({ format: 'json', ...params });
  const data = await (await request(url)).json();
  if (data.error) throw new Error(host + ': ' + JSON.stringify(data.error));
  return data;
}
const chunks = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));
const decode = text => String(text ?? '').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
// "https://terraria.wiki.gg/wiki/Spectre_armor" -> { host, title: "Spectre armor" }
function pageFromUrl(url) {
  const match = /^https:\/\/([^/]+)\/wiki\/(.+)$/.exec(url);
  return match && { host: match[1], title: decodeURIComponent(match[2]).replaceAll('_', ' ').replace(/#.*$/, '') };
}
const cargoString = text => "'" + text.replaceAll('\\', '\\\\').replaceAll("'", "\\'") + "'";

// Current wikitext for many pages, 50 per request. Returns title -> { text, title } with redirects
// followed, or { interwiki } when the wiki sends the title to another wiki.
async function wikitexts(host, titles) {
  const found = new Map();
  for (const chunk of chunks([...new Set(titles)], 50)) {
    const data = await api(host, { action: 'query', prop: 'revisions', rvprop: 'ids|timestamp|content', rvslots: 'main', titles: chunk.join('|'), redirects: 1 });
    const normalized = new Map((data.query.normalized || []).map(entry => [entry.from, entry.to]));
    const redirects = new Map((data.query.redirects || []).map(entry => [entry.from, entry]));
    const pages = Object.values(data.query.pages || {});
    for (const name of chunk) {
      const asked = normalized.get(name) || name;
      const target = redirects.get(asked);
      if (target && target.tointerwiki) { found.set(name, { interwiki: target.to }); continue; }
      const title = target ? target.to : asked;
      const page = pages.find(entry => entry.title === title);
      const text = page && page.revisions && page.revisions[0].slots.main['*'];
      if (text) found.set(name, { text, title, revision: page.revisions[0].revid, timestamp: page.revisions[0].timestamp });
    }
  }
  return found;
}

// Expands the templates in short wikitext snippets, such as the defense total in
// "+{{getSetInfo|Forbidden armor|defense}} defense", 20 snippets per request.
async function expandSnippets(host, snippets) {
  const SPLIT = '%%CLASS-ATLAS-SPLIT%%';
  const out = [];
  for (const chunk of chunks(snippets, 20)) {
    const data = await api(host, { action: 'expandtemplates', prop: 'wikitext', text: chunk.join('\n' + SPLIT + '\n') });
    const parts = data.expandtemplates.wikitext.split(SPLIT).map(part => part.trim());
    if (parts.length !== chunk.length) throw new Error(host + ' returned ' + parts.length + ' expansions for ' + chunk.length + ' snippets');
    out.push(...parts);
  }
  return out;
}

// Finds the first {{name ...}} template and returns its top-level parameters.
function templateParams(text, name) {
  const start = text.search(new RegExp('\\{\\{\\s*' + name + '\\s*[|\\n}]', 'i'));
  if (start < 0) return null;
  let depth = 0, end = start;
  for (let i = start; i < text.length; i++) {
    if (text.startsWith('{{', i) || text.startsWith('[[', i)) { depth++; i++; }
    else if (text.startsWith('}}', i) || text.startsWith(']]', i)) {
      depth--; i++;
      if (depth === 0) { end = i - 1; break; }
    }
  }
  const body = text.slice(start + 2, end);
  const parts = [];
  let current = '', level = 0;
  for (let i = 0; i < body.length; i++) {
    if (body.startsWith('{{', i) || body.startsWith('[[', i)) { level++; current += body.slice(i, i + 2); i++; continue; }
    if (body.startsWith('}}', i) || body.startsWith(']]', i)) { level--; current += body.slice(i, i + 2); i++; continue; }
    if (body[i] === '|' && level === 0) { parts.push(current); current = ''; continue; }
    current += body[i];
  }
  parts.push(current);
  const params = {};
  for (const part of parts.slice(1)) {
    const equals = part.indexOf('=');
    if (equals > 0) params[part.slice(0, equals).trim().toLowerCase()] = part.slice(equals + 1).trim();
  }
  return params;
}

// Wikitext to plain text: links become their labels and other templates are dropped.
function plainText(text) {
  let out = decode(text)
    .replace(/<ref[^>]*\/>|<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\{\{(?:item|il|i|eil)\|([^|}]+)[^{}]*\}\}/gi, '$1')
    .replace(/\{\{(?:tooltip|tt|color|gameText)\|([^|}]+)[^{}]*\}\}/gi, '$1');
  for (let i = 0; i < 4; i++) out = out.replace(/\{\{[^{}]*\}\}/g, '');
  return out.replace(/'''?/g, '').replace(/[−–]/g, '-').replace(/[ \t]+/g, ' ').trim();
}
// The first number in a wikitext value, such as "32" in "32 / 38" or "9" in "9%".
function firstNumber(value) {
  const match = /-?\d+(?:\.\d+)?/.exec(plainText(value || ''));
  return match ? Number(match[0]) : null;
}

module.exports = { WIKIS, request, api, chunks, decode, pageFromUrl, cargoString, wikitexts, expandSnippets, templateParams, plainText, firstNumber };
