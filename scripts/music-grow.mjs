// Daily public catalogue expansion. No listener identifiers, free text or search logs.
import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
import {norm,derivative} from '../music/match.mjs';
import {consistent,authentic,excluded} from '../worker/music/identity.mjs';
import {validate} from '../worker/music/validate.mjs';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const file='worker/music/branches.json', refs=read('worker/music/identities.json');
const state=read(file),today=Math.floor(Date.now()/86400000);
const base=read('music/tracks.json'),known=new Set([...base,...state.feed].map(t=>t.sp));
const names=new Set([...base,...state.feed].map(t=>norm(t.title)+'/'+norm(t.artist)));
const valid=x=>typeof x==='string'&&/^[A-Za-z0-9]{22}$/.test(x);
function enqueue(id,name,via='catalogue'){
 if(!valid(id))return;
 const old=state.jobs.find(j=>j.id===id);
 if(old){if(name&&!old.name)old.name=name;return}
 if(state.jobs.length>=600){const stale=state.jobs.findIndex(j=>j.due>today+14&&!Object.values(refs).some(r=>r.id===j.id));if(stale<0)return;state.jobs.splice(stale,1)}
 state.jobs.push({id,name,via,page:0,due:today});
}
const save=()=>fs.writeFileSync(file,JSON.stringify(state,null,1)+'\n');
const stats={calls:0,failures:0,limited:0,linked:0,added:0};
const finish=()=>{if(process.env.GITHUB_OUTPUT)fs.appendFileSync(process.env.GITHUB_OUTPUT,'paused='+(state.resume>Date.now())+'\n')};
let next=0;
async function api(path){
 await wait(Math.max(0,next-Date.now()));next=Date.now()+4000;
 stats.calls++;
 const r=await fetch('https://api.reccobeats.com/v1/'+path,{signal:AbortSignal.timeout(12000)}).catch(e=>{stats.failures++;throw e});
 if(!r.ok)stats.failures++;
 if(r.status===429){
 stats.limited++;
 const h=r.headers.get('retry-after');
 state.resume=Math.max(Date.now()+120000,Number(h)?Date.now()+Number(h)*1000:Date.parse(h)||0);
 }
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.json();
}
if(state.resume>Date.now()||state.day===today){
 const outcome=state.resume>Date.now()?'api-limited':'already-ran';
 if(state.lastAttempt?.day!==today||outcome==='api-limited')state.lastAttempt={day:today,at:new Date().toISOString(),outcome,added:0,calls:0,failures:0,limited:outcome==='api-limited'?1:0,resume:state.resume||0};
 save();finish();console.log('Expansion already ran or paused');process.exit(0)}
for(const ref of Object.values(refs))enqueue(ref.id,ref.name);
let seeds=[];
try{
 const r=await fetch('https://nekojiro-music-search.conf-uyy.workers.dev/seeds?neko_measure=off',{signal:AbortSignal.timeout(7000)});
 if(r.ok)seeds=(await r.json()).filter(valid).slice(0,8);
}catch{}
const source=[...base,...state.feed, ...read('worker/music/reserve.json')];
for(let i=0;i<12;i++)seeds.push(source[(today*12+i)%source.length].sp);
const links=fs.existsSync('worker/music/links.json')?read('worker/music/links.json'):[];
const check=new Map();
for(let i=0;i<links.length&&check.size<5;i++){
 const {sp,id}=links[(today*5+i)%links.length];
 if(valid(sp)&&valid(id)&&!known.has(sp))check.set(sp,id);
}
try{
 const tracks=await api('track?ids='+[...new Set([...check.keys(),...seeds])].slice(0,20).join(','));
 for(const t of tracks.content||[])if(consistent(t)){
 const id=check.get(t.href?.split('/').pop());
 if(id&&!t.artists.some(a=>a.href==='https://open.spotify.com/artist/'+id))continue;
 if(id)stats.linked++;
 for(const a of t.artists)enqueue(a.href?.split('/').pop(),a.name,id?'wikidata':'catalogue');
 }
 const due=state.jobs.filter(j=>j.due<=today).sort((a,b)=>a.due-b.due);
 const fresh=due.filter(j=>!j.visited&&['collab','related','wikidata'].includes(j.via));
 const batch=[...new Set([...fresh.slice(0,2),...due])].slice(0,5);
 stats.batch=batch.map(j=>j.via||'catalogue');

 const artists=batch.length?(await api('artist?ids='+batch.map(j=>j.id).join(','))).content:[];
 for(const job of batch){
 const artist=artists.find(a=>a.href==='https://open.spotify.com/artist/'+job.id&&authentic(a));
 if(!artist){job.due=today+28;continue}
 job.name=artist.name;
 const page=await api('artist/'+artist.id+'/track?size=50&page='+job.page);
 const hits=page.content.filter(h=>consistent(h)&&h.artists.some(a=>a.id===artist.id)&&!known.has(h.href?.split('/').pop())&&!derivative({title:h.trackTitle,artist:artist.name})).sort((a,b)=>b.popularity-a.popularity).slice(0,8);
 let added=0;
 if(hits.length){
 const features=(await api('audio-features?ids='+hits.map(h=>h.id).join(','))).content;
 for(const hit of hits){
 const t=validate(hit,features.find(a=>a.id===hit.id));
 if(!t||excluded.has(t.sp)||derivative(t)||known.has(t.sp))continue;
 for(const a of hit.artists)enqueue(a.href?.split('/').pop(),a.name,'collab');
 const key=norm(t.title)+'/'+norm(t.artist);
 if(names.has(key))continue;
 names.add(key);known.add(t.sp);state.feed.push(t);added++;stats.added++;
 }
 }
 job.visited=true;
 job.page=job.page+1<page.totalPages?job.page+1:0;
 job.due=today+(job.page?3:28);
 state.jobs.splice(state.jobs.indexOf(job),1);state.jobs.push(job);
 state.feed=state.feed.slice(-240);
 console.log(artist.name,{added,page:job.page,jobs:state.jobs.length,feed:state.feed.length});save();
 }
 // Follow a new recording even when the performer has no collaborations.
 const seed=state.feed.at(-1)||source[today%source.length];
 if(seed&&valid(seed.sp)){
 const related=await api('track/recommendation?size=10&seeds='+seed.sp);
 for(const t of related.content||[])if(consistent(t)&&!derivative({title:t.trackTitle,artist:t.artists.map(a=>a.name).join(', ')})){
 for(const a of t.artists)enqueue(a.href?.split('/').pop(),a.name,'related');
 }
 }
 state.day=today;
}catch(e){stats.error=e.message;console.warn('Paused, preserving verified additions:',e.message)}
const outcome=stats.limited||state.resume>Date.now()?'api-limited':stats.error?'error':stats.added?'added':'exhausted';
state.lastAttempt={day:today,at:new Date().toISOString(),outcome,...stats,resume:state.resume||0};
state.last={day:today,...stats};console.log('Discovery HTTP',stats);finish();
save();
