import assert from 'node:assert/strict';
import worker,{BoardRoom,StudioNews} from './index.mjs';
import {grow} from './topics.mjs';
const db=new Map(),storage={
 get:k=>Array.isArray(k)?new Map(k.map(x=>[x,db.get(x)])):db.get(k),put:(k,v)=>typeof k==='string'?db.set(k,v):Object.entries(k).forEach(([a,b])=>db.set(a,b)),
 list:({prefix})=>new Map([...db].filter(([k])=>k.startsWith(prefix))),transaction:f=>f(storage)
};
const ctx={storage,blockConcurrencyWhile:f=>f()};
const bind=instance=>({idFromName:s=>s,get:()=>({fetch:r=>instance.fetch(new Request(r))})});
const env={BOARD:bind(new BoardRoom(ctx,{TURNSTILE_SECRET:"test-only"})),STUDIO_NEWS:bind(new StudioNews(ctx))};
const t=1797518882473,h=3600000;
const item={source:'GAME Watch',url:'https://game.watch.impress.co.jp/news/123.html',title:'「サンプルゲーム」の体験版',published_at:new Date(t).toISOString()};
const response=Array.from({length:99},(_,i)=>[i+2,'A'+i%22,(i>2?'>>2 ':'')+i+'番の感想'+['だ','ね','か','よ','な'][i%5]].join('|')).join('\n');
let aiBatch=0;const ai={run:async()=>({response:response.replaceAll('番の感想','番の感想'+(++aiBatch))})};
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
const api=(path,Origin=fc,method='GET',token)=>worker.fetch(new Request('https://unit.test/api/'+path,{method,headers:{Origin,'Content-Type':'application/json'},body:method==='POST'?JSON.stringify({body:'test','cf-turnstile-response':token}):undefined}),env);
const path='topics/'+id+'/comments';
assert.equal((await api(path,'https://example.org','POST')).status,403);
assert.equal((await api(path.replace(String(id),String(t)),fc,'POST')).status,404);
assert.equal((await api(path,fc,'OPTIONS')).headers.get('access-control-allow-origin'),fc);
const realFetch=globalThis.fetch;
try{
 for(const origin of [fc,gh]){
  assert.equal((await api(path,origin,'POST')).status,403);
  globalThis.fetch=async()=>Response.json({success:false});
  assert.equal((await api(path,origin,'POST','invalid')).status,403);
 }
 globalThis.fetch=async()=>Response.json({success:true,hostname:'example.org'});
 assert.equal((await api(path,fc,'POST','wrong-host')).status,403);
 globalThis.fetch=async()=>Response.json({success:true,hostname:'jig0u.fc2.net'});
 assert.equal((await api(path,fc,'POST','valid')).status,201);
}finally{globalThis.fetch=realFetch}
assert.equal((await api(path,gh,'POST')).status,403); // Turnstile required on GitHub origin
const c=(await(await api(path,gh)).json()).comments;
assert.equal(c[0].readerIndex,1);assert.equal(c[0].readerId.length,8);
assert.equal((await(await api('topics',gh)).json())[0].count,101);
assert.equal(c[0].body,'test');assert(!('ipHash' in c[0]));
assert.equal((await(await api('threads/'+id,gh)).json()).comments.length,0);
console.log('PASS: sources, filters, dedup, intervals, origins, shared comments, throttling, isolation');

