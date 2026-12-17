import files from './build.mjs';
import {readFileSync as read} from 'node:fs';
import {api} from '../search/cloud.mjs';
import assert from 'node:assert/strict';
const name='nekojiro-music-search',path='/workers/scripts/'+name;
assert.equal((await api('/workers/subdomain')).subdomain,'conf-uyy');
const first=!(await api('/workers/scripts')).some(w=>w.id===name);
const release=crypto.randomUUID();
const form=new FormData();
const metadata={main_module:'app.mjs',compatibility_date:'2026-05-01',bindings:[
 {type:'ai',name:'AI'},{type:'durable_object_namespace',name:'MUSIC',class_name:'MusicLibrary'}
]};
if(first)metadata.migrations={new_tag:'v1',new_sqlite_classes:['MusicLibrary']};
form.set('metadata',JSON.stringify(metadata));
for(const file of files){
 let code=read('worker/music/dist/'+file+'.mjs','utf8');
 if(file==='quality')code=code.replace('__MUSIC_RELEASE__',release);
 form.set(file+'.mjs',new Blob([code],{type:'application/javascript+module'}),file+'.mjs');
}
await api(path,'PUT',form);
await api(path+'/subdomain','POST','{"enabled":true,"previews_enabled":false}');
// Wake the deployed collection even on days with no visitors.
// Allow the previous Durable Object to go idle between attempts during rollout.
for(let i=0;i<6;i++){
 await new Promise(resolve=>setTimeout(resolve,30000));
 try{
 const u='https://'+name+'.conf-uyy.workers.dev/';
 const res=await fetch(u+'status?neko_measure=off&v='+release+'&attempt='+i,{signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error('HTTP '+res.status);
 const info=await res.json();
 if(info.release!==release)throw Error('Earlier version');
 if(!info.size||!info.patrol?.checked)throw Error('Empty index or missing audit');
 console.log('Music deployment ready, indexed',info.size);break;
 }catch(e){console.warn('Verification',i+1,e.message)}
 if(i===5)throw Error('Catalogue wake-up failed');
}
