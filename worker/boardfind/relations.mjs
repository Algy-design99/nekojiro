// Offline only. Editorial speaker labels, never reader identities.
import assert from 'node:assert/strict';
const key=s=>s.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'');
export function speaker(label){
 const name=label.normalize('NFKC').replace(/\s+/g,'').replace(/:\d\d\/\d\d\/\d\d.*$/,'');
 if(/^黒沼(?:幻司)?(?:◆(?:KURO\/184|KuroNuma))?$/i.test(name))return '黒沼幻司';
 if(/^(?:管理人・?)?猫じろう(?:★|◆管理人)?$/.test(name))return '猫じろう';
 if(/^ソース爺◆SOURCE\/2$/.test(name))return 'ソース爺';
 if(/^年金砲◆NENKIN\/7$/.test(name))return '年金砲';
 if(name==='瓦版太郎★')return '瓦版太郎';
 return '';
}
const stop=/^(?:ニュース速報|日常コメディ|過去ログ|オカルト|インターネット|掲示板|エンタメ|黒沼幻司|黒沼先生|猫じろう|殺人事件|ジャーナリスト|ゲーム|イベント|アンチスレ|トラブル|マンション|コメント|ランキング|シリーズ|インタビュー|トレンド|アップデート|スーパー|スポーツ|アメリカ)$/;
const topics='ふたご座流星群 歯医者 天袋 靴べら 玄関 台所 冷蔵庫 タイマー 時計屋 郵便受け 洗面所 歯科医院 風呂 インターホン 浴室 江戸時代 寺子屋 地震 津波 台風 大谷翔平 ドジャース 消費税 アメリカ大統領 トランプ 習近平 ウクライナ 北朝鮮 韓国 中国 台湾 クマ 熊出没 サイバー攻撃 ランサムウェア 不正アクセス 個人情報流出 生成AI 半導体 グラボ GPU 戦国時代 中国軍 小学校 物価高 ふるさと納税'.split(' ');
const specific=new Set('草野球 高市首相 商店街 回覧板 プリン カレンダー スリッパ 札幌 イラン 大捜査線 植木鉢 国会 カレー 町内会 喫茶店 タオル 家族会議 漫画 椅子 公開収録 カセット ラジオ 宿屋 NVIDIA ロシア 震度 NASA 金融政策 利上げ イスラエル ひき逃げ 消費税減税法案 コップ PASMO 防衛費 名鉄犬山線 座布団 減税 硤合憲三 地震速報 ノーベル賞 不審者 隣人 トイレ 同窓会 イヤホン ファミコン 生成ＡＩ プログラミング 織田信長 徳川家康 戦国武将 豊臣秀吉 高校野球 貯金箱 押し入れ 中国軍'.split(' '));
const sensitive=s=>/死去|死亡|訃報|殺害|殺人|発砲|重体|重傷|負傷/.test(s);
function labels(d){
 const set=new Set();
 for(const s of [...topics,...d.tags,...(d.title.match(/[一-龠々]{2,10}|[ァ-ヶー]{3,18}|[a-zA-Z][a-zA-Z0-9.+-]{2,}/g)||[])]){
  if(s.length<2||s.length>22||stop.test(s)||!d.title.includes(s))continue;
  if(!topics.includes(s)&&!specific.has(s)&&!(/^[一-龠々ァ-ヶー]{4,}|^[A-Z0-9]{3,}$/.test(s)))continue;
  if(s==='中国'&&/中国地方/.test(d.title))continue;
  if(s==='クマ'&&/マスクマ|クマムシ/.test(d.title))continue;
  set.add(s);
 }
 return set;
}
export function build(docs,site){
 const list=docs.filter(d=>d[site]).map(d=>{
  const actors=new Map();
  for(const [n,a,b] of d.rows){
   const k=speaker(a);if(!k||!b)continue;
   if(!actors.has(k))actors.set(k,[]);
   actors.get(k).push(n);
  }
  const intro=d.rows.slice(0,4).map(r=>r[2]).join(' ');
  return {id:d[site],title:d.title,actors,labels:labels(d),intro,board:d.board,news:/^【|死亡|事故|殺害|訃報/.test(d.title)&&!/^【相談】/.test(d.title)};
 });
 const freq=new Map();
 for(const d of list)for(const w of d.labels)freq.set(w,(freq.get(w)||0)+1);
 const graph={};
 for(const a of list){
  const people=[],related=[];
  for(const [name,lines] of a.actors){
   const targets=list.filter(b=>b!==a&&b.actors.has(name)&&key(b.title)!==key(a.title));
   if(!targets.length)continue;
   const score=b=>Number(b.news===a.news)*12+Number(!!a.board&&b.board===a.board)*3+Number(b.title.includes(name))*2+Math.min(5,b.actors.get(name).length)/5;
   targets.sort((b,c)=>score(c)-score(b)||Math.abs(Number(a.id)-Number(b.id))-Math.abs(Number(a.id)-Number(c.id)));
   people.push({name,no:lines[0],count:lines.length,targets:targets.map(b=>[b.id,b.actors.get(name)[0]])});
  }
  for(const b of list){
   if(a===b||key(a.title)===key(b.title))continue;
   const direct=a.title.length>=10&&b.intro.includes('「'+a.title+'」')||b.title.length>=10&&a.intro.includes('「'+b.title+'」');
   const common=[...a.labels].filter(w=>b.labels.has(w)&&freq.get(w)<=24).sort((x,y)=>y.length-x.length||freq.get(x)-freq.get(y));
   const weak=/^(椅子|札幌|中国|台湾|イラン|韓国|ロシア|NASA|国会|ノーベル|米国|ポスター|FAX|台湾|イスラエル)$/;
   if(!direct&&(!common.some(w=>!weak.test(w))||sensitive(a.title)!==sensitive(b.title)))continue;
   const topic=direct?'本文で言及':common.find(w=>!weak.test(w));
   related.push({id:b.id,topic,score:direct?100:common.length*3+topic.length+1/freq.get(topic)});
  }
  related.sort((x,y)=>y.score-x.score);
  const picks=related.slice(0,3).map(({id,topic})=>({id,topic}));
  if(people.length||picks.length)graph[a.id]={people,topics:picks};
 }
 const byId=new Map(list.map(t=>[t.id,t]));
 for(const [id,g] of Object.entries(graph)){
  for(const p of g.people){
   assert.equal(byId.get(id).actors.get(p.name)[0],p.no);
   for(const [to,no] of p.targets){assert.notEqual(id,to);assert.equal(byId.get(to).actors.get(p.name)[0],no)}
  }
  for(const t of g.topics){
   assert(t.id!==id&&byId.has(t.id));
   if(t.topic!=='本文で言及')assert([id,t.id].every(i=>byId.get(i).title.includes(t.topic)));
  }
 }
 return {graph,titles:Object.fromEntries(list.map(t=>[t.id,t.title]))};
}
