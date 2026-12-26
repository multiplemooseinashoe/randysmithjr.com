"""Writes panorama/index.html and panorama/museum/index.html, with a drawing and a plain list that work before the script runs."""
import json, math, os, shutil
from html import escape
from museum import section
HERE = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(HERE, '../../panorama')
L = json.load(open(f'{HERE}/labels.json')); V = json.load(open(f'{HERE}/viewpoints.json')); FT, MI = .3048, 1609.344
FIRST = ['Mount Blue Sky', 'Longs Peak', 'Pikes Peak', 'James Peak', 'Mestaa’ėhehe Mountain', 'North Arapaho Peak', 'Mount Morrison', 'Devils Head', 'Lookout Mountain|Jefferson', 'Mount Audubon', 'Bergen Peak', 'Bear Peak|Boulder', 'The Flatirons']
# Names the prints leave out. They stay in the list and get a label when someone picks them. No. 1 leaves out Mount Meeker too, so that Longs Peak stands alone
QUIET = ['Mount Alice', 'Ypsilon Mountain', 'Rosalie Peak', 'Meridian Hill', 'Legault Mountain', 'Mount Tom', 'Storm Mountain']


def seen(view):
    """Summits in view, picked the way the page's own list picks them: on the skyline or in front of it, and not behind a tree or a building."""
    return [p for p in json.load(open(f'{P}/data/{view}.json'))['peaks'] if p['k'] in ('skyline', 'visible') and 't' not in p]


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


t = open(f'{HERE}/page.html').read(); shutil.copy(f'{HERE}/elevation-register.json', f'{P}/data/')      # linked from the page
# What kind of view this is. panorama.js reads it; the Glasgow page has its own.
SCENE = {'from': 180, 'to': 360, 'wrap': False, 'units': 'feet', 'high': 2.6, 'low': -.6, 'unit': [100, 300], 'spans': [180, 90, 60, 30], 'least': 20, 'relief': True, 'start': {'bearing': [271, 256], 'span': [60, 30]},
         'whole': 'Whole range', 'ask': {'id': 205084, 'name': 'Grays Peak'}, 'also': {'204716': 'mount evans mt blue sky mt evans'}}
