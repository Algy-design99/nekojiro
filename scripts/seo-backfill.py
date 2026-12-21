#!/usr/bin/env python3
"""Keep legacy research article SEO meta + JSON-LD correct.

scripts/content-build.py runs the same backfill on every build; this entry
point exists so the legacy pages can be refreshed without a full rebuild.
"""
import glob, html, json, os, re
from urllib.parse import urljoin
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = 'https://algy-design99.github.io/nekojiro/'
changed = 0
for path in sorted(glob.glob(os.path.join(ROOT, 'research/archives/*.html'))):
    name = os.path.basename(path)
    if not name[:-5].isdecimal():
        continue
    t = open(path, encoding='utf-8', errors='ignore').read()
    if '</head>' not in t:
        continue
    url = f'{BASE}research/archives/{name}'
    title_m = re.search(r'<title>([^<]*)</title>', t)
    title = html.unescape(title_m.group(1)).replace('｜猫じろう調査室', '') if title_m else '猫じろう調査室'
    # Dedupe SEO meta, keeping the first occurrence of each kind.
    seen = set()
    def dedupe(m):
        key = m.group(1)
        if key in seen:
            return ''
        seen.add(key)
        return m.group(0)
    t = re.sub(r'<meta\s+(?:name="(description|twitter:[^"]*)"|property="(og:[^"]*)")[^>]*>',
               lambda m: dedupe(type('M', (), {'group': lambda self, i, m=m: m.group(0) if i == 0 else (m.group(1) or m.group(2))})()), t)
    cans = list(re.finditer(r'<link\s+rel="canonical"[^>]*>', t))
    for extra in cans[1:]:
        t = t.replace(extra.group(0), '', 1)
    body = re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>', ' ', t)
    paras = re.findall(r'<p[^>]*>([\s\S]*?)</p>', body)
    text = ' '.join(re.sub(r'<[^>]+>', ' ', p) for p in paras)
    excerpt = re.sub(r'\s+', ' ', html.unescape(text)).strip()[:140]
    img_m = re.search(r'<img[^>]+src="([^"]+)"', t)
    image_url = urljoin(url, img_m.group(1)) if img_m else BASE + 'nekojiro-banner.webp'
    add = ''
    if 'name="description"' not in t:
        add += f'<meta name="description" content="{html.escape(excerpt, quote=True)}">'
    if 'rel="canonical"' not in t:
        add += f'<link rel="canonical" href="{url}">'
    if 'property="og:title"' not in t:
        add += (f'<meta property="og:type" content="article"><meta property="og:title" content="{html.escape(title, quote=True)}">'
                f'<meta property="og:description" content="{html.escape(excerpt, quote=True)}"><meta property="og:url" content="{url}">'
                f'<meta property="og:image" content="{html.escape(image_url, quote=True)}"><meta property="og:site_name" content="猫じろう調査室">'
                '<meta name="twitter:card" content="summary_large_image">')
    desc_m = re.search(r'<meta name="description" content="([^"]*)"', t)
    desc = html.unescape(desc_m.group(1)) if desc_m else excerpt
    og_img = re.search(r'<meta property="og:image" content="([^"]*)"', t)
    image = html.unescape(og_img.group(1)) if og_img else image_url
    date_m = re.search(r'<time datetime="([^"]+)"', t)
    section_m = re.search(r'<div class="reading-label">([^<]*)</div>', t)
    article = {'@type': 'Article', '@id': url + '#article', 'headline': title, 'description': desc,
               'image': [image], 'inLanguage': 'ja',
               'mainEntityOfPage': {'@type': 'WebPage', '@id': url},
               'author': {'@type': 'Person', 'name': '猫じろう', 'url': BASE},
               'publisher': {'@type': 'Organization', 'name': '猫じろう調査室', 'url': BASE + 'research/',
                             'logo': {'@type': 'ImageObject', 'url': BASE + 'nekojiro-banner.webp'}}}
    if section_m:
        article['articleSection'] = section_m.group(1).strip()
    if date_m:
        article['datePublished'] = date_m.group(1)
    crumbs = {'@type': 'BreadcrumbList', 'itemListElement': [
        {'@type': 'ListItem', 'position': 1, 'name': '猫じろう', 'item': BASE},
        {'@type': 'ListItem', 'position': 2, 'name': '猫じろう調査室', 'item': BASE + 'research/'},
        {'@type': 'ListItem', 'position': 3, 'name': title, 'item': url}]}
    ld = json.dumps({'@context': 'https://schema.org', '@graph': [article, crumbs]},
                    ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
    t = re.sub(r'<script type="application/ld\+json" data-seo-jsonld>[\s\S]*?</script>', '', t)
    new = t.replace('</head>', add + f'<script type="application/ld+json" data-seo-jsonld>{ld}</script></head>', 1)
    if new != open(path, encoding='utf-8', errors='ignore').read():
        open(path, 'w', encoding='utf-8').write(new)
        changed += 1
print(f'updated {changed} article pages')
