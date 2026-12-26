"""The page's drawings, as pictures of the finished artwork at 40 pixels to the degree inside an SVG, so that panorama.js can stretch them like the others:
panorama/data/acadia-cranberry.svg (true proportions), acadia-cranberry-tall.svg (land twice as tall, trees and buildings true) and acadia-cranberry-detail.webp, the true-scale strip beside the old postcard, with -detail-large.webp for its enlarged view.
The artwork itself is too heavy for a phone and stays in the private print repository. Then the picture for shared links.
Usage: python3 pictures.py TRUE.svg TALL.svg     (made by acadia/model/art.py in the private kit)    or: python3 pictures.py --social http://localhost:8000"""
import base64, io, json, os, re, sys
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../../..'); V = json.load(open(f'{HERE}/viewpoint.json')); PER, HIGH, LOW, FROM, SWEEP = 40, V['high'], V['low'], V['from'], V['sweep']; K = 2208 / SWEEP          # the artwork's scale, layout pixels to the degree


def shoot(b, file, relief, per, start=FROM, sweep=SWEEP, low=LOW, clear=True):
    s = open(file).read(); assert f'data-relief="{relief:g}" data-width="{SWEEP}"' in s, file; art = re.search(r'<svg[^>]*>(.*)</svg>', s, re.S)[1]; w, h = round(sweep * per), round((HIGH - low) * per * relief); g = b.new_page(viewport=dict(width=w, height=h))
    g.set_content(f'<style>body{{margin:0;background:{"none" if clear else "#f5f2e8"}}}svg{{display:block}}</style><svg width="{w}" height="{h}" viewBox="{(start - FROM) * K:.3f} {-HIGH * relief * K:.3f} {sweep * K:.3f} {(HIGH - low) * relief * K:.3f}" preserveAspectRatio="none">{art}</svg>')
    im = Image.open(io.BytesIO(g.screenshot(omit_background=clear))); g.close(); return im


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    if sys.argv[1] == '--social':
        g = b.new_page(viewport=dict(width=1340, height=1000), device_scale_factor=1200 / 1340); g.goto(sys.argv[2] + '/panorama/acadia/?bearing=355&span=94&scale=relief'); g.wait_for_timeout(3500)
        g.add_style_tag(content='header,.under,main,footer{display:none!important}.title{position:absolute;left:0;margin:0;width:1340px;text-align:center;font:600 54px/1.1 "Source Serif 4",serif;color:#16301f;z-index:9}body{padding-top:0!important}')
        g.evaluate("document.body.insertAdjacentHTML('beforeend','<p class=title>Mount Desert Island from the water</p>');dispatchEvent(new Event('resize'))"); g.wait_for_timeout(500)
        r = g.locator('#stage').bounding_box(); y = max(0, r['y'] + r['height'] - 610); g.evaluate(f"document.querySelector('.title').style.top='{r['y'] + r['height'] + 4}px'"); to = f'{ROOT}/img/panorama-acadia-social.png'; g.screenshot(path=to, clip=dict(x=0, y=y, width=1340, height=703.5))
        Image.open(to).convert('RGB').resize((1200, 630), Image.LANCZOS).save(to)
    else:
        for file, relief, name in ((sys.argv[1], 1, ''), (sys.argv[2], V['relief'], '-tall')):
            im = shoot(b, file, relief, PER); f = io.BytesIO(); im.save(f, 'WEBP', quality=72, method=6); W, H = SWEEP * 100, round((HIGH - LOW) * 300)
            out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none"><image width="{W}" height="{H}" preserveAspectRatio="none" href="data:image/webp;base64,{base64.b64encode(f.getvalue()).decode()}"/></svg>\n'
            open(f'{ROOT}/panorama/data/{V["id"]}{name}.svg', 'w').write(out); print(im.size, len(out) // 1024, 'KB')
        l, r = V['archive']['detail']; im = shoot(b, sys.argv[1], 1, 2000 / (r - l), l, r - l, -2.4, False).convert('RGB'); im.save(f'{ROOT}/panorama/data/{V["id"]}-detail.webp', quality=80, method=6); print('detail', im.size)
        im = shoot(b, sys.argv[1], 1, PER, l, r - l, -2.4, False).convert('RGB'); im.save(f'{ROOT}/panorama/data/{V["id"]}-detail-large.webp', quality=80, method=6); print('enlarged', im.size)          # no finer than the drawing on the page
    b.close()
