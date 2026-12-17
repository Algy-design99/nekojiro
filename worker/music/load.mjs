// Run with Miniflare v4 locally. This harness and its routes are never deployed.
import files from './build.mjs';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {Miniflare}=await import(process.argv[2]||'miniflare');
const dir=resolve('worker/music/dist');
const mf=new Miniflare({compatibilityDate:'2026-05-01',modulesRoot:dir,durableObjects:{MUSIC:{className:'Fixture',useSQLite:true}},modules:[
 {type:'ESModule',path:dir+'/fixture.mjs',contents:`
 import {MusicLibrary} from './app.mjs';
 export class Fixture extends MusicLibrary{
 async fetch(req){
 const url=new URL(req.url);
 this.reads=this.writes=0;
 const max=+url.searchParams.get('max');
 if(max){
 this.storage.transactionSync(()=>{
 for(let i=this.rows.size+1;i<=max;i++){
 const sp=String(i).padStart(22,'0');
 let r=i;
 const rand=n=>{r=(Math.imul(1664525,r)+1013904223)>>>0;return r%n};
 if(!this.rows.add({sp,id:'sp-'+sp,title:(i%2?'冬の記憶と夜空':'Summer Lights ')+i,artist:'Artist '+(i%9123),bpm:55+rand(150),f:Array.from({length:5},()=>rand(101))}))throw Error('insert');
 }
 });
 }
 let result;
 if(!max){
 this.used=1000;this.today=Math.floor(Date.now()/86400000);
 if(url.searchParams.has('cold'))this.rows.cache.clear();
 result=await (await super.fetch(req)).json();
 }
 return Response.json({size:this.rows.size,bytes:this.sql.databaseSize,r:this.reads,w:this.writes,result});
 }}
 export default {fetch(req,env){return env.MUSIC.get(env.MUSIC.idFromName('fixture')).fetch(req)}};
 `},
 ...files.map(f=>({type:'ESModule',path:dir+'/'+f+'.mjs',contents:readFileSync(dir+'/'+f+'.mjs','utf8')}))
]});
const run=async(params,body={})=>{
 const res=await mf.dispatchFetch('http://localhost/?'+params,{method:'POST',body:JSON.stringify(body)});
 if(!res.ok)throw Error((await res.text()).slice(0,600));
 return res.json();
};
try{
 let w=0;
 for(let i=500;i<=100000;i+=500){
 const a=await run('max='+i);w+=a.w;
 if(i%10000===0)console.log(i,a.bytes,w);
 }
 const more=await run('max=100001');assert.equal(more.size,100001);
 const seed='100001'.padStart(22,'0');
 const samples=[];
 for(const body of [{q:'冬の記憶と夜空100001'},{q:'Artist 301'},{q:'Lights 111'},{q:'夜のドライブ'},{q:'切なくて速い曲'},{seed},{q:'仕事に集中',measure:true}]){
 const times=[];
 for(let i=0;i<40;i++){
 const start=performance.now();
 const a=await run(i<20?'cold':'',body);
 const elapsed=performance.now()-start;
 assert(a.result.items.length);assert(!a.result.items.some(t=>body.seed===t.sp));
 assert(a.r<1000);
 times.push(elapsed);samples.push(elapsed);
 if(!i)console.log(JSON.stringify(body),a.r,a.w,a.result.items[0].title);
 }
 const stat=xs=>xs.sort((a,b)=>a-b)[Math.ceil(xs.length*.95)-1].toFixed(2);
 console.log('p95 ms cold/hot',stat(times.slice(0,20)),stat(times.slice(20)));
 }
 console.log('PASS',samples.length,'max ms',Math.max(...samples));
}finally{await mf.dispose()}
