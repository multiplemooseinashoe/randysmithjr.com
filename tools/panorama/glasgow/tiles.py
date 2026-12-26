"""Ready-made pictures of the drawing at four sizes, from the city and land SVG pieces, so the browser doesn't redraw thousands of trees each time the view moves.
data/glasgow-tower/{size}/{layer}-{tenths of a degree}.webp. `city` holds the hills, buildings and trees together; `land` is the hills alone. Run it after city_draw.py.
tall-city and tall-land are the same for the stretched view: hills LAND times taller than life, and the city, the trees and the ground they stand on CITY times.
The two scales meet at HINGE, where the hills end and the city begins, so nothing leaves the ground. Woods, roofs and the wind turbine more than 3.3 km away keep their size and ride up with the hill they stand on, as they do in the print (`ride`). Keep these the same as in panorama.js and page.py.
LAYERS='tall-city tall-land' in the environment makes only those."""
import io, os, re, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
D = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../panorama/data/glasgow-tower'))
#        pixels a degree, degrees wide, degrees tall, scale it's drawn at, WebP quality
SIZES = [(16, 30, 20, 1, 62), (48, 30, 20, 2, 76), (96, 15, 20, 2, 72), (192, 7.5, 12, 2, 66)]
LAYERS = os.environ.get('LAYERS', 'city land tall-city tall-land').split()
HIGH, HINGE, LAND, CITY = 2, -.5, 2, 1
ROOM = 2          # degrees of extra sky above the pieces that `ride` makes
def ride(i):
    """Writes city piece i for the stretched view: far shapes lifted by as much as the ground under them. A row of trees follows the slope; a building or the turbine goes up whole."""
    s = open(f'{D}/city-{i:03d}.svg').read(); to = f'/tmp/ride-{i:03d}.svg'; up = lambda y: np.maximum(0, HIGH - y / 200 - HINGE) * (LAND - CITY) * 200
    def lift(sub, trees):
        v = [int(n) for n in re.findall(r'-?\d+', sub)]; p = [(v[0], v[1])]; curved = 'q' in sub
        for k in range(2, len(v) - 1, 2): x, y = p[2 * ((len(p) - 1) // 2)] if curved else p[-1]; p.append((x + v[k], y + v[k + 1]))
        p = np.array(p, float)
        if trees: e = len(p) - 1 - int(np.argmax(p[::-1, 0])); f = p[e:][::-1]; f = f[np.argsort(f[:, 0], kind='stable')]; p[:, 1] -= up(np.interp(p[:, 0], f[:, 0], f[:, 1]))
        else: p[:, 1] -= up(p[:, 1].max())
        p = np.rint(p).astype(int); q = [f'{x} {y}' for x, y in p]
        return f'M{q[0]}' + ('Q' if curved else 'L') + ' '.join(q[1:]) + 'z'
    s = re.sub(r'<path class="([wtuv])[678][^"]*" d="([^"]*)"', lambda m: m[0][:m.start(2) - m.start()] + ''.join(lift(d, m[1] in 'tuv') for d in m[2].split('M')[1:]) + '"', s)
    open(to, 'w').write(s.replace('height="4000" viewBox="0 0 6000 4000"', f'height="{4000 + ROOM * 200}" viewBox="0 {-ROOM * 200} 6000 {4000 + ROOM * 200}"')); return to
def scene(layer, x, w, tall, k):
    """The page for one picture, and its height: land and city pieces moved left by x pixels, drawn w pixels wide at k pixels a degree."""
    img = lambda l, top, v, i: f'<img src="file://{D}/{l}-{i:03d}.svg" style="position:absolute;left:{-x}px;top:{top}px;width:{30 * k}px;height:{20 * k * v}px">'
    if 'tall' not in layer: return (lambda i: ''.join(img(l, 0, 1, i) for l in (('land', 'city') if layer == 'city' else ('land',)))), tall * k
    edge = (HIGH - HINGE) * k * LAND; lift = edge - (HIGH - HINGE) * k * CITY; h = edge + (HINGE - HIGH + tall) * k * CITY
    box = lambda top, high, inside: f'<div style="position:absolute;left:0;top:{top}px;width:{w}px;height:{high}px;overflow:hidden">{inside}</div>'
    return (lambda i: box(0, edge, img('land', 0, LAND, i)) + box(edge, h - edge, img('land', lift - edge, CITY, i)) + (f'<img src="file://{ride(i)}" style="position:absolute;left:{-x}px;top:{lift - ROOM * k * CITY}px;width:{30 * k}px;height:{(20 + ROOM) * k * CITY}px">' if 'city' in layer else '')), h
def piece(i):
    from playwright.sync_api import sync_playwright
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        for n, wide, tall, scale, q in SIZES:
            k = n / scale; g = b.new_page(viewport=dict(width=round(wide * k), height=round(tall * k)), device_scale_factor=scale)
            for layer in LAYERS:
                os.makedirs(f'{D}/{n}', exist_ok=True)
                for j in range(round(30 / wide)):
                    draw, h = scene(layer, j * wide * k, round(wide * k), tall, k); im = draw(i); g.set_viewport_size(dict(width=round(wide * k), height=round(h)))
                    f = f'/tmp/tile-{i}.html'; open(f, 'w').write(f'<body style="margin:0;overflow:hidden">{im}'); g.goto('file://' + f); g.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
                    to = f'{D}/{n}/{layer}-{round((i + j * wide) * 10):04d}.webp'; Image.open(io.BytesIO(g.screenshot(omit_background=True))).save(to, 'WEBP', quality=q, method=4, alpha_quality=90); out.append((n, layer, os.path.getsize(to)))
            g.close()
        b.close()
    return out
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: R = [r for x in ex.map(piece, map(int, sys.argv[1:]) if sys.argv[1:] else range(0, 360, 30)) for r in x]
    for n, *_ in SIZES:
        for l in LAYERS: s = [r[2] for r in R if r[:2] == (n, l)]; print(n, l, len(s), 'pieces', sum(s) // 1024, 'KB, largest', max(s) // 1024)
