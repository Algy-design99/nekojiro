import fs from 'node:fs';
import vm from 'node:vm';
import * as adaptive from './adaptive.mjs';
import './reading.test.mjs';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {pack,rank} from './rank.mjs';
import {find} from '../../research/knowledge.js';
const read=p=>fs.readFileSync(p,'utf8');
const docs=JSON.parse(read('../../research/knowledge.json'));
const ids=Object.keys(docs);
const db=new DatabaseSync(':memory:');
const sql={exec(s,...args){const stmt=db.prepare(s);const rows=stmt.all(...args);return {toArray:()=>rows}}};
let count=0,clock=Date.now();
class Clock extends Date{constructor(){super(clock)}static now(){return clock}}
const ctx={matrixBytes:new Int8Array(ids.length*1024).fill(1),docs,pack,rank,find,Date:Clock,Response,Request,URL};
Object.assign(ctx,adaptive);
const code=read('app.mjs').replace(/^import .*$/gm,'').replace('export default','this.app=').replace('export class ResearchSearch','this.DO=class ResearchSearch');
vm.runInNewContext(code,ctx);
const obj=new ctx.DO({storage:{sql}},{AI:{run:async()=>{count++;return {data:[new Array(1024).fill(1)]}}}});
const send=()=>obj.fetch(new Request('https://internal/',{method:'POST',body:'白線'}));
await send();
db.exec('UPDATE usage SET requests=9999');
assert.equal((await send()).status,200);
assert.equal((await send()).status,429);
assert.equal(db.prepare('SELECT requests FROM usage WHERE id=1').get().requests,10000);
assert.equal(count,2);
clock+=86400000;
assert.equal((await send()).status,200);
assert.equal(db.prepare('SELECT requests FROM usage WHERE id=1').get().requests,1);
const good=obj.ai.run;
obj.ai.run=async()=>{throw Error()};
assert.equal((await send()).status,503);
obj.ai.run=good;
assert.equal((await send()).status,503);
clock+=61000;
assert.equal((await send()).status,200);
const src=read('../../research/knowledge.js');
for(const mode of ['ok','429','503','offline','timeout','invalid']){
 let downloads=0,onSubmit,tries=0;
 const el=()=>({style:{},dataset:{},children:[],append(x){this.children.push(x)},replaceChildren(){this.children=[]},addEventListener(k,f){if(k==='submit')onSubmit=f},after(){}});
 const input={value:'紙はどうやって作る？'},out=el(),form=el(),status=el();
 form.querySelector=()=>input; const box={...el(),querySelector:k=>({form,input,'[data-results]':out,'[role=status]':status})[k],querySelectorAll:()=>[]};
 const fetch=async(url,opts)=>{
  if(url.includes('knowledge-light.json')){downloads++;return Response.json(docs)}
  if(++tries===1){
   if(mode==='offline')throw Error();
   if(mode==='timeout')return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error())));
   if(mode==='invalid')return Response.json([{id:'../bad'}]);
   if(mode!=='ok')return new Response('[]',{status:+mode});
  }
  return Response.json([{title:'test',id:ids[0],labels:[],best:'ok'}]);
 };
 vm.runInNewContext(src,{window:el(),location:{hostname:'algy-design99.github.io'},document:{createElement:el,getElementById:()=>box},fetch,AbortController,clearTimeout,setTimeout:f=>setTimeout(f,20)});
 const submit=async()=>{onSubmit({preventDefault(){}});await new Promise(r=>setTimeout(r,60));assert(out.children.length>0,status.textContent)};
 await submit();assert.equal(downloads,mode==='ok'?0:1);
 await submit();assert.equal(tries,mode==='429'?1:2);
 console.log(mode,'passed');
}

