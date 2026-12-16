// Pure ranking policy. Never introduces a target or overrides the editorial pool.
export function decide(rows,history){
 const totals=rows.map(([id])=>({id,view:0,click:0,arrival:0,read:0}));
 const days=new Map();
 for(const r of history){
  const i=rows.findIndex(x=>x[0]===r.target);
  if(i<0||!['view','click','arrival','read'].includes(r.event))continue;
  if(!days.has(r.day))days.set(r.day,rows.map(()=>({view:0,click:0,arrival:0,read:0,weight:0})));
  const a=days.get(r.day)[i];
  a[r.event]+=r.total;
  totals[i][r.event]+=r.total;
  if(r.event==='view')a.weight+=r.position*r.total;
 }
 const bounds=(s,n)=>{
  const p=s/n,z=1.96,h=z*Math.sqrt((p*(1-p)+z*z/(4*n))/n),m=p+z*z/(2*n),k=1+z*z/n;
  return [(m-h)/k,(m+h)/k];
 };
 let swap=-1,best=0;
 const checks=[];
 for(let j=1;j<rows.length;j++){
  let n=0,daysUsed=0,wins=0,clicks=0,left=0,right=0;
  for(const a of days.values()){
   const x=a[j-1],y=a[j];
   if([x,y].some(v=>!v.view||v.read>v.arrival||v.arrival>v.click||v.click>v.view))continue;
   const count=Math.min(20,x.view,y.view);
   const rate=x.read/x.view;
   // Never award a bonus for a low slot. Discount a challenger already shown higher.
   const lower=y.read/y.view/(1+.25*Math.max(0,x.weight/x.view-y.weight/y.view));
   n+=count;daysUsed++;
   left+=count*rate;right+=count*lower;
   clicks+=count*y.click/y.view;
   if(lower>rate)wins++;
  }
  const gap=n?bounds(right,n)[0]-bounds(left,n)[1]:0;
  const eligible=n>=100&&daysUsed>=7&&wins>=5&&clicks>=10&&right>=5&&gap>0;
  checks.push({position:j+1,n,daysUsed,wins,eligible});
  if(eligible&&gap>best){swap=j;best=gap}
 }
 const order=rows.map(r=>r[0]);
 if(swap>0)[order[swap-1],order[swap]]=[order[swap],order[swap-1]];
 return {order,swap,checks,totals};
}

export function historyFor(sql,day,site,source){
 return sql.exec("SELECT day,target,position,event,total FROM reading WHERE source=? AND site=? AND day>=date(?,'unixepoch') AND day<date(?,'unixepoch') AND event!='next'",source,site,(day-28)*86400,day*86400).toArray();
}
export function prepare(sql){
 sql.exec('CREATE TABLE IF NOT EXISTS reading(day TEXT,site TEXT,source TEXT,target TEXT,position INTEGER,event TEXT,total INTEGER,PRIMARY KEY(day,site,source,target,position,event)) WITHOUT ROWID');
 sql.exec('CREATE INDEX IF NOT EXISTS reading_lookup ON reading(source,site,day)');
}
export async function authorized(req){
 const stamp=req.headers.get('X-Reading-Time'),proof=req.headers.get('X-Reading-Proof');
 if(!/^\d{13}$/.test(stamp)||Math.abs(Date.now()-Number(stamp))>60000||!proof||proof.length!==344)return false;
 try{
  const key=await crypto.subtle.importKey('jwk',{kty:'RSA',e:'AQAB',n:'wURHOYVvscZYWWQ5ABy_Gy438xsrlYxwq0JzFyuQE5Y7vWCXGc1js1odcNayyeHMn_FWfFmfRmzHbXj-p4eF_dwTwQfwj3dHDPHbeFO92WQBI5QrSOFrle701hKludcNbNPDGzxH0J1ni0OnIBDneLyNC_kSMLGk-Nx4HDb5f9VoyOJ0zgpNqanSwZlfSFugwcEKhEhc4sO0i9VnPPtm4mEHyU-Ut5IImtxeM62Nbt6WkJviMfdXFvC9PvT37bVPMf0N-Wmi03xE3ed6aeR2mEGDdJ87JxUfBdQVWqaRYnTddL9co30JUxbbNJWfHC7EHcsV75wf60lqYvnxR0p_eQ'},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,Uint8Array.from(atob(proof),c=>c.charCodeAt(0)),new TextEncoder().encode('reading-report:'+stamp));
 }catch{return false}
}
