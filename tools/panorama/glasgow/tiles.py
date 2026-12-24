"""Ready-made pictures of the drawing at four sizes, from the city and land SVG pieces, so the browser doesn't redraw thousands of trees each time the view moves.
data/glasgow-tower/{size}/{layer}-{tenths of a degree}.webp. `city` holds the hills, buildings and trees together; `land` is the hills alone. Run it after city_draw.py."""
import io, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
D = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../panorama/data/glasgow-tower'))
#        pixels a degree, degrees wide, degrees tall, scale it's drawn at, WebP quality
SIZES = [(16, 30, 20, 1, 62), (48, 30, 20, 2, 76), (96, 15, 20, 2, 72), (192, 7.5, 12, 2, 66)]
def piece(i):
    from playwright.sync_api import sync_playwright
    out = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        for n, wide, tall, scale, q in SIZES:
            k = n / scale; g = b.new_page(viewport=dict(width=round(wide * k), height=round(tall * k)), device_scale_factor=scale)
            for layer in ('city', 'land'):
                os.makedirs(f'{D}/{n}', exist_ok=True)
                for j in range(round(30 / wide)):
                    im = ''.join(f'<img src="file://{D}/{l}-{i:03d}.svg" style="position:absolute;left:{-j * wide * k}px;top:0;width:{30 * k}px;height:{20 * k}px">' for l in (('land', 'city') if layer == 'city' else ('land',)))
                    f = f'/tmp/tile-{i}.html'; open(f, 'w').write(f'<body style="margin:0;overflow:hidden">{im}'); g.goto('file://' + f); g.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
                    to = f'{D}/{n}/{layer}-{round((i + j * wide) * 10):04d}.webp'; Image.open(io.BytesIO(g.screenshot(omit_background=True))).save(to, 'WEBP', quality=q, method=4, alpha_quality=90); out.append((n, layer, os.path.getsize(to)))
            g.close()
        b.close()
    return out
if __name__ == '__main__':
    with ProcessPoolExecutor(3) as ex: R = [r for x in ex.map(piece, map(int, sys.argv[1:]) if sys.argv[1:] else range(0, 360, 30)) for r in x]
    for n, *_ in SIZES:
        for l in ('city', 'land'): s = [r[2] for r in R if r[:2] == (n, l)]; print(n, l, len(s), 'pieces', sum(s) // 1024, 'KB, largest', max(s) // 1024)
