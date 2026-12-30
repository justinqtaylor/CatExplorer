"""What is in the clear ice of the pond, as one picture that repeats every 9 meters: red the long cracks, green the hairlines, blue the bubbles (1 in the middle of one, 0 at its edge).
python ice.py <folder for ice.avif>"""
import sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
S, TILE = 1024, 9.; M = S / TILE; r = np.random.default_rng(12)
def noise(k, seed, n=3):
    """Soft noise that fits onto itself, -1 to 1"""
    q = np.random.default_rng(seed); o = np.zeros((S, S)); a = 1.
    for i in range(n): f = gaussian_filter(q.normal(size=(S, S)), S / (k * 2 ** i) / 2.6, mode='wrap'); o += f / f.std() * a; a *= .5
    return np.clip(o / 2.6, -1, 1)
def field(pts):
    """How far it is to the nearest of the points, over the edges of the picture as well"""
    m = np.ones((S, S), bool); p = np.round(pts).astype(int) % S; m[p[:, 1], p[:, 0]] = False; w = 96; return distance_transform_edt(np.pad(m, w, mode='wrap'))[w:-w, w:-w]
def walk(a, d, n, jag, close, fine=1.25):
    """A crack: straight on the whole, bent a little here and there, and ragged close up"""
    t = np.arange(n) / n; o = np.zeros(n)
    for k in range(1, 40): o += np.sin(2 * np.pi * (k * t + r.random())) * r.normal() * jag / k ** fine
    o *= 1 if close else np.minimum(1, t * 4); L = np.hypot(*d); s = np.array([-d[1], d[0]]) / L; return a + np.outer(t, d) + np.outer(o - (0 if close else o[0]), s)
far, near = [], []
for d in ((1, 0), (0, 1), (1, 1), (-1, 1), (2, 1), (-1, 2), (1, 0)):
    a = r.random(2) * S; d = np.array(d, float) * S; c = walk(a, d, int(np.hypot(*d) * 1.6), 26, True); far.append(c)
    for _ in range(int(np.hypot(*d) / S * 5)):
        i = r.integers(len(c) - 20); u = c[i + 12] - c[i]; w = np.arctan2(u[1], u[0]) + r.choice([-1, 1]) * r.uniform(.5, 1.25); l = r.uniform(.5, 2.4) * M; b = walk(c[i], np.array([np.cos(w), np.sin(w)]) * l, int(l * 1.6), 16, False, 1.9); near.append(b)
        if r.random() < .5: j = r.integers(len(b) // 2, len(b)); w += r.choice([-1, 1]) * r.uniform(.4, 1.); l *= .5; near.append(walk(b[j], np.array([np.cos(w), np.sin(w)]) * l, int(l * 1.6), 9, False, 1.9))
A, B = field(np.concatenate(far)), field(np.concatenate(near)); wide = 1.25 + 1.0 * noise(9, 3); R = np.exp(-(A / np.maximum(.8, wide)) ** 2) * (.72 + .28 * noise(14, 4)) + .16 * np.exp(-A / 7) * np.clip(noise(20, 5) + .3, 0, 1); R = np.maximum(R, np.exp(-(B / .95) ** 2) * (.62 + .3 * noise(10, 6)))
# hairlines: the borders of small cells, only here and there
P = r.random((520, 2)) * S; g = np.stack(np.meshgrid(np.arange(S), np.arange(S)), -1).astype(float); g[..., 0] += noise(16, 7) * 9; g[..., 1] += noise(16, 8) * 9
d, i = cKDTree(P, boxsize=S).query(np.mod(g, S).reshape(-1, 2), k=2); a = np.abs(P[i[:, 0]] - P[i[:, 1]]); a = np.minimum(a, S - a); e = ((d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.hypot(*a.T))).reshape(S, S); G = np.exp(-(e / .85) ** 2) * np.clip(noise(5, 9) * 1.6 + .1, 0, 1)
# bubbles, in swarms
B = np.zeros((S, S)); yy, xx = np.mgrid[0:S, 0:S]
for c in range(24):
    m = r.random(2) * S
    for _ in range(r.integers(6, 30)):
        q = (m + r.normal(size=2) * M * .42) % S; R0 = (.020 + .095 * r.random() ** 2.2) * M; h = r.uniform(.45, 1); dx, dy = (np.abs((v - o + S / 2) % S - S / 2) for v, o in ((xx, q[0]), (yy, q[1]))); B = np.maximum(B, h * np.clip(1 - np.hypot(dx, dy) / R0, 0, 1) ** .6)
Image.fromarray((np.clip(np.dstack([R, G, B]), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{sys.argv[1]}/ice.avif', quality=62, subsampling='4:4:4', speed=4)
