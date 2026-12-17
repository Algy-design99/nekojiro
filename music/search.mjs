import {search} from './match.mjs';
const el=id=>document.getElementById(id),input=el('song-query'),out=el('song-output'),msg=el('song-status'),form=el('song-form');
const catalog=fetch('./tracks.json').then(r=>r.json()).then(a=>a.filter(t=>/^\d+$/.test(t.id)&&/^[\w]{22}$/.test(t.sp)&&t.f?.length===5)).catch(()=>[]);
const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e};
function link(label,url){
 const a=node('a',label+' ↗');a.href=url;a.target='_blank';a.rel='noreferrer noopener';return a;
}
const spotify=q=>'https://open.spotify.com/search/'+encodeURIComponent(q);
const lyrics=q=>'https://www.google.com/search?q='+encodeURIComponent(q+' 歌詞');
let revision=0;
async function draw(seed){
 const rev=++revision,q=input.value.trim();
 out.replaceChildren();
 if(!seed&&!q){msg.textContent='気分や場面、曲名、歌手名を入れてください。';input.focus();return}
 if(form.elements.kind.value==='lyrics'){
 msg.textContent='リンクを開くと、入力した一節をGoogleで検索します。';
 out.append(link('この一節を含む歌詞を探す',lyrics(JSON.stringify(q))));return;
 }
 const rows=await catalog;
 if(rev!==revision)return;
 const all=new Map(rows.map(t=>[t.id,t]));
 for(const t of window.jpChart||[])if(/^\d+$/.test(t.id)&&!all.has(t.id))all.set(t.id,t);
 const r=search([...all.values()],q,seed);
 const info=r.type==='similar'?'「'+seed.title+'」に音の特徴が近い曲':r.type==='mood'?r.labels.join(' ＋ '):'曲名・歌手名の一致';
 msg.textContent=r.items.length?info+'　'+Math.min(5,r.items.length)+ '曲':!rows.length?'音のデータを読み込めません。ランキングと外部検索は利用できます。':'一致する候補がありません。別の言葉でも試せます。';
 for(const t of r.items.slice(0,5)){
 const card=node('article',''),body=node('div',''),actions=node('div','');
 body.append(node('h3',t.title),node('p',t.artist));
 if(t.f)body.append(node('small',t.bpm+' BPM ・ '+(t.f[0]>=75?'力強い':t.f[0]<50?'穏やか':'ほどよい強さ')+' ・ '+(t.f[1]>=55?'明るめ':'陰りのある響き')+(t.f[2]>=65?' ・ 踊りやすい':'')));
 const term=t.title+' '+t.artist;
 actions.append(link('Spotify',t.sp?'https://open.spotify.com/track/'+t.sp:spotify(term)),link('Apple Music','https://music.apple.com/jp/song/'+t.id),link('歌詞',lyrics(term)));
 if(t.f){const b=node('button','似た曲へ');b.type='button';b.onclick=()=>{draw(t);msg.focus()};actions.append(b)}
 card.append(body,actions);out.append(card);
 }
 if(!seed&&q)out.append(link('Spotifyでも検索',spotify(q)),link('Apple Musicでも検索','https://music.apple.com/jp/search?term='+encodeURIComponent(q)));
}
form.onsubmit=e=>{e.preventDefault();draw()};
form.onchange=e=>{if(e.target.name==='kind'){
 const lyric=e.target.value==='lyrics';input.placeholder=lyric?'覚えている歌詞の一節':'例　切ないけどテンポは速い曲';
 el('song-examples').hidden=lyric;out.replaceChildren();revision++;
 msg.textContent=lyric?'一節を入力して、外部検索のリンクを表示します。':'';input.focus()
}};
for(const button of el('song-examples').querySelectorAll('button'))button.onclick=()=>{input.value=button.textContent;draw()};
catalog.then(rows=>{el('song-count').textContent=rows.length?'音の特徴を照合済みの'+rows.length+'曲から選びます。':'音のデータは現在利用できません。'});
