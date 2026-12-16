import suggestions from './suggestions.mjs';
import matrixBytes from './matrix.bin';
import docs from './docs.mjs';
import {find} from './lexical.mjs';
import {rank,pack} from './rank.mjs';
const ids=Object.keys(docs),matrix=new Int8Array(matrixBytes);
const origins=['https://algy-design99.github.io','https://animer0n.blog.jp'];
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

