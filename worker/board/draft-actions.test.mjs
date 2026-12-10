import assert from 'node:assert/strict';
import test from 'node:test';
import {ContentAdmin, sanitizeElement, session} from './cms.mjs';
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
