import {ContentAdmin} from './cms.mjs';
import {spamReason,bodyFingerprint} from './spam.mjs';
import {consoleResponse} from './console.mjs';
import {studioNewsResponse, scheduleStudioNews,topicResponse,boardStatusResponse,manualGenerateTopic} from './studio-news.mjs';
export {ContentAdmin};
export {StudioNews} from './studio-news.mjs';
const ORIGIN='https://algy-design99.github.io';
const headers={'Content-Type':'application/json; charset=utf-8','Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type','Cache-Control':'no-store','Vary':'Origin'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
export default {async fetch(request,env){
 const url=new URL(request.url),match=url.pathname.match(/^\/api\/threads\/(\d+)$/);
 if(url.pathname==='/api/topic-index'&&request.method==='GET'){
  const res=await topicResponse(env,'index');
  return new Response(res.body,{status:res.status,headers:{...headers,'Cache-Control':'public, max-age=90'}});
 }
 const topic=url.pathname.match(/^\/api\/topics(?:\/(\d{13})(\/comments)?)?$/);
 if(topic){
  const origin=request.headers.get('Origin');
  if(origin&&![ORIGIN,'https://jig0u.fc2.net'].includes(origin))return reply({},403);
  const cors={...headers,'Access-Control-Allow-Origin':origin||ORIGIN};
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  const post=request.method==='POST';
  if(request.method!=='GET'&&!(post&&topic[2]&&origin))return reply({},405);
  if(post&&(!(request.headers.get('Content-Type')||'').startsWith('application/json')||Number(request.headers.get('Content-Length'))>20000))return reply({},400);
  let res=await topicResponse(env,topic[1]||'',!topic[1]&&url.searchParams.get('neko_measure')==='off'&&url.searchParams.get('check')==='residents');
  if(!topic[1])for(const name of ['X-Resident-Test','X-Topic-Cadence','X-Topic-Budget','X-Topic-Check','X-Topic-Next'])cors[name]=res.headers.get(name)||'';
  if(res.ok&&!topic[1]){
   const list=await res.json();
   if(list.length)try{
    const room=env.BOARD.get(env.BOARD.idFromName('nekojiro-board-v1'));
    const counts=await (await room.fetch('https://board.internal/counts/'+list.map(t=>t.id).join(','))).json();
    for(const t of list)t.count+=counts[t.id]||0;
   }catch{}
   return Response.json(list,{headers:cors});
  }
  if(res.ok&&topic[2]){
   const room=env.BOARD.get(env.BOARD.idFromName('nekojiro-board-v1'));
   res=await room.fetch(request);
  }
  return new Response(res.body,{status:res.status,headers:cors});
 }
 if(url.pathname==='/api/studio-news')return studioNewsResponse(request,env);
 if(url.pathname==='/api/manual-generate-topic'){
  if(request.method!=='POST')return reply({error:'Method not allowed'},405);
  const expected=env.MANUAL_GENERATE_TOKEN||'',given=request.headers.get('X-Manual-Token')||'';
  if(expected.length<32||given.length!==expected.length)return reply({error:'Unauthorized'},401);
  const enc=new TextEncoder();
  const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(given)),crypto.subtle.digest('SHA-256',enc.encode(expected))]);
  const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
  if(diff)return reply({error:'Unauthorized'},401);
  return manualGenerateTopic(env);
 }
 if(url.pathname==='/console'||url.pathname.startsWith('/console/'))return consoleResponse(request,env);
 if(url.pathname.startsWith('/api/admin')||url.pathname.startsWith('/api/content/'))return env.ADMIN.get(env.ADMIN.idFromName('content-admin-v1')).fetch(request);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(url.pathname==='/health'){
  let board=null;try{board=await (await boardStatusResponse(env)).json()}catch{}
  return reply({ok:true,service:'nekojiro-board-posts',cmsReady:(env.CMS_ADMIN_PASSWORD||'').length>=16&&!!env.CMS_GITHUB_TOKEN,board});
 }
 if(url.pathname==='/api/moderate'&&request.method==='POST'){
  const expected=env.CMS_ADMIN_PASSWORD||'',given=request.headers.get('X-Moderation-Password')||'';
  if(expected.length<16||given.length!==expected.length)return reply({error:'Unauthorized'},401);
  const enc=new TextEncoder();const [a,b]=await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(given)),crypto.subtle.digest('SHA-256',enc.encode(expected))]);
  const x=new Uint8Array(a),y=new Uint8Array(b);let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];
  if(diff)return reply({error:'Unauthorized'},401);
  let data;try{data=await request.json();}catch{return reply({error:'Bad request'},400);}
  const thread=String(data.thread||''),cid=String(data.id||'');
  if(!/^(news-\d{13}|\d+)$/.test(thread)||!/^[0-9a-f-]{36}$/.test(cid))return reply({error:'Bad request'},400);
  return env.BOARD.get(env.BOARD.idFromName('nekojiro-board-v1')).fetch(new Request('https://board.internal/moderate/'+thread+'/'+cid,{method:'POST'}));
 }
 if(!match)return reply({error:'Not found'},404);
 const thread=Number(match[1]);if(!Number.isSafeInteger(thread)||thread<1)return reply({error:'スレッドが見つかりません'},404);
 if(!['GET','POST'].includes(request.method))return reply({error:'Method not allowed'},405);
 if(request.method==='POST'){
  if(request.headers.get('Origin')!==ORIGIN)return reply({error:'投稿元を確認できません'},403);
  if(!(request.headers.get('Content-Type')||'').startsWith('application/json'))return reply({error:'JSONが必要です'},415);
  if(Number(request.headers.get('Content-Length'))>20000)return reply({error:'本文が長すぎます'},413);
 }
 const id=env.BOARD.idFromName('nekojiro-board-v1');return env.BOARD.get(id).fetch(request);
}, async scheduled(event,env){await scheduleStudioNews(event,env);}};

