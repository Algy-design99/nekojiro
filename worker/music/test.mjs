import './build.mjs';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';
const {decide}=await import('./dist/adaptive.mjs');
const {MusicLibrary,default:worker}=await import('./dist/app.mjs');
const db=new DatabaseSync(':memory:');
const ctx={storage:{sql:{exec(sql,...args){return {toArray:()=>db.prepare(sql).all(...args)}}}}};
const v=Array(1024).fill(.03);
const env={AI:{run:async(model,{text})=>({data:text.map(()=>v)})}};
const app=new MusicLibrary(ctx,env);
const hit={id:'12345678-1234-1234-1234-123456789012',trackTitle:'test123',artists:[{name:'sample'}],href:'https://open.spotify.com/track/1234567890123456789012'};
const audio={...hit,energy:.8,valence:.3,tempo:128,acousticness:.1,danceability:.7,instrumentalness:0};
app.apple=async()=>0;app.remote=async p=>p.startsWith('audio')?[audio]:[hit];
const run=async(a,p,b)=>{a.next=0;return (await a.fetch(new Request('https://music.local/'+p,{method:'POST',body:JSON.stringify(b)}))).json()};
const ask=(a,q,measure=false)=>run(a,'search',{q,measure});
const first=await ask(app,'test123');assert.equal(first.added,1);assert.equal(first.items[0].bpm,128);
assert.equal((await ask(app,'test123')).added,0);
const second=new MusicLibrary(ctx,env);second.apple=async()=>0;second.remote=async()=>{throw Error('offline')};
const t=await ask(second,'test123');assert(t.stored&&t.items.length===1&&t.external.startsWith('unavailable'));
const mood=await ask(second,'夜のドライブ');assert(mood.semantic&&!mood.ticket);
const {ticket,items}=await ask(second,'踊れる',true);assert(ticket);
const event=e=>run(second,'event',{ticket,event:e}).then(x=>x.recorded);
assert(!await event(items[0].sp));assert(await event('view'));assert(!await event('view'));assert(await event(items[0].sp));assert(!await event(items[0].sp));
second.used=1000;assert.equal((await ask(second,'夜のドライブ')).external,'daily');
assert.equal((await worker.fetch(new Request('https://music.local/search'),{})).status,403);
const history=[];
for(let day=0;day<7;day++)for(const target of ['a','b'])for(const event of ['view','click','arrival','read'])history.push({day,target,event,position:target==='a'?1:2,total:event==='view'?20:target==='a'?1:15});
assert.equal(decide([['a'],['b']],history.slice(0,48)).swap,-1);
assert.equal(decide([['a'],['b']],history).swap,1);
console.log('PASS: enrichment, caching, reload, outage, ranking, suppression, daily limit');



