import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
const files=['rank','adaptive','match','base','library','app'];
mkdirSync('worker/music/dist',{recursive:true});
for(const id of files){
 const body=id==='base'?'export default '+read('music/tracks.json','utf8'):read((id==='match'?'music/':['app','library'].includes(id)?'worker/music/':'worker/search/')+id+'.mjs','utf8');
 write('worker/music/dist/'+id+'.mjs',body);
}
export default files;
