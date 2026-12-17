import {createHash} from 'node:crypto';
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export function audit(boards,raw,previous){
 const issues=[],stats={},hashes={},markupHashes={},titles={},editions={};
 const add=(code,site,id,no=0,other='')=>issues.push({code,site,id,no,other});
 const canonical=(s,site)=>norm(s.replace(/(?:https:\/\/jig0u\.fc2\.net\/blog-entry-(\d+)\.html|\.\/\?thread=(\d+))/g,(m,a,b)=>{
  const title=titles[a?'fc':'gh'].get(a||b);
  return title?'［'+title+'］':m;
 }));
 for(const site of ['gh','fc']){
  titles[site]=new Map(boards[site].map(t=>[t.id,t.title]));
  editions[site]=new Map();
 }
 for(const site of ['gh','fc']){
  const summary=stats[site]={threads:0,replies:0,refs:0,deleted:0,raw:0,sources:0};
  for(const t of boards[site]){
   const {id,title,rows}=t;
   const flag=(code,n=0,other)=>add(code,site,id,n,other);
   const titleKey=norm(title);
   const same=editions[site].get(titleKey);
   if(same)flag(digest(same.rows)===digest(rows)?'タイトル・全レス一致':'同名スレ',0,same.id);
   editions[site].set(titleKey,t);
   const html=raw(site,id);
   hashes[site+'/'+id]=digest([title,rows]);
   if(html!==null)markupHashes[site+'/'+id]=digest(html);
   summary.threads++;summary.replies+=rows.length;
   const numbers=new Set(rows.map(r=>r[0]));
   if(!titleKey||!rows.length||!numbers.has(1))flag('冒頭欠落');
   if(html!==null){
    summary.raw++;
    const markup=html.replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
    const ids=new Set();
    for(const [,v] of markup.matchAll(/\bid=["']res(\d+)["']/gi)){
     const n=Number(v);
     if(ids.has(n))flag('重複アンカー',n);
     ids.add(n);
     if(!numbers.has(n))flag('未収録のレス枠',n);
    }
    for(const n of numbers)if(!ids.has(n))flag('アンカー欠落',n);
   }
   const first=rows[0]?.[2]||'';
   const source=/出典|ソース[：:]|情報源|引用元|NEWS DIG|テレ朝NEWS|日テレNEWS NNN|https?:\/\//i.test(first);
   if(source)summary.sources++;
   if(/(?:記事)?本文.{0,10}(?:取得でき[なずて]|確認でき[なずて]|未確認|閲覧でき[なずて])|アクセスでき[なずて]|blocked by robots/i.test(first)){
    flag(source?'取得制約の記載あり・別出典要確認':'取得制約あり・出典表示要確認',1);
   }else if(!source&&(/【速報】|【訃報】|【地震】/.test(title)||t.board===18&&!/【珍事】/.test(title)))flag('出典表示要確認',1);
   const long=new Map();
   for(const [i,[n,name,text,refs]] of rows.entries()){
    if(n!==1+(rows[i-1]?.[0]||0))flag('レス番号不連続',n);
    if(!text.trim()&&/あぼ[～〜ー]ん|削除済/.test(name)){summary.deleted++;continue}
    if(!text.trim()||!name.trim())flag('本文または名義が空欄',n);
    if(/�|<\/?(?:script|div|span)\b/i.test(text))flag('文字化け・タグ混入候補',n);
    const key=norm(text);
    if(key.length>=90){
     if(long.has(key))flag('長文重複候補',n,String(long.get(key)));
     long.set(key,n);
    }
    for(const to of new Set(refs)){
     summary.refs++;
     if(!numbers.has(to))flag('返信先不在',n,String(to));
     else if(to>=n)flag('自己・未来参照',n,String(to));
    }
    for(const [,a,b] of text.matchAll(/(?:jig0u\.fc2\.net\/blog-entry-(\d+)\.html|[?&]thread=(\d+))/g)){
     if(!titles[a?'fc':'gh'].has(a||b))flag('別スレ参照先要確認',n,a||b);
    }
   }
  }
 }
 let paired=0,converted=0;
 for(const [name,t] of editions.gh){
  const f=editions.fc.get(name);if(!f)continue;
  paired++;
  const compare=(x,site)=>x.rows.map(([n,a,b])=>[n,norm(a),canonical(b,site)]);
  const left=compare(t,'gh'),right=compare(f,'fc');
  if(digest(left)!==digest(right)){
   const i=Array.from({length:Math.max(left.length,right.length)},(_,i)=>i).find(i=>JSON.stringify(left[i])!==JSON.stringify(right[i]));
   const mediaOnly=x=>x.map(([n,a,b])=>[n,a,b.replace(/サイト:(\.\.\/signal\/|https:\/\/ji600news\.fc2\.net\/)/g,'サイト:signal').replace(/画像url:(?:assets\/[a-f0-9]+\.webp|https:\/\/blog-imgs-\d+\.fc2\.com\/[a-z0-9/]+\.png)/gi,'画像url:画像')]);
   add(digest(mediaOnly(left))===digest(mediaOnly(right))?'サイト・画像パス差分':'両版の内容差分','gh',t.id,left[i]?.[0]||right[i][0],f.id);
  }else if(digest(t.rows)!==digest(f.rows))converted++;
 }
 const next={hashes,issues,markupHashes};
 const before=new Set(previous?.issues.map(digest)),after=new Set(issues.map(digest));
 const changes=previous?{
  added:Object.keys(hashes).filter(k=>!previous.hashes[k]),
  removed:Object.keys(previous.hashes).filter(k=>!hashes[k]),
  changed:Object.keys(hashes).filter(k=>previous.markupHashes&&previous.hashes[k]&&
   (previous.hashes[k]!==hashes[k]||(previous.markupHashes[k]&&markupHashes[k]&&previous.markupHashes[k]!==markupHashes[k]))),
  found:issues.filter(x=>!before.has(digest(x))),
  cleared:previous.issues.filter(x=>!after.has(digest(x)))
 }:null;
 return {stats,paired,converted,next,changes};
}
