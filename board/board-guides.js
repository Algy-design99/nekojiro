// Daily counters only. No URL, visitor identifier, query or message text.
var nekoBoardActivity=(()=>{
 const skip=()=>{};
 try{
  const q=new URLSearchParams(location.search),key='nekojiro-measurement-muted';
  const ref=document.referrer?new URL(document.referrer):null;
  if(q.getAll('neko_measure').includes('off')||q.get('neko_owner')==='1'||ref?.searchParams.get('neko_measure')==='off'||/^(?:admin\d*\.blog\.fc2\.com|blog\.fc2\.com|livedoor\.blogcms\.jp|nekojiro-board-posts\.conf-uyy\.workers\.dev)$/.test(ref?.hostname)){
   sessionStorage.setItem(key,'1');
   if(q.get('neko_owner')==='1')localStorage.setItem(key,'1');
   return skip;
  }
  const muted=()=>sessionStorage.getItem(key)==='1'||localStorage.getItem(key)==='1'||navigator.webdriver||navigator.doNotTrack==='1'||navigator.globalPrivacyControl||/bot|spider|crawler|headless/i.test(navigator.userAgent);
  if(muted()||!window.IntersectionObserver||!document.getElementById('bbs-header'))return skip;
  const id=location.pathname.match(/blog-entry-(\d+)\.html$/)?.[1]||q.get('thread');
  let queue=[],timer;
  function flush(){
   clearTimeout(timer);
   const rows=queue;queue=[];
   if(!rows.length||muted())return;
   fetch('https://nekojiro-board-find.conf-uyy.workers.dev/activity',{method:'POST',body:JSON.stringify(rows),credentials:'omit',keepalive:true,referrerPolicy:'no-referrer'}).catch(skip);
  }
  function count(k,a='',b=''){
   if(document.hidden||muted())return;
   queue.push([k,a,b]);
   if(queue.length===1)timer=setTimeout(flush,1500);
   if(queue.length>=16)flush();
  }
  if(!id&&!q.has('neko_topic')){
   if(!document.hidden)count('home');
   else document.addEventListener('visibilitychange',()=>count('home'),{once:true});
  }
  // FC2 redirects after submission. Only credit a newly visible reply, never a click.
  const fcForm=document.getElementById('neko-post-form');
  if(id&&fcForm&&location.hostname==='jig0u.fc2.net'){
   const pending='neko-pending-'+id;
   const total=()=>document.querySelectorAll('#neko-comment-list .neko-comment,#neko-original-posts .neko-live-res').length;
   fcForm.addEventListener('submit',()=>sessionStorage.setItem(pending,JSON.stringify([Date.now(),total()])));
   const saved=sessionStorage.getItem(pending);
   if(saved){
    sessionStorage.removeItem(pending);
    const [at,n]=JSON.parse(saved);
    if(Date.now()-at<300000&&total()>n)count('posted',id);
   }
  }
  window.addEventListener('pagehide',flush);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
  function watch(node,kind,a,b=''){
   let seen=false,clicked=false;
   const show=()=>{if(!seen&&!document.hidden){seen=true;count(kind,a,b);observer.disconnect();document.removeEventListener('visibilitychange',resume)}};
   const observer=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting&&x.intersectionRatio>=.5))show()},{threshold:.5});
   const resume=()=>{if(!document.hidden&&!seen){observer.disconnect();observer.observe(node)}};
   observer.observe(node);
   document.addEventListener('visibilitychange',resume);
   const click=e=>{if(clicked||!e.isTrusted||e.button>1)return;show();clicked=true;count(kind==='headline'?'newsClick':kind+'Click',a,b);flush()};
   node.addEventListener('click',click);node.addEventListener('auxclick',click);
  }
  function dwell(node,a,news){
   let opened=false,elapsed=0,start=0,timeout;
   const finish=()=>{if(!document.hidden){count(news?'newsEngaged':'engaged',a);stop()}};
   function stop(){clearTimeout(timeout);io.disconnect();document.removeEventListener('visibilitychange',change)}
   function pause(){clearTimeout(timeout);if(start)elapsed+=performance.now()-start;start=0}
   function change(){pause();io.disconnect();if(!document.hidden)io.observe(node)}
   const io=new IntersectionObserver(entries=>{
    pause();
    if(!document.hidden&&entries.at(-1).isIntersecting){
     if(!opened){opened=true;count(news?'newsOpen':'open',a)}
     start=performance.now();timeout=setTimeout(finish,Math.max(0,15000-elapsed));
    }
   });
   document.addEventListener('visibilitychange',change);io.observe(node);
  }
  const body=document.getElementById('neko-original-posts');
  if(id&&body){
   const init=()=>{if(!body.textContent.trim())return;mo.disconnect();dwell(body,id,false)};
   const mo=new MutationObserver(init);mo.observe(body,{childList:true,subtree:true});init();
  }
  return (k,a,node,b)=>{try{
   if(k==='headline'||k==='actor'||k==='related'||k==='archive')watch(node,k,a,b);
   else if(k==='topic')dwell(node,a,true);
   else if(k==='source'||k==='result'||k==='newsClick')node.addEventListener('click',e=>{if(e.isTrusted){count(k,a);flush()}});
   else {count(k,a);if(k==='reply'||k==='posted')flush()}
  }catch{}};
 }catch{return skip}
})();
(function () {
  'use strict';
  const medium = /\.fc2\.(?:net|com)$/.test(location.hostname) ? 'fc2-board' : 'github-board';
  const base = 'https://algy-design99.github.io/nekojiro/research/';
  const guides = [
    {topic:'配信・録画', title:'HDMIダミープラグの仕組みと使い道', id:'15928596', match:/HDMI|ダミープラグ|遠隔操作|映像配信|OBS|画面録画/i},
    {topic:'中古PC・GPU', title:'古い高性能GPUは中古で買いか', id:'15896435', match:/GPU|グラフィックボード|グラボ|中古(?:PC|パソコン)/i},
    {topic:'カードリーダー', title:'古いPaSoRiが今も使われる理由', id:'15928356', match:/PaSoRi|ICカードリーダー|マイナンバーカード|RC-S380/i},
    {topic:'通販・価格比較', title:'検索順位と最安値はどう違うのか', id:'15879585', match:/最安値|価格比較|通販|ネットショッピング|買い物/i},
    {topic:'買い物の安全', title:'通販の偽ショップを見分けるには', id:'15881328', match:/偽ショップ|偽通販|通販詐欺|偽サイト|フィッシング/i},
    {topic:'食と道具', title:'大豆から豆腐を作ると何が起きるのか', id:'managed-1795609330614', match:/豆腐|豆乳|にがり/},
    {topic:'お茶', title:'なぜ人は苦くて渋いお茶を飲むようになったのか', id:'15930697', match:/緑茶|日本茶|煎茶|お茶|茶葉/}
  ];
  function render(mount, entries, heading) {
    if (!entries.length) return;
    const title = document.createElement('h2');
    title.textContent = heading;
    mount.setAttribute('aria-label', heading);
    const disclosure = document.createElement('p');
    disclosure.textContent = 'リンク先の記事には広告・アフィリエイトリンクが含まれます。';
    const links = document.createElement('ul');
    for (const guide of entries) {
      const item = document.createElement('li');
      const anchor = document.createElement('a');
      anchor.href = base + 'archives/' + guide.id + '.html?ref=' + medium + '&via=' + (mount.id.endsWith('-home') ? 'board-home' : 'board-thread');
      const topic = document.createElement('span');
      topic.textContent = guide.topic;
      const name = document.createElement('strong');
      name.textContent = guide.title;
      anchor.append(topic, name);
      item.append(anchor);
      links.append(item);
    }
    mount.replaceChildren(title, disclosure, links);
    mount.hidden = false;
  }
  function comparisonLink(via) {
    const compare = document.createElement('a');
    compare.href = base + 'buying-guide.html?ref=' + medium + '&via=' + via;
    compare.textContent = '猫じろう調査室の比較ガイドを見る →';
    return compare;
  }
  const home = document.getElementById('board-guides-home');
  if (home && !['thread','board','q','archive'].some(key => new URLSearchParams(location.search).has(key))) {
    const compare = comparisonLink('board-home');
    render(home, guides.filter(guide => ['15928596','15896435','15879585'].includes(guide.id)), '猫じろう調査室のおすすめ記事');
    compare.style.marginTop = '8px';
    home.append(compare);
  }
  const thread = document.getElementById('board-guides-thread');
  const body = document.getElementById('neko-original-posts');
  if (!thread || !body) return;
  async function showThreads(hasGuide) {
    const fc=location.hostname==='jig0u.fc2.net';
    const id=fc?location.pathname.match(/blog-entry-(\d+)\.html$/)?.[1]:new URLSearchParams(location.search).get('thread');
    if(!id||!/^\d+$/.test(id))return;
    const off=new URLSearchParams(location.search).get('neko_measure')==='off';
    const req='https://nekojiro-board-find.conf-uyy.workers.dev/related?id='+id+(off?'&neko_measure=off':'');
    const res=await fetch(req,{referrerPolicy:'no-referrer',credentials:'omit',signal:AbortSignal.timeout(6000)});
    if(!res.ok)return;
    const {people,topics}=await res.json();
    if(!people.length&&!topics.length)return;
    const el=(tag,text)=>{const x=document.createElement(tag);if(text)x.textContent=text;return x};
    const box=el('section');
    box.id='neko-related';box.setAttribute('aria-label','関連スレッド');
    const style=el('style',`
      #neko-related{box-sizing:border-box;width:100%;margin:16px 0;padding:12px 14px;background:#f6f6ef;border:1px solid #bbb;color:#222;font:14px/1.6 Meiryo,sans-serif;text-align:left;overflow-wrap:anywhere}
      #neko-related strong{display:block;color:#73331d;font-size:15px;margin:0 0 4px}
      #neko-related strong:not(:first-child){margin-top:12px}
      #neko-related a{display:block;border-top:1px dotted #ccc;padding:7px 0;text-decoration:underline;color:#003898}
      #neko-related small{display:inline-block;color:#52524d;margin-right:10px;font-size:13px}
      #neko-related summary{cursor:pointer;padding:6px 0;color:#333}
      #neko-related details[open]{max-height:340px;overflow:auto}
    `);
    function entry(t,label,where=box){
      const url=new URL(t.news?(fc?'/':'/nekojiro/board/')+'?neko_topic='+t.id:fc?'/blog-entry-'+t.id+'.html':'/nekojiro/board/?thread='+t.id,location.origin);
      if(off)url.searchParams.set('neko_measure','off');
      if(t.no)url.hash=(fc&&!t.news?'neko-res-':'res')+t.no;
      const a=el('a');a.href=url.href;
      a.append(el('small',label),document.createTextNode(t.title));where.append(a);
      nekoBoardActivity(t.no?'actor':'related',id,a,String(t.id));
    }
    const shown=new Set();
    if(topics.length){
      box.append(el('strong','■ この話題のスレッド'));
      for(const t of topics){entry(t,t.topic);shown.add(t.id)}
    }
    for(const p of people){
      const entries=p.targets.filter(t=>!shown.has(t.id));
      if(!entries.length)continue;
      box.append(el('strong','■ '+p.name+' が登場するほかのスレッド'));
      const link=(t,parent)=>entry(t,'初登場 >>'+t.no,parent);
      for(const t of entries.slice(0,2)){link(t,box);shown.add(t.id)}
      if(entries.length>2){
        const more=el('details');more.append(el('summary','さらに'+(entries.length-2)+'本を見る'));
        more.addEventListener('toggle',()=>{
          if(more.open&&more.children.length===1)for(const t of entries.slice(2))link(t,more);
        });
        box.append(more);
      }
    }
    document.head.append(style);thread.before(box);
    if(!hasGuide)thread.hidden=true;
  }
  function renderRelated() {
    if (!body.textContent.trim()) return false;
    const title = document.querySelector('.neko-entry-title')?.textContent || '';
    const text = body.textContent.slice(0, 2800);
    const entries = guides.map(guide => ({guide, score:guide.match.test(title) ? 2 : guide.match.test(text) ? 1 : 0}))
      .filter(entry => entry.score).sort((a,b) => b.score-a.score).slice(0,2).map(entry => entry.guide);
    render(thread, entries, 'この話題の関連記事');
    showThreads(entries.length>0).catch(()=>{});
    if (!entries.length) {
      const note = document.createElement('p');
      note.textContent = '比較ガイドのリンク先には広告・アフィリエイトリンクが含まれる場合があります。';
      thread.replaceChildren(comparisonLink('board-thread'), note);
      thread.setAttribute('aria-label', '猫じろう調査室の比較ガイド');
      thread.hidden = false;
    }
    return true;
  }
  if (!renderRelated()) {
    const observer = new MutationObserver(() => { if (renderRelated()) observer.disconnect(); });
    observer.observe(body, {childList:true});
  }
}());

