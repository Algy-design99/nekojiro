// GA4 fallback coverage test: page_view once, muted/automated zero,
// no fallback when site-income.js is present, search text never sent.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert';

const src = fs.readFileSync(new URL('../site-contact.js', import.meta.url), 'utf8');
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

console.log('ga4-coverage.test.mjs: all passed');
