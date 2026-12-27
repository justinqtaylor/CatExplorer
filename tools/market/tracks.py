# python tracks.py <public folder> : where people have walked in the snow. A picture of the finished corner from above, one dot for each centimeter: how deep the snow is pressed in
import sys, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter
import build as B, plan as P
WIDE = 'ground2' in sys.argv; N = 2048 if WIDE else 4096; x0, z0, x1, z1 = B.BOX['ground2'] if WIDE else B.NEAR; q = np.random.default_rng(12);  # with ground2 as last word: the wide part in the south
K = 4  # drawn in tiles to keep the shapes smooth
D = np.zeros((N, N), np.float32); sx, sz = N / (x1 - x0), N / (z1 - z0)
def shoe(L=.29, tread=0):
    """One print, as a small picture: sole, heel, and the pattern under them"""
    n = 40; Y, X = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, n), indexing='ij'); v, u = Y * .5, X * .5  # along, across, in shoe lengths
    w = .175 + .055 * np.cos((v - .22) * 5.2) - .02 * (v < -.2); body = 1 / (1 + np.exp((np.abs(u + .03 * np.sin(v * 5)) - w * .92) * 90)) / (1 + np.exp((np.abs(v) - .47) * 70)); waist = 1 - .75 * np.exp(-((v + .14) / .055) ** 2)
    p = [.80 + .20 * (np.sin(v * 95) > -.2), .82 + .18 * (np.sin((v + np.abs(u)) * 80) > 0), .85 + .15 * (np.sin(v * 70) * np.sin(u * 70) > -.1), np.ones_like(v)][tread]; return body * waist * p
SHOES = [shoe(tread=t) for t in range(4)]
def put(x, z, a, L, t, depth):
    px, pz = (x - x0) * sx, (z - z0) * sz; r = int(L * sx * .72) + 2; ix, iz = int(px), int(pz)
    if ix < r or iz < r or ix >= N - r or iz >= N - r: return
    j, i = np.mgrid[-r:r + 1, -r:r + 1]; dx, dz = (i + ix - px) / sx / L, (j + iz - pz) / sz / L; v, u = dx * math.sin(a) + dz * math.cos(a), dx * math.cos(a) - dz * math.sin(a); s = SHOES[t]; a_, b_ = np.clip((v + .5) * 39, 0, 38.99), np.clip((u + .5) * 39, 0, 38.99); m = (np.abs(v) < .5) & (np.abs(u) < .5); h = s[a_.astype(int), b_.astype(int)] * m * depth
    c = D[iz - r:iz + r + 1, ix - r:ix + r + 1]; e = h > depth * .5; c[e] = c[e] * .35 + h[e] * .8; c[~e] = np.maximum(c[~e], h[~e])
def walk(p, w, spread, n):
    """n people along a way of points"""
    P = np.array(p, float)[:, :2]; seg = np.hypot(*np.diff(P, axis=0).T); L = np.concatenate([[0], np.cumsum(seg)])
    for _ in range(n):
        off = q.normal() * spread; t = int(q.integers(4)); size = .25 + .06 * q.random(); step = .62 + .16 * q.random(); s = q.random() * step; back = q.random() < .5; side = 1; ph = q.random() * 6; deep = .55 + .45 * q.random()
        while s < L[-1]:
            i = min(np.searchsorted(L, s, 'right') - 1, len(seg) - 1); f = (s - L[i]) / seg[i]; d = (P[i + 1] - P[i]) / seg[i]; o = off + .25 * math.sin(s * .35 + ph); c = P[i] + d * f * seg[i]; nrm = np.array([d[1], -d[0]]); c = c + nrm * (o + side * .085); a = math.atan2(d[0], d[1]) + (math.pi if back else 0) + side * .14 + .08 * q.normal(); put(c[0], c[1], a, size, t, deep * (.85 + .3 * q.random())); side = -side; s += step * (.92 + .16 * q.random())