const {decode,edition}=await import('./residents.mjs');
assert.equal(edition({id:'1797520082545',subject:'Fate/EXTRA Record'},true).count,40);
assert.equal(db.get('topics-state').recent[0].count,100);
assert.equal(db.get('topics-state').recent[0].residents,undefined);
assert.throws(()=>decode(response.split('\n').slice(0,29).join('\n').replace('>>2','>>55'),''),/anchor/);
assert.equal((await(await api('topics/'+id)).json()).residents.length,99);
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
const measured={run:async(model,{messages})=>{
 const user=JSON.parse(messages[1].content);
 if(!user.writeFrom)return {response,usage:{prompt_tokens:1100,completion_tokens:760}};
 const lines=Array.from({length:user.writeTo-user.writeFrom+1},(_,i)=>[user.writeFrom+i,'B'+i%8,'>>2 '+(user.writeFrom+i)+'番の続き'+['だ','ね','か','よ','な'][(user.writeFrom+i)%5]].join('|')).join('\n');
 return {response:lines,usage:{prompt_tokens:700,completion_tokens:260}};
}};
for(let i=0;i<24;i++){
 const entry={...item,url:item.url+'?n='+i,title:'「ゲーム作品'+i+'」体験版',published_at:new Date(start+i*h).toISOString()};
 entry.url=item.url+'/'+i;
 const get=mock('<article><p>'+('ゲーム作品'+i+'の体験版では第一章まで遊ぶことができます。').repeat(6)+'</p></article>');
 const page=async()=>new Response((await (await get()).text()).replace('サンプルゲーム','ゲーム作品'+i),{headers:{'Content-Type':'text/html'}});
 await grow(storage,[entry],start+i*h,page,measured);
 await grow(storage,[entry],start+i*h+h/2,page,measured);
}
assert(db.get('editor-budget').spent<=7000);assert(db.get('editor-budget').published>=6,JSON.stringify(db.get('editor-budget')));
db.set('editor-budget',{day:Math.floor(start/86400000)+1,used:21,spent:6900});
await grow(storage,[{...item,published_at:new Date(start+25*h).toISOString()}],start+25*h,ok,measured);
assert(db.get('topics-state').checks.includes('daily-stop'));
console.log('PASS 24 hourly runs, old schedule migration, metering, budget cutoff');

assert.equal(decode('番号|話者|発言\n'+response.split('\n').slice(0,29).join('\n').replaceAll('|',' : '),'').length,29);
assert.throws(()=>decode(response.split('\n').slice(0,29).join('\n').replace('5|A3','7|A3'),''),/sequence/);

const art=edition({id:'1797534778575',url:'https://game.watch.impress.co.jp/docs/news/2164358.html'}).residents;
assert.equal(art.length,21);
for(const [i,[,body]] of art.entries())for(const m of body.matchAll(/>>(\d+)/g))assert(+m[1]<i+2);
assert.throws(()=>decode(response.split('\n').slice(0,29).join('\n').replaceAll('番の感想','そうだよ、番の感想'),''),/dialogue/);
assert.throws(()=>decode(response.split('\n').slice(0,29).join('\n').replace('2番の感想','ファンなら是非'),''),/dialogue/);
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
assert.equal(choose(trending,{}).target,110);
assert.equal(choose(run(),{}).target,100);
assert.equal(choose(trending,{spent:6900}),null);
assert(choose(trending,{spent:5000}).target>=90);
assert(choose(run(),{used:12,published:3}).target>=90);
const long=Array.from({length:99},(_,i)=>[i+2,'A'+i%22,(i>2?'>>'+(i+1)+' ':'')+i+'番の感想'].join('|')).join('\n');
assert.equal(decode(long,'',choose(trending,{})).length,99);
assert.throws(()=>decode(response.split('\n').slice(0,29).join('\n'),'',choose(trending,{})),/length/);
assert.throws(()=>decode(long.replace('>>98 ','>>100 '),'',choose(trending,{})),/anchor/);
console.log('PASS threads target ~100 (min 90), depletion, rejection and late anchors');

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

assert(batch>=1); // staged probe
const {compose,reserve}=await import('./residents.mjs');
let billed=0;
batch=0;
const hotRows=await compose(probe.ai,'題名','本文',cost=>billed=cost,{target:100,min:50,hot:true});
assert.equal(hotRows.length,99);
assert(batch>=3&&batch<=6); // staged: base + continuations (+overshoot for draft pruning)
assert(billed<=reserve('題名','本文',100,true));
assert(hotRows[45][1].startsWith('>>46 '));
console.log('PASS early exit after three batches, exact 100 combined, cost, anchor offsets');

batch=0;
const shorter={run:async()=>({response:long.split('\n').slice(0,25).join('\n').replaceAll('番の感想','群'+(++batch)+'番の感想')})};
assert.equal((await compose(shorter,'題名','本文',()=>{},{target:100,min:50,hot:true})).length,99);
assert(batch>=3);

