// Merge public Japanese Wikidata names only when P1902 matches our artist.
import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const refs=read('worker/music/identities.json'),cache=read('worker/music/names.json');
const entries=Object.entries(refs);
const jobs=read('worker/music/branches.json').jobs.filter(j=>j.name);
const day=Math.floor(Date.now()/86400000);
// Resolve by artist ID first. Wikipedia titles can differ in case or require a qualifier.
const pending=jobs.filter(j=>!cache[j.id]&&/^[A-Za-z0-9]{22}$/.test(j.id));
const unresolved=Array.from({length:Math.min(12,pending.length)},(_,i)=>pending[(day*12+i)%pending.length]);
if(unresolved.length)try{
 const query='SELECT ?a ?id WHERE { VALUES ?id { '+unresolved.map(j=>JSON.stringify(j.id)).join(' ')+' } ?a wdt:P1902 ?id }';
 const r=await fetch('https://query.wikidata.org/sparql?format=json&query='+encodeURIComponent(query),{headers:{'User-Agent':'TSUKASAMusic/1.0 (https://algy-design99.github.io/nekojiro/music/)'},signal:AbortSignal.timeout(18000)});
 if(!r.ok)throw Error('HTTP '+r.status);
 const rows=(await r.json()).results.bindings;
 for(const job of unresolved){
  const matches=rows.filter(t=>t.id?.value===job.id);
  const id=matches[0]?.a?.value?.split('/').pop();
  if(matches.length===1&&/^Q\d+$/.test(id)&&!entries.some(([,a])=>a.id===job.id))entries.push([id,job]);
 }
}catch(e){console.warn('Artist lookup unavailable',e.message)}
for(let i=0;i<Math.min(12,jobs.length);i++){
 const j=jobs[(day*12+i)%jobs.length];
 if(!entries.some(([,r])=>r.id===j.id))entries.push(['',j]);
}
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
for(const site of ['ids','jawiki','enwiki']){
 const known=site==='ids';
 const chosen=entries.filter(([qid])=>!!qid===known);
 if(!chosen.length)continue;
 try{
 const url=new URL('https://www.wikidata.org/w/api.php');
 const target=known?{ids:chosen.map(([id])=>id).join('|')}:{sites:site,titles:chosen.map(([,a])=>a.name.replace(/\|/g,'')).join('|')};
 url.search=new URLSearchParams({action:'wbgetentities',...target,props:'claims|labels|aliases',languages:'ja|en',format:'json'});
 const res=await fetch(url,{headers:{'User-Agent':'TSUKASAMusic/1.0 (https://algy-design99.github.io/nekojiro/music/)'},signal:AbortSignal.timeout(12000)});
 if(!res.ok)break;
 for(const e of Object.values((await res.json()).entities)){
 const ids=e.claims?.P1902?.filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak.datavalue?.value);
 if(ids?.length!==1)continue;
 const match=chosen.find(([,a])=>a.id===ids[0])?.[1];if(!match)continue;
 // Former official names need an end date on the same verified entity.
 const former=(e.claims?.P1448||[]).filter(c=>c.rank!=='deprecated'&&c.qualifiers?.P582?.some(q=>q.snaktype==='value')).map(c=>c.mainsnak.datavalue?.value).filter(v=>['ja','en'].includes(v?.language)).map(v=>v.text);
 const readings=(e.claims?.P1814||[]).filter(c=>c.rank!=='deprecated').map(c=>c.mainsnak.datavalue?.value);
 const names=[...former,...readings,e.labels?.ja?.value,e.labels?.en?.value,...(e.aliases?.ja||[]).map(x=>x.value),...(/^[a-zA-Z .-]+$/.test(match.name)?[]:(e.aliases?.en||[]).map(x=>x.value))];
 cache[ids[0]]={name:match.name,aliases:[...new Set(names.filter(n=>typeof n==='string'&&n.length<=48&&norm(n)!==norm(match.name)&&(/^[ァ-ヺー・]{3,}$/.test(n)||/^[a-zA-Z .-]{6,}$/.test(n)||readings.includes(n)&&/^[ァ-ヺ]{2}$/.test(n))))].slice(0,10)};
 }
 await wait(1500);
 }catch(e){console.warn('retained previous aliases',e.message);break}
}
// ---- 登録歌手全員分の読み・略称をローカルで自動補完する ----
// Wikidata由来の読みが無い歌手でも「うただ」型（読み3文字）で着くように、
// 歌手名そのもの（部分一致の母体）・ローマ字→カタカナ変換・既知の英単語読み・
// 冠詞除去・略称を生成する。衝突したキーは曖昧として落とす（誤爆防止）。
const kata=s=>norm(s).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
const SYL={a:'ア',i:'イ',u:'ウ',e:'エ',o:'オ',ka:'カ',ki:'キ',ku:'ク',ke:'ケ',ko:'コ',sa:'サ',shi:'シ',si:'シ',su:'ス',se:'セ',so:'ソ',ta:'タ',chi:'チ',ti:'チ',tsu:'ツ',tu:'ツ',te:'テ',to:'ト',na:'ナ',ni:'ニ',nu:'ヌ',ne:'ネ',no:'ノ',ha:'ハ',hi:'ヒ',fu:'フ',hu:'フ',he:'ヘ',ho:'ホ',ma:'マ',mi:'ミ',mu:'ム',me:'メ',mo:'モ',ya:'ヤ',yu:'ユ',yo:'ヨ',ra:'ラ',ri:'リ',ru:'ル',re:'レ',ro:'ロ',wa:'ワ',wo:'ヲ',ga:'ガ',gi:'ギ',gu:'グ',ge:'ゲ',go:'ゴ',za:'ザ',ji:'ジ',zi:'ジ',zu:'ズ',ze:'ゼ',zo:'ゾ',da:'ダ',de:'デ',do:'ド',ba:'バ',bi:'ビ',bu:'ブ',be:'ベ',bo:'ボ',pa:'パ',pi:'ピ',pu:'プ',pe:'ペ',po:'ポ',kya:'キャ',kyu:'キュ',kyo:'キョ',sha:'シャ',shu:'シュ',sho:'ショ',cha:'チャ',chu:'チュ',cho:'チョ',nya:'ニャ',nyu:'ニュ',nyo:'ニョ',hya:'ヒャ',hyu:'ヒュ',hyo:'ヒョ',mya:'ミャ',myu:'ミュ',myo:'ミョ',rya:'リャ',ryu:'リュ',ryo:'リョ',ja:'ジャ',ju:'ジュ',jo:'ジョ',fa:'ファ',fi:'フィ',fe:'フェ',fo:'フォ',va:'ヴァ',vi:'ヴィ',vu:'ヴ',ve:'ヴェ',vo:'ヴォ',wi:'ウィ',we:'ウェ',she:'シェ',che:'チェ',je:'ジェ'};
const WORD={the:'ザ',of:'オブ',and:'アンド',green:'グリーン',apple:'アップル',children:'チルドレン',number:'ナンバー',back:'バック',bump:'バンプ',chicken:'チキン',weekend:'ウィークエンド',weeknd:'ウィークエンド',killers:'キラーズ',beach:'ビーチ',boys:'ボーイズ',king:'キング',gnu:'ヌー',love:'ラブ',equal:'イコール',milk:'ミルク',southern:'サザン',all:'オール',stars:'スターズ',young:'ヤング',boy:'ボーイ',never:'ネバー',broke:'ブローク',again:'アゲイン',summer:'サマー',walker:'ウォーカー',whiskey:'ウィスキー',myers:'マイヤーズ',future:'フューチャー',baby:'ベイビー',black:'ブラック',white:'ホワイト',red:'レッド',blue:'ブルー',gold:'ゴールド',star:'スター',moon:'ムーン',sun:'サン',night:'ナイト',day:'デイ',heart:'ハート',soul:'ソウル',rock:'ロック',pop:'ポップ',jazz:'ジャズ',core:'コア',novel:'ノベル',chilli:'チリ',beans:'ビーンズ',league:'リーグ',legends:'レジェンズ',high:'ハイ',classified:'クラシファイド',royal:'ロイヤル',brats:'ブラッツ',parquet:'パーケット',courts:'コーツ',bonez:'ボーンズ',migos:'ミーゴス',drake:'ドレイク',taylor:'テイラー',swift:'スウィフト',olivia:'オリヴィア',rodrigo:'ロドリゴ',dean:'ディーン',morgan:'モーガン',wallen:'ウォーレン',ella:'エラ',langley:'ラングレー',donny:'ダニー',hathaway:'ハサウェイ',doris:'ドリス',post:'ポスト',malone:'マローン',travis:'トラヴィス',scott:'スコット',sophie:'ソフィー',powers:'パワーズ',ava:'エイヴァ',max:'マックス',lily:'リリー',rose:'ローズ',depp:'デップ',ramsey:'ラムジー',savage:'サヴェージ',khaled:'ハレド',jennie:'ジェニー',vaundy:'バウンディ',nulbarich:'ナルバリッチ',yoasobi:'ヨアソビ',ado:'アド',illit:'アイリット',boa:'ボア',sza:'シザ',tws:'トゥース',noa:'ノア',giga:'ギガ',bestie:'ベスティ',zohan:'ゾハン',aron:'アロン',prof:'プロフ',babe:'ベイブ',steph:'ステフ',jaydee:'ジェイディー',disiz:'ディジーズ',kaaris:'カーリス',davido:'ダヴィド',uhuru:'ウフル',chilla:'チラ',cassian:'カシアン',arcane:'アーケイン',kodak:'コダック',youngboy:'ヤングボーイ',templime:'テンプライム',chilla:'チラ',danyl:'ダニル',nay:'ネイ',camaeleon:'カメレオン',john:'ジョン',floreani:'フロレアニ',rufus:'ルーファス',avex:'エイベックス',villshana:'ヴィルシャナ',lazinesss:'レイジネス',whale:'ホエール',dont:'ドント',sleep:'スリープ',cole:'コール',mj:'エムジェイ',architechs:'アーキテクツ',caspar:'カスパー',malfa:'マルファ',lord:'ロード',glay:'グレイ',spitz:'スピッツ',perfume:'パフューム',smap:'スマップ',tokio:'トーキオ',twice:'トゥワイス',seventeen:'セブンティーン',bts:'ビーティーエス'};
function romajiToKata(word){
 let s=word.toLowerCase().replace(/l/g,'r').normalize('NFD').replace(/[̀-ͯ]/g,''),out='';
 while(s){
  if(s.length>1&&s[0]===s[1]&&!'aiueon'.includes(s[0])){out+='ッ';s=s.slice(1);continue}
  const m=s.match(/^(kya|kyu|kyo|sha|shu|sho|cha|chu|cho|nya|nyu|nyo|hya|hyu|hyo|mya|myu|myo|rya|ryu|ryo|shi|chi|tsu|she|che|fa|fi|fe|fo|va|vi|vu|ve|vo|wi|we|ja|ju|jo|je|[kstnhmyrwgzdbp]a|[kstnhmyrwgzdbp]i|[kstnhmyrwgzdbp]u|[kstnhmyrwgzdbp]e|[kstnhmyrwgzdbp]o|fu|ji|a|i|u|e|o)/);
  if(m){out+=SYL[m[0]];s=s.slice(m[0].length);continue}
  if(s[0]==='n'){out+='ン';s=s.slice(1);continue}
  return null; // 読めない綴りは無理に変換しない
 }
 return out;
}
function derivedAliases(name){
 const out=new Set();
 const add=v=>{if(v&&v.length>=2)out.add(kata(v))};
 add(name); // 歌手名そのもの（部分一致の母体）
 const bare=name.replace(/^the\s+/i,'');
 if(bare!==name)add(bare);
 const words=name.replace(/([a-z])([A-Z])/g,'$1 $2').split(/[\s.&'’-]+/).filter(Boolean);
 const kataWords=words.map(w=>WORD[w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')]||romajiToKata(w));
 if(kataWords.every(Boolean)&&kataWords.join('').length>=3)add(kataWords.join(''));
 if(kataWords[0]&&kataWords[0].length>=3)add(kataWords[0]);
 if(bare!==name){const bw=bare.split(/[\s.&'’-]+/).filter(Boolean).map(w=>WORD[w.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')]||romajiToKata(w));if(bw.every(Boolean))add(bw.join(''))}
 // 略称: 各単語の頭文字（3語以上）・先頭単語のみ
 if(words.length>=3)add(words.map(w=>w[0]).join(''));
 if(words.length>=2&&words[0].length>=3)add(words[0]);
 return [...out];
}
const registered=new Set();
for(const t of [...read('music/tracks.json'),...read('worker/music/reserve.json')])for(const a of t.artist.split(/[,＆&]/))registered.add(a.trim());
for(const j of jobs)if(j.name)registered.add(j.name);
for(const a of Object.values(cache))registered.add(a.name);
const records=Object.values(cache),out=new Map(),blocked=new Set();
const put=(k,name)=>{if(!k||k.length<2)return;if(out.has(k)&&out.get(k)!==name){blocked.add(k);out.delete(k);return}if(!blocked.has(k))out.set(k,name)};
for(const a of records)for(const alias of a.aliases)put(kata(alias),a.name);
for(const name of registered)for(const alias of derivedAliases(name))put(alias,name);
// 未登録の主要アーティスト種辞書は music/match.mjs の SEED が正。
// 生成側でも読み漏れを防ぐため、英字名の読みを WORD に足しておく（glay→グレイ等）。
for(const key of blocked)out.delete(key);
fs.writeFileSync('worker/music/names.json',JSON.stringify(cache,null,1)+'\n');
fs.writeFileSync('music/aliases.mjs','export default '+JSON.stringify(Object.fromEntries(out),null,1)+';\n');
console.log('aliases',out.size);
