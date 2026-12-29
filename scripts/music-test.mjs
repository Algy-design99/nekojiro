import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

import {search,artistHeading} from '../music/match.mjs';
const rows=JSON.parse(readFileSync('music/tracks.json'));
assert(rows.length>=10);
for(const key of ['sp','id'])assert.equal(new Set(rows.map(t=>t[key])).size,rows.length);
for(const t of rows){
 assert(/^\d+$/.test(t.id)&&/^[A-Za-z0-9]{22}$/.test(t.sp)&&t.title&&t.artist);
 assert(t.bpm>=30&&t.bpm<=300&&t.f.length===5&&t.f.every(n=>Number.isInteger(n)&&n>=0&&n<=100));
 assert(search(rows,t.title).items.includes(t));
 assert(!search(rows,'',t).items.includes(t));
}
for(const q of ['夜の高速を一人で走る','雨の日にしっとり','朝から元気に','踊れる曲','切ないけどテンポは速い曲']){
 const r=search(rows,q);assert(r.items.length);console.log(q,r.items[0].title);
}
assert(search(rows,'切ないけどテンポは速い曲').items.every(t=>t.bpm>=120&&t.f[1]<55));
assert.equal(search(rows,'xyz678nohit').items.length,0);
assert.equal(search(rows,'   ').type,'empty');
console.log('tracks',rows.length);
assert(!search(rows,'帰りの電車で昔の友人を思い出したときに聴きたい音楽').labels.includes('走るリズム'));
const artistCheck=search([{title:'光（原曲歌手：宇多田ヒカル）',artist:'karaoke'},{title:'First Love',artist:'Hikaru Utada'}],'宇多田ヒカル');
assert.deepEqual(artistCheck.items.map(t=>t.artist),['Hikaru Utada']);
assert.equal(search([{title:'Hikaru Utada talks about Time',artist:'Hikaru Utada'}],'宇多田ヒカル').items.length,0);

const misuchiru=search([{title:'HANABI',artist:'Mr.Children'},{title:'足音 ～Be Strong',artist:'Mr.Children'}],'ミスチル');
assert.equal(artistHeading(misuchiru.items,'ミスチル')?.name,'Mr.Children');
assert.equal(artistHeading(misuchiru.items,'HANABI'),null);
assert.equal(artistHeading(search(rows,'夜の高速を一人で走る').items,'夜の高速を一人で走る'),null);
console.log('artist heading ok');

// 読み仮名・部分一致の回帰確認
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'うただ').items.length,1);
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'ウタダ').items.length,1);
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'utada').items.length,1);
assert.equal(search([{title:'HANABI',artist:'Mr.Children'}],'ミスチ').items.length,1);
assert.equal(search([{title:'First Love',artist:'Hikaru Utada'}],'うた').items.length,0);
console.log('reading partial ok');

// 自動補完された読み・略称（生成側 scripts/music-aliases.mjs）
assert.equal(search([{title:'白日',artist:'King Gnu'}],'キング').items.length,1);
assert.equal(search([{title:'高嶺の花子さん',artist:'back number'}],'バック').items.length,1);
assert.equal(search([{title:'Last Night',artist:'Morgan Wallen'}],'モーガン').items.length,1);
assert.equal(search([{title:'drivers license',artist:'Olivia Rodrigo'},{title:'Man I Need',artist:'Olivia Dean'}],'オリヴィ').items.length,0);
console.log('alias autofill ok');

