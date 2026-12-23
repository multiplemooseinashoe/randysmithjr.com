"""Lays out the 24 x 8 inch print as HTML. print.js turns it into the PDF and PNG.
Usage: python3 make_print.py VIEW FONT_CSS OUT.html"""
import json, os, re, sys
from html import escape
from PIL import ImageFont

HERE = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(HERE, '../../panorama')
view, css, out = sys.argv[1:4]; most = float(sys.argv[4]) if len(sys.argv) > 4 else 360   # optional: label nothing past this bearing
D = json.load(open(f'{P}/data/{view}.json')); art = open(f'{P}/data/{view}.svg').read()
names = json.load(open(f'{HERE}/labels.json'))[view]
FT, MI = .3048, 1609.344; HIGH, LOW = 2.6, -.6
W, H = 2304, 768; M = 34                     # CSS pixels: 96 to the inch
X0, X1 = M + 14, W - M - 14; K = (X1 - X0) / 180; V = 3 * K
BASE = 482                                    # where 0 degrees sits
X = lambda b: X0 + (b - 180) * K
Y = lambda a, k=V: BASE - a * k
f10 = lambda m: f'{round(m / FT / 10) * 10:,}'
peaks = []
for n in names:
    n, _, county = n.partition('|')
    c = [p for p in D['peaks'] if p['n'] == n and county in p['c'] and p['k'] in ('skyline', 'visible')]
    assert c, f'{n} is not visible'; peaks.append(max(c, key=lambda p: (p['k'] == 'skyline', p['z'])))
peaks = sorted((p for p in peaks if p['b'] < most), key=lambda p: p['b'])
# elbows: just above the range, spread so that parallel labels keep clear of one another
GAP = 25; xs = [X(p['b']) for p in peaks]
for _ in range(600):
    for i in range(len(xs) - 1):
        d = GAP - (xs[i + 1] - xs[i])
        if d > 0: xs[i] -= d / 2; xs[i + 1] += d / 2
    xs = [x + (X(p['b']) - x) * .02 for x, p in zip(xs, peaks)]
import math
T = math.radians(52); lab = []
for i, (p, x) in enumerate(zip(peaks, xs)):
    ax, ay = X(p['b']), Y(p['a']); ey = Y(2.25) - 26; L = 26 if i % 2 else 84
    tx, ty = x + L * math.cos(T), ey - L * math.sin(T)
    if p['k'] == 'visible': lab.append(f'<circle cx="{ax:.1f}" cy="{ay:.1f}" r="2.2"/>')
    lab.append(f'<path d="M{ax:.1f} {ay - 2.5:.1f}L{x:.1f} {ey:.1f}L{tx:.1f} {ty:.1f}"/><text transform="translate({tx + 3:.1f} {ty - 2:.1f}) rotate(-52)" y="3.5"><tspan class="n">{escape(p["n"])}</tspan><tspan class="e" dx="7">{f10(p["z"])}</tspan></text>')
foot = Y(LOW); rule = foot + 34
tick = ''.join(f'<path d="M{X(b):.1f} {rule}v{12 if b % 45 == 0 else 8 if b % 10 == 0 else 5}"/>' + (f'<text x="{X(b):.1f}" y="{rule + 27}">{b}°</text>' if b % 10 == 0 and b % 45 else '') for b in range(180, 361, 5))
card = ''.join(f'<text class="c" x="{X(b) + d:.1f}" y="{rule + 32}" style="text-anchor:{a}">{n}</text>' for b, n, a, d in ((180, 'S', 'start', 8), (225, 'SW', 'middle', 0), (270, 'W', 'middle', 0), (315, 'NW', 'middle', 0), (360, 'N', 'end', -8)))
inner = re.search(r'<svg[^>]*>(.*)</svg>', art, re.S)[1].replace('.r{stroke-width:.5', '.r{stroke-width:.32').replace('.a{stroke-width:.6}', '.a{stroke-width:.38}').replace('.b{stroke-width:.95}', '.b{stroke-width:.6}')
use = lambda k, base: f'<svg x="{X0}" y="{base - HIGH * k:.2f}" width="{X1 - X0}" height="{(HIGH - LOW) * k:.2f}" viewBox="0 0 18000 960" preserveAspectRatio="none">{inner}</svg>'
strip = 632
html = f'''<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>{D["title"]}</title><style>{open(css).read()}
@page{{size:24in 8in;margin:0}}*{{box-sizing:border-box}}html,body{{margin:0;width:{W}px;height:{H}px;background:#f5f2e8;-webkit-print-color-adjust:exact;overflow:hidden}}
body>svg{{display:block}}.frame{{fill:none;stroke:#16301f}}
.lab circle{{fill:#f5f2e8;stroke:#16301f;stroke-width:.6}}.lab path{{fill:none;stroke:#16301f;stroke-width:.6}}.n{{font:600 15px "Source Serif 4"}}.e{{font:400 11px "Overpass Mono"}}.lab text,.t{{fill:#16301f}}
.rule path{{stroke:#f5f2e8;stroke-width:.8}}.rule text{{font:400 11px "Overpass Mono";fill:#f5f2e8;text-anchor:middle}}.rule .c{{font:600 19px "Source Serif 4"}}
.t{{font:400 14px/1.5 "Source Serif 4"}}h1{{font:600 60px/1 "Source Serif 4";letter-spacing:-.015em;margin:0;color:#16301f}}
.top,.bot{{position:absolute;left:{X0}px;right:{W - X1}px;color:#16301f}}.top{{top:56px}}.top p{{font:italic 400 20px/1.4 "Source Serif 4";margin:10px 0 0}}
.bot{{top:{strip + 24}px;display:grid;grid-template-columns:1.1fr 1.35fr 1.35fr auto;gap:44px;font:400 13px/1.42 Overpass}}.bot .me{{text-align:right}}.bot b{{font:600 18px "Source Serif 4"}}.bot p{{margin:0}}</style>
<svg width="{W}" height="{H}"><rect class="frame" x="{M - 8}" y="{M - 8}" width="{W - 2 * M + 16}" height="{H - 2 * M + 16}" stroke-width="3"/><rect class="frame" x="{M}" y="{M}" width="{W - 2 * M}" height="{H - 2 * M}" stroke-width=".8"/>
{use(V, BASE)}<rect x="{X0}" y="{foot - 2}" width="{X1 - X0}" height="{rule + 46 - foot}" fill="#37594d"/>
{use(K, strip)}<g class="rule"><path d="M{X0} {rule}H{X1}"/>{tick}{card}</g><g class="lab">{''.join(lab)}</g>
</svg>
<div class="top"><h1>{D["title"]}</h1><p>South to north, from {json.load(open(f"{HERE}/viewpoints.json"))[view].get("caption", D["stand"])}</p></div>
<div class="bot"><p>Heights in the main drawing are stretched three times. The strip above is the same view at its true proportions. The numbers beside the names are feet above sea level.</p>
<p>This drawing models the terrain. Buildings, trees, weather and haze can change what you see. Elevations and sightlines are approximate.</p>
<p>Terrain from the U.S. Geological Survey’s 3D Elevation Program, 1/3 arc-second. Names from its Geographic Names Information System. Modeled in December 2026.</p>
<p class="me"><b>Randy Smith</b><br>randysmithjr.com</p></div></html>'''
open(out, 'w').write(html)
