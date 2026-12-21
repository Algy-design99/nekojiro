import fs from 'node:fs'; import assert from 'node:assert';
const s=fs.readFileSync(new URL('../site-income.js',import.meta.url),'utf8');
assert.ok(s.includes("clarity.ms/tag/zwlv70wlu1"));
assert.ok(s.includes("!muteMeasurement && !window.__nekoClarityLoaded"));
assert.ok(s.includes("['home','research','board','music','portfolio','sites']"));
assert.ok(s.includes("data-clarity-mask"));
assert.ok(s.includes("#neko-original-posts,#neko-comment-list"));
assert.ok(!s.includes('zkr7ignkmg'));
for(const f of ['index.html','research/index.html','board/index.html','music/index.html','portfolio/index.html','sites/index.html']){
 const h=fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
 assert.ok(h.includes('site-income.js?v=20261222clarity'),f);
 assert.ok(!h.includes('clarity-opt-in'),f);
}
console.log('clarity.test.mjs: all passed');
