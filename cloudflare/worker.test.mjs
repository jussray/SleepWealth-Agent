import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const request = (path, method = 'GET', env = {}) =>
  worker.fetch(new Request('https://example.invalid' + path, { method }), env);

test('welcome is readable, links to migration status, and collects no credentials', async () => {
  for (const path of ['/', '/welcome']) {
    const res = await request(path);
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /Welcome to Sleep Wealth/);
    assert.match(html, /href="\/lab"/);
    assert.doesNotMatch(html, /<form|<script/i);
    assert.match(res.headers.get('content-security-policy'), /default-src 'none'/);
    assert.equal(res.headers.get('set-cookie'), null);
  }
});
test('lab is a migration status page and never redirects to legacy hosting', async () => {
  const res = await request('/lab');
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Full lab is not connected/);
  assert.equal(res.headers.get('location'), null);
});
test('health distinguishes welcome availability from full runtime', async () => {
  const sha = 'a'.repeat(40);
  const res = await request('/health', 'GET', { SOURCE_SHA: sha });
  const body = await res.json();
  assert.equal(body.source_sha, sha);
  assert.equal(body.full_lab_available, false);
  assert.equal(body.live_execution, false);
  assert.equal(body.real_money, false);
  assert.equal(body.supabase_connected, false);
  assert.equal((await (await request('/health')).json()).source_sha, null);
});
test('unimplemented routes and every mutation fail closed', async () => {
  for (const path of ['/api/stock/dry-run', '/connect/vybe', '/signup', '/pay']) {
    assert.equal((await request(path)).status, 404);
    assert.equal((await request(path, 'POST')).status, 405);
  }
  assert.equal((await request('/', 'POST')).status, 405);
});

test('fictional examples calculate positive and negative changes', async () => {
  for (const [scenario, result] of [['budget', '$85.00'], ['resource', '$112.00'], ['pricefall', '$80.00'], ['pricerise', '$110.00']]) {
    const response = await request('/lab?scenario=' + scenario);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.ok(html.includes('<dd>' + result + '</dd>'));
    assert.match(html, /Educational examples only/);
  }
  const invalid = await (await request('/lab?scenario=%3Cscript%3E')).text();
  assert.ok(!invalid.includes('<script>'));
  assert.ok(invalid.includes('Budget example'));
});
test('discovery metadata is canonical and indexes only public learning pages', async () => {
  const html = await (await request('/')).text();
  assert.match(html, /name="description"/);
  assert.match(html, /itemtype="https:\/\/schema.org\/WebSite"/);
  assert.ok(html.includes('<link rel="canonical" href="https://sleepwealth-agent.mcgill-raylene.workers.dev/">'));
  assert.match(html, /What is Sleep Wealth/);
  const sitemap = await (await request('/sitemap.xml')).text();
  assert.ok(sitemap.includes('<loc>https://sleepwealth-agent.mcgill-raylene.workers.dev/lab</loc>'));
  assert.ok(!sitemap.includes('/health'));
  const robots = await (await request('/robots.txt')).text();
  assert.match(robots, /Disallow: \/api\//);
  assert.equal((await request('/lab', 'POST')).status, 405);
});
