// Daily watchdog: aggregates existing status endpoints and records.
// Free tier only. Normal waiting / screened-out / data-insufficient states
// are not incidents. One open Issue per incident key; recovery closes it.
import fs from 'node:fs';

const HOUR = 3600000, DAY = 24 * HOUR;
const iso = t => t ? new Date(t).toISOString() : '未確認';

export function evaluate(input, now = Date.now()) {
  const incidents = [], notes = [];
  const add = (key, title, detail) => incidents.push({key, title, detail});

  // Music: distinguish exhausted (checked, zero new) from api-limited.
  const m = input.music || {}, attempt = m.lastAttempt;
  if (!attempt?.at) {
    add('music-exploration', '音楽探索の記録がありません', 'lastAttempt が未記録です。');
  } else {
    const age = now - Date.parse(attempt.at);
    notes.push(`音楽: 最終探索 ${attempt.at} / 結果 ${attempt.outcome} / 新曲 ${attempt.added ?? 0}件`);
    if (age > 48 * HOUR) {
      add('music-exploration', '音楽探索が止まっています',
        `最終探索 ${attempt.at}（結果 ${attempt.outcome}）。ワークフローが成功扱いでも実態が止まっている可能性があります。`);
    } else if (attempt.outcome === 'error' && age > 12 * HOUR) {
      add('music-exploration', '音楽探索がエラーで止まっています', `最終探索 ${attempt.at} / ${attempt.error || 'error'}`);
    } else if (attempt.outcome === 'api-limited' && attempt.resume && attempt.resume < now - 12 * HOUR && age > 36 * HOUR) {
      add('music-exploration', '音楽探索がAPI制限後に再開していません',
        `最終探索 ${attempt.at} / 制限解除予定 ${iso(attempt.resume)}`);
    }
  }

  // Board: waiting / budget-wait with a future next time is normal.
  const b = input.board?.board || input.board || {}, decision = b.decision;
  if (!decision?.at) {
    add('board-generation', '掲示板生成の判定記録がありません', 'decision が未記録です。');
  } else {
    notes.push(`掲示板: 最終判定 ${iso(decision.at)} / ${decision.outcome} / 次回 ${iso(decision.next || b.next)}`);
    const next = decision.next || b.next || 0;
    if (next && next < now - 2 * HOUR) {
      add('board-generation', '掲示板生成の予定時刻を過ぎています',
        `最終判定 ${iso(decision.at)} / ${decision.outcome} / 次回予定 ${iso(next)}`);
    } else if (decision.outcome === 'error' && now - decision.at > 6 * HOUR && (!next || next < now)) {
      add('board-generation', '掲示板生成がエラー状態です', `最終判定 ${iso(decision.at)} / ${decision.reason || 'error'}`);
    }
  }

  // Research search: per-site semantic vs fallback counts (no query text).
  const s = input.search || {};
  if (s.ok === false) {
    add('search-health', '調査室検索の状態取得に失敗しています', s.error || 'health check failed');
  } else {
    for (const site of ['github', 'livedoor']) {
      const rows = (s.search || []).filter(r => r.site === site);
      const semantic = rows.filter(r => r.outcome === 'semantic').reduce((n, r) => n + r.n, 0);
      const fallback = rows.filter(r => r.outcome === 'fallback');
      const fb = fallback.reduce((n, r) => n + r.n, 0);
      notes.push(`調査室検索(${site}): 意味検索 ${semantic}件 / 従来検索へ切替 ${fb}件` +
        (fallback.length ? `（${fallback.map(r => `${r.reason}:${r.n}`).join(', ')}）` : ''));
      if (fb >= 3 && semantic === 0) {
        add(`search-fallback-${site}`, `調査室検索(${site})が従来検索に切り替わり続けています`,
          `意味検索 0件 / 切替 ${fb}件（${fallback.map(r => `${r.reason}:${r.n}`).join(', ')}）`);
      }
    }
  }

  // Related articles: keeping the editorial order for lack of data is normal.
  notes.push(`関連記事: 順位変更 ${input.related?.swapActive ? '有効な組あり' : 'なし（データ不足で従来順位を維持中は正常）'}`);

  // Tokens: warn with margin; unknown expiry is displayed, not an incident.
  for (const t of input.tokens || []) {
    if (!t.expiresAt) { notes.push(`トークン ${t.name}: 期限 未確認`); continue; }
    const left = Date.parse(t.expiresAt) - now;
    notes.push(`トークン ${t.name}: 期限 ${t.expiresAt}`);
    if (left < 30 * DAY) {
      add(`token-expiry-${t.name}`, `トークン ${t.name} の期限が近づいています`,
        `期限 ${t.expiresAt}。本体はここに載せていません。更新手順: ${t.howToRenew || '管理画面で再発行し、Actions secrets を更新'}`);
    }
  }
  return {incidents, notes};
}

