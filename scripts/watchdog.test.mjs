import assert from 'node:assert/strict';
import {evaluate, issuePlan, marker} from './watchdog.mjs';

const now = Date.parse('2026-12-20T05:30:00+09:00');
const iso = t => new Date(t).toISOString();
const base = {
  music: {lastAttempt: {at: iso(now - 3600000), outcome: 'exhausted', added: 0}},
  board: {board: {decision: {at: now - 600000, outcome: 'budget-wait', reason: 'reserve', next: now + 3600000}, next: now + 3600000}},
  search: {ok: true, search: [
    {site: 'github', outcome: 'semantic', reason: 'ok', n: 5},
    {site: 'livedoor', outcome: 'semantic', reason: 'ok', n: 3},
    {site: 'livedoor', outcome: 'fallback', reason: 'ai-error', n: 1},
  ], search28: [
    {site: 'github', outcome: 'semantic', n: 120, days: 20},
    {site: 'github', outcome: 'fallback', n: 4, days: 3},
  ], related: {windowDays: 28, activeSources: 12, totals: [
    {site: 'github', event: 'view', n: 200},
    {site: 'github', event: 'click', n: 20},
    {site: 'github', event: 'arrival', n: 18},
    {site: 'github', event: 'read', n: 9},
  ]}},
  musicSearch: {ok: true, used: 10, limit: 1000},
  boardSearch: {ok: true, used: 5, limit: 500},
  pages: [{slug: 'top', name: 'トップ', url: 'https://example.invalid/', status: 200}],
  news: [{slug: 'latest', name: '速報', updatedAt: iso(now - 600000)}],
  tokens: [{name: 'EXAMPLE_TOKEN', expiresAt: null}],
};

// 1. Normal skip / waiting / data-insufficient: no incidents, no notification.
{
  const r = evaluate(base, now);
  assert.deepEqual(r.incidents, []);
  assert.deepEqual(issuePlan([], r.incidents, now), []);
  assert.ok(r.notes.some(n => n.includes('未確認')));
  // Real denominators, not a hardcoded "no data" flag.
  assert.ok(r.notes.some(n => n.includes('調査室検索28日(github): 意味検索 120件 / 切替 4件')));
  assert.ok(r.notes.some(n => n.includes('関連記事28日: 表示 200件 / クリック率 10%（20/200）')));
  assert.ok(r.notes.some(n => n.includes('読了率 50%（9/18）')));
  console.log('PASS normal skip does not notify');
}

// 2. Workflow may report success, but stale exploration still notifies.
{
  const input = structuredClone(base);
  input.music.lastAttempt = {at: iso(now - 72 * 3600000), outcome: 'exhausted', added: 0};
  input.music.workflowConclusion = 'success';
  const r = evaluate(input, now);
  assert.equal(r.incidents.length, 1);
  assert.equal(r.incidents[0].key, 'music-exploration');
  const plan = issuePlan([], r.incidents, now);
  assert.equal(plan[0].type, 'create');
  console.log('PASS success-but-stopped notifies');
}

// 3. Same incident next day updates the existing Issue instead of duplicating.
{
  const input = structuredClone(base);
  input.music.lastAttempt = {at: iso(now - 96 * 3600000), outcome: 'api-limited', added: 0, resume: now - 48 * 3600000};
  input.board.board.decision = {at: now + 86400000 - 600000, outcome: 'waiting', reason: 'quiet', next: now + 86400000 + 3600000};
  input.news = [{slug: 'latest', name: '速報', updatedAt: iso(now + 86400000 - 600000)}];
  const r = evaluate(input, now + 86400000);
  const existing = [{number: 42, state: 'open', body: `${marker('music-exploration')}\nold`}];
  const plan = issuePlan(existing, r.incidents, now + 86400000);
  assert.deepEqual(plan.map(a => a.type), ['update']);
  assert.equal(plan[0].number, 42);
  console.log('PASS same incident next day does not duplicate');
}

// 4. Recovery is recorded on the same Issue and closes it.
{
  const existing = [{number: 42, state: 'open', body: `${marker('music-exploration')}\nold`}];
  const plan = issuePlan(existing, [], now);
  assert.deepEqual(plan.map(a => a.type), ['recover']);
  assert.equal(plan[0].number, 42);
  assert.ok(plan[0].at);
  console.log('PASS recovery is recorded');
}

// Extra: fallback-only search per site, token expiry margin.
{
  const input = structuredClone(base);
  input.search.search = [{site: 'github', outcome: 'fallback', reason: 'daily-limit', n: 4}];
  input.tokens = [{name: 'EXAMPLE_TOKEN', expiresAt: '2027-01-05'}];
  const keys = evaluate(input, now).incidents.map(i => i.key);
  assert.ok(keys.includes('search-fallback-github'));
  assert.ok(keys.includes('token-expiry-EXAMPLE_TOKEN'));
  console.log('PASS search fallback and token expiry');
}

// Extra: worker health, free-tier headroom, page liveness, news freshness.
{
  const input = structuredClone(base);
  input.musicSearch = {ok: false, error: 'HTTP 503'};
  input.boardSearch = {ok: true, used: 450, limit: 500};
  input.search.usage = {requests: 8500};
  input.board.board.budget = {spent: 6000};
  input.pages = [{slug: 'music', name: '音楽', url: 'https://example.invalid/music/', status: 404}];
  input.news = [{slug: 'latest', name: '速報', updatedAt: iso(now - 3 * 3600000)}];
  const keys = evaluate(input, now).incidents.map(i => i.key);
  for (const key of ['music-search-health', 'quota-board-search', 'quota-search',
    'quota-board-neurons', 'page-music', 'news-latest']) {
    assert.ok(keys.includes(key), key);
  }
  console.log('PASS health, quota, page and news incidents');
}

// Extra: just under every threshold stays quiet.
{
  const input = structuredClone(base);
  input.musicSearch = {ok: true, used: 800, limit: 1000};
  input.search.usage = {requests: 8000};
  input.board.board.budget = {spent: 5600};
  input.news = [{slug: 'latest', name: '速報', updatedAt: iso(now - 2 * 3600000)}];
  assert.deepEqual(evaluate(input, now).incidents, []);
  console.log('PASS thresholds stay quiet at the boundary');
}

// Extra: top-page weather missing/stale is an incident, fresh is quiet.
{
  const bad = structuredClone(base); bad.weather = {condition: 'none'};
  assert.ok(evaluate(bad, now).incidents.some(i => i.key === 'top-weather'));
  const stale = structuredClone(base);
  stale.weather = {condition: 'snow', at: iso(now - 13 * 3600000)};
  assert.ok(evaluate(stale, now).incidents.some(i => i.key === 'top-weather'));
  const ok = structuredClone(base);
  ok.weather = {condition: 'snow', at: iso(now - 3600000)};
  assert.deepEqual(evaluate(ok, now).incidents, []);
  console.log('PASS top weather incidents');
}

// Extra: missing related aggregate is reported as unconfirmed, not as
// "no data", and never becomes an incident by itself.
{
  const input = structuredClone(base);
  delete input.search.related;
  delete input.search.search28;
  const r = evaluate(input, now);
  assert.deepEqual(r.incidents, []);
  assert.ok(r.notes.some(n => n.includes('関連記事: 学習集計 未確認')));
  console.log('PASS missing aggregate is unconfirmed, not silent');
}
