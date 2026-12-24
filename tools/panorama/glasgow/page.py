"""Writes panorama/glasgow/index.html and panorama/data/glasgow-sources.json from page.html and the finished data."""
import json, math, os
from html import escape
from bell_tower import svg as bell_tower
from tiles import CITY, LAND, SIZES
HERE = os.path.dirname(os.path.abspath(__file__)); P = os.path.join(HERE, '../../../panorama')
D = json.load(open(f'{P}/data/glasgow-tower.json')); by = {p['id']: p for p in D['peaks']}; O = D['observer']; MI, DOWNLOADED = 1609.344, '2026-12-24'
# Names that may stand on the drawing, most important first. MORE joins them when there is room to zoom in.
NAMES = '''ben-lomond dumgoyne earls-seat glasgow-tower ovo-hydro glasgow-cathedral tinto goat-fell university-library kelvinbridge kelvindale ben-more an-caisteal duncolm holehead
 finnieston-crane sec-armadillo kelvingrove-art-gallery-and-museum kelvin-hall city-chambers 177-bothwell-street met-tower riverside-museum queen-elizabeth-university-hospital titan-crane ibrox-stadium trinity-college-towers mitchell-library
 hill-of-stake misty-law broad-law culter-fell west-lomond corse-hill ballageich-hill neilston-pad creuch-hill cruach-nan-capull beinn-mhor stronchullin-hill black-mount east-cairn-hill dechmont-hill lairds-hill croy-hill
 kibble-palace oran-mor st-lukes-cathedral hyndland-parish-church cottiers lansdowne-church st-marys-cathedral ruchill-water-tower firhill-stadium govan-old-parish-church park-circus
 the-cobbler ben-vorlich ben-ledi meikle-bin beinn-narnain beinn-ime the-slacks ben-venue cairn-table windy-hill beinn-bheag dumbreck'''.split()
DISTRICTS = 'hillhead partick govan finnieston maryhill hyndland anniesland clydebank bearsden milngavie dowanhill kelvinside woodlands anderston cowcaddens garnethill ruchill yorkhill ibrox pollokshields jordanhill knightswood whiteinch broomhill renfrew rutherglen bishopbriggs'.split()
MORE = sorted((p['id'] for p in D['peaks'] if p['y'] == 'h' and p['g']['k'] in ('skyline', 'visible') and p['id'] not in NAMES), key=lambda i: -by[i]['z'])
MORE = ['boyd-orr-building', 'bbc-scotland', 'glasgow-science-centre'] + MORE[:40] + DISTRICTS + MORE[40:]
for i in NAMES + MORE: assert i in by, i
SCENE = {'views': ['glasgow-tower'], 'from': 0, 'to': 180, 'wrap': True, 'hinge': -.5, 'scale': [LAND, CITY], 'stretched': 'The hills are drawn twice as tall as life. Buildings and trees keep their true proportions.', 'units': 'metres', 'high': D['high'], 'low': D['low'], 'unit': [D['units']] * 2, 'tiles': D['tiles'], 'reach': D['high'] - D['low'], 'sizes': [dict(px=n, wide=w, tall=t) for n, w, t, *_ in SIZES], 'spans': [360, 180, 120, 90, 60, 30, 15], 'least': 15, 'relief': False,
         'start': {'bearing': [340, 340], 'span': [60, 30]}, 'names': 1.9, 'more': {'from': 25, 'names': MORE}, 'lines': True, 'print': False, 'whole': 'Full circle', 'step': ['Previous name', 'Next name'], 'you': 'Spire tip'}


def tower():
    """The tower from the south, one unit to the metre, with its height beside it."""
    h = O['tower']
    return (f'<figure class="park tower"><svg viewBox="-40 -89 98 92" role="img" aria-label="The University of Glasgow’s bell tower, with its openwork spire. A dot marks the eye of this drawing, at the tip of the spire.">{bell_tower(.32, top=h)}'
            f'<path class="tick" d="M45 0V{-h}M42.5 {-h}h5M42.5 0h5"/><circle class="you" cy="{-h}" r="2.6"/><text x="48" y="{-h / 2}">{h} m</text></svg><figcaption>Virtual view from the spire tip</figcaption></figure>')


def row(p):
    what = f'{round(p["z"]):,} m' if p['y'] == 'h' else {'l': 'landmark', 'p': 'district'}[p['y']]; d = f'{round(p["d"], -1)} metres' if p['d'] < 995 else f'{p["d"] / MI:.1f} miles'
    return f'<li><div class="row"><b>{escape(p["n"])}</b><span>{what}</span><small>{d}, {p["b"]:.1f}°</small></div></li>'


T = lambda a: math.tan(math.radians(a)); L, C = by['ben-lomond'], by['the-cobbler']; w, f = L['s']['w'], C['s']['f']
seen = [by[i] for i in NAMES if by[i]['s']['k'] in ('skyline', 'visible')]
north = [by[i]['n'] for i in ('duncolm', 'ben-lomond', 'dumgoyne', 'earls-seat')]
x = dict(TOWER=tower(), ROWS='\n'.join(map(row, seen[:30])), NAMES=json.dumps(NAMES), SCENE=json.dumps(SCENE), TALL=O['tower'], EYE=O['eye'], LASER=O['laser_top'], DATE='December 24, 2026',
         ALT='The view north over the roofs of the West End, with ' + ', '.join(north[:-1]) + ' and ' + north[-1] + ' on the skyline',
         CLEAR=5 * round((T(L['a']) - T(w[2])) * w[0] / 5), RIDGE=round(w[0] / MI), COB=5 * round((T(f[2]) - T(C['a'])) * C['d'] / 5))
