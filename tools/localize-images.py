#!/usr/bin/env python3
"""
Downloads every remote Stitch image (lh3.googleusercontent.com) into assets/img/ and rewrites the HTML to use
the local copies. Stitch image links can expire, so run this ONCE on your own computer (it needs internet access):

    python3 tools/localize-images.py

Then commit assets/img/ and the updated .html files. Safe to re-run.
"""
import hashlib, re, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / 'assets' / 'img'
IMG.mkdir(parents=True, exist_ok=True)
URL_RE = re.compile(r'https://lh3\.googleusercontent\.com/aida/[A-Za-z0-9_\-]+')
EXT = {'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif'}
cache, failed = {}, []

for page in sorted(ROOT.glob('*.html')):
    html = page.read_text(encoding='utf-8')
    for url in sorted(set(URL_RE.findall(html))):
        if url not in cache:
            try:
                req = urllib.request.Request(url + '=s1600', headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=30) as r:
                    data, ctype = r.read(), r.headers.get_content_type()
                name = 'photo-' + hashlib.md5(url.encode()).hexdigest()[:8] + EXT.get(ctype, '.jpg')
                (IMG / name).write_bytes(data)
                cache[url] = 'assets/img/' + name
                print('saved', name, len(data) // 1024, 'KB')
            except Exception as e:
                failed.append(url); print('FAILED', url[:70], e); continue
        html = html.replace(url, cache[url])
    page.write_text(html, encoding='utf-8')

print('\nDone.', len(cache), 'images localised,', len(failed), 'failed.')
if failed:
    print('Failed images still point at Google. Re-run, or replace them with your own photos.'); sys.exit(1)
