"""Writes panorama/breckenridge/index.html and panorama/data/breckenridge-sources.json. The page is the shared ../page.html with this view's words in place of Denver's."""
import json, os, re
from html import escape
HERE = os.path.dirname(os.path.abspath(__file__)); T = os.path.join(HERE, '..'); P = os.path.join(T, '../../panorama'); V = json.load(open(f'{HERE}/viewpoint.json')); ID = V['id']
D = json.load(open(f'{P}/data/{ID}.json')); FEET = json.load(open(f'{T}/heights.json'))['feet']; FT, MI = .3048, 1609.344; by = {p['n']: p for p in D['peaks']}; high = lambda p: FEET.get(str(p['id'])) or p['z'] / FT; ten = lambda f: int(f / 10 + .5) * 10
NAMES = [by[n] for n in V['labels']]; assert all(p['k'] in ('skyline', 'visible') for p in NAMES); assert {p['n'] for p in D['peaks'] if p['k'] in ('skyline', 'visible')} == set(V['labels'])
one = by['Peak 1']; assert one['k'] == 'hidden'; away = f'{one["f"][0] / FT / 10:.0f}0'; NAME = 'The Tenmile Range, From Breckenridge, Colorado'
here = {str(p['id']): FEET[str(p['id'])] for p in D['peaks'] if str(p['id']) in FEET}
SCENE = {'from': 180, 'to': 360, 'wrap': False, 'units': 'feet', 'high': V['high'], 'low': V['low'], 'unit': [100, 300], 'spans': [180, 90, 60, 30], 'least': 20, 'relief': False, 'scale': [2, 2], 'taller': 'Everything is drawn twice as tall as life.', 'names': 9.9,
         'start': {'bearing': [256, 266], 'span': [90, 60]}, 'whole': 'Whole view', 'ask': {'id': one['id'], 'name': 'Peak 1'}, 'heights': here, 'views': [ID], 'name': NAME, 'editions': {ID: 'Colorado No. 1'}, 'shop': {}, 'printed': {ID: 'Colorado No. 1, first proof.'},
         'trees': '', 'bank': {'is': 'The hill beside the lodge', 'by': 'The hill just northwest of the lodge', 'ground': 'The hill just northwest of the lodge', 'top': 'the hill', 'where': 'from the deck'}}


def locator():
    """The deck on 500 foot contours, north up, the same small map as the print."""
    L = json.load(open(f'{HERE}/locator.json')); x, y, w, h = L['box']; a, b = L['peaks']['8']
    return (f'<figure class="park tower"><svg viewBox="{x - .5} {y - .5} {w + 1} {h + 1}" role="img" aria-label="A map of the Tenmile Range. The deck is on the east side of town, facing west to Peak 8."><g stroke-width=".35">' + ''.join(f'<path d="{d}"/>' for d in L['contours'].values())
            + f'</g><path d="M{x} {y}h{w}v{h}h{-w}z"/><path d="M0 -15A15 15 0 0 0 0 15z" fill="#e6cfbf" stroke="#a94f28"/><circle class="you" r="3.6"/><path d="M{a} {b - 4}l4 7h-8z" fill="#16301f"/><rect x="{a + 5}" y="{b - 5.4}" width="29" height="10.4" fill="#f5f2e8" stroke="none"/><text x="{a + 6}" y="{b + 3}" style="writing-mode:horizontal-tb;text-anchor:start;font:600 9.5px &quot;Source Serif 4&quot;,serif">Peak 8</text></svg><figcaption>Sky View Deck, The Lodge at Breckenridge</figcaption></figure>')


