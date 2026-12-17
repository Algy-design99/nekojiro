// A title stays on its own fortnightly slot even when the catalogue changes.
export const jstDay=(ms=Date.now())=>Math.floor((ms+32400000)/86400000);
function hash(s){
 let h=2166136261;
 for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);
 return h>>>0;
}
export function deck(docs){
 const fresh=new Set();
 for(const site of ['gh','fc']){
  const sorted=docs.filter(d=>d[site]).sort((a,b)=>Number(b[site])-Number(a[site]));
  for(const d of sorted.slice(0,30))fresh.add(d);
 }
 const slots=Array.from({length:14},()=>[[],[]]),seen=new Set();
 const counts=[0,0];
 for(const d of [...docs].sort((a,b)=>Number(a.gh||0)-Number(b.gh||0))){
  if(fresh.has(d)||!d.fc||!d.gh||d.rows.length<20||!d.rows[0]?.[2]?.trim())continue;
  const type=[14,36,23,236].includes(d.board)?0:
    [7,12,15,19,20,27,67,69,76,79,81,83,89,142,157,159,165,168,184,206,207,210,233].includes(d.board)?1:-1;
  const title=d.title.trim();
  if(type<0||title.length<8||title.length>64||/速報|訃報|事故|殺|地震|災害|事件|炎上|アンチ|規制|削除|管理人|自殺|死去|GTA6|今夜の放送|今期|今週|スレ立て|次スレ|前スレ|https?:/.test(title))continue;
  const key=title.normalize('NFKC').replace(/【[^】]*】|[\p{P}\s]/gu,'').toLowerCase();
  if(!key||seen.has(key))continue;
  seen.add(key);
  slots[(counts[type]++*(type?5:9))%14][type].push({gh:d.gh,fc:d.fc,order:hash('order'+key)});
 }
 for(const groups of slots)for(const group of groups)group.sort((a,b)=>a.order-b.order);
 return slots;
}
export function daily(slots,day,site,titles){
 return slots[day%14].flatMap(group=>{
  if(!group.length)return [];
  const id=group[Math.floor(day/14)%group.length][site];
  return titles[id]?[{id,title:titles[id]}]:[];
 });
}
