import {excluded} from './identity.mjs';
import {norm,derivative} from './match.mjs';
export const variant=t=>/(?:\blive (?:at|from|version|in|on)|[（(－-]\s*live\b|ライブ版|ライヴ版|\btour 20\d\d)/i.test(t.title);
export function issues(t){
 const out=[];
 if(derivative(t)||/\bcover\b|カバー版/i.test(t.title))out.push('cover');
 if(variant(t))out.push('live');
 if(!/^[a-zA-Z0-9]{22}$/.test(t.sp)||!Array.isArray(t.f)||t.f.length!==5||!t.f.every(n=>Number.isInteger(n)&&n>=0&&n<=100)||!Number.isInteger(t.bpm)||t.bpm<30||t.bpm>300)out.push('invalid');
 return out;
}
export function audit(rows){
 const ids=new Map(),names=new Map(),artists=new Map(),counts={checked:rows.length,live:0,cover:0,invalid:0,duplicate:0,conflict:0,ambiguous:0};
 for(const t of rows){
 for(const flag of issues(t))counts[flag]++;
 const k=norm(t.title)+'/'+norm(t.artist),sig=JSON.stringify([t.bpm,t.f]);
 if(ids.has(t.sp)||names.has(k))counts.duplicate++;
 if(ids.has(t.sp)&&ids.get(t.sp)!==sig||names.has(k)&&names.get(k)!==sig)counts.conflict++;
 ids.set(t.sp,sig);names.set(k,sig);
 for(const a of t.artist.split(', ')){
 const key=norm(a);
 if(artists.has(key)&&artists.get(key)!==a)counts.ambiguous++;
 else artists.set(key,a);
 }
 }
 return counts;
}
// Daily bounded walk of the search index. Check the stored features against the actual ranker input.
export function patrol(owner,day){
 const size=owner.rows.size;
 const old=JSON.parse(owner.get('patrol1')||'{}');
 if(!size||old.day===day||!owner.room()||owner.reads>=1995000)return old;
 const start=old.next&&old.next<=size?old.next:1;
 const end=Math.min(size,start+511);
 const rows=owner.db('SELECT n,data FROM directory JOIN tracks USING(sp) WHERE n BETWEEN ? AND ? ORDER BY n',start,end);
 const block=owner.db('SELECT features FROM audio WHERE page=?',(start-1)>>9)[0];
 const values=block?new Uint16Array(new Uint8Array(block.features).buffer):[];
 const list=rows.map(r=>JSON.parse(r.data));
 let mismatch=0;
 rows.forEach(({n},i)=>{
  const t=list[i],offset=((n-1)%512)*6;
  if([t.bpm,...(t.f||[])].some((v,k)=>values[offset+k]!==v))mismatch++;
 });
 const result={day,start,end,next:end===size?1:end+1,missing:end-start+1-list.length,mismatch,...audit(list)};
 owner.set('patrol1',JSON.stringify(result));
 return result;
}
export function report(){
 this.resetMeter();
 const size=this.rows.size;
 const scan=patrol(this,Math.floor(Date.now()/86400000));
 if(!this.snapshot||this.snapshot.size!==size&&Date.now()-this.snapshotAt>60000){
 this.snapshotAt=Date.now();
 const sample=this.db('SELECT data FROM tracks LIMIT 512').map(r=>JSON.parse(r.data));
 const active=this.db('SELECT data FROM directory JOIN tracks USING(sp) LIMIT 512').map(r=>JSON.parse(r.data)).filter(t=>!excluded.has(t.sp));
 this.snapshot={size,audit:audit(sample),active:audit(active)};
 }
 return Response.json({...this.snapshot,size,artistJobs:JSON.parse(this.get("artistJobs")||"[]").length,waiting:this.pending.size,featuresQueued:JSON.parse(this.get('audioQueue')||'[]').length,
 release:'__MUSIC_RELEASE__',patrol:scan,daily:JSON.parse(this.get('operations')||'{}')},{headers:{'Cache-Control':'no-store'}});
}
