"""The still picture that shows before the script runs, data/glasgow-tower.svg, and the picture for shared links, img/panorama-glasgow-social.png.
Both are taken from the finished page, so serve the site first: python3 pictures.py http://localhost:8123"""
import base64, io, json, os, sys
from html import escape
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..'); URL = sys.argv[1] + '/panorama/glasgow/'; D = {p['id']: p for p in json.load(open(f'{ROOT}/panorama/data/glasgow-tower.json'))['peaks']}
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None); g = b.new_page(viewport=dict(width=1600, height=1200), device_scale_factor=1.5)
    g.goto(URL + '?bearing=340&span=60&names=false', wait_until='networkidle'); g.wait_for_timeout(800); a = g.locator('#art').evaluate('e=>{const r=e.getBoundingClientRect();return[r.top+scrollY,r.height]}'); K = 1600 / 60
    top = a[0]; h = round(9.5 * K); im = Image.open(io.BytesIO(g.screenshot(full_page=True, omit_background=True, clip=dict(x=0, y=top, width=1600, height=h)))).convert('RGB'); buf = io.BytesIO(); im.save(buf, 'WEBP', quality=74, method=6)
    lab = ''
    for i, up in (('duncolm', 0), ('ben-lomond', 0), ('an-caisteal', 0), ('ben-more', 0), ('dumgoyne', 0), ('earls-seat', 0)):
        q = D[i]; x = (q['b'] - 310) % 360 * K; y = 230 + (2 - q['a']) * K; lab += f'<path d="M{x:.1f} {y - 3:.1f}V225l30 -38" fill="none" stroke="#16301f"/><text transform="translate({x + 34:.1f} 183) rotate(-52)" y="5">{escape(q["n"])}</text>'
    H = 230 + h; open(f'{ROOT}/panorama/data/glasgow-tower.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 {H}" font-family="\'Source Serif 4\',Georgia,serif" font-weight="600" font-size="19" fill="#16301f"><title>Glasgow from the University Tower, looking north</title><rect width="1600" height="{H}" fill="#f5f2e8"/><image y="230" width="1600" height="{h}" href="data:image/webp;base64,{base64.b64encode(buf.getvalue()).decode()}"/>{lab}</svg>\n')
    g = b.new_page(viewport=dict(width=1200, height=1400)); g.goto(URL + '?bearing=342&span=60&peak=ben-lomond', wait_until='networkidle'); g.wait_for_timeout(800)
    g.add_style_tag(content='.bar,.under,main,footer{display:none!important}body{overflow:hidden}.title{position:absolute;left:40px;top:28px;z-index:9;font:600 54px/1 "Source Serif 4",serif;color:#16301f;margin:0}.stage{margin-top:20px}')
    g.evaluate("document.body.insertAdjacentHTML('beforeend','<p class=title>Glasgow from the University Tower</p>');dispatchEvent(new Event('resize'))"); g.wait_for_timeout(400); g.screenshot(path=f'{ROOT}/img/panorama-glasgow-social.png', clip=dict(x=0, y=0, width=1200, height=630)); b.close()
