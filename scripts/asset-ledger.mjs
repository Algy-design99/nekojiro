// Asset ledger: turn accumulated articles into reusable business assets.
//
//   node scripts/asset-ledger.mjs companies   # 企業コンタクト候補台帳 (CSV)
//   node scripts/asset-ledger.mjs videos      # 動画シリーズ候補キュー (Markdown)
//   node scripts/asset-ledger.mjs backup      # データ資産・バックアップ対象一覧
//
// Read-only and offline: it never sends anything anywhere. Contacting a
// company, publishing a video, or changing a price stays a human decision
// made from this ledger, one candidate at a time.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://algy-design99.github.io/nekojiro';

// Domains that are never a company-contact candidate: our own sites,
// affiliate/image hosts, and general references.
const EXCLUDED = [
  'algy-design99.github.io', 'animer0n.blog.jp', 'jig0u.fc2.net',
  'link.amazon', 'amazon.co.jp', 'amazon.com', 'livedoor.blogimg.jp',
  'blogimg.jp', 'wikipedia.org', 'youtube.com', 'youtu.be', 'x.com',
  'twitter.com', 'note.com', 'google.com', 'google.co.jp',
];
const PUBLIC_SUFFIX = /\.(go|ac|lg)\.jp$/;
const PUBLIC_HOSTS = ['ndl.go.jp', 'jstage.jst.go.jp', 'e-stat.go.jp'];

export function classifyDomain(host) {
  const h = host.toLowerCase().replace(/^www\./, '');
  if (EXCLUDED.some(d => h === d || h.endsWith('.' + d))) return 'excluded';
  if (PUBLIC_SUFFIX.test(h) || PUBLIC_HOSTS.some(d => h === d || h.endsWith('.' + d))) {
    return 'public';
  }
  return 'company';
}

export function outboundDomains(body) {
  const hosts = new Set();
  for (const m of String(body || '').matchAll(/href="(https?:\/\/[^"]+)"/g)) {
    try { hosts.add(new URL(m[1].replaceAll('&amp;', '&')).hostname); } catch {}
  }
  return [...hosts];
}

export function articleUrl(article) {
  if (article.site === 'research' && /^\d+$/.test(String(article.id))) {
    return `${SITE}/research/archives/managed-${article.id}.html`;
  }
  return '';
}

// One row per cited company/organization domain: how many articles cite
// it, the newest citing article, and a ready-to-check sample. The official
// contact window and the one product-specific question are filled in by
// hand before anything is sent.
export function companyCandidates(articles) {
  const byDomain = new Map();
  for (const a of articles) {
    if (a.status && a.status !== 'published') continue;
    for (const host of outboundDomains(a.body)) {
      const kind = classifyDomain(host);
      if (kind === 'excluded') continue;
      const domain = host.toLowerCase().replace(/^www\./, '');
      const row = byDomain.get(domain) || {
        domain, kind, articles: 0, latestAt: '', sampleTitle: '', sampleUrl: '',
      };
      row.articles += 1;
      const at = a.publishedAt || a.updatedAt || a.createdAt || '';
      if (at > row.latestAt) {
        row.latestAt = at;
        row.sampleTitle = a.title || '';
        row.sampleUrl = articleUrl(a);
      }
      byDomain.set(domain, row);
    }
  }
  return [...byDomain.values()].sort((x, y) =>
    (x.kind === y.kind ? 0 : x.kind === 'company' ? -1 : 1) ||
    y.articles - x.articles || y.latestAt.localeCompare(x.latestAt));
}

const csvCell = v => `"${String(v ?? '').replaceAll('"', '""')}"`;
export function companiesCsv(rows) {
  const head = ['domain', 'kind', 'citing_articles', 'latest_cited_at',
    'sample_title', 'sample_url', 'official_window_checked', 'question_1', 'status'];
  const lines = rows.map(r => [r.domain, r.kind === 'company' ? '企業・団体候補' : '公的・学術',
    r.articles, r.latestAt.slice(0, 10), r.sampleTitle, r.sampleUrl, '', '', '未着手']
    .map(csvCell).join(','));
  return [head.join(','), ...lines].join('\n') + '\n';
}

