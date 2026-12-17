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




// Old schema, page boundaries, restart, duplicates and daily safety limits.
const {search}=await import('./dist/match.mjs');
const {default:base}=await import('./dist/base.mjs');
const legacy=new DatabaseSync(':memory:');
const context={storage:{sql:{exec(sql,...args){return {toArray:()=>legacy.prepare(sql).all(...args)}}}}};
legacy.exec('CREATE TABLE tracks(sp TEXT PRIMARY KEY, data TEXT NOT NULL) WITHOUT ROWID');
const saved={...base[0],id:'sp-'+hit.href.split('/').pop(),sp:hit.href.split('/').pop(),title:'過去の保存曲'};
legacy.prepare('INSERT INTO tracks VALUES(?,?)').run(saved.sp,JSON.stringify(saved));
const migrated=new MusicLibrary(context,env);
assert.equal(migrated.rows.find(saved.title,null,[]).items[0].sp,saved.sp);
assert.equal(migrated.rows.size,base.length+1);
assert.equal(migrated.rows.add({...saved,sp:'0'.repeat(22)}),false);
const catalog=[...base,saved];
for(let i=0;i<3100;i++){
 const sp=String(i).padStart(22,'0');
 const t={sp,id:'sp-'+sp,artist:'artist'+i,title:'sample'+i,f:[i%100,i*7%100,i*13%100,i*3%100,i*29%100],bpm:50+i%140};
 assert(migrated.rows.add(t));catalog.push(t);
}
const cold=new MusicLibrary(context,env);
assert.equal(cold.rows.size,catalog.length);
const top=r=>r.items.slice(0,5).map(t=>t.sp);
for(const q of ['夜のドライブ','静かな曲','BPM130','速い切ない曲','仕事に集中','明るい朝','踊れる','ゆっくり','sample3099','artist3099',...base.map(t=>t.title)]){
 assert.deepEqual(top(cold.rows.find(q,null,[])),top(search(catalog,q)),q);
}
for(const seed of [catalog[0],catalog[511],catalog[512],catalog.at(-1)]){
 assert.deepEqual(top(cold.rows.find('',seed,[])),top(search(catalog,'',seed)));
}
cold.writes=50000;
assert.equal((await ask(cold,'sample3099')).external,'budget');
assert.equal((await ask(cold,'sample3099')).items[0].title,'sample3099');
cold.reads=2000000;
assert.equal((await cold.fetch(new Request('https://music.local/search'))).status,503);
cold.budgetDay--;
cold.used=1000;cold.today=Math.floor(Date.now()/86400000);
assert.equal((await ask(cold,'sample3099')).items.length,1);
console.log('PASS: legacy migration, restart, top 5 parity, safety limits and next day reset');

