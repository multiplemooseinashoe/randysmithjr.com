"""Writes panorama/acadia/index.html and panorama/data/acadia-sources.json. The page is the shared ../page.html with this view's words in place of Denver's.
The old postcard shows only when viewpoint.json has `archive.shown` true (permission is on file, with the private production records) and `archive.asset` names a picture that exists in panorama/archive/. Otherwise the page links to the record and asks for no picture.
`archive.match` stays null until the photograph and the model have been compared side by side. With [left, right] bearings there, the page gets the two buttons that open that part of the view and put the whole of it back.
`archive.horizon` is how far down the postcard its waterline is, as a share of its height. Measure it when the picture arrives, and the two waterlines line up. Show the whole postcard, with its handwriting and edges: never crop, clean or retouch it.
Usage: python3 page.py     or, to look at the other state without publishing it: python3 page.py --try PICTURE [--match LEFT,RIGHT] [--horizon SHARE] OUT.html"""
import base64, json, math, os, re, sys
from html import escape
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); T = os.path.join(HERE, '..'); P = os.path.join(T, '../../panorama'); V = json.load(open(f'{HERE}/viewpoint.json')); ID = V['id']
D = json.load(open(f'{P}/data/{ID}.json')); FEET = json.load(open(f'{T}/heights.json'))['feet']; FT, MI = .3048, 1609.344; by = {p['n']: p for p in D['peaks']}; high = lambda p: FEET.get(str(p['id'])) or p['z'] / FT; ten = lambda f: int(f / 10 + .5) * 10; deg = lambda b: f'{round(b, 1) % 360:.1f}°'
NAMES = [by[n] for n in V['labels']]; assert all(p['k'] in ('skyline', 'visible') and 't' not in p for p in NAMES)
one = by['Sargent Mountain']; assert one['k'] == 'hidden'; NAME = 'Mount Desert Island, From the Cranberry Isles'; FROM, TO = V['from'], V['from'] + V['sweep']
here = {str(p['id']): FEET[str(p['id'])] for p in D['peaks'] if str(p['id']) in FEET}; trial = sys.argv[1:2] == ['--try']
SCENE = {'from': FROM, 'to': TO, 'wrap': False, 'units': 'feet', 'high': V['high'], 'low': V['low'], 'unit': [100, 300], 'spans': [180, 120, 60, 30], 'least': 20, 'relief': False, 'scale': [V['relief'], 1], 'tall_art': True, 'taller': 'The land is drawn twice as tall as life. Trees, buildings and the monument keep their true proportions.', 'names': 4.2,
         'start': {'bearing': [350, 356], 'span': [120, 60]}, 'whole': 'Whole view', 'ask': {'id': one['id'], 'name': 'Sargent Mountain'}, 'heights': here, 'views': [ID], 'name': NAME, 'editions': {ID: 'Second proof'}, 'shop': {}, 'printed': {ID: 'Second proof.'}, 'trees': '',
         'bank': {'is': 'Closer land', 'by': 'Land close by', 'ground': 'Land close by', 'top': 'that land', 'where': 'from the water'}}


def locator():
    """The offshore eye point on the coastline and two contours, north up, the same small map as the print."""
    L = json.load(open(f'{HERE}/locator.json')); x, y, w, h = L['box']; a, b = L['cadillac']; r = 15; c = L['conv']; (p, q), (u, v) = ((r * math.sin(math.radians(d + c)), -r * math.cos(math.radians(d + c))) for d in (FROM, TO))
    return (f'<figure class="park tower"><svg viewBox="{x - .5} {y - .5} {w + 1} {h + 1}" role="img" aria-label="A map of the south side of Mount Desert Island. The viewpoint is on the water north of Little Cranberry Island, facing north to Cadillac Mountain."><g stroke-width=".35">' + ''.join(f'<path d="{d}"/>' for d in L['contours'].values())
            + f'</g><path d="M{x} {y}h{w}v{h}h{-w}z"/><path d="M0 0L{p:.1f} {q:.1f}A{r} {r} 0 0 1 {u:.1f} {v:.1f}z" fill="#e6cfbf" stroke="#a94f28"/><circle class="you" r="3.6"/><path d="M{a} {b - 4}l4 7h-8z" fill="#16301f"/><rect x="{a - 45}" y="{b - 5.4}" width="40" height="10.4" fill="#f5f2e8" stroke="none"/><text x="{a - 6}" y="{b + 3}" style="writing-mode:horizontal-tb;text-anchor:end;font:600 9.5px &quot;Source Serif 4&quot;,serif">Cadillac</text></svg><figcaption>On the water, off Little Cranberry Island</figcaption></figure>')


