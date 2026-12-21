// IndexNow notifier for https://algy-design99.github.io/nekojiro/
// Free protocol shared by Bing, Yandex, Seznam, Naver and others.
// Usage:
//   node scripts/indexnow.mjs --dry-run URL [URL...]
//   node scripts/indexnow.mjs URL [URL...]
//   node scripts/indexnow.mjs --sitemap [--dry-run]   (submit every sitemap URL)
// Only URLs under the site prefix are accepted. The key file must stay
// published at KEY_LOCATION; it proves ownership of the submitted URLs.
const HOST = 'algy-design99.github.io';
const PREFIX = 'https://algy-design99.github.io/nekojiro/';
const KEY = '1ae3eae814c6cdab03d815277f062dde';
const KEY_LOCATION = PREFIX + KEY + '.txt';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const MAX_PER_REQUEST = 10000;

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const fromSitemap = args.includes('--sitemap');
let urls = args.filter((a) => !a.startsWith('--'));

async function sitemapUrls(url, depth = 0) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('sitemap fetch failed: HTTP ' + res.status + ' ' + url);
  const xml = await res.text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  if (!xml.includes('<sitemapindex') || depth >= 2) return locs;
  const nested = [];
  for (const child of locs) nested.push(...(await sitemapUrls(child, depth + 1)));
  return nested;
}
if (fromSitemap) urls = await sitemapUrls(PREFIX + 'sitemap-index.xml');
urls = [...new Set(urls)].filter((u) => u.startsWith(PREFIX));
if (!urls.length) {
  console.error('No submittable URLs (must start with ' + PREFIX + ')');
  process.exit(2);
}

for (let i = 0; i < urls.length; i += MAX_PER_REQUEST) {
  const batch = urls.slice(i, i + MAX_PER_REQUEST);
  const body = { host: HOST, key: KEY, keyLocation: KEY_LOCATION, urlList: batch };
  if (dryRun) {
    console.log('[dry-run] would POST ' + batch.length + ' URL(s) to ' + ENDPOINT);
    console.log(batch.slice(0, 5).join('\n') + (batch.length > 5 ? '\n…' : ''));
    continue;
  }
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(body),
  });
  // 200 = accepted, 202 = accepted, key validation pending.
  console.log('IndexNow HTTP ' + res.status + ' for ' + batch.length + ' URL(s)');
  if (res.status !== 200 && res.status !== 202) {
    console.error(await res.text());
    process.exit(1);
  }
}