rows = '\n'.join(f'<li><div class="row"><b>{escape(p["n"])}</b><span>{ten(high(p)):,} ft</span><small>{p["d"] / MI:.1f} miles, {p["b"]:.1f}°</small></div></li>' for p in NAMES)
x = dict(TAB='The Tenmile Range from Breckenridge', TITLE='The Tenmile Range from Breckenridge', PATH='breckenridge/', SITE='../../', HERE='../', VIEW=ID, SOCIAL='panorama-breckenridge-social.png', SOCIALALT='Drawing of Peaks 6 to 10 and their ski runs above Breckenridge, with the peaks labeled',
    ABOUT='A labeled winter drawing of the Tenmile Range from Breckenridge, Colorado, with the ski runs, the forest and the town at true scale.', OTHERS='<a href="../">City Park</a><a href="../museum/">Denver museum</a><a href="../glasgow/">Glasgow</a>', INSET=locator(), OPTIONS='', TOWN='', ROWS=rows, PRINTALT='The Tenmile Range print',
    INTRO=f'<p>From the Sky View Deck of The Lodge at Breckenridge, you look west at Peaks 6 to 10 and the ski runs below them.</p><p>Peak 1 is out there too, but a hill {away} feet from the deck hides it.</p>',
    DISCLOSE='This is a winter drawing. It leaves out the lodge, the railing and the closest trees and buildings, which hide much of the range from the real deck.', RISE='Heights and widths are at the same scale.', PRINTRISE='Everything on the print is at true proportions.', WHICH='Colorado No. 1, first proof.', SUBJECT='Print%3A%20The%20Tenmile%20Range',
    SPOT=f'''<p>The view is from the west end of the deck, with the floor at {D["ground"] / FT:,.0f} feet above sea level. I found the deck and its height in a 2016 laser survey of the area.</p>
<p>The trees and ski runs come from the same survey. Every tree within about a mile stands where the laser found it, at its measured height. Farther out, the forest and its clearings are measured, but the marks for single trees are only texture. I added clearings made since 2016 from satellite pictures taken in March and October 2026. The buildings are OpenStreetMap’s outlines with heights from the survey, and their roofs are simplified. Some buildings put up since 2016 are missing.</p>
<p>In the survey, trees beside the lodge stand in front of most of these summits. I left out the trees and buildings within about 820 feet, or only the trees within 230 feet from 302° north. The lodge’s own walls block the real view from about 308° north.</p>''',
    NEAR='<p>The nearest 1,000 feet come from the laser survey, with a height every 3 feet. That matters here, because the hill beside the lodge decides which peaks you can see to the north.</p>', CHECK='', SCENE=json.dumps(SCENE, ensure_ascii=False), NAMES=json.dumps([p['id'] for p in NAMES]))
t = open(f'{T}/page.html').read()


def swap(a, b, whole=None):
    """Replace one passage of the shared page that only fits Denver. With `whole`, everything from a to the end of `whole` goes."""
    global t
    assert t.count(a) == 1, a
    if whole: i = t.index(a); t = t[:i] + b + t[t.index(whole, i) + len(whole):]
    else: t = t.replace(a, b)


swap('Panorama of the Front Range from south to north.', 'Panorama of the Tenmile Range from south to north.')
swap('The mountains west of Denver, from Pikes Peak in the south, past Mount Blue Sky, to Longs Peak and the Mummy Range in the north', 'The Tenmile Range above Breckenridge in winter, with ski runs on Peaks 6 to 10, the town below and a snowy hill to the north')
swap('<div class="where js" id="view" role="group" aria-label="Where you’re standing" hidden>{{OPTIONS}}</div>\n', ''); x.pop('OPTIONS')
swap('<body data-here="{{HERE}}">', '<body data-here="{{HERE}}" class="snow">')
swap('Whole range</button>', 'Whole view</button>')
swap('the model walks 112 miles across', 'the model walks 61 miles across'); swap('Your eye is 5 feet 7 inches off the ground.', 'Your eye is 5 feet 3 inches above the deck.'); swap(' The colors change at 17 and 32 miles.', '')
swap(' The Flatirons are a row of rock slabs, so their marker is on the Third Flatiron.', ' The official names are spelled out, such as Peak Eight. I use the numerals everyone in town uses.')
swap('<p>Terrain: <a href="https://www.usgs.gov/3d-elevation-program">', '''<p>Terrain and laser survey: <a href="https://www.usgs.gov/3d-elevation-program">U.S. Geological Survey, 3D Elevation Program</a>, 1/3 arc-second and 1 meter, with the 2016 lidar point cloud. Names: <a href="https://www.usgs.gov/us-board-on-geographic-names/download-gnis-data">Geographic Names Information System</a>. All are in the public domain. Buildings: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, by way of Overture Maps. Contains modified Copernicus Sentinel data 2026. All downloaded December 24, 2026.</p>
<p>This is my own project. The Lodge at Breckenridge and the ski resort aren’t involved in it.</p>''', '</p>')
swap('data/sources.json', 'data/breckenridge-sources.json'); x['FOOT'] = ''
swap('<p class="buy">', '<figure><img src="{{HERE}}prints/{{VIEW}}-west.webp" width="1200" height="708" loading="lazy" alt="Peaks 9, 8, 7 and 6 on the print, with the ski runs below them and the edge of town"><figcaption class="caption">A closer look at the print, facing west. The watermark isn’t on the print.</figcaption></figure>\n<p class="buy">')
for k, v in x.items(): t = t.replace('{{' + k + '}}', str(v))
assert '{{' not in t, re.findall(r'\{\{\w+', t); os.makedirs(f'{P}/breckenridge', exist_ok=True); open(f'{P}/breckenridge/index.html', 'w').write(t)

