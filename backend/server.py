import argparse
import asyncio
import hashlib
import json
import os
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from approvals.queue import ApprovalQueue
from audit.logger import AuditLogger
from backend.external_observers import (
    external_crypto_sources_status,
    get_sideshift_public_catalog,
    normalize_pump_fun_public_evidence,
)
from backend.welcome import WELCOME_HTML
from broker.base import Order
from broker.factory import get_broker
from engine.evaluator import ProposalEvaluator
from engine.validator import RulesValidator
from execution.executor import ExecutionManager
from market import (
    CRYPTO_LANE,
    STOCK_LANE,
    LaneBoundFixtureProvider,
    NasdaqTraderUniverseProvider,
    get_lane_rules,
    normalize_lane,
    observe_market,
)
from market.providers import YahooPublicChartProvider
from portfolio.tracker import PortfolioTracker
from risk.gates import RiskGates
from rules import load_rules


_STOCK_UNIVERSE_PROVIDER = NasdaqTraderUniverseProvider()
STOCK_DEFAULT_QTY = 0.01
CRYPTO_DEFAULT_QTY = 0.00001


DASHBOARD_HTML = """<!doctype html>
<html lang="en" data-theme="night-mineral">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Sleep Wealth · Paper Lab</title>
<style>
:root{color-scheme:dark;font-family:"Avenir Next",Avenir,Inter,ui-sans-serif,system-ui,sans-serif;--void:#0b0f0c;--stone:#151a15;--stone-2:#1b211a;--bone:#eee5cc;--muted:#a8ad98;--lichen:#d6ff45;--copper:#c8784d;--glacier:#9ae7df;--fig:#3b2934;--line:#343b31}
*{box-sizing:border-box}body{margin:0;min-height:100vh;color:var(--bone);background:radial-gradient(circle at 84% 10%,rgba(200,120,77,.18),transparent 24%),radial-gradient(circle at 10% 88%,rgba(154,231,223,.08),transparent 22%),repeating-linear-gradient(90deg,rgba(238,229,204,.025) 0 1px,transparent 1px 42px),repeating-linear-gradient(0deg,rgba(238,229,204,.018) 0 1px,transparent 1px 42px),var(--void);display:grid;place-items:center;padding:24px}
main{--lane-accent:var(--lichen);--lane-shadow:var(--fig);position:relative;overflow:hidden;width:min(980px,100%);background:linear-gradient(180deg,var(--stone) 0%,#111510 100%);border:1px solid var(--line);border-radius:7px 30px 7px 30px;padding:34px;box-shadow:16px 16px 0 rgba(59,41,52,.62),0 34px 90px rgba(0,0,0,.38)}
main[data-lane="crypto"]{--lane-accent:var(--glacier);--lane-shadow:#34243d}
main:before{content:"SW / PAPER 02";position:absolute;right:22px;bottom:15px;color:#6d725f;font:700 .62rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.16em}
.orbit{position:absolute;right:-22px;top:-50px;width:184px;height:184px;border:1px dashed #505746;border-radius:50%;pointer-events:none}.orbit:before{content:"";position:absolute;left:34px;bottom:33px;width:54px;height:54px;border-radius:50%;background:var(--bone);box-shadow:-15px 0 0 2px var(--stone)}.orbit:after{content:"";position:absolute;right:29px;top:73px;width:11px;height:11px;background:var(--lane-accent);transform:rotate(45deg);box-shadow:0 0 0 4px rgba(214,255,69,.08)}
.topline,.lane-tabs,.steps{display:flex;gap:9px;align-items:center;flex-wrap:wrap}.eyebrow,.badge,.chip{display:inline-flex;align-items:center}.eyebrow{padding:8px 11px;background:var(--lane-accent);color:#15190f;border-radius:2px 12px 2px 12px;font:900 .72rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.07em}.badge{padding:8px 11px;background:transparent;border:1px solid #485041;border-radius:999px;color:#c9cdb9;font:700 .72rem/1 ui-monospace,SFMono-Regular,Menlo,monospace}
h1{display:inline-block;margin:20px 0 8px;font-size:clamp(3rem,8vw,5.5rem);line-height:.88;letter-spacing:-.075em;color:var(--bone);font-weight:900}p{max-width:720px;color:var(--muted);line-height:1.58;margin:0}
.lane-tabs{margin:22px 0 8px}.lane-tab{width:auto;padding:10px 14px;background:#0d110d;border:1px solid #424a3e;color:#b9beaa;box-shadow:none}.lane-tab[aria-pressed="true"]{background:var(--lane-accent);border-color:var(--lane-accent);color:#12170f}
.steps{margin:14px 0 6px}.steps span{padding:7px 9px;border:1px solid #3c4439;background:#10140f;color:#b9bea9;border-radius:3px;font:750 .7rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase}.steps b{display:inline-grid;place-items:center;width:18px;height:18px;margin-right:4px;background:var(--lane-shadow);color:var(--glacier);border-radius:50%}
.discovery,.external-observers{margin:18px 0;padding:14px;border:1px solid #343b31;border-radius:4px 16px 4px 16px;background:#10140f}.discovery-row,.observer-actions{display:flex;gap:8px}.discovery input{flex:1}.discovery button,.observer-actions button{width:auto}.search-results{display:grid;gap:6px;margin-top:10px}.search-result{display:flex;justify-content:space-between;gap:10px;text-align:left;background:#151a15;color:var(--bone);border:1px solid #3d4439;box-shadow:none}.search-result small{color:var(--muted)}
.external-observers[hidden]{display:none}.observer-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}.observer-heading h2{margin:0;color:var(--bone);font-size:1.05rem}.observer-heading .chip{margin-top:0}.source-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.source-card{padding:14px;background:var(--stone-2);border:1px solid #3a4136;border-radius:4px 16px 4px 16px}.source-card h3{margin:0 0 7px;color:var(--bone);font-size:.95rem}.source-card p{font-size:.76rem;line-height:1.45}.source-card label{margin-top:10px}.source-card input{width:100%}.source-card button{width:100%;margin-top:9px}.observer-output{min-height:92px;max-height:220px;margin-top:12px}.observer-truth{margin-top:9px;color:#c6bca8;font-size:.74rem;line-height:1.5}.observer-truth b{color:var(--glacier)}
.markets{display:grid;grid-template-columns:repeat(3,1fr);gap:11px;margin:22px 0}.market{position:relative;min-height:142px;background:var(--stone-2);border:1px solid #3a4136;border-radius:4px 18px 4px 18px;padding:18px;overflow:hidden}.market:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--lane-accent)}.market strong{display:block;color:#d7d0bb;font-size:1rem;letter-spacing:.12em;font-family:ui-monospace,SFMono-Regular,Menlo,monospace}.market .price{font-size:2rem;font-weight:900;letter-spacing:-.045em;margin-top:14px;color:var(--bone)}.market small{display:block;color:#8f9685;margin-top:8px;line-height:1.35;font-size:.72rem}.chip{padding:6px 8px;background:#10150f;border:1px solid #41483b;color:var(--lane-accent);border-radius:2px 9px 2px 9px;font:800 .61rem/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.045em;margin-top:10px}
form{display:grid;grid-template-columns:1.1fr .9fr .9fr 1.1fr;gap:11px;margin-top:21px;padding-top:22px;border-top:1px solid #343b31}label{display:grid;gap:7px;color:#b9beaa;font:700 .72rem/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;text-transform:uppercase;letter-spacing:.045em}input,select,button{font:inherit;border-radius:3px 11px 3px 11px;border:1px solid #424a3e;background:#0d110d;color:var(--bone);padding:12px 13px;outline:none}input:focus,select:focus{border-color:var(--glacier);box-shadow:0 0 0 3px rgba(154,231,223,.11)}button{cursor:pointer;background:var(--lane-accent);border-color:var(--lane-accent);font-weight:950;color:#12170f;box-shadow:6px 6px 0 var(--lane-shadow);transition:transform .15s ease,box-shadow .15s ease}button:hover{transform:translate(-2px,-2px)}button:disabled{opacity:.55;cursor:wait;transform:none}
.truth{margin-top:18px;padding:13px 14px;border-radius:3px 14px 3px 14px;background:rgba(200,120,77,.08);border:1px solid rgba(200,120,77,.35);font-size:.8rem;color:#cabda8}.truth b{color:#ef9a6b}pre{margin:16px 0 0;min-height:160px;max-height:360px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;background:#080b08;border:1px solid #31372e;border-radius:3px 16px 3px 16px;padding:16px;color:#bcd3c9;font:500 .75rem/1.5 ui-monospace,SFMono-Regular,Menlo,monospace}
@media(max-width:760px){main{padding:25px;border-radius:6px 24px 6px 24px}.markets,.source-grid{grid-template-columns:1fr}form{grid-template-columns:1fr 1fr}.discovery-row,.observer-actions{flex-direction:column}}
@media(max-width:520px){body{padding:12px}main{padding:21px 19px 29px;border-radius:5px 20px 5px 20px}form{grid-template-columns:1fr}.badge{font-size:.64rem}h1{font-size:3.6rem}}
</style>
</head>
<body>
<main id="app" data-lane="stock-market">
  <div class="orbit" aria-hidden="true"></div>
  <div class="topline"><span class="eyebrow">NIGHT MINERAL · PAPER LAB</span><span class="badge">SEPARATE LANES · READ-ONLY DATA · $0 REAL MONEY</span></div>
  <h1>Sleep Wealth</h1>
  <p><a href="/welcome" style="color:var(--glacier)">Back to welcome</a></p>
  <p id="lane-copy">Stocks live in their own lane: U.S.-listed discovery, read-only observation, paper-only simulation.</p>
  <nav class="lane-tabs" aria-label="Market lanes">
    <button class="lane-tab" type="button" data-lane="stock-market" aria-pressed="true">Stocks</button>
    <button class="lane-tab" type="button" data-lane="crypto" aria-pressed="false">Crypto</button>
  </nav>
  <div class="steps" aria-label="Paper cycle"><span><b>1</b> Observe</span><span><b>2</b> Evaluate</span><span><b>3</b> Simulate</span><span><b>4</b> Receipt</span></div>
  <section id="stock-discovery" class="discovery" aria-label="Stock market discovery">
    <div class="discovery-row">
      <input id="market-search" aria-label="Search U.S. listed market" placeholder="Search ticker or company name" />
      <button id="search-market" type="button">Search U.S. market</button>
    </div>
    <div id="search-results" class="search-results" aria-live="polite"></div>
  </section>
  <section id="crypto-discovery" class="discovery" hidden>Crypto stays in its own classified-observation lane. Enter a crypto pair in the paper form below.</section>
  <section id="external-observers" class="external-observers" hidden aria-label="External crypto observers">
    <div class="observer-heading">
      <div><h2>External observers</h2><p>Evidence can enter the crypto lane. Authority cannot.</p></div>
      <span class="chip">OBSERVE ONLY · $0 REAL MONEY</span>
    </div>
    <div class="source-grid">
      <article class="source-card" data-source="pump.fun">
        <h3>Pump.fun · manual public evidence</h3>
        <p>No crawling and no automated Pump.fun request. Paste a public source URL and a symbol or mint to generate a non-authorizing evidence receipt.</p>
        <label>Public source URL<input id="pump-source-url" placeholder="https://pump.fun/coin/..." autocomplete="off" /></label>
        <div class="observer-actions">
          <input id="pump-symbol" aria-label="Pump.fun symbol" placeholder="Symbol" maxlength="24" autocomplete="off" />
          <input id="pump-mint" aria-label="Pump.fun mint" placeholder="Mint (optional)" maxlength="128" autocomplete="off" />
        </div>
        <button id="record-pump-evidence" type="button">Record public evidence</button>
      </article>
      <article class="source-card" data-source="sideshift">
        <h3>SideShift · public coin catalog</h3>
        <p>Public supported-coin catalog only. No account secret, quote, shift, deposit, settlement, wallet, or funding capability exists here.</p>
        <button id="load-sideshift-catalog" type="button">Load public coin catalog</button>
      </article>
    </div>
    <div class="observer-truth"><b>Boundary:</b> these are evidence sources, not brokers. They cannot create or renew trading authority.</div>
    <pre id="external-result" class="observer-output" aria-live="polite">External observer capability status loads when the Crypto tab opens.</pre>
  </section>
  <section id="markets" class="markets" aria-label="Featured lane markets"><div class="market"><strong>Loading markets…</strong><small>read-only observation</small></div></section>
  <form id="dry-run-form">
    <label>Symbol<input id="symbol" value="AAPL" maxlength="20" /></label>
    <label>Quantity<input id="qty" value="0.01" inputmode="decimal" /></label>
    <label>Side<select id="side"><option value="buy">Buy</option><option value="sell">Sell</option></select></label>
    <label>Execution<input value="paper / mock" disabled /></label>
    <button id="run-test" type="submit">Observe + run paper test</button>
  </form>
  <div class="truth"><b>Truth lock:</b> Stock and crypto are separate lanes. Observations, fingerprints, and cookies are state markers only. They never grant execution authority. Live execution stays disabled.</div>
  <pre id="result" aria-live="polite">Ready for a stock paper test.</pre>
</main>
<script>
const app=document.getElementById('app');
const markets=document.getElementById('markets');
const result=document.getElementById('result');
const symbolInput=document.getElementById('symbol');
const qtyInput=document.getElementById('qty');
const runButton=document.getElementById('run-test');
const stockDiscovery=document.getElementById('stock-discovery');
const cryptoDiscovery=document.getElementById('crypto-discovery');
const externalObservers=document.getElementById('external-observers');
const externalResult=document.getElementById('external-result');
const laneCopy=document.getElementById('lane-copy');
let activeLane='stock-market';
function clear(node){while(node.firstChild)node.removeChild(node.firstChild)}
function card(observation){
  const item=document.createElement('div');item.className='market';item.dataset.symbol=observation.symbol||'UNKNOWN';
  const title=document.createElement('strong');title.textContent=observation.symbol||'UNKNOWN';item.appendChild(title);
  const price=document.createElement('div');price.className='price';price.textContent=observation.classification==='BLOCKED'?'blocked':`$${Number(observation.price).toFixed(2)}`;item.appendChild(price);
  const meta=document.createElement('small');meta.textContent=observation.classification==='BLOCKED'?(observation.reason||'observation unavailable'):`${observation.source} · ${observation.freshness} · ${observation.age_seconds}s old`;item.appendChild(meta);
  if(observation.classification!=='BLOCKED'){const chip=document.createElement('span');chip.className='chip';const feed=observation.source_classification==='synthetic-fixture'?'SIMULATED FEED':'REAL READ-ONLY DATA';chip.textContent=`${feed} · ${observation.lane} · fp ${(observation.fingerprint||'').slice(0,10)}`;item.appendChild(chip)}
  return item;
}
async function loadMarkets(){
  clear(markets);
  try{
    const endpoint=activeLane==='crypto'?'/api/crypto/markets':'/api/stock/markets';
    const response=await fetch(endpoint);const data=await response.json();
    (data.markets||[]).forEach(o=>markets.appendChild(card(o)));
    if(!markets.children.length){markets.appendChild(card({symbol:'NONE',classification:'BLOCKED',reason:'no featured markets'}))}
  }catch(error){markets.appendChild(card({symbol:'ERROR',classification:'BLOCKED',reason:String(error)}))}
}
async function loadExternalSources(){
  externalResult.textContent='Loading observation-only source capabilities…';
  try{
    const response=await fetch('/api/external/crypto/sources');
    externalResult.textContent=JSON.stringify(await response.json(),null,2);
  }catch(error){externalResult.textContent=JSON.stringify({status:'error',error:String(error),authority:'none',live_execution:false},null,2)}
}
function setLane(lane){
  activeLane=lane;app.dataset.lane=lane;
  document.querySelectorAll('.lane-tab').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.lane===lane)));
  const crypto=lane==='crypto';
  stockDiscovery.hidden=crypto;cryptoDiscovery.hidden=!crypto;externalObservers.hidden=!crypto;
  symbolInput.value=crypto?'BTC-USD':'AAPL';
  qtyInput.value=crypto?'0.00001':'0.01';
  laneCopy.textContent=crypto?'Crypto lives in its own lane: crypto-classified read-only observation and paper-only simulation.':'Stocks live in their own lane: U.S.-listed discovery, read-only observation, paper-only simulation.';
  result.textContent=`Ready for a ${crypto?'crypto':'stock'} paper test.`;
  if(crypto){loadExternalSources()}
  loadMarkets();
}
document.querySelectorAll('.lane-tab').forEach(btn=>btn.addEventListener('click',()=>setLane(btn.dataset.lane)));
document.getElementById('search-market').addEventListener('click',async()=>{
  const out=document.getElementById('search-results');clear(out);
  const query=document.getElementById('market-search').value.trim();
  try{
    const response=await fetch(`/api/stock/universe?q=${encodeURIComponent(query)}&limit=12`);
    const data=await response.json();
    (data.results||[]).forEach(row=>{
      const btn=document.createElement('button');btn.type='button';btn.className='search-result';
      const left=document.createElement('span');left.textContent=`${row.symbol} · ${row.name}`;
      const right=document.createElement('small');right.textContent=`${row.exchange} · ${row.asset_type}`;
      btn.append(left,right);btn.addEventListener('click',()=>{symbolInput.value=row.symbol});out.appendChild(btn);
    });
    if(!out.children.length){out.textContent='No listed matches.'}
  }catch(error){out.textContent=String(error)}
});
document.getElementById('record-pump-evidence').addEventListener('click',async()=>{
  const button=document.getElementById('record-pump-evidence');button.disabled=true;
  externalResult.textContent='Normalizing local Pump.fun public evidence…';
  try{
    const payload={source_url:document.getElementById('pump-source-url').value.trim(),symbol:document.getElementById('pump-symbol').value.trim(),mint:document.getElementById('pump-mint').value.trim()};
    const response=await fetch('/api/external/crypto/pumpfun/evidence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    externalResult.textContent=JSON.stringify(await response.json(),null,2);
  }catch(error){externalResult.textContent=JSON.stringify({status:'error',error:String(error),authority:'none',live_execution:false},null,2)}
  finally{button.disabled=false}
});
document.getElementById('load-sideshift-catalog').addEventListener('click',async()=>{
  const button=document.getElementById('load-sideshift-catalog');button.disabled=true;
  externalResult.textContent='Loading SideShift public coin catalog…';
  try{
    const response=await fetch('/api/external/crypto/sideshift/catalog');const data=await response.json();
    if(data.catalog&&Array.isArray(data.catalog.coins)){data.catalog.coin_count=data.catalog.coins.length;data.catalog.coins=data.catalog.coins.slice(0,12)}
    externalResult.textContent=JSON.stringify(data,null,2);
  }catch(error){externalResult.textContent=JSON.stringify({status:'error',error:String(error),authority:'none',live_execution:false},null,2)}
  finally{button.disabled=false}
});
document.getElementById('dry-run-form').addEventListener('submit',async event=>{
  event.preventDefault();runButton.disabled=true;result.textContent=`Observing ${activeLane} + running governed paper cycle…`;
  try{
    const endpoint=activeLane==='crypto'?'/api/crypto/dry-run':'/api/stock/dry-run';
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({symbol:symbolInput.value,qty:Number(qtyInput.value),side:document.getElementById('side').value})});
    result.textContent=JSON.stringify(await response.json(),null,2);await loadMarkets();
  }catch(error){result.textContent=JSON.stringify({status:'error',error:String(error)},null,2)}
  finally{runButton.disabled=false}
});
loadMarkets();
</script>
</body>
</html>"""


