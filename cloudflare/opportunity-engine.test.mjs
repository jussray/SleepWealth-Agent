import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SPENDING_CAPS, authorizeSpend, scoreOpportunity, transitionQueueState,
  labelClaim, HARD_RISK_FLAGS,
} from './opportunity-engine.mjs';
import {runDiscoveryPass, BLOCKED_SOURCES} from './opportunity-sources.mjs';
import {persistDiscovery, decideOpportunity, readOutcomeLedger} from './opportunity-store.mjs';
import * as engine from './opportunity-engine.mjs';

// ------------------------------------------------------------- scorer ----
test('scorer: strong free signal queues for founder; weak signal is rejected', () => {
  const strong = scoreOpportunity({demandSignal: 1, marginFraction: 0.8, estimatedCostCents: 0, riskFlags: []});
  assert.equal(strong.verdict, 'QUEUE_FOR_FOUNDER');
  assert.ok(strong.total >= 0.55);
  const weak = scoreOpportunity({demandSignal: 0.05, marginFraction: null, estimatedCostCents: null, riskFlags: []});
  assert.equal(weak.verdict, 'REJECTED_BY_RULES');
  assert.ok(weak.reasons.some(r => r.startsWith('below_threshold')));
});

test('scorer: absent margin/cost evidence scores zero, never assumed', () => {
  const s = scoreOpportunity({demandSignal: 0.5, marginFraction: null, estimatedCostCents: null, riskFlags: []});
  assert.equal(s.profitability, 0);
  assert.equal(s.cost, 0);
  assert.ok(s.reasons.includes('no_margin_evidence_scores_zero'));
  assert.equal(s.evidenceStatus, 'UNVERIFIED');
});

test('scorer: every hard risk flag forces rejection regardless of score', () => {
  for (const flag of HARD_RISK_FLAGS) {
    const s = scoreOpportunity({demandSignal: 1, marginFraction: 1, estimatedCostCents: 0, riskFlags: [flag]});
    assert.equal(s.verdict, 'REJECTED_BY_RULES', flag);
  }
});

test('scorer: soft risk flags lower the risk component deterministically', () => {
  const a = scoreOpportunity({demandSignal: 1, marginFraction: 1, estimatedCostCents: 0, riskFlags: ['x']});
  const b = scoreOpportunity({demandSignal: 1, marginFraction: 1, estimatedCostCents: 0, riskFlags: ['x', 'y']});
  assert.equal(a.risk, 0.75);
  assert.equal(b.risk, 0.5);
});

// --------------------------------------------------------------- caps ------
test('caps: defaults are zero authority and zero caps', () => {
  assert.equal(SPENDING_CAPS.REAL_MONEY_AUTHORITY_CENTS, 0);
  assert.equal(SPENDING_CAPS.PER_ACTION_CAP_CENTS, 0);
  assert.equal(SPENDING_CAPS.DAILY_CAP_CENTS, 0);
  assert.ok(Object.isFrozen(SPENDING_CAPS));
});

test('caps: any positive spend is denied; invalid amounts are denied', () => {
  assert.deepEqual(authorizeSpend({amountCents: 1}), {allowed: false, reason: 'real_money_authority_is_zero'});
  assert.equal(authorizeSpend({amountCents: 100000}).allowed, false);
  assert.equal(authorizeSpend({amountCents: -5}).allowed, false);
  assert.equal(authorizeSpend({amountCents: 1.5}).allowed, false);
  // zero-amount (no-spend) is the only pass, and still needs queue approval
  assert.equal(authorizeSpend({amountCents: 0}).allowed, true);
});

