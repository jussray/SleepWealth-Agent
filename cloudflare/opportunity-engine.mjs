// SleepWealth Opportunity Engine — increment 1 (pure logic, no I/O).
//
// HARD LIMITS (enforced here and by tests, not by convention):
// - No real-money execution exists in this module or anywhere it is wired.
//   There is deliberately NO execute/spend/order function exported.
// - Default real-money authority is ZERO and both spending caps are ZERO.
//   authorizeSpend() therefore denies every non-zero amount, always.
// - The approval queue has exactly two exits: FOUNDER_APPROVED and REJECTED.
//   Every other transition throws.
// - Every revenue/performance string is produced through labelClaim() and
//   carries an evidence status. Projections are labeled as projections.

// ---------------------------------------------------------------- caps ----
export const SPENDING_CAPS = Object.freeze({
  REAL_MONEY_AUTHORITY_CENTS: 0,
  PER_ACTION_CAP_CENTS: 0,
  DAILY_CAP_CENTS: 0,
});

// Returns {allowed:false, reason} for any real-money amount while authority
// is zero. Zero-amount (no-spend) actions are the only ones that can pass,
// and even they still require founder approval via the queue.
export function authorizeSpend({amountCents, spentTodayCents = 0} = {}) {
  if (!Number.isSafeInteger(amountCents) || amountCents < 0) {
    return {allowed: false, reason: 'invalid_amount'};
  }
  if (SPENDING_CAPS.REAL_MONEY_AUTHORITY_CENTS === 0 && amountCents > 0) {
    return {allowed: false, reason: 'real_money_authority_is_zero'};
  }
  if (amountCents > SPENDING_CAPS.PER_ACTION_CAP_CENTS) {
    return {allowed: false, reason: 'exceeds_per_action_cap'};
  }
  if (spentTodayCents + amountCents > SPENDING_CAPS.DAILY_CAP_CENTS) {
    return {allowed: false, reason: 'exceeds_daily_cap'};
  }
  return {allowed: true, reason: 'within_caps'};
}

// ------------------------------------------------------------ truthmode ----
export const EVIDENCE_STATUSES = Object.freeze(['UNVERIFIED', 'MEASURED', 'PROJECTED']);

// The ONLY way revenue/performance text leaves this engine. PROJECTED claims
// are suffixed so they can never be read as measured fact.
export function labelClaim(text, status) {
  if (!EVIDENCE_STATUSES.includes(status)) throw new RangeError(`unknown evidence status: ${status}`);
  if (status === 'PROJECTED') return `${text} [PROJECTED — estimate only, not measured earnings]`;
  if (status === 'MEASURED') return `${text} [MEASURED — backed by an outcome-ledger record]`;
  return `${text} [UNVERIFIED — source signal only, not measured]`;
}

// --------------------------------------------------------------- scorer ----
// Explicit, deterministic rules. Input signals come from a source adapter;
// every field is a raw observation, never a fabricated estimate presented
// as fact. Margin/cost figures supplied by a source are scored as given and
// the resulting claim stays UNVERIFIED (or PROJECTED where noted).
export const HARD_RISK_FLAGS = Object.freeze([
  'requires_real_money_execution',
  'requires_account_credentials',
  'requires_external_signup',
  'legal_or_platform_restricted',
  'guaranteed_returns_claim',
]);

export const SCORE_WEIGHTS = Object.freeze({demand: 0.35, profitability: 0.30, cost: 0.20, risk: 0.15});
export const QUEUE_THRESHOLD = 0.55;

const clamp01 = n => Math.min(1, Math.max(0, Number.isFinite(n) ? n : 0));

export function scoreOpportunity(input) {
  const reasons = [];
  const riskFlags = Array.isArray(input.riskFlags) ? [...input.riskFlags] : [];
  const hardFlags = riskFlags.filter(f => HARD_RISK_FLAGS.includes(f));

  // demand: source-provided 0..1 signal (e.g. normalized stars/downloads/postings)
  const demand = clamp01(input.demandSignal);
  // profitability: margin fraction 0..1; absent margin scores 0, never assumed
  const profitability = clamp01(input.marginFraction ?? 0);
  if (input.marginFraction == null) reasons.push('no_margin_evidence_scores_zero');
  // cost: cheaper is better; cost at/above the reference budget scores 0
  const costCents = Number.isSafeInteger(input.estimatedCostCents) && input.estimatedCostCents >= 0
    ? input.estimatedCostCents : null;
  const cost = costCents === null ? 0 : clamp01(1 - costCents / 10000); // $100 reference
  if (costCents === null) reasons.push('no_cost_evidence_scores_zero');
  if (costCents !== null && costCents > 0) reasons.push('nonzero_cost_blocked_by_zero_authority_until_founder_changes_caps');
  // risk: start clean, each soft flag costs 0.25
  const softFlags = riskFlags.filter(f => !HARD_RISK_FLAGS.includes(f));
  const risk = clamp01(1 - 0.25 * softFlags.length);

  const total = SCORE_WEIGHTS.demand * demand
    + SCORE_WEIGHTS.profitability * profitability
    + SCORE_WEIGHTS.cost * cost
    + SCORE_WEIGHTS.risk * risk;

  let verdict;
  if (hardFlags.length) {
    verdict = 'REJECTED_BY_RULES';
    reasons.push('hard_risk_flags:' + hardFlags.join(','));
  } else if (total >= QUEUE_THRESHOLD) {
    verdict = 'QUEUE_FOR_FOUNDER';
  } else {
    verdict = 'REJECTED_BY_RULES';
    reasons.push(`below_threshold:${total.toFixed(3)}<${QUEUE_THRESHOLD}`);
  }
  return {
    demand, profitability, cost, risk, total: Number(total.toFixed(6)),
    verdict, reasons, riskFlags,
    evidenceStatus: 'UNVERIFIED',
  };
}

// --------------------------------------------------------- queue machine ---
export const QUEUE_STATES = Object.freeze(['QUEUED', 'FOUNDER_APPROVED', 'REJECTED']);
const TRANSITIONS = Object.freeze({
  QUEUED: Object.freeze(['FOUNDER_APPROVED', 'REJECTED']),
  FOUNDER_APPROVED: Object.freeze([]),
  REJECTED: Object.freeze([]),
});

// The only state-change function for the queue. FOUNDER_APPROVED is a
// terminal record state only — nothing in this engine acts on it; acting
// would require a separate founder-gated execution system that does not
// exist in this repository.
export function transitionQueueState(current, next, {decidedBy} = {}) {
  if (!QUEUE_STATES.includes(current)) throw new RangeError(`unknown queue state: ${current}`);
  if (!TRANSITIONS[current].includes(next)) {
    throw new RangeError(`illegal queue transition: ${current} -> ${next}`);
  }
  if (decidedBy !== 'founder') throw new RangeError('queue decisions require decidedBy=founder');
  return next;
}
