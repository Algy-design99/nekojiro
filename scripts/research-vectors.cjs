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
const posts=new Map(),sizes={},N=titles.size;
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
 const features=[...terms,...d.g.map(g=>['#'+g,31])];
 sizes[id]=Math.hypot(...features.map(x=>x[1]))||1;
 for(const [w,v] of features){
  if(!posts.has(w))posts.set(w,[]);
  posts.get(w).push([id,v]);
 }
 const lines=corpus[id].map((s,i)=>{
  const txt=norm(s),topic=terms.slice(0,10).filter(([w])=>txt.includes(w)).length;
  return {s,i,score:topic*3+5/(1+i)+(s.length>=26?1:0)+(/ため|仕組み|役割|によって|ことで/.test(s)?2:0)};
 });
 d.s=lines.sort((a,b)=>b.score-a.score).slice(0,8).sort((a,b)=>a.i-b.i).map(l=>l.s);
}
const restricted=id=>/成人向け|アダルト|pornhub|mindgeek|緊縛|性風俗|性産業|ポルノ/i.test(docs[id].t);
const edges={};
for(const [w,group] of posts){
 if(group.length>110)continue;
 for(const [id,v] of group)for(const [other,u] of group){
  if(id===other||restricted(id)!==restricted(other)||docs[id].t===docs[other].t)continue;
  const value=v*u/(sizes[id]*sizes[other]);
  const e=((edges[id]??={})[other]??={sum:0,weight:0});
  e.sum+=value;
  if(value>e.weight){e.weight=value;e.label=w.replace(/^#/,'')}
 }
}
const graph={};
for(const [id,near] of Object.entries(edges)){
 const top=Object.entries(near).filter(([,e])=>e.sum>.11).sort((a,b)=>b[1].sum-a[1].sum).slice(0,3);
 if(top.length)graph[id]=top.map(([key,e])=>[key,docs[key].t,e.label]);
}
for(const [file,data] of [['knowledge',docs],['connections',graph]])fs.writeFileSync('research/'+file+'.json',JSON.stringify(data)+'\n');
console.log('Indexed:',Object.keys(docs).length,'With related articles:',Object.keys(graph).length);

