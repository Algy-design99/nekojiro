const assert=require('node:assert/strict'),fs=require('node:fs');
const docs=require('../research/knowledge.json'),graph=require('../research/connections.json');
const {find}=require('../research/knowledge.js');
const root=__dirname+'/../research/';
const files=[...fs.readFileSync(root+'index.html','utf8').matchAll(/<h3><a href="archives\/([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(Object.keys(docs),files);
let count=0;
for(const [id,row] of Object.entries(docs)){
 assert(fs.existsSync(root+'archives/'+id),id);
 assert(row.t&&row.s.length,id);
 for(const [next,title,label] of graph[id]||[]){
  assert(next!==id&&docs[next].t===title&&label,id);
  count++;
 }
}
for(const [q,match] of [['冬の道路を安全にする仕事',/除雪車/],['夜の白線はなぜ光る？',/再帰反射/],['食品工場で異物をどう見つける？',/イシダ/],['紙はどうやって作る？',/フイルコン/],['パン屋の仕込み',/パン屋/]]){
 const results=find(q,docs).slice(0,4);
 assert(results.some(x=>match.test(docs[x.id].t)),q);
 assert(results.every(x=>docs[x.id].s.includes(x.best)),q);
 console.log(q,results.map(x=>docs[x.id].t.slice(0,13)));
}
assert.equal(find('zzzzxxxxxx',docs).length,0);
console.log(files.length,'articles',Object.keys(graph).length,'with links',count,'links verified');
