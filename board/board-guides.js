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
  function renderRelated() {
    if (!body.textContent.trim()) return false;
    const title = document.querySelector('.neko-entry-title')?.textContent || '';
    const text = body.textContent.slice(0, 2800);
    const entries = guides.map(guide => ({guide, score:guide.match.test(title) ? 2 : guide.match.test(text) ? 1 : 0}))
      .filter(entry => entry.score).sort((a,b) => b.score-a.score).slice(0,2).map(entry => entry.guide);
    render(thread, entries, 'この話題の関連記事');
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
   status.textContent=(mode==='semantic'?'意味が近いスレッド':mode==='limited'?'AI検索を休止中。全文一致':'スレッド検索')+' ／ '+items.length+'件'+(items.length===16?'（上位のみ）':'');
   if(!items.length)status.append('　別の言葉でもお試しください。');
   for(const t of items){
    const link=node('a',t.title);
    const url=new URL(fc?'/blog-entry-'+t.id+'.html':'/nekojiro/board/?thread='+t.id,location.origin);
    if(off)url.searchParams.set('neko_measure','off');
    if(t.kind!=='意味が近い')url.hash=(fc?'neko-res-':'res')+t.no;
    link.href=url.href;
    link.append(node('small',t.kind+' ／ '+t.no+' '+t.name+'　'+t.excerpt));panel.append(link);
   }
  }catch{
   if(current!==ctl)return;
   status.textContent='全文検索に接続できません。';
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
