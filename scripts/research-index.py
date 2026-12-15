"""Build the search corpus exclusively from linked, published article bodies."""
from html.parser import HTMLParser
from pathlib import Path
import json, re, subprocess

root = Path(__file__).resolve().parents[1]
research = root / 'research'


class Body(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.skip = None
        self.buf = []

    def handle_starttag(self, tag, attrs):
        classes = set((dict(attrs).get('class') or '').split())
        if 'reading-body' in classes:
            self.active = True
        if 'reading-extras' in classes:
            self.active = False
        if not self.active or self.skip:
            return
        if tag in ('script','style','noscript','nav','table','aside','ol','figcaption') or classes.intersection(('research-toc','nekojiro-amazon-card','article-tags')):
            self.skip = tag
        if tag in ('p','div','br','li','h2','h3','h4','section'):
            self.buf.append('\n')

    def handle_endtag(self, tag):
        if tag == 'article':
            self.active = False
        if tag == self.skip:
            self.skip = None
        if tag in ('p','div','h2','h3','li','table'):
            self.buf.append('\n')

    def handle_data(self, data):
        if self.active and not self.skip:
            self.buf.append(data)


def collect():
    index = (research/'index.html').read_text(encoding='utf8')
    links = re.findall(r'<h3><a href="archives/([a-zA-Z0-9_-]+\.html)"', index)
    assert links and len(links) == index.count('class="report-card"')
    corpus = {}
    for key in links:
        src = (research/'archives'/key).read_text(encoding='utf8')
        parser = Body()
        parser.feed(src)
        text = ''.join(parser.buf)
        text = re.split(r'舞台裏にて|Amazonのアソシエイト|猫じろうの独り言|もっと知りたい人のため', text)[0]
        sentences = []
        for line in text.splitlines():
            line = ' '.join(line.split())
            if not line or re.search(r'猫じろう|大将[：:]|挿入】|再現イメージ|Amazon|参考資料|出典|https?://|[📜🐱👨]|[一二三]章|[＠@]', line):
                continue
            for s in re.split(r'(?<=。)', line):
                s = s.strip()
                if 12 <= len(s) <= 165 and s.endswith('。') and s not in sentences:
                    sentences.append(s)
        corpus[key] = sentences[:110]
    return corpus


if __name__ == '__main__':
    subprocess.run(['node', str(root/'scripts'/'research-vectors.cjs')], cwd=root,
                   input=json.dumps(collect(),ensure_ascii=False).encode(),check=True)

