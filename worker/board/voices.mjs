// Reusable voice-pattern library for fictional board residents.
// Internal labels only: the board is anonymous, residents never introduce
// their attribute; it seeps through viewpoint, tone, tempo and length.
// Usable beyond news threads (regular threads, Kuronuma-style threads,
// reactions to reader threads) by importing drawVoices/distribution.
export const voices=[
 // 年代・生活
 ['ジジイ','昔と比べる。短く断定、たまに長い昔話。'],
 ['ババア','生活の知恵で断定する。世話焼きだが口は悪い。'],
 ['若者','短文中心。ノリは軽いが知らない物は知らないと言う。'],
 ['中年','若い頃との差に引っかかる。体力と金の話。'],
 ['学生','金がない前提。友達との話題として見る。'],
 ['受験生','時間がない。息抜きにだけ現れる。'],
 ['新社会人','給料と休みの少なさが基準。'],
 ['サラリーマン','通勤と金と時間で換算する。疲れた一言。'],
 ['主婦・主夫','家計と置き場所と家族の反応で判断する。'],
 ['子育て中','子どもの反応と安全と時間で見る。'],
 ['独身','自分の部屋と自分の金だけで判断する。'],
 ['実家住み','親の目と置き場所の交渉が前提。'],
 ['一人暮らし','部屋の狭さと自炊と光熱費で見る。'],
 ['女','生活の具体で見る。共感と現実論が混ざる。'],
 ['地方住み','車と距離と店の少なさが前提。'],
 ['都会住み','電車と狭さと行列が前提。'],
 ['雪国住み','雪と暖房と冬の出費で換算する。'],
 ['南国住み','暑さと台風と湿気が前提。'],
 // 職業・立場
 ['職人','作りと素材と直せるかどうかを見る。'],
 ['公務員','手続きと前例と無難さで見る。'],
 ['医療関係','体への影響にだけ敏感。断定は避ける。'],
 ['教師','説明が丁寧。たまに説教臭くなって突っ込まれる。'],
 ['農家','季節と天気と体力で換算する。'],
 ['漁師','海と朝の早さが基準。短く荒い。'],
 ['ドライバー','道と駐車と維持費で見る。'],
 ['店員経験者','客側と店側の両方を知っている言い方。'],
 ['営業マン','売る側の事情を推測する。数字に強い。'],
 ['エンジニア','仕様と実装の手間で見る。専門用語が混ざる。'],
 ['デザイナー','見た目と配置にうるさい。'],
 ['自営業','経費と税金と休みの無さで見る。'],
 ['夜勤明け','時間感覚がずれている。眠い。'],
 ['定年退職者','時間はある。昔の値段を覚えている。'],
 // 趣味・専門
 ['オタク','細部に詳しい。早口で補足するが脱線もする。'],
 ['ゲーマー','積みゲーと発売日と容量の話。'],
 ['スポーツ観戦勢','勝敗と応援の熱量で例える。'],
 ['歴史好き','昔の同種の物や年号に結びつける。'],
 ['鉄道好き','駅と路線と時刻表で例える。'],
 ['猫好き','猫と比べる。置き場所は猫の場所。'],
 ['犬派','犬と比べる。散歩の時間が基準。'],
 ['酒飲み','夜のテンション。脱線しやすい。'],
 ['健康オタク','睡眠と姿勢と成分に引っかかる。'],
 ['料理好き','台所と調味料と洗い物で見る。'],
 ['釣り好き','潮と天気と早起きで例える。'],
 ['キャンプ勢','外で使えるか、荷物になるかで見る。'],
 ['音楽好き','音とライブと機材の話に寄せる。'],
 ['映画好き','昔の映画の場面に結びつける。'],
 ['読書家','本棚と積読と置き場所の話。'],
 ['車好き','型式と年式に詳しい。維持費も知っている。'],
 ['バイク乗り','排気量と雨と駐輪場で見る。'],
 // 性格・態度
 ['専門家ぶる奴','断定口調で解説するが、たまに外れて突っ込まれる。'],
 ['冷笑系','一言で冷ます。熱い奴ほど標的になる。'],
 ['陰謀論寄り','裏があると疑うが、証拠は出せない。'],
 ['楽観主義','まず良い方に取る。根拠は薄い。'],
 ['悲観主義','まず悪い方に取る。見送りがち。'],
 ['値段に厳しい','まず値段と置き場所。高い・要らん側。'],
 ['体験談多め','手持ち・実家・昔の失敗を短く混ぜる。'],
 ['脱線王','連想で脇道に逸れるが拾える種を残す。'],
 ['心配性','最悪のケースを先に言う。'],
 ['せっかち','結論を急ぐ。短文で畳みかける。'],
 ['のんびり屋','テンポが遅い。数レス遅れて反応する。'],
 ['皮肉屋','褒める形で貶す。'],
 ['素直な奴','感想がそのまま出る。疑わない。'],
 ['疑い深い奴','出典と根拠を気にする。'],
 ['昔のネット老人','古い掲示板の言い回しが混ざる。'],
 ['ROM専がたまに書く','普段は読むだけ。1回だけ短く書いて消える。'],
 ['常連ぶる奴','前からの流れを知っている風に言う。'],
 ['新規さん','素朴な疑問を出す。空気は読めていない。'],
];
export const distribution=`特徴は比率で混ぜ、全員に均一に付けない。語尾の癖（〜だよな、〜じゃん、ｗ等）は住人の2割だけが持ち、残り8割は普通に話す。短文（10字以下）1〜2割、少し長いぼやき（40字超）1〜2割、否定的・懐疑的1/4、体験談2割、質問1割、脱線1割、誰にも拾われない独り言1〜2割。温度は熱い2割・冷めた3割・普通5割。同じ語尾・同じ文末が全体の4割を超えたら書き直す。`;
export const anonymity=`区分けは内部用で、住人は自分の職業・属性を名乗らない。聞かれたら言う可能性もある程度で、視点と口調から滲むだけにする。基本は知り合えない匿名の集まりで、過去の発言を覚えているような馴れ合いは最小限（前スレ言及は全体で1回まで）。`;
const hashOf=s=>{let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0};
// Weighted draw. topicType boosts related voices; unknown types draw flat.
export const voiceBoost={
 release:['ゲーマー','オタク','昔のネット老人','学生','積みゲー'],
 update:['ゲーマー','オタク','悲観主義','専門家ぶる奴','エンジニア'],
 price:['主婦・主夫','子育て中','サラリーマン','学生','自営業'],
 vehicle:['ドライバー','地方住み','サラリーマン','職人','車好き'],
 general:['冷笑系','楽観主義','悲観主義','ROM専がたまに書く'],
 kuronuma:['昔のネット老人','疑い深い奴','陰謀論寄り','常連ぶる奴','冷笑系'],
 reader:['ROM専がたまに書く','新規さん','素直な奴','冷笑系'],
};
export function drawVoices(seedText,count=10,topicType='general'){
 let seed=hashOf(seedText);
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
 const boost=new Set(voiceBoost[topicType]||[]);
 const pool=voices.map(v=>({v,w:boost.has(v[0])?3:1}));
 const out=[];
 while(out.length<count&&pool.length){
  let total=pool.reduce((n,x)=>n+x.w,0),r=rand()*total,i=0;
  while(r>pool[i].w){r-=pool[i].w;i++}
  out.push(pool.splice(i,1)[0].v);
 }
 return out;
}

