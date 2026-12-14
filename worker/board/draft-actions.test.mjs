import assert from 'node:assert/strict';
import test from 'node:test';
import {ContentAdmin, sanitizeElement, session, SESSION_IDLE_MS, sessionClaims} from './cms.mjs';
import {consoleResponse} from './console.mjs';
import {youtubeEmbed} from '../../_admin-ui/youtube.mjs';

const ORIGIN='https://algy-design99.github.io';
const env={CMS_ADMIN_PASSWORD:'test-only-password-for-draft',CMS_GITHUB_TOKEN:'test-only'};

test('a stale edit cannot delete or bring back a saved draft', async()=>{
 const key='draft-meta:board:123';
 const values=new Map([[key,{id:'123',site:'board',revision:2,status:'draft',chunks:1}],
  ['draft-body:board:123:0','<p>test</p>']]);
 const storage={
  get:async key=>values.get(key),
  put:async(key,value)=>values.set(key,value),
  list:async({prefix})=>new Map([...values].filter(([key])=>key.startsWith(prefix))),
  transaction:async operation=>operation(storage),
 };
 const admin=new ContentAdmin({storage},env);
 admin.github.read=async()=>[];
 const token=await session(env.CMS_ADMIN_PASSWORD);
 const request=(path,method,data)=>admin.fetch(new Request('https://example.com/api/admin'+path,{
  method,headers:{Origin:ORIGIN,Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data),
 }));
 const remove=(revision)=>request('/delete','POST',{site:'board',id:'123',revision,draftOnly:true});
 assert.equal((await remove(1)).status,409);
 values.set('live-meta:board:123',{status:'published'});
 assert.equal((await remove(2)).status,409);
 values.delete('live-meta:board:123');
 assert.equal((await remove(2)).status,200);
 assert.deepEqual((await (await request('/list?site=board','GET')).json()).articles,[]);
 assert.equal((await request('/article?site=board&id=123','GET')).status,404);
 assert.equal((await request('/draft','PUT',{site:'board',id:'123',baseRevision:2,title:'test',body:'test',category:18})).status,409);
 assert.equal((await request('/publish','POST',{site:'board',id:'123',revision:3})).status,409);
 assert.equal(values.get('draft-body:board:123:0'),'<p>test</p>');
 values.set(key,{id:'123',site:'board',revision:6,status:'draft',chunks:1,wasPublished:true});
 values.set('live-meta:board:123',{id:'123',site:'board',status:'published',title:'公開済み',revision:5,chunks:1});
 values.set('live-body:board:123:0','<p>公開済みの本文</p>');
 assert.equal((await (await remove(6)).json()).status,'published');
 const restored=await (await request('/article?site=board&id=123','GET')).json();
 assert.equal(restored.body,'<p>公開済みの本文</p>');
 assert.equal(restored.status,'published');
 assert.equal(restored.revision,7);
 assert.equal(values.get('live-meta:board:123').revision,5);
});

test('YouTube URLs normalize and only the approved iframe attributes survive',()=>{
 const id='LqS2El2pc74';
 const expected='https://www.youtube-nocookie.com/embed/'+id;
 for (const url of [
  'https://www.youtube.com/watch?v='+id,
  'https://youtu.be/'+id,
  'https://www.youtube.com/shorts/'+id,
  '//www.youtube.com/embed/'+id,
 ]) assert.equal(youtubeEmbed(url),expected);
 assert.equal(youtubeEmbed('https://youtu.be/'+id+'?t=12'),expected+'?start=12');
 assert.equal(youtubeEmbed('https://www.youtube.com.example.org/embed/'+id),null);
 assert.equal(youtubeEmbed('javascript:alert(1)'),null);
 function iframe(src){
  const attributes=new Map(Object.entries({src,srcdoc:'<script></script>',onload:'example()',allow:'camera'}));
  return {tagName:'iframe',attributes,removed:false,remove(){this.removed=true},
   setAttribute(name,value){attributes.set(name,value)},getAttribute(name){return attributes.get(name)},
   removeAttribute(name){attributes.delete(name)},setInnerContent(){}};
 }
 const permitted=iframe('https://www.youtube.com/embed/'+id);
 sanitizeElement(permitted,true);
 assert.equal(permitted.attributes.get('src'),expected);
 assert.ok(!permitted.attributes.has('srcdoc')&&!permitted.attributes.has('onload'));
 assert.match(permitted.attributes.get('allow'),/^encrypted-media/);
 const invalid=iframe('https://example.org/embed/'+id);
 const forum=iframe(expected);
 sanitizeElement(invalid,true);sanitizeElement(forum,false);
 assert.ok(invalid.removed&&forum.removed);
});

test('GitHub authentication errors do not masquerade as expired console sessions', async()=>{
 const admin=new ContentAdmin({},env);
 admin.github.fetcher=async()=>Response.json({message:'Bad credentials'},{status:401});
 const token=await session(env.CMS_ADMIN_PASSWORD);
 const url='https://example.com/api/admin/options';
 const options=(credential)=>admin.fetch(new Request(url,{
  headers:{Origin:ORIGIN,Authorization:'Bearer '+credential},
 }));
 const rejected=await options('expired');
 assert.equal(rejected.status,401);
 const githubRejected=await options(token);
 assert.equal(githubRejected.status,502);
 assert.equal((await githubRejected.json()).code,'GITHUB_AUTH_FAILED');
});

