"""The page's drawing, panorama/data/breckenridge-boreas-road.svg: a picture of the finished artwork at 40 pixels to the degree inside an SVG, so that panorama.js can stretch it like the others.
The artwork itself has 40,000 trees and strokes, too heavy for a phone, and stays in the private print repository. Then the picture for shared links.
Usage: python3 pictures.py ARTWORK.svg     (from the private kit: breckenridge/data/print/breckenridge-boreas-road-winter.svg)    or: python3 pictures.py --social http://localhost:8000"""
import base64, io, json, os, re, sys
from PIL import Image
from playwright.sync_api import sync_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '../../..'); V = json.load(open(f'{HERE}/viewpoint.json')); PER, HIGH, LOW = 40, V['high'], V['low']; K = 2208 / 120          # the print's scale, layout pixels to the degree

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    if sys.argv[1] == '--social':
        g = b.new_page(viewport=dict(width=1340, height=1000), device_scale_factor=1200 / 1340); g.goto(sys.argv[2] + '/panorama/breckenridge/?bearing=267&span=90'); g.wait_for_timeout(2500)
        g.add_style_tag(content='header,.under,main,footer{display:none!important}.title{position:absolute;left:0;margin:0;width:1340px;text-align:center;font:600 54px/1.1 "Source Serif 4",serif;color:#16301f;z-index:9}body{padding-top:0!important}')
        g.evaluate("document.body.insertAdjacentHTML('beforeend','<p class=title>The Tenmile Range from Breckenridge</p>');dispatchEvent(new Event('resize'))"); g.wait_for_timeout(500)
        r = g.locator('#stage').bounding_box(); y = max(0, r['y'] + r['height'] - 610); g.evaluate(f"document.querySelector('.title').style.top='{r['y'] + r['height'] + 4}px'"); g.screenshot(path=f'{ROOT}/img/panorama-breckenridge-social.png', clip=dict(x=0, y=y, width=1340, height=703.5))
        Image.open(f'{ROOT}/img/panorama-breckenridge-social.png').convert('RGB').resize((1200, 630), Image.LANCZOS).save(f'{ROOT}/img/panorama-breckenridge-social.png')
    else:
        art = re.search(r'<svg[^>]*>(.*)</svg>', open(sys.argv[1]).read(), re.S)[1]; w, h = 180 * PER, round((HIGH - LOW) * PER); g = b.new_page(viewport=dict(width=w, height=h))
        g.set_content(f'<style>body{{margin:0}}svg{{display:block}}</style><svg width="{w}" height="{h}" viewBox="0 {-HIGH * K:.3f} {180 * K:.0f} {(HIGH - LOW) * K:.3f}" preserveAspectRatio="none">{art}</svg>')
        im = Image.open(io.BytesIO(g.screenshot(omit_background=True))); f = io.BytesIO(); im.save(f, 'WEBP', quality=72, method=6); W, H = 18000, round((HIGH - LOW) * 300)
        out = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="none"><image width="{W}" height="{H}" preserveAspectRatio="none" href="data:image/webp;base64,{base64.b64encode(f.getvalue()).decode()}"/></svg>\n'
        open(f'{ROOT}/panorama/data/{V["id"]}.svg', 'w').write(out); print(im.size, len(out) // 1024, 'KB')
    b.close()
