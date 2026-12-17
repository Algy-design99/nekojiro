import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {setTimeout as wait} from 'node:timers/promises';
const dir=process.argv[2]||'cache';
fs.mkdirSync(dir,{recursive:true});
if(!fs.existsSync(dir+'/list.json')&&fs.existsSync('worker/boardfind/initial.gz')){
 const seed=JSON.parse(gunzipSync(fs.readFileSync('worker/boardfind/initial.gz')));
 for(const t of seed)fs.writeFileSync(dir+'/'+t.id+'.json',JSON.stringify(t));
 fs.writeFileSync(dir+'/list.json',JSON.stringify(seed.map(t=>[t.id,t.title])));
}
const base='https://jig0u.fc2.net/';
async function get(path){
 const r=await fetch(base+path+(path.includes('?')?'&':'?')+'neko_measure=off',{signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 if(path==='?all')return r.text();
 const decoder=new TextDecoder();let s='';
 for await(const chunk of r.body){
  s+=decoder.decode(chunk,{stream:true});
  if(s.includes('</article>'))break;
 }
 const body=s.match(/id="neko-original-posts">([\s\S]*?)<\/article>/)?.[1];
 if(!body)throw Error('Missing public body '+path);
 return body;
}
const refresh={at:new Date().toISOString(),list:false,planned:0,updated:0,failed:[]};
const saveRefresh=()=>fs.writeFileSync(dir+'/refresh.json',JSON.stringify(refresh));
let html;
try{html=await get('?all')}catch(e){
 if(!fs.existsSync(dir+'/list.json'))throw e;
 saveRefresh();
 console.log('::warning::FC2 unavailable, keeping last verified snapshot: '+e.message);
 process.exit(0);
}
const list=[...html.matchAll(/class="entry_title" href="(?:https:\/\/jig0u.fc2.net)?\/blog-entry-(\d+)\.html">([\s\S]*?)<\/a>/g)].map(m=>[m[1],m[2].replace(/<[^>]+>/g,'').trim()]);
if(list.length<300||new Set(list.map(x=>x[0])).size!==list.length)throw Error('Incomplete FC2 list');
fs.writeFileSync(dir+'/list.json',JSON.stringify(list));
let n=0;
const queue=list.filter(([id,title],i)=>{
 const file=dir+'/'+id+'.json';
 return !fs.existsSync(file)||JSON.parse(fs.readFileSync(file)).title!==title||(process.env.ROTATE&&(i<3||Number(id)%30===Math.floor(Date.now()/86400000)%30));
});
console.log('FC2',list.length,'pending',queue.length);
refresh.list=true;refresh.planned=queue.length;
let stop=false;
await Promise.all([0,1,2].map(async i=>{
 await wait(480*i);
 while(!stop&&queue.length){
  const [id,title]=queue.shift();
  try{
   const body=await get('blog-entry-'+id+'.html');
   refresh.updated++;
   fs.writeFileSync(dir+'/'+id+'.json',JSON.stringify({id,title,body}));
   if(++n%40===0)console.log('Saved',n);
  }catch(e){
   console.warn('::warning::FC2 '+id+' '+e.message);
   refresh.failed.push(id);
   if(!fs.existsSync(dir+'/'+id+'.json'))process.exitCode=1;
   if(/429|403/.test(e.message))stop=true;
  }
  await wait(1400);
 }
}));
saveRefresh();
