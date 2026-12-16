const {groups,alias,same}=require('./topics.json');
const assert=require('node:assert/strict');
const norm=t=>t.normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
const family=new Map(same.flatMap(a=>a.map(k=>[k,a[0]])));
const topicRules=[
 ['印刷を定着させる技術',/印刷/,/硬化|インク|トナー|定着/],
 ['道路の白線を支える仕事',/道路|路面|車線/,/白線|区画線|再帰反射/],
 ['冬の道路を守る仕事',/除雪|融雪|凍結防止|塩をまく/,/道路|雪道|路面|除雪車/],
 ['売り場の値札',/値札|値付|商品マスター|janコード/i,/レジ|スーパー|値付|値札/],
 ['冷凍食品を届けるまで',/冷凍|冷蔵/,/冷凍庫|凍らせ|輸送|冷凍便|コールドチェーン/],
 ['食品の鮮度を守る包装',/鮮度|保存|酸素/,/包装|ボトル|缶詰|パック/],
 ['ゲーム録画の保存先',/録画/,/ssd|容量|ストレージ/i],
 ['グラボの取り付け',/グラボ|グラフィックボード/,/スロット|ケース|取り付け|抜く/],
 ['幕末の新選組',/新選組|新撰組/,/幕末|京都|隊長|局長|池田屋|新選組|新撰組/],
 ['半導体の製造',/半導体/,/製造|工場|素材|原料|ウエハ|ウェハ/],
 ['結露を防ぐ仕組み',/結露|曇り/,/窓|ガラス|湿度|防止/],
 ['分散環境での合意',/分散/,/合意|リーダー|レプリカ|障害/],
 ['新NISAと資産形成',/nisa/i,/投資|積立|資産形成/],
 ['設備の点検と保守',/点検|予兆|保守/,/設備|エレベーター|ホームドア|機械/],
 ['食品工場の機械',/食品工場|食品製造/,/機械|装置|検査|ロボット/]
];
function liveId(k){return alias[k]||/^(?:managed-ld-)?(\d{8})(?:-r\d+)?\.html$/.exec(k)?.[1]}
// Re-evaluate the reviewed reading paths at build time, from title AND body.
const paths=[
 ['食品の鮮度を守る包材',/食品トレー|吸水シート|醤油.*ボトル|鮮度保持容器/,/鮮度保持/,/酸化|酸素/],
 ['グラボ選びと消費電力',/中古グラボ|グラボ.*推奨|グラボ.*電源容量/,/消費電力/,/電源ユニット|保証/],
 ['パソコン代に含まれるWindowsの使用権',/自作PC.*BTO|Windows.*ライセンス/i,/Windows/i,/ライセンス/],
 ['東洋製罐の容器と加熱殺菌',/東洋製罐/,/加熱殺菌/,/密封/],
 ['ゲーム録画に必要なメモリと保存容量',/ゲーム録画.*(?:メモリ|SSD)|(?:メモリ|SSD).*ゲーム録画/i,/録画/,/保存/,/SSD/i,/動画編集|保存容量/],
 ['AIが記事を利用したときの書き手の収入',/AI検索|AI.*書き手|AI学習.*還元/,/AI/,/還元|ライセンス/,/対価|流入/],
 ['AIはどの指示に従うのか',/AIエージェント|Claude.*憲法|プロンプトインジェクション/i,/安全/,/指示/]
];
function classify(docs,corpus){
 for(const [k,d] of Object.entries(docs)){
  const body=corpus[k].filter(s=>!/^\p{Extended_Pictographic}/u.test(s)).join('\n').normalize('NFKC');
  delete d.paths;
  const matched=paths.filter(([,title,...tests])=>title.test(d.t.normalize('NFKC'))&&tests.every(re=>re.test(body)));
  if(matched.length)d.paths=matched.map(([name])=>name);
 }
}
function catalog(docs){
 const map={};
 for(const [key,list] of Object.entries(groups))for(const k of list)if(docs[k])(map[k]??=[]).push(key);
 for(const [k,d] of Object.entries(docs)){
  for(const [tag,...patterns] of topicRules){
   if(!map[k]&&patterns.every(re=>re.test(d.t)))map[k]=[tag];
  }
  for(const tag of d.paths||[])(map[k]??=[]).push(tag);
 }
 return map;
}
function build(docs,matrix){
 const ids=Object.keys(docs),byTopic={},membership=catalog(docs);
 const pos=new Map(ids.map((k,i)=>[k,i]));
 if(matrix)assert.equal(matrix.length,ids.length*1024);
 const lengths=matrix&&ids.map((_,i)=>Math.sqrt(matrix.subarray(i*1024,i*1024+1024).reduce((n,v)=>n+v*v,0)));
 const normalized=ids.map(k=>norm(docs[k].t)),seenTitles=new Set();
 const key=k=>family.get(k)||liveId(k)||norm(docs[k].t);
 const adult=k=>/成人向け|アダルト|pornhub|mindgeek|xvideos|緊縛|性風俗|性産業|ポルノ/i.test(docs[k].t);
 for(const [k,topics] of Object.entries(membership))for(const t of topics)(byTopic[t]??=[]).push(k);
 const graph={};
 for(const id of ids){
  const a=docs[id],i=pos.get(id),candidates=new Map();
  for(const t of membership[id]||[])for(const other of byTopic[t]){
   const b=docs[other],j=pos.get(other);
   if(key(id)===key(other)||normalized[i]===normalized[j]||adult(id)!==adult(other))continue;
   if(t==='恋愛の歴史'&&Math.abs(groups[t].indexOf(id)-groups[t].indexOf(other))>1)continue;
   let dot=0,shared=0;
   if(matrix)for(let p=0;p<1024;p++)dot+=matrix[i*1024+p]*matrix[j*1024+p];
   const similarity=matrix?dot/(lengths[i]*lengths[j]):0;
   for(const w of Object.keys(a.v))if(b.v[w]&&w.length>1)shared+=Math.min(a.v[w],b.v[w]);
   const score=similarity+.16*Math.min(shared/20,1)+.12/byTopic[t].length;
   const reviewed=a.paths?.includes(t);
   if(reviewed){candidates.set(other,{other,t,score,reviewed});continue}
   if(candidates.get(other)?.reviewed)continue;
   if(!candidates.has(other)||candidates.get(other).score<score)candidates.set(other,{other,t,score});
  }
  const rows=[],used=new Set();
  seenTitles.clear();
  const ranked=[...candidates.values()].sort((x,y)=>y.score-x.score||x.other.localeCompare(y.other));
  // Keep the two strongest suggestions, reserve one slot for a verified bridge.
  const bridge=ranked.findIndex(c=>c.reviewed);
  if(bridge>2)ranked.splice(2,0,...ranked.splice(bridge,1));
  const recordingMemory=k=>/ゲーム録画/.test(docs[k].t)&&/16GB/i.test(docs[k].t)&&/32GB/i.test(docs[k].t);
  if(ranked.some(c=>c.reviewed&&recordingMemory(c.other))){
   for(let j=ranked.length-1;j>=0;j--)if(!ranked[j].reviewed&&recordingMemory(ranked[j].other))ranked.splice(j,1);
  }
  for(const {other,t,score} of ranked){
   assert(Number.isFinite(score));
   if(used.has(key(other))||seenTitles.has(norm(docs[other].t)))continue;
   used.add(key(other));seenTitles.add(norm(docs[other].t));
   rows.push([other,docs[other].t,t]);
   if(rows.length===3)break;
  }
  if(rows.length)graph[id]=rows;
 }
 return graph;
}
function packet(graph,docs){
 const result={};
 for(const [k,rows] of Object.entries(graph)){
  assert(docs[k]&&rows.length<=3);
  const links=rows.map(([id,title,tag])=>[id,title,tag,liveId(id)||null]);
  result[k]=links;
  if(liveId(k))result[liveId(k)]=links;
 }
 return result;
}
module.exports={build,packet,catalog,liveId,classify};
function verify(graph,docs){
 const topics=catalog(docs);
 let count=0;
 for(const [id,links] of Object.entries(graph)){
  const used=new Set([id,liveId(id)||id,norm(docs[id].t)]);
  assert(links.length>0&&links.length<=3);
  for(const [to,title,tag] of links){
   assert(docs[to]&&docs[to].t===title&&/^[\w-]+\.html$/.test(to));
   assert(topics[id]?.includes(tag)&&topics[to]?.includes(tag),'Unverified topic: '+tag);
   assert(!same.some(pair=>pair.includes(id)&&pair.includes(to)));
   for(const v of new Set([to,liveId(to)||to,norm(title)])){
    assert(!used.has(v),'Duplicate: '+v);used.add(v);
   }
   const pair=docs[id].t+' '+title;
   assert(!(/鳥山明/.test(pair)&&/小南五郎/.test(pair)));
   assert(!(/YouTube/i.test(pair)&&/pornhub|xvideos|mindgeek/i.test(pair)));
   assert(!(/日本フイルコン/.test(pair)&&/リンレイ/.test(pair)));
   count++;
  }
 }
 console.log('Related:',Object.keys(graph).length,'sources,',count,'links');
}
module.exports.verify=verify;
