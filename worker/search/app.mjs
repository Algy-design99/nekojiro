import suggestions from './suggestions.mjs';
import {decide,historyFor,prepare,authorized} from './adaptive.mjs';
import matrixBytes from './matrix.bin';
import docs from './docs.mjs';
import {find} from './lexical.mjs';
import {rank,pack} from './rank.mjs';
const ids=Object.keys(docs),matrix=new Int8Array(matrixBytes);
const origins=['https://algy-design99.github.io','https://animer0n.blog.jp'];
// Only public, canonical article keys are valid. Never forward request headers or URLs.
const articleKeys=new Map();
for(const k of ids){
 articleKeys.set(k,k);
 if(docs[k].ld)articleKeys.set(docs[k].ld,k);
}

// Sapporo weather for the top page study. Source: JMA forecast JSON (Ishikari).
// Shared Cache API entry (15 min) so upstream fetches do not scale with readers.
async function sapporoWeather(){
 const cacheKey=new Request('https://internal/weather-sapporo');
 try{const hit=await caches.default.match(cacheKey);if(hit)return hit;}catch{}
 const res=await fetch('https://www.jma.go.jp/bosai/forecast/data/forecast/016000.json',
  {headers:{'User-Agent':'nekojiro-top-weather/1.0'},cf:{cacheTtl:900,cacheEverything:true}});
 if(!res.ok)throw new Error('jma '+res.status);
 const data=await res.json();
 const area=data[0].timeSeries[0].areas.find(a=>a.area.code==='016010')||data[0].timeSeries[0].areas[0];
 const text=(area.weathers?.[0]||'').replace(/\u3000/g,' ');
 const windText=(area.winds?.[0]||'').replace(/\u3000/g,' ');
 const tempArea=data[0].timeSeries[2]?.areas.find(a=>a.area.name==='札幌');
 const temp=tempArea?Number(tempArea.temps[0]):null;
 const condition=/ふぶく|吹雪/.test(text)?'blizzard':/大雪/.test(text)?'heavysnow':/雪/.test(text)?'snow'
  :/大雨|激しく/.test(text)?'heavyrain':/雨/.test(text)?'rain':/霧/.test(text)?'fog'
  :/晴れ/.test(text)?(/くもり|曇/.test(text)?'sunny':'clear'):'cloudy';
 const wind=/強く/.test(windText)&&!/やや強く/.test(windText)?12:/やや強く/.test(windText)?8:3;
 const dirs={'北':0,'北東':45,'東':90,'南東':135,'南':180,'南西':225,'西':270,'北西':315};
 const dm=windText.match(/(北東|南東|南西|北西|北|東|南|西)の風/);
 const body=JSON.stringify({condition,temp:Number.isFinite(temp)?temp:null,wind,
  windDir:dm?dirs[dm[1]]:null,text,at:data[0].reportDatetime,source:'気象庁'});
 const out=new Response(body,{headers:{'Content-Type':'application/json',
  'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=900'}});
 try{await caches.default.put(cacheKey,out.clone());}catch{}
 return out;
}
function eventRows(payload,origin){
 const {site,from,event,items}=payload||{};
 if(!(origin===origins[0]?['github','menu']:['livedoor']).includes(site))return;
 if(!['view','click','arrival','read','next'].includes(event)||!Array.isArray(items)||!items.length||items.length>3)return;
 if(event!=='view'&&items.length!==1)return;
 const source=articleKeys.get(from);
 if(!source)return;
 const valid=new Set([...(suggestions[source]||[]),...(suggestions[docs[source].ld]||[])].map(r=>r[0]));
 const seen=new Set([source]),slots=new Set(),rows=[];
 for(const item of items){
  if(!Array.isArray(item)||item.length!==2)return;
  const [id,pos]=item,to=articleKeys.get(id);
  if(!to||seen.has(to)||slots.has(pos)||!Number.isInteger(pos))return;
  if(event==='next'?pos!==0:pos<1||pos>3||(!valid.has(to)&&!docs[source].related?.some(t=>docs[to].related?.includes(t))))return;
  seen.add(to);slots.add(pos);
  rows.push([site,source,to,pos,event]);
  if(event!=='next'&&site!=='menu'&&['control','adjusted'].includes(payload.arm))
   rows.push([site+'-'+payload.arm,source,to,pos,event]);
 }
 return rows;
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  const store=()=>env.SEARCH.get(env.SEARCH.idFromName('reading-v1'));
  if(req.method==='GET'&&url.pathname==='/reading-report'){
   if(!await authorized(req))return new Response(null,{status:403,headers:{'Cache-Control':'no-store'}});
   return store().fetch('https://internal/report');
  }
  if(req.method==='GET'&&url.pathname==='/related'){
   const id=url.searchParams.get('id');
   if(!id||!/^([0-9]{8}|[\w-]+\.html)$/.test(id))return new Response(null,{status:400});
   const rows=Object.hasOwn(suggestions,id)?suggestions[id]:[];
   const site=url.searchParams.get('site')||(/^\d+$/.test(id)?'livedoor':'github');
   const headers={'Access-Control-Allow-Origin':'*','Access-Control-Expose-Headers':'X-Reading-Arm','Cache-Control':'private, max-age=300'};
   if(rows.length>1&&env.SEARCH&&['github','livedoor','menu'].includes(site)){
    try{
     const name=site==='menu'?'livedoor':site;
     const res=await store().fetch('https://internal/order?site='+name+'&id='+encodeURIComponent(articleKeys.get(id)));
     const {order,swap}=await res.json();
     const ranked=order.map(k=>rows.find(r=>r[0]===k));
     if(swap>0&&ranked.length===rows.length&&!ranked.includes(undefined)&&new Set(ranked).size===rows.length){
      const hold=site!=='menu'&&Math.random()<.2;
      headers['X-Reading-Arm']=site==='menu'?'menu':hold?'control':'adjusted';
      headers['Cache-Control']='no-store';
      return Response.json(hold?rows:ranked,{headers});
     }
    }catch{}
   }
   return Response.json(rows,{headers});
  }
  if(req.method==='GET'&&url.pathname==='/health'){
   // Aggregate counts only (no query text, no article ids): search volume
   // and related-article learning totals, so weekly decisions and the
   // watchdog read real denominators instead of assuming "no data".
   try{
    const res=await env.SEARCH.get(env.SEARCH.idFromName('daily')).fetch('https://internal/health');
    const body=await res.json();
    try{
     const agg=await store().fetch('https://internal/aggregate');
     if(agg.ok)body.related=await agg.json();
    }catch{}
    return Response.json(body,{status:res.status,headers:{'Cache-Control':'no-store'}});
   }catch{return Response.json({ok:false},{status:503,headers:{'Cache-Control':'no-store'}})}
  }
  if(req.method==='GET'&&url.pathname==='/weather'){
   try{return await sapporoWeather()}catch{return Response.json({condition:'none'},{status:503,headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'no-store'}})}
  }
  const origin=req.headers.get('Origin');
  if(url.pathname==='/fallback'&&origins.includes(origin)){
   const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'no-store'};
   if(req.method!=='POST')return new Response(null,{status:405,headers});
   const reason=(await req.text()).trim();
   if(!['network','timeout','invalid','daily-limit-local','http-429','http-503','http-other'].includes(reason))return new Response(null,{status:400,headers});
   if(url.searchParams.get('neko_measure')!=='off'){
    const site=origin===origins[0]?'github':'livedoor';
    try{await env.SEARCH.get(env.SEARCH.idFromName('daily')).fetch('https://internal/fallback?site='+site+'&reason='+reason,{method:'POST'})}catch{}
   }
   return new Response(null,{status:204,headers});
  }
  if(url.pathname==='/reading'&&origins.includes(origin)){
   const reply=status=>new Response(null,{status,headers:{'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store','Vary':'Origin'}});
   if(req.method!=='POST'||!req.headers.get('Content-Type')?.startsWith('text/plain')||
      !(Number(req.headers.get('Content-Length')??Infinity)<=512))return reply(400);
   if(url.search||req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1'||/bot\b|crawler|spider|headless/i.test(req.headers.get('User-Agent')||''))return reply(204);
   const rows=eventRows(await req.json().catch(()=>null),origin);
   if(!rows)return reply(400);
   try{
    const store=env.SEARCH.get(env.SEARCH.idFromName('reading-v1'));
    const result=await store.fetch('https://internal/reading',{method:'POST',body:JSON.stringify(rows)});
    return reply(result.status);
   }catch{return reply(503)}
  }
  if(!origins.includes(origin)||new URL(req.url).pathname!=='/ask')return new Response(null,{status:404});
  const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin','Cache-Control':'no-store'};
  const respond=(data,status)=>Response.json(data,{headers,status});
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('text/plain')||!(Number(req.headers.get('content-length')??Infinity)<=512))return respond([],400);
  const q=(await req.text()).trim();
  if(!q||q.length>120||!/[\p{L}\p{N}]/u.test(q))return respond([],400);
  try{
   const site=origin===origins[0]?'github':'livedoor';
   const measure=url.searchParams.get('neko_measure')==='off'||req.headers.get('DNT')==='1'||req.headers.get('Sec-GPC')==='1'?'off':'on';
   const res=await env.SEARCH.get(env.SEARCH.idFromName('daily')).fetch('https://internal/?site='+site+'&measure='+measure,{method:'POST',body:q});
   return new Response(res.body,{status:res.status,headers:{...headers,'Content-Type':'application/json'}});
  }catch{return respond([],503)}
 }
};
export class ResearchSearch {
 constructor(ctx,env){
  this.sql=ctx.storage.sql;
  this.ai=env.AI;
  this.sql.exec('CREATE TABLE IF NOT EXISTS usage (id INTEGER PRIMARY KEY, day TEXT, requests INTEGER)');
  this.sql.exec('CREATE TABLE IF NOT EXISTS search_stats (day TEXT, site TEXT, outcome TEXT, reason TEXT, n INTEGER, last_at INTEGER, PRIMARY KEY(day,site,outcome,reason))');
  this.cooldown=0;
 }
 record(site,outcome,reason){
  if(!['github','livedoor'].includes(site))return;
  const day=new Date().toISOString().slice(0,10);
  this.sql.exec('INSERT INTO search_stats VALUES(?,?,?,?,1,?) ON CONFLICT DO UPDATE SET n=n+1,last_at=excluded.last_at',day,site,outcome,reason,Date.now());
  // Keep ~13 months of daily aggregates (a few rows per day) so weekly and
  // monthly comparisons survive; 14 days evaporated before decisions.
  this.sql.exec("DELETE FROM search_stats WHERE day < date('now','-400 days')");
 }
 async fetch(req){
  const url=new URL(req.url);
  if(url.pathname==='/health'){
   const rows=this.sql.exec("SELECT day,site,outcome,reason,n,last_at FROM search_stats WHERE day>=date('now','-1 day') ORDER BY day,site,outcome,reason").toArray();
   const search28=this.sql.exec("SELECT site,outcome,sum(n) AS n,count(DISTINCT day) AS days FROM search_stats WHERE day>=date('now','-28 days') GROUP BY site,outcome ORDER BY site,outcome").toArray();
   const usage=this.sql.exec('SELECT day,requests FROM usage WHERE id=1').toArray()[0]||null;
   return Response.json({ok:true,service:'nekojiro-research-search',usage,cooldownUntil:this.cooldown||0,search:rows,search28},{headers:{'Cache-Control':'no-store'}});
  }
  if(url.pathname==='/fallback'){
   this.record(url.searchParams.get('site'),'fallback',url.searchParams.get('reason'));
   return new Response(null,{status:204});
  }
  if(url.pathname==='/aggregate'){
   // Totals only: no source/target ids leave the Worker on this route.
   // The per-article report stays behind the signed /reading-report.
   prepare(this.sql);
   const day=Math.floor((Date.now()+9*3600000)/86400000);
   const start=(day-28)*86400,end=day*86400;
   const totals=this.sql.exec("SELECT site,event,sum(total) AS n FROM reading WHERE site IN ('github','livedoor','menu') AND day>=date(?,'unixepoch') AND day<date(?,'unixepoch') GROUP BY site,event ORDER BY site,event",start,end).toArray();
   const active=this.sql.exec("SELECT count(DISTINCT site||':'||source) AS n FROM reading WHERE site IN ('github','livedoor','menu') AND event='view' AND day>=date(?,'unixepoch') AND day<date(?,'unixepoch')",start,end).toArray()[0];
   return Response.json({windowDays:28,activeSources:active?.n||0,totals},{headers:{'Cache-Control':'no-store'}});
  }
  if(['/order','/report','/reading'].includes(url.pathname)){
   const day=Math.floor((Date.now()+9*3600000)/86400000);
   if(this.readingDay!==day){
    prepare(this.sql);
    this.sql.exec("DELETE FROM reading WHERE day < date(?, 'unixepoch')",(day-89)*86400);
    this.orders=new Map();
    this.readingDay=day;
   }
   const decision=(site,id)=>{
    const key=site+':'+id;
    if(!this.orders.has(key))this.orders.set(key,decide(suggestions[id]||[],historyFor(this.sql,day,site,id)));
    return this.orders.get(key);
   };
   if(url.pathname==='/order'){
    const {order,swap}=decision(url.searchParams.get('site'),url.searchParams.get('id'));
    return Response.json({order,swap});
   }
   if(url.pathname==='/report'){
    const start=(day-28)*86400,end=day*86400;
    const totals=this.sql.exec("SELECT site,event,sum(total) AS n FROM reading WHERE day>=date(?,'unixepoch') AND day<date(?,'unixepoch') GROUP BY site,event",start,end).toArray();
    const active=this.sql.exec("SELECT DISTINCT site,source FROM reading WHERE site IN ('github','livedoor','menu') AND day>=date(?,'unixepoch') AND day<date(?,'unixepoch') AND event='view'",start,end).toArray();
    const articles=active.filter(r=>suggestions[r.source]).map(({site,source})=>{
     const r=decision(site,source);
     return {site,source,title:docs[source].t,checks:r.checks,swap:site==='menu'?decision('livedoor',source).swap:r.swap,
       targets:r.totals.map(t=>({...t,title:docs[t.id].t}))};
    });
    return Response.json({start,end,totals,articles},{headers:{'Cache-Control':'no-store'}});
   }
   const rows=await req.json();
   for(const row of rows)this.sql.exec("INSERT INTO reading VALUES(date(?, 'unixepoch'),?,?,?,?,?,1) ON CONFLICT DO UPDATE SET total=total+1",day*86400,...row);
   return new Response(null,{status:204});
  }
  const q=await req.text();
  const site=url.searchParams.get('site'),measure=url.searchParams.get('measure')!=='off';
  if(Date.now()<this.cooldown){if(measure)this.record(site,'fallback','cooldown');return new Response('[]',{status:503})}
  const day=new Date().toISOString().slice(0,10);
  const row=this.sql.exec('SELECT day,requests FROM usage WHERE id=1').toArray()[0];
  const used=row?.day===day?row.requests:0;
  if(used>=10_000){if(measure)this.record(site,'fallback','daily-limit');return new Response('[]',{status:429})}
  this.sql.exec('INSERT OR REPLACE INTO usage VALUES(1,?,?)',day,used+1);
  try{
   const r=await this.ai.run('@cf/baai/bge-m3',{text:[q],truncate_inputs:true});
   const lexical=find(q,docs);
   const hits=rank(matrix,pack(r.data[0]),ids,lexical[0]?.id);
   if(measure)this.record(site,'semantic','ok');
   if(hits.score<0.4&&!lexical.length)return Response.json([]);
   return Response.json(hits.ids.map(id=>{
    const item=lexical.find(x=>x.id===id);
    return {id,title:docs[id].t,best:item?.best||docs[id].s[0],labels:item?.labels||[]};
   }));
  }catch{
   this.cooldown=Date.now()+60000;
   if(measure)this.record(site,'fallback','ai-error');
   return new Response('[]',{status:503});
  }
 }
}

