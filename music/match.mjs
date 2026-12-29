import aliases from './aliases.mjs';
export const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]/gu,'');
// カタログ未登録でも読みで着くべき主要アーティスト（デンモク型・歌手入口の種辞書）。
// 登録歌手の読みは生成側（scripts/music-aliases.mjs）が自動補完するが、
// 未登録の有名アーティストはここで補い、カタログに曲が無くても見出しと外部導線を出す。
const SEED={
'グレイ':'GLAY','glay':'GLAY','ラルク':'L\'Arc-en-Ciel','ラルクアンシエル':'L\'Arc-en-Ciel',
'ビーズ':'B\'z','スピッツ':'スピッツ','ユズ':'ゆず','アイミョン':'あいみょん',
'ヨネヅ':'米津玄師','ヨネヅケンシ':'米津玄師','ホシノゲン':'星野源','フクヤマ':'福山雅治','フクヤママサハル':'福山雅治',
'アムロ':'安室奈美恵','アムロナミエ':'安室奈美恵','ハマダ':'浜田省吾','クワタ':'桑田佳祐','クワタケイスケ':'桑田佳祐',
'オフィシャルヒゲダン':'Official髭男dism','ヒゲダン':'Official髭男dism','ズットマヨ':'ずっと真夜中でいいのに。','ズトマヨ':'ずっと真夜中でいいのに。',
'アイコ':'aiko','シーナ':'椎名林檎','シーナリンゴ':'椎名林檎','トーキョージへン':'東京事変','東京事変':'東京事変',
'ドリカム':'DREAMS COME TRUE','ラッド':'RADWIMPS','ラッドウィンプス':'RADWIMPS','ゲス':'ゲスの極み乙女','セカイノオワリ':'SEKAI NO OWARI','セカオワ':'SEKAI NO OWARI',
'アジカン':'ASIAN KUNG-FU GENERATION','エルレ':'ELLEGARDEN','ワンオク':'ONE OK ROCK','ワンオクロック':'ONE OK ROCK',
'マンウィズ':'MAN WITH A MISSION','サカナ':'サカナクション','サカナクション':'サカナクション','フジイカゼ':'藤井風',
'リサ':'LiSA','ユーリ':'優里','キャリー':'きゃりーぱみゅぱみゅ','パフューム':'Perfume','モモクロ':'ももいろクローバーZ',
'アラシ':'嵐','スノーマン':'Snow Man','キンプリ':'King & Prince','スマップ':'SMAP','トーキオ':'TOKIO',
'ビーファースト':'BE:FIRST','イニ':'INI','ジョーワン':'JO1','セブチ':'SEVENTEEN','トゥワイス':'TWICE',
'ブラックピンク':'BLACKPINK','ビーティーエス':'BTS','バンタン':'BTS',
'ユーミン':'松任谷由実','マツトーヤ':'松任谷由実','チューブ':'TUBE','ゴスペラーズ':'ゴスペラーズ',
'ミーシャ':'MISIA','コブクロ':'コブクロ','イキモノガカリ':'いきものがかり','イキモノ':'いきものがかり',
'ポルノ':'ポルノグラフィティ','ポルノグラフィティ':'ポルノグラフィティ','スキマ':'スキマスイッチ','スキマスイッチ':'スキマスイッチ',
'アクアタイムズ':'Aqua Timez','ファンモン':'FUNKY MONKEY BABYS','モンキー':'THE YELLOW MONKEY','イエモン':'THE YELLOW MONKEY',
'ウルフルズ':'ウルフルズ','エレカシ':'エレファントカシマシ','エレファントカシマシ':'エレファントカシマシ','ミヤジ':'宮本浩次',
'ミスチル':'Mr.Children','バンプ':'BUMP OF CHICKEN','バンプオブチキン':'BUMP OF CHICKEN','アレキ':'[Alexandros]',
'ドロス':'[Alexandros]','オーラル':'THE ORAL CIGARETTES','クリープ':'クリープハイプ','クリープハイプ':'クリープハイプ',
'サウシー':'Saucy Dog','マカロニ':'マカロニえんぴつ','マカエン':'マカロニえんぴつ','バウンディ':'Vaundy',
'ヴァウンディ':'Vaundy','ヒガシヤマ':'東山奈央','ヨアソビ':'YOASOBI','ヨルシカ':'ヨルシカ',
'アド':'Ado','イブ':'Eve','タニユーキ':'Tani Yuuki','リラ':'幾田りら',
'ハイド':'HYDE','エックス':'X JAPAN','エックスジャパン':'X JAPAN','ルナシー':'LUNA SEA',
'バクチク':'BUCK-TICK','ディル':'DIR EN GREY','ガゼット':'the GazettE','シド':'シド',
'ムック':'MUCC','マイファス':'MY FIRST STORY','コールドレイン':'coldrain','クロスフェイス':'Crossfaith',
'ベビーメタル':'BABYMETAL','ベビメタ':'BABYMETAL','マキシマム':'マキシマム ザ ホルモン','ホルモン':'マキシマム ザ ホルモン',
'テンフィート':'10-FEET','ヘイスミス':'HEY-SMITH','フォーリミ':'04 Limited Sazabys','ブルエン':'BLUE ENCOUNT',
'フレデリック':'フレデリック','ユニゾン':'UNISON SQUARE GARDEN','オカモトズ':'OKAMOTO\'S','サチモス':'Suchmos',
'キングヌー':'King Gnu','ヌー':'King Gnu','ミレニアムパレード':'millennium parade','キンキ':'KinKi Kids',
'キンキキッズ':'KinKi Kids','ブイシックス':'V6','カンジャニ':'関ジャニ∞','エイト':'SUPER EIGHT',
'ジャンプ':'Hey! Say! JUMP','キスマイ':'Kis-My-Ft2','セクゾ':'Sexy Zone','タイムレス':'timelesz',
'ストーンズ':'The Rolling Stones','ナニワ':'なにわ男子','トラジャ':'Travis Japan','エービーシーズィー':'A.B.C-Z',
'アクベ':'AKB48','エスケービー':'SKE48','エヌエムビー':'NMB48','エイチケーティー':'HKT48',
'ノギザカ':'乃木坂46','サクラザカ':'櫻坂46','ヒナタザカ':'日向坂46','エビチュウ':'私立恵比寿中学',
'チームシャチ':'TEAM SHACHI','ビッシュ':'BiSH','ギャンパレ':'GANG PARADE','フルーツジッパー':'FRUITS ZIPPER',
'フルッパー':'FRUITS ZIPPER','キャンディーチューン':'CANDY TUNE','きゅーすと':'CUTIE STREET','マゼル':'MAZZEL',
'ミーアイ':'ME:I','アイリット':'ILLIT','ニュージーンズ':'NewJeans','ニュジン':'NewJeans',
'エスパ':'aespa','アイブ':'IVE','ルセラ':'LE SSERAFIM','ルセラフィム':'LE SSERAFIM',
'ストレイキッズ':'Stray Kids','スキズ':'Stray Kids','エンティーム':'&TEAM','エンハイプン':'ENHYPEN',
'トゥバ':'TOMORROW X TOGETHER','トレジャー':'TREASURE','エヌシーティー':'NCT','テイラー':'Taylor Swift',
'テイラースウィフト':'Taylor Swift','エドシーラン':'Ed Sheeran','ジャスティン':'Justin Bieber','ビーバー':'Justin Bieber',
'アリアナ':'Ariana Grande','ビヨンセ':'Beyoncé','リアーナ':'Rihanna','エミネム':'Eminem',
'ドレイク':'Drake','コールドプレイ':'Coldplay','マルーン':'Maroon 5','マルーンファイブ':'Maroon 5',
'ワンダイレクション':'One Direction','ワンダイ':'One Direction','クイーン':'Queen','ビートルズ':'The Beatles',
'ローリングストーンズ':'The Rolling Stones','マイケル':'Michael Jackson','マイケルジャクソン':'Michael Jackson','マドンナ':'Madonna',
'ブルーノ':'Bruno Mars','ブルーノマーズ':'Bruno Mars','アデル':'Adele','ビリー':'Billie Eilish',
'ビリーアイリッシュ':'Billie Eilish','オリヴィア':'Olivia Rodrigo','デュア':'Dua Lipa','デュアリパ':'Dua Lipa',
'クリーピー':'Creepy Nuts','クリーピーナッツ':'Creepy Nuts','アールシクスティーン':'R-指定','ケンドリック':'Kendrick Lamar',
'エイウィッチ':'Awich','チャンカパーナ':'ちゃんみな','チャンミナ':'ちゃんみな','スカイハイ':'SKY-HI',
'サリュ':'SALU','コーヘイ':'KOHH','チバ':'千葉雄喜','キタニ':'キタニタツヤ',
'キタニタツヤ':'キタニタツヤ','ミソラ':'美空ひばり','ヒバリ':'美空ひばり','イシハラ':'石原裕次郎',
'ユージロー':'石原裕次郎','キタジマ':'北島三郎','サブちゃん':'北島三郎','イツキ':'五木ひろし',
'モリ':'森進一','ヤシロ':'八代亜紀','テンドウ':'天童よしみ','サカモト':'坂本冬美',
'フユミ':'坂本冬美','ヒカワ':'氷川きよし','キヨシ':'氷川きよし','ミズモリ':'水森かおり',
'イチカワ':'市川由紀乃','サンセイ':'三山ひろし','マツケン':'松平健','マツダイラ':'松平健',
'ゴダイ':'伍代夏子','ナガヤマ':'長山洋子','ジョージ':'山本譲二','アオイ':'藍井エイル',
'エイル':'藍井エイル','クラリ':'ClariS','クラリス':'ClariS','フリップサイド':'fripSide',
'ミズキ':'水樹奈々','ナナ':'水樹奈々','ホリエ':'堀江由衣','タムラ':'田村ゆかり',
'ユカリ':'田村ゆかり','カヤノ':'茅野愛衣','ハツネミク':'初音ミク','ミク':'初音ミク',
'カガミネリン':'鏡音リン','メグリネルカ':'巡音ルカ','カイト':'KAITO','デコニーナ':'DECO*27',
'ピノキオピー':'ピノキオピー','カイリキベア':'かいりきベア','ナユタン':'ナユタン星人','スリイ':'すりぃ',
'ツミキ':'ツミキ','ハチ':'米津玄師','バルーン':'須田景凪','スダ':'須田景凪',
'オーイシ':'オーイシマサヨシ','オキシ':'OxT','グランロデオ':'GRANRODEO','ジャムプロジェクト':'JAM Project',
'アリプロ':'ALI PROJECT'
};
const nick=new Map(Object.entries({...aliases,...SEED,'宇多田ヒカル':'Hikaru Utada','ウタダヒカル':'Hikaru Utada','ウタダ':'Hikaru Utada','utada':'Hikaru Utada','ミセス':'Mrs. GREEN APPLE','ミスチル':'Mr.Children','ミスターチルドレン':'Mr.Children','サザン':'サザンオールスターズ'}));
export function artistResolve(q){
 const key=norm(q).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
 const bare=key.replace(/(?:ノ曲|ノ歌|ノ楽曲|ノ代表曲|ヲ聴キタイ|ノ曲ヲ聴キタイ)$/u,'');
 const exact=nick.get(key)||nick.get(bare);
 if(exact)return {term:exact,exact:true};
 for(const cand of [bare,key]){
  if(cand.length<3)continue;
  const hits=new Set();
  for(const [alias,artist] of nick)if(alias.startsWith(cand)||alias.includes(cand))hits.add(artist);
  if(hits.size===1)return {term:[...hits][0],exact:false};
  // 生成された読みが増えると、以前は一意だった部分一致が曖昧になる
  // （例: キングヌーにキングプリンセスが加わる）。候補を返し、
  // 検索対象の中に実際にいる歌手が1組だけならそちらへ着けるようにする。
  if(hits.size>1)return {term:q,exact:false,candidates:[...hits]};
 }
 return {term:q,exact:false};
}
export function artistTerm(q){
 const key=norm(q).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
 const bare=key.replace(/(?:ノ曲|ノ歌|ノ楽曲|ノ代表曲|ヲ聴キタイ|ノ曲ヲ聴キタイ)$/u,'');
 const exact=nick.get(key)||nick.get(bare);
 if(exact)return exact;
 // 読み・略称の部分一致: 「うただ」→ウタダヒカル のように、3文字以上の入力が
 // 既知の読み/略称の先頭または一部に一致し、候補が1組に絞れる場合だけ解決する。
 for(const cand of [bare,key]){
  if(cand.length<3)continue;
  const hits=new Set();
  for(const [alias,artist] of nick)if(alias.startsWith(cand)||alias.includes(cand))hits.add(artist);
  if(hits.size===1)return [...hits][0];
 }
 return q;
}
export const derivative=t=>/が語る[「『]|talks about|audio commentary|カラオケ|原曲歌手|原唱[:：]|オルゴール|karaoke|cover(?:ed)? by|originally (?:by|performed)|tribute to|backing track|\(cover\)|（カバー）/i.test(t.title+' '+t.artist);
const rules=[
 [/切な|せつな|悲し|失恋|寂し|さみし|さびし|胸が締め[付つ]け|やるせな|もの悲し|泣け|泣き|哀愁|物悲|胸が痛|暗め|エモい/,'切なさ', {v:19}],
 [/明る|楽しい|ハッピー|うれし|嬉し|心が(?:弾む|はずむ)|晴れやか|元気|笑顔|前向|爽やか|さわやか|陽気/,'明るさ',{v:88}],
 [/ドライブ|(?<![電列汽客自転])車で|(?<![電列汽客自転])車内|高速道路|高速を|運転|走る|疾走|駆け抜/,'走るリズム',{d:68,b:127,e:78}],
 [/夜|夕暮|帰り道|帰りの|雨|黄昏|深夜|夕方|ひとり|一人/,'夜の落ち着き',{v:35,e:46,a:40}],
 [/懐かし|なつかし|ノスタルジ|昔の友|思い出に浸|あの頃/,'懐かしさ',{v:37,e:49,b:91,a:45}],
 [/朝|目覚|通勤|通学|出勤|起き/,'朝の軽さ',{v:76,d:60,b:110}],
 [/集中|仕事|作業|勉強|読書|歌なし|歌のない|インスト/,'作業向き',{i:95,e:35,b:84}],
 [/眠|寝る|寝つ|就寝|おやすみ|ほっとし|心を休め|くつろ|ひと息|一息|静か|穏やか|落ち着|しっとり|チル|癒や?し|リラックス|まったり|のんびり|疲れ/,'穏やかさ',{e:21,a:74,b:75}],
 [/筋トレ|ジムで|トレーニング|汗を流|運動|ランニング|ジョギング|盛り上|気合|激し|テンション|力強|熱い/,'力強さ',{e:96,b:145}],
 [/踊|ノリ|ダンス|ダンサブル|のれる|パーティ|クラブで(?:体|身体)を動か/,'踊りやすさ',{d:86,e:82}],
 [/アコースティック|生音|弾き語り|ピアノ/,'生音感',{a:92}],
 [/ゆっくり|スロー|遅い|バラード|遅め/,'遅め',{b:72}],
 [/速い|速め|早い|早め|アップテンポ|ハイテンポ/,'速め',{b:155}]
];
const vector=t=>({b:t.bpm,e:t.f[0],v:t.f[1],d:t.f[2],a:t.f[3],i:t.f[4]});
// 入力の意図判定: 歌手名らしい/曲名らしい/気分らしい/歌詞らしい を分ける。
// 蓄積が増えるほど広い部分一致は使えなくなるため、意図ごとに順位付けを変える。
export function searchIntent(input){
 const q=String(input||'').trim();
 if(!q)return {kind:'empty'};
 if(/歌詞|一節|フレーズ/.test(q)||/^[「『"].+[」』"]$/.test(q))return {kind:'lyrics'};
 const resolved=artistResolve(q);
 if(resolved.exact&&norm(resolved.term)!==norm(q))return {kind:'artist',term:resolved.term,exact:true};
 if(rules.some(([p])=>p.test(norm(q))))return {kind:'mood'};
 if(resolved.candidates?.length)return {kind:'artist-candidate',term:q,exact:false,candidates:resolved.candidates};
 if(!resolved.exact&&norm(resolved.term)!==norm(q))return {kind:'artist-candidate',term:resolved.term,exact:false};
 return {kind:'title'};
}
export function search(rows,input,seed){
 const resolved=artistResolve(input),term=resolved.term,q=norm(term),raw=norm(input);
 rows=rows.filter(t=>!derivative(t));
 if(!q&&!seed)return {type:'empty',items:[]};
 if(!seed){
 const named=rows.filter(t=>norm(t.title)===q||norm(artistTerm(t.artist))===q);
 // 歌手の読み・略称に一致した場合は、その歌手の曲を先頭に置き、
 // 曲名に元の入力を含む曲（例: うただ→うただま編）はその後ろに置く。
 if(resolved.exact&&norm(term)!==raw){
  const artist=named.filter(t=>norm(artistTerm(t.artist))===q);
  const rest=rows.filter(t=>!artist.includes(t)&&(norm(t.title)===q||norm(t.title).includes(raw)||norm(t.artist).includes(raw)));
  if(artist.length)return {type:'name',items:[...artist,...rest],artist:term,intent:'artist'};
 }
 if(named.length)return {type:'name',items:named,...(!resolved.exact&&norm(term)!==raw?{suggestion:term}:{}),...(resolved.candidates?.length?{candidates:resolved.candidates}:{})};
 // 読みの部分一致が複数歌手に当たる場合、検索対象にいるのが1組だけなら
 // その歌手の曲を返す。複数いる場合は断定せず候補選択に回す（0件）。
 if(resolved.candidates?.length){
  const present=resolved.candidates.filter(name=>rows.some(t=>norm(t.artist)===norm(name)||norm(artistTerm(t.artist))===norm(name)));
  if(present.length===1)return {type:'name',items:rows.filter(t=>norm(t.artist)===norm(present[0])||norm(artistTerm(t.artist))===norm(present[0])),artist:present[0],intent:'artist-candidate'};
  if(present.length>1)return {type:'name',items:[],candidates:present,intent:'artist-candidate'};
 }
 }
 const {hits,target,bpm}=profile(q,seed);
 if(!Object.keys(target).length)return {type:'name',items:rows.filter(t=>norm(t.title+t.artist).includes(q)||norm(t.artist+t.title).includes(q)),...(!resolved.exact&&norm(term)!==raw?{suggestion:term}:{})};
 const dist=t=>Object.entries(target).reduce((sum,[k,v])=>sum+((vector(t)[k]-v)/(k==='b'?90:100))**2,0);
 const items=rows.filter(t=>t.f&&t.id!==seed?.id)
   .filter(t=>seed||((target.b!==155||t.bpm>=120)&&(target.b!==72||t.bpm<=100)&&(target.v!==19||t.f[1]<55)&&(target.v!==88||t.f[1]>=55)))
   .sort((a,b)=>dist(a)-dist(b));
 return {type:seed?'similar':'mood',intent:seed?'similar':'mood',items,labels:hits.map(h=>h[1]).concat(bpm&&!seed?[target.b+' BPM']:[])};
}

