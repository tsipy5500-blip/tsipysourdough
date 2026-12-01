#!/usr/bin/env python3
"""בונה את קבצי החיפוש של האתר (search-index.json בכל שפה).
להריץ אחרי כל שינוי בתוכן העמודים:  python3 tools/build-search-index.py
"""
import json, os, re, sys
from bs4 import BeautifulSoup, NavigableString, Tag

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LANGS = {'he': '', 'en': 'en', 'fr': 'fr', 'es': 'es'}
SKIP = {'google44b3adb0b85a137c.html'}

def clean(s):
    return re.sub(r'\s+', ' ', s).strip()

def build(lang, folder):
    d = os.path.join(ROOT, folder)
    files = sorted(f for f in os.listdir(d) if f.endswith('.html') and f not in SKIP)
    labels = {}
    idx = BeautifulSoup(open(os.path.join(d, 'index.html'), encoding='utf-8'), 'lxml')
    for a in idx.select('nav.main-nav a'):
        labels[a['href']] = clean(a.get_text())
    out = []
    for f in files:
        soup = BeautifulSoup(open(os.path.join(d, f), encoding='utf-8'), 'lxml')
        main = soup.find('main')
        if not main:
            continue
        h1 = main.find('h1')
        page = labels.get(f) or (clean(h1.get_text()) if h1 else f)
        cur = None
        entries = []
        def start(h):
            anchor = h.get('id')
            if not anchor:
                for p in h.parents:
                    if isinstance(p, Tag) and p.get('id') and p.name != 'main':
                        anchor = p['id']; break
            return {'t': clean(h.get_text()), 'u': f + ('#' + anchor if anchor else ''), 'p': page, 'x': []}
        for el in main.descendants:
            if isinstance(el, Tag) and el.name in ('h1', 'h2', 'h3'):
                cur = start(el); entries.append(cur)
            elif isinstance(el, NavigableString) and cur is not None:
                if el.find_parent(['h1', 'h2', 'h3', 'script', 'style', 'noscript']):
                    continue
                t = clean(str(el))
                if t:
                    cur['x'].append(t)
        for e in entries:
            e['x'] = clean(' '.join(e['x']))[:900]
            if e['t'] and (e['x'] or e['t']):
                out.append(e)
    path = os.path.join(d, 'search-index.json')
    json.dump(out, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print(lang, len(out), 'רשומות', os.path.getsize(path) // 1024, 'KB')

for lang, folder in LANGS.items():
    build(lang, folder)
