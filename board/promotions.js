(()=>{
'use strict';
const loader=document.currentScript;
const validURL=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
function campaign(host,config,preview=false){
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
 header b{font:700 11px Arial;border:1px solid;padding:1px 4px;border-radius:4px}
 main{display:grid;overflow:hidden}
 a{grid-area:1/1;display:flex;flex-direction:column;padding:12px 11px 0;gap:8px;text-decoration:none;color:inherit;overflow-wrap:anywhere;visibility:hidden;opacity:0;transition:opacity .35s;min-width:0}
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
 @media(prefers-reduced-motion:reduce){a,.slide a{transition:none}}
 `;
 const el=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x};
 const box=el('section'),head=el('header'),stage=el('main'),foot=el('footer'),pos=el('output');
 head.append(el('span',host.dataset.label||'うさだのおすすめ'),el('b','PR'));
 const controls=['前の広告','自動切替を停止','次の広告'].map((name,i)=>{const b=el('button',['◀','Ⅱ','▶'][i]);b.type='button';b.setAttribute('aria-label',name);return b});
 foot.append(controls[0],pos,controls[1],controls[2]);box.append(head,stage,foot);
 let rows=[],key=null,idx=0,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,visible=false,hover=false,seen=false,t=0,view=0,x;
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
  if(!seen)view=setTimeout(impression,1000);
  if(rows.length>1&&!paused&&!hover&&!root.activeElement)t=setTimeout(()=>show(next()),Math.max(3,Math.min(120,+config.seconds||8))*1000);
 }
 function next(){
  if(config.order==='sequence'||!config.order)return idx+1;
  const weights=rows.map((r,i)=>i===idx?0:config.order==='weighted'?Math.max(1,+r.weight||1):1);
  let n=Math.random()*weights.reduce((a,b)=>a+b,0);return weights.findIndex(v=>(n-=v)<0);
 }
 function show(i){
  if(!rows.length)return;
  idx=(i+rows.length)%rows.length;seen=false;
  box.className=(config.effect==='slide'?'slide ':'')+rows[idx].tone;
  Array.from(stage.children).forEach((a,j)=>{a.classList.toggle('on',j===idx);a.inert=j!==idx});
  pos.textContent=(idx+1)+' / '+rows.length;schedule();
 }
 function refresh(){
  const now=Date.now();
  const list=config.items.filter(r=>r.enabled&&validURL(r.url)&&r.title&&r.headline&&(!r.from||Date.parse(r.from)<=now)&&(!r.until||now<Date.parse(r.until)));
  const k=list.map(r=>r.id).join('|');if(k===key)return;
  key=k;rows=list;stage.replaceChildren();host.hidden=!rows.length;
  if(!rows.length){root.replaceChildren();schedule();return}
  root.replaceChildren(style,box);
  rows.forEach(r=>{
   const a=el('a');a.href=r.url;a.target='_blank';a.rel='sponsored noopener noreferrer';
   if(validURL(r.image)){const im=el('img');im.alt='';im.referrerPolicy='no-referrer';im.onerror=()=>im.remove();im.src=r.image;a.append(im)}
   a.append(el('strong',r.headline),el('span',r.copy),el('small','『'+r.title+'』'),el('em',r.cta+' →'));
   a.onclick=e=>{if(preview){e.preventDefault();return}impression();log('select_promotion')};
   stage.append(a)
  });
  foot.style.display=rows.length<2?'none':'flex';show(config.order==='sequence'?0:next());
 }
 controls[0].onclick=()=>show(idx-1);controls[2].onclick=()=>show(idx+1);
 function pause(){controls[1].textContent=paused?'▶︎ 再生':'Ⅱ';controls[1].setAttribute('aria-label',paused?'自動切替を再開':'自動切替を停止');schedule()}
 controls[1].onclick=()=>{paused=!paused;pause()};
 box.onmouseenter=()=>{hover=true;schedule()};box.onmouseleave=()=>{hover=false;schedule()};
 box.onfocusin=schedule;box.onfocusout=()=>queueMicrotask(schedule);
 stage.ontouchstart=e=>x=e.touches[0].clientX;
 stage.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x;if(Math.abs(dx)>45&&rows.length>1)show(idx+(dx<0?1:-1))};
 const observer=new IntersectionObserver(([r])=>{visible=r.intersectionRatio>=.5;schedule()},{threshold:[0,.5]});
 observer.observe(host);document.addEventListener('visibilitychange',schedule);
 pause();refresh();const interval=setInterval(refresh,1000);
 return ()=>{observer.disconnect();document.removeEventListener('visibilitychange',schedule);clearInterval(interval);clearTimeout(view);clearTimeout(t)};
}
window.nekoCampaign=campaign;
if(loader?.src){
 const src=new URL('promotions.json',loader.src);
 fetch(src,{cache:'no-cache',credentials:'omit'}).then(r=>r.json()).then(c=>{
 if(c.version!==1||!Array.isArray(c.items))return;
 const targets=loader.nekoSlots||document.querySelectorAll('[data-neko-promo]');
 for(const h of targets)campaign(h,c);
 }).catch(()=>{}); // Preserve the static fallback on network failure.
}
})();
