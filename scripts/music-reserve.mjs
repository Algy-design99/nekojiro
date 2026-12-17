import {reference,authentic,consistent,excluded} from '../worker/music/identity.mjs';
// Build a bounded, verified supply for search during upstream outages.
// Only public chart artists and operator-specified artists, never visitor text.
import {readFile,writeFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {norm,derivative} from '../music/match.mjs';
import {validate} from '../worker/music/validate.mjs';
const file='worker/music/reserve.json';
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const tracks=await read('music/tracks.json');
const pool=new Map((await read(file)).map(t=>[t.sp,t]));
const known=new Set([...tracks.map(t=>t.sp),...pool.keys()]);
const artists=new Set(process.argv.slice(2));
if(!artists.size){
 const list=tracks.map(t=>t.artist);
 try{
 const r=await fetch('https://rss.marketingtools.apple.com/api/v2/jp/music/most-played/100/songs.json',{signal:AbortSignal.timeout(12000)});
 if(r.ok)list.unshift(...(await r.json()).feed.results.map(t=>t.artistName));
 }catch{console.log('chart unavailable')}
 const unique=[...new Set(list.filter(Boolean))],start=Math.floor(Date.now()/86400000)*8%unique.length;
 for(const a of unique.slice(start).concat(unique.slice(0,start)).slice(0,8))artists.add(a);
}
let next=0;
async function api(path){
 await wait(Math.max(0,next-Date.now()));next=Date.now()+4000;
 const r=await fetch('https://api.reccobeats.com/v1/'+path,{signal:AbortSignal.timeout(12000)});
 if(r.status===400||r.status===404)return [];
 if(!r.ok)throw Error('HTTP '+r.status+' '+path.split('?')[0]+' retry-after '+r.headers.get('retry-after'));
 return (await r.json()).content||[];
}
for(const name of artists){
 try{
 const id=reference(name);
 const candidates=(await api(id?'artist?ids='+id:'artist/search?searchText='+encodeURIComponent(name))).filter(a=>authentic(a)&&norm(a.name)===norm(name));
 const artist=candidates.length===1?candidates[0]:null;
 if(!artist)continue;
 const hits=(await api('artist/'+artist.id+'/track?size=25')).filter(h=>h.artists?.some(x=>x.id===artist.id)&&!known.has(h.href?.split('/').pop())).sort((a,b)=>b.popularity-a.popularity).slice(0,10);
 if(!hits.length)continue;
 const audio=await api('audio-features?ids='+hits.map(h=>h.id).join(','));
 for(const h of hits){
 const t=validate(h,audio.find(a=>a.id===h.id));
 if(!t||!consistent(h)||excluded.has(t.sp)||derivative(t))continue;
 pool.set(t.sp,t);known.add(t.sp);
 }
 console.log(name,pool.size);
 }catch(e){console.warn(e.message);break}
}
await writeFile(file,JSON.stringify([...pool.values()].slice(-800))+'\n');
