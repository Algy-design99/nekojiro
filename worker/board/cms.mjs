import {youtubeEmbed,youtubeFrameAttributes} from '../../_admin-ui/youtube.mjs';
const ORIGIN='https://algy-design99.github.io';
const REPO='Algy-design99/nekojiro';
const SITES=['board','work','living','food','travel','craft','research'];
const encoder=new TextEncoder(),decoder=new TextDecoder();
const cors={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE,OPTIONS','Vary':'Origin'};
export const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:cors});
const b64=data=>btoa(String.fromCharCode(...data));
const un64=data=>Uint8Array.from(atob(data),x=>x.charCodeAt(0));
const url64=data=>b64(data).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const fromURL64=s=>un64(s.replaceAll('-','+').replaceAll('_','/').padEnd(Math.ceil(s.length/4)*4,'='));
async function key(secret){return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
export const SESSION_IDLE_MS=2*60*60*1000;
const SESSION_MAX_MS=12*60*60*1000;
// The console and the Durable Object can validate on different server clocks.
const ISSUED_CLOCK_SKEW_MS=30*1000;

export async function session(secret,now=Date.now(),startedAt=now){
 const exp=Math.min(now+SESSION_IDLE_MS,startedAt+SESSION_MAX_MS);
 const payload=url64(encoder.encode(JSON.stringify({exp,startedAt,nonce:crypto.randomUUID(),scope:'content-admin'})));
 return payload+'.'+url64(new Uint8Array(await crypto.subtle.sign('HMAC',await key(secret),encoder.encode(payload))));
}
export async function sessionClaims(request,secret,now=Date.now()){
 try{
  const token=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
  const parts=token.split('.');
  if(parts.length!==2||!await crypto.subtle.verify('HMAC',await key(secret),fromURL64(parts[1]),encoder.encode(parts[0])))return null;
  const {exp,startedAt=exp-SESSION_IDLE_MS,scope}=JSON.parse(decoder.decode(fromURL64(parts[0])));
  if(scope!=='content-admin'||!Number.isFinite(exp)||!Number.isFinite(startedAt)||
     startedAt>now+ISSUED_CLOCK_SKEW_MS||exp<=now||exp>now+SESSION_IDLE_MS+ISSUED_CLOCK_SKEW_MS||exp>startedAt+SESSION_MAX_MS)return null;
  return {exp,startedAt,maxAge:Math.floor((startedAt+SESSION_MAX_MS-now)/1000)};
 }catch{return null;}
}
export async function authorized(request,secret,now=Date.now()){
 return !!await sessionClaims(request,secret,now);
}
async function sameSecret(a,b){const aa=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(a))),bb=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(b)));let mismatch=0;for(let i=0;i<aa.length;i++)mismatch|=aa[i]^bb[i];return mismatch===0;}
export function validKey(site,id){return SITES.includes(site)&&/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(String(id));}
export function publishedResearchCategory(saved, live){
 if(saved.site!=='research'||!['published','publishing'].includes(saved.status)||
    live?.status!=='published'||live.revision!==saved.revision)return {};
 return {category:live.category,category_name:live.category_name||live.category};
}

async function deployedArticleIndex(site){
 try{
  const url=new URL('/nekojiro/content/'+site+'/index.json',ORIGIN);
  url.searchParams.set('neko_measure','off');
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(4000)});
  if(!response.ok)return new Map();
  const articles=await response.json();
  return new Map(articles.map(article=>[String(article.id),article]));
 }catch{return new Map();}
}

