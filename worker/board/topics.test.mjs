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
const response=Array.from({length:18},(_,i)=>[i+2,'A'+i%8,(i>2?'>>2 ':'')+'感想'+i].join('|')).join('\n');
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
assert.equal((await(await api('topics',gh)).json())[0].count,20);
assert.equal(c[0].body,'test');assert(!('ipHash' in c[0]));
assert.equal((await(await api('threads/'+id,gh)).json()).comments.length,0);
console.log('PASS: sources, filters, dedup, intervals, origins, shared comments, throttling, isolation');

const {decode,edition}=await import('./residents.mjs');
assert.equal(edition({id:'1797520082545',subject:'Fate/EXTRA Record'},true).count,40);
assert.equal(db.get('topics-state').recent[0].count,19);
assert.equal(db.get('topics-state').recent[0].residents,undefined);
assert.throws(()=>decode(response.replace('>>2','>>55'),''),/anchor/);
assert.equal((await(await api('topics/'+id)).json()).residents.length,18);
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
await grow(storage,[{...item,published_at:new Date(start+24*h).toISOString()}],start+24*h,ok,measured);
assert(db.get('topics-state').checks.includes('daily-stop'));
console.log('PASS 24 hourly runs, old schedule migration, metering, budget cutoff');

assert.equal(decode('番号|話者|発言\n'+response.replaceAll('|',' : '),'').length,18);
assert.throws(()=>decode(response.replace('5|A3','7|A3'),''),/sequence/);

const art=edition({id:'1797534778575',url:'https://game.watch.impress.co.jp/docs/news/2164358.html'}).residents;
assert.equal(art.length,21);
for(const [i,[,body]] of art.entries())for(const m of body.matchAll(/>>(\d+)/g))assert(+m[1]<i+2);
assert.throws(()=>decode(response.replaceAll('感想','そうだよ、感想'),''),/dialogue/);
assert.throws(()=>decode(response.replace('感想2','ファンなら是非'),''),/dialogue/);
