'use strict';
import {normalizeYoutube,youtubeEmbed,youtubeFrameAttributes} from './youtube.mjs';
(()=>{
const $=id=>document.getElementById(id),ORIGIN='https://algy-design99.github.io/nekojiro/';let api=location.origin+'/console',token='console-session',current=null,articles=[],boards=[],busy=false,dirty=false;const blobURLs=[];
let researchEnabled=false, draftTimer, changeVersion=0, pagesCheck, renewAfter=Date.now()+5*60*1000;
const reauthDialog=$('reauth-dialog'),reauthForm=$('reauth-form');
function renewOnEdit(){
 const now=Date.now();
 if(document.hidden||now<renewAfter||reauthDialog.open)return;
 renewAfter=now+5*60*1000;
 void fetch(api+'/session',{method:'POST'}).catch(()=>{});
}
function reauthenticate(){
 return new Promise(resolve=>{
  const password=$('reauth-password'),status=$('reauth-status'),submit=$('reauth-submit'),cancel=$('reauth-cancel');
  status.textContent='';
  reauthForm.reset();
  reauthDialog.addEventListener('close',()=>{
   const ok=reauthDialog.returnValue==='authenticated';
   reauthForm.reset();
   resolve(ok);
  },{once:true});
  cancel.onclick=()=>reauthDialog.close();
  reauthForm.onsubmit=async event=>{
   event.preventDefault();
   if(submit.disabled)return;
   submit.disabled=cancel.disabled=true;
   try{
    const body=new URLSearchParams({password:password.value});
    password.value='';
    const result=await fetch(api+'/relogin',{method:'POST',body});
    if(result.status===204){
     renewAfter=Date.now()+5*60*1000;
     reauthDialog.close('authenticated');
     return;
    }
    status.textContent=result.status===429?'少し待ってから、もう一度ログインしてください。':'ログインできませんでした。パスワードを確認してください。';
    password.focus();
   }catch{
    status.textContent='管理画面につながりませんでした。もう一度お試しください。';
   }finally{
    submit.disabled=cancel.disabled=false;
   }
  };
  reauthDialog.oncancel=event=>{if(submit.disabled)event.preventDefault();};
  reauthDialog.returnValue='';
  reauthDialog.showModal();
  password.focus();
 });
}
const labels={draft:'下書き',published:'公開中',publishing:'反映待ち',local:'この端末の下書き',unpublished:'非公開'};
const themes={research:['企業特集','企業の歴史・ブランド','社会・制度','暮らし','技術の仕組み','AI・IT・セキュリティ','自作PC','投資・お金','メディア・ネット文化','漫画・ゲーム・映像','猫じろうの制作・運営','歴史・人物','神話・民俗','技術の実践研究'],work:['ほどく','整える','試す'],living:['空間','動線','居場所'],food:['一杯','ひと皿','ひと息'],travel:['街歩き','食と店','風景'],craft:['使う','比べる','作る']};
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function message(text,error=false){$('message').textContent=text;$('message').classList.toggle('error',error);}
function localKey(site,id){return 'tsukasa-cms-draft:'+site+':'+id;}
function localDraft(key){
 try{return JSON.parse(localStorage.getItem(key));}catch{return null;}
}
function localDrafts(site){
 const prefix=localKey(site,'');
 return Object.keys(localStorage).filter(key=>key.startsWith(prefix)).flatMap(key=>{
  const draft=localDraft(key);
  return draft&&draft.site===site&&key===localKey(site,draft.id)?[[key,draft]]:[];
 });
}
function isUntitledDraft(draft){
 return draft.status==='local'&&!draft.revision&&['','無題'].includes(String(draft.title||'').trim());
}
const researchSelected=()=>$('site').value==='research';
const researchEditor=createResearchEditor({
 normalizeYoutube,
 onChange:editorChanged,
 upload:async file=>{
  if(!token||!researchEnabled)throw Error('画像ファイルのアップロードには管理者ログインが必要です。画像URLはログイン前でも使えます。');
  return uploadImage(file);
 },
 fetchImage:async src=>{
  if(!token)return null;
  const response=await fetch(api+'/api/admin/image?id='+encodeURIComponent(src.slice(12)),{headers:{Authorization:'Bearer '+token}});
  return response.ok?await response.blob():null;
 },
 report:message,
});
function convertYoutube(){
 const value=$('youtube-input').value.trim();
 const status=$('youtube-status'),output=$('youtube-output');
 const parsed=value.startsWith('<')?new DOMParser().parseFromString(value,'text/html'):null;
 const frames=parsed?.querySelectorAll('iframe');
 const src=youtubeEmbed(parsed?(frames.length===1?frames[0].getAttribute('src')||'':''):value);
 const frame=src?document.createElement('iframe'):null;
 if(frame)for(const [name,setting] of Object.entries(youtubeFrameAttributes(src)))frame.setAttribute(name,setting);
 output.value=frame?.outerHTML||'';
 output.hidden=!frame;
 $('youtube-copy').disabled=$('youtube-insert').disabled=!frame;
 status.textContent=frame?'埋め込みHTMLを作成しました。':value?'個別のYouTube動画のURLか埋め込みコードを入力してください。':'';
 return !!frame;
}
$('youtube-input').addEventListener('input',convertYoutube);
$('youtube-convert').onclick=convertYoutube;
$('youtube-copy').onclick=async()=>{
 const output=$('youtube-output');
 try{await navigator.clipboard.writeText(output.value);$('youtube-status').textContent='埋め込みHTMLをコピーしました。';}
 catch{output.focus();output.select();$('youtube-status').textContent='Ctrl+Cで埋め込みHTMLをコピーしてください。';}
};
$('youtube-insert').onclick=()=>{
 if(!convertYoutube())return;
 researchEditor.insertVideo($('youtube-output').value);
 $('youtube-status').textContent='本文に動画を挿入しました。';
};
function bodyHTML(){if(researchSelected())return researchEditor.body();return rawBodyHTML();}
function rawBodyHTML(){const value=$('body').value;return $('format').value==='html'?value:value.split(/\n\s*\n/).map(p=>'<p>'+esc(p).replaceAll('\n','<br>')+'</p>').join('\n');}
function documentValue(){const site=$('site').value;return {site,id:current?.id||String(Date.now()),title:$('title').value.trim(),category:site==='board'?Number($('category').value):$('category').value,category_name:$('category').selectedOptions[0]?.textContent||'',body:bodyHTML(),baseRevision:current?.revision||0,...(site==='board'?{tags:$('board-tags').value.split(/[,，、]/).map(tag=>tag.trim()).filter(Boolean)}:{})};}
function documentRaw(){return researchSelected()?bodyHTML():$('body').value;}
function localSave(){
 if(!current||!dirty)return;
 try{
  const key=localKey(current.site,current.id), stored=localDraft(key);
  if(stored?.discarded)return;
  const payload=documentValue();
  if(!stored&&!current.revision&&!payload.title){
   const body=new DOMParser().parseFromString(payload.body,'text/html').body;
   if(!body.textContent.trim()&&!body.querySelector('img,iframe,table,hr'))return;
  }
  const data={...payload,rawBody:researchSelected()?payload.body:$('body').value,format:researchSelected()?'html':$('format').value,updatedAt:new Date().toISOString(),revision:current.revision||0,status:'local',baseStatus:current.baseStatus||current.status,wasPublished:current.wasPublished};
  localStorage.setItem(key,JSON.stringify(data));
  if(researchSelected())researchEditor.status('この端末に保存済み');
 }catch{
  if(researchSelected())researchEditor.status('端末への保存に失敗');
  message('この端末の保存容量が不足しています。「下書きをファイル保存」を使ってください。',true);
 }
}
function draftTarget(doc){
 const status=doc.status==='local'?doc.baseStatus:doc.status;
 if(status==='draft'&&doc.revision)return 'server';
 if(dirty||doc.status==='local')return 'device';
 return '';
}
function updateButtons(){
 const connected=token&&(!researchSelected()||researchEnabled);
 const publicArticle=current&&(current.wasPublished||[current.status,current.baseStatus].some(status=>['published','publishing'].includes(status)));
 const target=current?draftTarget(current):'';
 const deviceInput=current&&(current.revision||localStorage.getItem(localKey(current.site,current.id))||$('title').value.trim()||
  (researchSelected()?$('research-body').textContent.trim()||$('research-body').querySelector('img,iframe[src]'):$('body').value.trim())||
  (researchSelected()&&!$('body').hidden&&$('body').value.trim()&&!/^<p>\s*<\/p>$/.test($('body').value.trim())));
 $('publish').textContent=publicArticle?'更新する':'公開する';
 $('delete').disabled=busy||!target||(target==='server'?!connected:!deviceInput);
 $('delete-article').hidden=!publicArticle;
 $('delete-article').disabled=busy||!connected;
 $('unpublish').disabled=busy||!connected||!publicArticle;
 for(const id of ['save','publish','image'])$(id).disabled=!connected||busy;
 $('login-button').disabled=!api||busy;
}
$('copy-public-link').onclick=()=>action(async()=>{
 await navigator.clipboard.writeText(publicURL());message('記事URLをコピーしました。');
});
$('check-public-link').onclick=()=>showPublicLink(['published','publishing'].includes(current?.status));
function showPublicLink(visible){
 pagesCheck?.abort();
 const doc=current;
 const url=visible?publicURL():null;
 const show=()=>{
  $('public-link').hidden=false;
  $('public-link').href=url;
  $('copy-public-link').hidden=doc.site!=='research';
 };
 $('public-link').hidden=true;
 $('copy-public-link').hidden=true;
 $('check-public-link').hidden=true;
 $('pages-workflow-link').hidden=true;
 if(!url)return;
 if(doc.site==='board'){show();return;}
 pagesCheck=new AbortController();
 checkPagesLink(doc,url,show,pagesCheck.signal);
}

async function checkPagesLink(doc,url,show,signal){
 const checkedUrl=new URL(url);
 checkedUrl.searchParams.set('neko_measure','off');
 const indexUrl=new URL('content/'+doc.site+'/index.json',ORIGIN);
 indexUrl.searchParams.set('neko_measure','off');
 const started=Date.now();
 const watching=()=>!signal.aborted&&current===doc&&['published','publishing'].includes(doc.status);
 while(watching()){
  let state='公開ページの反映を確認中';
  try{
   const options={cache:'no-store',signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])};
   const [page,index]=await Promise.all([fetch(checkedUrl,{...options,method:'HEAD'}),fetch(indexUrl,options)]);
   const entries=index.ok?await index.json():[];
   const published=entries.find(entry=>String(entry.id)===doc.id&&entry.status==='published');
   if(!watching())return;
   if(page.ok&&published&&published.revision>=doc.revision){
    doc.status='published';
    $('article-state').textContent='公開中';
    $('check-public-link').hidden=true;
    $('pages-workflow-link').hidden=true;
    show();
    const item=articles.find(entry=>entry.site===doc.site&&String(entry.id)===doc.id&&entry.revision===doc.revision);
    if(item?.status==='publishing'){item.status='published';displayList();}
    return;
   }
   if(page.ok&&index.ok)state='公開ページに最新版が未反映';
   else if(page.status!==404||!index.ok)state='公開ページの応答を確認できません';
  }catch{state='公開ページの応答を確認できません';}
  if(!watching())return;
  const elapsed=Date.now()-started;
  $('article-state').textContent=state;
  if(elapsed>=60000)$('pages-workflow-link').hidden=false;
  if(elapsed>=20*60000){
   $('article-state').textContent='公開を確認できません。配備状況を確認してください';
   $('check-public-link').hidden=false;
   return;
  }
  await new Promise(resolve=>setTimeout(resolve,elapsed>=60000?20000:5000));
 }
}
function publicURL(){if(current.site==='research')return new URL('research/archives/managed-'+current.id+'.html',ORIGIN).href;return ORIGIN+current.site+'/'+(current.site==='board'?'?thread='+current.id:current.id+'.html');}
const boardHistoryKey='tsukasa-cms-recent-boards';
const allBoards=()=>[{id:0,name:'未分類'},...boards.filter(b=>b.id!==0)];
const normalizeBoardName=value=>value.normalize('NFKC').trim().toLowerCase();
const threadMarker=/^(\s*<div\b[^>]*\bdata-board-id=["'])(\d+)(["'])/i;
function recentBoardIds(){
 try{const ids=JSON.parse(localStorage.getItem(boardHistoryKey)||'[]');return Array.isArray(ids)?ids.filter(id=>typeof id==='string').slice(0,5):[];}catch{return [];}
}
function rememberBoard(){
 if($('site').value!=='board')return;
 const id=$('category').value;
 try{localStorage.setItem(boardHistoryKey,JSON.stringify([id,...recentBoardIds().filter(value=>value!==id)].slice(0,5)));}catch{}
}
function renderBoardChoices(){
 const query=normalizeBoardName($('board-query').value), items=allBoards();
 const results=query?items.filter(item=>normalizeBoardName(item.name).includes(query)):recentBoardIds().map(id=>items.find(item=>String(item.id)===id)).filter(Boolean);
 $('board-choice-note').textContent=query?(results.length?results.length+'件':'一致する板はありません'):(results.length?'最近使った板':'板名を入力して検索');
 $('board-choices').replaceChildren(...results.map(item=>{
  const button=document.createElement('button');button.type='button';button.textContent=item.name;
  button.onclick=()=>{
   $('category').value=String(item.id);
   if($('format').value==='html')$('body').value=$('body').value.replace(threadMarker,(_,start,id,end)=>start+item.id+end);
   rememberBoard();updateBoardPicker();editorChanged();
  };return button;
 }));
}
function updateBoardPicker(){
 const boardSite=$('site').value==='board';
 for(const id of ['category','category-label'])$(id).hidden=boardSite;
 $('board-picker').hidden=!boardSite;
 $('selected-board').textContent=$('category').selectedOptions[0]?.textContent||'未分類';
 $('board-query').value='';$('board-change').open=false;
 if(boardSite)renderBoardChoices();
}
function categories(value){
 const list=$('site').value==='board'?allBoards():themes[$('site').value].map(name=>({id:name,name}));
 $('category').replaceChildren(...list.map(item=>new Option(item.name,item.id)));
 if(value!==undefined){
  if(!list.some(item=>String(item.id)===String(value)))$('category').add(new Option(current?.category_name||String(value),value));
  $('category').value=String(value);
 }
 updateBoardPicker();
}
$('board-query').addEventListener('input',renderBoardChoices);
$('board-change').addEventListener('toggle',()=>{if($('board-change').open)$('board-query').focus();});
function show(doc){clearTimeout(draftTimer);changeVersion++;dirty=doc.status==='local';current={...doc,id:String(doc.id),revision:doc.revision||0};$('title').value=doc.title||'';$('body').value=doc.rawBody??doc.body??'';$('format').value=doc.format||'html';$('board-tags-field').hidden=doc.site!=='board';$('board-tags').value=Array.isArray(doc.tags)?doc.tags.join(', '):'';researchEditor.load(researchSelected(),rawBodyHTML(),current.id);categories(doc.category);$('editor-heading').textContent=doc.title?'記事の編集':'新しい記事';$('article-state').textContent=labels[doc.status]||'下書き';$('preview-area').hidden=true;showPublicLink(['published','publishing'].includes(doc.status));updateButtons();}
function newArticle(){show({site:$('site').value,id:String(Date.now()),title:'',body:'',format:'plain',category:$('site').value==='board'?12:themes[$('site').value][0],status:'local',revision:0});}
async function request(path,{method='GET',data}={}){
 let response;
 try{
  response=await fetch(api+'/api/admin'+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data?JSON.stringify(data):undefined});
 }catch{
  localSave();
  throw Error('管理サーバーに接続できません。通信を確認し、入力内容は画面を閉じる前に下書きファイルにも保存してください。');
 }
 if(response.status===401){
  localSave();
  const error=Error('ログインが必要です。原稿はこの画面に残っています。');
  error.code='CONSOLE_SESSION_EXPIRED';
  throw error;
 }
 let output;
 try{output=await response.json();}catch{
  if(response.status===413)throw Error('送信内容が大きすぎます。本文に埋め込んだ画像があれば、画像のアップロード機能を使ってください。');
  if(response.status===403)throw Error('管理画面からの操作を確認できませんでした。この管理画面を直接開き直してください。');
  throw Error('管理サーバーから読み取れない応答が返りました（HTTP '+response.status+'）。少し待ってからもう一度お試しください。');
 }
 if(!response.ok){
  if(output?.code==='GITHUB_AUTH_FAILED')localSave();
  throw Error(output?.error||'処理に失敗しました（HTTP '+response.status+'）。');
 }
 return output;
}

function displayList(){const q=$('search').value.normalize('NFKC').toLowerCase();$('article-list').replaceChildren();for(const doc of articles.filter(x=>(x.title||'').normalize('NFKC').toLowerCase().includes(q))){const li=document.createElement('li'),button=document.createElement('button'),small=document.createElement('small');button.type='button';button.textContent=doc.title||'無題';small.textContent=(labels[doc.status]||doc.status)+' · '+(doc.category_name||doc.category||'');button.append(small);button.onclick=()=>openArticle(doc);li.append(button);$('article-list').append(li);}}
async function list(){try{let data;if(token&&($('site').value!=='research'||researchEnabled))data=(await request('/list?site='+encodeURIComponent($('site').value))).articles;else{const r=await fetch(ORIGIN+'content/'+$('site').value+'/index.json',{cache:'no-store'});data=r.ok?await r.json():[];}
 const merged=new Map(data.map(x=>[String(x.id),x]));
 const drafts=localDrafts($('site').value).map(([,draft])=>draft);
 for(const local of drafts){
  if(local.discarded)continue;
  const id=String(local.id), saved=merged.get(id);
  if(local.revision&&token&&local.revision!==saved?.revision)continue;
  if(!saved||(local.updatedAt||'')>(saved.updatedAt||''))merged.set(id,{...local,baseStatus:saved?.status||local.baseStatus,wasPublished:saved?.wasPublished||local.wasPublished});
 }
 const untitled=drafts.filter(isUntitledDraft), discarded=untitled.filter(draft=>draft.discarded).length;
 $('discard-untitled').hidden=untitled.length===discarded;
 $('discard-untitled').textContent='無題の下書きを削除（'+(untitled.length-discarded)+'件）';
 $('restore-untitled').hidden=discarded===0;
 $('restore-untitled').textContent='無題の下書きを復元（'+discarded+'件）';
 articles=[...merged.values()].sort((a,b)=>(b.updatedAt||b.createdAt||'').localeCompare(a.updatedAt||a.createdAt||''));$('list-note').textContent=articles.length+'件 · '+(token?'公開記事と保存済み下書き':'公開記事とこの端末の下書き');displayList();}catch(e){message(e.message,true);}}
async function openArticle(doc){localSave();try{if(doc.status==='local'){show(doc);return;}let data;if(token&&(doc.site!=='research'||researchEnabled))data=await request('/article?site='+doc.site+'&id='+doc.id);else{let r;if(api&&doc.site==='board')r=await fetch(api+'/api/content/article?site=board&id='+encodeURIComponent(doc.id),{cache:'no-store'});if(r?.status===410)throw Error('この記事は非公開です。ログインして開いてください。');if(!r?.ok)r=await fetch(ORIGIN+'content/'+doc.site+'/'+doc.id+'.json',{cache:'no-store'});if(!r.ok)throw Error('記事を開けませんでした。');data=await r.json();}show(data);}catch(e){message(e.message,true);}}
const previewViewport=$('preview-viewport');
new ResizeObserver(([entry])=>{
 const width=entry.contentRect.width;
 if(width>0)previewViewport.style.setProperty('--desktop-scale',Math.min(1,width/1100));
}).observe(previewViewport);
document.querySelectorAll('[data-preview-width]').forEach(button=>button.onclick=()=>{
 const width=button.dataset.previewWidth;
 $('preview-frame').dataset.width=width;
 document.querySelectorAll('[data-preview-width]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
});
async function researchPreview(body){
 const url=new URL('research/archives/15930697.html',ORIGIN);
 const response=await fetch(url);
 if(!response.ok)throw Error('調査室のプレビューを読み込めませんでした。');
 const page=new DOMParser().parseFromString(await response.text(),'text/html');
 page.querySelectorAll('script,iframe,object,embed,form').forEach(el=>el.remove());
 const base=page.createElement('base');base.href=url.href;page.head.prepend(base);
 const csp=page.createElement('meta');csp.httpEquiv='Content-Security-Policy';
 csp.content="default-src 'none'; style-src 'unsafe-inline' "+url.origin+"; img-src "+url.origin+" https: data: blob:; frame-src https://www.youtube-nocookie.com; base-uri "+url.origin;
 page.head.prepend(csp);
 page.title=$('title').value||'無題';
 page.querySelector('.reading-header h1').textContent=page.title;
 const time=page.querySelector('.reading-header time');
 time.dateTime=new Date().toISOString();time.textContent=new Date().toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'});
 page.querySelector('.reading-label').textContent=$('category').value;
 page.querySelector('.reading-body').innerHTML=body;
 page.querySelectorAll('.side a').forEach(link=>link.removeAttribute('href'));
 return '<!doctype html>'+page.documentElement.outerHTML;
}
async function preview(){for(const u of blobURLs)URL.revokeObjectURL(u);blobURLs.length=0;const research=researchSelected(),parsed=new DOMParser().parseFromString(bodyHTML(),'text/html');parsed.querySelectorAll('script,object,embed,form,link,meta,base'+(research?'':',iframe')).forEach(x=>x.remove());if(research)normalizeYoutube(parsed.body);parsed.querySelectorAll('*').forEach(el=>{for(const a of [...el.attributes])if(a.name.startsWith('on')||(['href','src'].includes(a.name)&&/^\s*javascript:/i.test(a.value)))el.removeAttribute(a.name);});
 for(const image of parsed.querySelectorAll('img')){const src=image.getAttribute('src')||'';if(src.startsWith('cms-image://')&&token){try{const r=await fetch(api+'/api/admin/image?id='+encodeURIComponent(src.slice(12)),{headers:{Authorization:'Bearer '+token}});if(!r.ok)throw Error();const u=URL.createObjectURL(await r.blob());blobURLs.push(u);image.src=u;}catch{image.alt='下書き画像を取得できません';image.removeAttribute('src');}}}
 const check=$('research-preview-check');
 check.hidden=!research;
 if(research){
  const issues=researchEditor.issues();
  if(!$('title').value.trim())issues.unshift('タイトルが未入力');
  if(!hasContent({site:'research',title:'preview',body:parsed.body.innerHTML}))issues.unshift('本文が未入力');
  check.textContent=issues.length?'確認項目 · '+issues.join(' / '):'画像の説明と本文内リンクを確認済み';
 }
 const card=$('research-card-preview');
 card.hidden=!research;
 if(research){
  const image=parsed.querySelector('.research-cover img[src]')||parsed.querySelector('img[src]');
  const heading=document.createElement('strong');heading.textContent='記事カードのプレビュー';
  const title=document.createElement('p');title.textContent=$('title').value||'無題';
  card.replaceChildren(heading);
  if(image)card.append(image.cloneNode());
  card.append(title);
 }
 $('preview-widths').hidden=!research;
 $('preview-note').textContent=research?'PCとスマホの表示幅を切り替えられます。':'本文の確認用です。';
 const canPlayVideo=research&&!!parsed.body.querySelector('iframe');
 $('preview-frame').setAttribute('sandbox',canPlayVideo?'allow-scripts allow-same-origin':'');
 $('preview-frame').referrerPolicy='strict-origin-when-cross-origin';
 if(!research)delete $('preview-frame').dataset.width;
 else $('preview-frame').dataset.width=document.querySelector('[data-preview-width][aria-pressed=true]').dataset.previewWidth;
 $('preview-frame').srcdoc=research?await researchPreview(parsed.body.innerHTML):'<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src https: data: blob:; style-src \'unsafe-inline\'"><style>body{font:16px/1.85 system-ui,sans-serif;color:#26343c;margin:24px;overflow-wrap:anywhere}img{max-width:100%;height:auto}h1{font-size:25px}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #ccc;padding:7px}blockquote{border-left:3px solid #adbfc6;padding-left:15px;color:#60717b}.res{margin-bottom:18px}.meta{font-size:13px;color:#466754}</style><h1>'+esc($('title').value)+'</h1>'+parsed.body.innerHTML;$('preview-area').hidden=false;$('preview-area').scrollIntoView({behavior:'smooth',block:'start'});}
function editorChanged(){
 dirty=true;changeVersion++;localSave();
 renewOnEdit();
 if(current&&current.status!=='draft')updateButtons();
 if(!researchSelected()||!researchEnabled||!token)return;
 clearTimeout(draftTimer);
 draftTimer=setTimeout(autoSaveResearch,1800);
}
function autoSaveResearch(){
 if(!dirty||!researchSelected()||!researchEnabled||!token)return;
 if(busy){draftTimer=setTimeout(autoSaveResearch,1000);return;}
 const payload=documentValue();
 if(!hasContent(payload))return;
 action(async()=>{await save();await list();});
}
function hasContent(payload){
 if(!payload.title)return false;
 if(payload.site!=='research')return !!$('body').value.trim();
 const body=new DOMParser().parseFromString(payload.body,'text/html').body;
 body.querySelectorAll('.research-toc,.research-cover,.research-sources').forEach(node=>node.remove());
 return !!(body.textContent.trim()||body.querySelector('img,iframe[src]'));
}
async function save(){
 const payload=documentValue(), version=changeVersion;
 if(localDraft(localKey(payload.site,payload.id))?.discarded)throw Error('削除済みの下書きです。一覧から復元して開き直してください。');
 if(!hasContent(payload))throw Error('タイトルと本文を入力してください。');
 localSave();
 if(researchSelected())researchEditor.status('サーバーに保存中…');
 const writeDraft=()=>request('/draft',{method:'PUT',data:payload});
 let d;
 try{d=await writeDraft();}
 catch(error){
  if(error.code!=='CONSOLE_SESSION_EXPIRED')throw error;
  if(!await reauthenticate())throw Error('原稿はこの画面に残っています。下書き保存からログインできます。');
  d=await writeDraft();
 }
 if(current?.id!==payload.id||current.site!==payload.site)return d;
 current={...current,...d,baseStatus:undefined};
 $('article-state').textContent=labels.draft;
 if(version===changeVersion){
  dirty=false;localStorage.removeItem(localKey(current.site,current.id));
  if(researchSelected())researchEditor.status('サーバーに保存済み');
 }else{
  localSave();
 }
 return d;
}
async function action(fn){if(busy)return;busy=true;updateButtons();try{await fn();}catch(e){if(researchSelected())researchEditor.status('エラー · 保存状況を確認してください');message(e.message,true);}finally{busy=false;updateButtons();}}
$('editor-form').addEventListener('submit',e=>e.preventDefault());$('editor-form').addEventListener('input',event=>{if(event.target!==$('board-query')&&!$('research-editor').contains(event.target))editorChanged();});$('search').addEventListener('input',displayList);$('new').onclick=()=>{localSave();newArticle();message('新しい下書きを作成します。');};$('reload').onclick=list;$('site').onchange=()=>{newArticle();list();};$('preview').onclick=()=>action(preview);$('close-preview').onclick=()=>{$('preview-area').hidden=true;};
$('save').onclick=()=>action(async()=>{await save();rememberBoard();await list();message('下書きを非公開の保存先へ保存しました。');});
$('publish').onclick=()=>action(async()=>{const question=current.wasPublished||['published','publishing'].includes(current.status)?'この記事を更新しますか？':'この記事を公開しますか？';const issues=researchSelected()?researchEditor.issues():[];if(!confirm([question,...issues].join('\n')))return;const saved=await save();if(dirty||current.id!==String(saved.id)||current.site!==saved.site)throw Error('編集内容が変わりました。もう一度公開を押してください。');const r=await request('/publish',{method:'POST',data:{site:current.site,id:current.id,revision:current.revision}});current.status=r.status;$('article-state').textContent=labels[r.status]||r.status;showPublicLink(true);message(r.message);await list();});
$('delete').onclick=()=>removeCurrent(true);
$('delete-article').onclick=()=>removeCurrent(false);
$('discard-untitled').onclick=()=>changeUntitledDrafts(true);
$('restore-untitled').onclick=()=>changeUntitledDrafts(false);
function changeUntitledDrafts(discarded){return action(async()=>{
 const site=$('site').value;
 const drafts=localDrafts(site).filter(([,draft])=>isUntitledDraft(draft)&&!!draft.discarded!==discarded);
 if(!drafts.length)return;
 if(discarded&&!confirm('この投稿先で、この端末に保存した無題の下書き'+drafts.length+'件を削除しますか？ 一覧から復元できます。'))return;
 for(const [key,draft] of drafts)localStorage.setItem(key,JSON.stringify({...draft,discarded}));
 if(discarded&&current?.site===site&&drafts.some(([,draft])=>String(draft.id)===current.id))newArticle();
 await list();message('無題の下書きを'+drafts.length+'件'+(discarded?'削除':'復元')+'しました。');
});}
function removeCurrent(draftOnly){return action(async()=>{
 const {site,id,revision}=current;
 const target=draftOnly?draftTarget(current):'server';
 if(!target)return;
 const question=draftOnly?'この下書きを削除しますか？':'この記事を公開先から外し、管理画面の一覧から削除しますか？';
 if(!confirm(question))return;
 const result=target==='server'?await request('/delete',{method:'POST',data:{site,id,revision,draftOnly}}):null;
 const key=localKey(site,id), saved=localDraft(key);
 if(target==='device'&&saved&&isUntitledDraft(saved))localStorage.setItem(key,JSON.stringify({...saved,discarded:true}));
 else localStorage.removeItem(key);
 if(current?.site===site&&current.id===id){
  newArticle();
  if(result?.status==='published'||(target==='device'&&revision)){
   await openArticle({site,id});
   await list();message(result?.message||'この端末の編集内容を削除しました。');
   return;
  }
  const url=new URL(location.href);
  if(url.searchParams.get('id')===id&&url.searchParams.get('site')===site){
   url.searchParams.delete('id');history.replaceState(history.state,'',url);
  }
 }
 await list();message(draftOnly?'下書きを削除しました。':'記事を削除しました。');
});}
$('unpublish').onclick=()=>action(async()=>{
 if(!confirm('この記事を非公開にしますか？'))return;
 const {site,id,revision}=current;
 const result=await request('/unpublish',{method:'POST',data:{site,id,revision}});
 localStorage.removeItem(localKey(site,id));
 if(current?.site===site&&current.id===id){
  current.status='draft';current.wasPublished=false;
  $('article-state').textContent=labels.draft;showPublicLink(false);
 }
 await list();message(result.message);
});
$('logout').onclick=async()=>{const response=await fetch('/console/logout',{method:'POST'});if(response.ok||response.status===401)location.reload();else message('ログアウトできませんでした。');};
$('export').onclick=()=>{localSave();const data={...documentValue(),rawBody:documentRaw(),format:researchSelected()?'html':$('format').value,status:'draft',revision:current?.revision||0};const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));a.href=url;a.download=($('title').value.trim()||'下書き').replace(/[\\/:*?"<>|]/g,'_')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('下書きファイルを保存しました。');};
$('import').onchange=()=>action(async()=>{const file=$('import').files[0];if(!file)return;if(file.size>600000)throw Error('原稿ファイルは600KB以内にしてください。');const raw=await file.text();if(file.name.endsWith('.json')){const d=JSON.parse(raw);if(!['board',...Object.keys(themes)].includes(d.site)||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(String(d.id)))throw Error('この下書き形式には対応していません。');$('site').value=d.site;show(d);}else{const doc=new DOMParser().parseFromString(raw,'text/html');if(!$('title').value)$('title').value=doc.title||doc.querySelector('h1')?.textContent||'';const boardMarker=doc.body.querySelector(':scope > .neko-thread[data-board-id]');if($('site').value==='board'&&boardMarker){const board=boards.find(item=>String(item.id)===boardMarker.dataset.boardId);if(!board)throw Error('原稿の板IDが見つかりません。');$('category').value=String(board.id);}$('body').value=/\.html?$/i.test(file.name)?doc.body.innerHTML:raw;$('format').value=/\.html?$/i.test(file.name)?'html':'plain';if(researchSelected())researchEditor.load(true,rawBodyHTML(),current.id);}editorChanged();$('import').value='';
 if(file.name.endsWith('.json'))await list();
 message('原稿を読み込みました。プレビューで確認してください。');
});
async function uploadImage(file){if(file.size>2097152)throw Error('画像は2MB以内にしてください。');const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});const r=await request('/image',{method:'POST',data:{type:file.type,base64}});return r.url;}
$('image').onchange=()=>action(async()=>{const file=$('image').files[0];if(!file)return;const src=await uploadImage(file);if($('format').value==='plain'){$('body').value=bodyHTML();$('format').value='html';}$('body').value+='\n<figure><img src="'+esc(src)+'" alt="'+esc(file.name)+'"></figure>';dirty=true;localSave();message('非公開の下書き画像を本文末尾に追加しました。');$('image').value='';});
const editParams=new URLSearchParams(location.search),editSite=editParams.get('site'),editId=editParams.get('id');
if(editParams.has('session_check')){
 editParams.delete('session_check');
 const query=editParams.toString();
 history.replaceState(null,'',location.pathname+(query?'?'+query:'')+location.hash);
}
async function openRequestedArticle(){if(!['board',...Object.keys(themes)].includes(editSite)||!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(editId||''))return;$('site').value=editSite;await openArticle(articles.find(doc=>String(doc.id)===editId)||{site:editSite,id:editId});}
async function init(){
 try {
  const options=await request('/options');
  researchEnabled=options.sites.includes('research');
  boards=options.boards;
 } catch(error) { message(error.message); }
 $('logout').hidden=false;
 $('connection-label').textContent='ログイン済み';
 $('connection-note').textContent='公開・非公開下書きを管理できます。';
 if(['board',...Object.keys(themes)].includes(editSite))$('site').value=editSite;
 newArticle();updateButtons();await list();await openRequestedArticle();
}
init();
})();