def archive():
    """The section about the old postcard. The copy, caption and credit are Randy's; don't reword them."""
    A = dict(V['archive']); folder = f'{P}/archive'; src = '{{HERE}}archive/' + str(A['asset'])
    if trial: A.update(shown=True, asset=sys.argv[2], match=[int(v) for v in sys.argv[sys.argv.index('--match') + 1].split(',')] if '--match' in sys.argv else None, horizon=float(sys.argv[sys.argv.index('--horizon') + 1]) if '--horizon' in sys.argv else None); folder = ''
    file = os.path.join(folder, A['asset'] or ''); src = 'data:image/png;base64,' + base64.b64encode(open(file, 'rb').read()).decode() if trial else src; licensed = bool(A['shown'] and A['asset'] and os.path.isfile(file)); l, r = A['match'] or A['detail']
    seen = [p['n'] for p in sorted((by[n] for n in V['labels']), key=lambda p: p['b']) if l < p['b'] < r]; w, h = Image.open(f'{P}/data/{ID}-detail.webp').size; span = f'{l % 360:03d}° through north to {r % 360:03d}°'
    card = ''
    if licensed:
        W, H = Image.open(file).size
        # if the picture doesn't arrive, the page falls back to the link to the record
        card = (f'<figure class="card"><img src="{src}" width="{W}" height="{H}" loading="lazy" alt="A schooner at the right edge of a rocky cove, with a line of rounded mountains across the water and a handwritten note in the sky." onerror="this.closest(\'.then\').classList.remove(\'pair\');this.parentNode.remove()">'
                '<figcaption class="caption"><span class="credit">Collections of <a href="https://www.jesuplibrary.org/">Jesup Memorial Library</a></span>Mount Desert Island, ca. 1900<br>C. A. Townsend • Postcard • Maine Memory Network #24973 • JML PC 24973</figcaption></figure>')
    style = ''
    if licensed and A['horizon']:          # side by side, the two waterlines sit at one height: how far down each picture's is, in widths
        W, H = Image.open(file).size; sea = V['high'] / (V['high'] + 2.4) * h / w; style = f' style="--drop:{A["horizon"] * H / W - sea:.4f}"'
    acts = f'<button type="button" class="link" data-find="{l},{r}" data-says="{span}">Find this view</button><button type="button" class="link" data-all>Show all 180°</button>' if A['match'] else ''
    cite = '' if licensed else '<p class="cite">Mount Desert Island, ca. 1900<br>C. A. Townsend • Postcard • Maine Memory Network #24973 • JML PC 24973</p>'
    return f'''<section id="then">
<h2>Acadia around 1900</h2>
<p>C. A. Townsend photographed Mount Desert Island from Little Cranberry Island around 1900. The drawing looks back at the same mountains from a little farther out on the water. Follow the dips in the skyline to see how the peaks line up as the viewpoint shifts.</p>
{cite}<div class="then{' pair' if licensed else ''}"{style}>{card}<figure class="modern"><a class="enlarge" href="{{{{HERE}}}}data/{ID}-detail-large.webp"><img src="{{{{HERE}}}}data/{ID}-detail.webp" width="{w}" height="{h}" loading="lazy" alt="Drawing of the mountains across the water at true scale. From left to right: {', '.join(seen[:-1])} and {seen[-1]}."><span>Enlarge</span></a><figcaption class="caption">The modern skyline at true scale, looking northwest through northeast. The two views were taken from slightly different positions.</figcaption></figure></div>
<p class="acts">{acts}<a href="https://www.mainememory.net/record/24973">View the original postcard</a></p>
</section>
'''


