import {api} from "../search/cloud.mjs";
import {randomUUID} from "node:crypto";
export async function withModel(run){
const name='nekojiro-board-embed-'+randomUUID().slice(0,8);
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
