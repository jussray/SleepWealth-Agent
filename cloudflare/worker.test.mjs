import test from 'node:test';
import assert from 'node:assert/strict';
import worker, { calculateExample, compareExamples } from './worker.mjs';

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

const defaults = {start:10000,income:2000,expense:3500};
test('default example',()=>assert.deepEqual(calculateExample(defaults,new URLSearchParams()),{start:10000,income:2000,expense:3500,net:-1500,end:8500}));
test('custom numbers calculate exactly in cents',()=>assert.deepEqual(calculateExample(defaults,new URLSearchParams('start=120.50&increase=3.10&decrease=5.25')),{start:12050,income:310,expense:525,net:-215,end:11835}));
test('negative outcome is represented without clamping',()=>assert.equal(calculateExample(defaults,new URLSearchParams('start=0&increase=0&decrease=1')).end,-100));
test('rejects invalid and duplicate inputs',()=>{for(const s of ['start=-1','start=NaN','start=1e2','start=1000.01','start=1.001','start=1&start=2','increase=%3Cscript%3E','decrease='])assert.throws(()=>calculateExample(defaults,new URLSearchParams(s)),RangeError)});
test('lab form recalculates fictional amounts and fails safely', async () => {
  const r = await request('/lab?start=120.50&increase=3.10&decrease=5.25');
  const html = await r.text();
  assert.equal(r.status, 200);
  assert.ok(html.includes('<dd>$118.35</dd>'));
  assert.ok(html.includes('name="start"'));
  assert.match(r.headers.get('content-security-policy'), /form-action 'self'/);
  assert.equal((await request('/lab?start=NaN')).status, 400);
  assert.equal((await request('/lab?start=1&start=2')).status, 400);
  assert.equal((await request('/lab','POST')).status, 405);
});

test('comparison uses the same starting balance and preserves losses', () => {
  assert.deepEqual(compareExamples(10000,2500,4000).map(x=>[x.change,x.end]),[[0,10000],[2500,12500],[-4000,6000],[-1500,8500]]);
  assert.equal(compareExamples(0,0,100)[3].end,-100);
  for (const n of [-1,1.5,100001,NaN,Infinity]) assert.throws(()=>compareExamples(n,0,0),RangeError);
});
test('demo presents comparison and clear financial and privacy disclosures', async () => {
  const html = await (await request('/lab?start=100&increase=25&decrease=40')).text();
  assert.match(html,/Compare hypothetical outcomes/);
  assert.match(html,/Combined example/);
  assert.match(html,/not investment, legal or tax advice/);
  assert.match(html,/may lose value, including principal/);
  assert.match(html,/browser history or ordinary hosting logs/);
  assert.match(html,/No orders, deposits, withdrawals, custody or brokerage connections/);
});

test('lab rejects oversized, duplicate and unexpected query inputs', async () => {
  for (const path of ['/lab?start=1&start=2','/lab?scenario=budget&scenario=resource','/lab?unknown=1','/lab?start='+'1'.repeat(513)]) {
    assert.equal((await request(path)).status,400);
  }
});
test('query variants are not indexed and carry privacy notice before inputs', async () => {
  const response = await request('/lab?start=20');
  assert.equal(response.headers.get('x-robots-tag'),'noindex, follow');
  const html = await response.text();
  assert.ok(html.indexOf('Use invented amounts only') < html.indexOf('<form'));
  assert.equal((await request('/lab')).headers.get('x-robots-tag'),null);
  assert.equal((await request('/health')).headers.get('x-robots-tag'),'noindex, nofollow');
});
test('HEAD responses contain no body and reject writes', async () => {
  for (const path of ['/','/lab','/health','/robots.txt','/sitemap.xml']) {
    const response=await request(path,'HEAD');
    assert.equal(response.status,200);
    assert.equal(await response.text(),'');
    assert.equal((await request(path,'POST')).status,405);
  }
});

test('D1 reads only the generated educational receipt, with a fixed bound key', async () => {
  const {default: demo} = await import('./public-review-demo.mjs');
  const {readDemoReceipt, DEMO_FINGERPRINT} = await import('./receipt-store.mjs');
  const db = {prepare(sql) {
    assert.match(sql, /WHERE fingerprint = \?/);
    assert.match(sql, /public_educational_demo/);
    return {bind(key) {
      assert.equal(key, DEMO_FINGERPRINT);
      return {first: async () => ({payload: JSON.stringify(demo)})};
    }};
  }};
  const rows = await readDemoReceipt({DB:db});
  assert.equal(rows.length, 3);
  assert.equal(rows[0].status,'REVIEW_READY');
  assert.deepEqual(rows[1].missing,['rights_confirmed','delivery_ready']);
  const r=await request('/lab','GET',{DB:db});
  assert.match(await r.text(), /Stored educational review demo/);
  assert.equal((await (await request('/health','GET',{DB:db})).json()).d1_review_demo_verified,true);
});
test('missing, corrupt or unavailable D1 never claims a verified demo', async () => {
  for (const env of [{}, {DB:{prepare:()=>({bind:()=>({first:async()=>null})})}}, {DB:{prepare:()=>({bind:()=>({first:async()=>({payload:'<script>bad</script>'})})})}}, {DB:{prepare:()=>{throw Error('offline')}}}]) {
    const r=await request('/lab','GET',env);
    const html=await r.text();
    assert.match(html,/Stored review demo unavailable/);
    assert.doesNotMatch(html, /<script>bad/);
    assert.equal((await (await request('/health','GET',env)).json()).d1_review_demo_verified,false);
  }
});