// Shared by the GitHub Pages and FC2 templates.
(() => {
 const header=document.getElementById('bbs-header');
 if(!header||document.getElementById('neko-find'))return;
 const fc=location.hostname==='jig0u.fc2.net';
 const query=new URLSearchParams(location.search);
 const off=query.get('neko_measure')==='off';
 const node=(type,txt)=>{const e=document.createElement(type);if(txt)e.textContent=txt;return e};
 const style=node('style',`
 #neko-find{max-width:840px;margin:8px auto;padding:0 10px;font:14px/1.6 Meiryo,sans-serif;color:#222;text-align:left;box-sizing:border-box}
 #neko-find form{display:flex;gap:5px;margin:0}
 #neko-find input{min-width:0;flex:1;font-size:16px;background:#fff;color:#222;border:1px solid #888;padding:6px}
 #neko-find button{white-space:nowrap;cursor:pointer;border:1px solid #999;background:#eee;color:#222;font-size:14px;padding:4px 10px}
 #neko-find section{background:#f7f7f4;border:1px solid #bbb;margin:4px 0;padding:8px;overflow-wrap:anywhere}
 #neko-find a{display:block;padding:8px 0;border-top:1px dotted #aaa;color:#00339a;text-decoration:underline}
 #neko-find small{display:block;color:#444;font-size:13px;text-decoration:none}
 #neko-find section button{float:right}
 `);
 document.head.append(style);
 const box=node('div'),form=node('form'),input=node('input'),submit=node('button','検索'),panel=node('section');
 box.id='neko-find';form.setAttribute('role','search');input.type='search';input.maxLength=100;input.required=true;
 input.placeholder='スレタイ・レス・覚えている話から探す';input.setAttribute('aria-label',input.placeholder);
 panel.hidden=true;panel.setAttribute('aria-live','polite');form.append(input,submit);box.append(form,panel);header.after(box);
 let current;
 async function run(q,category=0){
  q=q.trim();if(!q)return;
  current?.abort();const ctl=current=new AbortController();
  const timer=setTimeout(()=>ctl.abort(),11000);
  input.value=q;panel.hidden=false;
  const close=node('button','閉じる'),status=node('div','スレッドを検索中…');
  close.onclick=()=>{ctl.abort();panel.hidden=true;input.focus()};
  panel.replaceChildren(close,status);
  try{
   const r=await fetch('https://nekojiro-board-find.conf-uyy.workers.dev/ask'+(off?'?neko_measure=off':''),{method:'POST',body:JSON.stringify({q,category}),signal:ctl.signal,referrerPolicy:'no-referrer',credentials:'omit'});
   if(!r.ok)throw Error();
   const {mode,items}=await r.json();if(current!==ctl)return;
   nekoBoardActivity(items.length?'found':'empty');
   status.textContent=(mode==='semantic'?'意味が近いスレッド':mode==='limited'?'AI検索を休止中。全文一致':'スレッド検索')+' ／ '+items.length+'件'+(items.length===16?'（上位のみ）':'');
   if(!items.length)status.append('　別の言葉でもお試しください。');
   for(const t of items){
    const link=node('a',t.title);
    const url=new URL(fc?'/blog-entry-'+t.id+'.html':'/nekojiro/board/?thread='+t.id,location.origin);
    if(off)url.searchParams.set('neko_measure','off');
    if(t.kind!=='意味が近い')url.hash=(fc?'neko-res-':'res')+t.no;
    link.href=url.href;
    link.append(node('small',(t.news?'ニューススレ　':'')+t.kind+' ／ '+t.no+' '+t.name+'　'+t.excerpt));panel.append(link);
    nekoBoardActivity(t.news?'newsClick':'result',String(t.id),link);
   }
  }catch{
   if(current!==ctl)return;
   status.textContent='全文検索に接続できません。';
   if(!panel.hidden)nekoBoardActivity('failed');
   const link=node('a','通常の検索で探す');
   const u=new URL('./',location.href);u.searchParams.set('q',q);
   if(category)u.searchParams.set('board',category);if(off)u.searchParams.set('neko_measure','off');
   link.href=u.href;panel.append(link);
  }finally{clearTimeout(timer)}
 }
 form.onsubmit=e=>{e.preventDefault();run(input.value)};
 const old=document.getElementById('board-search');
 if(old){
  document.getElementById('board-query').placeholder='この一覧の本文・レスも検索';
  old.addEventListener('submit',e=>{
   const text=document.getElementById('board-query').value.trim();
   if(!text||text.length>100)return;
   e.preventDefault();e.stopImmediatePropagation();run(text,Number(query.get('board'))||0);box.scrollIntoView();
  },true);
 }
})();