// -------------------------------------------------------------- queue ------
test('queue: only exits from QUEUED are FOUNDER_APPROVED and REJECTED, founder only', () => {
  assert.equal(transitionQueueState('QUEUED', 'FOUNDER_APPROVED', {decidedBy: 'founder'}), 'FOUNDER_APPROVED');
  assert.equal(transitionQueueState('QUEUED', 'REJECTED', {decidedBy: 'founder'}), 'REJECTED');
  assert.throws(() => transitionQueueState('QUEUED', 'FOUNDER_APPROVED', {decidedBy: 'agent'}), /founder/);
  assert.throws(() => transitionQueueState('QUEUED', 'QUEUED', {decidedBy: 'founder'}), /illegal/);
  assert.throws(() => transitionQueueState('FOUNDER_APPROVED', 'REJECTED', {decidedBy: 'founder'}), /illegal/);
  assert.throws(() => transitionQueueState('REJECTED', 'FOUNDER_APPROVED', {decidedBy: 'founder'}), /illegal/);
  assert.throws(() => transitionQueueState('QUEUED', 'EXECUTED', {decidedBy: 'founder'}), /illegal/);
});

test('engine exports no execution path', () => {
  const names = Object.keys(engine).join(' ').toLowerCase();
  for (const banned of ['execute', 'spendmoney', 'placeorder', 'purchase', 'signup']) {
    assert.ok(!names.includes(banned), `unexpected export matching ${banned}`);
  }
});

// ---------------------------------------------------------- truthmode ------
test('truthmode: claims always carry a status; projections are labeled as projections', () => {
  assert.match(labelClaim('Revenue $5', 'PROJECTED'), /PROJECTED — estimate only, not measured earnings/);
  assert.match(labelClaim('Revenue $5', 'UNVERIFIED'), /UNVERIFIED/);
  assert.match(labelClaim('Revenue $5', 'MEASURED'), /MEASURED/);
  assert.throws(() => labelClaim('Revenue $5', 'FACT'), /unknown evidence status/);
});

// ---------------------------------------------------------- discovery ------
const jsonRes = (body, ok = true, status = 200) => ({ok, status, json: async () => body});

test('discovery: wired sources map real-shaped payloads; a failing source is BLOCKED with zero items', async () => {
  const fetchImpl = async url => {
    if (url.includes('api.github.com')) return jsonRes({items: [{id: 1, full_name: 'a/b', html_url: 'https://github.com/a/b', stargazers_count: 50000, forks_count: 10}]});
    if (url.includes('registry.npmjs.org')) return jsonRes({objects: [{package: {name: 'pkg'}, downloads: {weekly: 500000}}]});
    if (url.includes('remoteok.com')) return jsonRes([{legal: 'x'}, {id: 7, position: 'Dev', company: 'Co', url: 'https://remoteok.com/7', tags: []}]);
    if (url.includes('hn.algolia.com')) throw new Error('http_503');
    throw new Error('unexpected url ' + url);
  };
  const pass = await runDiscoveryPass(fetchImpl);
  const byId = Object.fromEntries(pass.map(r => [r.source, r]));
  assert.equal(byId['github-search'].items.length, 1);
  assert.equal(byId['github-search'].items[0].demandRaw.stars, 50000);
  assert.equal(byId['npm-search'].items.length, 1);
  assert.equal(byId['remoteok'].items.length, 1); // legal header row filtered out
  assert.equal(byId['hn-algolia'].status, 'BLOCKED');
  assert.equal(byId['hn-algolia'].items.length, 0);
  for (const b of BLOCKED_SOURCES) {
    assert.equal(byId[b.id].status, 'BLOCKED');
    assert.equal(byId[b.id].items.length, 0);
  }
});

// ------------------------------------------------------------- worker ------
test('worker wiring: no D1 binding means BLOCKED, never fabricated results', async () => {
  const {runScheduledDiscovery, default: worker} = await import('./worker.mjs');
  const run = await runScheduledDiscovery({});
  assert.equal(run.status, 'BLOCKED');
  assert.equal(run.persisted, 0);
  const res = await worker.fetch(new Request('https://example.invalid/opportunities'), {});
  assert.equal(res.status, 503);
  assert.equal((await res.json()).status, 'BLOCKED');
  const health = await (await worker.fetch(new Request('https://example.invalid/health'), {})).json();
  assert.equal(health.real_money_authority_cents, 0);
  assert.equal(health.execution_path, 'NONE');
});

