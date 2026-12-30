(()=>{
'use strict';
const loader=document.currentScript;
const validURL=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
function campaign(host,config,preview=false){
 const slotName=host.dataset.slot||'embed';
 if(!preview)config={...config,items:config.items.filter(r=>(r.slots||['board-top','board-list','embed']).includes(slotName))};
 const root=host.shadowRoot||host.attachShadow({mode:'open'});
 const style=document.createElement('style');
 style.textContent=`
 :host{display:block;container-type:inline-size;min-width:0}
 *{box-sizing:border-box}
 section{--ink:#532d52;--pale:#fbf0f3;--accent:#a64868;background:var(--pale);color:var(--ink);font:14px/1.55 "Yu Gothic UI",Meiryo,sans-serif;border:1px solid var(--ink);border-radius:12px;overflow:hidden;text-align:left}
 section.teal{--ink:#104742;--pale:#edf8ef;--accent:#24786b}
 section.rust{--ink:#652d1d;--pale:#fff2dc;--accent:#a53119}
 header,footer{display:flex;align-items:center;justify-content:space-between;gap:3px;padding:6px 9px}
 header{font-size:12px;font-weight:bold;background:var(--ink);color:white}
 header b{background:linear-gradient(120deg,#c5a059,#ffe8ad);color:#241c26;font:700 11px Arial;border:1px solid;padding:1px 4px;border-radius:4px}
 main{display:grid;overflow:hidden}
 a{grid-area:1/1;display:flex;flex-direction:column;padding:12px 11px 0;gap:8px;text-decoration:none;color:inherit;overflow-wrap:anywhere;visibility:hidden;opacity:0;transition:opacity .35s;min-width:0}
 .cube main{perspective:1100px}
 .cube main a{transition:none;backface-visibility:hidden;background-color:var(--pale)}
 .cube main a:not(.on){pointer-events:none}
 .cube header,.cube footer{z-index:2}
 .slide a{transition:transform .35s;transform:translateX(100%)}
 a.on{visibility:visible;opacity:1;transform:none}
 strong{font:900 clamp(18px,9cqw,24px)/1.36 Meiryo,sans-serif;letter-spacing:-.04em;text-wrap:balance}
 small{font:700 12px/1.6 Meiryo,sans-serif;border-top:1px solid #0003;padding-top:8px;margin-top:auto}
 em{background:var(--ink);color:white;border-radius:6px;text-align:center;font-style:normal;font-weight:bold;padding:7px}
 a:hover em{background:var(--accent)}
 button{background:transparent;color:inherit;border:none;border-radius:6px;cursor:pointer;min-width:26px;height:32px;font:bold 14px sans-serif;padding:2px}
 button:hover{background:#0001}
 button:focus-visible,a:focus-visible{outline:2px solid currentColor;outline-offset:-2px}
 output{font:700 12px monospace}
 img{width:100%;max-height:150px;object-fit:contain}
 @container (min-width:460px){a{display:grid;grid-template-columns:1fr minmax(120px,30%);align-items:center}em{grid-area:1/2/4/3}img{max-height:90px}small{margin:0}a:has(img){grid-template-columns:90px 1fr 130px}a:has(img) em{grid-column:3}img{grid-row:1/4}}
 :host([hidden]){display:none!important}
 :host([data-slot=board-side]) section.photo{background:transparent;border:none;border-radius:6px}
 .photo header,.photo footer,.photo a>:not(img){display:none!important}
 .photo a{padding:0;display:block!important}
 .photo img{display:block;aspect-ratio:520/340;max-height:none;width:100%;object-fit:cover}
 .photo a:hover{filter:brightness(1.09)}
 @container (min-width:460px){
 section{position:relative;background:radial-gradient(ellipse at 2% 120%,#fff9 0%,transparent 60%),var(--pale);border-radius:10px}
 header{position:absolute;top:0;left:0;bottom:0;width:16%;display:flex;flex-direction:column;justify-content:center;gap:9px;background:linear-gradient(145deg,#ffffff18,transparent),var(--ink);text-align:center}
 header:before{content:"";width:30px;height:34px;border:2px solid currentColor;transform:rotate(-10deg);box-shadow:3px 3px 0 var(--accent),inset 5px 0 #fff3;border-radius:2px 5px 5px 2px;background:linear-gradient(#fff,#fff) 75% 28%/55% 2px no-repeat,linear-gradient(#fff,#fff) 75% 43%/55% 2px no-repeat}
 header span{font-size:clamp(11px,1.4cqw,15px);text-wrap:balance}
 main{margin-left:16%}
 a,a:has(img){padding:14px 2.4cqw;column-gap:2cqw;row-gap:4px;grid-template-columns:minmax(0,1fr) clamp(112px,19cqw,190px)}
 a:has(img){grid-template-columns:18% minmax(0,1fr) clamp(112px,19cqw,190px)}
 strong{font-size:clamp(17px,3.1cqw,32px);color:var(--ink)}
 a span{font-size:clamp(13px,1.8cqw,18px)}
 small{font-size:clamp(11px,1.35cqw,15px);border:0;padding:0;color:var(--accent)}
 em{margin:0 0 28px;font-size:clamp(13px,1.7cqw,18px);border-radius:24px}
 footer{position:absolute;bottom:calc(50% - 42px);right:2.4cqw;width:clamp(112px,19cqw,190px);padding:0;gap:0}
 button{font-size:12px;min-width:22px;padding:0}
 .photo main{margin:0}
 }
 .book span:empty{display:none}
 .book strong{line-break:strict}.book strong b{display:inline-block;max-width:100%;font-weight:inherit;text-wrap:balance}.book small{text-wrap:balance}
 .book img{filter:drop-shadow(2px 3px 3px #23140d44);object-fit:contain}
 @container(min-width:460px){
 .books:not(.photo) header{width:100%;height:100%;bottom:auto;flex-direction:row;align-items:flex-start;justify-content:flex-start;padding:10px 0 0 17%;background:none;color:var(--accent);pointer-events:none}
 .books header:before{display:none}
 .books:not(.photo) main{margin:0}
 .books:not(.photo) .book{grid-template-columns:13% minmax(0,1fr) clamp(112px,19cqw,190px);padding:9px 2cqw 9px 0;gap:0 2cqw;background:linear-gradient(105deg,var(--ink) 0 9%,transparent 9.1%)}
 .books:not(.photo) .book img{height:clamp(114px,14cqw,149px);max-height:none;grid-area:1/1/4/2;margin-left:8%}
 .books:not(.photo) .book strong{grid-column:2;align-self:end;margin-top:28px;font-size:clamp(16px,2.62cqw,30px)}
 .books:not(.photo) .book small{grid-column:2;align-self:start;margin:5px 0}
 .books:not(.photo) .book em{grid-area:1/3/4/4}
 .books:not(.photo) .book span{grid-column:2}
 }
 @container(max-width:459px){
 .books:not(.photo) a.book:has(img){display:grid;grid-template-columns:27% 1fr;gap:6px 12px;align-items:center}
 .books:not(.photo) .book img{grid-area:1/1/4/2;max-height:140px}
 .book em{grid-column:1/-1}
 .book strong{font-size:clamp(14px,4.45cqw,21px);line-height:1.5}
 .book small{margin:0;padding-top:4px}
 }
 @media(prefers-reduced-motion:reduce){a,.slide a{transition:none}}
 `;
 const el=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x};
 const box=el('section'),head=el('header'),stage=el('main'),foot=el('footer'),pos=el('output');
 head.append(el('span',host.dataset.label||'うさだのおすすめ'),el('b','PR'));
 const controls=['前の広告','自動切替を停止','次の広告'].map((name,i)=>{const b=el('button',['◀','Ⅱ','▶'][i]);b.type='button';b.setAttribute('aria-label',name);return b});
 foot.append(controls[0],pos,controls[1],controls[2]);box.append(head,stage,foot);
 let rows=[],key=null,idx=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=false,halfVisible=false,seen=false,t=0,view=0,x;
 function log(type){
  if(preview||!rows.length||!window.__nekoGaLoaded||!window.gtag||navigator.webdriver||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||['off','owner'].includes(new URLSearchParams(location.search).get('neko_measure')))return;
  try{if([localStorage,sessionStorage].some(s=>s.getItem('nekojiro-measurement-muted')==='1'))return}catch{return}
  const r=rows[idx],slot=host.dataset.slot||'embed';
  window.gtag('event',type,{promotion_id:r.id,promotion_name:r.title,creative_slot:slot,items:[{item_id:r.id,item_name:r.title,promotion_id:r.id,promotion_name:r.title,creative_slot:slot}]});
 }
 function impression(){if(!seen){seen=true;log('view_promotion')}}
 function schedule(){
  clearTimeout(t);clearTimeout(view);
  if(!visible||document.hidden||!rows.length)return;
  if(halfVisible&&!seen)view=setTimeout(impression,1000);
  // Keep a keyboard-selected link stable. Hover and the controls must not block playback.
  if(rows.length>1&&!paused&&!root.activeElement?.matches('a:focus-visible'))t=setTimeout(()=>show(next()),Math.max(3,Math.min(120,+config.seconds||8))*1000);
 }
 function next(){
  if(rows.length<2)return 0;if(config.order==='sequence'||!config.order)return idx+1;
  const weights=rows.map((r,i)=>i===idx?0:config.order==='weighted'?Math.max(1,+r.weight||1):1);
  let n=Math.random()*weights.reduce((a,b)=>a+b,0);return weights.findIndex(v=>(n-=v)<0);
 }
 function place(){
  const a=stage.querySelector('a.on');
  head.style.cssText='';
  if(!a||slotName==='board-side')return;
  const pc=host.clientWidth>=460,layout=rows[idx]?.position?.[pc?'pc':'mobile'];
  const nodes=[head,a.querySelector('strong'),a.querySelector('small')];
  nodes.slice(1).forEach(n=>n.style.cssText='');
  if(!layout)return;
  nodes.forEach((n,i)=>{
   const v=layout[i];if(!v)return;
   const align=['left','center','right'].includes(v.align)?v.align:'';
   if(!i&&pc&&a.classList.contains('book')){
    Object.assign(n.style,{height:'auto',paddingLeft:'calc(12.74% + 2cqw)',paddingRight:'calc(4cqw + clamp(112px,19cqw,190px))'});
   }
   if(align){if(i)n.style.textAlign=align;else n.style.justifyContent={left:'flex-start',center:'center',right:'flex-end'}[align]}
   const limit=x=>Math.max(-80,Math.min(80,Number(x)||0));
   n.style.translate=limit(v.x)+'px '+limit(v.y)+'px';
  })
 }
 const sizeWatch=new ResizeObserver(place);
 if(preview||config.items.some(r=>r.position))sizeWatch.observe(host);
 if(preview)host.reposition=place;

 function show(i){
  if(!rows.length)return;
  const old=stage.querySelector('a.on'),dir=i===idx-1?1:-1;
  idx=(i+rows.length)%rows.length;seen=false;
  box.className=(['book','video'].includes(rows[idx].kind)?'books ':'')+(slotName==='board-side'&&validURL(rows[idx].image)?'photo ':'')+(config.effect==='cube'?'cube ':'')+(config.effect==='slide'?'slide ':'')+rows[idx].tone;
  Array.from(stage.children).forEach((a,j)=>{a.classList.toggle('on',j===idx);a.inert=j!==idx});
  const active=stage.children[idx],pic=active.querySelector('img[data-src]');
  if(pic){pic.src=pic.dataset.src;delete pic.dataset.src}
  if(old && old!==active && config.effect==='cube' && stage.offsetHeight && !matchMedia('(prefers-reduced-motion: reduce)').matches){
   for(const a of stage.children)for(const fx of a.getAnimations())fx.cancel();
   const half=stage.offsetHeight/2;
   const face=(deg,light)=>({transform:'translateZ(-'+half+'px) rotateX('+deg+'deg) translateZ('+half+'px)',visibility:'visible',opacity:1,filter:'brightness('+light+')'});
   const timing={duration:660,easing:'cubic-bezier(.35,.05,.19,1)'};
   if(stage.offsetWidth>=460)for(const overlay of [head,foot]){overlay.getAnimations().forEach(f=>f.cancel());overlay.animate([{opacity:0},{opacity:0,offset:.8},{opacity:1}],{duration:660})}
   old.animate([face(0,1),face(90*dir,.52)],timing);
   active.animate([face(-90*dir,.55),face(0,1)],timing);
  }
  place();
  pos.textContent=(idx+1)+' / '+(preview&&config.sampleCount||rows.length);schedule();
 }
 function refresh(){
  const now=Date.now();
  const list=config.items.filter(r=>r.enabled&&validURL(r.url)&&r.title&&r.headline&&(!r.from||Date.parse(r.from)<=now)&&(!r.until||now<Date.parse(r.until)));
  const k=list.map(r=>r.id).join('|');if(k===key)return;
  key=k;rows=list;stage.replaceChildren();host.hidden=!rows.length;
  if(!rows.length){root.replaceChildren();schedule();return}
  root.replaceChildren(style,box);
  rows.forEach(r=>{
   const a=el('a');if(['book','video'].includes(r.kind))a.className='book';a.href=r.url;a.target='_blank';a.rel='sponsored noopener noreferrer';
   if(validURL(r.image)){const im=el('img');im.alt=r.kind==='book'?r.title+' 表紙':r.title;im.referrerPolicy='no-referrer';im.onerror=()=>{im.remove();if(slotName==='board-side')box.classList.remove('photo')};if(r.kind==='book'||r.kind==='video'){im.style.aspectRatio=r.kind==='book'?'5/8':'26/17';im.dataset.src=r.image}else im.src=r.image;a.append(im)}
   const headline=el('strong',r.headline);
   if(['book','video'].includes(r.kind)){
    headline.replaceChildren(...r.headline.split(/(?<=[。、])/u).filter(Boolean).map(part=>el('b',part)));
   }
   a.append(headline,el('span',r.copy),el('small','『'+r.title.replace(/(?<=[0-9])件/g,'\u2060件')+'』'),el('em',r.cta+' →'));
   a.onclick=e=>{if(preview){e.preventDefault();return}impression();log('select_promotion')};
   stage.append(a)
  });
  foot.style.display=(preview&&config.sampleCount||rows.length)<2?'none':'flex';show(config.order==='sequence'?0:next());
 }
 controls[0].onclick=()=>show(idx-1);controls[2].onclick=()=>show(idx+1);
 function pause(){controls[1].textContent=paused?'▶︎ 再生':'Ⅱ';controls[1].setAttribute('aria-label',paused?'自動切替を再開':'自動切替を停止');schedule()}
 controls[1].onclick=()=>{paused=!paused;pause()};
 stage.addEventListener('focusin',schedule);
 stage.addEventListener('focusout',schedule);
 stage.ontouchstart=e=>x=e.touches[0].clientX;
 stage.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>45&&rows.length>1)show(idx+(dx<0?1:-1))};
 const observer=new IntersectionObserver(entries=>{
  const r=entries[entries.length-1];
  visible=r.isIntersecting;halfVisible=r.intersectionRatio>=.5;schedule();
 },{threshold:[0,.5]});
 observer.observe(host);document.addEventListener('visibilitychange',schedule);
 pause();refresh();const interval=config.items.some(r=>r.from||r.until)?setInterval(refresh,1000):0;
 return ()=>{sizeWatch.disconnect();observer.disconnect();document.removeEventListener('visibilitychange',schedule);clearInterval(interval);clearTimeout(view);clearTimeout(t)};
}
window.nekoCampaign=campaign;
if(loader?.src){
 const src=new URL('promotions.json',loader.src);
 fetch(src,{cache:'no-cache',credentials:'omit'}).then(r=>r.json()).then(c=>{
 if(c.version!==1||!Array.isArray(c.items))return;
 const targets=loader.nekoSlots||document.querySelectorAll('[data-neko-promo]');
 for(const h of targets){
  if(h.dataset.slot!=='board-side'){campaign(h,c);continue}
  const heading=h.previousElementSibling;
  const cards=c.items.filter(r=>r.slots?.includes('board-side')&&validURL(r.url)&&r.enabled).map(r=>{
   const card=document.createElement('div');card.dataset.slot='board-side';card.dataset.sitePromo=r.id;
   campaign(card,{...c,items:[r]});return card
  });
  h.replaceChildren(...cards);
  const update=()=>{if(heading)heading.hidden=!cards.some(el=>!el.hidden)};
  new MutationObserver(update).observe(h,{attributes:true,subtree:true,attributeFilter:['hidden']});update()
 }
 }).catch(()=>{}); // Preserve the static fallback on network failure.
}
})();
