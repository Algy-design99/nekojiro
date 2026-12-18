import assert from 'node:assert/strict';
import worker,{BoardRoom,StudioNews} from './index.mjs';
import {grow} from './topics.mjs';
const db=new Map(),storage={
 get:k=>Array.isArray(k)?new Map(k.map(x=>[x,db.get(x)])):db.get(k),put:(k,v)=>typeof k==='string'?db.set(k,v):Object.entries(k).forEach(([a,b])=>db.set(a,b)),
 list:({prefix})=>new Map([...db].filter(([k])=>k.startsWith(prefix))),transaction:f=>f(storage)
};
const ctx={storage,blockConcurrencyWhile:f=>f()};
const bind=instance=>({idFromName:s=>s,get:()=>({fetch:r=>instance.fetch(new Request(r))})});
const env={BOARD:bind(new BoardRoom(ctx)),STUDIO_NEWS:bind(new StudioNews(ctx))};
const t=1797518882473,h=3600000;
const item={source:'GAME Watch',url:'https://game.watch.impress.co.jp/news/123.html',title:'「サンプルゲーム」の体験版',published_at:new Date(t).toISOString()};
const response=Array.from({length:29},(_,i)=>[i+2,'A'+i%8,(i>2?'>>2 ':'')+'感想'+i].join('|')).join('\n');
const ai={run:async()=>({response})};
const ok=async()=>new Response('<title>サンプルゲームの体験版</title><article><p>'+ 'サンプルゲームの体験版の内容を製品版に引き継げます。'.repeat(6)+'</p></article>',{headers:{'Content-Type':'text/html'}});
await grow(storage,[item],t,async()=>new Response('',{status:403}));
await grow(storage,[item],t+h,async()=>new Response('<title>別のゲーム</title>',{headers:{'Content-Type':'text/html'}}));
assert.equal(db.get('topics-state').recent.length,0);
const id=t+2*h;
await grow(storage,[{...item,url:'https://example.org'},{...item,title:'「サンプルゲーム」体験版で事故'},item],id,ok,ai);
await grow(storage,[item],id+1,ok,ai);
await grow(storage,[item],id+12*h,ok,ai);
assert.equal(db.get('topics-state').recent.length,1);
assert.equal(db.get('topic:'+id).url,item.url);
const fc='https://jig0u.fc2.net',gh='https://algy-design99.github.io';
const api=(path,Origin=fc,method='GET')=>worker.fetch(new Request('https://unit.test/api/'+path,{method,headers:{Origin,'Content-Type':'application/json'},body:method==='POST'?'{"body":"test"}':undefined}),env);
const path='topics/'+id+'/comments';
assert.equal((await api(path,'https://example.org','POST')).status,403);
assert.equal((await api(path.replace(String(id),String(t)),fc,'POST')).status,404);
assert.equal((await api(path,fc,'OPTIONS')).headers.get('access-control-allow-origin'),fc);
assert.equal((await api(path,fc,'POST')).status,201);
assert.equal((await api(path,gh,'POST')).status,429);
const c=(await(await api(path,gh)).json()).comments;
assert.equal(c[0].readerIndex,1);assert.equal(c[0].readerId.length,8);
assert.equal((await(await api('topics',gh)).json())[0].count,31);
assert.equal(c[0].body,'test');assert(!('ipHash' in c[0]));
assert.equal((await(await api('threads/'+id,gh)).json()).comments.length,0);
console.log('PASS: sources, filters, dedup, intervals, origins, shared comments, throttling, isolation');

const {decode,edition}=await import('./residents.mjs');
assert.equal(edition({id:'1797520082545',subject:'Fate/EXTRA Record'},true).count,40);
assert.equal(db.get('topics-state').recent[0].count,30);
assert.equal(db.get('topics-state').recent[0].residents,undefined);
assert.throws(()=>decode(response.replace('>>2','>>55'),''),/anchor/);
assert.equal((await(await api('topics/'+id)).json()).residents.length,29);
db.clear();
for(let i=0;i<5;i++)await grow(storage,[item],t+2*h+i*h,ok,{run:async()=>({response:'wrong'})});
assert.equal(db.get('editor-budget').used,5);
assert.equal(db.get('topics-state').recent.length,0);

const {checkSource}=await import('./topics.mjs');
const sample={source:'4Gamer',kind:'体験版',subject:'サンプルゲーム'};
const mock=html=>async()=>new Response('<title>サンプルゲーム体験版</title>'+html,{headers:{'Content-Type':'text/html'}});
const promo='サンプルゲームの最新体験版についての別記事の広告です。'.repeat(5);
assert.equal(await checkSource(sample,mock(promo)),false);
const snippet=await checkSource(sample,mock(promo+'↓本文↓'+'サンプルゲームの体験版は本日配信が開始されたようです。'.repeat(6)+'↑本文↑'+promo));
assert(snippet&&!snippet.includes('広告'));
console.log('PASS: article scope, resident count, broken anchors, generation budget');

