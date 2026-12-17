import {api} from '../search/cloud.mjs';
for(const path of ['/subscriptions','/workers/account-settings','/workers/scripts','/workers/durable_objects/namespaces']){
 try {
 const data=await api(path);
 if(path==='/subscriptions'){
 const plans=data.map(x=>String(x.rate_plan?.public_name||x.rate_plan?.id)).filter(x=>/worker|durable/i.test(x));
 console.log('Workers plans:',plans);
 if(plans.some(x=>/paid|standard|bundled|unbound/i.test(x)))process.exitCode=1;
 }else if(!Array.isArray(data))console.log('model',data.default_usage_model,'keys',Object.keys(data));
 else console.log(path,data.length);
 }catch{console.log(path,'unavailable')}
}
const start=new Date().toISOString().slice(0,10)+'T00:00:00Z';
const query='query($account:String!,$start:Time!){viewer{accounts(filter:{accountTag:$account}){workersInvocationsAdaptive(limit:1000,filter:{datetime_geq:$start}){sum{requests}}}}}';
const r=await fetch('https://api.cloudflare.com/client/v4/graphql',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.CLOUDFLARE_API_TOKEN},body:JSON.stringify({query,variables:{account:process.env.CLOUDFLARE_ACCOUNT_ID,start}})});
const data=await r.json();
console.log('Requests today (UTC)',data.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive?.[0]?.sum?.requests??'unavailable');
