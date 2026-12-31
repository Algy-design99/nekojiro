// 掲示板の外へ出るリンクは新しいタブで開く（2026-12-27本人指示、両版共通）。
// 線引き：板・スレッド・新着一覧など掲示板内の移動は同じタブのまま。
// 別オリジン、またはGitHub版で /nekojiro/board/ の外（調査室・音楽・
// ポートフォリオ等）へ出るリンクだけ target="_blank" にする。
;(()=>{
 const boardPath=location.hostname==='jig0u.fc2.net'?'/':'/nekojiro/board/';
 function isExternal(a){
  if(!a.href||a.hasAttribute('download'))return false;
  let u;try{u=new URL(a.href,location.href)}catch{return false}
  if(!/^https?:$/.test(u.protocol))return false;
  if(u.origin!==location.origin)return true;
  return !u.pathname.startsWith(boardPath);
 }
 function apply(root){
  (root.querySelectorAll?root.querySelectorAll('a[href]'):[]).forEach(a=>{
   if(!isExternal(a))return;
   a.target='_blank';
   const rel=new Set((a.getAttribute('rel')||'').split(/\s+/).filter(Boolean));
   rel.add('noopener');
   if(!rel.has('sponsored'))rel.add('noreferrer');
   a.setAttribute('rel',[...rel].join(' '));
  });
 }
 function start(){
  apply(document);
  // 後から差し込まれるリンク（新着一覧・右枠等）にも当てる。
  let queued=false;
  new MutationObserver(()=>{
   if(queued)return;queued=true;
   requestAnimationFrame(()=>{queued=false;apply(document)});
  }).observe(document.body,{childList:true,subtree:true});
  // 押した瞬間にhrefが書き換わるリンクの保険。
  document.addEventListener('click',e=>{
   const a=e.target&&e.target.closest?e.target.closest('a[href]'):null;
   if(a&&isExternal(a)&&!a.target){a.target='_blank';a.setAttribute('rel','noopener noreferrer')}
  },true);
 }
 if(document.body)start();
 else document.addEventListener('DOMContentLoaded',start,{once:true});
})();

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
 #neko-find{max-width:840px;margin:8px auto;padding:8px 10px;font:14px/1.6 Meiryo,sans-serif;color:#222;text-align:left;box-sizing:border-box;background:linear-gradient(135deg,rgba(255,255,255,.97),rgba(255,255,255,.9));border:1px solid #cbd7e4;border-radius:4px}
 #neko-find .neko-find-label{margin:0 0 6px;font-weight:bold;font-size:15px;color:#17314e}
 #neko-find .neko-find-label small{font-weight:normal;font-size:13px;color:#444}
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
 box.id='neko-find';form.setAttribute('role','search');input.type='search';input.id='board-find-query';input.maxLength=100;input.required=true;
 input.placeholder='スレタイ・レス・覚えている話から探す';input.setAttribute('aria-label',input.placeholder);
 panel.hidden=true;panel.setAttribute('aria-live','polite');form.append(input,submit);
 const findLabel=node('p');findLabel.className='neko-find-label';
 findLabel.append('過去スレを検索 ',node('small','―― 覚えている一言から、該当レスへ'));
 box.append(findLabel,form,panel);header.after(box);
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
    const url=new URL(t.news?(fc?'/':'/nekojiro/board/')+'?neko_topic='+t.id:fc?'/blog-entry-'+t.id+'.html':'/nekojiro/board/?thread='+t.id,location.origin);
    if(off)url.searchParams.set('neko_measure','off');
    if(t.kind!=='意味が近い')url.hash=(fc&&!t.news?'neko-res-':'res')+t.no;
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
  const trap=el('input');trap.name='website';trap.tabIndex=-1;trap.autocomplete='off';trap.setAttribute('aria-hidden','true');trap.style.display='none';
  const tsBox=el('div');tsBox.className='cf-turnstile';tsBox.dataset.sitekey='0x4AAAAAAG6vyVR6HY0qK3AH';tsBox.dataset.action='board-reply';
  form.append(el('small','返信はGitHub版・FC2版の両方に公開されます。'),name,body,trap,tsBox,send,status);box.append(form);
  if(!document.querySelector('script[src*="challenges.cloudflare.com/turnstile"]')){const tsScript=el('script');tsScript.src='https://challenges.cloudflare.com/turnstile/v0/api.js';tsScript.async=true;tsScript.defer=true;document.head.append(tsScript);}
  form.onsubmit=async e=>{
   e.preventDefault();if(send.disabled||!body.value.trim())return;
   if(!form.querySelector('[name="cf-turnstile-response"]')?.value){status.textContent='認証が完了してから送信してください。';return}
   send.disabled=body.readOnly=true;status.textContent='送信中…';
   try{
    const result=await api(path,{name:name.value,body:body.value,website:trap.value,'cf-turnstile-response':form.querySelector('[name="cf-turnstile-response"]')?.value||''});
    const c=result.comment;
    body.value='';
    try{await refresh()}catch{}
    const n=add(c,list.querySelectorAll('.news-reader').length);
    locateReaders();status.textContent=n+'番に書き込みました。';
    list.querySelector('#res'+n)?.scrollIntoView({block:'center'});
    nekoBoardActivity('reply',id);
   }catch(err){status.textContent=/[ぁ-ん]/.test(err.message)?err.message:'送信を確認できません。再送前に別画面で投稿をご確認ください。'}
   finally{send.disabled=body.readOnly=false;window.turnstile?.reset(tsBox)}
  };
 }catch{
  if(id){box.replaceChildren(el('p','この話題を読み込めませんでした。'),link('掲示板に戻る',local()))}
 }
})();