function validate(input){
 if(!input||typeof input!=='object'||!SITES.includes(input.site))throw Error('投稿先を選んでください。');
 const id=String(input.id||Date.now());if(!validKey(input.site,id)||(input.site==='board'&&(!/^\d+$/.test(id)||!Number.isSafeInteger(Number(id))||Number(id)<1)))throw Error('記事IDが不正です。');
 const title=String(input.title||'').trim(),body=String(input.body||'');
 if(!title||title.length>180)throw Error('タイトルは1〜180文字で入力してください。');
 if(!body.trim()||encoder.encode(body).length>384000)throw Error('本文は空欄にせず、384KB以内にしてください。');
 const category=input.site==='board'?Number(input.category):String(input.category||'').trim();
 if(input.site==='board'&&(!Number.isSafeInteger(category)||category<0))throw Error('板を選んでください。');
 if(typeof category==='string'&&(!category||category.length>80))throw Error('カテゴリを選んでください。');
 const data={site:input.site,id,title,body,category,category_name:String(input.category_name||category).slice(0,80),baseRevision:Number(input.baseRevision||0)};
 if(input.site==='board'&&input.tags!==undefined){
  if(!Array.isArray(input.tags)||input.tags.some(tag=>typeof tag!=='string'||tag.length>100||/[\u0000-\u001f\u007f]/.test(tag))||input.tags.length>100)throw Error('タグの形式を確認してください。');
  data.tags=[...new Set(input.tags.map(tag=>tag.trim()).filter(Boolean))];
 }
 return data;
}
const ALLOWED=new Set('p br div span section article header footer h1 h2 h3 h4 h5 h6 ul ol li dl dt dd strong em b i u s strike sup sub small mark code pre blockquote a img figure figcaption table thead tbody tfoot tr th td caption hr details summary time'.split(' '));
export function sanitizeElement(el,allowYoutube=false){
 if(el.tagName==='iframe'&&allowYoutube){
  const src=youtubeEmbed(el.getAttribute('src')||'');
  if(!src){el.remove();return;}
  for(const [name] of [...el.attributes])el.removeAttribute(name);
  for(const [name,value] of Object.entries(youtubeFrameAttributes(src)))el.setAttribute(name,value);
  el.setInnerContent('');
  return;
 }
 if(['script','style','iframe','object','embed','form','input','button','textarea','select','svg','math','template','link','meta','base'].includes(el.tagName)){el.remove();return;}
 if(!ALLOWED.has(el.tagName)){el.removeAndKeepContent();return;}
 for(const [name,value]of [...el.attributes]){
  if(!['class','id','style','href','src','alt','title','width','height','colspan','rowspan','scope','open','datetime','start','type','target','rel','loading'].includes(name)){el.removeAttribute(name);continue;}
  if(name==='href'||name==='src'){
   const normalized=value.trim().replace(/[\u0000-\u0020]/g,'');
   const safe=/^(?:https?:\/\/|\.\.?\/|#)/i.test(normalized)||(name==='src'&&/^data:image\/(?:png|jpeg|webp|gif);base64,/i.test(normalized));
   if(!safe)el.removeAttribute(name);
  }
  if(name==='style'&&/(?:url\s*\(|expression\s*\(|@import|behavior\s*:|-moz-binding)/i.test(value))el.removeAttribute(name);
 }
 if(el.tagName==='a')el.setAttribute('rel','noopener noreferrer');
}
async function sanitize(body,site){return new HTMLRewriter().on('*',{element:el=>sanitizeElement(el,site==='research')}).transform(new Response(body)).text();}
async function inputJSON(request,limit=600000){if(Number(request.headers.get('Content-Length'))>limit)throw Error('データが大きすぎます。');const raw=await request.text();if(encoder.encode(raw).length>limit)throw Error('データが大きすぎます。');return JSON.parse(raw);}
export class GitHub {
 constructor(token,fetcher=(...args)=>fetch(...args)){this.token=token;this.fetcher=fetcher;}
 async call(path,method='GET',body){
  const url='https://api.github.com/repos/'+REPO+'/'+path;
  const headers={'Accept':'application/vnd.github+json','User-Agent':'TSUKASA-Content-Admin','Content-Type':'application/json'};
  const r=await this.fetcher(url,{method,headers:{...headers,Authorization:'Bearer '+this.token},body:body?JSON.stringify(body):undefined});
  if(r.status===404)return null;
  if(!r.ok){
   const error=Error('GitHubの処理に失敗しました（'+r.status+'）。');
   error.githubStatus=r.status;
   error.status=r.status;
   throw error;
  }
  return r.status===204?{}:r.json();
 }
 async read(path){
  try{
   const d=await this.call('contents/'+path+'?ref=main');
   if(!d)return null;
   if(d.encoding!=='base64'||!d.content)throw Error('記事データを読み込めませんでした。');
   return JSON.parse(decoder.decode(un64(d.content.replace(/\s/g,''))));
  }catch(error){
   if(error.githubStatus!==401)throw error;
   console.warn('cms_github_auth_failed',{action:'read_public_content'});
   const file=path.split('/').map(encodeURIComponent).join('/');
   const result=await this.fetcher('https://raw.githubusercontent.com/'+REPO+'/main/'+file,{cache:'no-store'});
   if(result.status===404)return null;
   if(!result.ok)throw error;
   return result.json();
  }
 }
 async publish(path,document,assets=[]){
  for(let attempt=0;attempt<3;attempt++){
   const ref=await this.call('git/ref/heads/main');const parent=ref.object.sha;const commit=await this.call('git/commits/'+parent);
   const tree=await this.call('git/trees','POST',{base_tree:commit.tree.sha,tree:[{path,mode:'100644',type:'blob',content:JSON.stringify(document,null,2)},...assets]});
   const next=await this.call('git/commits','POST',{message:(document.status==='published'?'Publish':'Unpublish')+' '+document.site+'/'+document.id,tree:tree.sha,parents:[parent]});
   try{await this.call('git/refs/heads/main','PATCH',{sha:next.sha,force:false});return next.sha;}catch(e){if(![409,422].includes(e.status)||attempt===2)throw e;}
  }
 }
}
export class ContentAdmin {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.github=new GitHub(env.CMS_GITHUB_TOKEN);}
 async body(site,id,meta){const parts=[];for(let i=0;i<(meta.chunks||0);i++)parts.push(await this.ctx.storage.get('draft-body:'+site+':'+id+':'+i)||'');return parts.join('');}

 async live(site,id){const meta=await this.ctx.storage.get('live-meta:'+site+':'+id);if(!meta)return null;const {chunks,...doc}=meta;let body='';for(let i=0;i<(chunks||0);i++)body+=await this.ctx.storage.get('live-body:'+site+':'+id+':'+i)||'';return {...doc,...(meta.status==='published'?{body}:{})};}
 async setLive(doc,assets=[]){
  const body=doc.body||'',parts=[];for(let i=0;i<body.length;i+=12000)parts.push(body.slice(i,i+12000));
  const {body:_,...meta}=doc,job=String(Date.now())+':'+crypto.randomUUID();
  await this.ctx.storage.transaction(async storage=>{
   for(let i=0;i<parts.length;i++){await storage.put('live-body:'+doc.site+':'+doc.id+':'+i,parts[i]);await storage.put('backup-body:'+job+':'+i,parts[i]);}
   await storage.put('live-meta:'+doc.site+':'+doc.id,{...meta,chunks:parts.length});
   await storage.put('backup:'+job,{...meta,chunks:parts.length,assets,job});
   await storage.setAlarm(Date.now()+1000);
  });
 }
 async alarm(){
  const pending=await this.ctx.storage.list({prefix:'backup:',limit:1});
  for(const [key,item]of pending){
   try{let body='';for(let i=0;i<item.chunks;i++)body+=await this.ctx.storage.get('backup-body:'+item.job+':'+i)||'';
    const {chunks,assets,job,...meta}=item;const doc={...meta,...(meta.status==='published'?{body}:{})};
    await this.github.publish('content/'+doc.site+'/'+doc.id+'.json',doc,assets);
    await this.ctx.storage.delete(key);for(let i=0;i<chunks;i++)await this.ctx.storage.delete('backup-body:'+job+':'+i);
   }catch{await this.ctx.storage.setAlarm(Date.now()+60000);return;}
  }
  if((await this.ctx.storage.list({prefix:'backup:',limit:1})).size)await this.ctx.storage.setAlarm(Date.now()+2000);
 }
 async publicContent(url){
  if(url.pathname==='/api/content/list'){
   const site=url.searchParams.get('site')||'board';if(!SITES.includes(site))return json({error:'Invalid site'},400);
   const rows=await this.ctx.storage.list({prefix:'live-meta:'+site+':',limit:1000});
   return json({articles:[...rows.values()].map(({chunks,comments,...meta})=>meta)});
  }
  if(url.pathname==='/api/content/article'){
   const site=url.searchParams.get('site'),id=url.searchParams.get('id');if(!validKey(site,id))return json({error:'Invalid article'},400);
   const doc=await this.live(site,id);if(!doc)return json({error:'No live override'},404);if(doc.status!=='published')return json({error:'この記事は非公開です。'},410);return json(doc);
  }
  if(url.pathname==='/api/content/image'){
   const id=url.searchParams.get('id');if(!/^[0-9a-f-]{36}$/.test(id||'')||!await this.ctx.storage.get('image-public:'+id))return json({error:'Not found'},404);
   const meta=await this.ctx.storage.get('image-meta:'+id);if(!meta)return json({error:'Not found'},404);let data='';for(let i=0;i<meta.chunks;i++)data+=await this.ctx.storage.get('image-body:'+id+':'+i)||'';
   return new Response(un64(data),{headers:{...cors,'Content-Type':meta.type,'X-Content-Type-Options':'nosniff'}});
  }
  return json({error:'Not found'},404);
 }
 async fetch(request){
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const url=new URL(request.url),path=url.pathname.replace('/api/admin','');
  if(url.pathname.startsWith('/api/content/')&&request.method==='GET')return this.publicContent(url);
  if((this.env.CMS_ADMIN_PASSWORD||'').length<16||!this.env.CMS_GITHUB_TOKEN)return json({error:'管理画面の接続設定がまだ完了していません。'},503);
  if(request.headers.get('Origin')!==ORIGIN)return json({error:'管理画面から操作してください。'},403);
  try{
   if(path==='/login'&&request.method==='POST'){
    const ip=request.headers.get('CF-Connecting-IP')||'unknown';const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(ip)));const rateKey='login:'+url64(digest);const state=await this.ctx.storage.get(rateKey)||{count:0,until:0};
    if(state.until>Date.now()&&state.count>=5)return json({error:'ログイン試行が多いため、15分ほど待ってください。'},429);
    const data=await inputJSON(request,2000);if(!await sameSecret(String(data.password||''),this.env.CMS_ADMIN_PASSWORD)){await this.ctx.storage.put(rateKey,{count:state.until>Date.now()?state.count+1:1,until:Date.now()+900000});return json({error:'パスワードが違います。'},401);}
    await this.ctx.storage.delete(rateKey);return json({token:await session(this.env.CMS_ADMIN_PASSWORD),expiresIn:SESSION_IDLE_MS/1000});
   }
   if(!await authorized(request,this.env.CMS_ADMIN_PASSWORD))return json({error:'ログインしてください。'},401);
   if(path==='/options'&&request.method==='GET'){const catalog=await this.github.read('board/catalog.json');return json({sites:SITES,boards:catalog.categories});}
   if(path==='/list'&&request.method==='GET'){
    const site=url.searchParams.get('site')||'board';if(!SITES.includes(site))return json({error:'投稿先が不正です。'},400);
    const published=await this.github.read('content/'+site+'/index.json')||[];
    const drafts=await this.ctx.storage.list({prefix:'draft-meta:'+site+':',limit:1000});
    const pending=site!=='board'&&[...drafts.values()].some(meta=>meta.status==='publishing');
    const deployed=pending?await deployedArticleIndex(site):new Map();
    const merged=new Map(published.map(article=>[String(article.id),article]));
    for(const meta of drafts.values()){
     const live=merged.get(meta.id);
     const deployedArticle=deployed.get(meta.id);
     const reflected=meta.status==='publishing'&&deployedArticle?.status==='published'&&deployedArticle.revision>=meta.revision;
     merged.set(meta.id,{...live,...meta,...publishedResearchCategory(meta,live),status:reflected?'published':meta.status});
    }
    return json({articles:[...merged.values()].filter(x=>x.status!=='trash').map(({chunks,...x})=>x)});
   }
   const site=url.searchParams.get('site'),id=url.searchParams.get('id');
   if(path==='/article'&&request.method==='GET'){
    if(!validKey(site,id))return json({error:'記事が不正です。'},400);const meta=await this.ctx.storage.get('draft-meta:'+site+':'+id);if(meta?.status==='trash')return json({error:'削除済みの記事です。'},404);if(meta){
     const live=site==='research'&&['published','publishing'].includes(meta.status)?
      await this.github.read('content/'+site+'/'+id+'.json'):null;
     return json({...meta,...publishedResearchCategory(meta,live),body:await this.body(site,id,meta)});
    }
    const article=await this.github.read('content/'+site+'/'+id+'.json');return article?json(article):json({error:'記事が見つかりません。'},404);
   }
   if(path==='/image'&&request.method==='GET'){
    const imageId=url.searchParams.get('id');if(!/^[0-9a-f-]{36}$/.test(imageId||''))return json({error:'画像が不正です。'},400);const meta=await this.ctx.storage.get('image-meta:'+imageId);if(!meta)return json({error:'画像がありません。'},404);let encoded='';for(let i=0;i<meta.chunks;i++)encoded+=await this.ctx.storage.get('image-body:'+imageId+':'+i)||'';return new Response(un64(encoded),{headers:{...cors,'Content-Type':meta.type}});
   }
   if(path==='/draft'&&request.method==='PUT'){
    const doc=validate(await inputJSON(request));const prefix='draft-meta:'+doc.site+':'+doc.id;const old=await this.ctx.storage.get(prefix);if(old?.status==='trash')return json({error:'削除済みの下書きは保存できません。'},409);const remote=old?null:await this.github.read('content/'+doc.site+'/'+doc.id+'.json');const existing=old||remote;const expected=existing?.revision||0;if(doc.baseRevision!==expected)return json({error:'別の更新があります。記事を開き直してください。'},409);
    const chunks=[];for(let i=0;i<doc.body.length;i+=12000)chunks.push(doc.body.slice(i,i+12000));const {body,baseRevision,...fields}=doc;const preserved=Object.fromEntries(['comments','legacyDate','order','tags'].filter(k=>k in (existing||{})).map(k=>[k,existing[k]]));const meta={...preserved,...fields,status:'draft',createdAt:existing?existing.createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),revision:expected+1,chunks:chunks.length,wasPublished:old?.wasPublished||remote?.status==='published'||false};
    await this.ctx.storage.transaction(async storage=>{const latest=await storage.get(prefix);if((latest?.revision||remote?.revision||0)!==expected)throw Error('別の更新があります。記事を開き直してください。');for(let i=0;i<chunks.length;i++)await storage.put('draft-body:'+doc.site+':'+doc.id+':'+i,chunks[i]);await storage.put(prefix,meta);});return json(meta);
   }
   if(path==='/publish'&&request.method==='POST'){
    const req=await inputJSON(request,4000);if(!validKey(req.site,req.id))return json({error:'記事が不正です。'},400);const k='draft-meta:'+req.site+':'+req.id,meta=await this.ctx.storage.get(k);if(!meta||meta.status==='trash'||meta.revision!==req.revision)return json({error:'下書きを保存してから公開してください。'},409);
    let body=await this.body(req.site,req.id,meta);const imageIds=[...new Set([...body.matchAll(/cms-image:\/\/([0-9a-f-]{36})/g)].map(m=>m[1]))];if(imageIds.length>8)return json({error:'画像は1記事につき8枚までです。'},400);const assets=[];
    for(const imageId of imageIds){const image=await this.ctx.storage.get('image-meta:'+imageId);if(!image)throw Error('下書き画像が見つかりません。画像を追加し直してください。');let encoded='';for(let i=0;i<image.chunks;i++)encoded+=await this.ctx.storage.get('image-body:'+imageId+':'+i)||'';const blob=await this.github.call('git/blobs','POST',{content:encoded,encoding:'base64'});const imagePath='media/'+imageId+'.'+image.ext;assets.push({path:imagePath,mode:'100644',type:'blob',sha:blob.sha});body=body.replaceAll('cms-image://'+imageId,url.origin+'/api/content/image?id='+imageId);}
    body=await sanitize(body,req.site);const {chunks,wasPublished,...fields}=meta;const doc={...fields,body,status:'published',publishedAt:new Date().toISOString()};for(const imageId of imageIds)await this.ctx.storage.put('image-public:'+imageId,true);if(req.site==='board')await this.setLive(doc,assets);else await this.github.publish('content/'+req.site+'/'+req.id+'.json',doc,assets);
    const latest=await this.ctx.storage.get(k);if(latest?.revision===meta.revision)await this.ctx.storage.put(k,{...meta,status:req.site==='board'?'published':'publishing',wasPublished:true});return json({status:req.site==='board'?'published':'publishing',message:req.site==='board'?'公開しました。GitHubへのバックアップは自動で続行します。':'公開処理を受け付けました。サイトへの反映を待っています。'});
   }
   if((path==='/unpublish'||path==='/delete')&&request.method==='POST'){
    const req=await inputJSON(request,4000);if(!validKey(req.site,req.id))return json({error:'記事が不正です。'},400);const k='draft-meta:'+req.site+':'+req.id;
    if(path==='/delete'&&req.draftOnly===true){
     const snapshot=await this.ctx.storage.get(k);
     if(!snapshot||snapshot.status==='trash')return json({error:'下書きが見つかりません。'},404);
     if(snapshot.status!=='draft'||snapshot.revision!==req.revision)return json({error:'記事の状態が変わりました。一覧を更新して開き直してください。'},409);
     const canonical=await this.live(req.site,req.id)||
      (snapshot.wasPublished?await this.github.read('content/'+req.site+'/'+req.id+'.json'):null);
     if(canonical?.status==='published'&&!snapshot.wasPublished)return json({error:'公開版を確認しました。記事を開き直してください。'},409);
     return this.ctx.storage.transaction(async storage=>{
      const draft=await storage.get(k);
      const live=await storage.get('live-meta:'+req.site+':'+req.id);
      if(draft?.status!=='draft'||draft.revision!==req.revision||
         (live?.status==='published'&&(!canonical||live.revision!==canonical.revision))){
       return json({error:'記事の状態が変わりました。一覧を更新して開き直してください。'},409);
      }
      const revision=draft.revision+1,updatedAt=new Date().toISOString();
      if(canonical?.status==='published'){
       const {body,...published}=canonical;
       const chunks=[];
       for(let i=0;i<body.length;i+=12000)chunks.push(body.slice(i,i+12000));
       for(let i=0;i<chunks.length;i++)await storage.put('draft-body:'+req.site+':'+req.id+':'+i,chunks[i]);
       await storage.put(k,{...published,status:'published',wasPublished:true,revision,updatedAt,chunks:chunks.length});
       return json({status:'published',message:'編集中の下書きを削除しました。公開版を表示しています。'});
      }
      await storage.put(k,{...draft,status:'trash',revision,updatedAt});
      return json({status:'trash',message:'下書きを削除しました。'});
     });
    }
    let meta=await this.ctx.storage.get(k);const remote=await this.live(req.site,req.id)||await this.github.read('content/'+req.site+'/'+req.id+'.json');let commit=null;if((meta?.revision??remote?.revision??0)!==req.revision)return json({error:'別の更新があります。記事を開き直してください。'},409);
    if(remote?.status==='published'){
     if(!meta){const {body,...rest}=remote;const chunks=[];for(let i=0;i<body.length;i+=12000)chunks.push(body.slice(i,i+12000));meta={...rest,chunks:chunks.length,wasPublished:true};for(let i=0;i<chunks.length;i++)await this.ctx.storage.put('draft-body:'+req.site+':'+req.id+':'+i,chunks[i]);}
     const tombstone={site:req.site,id:String(req.id),status:'unpublished',updatedAt:new Date().toISOString(),revision:meta.revision};if(req.site==='board'){await this.setLive(tombstone);commit='queued';}else commit=await this.github.publish('content/'+req.site+'/'+req.id+'.json',tombstone);
    }
    if(!meta)return json({error:'記事が見つかりません。'},404);await this.ctx.storage.put(k,{...meta,status:path==='/delete'?'trash':'draft',updatedAt:new Date().toISOString()});return json({status:path==='/delete'?'trash':'draft',commit,message:commit?'非公開にしました。':'下書きを更新しました。'});
   }
   if(path==='/image'&&request.method==='POST'){
    const data=await inputJSON(request,3000000);const types={'image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/gif':'gif'},ext=types[data.type];if(!ext||typeof data.base64!=='string')return json({error:'PNG・JPEG・WebP・GIF画像を選んでください。'},400);
    const bytes=un64(data.base64);if(!bytes.length||bytes.length>2097152)return json({error:'画像は2MB以内にしてください。'},400);
    const magic=(ext==='png'&&bytes[0]===137&&bytes[1]===80)||(ext==='jpg'&&bytes[0]===255&&bytes[1]===216)||(ext==='gif'&&decoder.decode(bytes.slice(0,3))==='GIF')||(ext==='webp'&&decoder.decode(bytes.slice(0,4))==='RIFF'&&decoder.decode(bytes.slice(8,12))==='WEBP');if(!magic)return json({error:'画像形式を確認できません。'},400);
    const imageId=crypto.randomUUID(),chunks=[];for(let i=0;i<data.base64.length;i+=60000)chunks.push(data.base64.slice(i,i+60000));for(let i=0;i<chunks.length;i++)await this.ctx.storage.put('image-body:'+imageId+':'+i,chunks[i]);await this.ctx.storage.put('image-meta:'+imageId,{type:data.type,ext,chunks:chunks.length,createdAt:new Date().toISOString()});return json({id:imageId,url:'cms-image://'+imageId});
   }
   return json({error:'Not found'},404);
  }catch(error){
   if(error.githubStatus===401){
    console.warn('cms_github_auth_failed',{action:path});
    return json({error:'GitHubとの接続を確認できません。原稿はこの画面に残っています。',code:'GITHUB_AUTH_FAILED'},502);
   }
   return json({error:error.status?'外部サービスへの保存に失敗しました。時間をおいて再試行してください。':error.message||'処理に失敗しました。'},error.status||400);
  }
 }
}