// 歌手読み一致が曲名部分一致より先に来ること（うただ→宇多田ヒカル優先）
const utadaRows=[{title:'toi toi toi !! - うただま編 -',artist:'H.E. DEMON KAKKA'},{title:'First Love',artist:'Hikaru Utada'},{title:'求子歌出 (もとめごのうただし)',artist:'東京楽所'}];
for(const q of ['うただ','ウタダ','utada']){
 const r=search(utadaRows,q);
 assert.equal(r.items[0].artist,'Hikaru Utada',q);
 assert.equal(r.artist,'Hikaru Utada',q);
 assert.equal(artistHeading(r.items,q)?.name,'Hikaru Utada',q);
}
// カタログに歌手の曲が無くても見出しは出る
const noUtada=search(utadaRows.filter(t=>t.artist!=='Hikaru Utada'),'うただ');
assert.equal(artistHeading(noUtada.items,'うただ')?.name,'Hikaru Utada');
const misuchiru2=search([{title:'ミスチル特集',artist:'Various'},{title:'HANABI',artist:'Mr.Children'}],'ミスチル');
assert.equal(misuchiru2.items[0].artist,'Mr.Children');
console.log('artist priority ok');
// 部分一致は断定せず「もしかして」候補、完全一致の読みは優先
import {artistResolve} from '../music/match.mjs';
assert.deepEqual(artistResolve('うただ'),{term:'Hikaru Utada',exact:true});
assert.equal(artistResolve('ミスチ').exact,false);
// 読みが増えて部分一致が曖昧になったら、単独の「もしかして」に断定せず候補を返す
// （例: YOU→YoungBoy/Young Nudy/Young Thug）。候補が1組だけの間は suggestion になる。
const youSearch=search([{title:'YOU',artist:'Someone'}],'YOU');
assert(!youSearch.suggestion||youSearch.suggestion==='YoungBoy Never Broke Again');
assert(!youSearch.candidates||youSearch.candidates.includes('YoungBoy Never Broke Again'));
assert.equal(artistHeading([{title:'YOU',artist:'Someone'}],'YOU'),null);
console.log('suggestion ok');
// 意図判定
import {searchIntent} from '../music/match.mjs';
assert.equal(searchIntent('うただ').kind,'artist');
assert.equal(searchIntent('ミスチ').kind,'artist-candidate');
assert.equal(searchIntent('夜の高速を一人で走る').kind,'mood');
assert.equal(searchIntent('「覚えている歌詞の一節」').kind,'lyrics');
assert.equal(searchIntent('First Love').kind,'title');
console.log('intent ok');
// デンモク型・歌手候補
import {artistCandidates} from '../music/match.mjs';
assert(artistCandidates('うただ').some(c=>c.name==='Hikaru Utada'));
assert(artistCandidates('オリヴィ').length>=2);
assert.equal(artistCandidates('う').length,0);
console.log('artist candidates ok');
// 歌手名モード表示回帰: 入力欄を書き換えない／見出し宣言前に参照しない（描画停止防止）

const searchSrc=readFileSync(new URL('../music/search.mjs',import.meta.url),'utf8');
assert(!/input\.value\s*=\s*cands/.test(searchSrc),'input must not be rewritten to romaji');
assert(searchSrc.indexOf('const heading=')<searchSrc.indexOf('const suggestion='),'heading must be declared before suggestion');
assert(searchSrc.includes('カタログにこの歌手の曲がありません'));
assert.equal(artistHeading([],'うただ')?.name,'Hikaru Utada');
assert.equal(artistHeading([],'ミスチル')?.name,'Mr.Children');
assert(artistCandidates('オリヴィ').length>=2);
console.log('artist display regression ok');
// 速度: 外部照合を待たず保存曲を先行表示し、タイムアウトは8秒
assert(searchSrc.includes('render(null,true)'),'preliminary local render required');
assert(searchSrc.indexOf('render(null,true)')<searchSrc.indexOf("fetch(api+'search'"),'preliminary render must precede worker fetch');
assert(searchSrc.includes('AbortSignal.timeout(1500)'));
assert(searchSrc.includes("kind==='artist'||kind==='title'")); // 歌手名・曲名で保存曲一致時は外部照合を省略して即確定
console.log('preliminary render ok');
// 未登録の主要アーティスト読み（ぐれい→GLAY等）
for(const q of ['ぐれい','グレイ','GLAY']){
 assert.deepEqual(artistResolve(q),{term:'GLAY',exact:true},q);
 assert(artistCandidates(q).some(c=>c.name==='GLAY'),q);
 // カタログにGLAYの曲が無くても見出しは出る（外部導線用）
 assert.equal(artistHeading(search([{title:'グレイの空',artist:'Someone'}],q).items,q)?.name,'GLAY',q);
 assert.equal(search([{title:'HOWEVER',artist:'GLAY'}],q).items[0].artist,'GLAY',q);
}
for(const [q,name] of [['らるく',"L'Arc-en-Ciel"],['すぴっつ','スピッツ'],['ひげだん','Official髭男dism'],['よねづ','米津玄師'],['どりかむ','DREAMS COME TRUE'],['わんおく','ONE OK ROCK']])
 assert.equal(artistResolve(q).term,name,q);
