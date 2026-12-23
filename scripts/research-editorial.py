"""Read-only incremental article checks, using only the standard library."""
from pathlib import Path
from html.parser import HTMLParser
from collections import Counter
from urllib.parse import unquote
import argparse, csv, hashlib, json, re, time, urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
BASE = Path(__file__).resolve().parents[1]/'research'
BLOG = 'https://animer0n.blog.jp/'
VERSION = hashlib.sha256(Path(__file__).read_bytes()).hexdigest()[:16]
def sha(s):
    return hashlib.sha256(s.encode()).hexdigest()

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids=Counter()
        self.jumps=[]
        self.text=[]
        self.links=[]
        self.heading=[]
        self.h1=False
        self.images=0
        self.missing=0
        self.hidden=[]
        self.depth=0
        self.found=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if a.get('id'): self.ids[a['id']]+=1
        if tag=='h1': self.h1=True
        if not self.depth:
            if a.get('itemprop')!='articleBody': return
            self.found=True
            self.container=tag
            self.depth=1
        elif tag==self.container: self.depth+=1
        if tag in ('style','script','pre','code','noscript','aside'): self.hidden.append(tag)
        if self.hidden:return
        if tag=='img':
            self.images+=1
            if not (a.get('src') or a.get('data-src')):self.missing+=1
        if tag=='a':
            u=a.get('href') or ''
            if u.startswith('#') and len(u)>1:self.jumps.append(unquote(u[1:]))
            elif u.startswith(('https://','http://')) and not re.search(r'blogimg|amazon|amzn|rakuten|algy-design99|animer0n|note\.com|a8\.net|st-note',u):self.links.append(u)
    def handle_endtag(self,tag):
        if tag=='h1':self.h1=False
        if self.hidden and tag==self.hidden[-1]:self.hidden.pop()
        if self.depth and tag==self.container:self.depth-=1
    def handle_data(self,t):
        if self.h1:self.heading.append(t)
        if self.depth and not self.hidden:self.text.append(t)
def inspect(s):
    p=Page();p.feed(s);p.close()
    t=' '.join(' '.join(p.text).split())
    if not p.found or not t:raise ValueError('本文未取得')
    bad=[k for k in p.jumps if p.ids[k]!=1]
    flags=[]
    if bad:flags.append('目次・ページ内リンク')
    if p.missing:flags.append('画像URLなし')
    if re.search(r'\*\*[^*\n]{1,150}\*\*',t):flags.append('星印')
    if re.search(r'冷徹(?:（れいてつ）)?に見限|仕組み化オタク|この魂・大義|見た目はきれいで頭もいい|shadowでも|仕様変更で名称が変わって|やらない奴はバカ',t):flags.append('定型文')
    if re.search(r'turn\d+(?:view|search)\d+|ご依頼の通り|ご指定の形式|生成AIとして|今回の制作ルールどおり|記事仕様で採用された|記事は指定どおり|公開前の未検証原稿|今回の制作では外部資料|\*\*[^*\n]{1,90}\*\*|file:///|挿入画像[①②③]',t):flags.append('制作文言')
    if not p.links and not re.search('参考文献|参考資料|出典|典拠|参照元|参考リンク|参考史料',t):flags.append('出典表示候補')
    return dict(title=''.join(''.join(p.heading).split()),body=sha(re.sub(r'\s+','',t)),imgs=p.images,flags=flags,bad=bad[:8],links=len(p.links))
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):return None
def fetch(rel):
    if not re.fullmatch(r'sitemap\.xml|archives/(?:sitemap_articles_[0-9-]+\.xml|\d+\.html)',rel):raise ValueError('URL')
    url=BLOG+rel+'?neko_measure=off'
    with urllib.request.build_opener(NoRedirect).open(url,timeout=10) as r:
        return r.read(6000000).decode('utf-8-sig')
def sitemap():
    stamps={}
    parts=ET.fromstring(fetch('sitemap.xml')).findall('.//{*}loc')
    for loc in parts:
        m=re.fullmatch(re.escape(BLOG)+r'(archives/sitemap_articles_[0-9-]+\.xml)',loc.text or '')
        if not m:continue
        for item in ET.fromstring(fetch(m[1])).findall('{*}url'):
            hit=re.fullmatch(re.escape(BLOG)+r'archives/(\d+)\.html',item.findtext('{*}loc') or '')
            if hit:stamps[hit[1]]=item.findtext('{*}lastmod') or ''
            if len(stamps)>5000:raise ValueError('catalog too large')
    if not stamps:raise ValueError('empty sitemap')
    return stamps