export function profile(q,seed){
 const hits=seed?[]:rules.filter(([pattern])=>pattern.test(q));
 const target=seed?vector(seed):Object.assign({},...hits.map(h=>h[2]));
 const bpm=q.match(/(?:bpm(\d{2,3})|(\d{2,3})bpm)/);
 if(!seed&&bpm)target.b=Number(bpm[1]||bpm[2]);
 const explicit=hits.find(h=>h[1]==='切なさ'||h[1]==='明るさ');
 if(explicit)target.v=explicit[2].v;
 if(hits.some(h=>h[1]==='走るリズム')&&hits.some(h=>h[1]==='夜の落ち着き')&&!hits.some(h=>h[1]==='穏やかさ')){target.e=70;target.a=15}
 return {hits,target,bpm};
}

// 歌手名・略称で一致したとき、楽曲一覧の上部に出すアーティスト見出し用の判定。
// 曲名一致や気分検索では null（見出しを出さない）。
export function artistHeading(items,q){
 const resolved=artistResolve(q||''),term=resolved.term;
 const key=norm(term);
 if(!key)return null;
 const hit=(items||[]).find(t=>norm(artistTerm(t.artist))===key||norm(t.artist)===key);
 if(hit)return {name:hit.artist,term};
 // 歌手の読み・略称に一致したがカタログにその歌手の曲が無い場合も、
 // 見出しと外部導線を出す（曲名部分一致だけが先頭に来るのを防ぐ）。
 if(resolved.exact)return {name:term,term}; // GLAY等、正式名そのものの入力でも見出しを出す
 return null;
}