H = json.load(open(f'{HERE}/heights.json'))['feet']; SCENE['heights'] = H; high = lambda p: H.get(str(p['id'])) or p['z'] / FT
n = {k: str(len({tuple(p['ll']) for p in seen(k)})) for k in V}      # two summits have two names each, and count once
about = lambda k: f'about {int(int(n[k]) / 10 + .5) * 10}'     # what a tree covers is only roughly known
PAGES = [dict(
    views=['city-park', 'city-park-home-plate'], WHICH='No. 2, from the top of the seats.', scene={'inset': 'The diamond from above', 'name': 'Front Range from City Park', 'editions': {'city-park': 'No. 2, ballfield, top of the stands', 'city-park-home-plate': 'No. 2a, ballfield, home plate'}, 'shop': {}, 'printed': {'city-park': 'No. 2, from the top of the seats.', 'city-park-home-plate': 'No. 2a, from home plate.'}, 'also_try': {'peak': 204979, 'view': 'city-park-home-plate', 'button': 'Show me from home plate',
        'text': 'You can see Longs Peak from the top of the seats. Walk 85 feet down to home plate and it’s gone.'}}, PATH='', SITE='../', HERE='', TITLE='Front Range from City Park', TAB='Front Range from City Park', ABOUT='A labeled drawing of the mountains you can see from City Park in Denver, and why you can’t see the others.',
    SOCIAL='panorama-social.png', SOCIALALT='Drawing of the Front Range with Mount Blue Sky and its neighbors labeled', OTHERS='<a href="museum/">From the museum</a><a href="breckenridge/">Breckenridge</a><a href="acadia/">Acadia</a><a href="glasgow/">Glasgow</a>', INSET=diamond(), TOWN='', PRINTALT='The City Park panorama',
    RISE='Heights are drawn four times taller than life.', PRINTRISE='Heights on the print are four times taller than life.',
    DISCLOSE='This drawing shows the land alone. In a 2020 laser survey, trees rise above the line from the seats to every one of these summits, so don’t expect to see all this in person.', CHECK='''<p>I checked the skyline against a second survey, made by radar satellite. Beyond the first three miles, the two agree to about a hundredth of a degree across most of the view.</p>''', SUBJECT='Print%3A%20Front%20Range%20from%20City%20Park%2C%20No.%202',
    INTRO=f'<p>From the top of the seats at City Park, the terrain model puts {n["city-park"]} summits in view. Walk 85 feet down to home plate and only {n["city-park-home-plate"]} remain.</p><p>I wanted to know where the other mountains went.</p>', FOOT='',
    SPOT='''<p>The view is from the top of the seats behind home plate at the City Park diamond, about 85 feet back from the plate and 9 feet above it. The bank that holds the seats is what blocks Longs Peak and most of the mountains north of west when you stand at the plate. Two of the summits have two names each, so the list has 186 names for 184 summits. It’s the same field that’s in <a href="{{SITE}}diamonds/?field=city-park">Baseball in Denver</a>.</p>''',
    NEAR='''<p>The nearest 1,000 feet come from a finer laser survey, with a height every 3 feet. The bank is small enough that the coarser terrain blurs it. In the finer survey its top reaches 2.6° above level toward Longs Peak, and Longs Peak only reaches 1.6°.</p>'''),
  dict(
    views=['museum-terrace', 'museum-ground'], quiet=['Mount Meeker'], WHICH='No. 1, from the fourth-floor terrace.', scene={'inset': 'The museum from the side', 'opens': {'museum-terrace': [187, 334]}, 'even': ['museum-ground'], 'name': 'Front Range from City Park', 'editions': {'museum-terrace': 'No. 1, museum, fourth-floor terrace', 'museum-terrace-mountains': 'No. 1, museum, fourth-floor terrace, mountains only'}, 'shop': {}, 'printed': {'museum-terrace': 'No. 1, from the fourth-floor terrace.', 'museum-ground': 'There’s no print from ground level. This is No. 1, from the fourth-floor terrace.'}, 'prints': {'museum-ground': 'museum-terrace'}}, PATH='museum/', SITE='../../', HERE='../', TITLE='Front Range from City Park', TAB='Front Range from City Park: the museum', ABOUT='A labeled drawing of the mountains from the west side of the Denver Museum of Nature & Science, with the trees and downtown buildings in front of them.',
    SOCIAL='panorama-museum-social.png', SOCIALALT='Drawing of the Front Range behind the downtown Denver skyline, with the peaks labeled', OTHERS='<a href="../">From the ballfield</a><a href="../breckenridge/">Breckenridge</a><a href="../acadia/">Acadia</a><a href="../glasgow/">Glasgow</a>', INSET=section(), TOWN='<label><input type="checkbox" id="town" checked>Trees and buildings</label>', PRINTALT='The museum panorama',
    RISE='The mountains are drawn four times taller than life, and the city and trees 1.5 times.', PRINTRISE='On the print, the mountains are four times taller than life and the city and trees 1.5 times. The strip under them is at true proportions.',
    DISCLOSE='The trees are as they stood in 2020. The terrace drawing leaves out the closest ones and the museum’s own walls, and at ground level the closest trees are see-through. Weather and haze can change what you see.', CHECK='''<p>I checked the version of this skyline from the City Park ballfield, about 1,100 feet away, against a second survey, made by radar satellite. Beyond the first three miles, the two agree to about a hundredth of a degree across most of the view.</p>''', SUBJECT='Print%3A%20Front%20Range%20from%20City%20Park%2C%20No.%201%2C%20fourth-floor%20terrace',
    INTRO=f'<p>From the fourth-floor terrace of the museum in City Park, {about("museum-terrace")} summits clear the trees and the downtown skyline. Take the elevator down to ground level and {about("museum-ground")} do.</p>',
    FOOT='<p>Buildings: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, by way of Overture Maps, downloaded December 23, 2026.</p>\n<p>This is my own project. The Denver Museum of Nature &amp; Science isn’t involved in it.</p>\n',
    SPOT='''<p>Both views are from the west side of the Denver Museum of Nature &amp; Science. One is from the fourth-floor Sky Terrace, whose floor is about 49 feet above the ground outside. The other is from the ground just below it.</p>
<p>The land looks nearly the same from both. What changes is what’s in front of it. The trees come from the same laser survey as the ground, flown in 2020, out to about 3.7 miles. The buildings are drawn from OpenStreetMap’s outlines and heights. Trees have grown since the survey, and winter branches let more through than this shows. You can turn them off to see the land alone.</p>
<p>From the terrace, I left out the trees within about 1,100 feet, because they’d cover much of the drawing. They do hide 13 smaller summits from the real terrace. Those still count as hidden, and if you pick one, the page says so.</p>
<p>From the terrace, the mountains and the city are drawn at separate scales. At four times their height the mountains are easy to tell apart, but the towers would look like needles, so the city and trees are only 1.5 times. That lets more of the mountains show over the roofs than you’d really see. What counts as hidden doesn’t come from the drawing. It’s worked out from the true heights, and “True proportions” draws it that way. At ground level everything has one scale, three times life, because the trees in the way are the point.</p>
<p>I left the museum’s own walls out, so the view runs all the way from south to north. On the real terrace they cover about the first 7 degrees and the last 26.</p>
<p>I lined the drawing up with <a href="https://www.loc.gov/item/2015633529/">Carol M. Highsmith’s photograph from the terrace</a>, at the Library of Congress. The towers and the mountains behind them land in the same places.</p>''',
    NEAR='''<p>The nearest 1,000 feet of ground come from a finer laser survey, with a height every 3 feet.</p>''')]
