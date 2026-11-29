"""Public, informational welcome door; never an authentication or authority gate."""

WELCOME_HTML = """<!doctype html>
<html lang="en" data-theme="night-mineral">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>Sleep Wealth | Welcome</title>
<style>
:root{color-scheme:dark;--void:#0b0f0c;--stone:#151a15;--bone:#eee5cc;--muted:#a8ad98;--lichen:#d6ff45;--copper:#c8784d;--glacier:#9ae7df;--line:#343b31;font-family:system-ui,sans-serif}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;background:radial-gradient(ellipse at 85% 10%,#35271f,transparent 40%),var(--void);color:var(--bone)}
main{max-width:1060px;margin:auto;padding:clamp(24px,7vw,80px) 24px}
header{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap}
.brand{font-weight:900;letter-spacing:.14em;text-transform:uppercase}
.boundary{color:var(--glacier);font-size:.8rem;font-weight:750}
.hero{padding:clamp(32px,8vw,84px) 0 36px;max-width:760px}
.eyebrow{color:var(--lichen);font-size:.8rem;font-weight:750;letter-spacing:.12em;text-transform:uppercase}
h1{font-size:clamp(2.8rem,8vw,6rem);line-height:.98;letter-spacing:-.065em;margin:.3em 0}
h2{font-size:1.16rem;margin:0 0 10px}
p{line-height:1.65;color:var(--muted);max-width:68ch}
.actions{display:flex;flex-wrap:wrap;gap:14px;margin:26px 0}
a{color:var(--glacier);text-underline-offset:4px}
.action{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;border:1px solid var(--line);border-radius:4px 16px;text-decoration:none;font-weight:750}
.primary{background:var(--lichen);color:var(--void);border-color:var(--lichen)}
a:focus-visible{outline:3px solid var(--glacier);outline-offset:5px}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px}
article{padding:22px;background:var(--stone);border:1px solid var(--line);border-radius:5px 22px}
article p{margin:0}
footer{border-top:1px solid var(--line);margin-top:32px;padding-top:18px;font-size:.86rem}
</style>
</head>
<body>
<main id="welcome-door">
<header><span class="brand">Sleep Wealth</span><span class="boundary">EDUCATIONAL SIMULATION ONLY</span></header>
<section class="hero" aria-labelledby="welcome-heading">
<p class="eyebrow">Evidence before action</p>
<h1 id="welcome-heading">Welcome to Sleep Wealth.</h1>
<p>A research and learning lab for comparing strategies, testing assumptions and
understanding why a decision passes or fails. Explore the evidence, not promises
of profit.</p>
<div class="actions"><a class="action primary" href="/lab">Explore the paper lab</a>
<a class="action" href="#how-it-works">How it works</a></div>
<p>No account is required for this demo. No real money, deposits, account
credentials or live execution are involved in this welcome flow.</p>
</section>
<section id="how-it-works" aria-label="How it works" class="grid">
<article><h2>Observe</h2><p>Separate recorded evidence from assumptions.</p></article>
<article><h2>Evaluate</h2><p>Understand the rules, limitations and uncertainty behind a result.</p></article>
<article><h2>Learn</h2><p>Review simulated outcomes and receipts without treating them as financial advice.</p></article>
</section>
<footer><p>Educational use only. Simulated results do not predict actual returns.
Registration and paid access are not available through this page.</p></footer>
</main>
</body>
</html>
"""
