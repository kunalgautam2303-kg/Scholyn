#!/usr/bin/env python3
"""Audits all generated HTML links against the actual Pages artifact."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[2] / 'artifacts' / 'github-pages'
PREFIX = '/Scholyn/'
HOST = 'https://preview.invalid'

class Links(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.urls = []

    def handle_starttag(self, tag, attrs):
        if tag == 'base':
            return
        self.urls.extend(v for k, v in attrs if k in ('href', 'src', 'action') and v)

files = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*') if p.is_file()}
if 'index.html' not in files:
    raise SystemExit('Preview artifact is missing its homepage.')
errors = Counter()
examples = {}
count = 0
for file in sorted(files):
    if not file.endswith(('.html', '.htm')):
        continue
    count += 1
    parser = Links()
    parser.feed((ROOT / file).read_text(encoding='utf-8'))
    for value in parser.urls:
        if value.startswith(('#', 'mailto:', 'tel:', 'javascript:', 'data:', 'https:', 'http:', '//')):
            continue
        url = urlsplit(urljoin(HOST + PREFIX + file, value))
        target = unquote(url.path)
        if not target.startswith(PREFIX):
            issue = ('escaped project base', target)
        else:
            rel = target[len(PREFIX):].rstrip('/')
            if not rel or rel in files or f'{rel}/index.html' in files:
                continue
            issue = ('missing local file or page', target)
        errors[issue] += 1
        examples.setdefault(issue, file)
for (kind, target), occurrences in errors.most_common(50):
    print(f'{kind}: {target} ({occurrences} links; e.g. {examples[(kind, target)]})')
print(f'Checked {count:,} HTML pages; {sum(errors.values()):,} unresolved static links.')
raise SystemExit(1 if errors else 0)
