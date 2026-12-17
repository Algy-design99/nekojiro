// Wikidata CC0. Public artist references only, never search input.
import {readFile,writeFile} from 'node:fs/promises';
const file='worker/music/identities.json';
const refs=JSON.parse(await readFile(file,'utf8'));
const ids=Object.keys(refs);
const url=new URL('https://www.wikidata.org/w/api.php');
url.search=new URLSearchParams({action:'wbgetentities',ids:ids.join('|'),props:'claims',format:'json'});
try{
 const r=await fetch(url,{headers:{'User-Agent':'TSUKASAMusic/1.0 (https://algy-design99.github.io/nekojiro/music/)'},signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const {entities}=await r.json();
 for(const id of ids){
 const artists=(entities[id]?.claims?.P1902||[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak.datavalue?.value).filter(x=>/^[\da-zA-Z]{22}$/.test(x));
 if(artists.length!==1||refs[id].id&&artists[0]!==refs[id].id){console.warn(id,'ambiguous, retained previous mapping');continue}
 refs[id].id=artists[0];
 }
 await writeFile(file,JSON.stringify(refs,null,2)+'\n');
 console.log('Wikidata P1902',ids.length);
}catch(e){console.warn('Wikidata unavailable, retaining verified references',e.message)}