// Video queue: question-shaped titles with a concrete hook score higher.
// Numbers in the title must be re-checked against sources before filming;
// the checklist column keeps that step attached to each candidate.
export function videoQueue(docs, {done = new Set(), limit = 30} = {}) {
  const scored = [];
  for (const [id, doc] of Object.entries(docs || {})) {
    const title = doc?.t || '';
    if (!title || done.has(id) || done.has(title)) continue;
    let score = 0;
    const reasons = [];
    if (/[？?]/.test(title)) { score += 3; reasons.push('問い型'); }
    if (/\d/.test(title)) { score += 2; reasons.push('数値あり（要照合）'); }
    if (/なぜ|なんで|どうして|仕組み|理由/.test(title)) { score += 2; reasons.push('仕組み・理由'); }
    if (/会社|企業|工場|メーカー|ブランド|製品|商品/.test(title)) { score += 1; reasons.push('企業・製品'); }
    if (/冬|雪|正月|年越し|夏|春|秋|季節/.test(title)) { score += 1; reasons.push('季節性'); }
    if (score < 5) continue;
    scored.push({id, title, score, reasons,
      url: `${SITE}/research/archives/${id}`});
  }
  return scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);
}

export function videosMarkdown(rows) {
  const lines = ['# 動画シリーズ候補キュー', '',
    '元記事URL・数値の出典照合・台詞起こしを揃えてから制作する。投稿先と公開日は別途調整。', ''];
  for (const r of rows) {
    lines.push(`- [ ] ${r.title}`,
      `  - 元記事: ${r.url}`,
      `  - 根拠: score ${r.score}（${r.reasons.join('・')}）`,
      '  - 数値照合: 未 / 出典URL: 未 / 台詞起こし: 未');
  }
  return lines.join('\n') + '\n';
}

function readArticles() {
  const articles = [];
  for (const site of ['research', 'craft', 'food', 'living', 'travel', 'work']) {
    const dir = path.join(ROOT, 'content', site);
    if (!fs.existsSync(dir)) continue;
    for (const name of fs.readdirSync(dir).filter(n => n.endsWith('.json'))) {
      try { articles.push(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'))); }
      catch { console.error(`skip unreadable ${site}/${name}`); }
    }
  }
  return articles;
}

function backupReport() {
  const count = (dir, ext) => {
    const p = path.join(ROOT, dir);
    if (!fs.existsSync(p)) return 'なし';
    const walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e =>
      e.isDirectory() ? walk(path.join(d, e.name))
        : (!ext || e.name.endsWith(ext)) ? [path.join(d, e.name)] : []);
    const files = walk(p);
    const bytes = files.reduce((n, f) => n + fs.statSync(f).size, 0);
    return `${files.length}件 / ${(bytes / 1048576).toFixed(1)}MB`;
  };
  return [
    '# データ資産・バックアップ対象',
    '',
    '## リポジトリ内（GitHubが正本、cloneがそのままバックアップ）',
    `- 管理記事原稿 content/: ${count('content', '.json')}`,
    `- 公開記事・索引 research/: ${count('research')}`,
    `- 掲示板カタログ board/: ${count('board')}`,
    `- 音楽カタログ worker/music/*.json: ${count('worker/music', '.json')}`,
    `- Worker・生成スクリプト worker/ scripts/: ${count('worker')} / ${count('scripts')}`,
    '',
    '## リポジトリ外（消えると戻らない。admin/DATA-ASSETS.md の手順で保全）',
    '- Cloudflare Durable Objects: 掲示板本文・関連学習(reading)・検索集計(search_stats)・掲示板活動(board_activity)',
    '- GA4プロパティ設定と過去データ（保持14か月、エクスポートは管理画面から）',
    '- ライブドアブログ / note / FC2 の原稿とテンプレート',
    '- YouTube / TikTok の動画素材・台詞・数値照合メモ',
    '- トークン類は本体を記録しない（admin/token-expiry.json は名前・期限・更新手順のみ）',
    '',
  ].join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mode = process.argv[2] || 'companies';
  if (mode === 'companies') {
    process.stdout.write(companiesCsv(companyCandidates(readArticles())));
  } else if (mode === 'videos') {
    const docs = JSON.parse(fs.readFileSync(
      path.join(ROOT, 'research', 'knowledge-light.json'), 'utf8'));
    const doneFile = process.argv[3];
    const done = new Set(doneFile && fs.existsSync(doneFile)
      ? fs.readFileSync(doneFile, 'utf8').split('\n').map(s => s.trim()).filter(Boolean)
      : []);
    process.stdout.write(videosMarkdown(videoQueue(docs, {done})));
  } else if (mode === 'backup') {
    process.stdout.write(backupReport());
  } else {
    console.error('usage: asset-ledger.mjs companies|videos [done-list]|backup');
    process.exit(1);
  }
}