def _serialize_account(account) -> dict:
    return {
        "cash": round(account.balance.cash, 2),
        "equity": round(account.balance.equity, 2),
        "positions": account.positions,
    }


def _marker(kind: str, payload: dict) -> dict:
    encoded = json.dumps(payload, sort_keys=True, separators=(",", ":"), default=str).encode()
    fingerprint = hashlib.sha256(encoded).hexdigest()
    return {"fingerprint": fingerprint, "cookie": f"sw-{kind}-v1:{fingerprint[:32]}"}


def _continuity_receipt(
    observation, lane: str, order: dict, evaluation: dict, execution: dict | None = None
) -> dict:
    lane_marker = _marker(
        "lane",
        {
            "lane": lane,
            "market_fingerprint": observation.fingerprint,
            "instrument_type": observation.instrument_type,
        },
    )
    decision = _marker(
        "decision",
        {
            "lane_fingerprint": lane_marker["fingerprint"],
            "market_fingerprint": observation.fingerprint,
            "order": order,
            "evaluation": evaluation,
        },
    )
    receipt = {
        "lane": lane,
        "lane_fingerprint": lane_marker["fingerprint"],
        "lane_cookie": lane_marker["cookie"],
        "input_market_fingerprint": observation.fingerprint,
        "input_market_cookie": observation.continuity_cookie,
        "decision_fingerprint": decision["fingerprint"],
        "decision_cookie": decision["cookie"],
        "authority": "none",
        "truth": (
            "fingerprints and cookies are non-secret state markers only; "
            "they never grant execution authority"
        ),
    }
    if execution is not None:
        outcome = _marker(
            "outcome",
            {
                "lane_fingerprint": lane_marker["fingerprint"],
                "decision_fingerprint": decision["fingerprint"],
                "execution": execution,
            },
        )
        receipt["outcome_fingerprint"] = outcome["fingerprint"]
        receipt["outcome_cookie"] = outcome["cookie"]
    return receipt


