import assert from 'node:assert/strict';
import {classifyDomain, companyCandidates, companiesCsv, videoQueue, videosMarkdown}
from './asset-ledger.mjs';

assert.equal(classifyDomain('www.example.co.jp'), 'company');
assert.equal(classifyDomain('www.maff.go.jp'), 'public');
assert.equal(classifyDomain('link.amazon'), 'excluded');
assert.equal(classifyDomain('ja.wikipedia.org'), 'excluded');

const articles = [
{site: 'research', id: '111', status: 'published', title: '豆腐の仕組み',
publishedAt: '2026-11-25T00:00:00Z',
body: '<a href="https://www.example.co.jp/about">出典</a>' +
'<a href="https://link.amazon/B0XXXX">商品</a>' +
'<a href="https://www.maff.go.jp/x.html?utm_source=chatgpt.com">農水省</a>'},
{site: 'research', id: '222', status: 'published', title: '味噌の仕組み',
publishedAt: '2026-12-01T00:00:00Z',
body: '<a href="https://example.co.jp/product">出典</a>'},
{site: 'research', id: '333', status: 'draft', title: '下書き',
publishedAt: '2026-12-02T00:00:00Z',
body: '<a href="https://draft.example.com/">出典</a>'},
];
const rows = companyCandidates(articles);
assert.equal(rows.length, 2);
assert.equal(rows[0].domain, 'example.co.jp');
assert.equal(rows[0].kind, 'company');
assert.equal(rows[0].articles, 2);
assert.equal(rows[0].sampleTitle, '味噌の仕組み');
assert.equal(rows[0].sampleUrl,
'https://algy-design99.github.io/nekojiro/research/archives/managed-222.html');
assert.equal(rows[1].kind, 'public');
assert.ok(companiesCsv(rows).includes('"example.co.jp","企業・団体候補","2"'));
console.log('PASS company candidates exclude affiliates and drafts');

const docs = {
'managed-ld-1.html': {t: '年越しそばはなぜ食べる？江戸時代からの習慣と100年の歴史'},
'managed-ld-2.html': {t: 'ただの記録'},
'managed-ld-3.html': {t: '豆腐ってなんで白いの？大豆が姿を変える仕組み'},
};
const queue = videoQueue(docs, {done: new Set(['managed-ld-3.html'])});
assert.equal(queue.length, 1);
assert.equal(queue[0].id, 'managed-ld-1.html');
assert.ok(queue[0].reasons.includes('数値あり（要照合）'));
assert.ok(videosMarkdown(queue).includes('数値照合: 未'));
console.log('PASS video queue scores hooks and excludes done');
