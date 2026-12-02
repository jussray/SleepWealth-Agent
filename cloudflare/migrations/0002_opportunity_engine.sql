-- SleepWealth Opportunity Engine — increment 1 (migration 0002).
-- Separate from the fictional-money lab: review_receipts (0001) is untouched.
-- No table here can authorize or record real-money execution; the queue's
-- only states are QUEUED / FOUNDER_APPROVED / REJECTED and approval is a
-- record of a founder decision, never an execution trigger.

CREATE TABLE IF NOT EXISTS opportunities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  kind TEXT NOT NULL,
  discovered_at TEXT NOT NULL,
  demand_raw TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(demand_raw)),
  evidence_status TEXT NOT NULL DEFAULT 'UNVERIFIED' CHECK(evidence_status IN ('UNVERIFIED','MEASURED','PROJECTED')),
  UNIQUE(source, external_id)
);

CREATE TABLE IF NOT EXISTS opportunity_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id),
  demand REAL NOT NULL CHECK(demand BETWEEN 0 AND 1),
  profitability REAL NOT NULL CHECK(profitability BETWEEN 0 AND 1),
  cost REAL NOT NULL CHECK(cost BETWEEN 0 AND 1),
  risk REAL NOT NULL CHECK(risk BETWEEN 0 AND 1),
  total REAL NOT NULL CHECK(total BETWEEN 0 AND 1),
  verdict TEXT NOT NULL CHECK(verdict IN ('QUEUE_FOR_FOUNDER','REJECTED_BY_RULES')),
  reasons TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(reasons)),
  scored_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS approval_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  opportunity_id INTEGER NOT NULL REFERENCES opportunities(id),
  state TEXT NOT NULL DEFAULT 'QUEUED' CHECK(state IN ('QUEUED','FOUNDER_APPROVED','REJECTED')),
  enqueued_at TEXT NOT NULL,
  decided_at TEXT,
  decided_by TEXT CHECK(decided_by IS NULL OR decided_by = 'founder'),
  real_money_authority_cents INTEGER NOT NULL DEFAULT 0 CHECK(real_money_authority_cents = 0),
  execution_path TEXT NOT NULL DEFAULT 'NONE' CHECK(execution_path = 'NONE')
);

-- Outcome ledger: honestly EMPTY until real founder-approved actions produce
-- measured outcomes. Rows may only be inserted by a future separately gated
-- system; measured_cents defaults to 0 and every row must cite its evidence.
CREATE TABLE IF NOT EXISTS outcome_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  queue_id INTEGER NOT NULL REFERENCES approval_queue(id),
  measured_at TEXT NOT NULL,
  outcome TEXT NOT NULL,
  measured_cents INTEGER NOT NULL DEFAULT 0,
  evidence_url TEXT NOT NULL,
  evidence_status TEXT NOT NULL DEFAULT 'MEASURED' CHECK(evidence_status = 'MEASURED')
);
