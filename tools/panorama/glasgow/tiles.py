"""Ready-made pictures of the drawing at four sizes, from the city and land SVG pieces, so the browser doesn't redraw thousands of trees each time the view moves.
data/glasgow-tower/{size}/{layer}-{tenths of a degree}.webp. `city` holds the hills, buildings and trees together; `land` is the hills alone. Run it after city_draw.py.
tall-city and tall-land are the same for the stretched view: hills LAND times taller than life, and the city, the trees and the ground they stand on CITY times.
The two scales meet at HINGE, where the hills end and the city begins, so nothing leaves the ground. Keep these the same as in panorama.js and page.py.
LAYERS='tall-city tall-land' in the environment makes only those."""
import io, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
D = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../panorama/data/glasgow-tower'))
#        pixels a degree, degrees wide, degrees tall, scale it's drawn at, WebP quality
SIZES = [(16, 30, 20, 1, 62), (48, 30, 20, 2, 76), (96, 15, 20, 2, 72), (192, 7.5, 12, 2, 66)]
LAYERS = os.environ.get('LAYERS', 'city land tall-city tall-land').split()
HIGH, HINGE, LAND, CITY = 2, -.5, 4, 1.5
def scene(layer, x, w, tall, k):
    """The page for one picture, and its height: land and city pieces moved left by x pixels, drawn w pixels wide at k pixels a degree."""
    img = lambda l, top, v, i: f'<img src="file://{D}/{l}-{i:03d}.svg" style="position:absolute;left:{-x}px;top:{top}px;width:{30 * k}px;height:{20 * k * v}px">'
    if 'tall' not in layer: return (lambda i: ''.join(img(l, 0, 1, i) for l in (('land', 'city') if layer == 'city' else ('land',)))), tall * k
    edge = (HIGH - HINGE) * k * LAND; lift = edge - (HIGH - HINGE) * k * CITY; h = edge + (HINGE - HIGH + tall) * k * CITY
    box = lambda top, high, inside: f'<div style="position:absolute;left:0;top:{top}px;width:{w}px;height:{high}px;overflow:hidden">{inside}</div>'
    return (lambda i: box(0, edge, img('land', 0, LAND, i)) + box(edge, h - edge, img('land', lift - edge, CITY, i)) + (img('city', lift, CITY, i) if 'city' in layer else '')), h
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
