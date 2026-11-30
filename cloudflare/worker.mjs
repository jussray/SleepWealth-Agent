const WELCOME = "<!doctype html>\n<html lang=\"en\" data-theme=\"night-mineral\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<title>Sleep Wealth | Financial literacy and fictional money lab</title>\n<meta name=\"description\" content=\"Explore fictional budgets, costs and changing prices in an educational money lab. No real-money trades, deposits or earnings promises.\">\n<link rel=\"canonical\" href=\"https://sleepwealth-agent.mcgill-raylene.workers.dev/\">\n<meta property=\"og:type\" content=\"website\">\n<meta property=\"og:site_name\" content=\"Sleep Wealth\">\n<meta property=\"og:title\" content=\"Sleep Wealth | Financial literacy and fictional money lab\">\n<meta property=\"og:description\" content=\"Explore fictional budgets, costs and changing prices in an educational money lab. No real-money trades, deposits or earnings promises.\">\n<meta property=\"og:url\" content=\"https://sleepwealth-agent.mcgill-raylene.workers.dev/\">\n<meta name=\"twitter:card\" content=\"summary\">\n<style>\n:root{color-scheme:dark;--void:#0b0f0c;--stone:#151a15;--bone:#eee5cc;--muted:#a8ad98;--lichen:#d6ff45;--copper:#c8784d;--glacier:#9ae7df;--line:#343b31;font-family:system-ui,sans-serif}\n*{box-sizing:border-box}\nbody{margin:0;min-height:100vh;background:radial-gradient(ellipse at 85% 10%,#35271f,transparent 40%),var(--void);color:var(--bone)}\nmain{max-width:1060px;margin:auto;padding:clamp(24px,7vw,80px) 24px}\nheader{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}\n.brand{font-weight:900;letter-spacing:.14em;text-transform:uppercase}\n.boundary{color:var(--glacier);font-size:.8rem;font-weight:750}\n.hero{padding:clamp(32px,8vw,84px) 0 36px;max-width:760px}\n.eyebrow{color:var(--lichen);font-size:.8rem;font-weight:750;letter-spacing:.12em;text-transform:uppercase}\nh1{font-size:clamp(2.8rem,8vw,6rem);line-height:.98;letter-spacing:-.065em;margin:.3em 0}\nh2{font-size:1.16rem;margin:0 0 10px}\np{line-height:1.65;color:var(--muted);max-width:68ch}\n.actions{display:flex;flex-wrap:wrap;gap:14px;margin:26px 0}\na{color:var(--glacier);text-underline-offset:4px}\n.action{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;border:1px solid var(--line);border-radius:4px 16px;text-decoration:none;font-weight:750}\n.primary{background:var(--lichen);color:var(--void);border-color:var(--lichen)}\na:focus-visible{outline:3px solid var(--glacier);outline-offset:5px}\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}\narticle{padding:22px;background:var(--stone);border:1px solid var(--line);border-radius:5px 22px}\narticle p{margin:0}\nfooter{border-top:1px solid var(--line);margin-top:32px;padding-top:18px;font-size:.86rem}\n</style>\n</head>\n<body>\n<main id=\"welcome-door\" itemscope itemtype=\"https://schema.org/WebSite\"><meta itemprop=\"url\" content=\"https://sleepwealth-agent.mcgill-raylene.workers.dev/\">\n<header><span class=\"brand\" itemprop=\"name\">Sleep Wealth</span><span class=\"boundary\">EDUCATIONAL SIMULATION ONLY</span></header>\n<section class=\"hero\" aria-labelledby=\"welcome-heading\">\n<p class=\"eyebrow\">Evidence before action</p>\n<h1 id=\"welcome-heading\">Welcome to Sleep Wealth.</h1>\n<p>A research and learning lab for comparing strategies, testing assumptions and\nunderstanding why a decision passes or fails. Explore the evidence, not promises\nof profit.</p>\n<div class=\"actions\"><a class=\"action primary\" href=\"/lab\">Explore the money learning lab</a>\n<a class=\"action\" href=\"#how-it-works\">How it works</a></div>\n<p>No account is required for this demo. No real money, deposits, account\ncredentials or live execution are involved in this welcome flow.</p>\n</section>\n<section id=\"how-it-works\" aria-label=\"How it works\" class=\"grid\">\n<article><h2>Observe</h2><p>Separate recorded evidence from assumptions.</p></article>\n<article><h2>Evaluate</h2><p>Understand the rules, limitations and uncertainty behind a result.</p></article>\n<article><h2>Learn</h2><p>Review simulated outcomes and receipts without treating them as financial advice.</p></article>\n</section>\n<section aria-label=\"Common questions\"><h2>What is Sleep Wealth?</h2><p>Sleep Wealth is an educational research project about money, evidence and hypothetical outcomes. Its long-term vision is to explore sustainable income opportunities; it does not promise passive income.</p><h2>Can I trade real money here?</h2><p>No. The lab uses fictional examples only. It cannot connect to a brokerage, place orders, or accept deposits.</p><h2>What can I learn in the lab?</h2><p>Compare fictional budgets, revenue and expenses, and the effect of price changes on a hypothetical holding.</p></section><footer><p>Educational use only. Simulated results do not predict actual returns.\nThe fictional money lab is available; the legacy runtime is not connected. Registration and paid access are unavailable.</p></footer>\n</main>\n</body>\n</html>\n";
const SCENARIOS = Object.freeze({
  budget: {title: 'Budget example', start: 10000, income: 2000, expense: 3500, explanation: 'Income minus expenses changes the remaining fictional balance.'},
  resource: {title: 'Digital resource example', start: 10000, income: 3000, expense: 1800, explanation: 'Revenue is not profit. Costs reduce the result.'},
  pricefall: {title: 'Fictional price decline', start: 10000, income: 0, expense: 2000, explanation: 'A hypothetical holding lost value. A price change is not guaranteed income.'},
  pricerise: {title: 'Fictional price increase', start: 10000, income: 1500, expense: 500, explanation: 'A hypothetical increase is reduced by fictional costs. It does not predict actual returns.'}
});
const money = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toFixed(2);
function renderLab(key) {
  const scenario = Object.hasOwn(SCENARIOS, key) ? SCENARIOS[key] : SCENARIOS.budget;
  const net = scenario.income - scenario.expense;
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
<style>body{color-scheme:dark;background:#0b0f0c;color:#eee5cc;font:1rem/1.65 system-ui,sans-serif;margin:auto;max-width:760px;padding:24px}a{color:#9ae7df}a:focus-visible{outline:3px solid #d6ff45;outline-offset:4px}nav{display:flex;flex-wrap:wrap;gap:12px}nav a{padding:10px;border:1px solid #343b31;border-radius:8px}article{border:1px solid #343b31;background:#151a15;padding:20px;border-radius:12px;margin:20px 0}dl{display:grid;grid-template-columns:1fr auto;gap:8px}dd{margin:0;font-weight:bold}h1{line-height:1.15}</style></head><body><main><a href="/welcome">Back to welcome</a><h1>Fictional money learning lab</h1><p>Educational examples only. Select a scenario to compare fictional balances, expenses and price changes. No personal information is collected.</p><nav aria-label="Choose an example">${Object.entries(SCENARIOS).map(([id,s])=>'<a href="/lab?scenario='+id+'">'+s.title+'</a>').join('')}</nav><article><h2>${scenario.title}</h2><dl><dt>Starting fictional balance</dt><dd>${money(scenario.start)}</dd><dt>Increase</dt><dd>${money(scenario.income)}</dd><dt>Decrease</dt><dd>${money(scenario.expense)}</dd><dt>Net change</dt><dd>${money(net)}</dd><dt>Ending fictional balance</dt><dd>${money(scenario.start+net)}</dd></dl><p>${scenario.explanation}</p></article><p>Full lab is not connected to this Cloudflare runtime. This practice lab has no real market data, orders, accounts, payments, deposits or earnings claims.</p></main></body></html>`;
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
  async fetch(request, env = {}) {
    const path = new URL(request.url).pathname;
    const head = request.method === 'HEAD';
    const respond = (body, status, type, extra = {}) => new Response(head ? null : body, {
      status, headers: { ...headers, 'Content-Type': type, ...extra },
    });
    if (request.method !== 'GET' && !head) {
      return respond('Method not allowed', 405, 'text/plain; charset=utf-8', { Allow: 'GET, HEAD' });
    }
    if (path === '/' || path === '/welcome') return respond(WELCOME, 200, 'text/html; charset=utf-8');
    if (path === '/lab') return respond(renderLab(new URL(request.url).searchParams.get('scenario')), 200, 'text/html; charset=utf-8');
    if (path === '/robots.txt') return respond('User-agent: *\nAllow: /$\nAllow: /welcome$\nAllow: /lab\nAllow: /sitemap.xml\nDisallow: /api/\nDisallow: /health\nSitemap: https://sleepwealth-agent.mcgill-raylene.workers.dev/sitemap.xml\n', 200, 'text/plain; charset=utf-8');
    if (path === '/sitemap.xml') return respond('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://sleepwealth-agent.mcgill-raylene.workers.dev/</loc></url><url><loc>https://sleepwealth-agent.mcgill-raylene.workers.dev/lab</loc></url></urlset>', 200, 'application/xml; charset=utf-8');
    if (path === '/health') {
      const source_sha = /^[0-9a-f]{40}$/.test(env.SOURCE_SHA || '') ? env.SOURCE_SHA : null;
      return respond(JSON.stringify({
        status: 'ok', scope: 'welcome-only', educational_examples_available: true, provider: 'cloudflare',
        source_sha, full_lab_available: false, supabase_connected: false,
        live_execution: false, real_money: false, execution_authorized: false,
      }), 200, 'application/json; charset=utf-8');
    }
    return respond('Not found', 404, 'text/plain; charset=utf-8');
  },
};
