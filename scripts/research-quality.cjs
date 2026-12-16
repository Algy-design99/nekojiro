// Read-only checks of the published search data. Run: node scripts/research-quality.cjs <output> [previous.json]
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const {performance}=require('node:perf_hooks');
const root=path.join(__dirname,'../research'), read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'');
const fixture=read(path.join(__dirname,'research-questions.tsv')).trim().split(/\r?\n/).filter(x=>!x.startsWith('#'));
const suite=crypto.createHash('sha256').update(fixture.join('\n')).digest('hex').slice(0,12);
const questions=fixture.flatMap(line=>{
 const [keys,...qs]=line.split('|');
 if(!keys||qs.length!==2)throw Error('質問セットの形式エラー');
 return qs.map((q,i)=>({q,group:i?'言い換え':'基本',targets:keys.split(',').map(k=>k+'.html')}));
});
if(questions.length!==100||new Set(questions.map(x=>x.q)).size!==100)throw Error('100問の欠落または重複');
const own=(a,b)=>Object.hasOwn(a,b);
function assess(docs,graph,files,find,exists){
 const issues=[],review=[],ranks=[],times=[];
 const ids=Object.keys(docs),index=new Set(files);
 if(!files.length||index.size!==files.length)issues.push('記事一覧が空、または重複あり');
 for(const file of index)if(!own(docs,file))issues.push('検索対象にない記事 '+file);
 for(const id of Object.keys(graph))if(!own(docs,id))issues.push('不明な関連元 '+id);
 let links=0,covered=0;
 for(const id of ids){
  const a=docs[id],rows=graph[id]??[],used=new Set();
  if(!index.has(id)||!/^[\w-]+\.html$/.test(id)||!exists(id))issues.push('公開ページ不整合 '+id);
  if(!a.t||!a.s.length||!Object.keys(a.v).length)issues.push('検索情報が空 '+id);
  if(!Array.isArray(rows)||rows.length>3)issues.push('関連件数不正 '+id);
  if(rows.length)covered++;
  for(const [k,title,label] of rows){
   links++;
   const b=docs[k],key=id+' → '+k;
   if(!own(docs,k)||k===id||used.has(k)||title!==b.t||title===a.t){issues.push('無効・重複・自己参照・題名不一致 '+key);continue}
   used.add(k);
   if(!label||![a,b].every(x=>x.related?.includes(label)||x.g.includes(label)||own(x.v,label)))issues.push('共通語の根拠なし '+key);
   const common=Object.keys(a.v).filter(x=>own(b.v,x));
   if(!(a.related?.includes(label)&&b.related?.includes(label))&&!a.g.some(x=>b.g.includes(x))&&common.length<2)review.push({key,label,source:a.t,title});
  }
 }
 for(const {q,group,targets} of questions){
  if(!targets.some(t=>own(docs,t)))issues.push('正解記事が見つからないため設問を再確認 '+q);
  const start=performance.now(),hits=find(q,docs).slice(0,4);
  times.push(performance.now()-start);
  for(const h of hits)if(!h.best||!docs[h.id]?.s.includes(h.best))issues.push('抜粋の不整合 '+q);
  const rank=hits.findIndex(h=>targets.includes(h.id))+1;
  ranks.push({q,group,targets,rank,hits:hits.map(h=>h.id)});
 }
 times.sort((a,b)=>a-b);
 return {suite,articles:ids.length,covered,links,ranks,review,issues,p95ms:+times[94].toFixed(1)};
}
function score(list){
 const n=list.length;
 return {first:list.filter(x=>x.rank===1).length,hit:list.filter(x=>x.rank).length,n,
  mrr:+(list.reduce((s,x)=>s+(x.rank?1/x.rank:0),0)/n).toFixed(4)};
}
function compare(r,prev){
 const drops=[],gains=[],alerts=[];
 if(prev?.suite!==r.suite)return {drops,gains,alerts:['同一設問の比較元なし']};
 r.ranks.forEach(({q,rank},i)=>{
  const old=prev.positions[i];
  if(old!==rank)( (old||5)<(rank||5)?drops:gains ).push(q+'（'+(old||'圏外')+' → '+(rank||'圏外')+'）');
 });
 if(drops.length)alerts.push('順位低下 '+drops.length+'問');
 if(r.covered/r.articles<prev.covered/prev.articles-.02)alerts.push('関連記事の付与率が2ポイント超低下');
 if(r.bytes>prev.bytes*1.2)alerts.push('データ容量が20%以上増加');
 if(prev.p95ms&&r.p95ms>Math.max(50,prev.p95ms*2))alerts.push('検索時間が前回の2倍を超過（参考値）');
 const added=r.review.filter(x=>!prev.review.includes(x.key));
 if(added.length)alerts.push('共通語が少ない関連リンクが新たに'+added.length+'件');
 return {drops,gains,alerts};
}
function snapshot(r){
 return {suite,sha:r.sha,date:r.date,articles:r.articles,covered:r.covered,links:r.links,bytes:r.bytes,
  p95ms:r.p95ms,positions:r.ranks.map(x=>x.rank),review:r.review.map(x=>x.key)};
}
function main(){
 const out=path.resolve(process.argv[2]||'quality-report');
 fs.mkdirSync(out,{recursive:true});
 const get=name=>read(path.join(root,name));
 const docs=JSON.parse(get('knowledge.json')),graph=JSON.parse(get('connections.json'));
 const files=[...get('index.html').matchAll(/<h3><a href="archives\/([^"]+)"/g)].map(x=>x[1]);
 const r=assess(docs,graph,files,require('../research/knowledge.js').find,id=>fs.existsSync(path.join(root,'archives',id)));
 r.sha=process.env.QUALITY_SHA||'local';r.date=new Date().toISOString();
 r.bytes=['knowledge.json','connections.json'].reduce((s,f)=>s+fs.statSync(path.join(root,f)).size,0);
 const baseline=path.join(__dirname,'research-baseline.json');
 const initial=fs.existsSync(baseline)?JSON.parse(read(baseline)):null;
 const last=process.argv[3]&&fs.existsSync(process.argv[3])?JSON.parse(read(process.argv[3])):null;
 const prev=last?.suite===suite?last:initial;
 const changes=compare(r,prev),stats=score(r.ranks);
 const fmt=s=>s.first+'/'+s.n+' | '+s.hit+'/'+s.n+' | '+s.mrr;
 const lines=['# 猫じろう調査室　検索品質レポート',r.date+'　'+r.sha.slice(0,10),'',
 '対象 | 1位 | 上位4件 | MRR@4','---|---:|---:|---:',
 ...['基本','言い換え','全問'].map(g=>g+' | '+fmt(score(r.ranks.filter(x=>g==='全問'||x.group===g))))];
 for(const [name,s] of [['前回',last],['初回基準',initial]])if(s?.suite===suite)lines.push(name+' | '+fmt(score(s.positions.map(rank=>({rank})))));
 lines.push('','正解記事が圏外なら0点、1〜4位なら順位の逆数を平均。固定設問による比較用の値です。','',
 '公開 '+r.articles+'本 ／ 関連あり '+r.covered+'本 ／ '+r.links+'リンク ／ 不整合 '+r.issues.length+'件',
 '', '検索データ合計 '+r.bytes+' バイト ／ 検索時間 p95 '+r.p95ms+' ms（通信を除くNode環境）',
 '', '比較元　'+(prev===last&&last?'前回の検査':'初回基準'),'',
 ...changes.alerts.map(x=>'⚠ '+x),'',
 '## 順位低下 '+changes.drops.length+'問',...changes.drops.map(s=>'- '+s),
 '## 順位上昇 '+changes.gains.length+'問',...changes.gains.map(s=>'- '+s),
 '## 不整合',...r.issues.slice(0,30).map(x=>'- '+x),
 '## 関連性の目視候補 '+r.review.length+'件','テーマの一致がなく共通語が1語以下。誤りの確定ではありません。',
 ...r.review.slice(0,30).map(x=>'- '+x.key+'（'+x.label+'） '+[x.source,x.title].map(t=>t.replace(/[<>\[\]@]/g,'').slice(0,32)).join(' → ')),
 '## 正解が上位4件にない質問',...r.ranks.filter(x=>!x.rank).map(x=>'- '+x.q+'　期待 '+x.targets.join(' / ')),'');
 const write=(name,str)=>fs.writeFileSync(path.join(out,name),str);
 write('report.md',lines.join('\n'));
 write('details.json',JSON.stringify({...r,changes},null,2));
 write('snapshot.json',JSON.stringify(snapshot(r),null,2)+'\n');
 write('ranks.csv','\uFEFF'+[['区分','質問','順位','正解候補','1位','2位','3位','4位'],...r.ranks.map(x=>[x.group,x.q,x.rank||'圏外',x.targets.map(t=>docs[t]?.t||t).join(' / '),...x.hits.map(id=>docs[id].t)])].map(row=>row.map(s=>'"'+String(s).replace(/^[=+\-@]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'));
 console.log(stats,r.articles,r.links,r.review.length,r.bytes,r.p95ms,changes.alerts,r.issues.slice(0,5));
 if(process.env.GITHUB_ACTIONS)for(const msg of changes.alerts)console.log('::warning::'+msg);
 if(r.issues.length)process.exitCode=1;
}
module.exports={assess,compare,snapshot,score};
if(require.main===module)main();
