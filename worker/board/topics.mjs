// Only discuss a named subject. Do not republish RSS copy or invent replies.
const hosts=new Map(Object.entries({
 'GAME Watch':'game.watch.impress.co.jp','PC Watch':'pc.watch.impress.co.jp',
 '4Gamer':'www.4gamer.net','ITmedia NEWS':'www.itmedia.co.jp','GIGAZINE':'gigazine.net',
 'くるまのニュース':'kuruma-news.jp'
}));
const rules=[
 [/体験版/, '体験版のどこで、製品版を買うか決める？'],
 [/開発環境|開発ツール/,'今の作業環境から乗り換えるなら、何が決め手になる？'],
 [/アーリーアクセス|アップデート/,'一度離れたゲームに戻りたくなるのは、どんなとき？'],
 [/発売決定|発売日|リリース日/,'発売日に買う？　それとも遊んだ人の感想を待つ？'],
 [/4WD|ミニバン|新型車/,'試乗するなら、最初にどこを確かめたい？'],
 [/ノートPC|ビジネスノート|ノートパソコン/,'持ち歩くなら、画面の広さと軽さのどちらを優先する？'],
 [/外付けSSD/,'外付けSSDを選ぶなら、容量と速度のどちらにお金をかける？'],
 [/ドッ[クキ]|ドッキングステーション/,'机の配線をまとめるなら、どの端子が欠かせない？'],
 [/イヤホン|ヘッドホン/,'試聴できるなら、最初に何の曲を流したい？']
];
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const hour=3600000;
export function candidates(items,recent,now){
 const out=[];
 for(const {title,url,source,published_at} of items){
  const age=now-Date.parse(published_at);
  if(!(age>=0&&age<=24*hour)||!hosts.has(source)||!title||/死亡|事故|事件|災害|暴力|犯罪|アダルト|性的|殺|戦争|不正|流出|漏えい|炎上|噂|延期|広告|セール|PR|提供|抽選|プレゼント|予約受付|ランキング/.test(title))continue;
  let link;try{link=new URL(url)}catch{continue}
  if(link.origin!=='https://'+hosts.get(source)||link.username||link.password||link.pathname==='/'||url.length>400)continue;
  link.hash='';link.search='';
  const rule=rules.find(([re])=>re.test(title));if(!rule)continue;
  const subject=title.match(/「([^「」<>\n]{3,38})」/)?.[1]||title.match(/外付けSSD|ビジネスノート|ノートPC|イヤホン|ヘッドホン|Thunderbolt [45]/)?.[0];
  if(!subject||key(subject).length<3||/[！？?。]|^新型$/.test(subject))continue;
  const question=rule[1];
  if(recent.some(t=>t.url===link.href||key(t.subject)===key(subject)||(t.question===question&&now-t.created<48*hour)))continue;
  out.push({subject,question,source,url:link.href,published_at});
 }
 return out.sort((a,b)=>Number(a.source===recent[0]?.source)-Number(b.source===recent[0]?.source));
}
export async function checkSource(item,get=fetch,report=()=>{}){
 try{
  const r=await get(item.url,{redirect:'manual',signal:AbortSignal.timeout(5000),headers:{'User-Agent':'NekojiroBoard/1.0 (+https://algy-design99.github.io/nekojiro/board/)'}});
  if(r.status!==200||!r.headers.get('content-type')?.includes('text/html')){
   report('http-'+r.status);return false;
  }
  const reader=r.body.getReader(),decoder=new TextDecoder();let head='';
  try{while(head.length<64000&&!/<\/title>/i.test(head)){
   const {done,value}=await reader.read();if(done)break;
   head+=decoder.decode(value,{stream:true});
  }}finally{reader.cancel().catch(()=>{})}
  const title=head.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
  const valid=!!title&&key(title).includes(key(item.subject));
  report(valid?'matched':'title-mismatch');
  return valid;
 }catch(e){report(e.name==='TimeoutError'?'timeout':'network-error');return false}
}
export async function grow(storage,items,now,get=fetch){
 const state=await storage.get('topics-state')||{recent:[],next:0};
 if(now<state.next&&(state.recent.length||!state.checks?.includes('network')))return;
 const checks=[];
 const seen=new Set();
 let selected;
 for(const item of candidates(items,state.recent,now)){
  if(seen.has(item.source))continue;
  seen.add(item.source);
  if(await checkSource(item,get,result=>checks.push(result))){selected=item;break}
  if(seen.size>=3)break;
 }
 await storage.transaction(async tx=>{
  if(((await tx.get('topics-state'))?.next||0)!==state.next)return;
  let recent=state.recent;
  if(selected){
   const t={...selected,id:String(now),created:now};
   await tx.put('topic:'+t.id,t);
   recent=[t,...recent].slice(0,30);
  }
  await tx.put('topics-state',{recent,checked:now,checks,next:now+(selected?12*hour:hour)});
 });
}