// デンモク型・歌手モード: 読み仮名・略称の入力で歌手候補を絞る。
// 曖昧な場合は候補一覧から選ばせるため、複数候補をそのまま返す。
export function artistCandidates(q,artists=[]){
 const key=norm(q).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
 if(key.length<2)return [];
 const found=new Map();
 for(const [alias,artist] of nick){
  const a=norm(alias).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
  if(a.startsWith(key)||a.includes(key))if(!found.has(artist))found.set(artist,{name:artist,reading:alias});
 }
 for(const name of artists){
  const a=norm(name).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
  if((a.startsWith(key)||a.includes(key))&&!found.has(name))found.set(name,{name,reading:name});
 }
 return [...found.values()].slice(0,12);
}

// アキネーター型・即時候補: 1〜2文字の入力途中から、歌手/曲/気分の候補を
// ローカル辞書＋カタログだけで即時に出す。外部照合ではブロックしない。
// 少ないキーワードで「もしかしてこれ？」を並べ、タップで絞り込むための入口。
const kana=s=>norm(s).replace(/[ぁ-ゖ]/g,c=>String.fromCharCode(c.charCodeAt(0)+96));
const nickIndex=[...nick].map(([alias,artist])=>({alias,artist,key:kana(alias)}));
const MOODS=['切ない','明るい','夜','雨','朝','ドライブ','踊れる','集中','眠い','懐かしい','元気','しっとり','速い','ゆっくり','失恋','作業','筋トレ','アコースティック'];
export function suggest(input,rows=[],kind='mood',limit=8){
 const key=kana(input||'');
 if(!key)return [];
 const score=(target)=>target===key?0:target.startsWith(key)?1:key.length>1&&target.includes(key)?2:9; // 1文字は先頭一致のみ（広げすぎない）
 const artists=new Map();
 for(const {alias,artist,key:aliasKey} of nickIndex){
  const s=score(aliasKey);if(s===9)continue;
  const cur=artists.get(artist);
  if(!cur||s<cur.s||(s===cur.s&&alias.length<cur.sub.length))artists.set(artist,{type:'artist',label:artist,sub:alias!==artist?alias:'歌手',value:artist,s});
 }
 for(const t of rows){
  const s=score(kana(t.artist));if(s===9)continue;
  if(!artists.has(t.artist))artists.set(t.artist,{type:'artist',label:t.artist,sub:'歌手',value:t.artist,s});
 }
 const titles=new Map();
 for(const t of rows){
  const s=score(kana(t.title));if(s===9)continue;
  const id=t.title+'/'+t.artist;
  if(!titles.has(id))titles.set(id,{type:'title',label:t.title,sub:t.artist,value:t.title,s});
 }
 const moods=MOODS.filter(m=>score(kana(m))<9).map(m=>({type:'mood',label:m,sub:'気分',value:m,s:score(kana(m))}));
 const byScore=(a,b)=>a.s-b.s||a.sub.length-b.sub.length||a.label.length-b.label.length;
 const pools={artist:[...artists.values()].sort(byScore),title:[...titles.values()].sort(byScore),mood:moods.sort(byScore)};
 const order=kind==='artist'?['artist','title','mood']:kind==='title'?['title','artist','mood']:['mood','artist','title'];
 const out=[];
 // 入口モードの候補を先に、他は補完として少しだけ混ぜる（定義を広げすぎない）
 for(const type of order){
  const cap=type===order[0]?limit:2;
  out.push(...pools[type].slice(0,cap));
  if(out.length>=limit)break;
 }
 return out.slice(0,limit).map(({s,...rest})=>rest);
}