rows = '\n'.join(f'<li><div class="row"><b>{escape(p["n"])}</b><span>{ten(high(p)):,} ft</span><small>{p["d"] / MI:.1f} miles, {deg(p["b"])}</small></div></li>' for p in NAMES)
x = dict(TAB='Mount Desert Island from the Cranberry Isles', TITLE='Mount Desert Island from the Cranberry Isles', PATH='acadia/', SITE='../../', HERE='../', VIEW=ID, SOCIAL='panorama-acadia-social.png', SOCIALALT='Drawing of the mountains of Mount Desert Island across the water, with the summits labeled',
    ABOUT='A labeled drawing of the mountains of Acadia National Park from the water off the Cranberry Isles, Maine, from Bernard Mountain to Schoodic Head.', OTHERS='<a href="../">City Park</a><a href="../breckenridge/">Breckenridge</a><a href="../glasgow/">Glasgow</a>', INSET=locator(), TOWN='', ROWS=rows, PRINTALT='The Mount Desert Island print',
    INTRO='<p>From the water north of Little Cranberry Island, the mountains of Acadia rise above a narrow strip of forest and granite. Penobscot hides the taller Sargent Mountain behind it.</p>',
    DISCLOSE='The drawing leaves out boats, buoys, docks and roads. It isn’t for navigation.', RISE='Heights and widths are at the same scale.', PRINTRISE='The land on the print is twice as tall as life. Trees, buildings and the Bunker Ledge monument keep their true proportions.', WHICH='Second proof.', SUBJECT='Print%3A%20Mount%20Desert%20Island',
    SPOT=f'''<p>The view is from 44.2750° N, 68.2300° W, on open water. Your eye is 3 meters, about 10 feet, above mean sea level. NOAA’s tide station at Bar Harbor puts that level about 0.3 feet below zero on the survey’s height scale. With the eye 5 feet higher or lower, about what the tide does, no named summit slips behind closer ground.</p>
<p>The trees come from a laser survey flown in 2021, and each one stands where the laser found it, at its measured height. Bare rock comes from aerial photographs. The buildings are OpenStreetMap’s outlines with heights from the survey, and their roofs are simplified. The coast and the low ledges come from the same survey and from one NOAA flew in 2022 and 2023.</p>
<p>The white pyramid at about 45° is the Bunker Ledge monument, half a mile away. Both laser surveys show it, with its top about 25 feet above the zero of the height scale.</p>
<p>Day Mountain stands in front of Cadillac but doesn’t reach its top. Day’s own top is behind trees, so it isn’t named.</p>''',
    NEAR='<p>Within a few miles the ground comes from laser surveys, with a height every meter or two. Past that it’s the 1/3 arc-second national model.</p>', CHECK='', FOOT='', SCENE=json.dumps(SCENE, ensure_ascii=False), NAMES=json.dumps([p['id'] for p in NAMES]))
t = open(f'{T}/page.html').read()


def swap(a, b, whole=None):
    """Replace one passage of the shared page that only fits Denver. With `whole`, everything from a to the end of `whole` goes."""
    global t
    assert t.count(a) == 1, a
    if whole: i = t.index(a); t = t[:i] + b + t[t.index(whole, i) + len(whole):]
    else: t = t.replace(a, b)


swap('Panorama of the Front Range from south to north.', 'Panorama of Mount Desert Island from west through north to east.')
swap('The mountains west of Denver, from Pikes Peak in the south, past Mount Blue Sky, to Longs Peak and the Mummy Range in the north', 'The mountains of Mount Desert Island across the water, from Bernard Mountain in the west, past Penobscot, Pemetic and Cadillac, to Champlain Mountain and Schoodic Head in the east')
swap('<div class="where js" id="view" role="group" aria-label="Where you’re standing" hidden>{{OPTIONS}}</div>\n', ''); swap('<body data-here="{{HERE}}">', '<body data-here="{{HERE}}" class="snow sea">')
swap('Whole range</button>', 'Whole view</button>'); 
# the old postcard comes first, then the peak panel with the search right under it, then the note about the drawing
i = t.index('<p class="model">'); j = t.index('</p>\n', i) + 5; note = t[i:j]; t = t[:i] + t[j:]
swap('<main>\n', '<main>\n' + archive()); swap('<section id="peaks">\n<h2>Find a summit</h2>', '<section id="peaks" class="find-here" aria-label="Find a summit">'); swap('<button type="button" class="link" id="more" hidden></button>\n</section>\n', '<button type="button" class="link" id="more" hidden></button>\n' + note + '</section>\n')
swap('<label><input type="checkbox" id="true">True proportions</label>', '<span class="scales" role="radiogroup" aria-label="Scale"><label><input type="radio" name="scale" id="true" checked>True scale</label><label><input type="radio" name="scale" id="stretch">Print view (2× terrain)</label></span>')
swap('For every fiftieth of a degree from south to north, the model walks 112 miles across the ground in steps of about 25 feet and keeps', 'For every fiftieth of a degree from west through north to east, the model walks 61 miles across the land and water, in small steps at first and longer ones farther out, and keeps')
swap(' Your eye is 5 feet 7 inches off the ground.', ''); swap(' The colors change at 17 and 32 miles.', '')
swap(' The Flatirons are a row of rock slabs, so their marker is on the Third Flatiron.', '')
swap('The ones over 14,000 feet are the National Geodetic Survey’s <a href="https://geodesy.noaa.gov/web/news/moving-mountains.shtml">2024 measurements</a>. Most of the others come', 'Most of them come')
swap(' The shading follows the real slopes, lit from the south.', '')
swap('<p>Terrain: <a href="https://www.usgs.gov/3d-elevation-program">', '''<p>Terrain, laser survey and aerial photographs: <a href="https://www.usgs.gov/3d-elevation-program">U.S. Geological Survey</a>. Coast: <a href="https://coast.noaa.gov/digitalcoast/">NOAA National Geodetic Survey</a>, 2022 and 2023. Names: <a href="https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data">Geographic Names Information System</a>. All are in the public domain. Buildings: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, by way of Overture Maps. All downloaded December 25, 2026.</p>
<p>This is my own project. The National Park Service isn’t involved in it.</p>''', '</p>')
swap('data/sources.json', 'data/acadia-sources.json')
for k, v in x.items(): t = t.replace('{{' + k + '}}', str(v))
assert '{{' not in t, re.findall(r'\{\{\w+', t)
if trial: open(sys.argv[-1], 'w').write(t); print('trial page', sys.argv[-1]); sys.exit()
assert 'archive/' not in t or (V['archive']['shown'] and V['archive']['asset']); os.makedirs(f'{P}/acadia', exist_ok=True); open(f'{P}/acadia/index.html', 'w').write(t)

