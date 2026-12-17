import fs from 'node:fs';
import assert from 'node:assert/strict';
import {deck,jstDay,daily} from './rediscover.mjs';
const docs=JSON.parse(fs.readFileSync(process.argv[2]+'/docs.json'));
const slots=deck(docs),start=jstDay();
assert.equal(jstDay(Date.parse('2026-12-17T15:00:00Z')),jstDay(Date.parse('2026-12-17T14:59:59Z'))+1);
const result={};
for(const site of ['gh','fc']){
 const titles=Object.fromEntries(docs.filter(d=>d[site]).map(d=>[d[site],d.title]));
 const excluded=new Set(Object.keys(titles).sort((a,b)=>b-a).slice(0,30));
 const seen=new Map(),days=[];
 for(let i=0;i<365;i++){
  const items=daily(slots,start+i,site,titles);
  assert.equal(items.length,2);
  for(const {id,title} of items){
   assert(!excluded.has(id)&&titles[id]===title);
   assert(i-(seen.get(id)??-100)>=14);
   seen.set(id,i);
  }
  days.push(items.map(t=>t.title));
 }
 assert.equal(seen.size,slots.flat(2).length);
 result[site]=days;
 console.log(site,'365 days',seen.size,'threads, first day',days[0]);
}
assert.deepEqual(result.gh,result.fc);
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result.gh));
