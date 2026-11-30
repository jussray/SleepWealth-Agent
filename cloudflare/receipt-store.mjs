import DEMO from './public-review-demo.mjs';

// Only the known synthetic demo can be read. No public write or arbitrary record lookup.
export const DEMO_FINGERPRINT = DEMO.fingerprint;
export async function readDemoReceipt(env = {}) {
  if (!env.DB) return null;
  try {
    const row = await env.DB.prepare(
      "SELECT payload FROM review_receipts WHERE fingerprint = ? AND scope = 'public_educational_demo' AND execution_authorized = 0"
    ).bind(DEMO_FINGERPRINT).first();
    if (!row || row.payload !== JSON.stringify(DEMO)) return null;
    return DEMO.items.map(({id, status, missing}) => ({id, status, missing:[...missing]}));
  } catch {
    return null;
  }
}