async function verifyTurnstile(env,token,ip){
 if(!env?.TURNSTILE_SECRET)return false;
 if(!token||typeof token!=='string'||token.length>2048)return false;
 try{
  const res=await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({secret:env.TURNSTILE_SECRET,response:token,remoteip:ip})});
  const data=await res.json();
  return data.success===true&&['algy-design99.github.io','jig0u.fc2.net'].includes(data.hostname);
 }catch{return false;}
}

export class BoardRoom {
 constructor(ctx,env){this.ctx=ctx;this.env=env;this.ready=ctx.blockConcurrencyWhile(async()=>{let salt=await ctx.storage.get('salt');if(!salt){salt=crypto.randomUUID();await ctx.storage.put('salt',salt);}this.salt=salt;});}
 async fetch(request){
  await this.ready;const path=new URL(request.url).pathname.split('/');
  if(path[1]==='counts'){
   const ids=path[2].split(',').filter(id=>/^\d{13}$/.test(id)).slice(0,30);
   const counts=await this.ctx.storage.get(ids.map(id=>'count:news-'+id));
   return reply(Object.fromEntries(ids.map(id=>[id,counts.get('count:news-'+id)||0])));
  }
  if(path[1]==='moderate'&&request.method==='POST'){
   const thread=path[2],cid=path[3],rows=await this.ctx.storage.list({prefix:'post:'+thread+':'});
   for(const [key,row] of rows){if(row.id===cid){await this.ctx.storage.delete(key);const c=await this.ctx.storage.get('count:'+thread)||0;if(c>0)await this.ctx.storage.put('count:'+thread,c-1);return reply({deleted:true});}}
   return reply({error:'Not found'},404);
  }
  const thread=path[2]==='topics'?'news-'+path[3]:Number(path.pop());
  if(request.method==='GET'){const rows=await this.ctx.storage.list({prefix:'post:'+thread+':',limit:500});const comments=[...rows.values()].map(({ipHash,...row})=>row);if(path[2]==='topics')comments.sort((a,b)=>(a.readerIndex||0)-(b.readerIndex||0));return reply({comments});}
  let data;try{const text=await request.text();if(text.length>12000)return reply({error:'本文が長すぎます'},413);data=JSON.parse(text);}catch{return reply({error:'入力を確認してください'},400);}
  if(!data||typeof data!=='object'||Array.isArray(data))return reply({error:'入力を確認してください'},400);
  if(data.website)return reply({error:'投稿を受け付けられませんでした'},400);
  // Turnstile: required on the GitHub board endpoint. The shared topics
  // endpoint also serves the FC2 board, whose template does not send a
  // token yet, so there a token is verified when present and required
  // only after the FC2 form ships the widget.
  const turnstileToken=data['cf-turnstile-response'];
  const fc2Topic=path[2]==='topics'&&request.headers.get('Origin')==='https://jig0u.fc2.net';
  if(!fc2Topic||turnstileToken){
   const ok=await verifyTurnstile(this.env,turnstileToken,request.headers.get('CF-Connecting-IP')||'');
   if(!ok)return reply({error:'投稿確認に失敗しました。ページを再読み込みして再度お試しください'},403);
  }
  const name=String(data.name||'名無しさん').trim().slice(0,40)||'名無しさん',body=String(data.body||'').trim();
  if(!body||body.length>3000)return reply({error:'本文は1〜3000文字で入力してください'},400);
  const spam=spamReason(name,body);if(spam)return reply({error:spam},400);
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(this.salt+ip));const ipHash=[...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');
  const now=Date.now(),record={id:crypto.randomUUID(),name,body,createdAt:new Date(now).toISOString(),ipHash};
  if(path[2]==='topics'){
   const day=new Date(now+32400000).toISOString().slice(0,10);
   const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ipHash+thread+day));
   record.readerId=btoa(String.fromCharCode(...new Uint8Array(digest,0,6)));
  }
  const fp=bodyFingerprint(body);let dupKey='';
  if(fp.length>=8){const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ipHash+fp));dupKey='dup:'+[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join('');}
  const result=await this.ctx.storage.transaction(async storage=>{
   const last=await storage.get('rate:'+ipHash);if(last&&now-last<90000)return {error:'連続投稿は1分30秒ほど間をあけてください',status:429};
   const day=new Date(now).toISOString().slice(0,10),counterKey='daily:'+day,count=await storage.get(counterKey)||0;
   if(count>=300)return {error:'本日の投稿受付数に達しました。時間をおいてください',status:429};
   const ipDayKey='ipdaily:'+day+':'+ipHash,ipCount=await storage.get(ipDayKey)||0;
   if(ipCount>=20)return {error:'本日の投稿上限に達しました。明日またどうぞ',status:429};
   if(dupKey){const prev=await storage.get(dupKey);if(prev&&now-prev<86400000)return {error:'同じ内容の投稿は受け付けていません',status:429};}
   const threadCount=await storage.get('count:'+thread)||0;if(threadCount>=500)return {error:'このスレッドの投稿受付を終了しました',status:409};
   if(record.readerId)record.readerIndex=threadCount+1;
   await storage.put({['rate:'+ipHash]:now,[counterKey]:count+1,[ipDayKey]:ipCount+1,...(dupKey?{[dupKey]:now}:{}),['count:'+thread]:threadCount+1,['post:'+thread+':'+String(now)+':'+record.id]:record});return {ok:true};
  });
  if(result.error)return reply({error:result.error},result.status);const {ipHash:_,...publicRecord}=record;return reply({comment:publicRecord},201);
 }
}