test('console can renew active work and reauthenticate without redirecting', async()=>{
 const now=Date.now();
 const storage={get:async()=>null,delete:async()=>{}};
 const admin=new ContentAdmin({storage},env);
 const consoleEnv={...env,ADMIN:{idFromName:key=>key,get:()=>admin}};
 const origin='https://example.com';
 const request=(path,{token='',body,from=origin}={})=>consoleResponse(new Request(origin+'/console/'+path,{
  method:'POST',headers:{Origin:from,Cookie:'__Secure-neko-console='+token},
  body,
 }),consoleEnv);
 const recent=await session(env.CMS_ADMIN_PASSWORD,now);
 const ahead=await session(env.CMS_ADMIN_PASSWORD,now+2000);
 assert.equal((await request('session',{token:ahead})).status,204);
 const tooFarAhead=await session(env.CMS_ADMIN_PASSWORD,now+60000);
 assert.equal((await request('session',{token:tooFarAhead})).status,401);
 assert.equal((await request('session',{token:recent})).headers.get('Set-Cookie'),null);
 const active=await session(env.CMS_ADMIN_PASSWORD,now-60*60*1000);
 const renewed=await request('session',{token:active});
 assert.equal(renewed.status,204);
 const replacement=renewed.headers.get('Set-Cookie');
 const apiRequest=method=>consoleResponse(new Request(origin+'/console/api/admin/list?site=research',{
  method,headers:{Origin:method==='GET'?origin:'https://other.example',Cookie:'__Secure-neko-console='+active},
 }),{...consoleEnv,ADMIN:{idFromName:key=>key,get:()=>({fetch:async()=>Response.json({articles:[]})})}});
 assert.match((await apiRequest('GET')).headers.get('Set-Cookie'),/SameSite=Strict/);
 assert.equal((await apiRequest('POST')).status,403);
 assert.match(replacement,/HttpOnly; SameSite=Strict; Max-Age=7200/);
 const renewedToken=replacement.split('=')[1].split(';')[0];
 const claims=await sessionClaims(new Request(origin,{headers:{Authorization:'Bearer '+renewedToken}}),env.CMS_ADMIN_PASSWORD);
 assert.equal(claims.startedAt,now-60*60*1000);
 assert.ok(claims.exp>=now+SESSION_IDLE_MS);
 const expired=await session(env.CMS_ADMIN_PASSWORD,now-SESSION_IDLE_MS-1000);
 assert.equal((await request('session',{token:expired})).status,401);
 const form=new URLSearchParams({password:env.CMS_ADMIN_PASSWORD});
 assert.equal((await request('relogin',{body:form,from:'https://other.example'})).status,403);
 const loggedIn=await request('relogin',{body:form});
 assert.equal(loggedIn.status,204);
 assert.equal(loggedIn.headers.get('Location'),null);
 assert.match(loggedIn.headers.get('Set-Cookie'),/Secure; HttpOnly; SameSite=Strict/);
 const limit=now-12*60*60*1000;
 const atLimit=await session(env.CMS_ADMIN_PASSWORD,now,limit);
 assert.equal((await request('session',{token:atLimit})).status,401);
});

test('a rejected GitHub token does not stop a private draft from saving', async()=>{
 const values=new Map();
 const storage={get:async key=>values.get(key),put:async(key,value)=>values.set(key,value),transaction:async operation=>operation(storage)};
 const admin=new ContentAdmin({storage},env);
 const requested=[];
 admin.github.fetcher=async(url,options)=>{
  requested.push({url,method:options.method||'GET',authenticated:!!options.headers?.Authorization});
  if(options.headers?.Authorization)return Response.json({message:'Bad credentials'},{status:401});
  return Response.json({message:'Not Found'},{status:404});
 };
 const token=await session(env.CMS_ADMIN_PASSWORD);
 const draft={site:'research',id:'test-private-draft',category:'企業特集',title:'調査室',body:'<p>本文</p>',baseRevision:0};
 const saved=await admin.fetch(new Request('https://example.com/api/admin/draft',{
  method:'PUT',headers:{Origin:ORIGIN,Authorization:'Bearer '+token},body:JSON.stringify(draft),
 }));
 assert.equal(saved.status,200);
 assert.equal((await saved.json()).status,'draft');
 assert.equal(values.get('draft-body:research:test-private-draft:0'),draft.body);
 assert.deepEqual(requested.map(({method,authenticated})=>({method,authenticated})),[
  {method:'GET',authenticated:true},{method:'GET',authenticated:false},
 ]);
 await assert.rejects(admin.github.call('git/blobs','POST',{content:'test'}),{githubStatus:401});
 assert.equal(requested.length,3);
 assert.match(requested[1].url,/^https:\/\/raw\.githubusercontent\.com\/Algy-design99\/nekojiro\/main\//);
 assert.equal(requested[2].authenticated,true);
});

test('opening from another site checks the existing login once without changing cookie policy', async()=>{
 const origin='https://example.com';
 const navigation={'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'};
 const url=origin+'/console/?site=research&id=existing-article';
 const opening=await consoleResponse(new Request(url,{headers:navigation}),env);
 assert.equal(opening.status,200);
 assert.equal(opening.headers.get('Set-Cookie'),null);
 assert.match(await opening.text(),/site=research&amp;id=existing-article&amp;session_check=1/);
 const second=await consoleResponse(new Request(url+'&session_check=1',{headers:navigation}),env);
 assert.equal(second.status,401);
 const iframe=await consoleResponse(new Request(url,{headers:{...navigation,'Sec-Fetch-Dest':'iframe'}}),env);
 assert.equal(iframe.status,401);
});
