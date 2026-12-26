#!/usr/bin/env python3
"""Puts Wave's page (index.html) together from the source files in this folder.

The files are joined, unchanged, in the order listed in parts.txt:
  page/     the page itself (the HTML around the styles and the scripts)
  styles/   how Wave looks, one file per area or theme
  scripts/  what Wave does, one file per area or theme

    python3 src/build.py           writes ../index.html
    python3 src/build.py --check   only says whether ../index.html is up to date

index.html stays ONE file on purpose: the apps download exactly that file when Wave updates,
so a half-finished download can never leave a Wave that is missing a piece.
"""
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
out = os.path.join(os.path.dirname(here), 'index.html')
names = [l.strip() for l in open(os.path.join(here, 'parts.txt'), encoding='utf8') if l.strip() and not l.startswith('#')]
page = ''.join(open(os.path.join(here, n), encoding='utf8', newline='').read() for n in names)
# The build number is in two places that must agree: the page (BUILD) and sw.js ("wave-mp4-v68"). The Android app reads the
# small sw.js first to see whether the website has a newer Wave, so a build whose sw.js was left behind would never reach it.
import re
def builds():
    b = re.search(r'const APP_VERSION = \d+, BUILD = (\d+);', page)
    try: v = re.search(r'wave-mp4-v(\d+)', open(os.path.join(os.path.dirname(here), 'sw.js'), encoding='utf8').read())
    except OSError: v = None
    return (b.group(1) if b else '?'), (v.group(1) if v else '?')
b, v = builds()
agree = b == v and b != '?'
if not agree: print(f'THE BUILD NUMBERS DO NOT AGREE: the page says build {b}, sw.js says {v}. Put the same number in both.')
if '--check' in sys.argv:
    same = os.path.exists(out) and open(out, encoding='utf8', newline='').read() == page
    print('index.html is up to date' if same else 'index.html is NOT up to date: run python3 src/build.py')
    sys.exit(0 if same and agree else 1)
open(out, 'w', encoding='utf8', newline='').write(page)
print('index.html written from', len(names), 'files,', len(page), 'characters')
