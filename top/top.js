/* 猫じろう総合トップ: 札幌の季節・時間帯・気象連動 + 生きている猫 + 各サイト更新連携
失敗時は静止画と静的コンテンツのまま表示される。検索原文は保存・送信しない。 */
(function(){
"use strict";
/* 確認用パラメータは計測除外の記録後（共通スクリプト実行後）にアドレスバーから消す */
try{const u=new URL(location.href);if(u.searchParams.has("neko_measure")||u.searchParams.has("neko_owner")){u.searchParams.delete("neko_measure");u.searchParams.delete("neko_owner");history.replaceState(null,"",u.pathname+u.search+u.hash);}}catch(e){}
const $=s=>document.querySelector(s);
const stage=$("#stage"); if(!stage)return;
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
const saveData=!!(navigator.connection&&navigator.connection.saveData);
const lowEnd=(navigator.hardwareConcurrency||8)<=2||(navigator.deviceMemory||8)<=2;
const compact=matchMedia("(max-width:760px)");
let mobile=compact.matches;
/* 背景・前景画像のdecode完了まで前景を伏せる（top.cssのstage-pending）。
   取得失敗時も下のallSettledで表示し、万一に備え時間切れでも必ず表示する */
stage.classList.add("stage-pending");
let stageRevealed=false;
function revealStage(){if(stageRevealed)return;stageRevealed=true;stage.classList.add("is-ready");}
setTimeout(revealStage,2500);

/* --- 札幌の季節・時間帯 (JST, 日の出入りは札幌の近似計算) --- */
function jstNow(){return new Date(Date.now()+9*3600e3+new Date().getTimezoneOffset()*60e3);}
function sunTimes(d){ // NOAA近似: 札幌 43.06N 141.35E, 戻り値はJSTの時(小数)
const rad=Math.PI/180,day=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);
const g=2*Math.PI/365*(day-1),eq=229.18*(0.000075+0.001868*Math.cos(g)-0.032077*Math.sin(g)-0.014615*Math.cos(2*g)-0.040849*Math.sin(2*g));
const decl=0.006918-0.399912*Math.cos(g)+0.070257*Math.sin(g)-0.006758*Math.cos(2*g)+0.000907*Math.sin(2*g);
const ha=Math.acos(Math.min(1,Math.max(-1,(Math.cos(90.833*rad)/(Math.cos(43.06*rad)*Math.cos(decl)))-Math.tan(43.06*rad)*Math.tan(decl))))/rad;
const noon=720-4*141.35-eq+540; // 分(JST)
return {rise:(noon-ha*4)/60,set:(noon+ha*4)/60};
}
const now=jstNow(),month=now.getMonth()+1,hour=now.getHours()+now.getMinutes()/60;
const season=month>=3&&month<=5?"spring":month>=6&&month<=8?"summer":month>=9&&month<=11?"autumn":"winter";
const sun=sunTimes(now);
const phase=hour<sun.rise-0.4||hour>=sun.set+0.6?"night":hour<sun.rise+1.6?"morning":hour>=sun.set-1.4?"evening":"day";
const seasonJa={spring:"春",summer:"夏",autumn:"秋",winter:"冬"}[season];
const phaseJa={morning:"朝",day:"昼",evening:"夕方",night:"夜"}[phase];

/* --- 看板画像の選択 (季節×状況。猫の姿勢も素材で切替) --- */
let pose=phase==="night"?"sleep":phase==="evening"?"relax":"awake";
/* PC横長素材は季節看板のみ(姿勢別素材は縦潰れのため使わない)。
   スマホはバランスの良い姿勢別素材を維持する。 */
function imgName(){
if(!mobile)return "signboard-"+season;
if(season==="winter"&&phase==="night")return "winter-night-sleep";
if(season==="spring"&&phase==="morning")return "spring-morning-awake";
if(season==="autumn"&&phase==="evening")return "autumn-evening-relax";
return "signboard-"+season;
}
let img=imgName();
stage.dataset.season=season;

/* 画像はbase64テキストで配信しBlob化する (GitHub App経由pushがUTF-8のみのため)。
   取得失敗時は静止画フォールバックのまま。 */
const b64cache={};
function loadB64(path){
  if(!b64cache[path])b64cache[path]=fetch(path).then(r=>{if(!r.ok)throw 0;return r.text();})
    .then(t=>{const bin=atob(t.trim()),arr=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++)arr[i]=bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([arr],{type:path.includes('.png')?'image/png':'image/webp'}));});
  return b64cache[path];
}
function decodeImg(i){return i.decode?i.decode().catch(()=>{}):Promise.resolve();}
function loadImg(i,path){return loadB64(path).then(u=>{i.src=u;return decodeImg(i);});}
const src="top/assets/"+img+(mobile?"-mobile":"-wide")+".webp.b64.txt";
function mkImg(cls,alt){const i=document.createElement("img");i.className=cls;i.alt=alt||"";i.decoding="async";stage.appendChild(i);loadB64(src).then(u=>{i.src=u;}).catch(()=>{});return i;}
const base=mkImg("base","札幌の空とつながる、猫じろうの書斎（"+seasonJa+"の"+phaseJa+"）");
base.fetchPriority="high";
const baseReady=loadB64(src).then(u=>{if(!base.src)base.src=u;return decodeImg(base);}).catch(()=>{});
const tint=document.createElement("div");tint.className="tint";
tint.style.clipPath="polygon(55.5% 0,90.5% 0,90.5% 55%,84% 60%,70% 58%,65.5% 52%,60% 47%,56.5% 40%,55.5% 30%)";
tint.style.background={morning:"linear-gradient(180deg,rgba(255,214,150,.20),rgba(255,190,120,.05))",
day:"transparent",evening:"linear-gradient(180deg,rgba(255,140,60,.26),rgba(200,80,40,.10))",
night:"linear-gradient(180deg,rgba(10,18,48,.42),rgba(16,24,60,.28))"}[phase];
stage.appendChild(tint);

