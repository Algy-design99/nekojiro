import suggestions from './suggestions.mjs';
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
 }
 return rows;
}
export default {
 async fetch(req,env){
  const url=new URL(req.url);
  // Read-only lookup, independent of the inference quota and Durable Object.
  if(req.method==='GET'&&url.pathname==='/related'){
   const id=url.searchParams.get('id');
   if(!id||!/^([0-9]{8}|[\w-]+\.html)$/.test(id))return new Response(null,{status:400});
   const rows=Object.hasOwn(suggestions,id)?suggestions[id]:[];
   return Response.json(rows,{headers:{'Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=300'}});
  }
  const origin=req.headers.get('Origin');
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
   const res=await env.SEARCH.get(env.SEARCH.idFromName('daily')).fetch('https://internal/',{method:'POST',body:q});
   return new Response(res.body,{status:res.status,headers:{...headers,'Content-Type':'application/json'}});
  }catch{return respond([],503)}
 }
};
export class ResearchSearch {
 constructor(ctx,env){
  this.sql=ctx.storage.sql;
  this.ai=env.AI;
  this.sql.exec('CREATE TABLE IF NOT EXISTS usage (id INTEGER PRIMARY KEY, day TEXT, requests INTEGER)');
  this.cooldown=0;
 }
 async fetch(req){
  if(new URL(req.url).pathname==='/reading'){
   const rows=await req.json(),day=Math.floor((Date.now()+9*3600000)/86400000);
   if(this.readingDay!==day){
    this.sql.exec('CREATE TABLE IF NOT EXISTS reading(day TEXT,site TEXT,source TEXT,target TEXT,position INTEGER,event TEXT,total INTEGER,PRIMARY KEY(day,site,source,target,position,event)) WITHOUT ROWID');
    this.sql.exec("DELETE FROM reading WHERE day < date(?, 'unixepoch')",(day-89)*86400);
    this.readingDay=day;
   }
   for(const row of rows)this.sql.exec("INSERT INTO reading VALUES(date(?, 'unixepoch'),?,?,?,?,?,1) ON CONFLICT DO UPDATE SET total=total+1",day*86400,...row);
   return new Response(null,{status:204});
  }
  const q=await req.text();
  if(Date.now()<this.cooldown)return new Response('[]',{status:503});
  const day=new Date().toISOString().slice(0,10);
  const row=this.sql.exec('SELECT day,requests FROM usage WHERE id=1').toArray()[0];
  const used=row?.day===day?row.requests:0;
  if(used>=10_000)return new Response('[]',{status:429});
  this.sql.exec('INSERT OR REPLACE INTO usage VALUES(1,?,?)',day,used+1);
  try{
   const r=await this.ai.run('@cf/baai/bge-m3',{text:[q],truncate_inputs:true});
   const lexical=find(q,docs);
   const hits=rank(matrix,pack(r.data[0]),ids,lexical[0]?.id);
   if(hits.score<0.4&&!lexical.length)return Response.json([]);
   return Response.json(hits.ids.map(id=>{
    const item=lexical.find(x=>x.id===id);
    return {id,title:docs[id].t,best:item?.best||docs[id].s[0],labels:item?.labels||[]};
   }));
  }catch{
   this.cooldown=Date.now()+60000;
   return new Response('[]',{status:503});
  }
 }
}

