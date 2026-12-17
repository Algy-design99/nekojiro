import {consistent,excluded} from '../worker/music/identity.mjs';
import {derivative,norm} from '../music/match.mjs';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
const file='music/tracks.json';
const old=JSON.parse(await readFile(file,'utf8').catch(e=>{if(e.code==='ENOENT')return '[]';throw e}));
const rows=new Map(old.map(t=>[t.id,t]));
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
let last=0,failed=0,checked=0;
async function api(path,retry=true){
 await wait(Math.max(0,last+3200-Date.now()));last=Date.now();
 const r=await fetch('https://api.reccobeats.com/v1/'+path,{signal:AbortSignal.timeout(9000)});
 if(r.status===400 && path.startsWith('track/'))return [];
 if(r.status===429){
 const header=r.headers.get('Retry-After');
 const delay=Number(header)||Math.ceil((Date.parse(header)-Date.now())/1000)||90;
 if(!retry||delay>240)throw Error('rate limit');
 await wait(1000*Math.max(65,delay));return api(path,false);
 }
 if(!r.ok)throw Error('api '+r.status);
 return (await r.json()).content||[];
}
const chart=[];
for(const country of ['jp','us']){
 const r=await fetch('https://rss.marketingtools.apple.com/api/v2/'+country+'/music/most-played/100/songs.json',{signal:AbortSignal.timeout(15000)});
 if(r.ok)chart.push(...(await r.json()).feed.results);
}
if(!chart.length)console.warn('Chart unavailable, continuing with pending and reserve');
const candidates=chart.filter(t=>!rows.has(t.id));
const seen=new Set(old.map(t=>t.sp));
const names=new Set(old.map(t=>norm(t.title)+'/'+norm(t.artist)));
const queue=[];
async function flush(){
 if(!queue.length)return;
 const batch=queue.splice(0);
 const audio=await api('audio-features?ids='+batch.map(x=>x.hit.id).join(','));
 for(const {song,hit} of batch){
 const a=audio.find(x=>x.id===hit.id);
 const sp=hit.href.split('/').pop();
 const identity=norm(song.name)+'/'+norm(song.artistName);
 if(!a||!consistent(hit)||excluded.has(sp)||seen.has(sp)||names.has(identity)||derivative({title:song.name,artist:song.artistName}))continue;
 const f=['energy','valence','danceability','acousticness','instrumentalness'].map(k=>a[k]);
 if(!f.every(x=>Number.isFinite(x)&&x>=0&&x<=1)||!(a.tempo>30&&a.tempo<300))continue;
 rows.set(song.id,{id:song.id,title:song.name,artist:song.artistName,sp,bpm:Math.round(a.tempo),f:f.map(x=>Math.round(x*100))});seen.add(sp);names.add(identity);
 }
 console.log({checked,matched:rows.size,failed});
 // Browser fallback and Worker delivery feed only. Older tracks remain in SQLite.
 const pool=[...rows.values()];
 const feed=pool.length<=512?pool:pool.slice(0,34).concat(pool.slice(-478));
 await writeFile(file+'.tmp',JSON.stringify(feed,null,1)+'\n');await rename(file+'.tmp',file);
}
// Recheck a rotating slice of the public Apple IDs collected while audio features were unavailable.
const extras=[];
try{
 const ids=await (await fetch('https://nekojiro-music-search.conf-uyy.workers.dev/catalog?neko_measure=off',{signal:AbortSignal.timeout(8000)})).json();
 const pool=ids.filter(x=>/^\d+$/.test(x)&&!rows.has(x));
 if(pool.length){
 const offset=Math.floor(Date.now()/86400000)*8%pool.length;
 const slice=pool.slice(offset).concat(pool.slice(0,offset)).slice(0,8);
 const hits=await (await fetch('https://itunes.apple.com/lookup?country=jp&id='+slice.join(','),{signal:AbortSignal.timeout(8000)})).json();
 for(const h of hits.results)if(slice.includes(String(h.trackId))&&h.kind==='song')extras.push({id:String(h.trackId),name:h.trackName,artistName:h.artistName});
 }
}catch{console.warn('Pending ID lookup unavailable; keeping chart update.')}
const start=Number(process.argv[3]??(Math.floor(Date.now()/86400000)*24%Math.max(1,candidates.length)));
for(const song of extras.concat(candidates.slice(start),candidates.slice(0,start)).slice(0,Number(process.argv[2]||24))){
 if(!/^\d+$/.test(song.id)||!song.name||!song.artistName)continue;
 try{
 checked++;
 const hits=await api('track/search?searchText='+encodeURIComponent(song.name));
 const hit=hits.find(h=>key(h.trackTitle)===key(song.name)&&h.artists.length&&key(h.artists.map(x=>x.name).join(' '))===key(song.artistName)&&/^https:\/\/open\.spotify\.com\/track\/[a-zA-Z0-9]{22}$/.test(h.href));
 if(hit)queue.push({song,hit});
 if(queue.length>=6)await flush();
 }catch(e){console.warn(e.message);if(e.message==='rate limit'||++failed>=6)throw e}
}
await flush();
if(rows.size<10)throw Error('not enough matches');
console.log({checked,matched:rows.size,failed});