def _validated_rules() -> dict:
    rules = load_rules()
    valid, errors = RulesValidator().validate(rules)
    if not valid:
        raise ValueError("; ".join(errors))
    return rules


async def _default_market_provider(lane: str):
    lane = normalize_lane(lane)
    source = os.getenv("SLEEPWEALTH_MARKET_SOURCE", "yahoo-public").strip().lower()
    if source in {"yahoo", "yahoo-public", "public"}:
        return YahooPublicChartProvider()
    if source in {"mock", "fixture", "synthetic"}:
        provider = get_broker("mock", paper_only=True)
        if not provider.is_paper_only():
            raise RuntimeError("market safety invariant failed: mock provider is not paper-only")
        if not await provider.connect():
            raise RuntimeError("mock market provider connection failed")
        return LaneBoundFixtureProvider(provider, lane)
    raise ValueError(f"unsupported read-only market source: {source}")


async def _verify_lane_observation(lane: str, observation, universe_provider=None) -> dict:
    lane = normalize_lane(lane)
    if observation.lane != lane:
        raise ValueError(
            f"{observation.symbol} belongs to {observation.lane}, not requested lane {lane}"
        )

    receipt = {
        "lane": lane,
        "instrument_type": observation.instrument_type,
        "source_classification": observation.source_classification,
    }

    if lane == CRYPTO_LANE:
        if not observation.crypto_native or observation.instrument_type != "CRYPTOCURRENCY":
            raise ValueError(f"{observation.symbol} is not crypto-classified")
        receipt["scope"] = "classified-observation"
        return receipt

    if observation.crypto_native:
        raise ValueError(f"{observation.symbol} is crypto-native and cannot enter the stock lane")

    receipt["scope"] = "us-listed-directory"
    if observation.source_classification == "external-public-delayed":
        directory = universe_provider or _STOCK_UNIVERSE_PROVIDER
        listed = await directory.resolve(observation.symbol)
        if listed is None:
            raise ValueError(
                f"{observation.symbol} is not present in the U.S.-listed stock directory"
            )
        receipt["directory"] = listed
    else:
        receipt["directory"] = {
            "classification": "fixture-or-injected",
            "read_only": True,
            "authority": "none",
        }
    return receipt


