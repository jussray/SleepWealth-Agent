const WELCOME = "<!doctype html>\n<html lang=\"en\" data-theme=\"night-mineral\">\n<head>\n<meta charset=\"utf-8\">\n<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n<meta name=\"referrer\" content=\"no-referrer\">\n<title>Sleep Wealth | Welcome</title>\n<style>\n:root{color-scheme:dark;--void:#0b0f0c;--stone:#151a15;--bone:#eee5cc;--muted:#a8ad98;--lichen:#d6ff45;--copper:#c8784d;--glacier:#9ae7df;--line:#343b31;font-family:system-ui,sans-serif}\n*{box-sizing:border-box}\nbody{margin:0;min-height:100vh;background:radial-gradient(ellipse at 85% 10%,#35271f,transparent 40%),var(--void);color:var(--bone)}\nmain{max-width:1060px;margin:auto;padding:clamp(24px,7vw,80px) 24px}\nheader{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}\n.brand{font-weight:900;letter-spacing:.14em;text-transform:uppercase}\n.boundary{color:var(--glacier);font-size:.8rem;font-weight:750}\n.hero{padding:clamp(32px,8vw,84px) 0 36px;max-width:760px}\n.eyebrow{color:var(--lichen);font-size:.8rem;font-weight:750;letter-spacing:.12em;text-transform:uppercase}\nh1{font-size:clamp(2.8rem,8vw,6rem);line-height:.98;letter-spacing:-.065em;margin:.3em 0}\nh2{font-size:1.16rem;margin:0 0 10px}\np{line-height:1.65;color:var(--muted);max-width:68ch}\n.actions{display:flex;flex-wrap:wrap;gap:14px;margin:26px 0}\na{color:var(--glacier);text-underline-offset:4px}\n.action{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;border:1px solid var(--line);border-radius:4px 16px;text-decoration:none;font-weight:750}\n.primary{background:var(--lichen);color:var(--void);border-color:var(--lichen)}\na:focus-visible{outline:3px solid var(--glacier);outline-offset:5px}\n.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}\narticle{padding:22px;background:var(--stone);border:1px solid var(--line);border-radius:5px 22px}\narticle p{margin:0}\nfooter{border-top:1px solid var(--line);margin-top:32px;padding-top:18px;font-size:.86rem}\n</style>\n</head>\n<body>\n<main id=\"welcome-door\">\n<header><span class=\"brand\">Sleep Wealth</span><span class=\"boundary\">EDUCATIONAL SIMULATION ONLY</span></header>\n<section class=\"hero\" aria-labelledby=\"welcome-heading\">\n<p class=\"eyebrow\">Evidence before action</p>\n<h1 id=\"welcome-heading\">Welcome to Sleep Wealth.</h1>\n<p>A research and learning lab for comparing strategies, testing assumptions and\nunderstanding why a decision passes or fails. Explore the evidence, not promises\nof profit.</p>\n<div class=\"actions\"><a class=\"action primary\" href=\"/lab\">Explore the lab preview</a>\n<a class=\"action\" href=\"#how-it-works\">How it works</a></div>\n<p>No account is required for this demo. No real money, deposits, account\ncredentials or live execution are involved in this welcome flow.</p>\n</section>\n<section id=\"how-it-works\" aria-label=\"How it works\" class=\"grid\">\n<article><h2>Observe</h2><p>Separate recorded evidence from assumptions.</p></article>\n<article><h2>Evaluate</h2><p>Understand the rules, limitations and uncertainty behind a result.</p></article>\n<article><h2>Learn</h2><p>Review simulated outcomes and receipts without treating them as financial advice.</p></article>\n</section>\n<footer><p>Educational use only. Simulated results do not predict actual returns.\nFull lab migration is in progress. Registration and paid access are unavailable.</p></footer>\n</main>\n</body>\n</html>\n";
const LAB = "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>Sleep Wealth | Lab status</title><style>body{background:#0b0f0c;color:#eee5cc;font:1.1rem/1.6 system-ui,sans-serif;margin:auto;max-width:680px;padding:36px 24px}a{color:#d6ff45}p{color:#a8ad98}a:focus-visible{outline:3px solid #9ae7df;outline-offset:5px}</style></head><body><main><a href=\"/welcome\">Back to welcome</a><h1>Lab migration status</h1><p>Full lab is not connected to this Cloudflare runtime yet.</p><p>The welcome experience is available. Account registration, payments, financial execution and private records are not available here.</p><p>Educational use only. No earnings are promised.</p></main></body></html>";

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
    if (path === '/lab') return respond(LAB, 200, 'text/html; charset=utf-8');
    if (path === '/health') {
      const source_sha = /^[0-9a-f]{40}$/.test(env.SOURCE_SHA || '') ? env.SOURCE_SHA : null;
      return respond(JSON.stringify({
        status: 'ok', scope: 'welcome-only', provider: 'cloudflare',
        source_sha, full_lab_available: false, supabase_connected: false,
        live_execution: false, real_money: false, execution_authorized: false,
      }), 200, 'application/json; charset=utf-8');
    }
    return respond('Not found', 404, 'text/plain; charset=utf-8');
  },
};
