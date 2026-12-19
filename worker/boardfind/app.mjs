import data from './docs.mjs';
import binary from './matrix.bin';
import {prepare,find,cosine} from './find.mjs';
import {pack} from './rank.mjs';
import links from './links.mjs';
import {lookup} from './lookup.mjs';
import {authorized} from './auth.mjs';
import {activity,validate,topics} from './activity.mjs';
import {daily,jstDay} from './rediscover.mjs';
const origins=new Map([['https://jig0u.fc2.net','fc'],['https://algy-design99.github.io','gh']]);
const matrix=new Int8Array(binary);
export default {async fetch(req,env){
 const origin=req.headers.get('origin'),site=origins.get(origin);
 const url=new URL(req.url);
 if(url.pathname==='/health'&&req.method==='GET'){
  try{return await env.FIND.get(env.FIND.idFromName('board-v1')).fetch('https://internal/health')}
  catch{return Response.json({ok:false},{status:503,headers:{'Cache-Control':'no-store'}})}
 }
 if(site&&url.pathname==='/rediscover'&&req.method==='GET'){
  const now=Date.now(),day=jstDay(now);
  const ttl=Math.min(900,Math.floor(((day+1)*86400000-32400000-now)/1000));
  return Response.json(daily(links.slots,day,site,links[site].titles),{headers:{
   'Access-Control-Allow-Origin':origin,Vary:'Origin','Cache-Control':'public,max-age='+ttl
  }});
 }
 if(url.pathname==='/activity-report'&&req.method==='GET'){
  if(!await authorized(req))return new Response(null,{status:403});
  return env.FIND.get(env.FIND.idFromName('board-v1')).fetch('https://internal/report');
 }
 if(site&&url.pathname==='/activity'){
  const headers={'Access-Control-Allow-Origin':origin,Vary:'Origin','Cache-Control':'no-store'};
  const done=status=>new Response(null,{status,headers});
  if(req.method!=='POST'||url.search||req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1'||/bot|crawler|headless|spider/i.test(req.headers.get('User-Agent')||''))return done(403);
  if(!/^text\/plain\b/i.test(req.headers.get('Content-Type')||'')||!(Number(req.headers.get('Content-Length'))>0&&Number(req.headers.get('Content-Length'))<=1600))return done(400);
  try{
   const rows=await req.json();
   if(!validate(rows,links[site],await topics(rows)))return done(400);
   const result=await env.FIND.get(env.FIND.idFromName('board-v1')).fetch('https://internal/activity',{method:'POST',body:JSON.stringify({site,rows})});
   return done(result.status);
  }catch{return done(400)}
 }
 if(site&&url.pathname==='/related'&&req.method==='GET'){
  const id=url.searchParams.get('id');
  if(!/^\d{1,17}$/.test(id||''))return new Response(null,{status:400});
  return Response.json(lookup(links[site],id),{headers:{'Access-Control-Allow-Origin':origin,Vary:'Origin','Cache-Control':'public,max-age=600'}});
 }
 if(!site||url.pathname!=='/ask')return new Response(null,{status:403});
 const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store',Vary:'Origin'};
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(req.method!=='POST'||Number(req.headers.get('content-length')||0)>2048)return new Response(null,{status:400,headers});
 try{
  const body=await req.json();
  if(typeof body.q!=='string'||!body.q.trim()||body.q.length>100||/[\x00-\x1f]/.test(body.q))return new Response(null,{status:400,headers});
  const stub=env.FIND.get(env.FIND.idFromName('board-v1'));
  const response=await stub.fetch('https://internal/',{method:'POST',body:JSON.stringify({site,q:body.q.trim(),category:site==='gh'&&Number.isInteger(body.category)?body.category:0})});
  return new Response(response.body,{status:response.status,headers:{...headers,'Content-Type':'application/json'}});
 }catch{return new Response(null,{status:503,headers})}
}};
export class BoardIndex{
 constructor(ctx,env){
  this.ai=env.AI;this.docs=prepare(data);
  this.storage=ctx.storage;this.sql=ctx.storage.sql;
  this.activity=activity(this.sql);
  this.sql.exec('CREATE TABLE IF NOT EXISTS allowance(id INTEGER PRIMARY KEY,day INTEGER,used INTEGER)');
  this.pause=0;
 }
 async news(){
  if(Date.now()>= (this.expires||0)){
   this.expires=Date.now()+30000;
   this.refresh=(async()=>{
    try{
     const r=await fetch('https://nekojiro-board-posts.conf-uyy.workers.dev/api/topic-index?neko_measure=off',{signal:AbortSignal.timeout(2200)});
     if(!r.ok)return;
     this.latest=prepare(await r.json()).map((d,i)=>({...d,i:this.docs.length+i}));
     this.expires=Date.now()+90000;
    }catch{} 
   })();
  }
  await this.refresh;
  return this.latest||[];
 }
 async fetch(req){
  if(new URL(req.url).pathname==='/health'){
   // Read-only status for the watchdog. No query text is stored or returned.
   const day=Math.floor(Date.now()/86400000);
   const row=this.sql.exec('SELECT day,used FROM allowance WHERE id=1').toArray()[0];
   return Response.json({ok:true,service:'nekojiro-board-find',docs:this.docs.length,
    used:row?.day===day?row.used:0,limit:500},{headers:{'Cache-Control':'no-store'}});
  }
  if(new URL(req.url).pathname==='/cadence')return this.activity('summary');
  if(new URL(req.url).pathname==='/report')return this.activity();
  if(new URL(req.url).pathname==='/activity'){
   const {site,rows}=await req.json();return this.activity(site,rows);
  }
  const {site,q,category}=await req.json();
  const pool=category?this.docs:[...await this.news(),...this.docs];
  const exact=find(pool,site,q,category);
  const send=(items,mode)=>Response.json({items,mode,version:'__VERSION__'});
  if(exact.some(t=>t.strong)||q.length<3)return send(exact,'text');
  if(Date.now()<this.pause)return send(exact,'limited');
  const day=Math.floor(Date.now()/86400000);
  const row=this.sql.exec('SELECT day,used FROM allowance WHERE id=1').toArray()[0];
  const used=row?.day===day?row.used:0;
  if(used>=500)return send(exact,'limited');
  this.sql.exec('INSERT OR REPLACE INTO allowance VALUES(1,?,?)',day,used+1);
  try{
   // Reuse only public headline vectors. No queries or reader comments are persisted.
   const news=category?[]:pool.slice(0,pool.length-this.docs.length);
   const keys=news.map(d=>d.gh+' '+d.title+' '+d.tags.join(' '));
   const cache=news.length?await this.storage.get('news-bge-v1')||{}:{};
   const missing=keys.filter(k=>!cache[k]).slice(0,4);
   const allowance=this.sql.exec("SELECT day,used FROM allowance WHERE id=1").toArray()[0];
   const charge=allowance.day===day?Math.min(missing.length,500-allowance.used):0;
   missing.length=charge;
   if(charge)this.sql.exec('UPDATE allowance SET used=used+? WHERE id=1 AND day=?',charge,day);
   const v=await this.ai.run('@cf/baai/bge-m3',{text:[q,...missing.map(k=>k.slice(k.indexOf(' ')+1,241))],truncate_inputs:true});
   const query=pack(v.data[0]),scores=cosine(matrix,query);
   missing.forEach((k,i)=>{cache[k]=pack(v.data[i+1])});
   if(charge)await this.storage.put('news-bge-v1',Object.fromEntries(keys.filter(k=>cache[k]).map(k=>[k,cache[k]])));
   keys.forEach((k,i)=>{if(cache[k])scores[news[i].i]=cosine(cache[k],query)[0]});
   return send(find(pool,site,q,category,scores),'semantic');
  }catch{this.pause=Date.now()+90000;return send(exact,'limited')}
 }
}
