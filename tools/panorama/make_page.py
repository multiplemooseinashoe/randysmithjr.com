"""Writes panorama/index.html, with the City Park drawing and a plain list that work before the script runs."""
import json, os
from html import escape
HERE = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(HERE, '../../panorama')
D = json.load(open(f'{P}/data/city-park.json')); L = json.load(open(f'{HERE}/labels.json')); V = json.load(open(f'{HERE}/viewpoints.json'))
FT, MI = .3048, 1609.344
first = ['Mount Blue Sky', 'Longs Peak', 'Pikes Peak', 'James Peak', 'Mestaa’ėhehe Mountain', 'North Arapaho Peak', 'Mount Morrison', 'Devils Head', 'Lookout Mountain|Jefferson', 'Mount Audubon', 'Bergen Peak', 'Bear Peak|Boulder', 'The Flatirons']
order = first + [n for n in L['city-park'] if n not in first]; peaks = []
for n in order:
    n, _, c = n.partition('|')
    peaks.append(max((p for p in D['peaks'] if p['n'] == n and c in p['c'] and p['k'] in ('skyline', 'visible')), key=lambda p: (p['k'] == 'skyline', p['z'])))
rows = '\n'.join(f'<li><div class="row"><b>{escape(p["n"])}</b><span>{round(p["z"] / FT / 10) * 10:,} ft</span><small>{p["d"] / MI:.1f} miles, {p["b"]:.1f}°</small></div></li>' for p in peaks)
opts = ''.join(f'<button type="button" data-view="{k}" aria-pressed="{str(not i).lower()}">{escape(v["short"])}</button>' for i, (k, v) in enumerate(V.items()))


def count(view):
    """Summits in view. Two names on the same high point count once."""
    return str(len({(p['d'], p['b']) for p in json.load(open(f'{P}/data/{view}.json'))['peaks'] if p['k'] in ('skyline', 'visible')}))



t = open(f'{HERE}/page.html').read()
for k, v in dict(SEATS=count('city-park'), PLATE=count('city-park-home-plate'), ROWS=rows, OPTIONS=opts, NAMES=json.dumps([p['id'] for p in peaks])).items(): t = t.replace('{{' + k + '}}', v)
open(f'{P}/index.html', 'w').write(t)
