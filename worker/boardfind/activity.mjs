const day=()=>Math.floor((Date.now()+32400000)/86400000);
export function validate(rows,graph,news){
 if(!Array.isArray(rows)||!rows.length||rows.length>16)return false;
 const known=id=>Object.hasOwn(graph.titles,id);
 return rows.every(r=>{
  if(!Array.isArray(r)||r.length!==3||r.some(x=>typeof x!=='string'||x.length>18))return false;
  const [kind,a,b]=r;
  if(['found','empty','failed','home'].includes(kind))return !a&&!b;
  if(['open','engaged','posted','result','archive','archiveClick'].includes(kind))return known(a)&&!b;
  if(['headline','newsClick','newsOpen','newsEngaged','source','reply'].includes(kind))return news.has(a)&&!b;
  const g=graph.graph[a];
  if(!known(a)||!known(b)||!g)return false;
  if(['related','relatedClick'].includes(kind))return g.topics.some(t=>String(t.id)===b);
  if(['actor','actorClick'].includes(kind))return g.people.some(p=>p.targets.some(t=>String(t[0])===b));
  return false;
 });
}
export function activity(sql){
 sql.exec('CREATE TABLE IF NOT EXISTS board_activity(d INTEGER,s TEXT,k TEXT,a TEXT,b TEXT,n INTEGER,PRIMARY KEY(d,s,k,a,b)) WITHOUT ROWID');
 sql.exec('CREATE TABLE IF NOT EXISTS traffic(t INTEGER,s TEXT,k TEXT,a TEXT,n INTEGER,PRIMARY KEY(t,s,k,a)) WITHOUT ROWID');
 sql.exec('CREATE TABLE IF NOT EXISTS traffic_start(id INTEGER PRIMARY KEY, at_ms INTEGER)');
 sql.exec('INSERT OR IGNORE INTO traffic_start VALUES(1,?)',Date.now());
 let last=-1,used=0;
 return (site,rows)=>{
  const today=day();
  if(last!==today){
   sql.exec('DELETE FROM board_activity WHERE d < ?',today-27);
   sql.exec('DELETE FROM traffic WHERE t < ?',Math.floor(Date.now()/300000)-576);
   last=today;
   used=sql.exec('SELECT COALESCE(SUM(n),0) AS n FROM board_activity WHERE d=?',today).toArray()[0].n;
  }
  const tick=Math.floor(Date.now()/300000);
  if(site==='summary'){
   const rows=sql.exec('SELECT s,k,a,sum(n) AS n,sum(CASE WHEN t>? THEN n ELSE 0 END) AS hot FROM traffic WHERE t>? GROUP BY s,k,a',tick-36,tick-288).toArray();
   return Response.json({at:Date.now(),since:sql.exec('SELECT at_ms FROM traffic_start WHERE id=1').toArray()[0].at_ms,limited:used>=3984,rows});
  }
  if(!site)return Response.json({through:today,rows:sql.exec('SELECT * FROM board_activity ORDER BY d DESC,s,k').toArray()},{headers:{'Cache-Control':'no-store'}});
  // Secondary ceiling, independent of the semantic search allowance.
  if(used+rows.length>4000)return new Response(null,{status:429});
  for(const [k,a,b] of rows)sql.exec('INSERT INTO board_activity VALUES(?,?,?,?,?,1) ON CONFLICT(d,s,k,a,b) DO UPDATE SET n=n+1',today,site,k,a,b);
  for(const [k,a] of rows){
   if(!['home','open','newsOpen','newsEngaged','reply','posted'].includes(k))continue;
   sql.exec('INSERT INTO traffic VALUES(?,?,?,?,1) ON CONFLICT(t,s,k,a) DO UPDATE SET n=n+1',tick,site,k,k==='home'?'':a);
  }
  used+=rows.length;
  return new Response(null,{status:204});
 };
}
let news=new Set(),until=0,refreshAt=0;
export async function topics(rows){
 const needed=Array.isArray(rows)?rows.filter(r=>/^(newsOpen|newsClick|newsEngaged|headline|source|reply)$/.test(r?.[0])):[];
 if(needed.length&&Date.now()>=refreshAt&&(Date.now()>until||needed.some(r=>!news.has(r[1])))){
  refreshAt=Date.now()+30000;
  try{
   const r=await fetch('https://nekojiro-board-posts.conf-uyy.workers.dev/api/topics?neko_measure=off',{signal:AbortSignal.timeout(3000)});
   if(r.ok){news=new Set((await r.json()).map(t=>t.id));until=Date.now()+300000}
  }catch{}
 }
 return news;
}
