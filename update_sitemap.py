#!/usr/bin/env python3
"""Reconcile published sitemap entries, preserving editorial URL selection.

Use 'python3 update_sitemap.py --modified 2026-12-29 / income-tax-calculator.html
income-tax-calculator/' to update specific lastmod dates. A trailing slash
matches the published directory. Add new editorial pages in sitemap.xml.
"""
import argparse
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ORIGIN = 'https://www.quidwise.co.uk/'


def update_sitemap(xml, modified=None, paths=()):
    seen = set()

    def reconcile(match):
        entry = match.group()
        old = re.search(r'<loc>(.*?)</loc>', entry).group(1)
        if not old.startswith(ORIGIN):
            raise ValueError(old)
        path = old[len(ORIGIN):]
        if re.fullmatch(r'(income-tax|stamp-duty)-calculator/\d+(\.html)?', path):
            path = path.split('.')[0]
            source = (ROOT / (path+'.html')).read_text(encoding='utf-8')
            if f'rel="canonical" href="{ORIGIN}{path}"' not in source:
                raise ValueError(f'Check canonical tag for {path}')
        if path in seen:
            return ''
        seen.add(path)
        entry = entry.replace(old, ORIGIN+path)
        if modified and any((path or '/') == p or
                            (p != '/' and p.endswith('/') and path.startswith(p)) for p in paths):
            entry = re.sub('<lastmod>.*?</lastmod>', f'<lastmod>{modified}</lastmod>', entry)
        return entry
    return re.sub(r'<url>.*?</url>\s*', reconcile, xml, flags=re.S)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--modified', type=date.fromisoformat)
    parser.add_argument('paths', nargs='*')
    args = parser.parse_args()
    target = ROOT / 'sitemap.xml'
    result = update_sitemap(target.read_text(encoding='utf-8'), args.modified, args.paths)
    target.write_text(result, encoding='utf-8')
    print(result.count('<loc>'), 'URLs')