/* --- 猫の部分レイヤー (PC構図のみ。スマホは素材構図が異なるため静止画+気象のみ) --- */
let earL,earR,torso,tail,eyeL,eyeR;
const patchSpecs=[];
{
const feather="radial-gradient(ellipse 62% 62% at 50% 50%,#000 58%,transparent 98%)";
const patch=(cx,cy,rx,ry,mask,ox,oy)=>{const p=mkImg("patch");
if(mask){p.style.webkitMaskImage=mask;p.style.maskImage=mask;}
patchSpecs.push({el:p,cx,cy,rx,ry,ox:ox??cx,oy:oy??cy});return p;};
earL=patch(.578,.55,.026,.085,null,.578,.63);
earR=patch(.642,.62,.028,.08,null,.622,.70);
torso=patch(.505,.82,.065,.14,feather,.505,.95);
tail=patch(.415,.89,.026,.075,feather,.445,.91);
eyeL=patch(.593,.685,.011,.034);
eyeR=patch(.622,.715,.011,.032);
}
const lantern=document.createElement("div");lantern.className="lantern";stage.appendChild(lantern);
const steams=[0,1].map(i=>{const s=document.createElement("div");s.className="steam";
s.style.left=(18.6+i*1.1)+"%";s.style.top="66%";stage.appendChild(s);return s;});
const logo=document.createElement("img");logo.className="logo";const logoReady=loadImg(logo,"top/assets/logo-nekojiro-alpha.png.b64.txt").catch(()=>{});logo.alt="猫じろう";stage.appendChild(logo);
const walk=document.createElement("img");walk.className="walkcat";const walkReady=loadImg(walk,"top/assets/logo-walking-cat-alpha.png.b64.txt").catch(()=>{});walk.alt="";stage.appendChild(walk);
const paw=document.createElement("img");paw.className="paw";const pawReady=loadImg(paw,"top/assets/logo-paw-alpha.png.b64.txt").catch(()=>{});paw.alt="";stage.appendChild(paw);
const catchEl=document.createElement("p");catchEl.className="catch";catchEl.innerHTML='<span class="catch-line">知れば、世界は</span><br class="catch-br"><span class="catch-line">もっとおもしろい。</span>';stage.appendChild(catchEl);
/* 背景と前景画像が揃ったら一斉表示。どれか失敗しても表示する */
(Promise.allSettled?Promise.allSettled([baseReady,logoReady,walkReady,pawReady])
 :Promise.all([baseReady,logoReady,walkReady,pawReady].map(p=>p.catch(()=>{})))).then(revealStage);
/* 看板右側の空白に、アンティーク時計と札幌の日付・天候・気温を置く。
   気象は既存の取得データを再利用し、追加のAPI消費は発生しない。 */
