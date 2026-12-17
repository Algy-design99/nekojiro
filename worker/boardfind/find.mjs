// IDs, links and reply numbers always refer to the requested edition.
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
export function prepare(docs){
 return docs.map((d,i)=>{
  const text=d.rows.map(r=>norm(r[1]+' '+r[2]));
  return {...d,i,t:norm(d.title),tagsText:norm(d.tags.join(' ')),text,full:text.join('\n')};
 });
}
export function find(docs,site,input,category,semantic=[]){
 const q=norm(input);
 if(!q)return [];
 const terms=[...new Set(input.split(/[\s　]+/).map(norm).filter(Boolean))].slice(0,6);
 const hits=[];
 for(const d of docs){
  if(!d[site]||category&&d.board!==category)continue;
  const title=d.t.includes(q),tags=d.tagsText.includes(q),body=d.full.includes(q);
  const related=semantic[d.i]||0;
  const full=title||tags||body;
  const count=full?terms.length:terms.filter(w=>d.t.includes(w)||d.tagsText.includes(w)||d.full.includes(w)).length;
  const all=count&&count===terms.length;
  if(!full&&!all&&related<0.44)continue;
  let score=(d.t===q?15:title?12:tags?9:body?8:all?7:count*.4)+related*3;
  hits.push({d,score,full,all,body,related});
 }
 hits.sort((a,b)=>b.score-a.score);
 const literal=hits.some(h=>h.full||h.all);
 return hits.filter(h=>h.full||h.all||!literal&&h.related>=Math.max(.44,hits[0].related-.055)).slice(0,16).map(({d,all,full,body})=>{
  let best=-1,idx=0;
  for(let i=0;i<d.rows.length;i++){
   if(!d.rows[i][2])continue;
   const s=d.text[i];
   const v=(s.includes(q)?10:0)+terms.filter(w=>s.includes(w)).length;
   if(v>best){idx=i;best=v}
   if(v>=10)break;
  }
  const [no,name,text]=d.rows[idx];
  const pos=Math.max(0,text.indexOf(input.trim())-36);
  return {id:d[site],title:d.title,no,name,excerpt:(pos?'…':'')+text.slice(pos,pos+108)+(text.length>pos+108?'…':''),kind:body?'レス一致':full?'題名・タグ一致':all?'複数語一致':'意味が近い'};
 });
}
export function cosine(matrix,query){
 const scores=[];let norm=0;
 for(const x of query)norm+=x*x;
 for(let i=0;i<matrix.length;i+=1024){
  let dot=0,n=0;
  for(let j=0;j<1024;j++){const x=matrix[i+j];dot+=x*query[j];n+=x*x}
  scores.push(dot/Math.sqrt(norm*n));
 }
 return scores;
}
