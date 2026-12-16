export function pack(v){
 if(v?.length!==1024||!v.every(Number.isFinite))throw Error('Invalid embedding');
 const peak=Math.max(...v.map(x=>Math.abs(x)));
 if(!peak)throw Error('Empty embedding');
 return Int8Array.from(v,x=>Math.round(127*x/peak));
}
export function rank(matrix,q,ids,lexical){
 if(matrix.length!==ids.length*1024||q.length!==1024)throw Error('Invalid index');
 let norm=0;
 for(const x of q)norm+=x*x;
 const order=ids.map((id,i)=>{
  let dot=0,n=0;
  for(let j=0,k=i*1024;j<1024;j++){
   const x=matrix[k+j];dot+=x*q[j];n+=x*x;
  }
  return {id,score:dot/Math.sqrt(norm*n)};
 }).sort((a,b)=>b.score-a.score);
 const top=order.slice(0,4).map(x=>x.id);
 return {ids:[...new Set([...top.slice(0,3),lexical,top[3]].filter(Boolean))].slice(0,4),score:order[0].score};
}