const boardClock=document.createElement("div");boardClock.className="board-clock";
boardClock.setAttribute("aria-hidden","true");
let ticks="";for(let i=0;i<60;i++){const a=i*Math.PI/30,maj=i%5===0;
const r1=maj?41:44.5,r2=47;
ticks+=`<line x1="${50+r1*Math.sin(a)}" y1="${50-r1*Math.cos(a)}" x2="${50+r2*Math.sin(a)}" y2="${50-r2*Math.cos(a)}" stroke="#5a4020" stroke-width="${maj?2.2:1}"/>`;}
boardClock.innerHTML=`<svg viewBox="0 0 100 100" role="img" aria-label="札幌の現在時刻">
<defs><radialGradient id="nj-face" cx="42%" cy="38%"><stop offset="0%" stop-color="#fff8e2"/><stop offset="78%" stop-color="#f3e3bc"/><stop offset="100%" stop-color="#e2c98f"/></radialGradient>
<linearGradient id="nj-brass" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#563114"/><stop offset=".21" stop-color="#ffe299"/><stop offset=".46" stop-color="#92632d"/><stop offset=".72" stop-color="#e4ba68"/><stop offset="1" stop-color="#513013"/></linearGradient></defs>
<circle cx="50" cy="50" r="49" fill="url(#nj-brass)"/>
<circle cx="50" cy="50" r="45" fill="none" stroke="#6e5226" stroke-width="1.4"/>
<circle cx="50" cy="50" r="43.5" fill="url(#nj-face)"/>${ticks}
<text x="50" y="24" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#4a3418">XII</text>
<text x="79" y="54" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#4a3418">III</text>
<text x="50" y="85" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#4a3418">VI</text>
<text x="21" y="54" text-anchor="middle" font-family="Georgia,serif" font-size="10.5" fill="#4a3418">IX</text>
<line id="nj-hour" x1="50" y1="56" x2="50" y2="30" stroke="#3a2812" stroke-width="4.4" stroke-linecap="round"/>
<line id="nj-min" x1="50" y1="57" x2="50" y2="19" stroke="#3a2812" stroke-width="3" stroke-linecap="round"/>
<line id="nj-sec" x1="50" y1="58" x2="50" y2="16" stroke="#a34a32" stroke-width="1.3" stroke-linecap="round"/>
<circle cx="50" cy="50" r="3.4" fill="#8a6a34" stroke="#5a4020"/></svg>
<p class="board-meta"><span class="date"></span><br><span class="wx"></span>
<span class="thermo"><span class="tube"><span class="mercury"></span></span><span class="bulb"></span></span></p>`;
stage.appendChild(boardClock);
const metaDate=boardClock.querySelector(".date"),metaWx=boardClock.querySelector(".wx"),
mercury=boardClock.querySelector(".mercury");
const dowJa="日月火水木金土";
let weatherApplied=false;
function renderMeta(wxText){
const d=jstNow();
metaDate.textContent=(d.getMonth()+1)+"月"+d.getDate()+"日（"+dowJa[d.getDay()]+"）";
/* 引数なしは季節・時間帯の代替表示。実天候が来る前は空にして仮表示の差し替えを見せない */
metaWx.textContent=wxText===undefined?("札幌は"+seasonJa+"の"+phaseJa):wxText;
}
renderMeta("");
setTimeout(()=>{if(!weatherApplied)renderMeta();},4000);
function drawClock(){
const d=jstNow(),s=d.getSeconds()+d.getMilliseconds()/1000,
m=d.getMinutes()+s/60,h=(d.getHours()%12)+m/60;
drawClock.hands??={};
const set=(id,deg)=>{const el=drawClock.hands[id]||(drawClock.hands[id]=boardClock.querySelector(id));
if(el)el.setAttribute("transform",`rotate(${deg.toFixed(2)} 50 50)`);};
set("#nj-hour",h*30);set("#nj-min",m*6);set("#nj-sec",s*6);
}
drawClock();
const cv=document.createElement("canvas");cv.id="weather";cv.setAttribute("aria-hidden","true");stage.appendChild(cv);
const ctx=cv.getContext("2d");
let W=0,H=0;const size=()=>{const r=stage.getBoundingClientRect();W=cv.width=Math.round(r.width);H=cv.height=Math.round(r.height);};
size();
/* 横長クロップ (object-fit:cover, object-position 50% 40%) に合わせ、
   画像座標で定義した猫レイヤー・窓クリップ・湯気をステージ座標へ写像する */
