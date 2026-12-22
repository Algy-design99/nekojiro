import {plan,rank,limits} from './cadence.mjs';
import {compose,edition,reserve,extractEssence} from './residents.mjs';
const hosts=new Map(Object.entries({
 'GAME Watch':'game.watch.impress.co.jp','PC Watch':'pc.watch.impress.co.jp',
 '4Gamer':'www.4gamer.net','ITmedia NEWS':'www.itmedia.co.jp','GIGAZINE':'gigazine.net',
 'くるまのニュース':'kuruma-news.jp'
}));
const rules=[
 [/体験版/],
 [/開発環境|開発ツール/],
 [/アーリーアクセス|アップデート/],
 [/発売|リリース|配信開始|配信決定|上映開始|公開日|新作|新モデル|正式発表|新機能|大型更新|サービス開始|移植|リメイク|映像公開|制作決定/],
 [/4WD|ミニバン|新型車/],
 [/ノートPC|ビジネスノート|ノートパソコン/],
 [/外付けSSD|モニター|キーボード|ゲーミング|グラフィックスカード|マザーボード|ディスプレイ|プロセッサ/],
 [/ドッ[クキ]|ドッキングステーション/],
 [/イヤホン|ヘッドホン/]
];

// Talkability: topics with a price, a memory hook, a conflict or a
// concrete number give residents something to disagree about. Plain
// product announcements score low and sink in the ordering.
export function talkScore(title){
 let score=0;
 if(/\d[\d,]*円|値上|値下|無料|半額/.test(title))score+=3;
 if(/復活|リメイク|移植|懐かし|周年|終了|最後|復刻/.test(title))score+=3;
 if(/なぜ|意外|実は|まさか|ついに|やっと/.test(title))score+=2;
 if(/\d+(万本|万人|年ぶり|倍|％|%)/.test(title))score+=2;
 if(/対決|vs|VS|比較|どっち/.test(title))score+=2;
 if(/新発売|発売決定|配信決定|正式発表/.test(title)&&!/\d/.test(title))score-=2;
 if(title.length>70)score-=1;
 return score;
}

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
  if(recent.some(t=>t.url===link.href||key(t.subject)===key(subject)))continue;
  out.push({subject,headline:title,kind,source,url:link.href,published_at,talk:talkScore(title)});
 }
 const penalty=x=>recent.slice(0,4).reduce((n,t,i)=>n+(4-i)*((x.source===t.source?1:0)+(x.kind===t.kind?1:0)),0);
 return out.sort((a,b)=>(penalty(a)-a.talk)-(penalty(b)-b.talk));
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
  const lead=item.source==='GIGAZINE'&&clean.match(/<h1 class="title">[\s\S]*?<\/h1>\s*<!-- google_ad_section_start -->([\s\S]*?)(?:<p class="article">|<!-- google_ad_section_end -->)/i)?.[1];
  const main=lead|| (item.source==='4Gamer'?clean.match(/↓本文↓([\s\S]*?)↑本文↑/)?.[1]:sections.find(v=>key(v).includes(key(item.subject)))||clean.match(/<div\b[^>]*(?:id|class|itemprop)=["'](?:articleBody|article-body|article_body|entry-content|articleText|article-text|entry_body|articleBodyText)["'][^>]*>([\s\S]*?)(?:<!--\s*\/|<h2\b|<\/main>|$)/i)?.[1]?.slice(0,12000));
  if(!main){report('no-article');return false}
  const text=main.replace(/<(?:ul|ol|figure|aside)\b[^>]*>[\s\S]*?<\/(?:ul|ol|figure|aside)>/gi,' ').replace(/<(?:br|\/p|\/div|\/h[1-6])\b[^>]*>/gi,'\n').replace(/<[^>]+>|&[#\w]+;/g,' ').split('\n').map(s=>s.replace(/\s+/g,' ').trim()).filter(s=>s.length>=24&&/[。！？]/.test(s)).join('\n').slice(0,1800);
  if(text.length<100||!key(text).includes(key(item.subject))||text.includes('�')){report('no-body');return false}
  report('matched');return text;
 }catch(e){report(e.name==='TimeoutError'?'timeout':'network-error');return false}
}
// The displayed count includes the news opener. Never shrink below the tier minimum.
export function sizeFor(item,excerpt,decision,b,now,force=false){
 const demand=decision.scores.get(item.kind)||0;
 const hot=demand>=8;
 // Threads average ~100 posts and should not fall below it: target 100,
 // minimum 90 (hot topics up to 120). Budget shortage returns null and
 // the cadence slows instead of shrinking threads.
 const min=90,max=hot?120:110;
 const remaining=limits.neurons-(b.spent||0);
 const acceptance=b.used>=4?Math.max(.25,(b.published||0)/b.used):.8;
 const slots=Math.max(1,Math.ceil((86400000-now%86400000)/(decision.minutes*60000)));
 const allowance=remaining*acceptance/slots;
 const preferred=hot?110:100;
 const ceiling=max;
 for(let target=Math.max(min,Math.min(ceiling,preferred));target>=min;target--){
  const hold=reserve(item.headline,excerpt,target,hot);
  if(hold<=remaining)return {target,min,hot,hold};
 }
 // Authenticated manual run: allow one minimum-size thread while any
 // daily budget remains. Actual cost is still tracked and later runs
 // stop at the cap as usual.
 if(force&&remaining>0)return {target:min,min,hot,hold:reserve(item.headline,excerpt,min,hot)};
 return null;
}
export async function grow(storage,items,now,get=fetch,ai,report=null,force=false){
 const state=await storage.get('topics-state')||{recent:[],next:0};
 const day=Math.floor(now/86400000);
 const latest=state.recent[0]?.created||0;
 const history=state.history||state.recent.map(({id,created,kind,source})=>({id,created,kind,source}));
 const choices=candidates(items,state.recent,now);
 const balance=await storage.get('editor-budget');
 const decision=plan(now,history,choices,balance,report);
 const {minutes,reasons,eligible,unread,stopped}=decision;
 const cadence={minutes,reasons,eligible,unread,at:now};
 const reset=(day+1)*86400000;
 // Allow cron jitter on rejected retries only, never on publication intervals or UTC reset.
 const retryAt=state.retry&&state.retry!==reset?state.retry-15000:state.retry||0;
 // A rejected draft has already waited its interval. Allow one retry when
 // only the cost estimate changed, never while traffic or reserves require a pause.
 const redo=state.retry&&state.retry!==reset&&state.checked>latest&&state.checks?.includes('matched')
   &&!state.redone&&balance?.day===day&&balance.spent<limits.neurons/2
   &&balance.published/Math.max(1,balance.used)>=.3&&reasons.includes('pace')&&!reasons.some(r=>['unread','conversation','reserve','no-data'].includes(r))
   &&now-latest>=hour;
 // force=true is the authenticated manual trigger: it skips only the
 // cadence wait. Daily budget/attempt limits below still apply, and the
 // next scheduled slot is recomputed from this run as usual.
 const due=Math.max(latest+(redo?60:minutes)*60000,retryAt);
 const retry=stopped?reset:due;
 if(now<retry&&!force){
  const decision={at:now,outcome:stopped?'budget-wait':'waiting',reason:reasons.join(','),next:retry};
  await storage.put('topics-state',{...state,cadence,next:retry,decision});return;
 }
 const checks=[];
 let selected,attempted;
 const skip=new Set(state.skipped||[]);
 const pool=rank(choices,history,decision,now);
 // Least recently tried first, including when all available stories have been tried.
 const ordered=pool.slice().sort((a,b)=>[...skip].indexOf(a.url)-[...skip].indexOf(b.url));
 const skipped=[];
 for(const item of ordered.slice(0,4)){
  skipped.push(item.url);
  const excerpt=await checkSource(item,get,result=>checks.push(result));
  if(excerpt&&ai){
   let range;
   const allowed=await storage.transaction(async tx=>{
    const last=await tx.get('editor-budget');
    const b=last?.day===day?last:{day,used:0};
    range=sizeFor(item,excerpt,decision,b,now,force);
    if(!range||b.used>=limits.attempts||(b.published||0)>=limits.posts)return false;
    const {hold}=range;
    await tx.put('editor-budget',{...b,used:b.used+1,spent:(b.spent||0)+hold});return true;
   });
   if(!allowed){checks.push('daily-stop');break}
   attempted={...range};range.essence=await storage.get('learner-essence')||null;
   try{selected={...item,residents:await compose(ai,item.headline,excerpt,(cost,input,output)=>Object.assign(attempted,{cost,input,output}),range)};attempted.count=selected.residents.length+1}
   catch(e){checks.push(['length','sequence','content','duplicate','quote','too-long','anchor','dialogue','dialogue-repeat','dialogue-no-return','dialogue-speakers','dialogue-refs','dialogue-question-run','dialogue-padding','dialogue-bland','empty'].includes(e.message)||/^length-\d+$/.test(e.message)?e.message:'generation-failed:'+String(e.name||'Error').slice(0,30)+':'+String(e.message||'').replace(/[^\w .:-]/g,'').slice(0,60))}
   break;
  }

 }
 await storage.transaction(async tx=>{
  if(((await tx.get('topics-state'))?.next||0)!==state.next)return;
  if(attempted){
   const b=await tx.get('editor-budget');
   if(b?.day===day)await tx.put('editor-budget',{...b,spent:b.spent-attempted.hold+(attempted.cost||attempted.hold),last:attempted,published:(b.published||0)+Number(!!selected)});
  }
  let recent=state.recent;
  if(selected){
   const t={...selected,id:String(now),created:now};
   await tx.put('topic:'+t.id,t);
   history.unshift({id:t.id,created:now,kind:t.kind,source:t.source});
   recent=[t,...recent].slice(0,30).map(x=>edition(x,true));
  }
  const failures=selected?0:Math.min(4,(state.failures??(state.checks?.includes('matched')&&state.retry?1:0))+Number(!!attempted));
  const backoff=checks.includes('daily-stop')?reset:selected?0:now+(attempted?[0,5,15,30,60][failures]*60000:hour/4);
  const next=backoff||now+minutes*60000;
  const outcome=selected?'published':checks.includes('daily-stop')?'budget-wait':checks.includes('generation-failed')?'error':'screened-out';
  const decision={at:now,outcome,reason:checks.join(',')||(selected?'ok':'no-candidates'),next};
  await tx.put('topics-state',{version:4,failures,redone:!!redo&&!selected,cadence,recent,history:history.slice(0,72),checked:now,checks,next,retry:backoff,decision,skipped:[...[...skip].filter(u=>!skipped.includes(u)),...skipped].slice(-12)});
 });
}
