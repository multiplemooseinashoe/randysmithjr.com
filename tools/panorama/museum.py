"""The museum from the side, for the page and the print."""
FT = .3048


def parts():
    """Paths for a slice through the museum's west side at true proportions, one unit to the metre. Heights are from the lidar points."""
    z = lambda ft: -(ft - 5307) * FT; g = [(-36, 5296), (-30, 5297), (-24, 5298), (-20, 5301), (-17, 5303), (-13, 5305), (-6, 5306.5), (0, 5307)]
    land = 'M' + 'L'.join(f'{x} {z(f):.2f}' for x, f in g) + f'H34V{z(5290):.2f}H-36Z'; deck, roof = z(5356), z(5385)
    hatch = ''.join(f'M{x} {deck:.2f}V0' for x in [i * 1.1 + 1.1 for i in range(9)]); back = ''.join(f'M11 {y:.2f}H34' for y in [roof + i * 1.05 for i in range(1, int(-roof / 1.05) + 1)])
    floors = ''.join(f'M0 {deck * i / 3:.2f}H11' for i in (1, 2))
    return dict(land=land, walls=f'M0 0V{deck:.2f}H11V{roof:.2f}H34V0', fine=hatch + back, thin=f'{floors}M1 {z(5367):.2f}H9M2 {deck:.2f}V{z(5367):.2f}M8 {deck:.2f}V{z(5367):.2f}'), deck


def section():
    p, deck = parts()
    return (f'<svg class="park museum js" id="park" viewBox="-37 -27 72 35" role="img" aria-label="The museum from the side" style="--x:9.5px;--y:{deck:.2f}px" hidden>'
            f'<path class="land" d="{p["land"]}"/><path d="{p["walls"]}"/><path class="dirt" d="{p["fine"]}"/><path d="{p["thin"]}"/><circle class="you" cx="-7" cy="-1.7" r="1.7"/></svg>')
