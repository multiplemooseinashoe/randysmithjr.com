"""Takes masts, pylons and wind turbines out of the 2 m surface, beyond 3 km from the tower. The survey sees a lattice or a turning blade as scattered returns, and the drawing filled the space under each of them, so a pylon came out as a wall and the Cathkin Braes turbine as a castle.
A return goes if it is 26 m or more above the ground, taller than nearly any tree here, and stands 8 m or more above anything 14 m across. So do the lower returns that touch it. Mapped buildings are left alone, unless they are no bigger than the hut at the foot of a mast (120 square meters), and so are the landmarks in KEEP.
Run once, after cranes.py and before city_draw.py. It changes dsm2.npy and keeps what it took out in masts.npz. The turbine is drawn again, thin, in landmarks.py."""
import os
import numpy as np
from scipy import ndimage as nd
from glasgow import load, at, EYE_EN
WIDE, OVER, TALL, STEP, PAD = 7, 8., 26., 1500, 30
KEEP = [(249477, 669755, 120), (246205, 672415, 350)]          # the Titan Crane at Clydebank, and the Erskine Bridge

if __name__ == '__main__':
    S = np.load('dsm2.npy', mmap_mode='r+'); ids = np.load('id2.npy', mmap_mode='r'); reg = load()['reg']; H, W = S.shape; size = np.zeros(int(ids.max()) + 1, int)
    for r in range(0, H, STEP): size += np.bincount(np.asarray(ids[r:r + STEP]).ravel(), minlength=len(size))
    hut = size < 30; hut[0] = True; Y, X, was, new = [], [], [], []
    for r in range(0, H, STEP):
        for c in range(0, W, STEP):
            a, b = max(r - PAD, 0), max(c - PAD, 0); s = np.array(S[a:r + STEP + PAD, b:c + STEP + PAD], float)
            E, N = np.meshgrid(236000 + (b + np.arange(s.shape[1]) + .5) * 2, 688000 - (a + np.arange(s.shape[0]) + .5) * 2); d = np.hypot(E - EYE_EN[0], N - EYE_EN[1])
            if d.min() > 15100: continue
            g = np.asarray(at(reg, E.ravel(), N.ravel())).reshape(s.shape); h = np.nan_to_num(s - g); o = nd.grey_opening(h, (WIDE, WIDE))
            free = hut[np.asarray(ids[a:a + s.shape[0], b:b + s.shape[1]])] & (d > 3000)
            for e, n, q in KEEP: free &= np.hypot(E - e, N - n) > q
            k = free & (h > TALL) & (h - o > OVER)
            k = nd.binary_dilation(k, np.ones((3, 3)), iterations=12, mask=free & (h - o > 4))          # the lower returns of the same thing
            y, x = np.nonzero(k); m = (y >= r - a) & (y < r - a + STEP) & (x >= c - b) & (x < c - b + STEP); y, x = y[m], x[m]
            Y.append(y + a); X.append(x + b); was.append(s[y, x]); new.append((g + np.maximum(o, 0))[y, x])
    Y, X, was, new = map(np.concatenate, (Y, X, was, new)); np.savez_compressed('masts.npz', y=Y, x=X, was=was.astype('f4')); S[Y, X] = new; S.flush(); print(len(Y), 'returns taken out')
