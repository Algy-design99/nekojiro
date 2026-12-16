import {api} from './cloud.mjs';
import {readFileSync as read} from 'node:fs';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const {scores}=JSON.parse(read('report.json'));
assert(scores.hybrid[0]>=Math.max(93,scores.old[0])&&scores.hybrid[1]>=Math.max(98,scores.old[1]),'Accuracy gate failed');
const name='nekojiro-research-search';
const path='/workers/scripts/'+name;
const zone=(await api('/workers/subdomain')).subdomain;
assert.equal(zone,'conf-uyy');
const workers=await api('/workers/scripts');
const first=!workers.some(w=>w.id===name);
const form=new FormData();
const metadata={main_module:'app.mjs',compatibility_date:'2026-05-01',bindings:[
 {type:'ai',name:'AI'},{type:'durable_object_namespace',name:'SEARCH',class_name:'ResearchSearch'}
]};
if(first)metadata.migrations={new_tag:'v1',new_sqlite_classes:['ResearchSearch']};
form.set('metadata',JSON.stringify(metadata));
let size=0;
function add(file,bytes,mime='application/javascript+module'){
 size+=gzipSync(bytes).length;
 form.set(file,new Blob([bytes],{type:mime}),file);
}
const lexical=read('../../research/knowledge.js','utf8').split('(function(){')[1].split("if(typeof module")[0];
assert(lexical.includes('function find('));
add('lexical.mjs',lexical+'\nexport {find};');
add('app.mjs',read('app.mjs'));
add('adaptive.mjs',read('adaptive.mjs'));
add('suggestions.mjs','export default JSON.parse('+JSON.stringify(read('suggestions.json','utf8'))+');');
add('rank.mjs',read('rank.mjs'));
add('docs.mjs','export default JSON.parse('+JSON.stringify(read('../../research/knowledge.json','utf8'))+');');
add('matrix.bin',read('matrix.bin'),'application/octet-stream');
assert(size<2850000,'Worker exceeds conservative free size limit');
console.log('CHECK: compressed bytes',size);
await api(path,'PUT',form);
if(first)await api(path+'/subdomain','POST','{"enabled":true,"previews_enabled":false}');
const endpoint='https://'+name+'.'+zone+'.workers.dev/ask';
for(const q of ['紙はどうやって作る？','夜の白線はなぜ光る？','パン屋の仕込み']){
 for(let i=0;i<6;i++){
  const start=Date.now();
  const r=await fetch(endpoint,{method:'POST',headers:{Origin:'https://algy-design99.github.io'},body:q}).catch(()=>null);
  console.log('CHECK: HTTP',r?.status,Date.now()-start);
  if(r?.ok){
   const results=await r.json();
   console.log('RESULT',q,results.map(x=>x.id));
   assert(results.length&&results.length<=4);
   break;
  }
  if(i===5)throw Error('Search unavailable');
  await new Promise(resolve=>setTimeout(resolve,3000));
 }
}

