import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const src=fs.readFileSync('../../site-contact.js','utf8');
const part=src.slice(src.indexOf('  function readingMetrics()'),src.indexOf('  let observeReading;'));
const key='nekojiro-measurement-muted';
function store(){
 const m=new Map();
 return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
for(const live of [true,false]){
 const host=live?'animer0n.blog.jp':'algy-design99.github.io',root=!live,origin='https://'+host;
 const pathFor=n=>live?'/archives/'+n+'.html':'/nekojiro/research/archives/managed-ld-'+n+'.html';
 const start=pathFor(16235738),end=pathFor(16208922);
 const events=[];
 const visit=({path=start,search='',referrer='',sessionStorage=store(),localStorage=store(),navigator={}}={})=>{
  let clock=0,y=700,observer;
  const handlers={},link={origin,pathname:end,addEventListener(k,f){this[k]=f}};
  const window={innerHeight:800,IntersectionObserver:true,addEventListener(k,f){handlers[k]=f},removeEventListener(k){delete handlers[k]}};
  window.top=window;
  const document={referrer,hidden:false,querySelector:()=>({getBoundingClientRect:()=>({height:2000,top:y})}),...{addEventListener:window.addEventListener,removeEventListener:window.removeEventListener}};
  const ctx={URL,URLSearchParams,location:{origin,search},host,root,path,route:path.slice(10),window,document,navigator,sessionStorage,localStorage,
   performance:{getEntriesByType:()=>[{type:'navigate'}],now:()=>clock},setTimeout:()=>1,clearTimeout(){},
   IntersectionObserver:class{constructor(f){observer=f}observe(){}},
   fetch:async(url,options)=>{assert.equal(options.referrerPolicy,'no-referrer');events.push(JSON.parse(options.body))}};
  const observe=vm.runInNewContext(part+';readingMetrics()',ctx);
  observe?.([[link,'managed-ld-16208922.html']],live?'16235738':'managed-ld-16235738.html');
  return {view:r=>observer?.([{target:link,isIntersecting:true,intersectionRatio:r}]),
   click:()=>link.click?.({isTrusted:true,button:0,currentTarget:link}),
   scroll:(ms,top,hidden=false)=>{clock=ms;y=top;document.hidden=hidden;handlers.scroll?.()}};
 };
 const sessionStorage=store(),localStorage=store();
 for(const options of [{sessionStorage,search:'?neko_measure=off'},{sessionStorage},
  {localStorage,search:'?neko_measure=off&neko_owner=1'},{localStorage},
  {navigator:{webdriver:true}},{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},
  {referrer:'https://livedoor.blogcms.jp/'},{referrer:origin+start+'?neko_measure=off'}]){
  const v=visit(options);v.view(1);v.click();
 }
 assert.equal(localStorage.getItem(key),'1');
 assert.equal(events.length,0);
 const tab=store(),one=visit({sessionStorage:tab});
 one.view(.49);assert.equal(events.length,0);
 one.view(.5);one.view(1);one.click();one.click();
 const two=visit({sessionStorage:tab,path:end,referrer:origin+start});
 two.scroll(4000,-300,true);two.scroll(50000,-300);two.scroll(63000,600);
 assert.deepEqual(events.map(e=>e.event),['view','click','arrival']);
 two.scroll(64000,-300);two.scroll(65000,-300);
 visit({path:end,referrer:origin+start});
 assert.deepEqual(events.map(e=>e.event),['view','click','arrival','read','next']);
 assert(events.every(e=>e.site===(live?'livedoor':'github')));
 if(!live){
  const hub=visit({path:'/nekojiro/research/related.html'});
  hub.view(1);hub.click();assert.equal(events.at(-1).site,'menu');
 }
 console.log(host,'reading client checks passed');
}