// ------------------------------------------------------- store (fake D1) --
function fakeDb() {
  const tables = {opportunities: [], opportunity_scores: [], approval_queue: [], outcome_ledger: []};
  let seq = 0;
  const stmt = sql => ({
    _args: [],
    bind(...args) { this._args = args; return this; },
    async run() {
      if (sql.startsWith('INSERT OR IGNORE INTO opportunities')) {
        const [source, external_id, title, url, kind, discovered_at, demand_raw] = this._args;
        if (tables.opportunities.some(o => o.source === source && o.external_id === external_id)) return {meta: {changes: 0}};
        tables.opportunities.push({id: ++seq, source, external_id, title, url, kind, discovered_at, demand_raw, evidence_status: 'UNVERIFIED'});
        return {meta: {changes: 1}};
      }
      if (sql.startsWith('INSERT INTO opportunity_scores')) {
        const [opportunity_id, demand, profitability, cost, risk, total, verdict, reasons, scored_at] = this._args;
        tables.opportunity_scores.push({opportunity_id, demand, profitability, cost, risk, total, verdict, reasons, scored_at});
        return {meta: {changes: 1}};
      }
      if (sql.startsWith('INSERT INTO approval_queue')) {
        const [opportunity_id, enqueued_at] = this._args;
        tables.approval_queue.push({id: tables.approval_queue.length + 1, opportunity_id, state: 'QUEUED', enqueued_at});
        return {meta: {changes: 1}};
      }
      if (sql.startsWith('UPDATE approval_queue')) {
        const [state, decided_at, decided_by, id] = this._args;
        Object.assign(tables.approval_queue.find(q => q.id === id), {state, decided_at, decided_by});
        return {meta: {changes: 1}};
      }
      throw new Error('unhandled run: ' + sql);
    },
    async first() {
      if (sql.startsWith('SELECT id FROM opportunities')) {
        const [source, external_id] = this._args;
        return tables.opportunities.find(o => o.source === source && o.external_id === external_id) || null;
      }
      if (sql.startsWith('SELECT state FROM approval_queue')) {
        return tables.approval_queue.find(q => q.id === this._args[0]) || null;
      }
      if (sql.startsWith('SELECT COUNT(*)')) return {n: tables.outcome_ledger.length};
      throw new Error('unhandled first: ' + sql);
    },
    async all() { throw new Error('unhandled all: ' + sql); },
  });
  return {prepare: stmt, _tables: tables};
}

test('store: discovery persists + queues only above-threshold items; ledger stays honestly empty', async () => {
  const db = fakeDb();
  const pass = [
    {source: 'github-search', status: 'OK', kind: 'software', items: [
      {source: 'github-search', externalId: '1', title: 'a/b', url: 'https://github.com/a/b', demandSignal: 1, demandRaw: {stars: 9}, marginFraction: 0.9, estimatedCostCents: 0, riskFlags: []},
      {source: 'github-search', externalId: '2', title: 'c/d', url: 'https://github.com/c/d', demandSignal: 0.01, demandRaw: {}, marginFraction: null, estimatedCostCents: null, riskFlags: []},
    ]},
    {source: 'producthunt', status: 'BLOCKED', items: []},
  ];
  const {persisted, queued} = await persistDiscovery(db, pass, '2026-12-02T00:00:00Z');
  assert.equal(persisted, 2);
  assert.equal(queued, 1);
  // duplicate pass is idempotent
  assert.equal((await persistDiscovery(db, pass, '2026-12-02T01:00:00Z')).persisted, 0);

  const ledger = await readOutcomeLedger(db);
  assert.equal(ledger.status, 'EMPTY');
  assert.match(ledger.note, /No revenue is claimed/);

  // founder approval records a decision and nothing else
  const state = await decideOpportunity(db, 1, 'FOUNDER_APPROVED', {decidedBy: 'founder'});
  assert.equal(state, 'FOUNDER_APPROVED');
  assert.equal(db._tables.outcome_ledger.length, 0);
  await assert.rejects(() => decideOpportunity(db, 1, 'REJECTED', {decidedBy: 'founder'}), /illegal/);
  await assert.rejects(() => decideOpportunity(db, 999, 'REJECTED', {decidedBy: 'founder'}), /unknown queue id/);
});