const windowPoly=[[.555,0],[.905,0],[.905,.55],[.84,.60],[.70,.58],[.655,.52],[.60,.47],[.565,.40],[.555,.30]];
function layoutStage(){
if(mobile){cv.style.clipPath=tint.style.clipPath="polygon(59% 0,100% 0,100% 44%,77% 44%,67% 39%,59% 42%)";return;}
const Wd=stage.clientWidth,Hd=stage.clientHeight;if(!Wd||!Hd)return;
const scale=Math.max(Wd/2048,Hd/512),dw=2048*scale,dh=512*scale;
const ox=(Wd-dw)/2,oy=(Hd-dh)/2;
const mx=x=>(ox+x*dw)/Wd*100,my=y=>(oy+y*dh)/Hd*100;
for(const q of patchSpecs){
q.el.style.clipPath=`ellipse(${(q.rx*dw/Wd*100).toFixed(2)}% ${(q.ry*dh/Hd*100).toFixed(2)}% at ${mx(q.cx).toFixed(2)}% ${my(q.cy).toFixed(2)}%)`;
q.el.style.transformOrigin=`${mx(q.ox).toFixed(2)}% ${my(q.oy).toFixed(2)}%`;
}
const poly="polygon("+windowPoly.map(([x,y])=>mx(x).toFixed(2)+"% "+my(y).toFixed(2)+"%").join(",")+")";
cv.style.clipPath=poly;tint.style.clipPath=poly;
steams.forEach((st,i)=>{st.style.left=mx(.337+i*.008)+"%";st.style.top=my(.76)+"%";});
}
layoutStage();
compact.addEventListener("change",async e=>{
 mobile=e.matches;img=imgName();
 size();layoutStage();buildParticles();
 const path="top/assets/"+img+(mobile?"-mobile":"-wide")+".webp.b64.txt";
 try{
   const u=await loadB64(path);
   const probe=new Image();probe.src=u;await decodeImg(probe);
   if(mobile===e.matches) base.src=u;
 }catch{}
});
addEventListener("resize",()=>{size();layoutStage();});

/* --- 気象 (Worker共有キャッシュ経由。失敗時は季節・時間帯のみ) --- */
let weather={condition:"none",wind:0};
const condJa={clear:"快晴",sunny:"晴れ",cloudy:"曇り",rain:"雨",heavyrain:"大雨",snow:"雪",heavysnow:"大雪",blizzard:"吹雪",fog:"霧",aftersnow:"雪のあと"};
function applyWeather(w){
if(!w||!condJa[w.condition])return;
weather=w;weatherApplied=true;
renderMeta("札幌 "+condJa[w.condition]+(w.temp!=null?" "+Math.round(w.temp)+"℃":""));
if(w.temp!=null)mercury.style.width=Math.max(4,Math.min(100,(w.temp+15)/50*100))+"%";
if(w.condition==="rain"||w.condition==="heavyrain"){if(season==="summer"&&pose!=="sleep")pose="doze";}
if(w.condition==="snow"||w.condition==="heavysnow"||w.condition==="blizzard"){if(pose==="awake")gazeWindow=true;}
buildParticles();recommend(w.condition);
}
fetch("https://nekojiro-research-search.conf-uyy.workers.dev/weather",{credentials:"omit",referrerPolicy:"no-referrer"})
.then(r=>r.ok?r.json():null).then(applyWeather).catch(()=>{});

/* --- 粒子 (窓外クリップ済みCanvas) --- */
let parts=[],drops=[],gazeWindow=false;
function buildParticles(){
const conf={rain:{n:220,wind:.3},heavyrain:{n:380,wind:.5},snow:{n:150,wind:.25},
heavysnow:{n:320,wind:.5},blizzard:{n:440,wind:2.6}}[weather.condition]||{n:0,wind:0};
const windMs=weather.wind||0;
conf.wind=conf.wind+Math.min(2.2,windMs*.12)*(weather.windDir!=null&&weather.windDir>180&&weather.windDir<360?-1:1);
const density=Math.round(conf.n*(mobile?.45:1)*(lowEnd?.4:1));
parts=Array.from({length:density},()=>({x:.555+Math.random()*.345,y:Math.random()*.62,z:.25+Math.random()*.75,ph:Math.random()*6.28}));
drops=(weather.condition==="rain"||weather.condition==="heavyrain")
?Array.from({length:mobile?16:34},()=>({x:.565+Math.random()*.33,y:Math.random()*.52,r:.8+Math.random()*1.8,s:.008+Math.random()*.02})):[];
weather._conf=conf;
}
buildParticles();

