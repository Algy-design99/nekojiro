// IDs, links and reply numbers always refer to the requested edition.
const norm=s=>s.normalize('NFKC').replace(/フェイトエクストラ/g,'FateEXTRA').replace(/ポケットモンスター/g,'ポケモン').toLowerCase().replace(/[\s\p{P}]/gu,'');
export function prepare(docs){
 return docs.map((d,i)=>{
  const text=d.rows.map(r=>norm(r[1]+' '+r[2]));
  return {...d,i,t:norm(d.title),tagsText:norm(d.tags.join(' ')),text,full:text.join('\n')};
 });
}
// Split Japanese news questions only when every specific part has evidence.
function newsTerms(input){
 const parts=norm(input).replace(/(?:について|のニュース|のスレ|って何|の話|を探して)$/,'')
  .replace(/(\d+周年)/g,' $1 ').split(/[ のをがでと]+/).filter(Boolean);
 return parts.length>1&&parts.some(p=>p.length>=3)?parts:[];
}
const alternatives=new Map([['本',['画集','書籍','ブック','写真集']],['お試し版',['体験版']],['発売日',['発売']],['値段',['価格','円']],['引継ぎ',['引き継ぎ','引き継げ']]]);
export function find(docs,site,input,category,semantic=[]){
 input=input.normalize('NFKC').replace(/フェイト(?=\s|$|エクストラ)/g,'Fate').replace(/Fateエクストラ/gi,'FateEXTRA').replace(/ポケットモンスター/g,'ポケモン');
 const q=norm(input);
 if(!q)return [];
 const terms=[...new Set(input.split(/[\s　]+/).map(norm).filter(Boolean))].slice(0,6);
 const hits=[],parts=newsTerms(input);
 for(const d of docs){
  if(!d[site]||category&&d.board!==category)continue;
  const title=d.t.includes(q),tags=d.tagsText.includes(q),body=d.full.includes(q);
  const related=semantic[d.i]||0;
  const full=title||tags||body;
  const count=full?terms.length:terms.filter(w=>d.t.includes(w)||d.tagsText.includes(w)||d.full.includes(w)).length;
  const loose=d.news&&!full&&parts.length>1&&parts.every(w=>[w,...(alternatives.get(w)||[])].some(v=>d.t.includes(v)||d.tagsText.includes(v)||d.text[0].includes(v)));
  const all=loose||count&&count===terms.length;
  const newsMatch=loose||d.news&&terms.every(w=>d.t.includes(w)||d.tagsText.includes(w)||d.text[0].includes(w));
  if(!full&&!all&&(related<0.49||terms.length>1&&count===0||/天気|天候|気温/.test(q)&&!/(天気|予報|天候|気温)/.test(d.t+d.tagsText)))continue;
  let score=(d.t===q?15:title?12:tags?9:body?6:all?7:4+count*.4)+related*4+(newsMatch?6:0);
  hits.push({d,strong:!!(title||tags||newsMatch||all&&terms.length>1||body&&q.length>=8),score,full,all,body,related});
 }
 hits.sort((a,b)=>b.score-a.score);
 const literal=hits.some(h=>h.strong);
 return hits.filter(h=>h.full||h.all||!literal&&h.related>=Math.max(.49,Math.max(...hits.map(x=>x.related))-.041)).slice(0,16).map(({d,all,full,body,strong})=>{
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
  return {strong,news:!!d.news,id:d[site],title:d.title,no,name,excerpt:(pos?'…':'')+text.slice(pos,pos+108)+(text.length>pos+108?'…':''),kind:body?'レス一致':full?'題名・タグ一致':all?'複数語一致':'意味が近い'};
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
