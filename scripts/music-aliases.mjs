// Merge public Japanese Wikidata names only when P1902 matches our artist.
import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const refs=read('worker/music/identities.json'),cache=read('worker/music/names.json');
const entries=Object.entries(refs);
const jobs=read('worker/music/branches.json').jobs.filter(j=>j.name);
const day=Math.floor(Date.now()/86400000);
// Resolve by artist ID first. Wikipedia titles can differ in case or require a qualifier.
const pending=jobs.filter(j=>!cache[j.id]&&/^[A-Za-z0-9]{22}$/.test(j.id));
const unresolved=Array.from({length:Math.min(12,pending.length)},(_,i)=>pending[(day*12+i)%pending.length]);
if(unresolved.length)try{
 const query='SELECT ?a ?id WHERE { VALUES ?id { '+unresolved.map(j=>JSON.stringify(j.id)).join(' ')+' } ?a wdt:P1902 ?id }';
 const r=await fetch('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query),{headers:{'User-Agent':'TSUKASAMusic/1.0 (https://algy-design99.github.io/nekojiro/music/)'},signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const rows=(await r.json()).results.bindings;
 for(const job of unresolved){
  const matches=rows.filter(t=>t.id?.value===job.id);
  const id=matches[0]?.a?.value?.split('/').pop();
  if(matches.length===1&&/^Q\d+$/.test(id)&&!entries.some(([,a])=>a.id===job.id))entries.push([id,job]);
 }
}catch(e){console.warn('Artist lookup unavailable',e.message)}
for(let i=0;i<Math.min(12,jobs.length);i++){
 const j=jobs[(day*12+i)%jobs.length];
 if(!entries.some(([,r])=>r.id===j.id))entries.push(['',j]);
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
for(const site of ['ids','jawiki','enwiki']){
 const known=site==='ids';
 const chosen=entries.filter(([qid])=>!!qid===known);
 if(!chosen.length)continue;
 try{
 const url=new URL('https://www.wikidata.org/w/api.php');
 const target=known?{ids:chosen.map(([id])=>id).join('|')}:{sites:site,titles:chosen.map(([,a])=>a.name.replace(/\|/g,'')).join('|')};
 url.search=new URLSearchParams({action:'wbgetentities',...target,props:'claims|labels|aliases',languages:'ja|en',format:'json'});
 const res=await fetch(url,{headers:{'User-Agent':'TSUKASAMusic/1.0 (https://algy-design99.github.io/nekojiro/music/)'},signal:AbortSignal.timeout(12000)});
 if(!res.ok)break;
 for(const e of Object.values((await res.json()).entities)){
 const ids=e.claims?.P1902?.filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak.datavalue?.value);
 if(ids?.length!==1)continue;
 const match=chosen.find(([,a])=>a.id===ids[0])?.[1];if(!match)continue;
 // Former official names need an end date on the same verified entity.
 const former=(e.claims?.P1448||[]).filter(c=>c.rank!=='deprecated'&&c.qualifiers?.P582?.some(q=>q.snaktype==='value')).map(c=>c.mainsnak.datavalue?.value).filter(v=>['ja','en'].includes(v?.language)).map(v=>v.text);
 const readings=(e.claims?.P1814||[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak.datavalue?.value);
 const names=[...former,...readings,e.labels?.ja?.value,e.labels?.en?.value,...(e.aliases?.ja||[]).map(x=>x.value),...(/^[a-zA-Z .-]+$/.test(match.name)?[]:(e.aliases?.en||[]).map(x=>x.value))];
 cache[ids[0]]={name:match.name,aliases:[...new Set(names.filter(n=>typeof n==='string'&&n.length<=48&&norm(n)!==norm(match.name)&&(/^[ァ-ヺー・]{3,}$/.test(n)||/^[a-zA-Z .-]{6,}$/.test(n)||readings.includes(n)&&/^[ァ-ヺ]{2}$/.test(n))))].slice(0,10)};
 }
 await wait(1500);
 }catch(e){console.warn('retained previous aliases',e.message);break}
}
const records=Object.values(cache),out=new Map(),blocked=new Set([...records,...jobs,...read('music/tracks.json').map(t=>({name:t.artist}))].map(a=>norm(a.name)));
for(const a of records)for(const alias of a.aliases){
 if(/^[a-zA-Z .-]+$/.test(alias)&&/^[a-zA-Z .-]+$/.test(a.name))continue;
 const k=norm(alias);
 if(out.has(k)&&out.get(k)!==a.name)blocked.add(k);
 if(!blocked.has(k))out.set(k,a.name);
}
for(const key of blocked)out.delete(key);
fs.writeFileSync('worker/music/names.json',JSON.stringify(cache,null,1)+'\n');
fs.writeFileSync('music/aliases.mjs','export default '+JSON.stringify(Object.fromEntries(out),null,1)+';\n');
console.log('aliases',out.size);