h = open(f'{HERE}/page.html').read()
for k, v in x.items(): h = h.replace('{{' + k + '}}', str(v))
assert '{{' not in h; os.makedirs(f'{P}/glasgow', exist_ok=True); open(f'{P}/glasgow/index.html', 'w').write(h)

OGL, S3 = 'Open Government Licence v3.0, https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/', 'https://srsp-open-data.s3.eu-west-2.amazonaws.com/'
lidar = lambda name, when, use: dict(name=name, supplier='Scottish Government, SEPA, Fugro and Scottish Water, by way of the Registry of Open Data on AWS', url=S3, flown=when, downloaded=DOWNLOADED, use=use, vertical='Ordnance Datum Newlyn, metres', credit='© Crown copyright Scottish Government, SEPA, Fugro and Scottish Water', license=OGL)
SRC = dict(built=DOWNLOADED, title=D['title'],
    viewpoint=dict(place='Tip of the spire of the University of Glasgow’s bell tower, Gilmorehill. Not the Glasgow Tower at the Science Centre.', longitude=O['lon'], latitude=O['lat'], easting=O['easting'], northing=O['northing'], horizontal='British National Grid (EPSG:27700), OSTN15', vertical='Ordnance Datum Newlyn, metres',
        ground_m=O['base'], tower_m=O['tower'], eye_m=O['eye'], standing_height_added_m=0, uncertainty_m=O['uncertainty'],
        evidence=['Overall tower height of 84.7 m, as given in the brief for this page from the university’s published figure', f'Median laser ground height at the foot of the tower: {O["base"]:.1f} m', f'Highest laser return on the spire axis: {O["laser_top"]} m, flown 5 to 9 April 2021. Ground plus tower height is {O["eye"]} m.'],
        unresolved=['The university’s film from the top of the tower was not reachable while building this, so the drawing has not been compared with it.']),
    layers=dict(
        city_surface=lidar('Lidar for Scotland Phase 5, 50 cm surface and terrain models, tiles NS56NE, NS56NW, NS56SE and NS56SW, with the point cloud for the tower', '2021-04-05 to 2021-04-09', 'Roof heights, chimneys and trees within 3.3 km, and the ground within 3 km'),
        wider_surface=lidar('Lidar for Scotland Phases 1 to 6, surface models', 'Varies by phase, 2011 to 2024', 'Trees and buildings out to 15 km, on a 2 m grid'),
        terrain=lidar('Lidar for Scotland Phases 1 to 6 and the national terrain model, terrain models', 'Varies by phase, 2011 to 2024', 'Bare ground within 75 km where it exists, averaged to 10 m'),
        far_terrain=dict(name='OS Terrain 50', supplier='Ordnance Survey', version='2026-07', url='https://www.ordnancesurvey.co.uk/products/os-terrain-50', downloaded=DOWNLOADED, use='Bare ground everywhere the laser terrain doesn’t reach, to 120 km', vertical='Ordnance Datum Newlyn, metres', credit='Contains OS data © Crown copyright and database right 2026.', license=OGL),
        names=dict(name='OS Open Names', supplier='Ordnance Survey', version='2026-10', url='https://www.ordnancesurvey.co.uk/products/os-open-names', downloaded=DOWNLOADED, use='Names and positions of hills and districts', credit='Contains OS data © Crown copyright and database right 2026.', license=OGL),
        buildings=dict(name='OpenStreetMap, by way of Overture Maps', version='Overture release 2026-12-16.0', url='https://overturemaps.org/', downloaded=DOWNLOADED, use='Building outlines, water, landmark positions, summit positions and Gaelic names', credit='© OpenStreetMap contributors', license='Open Database License, https://www.openstreetmap.org/copyright'),
        second_survey=dict(name='Copernicus DEM GLO-30', supplier='European Space Agency', url='https://registry.opendata.aws/copernicus-dem/', downloaded=DOWNLOADED, use='Independent check of the skyline only', credit='© DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under Copernicus by the European Union and ESA; all rights reserved')),
    settings=dict(reach_m=D['coverage']['terrain_m'], directions=18000, step_degrees=.02, earth_radius_m=6371000, refraction_k=round(6 / 7, 4), tests='Eye 2 m higher and lower, each summit moved one 50 m cell, no refraction, and both ground alone and ground with trees and buildings', horizon_cut_off_directions=D['coverage']['cut_off'], own_spire_left_out_m=13, print_and_page='Both read glasgow-tower.json'),
    checks=json.load(open(f'{HERE}/checks.json')))
json.dump(SRC, open(f'{P}/data/glasgow-sources.json', 'w'), indent=1, ensure_ascii=False)