for g in PAGES:
    v = g['views'][0]; have = seen(v); names = L['city-park']; order = [x for x in FIRST + [x for x in names if x not in FIRST]]; peaks = []
    for x in order:
        x, _, c = x.partition('|'); k = [p for p in have if p['n'] == x and c in p['c']]
        if k: peaks.append(max(k, key=lambda p: (p['k'] == 'skyline', p['z'])))
    rows = '\n'.join(f'<li><div class="row"><b>{escape(p["n"])}</b><span>{int(high(p) / 10 + .5) * 10:,} ft</span><small>{p["d"] / MI:.1f} miles, {p["b"]:.1f}°</small></div></li>' for p in peaks)
    ids = [p['id'] for p in peaks]; ids += [p['id'] for x in order for p in json.load(open(f'{P}/data/{v}.json'))['peaks'] if (p['n'], ) == (x.partition('|')[0], ) and x.partition('|')[2] in p['c'] and p['k'] in ('skyline', 'visible') and p['id'] not in ids and 't' in p]
    hush = {p['id'] for k in g['views'] for p in json.load(open(f'{P}/data/{k}.json'))['peaks'] if p['n'] in QUIET + g.get('quiet', [])}; ids = [x for x in ids if x not in hush]
    opts = ''.join(f'<button type="button" data-view="{k}" aria-pressed="{str(not i).lower()}">{escape(V[k]["short"])}</button>' for i, k in enumerate(g['views']))
    h = t
    for k, x in (dict(g, ROWS=rows, OPTIONS=opts, NAMES=json.dumps(ids), SCENE=json.dumps(SCENE | {'views': g['views']} | g['scene'], ensure_ascii=False), VIEW=v) | dict(SITE=g['SITE'])).items():
        if k not in ('views', 'scene', 'quiet', 'SITE', 'HERE'): h = h.replace('{{' + k + '}}', escape(x) if k == 'ABOUT' else x)
    h = h.replace('{{SITE}}', g['SITE']).replace('{{HERE}}', g['HERE']); assert '{{' not in h
    os.makedirs(f'{P}/{g["PATH"]}', exist_ok=True); open(f'{P}/{g["PATH"]}index.html', 'w').write(h)
