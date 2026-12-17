import '../worker/music/build.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const {audit,issues}=await import('../worker/music/dist/quality.mjs');
const {norm}=await import('../music/match.mjs');
const load=f=>JSON.parse(readFileSync(f));
const base=load('music/tracks.json'),reserve=load('worker/music/reserve.json'),blocked=load('worker/music/quarantine.json');
const key=t=>norm(t.title)+'/'+norm(t.artist);
const names=new Set(base.map(key)),ids=new Set([...blocked,...base.map(t=>t.sp)]);
const kept=[],removed=[];
for(const t of reserve){
 if(ids.has(t.sp)||names.has(key(t))||issues(t).includes('invalid')||issues(t).includes('cover'))removed.push(t.sp);
 else {ids.add(t.sp);names.add(key(t));kept.push(t)}
}
console.log({catalogue:audit(base),reserve:audit(kept),removed});
if(process.argv.includes('--clean'))writeFileSync('worker/music/reserve.json',JSON.stringify(kept)+'\n');
else if(removed.length)process.exitCode=1;
if(audit(base).invalid)process.exitCode=1;

