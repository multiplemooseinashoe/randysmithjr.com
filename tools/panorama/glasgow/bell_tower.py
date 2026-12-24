"""The University Tower, drawn from the south: Gilbert Scott's square tower with its corner turrets, and the openwork spire his son added.
One unit to the metre, foot at 0, y downward. The outline follows the laser survey: 14 m wide to the parapet at 52 m, pinnacles to 67 m, tip at 84.7 m. Tracery and windows are drawn from how the tower looks.
The website's copy is tools/panorama/glasgow/bell_tower.py. Keep the two the same."""


def bell_tower(top=84.7, wings=True):
    """Paths as (class, d): p lit stone, q shaded stone, r roof, d openings, l lines, f fine lines"""
    o = []; Y = lambda h: f'{-h:.2f}'; add = lambda c, *q: o.append((c, ''.join(q)))
    poly = lambda *p: 'M' + 'L'.join(f'{x:.2f} {-y:.2f}' for x, y in p) + 'z'; line = lambda *p: 'M' + 'L'.join(f'{x:.2f} {-y:.2f}' for x, y in p)
    lancet = lambda x, a, b, w: f'M{x - w:.2f} {Y(a)}V{Y(b - w * 1.6)}Q{x - w:.2f} {Y(b - w * .5)} {x:.2f} {Y(b)}Q{x + w:.2f} {Y(b - w * .5)} {x + w:.2f} {Y(b - w * 1.6)}V{Y(a)}z'
    if wings:
        for s in (-1, 1):
            add('p' if s < 0 else 'q', poly((s * 7, 0), (s * 36, 0), (s * 36, 15), (s * 7, 15))); add('r', poly((s * 7, 15), (s * 36.6, 15), (s * 34, 23.5), (s * 7, 23.5)))
            for x in (11, 16, 21, 26, 31): add('d', lancet(s * x, 8.2, 12.6, .85)); add('d', lancet(s * x, 2, 6, .85))
            add('l', line((s * 7, 7.2), (s * 36, 7.2)))
            for x in (13.5, 21, 28.5): add('p', poly((s * x - 1.7, 15), (s * x + 1.7, 15), (s * x + 1.7, 17.6), (s * x, 20.8), (s * x - 1.7, 17.6))); add('d', lancet(s * x, 15.5, 18.4, .55))
            add('p', poly((s * 36 - 1.9, 0), (s * 36 + 1.9, 0), (s * 36 + 1.9, 19), (s * 36 - 1.9, 19))); add('r', poly((s * 36 - 2.3, 19), (s * 36 + 2.3, 19), (s * 36, 28))); add('d', lancet(s * 36, 12, 16.5, .55))
    # openwork spire, behind the parapet
    edge = lambda h, k=1: k * (4.9 * (top - 2 - h) / (top - 2 - 52) + .35)
    add('p', poly((-edge(52), 52), (edge(52), 52), (edge(82.5), 82.5), (0, top), (-edge(82.5), 82.5))); add('q', poly((edge(52, .38), 52), (edge(52), 52), (edge(82.5), 82.5), (0, top), (edge(82.5, .38), 82.5)))
    H = [56.5, 60, 63.3, 66.3, 69.1, 71.7, 74, 76.1, 78]
    for a, b in zip(H, H[1:]):
        m = (a + b) / 2; add('d', poly((0, a + .3), (edge(m, .3), m), (0, b - .3), (-edge(m, .3), m)))
        if a < 73:
            for s in (-1, 1): add('d', poly((s * edge(a, .68), a + .35), (s * edge(m, .92), m), (s * edge(b, .68), b - .35), (s * edge(m, .46), m)))
        add('l', line((-edge(b), b), (edge(b), b)))
    add('l', line((-edge(52, .38), 52), (-edge(82, .38), 82)) + line((edge(52, .38), 52), (edge(82, .38), 82)))
    add('p', poly((-1.7, 52), (1.7, 52), (1.7, 57), (0, 61.6), (-1.7, 57))); add('d', lancet(0, 52.6, 58, .75))          # the gabled light at its foot
    # the shaft
    add('p', poly((-6.2, 0), (2.4, 0), (2.4, 52), (-6.2, 52))); add('p', poly((-6.2, 0), (6.2, 0), (6.2, 52), (-6.2, 52)))
    for x in (-2.15, 2.15):
        for w, a, b in ((1.35, 36.3, 49), (.95, 24.8, 32.6), (.85, 14.2, 20.4)): add('d', lancet(x, a, b, w))
        for h in (39, 41.5, 44): add('m', line((x - 1.35, h), (x + 1.35, h)))
        add('m', line((x, 36.3), (x, 47.6)))
    add('d', lancet(0, 0, 9.2, 2.3)); add('p', poly((-6.9, 50.6), (6.9, 50.6), (6.9, 52.8), (-6.9, 52.8)))
    for x in (-3.9, -2.3, -.7, .9, 2.5, 4.1): add('p', poly((x - .45, 52.8), (x + .45, 52.8), (x + .45, 54), (x - .45, 54)))
    # corner turrets, with their own spires
    for s in (-1, 1):
        c = s * 6.3; t = 'p' if s < 0 else 'q'; add(t, poly((c - 1.35, 0), (c + 1.35, 0), (c + 1.35, 58.5), (c - 1.35, 58.5))); add(t, poly((c - 1.6, 58.5), (c + 1.6, 58.5), (c, 67.4)))
        add('d', lancet(c, 53.4, 57.6, .5)); add('l', line((c, 0), (c, 50.6))); add('l', line((c - 1.35, 52.6), (c + 1.35, 52.6)))
    for h in (11.4, 22.6, 34.6): add('l', line((-7.65, h), (7.65, h)))
    add('l', line((-38 if wings else -8, 0), (38 if wings else 8, 0))); add('l', line((0, top - .5), (0, top + 1.2))); return o


FILL = dict(p='#e4e6da', q='#c0cabd', r='#5b7367', d='#37594d', l='none', m='none')
def svg(line, **k):
    """the same as one string of paths. line: how thick a line is, in metres"""
    return ''.join(f'<path d="{d}" fill="{FILL[c]}"' + (' stroke="none"/>' if c == 'd' else f' stroke="{"#c0cabd" if c == "m" else "#16301f"}" stroke-width="{line:.3f}" stroke-linejoin="round"/>') for c, d in bell_tower(**k))
