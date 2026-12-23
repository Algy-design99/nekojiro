import {search,artistTerm,artistHeading,artistResolve,artistCandidates,suggest,norm} from './match.mjs';
const el=id=>document.getElementById(id),input=el('song-query'),out=el('song-output'),msg=el('song-status'),form=el('song-form');
const catalog=fetch('./tracks.json').then(r=>r.json()).then(a=>a.filter(t=>/^\d+$/.test(t.id)&&/^[\w]{22}$/.test(t.sp)&&t.f?.length===5)).catch(()=>[]);
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
function link(label,url){
 const a=node('a',label+' ↗');a.href=url;a.target='_blank';a.rel='noreferrer noopener';return a;
}
const spotify=q=>'https://open.spotify.com/search/'+encodeURIComponent(q);
const lyrics=q=>'https://www.google.com/search?q='+encodeURIComponent(q+' 歌詞');
const api='https://nekojiro-music-search.conf-uyy.workers.dev/';
function measure(){
 const flag=new URLSearchParams(location.search).get('neko_measure'),key='nekojiro-measurement-muted';
 try{return !['off','owner'].includes(flag)&&localStorage.getItem(key)!=='1'&&sessionStorage.getItem(key)!=='1'&&!navigator.globalPrivacyControl&&navigator.doNotTrack!=='1'}
 catch{return false}
}
const events=(ticket,event)=>ticket&&measure()?fetch(api+'event',{method:'POST',body:JSON.stringify({ticket,event}),keepalive:true,credentials:'omit',referrerPolicy:'no-referrer'}).catch(()=>{}):null;
let recent=[];
let revision=0,controller,observer;
async function draw(seed,override){
 controller?.abort();observer?.disconnect();
 const rev=++revision;const typed=input.value.trim();let q=override||typed;
 out.replaceChildren();
 if(!seed&&!q){msg.textContent='気分や場面、曲名、歌手名を入れてください。';input.focus();return}
 const kind=seed?'mood':form.elements.kind.value;
 if(kind==='lyrics'){
 msg.textContent='リンクを開くと、入力した一節をGoogleで検索します。';
 out.append(link('この一節を含む歌詞を探す',lyrics(JSON.stringify(q))));return;
 }
 if(kind==='artist'&&!seed){
  const rows0=await catalog;if(rev!==revision)return;
  const cands=artistCandidates(q,[...new Set(rows0.map(t=>t.artist))]);
  if(cands.length!==1){
   msg.textContent=cands.length?'歌手候補が'+cands.length+'組あります。選んでください。':'歌手候補が見つかりません。読み仮名で試してください。';
   for(const c of cands){const b=node('button',c.name+(c.reading!==c.name?'（'+c.reading+'）':''));b.type='button';b.onclick=()=>draw(null,c.name);out.append(b)}
   out.append(link('Spotifyでも検索',spotify(q)),link('Apple Musicでも検索','https://music.apple.com/jp/search?term='+encodeURIComponent(q)));
   return;
  }
  q=cands[0].name; // 入力欄はユーザーの入力のまま、検索語だけ解決する
 }
 const rows=await catalog;
 if(rev!==revision)return;
 const all=new Map(rows.map(t=>[t.id,t]));
 for(const t of window.jpChart||[])if(/^\d+$/.test(t.id)&&!all.has(t.id))all.set(t.id,t);
 const offline=search([...all.values()],q,seed);
 const render=(online,preliminary)=>{
  const r=online?.items?.length?online:offline;
  if(online&&offline.type==='name'&&offline.items.length&&online.type==='mood')Object.assign(r,{type:'name',items:offline.items,ticket:null});
  // 歌手の読み・略称に一致した場合は、その歌手の曲を先頭にし、
  // オンライン側の曲名部分一致は後ろに回す（例: うただ→宇多田ヒカル優先）。
  if(online&&offline.artist){
   const head=offline.items.filter(t=>norm(artistTerm(t.artist))===norm(offline.artist));
   const seen=new Set(head.map(t=>t.id+'/'+t.sp));
   const tail=[...offline.items,...online.items].filter(t=>!seen.has(t.id+'/'+t.sp)&&seen.add(t.id+'/'+t.sp));
   Object.assign(r,{type:'name',items:[...head,...tail],ticket:null});
  }
  if(r.type==='similar'||r.type==='mood')recent=r.items.slice(0,5).map(t=>t.sp).filter(Boolean);
  const note=online?('登録 '+online.total+'曲　'+(online.pending?'音響確認待ちに'+online.pending+'曲を追加':online.added?(online.external==='reserve'?'事前取得した候補から':'新たに')+online.added+'曲を追加':online.external==='cached'?'照合済みの曲を表示':online.external==='ok'?'外部照合済み':online.external==='daily'?'本日の外部検索は上限に達しました':'外部検索を一時休止中')):preliminary?'保存曲から先に表示しています。':'通信できないため、この端末で探しました。';
  el('song-count').textContent=online?'登録 '+online.total+'曲。音響確認待ち '+online.waiting+'曲。気分検索には音響指標を確認できた曲を使います。':'外部検索を利用できないため、配信済みの曲から探します。';
  if(kind==='title'){r.items=r.items.filter(t=>norm(t.title).includes(norm(q)));r.type='name'}
  const info=r.type==='similar'?'「'+seed.title+'」に音の特徴が近い曲':r.type==='mood'?r.labels.join(' ＋ '):'曲名・歌手名の一致';
  msg.textContent=r.items.length?info+'　'+Math.min(5,r.items.length)+ '曲':!rows.length?'音のデータを読み込めません。ランキングと外部検索は利用できます。':online?.deferred?'外部検索が混雑しています。時間をおいて再照合を試みます。':'一致する候補がありません。別の言葉でも試せます。';
  msg.append(node('small',note+(online&&!['ok','cached','reserve'].includes(online.external)&&!online.pending&&r.items.length?'。保存曲から選曲しました。':'')));
  // 部分一致で歌手候補が1組に絞れる場合は断定せず「もしかして」として提示する
  const heading=!seed&&kind!=='title'&&r.type==='name'?artistHeading(r.items,typed):null;
  const suggestion=!seed&&!heading&&r.type==='name'?(r.suggestion||offline.suggestion||(()=>{const x=artistResolve(q);return !x.exact&&norm(x.term)!==norm(q)?x.term:null})()):null;
  if(suggestion){
   const head=node('section',''),actions=node('div','');
   head.className='artist-heading';
   head.append(node('h2','もしかして '+suggestion+' ？'));
   actions.append(link('Spotifyで '+suggestion+' を探す',spotify(suggestion)),link('Apple Musicで '+suggestion+' を探す','https://music.apple.com/jp/search?term='+encodeURIComponent(suggestion)));
   head.append(actions);out.append(head);
  }
  if(heading){
   const head=node('section',''),actions=node('div','');
   head.className='artist-heading';
   head.append(node('h2',heading.name+' の曲を表示中'));
   if(norm(heading.name)!==norm(typed))head.append(node('p','「'+typed+'」は '+heading.name+' として探しました。'));
   if(!r.items.some(t=>norm(artistTerm(t.artist))===norm(heading.term)))head.append(node('p','カタログにこの歌手の曲がありません。外部検索で探せます。'));
   actions.append(link('Spotifyで '+heading.name+' を探す',spotify(heading.term)),link('Apple Musicで '+heading.name+' を探す','https://music.apple.com/jp/search?term='+encodeURIComponent(heading.term)));
   head.append(actions);out.append(head);
  }
  let seen;
  const view=()=>{if(r.ticket&&!seen)seen=events(r.ticket,'view')};
  for(const t of r.items.slice(0,5)){
  const card=node('article',''),body=node('div',''),actions=node('div','');
  body.append(node('h3',t.title),node('p',t.artist));
  if(!t.f)body.append(node('small','曲名・歌手名の一致（音響指標なし）'));
  if(t.f)body.append(node('small',t.bpm+' BPM ・ '+(t.f[0]>=75?'力強い':t.f[0]<50?'穏やか':'ほどよい強さ')+' ・ '+(t.f[1]>=55?'明るめ':'陰りのある響き')+(t.f[2]>=65?' ・ 踊りやすい':'')));
  const term=t.title+' '+t.artist;
  actions.append(link('Spotify',t.sp?'https://open.spotify.com/track/'+t.sp:spotify(term)),link('Apple Music',/^\d+$/.test(t.id)?'https://music.apple.com/jp/song/'+t.id:'https://music.apple.com/jp/search?term='+encodeURIComponent(term)),link('歌詞',lyrics(term)));
  if(r.ticket)for(const a of [...actions.children].slice(0,2))a.addEventListener('click',()=>{view();Promise.resolve(seen).then(()=>events(r.ticket,t.sp))},{once:true});
  if(t.f){const b=node('button','似た曲へ');b.type='button';b.onclick=()=>{draw(t);msg.focus()};actions.append(b)}
  card.append(body,actions);out.append(card);
  }
  if(r.ticket&&'IntersectionObserver' in window){
  observer=new IntersectionObserver(([entry])=>{if(rev===revision&&entry.isIntersecting&&document.visibilityState==='visible'){view();observer.disconnect()}});
  observer.observe(out);
  }
  if(!seed&&q)out.append(link('Spotifyでも検索',spotify(artistTerm(q))),link('Apple Musicでも検索','https://music.apple.com/jp/search?term='+encodeURIComponent(artistTerm(q))));
 };
 // 歌手名・曲名で保存曲に一致がある場合は外部照合を省略し、即時に結果を確定する。
 // 知りたい人は待てないため、外部取得は表示をブロックしない（上限1.5秒で打ち切り）。
 if(!seed&&(kind==='artist'||kind==='title')&&(offline.items.length||offline.artist)){render(null);return}
 if(offline.items.length||offline.artist){render(null,true);msg.append(node('small','外部の候補も照合中…'))}
 else msg.textContent='保存済みの曲と外部の候補を照合中…';
 controller=new AbortController();
 const signal=controller.signal;
 let online;
 try{
 const response=await fetch(api+'search'+(measure()?'':'?neko_measure=off'),{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(1500)]),body:JSON.stringify({q:seed?'':q,seed:seed?.sp,recent:measure()?recent:[],measure:measure()})});
 if(response.ok)online=await response.json();
 }catch{}
 if(rev!==revision||signal.aborted)return;
 out.replaceChildren();
 render(online);
}

