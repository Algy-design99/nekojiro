import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {api} from '../worker/search/cloud.mjs'
import {pick,supplement} from '../research/passage.mjs'
import {find} from '../research/knowledge.js'
const k=JSON.parse(fs.readFileSync('research/knowledge.json'))
const qs=fs.readFileSync('scripts/research-questions.tsv','utf8').trim().split(/\r?\n/).filter(x=>!x.startsWith('#')).flatMap(x=>x.split('|').slice(1))
const results=[]
await withModel(async infer=>{
 for(const q of qs){
 const docs=find(q,k).slice(0,3).map(({id},index)=>({id,index,title:k[id].t,lines:JSON.parse(fs.readFileSync('research/passages/'+id+'.json'))}))
 const first=pick(q,docs), second=supplement(q,docs,first)
 if(!first||!second)continue
 const contexts=[first,second].map(x=>({text:x.raw}))
 const r=await infer({query:q,contexts,top_k:2})
 const rows=r.response??r.data??r
 if(!Array.isArray(rows)||rows.length!==2||!rows.every(x=>Number.isFinite(x.score)))throw Error(JSON.stringify(r).slice(0,180))
 results.push({q,contexts,rows})
 if(results.length===1)console.log('first',JSON.stringify(rows))
 if(results.length>=40)break
 }
})
console.log('pairs',results.length)
fs.writeFileSync('ranking.json',JSON.stringify(results))
async function withModel(run){
const name='nekojiro-ranking-test-'+randomUUID().slice(0,8);
const key=randomUUID();
const path='/workers/scripts/'+name;
const data=new FormData();
data.set('metadata',JSON.stringify({main_module:'app.mjs',compatibility_date:'2026-05-01',bindings:[{type:'ai',name:'AI'},{type:'secret_text',name:'KEY',text:key}]}));
data.set('app.mjs',new Blob([`
export default {async fetch(req,env){
 if(req.headers.get('Authorization')!==env.KEY)return new Response(null,{status:404});
 try{
 const res=await env.AI.run('@cf/baai/bge-reranker-base',await req.json());
 return Response.json(res);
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

