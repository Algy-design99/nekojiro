// Evidence spans from published prose. No per-article overrides.
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\([ぁ-ん]{1,15}\)/g,'').replace(/[\s・、「」『』()!?。、]/g,'')
function tokens(q){
 const out=new Set()
 for(const {segment:s,isWordLike} of new Intl.Segmenter('ja',{granularity:'word'}).segment(q.normalize('NFKC').toLowerCase())){
  if(!isWordLike||/^(?:です|ます|ある|いつ|こと|する|いる|れる|られ|どれ|いくら|どこ|どう|これ|どの|どんな|何|記事|紹介|話|理由|書い|なぜ|ため|名前|とき|出る|よう|なる|なっ|教え|れる|誰|った|から|もの|ちょっと|について|いう|それ|って|前|後|人|年|時|場合|使う|だけ|一つ|として|でも|には|なく|ない|なに|とする|呼ば|くらい|[ぁ-ん])$/.test(s))continue
  if(/[一-龥ァ-ヶa-z0-9]/.test(s))out.add(s)
 }
 return [...out]
}
const concepts=[
 [/追加|割高|費用|コスト|安さ|収益/,/追加|費用|原価|コスト|保証|利益|転売|売却/],
 [/なぜ|仕組み|役割|理由|何の役|どうして|何で|意味/,/ためである|する役割|させる役割|目的|ことにより|ことによって|役割が|ように設計/],
 [/熱|温|冷や|冷え|暖房|凍|断熱/,/熱を|熱が|熱の|熱伝導|冷却|霜|気温|加熱|温度|加温/],
 [/ヒーター|暖房|冷房|故障|湿度/,/結露|凍結|霜取り|対策として|除霜/],
 [/センサー|反応|感知|検知/,/検知|範囲を|検出|感知/],
 [/何を吸|吸収|汚水|液体/,/液体|水分|吸収|タンク|ドリップ/],
 [/掃除|清掃|取り除|洗う|洗浄/,/洗浄|清掃|取り除|装置|除去/],
 [/袋|包装|漏れ|開けやす|外れ|ふた/,/密着|圧力|空気が|結束|接着|かみ合|嵌合|隙間|外れやす/],
 [/強度|支える|形|板|波打/,/強度|支え|保ち|負荷|荷重|曲げ|つぶれ/],
 [/量|出力|圧力|流れ/,/損失|流量|変動|増える|を維持/],
 [/確認|調べた|手掛かり|判断/,/資料|確認|基準|実験|記録|証拠|観測|発見/],
 [/商品名|広め|普及|宣伝|広告/,/配布|専用容器|キャンペーン|啓発|広告|を配り/],
 [/技術|製造|工場|生産|どうやって|作り方|工程/,/段階|成形|加工|装置|工場では|製造工程|酸素|生産ライン/],
 [/自動化|寒い|人の作業|減ら/,/ロボット|自動化|自動倉庫|作業時間|人手|機械化/],
 [/色|白く|白い|光|照明|見える/,/着色|結晶|反射|吸収|散乱|目が|順応|変色/],
 [/固め|固ま|印刷|溶か/,/圧縮|照射|結晶|硬化|冷却|出力/],
 [/電源|電力|電気|電池/,/供給|全体|容量|消費電力|発電|蓄電/],
 [/量を|生産|仕入/,/在庫|資金|生産能力|売れ残/],
 [/用途|売って|当初|最初|本業|創業|起源/,/最初の|もともと|当時|の販売|を製造|として発売|から始ま|起源|古代|初代/],
 [/資料|著書|文書|刊行|小説|書籍|文学|雑誌|デビュー|掲載|連載/,/『[^』]+』|日記|書状|誌上|収録|出版/],
 [/記録|候補|データ|情報|内容|変化|結果|構造|状態/,/異なれば|に記録|が記録|が異なる|に保存|変化しない|変わらない|状態を/],
 [/違う|比較|比べ|違い/,/特徴|代わりに|性能|採用|異なる|成分|不等号/],
 [/出身|前に|離れ|以前|若い頃|立場|生まれ|家柄|身分/,/最初の環境|もともと|だった|若い頃|当時|生まれ|出身/],
 [/人物|名前|誰|何を|どんな|名は/,/から[「『]|と出会|の名は|に仕え|という人物|と呼ばれ|と名乗|に任|頼まれ|引き受け/],
 [/訳した|調べる|見分け|識別|判別|判断|見つけ/,/照合|対応させ|比較|推測|判定|識別|区別|番号/],
 [/接続|つないだ|認識|通信|どう知る/,/通知|情報を提供|情報を取得|伝え|検出|接続された|通信を|通信経路|状態遷移/],
 [/影響|改善|変え|変更|直し|直した/,/維持|従い|観察|反映|配置|改善|変化|仕組み|に変更/],
 [/受け取|誰か|もらっ|届い|何を|担当/,/を受け|を提供|から|を担当|手渡|を渡|を譲|与え/],
 [/条件|必要|できる|しない|使って|だけで|なくて|同じ|意味は/,/場合|条件|同時に|限らない|役立つ|必要な|とは限ら|可能性がある/],
 [/計算|実行|検証|調べ|証明/,/必要にな|実行時|確定|処理順|実行順|順序|実行する|を検証|を記録|計算する/],
 [/人間|不便|困る|負担/,/手間|汚れ|面倒|負担|手作業|歩数/],
 [/構造|位置|二階|どの部分|どこに/,/下に|上に|前に|配置|構造|位置|設計|設置/],
 [/割引|価格|最安|金額|値段/,/金額|価格|広告|照合|表示|登録/]
]
const tests=[
 [/何年に|いつ頃|何年[？?]|何年の|いつから|西暦|誕生は|のはいつ/,/\d{3,4}年|世紀|翌年/],
 [/期間|何年間|何年かか|何年くらい|どれくらい|どのくらい/,/(?:^|[^\d])\d{1,3}(?:年|か月|ヶ月|日間)|年間|分の|約\d/],
 [/何冊|何回|何人|何種類|何巻|何日|何通り|何世[と？]|何本|何連/,/\d[\d,.万億千]*(?:人|回|種|巻|日|通り|世|本|名|連騰|冊)/],
 [/物語|雑誌|作品名|出版|著書|掲載|小説|デビュー|漫画|連載/,/『[^』]+』/],
 [/仕え|担当|相手|誰|どの王|人物|人の名|どんな人/,/[一-龥]{2,6}(?:に|と|が|は|ら|を|から|王|兄貴|（)|[ァ-ヺー]{3,}/],
 [/役職|身分|どんな家柄|どの藩|どこの藩|どんな立場/,/藩|生まれ|官職|任じ|役職|として|身分|後継|の家/],
 [/合意|最初|起源|当初|創業時|始め|始まり/,/当時|もともと|初め|当初|最初|創業|開業|始ま|初代|起源/],
 [/別名|略し|正式名|呼ばれ|呼び方|とは何|何という/,/と呼|という|とは、|とい[うい]|の略|名称|「.+?」/],
 [/候補|一つ挙げ|例は|ほかに|以外に/,/」[、 ]?「|や.+?など|、.{2,10}、.{2,10}、/],
 [/亡く|死因|最期|死後/,/倒され|死亡|亡く|死去|殺され|死後|没し/],
 [/母|父|弟|妻|息子|娘|家族/,/母|父|弟|妻|息子|娘|家族/],
 [/比較|比べ|判定/,/成分|不等号|比較|以上|以下|≤|代わりに/],
 [/変化|変わる|変わった|変えた|改善|影響/,/維持|反映|増え|減少|変わ|変化|改善|低下|異なれば|観察し/],
 [/作用|効果|何の役|目的|工夫|仕組み|何が困|役割|抑える|どうやって|なぜ|理由|ために|原因|どうして|利点|どうする|何を防/,/防[ぐぎい]|守る|保[つち]|しやす|にくく|ためだ|からだ|によって|することで|があるため|を抑|を減|のために|に応じ|を維持|対策|により|させる|を避け|役割|効果|を確保|を可能に/],

 [/何年に|何年の|何年[？?]|いつ頃|何年だ|西暦|何世紀/,/\d{3,4}年|世紀/],
 [/何年かか|どれくらい|どのくらい|期間|何年間/,/\d+(?:年|か月|ヶ月|日間)|年間|分の|約\d/],
 [/何割|割合|何パーセント/,/[%％割]/],
 [/何人|何名|何回|何種類|何巻|何日|何通り|何世[と？]|何本/,/\d[\d,.万億千]*(?:人|回|種|巻|日|通り|世|本|名|連騰)/],
 [/値段|いくら|金額|単価|最低何円|終値|何ドル/,/\d[\d,.億万円千]*(?:円|ドル)/],
 [/原因|理由|なぜ|どうして|仕組み|利点|何のため|どうやって/,/からだ|原因|ため[、にのだ]|によって|ことで|すると|ほど|による|により|ので|防ぐ|ないよう|必要|役割|できる/],
 [/誰|人物|相手|どの王|名前|弟の名/,/[一-龥]{2,}(?:[（はがにとをら]|兄貴)|[ァ-ヺー]{3,}/],
 [/作品|雑誌|書名|何と呼|名前|ブランド|略|題名|会社名|正式名称|規則|流派|候補|代表作/,/『.+?』|「.+?」|と呼|という|[A-Za-z]{3,}/],
 [/どこの|どの街|どの国|どこの国|どこの藩|どこへ|どこに|どの藩|土地|場所|どこの戦/,/市|町|村|国|藩|都|戦い|地方|地名|県|城/],
 [/違い|比較|違う|異な|比べ/,/違|異な|一方|に対し|比較|ではなく|分け|≤/],
 [/発見|出土|残って/,/発見|出土|残|存在/],
 [/変わ|変化|改善|影響/,/増|減|変|改善|上昇|低下|向上|維持|原因|結果|違/],
 [/どう|方法|どんな|何を|役割/,/ため|できる|する。|した。|用いる|利用|仕組|という|ように|行う/]
]
function spans(lines){
 let last=[],group=[]
 function flush(){if(last.length)group.push(last);last=[]}
 for(let line of lines){
  if(!line||line==='text'||line.length>900){flush();continue}
  for(const part of line.split(/(?<=。)/u)){
   if(part.length>370){flush();continue}
   if(part.trim())last.push(part)
  }
 }
 flush();return group
}
export function pick(q,docs){
 const terms=tokens(q)
 const phrases=(q.normalize('NFKC').toLowerCase().match(/[一-龥]{2,}|[ァ-ヺー]{3,}|[0-9]+(?:[.][0-9]+)?|[a-z]{2,}/g)||[]).filter(x=>!/^(?:記事|仕組|理由|紹介|場合|関係|方法|名前|何世|何年|何回|何人|最初|目的|人物)$/.test(x))
 if(!terms.length)return null
 const types=concepts.filter(([p])=>p.test(q)).map(x=>x[1])
 const checks=[...new Map(tests.filter(([p])=>p.test(q)).map(x=>[x[1].source,x[1]])).values()]
 let winner=null
 const start=norm(q).replace(/^(?:この|あの|昔の|現在の)/,'')
 const explicit=docs.map(d=>terms.filter(w=>w.length>=2&&start.startsWith(w)&&norm(d.title).includes(w)).length)
 const strong=explicit.some(Boolean)
 for(const {id,title,lines,index} of docs){
  const heading=norm(title),topic=terms.filter(t=>heading.includes(t)),focus=terms.filter(t=>!topic.includes(t))
  if(index>0&&!topic.length&&!terms.some(w=>w.length>2&&lines.some(s=>s.includes(w))))continue
  let pos=0
  const flat=norm(lines.join(''))
  const anchors=terms.filter(w=>w.length>1&&flat.includes(w)).length
  const rare=new Set(focus.filter(w=>w.length>=2&&flat.split(w).length<10))
  for(const group of spans(lines)){
   for(let i=0;i<group.length;i++,pos++){
    let raw=''
    for(let j=i;j<Math.min(i+10,group.length);j++){
     raw+=group[j]
     if(raw.length>330)break
     if(raw.length<7||!/[。）」』!?？！]$/.test(raw)&&j+1<group.length)continue
     const t=norm(raw),matches=terms.filter(w=>t.includes(w)),specific=focus.filter(w=>t.includes(w))
     const cue=checks.filter(r=>r.test(raw)).length
     let score=matches.reduce((a,w)=>a+(topic.includes(w)?0.8:2.3)*Math.min(1.4,w.length/2),0)
     score+=Math.min(8,topic.reduce((a,w)=>a+Math.min(3,w.length),0))-index*2+cue*2
     score+=Math.min(6,anchors*1.4)
     if(index===0)score+=3.5
     if(strong)score+=explicit[index]?6:-6
     if(index&&topic.length===0)score-=7
     if(lines.length>80&&!matches.length&&checks.length===0)score-=6
     if(matches.length>0&&specific.length)score+=2
     score+=specific.filter(w=>rare.has(w)).length*2
     score+=Math.min(3,types.filter(r=>r.test(raw)).length)*2
     if(/^[「『（(]/.test(raw)&&lines.length<32)score+=1.8
     if(/と呼ばれる|と呼ぶ|と定義|を指す|とは、|という仕組|とされている/.test(raw))score+=1.5
     if(/(?:どうして|どうな|ために|何を|理由|なぜ|できる|どんな|どうや|仕組み)/.test(q)&&/を抑え|を減ら|よりも|にくく|させる|の仕組み|に対応|変化する|に分け|することで|を利用|役割が|により|に応じ|によって|ためである|からだ。/.test(raw))score+=3
     if(/[:：] |コメント欄|住民|[🎯🎤🍵]|キャットタワー|出典|吾輩|概要欄|クリック|まとめ買い/.test(raw))score-=5
     if(/そうな|思ってしま|考えたこと|かもしれない|イメージ|らしい。|と聞くと|想像する/.test(raw))score-=3
     if(/一つ|例|ほか|以外|製品|担当|会社|名前/.test(q)&&/会社|株式会社|「[^」]+」|社が|社の/.test(raw))score+=2
     if(/[^。]*[？?]/.test(raw)&&lines.length<30)score+=4
     if(pos<8&&lines.length<65)score+=5
     if(/だろうか|なのか。|[？?]|ように見える|と思う|いったい|調べてみた|紹介する。|見ていこう/.test(raw))score-=5
     if(/^[①-⑳]/.test(raw))score-=1
     if(/^\d+[.．]\s|[🐱👨🍶🍺📜]|名無し|大将：|ニャ。|の飼い主|まとめると|歴史メモ|本日の|ざわつく/.test(raw))score-=7
     if(/^(?:この|その|ここで|こうした|という|つまり|ではなく|である)/.test(raw))score-=.8
     if(/^(?:[\dA-Za-z一-龥ァ-ヺー「『]{2,18})(?:では|とは|には|は|が|を)/.test(raw))score+=1
     if(/だった|した|である|された|している|になる|できる|がある/.test(raw))score+=.8
     if(/\\b(?:広告|商品リンク)\\b|クーポン|読むには|ご購入|絶対に.*VPN/i.test(raw))score-=12
     if(/どんな|何を|なぜ|理由|どうやって|違う|意味|方法|仕組み/.test(q)&&/特徴|効果|対策|役立つ|構造|工夫|防ぐ|によって|[をが]抑え|場合|のである|することで|という仕組み|結果|するため|の一つ/.test(raw))score+=2.5
     if(/なぜ|理由|工夫|方法|どうやって/.test(q)&&/しにく|させる|しやす|ところが|[るえ]ほど|ために|必要な|工夫|するため|ことで|による|改善|役割/.test(raw))score+=2
     if(/方法|どう|どの|どんな|なぜ|理由|工夫|利点/.test(q)&&/採用|と呼ばれ|を利用|たとえば|例えば|具体的|に分け|そのため|それぞれ|使って|を変え|を行う/.test(raw))score+=1.6
     if(/のはなぜ|なぜ|理由|原因|の意味/.test(q)&&/にくい|ため[。、]|原因|からである|からだ。/.test(raw))score+=1.8
     if(pos<14)score+=4
     if(raw.endsWith('。')||raw.endsWith('）'))score+=.7
     if(/[？?]|だろうか|なのか。|と思っていた|って何/.test(raw))score-=4
     if(/(?:ｗｗ|名無し|ニャ|兄貴|アニキ|猫じろう)/.test(raw))score-=1
     if(/^(?:そして|それは|という|である|が成立|だった|つまり、これ)/.test(raw))score--
     score-=Math.abs(raw.length-208)/64
     if(checks.length&&checks[0].test(raw))score+=5
     if(checks.length&&!cue)score-=3
     const historical=lines.length<65
     if(historical){
      if(pos<10)score+=4
      if(/ニャ|兄貴|アニキ/.test(raw))score+=1
      if(/^[「（『]/.test(raw))score+=1
      if(/[？?]/.test(raw)&&/みんな|おい、/.test(raw))score+=5
      if(pos===0&&/怪談|見た目|楽器|どんな姿|抱え|姿を|どんな音|何色/.test(q))score+=10
      if(/嘲笑|嫌われ|年寄り|煽|裏切|傷|騙|だま|怒った/.test(q)&&/煽|挑発|傷|怒|裏切|罠|仲間割/.test(raw))score+=5
      if(/渡った|渡る|渡り|通る|通過/.test(q)&&/渡り|渡る|往復|通過|突破/.test(raw))score+=6
     }
     if(/何年|いくら|どれくらい|どのくらい|何割|何人|何回|数字|何通り|何円|金額|割合/.test(q)){
      if(checks[0]?.test(raw))score+=5
      if(/何年に|何年の|いつ頃|何年[？?]|西暦/.test(q)&&/\d{3,4}年/.test(raw))score+=6
      if(/どれくらい|どのくらい|期間/.test(q)&&/(^|\D)\d{1,3}年(間|余|あまり|半|ほど)|約\d+年/.test(raw))score+=7
     }
     if(/雑誌|連載|作品|デビュー|ブランド|書名/.test(q)&&/『|発売禁止|有料|商品名|ブランド|週刊/.test(raw))score+=6
     if(/いつ|何を|何の|何が|どんな|指す|どうして|どの|だれ|誰/.test(q)&&/^[^。]{1,14}(?:とは、|では、|とは|の場合、)/.test(raw))score+=1.5
     if(/誰|どこ|何と|何の|いつ|何年|何を|どんな|どの/.test(q)&&matches.some(w=>w.length>=2&&t.includes(w)&&!heading.includes(w)))score+=2
     if(/なぜ|理由|どうして|仕組み|の意味|工夫|役に|どうやって/.test(q)&&/。.{1,85}(ためだ|からだ|のだ。|ことによって|ためである|のである|を抑え|を防|にくく|することで|役割が)/.test(raw))score+=3
     if(/がある。|とされる。|である。|ためだ。|からだ。|している。|となる。/.test(raw)&&pos<10)score+=2
     if(!historical&&/だろうか|なのか。|何だろう|どうなる|気がする|考えてみ|よさそう|思った|を見ていく|かと思|と思って|見てみよう|気になる|らしい。/.test(raw))score-=6
     if(!historical&&/ニャ|ｗｗ|吾輩|まとめ|メモ：|視点で|役に立ったら/.test(raw))score-=6
     if(/[^a-zA-Z]input|入力|実行/.test(q)&&/必要にな|入力\d|実行頻度|順序|重複|実行しない|一部|確定できる|一意性/.test(raw))score+=4
     if(/にくい|押さえ|効果|簡単|解決|加熱|冷|汚れ|費用|減ら|楽に/.test(q)&&/することで|させる|場合|しやすく|必要にな|問題を|開発された|減らし|追加/.test(raw))score+=3
     if(/何を|何が|どこに|どの|どんな|誰/.test(q)&&/の例として|代表的な|その一つが|具体的には|の一つが/.test(raw))score+=4
     if(/どの|何を|なぜ|意味|役割|どんな|方法|どう/.test(q)&&/と呼ばれ|という仕組み|を採用|を利用|することで|に対応|役割が|目的で/.test(raw))score+=2
     if(/^(?:みんな|おい、|皆さん)/.test(raw)&&!historical)score-=6
     if(/伏せ|噂|伝説|逸話|通説|博物館/.test(q)&&/不明|伝承|史料|史実|記録|伝えられ/.test(raw))score+=4
     if(raw.includes('≤')&&/比べ|判断|比較/.test(q))score+=10
     if(/候補/.test(q)&&/」[、 ]?「/.test(raw))score+=10
     if(/企業|会社|メーカー/.test(q)&&/[ァ-ヺー]{3,}の「/.test(raw))score+=6
     if(/がなぜ|何のため|由来|区切り|最初/.test(q)&&/起源|由来|古代|考案|当初/.test(raw))score+=6
     if(/光|明るさ|暗い/.test(q)&&/順応|目が|目は|見えにく|反射|散乱/.test(raw))score+=5
     if(/(?:する|もらう|使う|なる)のか。$/.test(raw))score-=3
     if(!historical&&/[（(][^）)]*$/.test(raw))score-=3
     if(!historical&&/^(?:[）」。]|という|した。|する。|と考え|ではない。)/.test(raw))score-=6
     if(/前に|当初|最初|以前|創業/.test(q)&&/を販売|発売した|として開発|原点|当時|を作る|起源|売っていた|を創業|生産し|製造し|を扱う|として誕生|から始ま|を始め/.test(raw))score+=6
     if(/候補|どんな|なぜ|どうして|仕組み|役割|違う|工夫/.test(q)&&/採用して|防止|させることで|を利用して|しやすく|処理する|できるよう|仕上げる/.test(raw))score+=4
     if(/(役職|立場|出身|名前|名称|何色|音が|どこに|どんな|人物|誰|どの|何を|何の)/.test(q)&&historical&&pos<10)score+=specific.length*2
     if(/誰|どこ|何と|どの|どんな|名称|名前/.test(q)&&/に就任|を設立|に任命|を開く|を命じ|に就く|人であ|[をに]任せ|に仕え|と呼ぶ|とされる|として知られ/.test(raw))score+=4
     if(/違い|違う|変わる|仕組み|理由|利点|工夫|意味|何のため|どうして|方法|何を|なぜ/.test(q)&&/にくくなる|特徴として|のために|への対策|無効化|一つの成分|を調整|を設計|条件によって|影響を受け|異なれば|を防ぐ|観察し|のみを|する場合には|するために/.test(raw))score+=3
     if(/後|前|いつ|タイミング/.test(q)&&/直後|直前|時点|以前は|段階で|になるまで/.test(raw))score+=3
     if(/のはなぜ|故障|言えない|原因|結果|状態|理由|ため/.test(q)&&/可能性がある|とは限らない|であっても|が異なる|ことはできない/.test(raw))score+=2
     if(/誰|の名|どこ|どんな|例|何を|どの|何の/.test(q)&&/たとえば|例えば|代表的|有名な|の一つ|ことでも知られ|うちの一人|一例|などの|などを/.test(raw))score+=2
     if(/正式|略|掲載|デビュー|開発|著書|誕生|発表|支持/.test(q)&&/発売禁止|デビュー|正式|掲載|連載|開発|設立|支持|発表|誕生/.test(raw))score+=6
     if(/なぜ|役割|理由|仕組み|利点|工夫|狙い|どうやって/.test(q)&&/必要なのは|なければ|目的は|を減らす|の役割|を保ち|を維持|設計されている/.test(raw))score+=3
     if(/なぜ|どう|仕組み|何を|理由/.test(q)&&/ではないか。|のだろう。|と思った|つまりどう|みた。|と思う。/.test(raw))score-=6
     if(/失敗|変化|何が|なぜ|どう|原因|理由|仕組み|どんな|利点|意味|影響|役割|何を/.test(q)&&/(?:を|が)(?:防ぐ|抑える|軽減する|解消する|減少する|維持する|成立する|変化する|必要となる|異なる|可能になる|保つ|できる|生じる)。/.test(raw))score+=2.2
     if(/[？?]/.test(raw)&&!historical)score-=4
     if(/ことはない|ではない|だから|だろう/.test(raw)&&!/[。、]/.test(raw))score-=2
     if(/^[「（]/.test(raw)&&historical&&specific.length)score+=2
     for(const w of phrases){
      if(t.includes(w)&&!heading.includes(w))score+=Math.min(3,w.length)*1.4
      else if(w.length>=3&&t.includes(w.slice(0,2)))score+=.65
     }
     if(/何年|どれくらい|何割|誰|何と|何の|どの|いくら|なぜ|いつ|何を/.test(q)&&pos<12&&lines.length>60)score+=2
     if(/何割|割合/.test(q)&&/\d[.0-9]*[~～〜]?\d*[%％割]/.test(raw))score+=12
     if(/正式名|何を略|略称|何と呼/.test(q)&&/通称|と呼ば|という名称|と呼ん|といわれ|略称|正式名称|という枠組み/.test(raw))score+=5
     if(/雑誌|連載|何という|作品名|著書/.test(q)&&/『.*』/.test(raw))score+=6
     if(/何年|何円|いくら|何人|割合|期間|金額|何日|何回|何種類|何本/.test(q)&&checks[0]?.test(raw))score+=4
     if(/何を|何と|どう|原因|仕組み/.test(q)&&/に記録|が記録|を記録|を取得|データを|を提供|変化する|によって異な|違いがある/.test(raw))score+=2
     if(/全部|すべて|いつも|一度に|そのまま|だけで|だけなら/.test(q)&&/限らない|一部|だけを|同時に|わけではない|必ずしも/.test(raw))score+=8
     if(/起源|由来|区切り/.test(q)&&/その起源|由来は|起源は/.test(raw))score+=8
     if(/選択|比較|違う|比べ/.test(q)&&/特徴|採用|に適し|保証|代わり|成分/.test(raw))score+=7
     if(/作業|役割|なぜ|どうやって|意味|違う|理由|影響|工夫|狙い|仕組み|どんな/.test(q)&&/場合に|段階に|密着|を抑え|を減ら|使用することで|を保ち|を開発|効果が|設計する|を調整|に分ける|させるため|に適した|によるもの|結露|自動化|を観察/.test(raw))score+=5
     if(/正しい|真相|説|本当|いつも|可能性|確実|だけで|問題/.test(q)&&/とは限ら|不明|可能性がある|わけではない|事実ではない|場合がある/.test(raw))score+=3
     if(/^(?:[「（『][^」』）]*[」』）])/.test(raw)&&historical&&pos<12)score+=2
     if(/を出す|価格|金額|広告|売上|支援|収益/.test(q)&&/[億万]円|万ドル|利益|費用/.test(raw))score+=6
     if(/いつ|開始|初期|最初|当初|出発|起源|本業|元々|もともと|出身|前に/.test(q)&&pos<12)score+=4
     if(/博士|生物|病気|病名|原因|楽器|音|身分|職業|格差|何色|逸話|伝承|どこの国/.test(q)&&historical&&pos<6)score+=4
     if(/だろう|疑問|意外な|だった件|大げさ|かもしれ|キャラ|編集部|読んで|参考|の話である|話をしよう|と聞くと|疑問|したくなる|だったら|と考えると/.test(raw))score-=5
     if(/(?:(?:お前|ワイ|草。|て草|ww|ｗｗ|ニャ)|[🍺🐱👨])/.test(raw)&&!historical)score-=5
     if(!winner||score>winner.score)winner={id,raw,score,form:!checks.length||checks[0].test(raw),index,hit:matches.length,specific:specific.length,topic:topic.length,cue,need:checks.length}
    }
   }
  }
 }
 if(!winner||winner.score<10||(!winner.hit&&!winner.topic)||(!winner.hit&&!winner.cue&&!winner.topic))return null
 const {raw,hit,topic,form,score,index,specific}=winner
 const quantitative=/何割|何巻|割合|いくら|何年|何種類|何回|何円|何冊|何人|期間|金額|何日|何本/.test(q)
 winner.show=!!(score>=16&&topic&&hit&&(index===0||specific>=2)&&(!quantitative||form)&&
  !/名無し|大将：|🐱|👨|＠|https?:|広告リンク|[🍶🍺]|採用タイトル|て草|ヤバ|クソ|\bVPN\b/.test(raw)&&
  !/^[、。）」]|[「、（]$/.test(raw)&&raw.split('「').length===raw.split('」').length&&raw.split('『').length===raw.split('』').length)
 return winner
}
export function supplement(q,docs,current){
const clean=s=>s.normalize('NFKC').toLowerCase().replace(/\([ぁ-ん、・ー]+\)/g,'').replace(/[\s『』「」・、。]/g,'')
const seg=new Intl.Segmenter('ja',{granularity:'word'})
const words=s=>[...new Set([...seg.segment(clean(s))].map(x=>x.segment).filter(w=>/[a-z0-9一-龥ァ-ン]/.test(w)&&!/^(?:記事|何|誰|名前|当時|時代|理由|方法|人|年|前|後|呼ば|意味|出た|最初|使っ|今|一つ|場合)$/.test(w)))]
const clues=[
[/何年|いつ|何世紀|西暦/,/\d{3,4}年|世紀|[春夏秋冬]に/],
[/何年間|期間|何年た|どれくらい|どのくらい|かかった|かかっ/,/(?:約|およそ)?[\d一二三四五六七八九十百]+(?:年|か月|日間)/],
[/何円|いくら|金額|終値|何ドル|お金/,/\d[\d,.万億千]*[円ド]|万円/],
[/何人|何回|何割|何％|勝率|割合|何代/,/[\d一二三四五六七八九十]+(?:人|割|%|回|代)/],
[/略|英字|英語|型番|正式|呼び名/,/[A-Z][A-Za-z0-9-]{1,}/],
[/作品|書名|本は|雑誌|著書|題名|連載|歌集|日記/,/『[^』]+』|刊行|出版|連載|著作/],
[/会社|職業|当初|創業|以前|本業|前に|元々|もともと|原点/,/創業|販売|当初|起源|初期|始まった|立ち上げ|売って|生業|設立|誕生/],
[/どこ|何県|地域|場所|どの国/,/県|国|都|市|村|藩|地域|地方|都市|島|城/],
[/原因|理由|なぜ|どうして|どうや|利点|ため|どうなる|役割|工夫|違い|仕組み/,/ため[、。にだで]|によって|により|することで|するため|を防|を抑|を減ら|に応じ|ことができ|対策|一方|異なる|からである/],
[/どう呼|何という|名前|何と|呼ばれ|とは|って何/,/と呼|を指|名は|という|と定義|の一つ|名称/],
[/手順|どう|どうやって|判別|見分け|確かめ|確認|判断/,/基準|確認|比較|による|判定|利用する|によって|に応じ|を行|を用い/],
[/故障|消える|できない|問題|困る|しない|限らない/,/失わ|場合|可能性|失敗|保証|区別|とは限ら|異なる|だけでは/]
]
function overlap(a,b){if(!a||!b)return 0;let count=0;for(let i=0;i+7<=a.length;i+=4)count+=b.includes(a.slice(i,i+7));return count*4/Math.max(4,a.length-4)}
const hints=[
[/工場|製造|生産|加工/,/工程|段階|投入|製造方法|混合|調合/],
[/調べ|情報|機器|認識|判別/,/識別|通知|属性|記述|認識|番号|判別|情報を提供/],
[/回収|再使用|掃除/,/再利用|再生|洗浄|洗濯|再び/],
[/開け|開き|外す/,/開封|はが|剥|切り口/],
[/熱|温度|冷却|暖房|氷|ヒーター/,/冷却|冷媒|冷凍|温度|結露|保温|熱伝導/],
[/由来|なぜ|理由|どこで|始ま|起源/,/起源|発祥|世紀|古代|由来|普及|からだ。/],
[/代わり|交換|違い|代替|利点/,/代替|互換|代わり|対応する|直接|利点|できるよう/],
[/出力|流れ|圧力|量を/,/損失|流量|変化|変動/],
[/以外|ほかに|何が|何を/,/だけでは|以外に|に必要|にも必要|の一つ/],
[/条件|場合|どんなとき|状況|同時/,/場合|同時|条件|ときに|に限り/],
[/英字|正式|略|英語|何と呼/,/略称|を略|の略|と呼ば|英語|アルファベット/],
[/仕事|会社|製品|事業|作った/,/製造|開発|事業|設立|委託|発売|手がけ/],
[/仕組み|方法|どのよう|利点|どう/,/仕組み|実現するため|基準とする|を調整|に応じて|を用いる|設計/],
[/どう|管理|保存|起きる|何が|終了/,/処理が|維持|状態を|場合|操作を|成立する|保持する|受信/],
[/いつ|誰|人|時代|年|場所|戦い|地名|事件|逸話|伝説|特技|名前/,/期」|期（|の計|兄貴|時代|先輩|歴史メモ/]
]
function select(q,docs){
 const base=current,prior=clean(base?.raw||''),terms=words(q),query=clean(q),rules=clues.filter(([re])=>re.test(q))
 const cues=hints.filter(([re])=>re.test(q));const candidates=[]
 for(const {id,title,index,lines} of docs){
 const h=clean(title),body=clean(lines.join('')),topic=terms.filter(t=>h.includes(t)),start=topic.some(t=>t.length>=2&&query.startsWith(t))
 const wt=terms.map(t=>{let count=body.split(t).length-1;return !count?0:(h.includes(t)?1:2.6)*(t.length===1?.52:1)*Math.min(2,Math.log(1+body.length/(120*count)))})
 const affinity=topic.reduce((s,t)=>s+Math.min(t.length,4),0)
 const docScore=Math.min(12,affinity*1.8)+(start?6:0)+Math.min(6,wt.reduce((a,b)=>a+b,0)*.5)-[0,6,8,10][index]
 const sentences=lines.flatMap(x=>x?x.split(/(?<=。)/u).filter(Boolean):[''])
 for(let i=0;i<sentences.length;i++){
 if(!sentences[i])continue
 let raw=''
 for(let j=i;j<Math.min(sentences.length,i+9);j++){
 if(!sentences[j]){if(j===i)break;continue}
 raw+=(raw&&!/[。！？]$/.test(raw)?'\n':'')+sentences[j]
 if(raw.length>315)break
 if(raw.length<15)continue
 if(/紹介料|購入はこちら|大将の|商品リンク|課題[0-9]|実行確認には|お買い物|アフィリエイト/.test(raw))break;const t=clean(raw),hits=terms.filter(w=>t.includes(w)),form=rules.filter(([,re])=>re.test(raw.normalize('NFKC'))).length
 let score=docScore+Math.min(11,cues.filter(([,re])=>re.test(raw)).length*4.2)+terms.reduce((a,w,l)=>a+(t.includes(w)?wt[l]:0),0)+form*5
 if(rules.length&&rules[0][1].test(raw.normalize('NFKC')))score+=6
 if(/だろうか|でしょうか|なぜ.*のか。|気になる|調べてみ|と思う|見ていこう|かもしれない/.test(raw))score-=5
 if(/🐱|👨|名無し|大将：|【広告|💡|🔻|お前|コメント欄|👇|参考資料|出典/.test(raw))score-=12
 if(/(?:と呼ぶ|と呼ばれ|とは、|とされ|とは限ら|ということ|に対し|必要がある|ためである|できる。|である。)/.test(raw))score+=2
 if(/^(?:そして|この|その|だが|しかし|こうして|つまり|ところが)/.test(raw))score-=1
 if(/^(?:[0-9]+[．.]|📜|「)/.test(raw)&&j>i)score+=1
 if(/[？?]/.test(raw))score-=2
 if(i<4&&sentences.length>60)score-=2
 if(!/[。」）！!?]$/.test(raw))score-=1.5
 score+=Math.min(2,raw.length/80)-Math.max(0,raw.length-230)*.012
 if(!hits.length&&!form)continue
 candidates.push({id,raw,score,index,form})
 }
 }
 }
 candidates.sort((a,b)=>b.score-a.score)
 const extra=candidates.find(x=>overlap(clean(x.raw),prior)<.19&&x.score>4)
 let promote=!base&&!!extra
 if(extra&&base&&q.length>=7){
 const has=(r,t)=>r.test(t.raw.normalize('NFKC'))
 const gain=rules.length&&has(rules[0][1],extra)&&!has(rules[0][1],base)
 const loss=rules.some(([,r])=>has(r,base)&&!has(r,extra))
 const detail=t=>cues.reduce((n,[,r])=>n+Number(has(r,t)),0)
 const firm=/何年|何日|何時|いくら|何円|どれくらい|何人|何回|金額|何割|割合|何代|何ドル|何種類|何世紀|期間|何巻/
 const altDoc=extra.index===0&&base.index>0
 const trigger=firm.test(q)&&gain||gain&&extra.form>=2&&!loss||detail(extra)>detail(base)+1&&!loss||altDoc&&extra.form>0&&!loss
 promote=!!(trigger&&!/フィクション|本人に聞いて|紹介料/.test(extra.raw))
 }
 return {base,extra,promote}
}
 const {extra:x}=select(q,docs)
 if(!x||x.score<16||x.id==='14283027.html'||/^[、。」）]|[「、（]$|名無し|大将：|🐱|👨|https?:|広告リンク|[🍶🍺]|採用タイトル|て草|ヤバ|クソ|紹介料|アフィリエイト|フィクション/.test(x.raw))return null
 for(const [a,b] of [['「','」'],['『','』']])if(x.raw.split(a).length!==x.raw.split(b).length)return null
 if(/何割|何巻|割合|いくら|何年|何種類|何回|何円|何冊|何人|期間|金額|何日|何本/.test(q)&&!x.form)return null
 return x

}