from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import quote, urljoin
import json,gzip,re,html,datetime,hashlib
from email.utils import format_datetime

ROOT=Path('.')
SITES={'work':'しごとの整理室','living':'間と日々','food':'匙とひと息','travel':'まちの余白','craft':'手のあと'}
VOID={'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}
class Parts(HTMLParser):
 def __init__(self,s):
  super().__init__(convert_charrefs=False);self.s=s;self.lines=[0]+[m.end()for m in re.finditer('\n',s)];self.stack=[];self.nodes=[];self.feed(s)
 def pos(self):a,b=self.getpos();return self.lines[a-1]+b
 def handle_starttag(self,t,a):
  if t not in VOID:self.stack.append((t,dict(a),self.pos(),self.pos()+len(self.get_starttag_text())))
 def handle_startendtag(self,t,a):pass
 def handle_endtag(self,t):
  for i in range(len(self.stack)-1,-1,-1):
   if self.stack[i][0]==t:
    for tag,attrs,start,inner in self.stack[i:]:self.nodes.append({'tag':tag,'attrs':attrs,'start':start,'inner':inner,'endinner':self.pos(),'end':self.pos()+len(t)+3})
    self.stack=self.stack[:i];break
 def find(self,name,value):return min((x for x in self.nodes if value in x['attrs'].get(name,'').split()),key=lambda x:x['start'])
 def inside(self,node):return self.s[node['inner']:node['endinner']]
 def replace(self,node,value):return self.s[:node['inner']]+value+self.s[node['endinner']:]

BASE='https://algy-design99.github.io/nekojiro/'
def strip_seo_meta(page):
 # Templates are copied from real articles; their description/canonical/OGP
 # must never leak into generated pages (duplicate canonical pointing at the
 # template article would let search engines fold every article into it).
 page=re.sub(r'<meta\s+(?:name="(?:description|twitter:[^"]*)"|property="og:[^"]*")[^>]*>','',page)
 page=re.sub(r'<link\s+rel="canonical"[^>]*>','',page)
 page=re.sub(r'<script type="application/ld\+json" data-seo-jsonld>[\s\S]*?</script>','',page)
 return page
def jsonld_script(graph):
 data=json.dumps({'@context':'https://schema.org','@graph':graph},ensure_ascii=False,separators=(',',':')).replace('</','<\\/')
 return f'<script type="application/ld+json" data-seo-jsonld>{data}</script>'
def article_jsonld(url,title,description,image,section,site_name,site_url,published=None,modified=None):
 article={'@type':'Article','@id':url+'#article','headline':title,'description':description,
  'image':[image],'inLanguage':'ja','mainEntityOfPage':{'@type':'WebPage','@id':url},
  'author':{'@type':'Person','name':'猫じろう','url':BASE},
  'publisher':{'@type':'Organization','name':site_name,'url':site_url,
   'logo':{'@type':'ImageObject','url':BASE+'nekojiro-banner.webp'}}}
 if section:article['articleSection']=section
 if published:article['datePublished']=published
 if modified:article['dateModified']=modified
 crumbs={'@type':'BreadcrumbList','itemListElement':[
  {'@type':'ListItem','position':1,'name':'猫じろう','item':BASE},
  {'@type':'ListItem','position':2,'name':site_name,'item':site_url},
  {'@type':'ListItem','position':3,'name':title,'item':url}]}
 return jsonld_script([article,crumbs])
# --- Discovery assets (RSS/Atom, llms.txt, OpenSearch, security.txt) ---
# Generated here so every article publish refreshes them; never hand-edit the
# outputs. Contact stays the public contact page: no personal email anywhere.
CONTACT_URL=BASE+'portfolio/contact/'
RESEARCH_URL=BASE+'research/'
FEED_LIMIT=50
def parse_instant(value):
 if not value:return None
 try:
  parsed=datetime.datetime.fromisoformat(str(value).replace('Z','+00:00'))
 except ValueError:
  return None
 if parsed.tzinfo is None:parsed=parsed.replace(tzinfo=datetime.timezone(datetime.timedelta(hours=9)))
 return parsed
def xml_text(value):
 return html.escape(re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]','',str(value or '')),quote=False)
def write_discovery_assets(entries):
 seen=set();unique=[]
 for entry in sorted(entries,key=lambda e:e['published'],reverse=True):
  if entry['url'] in seen:continue
  seen.add(entry['url']);unique.append(entry)
 latest=unique[:FEED_LIMIT]
 updated=latest[0]['published'] if latest else datetime.datetime.now(datetime.timezone.utc)
 channel_title='猫じろう調査室'
 channel_desc='歴史・企業・テクノロジー・社会の疑問を調べた調査記録の新着記事。'
 rss_items=''.join(
  '<item><title>'+xml_text(e['title'])+'</title>'
  '<link>'+xml_text(e['url'])+'</link>'
  '<guid isPermaLink="true">'+xml_text(e['url'])+'</guid>'
  '<pubDate>'+format_datetime(e['published'])+'</pubDate>'
  +('<category>'+xml_text(e['category'])+'</category>' if e.get('category') else '')
  +'<description>'+xml_text(e['description'])+'</description></item>\n'
  for e in latest)
 rss=('<?xml version="1.0" encoding="UTF-8"?>\n'
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>'
  '<title>'+channel_title+'</title><link>'+RESEARCH_URL+'</link>'
  '<description>'+channel_desc+'</description><language>ja</language>'
  '<lastBuildDate>'+format_datetime(updated)+'</lastBuildDate>'
  '<atom:link href="'+RESEARCH_URL+'feed.xml" rel="self" type="application/rss+xml"/>'
  +rss_items+'</channel></rss>\n')
 (ROOT/'research/feed.xml').write_text(rss,encoding='utf-8')
 atom_entries=''.join(
  '<entry><title>'+xml_text(e['title'])+'</title>'
  '<link href="'+html.escape(e['url'],quote=True)+'"/>'
  '<id>'+xml_text(e['url'])+'</id>'
  '<published>'+e['published'].isoformat()+'</published>'
  '<updated>'+(e.get('updated') or e['published']).isoformat()+'</updated>'
  +('<category term="'+html.escape(str(e['category']),quote=True)+'"/>' if e.get('category') else '')
  +'<summary>'+xml_text(e['description'])+'</summary></entry>\n'
  for e in latest)
 atom=('<?xml version="1.0" encoding="UTF-8"?>\n'
  '<feed xmlns="http://www.w3.org/2005/Atom">'
  '<title>'+channel_title+'</title>'
  '<subtitle>'+channel_desc+'</subtitle>'
  '<link href="'+RESEARCH_URL+'"/>'
  '<link href="'+RESEARCH_URL+'atom.xml" rel="self" type="application/atom+xml"/>'
  '<id>'+RESEARCH_URL+'</id><updated>'+updated.isoformat()+'</updated>'
  '<author><name>猫じろう</name><uri>'+BASE+'</uri></author>'
  +atom_entries+'</feed>\n')
 (ROOT/'research/atom.xml').write_text(atom,encoding='utf-8')
 opensearch=('<?xml version="1.0" encoding="UTF-8"?>\n'
  '<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">'
  '<ShortName>猫じろう調査室</ShortName>'
  '<Description>猫じろう調査室の記事をキーワードで検索</Description>'
  '<InputEncoding>UTF-8</InputEncoding><OutputEncoding>UTF-8</OutputEncoding>'
  '<Image width="16" height="16" type="image/svg+xml">'+BASE+'neko-mark.svg</Image>'
  '<Url type="text/html" method="get" template="'+RESEARCH_URL+'?q={searchTerms}"/>'
  '</OpenSearchDescription>\n')
 (ROOT/'research/opensearch.xml').write_text(opensearch,encoding='utf-8')
 def md_link(title,url,note=''):
  text=re.sub(r'([\[\]])',r'\\\1',re.sub(r'\s+',' ',str(title)).strip())
  return f'- [{text}]({url})'+(f': {note}' if note else '')
 llms_lines=[
  '# 猫じろう',
  '',
  '> 札幌の空とつながる、猫じろうの書斎。歴史・企業・技術・身近な疑問を調べる「猫じろう調査室」を中心に、掲示板、TSUKASA MUSIC、制作実績を公開している。',
  '',
  '## 調査室',
  '',
  md_link('猫じろう調査室',RESEARCH_URL,'調査記事の一覧とキーワード検索（?q=キーワード）'),
  md_link('調査室 RSS',RESEARCH_URL+'feed.xml','新着記事フィード（RSS 2.0）'),
  md_link('調査室 Atom',RESEARCH_URL+'atom.xml','新着記事フィード（Atom）'),
  md_link('サイトマップ',BASE+'sitemap-index.xml','公開ページと記事URLの一覧'),
  '',
  '## 新着の調査記事',
  '',
 ]+[md_link(e['title'],e['url']) for e in latest[:10]]+[
  '',
  '## その他のサイト',
  '',
  md_link('猫じろう トップ',BASE,'総合玄関'),
  md_link('サイト一覧',BASE+'sites/','公開サイトを目的から選ぶ'),
  md_link('猫じろう掲示板',BASE+'board/','住人の掛け合いを読む創作掲示板'),
  md_link('TSUKASA MUSIC',BASE+'music/','気分・情景・略称から曲を探す'),
  md_link('お問い合わせ',CONTACT_URL,'連絡先はこのページのみ'),
  '',
 ]
 (ROOT/'llms.txt').write_text('\n'.join(llms_lines),encoding='utf-8')
 expires=(updated+datetime.timedelta(days=365)).astimezone(datetime.timezone.utc)
 # RFC 9116 location is /.well-known/security.txt, but the Pages artifact
 # upload drops hidden files, so the same content is also generated at the
 # RFC's fallback /security.txt (here: the project path). Keep both.
 for relative in ['.well-known/security.txt','security.txt']:
  security=(
   '# 猫じろう (https://algy-design99.github.io/nekojiro/) security contact.\n'
   '# GitHub Pages project site: this file lives under the project path,\n'
   '# not the github.io domain root.\n'
   f'Contact: {CONTACT_URL}\n'
   f'Expires: {expires.strftime("%Y-%m-%dT%H:%M:%SZ")}\n'
   'Preferred-Languages: ja\n'
   f'Canonical: {BASE}{relative}\n')
  security_path=ROOT/relative
  security_path.parent.mkdir(parents=True,exist_ok=True)
  security_path.write_text(security,encoding='utf-8')
 return latest
DISCOVERY_LINKS=(
 '<link rel="alternate" type="application/rss+xml" title="猫じろう調査室 RSS" href="feed.xml">'
 '<link rel="alternate" type="application/atom+xml" title="猫じろう調査室 Atom" href="atom.xml">'
 '<link rel="search" type="application/opensearchdescription+xml" title="猫じろう調査室" href="opensearch.xml">')
def ensure_research_discovery(index):
 # Autodiscovery lives on the research top page only; article pages are
 # single-line generated files, so touching all of them is avoided on purpose.
 if 'opensearch.xml' in index:return index
 return index.replace('</head>',DISCOVERY_LINKS+'</head>',1)
def save(path,data):
 path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
def plain(s):return html.unescape(re.sub('<[^>]*>','',s))
def bootstrap():
 marker=ROOT/'content/.initialized'
 if marker.exists():return
 catalog=json.loads((ROOT/'board/catalog.json').read_text(encoding='utf-8'))
 save(ROOT/'content/board-categories.json',catalog['categories'])
 for item in json.loads(gzip.decompress((ROOT/'board/threads.json.gz').read_bytes())):
  doc={k:item[k]for k in ['title','body','category','category_name','comments']};doc.update(site='board',id=str(item['id']),status='published',revision=0,createdAt=None,updatedAt=None,legacyDate=next((x.get('date','')for x in catalog['threads']if x['id']==item['id']),''))
  save(ROOT/'content/board'/f'{item["id"]}.json',doc)
 for site in SITES:
  templates=ROOT/'content/templates';templates.mkdir(parents=True,exist_ok=True)
  (templates/(site+'-index.html')).write_text((ROOT/site/'index.html').read_text(encoding='utf-8'),encoding='utf-8')
  (templates/(site+'-article.html')).write_text((ROOT/site/'article-1.html').read_text(encoding='utf-8'),encoding='utf-8')
  for n in range(1,4):
   p=ROOT/site/f'article-{n}.html';s=p.read_text(encoding='utf-8');parts=Parts(s);article=parts.find('class','article');body=parts.find('class','article-body');article_html=parts.inside(article)
   title=plain(re.search(r'<h1[^>]*>([\s\S]*?)</h1>',article_html)[1]);meta=re.search(r'<div class="record-meta">([\s\S]*?)</div>',article_html);category=plain(meta[1]).strip()if meta else ''
   save(ROOT/'content'/site/f'article-{n}.json',{'site':site,'id':f'article-{n}','title':title,'body':parts.inside(body),'category':category,'category_name':category,'status':'published','revision':0,'createdAt':None,'updatedAt':None,'order':n})
 marker.write_text('v1\n',encoding='utf-8')
def docs(site):
 result=[]
 for path in sorted((ROOT/'content'/site).glob('*.json')):
  if path.name=='index.json':continue
  d=json.loads(path.read_text(encoding='utf-8'))
  assert d.get('site')==site and re.fullmatch('[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}',str(d['id'])),path
  if d.get('status')=='published':result.append(d)
 return sorted(result,key=lambda d:(d.get('publishedAt')or d.get('createdAt')or '',-d['order']if 'order'in d else int(d['id'])if str(d['id']).isdigit()else 0),reverse=True)
def summary(d):return {k:v for k,v in d.items()if k not in ['body','comments']}
class FirstImage(HTMLParser):
 def __init__(self, source):
  super().__init__()
  self.image=None
  self.feed(source)
 def handle_starttag(self, tag, attrs):
  if tag!='img' or self.image is not None:return
  values=dict(attrs)
  src=values.get('src') or ''
  if re.match(r'^(?:https?://|data:image/(?:png|jpeg|webp|gif);base64,|\.\.?/)',src,re.I):
   if src.startswith(('./','../')):
    src=urljoin('archives/',src)
   self.image=src,(values.get('alt') or '')

def prepare_research_disclosures(parts):
 edits=[]
 summaries=sorted((node for node in parts.nodes if node['tag']=='summary'),key=lambda node:node['start'])
 for node in parts.nodes:
  if node['tag']!='details':continue
  attrs=node['attrs']
  classes=(attrs.get('class') or '').split()
  start=node['inner']-1
  if 'research-toc' in classes and 'open' not in attrs:
   edits.append((start,' open'))
  if 'nekojiro-ld-fold-v1' in classes and 'data-nekojiro-fold-references' not in attrs:
   label=next((value for value in summaries if node['inner']<=value['start']<node['endinner']),None)
   if label and plain(parts.inside(label)).strip()=='参考資料・出典を見る':
    edits.append((start,' data-nekojiro-fold-references'))
 body=parts.s
 for start,addition in sorted(edits,reverse=True):
  body=body[:start]+addition+body[start:]
 return body

def render_research_products(body):
 # Keep names and links outside the optional image and its container.
 parts=Parts(body)
 cards=sorted((n for n in parts.nodes if n['tag']=='div' and
               'nekojiro-amazon-card' in n['attrs'].get('class','').split()),
              key=lambda n:n['start'],reverse=True)
 for card in cards:
  inner=parts.inside(card)
  markup=Parts(inner)
  links=sorted((n for n in markup.nodes if n['tag']=='a'),key=lambda n:n['start'])
  if not links:continue
  href=links[0]['attrs'].get('href') or ''
  if not re.fullmatch(r'https://(?:(?:(?:www\.|smile\.)?amazon\.(?:co\.jp|com|co\.uk|ca|de|fr|it|es|com\.au))|link\.amazon|amzn\.(?:to|asia))(?::443)?/[^\s<>]+',href,re.I):
   continue
  if any(link['attrs'].get('href')!=href for link in links):continue
  picture=FirstImage(markup.inside(links[0])).image
  if not picture:continue
  names=[plain(markup.inside(link)).strip() for link in links[1:]]
  title=next((name for name in names if name and name not in ('Amazonで見る','Amazonで購入')),picture[1])
  if not title:continue
  metadata=[markup.inside(n) for n in markup.nodes if n['tag']=='p' and 'nekojiro-amazon-meta' in n['attrs'].get('class','').split()]
  meta=''.join(f'<p class="nekojiro-amazon-meta">{value}</p>' for value in metadata)
  image=html.escape(picture[0],quote=True)
  url=html.escape(href,quote=True)
  title_line=f'<p class="research-product-title"><strong>{html.escape(title)}</strong></p>'
  link=f'<p class="research-product-link"><a href="{url}" rel="sponsored noopener noreferrer">Amazonで見る</a></p>'
  cover=f'<figure class="research-product-image"><img src="{image}" alt="" loading="lazy"></figure>'
  product=title_line+meta+link+cover
  body=body[:card['start']]+product+body[card['end']:]
 return body

# The tea page doubles as a template. Never copy its reading suggestions to other pages.
RESEARCH_SERIES = [
 ('newyear', '年越しそばから雑煮まで、年末年始の食卓を支える仕事', [
  ["managed-ld-16248642.html","soba","年越しそば｜日穀製粉","同じそばの実から、白い粉と黒っぽい粉ができるのはなぜ？"],
  ["managed-ld-16248550.html","osechi","冷凍おせち｜千賀屋・タカハシガリレイ","重箱に詰めた料理をどうやって一度に凍らせる？"],
  ["managed-ld-16225969.html","kamaboko","かまぼこ｜紀文食品","かまぼこは、なぜ板に乗せたまま売る？"],
  ["managed-ld-16225690.html","mochi","切り餅｜サトウ食品","切り餅はなぜ一個ずつ包むようになった？"],
 ]),
 ('price', '牛乳と惣菜、レジはどうやって値段を知る？', [
  ["managed-ld-16184869.html","jan","牛乳のバーコード","値段の入っていないJANコードで、なぜ価格が分かる？"],
  ["managed-ld-16183459.html","label","惣菜の値札｜寺岡精工","重さの違う惣菜に、誰が一つずつ値札をつける？"],
 ]),
 ('road', '夜の白線はなぜ光る？ 誰がつくり、誰が引き直す？', [
  ["managed-ld-16204299.html","light","01　光る仕組み","電気の通っていない白線が、夜に光って見えるのはなぜ？"],
  ["managed-ld-16204454.html","beads","02　材料をつくる人","雨の夜にも白線が見えるように、ガラスの粒をどう変える？"],
  ["managed-ld-16207136.html","paint","03　道路を守る人","消えかけた白線は誰が見つける？ 職人の仕事とAIによる摩耗調査"],
 ]),
 ('drink', 'お茶とコーヒー、なぜ苦いのに毎日飲む？', [
  ["15930697.html","tea","お茶の歴史","苦くて渋いお茶を、誰が最初に飲もうと思った？"],
  ["managed-1795726185974.html","coffee","コーヒーの歴史","人はなぜ苦いコーヒーを飲み始めた？"],
 ]),
]

def research_sidebar(filename, recent, live):
 heading='新着調査ファイル'
 links=[]
 for key, title, stories in RESEARCH_SERIES:
  source=next((slug for path,slug,_,_ in stories if path==filename),None)
  if not source:continue
  heading=html.escape(title)
  for path,slug,label,question in stories:
   if path==filename or path not in live:continue
   action=f'read_{key}_{source}_{slug}'
   links.append(f'<li style="border-top:1px solid #d8ded4;padding-top:10px"><a href="{path}" data-journey-action="{action}"><small style="display:block">{html.escape(label)}</small>{html.escape(question)}</a></li>')
  break
 if not links:
  heading='新着調査ファイル'
  links=[f'<li><a href="{path}">{html.escape(title)}</a></li>' for path,title in recent if path!=filename][:4]
 return ('<aside class="side"><section class="side-card">'
         f'<h2>{heading}</h2><ul style="list-style:none;padding:0">'+''.join(links)+
         '</ul><a class="button dark" href="../#latest">記事一覧へ</a></section></aside>')

def apply_research_initial_state(index,research):
 # Static HTML must match the archive.js idle render (recommended picks,
 # first batch visible, rest hidden) or every card flashes on screen before
 # collapsing to the picks when the script arrives. archive.js stays the
 # single source for the batch size and the pick list; this only mirrors
 # its initial state into the generated page. Idempotent: attributes added
 # here are stripped and reapplied on the next build.
 script=(research/'archive.js').read_text(encoding='utf-8')
 def number(name,fallback):
  found=re.search(r'const '+name+r'\s*=\s*(\d+)',script)
  return int(found.group(1)) if found else fallback
 batch=number('batchSize',6);size=number('recommendedSize',12)
 block=re.search(r'const recommendedHrefs\s*=\s*\[(.*?)\];',script,re.S)
 picks=re.findall(r'"([^"]+)"',block.group(1)) if block else []
 cards=[(m.start(),m.end(),m.group(0)) for m in re.finditer(r'<article class="report-card"[^>]*>',index)]
 hrefs=[]
 for i,(start,end,tag) in enumerate(cards):
  limit=cards[i+1][0] if i+1<len(cards) else len(index)
  link=re.search(r'<h3><a href="([^"]+)"',index[end:limit])
  hrefs.append(link.group(1) if link else '')
 by_href={href:i for i,href in enumerate(hrefs) if href}
 recommended=[]
 for href in picks:
  i=by_href.get(href)
  if i is not None and i not in recommended:recommended.append(i)
 for i in range(len(cards)):
  if len(recommended)>=size:break
  if i not in recommended:recommended.append(i)
 order={card:i for i,card in enumerate(recommended)}
 visible=set(recommended[:batch])
 for i in range(len(cards)-1,-1,-1):
  start,end,tag=cards[i]
  tag=re.sub(r'\s+hidden(?=[\s>])','',tag)
  tag=re.sub(r'\s+style="order:\d+"','',tag)
  attrs=''
  if i in order:attrs+=f' style="order:{order[i]}"'
  if i not in visible:attrs+=' hidden'
  index=index[:start]+tag[:-1]+attrs+'>'+index[end:]
 index=re.sub(r'(<p id="archive-count"[^>]*>)[^<]*(</p>)',
  lambda m:m[1]+f'おすすめ · {min(batch,len(recommended))}件を表示'+m[2],index,count=1)
 # Controls archive.js always reveals on load are shown statically so the
 # grid does not jump down when the script arrives.
 index=index.replace('<div class="search-row" id="archive-search-row" hidden>',
  '<div class="search-row" id="archive-search-row">',1)
 index=index.replace('<div class="toolbar" hidden>','<div class="toolbar">',1)
 def more_button(m):
  tag=re.sub(r'\s+hidden(?=[\s>])','',m.group(0))
  return tag if len(recommended)>batch else tag[:-1]+' hidden>'
 index=re.sub(r'<button[^>]*id="archive-more"[^>]*>',more_button,index,count=1)
 return index

def render_research():
 research=ROOT/'research'
 archives=research/'archives'
 articles=docs('research')
 # Retain the original URL of the duplicate 24-hour article, including TOC anchors.
 previous='1795692467035'
 current='1795694747498'
 by_id={str(a['id']):a for a in articles}
 alias=(previous in by_id and current in by_id and
        by_id[previous]['title']==by_id[current]['title'] and
        by_id[previous].get('revision')==1)
 if alias:
  articles=[a for a in articles if str(a['id'])!=previous]
 save(ROOT/'content/research/index.json',[summary(d) for d in articles])
 template=strip_seo_meta((archives/'15930697.html').read_text(encoding='utf-8'))
 recent=[('managed-'+d['id']+'.html',d['title']) for d in articles[:5]]
 available={'managed-'+d['id']+'.html' for d in articles} | {p.name for p in archives.glob('*.html') if p.stem.isdecimal()}
 template,n=re.subn(r'<aside class="side"[^>]*>.*?</aside>','<!-- research-sidebar -->',template,count=1,flags=re.S)
 assert n==1, 'research sidebar missing'
 stylesheet_hash=hashlib.sha256((research/'reading.css').read_bytes()).hexdigest()[:12]
 parts=Parts(template)
 sheet=parts.find('class','reading-sheet')
 cards=[];feed_entries=[]
 for d in articles:
  title=html.escape(d['title']);category=html.escape(str(d['category']))
  timestamp=html.escape(d.get('publishedAt') or d.get('createdAt') or '',quote=True)
  date=timestamp[:10].replace('-','/')
  filename='managed-'+d['id']+'.html'
  body=d['body']
  # Hide orphaned image instructions and their captions on public pages.
  body=re.sub(r'<p>(?:<span>)?【時代再現イメージ[①-⑨0-9]+\s*挿入】(?:</span>)?</p>(?:\s*<p><span>[^<]*再現イメージ[^<]*</span></p>)?', '', body)
  body_parts=Parts(body)
  body=render_research_products(prepare_research_disclosures(body_parts))
  title_image=next((node for node in body_parts.nodes if node['tag']=='figure' and 'research-title-image' in node['attrs'].get('class','').split()),None)
  covers=[node for node in body_parts.nodes if node['tag']=='figure' and 'research-cover' in node['attrs'].get('class','').split()]
  cover=body_parts.inside(title_image or covers[0]) if title_image or covers else ''
  image=FirstImage(cover).image or FirstImage(body).image
  picture=(f'<img src="{html.escape(image[0],quote=True)}" alt="{html.escape(image[1],quote=True)}" loading="lazy" width="800" height="500">' if image else '<span class="no-image" aria-hidden="true">◈</span>')
  excerpt_body=re.sub(r'<details class="research-toc"[\s\S]*?</details>','',body)
  paras=[re.sub(r'\s+',' ',plain(body_parts.inside(node))).strip() for node in sorted(body_parts.nodes,key=lambda node:node['start']) if node['tag']=='p']
  paras=[text for text in paras if len(text)>=30 and not text.startswith('目次') and '📜' not in text[:12]]
  excerpt_source=' '.join(paras) if paras else plain(excerpt_body)
  excerpt=html.escape(re.sub(r'\s+',' ',excerpt_source).strip()[:140])
  image_class='report-image report-image--title' if title_image else 'report-image'
  cards.append(f'<article class="report-card" data-managed="research" data-topic="{category}"><div class="{image_class}">{picture}</div><div class="report-info"><time datetime="{timestamp}">{date}</time><h3><a href="archives/{filename}">{title}</a></h3><p>{excerpt}</p></div></article>')
  content=f'<div class="reading-label">{category}</div><header class="reading-header"><time datetime="{timestamp}">{date}</time><h1 itemprop="headline">{title}</h1><div class="reading-rule"></div></header><div class="reading-body" itemprop="articleBody">{body}</div>'
  page=parts.replace(sheet,content).replace('<!-- research-sidebar -->',research_sidebar(filename,recent,available),1)
  page=page.replace('href="../reading.css"', f'href="../reading.css?v={stylesheet_hash}"', 1)
  if 'rel="icon"' not in page: page=page.replace('</head>','<link rel="icon" href="../../neko-mark.svg" type="image/svg+xml"></head>',1)
  page=re.sub(r'<title>[^<]*</title>',lambda _:f'<title>{title}｜猫じろう調査室</title>',page,count=1)
  url=f'https://algy-design99.github.io/nekojiro/research/archives/{filename}'
  image_url=html.escape(urljoin(url,image[0] if not image[0].startswith('archives/') else '../'+image[0]),quote=True) if image else 'https://algy-design99.github.io/nekojiro/nekojiro-banner.webp'
  ld=article_jsonld(url,d['title'],html.unescape(excerpt),html.unescape(image_url),str(d['category']),'猫じろう調査室',BASE+'research/',d.get('publishedAt') or d.get('createdAt'),d.get('updatedAt'))
  page=page.replace('</head>',f'<meta name="description" content="{excerpt}"><link rel="canonical" href="{url}"><meta property="og:type" content="article"><meta property="og:title" content="{title}"><meta property="og:description" content="{excerpt}"><meta property="og:url" content="{url}"><meta property="og:image" content="{image_url}"><meta property="og:site_name" content="猫じろう調査室"><meta property="og:locale" content="ja_JP"><meta name="twitter:card" content="summary_large_image">{ld}</head>',1)
  (archives/filename).write_text(page,encoding='utf-8')
  published=parse_instant(d.get('publishedAt') or d.get('createdAt'))
  if published:
   feed_entries.append({'title':d['title'],'url':url,'published':published,
    'updated':parse_instant(d.get('updatedAt')),'category':str(d['category']),
    'description':html.unescape(excerpt)})
 live={'managed-'+d['id']+'.html' for d in articles}
 for p in archives.glob('managed-*.html'):
  if p.name not in live:
   p.unlink()
 if alias:
  target='managed-'+current+'.html'
  redirect=(f'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="robots" content="noindex">'
            f'<title>一日を24時間に分けた理由｜猫じろう調査室</title><link rel="canonical" href="{target}">'
            f'<a href="{target}">一日を24時間に分けた理由を読む</a>'
            f'<script>location.replace("{target}"+location.search+location.hash)</script></html>')
  (archives/('managed-'+previous+'.html')).write_text(redirect,encoding='utf-8')
 path=research/'index.html'
 index=path.read_text(encoding='utf-8')
 index=re.sub(r'<!-- managed research:start -->[\s\S]*?<!-- managed research:end -->','',index,count=1)
 marker='<div class="report-grid">'
 assert marker in index
 index=index.replace(marker,marker+'<!-- managed research:start -->'+''.join(cards)+'<!-- managed research:end -->',1)
 index=apply_research_initial_state(index,research)
 path.write_text(ensure_research_discovery(index),encoding='utf-8')
 # A search-index failure must never prevent a new article from going live.
 import subprocess,sys
 try:
  subprocess.run([sys.executable,'scripts/research-index.py'],check=True,timeout=100)
 except (OSError,subprocess.SubprocessError) as error:
  print('::warning::Research search unavailable:',error)
  for datafile in ['connections.json','knowledge.json','related-index.json']:
   (research/datafile).unlink(missing_ok=True)
 if (research/'knowledge.json').exists():
  try:
   subprocess.run([sys.executable,'scripts/research-passages.py'],check=True,timeout=100)
  except (OSError,subprocess.SubprocessError) as error:
   print('::warning::Research passages unavailable:',error)
 archive_pages=sorted(p.name for p in archives.glob('*.html') if p.stem.isdecimal() or p.name in live)
 research_url=BASE+'research/'
 managed_dates={'managed-'+d['id']+'.html':(d.get('updatedAt') or d.get('publishedAt') or '')[:10] for d in articles}
 def lastmod(name):
  if managed_dates.get(name):return managed_dates[name]
  m=re.search(r'<time datetime="(\d{4}-\d{2}-\d{2})',(archives/name).read_text(encoding='utf-8',errors='ignore'))
  return m[1] if m else ''
 entries='  <url><loc>'+research_url+'</loc></url>\n'
 entries+=''.join('  <url><loc>'+html.escape(research_url+'archives/'+name)+'</loc>'+(f'<lastmod>{lastmod(name)}</lastmod>' if lastmod(name) else '')+'</url>\n' for name in archive_pages)
 (research/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries+'</urlset>\n',encoding='utf-8')
 # Legacy numeric articles join the same feed, newest first.
 for name in archive_pages:
  if not name[:-5].isdecimal():continue
  page=(archives/name).read_text(encoding='utf-8',errors='ignore')
  date_m=re.search(r'<time datetime="([^"]+)"',page)
  published=parse_instant(date_m[1]) if date_m else None
  if not published:continue
  title_m=re.search(r'<title>([^<]*)</title>',page)
  desc_m=re.search(r'<meta name="description" content="([^"]*)"',page)
  section_m=re.search(r'<div class="reading-label">([^<]*)</div>',page)
  feed_entries.append({
   'title':html.unescape(title_m[1]).replace('｜猫じろう調査室','') if title_m else '猫じろう調査室',
   'url':research_url+'archives/'+name,'published':published,'updated':None,
   'category':html.unescape(section_m[1]).strip() if section_m else '',
   'description':html.unescape(desc_m[1]) if desc_m else ''})
 write_discovery_assets(feed_entries)

def fill_board_home(source, rows):
 for section, items in [('home-recent-rows', rows[:5]), ('home-more-rows', rows[5:10])]:
  links = []
  for item in items:
   title = html.escape(item['title'])
   category = html.escape(item['category_name'])
   date = html.escape(item.get('date') or '')
   links.append(
    f'<div class="thread-row"><span class="thread-mark">■</span>'
    f'<a href="./?thread={item["id"]}">{title}</a>'
    f'<span class="thread-date"><a href="./?board={item["category"]}">[{category}]</a> {date}</span></div>'
   )
  start = f'<div class="thread-list" id="{section}">'
  pattern = '(' + re.escape(start) + r')[\s\S]*?(</div></section>)'
  source, found = re.subn(pattern, lambda m: m[1] + ''.join(links) + m[2], source, count=1)
  if found != 1:
   raise ValueError(f'Board homepage list not found: {section}')
 return source


def write_board_sitemap(base, rows):
 entries = ''.join(f'  <url><loc>{base}?thread={item["id"]}</loc></url>\n' for item in rows)
 sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n'
 sitemap += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries + '</urlset>\n'
 (ROOT/'board/sitemap.xml').write_text(sitemap, encoding='utf-8')


def legacy_seo_backfill():
 # Legacy numeric research articles are static files; keep their SEO meta and
 # JSON-LD correct on every build instead of relying on one-off edits.
 archives=ROOT/'research/archives'
 for path in sorted(archives.glob('*.html')):
  if not path.stem.isdecimal():continue
  page=path.read_text(encoding='utf-8',errors='ignore')
  if '</head>' not in page:continue
  url=f'{BASE}research/archives/{path.name}'
  title_m=re.search(r'<title>([^<]*)</title>',page)
  title=html.unescape(title_m[1]).replace('｜猫じろう調査室','') if title_m else '猫じろう調査室'
  desc_m=re.search(r'<meta name="description" content="([^"]*)"',page)
  desc=html.unescape(desc_m[1]) if desc_m else title
  img_m=re.search(r'<meta property="og:image" content="([^"]*)"',page)
  image=html.unescape(img_m[1]) if img_m else BASE+'nekojiro-banner.webp'
  date_m=re.search(r'<time datetime="([^"]+)"',page)
  section_m=re.search(r'<div class="reading-label">([^<]*)</div>',page)
  ld=article_jsonld(url,title,desc,image,section_m[1].strip() if section_m else '','猫じろう調査室',BASE+'research/',date_m[1] if date_m else None)
  new=re.sub(r'<script type="application/ld\+json" data-seo-jsonld>[\s\S]*?</script>','',page)
  new=new.replace('</head>',ld+'</head>',1)
  if new!=page:path.write_text(new,encoding='utf-8')

ROOT_SITEMAP_STATIC=['','board/','research/','research/buying-guide.html','research/company-feature.html','sites/','portfolio/','portfolio/case-studies.html','portfolio/case-article-maintenance.html','portfolio/contact/','portfolio/market/','portfolio/music/','portfolio/news/','signal/','economy/','music/','kuronuma/','dougubako/','work/','living/','food/','travel/','craft/']
def write_root_sitemap(article_urls):
 urls=[BASE+path for path in ROOT_SITEMAP_STATIC]+sorted(article_urls)
 entries=''.join('  <url><loc>'+html.escape(url)+'</loc></url>\n' for url in urls)
 (ROOT/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+entries+'</urlset>\n',encoding='utf-8')
 index=''.join(f'  <sitemap><loc>{BASE}{name}</loc></sitemap>\n' for name in ['sitemap.xml','research/sitemap.xml','board/sitemap.xml'])
 (ROOT/'sitemap-index.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+index+'</sitemapindex>\n',encoding='utf-8')
def render():
 root_sitemap_urls=[]
 board=docs('board');categories=json.loads((ROOT/'content/board-categories.json').read_text(encoding='utf-8'));counts={}
 for d in board:counts[d['category']]=counts.get(d['category'],0)+1
 for c in categories:c['count']=counts.get(c['id'],0)
 rows=[]
 for d in board:
  rows.append({'id':int(d['id']),'title':d['title'],'category':d['category'],'category_name':d['category_name'],'date':d.get('legacyDate')or (d.get('publishedAt')or '')[5:10].replace('-','/'),'contentPath':f'content/board/{d["id"]}.json','responses':len(re.findall(r'class="[^"\n]*\bres\b',d['body']))})
 save(ROOT/'board/catalog.json',{'categories':categories,'threads':rows})
 menu=ROOT/'board/index.html'
 if menu.exists():
  source=menu.read_text(encoding='utf-8')
  source=re.sub(r'(data-category-no="(\d+)"[^>]*>[\s\S]*?<span class="thread-date">)\(\d+\)',lambda m:m[1]+'('+str(counts.get(int(m[2]),0))+')',source)
  menu.write_text(fill_board_home(source, rows),encoding='utf-8')

 save(ROOT/'content/board/index.json',[summary(d)for d in board])
 base='https://algy-design99.github.io/nekojiro/board/'
 write_board_sitemap(base, rows)
 items=''.join('<item><title>'+html.escape(d['title'])+'</title><link>'+base+'?thread='+d['id']+'</link><guid>'+base+'?thread='+d['id']+'</guid></item>'for d in board[:50])
 (ROOT/'board/feed.xml').write_text('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>猫じろう掲示板</title><link>'+base+'</link><description>新着スレッド</description>'+items+'</channel></rss>',encoding='utf-8')

 for site,name in SITES.items():
  articles=docs(site);save(ROOT/'content'/site/'index.json',[summary(d)for d in articles]);template=(ROOT/'content/templates'/(site+'-index.html')).read_text(encoding='utf-8');parts=Parts(template);node=parts.find('class','record-list');cards=[]
  for d in articles:
   title=html.escape(d['title']);category=html.escape(str(d['category']));excerpt=html.escape(plain(d['body'])[:160]);url='./'+d['id']+'.html';cards.append(f'<article class="record-card" data-topic="{category}"><div class="record-meta"><a href="./?tag={quote(str(d["category"]))}#records">{category}</a></div><h2><a href="{url}">{title}</a></h2><p>{excerpt}</p><a class="text-link" href="{url}">読み物をひらく →</a></article>')
   page=strip_seo_meta((ROOT/'content/templates'/(site+'-article.html')).read_text(encoding='utf-8'));pageparts=Parts(page);main=pageparts.find('id','records');body=f'<div class="reading-head"><a href="./#records">← 読み物の一覧へ</a></div><div class="record-list"><article class="article"><div class="record-meta">{category}</div><h1>{title}</h1><div class="article-body">{d["body"]}</div></article></div>';page=pageparts.replace(main,body);page=re.sub(r'<title>[\s\S]*?</title>',lambda m:f'<title>{title}｜{name}</title>',page,count=1)
   desc=html.escape(re.sub(r'\s+',' ',plain(d['body'])).strip()[:140],quote=True);page_url=f'{BASE}{site}/{d["id"]}.html'
   ld=article_jsonld(page_url,d['title'],html.unescape(desc),BASE+'nekojiro-banner.webp',str(d['category']),name,f'{BASE}{site}/',d.get('publishedAt') or d.get('createdAt'),d.get('updatedAt'))
   page=page.replace('</head>',f'<meta name="description" content="{desc}"><link rel="canonical" href="{page_url}"><meta property="og:type" content="article"><meta property="og:title" content="{title}｜{name}"><meta property="og:description" content="{desc}"><meta property="og:url" content="{page_url}"><meta property="og:image" content="{BASE}nekojiro-banner.webp"><meta property="og:site_name" content="猫じろう"><meta name="twitter:card" content="summary_large_image"><meta property="og:locale" content="ja_JP">{ld}</head>',1)
   root_sitemap_urls.append(page_url)
   (ROOT/site/(d['id']+'.html')).write_text(page,encoding='utf-8')
  (ROOT/site/'index.html').write_text(parts.replace(node,''.join(cards)),encoding='utf-8')
  live={d['id']+'.html'for d in articles}
  for p in (ROOT/'content'/site).glob('*.json'):
   if p.name=='index.json':continue
   d=json.loads(p.read_text(encoding='utf-8'))
   if d['status']!='published':
    old=ROOT/site/(d['id']+'.html')
    if old.exists():old.unlink()
 write_root_sitemap(root_sitemap_urls)
 render_research()
 legacy_seo_backfill()
 save(ROOT/'content/version.json',{'builtAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'boardArticles':len(board),'themeArticles':sum(len(docs(s))for s in SITES)})
if __name__=='__main__':bootstrap();render();print('Published content indexes and static pages rebuilt')