def row(s,key,prev):
    if key and prev.get('key')==key:return prev,False
    return dict(key=key,**inspect(s)),True
def run(out,prior,full=False,offline=None):
    out.mkdir(exist_ok=True,parents=True)
    prev={}
    if prior.is_file() and not full:
        data=json.loads(prior.read_text('utf8'))
        if data.get('version')==VERSION:prev=data['records']
    records={};changed=set();errors={};pairs={};force=set()
    docs=json.loads((BASE/'knowledge.json').read_text('utf8'))
    for filename,meta in docs.items():
        if not re.fullmatch(r'[-\w]+\.html',filename):raise ValueError('filename')
        i=str(meta.get('ld',''));k='g/'+filename
        if i.isdigit():pairs[k]='l/'+i
        try:
            raw=(BASE/'archives'/filename).read_text('utf8')
            records[k],new=row(raw,sha(raw),prev.get(k,{}))
            if new:
                changed.add(k)
                if not prev.get(k) or prev[k]['body']!=records[k]['body'] or prev[k]['title']!=records[k]['title']:force.add(i)
        except Exception as e:errors[k]=str(e)[:70]
    try:
        if offline:
            stamps={p.stem[1:]:sha(p.read_text('utf8')) for p in offline.glob('l[0-9]*.html')}
        else:stamps=sitemap()
    except Exception as e:
        stamps={};errors['sitemap']=str(e)[:70]
        records.update({k:v for k,v in prev.items() if k.startswith('l/')})
    todo=[]
    for i,stamp in stamps.items():
        k='l/'+i
        if stamp and prev.get(k,{}).get('key')==stamp and i not in force:records[k]=prev[k]
        else:todo.append(i)
    def get(i):
        try:
            k='l/'+i
            if offline:raw=(offline/('l'+i+'.html')).read_text('utf8')
            else:
                time.sleep(.45)
                raw=fetch('archives/'+i+'.html')
            return k,dict(key=stamps[i],**inspect(raw)),None
        except Exception as e:return 'l/'+i,None,str(e)[:70]
    with ThreadPoolExecutor(3) as pool:
        for k,v,e in pool.map(get,todo):
            if e:errors[k]=e
            else:records[k]=v;changed.add(k)
    issues=[]
    for k,v in records.items():
        for label in v['flags']:
            issues.append([k,label,'新規' if label not in prev.get(k,{}).get('flags',[]) else '継続'])
    for g,l in pairs.items():
        if g in records and l in records and 'sitemap' not in errors:
            a,b=records[g],records[l]
            for field,label in [('title','題名差'),('imgs','画像数差'),('body','本文差候補')]:
                if a[field]!=b[field]:issues.append([g,label,'要照合' if g in changed or l in changed else '継続'])
        elif stamps:issues.append([g,'片側未取得',l])
    for k in sorted(set(prev)-set(records)-set(errors)):issues.append([k,'一覧から消失','要確認'])
    for k in sorted(set(records)-set(pairs.values())):
        if k.startswith('l/'):issues.append([k,'ライブドアのみ','要確認'])
    issues.extend([k,'取得失敗',msg]for k,msg in errors.items())
    with (out/'editorial.csv').open('w',encoding='utf-8-sig',newline='')as f:
        csv.writer(f).writerows([['記事','項目','状態']]+issues)
    (out/'editorial.json').write_text(json.dumps(dict(version=VERSION,records=records,errors=errors,changed=sorted(changed)),ensure_ascii=False),'utf8')
    summary=f"本文監査　登録{len(records)}件、今回検査{len(changed)}件、取得失敗{len(errors)}件。差分は editorial.csv を参照。"
    print(summary)
    with (out/'report.md').open('a',encoding='utf8') as f:f.write('\n\n'+summary+'\n')
    if errors:print('::warning::本文の取得に失敗したページがあります。未確認分は次回再取得します。')
    return len(changed)
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('out',type=Path)
    p.add_argument('prior',type=Path)
    p.add_argument('--full',action='store_true')
    p.add_argument('--offline',type=Path)
    a=p.parse_args();run(a.out,a.prior,a.full,a.offline)

