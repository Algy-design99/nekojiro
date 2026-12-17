import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const files=['rank','adaptive','aliases','match','base','library','validate','reserve','quality','supply','identity','discovery','app'];
mkdirSync('worker/music/dist',{recursive:true});
for(const id of files){
 const src=['rank','adaptive'].includes(id)?'worker/search/':['match','aliases'].includes(id)?'music/':'worker/music/';
 let body=id==='reserve'||id==='base'?'export default '+read(id==='reserve'?'worker/music/reserve.json':'music/tracks.json','utf8'):read(src+id+'.mjs','utf8');
 if(id==='base'){
 const current=JSON.parse(read('music/tracks.json','utf8'));
 const feed=JSON.parse(read('worker/music/branches.json','utf8')).feed;
 const key=t=>(t.title+'/'+t.artist).normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
 const keys=new Set(current.map(key)),ids=new Set(current.map(t=>t.sp));
 for(const t of feed)if(!ids.has(t.sp)&&!keys.has(key(t))){current.push(t);keys.add(key(t));ids.add(t.sp)}
 body='export default '+JSON.stringify(current);
 }
 if(id==='identity')body=body.replace(/import (\w+) from '\.\/(\w+)\.json' with \{type:'json'\};/g,(_,name,f)=>'const '+name+'='+read('worker/music/'+f+'.json','utf8').trim()+';').replace("from '../../music/match.mjs'","from './match.mjs'");
 write('worker/music/dist/'+id+'.mjs',body);
}
export default files;
