import {readDemoReceipt} from './receipt-store.mjs';
import {runDiscoveryPass} from './opportunity-sources.mjs';
import {persistDiscovery, readQueue, readOutcomeLedger} from './opportunity-store.mjs';
import {SPENDING_CAPS} from './opportunity-engine.mjs';

// Opportunity Engine increment 1: cron discovery -> scored D1 records ->
// founder approval queue. Approval is a recorded decision only; this Worker
// exposes NO execution, signup, purchase, or posting path, and its
// real-money authority is zero (see opportunity-engine.mjs SPENDING_CAPS).
export async function runScheduledDiscovery(env = {}) {
  if (!env.DB) return {status: 'BLOCKED', reason: 'd1_binding_DB_absent', persisted: 0, queued: 0};
  const pass = await runDiscoveryPass(fetch);
  const {persisted, queued} = await persistDiscovery(env.DB, pass);
  return {
    status: 'OK', persisted, queued,
    sources: pass.map(r => ({source: r.source, status: r.status, items: (r.items || []).length})),
    real_money_authority_cents: SPENDING_CAPS.REAL_MONEY_AUTHORITY_CENTS,
  };
}
const WELCOME = "<!doctype html>\n<html lang=\"en\" data-theme=\"night-mineral\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<title>Sleep Wealth | Financial literacy and fictional money lab</title>\n<meta name=\"description\" content=\"Explore fictional budgets, costs and changing prices in an educational money lab. No real-money trades, deposits or earnings promises.\">\n<link rel=\"canonical\" href=\"https://sleepwealth-agent.mcgill-raylene.workers.dev/\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"Sleep Wealth\">\n<meta property=\"og:title\" content=\"Sleep Wealth | Financial literacy and fictional money lab\">\n<meta property=\"og:description\" content=\"Explore fictional budgets, costs and changing prices in an educational money lab. No real-money trades, deposits or earnings promises.\">\n<meta property=\"og:url\" content=\"https://sleepwealth-agent.mcgill-raylene.workers.dev/\">\n<meta name=\"twitter:card\" content=\"summary\">\n<style>\n:root{color-scheme:dark;--void:#0b0f0c;--stone:#151a15;--bone:#eee5cc;--muted:#a8ad98;--lichen:#d6ff45;--copper:#c8784d;--glacier:#9ae7df;--line:#343b31;font-family:system-ui,sans-serif}\n*{box-sizing:border-box}\nbody{margin:0;min-height:100vh;background:radial-gradient(ellipse at 85% 10%,#35271f,transparent 40%),var(--void);color:var(--bone)}\nmain{max-width:1060px;margin:auto;padding:clamp(24px,7vw,80px) 24px}\nheader{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}\n.brand{font-weight:900;letter-spacing:.14em;text-transform:uppercase}\n.boundary{color:var(--glacier);font-size:.8rem;font-weight:750}\n.hero{padding:clamp(32px,8vw,84px) 0 36px;max-width:760px}\n.eyebrow{color:var(--lichen);font-size:.8rem;font-weight:750;letter-spacing:.12em;text-transform:uppercase}\nh1{font-size:clamp(2.8rem,8vw,6rem);line-height:.98;letter-spacing:-.065em;margin:.3em 0}\nh2{font-size:1.16rem;margin:0 0 10px}\np{line-height:1.65;color:var(--muted);max-width:68ch}\n.actions{display:flex;flex-wrap:wrap;gap:14px;margin:26px 0}\na{color:var(--glacier);text-underline-offset:4px}\n.action{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;border:1px solid var(--line);border-radius:4px 16px;text-decoration:none;font-weight:750}\n.primary{background:var(--lichen);color:var(--void);border-color:var(--lichen)}\na:focus-visible{outline:3px solid var(--glacier);outline-offset:5px}\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}\narticle{padding:22px;background:var(--stone);border:1px solid var(--line);border-radius:5px 22px}\narticle p{margin:0}\nfooter{border-top:1px solid var(--line);margin-top:32px;padding-top:18px;font-size:.86rem}\n</style>\n</head>\n<body>\n<main id=\"welcome-door\" itemscope itemtype=\"https://schema.org/WebSite\"><meta itemprop=\"url\" content=\"https://sleepwealth-agent.mcgill-raylene.workers.dev/\">\n<header><span class=\"brand\" itemprop=\"name\">Sleep Wealth</span><span class=\"boundary\">EDUCATIONAL SIMULATION ONLY</span></header>\n<section class=\"hero\" aria-labelledby=\"welcome-heading\">\n<p class=\"eyebrow\">Evidence before action</p>\n<h1 id=\"welcome-heading\">Welcome to Sleep Wealth.</h1>\n<p>A research and learning lab for comparing strategies, testing assumptions and\nunderstanding why a decision passes or fails. Explore the evidence, not promises\nof profit.</p>\n<div class=\"actions\"><a class=\"action primary\" href=\"/lab\">Explore the money learning lab</a>\n<a class=\"action\" href=\"#how-it-works\">How it works</a></div>\n<p>No account is required for this demo. No real money, deposits, account\ncredentials or live execution are involved in this welcome flow.</p>\n</section>\n<section id=\"how-it-works\" aria-label=\"How it works\" class=\"grid\">\n<article><h2>Observe</h2><p>Separate recorded evidence from assumptions.</p></article>\n<article><h2>Evaluate</h2><p>Understand the rules, limitations and uncertainty behind a result.</p></article>\n<article><h2>Learn</h2><p>Review simulated outcomes and receipts without treating them as financial advice.</p></article>\n</section>\n<section aria-label=\"Common questions\"><h2>What is Sleep Wealth?</h2><p>Sleep Wealth is an educational research project about money, evidence and hypothetical outcomes. Its long-term vision is to explore sustainable income opportunities; it does not promise passive income.</p><h2>Can I trade real money here?</h2><p>No. The lab uses fictional examples only. It cannot connect to a brokerage, place orders, or accept deposits.</p><h2>What can I learn in the lab?</h2><p>Compare fictional budgets, revenue and expenses, and the effect of price changes on a hypothetical holding.</p></section><footer><p>Educational use only. Simulated results do not predict actual returns.\nThe fictional money lab is available; the legacy runtime is not connected. Registration and paid access are unavailable.</p></footer>\n</main>\n</body>\n</html>\n";
const SCENARIOS = Object.freeze({
  budget: {title: 'Budget example', start: 10000, income: 2000, expense: 3500, explanation: 'Income minus expenses changes the remaining fictional balance.'},
  resource: {title: 'Digital resource example', start: 10000, income: 3000, expense: 1800, explanation: 'Revenue is not profit. Costs reduce the result.'},
  pricefall: {title: 'Fictional price decline', start: 10000, income: 0, expense: 2000, explanation: 'A hypothetical holding lost value. A price change is not guaranteed income.'},
  pricerise: {title: 'Fictional price increase', start: 10000, income: 1500, expense: 500, explanation: 'A hypothetical increase is reduced by fictional costs. It does not predict actual returns.'}
});
const money = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);
export function calculateExample(defaults, params) {
  function amount(key, fallback) {
    const entries = params.getAll(key);
    if (!entries.length) return fallback;
    if (entries.length !== 1 || !/^\d{1,4}(?:\.\d{1,2})?$/.test(entries[0])) throw new RangeError('Invalid fictional amount');
    const [whole, fraction = ''] = entries[0].split('.');
    const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    if (cents > 100000) throw new RangeError('Invalid fictional amount');
    return cents;
  }
  const start = amount('start', defaults.start);
  const income = amount('increase', defaults.income);
  const expense = amount('decrease', defaults.expense);
  const net = income - expense;
  return {start, income, expense, net, end: start + net};
}
const LEARNING_DISCLOSURE = '<section aria-labelledby="disclosure-heading"><h2 id="disclosure-heading">Important information before using the lab</h2><p>Sleep Wealth provides educational examples, not investment, legal or tax advice. All balances, prices, costs and outcomes in this lab are fictional. A simulated gain is not earnings and does not predict future results. Real investments may lose value, including principal. No securities, digital assets or other financial products are offered through this lab. No orders, deposits, withdrawals, custody or brokerage connections are supported.</p><p>Use invented amounts only. Do not enter account details or other personal information. Inputs appear in the page URL and may be retained in browser history or ordinary hosting logs. This notice describes the demo; it is not a substitute for jurisdiction-specific legal review.</p></section>';
export function compareExamples(start, increase, decrease) {
  if (![start, increase, decrease].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 100000)) {
    throw new RangeError('Invalid fictional amount');
  }
  return [
    { label: 'No change', end: start, change: 0 },
    { label: 'Increase only', end: start + increase, change: increase },
    { label: 'Decrease only', end: start - decrease, change: -decrease },
    { label: 'Combined example', end: start + increase - decrease, change: increase - decrease }
  ];
}
function renderLab(params, reviewRows) {
  const labels = {'demo-digital-resource':'Digital resource example','demo-service':'Service example','demo-software':'Software example'};
  const evidence = {rights_confirmed:'Usage rights',quality_checked:'Quality check',delivery_ready:'Delivery readiness'};
  const reviewHtml = reviewRows === null
    ? '<p>Stored review demo unavailable.</p>'
    : '<p>Stored educational review demo. All candidates and evidence flags are invented for illustration, not verified business opportunities.</p><ul>' +
      reviewRows.map(row => '<li>' + labels[row.id] + ': ' + (row.status === 'REVIEW_READY' ? 'Ready for review' : 'Needs evidence: ' + row.missing.map(key => evidence[key]).join(', ')) + '</li>').join('') +
      '</ul><p>No revenue has been verified and no action is authorized.</p>';
  const requested = params.get('scenario');
  const key = Object.hasOwn(SCENARIOS, requested) ? requested : 'budget';
  const scenario = SCENARIOS[key];
  const {start, income, expense, net, end} = calculateExample(scenario, params);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sleep Wealth | Fictional money learning lab</title>
<meta name="description" content="Practice financial literacy with fictional budgets, resource costs and hypothetical price changes. No real-money transactions.">
<link rel="canonical" href="https://sleepwealth-agent.mcgill-raylene.workers.dev/lab">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sleep Wealth">
<meta property="og:title" content="Sleep Wealth | Fictional money learning lab">
<meta property="og:description" content="Practice financial literacy with fictional budgets, resource costs and hypothetical price changes. No real-money transactions.">
<meta property="og:url" content="https://sleepwealth-agent.mcgill-raylene.workers.dev/lab">
<meta name="twitter:card" content="summary">
<style>body{color-scheme:dark;background:#0b0f0c;color:#eee5cc;font:1rem/1.65 system-ui,sans-serif;margin:auto;max-width:760px;padding:24px}a{color:#9ae7df}a:focus-visible{outline:3px solid #d6ff45;outline-offset:4px}nav{display:flex;flex-wrap:wrap;gap:12px}nav a{padding:10px;border:1px solid #343b31;border-radius:8px}article{border:1px solid #343b31;background:#151a15;padding:20px;border-radius:12px;margin:20px 0}dl{display:grid;grid-template-columns:1fr auto;gap:8px}dd{margin:0;font-weight:bold}h1{line-height:1.15}form{display:grid;gap:12px}label{display:grid;gap:4px}input,button{font:inherit;padding:10px;color:inherit;background:#151a15;border:1px solid #626b57;border-radius:6px}button{background:#d6ff45;color:#0b0f0c;font-weight:bold}input:focus-visible,button:focus-visible{outline:3px solid #9ae7df;outline-offset:3px}</style></head><body><main><a href="/welcome">Back to welcome</a><h1>Fictional money learning lab</h1><p>Educational examples only. Select a scenario to compare fictional balances, expenses and price changes. Do not enter real account balances or personal information.</p><nav aria-label="Choose an example">${Object.entries(SCENARIOS).map(([id,s])=>'<a href="/lab?scenario='+id+'">'+s.title+'</a>').join('')}</nav><article><h2>${scenario.title}</h2><p>Use invented amounts only. Do not enter personal or account information. Values appear in the URL and may be stored in browser history or hosting logs.</p><form action="/lab" method="get"><input type="hidden" name="scenario" value="${key}"><label>Starting fictional dollars<input name="start" type="number" min="0" max="1000" step="0.01" required value="${(start/100).toFixed(2)}"></label><label>Fictional increase<input name="increase" type="number" min="0" max="1000" step="0.01" required value="${(income/100).toFixed(2)}"></label><label>Fictional decrease<input name="decrease" type="number" min="0" max="1000" step="0.01" required value="${(expense/100).toFixed(2)}"></label><button type="submit">Calculate example</button><a href="/lab?scenario=${key}">Reset example</a></form><dl><dt>Starting fictional balance</dt><dd>${money(start)}</dd><dt>Increase</dt><dd>${money(income)}</dd><dt>Decrease</dt><dd>${money(expense)}</dd><dt>Net change</dt><dd>${money(net)}</dd><dt>Ending fictional balance</dt><dd>${money(end)}</dd></dl><p>${scenario.explanation}</p></article><section aria-labelledby="compare-heading"><h2 id="compare-heading">Compare hypothetical outcomes</h2><p>These four calculations use the same fictional starting balance. They illustrate arithmetic, not predictions or recommendations.</p><table style="width:100%;text-align:left"><thead><tr><th scope="col">Example</th><th scope="col">Change</th><th scope="col">Ending balance</th></tr></thead><tbody>${compareExamples(start,income,expense).map(row=>'<tr><th scope="row">'+row.label+'</th><td>'+money(row.change)+'</td><td>'+money(row.end)+'</td></tr>').join('')}</tbody></table></section><section aria-labelledby="review-heading"><h2 id="review-heading">Product and service evidence review</h2>${reviewHtml}</section>${LEARNING_DISCLOSURE}<p>Full lab is not connected to this Cloudflare runtime. This practice lab has no real market data, orders, accounts, payments, deposits or earnings claims.</p></main></body></html>`;
}

const headers = {
  'Cache-Control': 'no-store',
  'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

export default {
  async scheduled(event, env = {}, ctx = {}) {
    const run = runScheduledDiscovery(env).catch(error => ({status: 'BLOCKED', reason: String(error?.message || error)}));
    if (ctx.waitUntil) ctx.waitUntil(run); else await run;
  },
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const path = url.pathname;
    const head = request.method === 'HEAD';
    const respond = (body, status, type, extra = {}) => new Response(head ? null : body, {
      status, headers: { ...headers, 'Content-Type': type, ...extra },
    });
    if (request.method !== 'GET' && !head) {
      return respond('Method not allowed', 405, 'text/plain; charset=utf-8', { Allow: 'GET, HEAD' });
    }
    if (path === '/' || path === '/welcome') return respond(WELCOME, 200, 'text/html; charset=utf-8');
    if (path === '/lab') {
      try {
        const params = url.searchParams;
        const allowed = new Set(['scenario','start','increase','decrease']);
        if (url.search.length > 512 || [...params.keys()].some(key => !allowed.has(key)) || params.getAll('scenario').length > 1) {
          return respond('Invalid fictional example parameters.', 400, 'text/plain; charset=utf-8', {'X-Robots-Tag':'noindex, nofollow'});
        }
        return respond(renderLab(params, await readDemoReceipt(env)), 200, 'text/html; charset=utf-8', {'Content-Security-Policy': headers['Content-Security-Policy'].replace("form-action 'none'", "form-action 'self'"), ...(url.search ? {'X-Robots-Tag':'noindex, follow'} : {})});
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        return respond('Enter fictional amounts between 0 and 1000 with at most two decimal places.', 400, 'text/plain; charset=utf-8');
      }
    }
    if (path === '/opportunities') {
      if (!env.DB) {
        return respond(JSON.stringify({status: 'BLOCKED', reason: 'd1_binding_DB_absent', queue: [], outcome_ledger: null}),
          503, 'application/json; charset=utf-8', {'X-Robots-Tag': 'noindex, nofollow'});
      }
      try {
        const [queue, ledger] = [await readQueue(env.DB), await readOutcomeLedger(env.DB)];
        return respond(JSON.stringify({
          status: 'OK', queue, outcome_ledger: ledger,
          real_money_authority_cents: SPENDING_CAPS.REAL_MONEY_AUTHORITY_CENTS,
          execution_path: 'NONE',
          note: 'All scores are UNVERIFIED source signals. No revenue is claimed. Approval decisions are founder-only and are not accepted over this read-only surface.',
        }), 200, 'application/json; charset=utf-8', {'X-Robots-Tag': 'noindex, nofollow'});
      } catch {
        return respond(JSON.stringify({status: 'BLOCKED', reason: 'opportunity_tables_unavailable_apply_migration_0002', queue: [], outcome_ledger: null}),
          503, 'application/json; charset=utf-8', {'X-Robots-Tag': 'noindex, nofollow'});
      }
    }
    if (path === '/robots.txt') return respond('User-agent: *\nAllow: /$\nAllow: /welcome$\nAllow: /lab\nAllow: /sitemap.xml\nDisallow: /api/\nDisallow: /health\nSitemap: https://sleepwealth-agent.mcgill-raylene.workers.dev/sitemap.xml\n', 200, 'text/plain; charset=utf-8');
    if (path === '/sitemap.xml') return respond('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://sleepwealth-agent.mcgill-raylene.workers.dev/</loc></url><url><loc>https://sleepwealth-agent.mcgill-raylene.workers.dev/lab</loc></url></urlset>', 200, 'application/xml; charset=utf-8');
    if (path === '/health') {
      const source_sha = /^[0-9a-f]{40}$/.test(env.SOURCE_SHA || '') ? env.SOURCE_SHA : null;
      return respond(JSON.stringify({
        status: 'ok', scope: 'welcome-only', educational_examples_available: true, provider: 'cloudflare',
        source_sha, full_lab_available: false, supabase_connected: false, d1_review_demo_verified: (await readDemoReceipt(env)) !== null,
        live_execution: false, real_money: false, execution_authorized: false,
        opportunity_engine: 'increment1', real_money_authority_cents: SPENDING_CAPS.REAL_MONEY_AUTHORITY_CENTS, execution_path: 'NONE',
      }), 200, 'application/json; charset=utf-8', {'X-Robots-Tag':'noindex, nofollow'});
    }
    return respond('Not found', 404, 'text/plain; charset=utf-8');
  },
};