// Conversation-flow screening fixtures (saved 2026-12-19 comparison threads).
const {analyzeFlow,isQuestion}=await import('./residents.mjs');
const amsterdam=['レンブラントが登場するのは何をするとき?','ゲームの世界は17世紀のアムステルダムだけ?','>>2 レンブラントの絵が何に影響を与えている?','早期アクセス版っていうのはどういう意味?','魔物の名前は全部オリジナルズ?','>>4 アートスタイルに影響を与えている','ゲーム内で何をするときが一番楽しい?','>>3 17世紀のアムステルダムが主な舞台','操作できるキャラクターは2人だけ?','>>9 そう、17世紀のアムステルダムが舞台','ストーリーはどういう感じ?','>>5 早期アクセス版はまだ完成してない','満月の夜に何が起こる?','>>10 ノアとアーロン以外に操作できる人?','探索可能なエリアはどれくらい広がった?','>>15 ノアとアーロン以外には操作できない','戦闘時のカメラワークはどうなった?','>>8 ゲーム内で何をするのが楽しいかは人による','レンブラントの絵は実際に見られる?','今回追加された魔法は?','旧教会周辺のエリアはどうなった?','1999年を舞台とするパートでは何ができる?','Warbling Vultureは何ができる?','魔女の一団のメンバーが失踪するのはなぜ?','>>23 1999年を舞台とするパートではホテルの外に出られる','今後のアップデートでは何が追加される?','>>25 魔女の一団のメンバーが失踪するのはWarbling Vultureのせい','ゲームプレイの改善点は?','ストーリーでは何が起こる?'];
const doubutsu=['ちゃちゃまるだけ欲しいな','食べ物が付いてくるのっていいよね','>>2 ちゃちゃまる以外はどうするの','ボックスフィギュアっていうと他にもあるけど','食玩はどれくらいの頻度で買うんだろう','>>4 ちゃちゃまる以外はもらった人にあげるかな','箱のデザインが可愛いみたい','>>3 そのビスケットってどんな味','箱の中にどんなキャラが入っているかわからないのが面白い','>>9 ビスケットの味はチョコレート味かも','どのキャラが一番人気なんだろ','全部買って揃えたいけど高いな','パッケージ風フィギュアっていうのが新しい','>>10 らんどうみたいな感じかな','どれくらいの頻度で新しいのが出るのかな','>>15 そうそう、サプライズみたい','全部のキャラが出るまで買い続けるつもり','箱のデザインがどんな感じか見たい','昔は食玩っていうとアミューズのポケットモンスターやったな','>>20 そうだね、アニメのキャラが人気だった','どうぶつの森のキャラはみんなかわいい','>>18 全部集めるのって大変そう','食玩のビスケットはどれくらいの期間保存できるんだろ','ボックスフィギュアっていうとカプコンのものもありそう','>>24 保存期間はパッケージに書いてあるはず','どうぶつの森のゲームはやったことないけどキャラはかわいい','>>25 カプコンのものも食玩だったかな','食べ物が付いてくる食玩っていうとやっぱりバンダイよね','実際に使うとどんなシーンで出るかな'];
const asText=rows=>rows.map((b,i)=>[i+2,'A'+i%20,b].join('|')).join('\n');
assert.deepEqual(analyzeFlow(amsterdam).badRuns,[{from:20,to:25,reason:'unanswered topic-changing questions'}]);
assert.equal(analyzeFlow(doubutsu).badRuns.length,0);
assert.equal(isQuestion('ちゃちゃまる以外はどうするの'),true);
assert.throws(()=>decode(asText(amsterdam),''),/dialogue-question-run/);
assert.equal(decode(asText(doubutsu),'').length,29);
assert.throws(()=>screened(asText(amsterdam),'',{min:30,target:30}),/dialogue-question-run/);
assert.equal(screened(asText(doubutsu),'',{min:30,target:30}).length,29);
console.log('PASS flow fixtures: 1666 posts 20-25 stopped, doubutsu passes');
// Several residents digging into one question pass.
const digging=['値段いくらなの?','>>2 公式だと各5500円らしい','>>3 各ってことはセットじゃないの?','>>4 そう、単品の値段','>>3 5500円なら置き場所次第だな','>>5 置き場所ないんだよな','>>6 壁に掛けたらどうなの?','>>7 掛ける金具が別売りかも','昔のやつはもっと安かった','>>9 物価が違うだろ','>>8 金具込みで5500円なら買う','>>11 込みじゃないと思う','じゃあ見送りかな','>>13 俺は買うけどな'];
assert.equal(analyzeFlow(digging).badRuns.length,0);
console.log('PASS one shared question being dug into passes');
// Pruning a question pile-up keeps the screened remainder when it meets the tier.
const pile=[...doubutsu.slice(0,20),'新しい魔法は?','旧教会はどうなった?','1999年パートでは何ができる?','次の敵は何ができる?','メンバーが失踪するのはなぜ?','今後の更新では何が増える?','全部集めるの大変そう','>>18 そうだね集めるの大変','箱のデザイン見たい','実際に使う場面が浮かばない','置き場所を先に空けないと','昔の食玩も箱が可愛かった','>>29 棚の上なら置けるかも','買うなら一個だけかな'];
const pruned=screened(asText(pile),'',{min:30,target:35});
assert(pruned.length>=29&&pruned.length<pile.length);
for(const [i,[,body]] of pruned.entries())for(const m of body.matchAll(/>>(\d+)/g))assert(+m[1]<i+2);
console.log('PASS question pile-up pruned, anchors remapped, remainder kept:',pruned.length+1,'posts');
// A failed extension keeps the already-screened base conversation.
let extCalls=0;
const flaky={run:async(model,{messages})=>{
 const user=JSON.parse(messages[1].content);
 if(user.writeFrom){extCalls++;return {response:'壊れた出力'}}
 return {response:asText(doubutsu)};
}};
const kept=await compose(flaky,'題名','本文',()=>{},{min:30,target:50,hot:false});
assert.equal(kept.length,29);assert.equal(extCalls,1);
console.log('PASS failed extension keeps screened base (headline 1 + 29 residents)');

