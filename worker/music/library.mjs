import {search,norm,artistTerm,derivative,profile} from './match.mjs';
const PAGE=512, WIDTH=6;
const key=t=>norm(t.title)+'/'+norm(t.artist);
const decode=row=>row&&JSON.parse(row.data);
const prefixes=t=>{
 const parts=new Set();
 for(const name of [t.title+t.artist,t.artist+t.title]){
  const s=[...norm(name)];
  for(let i=0;i<s.length;i++)parts.add(s.slice(i,i+8).join(''));
 }
 return [...parts];
};
export class Library{
 constructor(owner,base){
  this.db=owner.db.bind(owner);
  this.atomic=fn=>owner.storage.transactionSync?owner.storage.transactionSync(fn):fn();
  this.cache=new Map();
  this.db('CREATE TABLE IF NOT EXISTS directory(n INTEGER PRIMARY KEY,sp TEXT UNIQUE,k TEXT UNIQUE,title TEXT,artist TEXT)');
  this.db('CREATE INDEX IF NOT EXISTS byTitle ON directory(title)');
  this.db('CREATE INDEX IF NOT EXISTS byArtist ON directory(artist)');
  this.db('CREATE TABLE IF NOT EXISTS terms(prefix TEXT,n INTEGER,PRIMARY KEY(prefix,n)) WITHOUT ROWID');
  this.db('CREATE TABLE IF NOT EXISTS audio(page INTEGER PRIMARY KEY,features BLOB NOT NULL)');
  this.size=this.db('SELECT n FROM directory ORDER BY n DESC LIMIT 1')[0]?.n||0;
  // Existing collection-v1 tracks remain intact. Resume a partial index build safely.
  if(!owner.get('directory1')){
   for(const t of base)this.add(t);
   for(const row of this.db('SELECT data FROM tracks'))this.add(decode(row));
   owner.set('directory1',1);
  }
  const snapshot=base.map(t=>t.sp).join('.');
  if(owner.get('feed2')!==snapshot){
   for(const t of base){
    if(!owner.room())return;
    this.add(t);
   }
   owner.set('feed2',snapshot);
  }
 }
 get(sp){return sp&&decode(this.db('SELECT data FROM tracks WHERE sp=?',sp)[0])}
 known(k){return this.db('SELECT n FROM directory WHERE k=?',k).length>0}
 add(t){
  if(derivative(t)||this.getIndexed(t.sp)||this.known(key(t)))return false;
  const n=this.size+1,page=Math.floor((n-1)/PAGE),offset=(n-1)%PAGE;
  this.atomic(()=>{
   this.db('INSERT OR IGNORE INTO tracks VALUES(?,?)',t.sp,JSON.stringify(t));
   this.db('INSERT INTO directory VALUES(?,?,?,?,?)',n,t.sp,key(t),norm(t.title),norm(artistTerm(t.artist)));
   const terms=prefixes(t);
   for(let i=0;i<terms.length;i+=40){
    const batch=terms.slice(i,i+40);
    this.db('INSERT INTO terms VALUES '+batch.map(()=>'(?,?)').join(','),...batch.flatMap(s=>[s,n]));
   }
   const data=new Uint16Array(offset?new Uint8Array(this.db('SELECT features FROM audio WHERE page=?',page)[0].features).buffer:new ArrayBuffer(PAGE*WIDTH*2));
   data.set([t.bpm,...t.f],offset*WIDTH);
   this.db('INSERT OR REPLACE INTO audio VALUES(?,?)',page,new Uint8Array(data.buffer));
  });
  this.size=n;this.cache.clear();return true;
 }
 getIndexed(sp){return this.db('SELECT n FROM directory WHERE sp=?',sp).length>0}
 load(ids){
  if(!ids.length)return [];
  const rows=this.db('SELECT n,data FROM directory JOIN tracks USING(sp) WHERE n IN ('+ids.map(()=>'?').join(',')+')',...ids);
  const lookup=new Map(rows.map(r=>[r.n,decode(r)]));
  return ids.map(n=>lookup.get(n)).filter(Boolean);
 }
 nearest(target,seed){
  const cacheKey=JSON.stringify([target,seed?.sp]);
  if(this.cache.has(cacheKey))return this.cache.get(cacheKey);
  const skip=seed?this.db('SELECT n FROM directory WHERE sp=?',seed.sp)[0]?.n:0;
  const axes=Object.keys(target).map(k=>'bevdai'.indexOf(k)),values=Object.values(target);
  const best=[],scores=[];
  // Stream numeric pages only. Keep the best 30 in stable insertion order.
  for(let start=0;start*PAGE<this.size;start+=32){
   for(const {page,features} of this.db('SELECT page,features FROM audio WHERE page>=? AND page<?',start,start+32)){
    const a=new Uint16Array(new Uint8Array(features).buffer),count=Math.min(PAGE,this.size-page*PAGE);
    for(let i=0;i<count;i++){
     const n=page*PAGE+i+1,p=i*WIDTH;
     if(n===skip||(!seed&&((target.b===155&&a[p]<120)||(target.b===72&&a[p]>100)||(target.v===19&&a[p+2]>=55)||(target.v===88&&a[p+2]<55))))continue;
     let score=0;
     for(let j=0;j<axes.length;j++)score+=((a[p+axes[j]]-values[j])/(axes[j]?100:90))**2;
     if(scores.length===30&&score>=scores[29])continue;
     let at=scores.length;
     while(at&&scores[at-1]>score)at--;
     scores.splice(at,0,score);best.splice(at,0,n);
     if(best.length>30){best.pop();scores.pop()}
    }
   }
  }
  if(this.cache.size>=64)this.cache.delete(this.cache.keys().next().value);
  this.cache.set(cacheKey,best);return best;
 }
 find(input,seed,pending){
  const q=norm(artistTerm(input));
  if(!seed&&!q)return search([],input);
  const exact=seed?[]:this.db('SELECT n FROM directory WHERE title=? OR artist=? LIMIT 64',q,q).map(x=>x.n);
  const {target}=profile(q,seed);
  if(exact.length)return search(this.load(exact).concat(pending),input);
  if(!seed&&pending.some(t=>norm(t.title)===q||norm(artistTerm(t.artist))===q))return search(pending,input);
  if(Object.keys(target).length)return search(this.load(this.nearest(target,seed)),input,seed);
  const chars=[...q],prefix=chars.slice(0,8).join('');
  const ids=this.db('SELECT n FROM terms WHERE prefix>=? AND prefix<? LIMIT 80',prefix,prefix+String.fromCodePoint(0x10ffff)).map(x=>x.n);
  const result=search(this.load([...new Set(ids)]).concat(pending),input);
  if(!result.items.length&&ids.length===80&&chars.length>8){
   const tail=chars.slice(-8).join('');
   const extra=this.db('SELECT n FROM terms WHERE prefix=? LIMIT 80',tail).map(x=>x.n);
   return search(this.load(extra),input);
  }
  return result;
 }
}