async def observe_lane_markets(lane=STOCK_LANE, market_provider=None) -> dict:
    rules = _validated_rules()
    lane = normalize_lane(lane)
    config = get_lane_rules(rules, lane)
    provider = market_provider or await _default_market_provider(lane)
    markets, failures = [], []

    for symbol in config.get("featured_symbols", []):
        try:
            observation = await observe_market(provider, symbol)
            if observation.lane != lane:
                raise ValueError(f"{symbol} observed in {observation.lane}, expected {lane}")
            markets.append(observation.to_dict())
        except (RuntimeError, ValueError) as exc:
            failures.append(symbol)
            markets.append(
                {
                    "symbol": symbol,
                    "lane": lane,
                    "classification": "BLOCKED",
                    "read_only": True,
                    "authority": "none",
                    "reason": str(exc),
                }
            )

    return {
        "status": "ok" if not failures else "partial",
        "mode": "paper",
        "lane": lane,
        "lane_symbol_scope": config["symbol_scope"],
        "market_observation": "read-only",
        "market_source": getattr(provider, "source_name", provider.__class__.__name__),
        "featured_symbols": list(config.get("featured_symbols", [])),
        "markets": markets,
        "failed_symbols": failures,
        "live_execution": False,
        "truth": "lane observation and continuity markers do not grant execution authority",
    }