/* --- 動作スケジュール (自然な不規則間隔) --- */
const t0=performance.now()/1000;
let earAt=t0+18+Math.random()*30,earStart=-9,earSide=0;
let gazeAt=t0+12+Math.random()*18,gazeStart=-9;
let tailAt=t0+25+Math.random()*35,tailStart=-9;
let enabled=!reduced&&!saveData,visible=true,inView=true;
const pulse=(t,s,d)=>{const u=(t-s)/d;return u<0||u>1?0:Math.sin(u*Math.PI);};
/* 柔らかい雪片スプライト (人工的な白丸を避ける) */
const flake=(()=>{const c=document.createElement("canvas");c.width=c.height=64;
const g=c.getContext("2d"),gr=g.createRadialGradient(32,32,0,32,32,32);
gr.addColorStop(0,"rgba(255,255,255,.95)");gr.addColorStop(.45,"rgba(255,255,255,.55)");
gr.addColorStop(1,"rgba(255,255,255,0)");g.fillStyle=gr;g.fillRect(0,0,64,64);return c;})();
function drawWeather(t,dt){
ctx.clearRect(0,0,W,H);
const conf=weather._conf;if(!conf||!conf.n)return;
const wind=conf.wind*(1+.35*Math.sin(t*.37)),rain=weather.condition.includes("rain");
if(rain){
for(const p of parts){p.y+=dt*(.5+.55*p.z);p.x+=dt*wind*.025;
if(p.y>.64){p.y=-.02;p.x=.555+Math.random()*.345;}
const x=p.x*W,y=p.y*H,l=(7+15*p.z)*(H/640);
ctx.strokeStyle=`rgba(205,225,245,${.18+.34*p.z})`;
ctx.lineWidth=Math.max(.7,(W/1400)*p.z);ctx.beginPath();
ctx.moveTo(x,y);ctx.lineTo(x-wind*1.6,y+l);ctx.stroke();}
for(const d of drops){d.y+=dt*d.s;if(d.y>.56){d.y=Math.random()*.08;d.x=.565+Math.random()*.33;}
ctx.fillStyle="rgba(220,235,250,.5)";ctx.beginPath();ctx.arc(d.x*W,d.y*H,d.r*(W/1280+.35),0,6.29);ctx.fill();}
}else{
for(const p of parts){p.y+=dt*(.024+.052*p.z)*(weather.condition==="blizzard"?1.8:1);
p.x+=dt*(wind*.032*p.z)+Math.sin(t*1.15+p.ph)*dt*(.004+.008*p.z);
if(p.y>.64){p.y=-.02;p.x=.555+Math.random()*.345;}
if(p.x>.915)p.x=.56;if(p.x<.545)p.x=.90;
const s=(2+7*p.z*p.z)*Math.min(1.35,W/1600+.32);
ctx.globalAlpha=.23+.53*p.z;
ctx.drawImage(flake,p.x*W-s/2,p.y*H-s/2,s,s);}
ctx.globalAlpha=1;
}
if(weather.condition==="fog"){ctx.fillStyle="rgba(230,235,238,.16)";ctx.fillRect(W*.555,0,W*.35,H*.60);}
}
function drawCat(t){
if(mobile)return;
const sleep=pose==="sleep";
const period=sleep?4.6:3.6,br=Math.sin((t-t0)/period*6.283);
torso.style.transform=`translateY(${(-br*(sleep?2.6:1.7)).toFixed(2)}px) scaleY(${(1+br*.012).toFixed(4)})`;
if(t>=earAt){earStart=t;earSide=Math.random()<.5?0:1;
earAt=t+(weather.condition==="blizzard"?10+Math.random()*20:20+Math.random()*40);}
const ep=pulse(t,earStart,.42);
earL.style.transform=earSide===0?`rotate(${(-ep*4.5).toFixed(2)}deg)`:"";
earR.style.transform=earSide===1?`rotate(${(ep*4).toFixed(2)}deg)`:"";
if(t>=gazeAt){gazeStart=t;gazeAt=t+14+Math.random()*20;}
const gp=pulse(t,gazeStart,3.2),gx=(gazeWindow?2.2:-1.4)*gp,gy=-.8*gp;
eyeL.style.transform=eyeR.style.transform=sleep?"":`translate(${gx.toFixed(2)}px,${gy.toFixed(2)}px)`;
if(t>=tailAt){tailStart=t;tailAt=t+25+Math.random()*35;}
const tp=pulse(t,tailStart,1.6);
tail.style.transform=`rotate(${(Math.sin((t-tailStart)*7)*tp*2.4).toFixed(2)}deg)`;
lantern.style.opacity=(phase==="night"||phase==="evening"?.55:.35)+.08*Math.sin(t*7.3)+.05*Math.sin(t*13.7);
steams.forEach((s,i)=>{const u=((t*.14)+i*.5)%1;
s.style.opacity=lowEnd||season==="summer"?0:(Math.sin(u*Math.PI)*.5).toFixed(3);
s.style.transform=`translateY(${(-u*46).toFixed(1)}px) translateX(${(Math.sin(u*9+i)*5).toFixed(1)}px) scale(${1+u*.8})`;});
}
let last=performance.now();
function loop(){
requestAnimationFrame(loop);
const t=performance.now()/1000,dt=Math.min(.05,(performance.now()-last)/1000);last=performance.now();
if(!(enabled&&visible&&inView))return;
drawWeather(t,dt);drawCat(t);if(!mobile)drawClock();
}
requestAnimationFrame(loop);
new IntersectionObserver(e=>{inView=e[0].isIntersecting;},{threshold:.05}).observe(stage);
document.addEventListener("visibilitychange",()=>{visible=!document.hidden;});
const btn=$("#motion-toggle");
function syncBtn(){if(!btn)return;btn.textContent=enabled?"動きを止める":"動きを再開する";btn.setAttribute("aria-pressed",String(!enabled));}
if(btn)btn.addEventListener("click",()=>{enabled=!enabled;syncBtn();});
syncBtn();