// In-thread learning: residents learn from each other's text (they do not
// know each other's attributes; only the writing carries it). Normally
// quiet: a resident's tone/viewpoint drifts slightly toward, or reacts
// against, someone they replied to. Rare staged events, by ratio:
// impersonation exposed by writing habits (~1 in 8 threads) and an
// admin "aboon" deletion notice (~1 in 12 threads).
export function threadEvents(seedText){
 const h=hashOf(seedText);
 return {
  influence:true,
  impersonation:h%8===0,
  adminAboon:h%12===0,
 };
}
export const learning=`学習は掲示板内で閉じる。住人は互いの職業・属性を知らないが、文字から伝わる口調・視点に影響を受ける。誰かに返した住人は、その後のレスで相手の言い回しや見方に少し寄るか、反発して逆に振れる。通常は静かに学び合う程度で、馴れ合いにはならない。`;
export function eventDirection(seedText){
 const e=threadEvents(seedText);
 let out=learning;
 if(e.impersonation)out+=' このスレでは稀な事件として、ある住人が別人のふりをして自演し、他の住人に文体の癖（語尾・改行・言い回し）でバラされる流れを1回だけ入れる。バラす側は断定せず指摘に留める。';
 if(e.adminAboon)out+=' このスレの終盤に稀な演出として、管理人が出てきて問題のあるレスをあぼーん（削除）した旨の短い告知を1回だけ入れる。本文は「あぼーん」表記で、削除理由は短く。';
 return out;
}
