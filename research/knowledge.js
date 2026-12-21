// Vocabulary for article indexing and reader questions. Only a submitted question is sent to the search worker.
(function(){
"use strict";
const themes=[
 ["三国志",/三国志|曹操|孫権|劉備|諸葛亮|赤壁の戦い/],
 ["製造ライン",/生産ライン|製造ライン|計量値付|異物検査|x線検査|自動包装/],
 ["防災",/防災|消火|消防車|避難|災害対策|地震対策/],
 ["平安時代",/平安時代|藤原道長|紫式部|清少納言|源氏物語/],
 ["半導体",/半導体|プロセッサ|intel|amd|nvidia|cpu|gpu/],
 ["冬の道路",/除雪|融雪|散布車|凍結防止|雪かき|雪道|雪国|雪を|雪が|積雪|冬.*道|道.*凍|路面.*凍/],
 ["道路の安全",/白線|路面|区画線|道路|道を守|再帰反射|除雪車|散布車/],
 ["光の反射",/再帰反射|ガラスビーズ|反射材|白線|夜.*光る|暗.*見える/],
 ["食品の検査",/食品.*検査|食品工場|異物|混入|x線検査|イシダ|餃子|食べ物.*調べ/],
 ["食品工場",/食品工場|食品製造|食品.*検査|製パン|パン屋|製粉|急速凍結|値付機|食品.*包装|食べ物.*工場/],
 ["低温物流",/冷凍|冷蔵|低温物流|クール便|保冷|凍らせ|コールドチェーン/],
 ["パン作り",/パン屋|製パン|パン.*焼|発酵|仕込み|小麦粉|ドウコン/],
 ["容器と包装",/包装|容器|ボトル|しょうゆ|醤油|弁当.*ふた|パッケージ|個包装/],
 ["紙作り",/抄紙|製紙|紙.*作|紙.*つく|紙になる|フイルコン|フィルコン|パルプ/],
 ["録画と自作PC",/自作pc|ゲーム録画|録画.*ゲーム|グラボ|グラフィックボード|gpu|obs|パソコン.*組/],
 ["データ保存",/記憶装置|ssd|hdd|ストレージ|保存容量|録画容量|容量不足/],
 ["戦国時代",/戦国|武将|本能寺|関ヶ原|信長|秀吉|家康|信玄|政宗/],
 ["幕末と明治",/幕末|維新|明治|新選組|新撰組|龍馬|ペリー|西郷隆盛/],
 ["お金と投資",/投資|資産運用|株価|株式|金利|利息|預金|円安|為替/],
 ["人工知能",/人工知能|機械学習|生成ai|chatgpt|llm|大規模言語モデル/]
];
const norm=s=>s.normalize('NFKC').toLowerCase();
const tags=s=>themes.filter(x=>x[1].test(norm(s))).map(x=>x[0]);
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('ja',{granularity:'word'}):null;
function words(s){
 const t=norm(s);
 const pieces=segmenter?Array.from(segmenter.segment(t),x=>x.segment):t.match(/[a-z0-9]+|[一-龥ァ-ヶー]+/g)||[];
 return pieces.filter(w=>w.length>1&&/[一-龥ァ-ヶa-z]/.test(w)&&! /^(兄貴|ok|エリート|未知|男子|ギャグ|姉貴|緊縛|驚愕|狂気|www|猛者|先輩|姉さん|超絶|衝撃|悲報|朗報|爆笑|草生|爆誕|速報|伝説|ヤバ|ガチ|マジ|ガチガチ|チート|衝撃的|アニキ|無双|悲劇|天才|最強|闇深|ワロタ|絶望|結末|正体|一体|秘密|結論|真実|驚き|驚い|実は|意外|経緯|裏側|人生|末路|説得|現代|最終|完全|紹介|解明|本気|世紀|正直|相手|本当|実話|当時|事実|理解|確認|結果|仕組|仕事|仕組み|理由|日本|方法|紹介|意味|自分|時代|解説|世界|記事|必要|場合|疑問|利用|実際|可能|今回|最初|最後|影響|関係|問題|技術|企業|現場|会社|機械|研究|調査|大きな|違い|作る|使う|考える|調べる|知り|人間|社会|歴史|当時|現在|結果|言葉|情報|重要|変化|状態|一つ|部分|以上|以下|場面|とき|一方|前提|システム|気持ち|本当|通り|存在|開発|同じ|何故|教え|構造|背景|内容)$/.test(w));
}
function find(query,docs){
 const raw=norm(query).trim(), concepts=tags(raw);
 const terms=[...new Set(words(raw))].slice(0,18);
 
 const ranked=[];
 for(const [id,d] of Object.entries(docs)){
  const title=norm(d.t), direct=title.includes(raw);
  const labels=concepts.filter(c=>d.g.includes(c));
  let score=(direct?28:0)+labels.length*8;
  for(const w of terms)score+=title.includes(w)&&d.v[w]?11:Math.min(5,Number(d.v[w])||0);
  if(!score||(!direct&&concepts.length&&!labels.length&&score<20))continue;
  let best='',high=-Infinity;
  for(const sentence of d.s||[]){
   const t=norm(sentence);
   let n=(t.includes(raw)?10:0)+terms.filter(w=>t.includes(w)).length*4+tags(t).filter(c=>concepts.includes(c)).length*2;
   if(/ため|によって|することで|役割|仕組み|からだ|ことで|による/.test(t))n+=1;
   if(/^(その|この|それ|これ|つまり|しかし|そこで|ただし|だが|こうした|一方|例えば|そして|こうして|では)/.test(t))n-=1.5;
   if(/を受け止め|を取り除|道路の外側へ|方向へ戻|している間に|させている間に|防ぐため|を抑えるため|によって起こ/.test(t))n+=6;
   if(n>high){high=n;best=sentence}
  }
  ranked.push({id,score:score+Math.max(0,high)*.45,best,labels});
 }
 ranked.sort((a,b)=>b.score-a.score);
 const core=concepts.find(c=>ranked[0]?.labels.includes(c));
 return ranked.filter(x=>x.score>=ranked[0].score*.3 && (!core||x.labels.includes(core)||x.score>=25));
}

function suggest(query,docs,limit=8){
 const q=norm(query).trim();
 if(q.length<1||!docs)return[];
 const out=[],seen=new Set();
 const push=(label,kind)=>{if(label&&!seen.has(label)&&out.length<limit){seen.add(label);out.push({label,kind})}};
 for(const [name] of themes)if(norm(name).includes(q))push(name,'テーマ');
 for(const d of Object.values(docs)){
  const m=d.t.match(/^[【\[](.+?)[】\]]/);const title=m?m[1]:d.t;
  if(norm(title).includes(q))push(title,'記事');
  if(out.length>=limit)break;
 }
 if(out.length<limit){
  const vocab=new Map();
  for(const d of Object.values(docs))for(const w of Object.keys(d.v||{}))if(w.length>1&&norm(w).startsWith(q))vocab.set(w,(vocab.get(w)||0)+1);
  for(const [w] of [...vocab].sort((a,b)=>b[1]-a[1]))push(w,'言葉');
 }
 return out;
}

if(typeof module!=='undefined'){module.exports={words,tags,find,norm,suggest};return}

const root='https://algy-design99.github.io/nekojiro/research/';
const blog=location.hostname==='animer0n.blog.jp';
let box=document.getElementById('knowledge');
if(blog&&!box){
 const bar=document.querySelector('#q')?.closest('.toolbar')||document.querySelector('ul.article-list-outer');
 if(!bar)return;
 const style=document.createElement('link');
 style.rel='stylesheet';style.href=root+'knowledge.css?v=2';
 document.head.append(style);
 const template=document.createElement('template');
 template.innerHTML="<details hidden class=\"ask-archive\" id=\"knowledge\">\r\n<summary>疑問から探す<span>冬の道路を安全にする仕事って？</span></summary>\r\n<form role=\"search\" aria-label=\"質問から記事を探す\"><input id=\"knowledge-query\" type=\"search\" maxlength=\"120\" required aria-label=\"気になる疑問\" placeholder=\"気になる疑問を入力\"><button type=\"submit\">探す</button></form>\r\n<button type=\"button\">冬の道路を安全にする仕事</button><button type=\"button\">夜の白線はなぜ光る？</button><button type=\"button\">食品工場で異物をどう見つける？</button>\r\n<div role=\"status\">全分野の公開記事から、関連する記事と本文の抜粋を表示します。</div>\r\n<div data-results></div>\r\n</details>";
 box=template.content.firstElementChild;
 bar.before(box);
}
if(!box||box.dataset.bound)return;
box.dataset.bound='1';
const form=box.querySelector('form'),input=form.querySelector('input'),out=box.querySelector('[data-results]'),status=box.querySelector('[role=status]');
const notice=document.createElement('small');
notice.textContent='質問は検索のためCloudflareのAIに送られます。個人情報は入力しないでください。';
notice.style.display='block';
form.after(notice);
const suggestBox=document.createElement('div');
suggestBox.dataset.suggest='';
form.after(suggestBox);
input.addEventListener?.('input',async()=>{
 const q=input.value.trim();
 if(!q){suggestBox.replaceChildren();return}
 try{if(!data)await loadData()}catch{return}
 if(input.value.trim()!==q)return;
 suggestBox.replaceChildren();
 for(const s of suggest(q,data)){
  const b=el('button','もしかして: '+s.label);
  b.type='button';b.dataset.suggestKind=s.kind;
  b.onclick=()=>{input.value=s.label;suggestBox.replaceChildren();ask()};
  suggestBox.append(b);
 }
});
let data,dataPromise,sequence=0,controller,retryAt=0;
function loadData(){if(!dataPromise)dataPromise=fetch(root+'knowledge-light.json',{credentials:'omit'}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>data=d).catch(e=>{dataPromise=null;throw e});return dataPromise}
const el=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
const measureOff=(()=>{try{return new URLSearchParams(location.search).get('neko_measure')==='off'||localStorage.getItem('nekojiro-measurement-muted')==='1'||sessionStorage.getItem('nekojiro-measurement-muted')==='1'}catch{return false}})();
function noteFallback(reason){
 if(measureOff||typeof navigator==='undefined'||!navigator.sendBeacon)return;
 try{navigator.sendBeacon('https://nekojiro-research-search.conf-uyy.workers.dev/fallback',new Blob([reason],{type:'text/plain'}))}catch{}
}
async function search(q,signal){
 if(Date.now()<retryAt)throw Error('daily-limit-local');
 let r;
 try{
  r=await fetch('https://nekojiro-research-search.conf-uyy.workers.dev/ask'+(measureOff?'?neko_measure=off':''),{
   method:'POST',body:q,credentials:'omit',referrerPolicy:'no-referrer',signal
  });
 }catch(e){throw Error(e?.name==='AbortError'?'timeout':'network')}
 if(!r.ok){
  if(r.status===429)retryAt=new Date().setUTCHours(24,0,0,0);
  throw Error(r.status===429?'http-429':r.status===503?'http-503':'http-other');
 }
 const rows=await r.json().catch(()=>null);
 if(!Array.isArray(rows)||!rows.length||rows.length>4||rows.some(x=>!x||!/^[-a-zA-Z0-9_]+\.html$/.test(x.id)||!x.title||!Array.isArray(x.labels)))throw Error('invalid');
 return rows;
}
function offerPassage(q,results,ticket){
 const button=el('button','質問に近い本文を探す');
 button.type='button';
 button.dataset.passage='search';
 status.append(button);
 button.onclick=async()=>{
  button.disabled=true;
  button.textContent='本文を探しています…';
  const job=controller=new AbortController();
  const timer=setTimeout(()=>job.abort(),5000);
  try{
   const [{pick,supplement},docs]=await Promise.all([
    import(root+'passage.mjs?v=2').catch(()=>import(root+'passage.mjs?v=1')),
    Promise.all(results.slice(0,3).map(async({id,title},index)=>{
     const res=await fetch(root+'passages/'+encodeURIComponent(id)+'.json',{
      credentials:'omit',referrerPolicy:'no-referrer',signal:job.signal
     });
     if(!res.ok)throw Error();
     return {index,id,title,lines:await res.json()};
    }))
   ]);
   if(ticket!==sequence)return;
   const selected=pick(q,docs);
   if(!selected?.show||selected.id==='14283027.html'){
    button.replaceWith(el('small','追加の抜粋はありません。下の記事をご覧ください。'));
    return;
   }
   const source=out.children[selected.index].querySelector('a');
   const extra=el('div','');
   extra.dataset.passage='result';
   extra.append(el('small','質問に近い本文（自動抽出）'),el('p',selected.raw),source.cloneNode(true));
   if(supplement){
    const more=el('button','別の箇所も探す');
    more.type='button';
    more.onclick=()=>{
     if(ticket!==sequence)return;
     let other;
     try{other=supplement(q,docs,selected)}catch{}
     const link=other&&out.children[other.index]?.querySelector('a');
     if(!link){more.replaceWith(el('small','ほかに近い箇所は見つかりませんでした。'));return}
     more.replaceWith(el('small','別の抜粋'),el('p',other.raw),link.cloneNode(true));
    };
    extra.append(more);
   }

   button.replaceWith(extra);
  }catch{
   if(ticket===sequence){
    button.disabled=false;
    button.textContent='本文の読み込みを再試行';
   }
  }finally{clearTimeout(timer);clearTimeout(slow)}
 };
}
function render(q,results,ticket){
  if(ticket!==sequence)return;
  out.replaceChildren();
  if(!results.length){status.textContent='近い記事が見つかりません。言葉を変えるか、下の記事検索をお試しください。';return}
  status.textContent='「'+q+'」に近い記事から'+results.length+'件を紹介します。';
  for(const {id,title,best,labels} of results){
   const item=el('article',''),a=el('a',title+' →');
   const ld=blog&&id.match(/^(?:managed-ld-)?(\d{8})(?:-r\d+)?\.html$/);
   a.href=ld?'https://animer0n.blog.jp/archives/'+ld[1]+'.html':root+'archives/'+encodeURIComponent(id);
   if(labels.length)item.append(el('small',labels.join(' ／ ')));
   item.append(a);
   if(best)item.append(el('p','「'+best+'」'));
   out.append(item);
  }
  offerPassage(q,results,ticket);
}
async function ask(){
 const q=input.value.trim(),ticket=++sequence;
 controller?.abort();
 out.replaceChildren();
 if(!q){status.textContent='気になる言葉や疑問を入力してください。';return}
 status.textContent='記事を探しています…';
 const active=controller=new AbortController();
 const timer=setTimeout(()=>active.abort(),2000);
 let done=false;
 // Workerが600msを超えたら、手元の軽量インデックスで先に候補を表示する（Worker結果が来たら差し替え）
 const slow=setTimeout(async()=>{
  try{
   if(!data)await loadData();
   if(done||ticket!==sequence)return;
   const local=find(q,data).slice(0,4).map(x=>({...x,title:data[x.id].t}));
   if(local.length)render(q,local,ticket);
  }catch{}
 },600);
 try{
  let results;
  try{results=await search(q,active.signal)}
  catch(e){
   if(ticket!==sequence)return;
   if(['network','timeout','invalid','daily-limit-local'].includes(e?.message))noteFallback(e.message);
   if(!data)await loadData();
   results=find(q,data).slice(0,4).map(x=>({...x,title:data[x.id].t}));
  }finally{clearTimeout(timer);clearTimeout(slow)}
  done=true;
  render(q,results,ticket);
 }catch{if(ticket===sequence)status.textContent='読み込めませんでした。下の記事検索は引き続き使えます。'}
}
form.addEventListener('submit',e=>{e.preventDefault();ask()});
input.addEventListener?.('focus',()=>loadData().catch(()=>{}),{once:true});
for(const b of box.querySelectorAll('button[type=button]'))b.onclick=()=>{input.value=b.textContent;ask()};
box.hidden=false;
function reveal(){if(location.hash==='#knowledge'){box.open=true;box.scrollIntoView()}}
window.addEventListener('hashchange',reveal);
reveal();
})();