/* --- 季節の巻頭 (実在記事) --- */
const covers={
spring:{img:"cover-spring",href:"research/archives/managed-ld-16259594.html",k:"春の巻頭",
title:"除雪した雪は、春までどこに置いている？",desc:"札幌市の雪堆積場と、都市から雪を運び出す仕事。雪解けの季節に読み返したい一本。"},
summer:{img:"cover-summer",href:"research/archives/managed-ld-16183117.html",k:"夏の巻頭",
title:"夏でも氷があるのはなぜ？",desc:"札幌のカーリング場を支える前川製作所の製氷設備。暑い日に、氷の裏側を。"},
autumn:{img:"cover-autumn",href:"research/archives/14723184.html",k:"秋の巻頭",
title:"宮沢賢治、生前に出せた本は2冊だけだった",desc:"読書の季節に。国民的作家の、生前の出版事情を読み直す。"},
winter:{img:"cover-winter",href:"research/archives/managed-ld-16182816-r2.html",k:"冬の巻頭",
title:"除雪車はどうやって道路の雪を遠くへ飛ばす？",desc:"北海道の雪を飛ばすロータリ除雪車と、NICHIJOがつくる機械。朝にはもう道が通れる。"}};
const cover=covers[season],coverEl=$("#season-cover");
if(coverEl&&cover){
loadB64("top/assets/"+cover.img+".webp.b64.txt").then(u=>{coverEl.querySelector("img").src=u;}).catch(()=>{});
coverEl.querySelector(".eyebrow").textContent=cover.k;
const a=coverEl.querySelector("h3 a");a.href=cover.href;a.textContent=cover.title;
coverEl.querySelector("p.desc").textContent=cover.desc;
coverEl.querySelector("a.go").href=cover.href;
}

/* --- 各サイトの自動更新連携 (失敗時は静的表示のまま) ---
   掲示板は固定カタログにライブAPIの公開スレを重ねる(掲示板本体と同じ方式)。
   音楽はWorkerの気分推薦(登録全曲が対象)を使い、曲へ直接リンクする。
   季節巻頭と天候推薦は記事の題名・語彙・テーマで採点して選ぶ。 */
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const cleanTitle=t=>t.replace(/^【([^】]*)】/,"$1").replace(/^\[([^\]]*)\]/,"$1");
let latestArticle=null,latestThread=null,latestTrack=null,allArticles=null,coverHref=cover.href;
const trackHref=t=>t.sp?"https://open.spotify.com/track/"+t.sp:"music/";
/* 最近の更新は行ごとに差し替える。全体を作り直すと#weather-pickが消え、
   到着のたびに全行が再描画されてちらつくため */