export const marker = key => `<!-- watchdog:${key} -->`;

export function issuePlan(existing, incidents, now = Date.now()) {
  const open = new Map();
  for (const issue of existing || []) {
    const m = (issue.body || '').match(/<!-- watchdog:([a-z0-9-]+) -->/);
    if (m && issue.state === 'open') open.set(m[1], issue);
  }
  const actions = [];
  for (const incident of incidents) {
    const found = open.get(incident.key);
    actions.push(found
      ? {type: 'update', key: incident.key, number: found.number, incident}
      : {type: 'create', key: incident.key, incident});
    open.delete(incident.key);
  }
  for (const [key, issue] of open) {
    actions.push({type: 'recover', key, number: issue.number, at: new Date(now).toISOString()});
  }
  return actions;
}

export function renderSummary(result, now = Date.now()) {
  const lines = [`## 日次監視 ${new Date(now).toISOString()}`, ''];
  lines.push(result.incidents.length ? `異常 ${result.incidents.length}件` : '異常なし（正常時の通知はしません）', '');
  for (const n of result.notes) lines.push(`- ${n}`);
  for (const i of result.incidents) lines.push(`- ⚠ ${i.title}: ${i.detail}`);
  return lines.join('\n') + '\n';
}

async function getJson(url) {
  const r = await fetch(url, {signal: AbortSignal.timeout(10000), headers: {'User-Agent': 'NekojiroWatchdog/1.0'}});
  if (!r.ok) throw Error(`HTTP ${r.status} ${url}`);
  return r.json();
}

async function collect() {
  const branches = JSON.parse(fs.readFileSync('worker/music/branches.json', 'utf8'));
  const tokens = JSON.parse(fs.readFileSync('admin/token-expiry.json', 'utf8')).tokens;
  const [board, search] = await Promise.all([
    getJson('https://nekojiro-board-posts.conf-uyy.workers.dev/health?neko_measure=off').catch(e => ({ok: false, error: e.message})),
    getJson('https://nekojiro-research-search.conf-uyy.workers.dev/health?neko_measure=off').catch(e => ({ok: false, error: e.message})),
  ]);
  if (board.ok === false) board.board = {decision: null};
  return {music: {lastAttempt: branches.lastAttempt, resume: branches.resume}, board, search, related: {swapActive: false}, tokens};
}

async function github(path, options = {}) {
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    ...options,
    headers: {Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json'},
  });
  if (!r.ok) throw Error(`GitHub API HTTP ${r.status} ${path}`);
  return r.status === 204 ? null : r.json();
}

async function applyIssues(actions) {
  for (const action of actions) {
    if (action.type === 'create') {
      await github('/issues', {method: 'POST', body: JSON.stringify({
        title: `[監視] ${action.incident.title}`,
        body: `${marker(action.key)}\n\n${action.incident.detail}\n\n継続中はこのIssueを更新します。復旧時もここに記録します。`,
        labels: ['watchdog'],
      })});
    } else if (action.type === 'update') {
      await github(`/issues/${action.number}/comments`, {method: 'POST', body: JSON.stringify({
        body: `継続中 ${new Date().toISOString()}\n\n${action.incident.detail}`,
      })});
    } else if (action.type === 'recover') {
      await github(`/issues/${action.number}/comments`, {method: 'POST', body: JSON.stringify({
        body: `復旧を記録しました ${action.at}`,
      })});
      await github(`/issues/${action.number}`, {method: 'PATCH', body: JSON.stringify({state: 'closed'})});
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input = await collect();
  const result = evaluate(input);
  const summary = renderSummary(result);
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) {
    const existing = await github('/issues?state=open&labels=watchdog&per_page=100');
    await applyIssues(issuePlan(existing, result.incidents));
  }
}
