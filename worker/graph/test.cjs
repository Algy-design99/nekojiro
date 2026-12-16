const fs=require('fs'),assert=require('assert/strict'),vm=require('vm');
const read=f=>fs.readFileSync(process.argv[2]+'/'+f,'utf8');
const {nodes,edges,paths,extra:candidates}=JSON.parse(read('graph.json'));
const current=require('../../research/connections.json');
const find=k=>{const n=nodes.find(n=>n.ld===String(k)||n.id===k);assert(n,String(k));return n.id};
let n=0;
function check(k,terms,expected){
 for(const term of terms.split(',')){
  const key=find(k);
  assert.equal(edges.some(e=>e.from===key&&e.to.endsWith('|'+term)),expected,k+' '+term);
  n++;
 }
}
check(16182816,'NICHIJO,ロータリ除雪,除雪車',true);
check(16184574,'日本フイルコン,製紙用ワイヤー,製紙',true);
check(16249089,'キッコーマン,鮮度保持',true);
check(16228058,'明治,テンパリング',true);
check(16183459,'寺岡精工,計量値付機',true);
check(16207958,'イシダ,X線検査',true);
check(16225690,'サトウ食品,個包装',true);
check(16204299,'ガラスビーズ,再帰反射',true);
check(16204454,'ポッターズ・バロティーニ,ガラスビーズ',true);
check(16208922,'東洋製罐,二重巻締',true);
check(16182816,'油圧,モリタ',false);
check(16196731,'明治',false);
check(16236677,'ガラスビーズ',false);
check(16204299,'ガラス繊維',false);
check(16222954,'ペットボトル',false);
check('15077176.html','トナー',false);
check('13760285.html','トナー',false);
check('15020250.html','値札',false);
check('14967608.html','冷蔵庫',false);
for(const [a,b,t,ok] of [
 [16204299,16204454,'再帰反射',true],[16204299,16207136,'ガラスビーズ',true],
 [16235738,16208922,'加熱殺菌',true],[16235738,16208922,'東洋製罐',true],
 [16238275,16236157,'MSI',true],[16184574,16251672,'紙が製品になるまで',true],
 [16183459,16184869,'売り場の値札',true],[16182816,16226556,'冬の道路を守る仕事',true],
 [16204144,'managed-1796303437668.html','発酵',false],[16251394,16239552,'断熱',false],
 [16236084,16235889,'換気',false],[16184574,16235783,'',false],['13724837.html','13724781.html','',false]
]){
 const p=find(a),q=find(b);
 assert.equal(paths.some(([i,label,j])=>[i,j].includes(p)&&[i,j].includes(q)&&(!t||label.endsWith('|'+t))),ok,t);
 n++;
}
const pairs=new Set(),extra=new Set(),ids=new Set();
for(const [a,t,b] of paths){
 const key=[a,b].sort().join('/');
 pairs.add(key);ids.add(a);ids.add(b);
 if(!current[a]?.some(([k])=>k===b)&&!current[b]?.some(([k])=>k===a))extra.add(key);
}
console.log({checks:n,articles:ids.size,pairs:pairs.size,candidates:new Set(candidates.map(([a,t,b])=>a+'|'+b)).size});
const html=read('調査室の接点.html');
const el=()=>({children:[],dataset:{},classList:{toggle(){}},value:'',append(x){this.children.push(x)},replaceChildren(){this.children=[]}});
const ui={},document={createElement:el,getElementById:id=>ui[id]??=el()};
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{document});
assert.equal(ui.items.children.length,nodes.length);
ui.q.value='東洋製罐';ui.q.oninput();
assert(ui.items.children.length>=3);
ui.items.children.find(x=>x.dataset.key==='企業|東洋製罐').onclick();
assert.equal(ui.panel.children.filter(c=>c.onclick).length,2);
ui.panel.children.find(c=>c.onclick).onclick();
assert(ui.panel.children.some(c=>c.children?.some(x=>x.textContent?.includes('加熱殺菌'))));
console.log('Viewer OK');