// Real-thread reply-shape model (2026-12-20): prompt carries the model,
// stats separate the fixtures, flow screening verdicts unchanged.
const {messages:promptMessages,newsModel,modelStats}=await import('./residents.mjs');
const sys=promptMessages('見出し','本文',30)[0].content;
for(const phrase of ['冒頭数レス','15〜35字','アンカーは全体の1/4〜1/3','枝を2〜3本並行','終盤は新しい論点を減らし'])assert(sys.includes(phrase),phrase);
assert(newsModel.includes('誰にも拾われない独り言'));
const ds=modelStats(doubutsu),as=modelStats(amsterdam);
assert(ds.questionRate<as.questionRate);
assert(ds.anchorRate>0.2&&ds.anchorRate<0.5);
assert.equal(analyzeFlow(amsterdam).badRuns.length,1);
assert.equal(analyzeFlow(doubutsu).badRuns.length,0);
console.log('PASS news reply-shape model in prompt; stats doubutsu',JSON.stringify(ds),'amsterdam questionRate',as.questionRate.toFixed(2));

// Board content review (2026-12-22): cast continuity, topic patterns,
// blandness screening, talkability ordering.
const {castFor,residentId,patternFor,blandStats}=await import('./residents.mjs');
assert.equal(castFor('見出し').length,10);
assert.deepEqual(castFor('見出し'),castFor('見出し'));
// Learner L is fixed, so every headline's cast must contain it.
for(let i=0;i<50;i++)assert(castFor('見出し'+i).some(([s])=>s==='L'),'cast without learner: '+i);
// Regression (2026-12-23): speaker screening demanded rows/6 distinct
// speakers (17 at 100 posts) while the prompt allows only the 10 cast
// symbols, so no 90-120 post thread could ever publish. A 100-post
// thread spoken by the 10-person cast must pass; 7 speakers must not.
{
 const frags=['値段が上がったのは痛い','電池の持ちが気になる','画面は見やすそう','音がうるさいと困る','重いと持ち歩けない','色は地味な方がいい','発売日は仕事だ','在庫あるかな','特典はいらない','容量は足りる','操作が難しそう','画質は十分','充電が速いのは助かる','ケースも買うと高い','保証は付けたい','配送は遅れそう','店舗で触りたい','予約は様子見','前の型と比較したい','感想待ちだ','置き場所がない','家族が欲しがってる','仕事で使えるか','趣味には合う','懐かしい感じがする','子どもの頃を思い出す','値下げを待つ','実物を見てから','評判は悪くない','買う理由が弱い'];
 const tails=['朝見た','夜に考えた','店で聞いた','友達も言ってた','前もそうだった','今年は違う','家では無理','職場で話題','週末に見る','給料日まで待つ','雨の日は困る','雪国では大事'];
 const castThread=n=>Array.from({length:99},(_,i)=>[i+2,'ABCDEFGHIJ'[(i*7)%n],(i%3===0&&i>0?'>>'+i+' ':'')+frags[(i*7)%30]+'、'+tails[(i*5)%12]+'、'+(i+2)+'番目'+['だ','ね','か','よ','な',''][i%6]].join('|')).join('\n');
 assert.equal(decode(castThread(10),'',{min:90,target:100}).length,99);
 assert.equal(decode(castThread(8),'',{min:90,target:100}).length,99);
 assert.throws(()=>decode(castThread(7),'',{min:90,target:100}),/dialogue-speakers/);
 console.log('PASS speaker screening fits the 10-person cast at 100 posts');
}
assert.equal(residentId('A'),residentId('A'));
assert.notEqual(residentId('A'),residentId('B'));
assert.equal(residentId('Z9'),null);
assert.equal(patternFor('「作品」体験版を配信開始').type,'release');
assert.equal(patternFor('大型アップデートを実施').type,'update');
assert.equal(patternFor('累計300万本を突破').type,'price');
const blandBodies=['ヨッシーが可愛い','これ欲しいな','肩に乗せるのが面白い','マグネット付いてるの便利','お土産にいいかも','ピンクと水色は意外','自宅で飾るのもいいね','これは子どもに喜ばれるかな','USJに行ったら買おう','散策中に写真とったら面白い'];
assert(blandStats(blandBodies).positive>=3&&blandStats(blandBodies).negative===0);
assert.throws(()=>decode(asText([...blandBodies,...blandBodies.map(b=>b+'2'),...blandBodies.map(b=>b+'3')].slice(0,29)),''),/dialogue-bland/);
const sys2=promptMessages('「作品」体験版を配信開始','本文',30)[0].content;
for(const phrase of ['住人キャスト','話題タイプの型（release）','全員が好意的に褒めるスレは禁止','話者順は固定しない'])assert(sys2.includes(phrase),phrase);
const {talkScore,candidates}=await import('./topics.mjs');
assert(talkScore('「作品」リメイクが8,910円で発売')>talkScore('「作品」が新発売'));
const nowMs=Date.now();
const cand=candidates([
 {title:'「地味な新製品」が新発売',url:'https://gigazine.net/news/1/',source:'GIGAZINE',published_at:new Date(nowMs).toISOString()},
 {title:'「懐かしの名作」リメイクが8,910円で発売決定',url:'https://gigazine.net/news/2/',source:'GIGAZINE',published_at:new Date(nowMs).toISOString()},
],[],nowMs);
assert.equal(cand[0].subject,'懐かしの名作');
// Bland base gets one hotter retry in compose.
let blandCalls=0;
const blandThenGood={run:async()=>{
 blandCalls++;
 if(blandCalls===1)return {response:asText([...blandBodies,...blandBodies.map(b=>b+'2'),...blandBodies.map(b=>b+'3')].slice(0,29))};
 return {response:asText(doubutsu)};
}};
const retried=await compose(blandThenGood,'題名','本文',()=>{},{min:30,target:30,hot:false});
assert.equal(blandCalls,2);assert.equal(retried.length,29);
console.log('PASS cast continuity, topic patterns, bland screening + retry, talkability ordering');

