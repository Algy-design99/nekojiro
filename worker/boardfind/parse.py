"""Build only from published editorial posts. Never access comment fields or reader APIs."""
from pathlib import Path
import json, sys, re, html, gzip, hashlib, unicodedata
from collections import Counter
cache,out=map(Path,sys.argv[1:3])
out.mkdir(parents=True,exist_ok=True)
def read(path):return json.loads(Path(path).read_text(encoding='utf-8-sig'))
def save(name,x): (out/name).write_text(json.dumps(x,ensure_ascii=False,separators=(',',':')),encoding='utf8')
def clean(s):
 s=re.sub(r'<(script|style)\b.*?</\1>','',s,flags=re.S|re.I)
 s=re.sub(r'<br\s*/?>|</(?:p|div|li)>',' ',s,flags=re.I)
 return ' '.join(html.unescape(re.sub(r'<[^>]*>','',s)).split())
def norm(s):return re.sub(r'\s+','',unicodedata.normalize('NFKC',s).lower())
def parse(d,site):
 s=d['body']
 if '&lt;div' in s and 'id=&quot;res' in s:s=html.unescape(s)
 s=re.split(r'<div [^>]*class="fc2_footer',s)[0]
 blocks=re.split(r'<(?:div|article|section)\b[^>]*\bid=["\x27]res(\d+)["\x27][^>]*>',s,flags=re.I)
 rows=[]
 for idx in range(1,len(blocks),2):
  no,part=blocks[idx:idx+2]
  m=re.match(r'\s*(?:<div[^>]*class="[^"]*meta[^"]*"[^>]*>(.*?)</div>|<span[^>]*>(.*?)</span>)',part,re.S)
  meta=clean(m.group(1) or m.group(2)) if m else ''
  name=re.split(r'(?:投稿?日|投稿日|\d{4}[/年-]\d{1,2}|ID:)',meta)[0]
  name=re.sub(r'^\d+\s*(?:名前[：:]?|[：:])?\s*','',name).strip(' ：:')[:60]
  text=clean(part[m.end():] if m else part)
  refs=[int(x) for x in re.findall(r'(?:>>|＞＞)(\d{1,5})',text)]
  if not name and not text:
   print('Skipped incomplete markup',site,d['id'],no)
   continue
  rows.append([int(no),name,text,refs])
 title=html.unescape(d['title']).strip()
 if not rows:raise ValueError((site,d['id'],title,s[:130]))
 return dict(id=str(d['id']),title=title,board=d.get('category'),tags=d.get('tags') or [],rows=rows)
def collect():
 gh=[]
 for t in read('board/catalog.json')['threads']:
  d=read(t['contentPath'])
  if d.get('status')=='published':gh.append(parse(d,'gh'))
 fc=[]
 for key,title in read(cache/'list.json'):
  p=cache/(key+'.json')
  if not p.exists() and '--partial' in sys.argv:continue
  d=read(p)
  assert str(d['id'])==key and title==d['title']
  fc.append(d['parsed'] if 'parsed' in d else parse(d,'fc'))
 return gh,fc
gh,fc=collect()
report={}
for site,items in [('gh',gh),('fc',fc)]:
 assert len(set(d['id'] for d in items))==len(items)
 rows=[r for t in items for r in t['rows']]
 report[site]=dict(threads=len(items),posts=len(rows),links=sum(len(r[3]) for r in rows),blank=sum(not r[2] for r in rows),noName=sum(not r[1] for r in rows),nonUnique=[d['id'] for d in items if len(set(x[0] for x in d['rows']))!=len(d['rows'])])
 if report[site]['nonUnique']:raise ValueError('Duplicate reply number')
 save(site+'.json',items)
 if site=='fc' and '--seed' in sys.argv:
  titles=dict(read(cache/'list.json'))
  Path('worker/boardfind/initial.gz').write_bytes(gzip.compress(json.dumps([dict(id=d['id'],title=titles[d['id']],parsed=d) for d in items],ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
print(report)
save('structure.json',report)
docs=[];seen={}
for site,items in [('gh',gh),('fc',fc)]:
 for t in items:
  key=hashlib.sha256((norm(t['title'])+str([(n,norm(a),norm(b)) for n,a,b,_ in t['rows']])).encode()).hexdigest()
  if key not in seen or site in seen[key]:
   seen[key]={'title':t['title'],'tags':t['tags'],'board':t['board'],'rows':[[n,a,b] for n,a,b,_ in t['rows']]}
   docs.append(seen[key])
  seen[key][site]=t['id']
save('docs.json',docs)
print('documents',len(docs),'compressed',len(gzip.compress((out/'docs.json').read_bytes())))

