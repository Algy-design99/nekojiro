#!/usr/bin/env python3
"""Add missing description/canonical/OGP to existing research article pages."""
import glob, html, os, re
from urllib.parse import urljoin
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
changed = 0
for path in glob.glob(os.path.join(ROOT, 'research/archives/*.html')):
    t = open(path, encoding='utf-8', errors='ignore').read()
    if 'name="description"' in t and 'property="og:title"' in t:
        continue
    name = os.path.basename(path)
    url = f'https://algy-design99.github.io/nekojiro/research/archives/{name}'
    title_m = re.search(r'<title>([^<]*)</title>', t)
    title = html.escape((title_m.group(1) if title_m else '猫じろう調査室').replace('｜猫じろう調査室',''), quote=True)
    body = re.sub(r'<script[\s\S]*?</script>|<style[\s\S]*?</style>', ' ', t)
    paras = re.findall(r'<p[^>]*>([\s\S]*?)</p>', body)
    text = ' '.join(re.sub(r'<[^>]+>', ' ', p) for p in paras)
    excerpt = html.escape(re.sub(r'\s+', ' ', html.unescape(text)).strip()[:140], quote=True)
    img_m = re.search(r'<img[^>]+src="([^"]+)"', t)
    image_url = html.escape(urljoin(url, img_m.group(1)), quote=True) if img_m else 'https://algy-design99.github.io/nekojiro/nekojiro-banner.webp'
    add = ''
    if 'name="description"' not in t:
        add += f'<meta name="description" content="{excerpt}">'
    if 'rel="canonical"' not in t:
        add += f'<link rel="canonical" href="{url}">'
    if 'property="og:title"' not in t:
        add += (f'<meta property="og:type" content="article"><meta property="og:title" content="{title}">'
                f'<meta property="og:description" content="{excerpt}"><meta property="og:url" content="{url}">'
                f'<meta property="og:image" content="{image_url}"><meta property="og:site_name" content="猫じろう調査室">'
                '<meta name="twitter:card" content="summary_large_image">')
    if add and '</head>' in t:
        open(path, 'w', encoding='utf-8').write(t.replace('</head>', add + '</head>', 1))
        changed += 1
print(f'updated {changed} article pages')