// Internal voice index: only good segments qualify as material.
const {voiceIndex,segmentScore,qualifiesAsMaterial}=await import('./residents.mjs');
assert(voiceIndex.length>=20);
assert(qualifiesAsMaterial(['まだ出てなかったのかよ','値段たけーよ','>>2 昔のやつはもっと安かった','>>3 物価が違うだろ','置く場所がない','>>5 壁に掛けたらどうなの']));
assert(!qualifiesAsMaterial(blandBodies.slice(0,6)));
assert(segmentScore(doubutsu.slice(0,10))>segmentScore(blandBodies.slice(0,10)));
const sys3=promptMessages('「作品」体験版を配信開始','本文',30)[0].content;
assert(sys3.includes('言い回しの材料')&&sys3.includes('口の悪さ'));
console.log('PASS internal voice index selection criteria');

// Kuronuma setting transplant: one unresolved mystery per thread.
const {settingFor}=await import('./residents.mjs');
assert(settingFor('「作品」体験版を配信開始').mystery.includes('値段'));
assert(settingFor('大型アップデートを実施').type==='update');
const sys4=promptMessages('「作品」体験版を配信開始','本文',30)[0].content;
for(const phrase of ['スレの設定','未解決の疑問','モチーフにして','決着させずに'])assert(sys4.includes(phrase),phrase);
assert(voiceIndex.some(v=>v.includes('営業じゃねえか')));
console.log('PASS kuronuma setting transplant');