import related from './related.cjs';
const graph=related.build(docs,ctx.matrixBytes);
related.verify(graph,docs);
ctx.suggestions=related.packet(graph,docs);
const before=count;
const getRows=id=>ctx.app.fetch(new Request('https://internal/related?id='+encodeURIComponent(id)),{});
for(const [key,rows] of Object.entries(ctx.suggestions)){
 const res=await getRows(key);
 assert.equal(res.headers.get('Access-Control-Allow-Origin'),'*');
 assert.deepEqual(await res.json(),rows);
}
assert.equal((await getRows('../test')).status,400);
assert.deepEqual(await (await getRows('00000000')).json(),[]);
assert.equal(count,before);
console.log('Related lookup passed',Object.keys(ctx.suggestions).length);
const db2=new DatabaseSync(':memory:');
const storage={sql:{exec(s,...args){const rows=db2.prepare(s).all(...args);return {toArray:()=>rows}}}};
const readStore=new ctx.DO({storage},{});
const api={SEARCH:{idFromName:name=>{assert.equal(name,'reading-v1');return name},get:()=>({fetch:(url,params)=>readStore.fetch(new Request(url,params))})}};
const sample=ids.find(k=>docs[k].ld&&ctx.suggestions[k]?.length===3);
const targets=ctx.suggestions[sample].map(([k],i)=>[k,i+1]);
async function track(site,event,items=targets,extra={},from=sample){
 const body=JSON.stringify({site,event,items,from});
 const headers={Origin:site==='livedoor'?'https://animer0n.blog.jp':'https://algy-design99.github.io','Content-Length':String(Buffer.byteLength(body)),...extra};
 return (await ctx.app.fetch(new Request('https://internal/reading',{method:'POST',headers,body}),api)).status;
}
for(const site of ['github','livedoor','menu']){
 const from=site==='livedoor'?docs[sample].ld:sample;
 assert.equal(await track(site,'view',targets,{},from),204);
 assert.equal(await track(site,'click',[targets[0]],{},from),204);
}
for(const event of ['arrival','read'])assert.equal(await track('github',event,[targets[0]]),204);
assert.equal(await track('github','next',[[targets[1][0],0]]),204);
assert.equal(await track('github','view',targets,{Origin:'https://animer0n.blog.jp'}),400);
assert.equal(await track('github','view',targets,{Origin:'https://example.org'}),404);
assert.equal(await track('github','view',[[sample,1]]),400);
assert.equal(await track('github','view',[[targets[1][0],9]]),400);
assert.equal(await track('github','view',targets,{DNT:'1'}),204);
assert.equal(await track('github','view',targets,{'Sec-GPC':'1'}),204);
const totals=()=>db2.prepare('SELECT sum(total) AS n FROM reading').get().n;
assert.equal(totals(),15);
clock+=90*86400000;
assert.equal(await track('github','view'),204);
assert.equal(totals(),3);
assert.equal(count,before);
console.log('Reading events, exclusions, retention and budget isolation passed');
const slate=ctx.suggestions[sample];
const day=Math.floor((clock+9*3600000)/86400000);
const originRows=async(site,env=api)=>{
 const id=site==='livedoor'?docs[sample].ld:sample;
 const res=await ctx.app.fetch(new Request('https://internal/related?id='+id+'&site='+site),env);
 return [await res.json(),res.headers.get('X-Reading-Arm')];
};
const base=slate.map(x=>x[0]);
const simulate=(days,n,read,click=8)=>Array.from({length:days},(_,i)=>slate.flatMap(([target],j)=>
 Object.entries({view:n,click,arrival:click,read:j===1?read:0}).map(([event,total])=>({day:i,target,position:j+1,event,total}))))
 .flat();
for(const h of [[],simulate(1,5000,3000,4000),simulate(6,20,8),simulate(9,10,7),simulate(9,20,0),simulate(9,20,10,2),simulate(10,20,0,18)]){
 assert.deepEqual(adaptive.decide(slate,h).order,base);
}
assert.equal(adaptive.decide(slate,simulate(10,10,6)).swap,1);
assert.equal(adaptive.decide(slate,simulate(10,20,6).map(r=>({...r,target:r.target===base[1]?base[2]:r.target===base[2]?base[1]:r.target}))).swap,2);
assert.deepEqual((await originRows('github'))[0],slate);
assert.deepEqual((await originRows('github',{SEARCH:{}}))[0],slate);
const seed=site=>{
 for(const r of simulate(10,16,6)){
 db2.prepare("INSERT INTO reading VALUES(date(?, 'unixepoch'),?,?,?,?,?,?)").run((day-r.day-1)*86400,site,sample,r.target,r.position,r.event,r.total);
 }
};
ctx.Math=Object.create(Math);
ctx.Math.random=()=>.8;
seed('github');
readStore.readingDay=null;
const promoted=[slate[1],slate[0],slate[2]];
assert.deepEqual(await originRows('github'),[promoted,'adjusted']);
assert.deepEqual(await originRows('livedoor'),[slate,null]);
seed('livedoor');
readStore.readingDay=null;
assert.deepEqual(await originRows('livedoor'),[promoted,'adjusted']);
ctx.Math.random=()=>.1;
assert.deepEqual(await originRows('github'),[slate,'control']);
assert.deepEqual(await originRows('livedoor'),[slate,'control']);
assert.deepEqual(await originRows('menu'),[promoted,'menu']);
assert.equal((await ctx.app.fetch(new Request('https://internal/reading-report'),api)).status,403);
const stats=await (await readStore.fetch(new Request('https://internal/report'))).json();
assert.equal(stats.articles.filter(a=>a.swap===1).length,2);
clock+=29*86400000;
assert.deepEqual(await originRows('github'),[slate,null]);
assert.equal(count,before);
console.log('Adaptive rankings, holdout, menu, expiry and report passed');
// Two future articles, with no manually registered IDs. A headline alone
// must not generate a path, and republishing must remove stale matches.
const fresh={
 'managed-ld-99001001.html':{t:'東洋製罐の耐熱容器',v:{}},
 'managed-ld-99001002.html':{t:'東洋製罐の新しい缶',v:{}}
};
const [a,b]=Object.keys(fresh);
const corpus={[a]:['飲料の加熱殺菌と密封を調べた。'],[b]:['新しい缶の形を調べた。']};
related.classify(fresh,corpus);
assert.deepEqual(related.build(fresh),{});
corpus[b].push('密封後の加熱殺菌にも耐えられる。');
related.classify(fresh,corpus);
for(const matrix of [undefined, new Int8Array(2048).fill(1)]){
 const links=related.packet(related.build(fresh,matrix),fresh);
 assert.equal(links[a][0][0],b);
 assert.equal(links['99001002'][0][3],'99001001');
}
corpus[b].pop();
related.classify(fresh,corpus);
assert.deepEqual(related.build(fresh),{});
console.log('New, changed and withdrawn article evidence passed');
