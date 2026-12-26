#!/usr/bin/env python3
"""Put the three practice sites in one folder, to serve from one private address.

usage: build.py <folder holding the three repositories> <outdir>

The sites stay under their old folder names. They share saved progress, which a
browser keeps per address, so they must be served from the same one. Only files
committed to git are copied, without tools/ and dotfiles.
"""
import pathlib, shutil, subprocess, sys

SITES = ['shsat-practice', 'shsat-grammar', 'isee-practice']
OLD = 'https://nealweiner.github.io/'
here = pathlib.Path(__file__).resolve().parent
src, out = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve()
if out.exists() and any(out.iterdir()):
    sys.exit(f'{out} is not empty')

for site in SITES:
    files = subprocess.run(['git', '-C', str(src / site), 'ls-files', '-z'], check=True, capture_output=True, text=True).stdout.split('\0')
    for f in filter(None, files):
        if f.startswith(('tools/', '.')) or f.endswith('.md') or f == 'move.html':
            continue
        dest = out / site / f
        dest.parent.mkdir(parents=True, exist_ok=True)
        if f.endswith(('.html', '.js')):
            text = (src / site / f).read_text()
            text = text.replace(f"'{OLD}shsat-practice/parent.html'", "location.origin + '/shsat-practice/parent.html'")   # goes in emails
            for s in SITES:   # links between the sites stay on the new address
                text = text.replace(f'{OLD}{s}/', f'/{s}/')
            dest.write_text(text)
        else:
            shutil.copyfile(src / site / f, dest)
for page in ('index.html', 'import.html'):
    shutil.copyfile(here / page, out / page)
# keep the pages out of search engines and other sites' frames
(out / '_headers').write_text('/*\n  X-Robots-Tag: noindex\n  X-Frame-Options: DENY\n  Referrer-Policy: same-origin\n')
print(sum(p.is_file() for p in out.rglob('*')), 'files in', out)
