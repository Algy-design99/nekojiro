import {norm,artistTerm} from './match.mjs';
import {reference,authentic,consistent} from './identity.mjs';
import {variant} from './quality.mjs';

const delay=120000;
export async function schedule(owner,at){
 if(!owner.storage.setAlarm)return;
 const current=await owner.storage.getAlarm?.();
 if(!current||at<current)await owner.storage.setAlarm(at);
}
export async function defer(owner,q){
 if(!owner.storage.setAlarm||q.length>70||!norm(q)||/[@:/]|\d{7}/.test(q))return false;
 const id=reference(artistTerm(q));
 if(id){
 const ids=JSON.parse(owner.get('artistJobs')||'[]');
 if(!ids.some(j=>j.id===id)&&ids.length<12){ids.push({id,tries:0});owner.set('artistJobs',JSON.stringify(ids))}
 }else{
 // No raw query in durable storage, including alarm payloads or diagnostic logs.
 if(owner.volatile.size>=12)return false;
 if(!owner.volatile.has(norm(q)))owner.volatile.set(norm(q),{q,tries:0,until:Date.now()+3600000});
 }
 await schedule(owner,Math.max(Date.now()+delay,owner.blocked||0));
 return true;
}
export async function resume(owner){
 const jobs=JSON.parse(owner.get('artistJobs')||'[]');
 for(const [k,v] of owner.volatile)if(v.until<=Date.now())owner.volatile.delete(k);
 if(!jobs.length&&!owner.volatile.size)return;
 const today=Math.floor(Date.now()/86400000);
 const used=Number(owner.get('day'))===today?Number(owner.get('used')||0):0;
 if(used>=1000){owner.volatile.clear();if(jobs.length)await schedule(owner,(today+1)*86400000+10000);return}
 if(owner.running){await schedule(owner,Date.now()+delay);return}
 owner.today=today;owner.used=used+1;owner.set('day',today);owner.set('used',owner.used);
 const job=jobs.shift()||owner.volatile.values().next().value;
 if(job.q)owner.volatile.delete(norm(job.q));
 owner.running=true;
 try{
 if(job.id){
 const artist=(await owner.remote('artist?ids='+job.id)).find(a=>a.href==='https://open.spotify.com/artist/'+job.id&&authentic(a));
 if(artist)await owner.expand(artist.name,null,true,artist);
 }else if(!owner.rows.find(job.q,null,[]).items.length)await owner.expand(job.q,null);
 }catch{
 if(++job.tries<4){
 if(job.id)jobs.push(job);
 else if(job.until>Date.now())owner.volatile.set(norm(job.q),job);
 }
 }finally{owner.running=false}
 if(job.id){
 const other=JSON.parse(owner.get('artistJobs')||'[]').filter(j=>j.id!==job.id&&!jobs.some(x=>x.id===j.id));
 owner.set('artistJobs',JSON.stringify(jobs.concat(other)));
 }
 if(jobs.length||owner.volatile.size)await schedule(owner,Math.max(Date.now()+delay,owner.blocked||0));
}
export function choose(hits){
 const seen=new Set();
 return hits.filter(consistent).sort((a,b)=>Number(variant({title:a.trackTitle}))-Number(variant({title:b.trackTitle}))||(b.popularity||0)-(a.popularity||0)).filter(h=>{
 const key=norm(h.trackTitle)+'/'+norm(h.artists.map(a=>a.name).join(', '));
 if(seen.has(key))return false;seen.add(key);return true;
 });
}
// Keep the best match. Where several tracks fit, limit repeated artists in the next four slots.
export function diversify(items,seed,recent=new Set()){
 const picked=[],rest=[],counts=new Map();
 const shortlist=items.slice(0,12);
 // Only use previous recommendations for this tab, preserve the strongest result.
 const tail=shortlist.slice(1).map((t,i)=>({t,score:i+(recent.has(t.sp)?4:0)+(variant(t)?1:0)})).sort((a,b)=>a.score-b.score).map(x=>x.t);
 for(const t of shortlist.length?[shortlist[0],...tail]:[]){
 const artist=norm(t.artist.split(', ')[0]);
 if(picked.length<5&&(counts.get(artist)||0)<(artist===norm(seed?.artist||'')?1:2)){
 picked.push(t);counts.set(artist,(counts.get(artist)||0)+1);
 }else rest.push(t);
 }
 return picked.concat(rest,items.slice(12));
}