async def observe_approved_markets(market_provider=None) -> dict:
    """Backward-compatible alias for the stock lane."""
    result = await observe_lane_markets(STOCK_LANE, market_provider)
    rules = load_rules()
    result["approved_symbols"] = list(rules.get("approved_symbols", []))
    return result


async def search_stock_universe(query="", limit=25, universe_provider=None) -> dict:
    provider = universe_provider or _STOCK_UNIVERSE_PROVIDER
    rows = await provider.search(query, limit)
    return {
        "status": "ok",
        "lane": STOCK_LANE,
        "source": provider.source_name,
        "source_classification": provider.source_classification,
        "results": rows,
        "read_only": True,
        "authority": "none",
        "live_execution": False,
    }


async def run_paper_dry_run(
    symbol="AAPL",
    qty=0.01,
    side="buy",
    audit_log_path=None,
    market_provider=None,
    lane=STOCK_LANE,
    universe_provider=None,
) -> dict:
    """Observe one lane, then execute one isolated paper cycle through the mock broker only."""
    lane = normalize_lane(lane)
    symbol, side = str(symbol).strip().upper(), str(side).strip().lower()
    if not symbol:
        raise ValueError("symbol is required")
    if side not in {"buy", "sell"}:
        raise ValueError("side must be 'buy' or 'sell'")
    try:
        qty = float(qty)
    except (TypeError, ValueError) as exc:
        raise ValueError("qty must be a number") from exc
    if qty <= 0:
        raise ValueError("qty must be greater than zero")

    rules = _validated_rules()
    lane_config = get_lane_rules(rules, lane)

    broker = get_broker("mock", paper_only=True)
    if not broker.is_paper_only():
        raise RuntimeError("backend safety invariant failed: broker is not paper-only")
    if not await broker.connect():
        raise RuntimeError("mock broker connection failed")

    provider = market_provider or await _default_market_provider(lane)
    observation = await observe_market(provider, symbol)
    lane_evidence = await _verify_lane_observation(lane, observation, universe_provider)

    if hasattr(broker, "set_market_price"):
        broker.set_market_price(symbol, observation.price)

    portfolio = PortfolioTracker(broker, min_cash_floor=rules["floor_cash"])
    account_before = await portfolio.refresh()
    evaluator, queue = ProposalEvaluator(rules), ApprovalQueue()
    audit = AuditLogger(audit_log_path or os.getenv("SLEEPWEALTH_AUDIT_LOG", "audit.log"))
    gates = RiskGates(broker, portfolio, max_daily_loss=rules.get("max_daily_loss", 100.0))
    executor = ExecutionManager(broker, queue, audit, gates)
    order = Order(symbol=symbol, qty=qty, side=side)
    evaluation = evaluator.evaluate(order, account_before, price=observation.price)
    evaluation["lane"] = lane
    evaluation["lane_symbol_scope"] = lane_config["symbol_scope"]

    order_receipt = {"symbol": symbol, "qty": qty, "side": side, "lane": lane}
    continuity = _continuity_receipt(observation, lane, order_receipt, evaluation)
    base = {
        "mode": "paper",
        "lane": lane,
        "lane_policy": {
            "paper_only": lane_config["paper_only"],
            "symbol_scope": lane_config["symbol_scope"],
        },
        "lane_evidence": lane_evidence,
        "broker": "mock",
        "live_execution": False,
        "market_observation": observation.to_dict(),
        "featured_symbols": list(lane_config.get("featured_symbols", [])),
        "order": order_receipt,
        "evaluation": evaluation,
        "account_before": _serialize_account(account_before),
        "continuity": continuity,
    }

    if not evaluation["allowed"]:
        await audit.log(
            {
                "event": "proposal_rejected_by_evaluator",
                "lane": lane,
                "reason": evaluation["reason"],
                "order": order_receipt,
                "market_observation": observation.to_dict(),
                "continuity": continuity,
            }
        )
        return {
            **base,
            "status": "blocked",
            "stage": "evaluator",
            "reason": evaluation["reason"],
        }

    proposal_id = await executor.propose_order(order, evaluation)
    if not queue.approve(proposal_id, f"explicit {lane} paper dry-run request"):
        return {
            **base,
            "status": "blocked",
            "stage": "approval",
            "proposal_id": proposal_id,
            "reason": "paper approval could not be recorded",
        }

    execution = await executor.execute_approved(proposal_id)
    account_after, events = await portfolio.refresh(), await audit.read(limit=5)
    continuity = _continuity_receipt(observation, lane, order_receipt, evaluation, execution)

    if "error" in execution:
        return {
            **base,
            "continuity": continuity,
            "status": "blocked",
            "stage": "execution",
            "proposal_id": proposal_id,
            "reason": execution["error"],
            "account_after": _serialize_account(account_after),
            "audit_events": [event.get("event") for event in events],
        }

    return {
        **base,
        "continuity": continuity,
        "status": "executed",
        "stage": "complete",
        "proposal_id": proposal_id,
        "execution": execution,
        "account_after": _serialize_account(account_after),
        "audit_events": [event.get("event") for event in events],
        "truth": f"read-only {lane} market observation; paper simulation only; no real money moved",
    }