// アキネーター型・即時候補: 入力途中（1文字から）で候補を即時表示し、タップで絞り込む。
// ローカル辞書＋カタログのみで出すため外部照合ではブロックせず、体感は即時。
const suggestBox=node('div','');suggestBox.id='song-suggest';suggestBox.hidden=true;
form.after(suggestBox);
let catalogRows=[];
let suggestDismissed=false;
// カタログ到着前にタイプしていた場合、候補は辞書のみで出ている。
// 到着後に現在の入力で再実行し、カタログの曲も候補へ含める。
// Escapeや外側クリックで閉じた直後だけは、勝手に開き直さない。
catalog.then(rows=>{catalogRows=rows;
 if(input.value.trim()&&!suggestDismissed&&(document.activeElement===input||!suggestBox.hidden))showSuggest();
});
function hideSuggest(){suggestBox.hidden=true;suggestBox.replaceChildren()}
function showSuggest(){
 const q=input.value.trim(),kind=form.elements.kind.value;
 if(!q||kind==='lyrics'){hideSuggest();return}
 const items=suggest(q,catalogRows,kind);
 if(!items.length){hideSuggest();return}
 suggestBox.replaceChildren(node('p','もしかして'));
 for(const item of items){
  const b=node('button','');b.type='button';b.className='suggest-item';
  b.append(node('strong',item.label),node('small',item.sub));
  b.onclick=()=>{
   suggestDismissed=true;hideSuggest();
   if(item.type==='artist'){form.elements.kind.value='artist';draw(null,item.value)}
   else if(item.type==='title'){form.elements.kind.value='title';input.value=item.value;draw()}
   else{form.elements.kind.value='mood';input.value=item.value;draw()}
  };
  suggestBox.append(b);
 }
 suggestBox.hidden=false;
}
input.addEventListener('input',()=>{suggestDismissed=false;showSuggest()});
input.addEventListener('keydown',e=>{if(e.key==='Escape'){suggestDismissed=true;hideSuggest()}});
document.addEventListener('click',e=>{if(!suggestBox.contains(e.target)&&e.target!==input){suggestDismissed=true;hideSuggest()}});
form.onsubmit=e=>{e.preventDefault();suggestDismissed=true;hideSuggest();draw()};
form.onchange=e=>{if(e.target.name==='kind'){controller?.abort();observer?.disconnect();
 const lyric=e.target.value==='lyrics';
 input.placeholder={lyrics:'覚えている歌詞の一節',artist:'歌手名・読み仮名　例　うただ',title:'曲名　例　First Love',mood:'例　切ないけどテンポは速い曲'}[e.target.value]||'';
 el('song-examples').hidden=e.target.value!=='mood';out.replaceChildren();revision++;
 msg.textContent=lyric?'一節を入力して、外部検索のリンクを表示します。':'';input.focus()
}};
for(const button of el('song-examples').querySelectorAll('button'))button.onclick=()=>{suggestDismissed=true;hideSuggest();input.value=button.textContent;draw()};
catalog.then(rows=>{if(revision)return;el('song-count').textContent=rows.length?'端末用の基本データは'+rows.length+'曲です。検索時にはサーバーの登録曲も照合します。':'音のデータは現在利用できません。'});
