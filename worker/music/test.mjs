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
const t=await ask(second,'test123');assert(t.stored&&t.items.length===1&&t.external==='cached'); // 完全一致は外部照合を省略して即答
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


// Retry-After and restart recovery, without putting raw search terms on disk.
const {retryAt}=await import('./dist/supply.mjs');
assert.equal(retryAt('300',0,0),300000);
assert.equal(retryAt(new Date(500000).toUTCString(),0,0),500000);
assert.equal(retryAt(null,2,0),360000);
const savedFetch=globalThis.fetch;
try{
 const oldTime=Date.now();
 let alarmTime=0, calls=0;
 ctx.storage.setAlarm=async t=>{alarmTime=t};
 globalThis.fetch=async()=>{calls++;return new Response(null,{status:429,headers:{'Retry-After':'300'}})};
 const retry=new MusicLibrary(ctx,env);
 const task={...hit,href:'https://open.spotify.com/track/'+'z'.repeat(22),trackTitle:'verified test 2'};
 await assert.rejects(retry.recover([task]),/provider-429-audio-features/);
 assert(alarmTime>=oldTime+300000);
 const restarted=new MusicLibrary(ctx,env);
 await restarted.alarm();assert.equal(calls,1);
 restarted.set('blocked',0);
 restarted.remote=async()=>[{...audio,href:task.href}];
 await restarted.alarm();assert(restarted.rows.get('z'.repeat(22)));
 assert.equal(restarted.get('audioQueue'),'[]');
 const {default:reserve}=await import('./dist/reserve.mjs');
 const {norm}=await import('./dist/match.mjs');
 const sample=reserve.find(t=>!restarted.rows.known(norm(t.title)+'/'+norm(t.artist))&&!restarted.rows.get(t.sp));
 if(sample){
 restarted.used=0;restarted.today=Math.floor(Date.now()/86400000);
 restarted.blocked=Date.now()+60000;
 const a=await ask(restarted,sample.title);
 assert.equal(a.external,'reserve');assert(a.added>0);
 const b=await ask(restarted,sample.title);
 assert.equal(b.total,a.total);assert.equal(b.added,0);
 }
}finally{globalThis.fetch=savedFetch}
console.log('PASS: cooldown, retry after restart, reserve and deduplication');
const {defer,diversify}=await import('./dist/discovery.mjs');
const {authentic}=await import('./dist/identity.mjs');
assert(!authentic({name:'Ado',href:'https://open.spotify.com/artist/1M4405pUqYMhrrF7FexQYq'}));
const jobs=new MusicLibrary(ctx,env);
jobs.set('blocked',0);
jobs.set('used',1);
const special='unknown fixture title';
const hit2={...hit,trackTitle:special,href:'https://open.spotify.com/track/'+'m'.repeat(22)};
jobs.remote=async path=>path.startsWith('audio')?[{...audio,href:hit2.href}]:[hit2];
assert(await defer(jobs,special));
assert(!JSON.stringify(db.prepare('select * from state').all()).includes(special));
await jobs.alarm();
assert(jobs.rows.get('m'.repeat(22)));
assert(await defer(jobs,'ILLIT'));
assert(!jobs.get('artistJobs').includes('ILLIT'));
const renewed=new MusicLibrary(ctx,env);
const group={name:'ILLIT',id:hit.id,href:'https://open.spotify.com/artist/36cgvBn0aadzOijnjjwqMN'};
const song={...hit,artists:[group],href:'https://open.spotify.com/track/'+'p'.repeat(22)};
renewed.remote=async p=>p.startsWith('artist?')?[group]:p.startsWith('audio')?[{...audio,href:song.href}]:[song];
await renewed.alarm();
assert(renewed.rows.get('p'.repeat(22)));
const candidates=base.slice(0,12),firstList=diversify(candidates).slice(0,5);
const secondList=diversify(candidates,null,new Set(firstList.map(t=>t.sp))).slice(0,5);
assert.equal(firstList[0],secondList[0]);
assert(secondList.some(t=>!firstList.includes(t)));
console.log('PASS: missing query retry, no raw DB text, artist ID restart and variety');
const peek=await run(renewed,"search",{q:"Ado",measure:false,preview:true});assert(peek.external==="preview"&&!peek.ticket&&!peek.added&&!peek.deferred);

const {artistTerm}=await import('./dist/match.mjs');
for(const term of ['ミスチル','みすちる','ﾐｽﾁﾙ','ミスター・チルドレン']){
 assert.equal(artistTerm(term),'Mr.Children');
 const found=cold.rows.find(term,null,[]);
 if(base.some(t=>t.artist==='Mr.Children')){
 assert(found.items.length&&found.items.every(t=>t.artist==='Mr.Children'));
 }
}
assert.equal(artistTerm('ミセス'),'Mrs. GREEN APPLE');
assert.equal(artistTerm('サザン'),'サザンオールスターズ');
assert.equal(artistTerm('Equal Love'),'=LOVE');
assert.equal(artistTerm('ばンプの曲'),'BUMP OF CHICKEN');
assert.equal(artistTerm('アド'),'Ado');
assert.equal(search(base,'チル').type,'mood');
const sampleIds=await (await cold.fetch(new Request('https://music.local/seeds'))).json();
assert.equal(sampleIds.length,8);
assert(sampleIds.every(sp=>cold.rows.getIndexed(sp)));
console.log('PASS: artist aliases, chill intent, daily seed rotation');
const {patrol}=await import('./dist/quality.mjs');
cold.reads=cold.writes=0;
const scan=patrol(cold,30000);
assert.equal(scan.start,1);assert.equal(scan.mismatch,0);
assert.deepEqual(patrol(cold,30000),scan);
if(cold.rows.size>512){
 const next=patrol(cold,30001);
 assert.equal(next.start,513);assert.equal(next.mismatch,0);
 const endDay=30000+Math.ceil(cold.rows.size/512);
 for(let d=30002;d<endDay;d++)assert.equal(patrol(cold,d).start,(d-30000)*512+1);
 cold.db('UPDATE audio SET features=zeroblob(length(features)) WHERE page=0');
 const loop=patrol(cold,endDay);
 assert.equal(loop.start,1);assert.equal(loop.mismatch,512);
}
console.log('PASS: rolling audio audit',cold.rows.size,scan.checked);
