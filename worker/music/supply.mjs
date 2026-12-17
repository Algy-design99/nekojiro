import {resume,schedule} from './discovery.mjs';
import {excluded,consistent} from './identity.mjs';
import reserve from './reserve.mjs';
import {norm,search,derivative} from './match.mjs';
import {validate} from './validate.mjs';
const identity=t=>norm(t.title)+'/'+norm(t.artist);
export function retryAt(header,strikes,now=Date.now()){
 const delay=Number(header);
 const requested=Number.isFinite(delay)?now+delay*1000:Date.parse(header)||0;
 return Math.max(requested,now+90000*2**Math.min(5,strikes));
}
export function install(t){
 if(!t||excluded.has(t.sp)||!this.room()||!this.rows.add(t))return false;
 const ik=identity(t);
 for(const [id,old] of this.pending)if(ik===identity(old)){
 this.db('DELETE FROM pending WHERE id=?',id);this.pending.delete(id);
 }
 return true;
}
export function supply(query,seed,mode){
 const candidates=search(reserve,query,seed);
 if(candidates.type==='name')candidates.items.sort((a,b)=>b.popularity-a.popularity);
 if(mode==='name'&&candidates.type!=='name')return 0;
 let added=0;
 for(const t of candidates.items.slice(0,16)){
 if(this.install(t)&&++added===3)break;
 }
 return added;
}
export async function recover(batch,attempt=0){
 try{
 const features=await this.remote('audio-features?ids='+batch.map(h=>h.id).join(','));
 let added=0;
 for(const h of batch)if(consistent(h)&&this.install(validate(h,features.find(a=>a.id===h.id))))added++;
 return added;
 }catch(e){
 // Keep only provider records, never user queries. Retry in the same Durable Object.
 if(attempt<5&&this.room()&&this.storage.setAlarm){
 const queue=JSON.parse(this.get('audioQueue')||'[]');
 const ids=new Set(queue.flatMap(x=>x.batch.map(h=>h.id)));
 const clean=batch.filter(h=>!ids.has(h.id)&&h.trackTitle?.length<=200&&h.artists?.length<=12&&h.artists.every(a=>a.name?.length<=200)&&!derivative({title:h.trackTitle,artist:h.artists.map(a=>a.name).join(', ')}))
 .map(({id,href,trackTitle,popularity,artists})=>({id,href,trackTitle,popularity,artists:artists.map(a=>({name:a.name,...(a.href?{href:a.href}:{})}))}));
 if(clean.length&&queue.length<12){
 queue.push({batch:clean,attempt:attempt+1});
 this.set('audioQueue',JSON.stringify(queue));
 await schedule(this,Math.max(Date.now()+120000,this.blocked||0));
 }
 }
 throw e;
 }
}
export async function alarm(){
 this.resetMeter();
 const later=async ms=>this.storage.setAlarm(Math.max(Date.now()+ms,this.blocked||0));
 if(!this.room()||this.reads>=1900000)return later(3600000);
 this.blocked=Number(this.get('blocked')||0);
 if(this.blocked>Date.now())return later(120000);
 const queue=JSON.parse(this.get('audioQueue')||'[]');
 if(!queue.length){await resume(this);this.saveMeter();return}
 const job=queue.shift();
 this.set('audioQueue',JSON.stringify(queue));
 try{await this.recover(job.batch,job.attempt)}catch{}
 if(JSON.parse(this.get('audioQueue')||'[]').length||this.volatile.size||JSON.parse(this.get('artistJobs')||'[]').length)await later(120000);
 this.saveMeter();
}
