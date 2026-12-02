// D1 persistence for the Opportunity Engine (binding: DB, the existing
// sleepwealth-review database). Tables come from
// migrations/0002_opportunity_engine.sql. The fictional-money lab tables
// (review_receipts) are never read or written here.
//
// The outcome ledger starts EMPTY and stays empty until a founder-approved
// action produces a measured outcome recorded by a future, separately
// gated system. Nothing in this file writes outcome rows.

import {scoreOpportunity, transitionQueueState, labelClaim} from './opportunity-engine.mjs';

export async function persistDiscovery(db, passResults, discoveredAt = new Date().toISOString()) {
  let persisted = 0, queued = 0;
  for (const result of passResults) {
    for (const item of result.items || []) {
      const score = scoreOpportunity(item);
      const ins = await db.prepare(
        `INSERT OR IGNORE INTO opportunities
           (source, external_id, title, url, kind, discovered_at, demand_raw, evidence_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED')`
      ).bind(item.source, item.externalId, item.title, item.url, result.kind || item.source, discoveredAt,
        JSON.stringify(item.demandRaw ?? {})).run();
      if (!ins.meta?.changes) continue;
      persisted++;
      const row = await db.prepare('SELECT id FROM opportunities WHERE source = ? AND external_id = ?')
        .bind(item.source, item.externalId).first();
      await db.prepare(
        `INSERT INTO opportunity_scores
           (opportunity_id, demand, profitability, cost, risk, total, verdict, reasons, scored_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(row.id, score.demand, score.profitability, score.cost, score.risk, score.total,
        score.verdict, JSON.stringify(score.reasons), discoveredAt).run();
      if (score.verdict === 'QUEUE_FOR_FOUNDER') {
        await db.prepare(
          `INSERT INTO approval_queue (opportunity_id, state, enqueued_at) VALUES (?, 'QUEUED', ?)`
        ).bind(row.id, discoveredAt).run();
        queued++;
      }
    }
  }
  return {persisted, queued};
}

// The only queue exit path. Founder decision in, terminal state out.
// Approving records the decision ONLY — it executes nothing, spends
// nothing, and creates no outcome-ledger row.
export async function decideOpportunity(db, queueId, next, {decidedBy, decidedAt = new Date().toISOString()} = {}) {
  const row = await db.prepare('SELECT state FROM approval_queue WHERE id = ?').bind(queueId).first();
  if (!row) throw new RangeError(`unknown queue id: ${queueId}`);
  const state = transitionQueueState(row.state, next, {decidedBy});
  await db.prepare('UPDATE approval_queue SET state = ?, decided_at = ?, decided_by = ? WHERE id = ?')
    .bind(state, decidedAt, decidedBy, queueId).run();
  return state;
}

export async function readQueue(db) {
  const {results} = await db.prepare(
    `SELECT q.id AS queue_id, q.state, q.enqueued_at, q.decided_at,
            o.source, o.title, o.url, o.evidence_status, s.total AS score
       FROM approval_queue q
       JOIN opportunities o ON o.id = q.opportunity_id
       JOIN opportunity_scores s ON s.opportunity_id = o.id
      ORDER BY q.id DESC LIMIT 100`
  ).all();
  return results.map(r => ({
    ...r,
    claim: labelClaim(`Opportunity score ${r.score} for "${r.title}"`, 'UNVERIFIED'),
  }));
}

export async function readOutcomeLedger(db) {
  const row = await db.prepare('SELECT COUNT(*) AS n FROM outcome_ledger').first();
  return {
    status: row.n === 0 ? 'EMPTY' : 'HAS_MEASURED_OUTCOMES',
    count: row.n,
    note: row.n === 0
      ? 'EMPTY — no founder-approved actions have produced measured outcomes yet. No revenue is claimed.'
      : 'Rows below are measured outcomes recorded after founder approval.',
  };
}
