// Wikidata structured identifiers (CC0). Keep only ID pairs, never user input.
import fs from 'node:fs';
const read=f=>JSON.parse(fs.readFileSync('worker/music/'+f+'.json'));
const refs=read('identities'),day=Math.floor(Date.now()/86400000);
const file='worker/music/links.json';
const old=fs.existsSync(file)?read('links'):[];
const ids=Object.keys(refs).filter(k=>/^Q\d+$/.test(k));
const chosen=Array.from({length:Math.min(6,ids.length)},(_,i)=>ids[(day*5+i)%ids.length]);
const query='SELECT DISTINCT ?track ?artist WHERE { VALUES ?a { '+chosen.map(k=>'wd:'+k).join(' ')+' } ?s wdt:P175 ?a; wdt:P2207 ?track . ?a wdt:P1902 ?artist } LIMIT 180';
try{
 const r=await fetch('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query),{headers:{'User-Agent':'TSUKASAMusic/1.0 (https://algy-design99.github.io/nekojiro/music/)'},signal:AbortSignal.timeout(22000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const rows=(await r.json()).results.bindings, all=new Map(old.map(t=>[t.sp,t]));
 for(const row of rows){
  const sp=row.track?.value,id=row.artist?.value;
  if(/^[a-zA-Z0-9]{22}$/.test(sp||'')&&chosen.some(k=>refs[k].id===id))all.set(sp,{sp,id});
 }
 const list=[...all.values()].slice(-600);
 fs.writeFileSync(file,JSON.stringify(list)+'\n');
 console.log('Wikidata track IDs',list.length,'artists',new Set(list.map(x=>x.id)).size);
}catch(e){console.warn('Using cached IDs:',e.message);if(!fs.existsSync(file))fs.writeFileSync(file,'[]\n')}

