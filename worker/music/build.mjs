import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const files=['rank','adaptive','match','base','library','validate','reserve','quality','supply','identity','discovery','app'];
mkdirSync('worker/music/dist',{recursive:true});
for(const id of files){
 const src=['rank','adaptive'].includes(id)?'worker/search/':id==='match'?'music/':'worker/music/';
 let body=id==='reserve'||id==='base'?'export default '+read(id==='reserve'?'worker/music/reserve.json':'music/tracks.json','utf8'):read(src+id+'.mjs','utf8');
 if(id==='identity')body=body.replace(/import (\w+) from '\.\/(\w+)\.json' with \{type:'json'\};/g,(_,name,f)=>'const '+name+'='+read('worker/music/'+f+'.json','utf8').trim()+';').replace("from '../../music/match.mjs'","from './match.mjs'");
 write('worker/music/dist/'+id+'.mjs',body);
}
export default files;
