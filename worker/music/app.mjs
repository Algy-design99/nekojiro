import {defer,choose,diversify} from './discovery.mjs';
import {reference,authentic,excluded} from './identity.mjs';
import {variant} from './quality.mjs';
import {report} from './quality.mjs';
import {Library} from './library.mjs';
import {pack,rank} from './rank.mjs';
import {decide} from './adaptive.mjs';
import {norm,artistTerm,derivative} from './match.mjs';
import base from './base.mjs';

const origin='https://algy-design99.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};
const respond=(x,status=200)=>Response.json(x,{headers,status});
const day=()=>Math.floor(Date.now()/86400000);
const limit=1000;
const scenes=[
 ['夜のドライブ','夜の高速道路を一人で走りながら聴く、都会の灯りと疾走感'],
 ['切ないバラード','別れを思い出して泣きたい、悲しい時にそっと寄り添う音楽'],
 ['明るい朝','起きたら気持ちを切り替えたい、晴れた朝の通学と出勤'],
 ['静かでゆっくり','寝る前のリラックス、疲れた心を休めてまどろむ静けさ'],
 ['仕事に集中','勉強や読書を邪魔しない、作業に没頭できる歌なしのBGM'],
 ['激しい筋トレ','スポーツで体を追い込む、闘志をかき立てる力強いビート'],
 ['踊れる','パーティーで仲間と踊りたい、自然に体が動くグルーヴ'],
 ['雨の日のアコースティック','雨音を聞きながらカフェで過ごす午後、柔らかい生楽器'],
 ['切なくて速い','胸が締め付けられるのに走り出したい、疾走感のある失恋曲'],
 ['夕暮れの帰り道','夕焼けの車窓、懐かしい街や昔の友人を思い出す帰り道'],
 ['楽しいドライブ','快晴の海沿いで窓を開けて走る開放的な休日のドライブ'],
 ['明るく盛り上がる','仲間と大合唱して盛り上がる、落ち込んだ気持ちを吹き飛ばす']
];
const idOK=x=>typeof x==='string'&&/^[a-zA-Z0-9]{22}$/.test(x);
import {uuid,titleOK} from './validate.mjs';
export {validate} from './validate.mjs';
import {retryAt,install,supply,recover,alarm} from './supply.mjs';
export default {async fetch(req,env){
 const path=new URL(req.url).pathname;
 if(['/catalog','/status','/seeds','/health'].includes(path)&&req.method==='GET'){
 const stub=env.MUSIC.get(env.MUSIC.idFromName('collection-v1'));
 return stub.fetch('https://music.local'+path);
 }
 if(req.headers.get('Origin')!==origin)return new Response(null,{status:403});
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST'||!['/search','/event'].includes(path)||Number(req.headers.get('content-length'))>1600)return respond({},400);
 try{
 const text=await req.text();if(text.length>650)return respond({},400);
 const x=JSON.parse(text);
 if(new URL(req.url).searchParams.get('neko_measure')==='off')x.measure=false;
 if(path==='/search'&&!(idOK(x.seed)||typeof x.q==='string'&&x.q.trim()&&x.q.length<=140&&!/[\x00-\x1f]/.test(x.q)))return respond({},400);
 if(path==='/event'&&(!uuid(x.ticket)||!(x.event==='view'||idOK(x.event))))return respond({},400);
 const stub=env.MUSIC.get(env.MUSIC.idFromName('collection-v1'));
 const response=await stub.fetch('https://music.local'+path,{method:'POST',body:JSON.stringify(x)});
 return new Response(response.body,{status:response.status,headers:{...headers,'Content-Type':'application/json'}});
 }catch{return respond({},503)}
}};
export class MusicLibrary{
 constructor(ctx,env){
 this.storage=ctx.storage;this.ai=env.AI;this.reads=0;this.writes=0;this.sql=ctx.storage.sql;
 this.db('CREATE TABLE IF NOT EXISTS tracks(sp TEXT PRIMARY KEY, data TEXT NOT NULL) WITHOUT ROWID');
 this.db('CREATE TABLE IF NOT EXISTS state(k TEXT PRIMARY KEY,v TEXT) WITHOUT ROWID');
 this.db('CREATE TABLE IF NOT EXISTS counts(day INTEGER,scene TEXT,sp TEXT,pos INTEGER,shows INTEGER,opens INTEGER,PRIMARY KEY(day,scene,sp,pos)) WITHOUT ROWID');

 this.db('CREATE TABLE IF NOT EXISTS pending(id TEXT PRIMARY KEY,data TEXT) WITHOUT ROWID');
 this.pending=new Map(this.db('SELECT id,data FROM pending').map(x=>[x.id,JSON.parse(x.data)]));
 for(const t of base)if(this.pending.delete(t.id))this.db('DELETE FROM pending WHERE id=?',t.id);
 this.budgetDay=day();
 const meter=JSON.parse(this.get('meter')||'{}');
 if(meter.day===this.budgetDay){this.reads+=meter.r;this.writes+=meter.w}
 this.rows=new Library(this,base);
 this.db('CREATE INDEX IF NOT EXISTS counts_lookup ON counts(scene,sp,day)');
 this.nextApple=Number(this.get("appleBlock")||0);this.volatile=new Map();this.recent=new Map();this.tickets=new Map();this.blocked=0;this.aiPause=0;
 }
 db(...a){
 const cur=this.sql.exec(...a),rows=cur.toArray();
 this.reads+=cur.rowsRead??rows.length;this.writes+=cur.rowsWritten??0;return rows;
 }
 room(){return this.writes<50000&&(this.sql.databaseSize??0)<720000000}
 get(k){return this.db('SELECT v FROM state WHERE k=?',k)[0]?.v}
 set(k,v){this.db('INSERT OR REPLACE INTO state VALUES(?,?)',k,String(v))}
 install(t){return install.call(this,t)}
 recover(batch){return recover.call(this,batch)}
 alarm(){return alarm.call(this)}
 resetMeter(){if(day()!==this.budgetDay){this.budgetDay=day();this.reads=this.writes=0}}
 saveMeter(){this.set('meter',JSON.stringify({day:this.budgetDay,r:this.reads,w:this.writes+2}))}
 count(provider,status){
 const date=new Date().toISOString().slice(0,10);
 const daily=JSON.parse(this.get('operations')||'{}');
 for(const k of Object.keys(daily))if(k<new Date(Date.now()-6*86400000).toISOString().slice(0,10))delete daily[k];
 const stats=(daily[date]??={});
 const item=(stats[provider]??={calls:0,failures:0,limited:0});
 item.calls++;if(status<200||status>=300)item.failures++;if(status===429)item.limited++;
 this.set('operations',JSON.stringify(daily));
 }
 async remote(path){
 if(Date.now()<this.blocked)throw Error('pause');
 const slot=Math.max(Date.now(),this.nextCall||0);
 if(slot>Date.now()+3500)throw Error('pause');
 this.nextCall=slot+3000;
 if(slot>Date.now())await new Promise(r=>setTimeout(r,slot-Date.now()));
 if(Date.now()<this.blocked)throw Error('pause');
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),5500);
 let res;
 try{res=await fetch('https://api.reccobeats.com/v1/'+path,{headers:{Accept:'application/json','User-Agent':'NekojiroMusic/1.0 (+https://algy-design99.github.io/nekojiro/music/)'},redirect:'manual',signal:ctl.signal})}
 finally{clearTimeout(timeout);this.count('recco',res?.status??0)}
 if(res.status===429){
 const strikes=Number(this.get('strikes')||0);
 this.blocked=retryAt(res.headers.get('retry-after'),strikes);
 this.set('strikes',strikes+1);this.set('blocked',this.blocked);
 const stage=path.split('?')[0].replace(/artist\/[^/]+\/track/,'artist/tracks');
 throw Error('provider-429-'+stage);
 }
 if(res.ok&&this.blocked){this.set('strikes',0);this.set('blocked',0);this.blocked=0}
 if(res.status===400)return [];
 if(!res.ok)throw Error('provider-'+res.status);
 const j=await res.json();if(!Array.isArray(j.content))throw Error('invalid');
 return j.content;
 }
 async scene(q){
 if(this.aiPause>Date.now())return;
 try{
 if(!this.matrix){
 let data=this.get('scenes1');
 if(!data){
 const r=await this.ai.run('@cf/baai/bge-m3',{text:scenes.map(x=>x[1]),truncate_inputs:true});
 if(r.data.length!==scenes.length)throw Error('size');
 data=JSON.stringify(r.data.map(v=>[...pack(v)]));this.set('scenes1',data);
 }
 this.matrix=Int8Array.from(JSON.parse(data).flat());
 }
 const r=await this.ai.run('@cf/baai/bge-m3',{text:[q],truncate_inputs:true});
 const hit=rank(this.matrix,pack(r.data[0]),scenes.map(x=>x[0]));
 if(hit.score>=.41)return hit.ids[0];
 }catch{this.aiPause=Date.now()+60000}
 }
 async apple(term,strict){
 if(!term||!norm(term)||Date.now()<this.nextApple||this.pending.size>=1000)return 0;
 this.nextApple=Date.now()+5000;
 const u='https://itunes.apple.com/search?media=music&entity=song&country=jp&limit=10&term='+encodeURIComponent(term);
 const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),4000);
 let r;
 try{r=await fetch(u,{headers:{Accept:'application/json','User-Agent':'NekojiroMusic/1.0 (+https://algy-design99.github.io/nekojiro/music/)'},signal:ctl.signal,redirect:'manual'})}finally{clearTimeout(timer);this.count('apple',r?.status??0)}
 if(r.status===429){
 this.nextApple=retryAt(r.headers.get('retry-after'),Number(this.get('appleStrikes')||0));
 this.set('appleStrikes',Number(this.get('appleStrikes')||0)+1);this.set('appleBlock',this.nextApple);
 }else if(r.ok&&this.get('appleBlock')){this.set('appleStrikes',0);this.set('appleBlock',0)}
 if(!r.ok)throw Error('apple-'+r.status);
 const data=await r.json();
 const seen=new Set([...this.pending.values()].map(t=>norm(t.title)+'/'+norm(t.artist)));
 let n=0;
 for(const hit of data.results||[]){
 const {trackName:title,artistName:artist}=hit,id=String(hit.trackId);
 if(!/^\d+$/.test(id)||!titleOK(title)||!titleOK(artist)||this.pending.has(id))continue;
 const key=norm(title)+'/'+norm(artist);
 if(!this.room()||this.rows.known(key)||seen.has(key)||!(strict?norm(title)===norm(term):key.includes(norm(term))))continue;
 const t={id,title,artist};if(derivative(t))continue;
 this.db('INSERT OR REPLACE INTO pending VALUES(?,?)',id,JSON.stringify(t));
 this.pending.set(id,t);seen.add(key);
 if(++n>=4||this.pending.size>=1000)break;
 }
 return n;
 }
 async expand(q,similar,artist,verified){
 let incoming=[];
 if(verified){incoming=(await this.remote('artist/'+verified.id+'/track?size=10')).filter(h=>h.artists?.some(x=>x.id===verified.id))}
 else if(similar){
 const {sp,bpm,f}=similar;
 incoming=await this.remote('track/recommendation?size=10&seeds='+sp+'&tempo='+bpm+'&energy='+f[0]/100+'&valence='+f[1]/100);
 }else{
 const term=encodeURIComponent(artistTerm(q));
 const hits=artist||reference(artistTerm(q))?[]:await this.remote('track/search?searchText='+term);
 incoming=hits.filter(h=>titleOK(h.trackTitle)&&norm(h.trackTitle).includes(norm(q)));
 incoming=incoming.filter(h=>!derivative({title:h.trackTitle,artist:h.artists?.map(x=>x.name).join(' ')}));
 if(artist||artistTerm(q)!==q||(!incoming.some(h=>norm(h.trackTitle)===norm(q))&&artist!==false)){
 const rid=reference(artistTerm(q));
 const artists=await this.remote(rid?'artist?ids='+rid:'artist/search?searchText='+term);
 const matches=artists.filter(a=>uuid(a.id)&&authentic(a)&&norm(a.name)===norm(artistTerm(q)));
 const a=matches.length===1?matches[0]:null;
 if(a)incoming=(await this.remote('artist/'+a.id+'/track?size=10')).filter(h=>h.artists?.some(x=>x.id===a.id));
 }
 }
 if(!similar){
 for(const h of incoming.slice(0,20)){
 const old=this.rows.get(h.href?.split('/').pop());
 if(!old||!this.room()||!Number.isFinite(h.popularity)||old.popularity===h.popularity||!old.id.startsWith('sp-'))continue;
 old.popularity=h.popularity;
 this.db('UPDATE tracks SET data=? WHERE sp=?',JSON.stringify(old),old.sp);
 }
 }
 const fresh=choose(incoming.filter(h=>titleOK(h.trackTitle))).filter(h=>uuid(h.id)&&typeof h.href==='string'&&!this.rows.getIndexed(h.href.split('/').pop())).slice(0,8);
 if(!fresh.length)return 0;
 return this.recover(fresh);
 }
 event({ticket,event}){
 const t=this.tickets.get(ticket);
 if(!t||Date.now()>t.until)return respond({recorded:false});
 if(event==='view'&&!t.view){
 t.view=true;
 t.ids.forEach((sp,j)=>this.db('INSERT INTO counts VALUES(?,?,?,?,1,0) ON CONFLICT DO UPDATE SET shows=shows+1',t.day,t.group,sp,j+1));
 }else if(t.view&&t.ids.includes(event)){
 this.db('UPDATE counts SET opens=opens+1 WHERE day=? AND scene=? AND sp=? AND pos=?',t.day,t.group,event,t.ids.indexOf(event)+1);
 this.tickets.delete(ticket);
 }else return respond({recorded:false});
 return respond({recorded:true});
 }
 personalize(group,items,measure){
 if(!items.length||!measure)return null;
 const history=[];
 for(const x of this.db('SELECT * FROM counts WHERE scene=? AND sp IN (?,?,?,?,?) AND day>=? AND day<? LIMIT 700',group,...items.map(t=>t.sp).concat(Array(5).fill('')).slice(0,5),day()-28,day())){
 for(const event of ['view','click','arrival','read'])history.push({day:x.day,target:x.sp,position:x.pos,event,total:event==='view'?x.shows:x.opens});
 }
 // The research policy uses a completed outcome. Music measures outbound clicks only.
 if(Math.random()>=.2&&history.length){
 const {swap}=decide(items.map(t=>[t.sp]),history);
 if(swap>0)[items[swap],items[swap-1]]=[items[swap-1],items[swap]];
 }
 const ticket=crypto.randomUUID();
 if(this.tickets.size>=300)this.tickets.delete(this.tickets.keys().next().value);
 this.tickets.set(ticket,{ids:items.map(t=>t.sp),day:day(),group,until:Date.now()+900000});
 return ticket;
 }
 async fetch(req){
 if(new URL(req.url).pathname==='/seeds'){
 // One rotating daily sample of public song IDs, independent of listener activity.
 if(!this.seeds||this.seeds.day!==day()){
 const n=this.rows.size;
 const ids=Array.from({length:Math.min(8,n)},(_,i)=>1+((day()*8+i)%n));
 this.seeds={day:day(),values:this.rows.load(ids).map(t=>t.sp).sort()};
 }
 return Response.json(this.seeds.values,{headers:{'Cache-Control':'public,max-age=3600'}});
 }
 if(new URL(req.url).pathname==='/health'){
 // Read-only status for the watchdog. No query text is stored or returned.
 const used=Number(this.get('day'))===day()?Number(this.get('used')||0):0;
 return Response.json({ok:true,service:'nekojiro-music-search',used,limit,tracks:this.rows.size,pending:this.pending.size},{headers:{'Cache-Control':'no-store'}});
 }
 if(new URL(req.url).pathname==='/status')return report.call(this);
 if(new URL(req.url).pathname==='/catalog')return Response.json([...this.pending.keys()].sort(),{headers:{'Cache-Control':'public,max-age=3600'}});
 this.resetMeter();
 if(this.reads>=2000000||this.writes>=60000)return respond({},503);
 try{return await this.process(req)}
 finally{this.saveMeter()}
 }
 async process(req){
 const x=await req.json();
 if(new URL(req.url).pathname==='/event')return this.event(x);
 const q=typeof x.q==='string'?artistTerm(x.q.trim()):'',seed=this.rows.get(x.seed);
 if(x.seed&&!seed)return respond({},404);
 const today=day();
 if(this.today!==today){
 this.used=Number(this.get('day'))===today?Number(this.get('used')||0):0;
 if(!this.used){this.set('used',0);this.set('day',today)}
 this.blocked=Number(this.get('blocked')||0);
 if(this.room())this.db('DELETE FROM counts WHERE day<?',today-28);
 this.today=today;
 }
 const allowed=this.used<limit&&this.room();
 const preview=x.preview===true&&x.measure===false;
 if(allowed)this.set('used',++this.used);
 const find=(q,seed)=>this.rows.find(q,seed,Array.from(this.pending.values()));
 const local=find(q,seed);
 let semantic,external=allowed?'ok':this.room()?'daily':'budget',added=0;
 const exact=!seed&&local.type==='name'&&local.items.some(t=>[t.title,t.artist].some(v=>norm(v)===norm(q)));
 const prose=/聴|曲が|音楽|気分|したい|とき|時に|感じ|ながら|向け|たいな|に合う|雰囲気/.test(q);
 const indirect=!local.items.length&&/[ぁ-ん]/.test(q)&&/たい|とき|気分|気持ち|直後|ような|込んだ|止まらない|のBGM|の日|する時間/.test(q);
 if(allowed&&!seed&&!exact&&(indirect||local.type==='mood'||prose||/た日の|場面|気持ち|時の|心を|景色|雰囲気|ひと息|一息|沁み|思い出/.test(q)))semantic=await this.scene(q);
 const query=semantic&&local.type==='name'&&!local.items.length?semantic:q;
 const before=query===q?local:find(query,seed);
 const mode=before.type;
 const lead=seed||(mode==='mood'?before.items[this.used%Math.min(4,before.items.length)]:null);
 if(preview)external='preview';else if(allowed&&exact&&before.items.length)external='cached';else if(allowed){
 for(const [k,expiry] of this.recent)if(expiry<Date.now())this.recent.delete(k);
 const cacheKey=seed?.sp||norm(query);
 if(this.recent.get(cacheKey)>Date.now())external='cached';
 else if((added=supply.call(this,query,seed,mode)))external='reserve';
 else if(this.running||this.blocked>Date.now()||Date.now()<this.next)external='busy';
 else{
 this.running=true;this.next=Date.now()+3000;
 try{
 if(!seed&&!exact&&!prose&&mode==='mood'&&query===q&&q.length<=24&&before.labels.length===1)added=await this.expand(q,null,false);
 if(!added)added=await this.expand(q,lead,local.items.some(t=>norm(t.artist)===norm(q))||undefined);

 }catch(e){external=e.message==='pause'?'busy':/^provider-\d+[-a-z/]*$/.test(e.message)?e.message:'unavailable-'+e.name+'-'+(e.stack?.match(/app.mjs:(\d+)/)?.[1]||'0')}
 finally{this.running=false}
 }
 if(added||external==='ok'&&before.items.length){
 if(this.recent.size>=128)this.recent.delete(this.recent.keys().next().value);
 this.recent.set(cacheKey,Date.now()+600000);
 }
 }
 let pending=0,fallback;
 if(!preview&&allowed&&this.room()&&!added&&external!=='cached'&&!before.items.length&&this.pending.size<1000){
 const couldBeTitle=query===q&&!seed&&!prose&&mode==='mood'&&q.length<=24&&before.labels.length===1;
 const name=mode==='name'||couldBeTitle;
 if(!(Date.now()<this.nextApple))try{pending=await this.apple(name?q:lead?.artist,couldBeTitle);fallback='checked'}catch(e){fallback=/^apple-\d+$/.test(e.message)?e.message:e.name}
 }
 const deferred=!preview&&allowed&&!added&&!pending&&!seed&&!prose&&mode==='name'&&!before.items.length&&external!=='ok'&&external!=='cached'?await defer(this,q):false;
 const result=added||pending?find(query,seed):before;
 result.items=result.items.filter(t=>!excluded.has(t.sp));
 if(result.type==='name'&&result.items.length>1)result.items.sort((a,b)=>Number(!!b.f)-Number(!!a.f)||Number(variant(a))-Number(variant(b))||Number(/^\d+$/.test(b.id))-Number(/^\d+$/.test(a.id))||(b.popularity||0)-(a.popularity||0));
 if(result.type==='name'){
 const seen=new Set();
 result.items=result.items.filter(t=>{const id=norm(t.title)+'/'+norm(t.artist);if(seen.has(id))return false;seen.add(id);return true});
 }
 if(semantic&&result.type==='mood'&&query===q){
 const other=find(semantic).items;
 const ranks=new Map(other.slice(0,30).map((t,i)=>[t.sp,i]));
 result.items=result.items.map((t,i)=>[t,i+.15*(ranks.get(t.sp)??30)]).sort((a,b)=>a[1]-b[1]).map(r=>r[0]);
 }
 const group=seed?'seed:'+seed.sp:result.type==='mood'?result.labels.join('|'):'';
 const recent=new Set(x.measure===true&&Array.isArray(x.recent)?x.recent.slice(0,5).filter(idOK):[]);
 const items=(group?diversify(result.items,seed,recent):result.items).slice(0,5);
 const ticket=group?this.personalize(group,items,x.measure===true):null;
 return respond({deferred,type:result.type,labels:result.labels,items,ticket,semantic,added,pending,fallback,waiting:this.pending.size,external,total:this.rows.size,stored:seed?true:local.items.some(t=>t.id.startsWith('sp-'))});
 }
}