// The same shell is served on both board editions. Keep the original thread and forms mounted.
;(()=>{
 const $=id=>document.getElementById(id),bbs=$('bbs'),find=$('neko-find');
 if(!bbs||!find||$('gazette'))return;
 const fc=location.hostname==='jig0u.fc2.net',base='https://algy-design99.github.io/nekojiro/',home=fc?'/':'/nekojiro/board/';
 const params=new URLSearchParams(location.search),off=params.get('neko_measure')==='off';
 // FC2は ?directory=1 を解釈せず、板一覧DOMの無い一覧画面を返す
 // （2026-12-27実画面・公開ページ取得で確認）。旧リンクで来たら、
 // 板メニューがあるトップのハッシュへ寄せる。
 if(fc&&params.has('directory')){location.replace('/'+(off?'?neko_measure=off':'')+'#restored-directory');return}
 const front=[home,home+'index.html'].includes(location.pathname)&&!['archive','board','thread','neko_topic','page','cat','tag','mode','search','q'].some(k=>params.has(k));
 const make=(tag,cls='',txt='')=>{const e=document.createElement(tag);e.className=cls;e.textContent=txt;return e};
 const link=(title,href)=>{const a=make('a','',title),url=new URL(href,location.href);if(off)url.searchParams.set('neko_measure','off');a.href=url;
  // 外へ出るリンクは生成時点で新タブにする（後付け判定だけに頼らない）。
  if(url.origin!==location.origin||(!fc&&!url.pathname.startsWith('/nekojiro/board/'))){a.target='_blank';a.rel='noopener noreferrer'}
  return a};
 const season=Math.floor(((new Date(Date.now()+32400000).getUTCMonth()+1)%12)/3);
 const editions=[["winter","冬の巻頭｜北海道の除雪","除雪車はどうやって道路の雪を遠くへ飛ばす？","北海道の朝を支えるのは、NICHIJOのロータリ除雪車です。","雪を集める装置と、飛ばす装置の役割を追います。","まだ凍っていない道路に、なぜ塩をまく？","archives/managed-ld-16182816-r2.html","https://livedoor.blogimg.jp/prrle-7xfor0vl/imgs/3/8/3899e039.png","archives/managed-ld-16226556.html"],["spring","春の巻頭｜新学期の教室","チョークにホタテの貝殻を使うのはなぜ？","新学期の黒板に、白い文字が並びます。","日本理化学工業が貝殻をチョークの材料にする工程をたどります。","同じHBなのに、なぜマークシート用の鉛筆がある？","archives/managed-ld-16183189.html","https://livedoor.blogimg.jp/prrle-7xfor0vl/imgs/7/d/7d8891f2.png","archives/managed-ld-16226724.html"],["summer","夏の巻頭｜札幌のカーリング場","真夏の札幌で、どうやってカーリングの氷を保つ？","外は半袖で歩く季節でも、リンクには氷が広がります。","氷の下で働く前川製作所の製氷設備を見てみましょう。","飲み物に浮かぶ透明な氷は、どうやってつくる？","archives/managed-ld-16183117.html","https://livedoor.blogimg.jp/prrle-7xfor0vl/imgs/f/b/fb1c513b.png","archives/managed-ld-16239010.html"],["autumn","秋の巻頭｜読書を支える紙づくり","紙になる前は99％が水？ 繊維が一枚の紙になるまで","読書の秋に、ページをめくる手を少し止めてみませんか。","水を抜きながら繊維をシート状にする、日本フイルコンの製紙用ワイヤーを紹介します。","印刷したばかりの紙は、なぜ温かい？","archives/managed-ld-16184574.html","https://livedoor.blogimg.jp/prrle-7xfor0vl/imgs/7/2/720f9190.png","archives/managed-ld-16236270.html"]];
 const board=id=>fc?'/blog-category-'+id+'.html':home+'?board='+id;
 const archive=home+'?archive=1';
 const style=make('style','',`.paper .nj-bar,.paper #bbs>#neko-info{display:none!important}
#press #lead .feature{display:flex;flex-direction:column;justify-content:center;align-items:stretch;background:#211b17}
#press #lead .feature img{object-fit:contain;position:static;width:100%;height:auto;aspect-ratio:1.65;min-height:0;flex:1}
#press #lead .feature b{font:bold 14px/1.55 Meiryo,sans-serif;background:#39291e;padding:5px 9px;text-shadow:none}
#press #lead .feature small{display:inline;margin-right:6px}
#press #lead #neko-info .neko-info-tabs{grid-row:2;align-self:start}
#press #lead #neko-info #neko-info-links{grid-row:3;margin:0;align-self:stretch}
#press #lead .feature,#press #lead .reads{grid-row:2/4;align-self:start}
#press #lead{grid-template-rows:auto auto 1fr;margin-bottom:8px}
#press #lead #neko-info .neko-info-pause{margin-left:0}
#press #lead #neko-info-links:empty:before{content:"見出しを取得しています…";display:block;padding:10px}
@media(min-width:761px) and (max-width:1170px){#press #lead .reads{grid-row:4}}
@media(max-width:760px){#press #lead .feature{display:grid;grid-template-columns:40% 1fr;min-height:0}#press #lead .feature b{font-size:13px}#press #lead .feature small{display:table}}
body.paper{margin:0!important;padding:0!important;background:#f6f3ed!important;color:#282321;min-width:0!important}
.paper #bbs-header,.paper #neko-a8,.paper>.neko-site-nav,.paper .neko-reference-banner,.paper .neko-a8,.paper .neko-site-switcher{display:none!important}
.paper #bbs{margin:0!important;padding:0!important;width:100%!important;min-width:0!important;max-width:none!important;background:transparent!important;box-sizing:border-box!important;float:none!important;border:0!important}
#gazette,#press{max-width:1680px;margin:auto;text-align:left;color:#28201c;font:15px/1.55 Meiryo,'Yu Gothic',sans-serif}
#gazette *,#press .folio *,#lead *,#editions *{box-sizing:border-box}
#gazette a,.folio a,#lead a,#editions a{color:#123b88;text-decoration:none}
#gazette a:hover,.folio a:hover,#lead a:hover,#editions a:hover{text-decoration:underline}
#gazette .mast{display:flex;align-items:center;justify-content:space-between;background:var(--pic) center/100% 100% no-repeat;height:clamp(112px,9.55vw,158px);padding:0 1.4% 0 15%}
#gazette .logo{display:block;color:#2c1e14;letter-spacing:.015em;font:900 clamp(32px,4.05vw,68px)/1.2 'Yu Mincho','Hiragino Mincho ProN',serif;text-shadow:0 0 9px #fff,1px 1px 2px #fff}
#gazette .logo small{display:block;font:bold clamp(12px,1vw,17px)/2 Meiryo,sans-serif;letter-spacing:.025em}
#gazette .tools{width:24%;min-width:265px;background:#fffaf1ed;padding:8px;border-radius:5px;text-align:right;font-size:13px}
#gazette #neko-find{margin:4px 0 0;padding:0;position:relative;z-index:60}
#gazette #neko-find input{font-size:15px;padding:6px}
#gazette #neko-find button{background:#503522;color:white;border:1px solid #483326;border-radius:3px}
#gazette #neko-find section{position:absolute;right:0;width:min(660px,94vw);max-height:65vh;overflow:auto;background:#fffdfa;box-shadow:0 6px 15px #39240f38}
#gazette nav{display:flex;justify-content:space-evenly;background:linear-gradient(white,#e8e0d5);border-block:1px solid #b0a393;padding:4px 0}
#gazette nav a{flex:1;color:#251c17;font-weight:bold;font-size:clamp(14px,1.14vw,19px);text-align:center;padding:4px;border-right:1px solid #c6baa9;white-space:nowrap}
#gazette nav a:first-child,.folio h2{background:linear-gradient(#734f35,#412919);color:white;border-radius:4px}
#press{display:grid;grid-template-columns:15% minmax(0,1fr) 15%;gap:12px;padding:12px 10px;align-items:start;box-sizing:border-box}
#press .folio,#lead .feature,#editions,#press #neko-info{border:1px solid #bcafa3;border-radius:6px;background:#fffdf9;padding:5px;min-width:0;overflow:hidden;box-shadow:0 1px 3px #39270e10}
.folio h2,.folio h3,#editions h2,#lead h3{margin:0;padding:5px 9px;font:bold 16px/1.45 Meiryo,sans-serif;text-align:left}
.folio h3,#editions h2,#lead h3{background:linear-gradient(white,#ede6dc);border-bottom:1px solid #ccc1b5;color:#35271d}
.folio a{display:block;padding:3px 9px;font-size:clamp(14px,1vw,17px)}
#press .folio.left a{text-decoration:underline}
#press .promos a{display:block;position:relative;overflow:hidden;margin:7px 0 0;border-radius:10px;padding:0;isolation:isolate;background:#201b18;box-shadow:0 2px 6px #39270e26;transition:transform .18s ease,box-shadow .18s ease}
.promos img{display:block;width:100%;height:auto;aspect-ratio:520/340}
#press .promos a:hover,#press .promos a:focus-visible{transform:translateY(-2px);box-shadow:0 6px 14px #39270e38}
.promos a:hover img{filter:brightness(1.06)}
#press .usada-ad{margin:7px 0 0;padding:10px;border:2px solid #a8732c;border-radius:10px;background:#fff8ec;color:#35271d;box-shadow:0 2px 6px #39270e26;text-align:left}
#press .usada-ad h3{margin:0 0 7px;padding:0;background:none;border:0;color:#5b3410;font:bold 15px/1.4 Meiryo,sans-serif}
#press .usada-ad-pr{display:inline-block;margin-left:4px;padding:1px 5px;border:1px solid #a8732c;border-radius:3px;background:#f3e2c7;color:#6b3a0d;font:bold 11px/1.5 Meiryo,sans-serif;vertical-align:2px}
#press .usada-ad-bubble{position:relative;margin:0 0 9px;padding:8px 9px;border:1px solid #cbbfb2;border-radius:8px;background:#fff;color:#2c1e14;font-size:13px;line-height:1.55}
#press .usada-ad-bubble:after{content:"";position:absolute;left:22px;bottom:-7px;width:12px;height:12px;background:#fff;border-right:1px solid #cbbfb2;border-bottom:1px solid #cbbfb2;transform:rotate(45deg)}
#press .usada-ad-book{margin:0 0 9px;color:#35271d;font:bold 13.5px/1.55 Meiryo,sans-serif;overflow-wrap:anywhere}
#press .promos .usada-ad a.usada-ad-btn,#editions .usada-ad a.usada-ad-btn{display:flex;align-items:center;justify-content:center;min-height:44px;margin:0;padding:8px 10px;border-radius:6px;background:#7a3b12;color:#fff;font:bold 13.5px/1.4 Meiryo,sans-serif;text-align:center;text-decoration:none;box-shadow:none}
#press .promos .usada-ad a.usada-ad-btn:hover,#press .promos .usada-ad a.usada-ad-btn:focus-visible,#editions .usada-ad a.usada-ad-btn:hover,#editions .usada-ad a.usada-ad-btn:focus-visible{background:#5f2c0c;color:#fff;text-decoration:underline;transform:none}
#press [data-slot][hidden]{display:none!important}
#press [data-slot=board-top],#press [data-slot=board-thread]{margin:10px 0}
#press [data-slot=board-list]{margin:8px 6px}
#press .promos [data-site-promo]{min-width:0;position:relative;margin-top:7px;transition:transform .18s ease}#press .promos [data-site-promo]:hover{transform:translateY(-2px)}
#press .promos [data-site-promo]::after{content:"PR";position:absolute;top:5px;right:5px;background:#111c;color:white;font:bold 10px Arial;padding:2px 5px;border-radius:3px;pointer-events:none}
@media(max-width:760px){#press [data-slot=board-top]{display:none!important}}
@media(min-width:761px){#editions .usada-ad--list{display:none!important}}
@media(max-width:760px){#press .promos .usada-ad{grid-column:1/-1}body.usada-ad-in-list #press .promos .usada-ad{display:none!important}}
#lead{display:grid;grid-template-columns:36% minmax(0,1fr) 23%;grid-template-rows:auto 1fr;gap:8px;margin-bottom:10px;text-align:left}
#lead .feature{grid-column:1;grid-row:2;position:relative;background:#3a3026;padding:0;min-height:202px;display:flex;align-items:end}
#lead .feature img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#lead .feature b{position:relative;color:#fff;width:100%;font:bold clamp(17px,1.4vw,23px)/1.4 'Yu Mincho',serif;text-shadow:0 1px 4px #000;padding:40px 12px 12px;background:linear-gradient(transparent,#130e0af2)}
#lead .feature small{display:table;background:#914628;font: bold 13px/1.7 Meiryo,sans-serif;padding:0 6px}
#lead .reads{grid-column:3;grid-row:2}
#lead .reads a{display:block;padding:9px 5px;border-bottom:1px dotted #c8beb3;font-size:14px;line-height:1.6}
#press #lead #neko-info{display:contents!important}
#lead #neko-info .neko-info-top,#lead .neko-info-status,#lead .neko-info-bottom,#lead .news-expand{display:none!important}
#lead #neko-info .neko-info-screen{grid-column:1/-1;grid-row:1;margin:0;background:#161819;border-radius:4px;min-width:0;overflow:hidden;color:#ffdc56}
#lead #neko-info .neko-info-tabs{grid-column:2;grid-row:2;align-self:start;display:flex;gap:2px;flex-wrap:wrap;margin:0;padding:0;z-index:1}
#lead #neko-info .neko-info-tabs button{flex:auto;font-size:12px;padding:5px 3px;border:1px solid #c6bbae;border-radius:3px;color:#392819;background:#f3ede4;min-width:0}
#lead #neko-info .neko-info-tabs button.is-active{background:#533928;color:white}
#lead #neko-info #neko-info-links{grid-column:2;grid-row:2;display:block!important;min-width:0;margin:35px 0 0;padding:0 6px;background:#fffdf8;border:1px solid #cbbfb2;border-radius:4px}
#lead #neko-info #neko-info-links a{display:block!important;padding:6px 1px;margin:0;line-height:1.45;font-size:14px;border-bottom:1px dotted #cdc1b6;color:#192d48;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;max-width:100%}
#lead #neko-info #neko-info-links a:nth-child(n+8){display:none!important}
#press #editions{padding:0;text-align:left;color:#29211d;font:15px/1.5 Meiryo,sans-serif}
#editions h2{display:flex;justify-content:space-between;align-items:center;font-size:19px}
#editions h2 a,#editions small{font:13px/1.5 Meiryo,sans-serif}
#editions .line{display:grid;grid-template-columns:3em minmax(0,1fr) 8em 7em;align-items:center;border-top:1px solid #ded6cc;padding:5px 0;text-align:center}
#editions .line>*{min-width:0;overflow-wrap:anywhere}
#editions .line>:nth-child(2){text-align:left;font-weight:bold}
#editions a{text-decoration:underline}
#editions .legend{font-size:13px;background:#f2ece4}
#editions .line:nth-child(even){background-color:#faf7f1}
#editions .line:hover{background:#fff4d9}
#editions .line small{color:#634d39}
#editions .bottom{padding:9px;text-align:center;font-size:14px}
#editions .neko-threads-toggle{display:block;margin:8px auto;padding:8px 22px;border:1px solid #31506a;border-radius:999px;background:#41637f;color:#fff;font:inherit;font-size:14px;font-weight:bold;cursor:pointer}
#editions .neko-threads-toggle:hover,#editions .neko-threads-toggle:focus-visible{background:#31506a}
.paper #press .thread-toolbar,.paper #press #board-reading,.paper #press #neko-topics.news-page,.paper #press #neko-thread{background:#fffdf8!important;color:#211c19;border-color:#cabdb0}
.paper #press #neko-topics.news-page,.paper #press #board-reading,.paper #press #neko-thread{padding:10px!important;box-sizing:border-box;width:100%!important;max-width:none!important}
#press #neko-topics.news-page #neko-news-thread .board-thread-content,#press .board-thread-content{max-width:100%;box-sizing:border-box;overflow-wrap:anywhere}
#press #neko-topics.news-page #news-write{margin-top:20px}
.paper #press #bbs #neko-archive-picks{max-width:none}
.paper #press .thread-body img{max-width:100%;height:auto}
@media(max-width:1170px){#press{grid-template-columns:170px minmax(0,1fr) 170px;gap:8px}#lead{grid-template-columns:40% minmax(0,1fr)}#lead .reads{grid-row:3;grid-column:1/-1;display:flex;align-items:center}#lead .reads h3{font-size:13px;white-space:nowrap}#lead .reads a{font-size:13px;padding:4px}#lead #neko-info #neko-info-links{margin-top:55px}#lead #neko-info #neko-info-links a:nth-child(n+7){display:none!important}}
@media(max-width:990px){#press{grid-template-columns:minmax(0,1fr) 155px}#press .left{grid-column:1/-1;grid-row:2;columns:3}#gazette .mast{background-size:cover;background-position:left center;padding-left:18%}#editions .line{font-size:14px;grid-template-columns:2em minmax(0,1fr) 6em 6em}}
@media(max-width:760px){#press{display:flex;flex-direction:column;padding:6px}#press>*{width:100%}#press .left{order:1;columns:2}#press .promos{order:2;display:grid;grid-template-columns:1fr 1fr;gap:5px}#press .promos h2{grid-column:1/-1}#press .promos a{margin:0}#gazette .mast{height:auto;min-height:0;display:block;padding:0;background-size:auto 82px;background-position:left top}#gazette .logo{display:block;font-size:clamp(23px,6.6vw,33px);height:82px;padding:15px 0 0 28%;background:linear-gradient(90deg,transparent 23%,#fff8e98c 36%,#fffbefe0 80%)}#gazette .logo small{font-size:11px}#gazette .tools{width:100%;padding:5px 8px}#gazette .tools time{display:none}#gazette #neko-find{margin:0}#gazette nav{display:grid;grid-template-columns:repeat(4,1fr);padding:0}#gazette nav a{font-size:13px}#lead{display:flex;flex-direction:column;gap:5px}#lead .feature{min-height:145px;order:2}#lead .reads{display:none}#lead #neko-info .neko-info-tabs{width:100%}#lead #neko-info .neko-info-tabs button{flex:1 1 31%}#lead #neko-info #neko-info-links{margin:0;width:100%}#lead #neko-info #neko-info-links a:nth-child(n+5){display:none!important}#lead #neko-info .neko-info-screen{order:-1;width:100%}#editions .line{grid-template-columns:minmax(0,1fr) auto;padding:6px 9px;text-align:left}#editions .legend,#editions .line>:first-child{display:none}#editions .line>:nth-child(2){grid-column:1/-1}#editions .line>:nth-child(3),#editions small{font-size:12px}#editions h2{font-size:16px}#press .thread-body{margin:0!important;padding:4px!important}}`);document.head.append(style);
 // FC2版にもGitHub版と同じ設定を揃える（2026-12-27）。
 // 壁紙CSSはGitHub版index.htmlだけが読み込んでいたため、FC2では共有JSから読み込む。
 // スレ本文画面（blog-entry）では文字が直接背景に乗るため壁紙を敷かない。
 const fcDirectory=fc?document.querySelector('.board-directory'):null;
 const fcHasDirectory=!!(fcDirectory&&fcDirectory.querySelector('.thread-list > .thread-row'));
 if(fc){
  document.documentElement.dataset.nekoLayout='board';
  if(/blog-entry-\d+\.html$/.test(location.pathname))document.body.classList.add('neko-thread-page');
  if(!document.querySelector('link[data-neko-wallpaper]')){
   const wl=make('link');wl.rel='stylesheet';wl.dataset.nekoWallpaper='1';
   wl.href=base+'wallpaper.css?v=20261227-fc2';document.head.append(wl);
  }
  // 右下の格納ボタンはGitHub版folders.js側にしか無かったため、FC2では共有JSで出す。
  // 新着スレッド一覧の格納（neko:fold-threads）は両版共通の受け側を使う。
  const existingFloat=document.querySelector('.neko-board-fold-float');
  if(existingFloat&&!existingFloat.dataset.nekoFoldBound){
   // 旧文言のまま残っている既存ボタンも、新しい説明と動作に揃える。
   existingFloat.dataset.nekoFoldBound='1';
   existingFloat.setAttribute('aria-label','板と新着スレッド一覧を格納する');
   existingFloat.addEventListener('click',()=>{
    const detail={folded:false};
    document.dispatchEvent(new CustomEvent('neko:fold-threads',{detail}));
    document.dispatchEvent(new CustomEvent('neko:fold-boards'));
    const target=detail.folded?document.getElementById('editions'):document.getElementById('restored-directory');
    if(target)window.scrollTo(0,Math.max(0,target.getBoundingClientRect().top+window.scrollY-8));
   });
  }
  if(!existingFloat){
   const ff=make('button','neko-board-fold-float','格納する（－）');
   ff.dataset.nekoFoldBound='1';
   ff.type='button';ff.setAttribute('aria-label','板と新着スレッド一覧を格納する');
   ff.style.cssText='position:fixed;right:18px;bottom:18px;z-index:99999;padding:11px 20px;border:1px solid #31506a;border-radius:999px;background:#41637f;color:#fff;font:inherit;font-size:14px;font-weight:bold;cursor:pointer;box-shadow:0 4px 14px rgba(23,49,78,.35)';
   ff.onclick=()=>{
    const detail={folded:false};
    document.dispatchEvent(new CustomEvent('neko:fold-threads',{detail}));
    // 板メニューもGitHub版の右下格納ボタンと同じく既定表示へ戻す。
    document.dispatchEvent(new CustomEvent('neko:fold-boards'));
    const target=detail.folded?document.getElementById('editions'):document.getElementById('restored-directory');
    if(target)window.scrollTo(0,Math.max(0,target.getBoundingClientRect().top+window.scrollY-8));
    const label=ff.textContent;ff.textContent='格納しました';
    setTimeout(()=>{ff.textContent=label},1200);
   };
   document.body.append(ff);
  }
  // 板メニュー折りたたみ（スレッド数(0)の板を既定で隠す）もGitHub版と揃える（2026-12-27）。
  // 折りたたみ本体はGitHub版index.htmlだけが読み込むfolders.jsにあるため、
  // FC2では共有JSから読み込む。板一覧のDOM（.board-directory）が無い画面では
  // 何もせず、「すべての板を見る」の行き先も従来のままにする。
  const setupFcDirectory=dir=>{
   if(!dir.id)dir.id='restored-directory';
   // #other-page の中にあると paint() に隠されるため中央（#bbs）へ移す。
   if(dir.closest('#other-page')){dir.hidden=false;bbs.append(dir)}
   if(!document.querySelector('style[data-neko-board-menu]')){
    const ms=make('style');ms.dataset.nekoBoardMenu='1';
    // GitHub版style.cssの板メニューまわりと同じ色・配置。全体CSSはFC2の
    // レイアウトを壊すため読み込まず、板メニュー分だけをここで当てる。
    ms.textContent=`.board-directory{background:#fff;border:1px solid #cbd7e4;margin-bottom:10px}
.board-directory .thread-index-title{background:linear-gradient(#607f9b,#41637f);color:#fff;padding:7px 10px;border-bottom:1px solid #3b5974;font-weight:bold;font-size:14px}
.board-directory .thread-list.neko-folder-list{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;padding:9px}
.board-directory .neko-board-tools{display:flex;gap:7px;flex-wrap:wrap;padding:9px;background:#fff;border-bottom:1px solid #cbd7e4}
.board-directory .neko-board-tools input{flex:1 1 170px;min-width:0;padding:5px 8px;border:1px solid #999;font:inherit;font-size:13px;background:#fff;color:#222}
.board-directory .neko-board-tools button{padding:5px 9px;border:1px solid #aaa;background:#eee;color:#222;font:inherit;font-size:12px;cursor:pointer}
.board-directory .neko-board-tools button[aria-pressed="true"]{background:#41637f;color:#fff;border-color:#31506a}
.board-directory .neko-board-menu-note{margin:0;padding:7px 10px;background:#fff;border-bottom:1px solid #cbd7e4;color:#444;font-size:12px;line-height:1.6}
.board-directory .neko-board-folder{border:1px solid #cbd9e9;background:#f4f8fd;border-radius:3px;min-width:0;align-self:start}
.board-directory .neko-board-folder summary{list-style:none;cursor:pointer;min-height:53px;display:flex;align-items:center;padding:9px 9px 9px 53px;color:#06459d;background:#f4f8fd;position:relative;font-size:14px;font-weight:bold;line-height:1.35}
.board-directory .neko-board-folder summary::before{content:'▣';position:absolute;left:9px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:34px;height:34px;border-radius:7px;background:linear-gradient(#e0e9f5,#b9c9dd);color:#17314e;font-size:22px}
.board-directory .neko-board-folder:nth-child(1) summary::before{content:'⌂'}
.board-directory .neko-board-folder:nth-child(2) summary::before{content:'●'}
.board-directory .neko-board-folder:nth-child(3) summary::before{content:'▤'}
.board-directory .neko-board-folder:nth-child(4) summary::before{content:'▣'}
.board-directory .neko-board-folder:nth-child(5) summary::before{content:'▭'}
.board-directory .neko-board-folder:nth-child(6) summary::before{content:'✦'}
.board-directory .neko-board-folder[open] summary{background:#e9f0f8;border-bottom:1px solid #cbd7e4}
.board-directory .neko-board-folder-body{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));background:#fff}
.board-directory .neko-board-folder-body .thread-row{min-width:0;padding:6px 8px;border-bottom:1px solid #e3e8ed}
.board-directory .neko-board-folder-body .thread-row>a{min-width:0;white-space:normal;overflow-wrap:anywhere}
.board-directory .neko-board-folder [hidden]{display:none!important}
.board-directory .neko-board-fold-bar{display:flex;justify-content:center;padding:12px;background:#fff;border-top:1px solid #cbd7e4}
.board-directory .neko-board-fold-bar[hidden]{display:none!important}
.board-directory .neko-board-fold-bar button{padding:9px 22px;border:1px solid #31506a;border-radius:999px;background:#41637f;color:#fff;font:inherit;font-size:14px;font-weight:bold;cursor:pointer}
@media(max-width:900px){.board-directory .thread-list.neko-folder-list{grid-template-columns:repeat(2,minmax(0,1fr))}.board-directory .neko-board-folder-body{grid-template-columns:1fr}}
@media(max-width:540px){.board-directory .thread-list.neko-folder-list{grid-template-columns:1fr}}`;
    document.head.append(ms);
   }
   if(!document.querySelector('script[data-neko-folders]')){
    const fs=make('script');fs.dataset.nekoFolders='1';
    fs.src=base+'board/folders.js?v=board-fc2-menu3-20261227';
    fs.onload=()=>{
     // 板一覧表示（?directory=1）では、折りたたみ後の板メニュー先頭へ寄せる。
     if(params.has('directory'))requestAnimationFrame(()=>dir.scrollIntoView({block:'start'}));
    };
    document.head.append(fs);
   }
  };
  if(fcHasDirectory)setupFcDirectory(fcDirectory);
  else{
   // 板一覧DOMが後から差し込まれる画面でも拾えるよう、出現を待つ。
   // 一度きりの判定で諦めると、旧表示のままになる（2026-12-27実画面）。
   let done=false;
   const trySetup=()=>{
    if(done)return true;
    const dir=document.querySelector('.board-directory');
    if(dir&&dir.querySelector('.thread-list > .thread-row')){done=true;setupFcDirectory(dir);return true}
    return false;
   };
   const observer=new MutationObserver(()=>{if(trySetup())observer.disconnect()});
   observer.observe(document.body,{childList:true,subtree:true});
   setTimeout(()=>observer.disconnect(),20000);
   // それでも板一覧DOMが無い形なら、板リンク（blog-category-*）から
   // GitHub版と同じ板メニューを組み立てて折りたたみを当てる。
   setTimeout(()=>{
    if(trySetup())return;
    if(!['/','/index.html'].includes(location.pathname))return;
    const anchors=[...document.querySelectorAll('#bbs a[href*="blog-category-"]')]
     .filter(a=>!a.closest('#board-menu,.folio,.promos')&&a.textContent.trim());
    const seen=new Set(),rows=[];
    anchors.forEach(a=>{
     const href=a.getAttribute('href');if(seen.has(href))return;seen.add(href);
     const near=(a.parentElement?a.parentElement.textContent:'')+' '+(a.nextSibling?a.nextSibling.textContent||'':'');
     const m=/\((\d+)\)/.exec(near);
     const row=make('div','thread-row');
     const linkEl=make('a','',a.textContent.trim());linkEl.href=a.href;
     row.append(make('span','thread-mark','■'),linkEl,make('span','thread-date',m?'('+m[1]+')':'(0)'));
     rows.push(row);
    });
    if(rows.length<50)return;
    const dir=make('section','thread-index board-directory');dir.id='restored-directory';
    const list=make('div','thread-list');rows.forEach(r=>list.append(r));
    dir.append(make('div','thread-index-title','▤ 掲示板メニュー'),list);
    let host=anchors[0];
    while(host.parentElement&&host.parentElement.id!=='bbs'&&host.parentElement!==document.body)host=host.parentElement;
    host.before(dir);
    if(host.querySelectorAll('a').length<=anchors.length+20)host.hidden=true;
    done=true;observer.disconnect();setupFcDirectory(dir);
   },8000);
  }
 }
 const mast=make('div','mast'),top=make('div'),nav=make('nav'),tools=make('div','tools');
 top.id='gazette';mast.style.setProperty('--pic','url("'+base+'board/season-'+season+'.webp")');
 const logo=link('猫じろう掲示板',home);logo.className='logo';
 logo.append(make('small','','ニュースと雑談、あの頃の掲示板の空気を。'));
 const clock=make('time');
 function date(){clock.textContent='札幌　'+new Date().toLocaleString('ja-JP',{timeZone:'Asia/Tokyo',month:'long',day:'numeric',weekday:'short',hour:'2-digit',minute:'2-digit'})}
 date();setInterval(date,30000);
 find.querySelector('input').placeholder='スレタイ・レスから探す';
 tools.append(clock,find);mast.append(logo,tools);
 // 板一覧は両版とも中央の板メニューへ。FC2は ?directory=1 が使えないため
 // トップのハッシュ、GitHub版は従来の ?directory=1 表示へ寄せる。
 const directoryUrl=fc?home+'#restored-directory':home+'?directory=1#restored-directory';
 for(const [title,url] of [['トップ',home],['ニュース',home+'#neko-info-moving'],['新着スレ',home+'#editions'],['板一覧',directoryUrl],['過去ログ',archive],['調査室',base+'research/'],['サイト一覧',base+'sites/'],['制作実績',base+'portfolio/']])nav.append(link(title,url));
 top.append(mast,nav);
 const press=make('div'),left=make('aside','folio left'),right=make('aside','folio promos');
 press.id='press';left.id='board-menu';
 left.append(make('h2','','掲示板一覧'));
 for(const [group,ids] of [['ニュース・社会',[18,5,2,6]],['趣味・文化',[7,14,159,142,169,4]],['技術・学問',[3,1,27,83]],['生活・その他',[12,15,171,36]]]){
  left.append(make('h3','',group));
  for(const id of ids)left.append(link({"1":"科学・技術","2":"経済","3":"IT・ネット","4":"スポーツ","5":"政治","6":"社会","7":"ゲーム","12":"雑談","14":"オカルト","15":"生活","18":"ニュース速報","27":"日本史板","36":"オカルト板","83":"大学生活板","142":"漫画板","159":"音楽一般板","169":"テレビドラマ板","171":"ラジオ番組板"}[id],board(id)));
 }
 // 「すべての板を見る」は両版とも折りたたみ付き板メニューへ。
 left.append(link('すべての板を見る ›',directoryUrl));
 const promoSlot=(name,cls='')=>{
  const node=make('div',cls);node.dataset.slot='board-'+name;node.hidden=true;return node;
 };
 const railTitle=make('h2','','猫じろうのサイト'),rail=promoSlot('side'),topAd=promoSlot('top'),usadaAdList=promoSlot('list','usada-ad--list'),threadAd=promoSlot('thread');
 rail.style.display='contents';rail.hidden=false;
 right.append(railTitle,rail);
 // Preserve site navigation even when the shared settings request fails.
 [['music','TSUKASA MUSIC'],['economy','TSUKASA 経済局'],['kuronuma','黒沼幻司 調査ノート'],['signal','TSUKASA Signal']].forEach(([path,label])=>{
  const a=link('',base+path+'/'),img=make('img');img.alt=label;img.width=520;img.height=340;img.loading='lazy';img.src=base+'board/promo-'+path+'.webp';a.append(img);rail.append(a);
 });
 const threadEnd=$('board-neighbors');if(threadEnd)threadEnd.before(threadAd);
 const carousel=make('script');
 carousel.nekoSlots=[rail,topAd,usadaAdList,threadAd];
 carousel.src=base+'board/promotions.js?v=rotation13';document.head.append(carousel);
 style.textContent+=`
body.paper #gazette,body.paper #press{--brass:linear-gradient(105deg,#c5a059,#f9e6b1 48%,#c5a059);--blue:linear-gradient(#283556,#141b2e);--red:linear-gradient(#953e50,#651c32);--shine:inset 0 1px #ffffff47,0 2px 4px #10182b22}
#gazette .logo{letter-spacing:.05em;color:#17213b}
#gazette nav,#press .folio h2,#press #editions h2{background:var(--blue);color:white;border-block:1px solid #c5a059;box-shadow:var(--shine);letter-spacing:.06em}
#gazette nav a,#press #editions h2 a{color:#fffaf0;border-color:#ffffff30}
#gazette nav a:first-child,#gazette #neko-find button,#press #lead #neko-info .neko-info-tabs button.is-active,#press #editions .neko-threads-toggle{background:var(--red);color:white;border:1px solid #c5a059;box-shadow:var(--shine)}
#gazette nav a:hover,#gazette nav a:focus-visible,#gazette #neko-find button:hover,#press #editions .neko-threads-toggle:hover{background:#415277;color:white}
#press .folio,#press #lead .reads,#press #editions,#press #lead #neko-info{background:rgba(255,255,255,.89);border:1px solid #26355238;box-shadow:0 2px 4px #1720391a,0 8px 22px #17203910;border-radius:8px}
@supports(backdrop-filter:blur(8px)){#press .folio,#press #lead .reads,#press #editions,#press #lead #neko-info{backdrop-filter:blur(8px)}}
#press .folio h3,#press #lead h3{color:#202d49;background:linear-gradient(#fffefa,#f4efe6);border-bottom:1px solid #ceae70}
#press #editions h2{padding:8px 12px;font-family:"Yu Mincho","Hiragino Mincho ProN",serif}
#press .promos [data-site-promo]::after{background:var(--brass);color:#22192a}
@media(min-width:991px){#press .folio{padding:8px}#press .folio h2{padding:7px 10px}#press #editions .line{padding-block:3px}}
@media(max-width:760px){#gazette .logo,#gazette nav{letter-spacing:normal}}
`;
bbs.before(top,press);press.append(left,bbs,right);document.body.classList.add('paper');
 // FC2の板メニュー（.board-directory）は #other-page の中にあり、
 // 新着一覧を描く paint() が #other-page ごと隠すため、中央へ移さないと
 // 折りたたみを当てても見えない（2026-12-27実画面で旧表示のままだった原因）。
 // 移した後は lead／新着一覧が prepend されるので、板メニューはその下に並ぶ。
 if(fc){
  const dir=document.querySelector('.board-directory');
  if(dir&&dir.parentElement!==bbs){dir.hidden=false;bbs.append(dir)}
  if(location.hash==='#restored-directory'&&dir)requestAnimationFrame(()=>dir.scrollIntoView({block:'start'}));
 }
 const old=$('neko-a8');if(old){old.replaceChildren();old.remove()}
 if(!front||params.has('directory'))return;
 const info=$('neko-info'),topics=$('neko-topics');
 if(!info||!topics)return;
 const lead=make('div');lead.id='lead';
 const [key,label,title,,,next,path,pic,second]=editions[season],research=base+'research/';
 const feature=link('',research+path);feature.className='feature';
 const img=make('img');img.src=pic;img.alt='';img.referrerPolicy='no-referrer';
 img.onerror=()=>{img.onerror=null;img.src=base+'board/season-'+season+'.webp'};
 const caption=make('b');caption.append(make('small','',label),title);feature.append(img,caption);
 const reads=make('div','folio reads');
 reads.append(make('h3','','特集・読み物'),link(next,research+second),link('猫じろう調査室で記事を探す ›',research),link('過去ログ倉庫を開く ›',archive));
 lead.append(info,feature,reads);
 // The public headlines feed sometimes arrives late. Fill the gap with actual threads only.
 const links=info.querySelector('#neko-info-links'),moving=info.querySelector('#neko-info-moving');
 function standby(){
  if(!links||links.children.length||!info.querySelector('[data-neko-view="news"].is-active'))return;
  const anchors=Array.from(topics.querySelectorAll('.news-item>a:first-child')).slice(0,5);
  if(!anchors.length)return;
  for(const a of anchors)links.append(link('› '+a.querySelector('span').textContent,a.href));
  if(!moving.textContent.trim())moving.textContent=anchors[0].querySelector('span').textContent;
 }
 setTimeout(standby,2000);
 new MutationObserver(standby).observe(topics,{childList:true});
 const table=make('section');table.id='editions';
 const headline=make('h2','','新着スレッド');headline.append(link('過去ログ ›',archive));
 const line=(items,cls='')=>{const r=make('div','line '+cls);for(const x of items)r.append(typeof x==='string'?make('span','',x):x);return r};
 const rows=make('div');
 table.append(headline,line(['No.','タイトル','板名','掲載日'],'legend'),rows);
 const bottom=make('div','bottom');bottom.append(link('板から探す',directoryUrl),'　｜　',link('スレッド一覧へ',archive));table.append(bottom);
 bbs.prepend(lead,topAd,table);
 const original=fc?$('other-page'):$('board-home');
 // 新着スレッド一覧は既定10件。「続きを表示」で40件まで展開し、
 // 一覧末尾の「格納する」と画面右下の格納ボタンで10件に戻せる。
 // paint() は MutationObserver で再実行されるため、展開状態と
 // 直近のレコードは paint の外に保持する。
 let threadsExpanded=false,lastRecords=null;
 function renderThreads(records){
  lastRecords=records;
  const stack=records.slice(0,10).map(([title,board,date],i)=>line([String(i+1),title,board,make('small','',date)]));
  rows.replaceChildren(...stack);
  if(stack.length)stack[Math.min(2,stack.length-1)].after(usadaAdList);else rows.append(usadaAdList);
  if(records.length>10){
   if(threadsExpanded)records.slice(10).forEach(([t,b,d],i)=>rows.append(line([String(i+11),t,b,make('small','',d)])));
   const toggle=make('button','',threadsExpanded?'格納する（－）':'続きを表示');
   toggle.type='button';toggle.className='neko-threads-toggle';
   toggle.setAttribute('aria-expanded',String(threadsExpanded));
   toggle.onclick=()=>{threadsExpanded=!threadsExpanded;renderThreads(records);
    if(!threadsExpanded)table.scrollIntoView({block:'start'});};
   rows.append(toggle);
  }
 }
 document.addEventListener('neko:fold-threads',event=>{
  if(!threadsExpanded||!lastRecords)return;
  threadsExpanded=false;renderThreads(lastRecords);
  if(event.detail)event.detail.folded=true;
 });
 function paint(){
  const records=[];
  for(const a of topics.querySelectorAll('.news-item>a:first-child')){
   const t=a.querySelector('span');if(!t)continue;
   const u=new URL(a.href),id=u.searchParams.get('neko_topic');
   const target=link(t.textContent,a.href);
   if(id)nekoBoardActivity('headline',id,target);
   records.push([target,'ニュース',new Date(Number(id)).toLocaleDateString('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric'})]);
  }
  const recent=fc?'#other-page .thread-row':'#home-recent-rows .thread-row,#home-more-rows .thread-row';
  const orig=[...document.querySelectorAll(recent)];
  if(!fc)orig.sort((a,b)=>Number(b.closest('#home-recent-rows')!==null)-Number(a.closest('#home-recent-rows')!==null));
  for(const r of orig){
   const a=r.querySelector('a'),meta=r.querySelector('.thread-date'),cat=meta?.querySelector('a');
   if(!a||!meta||!(/blog-entry-|[?&]thread=/.test(a.href)))continue;
   records.push([link(a.textContent,a.href),cat?link(cat.textContent.replace(/[\[\]]/g,''),cat.href):'掲示板',meta.lastChild?.textContent.trim()||'']);
  }
  if(!records.length)return;
  renderThreads(records);
  if(orig.length&&original)original.style.setProperty('display','none','important');
  topics.style.setProperty('display','none','important');
 }
 const watch=new MutationObserver(paint);
 for(const node of [topics,$('home-recent-rows'),$('home-more-rows')])if(node)watch.observe(node,{childList:true,subtree:true});
 paint();
 if(['#editions','#board-menu','#restored-directory'].includes(location.hash))requestAnimationFrame(()=>$(location.hash.slice(1))?.scrollIntoView());
})();
