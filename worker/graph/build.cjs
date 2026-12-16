'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const docs=require('../../research/knowledge.json'),related=require('../search/related.cjs');
const corpus=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),out=process.argv[3];
assert.deepEqual(Object.keys(corpus).sort(),Object.keys(docs).sort());
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
const nodes=new Map(),edges=[],terms=[],byArticle=new Map(),byTerm=new Map();
const same=new Map(require('../search/topics.json').same.flatMap(a=>a.map(id=>[id,a[0]])));
const canonical=new Set();
let kind;
for(const line of fs.readFileSync(path.join(__dirname,'terms.txt'),'utf8').split(/\r?\n/)){
 if(!line||line.startsWith('#'))continue;
 if(line.startsWith('[')){kind=line.slice(1,-1);continue}
 const [label,...aliases]=line.split('|');
 const names=['明治','モリタ','イシダ'].includes(label)?aliases:[label,...aliases];
 const pattern=names.map(x=>clean(x).replace(/[.*+?^$(){}|[\]\\]/g,'\\$&')).map(x=>/^[a-z0-9 ]+$/.test(x)?'(?<![a-z0-9])'+x+'(?![a-z0-9])':x).join('|');
 assert(!terms.some(t=>t.label===label));
 terms.push({label,kind,re:new RegExp(pattern,'u')});
}
function link(id,kind,label,source,quote){
 const to=kind+'|'+label;
 nodes.set(to,{id:to,kind,label});
 byArticle.get(id).add(to);
 if(!byTerm.has(to))byTerm.set(to,new Set());
 byTerm.get(to).add(id);
 edges.push({from:id,to,source,quote});
}
const tags=related.catalog(docs);
for(const [id,d] of Object.entries(docs)){
 const key=d.ld||id;
 if(canonical.has(key))continue;
 canonical.add(key);
 nodes.set(id,{id,kind:'記事',label:d.t,ld:d.ld});
 byArticle.set(id,new Set());
 for(const tag of tags[id]||[])link(id,'編集テーマ',tag,'既存分類',tag);
 const body=corpus[id].map(s=>/\p{Extended_Pictographic}|換算すると|に例えると|たとえると/u.test(s)?'':clean(s).replaceAll('パートナー','')),title=clean(d.t);
 for(const {label,kind,re} of terms){
  if(re.test(title.replaceAll('パートナー',''))){link(id,kind,label,'見出し',d.t);continue}
  if(label==='値札'&&!/値付|売り場|スーパー|プライスカード/.test(title))continue;
  if(label==='印刷'&&!/紙|ラベル|印刷|文字|製本|筆記|年賀状|カレンダー|値段|鉛筆/.test(title))continue;
  if(label==='ボーイング'&&!/航空|旅客機|飛行機/.test(title))continue;
  if(label==='半導体'&&/株|相場|日経平均/.test(title))continue;
  const first=body.findIndex(s=>re.test(s));
  if(first<0||!body.some((s,i)=>i>first&&re.test(s)))continue;
  link(id,kind,label,'本文',corpus[id][first]);
 }
}
// A path means a shared subject, never a commercial relationship.
const paths=[],current=require('../../research/connections.json');
const selected=(a,b)=>current[a]?.some(([to])=>to===b);
// A brand or a passing mention alone isn't sufficient for an additional path.
const context=[
 /グラボ|グラフィックボード|GPU|グラフィックスカード/i,
 /パーツ流用|古いPC|中古パソコン|自作PC/i,
 /ゲーム録画|OBSで録画/,
 /生成AI|AI検索|AIに文章|AIエージェント|Claude|Anthropic/i,
 /半導体/,/チョコレート|白い恋人/,/鮮度保持|食品トレー|醤油のボトル/
];
function cross(a,b,label){
 if(label==='動画エンコード')return [a,b].every(id=>/録画|エンコード/.test(docs[id].t));
 return context.some(re=>re.test(docs[a].t)&&re.test(docs[b].t));
}
for(const [term,members] of byTerm){
 const ids=[...members];
 for(let i=0;i<ids.length;i++)for(const b of ids.slice(i+1)){
  const a=ids[i];
  const label=nodes.get(term);
  if(label.kind==='編集テーマ'&&!selected(a,b)&&!selected(b,a))continue;
  if(label.kind!=='編集テーマ'){
   const shared=[...byArticle.get(a)].filter(k=>byArticle.get(b).has(k));
   if(!selected(a,b)&&!selected(b,a)&&!cross(a,b,label.label)&&
      !(shared.some(k=>k.startsWith('企業|')&&[a,b].every(id=>edges.some(e=>e.from===id&&e.to===k&&e.source==='見出し')))&&shared.some(k=>k.startsWith('技術・工程|'))))continue;
   const headlines=[a,b].filter(k=>edges.some(e=>e.from===k&&e.to===term&&e.source==='見出し')).length;
   const editorial=shared.some(k=>k.startsWith('編集テーマ|'));
   if(!editorial&&headlines<2){
    if(/^(包装|印刷|バーコード|冷蔵庫|冷凍庫|ペットボトル|換気|温度管理|東芝|Microsoft|半導体)$/.test(label.label))continue;
    if(!headlines&&shared.length<2)continue;
    if(shared.length===1 && ids.length>5)continue;
   }
  }
  if((same.get(a)||a)===(same.get(b)||b)||clean(docs[a].t)===clean(docs[b].t))continue;
  paths.push([a,term,b]);
 }
}
const unique=new Set();
for(const {from,to,quote,source} of edges){
 const key=from+'|'+to;
 assert(!unique.has(key)&&byArticle.has(from)&&nodes.has(to));unique.add(key);
 assert(source==='見出し'?docs[from].t===quote:source==='本文'?corpus[from].includes(quote):tags[from].includes(quote));
}
for(const [a,t,b] of paths)assert(a!==b&&byArticle.get(a).has(t)&&byArticle.get(b).has(t));
const declined=new Set([
 ['16238275','16182482'],['16238275','16181190'],['16236157','16181190'],
 ['16236157','15896435'],['16182482','16179554'],['16182102','15963983'],
 ['15964895','14894380']
].map(x=>x.sort().join('|')));
const extra=paths.filter(([a,t,b])=>!selected(a,b)&&!selected(b,a)&&
 !declined.has([a,b].map(k=>docs[k].ld||k).sort().join('|')));
const graph={nodes:[...nodes.values()],edges,paths,extra};
const summary={articles:canonical.size,linked:[...byArticle.values()].filter(x=>x.size).length,edges:edges.length,paths:paths.length};
for(const type of new Set(graph.nodes.map(n=>n.kind)))summary[type]=graph.nodes.filter(n=>n.kind===type).length;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'graph.json'),JSON.stringify(graph));
const template=fs.readFileSync(path.join(__dirname,'viewer.html'),'utf8');
fs.writeFileSync(path.join(out,'調査室の接点.html'),template.replace('/*GRAPH*/null',()=>JSON.stringify(graph).replaceAll('<','\\u003c')));
const rows=[['記事','種類','接点','根拠','該当箇所','調査室','ライブドア']];
for(const {from,to,source,quote} of edges){
 const {kind,label}=nodes.get(to),d=docs[from];
 rows.push([d.t,kind,label,source,quote,'https://algy-design99.github.io/nekojiro/research/archives/'+from,d.ld?'https://animer0n.blog.jp/archives/'+d.ld+'.html':'']);
}
fs.writeFileSync(path.join(out,'根拠一覧.csv'),'\ufeff'+rows.map(r=>r.map(x=>'"'+x.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'));
console.log(summary);