// Distribution design: features mixed by ratio, uniform endings stopped.
const {distribution}=await import('./residents.mjs');
assert(distribution.includes('2割だけ')&&distribution.includes('8割は普通'));
const sys5=promptMessages('見出し','本文',30)[0].content;
assert(sys5.includes('特徴は比率で混ぜ'));
assert(blandStats(Array.from({length:20},(_,i)=>'感想'+i+'だよね')).endingRate>0.4);
console.log('PASS distribution ratios in prompt, uniform-ending screening');

// Voice archetypes: many internal labels, weighted random draw per topic.
const {voices,drawVoices}=await import('./residents.mjs');
assert(voices.length>=60);
assert.deepEqual(drawVoices('見出し'),drawVoices('見出し'));
assert.equal(new Set(drawVoices('見出し').map(v=>v[0])).size,10);
const sys6=promptMessages('「作品」体験版を配信開始','本文',30)[0].content;
for(const phrase of ['声の区分け','名乗らない','知り合えない匿名','馴れ合いは最小限'])assert(sys6.includes(phrase),phrase);
console.log('PASS voice archetypes weighted draw, anonymity rules');
const voiceLib=await import('./voices.mjs');
assert(voiceLib.voices.length>=60);
assert.equal(voiceLib.drawVoices('黒沼',10,'kuronuma').length,10);
assert(voiceLib.anonymity.includes('名乗らない'));
console.log('PASS reusable voice library',voiceLib.voices.length,'archetypes');

// In-thread learning and rare staged events.
const {threadEvents,eventDirection,learning}=await import('./voices.mjs');
assert(learning.includes('掲示板内で閉じる'));
let imp=0,ab=0;
for(let i=0;i<96;i++){const e=threadEvents('見出し'+i);if(e.impersonation)imp++;if(e.adminAboon)ab++}
assert(imp>=4&&imp<=24&&ab>=3&&ab<=20);
assert(eventDirection('見出し').includes('学び合う'));
console.log('PASS in-thread learning, rare events imp',imp,'/96 aboon',ab,'/96');
assert(eventDirection('x'.repeat(1)).length>0);
let aboonText='';
for(let i=0;i<50&&!aboonText;i++){const t=eventDirection('見出し'+i);if(t.includes('あぼーん'))aboonText=t}
assert(aboonText.includes('本文が「あぼーん」だけ')&&aboonText.includes('消した。')&&aboonText.includes('久々に見た'));
console.log('PASS aboon matches existing board form');

// Manual trigger: force skips only the cadence wait, endpoint requires token.
db.clear();
const manualItem={...item,url:'https://game.watch.impress.co.jp/news/manual.html',title:'「手動ゲーム」の体験版',published_at:new Date(t).toISOString()};
const manualPage=async()=>new Response('<title>手動ゲームの体験版</title><article><p>'+'手動ゲームの体験版の内容を製品版に引き継げます。'.repeat(6)+'</p></article>',{headers:{'Content-Type':'text/html'}});
db.set('topics-state',{next:t+11*h,recent:[{created:t,subject:'旧作',url:'old',id:String(t)}]});
await grow(storage,[manualItem],t+600000,manualPage,ai,null,false);
assert.equal(db.get('topics-state').recent.length,1,'cadence wait blocks normal run');
await grow(storage,[manualItem],t+600000,manualPage,ai,null,true);
assert.equal(db.get('topics-state').recent.length,2,'force run publishes despite cadence wait');
assert.equal(db.get('topics-state').decision.outcome,'published');
const manualEnv={...env,MANUAL_GENERATE_TOKEN:'x'.repeat(40)};
const manualReq=token=>worker.fetch(new Request('https://unit.test/api/manual-generate-topic',{method:'POST',headers:token?{'X-Manual-Token':token}:{}}),manualEnv);
assert.equal((await manualReq()).status,401);
assert.equal((await manualReq('y'.repeat(40))).status,401);
assert.equal((await worker.fetch(new Request('https://unit.test/api/manual-generate-topic'),manualEnv)).status,405);
console.log('PASS manual trigger force + token auth');