// Shared news threads. Keep the stock board usable when the API is down.
(async()=>{
 const search=document.getElementById('neko-find');
 if(!search||document.getElementById('neko-topics')||!['/','/nekojiro/board/','/nekojiro/board/index.html'].includes(location.pathname))return;
 const q=new URLSearchParams(location.search),id=q.get('neko_topic');
 if(['thread','board','archive','q'].some(k=>q.has(k))||(id&&!/^\d{13}$/.test(id)))return;
 const off=q.get('neko_measure')==='off'?'?neko_measure=off':'';
 const base='https://nekojiro-board-posts.conf-uyy.workers.dev/api/topics';
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e};
 const local=next=>location.pathname+(next?'?neko_topic='+next+(off?'&neko_measure=off':''):off);
 const link=(text,url)=>{const a=el('a',text);a.href=url;return a};
 const box=el('section');box.id='neko-topics';box.hidden=!id;
 const date=n=>new Date(n).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 document.head.append(el('style',`
 #neko-topics{box-sizing:border-box;max-width:820px;margin:10px auto;padding:10px 12px;border:1px solid #b9b9ae;background:#fafaf6;color:#222;text-align:left;font:14px/1.65 Meiryo,sans-serif;overflow-wrap:anywhere}
 #neko-topics.news-index{max-width:none;padding:0;background:#fff;border:1px solid #b7c6d1;margin:12px 0}
 #neko-topics .news-label{display:flex;align-items:center;justify-content:space-between;padding:7px 12px;background:#24485d;color:white}
 #neko-topics .news-label small{color:#fff}
 #neko-topics .news-item{padding:11px 14px;border-bottom:1px solid #dce3e8}
 #neko-topics .news-item>a:first-child{display:flex;align-items:center;justify-content:space-between;gap:12px;text-decoration:none;font-weight:bold;font-size:15px;line-height:1.55;color:#103968}
 #neko-topics .news-item>a:first-child:hover{text-decoration:underline}
 #neko-topics .news-item b{flex:none;padding:5px 9px;background:#edf3f8;color:#164976;font-size:13px}
 #neko-topics .news-item small{display:block;margin-top:4px;color:#54616c}
 #neko-topics details summary{padding:8px 14px}
 #neko-topics #neko-news-thread .news-reader .meta:after{content:'読者';font:12px Meiryo,sans-serif;color:#315a76;background:#e1edf5;padding:1px 5px;margin-left:6px;white-space:nowrap}
 #neko-info-links.news-short>a:nth-child(n+5){display:none!important}
 #neko-info .news-expand{display:block;width:100%;border:0;border-top:1px solid #cbd7df;padding:7px;color:#204668;background:#f4f8fb;cursor:pointer}
 @media(max-width:580px){#neko-topics .news-item{padding:11px;position:relative}#neko-topics .news-item>a:first-child{display:block;font-size:15px}#neko-topics .news-item b{position:absolute;bottom:10px;right:10px;font-size:12px;padding:6px 9px}#neko-topics .news-item small{margin:7px 100px 0 0}#neko-topics .news-item small a:first-child{display:block;font-size:12px;font-weight:normal;text-decoration:underline;color:#41596d}}
 #neko-topics a{color:#00339a;text-decoration:underline}
 #neko-topics h2{font:bold 17px/1.55 Meiryo,sans-serif;color:#842215;margin:8px 0;padding:0;background:none}
 #neko-topics article,#neko-topics form{border-top:1px dotted #aaa;margin-top:8px;padding:8px 0;white-space:pre-wrap}
 #neko-topics small{font-size:12px;color:#555}
 #neko-topics form>*{display:block;margin:6px 0;max-width:100%;box-sizing:border-box;font:inherit}
 #neko-topics textarea{width:100%;height:6em}
 #neko-topics summary,#neko-topics button{cursor:pointer;padding:5px 0}
 #neko-topics button{padding:5px 14px}
 `));
 search.after(box);
 if(!id&&!['page','cat','tag','mode','search'].some(k=>q.has(k))){
  const fc=location.hostname==='jig0u.fc2.net';
  let info=document.getElementById('neko-info');
  if(!info&&fc){
   const template=el('template');
   template.innerHTML=`<section class="neko-info" id="neko-info" aria-label="猫じろう情報局">
 <div class="neko-info-top"><div class="neko-info-brand"><span class="neko-info-led" aria-hidden="true"></span> 猫じろう情報局 <small>NEWS / LIVE INFORMATION</small></div><span class="neko-info-clock" id="neko-info-clock">--:--</span></div>
 <div class="neko-info-tabs" role="group" aria-label="表示する情報">
  <button type="button" class="is-active" data-neko-view="news" aria-pressed="true">速報・ニュース</button>
  <button type="button" data-neko-view="quake" aria-pressed="false">地震情報</button>
  <button type="button" data-neko-view="weather" aria-pressed="false">天気予報</button>
  <button type="button" data-neko-view="threads" aria-pressed="false">新着スレッド</button>
 </div>
 <div class="neko-info-screen" aria-live="polite"><span class="neko-info-tag" id="neko-info-tag">NEWS</span><div class="neko-info-ticker"><div class="neko-info-moving" id="neko-info-moving"></div></div></div>
 <div class="neko-info-bottom"><span id="neko-info-status"></span><a id="neko-info-source" href="https://news.yahoo.co.jp/" target="_blank" rel="noopener noreferrer">情報提供元を見る ↗</a></div>
 <div class="neko-info-links" id="neko-info-links" aria-label="情報一覧"></div>
</section>`;
   info=template.content.firstElementChild;search.after(info);
   const script=el('script');script.src='https://algy-design99.github.io/nekojiro/board/news.js?v=20261218';document.head.append(script);
  }
  if(info)info.after(box);
  fetch('https://nekojiro-board-find.conf-uyy.workers.dev/rediscover'+off,{
   credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)
  }).then(r=>r.ok?r.json():[]).then(items=>{
   if(!items.length||document.getElementById('neko-archive-picks'))return;
   const picks=el('section');picks.id='neko-archive-picks';
   picks.setAttribute('aria-label','過去スレッドから今日の2本');
   picks.append(el('strong','過去スレから今日の2本'));
   for(const item of items.slice(0,2)){
    if(!/^\d+$/.test(item.id)||!item.title)return;
    const u=new URL(fc?'/blog-entry-'+item.id+'.html':'/nekojiro/board/?thread='+item.id,location.origin);
    if(off)u.searchParams.set('neko_measure','off');
    const a=link(item.title,u.href);picks.append(a);
    nekoBoardActivity('archive',String(item.id),a);
   }
   if(picks.childElementCount!==3)return;
   document.head.append(el('style',`
   #neko-archive-picks{box-sizing:border-box;max-width:820px;margin:10px auto;padding:8px 12px;display:grid;grid-template-columns:auto 1fr 1fr;align-items:center;gap:12px;background:#f6f6ef;color:#73331d;border-left:3px solid #933b26;text-align:left;font:14px/1.55 Meiryo,sans-serif}
   #neko-archive-picks a{min-width:0;overflow-wrap:anywhere;color:#00339a;text-decoration:underline;border-left:1px dotted #aaa;padding:3px 0 3px 12px}
   @media(max-width:700px){#neko-archive-picks{display:block}#neko-archive-picks a{display:block;border:0;border-top:1px dotted #ccc;margin-top:4px;padding:5px 0}}
   `));
   box.after(picks);
  }).catch(()=>{});
 }
 const api=async(path='',data)=>{
  const r=await fetch(base+path+off,{signal:AbortSignal.timeout(12000),...(data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{})});
  const json=await r.json();
  if(!r.ok)throw Error(json.error||'取得できませんでした。');
  return json;
 };
 // Keep numerical separators and English punctuation intact.
 const japanese=s=>s.replace(/(?<=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}々」』】）])[，,][ 　]?|[，,][ 　]?(?=[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}「『【])/gu,'、');
 const title=t=>japanese(t.threadTitle||t.headline||t.subject);
 try{
  if(!id){
   const list=await api();if(!list.length)return;
   box.classList.add('news-index');
   const label=el('div');label.className='news-label';
   label.append(el('strong','ニュースのスレッド'),el('small','新着順'));box.append(label);
   const links=document.getElementById('neko-info-links');
   if(links){
    const toggle=el('button');toggle.type='button';toggle.className='news-expand';links.after(toggle);
    const sync=()=>{
     toggle.hidden=links.children.length<=4;
     toggle.style.display=toggle.hidden?'none':'block';
     const short=links.classList.contains('news-short');
     toggle.textContent=short?'残りの見出しを表示（'+(links.children.length-4)+'件）':'見出しを4件に戻す';
     toggle.setAttribute('aria-expanded',String(!short));
    };
    links.classList.add('news-short');toggle.setAttribute('aria-controls',links.id);
    toggle.onclick=()=>{links.classList.toggle('news-short');sync()};
    new MutationObserver(sync).observe(links,{childList:true});sync();
   }
   const more=el('details');more.append(el('summary','過去の話題を開く'));
   list.forEach((t,i)=>{
    const row=el('div');row.className='news-item';
    const open=link('',local(t.id));open.append(el('span',title(t)),el('b','スレを読む ›'));
    const meta=el('small',(t.count||1)+'レス　'+date(t.created)+'　');
    const source=link('元記事 ↗ '+t.source,t.url);source.target='_blank';source.rel='noopener noreferrer';
    meta.append(source);row.append(open,meta);(i<3?box:more).append(row);
    nekoBoardActivity('headline',t.id,row.firstChild);
   });
   if(list.length>3)box.append(more);box.hidden=false;if(location.hash==='#neko-topics')box.scrollIntoView();return;
  }
  document.head.append(el('style',`
  #neko-topics.news-page{max-width:none;margin:0;padding:0;border:0;background:transparent;font:16px/1.45 "MS PGothic","ＭＳ Ｐゴシック",sans-serif}
  #neko-topics.news-page ~ :not(script):not(style):not(footer):not(#bbs-footer):not(#neko-a8){display:none!important}
  #neko-topics.news-page nav{display:flex;gap:4px 12px;align-items:center;flex-wrap:wrap;margin:0 0 12px;line-height:1.7;padding:0 4px 7px}
  #neko-topics #neko-news-thread{white-space:normal;background:transparent;border:0;padding:0;margin:0;text-align:left}
  #neko-topics #neko-news-thread h1.neko-entry-title{color:#d00000;background:none;font:bold 21px/1.4 "MS PGothic","ＭＳ Ｐゴシック",sans-serif;margin:12px 0 16px;padding:0 4px;border:none}
  #neko-topics #neko-news-thread :is(.thread-body,.res,.meta,.body,.meta span,.body a){font-size:16px!important;line-height:1.45!important;font-family:"MS PGothic","ＭＳ Ｐゴシック",sans-serif!important}
  #neko-news-thread .res{display:block;padding:0;border:none;margin:0 0 14px;scroll-margin-top:12px}
  #neko-news-thread .res:target{background:#fff6cc}
  #neko-news-thread .meta{color:#111;margin:0;padding:0}
  #neko-news-thread .meta span{color:green;font-weight:bold}
  #neko-news-thread .body{white-space:pre-wrap;margin:0;padding:0;overflow-wrap:anywhere}
  @media(max-width:700px){#neko-topics #neko-news-thread h1.neko-entry-title{font-size:18px}}
  `));
  box.classList.add('news-page');
  box.append(el('span','話題を読み込み中…'));
  const t=await api('/'+id);
  const source=link(t.url,t.url);
  source.target='_blank';source.rel='noopener noreferrer';
  document.title=title(t)+' - 猫じろう掲示板';
  const replies=t.residents||[],nav=el('nav'),thread=el('article'),list=el('div');
  nav.className='thread-toolbar';
  nav.append(link('← スレ一覧',local()+'#neko-topics'),link('読者のレスへ','#news-readers'),link('書き込む','#news-write'));
  nav.append(el('small',replies.length?'2〜'+(replies.length+1)+'番はAI創作（日時含む）':''));
  thread.className='thread';thread.id='neko-news-thread';
  const heading=el('h1',title(t));heading.className='neko-entry-title';
  list.className='thread-body board-thread-content neko-res-list';
  thread.append(heading,list);
  box.replaceChildren(nav,thread);
  const stamp=ms=>{
   const d=new Date(ms+9*3600000),iso=d.toISOString();
   return iso.slice(0,10).replaceAll('-','/')+'('+'日月火水木金土'[d.getUTCDay()]+') '+iso.slice(11,19);
  };
  let time=Number(t.created);
  const post=(n,who,text,reader)=>{
   if(n>1&&!reader)time+=1000*(11+(n*37)%83);
   const row=el('div'),meta=el('div'),name=el('span',reader?reader.name:n===1?'電脳記者 ★':'名無しさん'),body=el('div');
   row.className='res board-editorial-reply';row.id='res'+n;
   name.className='neko-editorial-name';meta.className='meta neko-editorial-meta';
   if(reader){row.className='res news-reader';row.setAttribute('aria-label','読者のレス '+n)}
   meta.append(n+': ',name,' '+stamp(reader?Date.parse(reader.createdAt):time)+' ID:'+who);
   body.className='body';
   const message=reader?text:japanese(text);
   const leading=n>1&&message.match(/^((?:>>\d+[ \t　]*)+)(?:\r?\n)?/);
   if(leading){
    for(const ref of leading[1].match(/>>\d+/g)){
     if(body.childNodes.length)body.append(' ');
     body.append(link(ref,'#res'+ref.slice(2)));
    }
    if(leading[0].length<message.length)body.append(el('br'));
   }
   for(const part of message.slice(leading?leading[0].length:0).split(/(>>\d+)/g))body.append(/^>>\d+$/.test(part)?link(part,'#res'+part.slice(2)):part);
   if(n===1)body.append(el('br'),source);
   row.append(meta,body);list.append(row);
  };
  post(1,'???',t.headline||title(t));
  replies.forEach(([who,text],i)=>post(i+2,who,text));
  document.dispatchEvent(new Event('neko-news-rendered'));
  const form=el('form'),name=el('input'),body=el('textarea'),send=el('button','書き込む'),status=el('span');
  const path='/'+id+'/comments',baseNumber=replies.length+1;
  const add=(c,i)=>{
   const n=baseNumber+(c.readerIndex||i+1);
   if(!list.querySelector('#res'+n))post(n,c.readerId||c.id.slice(0,8),c.body,c);
   return n;
  };
  const refresh=async()=>{
   const data=await api(path);
   list.querySelectorAll('.news-reader').forEach(row=>row.remove());
   data.comments.forEach(add);
  };
  try{await refresh()}catch{status.textContent='読者のレスを取得できませんでした。'}
  if(/^#res\d+$/.test(location.hash))list.querySelector(location.hash)?.scrollIntoView();
  nekoBoardActivity('topic',id,box);nekoBoardActivity('source',id,source);
  const write=el('h2','■ レスを書き込む');write.id='news-write';
  const readers=nav.querySelector('[href="#news-readers"]');
  const locateReaders=()=>{
   const first=list.querySelector('.news-reader');
   readers.href=first?'#'+first.id:'#news-write';
   readers.textContent=first?'読者のレスへ（'+list.querySelectorAll('.news-reader').length+'件）':'';
   readers.hidden=!first;
  };
  locateReaders();box.append(write);
  name.placeholder='名前（省略可）';name.setAttribute('aria-label','名前');name.maxLength=40;
  body.placeholder='この話題にひとこと';body.setAttribute('aria-label','返信');body.required=true;body.maxLength=3000;
  status.setAttribute('role','status');
  form.append(el('small','返信はGitHub版・FC2版の両方に公開されます。'),name,body,send,status);box.append(form);
  form.onsubmit=async e=>{
   e.preventDefault();if(send.disabled||!body.value.trim())return;
   send.disabled=body.readOnly=true;status.textContent='送信中…';
   try{
    const result=await api(path,{name:name.value,body:body.value});
    const c=result.comment;
    body.value='';
    try{await refresh()}catch{}
    const n=add(c,list.querySelectorAll('.news-reader').length);
    locateReaders();status.textContent=n+'番に書き込みました。';
    list.querySelector('#res'+n)?.scrollIntoView({block:'center'});
    nekoBoardActivity('reply',id);
   }catch(err){status.textContent=/[ぁ-ん]/.test(err.message)?err.message:'送信を確認できません。再送前に別画面で投稿をご確認ください。'}
   finally{send.disabled=body.readOnly=false}
  };
 }catch{
  if(id){box.replaceChildren(el('p','この話題を読み込めませんでした。'),link('掲示板に戻る',local()))}
 }
})();
