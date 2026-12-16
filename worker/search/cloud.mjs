import {randomUUID} from 'node:crypto';
const token=process.env.CLOUDFLARE_API_TOKEN;
const base='https://api.cloudflare.com/client/v4/accounts/'+process.env.CLOUDFLARE_ACCOUNT_ID;
export async function api(path,method='GET',body){
 const r=await fetch(base+path,{method,headers:{Authorization:'Bearer '+token,...(typeof body==='string'?{'Content-Type':'application/json'}:{})},body});
 const j=await r.json();
 if(!r.ok)throw Error('ERROR '+path+' '+r.status+' '+JSON.stringify(j.errors).replaceAll(process.env.CLOUDFLARE_ACCOUNT_ID,'***').slice(0,250));
 return j.result;
}
