// GA4 fallback coverage test: page_view once, muted/automated zero,
// no fallback when site-income.js is present, search text never sent.
// Also guards the single-page_view contract in both senders: config
// automatic page_view off, exactly one explicit page_view. (The GA4
// admin enhanced-measurement "Page views" toggle must stay off too;
// while on, gtag.js adds a parameter-less duplicate that code cannot
// suppress -- verified on the wire 2026-12-22.)
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const src = fs.readFileSync(new URL('../site-contact.js', import.meta.url), 'utf8');
const income = fs.readFileSync(new URL('../site-income.js', import.meta.url), 'utf8');
assert.ok(income.includes("tag('config',id,{send_page_view:false,"),
  'site-income config automatic page_view is off for every variant');
assert.ok(!income.includes('send_page_view:analyticsOnly'),
  'analytics-only must not re-enable the automatic page_view');
assert.equal(income.split("tag('event','page_view'").length - 1, 1,
  'site-income sends exactly one explicit page_view');
assert.ok(income.includes("if (!eventsOnly) tag('event','page_view',context);"),
  'explicit page_view covers analytics-only too, events-only excluded');
assert.equal(src.split("gtag('event', 'page_view'").length - 1, 1,
  'site-contact fallback sends exactly one explicit page_view');
assert.ok(src.includes("gtag('config', id, { send_page_view: false,"),
  'site-contact fallback config automatic page_view is off');
const block = src.slice(src.indexOf('/* GA4 coverage fallback'));
assert.ok(block.length > 500, 'fallback block exists');

function run({ url = 'https://algy-design99.github.io/nekojiro/research/archives/123.html?q=secret',
               income = false, ua = 'Mozilla/5.0', webdriver = false } = {}) {
  const listeners = {};
  const appended = [];
  const store = () => { const m = new Map(); return {
    getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
  const sandbox = {
    URL, URLSearchParams, console,
    location: new URL(url),
    navigator: { userAgent: ua, webdriver },
    localStorage: store(), sessionStorage: store(),
    document: {
      referrer: 'https://example.com/page?x=1',
      querySelector: sel => (income && sel.includes('site-income')) ? {} : null,
      createElement: () => ({}),
      head: { append: el => appended.push(el) },
      addEventListener: (type, fn) => { listeners[type] = fn; },
    },
  };
  sandbox.window = sandbox;
  sandbox.window.top = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(block, sandbox);
  return { sandbox, listeners, appended };
}

const events = r => (r.sandbox.dataLayer || []).map(a => [...a]);

// Legacy article without site-income: exactly one page_view, query stripped.
let r = run();
let ev = events(r);
assert.equal(ev.filter(e => e[0] === 'event' && e[1] === 'page_view').length, 1);
assert.equal(ev.find(e => e[1] === 'page_view')[2].site_section, 'article');
assert.ok(!JSON.stringify(ev).includes('secret'), 'query text not sent');
assert.equal(r.appended.length, 1, 'gtag script appended');

// With site-income present: no fallback page_view/config.
r = run({ income: true });
assert.equal(events(r).length, 0);
assert.equal(r.appended.length, 0);

// Muted review access: nothing sent, ga-disable set.
r = run({ url: 'https://algy-design99.github.io/nekojiro/research/?neko_measure=off' });
assert.equal(events(r).length, 0);
assert.equal(r.sandbox['ga-disable-G-JJ59JV8FLB'], true);

// Automated/AI check access: nothing sent.
r = run({ webdriver: true });
assert.equal(events(r).length, 0);
r = run({ ua: 'HeadlessChrome bot' });
assert.equal(events(r).length, 0);

// Search event fires once and never includes the query text.
r = run();
const input = { id: 'archive-search', value: '秘密の検索語' };
r.listeners.input({ target: input });
r.listeners.input({ target: input });
ev = events(r);
assert.equal(ev.filter(e => e[1] === 'site_search').length, 1);
assert.ok(!JSON.stringify(ev).includes('秘密'), 'search text not sent');

// Board search box (board-query) also counts, still without the query text.
r = run({ url: 'https://algy-design99.github.io/nekojiro/board/' });
r.listeners.input({ target: { id: 'board-query', value: '秘密' } });
ev = events(r);
assert.equal(ev.filter(e => e[1] === 'site_search').length, 1);
assert.ok(!JSON.stringify(ev).includes('秘密'));
// Cross-domain linker + content group are configured.
const cfg = ev.find(e => e[0] === 'config');
assert.equal(cfg[2].send_page_view, false);
assert.ok(cfg[2].linker.domains.includes('animer0n.blog.jp'));
assert.ok(cfg[2].linker.domains.includes('jig0u.fc2.net'));
assert.equal(cfg[2].content_group, 'board');

// Share click sends method only; board reply submit is counted.
r = run();
const shareEl = { textContent: 'Xで共有' };
r.listeners.click({ target: { closest: sel => sel.includes('neko-public-share') ? shareEl : null } });
assert.equal(events(r).filter(e => e[1] === 'share_click' && e[2].method === 'x').length, 1);
r.listeners.submit({ target: { id: 'board-reply-form' } });
assert.equal(events(r).filter(e => e[1] === 'bbs_post_submit').length, 1);

console.log('ga4-coverage.test.mjs: all passed');
