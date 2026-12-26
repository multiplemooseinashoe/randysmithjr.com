"""Takes the tower cranes of April 2021 out of the 1 m surface, within 3.3 km of the tower. They stood over building sites, and one of them had been read as the roof of 177 Bothwell Street.
A crane is a jib at least 18 m long and no more than about 5 m wide, 12 m or more above what is under it and 60 m above the ground, or a mast close beside one. The Finnieston Crane and the Glasgow Tower are left alone.
Run once, after wires.py and before vis.py. It changes dsm1.npy and keeps what it took out in cranes.npz."""
import numpy as np, scipy.ndimage as nd, shapely
from glasgow import EYE_EN
KEEP = [(*EYE_EN, 40), (257106, 665145, 70), (256386, 665279, 30), (256907, 665306, 90)]
MASTS = [(258896, 664895)]          # one more, standing alone, without a jib in the survey
if __name__ == '__main__':
    S = np.load('dsm1.npy', mmap_mode='r+'); G = np.load('dtm1.npy', mmap_mode='r'); E, N = EYE_EN; R = 3300; r0, c0 = int(670000 - N - R), int(E - 250000 - R); r0 = max(r0, 0); w = slice(r0, int(670000 - N + R)), slice(c0, c0 + 2 * R)
    s, g = np.array(S[w]), np.array(G[w]); o = nd.grey_opening(s, 7); high = (s - o > 12) & (s - g > 22); lab, n = nd.label(nd.binary_dilation(high, np.ones((3, 3))), np.ones((3, 3))); jib, mast = [], []
    for i, b in enumerate(nd.find_objects(lab), 1):
        m = (lab[b] == i) & high[b]; y, x = np.nonzero(m); e, nn = 250000 + c0 + b[1].start + x + .5, 670000 - r0 - b[0].start - y - .5; c = np.array([e.mean(), nn.mean()])
        t = float(s[b][m].max())
        if any(np.hypot(c[0] - a, c[1] - q) < k for a, q, k in KEEP) or len(x) < 2 or t - np.median(g[b][m]) < 60: continue          # lower than that, it may be part of a roof
        P = np.c_[e, nn]; L = np.ptp((P - c) @ np.linalg.svd(P - c, full_matrices=False)[2][0]) + 1; wide = len(x) / L; (jib if L >= 18 and wide < 5.5 and L / wide > 3.6 else mast).append((i, b, c, L, wide, t))
    mast = [m for m in mast if any(np.hypot(*(m[2] - j[2])) < 40 and abs(m[5] - j[5]) < 25 for j in jib) and m[3] < 18]
    for k, q in (('jib', jib), ('mast', mast)):
        for i, b, c, L, wide, t in q: print(k, c.round(), 'long', round(L, 1), 'wide', round(wide, 1), 'top', round(t, 1))
    kill = np.isin(lab, [q[0] for q in jib + mast]); y, x = np.nonzero(kill); np.savez_compressed('cranes.npz', y=y + r0, x=x + c0, was=s[kill]); s[kill] = np.minimum(s, o)[kill]
    for e, nn in MASTS: b = slice(int(670000 - r0 - nn) - 8, int(670000 - r0 - nn) + 9), slice(int(e - 250000 - c0) - 8, int(e - 250000 - c0) + 9); q = s[b]; q[q - g[b] > 32] = np.median(q[q - g[b] <= 32])
    S[w] = s; S.flush(); print(len(jib), 'jibs', len(mast), 'masts', kill.sum(), 'cells')