GOT = '2026-12-25'; USGS = 'U.S. public domain'; L = D['landmark']
json.dump(dict(title=V['title'], built=GOT,
    viewpoint=dict(place='Open water north of Little Cranberry Island, Maine', longitude=D['lon'], latitude=D['lat'], horizontal='NAD 83, the same as WGS 84 to within about 2 m', vertical='NAVD 88, metres', eye_above_mean_sea_level_m=D['eye'], mean_sea_level_m=D['ground'], eye_m=round(D['ground'] + D['eye'], 2), tide=V['sea_note'], checked='Summits were also traced with the eye 1.61 m higher and lower, half the mean range of tide.', unresolved=['The skyline has not been compared with a photograph from the water.']),
    layers=dict(near_terrain=dict(name='USGS 3DEP 1 meter DEM, ME_MidCoast_2021 and ME_MidCentral', url='https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/', use='Mount Desert Island and the islands around it', downloaded=GOT, license=USGS),
        far_terrain=dict(name='USGS 3DEP 1/3 arc-second DEM', url='https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/', use='Ground farther out, to 99 km', downloaded=GOT, license=USGS),
        coast=dict(name='2022-2023 NOAA NGS Topobathy Lidar: Coastal Maine', flown='2022-10-06 to 2023-12-16', url='https://noaa-nos-coastal-lidar-pds.s3.amazonaws.com/', use='Shore, low ledges and a second look at the Bunker Ledge monument. NAVD 88, like the rest.', downloaded=GOT, license=USGS),
        lidar=dict(name='USGS lidar point cloud, ME_MidCoast_1_2021', url='https://usgs-lidar-public.s3.amazonaws.com/', use='Trees, building heights and the monument', downloaded=GOT, license=USGS),
        imagery=dict(name='USDA NAIP aerial photographs, from USGS', use='Where rock is bare', downloaded=GOT, license=USGS),
        buildings=dict(name='OpenStreetMap building outlines, by way of Overture Maps', release='2026-12-16.0', url='https://overturemaps.org/', downloaded=GOT, credit='© OpenStreetMap contributors', license='Open Database License'),
        names=dict(name='USGS Geographic Names Information System, Domestic Names, Maine', license=USGS)),
    landmark=dict(name=L['name'], spot=L['spot'], bearing=round(L['b'] % 360, 2), distance_m=L['d'], top_m=L['top'], evidence='In the 2021 and 2022 laser surveys and in NOAA’s Coast Pilot, which describes a white pyramidal stone structure on the southwestern islet of East Bunker Ledge.'),
    settings=dict(bearings='260 through north to 080 true, every 0.02 degrees. The data file runs them on past north as 260 to 440.', range_m=99000, earth_radius_m=6371000, refraction_k=.857, scale='True proportions, or land at twice its height with trees, buildings and the monument true'),
    left_out=['Boats, buoys, docks and roads', 'Sargent Mountain (behind Penobscot) and Day Mountain (its top is behind trees) are not named on the drawing'], archive=dict(record='https://www.mainememory.net/record/24973', shown=V['archive']['shown']), print_and_page='Both use the same summit data and artwork'), open(f'{P}/data/acadia-sources.json', 'w'), indent=1, ensure_ascii=False)
print('page', len(t) // 1024, 'KB')
