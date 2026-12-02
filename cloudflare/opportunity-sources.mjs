// Discovery source adapters — increment 1.
//
// WIRED (public, no credentials, verified reachable from the build runtime
// on 2026-12-02): GitHub repository search, npm registry search, RemoteOK
// public jobs feed, Hacker News (Algolia) search. Each adapter returns raw
// observed signals only; a failed/rate-limited fetch returns a BLOCKED
// status for that source and ZERO items — results are never fabricated.
//
// BLOCKED (adapter contract defined, not queried): Product Hunt and Gumroad
// discovery require API credentials that do not exist in this runtime, so
// they ship as BLOCKED status entries only (see BLOCKED_SOURCES).

const UA = {'User-Agent': 'SleepWealth-Discovery/0.1 (evidence-only; no execution)'};

async function getJson(fetchImpl, url) {
  const res = await fetchImpl(url, {headers: UA});
  if (!res.ok) throw new Error(`http_${res.status}`);
  return res.json();
}

const norm = (value, max) => (max > 0 ? Math.min(1, Math.log10(1 + Math.max(0, value)) / Math.log10(1 + max)) : 0);

export const BLOCKED_SOURCES = Object.freeze([
  Object.freeze({id: 'producthunt', status: 'BLOCKED', reason: 'requires_api_token_not_present_in_runtime'}),
  Object.freeze({id: 'gumroad', status: 'BLOCKED', reason: 'requires_account_credentials_not_present_in_runtime'}),
]);

export const WIRED_SOURCES = Object.freeze([
  {
    id: 'github-search',
    kind: 'software',
    async fetch(fetchImpl) {
      const data = await getJson(fetchImpl, 'https://api.github.com/search/repositories?q=topic:automation+topic:saas&sort=stars&order=desc&per_page=10');
      return (data.items || []).map(r => ({
        source: 'github-search', externalId: String(r.id), title: r.full_name,
        url: r.html_url, demandSignal: norm(r.stargazers_count, 100000),
        demandRaw: {stars: r.stargazers_count, forks: r.forks_count},
        marginFraction: null, estimatedCostCents: 0, riskFlags: [],
      }));
    },
  },
  {
    id: 'npm-search',
    kind: 'software',
    async fetch(fetchImpl) {
      const data = await getJson(fetchImpl, 'https://registry.npmjs.org/-/v1/search?text=automation%20tool&size=10');
      return (data.objects || []).map(o => ({
        source: 'npm-search', externalId: o.package.name, title: o.package.name,
        url: 'https://www.npmjs.com/package/' + o.package.name,
        demandSignal: norm(o.downloads?.weekly ?? 0, 1000000),
        demandRaw: {weeklyDownloads: o.downloads?.weekly ?? null},
        marginFraction: null, estimatedCostCents: 0, riskFlags: [],
      }));
    },
  },
  {
    id: 'remoteok',
    kind: 'services',
    async fetch(fetchImpl) {
      const data = await getJson(fetchImpl, 'https://remoteok.com/api');
      return (Array.isArray(data) ? data : []).filter(j => j && j.id && j.position).slice(0, 10).map(j => ({
        source: 'remoteok', externalId: String(j.id), title: `${j.position} @ ${j.company || 'unknown'}`,
        url: j.url || 'https://remoteok.com/', demandSignal: 0.5,
        demandRaw: {tags: j.tags || []},
        marginFraction: null, estimatedCostCents: 0, riskFlags: [],
      }));
    },
  },
  {
    id: 'hn-algolia',
    kind: 'digital-resources',
    async fetch(fetchImpl) {
      const data = await getJson(fetchImpl, 'https://hn.algolia.com/api/v1/search?query=launch%20saas&tags=story&hitsPerPage=10');
      return (data.hits || []).map(h => ({
        source: 'hn-algolia', externalId: String(h.objectID), title: h.title || h.story_title || 'untitled',
        url: h.url || ('https://news.ycombinator.com/item?id=' + h.objectID),
        demandSignal: norm(h.points ?? 0, 1000),
        demandRaw: {points: h.points ?? null, comments: h.num_comments ?? null},
        marginFraction: null, estimatedCostCents: 0, riskFlags: [],
      }));
    },
  },
]);

// Runs every wired source; one source failing never fails the pass and
// never invents items — it is reported BLOCKED for this run.
export async function runDiscoveryPass(fetchImpl) {
  const results = [];
  for (const source of WIRED_SOURCES) {
    try {
      const items = await source.fetch(fetchImpl);
      results.push({source: source.id, status: 'OK', items});
    } catch (error) {
      results.push({source: source.id, status: 'BLOCKED', reason: String(error.message || error), items: []});
    }
  }
  for (const blocked of BLOCKED_SOURCES) results.push({source: blocked.id, status: blocked.status, reason: blocked.reason, items: []});
  return results;
}
