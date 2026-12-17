import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {api} from '../search/cloud.mjs';
import {withModel} from './embed.mjs';
import {pack} from '../search/rank.mjs';
import {prepare,find} from './find.mjs';
import {build} from './relations.mjs';
import {deck} from './rediscover.mjs';
const path=process.argv[2]||'cache',read=f=>fs.readFileSync(f,'utf8');
const raw=read(path+'/docs.json'),docs=JSON.parse(raw),index=prepare(docs);
const hash=s=>createHash('sha256').update(s).digest('hex');
const input=docs.map(d=>{
 const lines=d.rows.filter(r=>r[2]);
 const samples=[lines[0],lines[1],lines[Math.floor(lines.length/2)],...lines.slice(-2)];
 return [d.title,d.tags.join(' '),...samples.map(r=>r[2].slice(0,68))].join(' ').slice(0,420);
});
const stats=JSON.parse(read(path+'/structure.json'));
const links={slots:deck(docs)};
for(const site of ['gh','fc']){
 links[site]=build(docs,site);
 const groups=Object.values(links[site].graph);
 console.log('related',site,groups.length,groups.filter(g=>g.people.length).length,groups.reduce((n,g)=>n+g.topics.length,0));
 const list=docs.filter(d=>d[site]);
 assert(list.length===stats[site].threads&&list.length>=300);
 assert.equal(new Set(list.map(d=>d[site])).size,list.length);
 for(const d of list)assert(/^\d+$/.test(d[site])&&d.rows.some(r=>r[2]));
 if(list.some(d=>d.title==='催眠術って本当に効くの？'))for(const [q,no] of [['催眠術のスレで一人だけ',99],['玉ねぎ リンゴ',1],['饅頭を買いに行こう',98]]){
  const r=find(index,site,q,0).find(x=>x.title.includes('催眠術って'));
  assert.equal(r?.no,no,q+site);
 }
 console.log(site,stats[site]);
}
if(process.argv.includes('--test'))process.exit();
const cacheFile=path+'/vectors.json';
const cache=fs.existsSync(cacheFile)?JSON.parse(read(cacheFile)):{};
const missing=[...new Set(input.filter(s=>!cache[hash(s)]))];
assert(missing.length<=600);
console.log('embedding',missing.length);
if(missing.length)await withModel(async embed=>{
 for(let i=0;i<missing.length;i+=8){
  const batch=missing.slice(i,i+8),r=await embed(batch);
  assert.equal(r.length,batch.length);
  r.forEach((x,j)=>cache[hash(batch[j])]=Buffer.from(pack(x)).toString('base64'));
  if(i%64===0)fs.writeFileSync(cacheFile,JSON.stringify(cache));
 }
});
fs.writeFileSync(cacheFile,JSON.stringify(Object.fromEntries(input.map(s=>[hash(s),cache[hash(s)]]))));
const matrix=Buffer.concat(input.map(s=>Buffer.from(cache[hash(s)],'base64')));
assert.equal(matrix.length,1024*docs.length);
const name='nekojiro-board-find',route='/workers/scripts/'+name;
const zone=(await api('/workers/subdomain')).subdomain;
assert.equal(zone,'conf-uyy');
const first=!(await api('/workers/scripts')).some(w=>w.id===name);
const form=new FormData(),version=hash(raw+read('app.mjs')+read('find.mjs')+read('relations.mjs')).slice(0,12);
const meta={main_module:'app.mjs',compatibility_date:'2026-05-01',bindings:[{type:'ai',name:'AI'},{type:'durable_object_namespace',name:'FIND',class_name:'BoardIndex'}]};
if(first)meta.migrations={new_tag:'v1',new_sqlite_classes:['BoardIndex']};
form.set('metadata',JSON.stringify(meta));
let size=0;
function add(f,bytes,type='application/javascript+module'){
 size+=gzipSync(bytes).length;form.set(f,new Blob([bytes],{type}),f);
}
add('app.mjs',read('app.mjs').replace('__VERSION__',version));
add('find.mjs',read('find.mjs'));
add('activity.mjs',read('activity.mjs'));
add('rediscover.mjs',read('rediscover.mjs'));
add('auth.mjs',read('../search/adaptive.mjs').replace('reading-report:', 'board-report:'));
add('links.mjs','export default JSON.parse('+JSON.stringify(JSON.stringify(links))+');');
add('lookup.mjs',read('lookup.mjs'));
add('rank.mjs',read('../search/rank.mjs'));
add('docs.mjs','export default JSON.parse('+JSON.stringify(raw)+');');
add('matrix.bin',matrix,'application/octet-stream');
console.log('compressed',size,version);
assert(size<2850000);
await api(route,'PUT',form);
if(first)await api(route+'/subdomain','POST','{"enabled":true,"previews_enabled":false}');
for(const origin of ['https://algy-design99.github.io','https://jig0u.fc2.net']){
 const ask=async q=>{
  const res=await fetch('https://'+name+'.'+zone+'.workers.dev/ask?neko_measure=off',{method:'POST',headers:{Origin:origin},body:JSON.stringify({q}),signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('HTTP '+res.status);
  return res.json();
 };
 let ready=false;
 for(let i=0;i<6&&!ready;i++){
  if(i||first)await new Promise(r=>setTimeout(r,i?30000:6000));
  const r=await ask('饅頭を買いに行こう').catch(e=>{console.warn(e.message)});
  ready=r?.version===version&&r.items.some(t=>t.no===98&&t.title.includes('催眠術'));
 }
 assert(ready,origin);
 const id=origin.includes('fc2')?'385':'1797394632978';
 if(links[origin.includes('fc2')?'fc':'gh'].graph[id]){
  const rel=await fetch('https://'+name+'.'+zone+'.workers.dev/related?id='+id+'&neko_measure=off',{headers:{Origin:origin}});
  assert(rel.ok&&(await rel.json()).people.some(p=>p.name==='黒沼幻司'&&p.targets.length));
 }
 const r=await ask('暗示をかけられると本当に味覚は変わるのか');
 console.log(origin,r.mode,r.items.slice(0,3).map(t=>t.title));
 assert(r.mode==='semantic'&&r.items.length);
}