for(const [q,name] of [['さざん','サザンオールスターズ'],['ゆーみん','松任谷由実'],['ちゅーぶ','TUBE'],['ごすぺらーず','ゴスペラーズ'],['のぎざか','乃木坂46'],['くりーぴー','Creepy Nuts'],['みそら','美空ひばり'],['はつねみく','初音ミク'],['ていらー','Taylor Swift'],['えれかし','エレファントカシマシ'],['ばんぷ','BUMP OF CHICKEN'],['にゅーじーんず','NewJeans']])
 assert.equal(artistResolve(q).term,name,q);
console.log('seed artists ok');
// アキネーター型・即時候補（1〜2文字から、ローカルのみ）
import {suggest} from '../music/match.mjs';
const catalogRows=JSON.parse(readFileSync(new URL('../music/tracks.json',import.meta.url),'utf8'));
assert(suggest('うた',catalogRows,'artist').some(x=>x.type==='artist'&&x.label==='Hikaru Utada'),'うた→宇多田候補');
assert(suggest('ぐ',catalogRows,'artist').some(x=>x.label==='GLAY'),'ぐ→GLAY候補');
assert(suggest('オリ',catalogRows,'artist').filter(x=>x.label.startsWith('Olivia')).length>=2,'オリ→候補一覧から選ばせる');
assert(suggest('切',catalogRows,'mood').some(x=>x.type==='mood'),'切→気分候補');
assert(suggest('クリ',catalogRows,'title').some(x=>x.type==='title'),'クリ→曲名候補');
assert.equal(suggest('',catalogRows,'artist').length,0);
assert(suggest('う',catalogRows,'artist').length<=8,'候補は絞って出す');
assert(searchSrc.includes("addEventListener('input',()=>{suggestDismissed=false;showSuggest()})"),'入力途中で即時候補');
// カタログ到着前にタイプしていたら、到着後に現在の入力で候補を再実行する
assert(searchSrc.includes('catalog.then(rows=>{catalogRows=rows;'),'カタログ到着で候補を再実行');
assert(searchSrc.includes('!suggestDismissed&&(document.activeElement===input||!suggestBox.hidden))showSuggest()'),'閉じた候補は開き直さない');
assert(!searchSrc.includes("fetch(api+'suggest'"),'候補表示は外部照合でブロックしない');
const t0=performance.now();
for(let i=0;i<100;i++)suggest('うた',catalogRows,'artist');
assert(performance.now()-t0<1000,'候補生成は体感即時（100回で1秒未満）');
console.log('akinator suggest ok');

// トップ10の一瞬映り込み防止: 前回チャート即描画・行再利用・画像load後差し替え
const musicHtml=readFileSync(new URL('../music/index.html',import.meta.url),'utf8');
assert(musicHtml.includes('前回のチャートを表示中'),'前回チャートをラベル付きで即描画');
assert(musicHtml.includes('if (valid(lastSeen)) {\n        renderChart(lastSeen);'),'初期描画で前回チャートを使う');
assert(musicHtml.includes('const rowByKey = new Map()'),'再取得時は行を再利用する');
assert(!musicHtml.includes('list.replaceChildren(...rows)'),'行を作り直してジャケットを♪へ戻さない');
assert(musicHtml.includes("next.addEventListener('load'"),'新しいジャケットは読み込み後に差し替える');
console.log('chart flash ok');
