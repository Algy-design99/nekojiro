const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');

const articles = {
  16178973: '録画用SSD',
  16180626: '旧PCパーツ流用',
  16181190: '中古グラボ',
};
const sites = {
  livedoor: id => `https://animer0n.blog.jp/archives/${id}.html`,
  github: id => `https://algy-design99.github.io/nekojiro/research/archives/managed-ld-${id}.html`,
};
const expectedTag = 'anim3r0n-22';
const source = process.argv[2];

async function load(site, id) {
  if (source === '--github-local' && site === 'github') {
    return readFile(join(__dirname, '..', 'research', 'archives', `managed-ld-${id}.html`), 'utf8');
  }
  if (source && source !== '--github-local') return readFile(join(source, `${site}-${id}.html`), 'utf8');
  const url = sites[site](id);
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  assert(response.ok, `${url}: HTTP ${response.status}`);
  return response.text();
}

function offers(html, label) {
  const start = /class=["'][^"']*\breading-body\b[^"']*["'][^>]*>/i.exec(html);
  assert(start, `${label}: 記事本文が見つからない`);
  const end = html.indexOf('</article>', start.index);
  assert(end > start.index, `${label}: 記事本文の終端が見つからない`);
  const links = [];
  const body = html.slice(start.index, end);
  for (const match of body.matchAll(/<a\b[^>]*\bhref\s*=\s*(["'])([^"']+)\1[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = URL.parse(match[2].replaceAll('&amp;', '&'), 'https://example.invalid');
    if (!url || !/(^|\.)amazon\.co\.jp$|^(?:amzn\.to|amzn\.asia|link\.amazon)$/.test(url.hostname)) continue;
    const id = url.pathname.match(/\/(?:dp|gp\/product)\/([a-z0-9]{10})(?:\/|$)/i)?.[1]?.toUpperCase();
    assert(id, `${label}: 商品IDをその場で検証できないリンク ${url.hostname}${url.pathname}`);
    assert.equal(url.searchParams.get('tag'), expectedTag, `${label}: ${id} の紹介ID`);
    links.push({ id, href: url.href, image: /<img(?:\s|>)/i.test(match[3]) });
  }
  assert(links.length > 0, `${label}: 商品リンクがない`);
  const ids = [...new Set(links.map(link => link.id))];
  for (const id of ids) {
    assert(links.some(link => link.id === id && link.image), `${label}: ${id} の画像から商品へ行けない`);
  }
  return { ids, links };
}

async function audit() {
  const checks = await Promise.allSettled(Object.entries(articles).map(async ([id, title]) => {
    const [livedoor, github] = await Promise.all(Object.keys(sites).map(async site => offers(await load(site, id), `${title} ${site}`)));
    assert.deepEqual(github.links, livedoor.links, `${title}: 商品・リンク順序・紹介URL・画像リンクの媒体差分`);
    return `${title}: ${livedoor.ids.length}商品、各媒体${livedoor.links.length}リンクが一致`;
  }));
  for (const check of checks) {
    if (check.status === 'fulfilled') console.log(check.value);
    else {
      console.error(check.reason.message);
      process.exitCode = 1;
    }
  }
}

audit().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