db.clear();
const start=Date.UTC(2026,11,18);
db.set('topics-state',{next:start+11*h,recent:[{created:start-h,subject:'旧作',url:'old'}]});
const measured={run:async()=>({response,usage:{prompt_tokens:1100,completion_tokens:760}})};
for(let i=0;i<24;i++){
 const entry={...item,url:item.url+'?n='+i,title:'「ゲーム作品'+i+'」体験版',published_at:new Date(start+i*h).toISOString()};
 entry.url=item.url+'/'+i;
 const get=mock('<article><p>'+('ゲーム作品'+i+'の体験版では第一章まで遊ぶことができます。').repeat(6)+'</p></article>');
 const page=async()=>new Response((await (await get()).text()).replace('サンプルゲーム','ゲーム作品'+i),{headers:{'Content-Type':'text/html'}});
 await grow(storage,[entry],start+i*h,page,measured);
 assert.equal(db.get('editor-budget').published,i+1);
 await grow(storage,[entry],start+i*h+h/2,page,measured);
 assert.equal(db.get('editor-budget').used,i+1);
}
assert.equal(db.get('editor-budget').spent,24*185);
db.set('editor-budget',{day:Math.floor(start/86400000)+1,used:21,spent:6900});
await grow(storage,[{...item,published_at:new Date(start+25*h).toISOString()}],start+25*h,ok,measured);
assert(db.get('topics-state').checks.includes('daily-stop'));
console.log('PASS 24 hourly runs, old schedule migration, metering, budget cutoff');

assert.equal(decode('番号|話者|発言\n'+response.replaceAll('|',' : '),'').length,29);
assert.throws(()=>decode(response.replace('5|A3','7|A3'),''),/sequence/);

const art=edition({id:'1797534778575',url:'https://game.watch.impress.co.jp/docs/news/2164358.html'}).residents;
assert.equal(art.length,21);
for(const [i,[,body]] of art.entries())for(const m of body.matchAll(/>>(\d+)/g))assert(+m[1]<i+2);
assert.throws(()=>decode(response.replaceAll('感想','そうだよ、感想'),''),/dialogue/);
assert.throws(()=>decode(response.replace('感想2','ファンなら是非'),''),/dialogue/);
const {plan,rank,traffic}=await import('./cadence.mjs');
const now=start+8*h;
const view=(s,k,n,a='',hot=0)=>({s,k,n,a,hot});
const history=Array.from({length:12},(_,i)=>({created:now-(i+1)*h,id:String(i),kind:'game'}));
const run=(rows=[],list=[],extra={},pool=[])=>plan(now,list,pool,{day:Math.floor(now/86400000),...extra},{since:now-24*h,at:now,rows});
const test=(name,d,m)=>{assert.equal(d.minutes,m,name);console.log('PASS',name,m,'min',d.reasons.join(','))};
test('quiet',run(),20);
test('combined views',run([view('gh','home',5),view('fc','open',6)]),30);
test('steady across sites',run([view('gh','open',31),view('fc','newsOpen',30,'9')]),60);
test('active replies',run([view('fc','posted',2,'1',2),view('gh','reply',2,'9',2)]),120);
test('too new',run([],history.map(t=>({...t,created:now-10000}))),20);
test('75% unread',run([view('fc','newsOpen',1,'1'),view('gh','newsOpen',1,'1'),view('gh','reply',1,'2')],history.slice(0,8)),60);
test('unread backlog',run([],history),120);
test('stale news only',run([],[],{},[{published_at:new Date(now-13*h)}]),60);
test('rejected output',run([],[],{used:8,published:2,spent:830}),120);
test('budget pressure',run([],[],{used:40,published:33,spent:6410}),120);
assert(run([],[],{spent:7000}).stopped);
test('no metrics',plan(now,[],[],{},null),60);
assert.equal(await traffic({get(){throw Error()}}),null);
const popular=run([view('fc','newsEngaged',3,'0')],history);
const options=['device','game'].map(kind=>({kind,source:'a',published_at:new Date(now)}));
assert.equal(rank(options,[],popular,now)[0].kind,'game');
assert.equal(rank(options,history,popular,now)[0].kind,'device');
for(const [mode,cost,fail] of [['quiet',101,0],['busy',120,0],['mixed',180,3],['overload',290,2]]){
 db.clear();
 const localAI={run:async()=>({response:fail&&db.get('editor-budget').used%fail===0?'bad':response,usage:{prompt_tokens:800,completion_tokens:Math.floor((cost-21.34)/.204805)}})};
 for(let i=0;i<288;i++){
  const tm=start+i*300000,title='ゲーム作品'+i;
  const entry={...item,url:item.url+'/'+i,title:'「'+title+'」体験版',published_at:new Date(tm).toISOString()};
  const page=async()=>new Response('<title>'+title+'体験版</title><article><p>'+(title+'の体験版では第一章まで遊ぶことができます。').repeat(6)+'</p></article>',{headers:{'Content-Type':'text/html'}});
  const rows=mode==='busy'?[view('fc','reply',4,'1',4)]:mode==='quiet'?[]:(db.get('topics-state')?.recent||[]).map(t=>view('gh','newsOpen',1,t.id));
  await grow(storage,[entry],tm,page,localAI,{since:start,at:tm,rows});
 }
 const b=db.get('editor-budget');
 assert(b.spent<=7000&&b.published<=72&&b.used<=80);
 console.log('24h',mode,JSON.stringify({attempts:b.used,published:b.published,neurons:b.spent}));
}

