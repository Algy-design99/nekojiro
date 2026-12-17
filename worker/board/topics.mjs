import {compose,edition} from './residents.mjs';
const hosts=new Map(Object.entries({
 'GAME Watch':'game.watch.impress.co.jp','PC Watch':'pc.watch.impress.co.jp',
 '4Gamer':'www.4gamer.net','ITmedia NEWS':'www.itmedia.co.jp','GIGAZINE':'gigazine.net',
 'くるまのニュース':'kuruma-news.jp'
}));
const rules=[
 [/体験版/],
 [/開発環境|開発ツール/],
 [/アーリーアクセス|アップデート/],
 [/発売決定|発売日|リリース日/],
 [/4WD|ミニバン|新型車/],
 [/ノートPC|ビジネスノート|ノートパソコン/],
 [/外付けSSD/],
 [/ドッ[クキ]|ドッキングステーション/],
 [/イヤホン|ヘッドホン/]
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
  const kind=rule[0].source;
  if(recent.some(t=>t.url===link.href||key(t.subject)===key(subject)||((t.kind===kind||(!t.kind&&rule[0].test(edition(t).headline)))&&now-t.created<48*hour)))continue;
  out.push({subject,headline:title,kind,source,url:link.href,published_at});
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
  try{while(head.length<210000){
   const {done,value}=await reader.read();if(done)break;
   head+=decoder.decode(value,{stream:true});
   if(item.source==='4Gamer'&&head.includes('↑本文↑'))break;
  }}finally{reader.cancel().catch(()=>{})}
  const title=head.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
  const valid=!!title&&key(title).includes(key(item.subject));
  if(!valid||!rules.find(([re])=>re.source===item.kind)?.[0].test(title)){report('title-mismatch');return false}
  const clean=head.replace(/<(script|style|nav|aside|footer|header)\b[^>]*>[\s\S]*?<\/\1>/gi,' ');
  const sections=[...clean.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].map(m=>m[1]);
  const main=item.source==='4Gamer'?clean.match(/↓本文↓([\s\S]*?)↑本文↑/)?.[1]:sections.find(v=>key(v).includes(key(item.subject)))||clean.match(/<div\b[^>]*(?:id|class|itemprop)=["'](?:articleBody|article-body|article_body|entry-content|articleText|article-text|entry_body|articleBodyText)["'][^>]*>([\s\S]*?)(?:<!--\s*\/|<h2\b|<\/main>|$)/i)?.[1]?.slice(0,12000);
  if(!main){report('no-article');return false}
  const text=main.replace(/<(?:ul|ol|figure|aside)\b[^>]*>[\s\S]*?<\/(?:ul|ol|figure|aside)>/gi,' ').replace(/<(?:br|\/p|\/div|\/h[1-6])\b[^>]*>/gi,'\n').replace(/<[^>]+>|&[#\w]+;/g,' ').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(s=>s.length>=24&&/[。！？]/.test(s)).join('\n').slice(0,1800);
  if(text.length<100||!key(text).includes(key(item.subject))||text.includes('�')){report('no-body');return false}
  report('matched');return text;
 }catch(e){report(e.name==='TimeoutError'?'timeout':'network-error');return false}
}
export async function grow(storage,items,now,get=fetch,ai){
 const state=await storage.get('topics-state')||{recent:[],next:0};
 if(now<state.next&&(state.recent.length||!state.checks?.includes('network')))return;
 const checks=[];
 const seen=new Set();
 let selected;
 for(const item of candidates(items,state.recent,now)){
  if(seen.has(item.source))continue;
  seen.add(item.source);
  const excerpt=await checkSource(item,get,result=>checks.push(result));
  if(excerpt&&ai){
   const allowed=await storage.transaction(async tx=>{
    const day=Math.floor(now/86400000),last=await tx.get('editor-budget');
    const used=last?.day===day?last.used:0;
    if(used>=4)return false;
    await tx.put('editor-budget',{day,used:used+1});return true;
   });
   if(!allowed){checks.push('daily-stop');break}
   try{selected={...item,residents:await compose(ai,item.headline,excerpt)}}
   catch(e){checks.push(['length','sequence','content','anchor','dialogue','empty'].includes(e.message)?e.message:'generation-failed')}
   break;
  }
  if(seen.size>=3)break;
 }
 await storage.transaction(async tx=>{
  if(((await tx.get('topics-state'))?.next||0)!==state.next)return;
  let recent=state.recent;
  if(selected){
   const t={...selected,id:String(now),created:now};
   await tx.put('topic:'+t.id,t);
   recent=[t,...recent].slice(0,30).map(x=>edition(x,true));
  }
  await tx.put('topics-state',{recent,checked:now,checks,next:now+(selected?12*hour:hour)});
 });
}