for p, w in P.PATHS: walk(p, w, w * .62, int(w * 9))
# people who stood round the tables and in front of the stalls, turning this way and that
for x, z, r, n in ((61.6, -.7, 1.3, 150), (59.4, 4.9, 1.2, 110), (71.4, 3., 2.6, 330), (68.0, -.3, 1.0, 90), (75.0, 6.3, 1.0, 90), (66.0, 8.9, 1.0, 90), (78.2, 12.6, 1.0, 80), (54.2, -2.8, 1.1, 60), (51.6, 7.6, .8, 40)) if WIDE else ((61.4, -27, 1.1, 90), (63.3, -24.7, 1.1, 70), (52.6, -25.6, 1.1, 80), (50.3, -27, 1.1, 80), (66.6, -30, 1.1, 60), (49.4, -31.9, 1.5, 150), (57.5, -34.9, 1.9, 190), (63.7, -32.2, 1.6, 170), (54.6, -34.8, 1.2, 80), (69.9, -29.5, 1.2, 60), (70.1, -25.2, 1.2, 60), (44.9, -26.8, 1.2, 60), (44.7, -22.5, 1.2, 60)):
    for _ in range(n): a = q.random() * 6.283; k = r * (.45 + .7 * q.random()); put(x + k * math.sin(a), z + k * math.cos(a), q.random() * 6.283, .25 + .06 * q.random(), int(q.integers(4)), .5 + .5 * q.random())
# a few went straight across
for a, b in (((41, 11), (50, 3)), ((63, 3.4), (76, 1)), ((64, 6), (80, 3)), ((62, 9), (66, 16)), ((66, 16), (80, 17)), ((40, -5), (48, 9.6)), ((58, -5), (66, 5)), ((74, -4), (79, 6)), ((52, 13.0), (74, 18.6)), ((60, 9), (72, 17.6)), ((82, -4), (70, 8))) if WIDE else (((41, -34), (58, -22)), ((70, -36), (60, -24)), ((47, -41), (53, -37)), ((44, -16), (56, -11)), ((66, -17), (73, -12)), ((66, -38), (72, -31)), ((42, -20), (50, -33)), ((58, -41.5), (47, -40)), ((64, -21), (70, -23))): m = (np.add(a, b) / 2 + q.normal(size=2) * 1.2); walk([a, tuple(m), b], 0, .12, 2)
# the runners of a sled, and the two wheels of the cart
def line(p, half, w, depth):
    P = np.array(p, float); t = np.linspace(0, 1, 2600)[:, None]; n = len(P) - 1; Q = (1 - t) ** 2 * P[0] + 2 * t * (1 - t) * P[1] + t ** 2 * P[2]; d = np.gradient(Q, axis=0); d /= np.hypot(*d.T)[:, None]
    for s in (-1, 1):
        for x, z in Q + np.c_[d[:, 1], -d[:, 0]] * s * half: i, j = int((x - x0) * sx), int((z - z0) * sz); r = max(1, int(w * sx / 2)); 0 < i - r and i + r < N and 0 < j - r and j + r < N and np.maximum(D[j - r:j + r + 1, i - r:i + r + 1], depth, out=D[j - r:j + r + 1, i - r:i + r + 1])
line([(59, -5), (64, 4), (68.4, 8.3)], .19, .028, .55) if WIDE else line([(46.7, -28), (50, -22), (57, -12)], .19, .028, .55); line([(78, 13.4), (70, 15), (60, 9)], .19, .028, .5) if WIDE else line([(61, -33), (63.5, -29), (60, -22)], .19, .028, .5); line([(46.2, 11.3), (44, 4), (41, -6)], .52, .05, .8) if WIDE else line([(46.2, -32), (47, -25), (43, -14)], .52, .05, .8)
D = gaussian_filter(np.clip(D, 0, 1), .8); rim = np.clip(gaussian_filter(D, 3.2) - D, 0, 1); H = np.clip(.18 + D * .82 - rim * .55, 0, 1)
OUT = '/tracks2.avif' if WIDE else '/tracks.avif'; Image.fromarray((H * 255 + .5).astype(np.uint8)).save(sys.argv[1] + OUT, quality=52, speed=4); print(os.path.getsize(sys.argv[1] + OUT) // 1024, 'KB', D.mean().round(3)); len(sys.argv) > 2 and sys.argv[2] != 'ground2' and Image.fromarray((H[1000:1800, 1000:2400] * 255).astype(np.uint8)).save(sys.argv[2])
