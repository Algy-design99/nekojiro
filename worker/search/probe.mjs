import {randomUUID} from 'node:crypto';
const token=process.env.CLOUDFLARE_API_TOKEN;
const base='https://api.cloudflare.com/client/v4/accounts/'+process.env.CLOUDFLARE_ACCOUNT_ID;
async function api(path,method='GET',body){
 const r=await fetch(base+path,{method,headers:{Authorization:'Bearer '+token,...(typeof body==='string'?{'Content-Type':'application/json'}:{})},body});
 const j=await r.json();
 if(!r.ok)throw Error('ERROR '+path+' '+r.status+' '+JSON.stringify(j.errors).replaceAll(process.env.CLOUDFLARE_ACCOUNT_ID,'***').slice(0,250));
 return j.result;
}
const name='nekojiro-search-test-'+randomUUID().slice(0,8);
const key=randomUUID();
const path='/workers/scripts/'+name;
const data=new FormData();
data.set('metadata',JSON.stringify({main_module:'app.mjs',compatibility_date:'2026-05-01',bindings:[{type:'ai',name:'AI'},{type:'secret_text',name:'KEY',text:key}]}));
data.set('app.mjs',new Blob([`
export default {async fetch(req,env){
 if(req.headers.get('Authorization')!==env.KEY)return new Response(null,{status:404});
 try{
 const res=await env.AI.run('@cf/baai/bge-m3',{text:['製紙ワイヤー','交通安全']});
 return Response.json({fields:Object.keys(res),length:res.data?.length,dim:res.data?.[0]?.length});
 }catch(e){return Response.json({error:e.message.slice(0,180)})}
}}`],{type:'application/javascript+module'}),'app.mjs');
const zone=(await api('/workers/subdomain')).subdomain;
await api(path,'PUT',data);
try{
 await api(path+'/subdomain','POST','{"enabled":true,"previews_enabled":false}');
 for(let i=0;i<8;i++){
  await new Promise(resolve=>setTimeout(resolve,3000));
  const r=await fetch('https://'+name+'.'+zone+'.workers.dev/',{headers:{Authorization:key}}).catch(()=>null);
  if(r?.ok){console.log('RESULT',await r.text());break;}
  console.log('CHECK:',r?.status)
 }
}finally{await api(path,'DELETE')}
