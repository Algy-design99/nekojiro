import assert from 'node:assert';
import { spamReason, bodyFingerprint } from './spam.mjs';

// Normal discussion passes, including one source link and news words alone.
assert.equal(spamReason('名無しさん', 'このニュース、出典はこちら https://example.jp/news/1 ですね'), null);
assert.equal(spamReason('', '投資のニュースだけど、市場の反応はどうなんだろう'), null);
assert.equal(spamReason('', 'ラインの生産が止まったらしい'), null);

// Spam patterns are rejected.
assert.ok(spamReason('', '見て https://a.example.com/ https://b.example.com/'));
assert.ok(spamReason('', 'https://bit.ly/xxxx 稼げる'));
assert.ok(spamReason('', '副業で月収100万 https://example.com/'));
assert.ok(spamReason('', '連絡は test@example.com まで'));
assert.ok(spamReason('', '090-1234-5678 に電話して'));
assert.ok(spamReason('', 'LINE ID交換しよう'));
assert.ok(spamReason('https://example.com', 'こんにちは'));
assert.ok(spamReason('', 'あ'.repeat(40)));
assert.ok(spamReason('', Array(5).fill('同じ文の繰り返しです').join('\n')));
assert.ok(spamReason('', 'www.example.xyz www.example.top'));

// Fingerprint ignores spacing and width differences.
assert.equal(bodyFingerprint('ＡＢＣ　１２３'), bodyFingerprint('abc123'));
console.log('spam filter tests passed');
