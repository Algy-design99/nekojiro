import fs from 'node:fs';
import {audit} from './quality.mjs';
const [dir,out=dir]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const path=out+'/quality-state.json',previous=fs.existsSync(path)?read(path):null;
const boards={gh:read(dir+'/gh.json'),fc:read(dir+'/fc.json')};
const result=audit(boards,(s,id)=>{
 const file=(s==='gh'?'content/board/':(process.argv[4]||dir)+'/')+id+'.json';
 return read(file).body??null;
},previous);
const {stats,paired,converted,next,changes}=result;
const lines=['# 猫じろう掲示板 品質監査','',new Date().toISOString(),''];
const refresh=(process.argv[4]||dir)+'/refresh.json';
if(fs.existsSync(refresh))lines.push('FC2 取得状況　'+JSON.stringify(read(refresh)),'');
for(const [s,v] of Object.entries(stats)){
 lines.push('## '+(s==='gh'?'GitHub':'FC2'),'',
 v.threads+'スレッド、'+v.replies+'レス、'+v.refs+'件の返信参照。', '',
 '元HTMLあり '+v.raw+'件、解析済みデータのみ '+(v.threads-v.raw)+'件。削除表示 '+v.deleted+'件は空欄から除外。','');
}
lines.push('同名 '+paired+'組。表記やリンクの変換で一致 '+converted+'組。片方だけの掲載は欠落に含めない。','',
 '## 前回との差分','',changes?'追加 '+changes.added.length+'、一覧から離脱 '+changes.removed.length+'、変更 '+(previous.markupHashes?changes.changed.length:'形式移行のため未判定')+'、新規指摘 '+changes.found.length+'、今回検出なし '+changes.cleared.length:'初回基準を保存。前回との差分は未判定。','');
if(changes)for(const k of ['added','removed','changed'])if(changes[k].length)lines.push(k+' '+changes[k].join('、'),'');
lines.push('## 要確認 '+next.issues.length+'件','','取得制約の記載は出典不足を意味しない。真偽や著作権、外部リンクの現在の有効性は自動判定の対象外。','','|状態|版|ID|レス|項目|比較先|','|---|---|---|---|---|---|');
const row=(x,state)=>lines.push('|'+[state,x.site,x.id,x.no||'ー',x.code,x.other].join('|')+'|');
for(const x of next.issues)row(x,!changes?'初回':changes.found.includes(x)?'新規':'継続');
for(const x of changes?.cleared||[])row(x,'今回検出なし');
const md=lines.join('\n')+'\n';
fs.writeFileSync(out+'/quality.md',md);
fs.writeFileSync(out+'/quality.json',JSON.stringify(result,null,2));
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,md.slice(0,160000));
fs.writeFileSync(path,JSON.stringify(next));
console.log(stats,paired,converted,Object.fromEntries([...new Set(next.issues.map(x=>x.code))].map(k=>[k,next.issues.filter(x=>x.code===k).length])));
