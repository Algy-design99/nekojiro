import {build,speaker} from './relations.mjs';
import {lookup} from './lookup.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const source=JSON.parse(fs.readFileSync(process.argv[2]+'/docs.json'));
assert.equal(speaker('名無しさん＠黒沼幻司'),'');
assert.equal(speaker('黒沼 ◆KURO/184'),'黒沼幻司');
for(const site of ['gh','fc']){
 const data=build(source,site),docs=source.filter(d=>d[site]);
 const id=s=>docs.find(d=>d.title===s)?.[site];
 const first=lookup(data,id('催眠術って本当に効くの？'));
 const actor=first.people.find(p=>p.name==='黒沼幻司');
 if(actor){
  assert.equal(actor.no,11);
  assert.equal(actor.targets.length,docs.filter(d=>d.rows.some(r=>r[2]&&speaker(r[1])===actor.name)).length-1);
 }
 for(const d of docs){
  const g=lookup(data,d[site]);
  if(!d.rows.some(r=>speaker(r[1])==='黒沼幻司'))assert(!g.people.some(p=>p.name==='黒沼幻司'));
  assert(g.topics.length<=3);
  for(const t of g.topics)assert(t.title&&t.title!==d.title);
 }
 const a=id('夜になると天袋から紙をめくる音がする'),b=id('オカルト板のスレッド削除をお願いします');
 if(a&&b)assert.equal(lookup(data,a).topics[0].id,b);
 console.log(site,actor?.targets.length,'other appearances',actor?.targets[0]);
 if(process.argv[3])fs.writeFileSync(process.argv[3]+'/'+site+'-links.json',JSON.stringify(data));
}