const {sizeFor}=await import('./topics.mjs');
const trending=run([view('gh','newsEngaged',2,'0'),view('fc','newsEngaged',2,'0')],history);
const choose=(d,b)=>sizeFor({kind:'game',headline:'ニュース'},'本文',d,b,start+23*h);
assert.equal(choose(trending,{}).target,100);
assert.equal(choose(run(),{}).target,50);
assert.equal(choose(trending,{spent:6900}),null);
assert(choose(trending,{spent:5000}).target<100);
assert(choose(run(),{used:12,published:3}).target<50);
const long=Array.from({length:99},(_,i)=>[i+2,'A'+i%22,(i>2?'>>'+(i+1)+' ':'')+i+'番の感想'].join('|')).join('\n');
assert.equal(decode(long,'',choose(trending,{})).length,99);
assert.throws(()=>decode(response,'',choose(trending,{})),/length/);
assert.throws(()=>decode(long.replace('>>98 ','>>100 '),'',choose(trending,{})),/anchor/);
console.log('PASS hot across editions, 30-50 and 50-100, depletion, rejection and late anchors');

db.clear();
const probe=new StudioNews(ctx,{AI:ai});
const originalState={recent:[{...sample,source:item.source,url:item.url,headline:item.title}]};
db.set('topics-state',originalState);
const today=Math.floor(Date.now()/86400000);
db.set('editor-budget',{day:today,spent:6850,used:12,published:6});
await probe.testEdition(ok);
assert(!db.has('residents-check-52-v6'));
db.get('editor-budget').spent=1000;
let batch=0;probe.ai={run:async()=>({response:long.replaceAll('番の感想','番の感想'+(++batch)),usage:{prompt_tokens:1300,completion_tokens:650}})};
await probe.testEdition(ok);
const afterProbe=db.get('editor-budget');
assert.equal(afterProbe.spent,1000+afterProbe.probeCost);
assert.equal(afterProbe.published,6);
assert.match(db.get('residents-check-52-v6'),/^validated-52-/);
await probe.testEdition(ok);
assert.equal(db.get('editor-budget').spent,afterProbe.spent);
assert.deepEqual(db.get('topics-state'),originalState);
console.log('PASS one-time nonpublishing trending-tier test charges shared budget once');

const {screened}=await import('./residents.mjs');
const tier={min:50,target:100};
assert.equal(screened(long.replace('>>98 ','>>100 '),'',tier).length,97);
assert.throws(()=>screened(long.replace('>>30 ','>>88 '),'',tier),/anchor/);
assert.throws(()=>screened(long.replace('>>20 ','https://example.com '),'',tier),/content/);
assert.equal(screened(long.replace('>>87 ','https://example.com '),'',tier).length,86);
console.log('PASS retained prefixes pass full checks; no broken links or below-minimum outputs');

const draftRows=long.split('\n');
draftRows[21]='23|A3|>>2 0番の感想';
draftRows[23]='25|A5|>>20 個人的な意見';
const compact=screened(draftRows.join('\n'),'',tier);
assert.equal(compact.length,97);
assert.equal(compact[21][1],'>>20 個人的な意見');
assert.equal(compact[22][1],'>>23 24番の感想');
console.log('PASS duplicate branch removed and subsequent reply anchors remapped');

assert.equal(batch,2);
const {compose,reserve}=await import('./residents.mjs');
let billed=0;
batch=0;
const hotRows=await compose(probe.ai,'題名','本文',cost=>billed=cost,{target:100,min:50,hot:true});
assert.equal(hotRows.length,99);
assert.equal(batch,3); // target reached, skip the reserved fourth call
assert(billed<=reserve('題名','本文',100,true));
assert(hotRows[45][1].startsWith('>>46 '));
console.log('PASS early exit after three batches, exact 100 combined, cost, anchor offsets');

batch=0;
const shorter={run:async()=>({response:long.split('\n').slice(0,25).join('\n').replaceAll('番の感想','群'+(++batch)+'番の感想')})};
assert.equal((await compose(shorter,'題名','本文',()=>{},{target:100,min:50,hot:true})).length,99);
assert.equal(batch,4);
