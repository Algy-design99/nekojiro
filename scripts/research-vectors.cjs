// Sparse TF-IDF + an inverted index of shared topics and terms.
const fs=require('node:fs'),{words,tags,norm}=require('../research/knowledge.js');
const corpus=JSON.parse(fs.readFileSync(0,'utf8')), docs={},freq=new Map();
const titles=new Map([...fs.readFileSync('research/index.html','utf8').matchAll(/<h3><a href="archives\/([^"]+)">([^<]+)<\/a>/g)].map(m=>[m[1],m[2].replace(/&amp;/g,'&').replace(/&quot;/g,'"')]));
for(const [id,sentences] of Object.entries(corpus)){
 const t=titles.get(id);
 if(!t)throw Error('Missing title '+id);
 const counts=new Map();
 for(const term of words(sentences.join(' ')))counts.set(term,(counts.get(term)||0)+1);
 for(const term of counts.keys())freq.set(term,(freq.get(term)||0)+1);
 docs[id]={t,g:tags(t),counts};
}
const N=titles.size;
for(const [id,d] of Object.entries(docs)){
 const header=new Set(words(d.t.replace(/^【[^】]{1,5}】/,''))),vec=[];
 for(const w of header)if(!d.counts.has(w))d.counts.set(w,1);
 for(const [term,n] of d.counts){
  if(n<2&&!header.has(term))continue;
  if(/^w+$/.test(term))continue;
  const val=(1+Math.log(n)+(header.has(term)?4:0))*Math.log(1+N/(1+(freq.get(term)||0)));
  vec.push([term,val]);
 }
 delete d.counts;
 const terms=vec.sort((a,b)=>b[1]-a[1]).slice(0,60);
 d.v=Object.fromEntries(terms.map(([w,v])=>[w,Math.min(5,Math.round(v*0.35))]));
 const lines=corpus[id].map((s,i)=>{
  const txt=norm(s),topic=terms.slice(0,10).filter(([w])=>txt.includes(w)).length;
  return {s,i,score:topic*3+5/(1+i)+(s.length>=26?1:0)+(/ため|仕組み|役割|によって|ことで/.test(s)?2:0)};
 });
 d.s=lines.sort((a,b)=>b.score-a.score).slice(0,8).sort((a,b)=>a.i-b.i).map(l=>l.s);
}
// The static fallback uses the same approved themes as the semantic ranking.
const {build,catalog,liveId,classify}=require('../worker/search/related.cjs');
classify(docs,corpus);
const topics=catalog(docs);
for(const [id,d] of Object.entries(docs)){
 d.related=topics[id]||[];
 d.ld=liveId(id)||null;
}
const graph=build(docs);
require('../worker/search/related.cjs').verify(graph,docs);
for(const [file,data] of [['knowledge',docs],['connections',graph]])fs.writeFileSync('research/'+file+'.json',JSON.stringify(data)+'\n');
// Light fallback index for reader browsers: titles/themes/terms only, no excerpts.
// The full knowledge.json stays server-side (search worker build).
const light={};
for(const [id,d] of Object.entries(docs))light[id]={t:d.t,g:d.g,v:Object.fromEntries(Object.entries(d.v).slice(0,30))};
fs.writeFileSync('research/knowledge-light.json',JSON.stringify(light)+'\n');
console.log('Indexed:',Object.keys(docs).length,'With related articles:',Object.keys(graph).length);

const index={titles:{},live:{},alias:{},links:{}};
for(const [id,d] of Object.entries(docs)){
 if(!graph[id])continue;
 index.titles[id]=d.t;
 if(d.ld){index.live[id]=d.ld;index.alias[d.ld]=id}
 index.links[id]=graph[id].map(([to,,tag])=>[to,tag]);
}
fs.writeFileSync('research/related-index.json',JSON.stringify(index)+'\n');