// Continuation numbering restart must not discard the batch.
{
 const {compose}=await import('./residents.mjs');
 let call=0;
 const restarting={run:async(model,{messages})=>{
   call++;
   const user=JSON.parse(messages[1].content);
   const from=user.writeFrom||2,to=user.writeTo||51;
   // Always number from 2, whatever the requested range is.
   const frags=['値段が上がったのは痛い','電池の持ちが気になる','画面は見やすそう','音がうるさいと困る','重いと持ち歩けない','色は地味な方がいい','発売日は仕事だ','在庫あるかな','特典はいらない','容量は足りる','操作が難しそう','画質は十分','充電が速いのは助かる','ケースも買うと高い','保証は付けたい','配送は遅れそう','店舗で触りたい','予約は様子見','前の型と比較したい','感想待ちだ','置き場所がない','家族が欲しがってる','仕事で使えるか','趣味には合う','懐かしい感じがする','子どもの頃を思い出す','値下げを待つ','実物を見てから','評判は悪くない','買う理由が弱い'];
   const lines=Array.from({length:to-from+1},(_,i)=>[i+2,'C'+i%22,(i>2?'>>3 ':'')+frags[(from+i*7)%30]+['、朝見た','、夜に考えた','、店で聞いた','、友達も言ってた','、前もそうだった','、今年は違う','、家では無理','、職場で話題','、週末に見る','、給料日まで待つ','、雨の日は困る','、雪国では大事'][(from+i*5)%12]+['だ','ね','か','よ','な',''][i%6]].join('|')).join('\n');
   return {response:lines,usage:{prompt_tokens:500,completion_tokens:400}};
 }};
 const rows=await compose(restarting,'「手動ゲーム」の体験版','手動ゲームの体験版の内容です。'.repeat(4),()=>{},{target:100,min:90,hot:false});
 assert(rows.length>=89,'restart-numbered continuations reach length: '+rows.length);
 console.log('PASS continuation numbering restart tolerated',rows.length+1);
}

// Prototype-roulette: base_state=100, fixed learner + 9 drawn voices,
// essence returns phrasing/viewpoints only (never facts), drift from
// the prototype is measurable, continuations use the small model.
{
 const proto=await import('./prototype.mjs');
 assert.equal(proto.baseState,100);
 const r=proto.roulette('「作品」体験版を配信開始','release');
 assert.equal(r.learner.symbol,'L');
 assert.equal(r.voices.length,9);
 assert.equal(new Set(r.voices.map(v=>v[0])).size,9);
 const core=proto.coreFacts('「作品」8,910円で発売','価格は8,910円です。');
 assert(core.numbers.some(n=>n.includes('8,910')));
 const ess=proto.extractEssence(['置き場所がないんだよな','価格は8,910円らしい','実家の棚に昔のやつがある','>>2 雪の日は通勤が大変']);
 assert(ess.memo.length>=2&&ess.memo.every(m=>!/\d/.test(m)),JSON.stringify(ess));
 const bland=Array.from({length:30},(_,i)=>'これは便利って面白いよね'+i);
 const lively=Array.from({length:30},(_,i)=>(i%3?'>>2 ':'')+['値段が高いだろ','置き場所がない','昔のやつで十分','見送りかな','実家に残ってる'][i%5]+i);
 assert(proto.drift(bland,core).distance>proto.drift(lively,core).distance);
 assert(proto.drift(['>>2 99,999円は高い'],core).invented>=1);
 const sysP=promptMessages('「作品」体験版を配信開始','本文',51,ess)[0].content;
 for(const phrase of ['原型（基準100）','学習者役Lは固定','対立軸','学習者の前回メモ'])assert(sysP.includes(phrase),phrase);
 // Cost shape: base on 70B, continuations on 8B, reserve bounded.
 const {rates}=await import('./residents.mjs');
 assert(rates.cont.output<rates.base.output/5);
 const hold=reserve('「作品」体験版を配信開始','本文'.repeat(400),100,false);
 assert(hold>300&&hold<800,'reserve '+hold);
 let models=[];
 const frags=['値段が上がったのは痛い','電池の持ちが気になる','画面は見やすそう','音がうるさいと困る','重いと持ち歩けない','色は地味な方がいい','発売日は仕事だ','在庫あるかな','特典はいらない','容量は足りる','操作が難しそう','画質は十分','充電が速いのは助かる','ケースも買うと高い','保証は付けたい','配送は遅れそう','店舗で触りたい','予約は様子見','前の型と比較したい','感想待ちだ','置き場所がない','家族が欲しがってる','仕事で使えるか','趣味には合う','懐かしい感じがする','子どもの頃を思い出す','値下げを待つ','実物を見てから','評判は悪くない','買う理由が弱い'];
 const staged={run:async(model,{messages})=>{
  models.push(model);
  const user=JSON.parse(messages[1].content);
  const from=user.writeFrom||2,to=user.writeTo||51;
  const lines=Array.from({length:to-from+1},(_,i)=>[from+i,'C'+(from+i)%22,((from+i)%3?'>>2 ':'')+frags[(from+i*7)%30]+['、朝見た','、夜に考えた','、店で聞いた','、友達も言ってた','、前もそうだった','、今年は違う','、家では無理','、職場で話題','、週末に見る','、給料日まで待つ','、雨の日は困る','、雪国では大事'][(from+i*5)%12]+['だ','ね','か','よ','な',''][i%6]].join('|')).join('\n');
  return {response:lines,usage:{prompt_tokens:from<=2?1500:600,completion_tokens:(to-from+1)*24}};
 }};
 let billed=0;
 const rows=await compose(staged,'「作品」体験版を配信開始','作品の体験版の内容です。'.repeat(4),c=>billed=c,{target:100,min:90,hot:false,essence:ess});
 assert(rows.length>=89);
 assert(models[0].includes('70b')&&models.slice(1).every(m=>m.includes('8b')),models.join(','));
 assert(billed<600,'billed '+billed);
 console.log('PASS prototype-roulette base100, essence facts excluded, drift, staged cost',billed,'neurons reserve',hold);
}

