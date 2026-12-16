import related from './related.cjs';
import {api} from './cloud.mjs';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {find} from '../../research/knowledge.js';
import {pack,rank} from './rank.mjs';
const read=file=>readFileSync(file,'utf8').replace(/^\uFEFF/,'');
const docs=JSON.parse(read('../../research/knowledge.json'));
const ids=Object.keys(docs);
const questions=read('../../scripts/research-questions.tsv').trim().split(/\r?\n/).filter(l=>!l.startsWith('#')).flatMap(line=>{
 const [keys,...qs]=line.split('|');
 return qs.map(q=>({q,targets:keys.split(',').map(k=>k+'.html')}));
});
if(questions.length!==100||questions.some(x=>!x.targets.some(id=>docs[id])))throw Error('Invalid suite');
const cacheFile='cache/embeddings.json';
const cache=existsSync(cacheFile)?JSON.parse(read(cacheFile)):{};
const hash=s=>createHash('sha256').update('bge-m3-v1:'+s).digest('hex');
const texts=[...ids.map(id=>docs[id].t+'\n'+docs[id].s.join(' ')),...questions.map(x=>x.q)];
const missing=[...new Set(texts.filter(s=>!cache[hash(s)]))];
console.log('CHECK: articles',ids.length,'new vectors',missing.length);
if(missing.length>1200)throw Error('Rebuild limit');
if(missing.length)await withModel(async embed=>{
 for(let i=0;i<missing.length;i+=8){
  const batch=missing.slice(i,i+8);
  const vectors=await embed(batch);
  if(vectors.length!==batch.length)throw Error('Incomplete response');
  batch.forEach((s,j)=>{cache[hash(s)]=Array.from(pack(vectors[j]))});
  if(i%80===0)console.log('CHECK: embedded',i+batch.length);
 }
});
const vectors=texts.map(s=>cache[hash(s)]);
const matrix=Int8Array.from(vectors.slice(0,ids.length).flat());
const scores={old:[0,0],hybrid:[0,0]};
const rows=questions.map(({q,targets},i)=>{
 const old=find(q,docs).slice(0,4).map(x=>x.id);
 const hits=rank(matrix,vectors[ids.length+i],ids,old[0]);
 const hybrid=hits.ids;
 for(const [k,a] of Object.entries({old,hybrid})){
  scores[k][0]+=Number(targets.includes(a[0]));scores[k][1]+=Number(a.some(id=>targets.includes(id)));
 }
 return {q,targets,old,hybrid,similarity:hits.score};
});
console.log('RESULT',JSON.stringify(scores),'min score',Math.min(...rows.map(x=>x.similarity)));
writeFileSync('report.json',JSON.stringify({scores,rows},null,2));
writeFileSync(cacheFile,JSON.stringify(Object.fromEntries(texts.map((s,i)=>[hash(s),vectors[i]]))));
writeFileSync('matrix.bin',matrix);
const recommendations=related.build(docs,matrix);
related.verify(recommendations,docs);
writeFileSync('suggestions.json',JSON.stringify(related.packet(recommendations,docs)));

async function withModel(run){
const name='nekojiro-search-test-'+randomUUID().slice(0,8);
const key=randomUUID();
const path='/workers/scripts/'+name;
const data=new FormData();
data.set('metadata',JSON.stringify({main_module:'app.mjs',compatibility_date:'2026-05-01',bindings:[{type:'ai',name:'AI'},{type:'secret_text',name:'KEY',text:key}]}));
data.set('app.mjs',new Blob([`
export default {async fetch(req,env){
 if(req.headers.get('Authorization')!==env.KEY)return new Response(null,{status:404});
 try{
 const res=await env.AI.run('@cf/baai/bge-m3',{text:await req.json(),truncate_inputs:true});
 return Response.json(res.data);
 }catch(e){return Response.json({error:e.message.slice(0,180)},{status:502})}
}}`],{type:'application/javascript+module'}),'app.mjs');
const zone=(await api('/workers/subdomain')).subdomain;
await api(path,'PUT',data);
try{
 await api(path+'/subdomain','POST','{"enabled":true,"previews_enabled":false}');

 await run(async batch=>{
  for(let i=0;i<5;i++){
   const r=await fetch('https://'+name+'.'+zone+'.workers.dev/',{method:'POST',headers:{Authorization:key},body:JSON.stringify(batch)}).catch(()=>null);
   if(r?.ok)return await r.json();
   console.log('CHECK: retry',r?.status,r?.status===502?(await r.text()).slice(0,180):'');
   await new Promise(resolve=>setTimeout(resolve,3000));
  }
  throw Error('Embedding failed');
 });
}finally{await api(path,'DELETE')}
}
