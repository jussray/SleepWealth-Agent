# SleepWealth Opportunity Engine — increment 1

"Earn while you sleep" starts with evidence, not execution. This increment
builds the smallest real slice of the autonomous opportunity + revenue
engine: discovery → scoring → a founder-only approval queue → an outcome
ledger. The fictional-money lab remains a separate component and is
untouched by this work.

## Hard limits (enforced in code and tests)

- **No real-money execution exists or was created.** There is no execute,
  order, purchase, signup, or posting function in the engine. The approval
  queue's `execution_path` column is constrained to `'NONE'` in D1.
- **Real-money authority is ZERO.** `SPENDING_CAPS` in
  `cloudflare/opportunity-engine.mjs` freezes authority, per-action cap,
  and daily cap at 0 cents; `authorizeSpend()` denies every positive amount.
- **No signups, purchases, or postings on the founder's behalf.** Discovery
  is read-only public-API querying.
- **No deploy.** The cron trigger in `wrangler.toml` is staged config only;
  deploying is a separate founder gate.

## Pipeline

1. **Discovery** — the Worker's `scheduled` handler (daily 06:17 UTC cron,
   staged) runs `runDiscoveryPass()` in `cloudflare/opportunity-sources.mjs`.
   Wired sources (public, credential-free, reachability-verified
   2026-12-02): GitHub repository search, npm registry search, RemoteOK
   public feed, Hacker News via Algolia. A source that fails or is
   rate-limited reports `BLOCKED` for that run with zero items — results
   are never fabricated. Product Hunt and Gumroad are `BLOCKED` by design:
   their adapters are not queried because the required credentials do not
   exist in this runtime.
2. **Evaluation** — `scoreOpportunity()` applies explicit weighted rules
   (demand 0.35, profitability 0.30, cost 0.20, risk 0.15; queue threshold
   0.55). Missing margin/cost evidence scores 0, never an assumed value.
   Hard risk flags (real-money execution, credentials, external signup,
   legal/platform restriction, guaranteed-returns claims) force rejection.
   Every opportunity and score persists to D1 via migration
   `0002_opportunity_engine.sql` (binding `DB`, database
   `sleepwealth-review`).
3. **Approval queue** — above-threshold opportunities enter
   `approval_queue` as `QUEUED`. The only exits are `FOUNDER_APPROVED` and
   `REJECTED`, and `transitionQueueState()` requires `decidedBy: 'founder'`.
   Approval records a decision only; nothing acts on it.
4. **Outcome ledger** — `outcome_ledger` is **EMPTY — no founder-approved
   actions have produced measured outcomes yet, and no revenue is
   claimed.** It stays empty until a future, separately gated system
   records measured outcomes with evidence links.

## Truthmode labeling

Every revenue/performance string the engine emits passes through
`labelClaim()` and carries `UNVERIFIED`, `MEASURED`, or `PROJECTED`.
Projected figures are suffixed "estimate only, not measured earnings" and
may never be emitted as fact. Discovery signals are `UNVERIFIED` by
construction.

## Read surface

`GET /opportunities` returns the queue (with per-item UNVERIFIED claim
labels) and the outcome-ledger status. Without the D1 binding or before
migration 0002 is applied it returns `503 BLOCKED` — never invented data.
Approval decisions are not accepted over HTTP in this increment.
