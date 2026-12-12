const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { guard, policy } = require('../scripts/robots.cjs');
const { run, inventory } = require('../scripts/evidence.cjs');

test('wiki policy respects matching groups, longest path, wildcards, query and delays', async () => {
  const agent = 'ClassAtlasFetcher/1.0';
  const rules = 'User-agent: *\nDisallow: /\nUser-agent: ClassAtlasFetcher\nDisallow: /api*\nAllow: /api.php?good=1$\nCrawl-delay: 3';
  assert(!policy(rules, 'Other').allows('/wiki/Example'));
  const calls = [];
  const check = guard(agent, async url => { calls.push(url); return rules; });
  const origin = 'https://calamitymod.wiki.gg';
  assert.equal(await check(origin + '/api.php?good=1'), 3000);
  await assert.rejects(check(origin + '/api.php?good=12'), /Blocked/);
  await assert.rejects(check(origin + '/%61pi.php'), /Blocked/);
  await assert.rejects(check('https://example.org/api.php'), /Unexpected/);
  assert.deepEqual(calls, [origin + '/robots.txt']);
  await assert.rejects(guard(agent, async () => '<html>challenge</html>')(origin), /Invalid/);
});

test('targeted evidence survives blocked and missing pages and only refreshes changed inputs', async t => {
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'atlas-wiki-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const id = 'CalamityMod/GildedDagger';
  const row = inventory().find(item => item.id === id);
  const rows = [{ ...row, reasons: ['Review'] }, { ...row, id: 'unselected', reasons: [] }];
  const calls = [];
  const fetchPages = async (host, titles) => {
    calls.push({ host, titles });
    return new Map([['Gilded Dagger', { title: 'Gilded Dagger', revision: 123, text: '<script>ignored</script>Example' }]]);
  };
  const request = args => run(args, rows, dir, fetchPages);
  await assert.rejects(request(['refresh']), /Choose/);
  await assert.rejects(request(['refresh', '--item', 'invalid']), /No catalog/);
  assert.equal((await request(['gaps'])).count, 1);
  assert.equal((await request(['refresh', '--changed'])).count, 0);
  assert.equal(calls.length, 0);
  const args = ['refresh', '--item', id];
  const { file } = (await request(args)).records[0];
  assert.deepEqual(calls, [{ host: 'calamitymod.wiki.gg', titles: ['Gilded Dagger'] }]);
  const saved = fs.readFileSync(file, 'utf8');
  assert.equal(JSON.parse(saved).excerpt, 'Example');
  assert.equal((await request(['gaps'])).records[0].cache, 'current');
  assert.equal((await request(['refresh', '--changed'])).count, 0);
  rows[0].fingerprint = 'release-change';
  for (const response of [async () => { throw Error('Blocked'); }, async () => new Map()]) {
    const result = await run(args, rows, dir, response);
    assert(result.records[0].error);
    assert.equal(fs.readFileSync(file, 'utf8'), saved);
  }
  assert.equal((await request(['refresh', '--changed'])).count, 1);
  assert.equal(calls.length, 2);
  fs.writeFileSync(file, '{}');
  assert.equal((await request(['gaps'])).records[0].cache, 'invalid');
});
