"""Writes panorama/index.html, with the City Park drawing and a plain list that work before the script runs."""
import json, math, os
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
    """Summits in view, counted the way the page's own list counts them."""
    return str(sum(p['k'] in ('skyline', 'visible') for p in json.load(open(f'{P}/data/{view}.json'))['peaks']))


def diamond():
    """The City Park diamond from above, north up, one unit to the foot. The infield and seats are traced from 1 meter lidar."""
    at = lambda b, ft: (ft * math.sin(math.radians(b)), -ft * math.cos(math.radians(b))); xy = lambda b, ft: '{:.1f} {:.1f}'.format(*at(b, ft))
    ix, iy = at(135, 45); rad = 82; dirt = ''
    for j in range(-26, 27):
        y = j * 3.1
        if abs(y) < rad: h = math.sqrt(rad ** 2 - y * y); dirt += f'M{ix - h:.1f} {iy + y:.1f}H{ix + h:.1f}'
    seats = ''.join(f'M{xy(257, r)}A{r} {r} 0 0 1 {xy(376, r)}' for r in (66, 69.5, 73, 76.5, 80)) + f'M{xy(257, 66)}L{xy(257, 80)}M{xy(16, 66)}L{xy(16, 80)}'
    bases = ''.join(f'<path d="M{x - 3} {y - 3}h6v6h-6z"/>' for x, y in ((90, 0), (90, 90), (0, 90))); mx, my = at(135, 60.5)
    dx, dy = at(V['city-park']['back']['bearing'], V['city-park']['back']['metres'] / FT)
    return (f'<svg class="park js" id="park" viewBox="-84 -84 202 202" role="img" aria-label="The diamond from above" style="--x:{dx:.1f}px;--y:{dy:.1f}px" hidden>'
            f'<path d="{seats}"/><circle cx="{ix:.1f}" cy="{iy:.1f}" r="{rad}"/><path class="dirt" d="{dirt}"/><path class="grass" d="M11 11H82V82H11Z"/><circle cx="{mx:.1f}" cy="{my:.1f}" r="9"/><g class="grass">{bases}</g>'
            f'<path class="plate" d="M0 0h5l2.5 2.5l-5 5l-2.5 -2.5z"/><circle class="you" r="6.5"/></svg>')



t = open(f'{HERE}/page.html').read()
for k, v in dict(DIAMOND=diamond(), SEATS=count('city-park'), PLATE=count('city-park-home-plate'), ROWS=rows, OPTIONS=opts, NAMES=json.dumps([p['id'] for p in peaks])).items(): t = t.replace('{{' + k + '}}', v)
open(f'{P}/index.html', 'w').write(t)
