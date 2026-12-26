"""Takes overhead power lines out of the surface models. The laser sees each cable as a roof-high wall that hides what is really in view behind it.
Run once, after city.py and mid.py and before vis.py. It changes dsm1.npy and dsm2.npy, and keeps what it took out in wires-1.npz and wires-2.npz."""
import sys, numpy as np, scipy.ndimage as nd
from concurrent.futures import ProcessPoolExecutor
def block(a):
    """High, thin things: at least 8 m above what is left once anything about 5 m wide or less is taken away."""
    f, r, n = a; S = np.load(f, mmap_mode='r'); lo = max(0, r - 8); s = np.nan_to_num(np.array(S[lo:r + n + 8])); o = nd.grey_opening(s, 5 if f == 'dsm1.npy' else 3); w = s - o > 8; w[:r - lo] = 0; w[r - lo + n:] = 0
    y, x = np.nonzero(w); return y + lo, x, o[y, x]
if __name__ == '__main__':
    for f, cell, out in (('dsm1.npy', 1, 'wires-1.npz'), ('dsm2.npy', 2, 'wires-2.npz')):
        S = np.load(f, mmap_mode='r+'); step = 1000
        with ProcessPoolExecutor(3) as ex: y, x, o = map(np.concatenate, zip(*ex.map(block, [(f, r, min(step, len(S) - r)) for r in range(0, len(S), step)])))
        m = np.zeros(S.shape, bool); m[y, x] = 1; lab, n = nd.label(nd.binary_dilation(m, np.ones((3, 3))), np.ones((3, 3))); long = np.zeros(n + 1, bool)
        l = lab[y, x]; high = nd.median(S[y, x] - o, l, np.arange(1, n + 1))          # a line of cables is long and far above what's under it; a terrace or an edge of a wood isn't
        for i, b in enumerate(nd.find_objects(lab), 1): long[i] = np.hypot(b[0].stop - b[0].start, b[1].stop - b[1].start) * cell > 240 and high[i - 1] > 10
        k = long[l]; y, x, o = y[k], x[k], o[k]; np.savez_compressed(out, y=y, x=x, was=S[y, x]); S[y, x] = o; S.flush(); print(f, 'cables', long.sum(), 'cells', len(y))