function setUpdateRow(key,srcLabel,href,title,when){
const ul=$("#recent-updates");if(!ul)return;
let li=ul.querySelector('li[data-update-key="'+key+'"]');
if(!li){li=document.createElement("li");li.dataset.updateKey=key;
const wp=$("#weather-pick");ul.insertBefore(li,wp&&wp.parentNode===ul?wp:null);}
const html=`<span class="src">${esc(srcLabel)}</span><a href="${esc(href)}">${esc(title)}</a>${when?`<span class="when">${esc(when)}</span>`:""}`;
if(li.dataset.rendered!==html){li.dataset.rendered=html;li.innerHTML=html;}
li.hidden=false;
}
function renderUpdates(){
if(latestArticle)setUpdateRow("article","調査室",latestArticle.href,cleanTitle(latestArticle.title),"");
if(latestThread)setUpdateRow("thread","掲示板","board/?thread="+latestThread.id,latestThread.title,
  (latestThread.date||"")+(latestThread.responses!=null?"・"+latestThread.responses+"レス":""));
if(latestTrack)setUpdateRow("track","TSUKASA MUSIC",trackHref(latestTrack),latestTrack.title+"／"+latestTrack.artist,"");
}
const seasonKw={spring:["春","桜","雪解け","新生活","卒業","入学","花粉","ゴールデンウィーク"],
summer:["夏","暑","氷","海","祭","花火","冷","熱中症","梅雨","七夕"],
autumn:["秋","紅葉","読書","月","収穫","文化祭","ハロウィン","栗","芋"],
winter:["冬","雪","除雪","クリスマス","年末","正月","年越し","寒","暖房","こたつ"]};
function articleScore(a,kws){
let sc=0;const title=a.title||"";
for(const kw of kws){if(title.includes(kw))sc+=6;
  for(const g of a.g||[])if(g.includes(kw))sc+=4;
  for(const [w,v] of Object.entries(a.v||{}))if(w.includes(kw))sc+=Math.min(3,v);}
return sc;
}
function pickSeasonCover(){
if(!coverEl||!allArticles)return;
const pool=allArticles.map(a=>({a,sc:articleScore(a,seasonKw[season])}))
  .filter(x=>x.sc>0&&x.a.href!==latestArticle?.href)
  .sort((x,y)=>y.sc-x.sc).slice(0,8);
if(!pool.length)return;
/* 週替わりで回し、同じ記事が季節中ずっと固定されないようにする */
const week=Math.floor(Date.now()/(7*864e5));
const hit=pool[week%pool.length].a;
coverHref=hit.href;
const a=coverEl.querySelector("h3 a");a.href=hit.href;a.textContent=cleanTitle(hit.title);
const terms=Object.keys(hit.v||{}).slice(0,4).join("・");
coverEl.querySelector("p.desc").textContent=(hit.g?.length?hit.g.join("／")+"。":"")+(terms?terms+"をめぐる調査記録。":"");
coverEl.querySelector("a.go").href=hit.href;
}
function recommend(cond){
const el=$("#weather-pick");if(!el||!allArticles)return;
const kw={snow:["雪","除雪","冬"],heavysnow:["雪","除雪","冬"],blizzard:["雪","吹雪","冬"],
rain:["雨","傘","梅雨"],heavyrain:["雨","傘","洪水"],fog:["霧","視界"],clear:["空","星"],sunny:["空","太陽"]}[cond];
if(!kw)return;
const hit=allArticles.map(a=>({a,sc:articleScore(a,kw)}))
  .filter(x=>x.sc>0&&x.a.href!==coverHref&&x.a.href!==latestArticle?.href)
  .sort((x,y)=>y.sc-x.sc)[0]?.a;
if(!hit)return;
if(el.dataset.href===hit.href&&!el.hidden)return;
el.dataset.href=hit.href;
el.innerHTML=`<span class="src">いまの札幌に</span><a href="${esc(hit.href)}">${esc(cleanTitle(hit.title))}</a>`;
el.hidden=false;
}
const lazyImgs=document.querySelectorAll("img[data-b64]");
const io=new IntersectionObserver(es=>{for(const e of es){if(e.isIntersecting){
  io.unobserve(e.target);
  loadB64(e.target.dataset.b64).then(u=>{e.target.src=u;}).catch(()=>{});}}},{rootMargin:"300px"});
