from pathlib import Path
from html.parser import HTMLParser
import sys,json,re
here=Path(__file__).resolve().parent
repo=here.parent
class Body(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active=False
        self.skip=[]
        self.buf=[]
        self.blocks=[]
        self.tag='p'
    def flush(self):
        s=' '.join(''.join(self.buf).split())
        self.buf=[]
        if not s:return
        if self.tag.startswith('h') and re.search('舞台裏|もっと知|掲示板|掲示版|参考資料|参考文献|出典一覧|この人物をもっと|コメント欄|住民の反応',s):
            self.active=False
            return
        if self.active:
            if self.tag=='pre' and (len(s)>86 or not re.fullmatch(r'[\w\s.,()\[\]+*/=≤≥<>≠−→∧∨∈-]+',s) or not re.search('[=<>≤≥≠]',s)):
                self.blocks.append(['skip',''])
            else:self.blocks.append([self.tag,s])
    def handle_starttag(self,t,attrs):
        cls=set((dict(attrs).get('class') or '').split())
        if 'reading-body' in cls:self.active=True
        if not self.active:return
        if 'reading-extras' in cls:self.flush();self.active=False;return
        if self.skip:
            if t==self.skip[-1]:self.skip.append(t)
            return
        if t=='pre':
            self.flush();self.tag='pre';return
        if t in ('script','style','figure','nav','aside','noscript','figcaption') or cls.intersection(('research-toc','nekojiro-amazon-card','article-tags')):
            self.flush();self.skip.append(t);return
        if t in ('p','div','br','li','h2','h3','h4','section','tr','td','th'):
            self.flush()
            if t!='br':self.tag=t
    def handle_endtag(self,t):
        if not self.active:return
        if t=='article':self.flush();self.active=False;return
        if self.skip:
            if t==self.skip[-1]:self.skip.pop()
            return
        if t in ('p','div','li','h2','h3','h4','section','tr','td','th','pre'):
            self.flush();self.tag='p'
    def handle_data(self,s):
        if self.active and not self.skip:self.buf.append(s)
def collect(ids):
    result={}
    for key in ids:
        if not re.fullmatch(r'[\w-]+\.html',key):raise ValueError(key)
        p=Body()
        p.feed((repo/'research/archives'/key).read_text('utf8'))
        p.close();p.flush()
        result[key]=p.blocks
    return result


def build():
    folder=repo/'research/passages'
    folder.mkdir(exist_ok=True)
    docs=json.loads((repo/'research/knowledge.json').read_text('utf-8-sig'))
    for key,blocks in collect(docs).items():
        rows=[]
        for tag,s in blocks:
            if tag=='skip' or re.search(r'https?://|出典一覧|広告リンク|ID:|[＠@]|^目次$|再現イメージ|広告を含',s):
                if rows and rows[-1]:rows.append('')
                continue
            if tag.startswith('h'):rows.append('')
            rows.append(s.replace('**',''))
        (folder/(key+'.json')).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),'utf8')
    for p in folder.glob('*.html.json'):
        if p.stem not in docs:p.unlink()

if __name__=='__main__':build()