// Regression 2026-12-24: dialogue-repeat drafts were discarded whole,
// publishing nothing (used11/published0). Repair drops offending lines
// and tops up with continuations instead.
{
 const {compose,repairLines}=await import('./residents.mjs');
 const cast10=['A','B','C','D','E','F','G','H','I','K'];
 const repetitive=Array.from({length:50},(_,i)=>[i+2,cast10[i%10],
  (i%3===0?'そうだね、':'')+'これは同じ冒頭の感想'+i+'だよ'].join('|')).join('\n');
 let call=0;
 const mockAI={run:async(model,{messages})=>{
  call++;
  const user=JSON.parse(messages[1].content);
  if(!user.writeFrom)return {response:repetitive,usage:{prompt_tokens:1000,completion_tokens:700}};
  const n=user.writeTo-user.writeFrom+1;
  const lines=Array.from({length:n},(_,i)=>{
   const num=user.writeFrom+i;
   const vocab='置き場所 値段 実家 棚 弟 親父 給料 冬 夏 雨 電車 机 押入れ 玄関 台所 庭 屋根裏 本棚 引き出し 倉庫 猫 犬 鳥 魚 花 木 石 川 山 海 空 雲 星 月 太陽 風 雪 氷 火 土 金 銀 銅 鉄'.split(' ');
   const pick=(a,b)=>vocab[(num*a+b+call*17)%vocab.length];
   const pats=[pick(7,1)+'の'+pick(13,5)+'を見ると'+pick(17,2)+'を思い出す'+num,
    pick(11,3)+'は'+pick(19,7)+'より'+pick(23,2)+'が気になる'+num,
    '>>'+(num-1)+' '+pick(29,4)+'の話は'+pick(31,6)+'で終わらん'+num,
    pick(37,8)+'と'+pick(41,9)+'、どっちも'+pick(43,3)+'だろ'+num];
   return [num,cast10[num%10],pats[num%4]].join('|'); }).join('\n');
  return {response:lines,usage:{prompt_tokens:700,completion_tokens:300}};
 }};
 const rows=await compose(mockAI,'「サンプル」の発売','サンプルの発売が決まった。価格は未定。',()=>{},{target:100,min:90,hot:false});
 assert(rows.length>=89,'repaired thread length '+rows.length);
 console.log('PASS dialogue-repeat draft repaired and topped up:',rows.length+1,'posts, AI calls',call);
}

// Repair also drops lines decode() rejects outright (too-long/content/quote).
{
 const {repairLines}=await import('./residents.mjs');
 const excerpt='これは記事の抜粋文で三十文字以上ある引用チェック用の文章です。';
 const lines=['2|A|普通の感想だね','3|B|'+'あ'.repeat(160),'4|C|https://example.com 見て',
  '5|D|これは記事の抜粋文で三十文字以上ある引用チェック用の文章です。','6|E|>>2 それはそう','7|F|>>3 返信先が消える行'];
 const kept=repairLines(lines,excerpt);
 assert(kept.length===2&&kept[0].startsWith('2|A|')&&kept[1].startsWith('3|E|>>2'),kept.join('/'));
 console.log('PASS repair drops too-long/content/quote lines and their replies');
}
