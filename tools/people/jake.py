"""Jake Wildwood, who plays in front of the Town Hall. Called by summer.py for j1. A head from one avatar, a shirt with rolled sleeves over a T-shirt from another, trousers and boots from a third; here he gets his side whiskers (chin and lip are shaved), round wire glasses,
the blue T-shirt, turned-up trousers, a watch, and hands that fit a guitar: the left one closes around a neck, the right one hangs loose over the strings"""
import numpy as np, cv2, build, skin
from figure import *
from market import A, X, Y, Z, D, TAU, roll, tree, shoot, unit
SIDE = [(283, 372), (276, 418), (290, 455), (328, 476), (372, 484), (404, 480), (410, 462), (392, 440), (360, 420), (338, 396), (328, 366), (330, 330), (342, 296), (284, 296)]
def face(c):
    """Whiskers from the temple down along the jaw, hair by hair"""
    n = 2048; m = np.zeros((n, n), np.float32); P = np.array(SIDE) * 2.048
    for s in (1, -1): cv2.fillPoly(m, [np.round(np.stack([P[:, 0] if s > 0 else n - P[:, 0], P[:, 1]], 1)).astype(np.int32)], 1.)
    m = skin.blur(m, 9); tone = np.array([.150, .102, .072], np.float32); c = c * (1 - .80 * m[..., None]) + tone * .8 * .80 * m[..., None]; g = np.ascontiguousarray(c.astype(np.float32))
    skin.hairs(g, 5, 15000, np.clip(m, 0, 1) ** 1.4, lambda x, y, r: np.pi / 2 + (1024 - x) / abs(1024 - x + 1e-3) * np.clip((y - 800) / 260, 0, .9) + r.normal(0, .30), (16, 40), (.8, 1.8), lambda r: np.clip(tone * r.uniform(.5, 2.6), 0, .95)); return np.clip(g, 0, 1)
def tee(full, sk):
    """The T-shirt under the collar: bright blue, and no cloth that the game could dye"""
    y, x = np.mgrid[0:2048, 0:2048]; m = ((x > 872) & (x < 1168) & (y > 1786)).astype(np.float32); l = skin.lum(full); blue = np.array([.10, .42, .74], np.float32) * np.clip(l / .72, .35, 1.25)[..., None]; w = m * (l > .30); w = skin.blur(w, 1.5)[..., None]; return full * (1 - w) + blue * w, np.maximum(sk, m)
def hands(f):
    Q = {}; C_ = dict(L=(.62, 1.02, .78), R=(.42, .52, .36))
    for s in 'LR':
        C = build.hand(f, s); k = C_[s]
        for i in range(0, 5):
            n = [f'{s} Finger{i}', f'{s} Finger{i}1', f'{s} Finger{i}2']
            if i == 0:
                continue
            d = unit(f.head[f.b(n[1])] - f.head[f.b(n[0])]); ax = unit(np.cross(d, C[:, 1])) * -1; e = 1 if s == 'L' else (1.25, 1.0, .9, .85)[i - 1]
            for j, q in enumerate(n): Q[q] = rot(ax, k[j] * e)
    H = f.head.copy(); f.bend(Q, mush=0); f.head = H
def glasses(f):
    """Round, thin, and one can see his eyes"""
    r, l = f.head[f.b('REye')], f.head[f.b('LEye')]; w = abs(l[0]); y = r[1] - .004; T = tree(f, f.mat == 'head'); z = max(shoot(T, A(s * w, y + d, r[2] + .1)[None, None], A(0, 0, -1)[None, None], .3)[0][0, 0] * -1 for s in (-1, 1) for d in (-.012, 0, .012)); z = r[2] + .1 + z + .012; a = np.linspace(0, TAU, 29)
    for s in (-1, 1):
        rim = np.stack([s * w * 1.04 + np.sin(a) * .0225, y + np.cos(a) * .0205, z - .5 * (np.abs(s * w + np.sin(a) * .0225) ** 2) / .06], 1); roll(f, rim[:-1], .00095, 'frame', (1, 1, 1), lambda Q: np.tile(Z, (len(Q), 1)), True, 0, step=.006, seg=5, bone='Head')
        ear = A(s * .079, y + .006, f.head[f.b('Head')][2] + .005); roll(f, np.stack([A(s * (w * 1.04 + .0225), y + .004, z - .014), A(s * .074, y + .007, z - .045), ear]), .0011, 'frame', (1, 1, 1), lambda Q: np.tile(Y, (len(Q), 1)), False, 0, step=.02, seg=5, bone='Head')
    roll(f, np.stack([A(-.0115, y + .004, z), A(0, y + .009, z + .002), A(.0115, y + .004, z)]), .0010, 'frame', (1, 1, 1), lambda Q: np.tile(Z, (len(Q), 1)), False, 0, step=.004, seg=5, bone='Head')
def around(f, mats, c, axis, r, mat, bone, up, seg=8, n=30, off=.004, flat=.55):
    """A ring around a limb, just outside of what is there"""
    T = tree(f, np.isin(f.mat, mats)); ax = unit(axis); u = unit(np.cross(ax, Z if abs(ax[2]) < .8 else X)); v = np.cross(ax, u); a = np.linspace(0, TAU, n + 1)[:-1]; d = u[None] * np.cos(a)[:, None] + v[None] * np.sin(a)[:, None]; h, _ = shoot(T, np.tile(c, (1, n, 1)), d[None], .16); h = h[0]; h = np.where(np.isnan(h), np.nanmedian(h), h); h = np.convolve(np.r_[h[-2:], h, h[:2]], np.ones(5) / 5, 'valid'); roll(f, c + d * (h + off)[:, None], r, mat, (1, 1, 1), lambda Q: Q - c, True, .05, seed=2, step=.014, seg=seg, flat=flat, bone=bone)
def things(f):
    glasses(f); H = lambda n: f.head[f.b(n)]
    for s in 'LR':
        k, t = H(f'{s} Calf'), H(f'{s} Foot'); ax = unit(t - k)
        for d in (.006, .024, .042): around(f, ['legs'], t - ax * (d + .012), ax, .013, 'hat', f'{s} Calf', 0, off=.002, flat=.45)
    e, w = H('R Forearm'), H('R Hand'); ax = unit(w - e); around(f, ['body', 'top'], w - ax * .035, ax, .011, 'bag', 'R Forearm', 0, off=.004, flat=.35)
