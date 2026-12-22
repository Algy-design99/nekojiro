// Prototype-roulette structure (原型ルーレット型).
//
// Principle: prevent drifted material from walking off on its own.
// The prototype is not zero: a configured state is defined as 100.
//   core_fact        research-room primary information (does not move)
//   learner_persona  one fixed learner resident (base stance/knowledge)
// Roulette draws 9 other residents (voice archetypes) per thread and
// shifts the angle; the derivative conversation may wander, but each
// stage is measured against the prototype (distance from 100) and
// pulled back when it drifts too far. Essence extraction returns only
// phrasing and viewpoints to the prototype — never facts — so a wrong
// "fact" learned in a thread cannot contaminate the next one. The
// learner memo is internal handover data, never shown in the thread.
import {drawVoices} from './voices.mjs';

export const baseState=100;
export const learnerPersona={
 symbol:'L',name:'学習者役',
 stance:'素直に疑問を持ち、根拠を確かめたい。知らないことは知らないと言う',
 baseKnowledge:'一般常識レベル（100）',
};
const hashOf=s=>{let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0};

// Core facts: only what the source actually states (headline, quoted
// subject, numbers with units). This is the anchor; residents may
// react to it but may not move it.
export function coreFacts(headline,excerpt=''){
 const text=headline+'\n'+excerpt;
 const subject=headline.match(/「([^「」]{2,38})」/)?.[1]||'';
 const numbers=[...new Set(text.match(/\d[\d,]*\.?\d*\s*(?:円|万本|万人|年|月|日|％|%|倍|kg|g|mm|cm|m|GB|TB|時間|分)/g)||[])].slice(0,8);
 return {subject,numbers,headline};
}
const anglePairs=[
 ['コスト重視','安全性重視'],['懐かしさ','今の生活との差'],
 ['値段','置き場所'],['性能','維持の手間'],['欲しい側','見送る側'],
];
// Roulette: fixed learner + 9 drawn voices + one angle shift.
export function roulette(headline,topicType='general'){
 const voices=drawVoices(headline,9,topicType);
 const angle=anglePairs[hashOf(headline)%anglePairs.length];
 return {base_state:baseState,learner:learnerPersona,voices,angle_shift:angle};
}
export function prototypeDirection(headline,topicType,essence){
 const r=roulette(headline,topicType);
 const memo=essence?.memo?.length?`学習者の前回メモ（言い回し・視点のみ。事実として扱わない）：${essence.memo.join('／')}。`:'';
 return {
  roulette:r,
  text:`原型（基準100）：事実は見出しと資料だけが正で、住人の発言で事実を動かさない。学習者役${r.learner.symbol}は固定で「${r.learner.stance}」。残り9人は抽選された声で、属性は名乗らず視点と口調から滲むだけ。対立軸は「${r.angle_shift[0]}」対「${r.angle_shift[1]}」。派生が原型から離れすぎたら（質問連打・言い換え・全員好意的）、次のレスで原型の一点（値段・置き場所・昔との差）へ戻す。${memo}`,
 };
}
const bareOf=b=>b.replace(/^(?:>>\d+\s*)+/,'').trim();
// Distance from the prototype (100). 0 = on the prototype; larger =
// drifted. Used to decide return-to-origin and to screen before
// spending on continuations, instead of retrying a whole thread.
export function drift(bodies,core){
 const n=bodies.length||1,bare=bodies.map(bareOf);
 const rate=re=>bare.filter(b=>re.test(b)).length/n;
 const questions=rate(/[?？]|どうなった|いくら/);
 const paraphrase=rate(/って/);
 const positive=bare.filter(b=>/いいね|嬉しい|楽しみ|便利|可愛い|魅力|面白い|新しい|欲しい/.test(b)).length;
 const negative=bare.filter(b=>/高い|無理|微妙|しんど|忘れ|置き場所|見送|困|面倒|だろ|なんだよ|かよ|要らん|いらん/.test(b)).length;
 const anchors=bodies.filter(b=>/>>\d+/.test(b)).length/n;
 const ends=new Map();
 for(const b of bare){const e=b.replace(/[。!！?？]+$/,'').slice(-3);if(/[ぁ-ん]$/.test(e))ends.set(e,(ends.get(e)||0)+1)}
 const ending=Math.max(0,...ends.values())/n;
 // Invented numbers: figures in posts that the core does not contain.
 const coreNums=new Set((core?.numbers||[]).map(s=>s.replace(/[^\d.]/g,'')));
 let invented=0;
 for(const b of bare)for(const m of b.matchAll(/\d[\d,]*\.?\d*\s*(?:円|万本|万人|％|%|倍)/g))
  if(!coreNums.has(m[0].replace(/[^\d.]/g,'')))invented++;
 let distance=0;
 if(questions>0.15)distance+=(questions-0.15)*120;
 if(paraphrase>0.25)distance+=(paraphrase-0.25)*80;
 if(positive>=3&&negative<n*0.08)distance+=25;
 if(anchors<0.15)distance+=(0.15-anchors)*100;
 if(ending>0.3)distance+=(ending-0.3)*60;
 distance+=Math.min(20,invented*5);
 return {distance:Math.round(distance),questions,paraphrase,positive,negative,anchors,ending,invented};
}
export const driftLimit=30;
// Essence extraction: phrasing/viewpoints only. Any line carrying a
// number or a factual claim is excluded, so facts never flow back.
export function extractEssence(bodies){
 const memo=[];
 for(const b of bodies){
  const s=bareOf(b);
  if(s.length<6||s.length>42)continue;
  if(/\d|円|発売|配信|公式|発表/.test(s))continue;
  if(!/置き場所|昔|実家|忘れ|腰|棚|部屋|家族|仕事|給料|雪|雨|通勤|積み|見送|様子見/.test(s))continue;
  if(memo.some(m=>m.slice(0,6)===s.slice(0,6)))continue;
  memo.push(s);
  if(memo.length>=3)break;
 }
 return {memo,at:Date.now()};
}