lazyImgs.forEach(i=>io.observe(i));
const idle=window.requestIdleCallback||(f=>setTimeout(f,600));
idle(()=>{
fetch("research/knowledge-light.json").then(r=>r.json()).then(d=>{
allArticles=Object.entries(d).map(([k,v])=>({href:"research/archives/"+k,title:v.t,g:v.g||[],v:v.v||{}}));
latestArticle=allArticles[0];
const ul=$("#new-articles");
if(ul)ul.innerHTML=allArticles.slice(0,5).map(a=>
`<li><a href="${esc(a.href)}">${esc(cleanTitle(a.title))}</a></li>`).join("");
pickSeasonCover();renderUpdates();recommend(weather.condition);
}).catch(()=>{});
Promise.allSettled([
fetch("board/catalog.json").then(r=>r.json()),
fetch("board/posting.json",{cache:"no-store"}).then(r=>r.json())
  .then(c=>fetch(c.api+"/api/content/list?site=board",{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer"}))
  .then(r=>r.ok?r.json():null)
]).then(([cat,live])=>{
const map=new Map();
if(cat.status==="fulfilled")for(const t of cat.value.threads)map.set(String(t.id),t);
if(live.status==="fulfilled"&&live.value)for(const d of live.value.articles){
  if(d.status!=="published"){map.delete(String(d.id));continue;}
  const old=map.get(String(d.id))||{};
  map.set(String(d.id),{...old,id:Number(d.id),title:d.title,category:d.category,
    category_name:d.category_name,publishedAt:d.publishedAt,
    date:(d.publishedAt||"").slice(5,10).replace("-","/")});
}
const threads=[...map.values()]
  .sort((a,b)=>(b.publishedAt||"").localeCompare(a.publishedAt||"")||b.id-a.id);
if(!threads.length)return;
latestThread=threads[0];
const ul=$("#board-latest");
if(ul)ul.innerHTML=threads.slice(0,5).map(t=>
`<li><a href="board/?thread=${t.id}">${esc(t.title)}</a><span class="meta">${esc(t.category_name||"")}・${esc(t.date||"")}${t.responses!=null?"・"+t.responses+"レス":""}</span></li>`).join("");
renderUpdates();
}).catch(()=>{});
const mood={spring:"春の朝に爽やかに聴く曲",summer:"夏の昼に爽やかに聴く曲",
autumn:"秋の夕暮れにしっとり聴く曲",winter:"雪の夜に静かに聴く曲"}[season];
const weatherMood={rain:"雨の日にカフェで聴く曲",heavyrain:"雨の夜に静かに聴く曲",
snow:"雪の日に静かに聴く曲",heavysnow:"雪の夜に静かに聴く曲",blizzard:"吹雪の夜に暖かい部屋で聴く曲"}[weather.condition];
fetch("https://nekojiro-music-search.conf-uyy.workers.dev/search?neko_measure=off",
{method:"POST",credentials:"omit",referrerPolicy:"no-referrer",
 headers:{"Content-Type":"application/json"},
 body:JSON.stringify({q:weatherMood||mood,measure:false})})
.then(r=>r.ok?r.json():null).then(d=>{
const items=(d?.items||[]).filter(t=>t.title&&t.artist);
if(!items.length)throw 0;
latestTrack=items[0];
const ul=$("#music-picks");
if(ul)ul.innerHTML=items.slice(0,5).map(t=>
`<li><a href="${esc(trackHref(t))}">${esc(t.title)}</a><span class="meta">${esc(t.artist)}</span></li>`).join("");
renderUpdates();
}).catch(()=>{
fetch("music/tracks.json").then(r=>r.json()).then(d=>{
latestTrack=d[0];
const ul=$("#music-picks");
if(ul)ul.innerHTML=d.slice(0,5).map(t=>
`<li><a href="${esc(trackHref(t))}">${esc(t.title)}</a><span class="meta">${esc(t.artist)}</span></li>`).join("");
renderUpdates();
}).catch(()=>{});
});
});
})();