GOT = '2026-12-24'; USGS = 'U.S. public domain'
json.dump(dict(title=V['title'], built=GOT,
    viewpoint=dict(place='Sky View Deck, The Lodge at Breckenridge: the west end of the deck', longitude=D['lon'], latitude=D['lat'], horizontal='NAD 83, the same as WGS 84 to within about 2 m', vertical='NAVD 88, metres', deck_floor_m=D['ground'], eye_above_floor_m=D['eye'], eye_m=round(D['ground'] + D['eye'], 2),
        evidence='Median of 297 laser returns on the deck, flown in 2016. They agree to about 4 cm.', checked='On USGS aerial imagery the spot falls at the west end of the lodge’s southwest side, within about 3 m.', unresolved=['The skyline has not been compared with photographs from the deck.']),
    layers=dict(terrain=dict(name='USGS 3DEP 1/3 arc-second DEM', url='https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/', use='Ground out to 99 km', downloaded=GOT, license=USGS),
        near_terrain=dict(name='USGS 3DEP 1 meter DEM, CO_Central_Western_2016', url='https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/', use='Ground near the lodge, the slopes in the drawing and summit heights', downloaded=GOT, license=USGS),
        lidar=dict(name='USGS lidar point cloud, CO_Central_Western_2016', url='https://usgs-lidar-public.s3.amazonaws.com/', use='Trees, clearings, building heights and the deck', downloaded=GOT, license=USGS),
        satellite=dict(name='Copernicus Sentinel-2 L2A, tile 13SDD', pictures=['2026-03-08', '2026-10-02'], use='Clearings made since 2016 and a check on the ski runs', downloaded=GOT, credit='Contains modified Copernicus Sentinel data 2026'),
        buildings=dict(name='OpenStreetMap building outlines, by way of Overture Maps', release='2026-12-16.0', url='https://overturemaps.org/', downloaded=GOT, credit='© OpenStreetMap contributors', license='Open Database License'),
        names=dict(name='USGS Geographic Names Information System, Domestic Names, Colorado, Summit class', note='Peaks 1 to 10 are official as "Peak One" and so on. The official form is kept as gnis in the data file.', license=USGS)),
    settings=dict(bearings='180 to 360 true, every 0.02 degrees', range_m=99000, earth_radius_m=6371000, refraction_k=.857, scale='Heights and widths the same. The page can also draw everything twice as tall.'),
    left_out=['The lodge and its railing', 'Trees and buildings within 250 m, or north of 302 degrees only trees within 70 m and buildings within 250 m', 'Lifts, roads and buildings with no height in the 2016 survey'], print_and_page='Both use the same summit data and artwork'), open(f'{P}/data/breckenridge-sources.json', 'w'), indent=1, ensure_ascii=False)
print('page', len(t) // 1024, 'KB')