class SleepWealthHandler(BaseHTTPRequestHandler):
    server_version = "SleepWealthPaper/0.7"

    def _send_json(self, payload, status=HTTPStatus.OK):
        body = json.dumps(payload, default=str, sort_keys=True).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_html(self, html, status=HTTPStatus.OK):
        body = html.encode()
        self.send_response(status)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _read_json_object(self) -> dict:
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length else b"{}"
        payload = json.loads(raw.decode())
        if not isinstance(payload, dict):
            raise TypeError("request body must be a JSON object")
        return payload

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if path in {"/", "/welcome"}:
            return self._send_html(WELCOME_HTML)
        if path == "/lab":
            return self._send_html(DASHBOARD_HTML)
        if path == "/health":
            rules = load_rules()
            return self._send_json(
                {
                    "status": "ok",
                    "mode": "paper",
                    "broker": "mock",
                    "market_source": os.getenv("SLEEPWEALTH_MARKET_SOURCE", "yahoo-public"),
                    "lanes": rules.get("lanes", {}),
                    "market_observation": "read-only",
                    "external_crypto_sources": "observation-only",
                    "live_execution": False,
                }
            )
        if path == "/api/external/crypto/sources":
            return self._send_json(external_crypto_sources_status())
        if path == "/api/external/crypto/sideshift/catalog":
            try:
                return self._send_json(get_sideshift_public_catalog())
            except (RuntimeError, ValueError, OSError) as exc:
                return self._send_json(
                    {
                        "status": "blocked",
                        "source": "sideshift",
                        "reason": str(exc),
                        "read_only": True,
                        "authority": "none",
                        "real_money": False,
                        "live_execution": False,
                    },
                    HTTPStatus.BAD_GATEWAY,
                )
        if path in {"/api/markets", "/api/stock/markets", "/api/crypto/markets"}:
            lane = CRYPTO_LANE if path == "/api/crypto/markets" else STOCK_LANE
            try:
                return self._send_json(asyncio.run(observe_lane_markets(lane)))
            except (RuntimeError, ValueError) as exc:
                return self._send_json(
                    {"status": "error", "lane": lane, "reason": str(exc), "live_execution": False},
                    HTTPStatus.BAD_GATEWAY,
                )
        if path == "/api/stock/universe":
            query = parse_qs(parsed.query)
            q = (query.get("q") or [""])[0]
            try:
                limit = int((query.get("limit") or ["25"])[0])
                return self._send_json(asyncio.run(search_stock_universe(q, limit)))
            except (RuntimeError, ValueError) as exc:
                return self._send_json(
                    {"status": "error", "lane": STOCK_LANE, "reason": str(exc), "live_execution": False},
                    HTTPStatus.BAD_GATEWAY,
                )
        self._send_json({"status": "not_found"}, HTTPStatus.NOT_FOUND)

    def do_POST(self):
        path = urlparse(self.path).path
        if path == "/api/external/crypto/pumpfun/evidence":
            try:
                payload = self._read_json_object()
                return self._send_json(normalize_pump_fun_public_evidence(payload))
            except (UnicodeDecodeError, json.JSONDecodeError, TypeError) as exc:
                return self._send_json({"status": "invalid", "reason": str(exc)}, HTTPStatus.BAD_REQUEST)
            except ValueError as exc:
                return self._send_json(
                    {
                        "status": "blocked",
                        "source": "pump.fun",
                        "reason": str(exc),
                        "read_only": True,
                        "authority": "none",
                        "real_money": False,
                        "live_execution": False,
                    },
                    HTTPStatus.BAD_REQUEST,
                )

        if path not in {"/api/dry-run", "/api/stock/dry-run", "/api/crypto/dry-run"}:
            return self._send_json({"status": "not_found"}, HTTPStatus.NOT_FOUND)
        try:
            payload = self._read_json_object()
            if path == "/api/crypto/dry-run":
                lane = CRYPTO_LANE
            elif path == "/api/stock/dry-run":
                lane = STOCK_LANE
            else:
                lane = normalize_lane(payload.get("lane", STOCK_LANE))
            default_symbol = "BTC-USD" if lane == CRYPTO_LANE else "AAPL"
            default_qty = CRYPTO_DEFAULT_QTY if lane == CRYPTO_LANE else STOCK_DEFAULT_QTY
            result = asyncio.run(
                run_paper_dry_run(
                    payload.get("symbol", default_symbol),
                    payload.get("qty", default_qty),
                    payload.get("side", "buy"),
                    lane=lane,
                )
            )
        except (UnicodeDecodeError, json.JSONDecodeError, TypeError) as exc:
            return self._send_json({"status": "invalid", "reason": str(exc)}, HTTPStatus.BAD_REQUEST)
        except ValueError as exc:
            return self._send_json(
                {"status": "blocked", "reason": str(exc), "mode": "paper", "broker": "mock", "live_execution": False},
                HTTPStatus.BAD_GATEWAY,
            )
        except RuntimeError as exc:
            return self._send_json(
                {"status": "error", "reason": str(exc), "mode": "paper", "broker": "mock", "live_execution": False},
                HTTPStatus.BAD_GATEWAY,
            )
        self._send_json(result)

    def log_message(self, fmt, *args):
        print(f"[sleepwealth-backend] {self.address_string()} - {fmt % args}")


def serve(host="127.0.0.1", port=8765):
    Path(os.getenv("SLEEPWEALTH_AUDIT_LOG", "audit.log")).parent.mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer((host, port), SleepWealthHandler)
    print(f"Sleep Wealth paper backend listening on http://{host}:{port}")
    print(
        "Market lanes: stock-market + crypto | "
        f"observation={os.getenv('SLEEPWEALTH_MARKET_SOURCE', 'yahoo-public')} "
        "| external crypto=observation-only | live execution=disabled | broker=mock"
    )
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


def main():
    parser = argparse.ArgumentParser(description="Sleep Wealth paper-only HTTP backend")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8765)
    args = parser.parse_args()
    serve(args.host, args.port)


if __name__ == "__main__":
    main()
