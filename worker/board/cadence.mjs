const hour=3600000,day=24*hour;
export const limits={attempts:80,posts:72,neurons:7000};
export function plan(now,history,pool,budget,report){
 const reasons=[];
 const valid=report&&Array.isArray(report.rows)&&Math.abs(now-report.at)<300000&&report.since<=now+60000&&!report.limited;
 const sites={gh:{views:0,replies:0},fc:{views:0,replies:0}};
 let hot=0,active=0,views=0,replies=0,reads=0,opens=0;
 const seen=new Set(),scores=new Map(),byId=new Map(history.map(t=>[t.id,t]));
 if(valid)for(const {s,k,a,n,hot:h} of report.rows){
  const site=sites[s];if(!site)continue;
  if(['home','open','newsOpen'].includes(k)){views+=n;site.views+=n;hot+=h}
  if(k==='reply'||k==='posted'){replies+=n;site.replies+=n;active+=h}
  if(k==='newsEngaged')reads+=n;
  if(k==='newsOpen')opens+=n;
  if(['newsOpen','newsEngaged','reply'].includes(k))seen.add(a);
  const t=byId.get(a);
  if(t?.kind&&k!=='open'&&k!=='posted')scores.set(t.kind,(scores.get(t.kind)||0)+Math.min(n,4)*(k==='reply'?3:k==='newsEngaged'?2:1));
 }
 const sample=valid?history.filter(t=>t.created>=Math.max(report.since,now-day)&&now-t.created>=hour):[];
 const unread=sample.filter(t=>!seen.has(t.id)).length;
 let minutes=20;
 const slow=(m,why)=>{minutes=Math.max(m,minutes);reasons.push(why)};
 if(!valid)slow(60,'no-data');
 if(views>=10||hot>=4||replies)slow(30,'visits');
 if(views>=60||hot>=15||replies>=3||active>=2||reads>=8)slow(60,'steady');
 if(replies>=10||active>=4)slow(120,'conversation');
 if(sample.length>=8&&unread/sample.length>=.75)slow(sample.length>=12&&unread/sample.length>=.9?120:60,'unread');
 if(pool.length&&pool.every(t=>now-Date.parse(t.published_at)>12*hour))slow(60,'older-news');
 const b=budget?.day===Math.floor(now/day)?budget:{};
 const used=b.used||0,spent=b.spent||0,published=b.published||0;
 if(used>=5&&published/used<.6)slow(published/used<.3?120:60,'quality');
 if(spent>=5600)slow(spent>=6300?120:60,'reserve');
 // Pace remaining attempts, including rejected output, over the remaining UTC day.
 if(used>=4){
  const slots=Math.min(limits.posts-published,Math.min(limits.attempts-used,(limits.neurons-spent)*used/Math.max(1,spent))*Math.max(.3,published/used));
  const need=(day-now%day)/60000/Math.max(1,slots);
  if(need>minutes)slow(need>60?120:need>30?60:30,'pace');
 }
 const stopped=spent>=limits.neurons||used>=limits.attempts||published>=limits.posts;
 if(!reasons.length)reasons.push('quiet');
 return {minutes,reasons,stopped,sites,views,replies,eligible:sample.length,unread,opens,reads,scores};
}
export function rank(pool,history,decision,now){
 const score=x=>{
  const demand=Math.min(3,(decision.scores.get(x.kind)||0)/3);
  const repeat=history.slice(0,4).reduce((n,t,i)=>n+(4-i)*((x.source===t.source?1:0)+(x.kind===t.kind?1:0)),0);
  return demand-repeat-(now-Date.parse(x.published_at))/(3*hour);
 };
 return [...pool].sort((a,b)=>score(b)-score(a));
}
export async function traffic(binding){
 if(!binding)return null;
 try{
  const r=await binding.get(binding.idFromName('board-v1')).fetch('https://internal/cadence',{signal:AbortSignal.timeout(3500)});
  return r.ok?await r.json():null;
 }catch{return null}
}
