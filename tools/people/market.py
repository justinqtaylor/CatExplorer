"""The people of the Christmas market: python -I market.py [names] [-g: no pictures]. Runs where the avatars lie (work/npz, dl/rb), with OUT set to public/photo/market/people. Bodies and faces are Rocketbox avatars, what they wear over them is made here."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, build, skin, crew
from figure import *
from skin import N, srgb, lin, lum, blur, spot, fractal, fold, slopes, eye, hairs, regions
from build import Clay, sealed, sit, settle, ambient
D = np.radians; A = lambda *a: np.array(a, float); X, Y, Z = np.eye(3); PX, PY = skin.X, skin.Y; TAU = 2 * np.pi
soft1 = lambda a, s, wrap: __import__('scipy.ndimage', fromlist=['x']).gaussian_filter1d(a, s, axis=wrap[0], mode=wrap[1])

# ---- cloth: every piece is a grid of points that lies on the figure
def tree(f, m):
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
    return BVHTree.FromPolygons([Vector(p) for p in f.v], [tuple(map(int, t)) for t in f.t[m]]), np.where(m)[0], Vector
def shoot(T, O, V, far=.6, outer=0.):
    """From inside outward: how far to the skin, and which triangle. nan: nothing there. outer: goes on to a coat that lies up to so far outside"""
    b, ix, Vec = T; s = O.shape[:-1]; r = np.full(s, np.nan); q = np.full(s, -1)
    for i in np.ndindex(s):
        o, d = Vec(O[i]), Vec(V[i]); h = b.ray_cast(o, d, far)
        if h[0] is None: continue
        a = h[3]; r[i] = a; q[i] = ix[h[2]]; first = a
        while outer:
            h = b.ray_cast(o + d * (a + .0006), d, outer)
            if h[0] is None or a + h[3] > first + outer: break
            a += h[3] + .0006; r[i] = a; q[i] = ix[h[2]]
    return r, q
def chin(f): i = np.unique(f.t[f.mat == 'head']); i = i[(f.w[i, f.b('Head')] > .85) & (f.v[i, 2] > f.head[f.b('Head')][2] + .055)]; return f.v[i, 1].min()
def calm(r, s=1.5, wrap=True, over=True):
    """Fills what is missing and takes out the bumps, but never goes below the skin"""
    from scipy.ndimage import gaussian_filter, distance_transform_edt as edt; ok = ~np.isnan(r); i = edt(~ok, return_distances=False, return_indices=True); r = r[tuple(i)]; q = gaussian_filter(r, s, mode=('nearest', 'wrap' if wrap else 'nearest')); return np.maximum(q, r - .004) if over else q
def arms(f):
    """Which points belong to an arm: clothes on the lap must not hang on to the hands that rest there"""
    return np.isin(f.w.argmax(1), [i for i, n in enumerate(f.bones) if any(k in n for k in ('Hand', 'Finger', 'Twist', 'Forearm'))])
def give(f, P, U, mat, tint, keep=None, w=None, bone=None, flip=False, near=6, only=None, close=False, stiff=None, lap=False):
    """Adds a grid of points P (rows, columns, 3) as a piece of cloth. U: metres. The weights come from the nearest places of the figure, or all from one bone"""
    a, b = P.shape[:2]; i = (np.arange(a - 1)[:, None] * b + np.arange(b - 1)); T = np.stack([np.stack([i, i + 1, i + b + 1], -1), np.stack([i, i + b + 1, i + b], -1)], 2).reshape(-1, 3); T = T[:, ::-1] if flip else T
    if keep is not None: T = T[keep.reshape(-1)[T].all(1)]
    V = P.reshape(-1, 3); g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); ar = np.linalg.norm(g, axis=1); m = V[T].mean(1); shut = min(np.abs(P[:, 0] - P[:, -1]).max(), np.abs(P[0] - P[-1]).max()) < .012
    # A piece that is closed all round holds a volume, and that says which side is outside, whatever was asked for
    if shut and (g * (m - (m * ar[:, None]).sum(0) / ar.sum())).sum() < 0: T = T[:, ::-1]; print('  turned round:', mat, a, b)
    T = T[ar > 1e-10]; u, j = np.unique(T, return_inverse=True); T = j.reshape(-1, 3); V = V[u]; UV = (U.reshape(-1, 2)[u] / 4 + .5)
    if bone: W = np.zeros((len(V), len(f.bones))); W[:, f.b(bone)] = 1
    else: m = np.unique(f.t[np.isin(f.mat, only or ['body'])]); m = m[~arms(f)[m]] if lap else m; d, k = cKDTree(f.v[m]).query(V, k=near); g = 1 / (d + .004) ** 2; g /= g.sum(1, keepdims=True); W = (f.w[m][k] * g[..., None]).sum(1)
    if stiff: S = sum(k_ * np.eye(len(f.bones))[f.b(n)] for n, k_ in stiff.items()); W = W * .25 + S * .75
    o = f.copy(); o.t, o.v, o.uv, o.w, o.k = T, V, UV[T], W, {}; _, s = np.unique(np.round(V, 5), axis=0, return_inverse=True); o.sm = s.reshape(-1)[T]; o.mat = np.array([mat] * len(T), object); c = np.broadcast_to(np.asarray(tint, float), (a, b, 3)).reshape(-1, 3)[u] if np.ndim(tint) != 2 else np.asarray(tint)[u]; n = len(f.v); old = getattr(f, 'tint', np.ones((n, 3))); f.join(o); f.tint = np.r_[old, c]; [setattr(f, q, np.r_[getattr(f, q), np.full((len(V), 3), x)]) for q, x in (('own', 0.), ('loose', 0.), ('lock3', -1.)) if hasattr(f, q)]; return f
def even(P, step, closed):
    """The same line in even steps"""
    Q = np.r_[P, P[:1]] if closed else P; s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = max(6, int(s[-1] / step)); u = np.linspace(0, s[-1], n + 1); return np.stack([np.interp(u, s, Q[:, i]) for i in range(3)], 1), u
def roll(f, P, r, mat, tint, out, closed=True, bump=.25, seed=0, step=.012, seg=9, flat=1., **k):
    """A thick, uneven roll along a line, such as the lambskin along the rim of a vest. out(P): which way is away from the body"""
    P, s = even(np.asarray(P, float), step, closed); t = unit(np.gradient(P, axis=0)); n = unit(out(P)); n = unit(n - t * (n * t).sum(1, keepdims=True)); b = np.cross(t, n); a = np.linspace(0, TAU, seg + 1); q = np.random.default_rng(seed); g = q.normal(size=(len(P), seg)); g = np.c_[g, g[:, :1]]; g = soft1(g, .8, (0, 'wrap' if closed else 'nearest')); g[-1] = g[0] if closed else g[-1]; rr = r * (1 + bump * g); e = 1 if closed else np.clip(np.minimum(s, s[-1] - s) / (r * 1.2), .15, 1)[:, None] ** .5; rr = rr * e
    Q = P[:, None] + n[:, None] * (np.cos(a) * rr * flat)[..., None] + b[:, None] * (np.sin(a) * rr)[..., None]; U = np.stack(np.broadcast_arrays(s[:, None], a * r), -1); return give(f, Q, U, mat, tint, flip=inside(Q, P), **k)
def inside(Q, P):
    """Which way round the corners of a tube must go"""
    i = len(P) // 2; m = Q[i].mean(0); n = np.cross(Q[i + 1 if i + 1 < len(Q) else i - 1, 0] - Q[i, 0], Q[i, 1] - Q[i, 0]) * (1 if i + 1 < len(Q) else -1); return bool(n @ (Q[i, 0] - m) > 0)
def rims(P, keep):
    """The open edges of a grid, as lines of points"""
    a, b = keep.shape; i = (np.arange(a - 1)[:, None] * b + np.arange(b - 1)); T = np.stack([np.stack([i, i + 1, i + b + 1], -1), np.stack([i, i + b + 1, i + b], -1)], 2).reshape(-1, 3); T = T[keep.reshape(-1)[T].all(1)]; V = P.reshape(-1, 3); _, w = np.unique(np.round(V, 5), axis=0, return_inverse=True); w = w.reshape(-1); at = np.zeros(w.max() + 1, int); at[w] = np.arange(len(w)); e = w[T][:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2); e = e[e[:, 0] != e[:, 1]]; S = set(map(tuple, e)); nx = {p: q for p, q in S if (q, p) not in S}; out = []
    while nx:
        p = next(iter(nx)); L = [p]
        while L[-1] in nx: L.append(nx.pop(L[-1]))
        if len(L) > 12: closed = L[0] == L[-1]; Q = V[at[L[:-1] if closed else L]]; [Q.__setitem__(slice(None), soft1(Q, 1.5, (0, 'wrap' if closed else 'nearest'))) for _ in range(2)]; out.append((Q, closed))
    return out

def vest(f, leather, wool, hem=.90, top=1.47, gap=.030, thick=.020):
    """A sheepskin vest: skin outside, the wool shows along every edge. Rays go out from the spine, on the shoulders from a point in the chest"""
    nu, nv = 132, 62; core = ~np.isin(f.mat, ['head']); T = tree(f, core & (np.abs(f.v[f.t][..., 0]).max(1) < .45)); spine = f.head[f.b('Spine2')]; v = np.linspace(0, 1, nv + 1)[:, None]; u = np.linspace(0, 1, nu + 1)[None]; yb = spine[1] - .075; k = np.clip((v - .60) / .40, 0, 1); y = hem + (yb - hem) * np.clip(v / .60, 0, 1); el = D(66) * k ** .9; g = gap + .05 * smooth(.55, 1, v) + .9 * smooth(.70, 1.0, v) ** 2 * .55; th = g + u * (TAU - 2 * g); zc = np.interp(y, [.85, 1.1, 1.3], [f.head[f.b('Pelvis')][2], f.head[f.b('Spine1')][2] - .005, spine[2] + .01])
    O = np.stack(np.broadcast_arrays(0 * th, y, zc + 0 * th), -1); V = np.stack(np.broadcast_arrays(np.sin(th) * np.cos(el), np.sin(el) + 0 * th, np.cos(th) * np.cos(el)), -1); r, q = shoot(T, O, V); arm = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('UpperArm', 'Forearm', 'Hand')]].sum(1)[f.t].mean(1); bad = (q >= 0) & (arm[q] > .30); r[bad] = np.nan; hole = np.isnan(r); hole = blur(hole.astype(np.float32), 1.2) > .5; hole[:int(nv * .40)] = False; rr = calm(r, 2.2, True); rr = rr + thick * (1 - .62 * smooth(.62, .85, v)) + .007 * np.sin(th * 7 + 3 * np.sin(v * 7)) * smooth(.75, 0, v) + .004 * np.sin(v * 38 + 2 * np.sin(th * 3)) * bell(v - .35, .18) + .012 * smooth(.25, 0, v); P = O + V * rr[..., None]
    s = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); U = np.stack([np.broadcast_to(th * .17 - .5, s.shape), s], -1); keep = ~hole; edge = blur(hole.astype(np.float32), 1.6); worn = .86 + .14 * np.clip(rr * 0 + np.sin(th * 3 + 1) * .5 + .5, 0, 1); tint = np.asarray(leather) * worn[..., None] * (1 - .25 * smooth(.12, 0, v))[..., None]; give(f, P, U, 'leather', tint, keep)
    out = lambda Q: Q - np.stack([0 * Q[:, 0], np.minimum(Q[:, 1], yb + .10), zc.mean() + 0 * Q[:, 2]], 1)
    for i, (Q, closed) in enumerate(rims(P, keep)): roll(f, Q, .0135 if len(Q) < 90 else .0165, 'fleece', wool, out, closed, .34, seed=i, seg=8, flat=.5)  # wide and flat; the locks that stand out of it are made in the game
    return P, keep
def apron(f, tint, top=1.30, hem=.52, half=62, thick=.010, nv=70, nu=46, mat='linen', strap=True, origin=None, on=('body', 'leather'), outer=0.):
    """An apron: a sheet in front of the body that hangs from the chest"""
    arm = f.w[:, [i for i, k in enumerate(f.bones) if any(q in k for q in ('UpperArm', 'Forearm', 'Twist', 'Hand', 'Finger'))]].sum(1)[f.t].mean(1); T = tree(f, np.isin(f.mat, on) & (arm < .35)); v = np.linspace(0, 1, nv + 1)[:, None]; u = np.linspace(-1, 1, nu + 1)[None]; y = top + (hem - top) * v; w = np.interp(v, [0, .22, .34, 1], [.40, .46, 1, 1.02]) * D(half); th = u * w; O = np.stack(np.broadcast_arrays(0 * th, y, 0 * th - .02), -1); V = np.stack(np.broadcast_arrays(np.sin(th), 0 * th, np.cos(th)), -1); r, _ = shoot(T, O, V, .6, outer); return O, V, calm(r, 2.5, False) + thick, th, v, y
def ring(f, turns, mat, tint, seed=0, w=.036, t=.019, lay=(0, .0), loose=.012, tail=None, mats=('body', 'head', 'leather', 'fleece'), folds=3, outer=.03):
    """A scarf round the neck. turns: one row per winding: height at the front, height at the back, how far it stands off"""
    T = tree(f, np.isin(f.mat, mats)); q = np.random.default_rng(seed); nk, hd = f.head[f.b('Neck')], f.head[f.b('Head')]; n = 84; a = np.linspace(0, TAU, n + 1); seg = 22; ph = np.linspace(0, TAU, seg + 1)
    for j, (yf, yb, off) in enumerate(turns):
        y = (yf + yb) / 2 + (yf - yb) / 2 * np.cos(a) + .006 * np.sin(a * 2 + j); c = np.stack([0 * a, y, np.interp(y, [nk[1], hd[1]], [nk[2], hd[2]])], 1); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); rs = []
        for dy in (-.028, 0, .028): r, _ = shoot(T, (c + [0, dy, 0])[None], d[None], .4, outer); rs.append(calm(np.repeat(r, 3, 0), 2., True)[0])
        R = soft1(np.maximum(np.max(rs, 0), .055), 3, (0, 'wrap')) + off + loose * (.5 + .5 * np.sin(a * 3 + j * 2)); R[-1] = R[0]; e = np.sin(ph) * w; o = np.cos(ph) * t; crease = np.stack([1 + .13 * np.sin(folds * ph + 2.2 * np.sin(aa * 2 + j) + j) + .10 * np.sin((folds + 2) * ph - aa * 3) + .05 * np.sin(aa * 9 + ph) for aa in a]); crease[-1] = crease[0]; P = c[:, None] + d[:, None] * (R[:, None] + o * crease)[..., None] + np.array([0, 1, 0]) * (e * crease)[..., None]; U = np.stack(np.broadcast_arrays((a * .12)[:, None], ph * (w + t) * .55), -1); give(f, P, U, mat, tint, flip=True, stiff=dict(Spine2=.8, Neck=.2))
    if tail:
        for k, (x0, x1, y0, L, wd) in enumerate(tail):
            m, h = 40, 10; s = np.linspace(0, 1, m + 1)[:, None]; b = np.linspace(-1, 1, h + 1)[None]; y = y0 - L * s; x = x0 + (x1 - x0) * s ** .8 + b * wd * (.62 + .38 * smooth(0, .35, s)); O = np.stack(np.broadcast_arrays(x * .6, y + 0 * x, 0 * x - .02), -1); V = np.stack(np.broadcast_arrays(x * .4, 0 * x, .6 + 0 * x), -1); V = unit(V); r, _ = shoot(T, O, V, .6, .07); r = calm(r, 3., False) + .015 + .010 * k + .020 * smooth(.12, 0, s) + .005 * np.sin(b * 7 + s * 5); P = O + V * r[..., None]; Q = np.concatenate([P, (P - V * .010)[:, ::-1]], 1); Q = np.concatenate([Q, Q[:, :1]], 1); U = np.stack(np.broadcast_arrays(np.linspace(0, 1, Q.shape[1])[None] * wd * 4, s * L), -1); give(f, Q, U, mat, tint, flip=True)
            for i in range(13): p = P[-1, 0] + (P[-1, -1] - P[-1, 0]) * (i + .5) / 13; o = V[-1, h // 2]; l = .045 + .012 * q.random(); roll(f, [p + o * .001, p - Y * l * .5 + o * .003 + X * .004 * q.normal(), p - Y * l + X * .008 * q.normal()], .0030, mat, tint, lambda Q: np.tile(o, (len(Q), 1)), False, .1, step=.015, seg=5)

def band(f, front, back):
    """Where a hat sits: the plane through a height at the forehead and one at the back of the head. Its middle, its two half widths, its tilt"""
    i = np.unique(f.t[f.mat == 'head']); H = f.v[i]; H = H[H[:, 1] > f.head[f.b('Head')][1] + .02]; z0, z1 = H[:, 2].min(), H[:, 2].max(); tilt = np.arctan2(front - back, z1 - z0); M = rot(X, -tilt); mid = A(0, (front + back) / 2, (z0 + z1) / 2); q = (H - mid) @ M; s = q[np.abs(q[:, 1]) < .012]; s = s[np.abs(s[:, 0]) < .098]; c = mid + M @ A(0, 0, (s[:, 2].min() + s[:, 2].max()) / 2); return c, np.abs(s[:, 0]).max(), (s[:, 2].max() - s[:, 2].min()) / 2, M
def turned(f, at, prof, mat, tint, seg=64, bump=0., wave=4, seed=0, lean=(0, 0), ribs=0, squash=None, top=None):
    """Something round on a head: a profile of (how far out in m from the head, height), turned round an oval"""
    c, rx, rz, M = at; prof = np.array(prof, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]; n = int(s[-1] / .008) + 2; u = np.linspace(0, s[-1], n); o, y, k = (np.interp(u, s, prof[:, i]) for i in range(3)); o, y, k = (soft1(q, 1.0, (0, 'nearest')) for q in (o, y, k)); a = np.linspace(0, TAU, seg + 1); q = np.random.default_rng(seed); g = 0
    for j in range(3): w = q.integers(-9 * (j + 1), 9 * (j + 1), size=(14, 2)); p = q.random(14) * TAU; g = g + sum(np.sin(a[None] * w[i, 0] + u[:, None] * w[i, 1] * 14 + p[i]) for i in range(14)) / 5.3 * .6 ** j
    R = lambda r: r[None] if np.ndim(r) else r; e = bump * g * np.clip(k, 0, 1)[:, None] + (ribs and .0016 * np.cos(a * ribs)[None] * np.clip(k, 0, 1)[:, None]); x, z = (rx * k + o)[:, None] + e, (rz * k + o)[:, None] + e; P = np.stack([np.sin(a) * x + lean[0] * (y[:, None] / .15) ** 2, np.broadcast_to(y[:, None], x.shape) + e * .3, np.cos(a) * z + lean[1] * (y[:, None] / .15) ** 2], -1); P = P @ M.T + c; U = np.stack(np.broadcast_arrays((a * .105)[None], u[:, None]), -1); return give(f, P, U, mat, tint, bone='Head', flip=False)
def hide(f, at, y=.022, drop=0.):
    """What a hat covers goes away"""
    c, rx, rz, M = at; q = (f.v - c) @ M; return f.keep(~((q[:, 1] > y)[f.t].all(1) & np.isin(f.mat, ['head', 'opacity'])))

# ---- skin
def rosy(c, k, w=False):
    """The cold: nose, cheeks and ears a little red"""
    m = np.clip(spot(1024, 684, 70, 62) * 1.0 + .75 * (spot(812, 716, 110, 84) + spot(1236, 716, 110, 84)) + .8 * (spot(500, 730, 90, 130, 2) + spot(1548, 730, 90, 130, 2)), 0, 1)[..., None] * k; return np.clip(c * (1 + m * A(.16, -.10, -.09).astype(np.float32)), 0, 1)
def face(name, over=None, k=.4, w=False, h0=None, gloss=.50):
    """The photographed head as it is, with a little of life added: over(c, h, rough) paints on it"""
    c = skin.load(name, 'head_color*'); n = skin.load(name, 'head_normal') * 2 - 1; ok = lum(c) > .006; h = np.zeros((N, N), np.float32); L = lum(c); rough = np.clip(.57 - .10 * np.clip(spot(1024, 640, 60, 130) + spot(1024, 380, 200, 100) + .6 * spot(1024, 834, 90, 24, 2), 0, 1) + .12 * smooth(.30, .12, L), .3, .9).astype(np.float32); c = rosy(c, k, w)
    if over: c = over(c, h, rough)
    inside = (PX < 460) & (PY > 1220); rough[inside] = .34; ex, ey = 538, 1903; d = np.hypot(PX - ex, PY - ey); rough[d < 150] = .10; por = L / np.maximum(blur(L, 3.5), .01) - 1; h = h + np.clip(por, -.3, .3) * .08 * ~inside; h[d < 150] = 0; sx, sy = slopes(blur(h, .7)); z = np.maximum(n[..., 2], .2); return np.clip(c, 0, 1), n[..., 0] / z - sx * .85, n[..., 1] / z - sy * .85, rough, ok
def clothes(name, paint):
    c = skin.load(name, 'body_color*'); n = skin.load(name, 'body_normal') * 2 - 1; ok = lum(c) > .004; rough = np.full((N, N), .86, np.float32); hand = (c[..., 0] > c[..., 2] * 1.25) & (lum(c) > .42); c, rough = paint(c, rough, blur(hand.astype(np.float32), 3)); z = np.maximum(n[..., 2], .2); return np.clip(c, 0, 1), n[..., 0] / z, n[..., 1] / z, rough, ok
def dye(c, m, tint, p=.8, keep=.0):
    """Cloth in another color; its weave and its folds stay. tint: linear"""
    L = lum(lin(c)); w = m.astype(np.float32); a = float((L * w).sum() / max(1, w.sum())); q = srgb(np.clip(np.asarray(tint) * (np.maximum(L / max(a, 1e-4), .02) ** p)[..., None], 0, 1)); w = blur(w, 1.2)[..., None]; return c * (1 - w) + (q * (1 - keep) + c * keep) * w
KEYS = lambda K, w, s0: dict(blink=K['blinkL'] + K['blinkR'], jaw=K['jaw'], smile=s0, brow=K['brow'], oo=K['oo'], ee=K['ee'])
def head(name, w=False, smile=.35, lids=.1, shape=None):
    h = build.load(name, 'head'); shape and shape(Clay(h), h); K = h.k; s = 1.2 * sealed(h, K['smileL'] + K['smileR'] + .5 * (K['cheekL'] + K['cheekR']), (0, 1.552, .058) if w else (0, 1.618, .118)); h.v += smile * s + lids * (K['blinkL'] + K['blinkR']); h.k = KEYS(K, w, s); h.k['blink'] = h.k['blink'] * (1 - lids); return h
def stand(f, spine, arms, curl, legs=(0, 4, 0, 0)): crew.locked(f); sit(f, spine, legs, arms, curl=curl); return f
def done(name, f, mats, far, keys):
    f.tint = getattr(f, 'tint', np.ones((len(f.v), 3))); near = build.lean(f, legs=True); near.ao = ambient(near, rays=56) ** .85; h = np.unique(near.t[near.mat == 'head']); near.ao[h] = 1 - (1 - near.ao[h]) * .72; m = (near.mat == 'head') & (near.uv[..., 0].mean(1) < .225) & (near.uv[..., 1].mean(1) < .405); near.ao[np.unique(near.t[m])] = .2; build.save(name, near, mats, keys, build.light(near, far)); squeeze(build.OUT + name + '.bin'); return near
def squeeze(path):
    """The same file, a good deal smaller: every table of numbers as differences from one row to the next, and byte by byte. stallholder.js puts it back together"""
    import gzip, json, struct; b = bytearray(gzip.decompress(open(path, 'rb').read())); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); o0 = 20 + n + 8; kind = {}
    for a in J['accessors']:
        for q in (a, a.get('sparse', {}).get('indices', {}), a.get('sparse', {}).get('values', {})):
            if 'bufferView' in q: kind[q['bufferView']] = q.get('componentType', a['componentType'])
    # rounder numbers pack better: corners to an eighth of a millimetre, directions to 1/32, places in the picture to an eighth of a dot
    for (key, w_, dt, to) in (('POSITION', 2, '<u2', 4), ('NORMAL', 1, np.int8, 4), ('TEXCOORD_0', 2, '<u2', 8)):
        for i in {p['attributes'][key] for m in J['meshes'] for p in m['primitives'] if key in p['attributes']}:
            a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; o = o0 + v.get('byteOffset', 0); t = {5120: np.int8, 5121: np.uint8, 5122: '<i2', 5123: '<u2'}.get(a['componentType'])
            if t is None or np.dtype(t).itemsize != w_: continue
            q = np.frombuffer(bytes(b[o:o + v['byteLength']]), t); I = np.iinfo(np.dtype(t)); q = np.clip(np.round(q.astype(float) / to) * to, -I.max if I.min < 0 else 0, I.max // to * to).astype(t); b[o:o + v['byteLength']] = q.tobytes()
    out = []
    for i, v in enumerate(J['bufferViews']):
        c = kind.get(i); w = {5120: 1, 5121: 1, 5122: 2, 5123: 2}.get(c); k = v.get('byteStride', 0) or (w or 0) * (3 if i in {a['sparse']['values']['bufferView'] for a in J['accessors'] if 'sparse' in a} else 1); m = v['byteLength'] // k if k else 0
        if not w or m < 32 or m * k != v['byteLength']: continue
        o = o0 + v.get('byteOffset', 0); a = np.frombuffer(bytes(b[o:o + m * k]), np.uint8 if w == 1 else '<u2').reshape(m, -1); d = np.concatenate([a[:1], np.diff(a.astype(np.int64), axis=0).astype(a.dtype)]); b[o:o + m * k] = np.frombuffer(d.tobytes(), np.uint8).reshape(m, k).T.tobytes(); out.append([v.get('byteOffset', 0), m, k, w])
    h = json.dumps(dict(o=o0, v=out), separators=(',', ':')).encode(); z = gzip.compress(struct.pack('<I', len(h)) + h + bytes(b), 9, mtime=0); open(path, 'wb').write(z); print('  squeezed to', len(z) // 1024, 'kB')
aim = build.frame

# ---- Nea Costel, 67, roasts chestnuts
def costel(pics=True):
    n = 'Male_Adult_03'; b = build.load(n, 'body'); BL = .0035
    def shape(c, h):
        for x, y, r, d, o in [(800, 770, .016, (0, 0, 0), .0022), (842, 806, .018, (0, 0, 0), -.0016), (742, 520, .021, (0, 0, 0), -.0025), (890, 632, .006, (0, 0, -.0006), 0), (886, 656, .008, (0, -.0006, .0012), 0), (806, 935, .015, (0, -.0030, 0), .0016), (884, 503, .011, (0, -.0010, .0022), 0), (836, 506, .009, (0, -.0018, .0008), 0), (966, 712, .008, (.0014, 0, 0), 0), (968, 520, .011, (0, -.0034, .0006), .0008), (826, 506, .012, (0, .0030, 0), 0), (800, 560, .009, (0, .0022, 0), 0), (846, 720, .017, (0, .0024, .0010), .0030)]: c.push(x, y, r, np.array(d, float), o)
        c.push(1024, 692, .012, (0, -.0018, .0022), 0, False); lip = c.at(1024, 834)[1]  # the moustache, as a body that the hairs lie on
        for x, y, r, o in [(1024, 772, .0085, .0040), (985, 778, .0085, .0062), (945, 792, .0085, .0066), (908, 812, .0080, .0052), (874, 824, .0070, .0034)]: c.push(x, y, r, np.array((0, -.0006, 0)), o, x != 1024)
    h = head(n, False, .72, .10, shape); core = b.w[:, [b.b(q) for q in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); y = b.v[:, 1]; b.v[:, 2] += .035 * core * bell(y - 1.06, .16) * smooth(-.04, .10, b.v[:, 2]); f = b.join(h); keys = list(h.k); up = aim((.30, -.18, .93), (-.35, .92, .10)); warm = aim((-.30, -.06, .95), (.10, .98, .06))
    stand(f, (3, 4, 9, 14, 16, 3), {'R': ((-.215, 1.075, .345), (-.75, .75, -.25), up), 'L': ((.200, 1.045, .330), (.75, .70, -.25), warm)}, (.42, .55, .30)); f.refine(); at = band(f, f.head[f.b('REye')][1] + .054, f.head[f.b('REye')][1] + .012); at = (at[0], at[1], at[2], at[3])
    y0 = chin(f); e = f.head[f.b('Neck')]; ring(f, [(y0 - .098, e[1] + .012, .004), (y0 - .070, e[1] + .040, .010)], 'knit', (.060, .062, .070), seed=6, w=.030, t=.015, loose=.008); vest(f, (.150, .072, .032), (.70, .62, .49)); hide(f, at)
    turned(f, at, [(-.004, .004, 1), (.004, -.006, 1), (.013, -.004, 1), (.017, .012, 1), (.018, .060, 1), (.014, .110, 1), (.004, .146, .97), (-.012, .160, .90), (-.010, .164, .66), (0, .156, .40), (0, .148, .15), (0, .146, .0)], 'fleece', (.078, .070, .066), 96, .0048, seed=3, lean=(.006, -.012))
    near = done('costel', f, ['body', 'head', 'leather', 'fleece', 'knit'], dict(body=1900, head=1000, leather=700, fleece=900, knit=300), keys)
    if pics:
        def paint(c, h, rough):
            crew.old(h, .75); dent = np.clip(-(h - blur(h, 14)) / .8, 0, 1.3); c = c * (1 - .22 * dent)[..., None] * (1 - np.array([0, .05, .08], np.float32) * dent[..., None]); c = c * np.array([.93, .90, .88], np.float32); r = np.random.default_rng(5)
            m = np.zeros((N, N), np.float32); S = [np.array([(1024, 768), (984, 762), (940, 776), (898, 802), (862, 818), (846, 806), (850, 832), (896, 836), (946, 818), (990, 808), (1024, 806)])]; [cv2.fillPoly(m, [np.round(P if s > 0 else [(2048 - x, y) for x, y in P]).astype(np.int32)], 1.) for P in S for s in (1, -1)]; m = blur(m, 5); base = np.array([.50, .47, .43], np.float32); c = c * (1 - .85 * m[..., None]) + base * .62 * .85 * m[..., None]; way = lambda x, y, q: (np.pi * (.5 + .36 * np.sign(1024 - x) * min(1, abs(x - 1024) / 40)) + .10 * np.sign(1024 - x) * -1 * abs(x - 1024) / 60 + q.normal(0, .10)); tone = lambda q: np.clip(np.array([.62, .59, .55]) * q.uniform(.55, 1.45), 0, .95); before = lum(c).copy(); g = c.astype(np.float32).copy(); hairs(g, 7, 3000, np.clip(m, 0, 1) ** 2 + 1e-9 * 0, way, (20, 44), (.7, 1.5), tone)
            brow = np.zeros((N, N), np.float32); [cv2.fillPoly(brow, [np.round(P if s > 0 else [(2048 - x, y) for x, y in P]).astype(np.int32)], 1.) for P in [np.array([(980, 540), (940, 514), (880, 496), (820, 498), (792, 514), (850, 508), (900, 516), (962, 552)])] for s in (1, -1)]; brow = blur(brow, 4); hairs(g, 8, 900, brow ** 2, lambda x, y, q: (np.pi if x < 1024 else 0) + np.sign(1024 - x) * q.uniform(.1, .7), (14, 30), (.6, 1.2), tone); h += (lum(g) - before) * 1.1 * np.clip(m + brow, 0, 1); rough[:] = np.maximum(rough, .72 * np.clip(m + brow, 0, 1)); stub = np.clip(spot(1024, 900, 230, 110, 2) - m, 0, 1) * smooth(700, 780, PY); hairs(g, 9, 5200, stub * (np.abs(PX - 1024) < 330) + 0, lambda x, y, q: np.pi / 2 + (x - 1024) / 600 + q.normal(0, .5), (3, 7), (.5, .9), lambda q: np.array([.66, .63, .60]) * q.uniform(.6, 1.2)); return g
        build.pictures('costel_head', *face(n, paint, .62), size=1024, nsize=1024, q=(56, 52)); f0 = build.load(n, 'body'); g = f0.w[:, [f0.b(f'{s} {q}') for s in 'LR' for q in ('Hand', 'Finger1', 'Finger2', 'Finger3', 'Finger4', 'Finger0')]].sum(1); a, _ = skin.bake(f0, np.ones(len(f0.t), bool), g[:, None])
        def coat(c, rough, hand):
            glove = blur((a[..., 0] > .5).astype(np.float32), 1.5) * (hand > .3); knit = .80 + .20 * np.sin(PX * .62) * np.sin(PY * .5 + .8 * np.sin(PX * .31)); c = c * (1 - glove[..., None]) + np.array([.115, .118, .125], np.float32) * knit[..., None] * glove[..., None]; bare = np.clip(hand - glove, 0, 1)[..., None]; c = c * (1 - bare * np.array([.10, .20, .24], np.float32)); return c, np.where(hand > .5, .62, rough).astype(np.float32)
        build.pictures('costel_body', *clothes(n, coat), size=1024, nsize=1024, q=(50, 46))
    return near
# ---- Toma, 41, potter
CLAY = np.array([.47, .345, .27], np.float32)
def toma(pics=True):
    n = 'Delivery_Male_01'; b = build.load(n, 'body'); h = head(n, False, .18, .04); f = b.join(h); keys = list(h.k); crew.locked(f); hold = lambda s: aim((-s * .55, -.12, .82), (s * .72, .30, .62))
    sit(f, (4, 9, 15, 21, 26, 14), (83, 13, 14, 0), {'R': ((-.150, .845, .395), (-.80, .55, -.05), hold(-1)), 'L': ((.150, .845, .395), (.80, .55, -.05), hold(1))}, curl=(.35, .45, .25)); settle(f, seat=.4225, hip=-.075); f.refine()
    O, V, r, th, v, y = apron(f, None, top=f.head[f.b('Spine2')][1] + .015, hem=f.head[f.b('L Thigh')][1] + .05, half=66, nv=46); P = O + V * (r + .004 * np.sin(th * 7 + v * 3))[..., None]
    # over the lap: straight down onto the thighs, from the waist to the knees
    k0 = f.head[f.b('L Thigh')]; T = tree(f, (f.mat == 'body') & ~arms(f)[f.t].any(1)); m = 34; s = np.linspace(0, 1, m + 1)[:, None]; u = np.linspace(-1, 1, P.shape[1])[None]; z = P[-1, :, 2][None] * (1 - s) + (k0[2] + .47) * s; x = P[-1, :, 0][None] * (1 - s) + u * .235 * s; O2 = np.stack(np.broadcast_arrays(x, 0 * x + .75, z), -1); r2, _ = shoot(T, O2, np.broadcast_to(-Y, O2.shape), .5); r2 = calm(np.where(r2 < .02, np.nan, r2), 1.6, False, False) - .012; yy = O2[..., 1] - r2; yy = np.minimum(yy, P[-1, :, 1][None]) * smooth(0, .22, s) + P[-1, :, 1][None] * (1 - smooth(0, .22, s)); L = np.stack([x, yy, z], -1); e = np.linspace(0, 1, 9)[1:, None]; F = L[-1][None] + np.stack([0 * u * e, -.17 * e * np.ones_like(u), .018 * np.sin(e * 3) + .008 * np.sin(u * 8 + 1) * e], -1); G = np.concatenate([P, L[1:], F]); d = np.concatenate([np.zeros((1, G.shape[1])), np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), 0)]); U = np.stack([np.broadcast_to(u * .30, d.shape), d], -1); q = np.random.default_rng(3); sm = lambda a, t: __import__('scipy.ndimage', fromlist=['x']).gaussian_filter(q.normal(size=G.shape[:2]), a) * t; mud = np.clip(sm(2.2, 7) * .5 + sm(1., 2.4) * .35 + smooth(.25, .5, d) * smooth(.95, .60, d) * .55, 0, 1)[..., None]; tint = A(.105, .098, .088) * (1 - mud) + A(.33, .20, .135) * mud; give(f, G, U, 'linen', tint, flip=True, lap=True)
    for s_ in (-1, 1):  # the straps go up over the shoulders
        p = P[0, 0 if s_ < 0 else -1]; hd = f.head[f.b('L Clavicle')]; way = np.array([p, [s_ * .095, hd[1] + .02, hd[2] + .09], [s_ * .105, hd[1] + .055, hd[2] + .01], [s_ * .100, hd[1] + .02, hd[2] - .09]]); w = np.linspace(0, 1, 26); w3 = np.stack([np.interp(w, np.linspace(0, 1, 4), way[:, i]) for i in range(3)], 1); w3 = soft1(w3, 2.5, (0, 'nearest')); w3[0] = p; T2 = tree(f, f.mat == 'body'); c0 = f.head[f.b('Spine2')] * [0, 1, 1] + [s_ * .08, -.05, 0]; dv = unit(w3 - c0); r3, _ = shoot(T2, np.broadcast_to(c0, dv.shape)[None], dv[None]); r3 = calm(np.repeat(r3, 3, 0), 1.5, False)[0] + .008; w3 = c0 + dv * r3[:, None]; side = np.array([1., 0, 0]); Q = np.stack([w3 - side * .016, w3 + side * .016], 1); give(f, Q, np.stack(np.broadcast_arrays(np.array([0, .03])[None], w[:, None] * .4), -1), 'linen', A(.105, .098, .088), flip=s_ > 0 and False)
    e = f.head[f.b('Neck')]; y0 = chin(f); ring(f, [(y0 - .085, e[1] + .010, .006), (y0 - .062, e[1] + .040, .012)], 'knit', (.115, .125, .105), seed=2, w=.032, t=.017)
    near = done('toma', f, ['body', 'head', 'linen', 'knit'], dict(body=2100, head=1000, linen=600, knit=500), keys)
    if pics:
        def paint(c, h, rough): low = blur(c, 40); m = (spot(1000, 470, 150, 90) + spot(860, 640, 60, 60) + spot(1160, 640, 60, 60))[..., None]; g = c * (1 - .5 * np.clip(m, 0, 1)) + np.clip(c * np.array([1.12, 1.03, 1.0], np.float32), 0, 1) * .5 * np.clip(m, 0, 1); sm_ = np.clip(fractal(21, 90, 4) * .8 - .7, 0, 1) * spot(1190, 560, 90, 130, 2); return (g * (1 - .5 * sm_[..., None]) + CLAY * .5 * sm_[..., None]).astype(np.float32)
        build.pictures('toma_head', *face(n, paint, .45), size=1024, nsize=1024, q=(56, 52))
        def shirt(c, rough, hand):
            R, _ = regions(build.load(n, 'body')); red = (R == 4) | ((R == 3) & (hand < .3)); L = lum(c); sat = (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), .03); m = red & ((sat > .12) | (c[..., 0] > c[..., 1] * 1.10)); c = dye(c, m, (.030, .052, .062), 1.05); wet = np.clip(fractal(4, 150, 5) * .45 + .10, 0, 1); low = np.where((R == 4) | red, smooth(1360, 1640, PY) * (np.abs(PX - 1024) > 560), 0); s = np.clip(wet * low * 1.5 + np.clip(fractal(9, 60, 4) - 1.5, 0, 1) * red * .5, 0, .85)[..., None]; c = c * (1 - s) + CLAY * .82 * s; g = np.clip(.42 + .30 * fractal(11, 70, 5), 0, .92) * np.clip(hand, 0, 1); c = c * (1 - g[..., None]) + CLAY * (.9 + .08 * fractal(12, 30, 3))[..., None] * g[..., None]; j = np.clip(fractal(14, 160, 5) * .6 - .25, 0, .8) * (R == 1); c = c * (1 - j[..., None] * .7) + CLAY * .8 * j[..., None] * .7; return c.astype(np.float32), np.where(hand > .5, .42 + .1 * g, rough).astype(np.float32)
        build.pictures('toma_body', *clothes(n, shirt), size=1024, nsize=1024, q=(50, 46))
    return near
# ---- Ilinca, 32, sells glass balls
def ilinca(pics=True):
    n = 'Female_Adult_07'; b = build.load(n, 'body'); h = head(n, True, .35, .0); f = b.join(h); keys = list(h.k); hold = aim((-.62, .30, .72), (.45, -.35, .82)); pen = aim((.55, .25, .80), (-.30, .85, .0))
    stand(f, (1, 2, 3, 6, 14, 10), {'R': ((-.120, 1.215, .215), (-.80, .85, -.20), pen), 'L': ((.105, 1.170, .225), (.80, .80, -.20), hold)}, (.55, .65, .40)); f.refine(); e = f.head[f.b('REye')][1]; at = band(f, e + .042, e + .002); hide(f, at, .030)
    white = (.70, .66, .58); turned(f, at, [(-.003, .012, 1), (.003, -.004, 1), (.012, -.003, 1), (.015, .010, 1), (.015, .045, 1), (.010, .055, 1), (.004, .054, 1), (.007, .070, 1), (.010, .095, .97), (.009, .120, .84), (.006, .138, .60), (0, .146, .30), (0, .147, .0)], 'knit', white, 72, .0010, seed=5, ribs=0, lean=(.004, -.022)); c, rx, rz, M = at; p = c + M @ A(.004, .172, -.026); a = np.linspace(0, TAU, 25); t = np.linspace(0, np.pi, 15)[:, None]; q = np.random.default_rng(3); g = soft1(q.normal(size=(15, 24)), .5, (0, 'nearest')); g = np.c_[g, g[:, :1]]; g[0] = g[-1] = 0; R = .034 * (1 + .10 * g); Pm = np.stack([np.sin(t) * np.sin(a) * R, np.cos(t) * R, np.sin(t) * np.cos(a) * R], -1) + p; give(f, Pm, np.stack(np.broadcast_arrays((a * .034)[None], t * .034), -1), 'fleece', white, bone='Head', flip=True)
    nk = f.head[f.b('Neck')]; y0 = chin(f); ring(f, [(y0 - .118, nk[1] + .005, .014), (y0 - .086, nk[1] + .040, .010)], 'knit', (.50, .47, .41), seed=4, w=.040, t=.021, loose=.013, tail=[(.050, .095, y0 - .12, .34, .060)])
    near = done('ilinca', f, ['body', 'head', 'knit', 'fleece'], dict(body=1900, head=1000, knit=900, fleece=120), keys)
    if pics:
        build.pictures('ilinca_head', *face(n, None, .55, True), size=1024, nsize=1024, q=(56, 52))
        def coat(c, rough, hand): L = lum(c); m = (L < .34) & (c[..., 0] > c[..., 2] * 1.12) & (hand < .3) & ~((PY > 1780) & (np.abs(PX - 1024) > 560)); m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8)) > 0; c = dye(c, m, (.185, .017, .020), .62); return (c * (1 - np.clip(hand, 0, 1)[..., None] * np.array([.02, .10, .11], np.float32))).astype(np.float32), np.where(hand > .5, .56, rough).astype(np.float32)
        build.pictures('ilinca_body', *clothes(n, coat), size=1024, nsize=1024, q=(50, 46))
    return near
# ---- what the other four wear
def paintit(f, **tints):
    """Colors for whole pieces"""
    for m, c in tints.items(): f.tint[f.mat_i(m)] *= np.asarray(c, float)
def kerchief(f, tint, hem):
    """A headscarf, folded to a triangle and tied under the chin: a shell close to the head, a knot with two ends, and the point down the back"""
    hd, e, nk = f.head[f.b('Head')], f.head[f.b('REye')], f.head[f.b('Neck')]; c = A(0, e[1] + .004, hd[2] + .012); T = tree(f, f.mat == 'head'); m, n = 40, 64; el = np.linspace(D(-66), D(90), m + 1)[:, None]; a = np.linspace(0, TAU, n + 1)[None]; V = np.stack(np.broadcast_arrays(np.sin(a) * np.cos(el), np.sin(el) + 0 * a, np.cos(a) * np.cos(el)), -1); r, _ = shoot(T, np.broadcast_to(c, V.shape), V, .3); r = np.clip(calm(r, 2.2, True), .06, .16); z = V[..., 2]; y = V[..., 1]; back = np.clip(-np.cos(a), 0, 1); r = r + .0065 + .010 * back * smooth(.5, -.4, y) + .0032 * np.sin(a * 9 + el * 7) * smooth(.75, .2, y) * smooth(-.1, .5, 1 - np.abs(z)) + .003 * bell(np.abs(a - np.pi) - 2.2, .16) * smooth(.5, -.3, y); r[:, -1] = r[:, 0]; P = c + V * r[..., None]
    lim = .66 + .10 * smooth(.0, .30, y) - .10 * smooth(-.15, -.6, y); front = (z > lim) & (y > -.64) & (y < .285); keep = ~front; k = blur(front.astype(np.float32), 1.1)[..., None]; t = np.asarray(tint) * (1 - k * .9) + np.asarray(hem) * k * .9; give(f, P, np.stack(np.broadcast_arrays(a * .10, el * .11), -1), 'wool', t, keep, bone='Head', flip=True)
    for Q, closed in rims(P, keep):
        if len(Q) > 20 and Q[:, 2].mean() > hd[2] + .02: roll(f, Q, .0038, 'wool', np.asarray(hem) * .9, lambda q: q - c, closed, .15, seed=3, step=.012, seg=6, bone='Head')
    at = P[int(np.argmin(np.abs(y[:, 0] + .70))), 0] + [.004, 0, .004]; roll(f, [at - X * .017, at + Z * .009, at + X * .017], .013, 'wool', tint, lambda q: np.tile(Z, (len(q), 1)), False, .16, seed=2, step=.006, seg=9, bone='Head')
    for s, l, w in ((-1, .105, .030), (1, .130, .034)):
        v = np.linspace(0, 1, 12)[:, None]; u = np.linspace(-1, 1, 7)[None]; wd = w * (.30 + .70 * v ** .7); p = at + np.stack(np.broadcast_arrays(s * (.012 + .040 * v) + u * wd * .8, -.004 - l * v - .018 * np.abs(u) * v, .008 + .020 * np.sin(v * 2.4) + .006 * np.sin(u * 4 + s) * v), -1); q = np.concatenate([p, (p - Z * .0035)[:, ::-1]], 1); q = np.concatenate([q, q[:, :1]], 1); give(f, q, np.stack(np.broadcast_arrays(np.linspace(0, .15, q.shape[1])[None], v * l), -1), 'wool', np.asarray(tint) * (1 - v[..., None] ** 6) + np.asarray(hem) * v[..., None] ** 6 if False else tint, flip=True, stiff=dict(Head=.5, Neck=.5))
def shawl(f, tint, edge, seed=1):
    """A big woolen shawl over the shoulders, crossed on the chest, with a fringe"""
    H = lambda n: f.head[f.b(n)]; s2, nk = H('Spine2'), H('Neck'); nu, nv = 108, 46; low = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('Forearm', 'Hand')]].sum(1)[f.t].mean(1); T = tree(f, (f.mat == 'body') & (low < .5)); th = np.linspace(0, TAU, nu + 1)[None]; v = np.linspace(0, 1, nv + 1)[:, None]; cs = np.cos(th)
    y0 = s2[1] + np.interp(cs, [-1, -.5, .1, .75, 1], [-.34, -.15, -.055, -.050, -.080]) + .008 * np.sin(th * 5 + seed); yt = s2[1] - .02; k = np.clip((v - .55) / .45, 0, 1); y = y0 + (yt - y0) * np.clip(v / .55, 0, 1); el = D(72) * k ** .85; O = np.stack(np.broadcast_arrays(0 * th, y, s2[2] + .02 + 0 * y), -1); V = np.stack(np.broadcast_arrays(np.sin(th) * np.cos(el), np.sin(el) + 0 * th, np.cos(th) * np.cos(el)), -1); r, _ = shoot(T, O, V, .5, .16); r = __import__('scipy.ndimage', fromlist=['x']).maximum_filter(calm(r, 1., True), 5, mode=('nearest', 'wrap')); r = calm(r, 2.6, True); q = np.random.default_rng(seed); r = r + .014 + .012 * smooth(.5, 0, v) + .0055 * np.sin(th * 11 + 2.5 * np.sin(v * 6 + th * 2)) * smooth(.9, .3, v) + .004 * np.sin(v * 26 + 3 * np.sin(th * 2 + seed))
    lay = (np.sin(th) * 1.0 - (v - .45) * 1.2); r = r + .013 * smooth(-.03, .03, lay) * (np.cos(th) > .2) * smooth(.98, .8, v); P = O + V * r[..., None]; s_ = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); band_ = (bell(s_ - .045, .010) + bell(s_ - .075, .006))[..., None]; t = np.asarray(tint) * (1 - band_ * .85) + np.asarray(edge) * band_ * .85; stiff = dict(Spine2=.9, Spine1=.1); give(f, P, np.stack([np.broadcast_to(th * .2, s_.shape), s_], -1), 'wool', t, flip=False, stiff=stiff)
    E, _ = even(P[0, :-1], .013, True)
    for p in E[:-1]: o = unit((p - s2) * [1, 0, 1]); l = q.uniform(.045, .065); roll(f, [p + Y * .004, p - Y * l * .5 + o * .004 + q.normal(0, .003, 3), p - Y * l + q.normal(0, .006, 3)], .0032, 'wool', np.asarray(tint) * q.uniform(.75, 1.05), lambda Q, o=o: np.tile(o, (len(Q), 1)), False, .1, step=.022, seg=4, stiff=stiff)
def skirt(f, tint, edge, half=.215, hem=.085, seed=3):
    """The skirt of somebody who sits: flat over the thighs, down over the knees and at both sides, in heavy folds"""
    hip = f.head[f.b('L Thigh')]; kn = f.head[f.b('L Calf')]; T = tree(f, (f.mat == 'body') & ~arms(f)[f.t].any(1)); m = 26; top = 30; sd = 16; z = np.linspace(hip[2] - .13, kn[2] + .055, m + 1)[:, None]; x = np.linspace(-half, half, top + 1)[None]; O = np.stack(np.broadcast_arrays(x, 0 * x + hip[1] + .40, z), -1); r, _ = shoot(T, O, np.broadcast_to(-Y, O.shape), .6); r[r < .16] = np.nan; skin_ = hip[1] + .40 - r; yy = hip[1] + .40 - calm(r, 2.2, False, False) + .018; yy = np.minimum(np.maximum(yy, np.nan_to_num(skin_, nan=-9) + .012), hip[1] + .17); yy = np.maximum(yy, hip[1] - .02 - .10 * smooth(half * .82, half, np.abs(x))); drop = lambda q: hem + (yy[-1].mean() - hem) * (1 - q); q = np.linspace(0, 1, 25)[1:]
    rows = []; side = lambda y0, zz, s, lim: [(s * (half + .015 + .050 * t ** .8), y0 - (y0 - hem) * min(t, 1), zz) for t in np.linspace(0, 1, sd + 1)[1:]]
    for j in range(m + 1): L = side(yy[j, 0], z[j, 0], -1, 0)[::-1]; Rr = side(yy[j, -1], z[j, 0], 1, 0); rows.append(L + [(x[0, i], yy[j, i], z[j, 0]) for i in range(top + 1)] + Rr)
    last = np.array(rows[-1])
    for t in q: p = last.copy(); p[:, 1] = np.minimum(last[:, 1], last[:, 1].max() - (last[:, 1].max() - hem) * t); p[:, 0] = last[:, 0] * (1 + .10 * t); p[:, 2] = last[:, 2] + .012 + .055 * np.sin(t * 2.0); rows.append([tuple(a) for a in p])
    first = np.array(rows[0]); seat = first[:, 1].max()
    for t in q: p = first.copy(); p[:, 1] = np.minimum(first[:, 1], seat - (seat - hem) * t); p[:, 2] = first[:, 2] - .006 - .015 * t; rows.insert(0, [tuple(a) for a in p])
    P = np.array(rows); a = np.linspace(0, 1, P.shape[1])[None]; low = smooth(.05, .40, P[..., 1].max() - P[..., 1]); P = soft1(P, 1.9, (0, 'nearest')); P = soft1(P, 1.9, (1, 'nearest')); c = A(0, 0, hip[2] + .18); d = unit((P - c) * [1, 0, 1]); w = np.arctan2(d[..., 0], d[..., 2]); P = P + d * (low * (.013 * np.sin(w * 13 + 2 * np.sin(w * 4 + seed)) + .006 * np.sin(w * 29)))[..., None]; s_ = np.concatenate([np.zeros((1, P.shape[1])), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); u_ = np.concatenate([np.zeros((len(P), 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=2), 1)], 1); g = bell(P[..., 1] - hem - .055, .012)[..., None]; give(f, P, np.stack([u_, s_], -1), 'wool', np.asarray(tint) * (1 - g * .8) + np.asarray(edge) * g * .8, flip=True, bone='Pelvis')
def felt(f, tint):
    """Thick felt boots instead of what the avatar wears; the legs above them are under the skirt"""
    y = f.v[f.t][..., 1].max(1); leg = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('Calf', 'Foot', 'Toe0')]].sum(1)[f.t].mean(1); F = {s: (f.head[f.b(s + ' Foot')].copy(), f.head[f.b(s + ' Toe0')].copy()) for s in 'LR'}; f.keep(~((leg > .5) & (y < f.head[f.b('L Calf')][1] - .10)))
    for s in 'LR':
        a, b = F[s]; d = unit((b - a) * [1, 0, 1]); x = np.cross(Y, d); c = (a + b) / 2 * [1, 0, 1] + d * .012; t = np.linspace(0, TAU, 33)[None]; h = np.linspace(0, 1, 13)[:, None]; k = np.interp(h, [0, .06, .35, .62, .8, 1], [.94, 1, .97, .80, .60, .56]); up = np.interp(h, [0, .06, .35, .62, .8, 1], [0, .008, .055, .085, .125, .19]); fw = np.cos(t); L = np.where(fw > 0, .118 * np.abs(fw) ** .85, -.118 * np.abs(fw) ** .75) * k; L = np.where(up > .085, L * .82 - .048 * smooth(.085, .13, up), L * (1 - .10 * smooth(.05, .085, up)) - .018 * smooth(.04, .085, up)); W_ = np.sign(np.sin(t)) * np.abs(np.sin(t)) ** .8 * .046 * (1 + .12 * smooth(-.2, .8, fw)) * (k * .5 + .5); P = c + d * L[..., None] + x * W_[..., None] + Y * (up + 0 * t)[..., None]; give(f, P, np.stack(np.broadcast_arrays(t * .06, h * .2), -1), 'wool', np.asarray(tint) * (1 - .45 * smooth(.03, .0, up))[..., None] * np.ones((13, 33, 1)), flip=False, bone=s + ' Calf')
def bib(f, tint, top, hem, on, mat='leather', half=56, line=.02, edge=None):
    """An apron over a coat, with a band round the neck and one round the waist"""
    O, V, r, th, v, y = apron(f, tint, top=top, hem=hem, half=half, on=on, thick=.012, outer=.28 if 'wool' in on else .07); j = len(r) // 4; r[j:] = calm(np.maximum.accumulate(r[j:] + 0, 0), 1.2, False); P = O + V * (r + .005 * np.sin(th * 6 + 2 * np.sin(v * 5)) * smooth(.3, 1, v) + .003 * np.sin(v * 24 + th * 3) * bell(v - .3, .14))[..., None]; P = soft1(P, 1.0, (0, 'nearest')); s_ = np.concatenate([np.zeros((1, P.shape[1])), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); t = np.broadcast_to(np.asarray(tint, float), P.shape).copy()
    if edge is not None: g = (bell(P[..., 1] - hem - .060, .010) + bell(P[..., 1] - hem - .090, .005))[..., None]; t = t * (1 - g * .9) + np.asarray(edge) * g * .9
    give(f, P, np.stack([np.broadcast_to(th * .2, s_.shape), s_], -1), mat, t, flip=True, only=['body', 'wool'] if 'wool' in on else ['body']); nk = f.head[f.b('Neck')]; T = tree(f, np.isin(f.mat, on)); out = lambda Q: unit(Q - (f.head[f.b('Spine2')] + [0, -.05, 0])); c0 = f.head[f.b('Spine2')] + [0, -.04, 0]
    for s in (-1, 1): w3 = np.stack([np.interp(np.linspace(0, 1, 16), [0, .5, 1], q) for q in np.array([P[1, 1 if s < 0 else -2], [s * .078, nk[1] - .005, nk[2] + .050], [s * .045, nk[1] + .035, nk[2] - .055]]).T], 1); d = unit(w3 - c0); rr, _ = shoot(T, np.broadcast_to(c0, d.shape)[None], d[None], .5, .10); rr = calm(np.repeat(rr, 3, 0), 1.5, False)[0] + .004; Q = c0 + d * rr[:, None]; roll(f, Q, .011, mat, tint, out, False, .05, step=.02, seg=6, flat=.25)
    j = int(np.argmin(np.abs(P[:, P.shape[1] // 2, 1] - f.head[f.b('Spine')][1] - .02))); yb = P[j, :, 1].mean(); a = np.linspace(-np.pi, np.pi, 61); c = np.tile([0, yb, f.head[f.b('Spine')][2]], (61, 1)); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); rr, _ = shoot(tree(f, np.isin(f.mat, [*on, mat])), c[None], d[None], .5, .12); rr = calm(np.repeat(rr, 3, 0), 1.5, True)[0] + .004; roll(f, (c + d * rr[:, None])[:-1], .013, mat, np.asarray(tint) * .85, lambda Q: (Q - c[0]), True, .04, step=.02, seg=6, flat=.25)
def leaner(f, hem):
    """What is under the coat goes away; the hands stay"""
    c = f.v[f.t][..., 1].min(1); w = lambda *n: f.w[:, [i for i, k in enumerate(f.bones) if any(q in k for q in n)]].sum(1)[f.t].mean(1); nk = f.head[f.b('Neck')][1]; f.keep(~((f.mat == 'body') & (w('Hand', 'Finger') < .30) & (((c > hem + .10) & (c < nk - .02)) | (w('UpperArm', 'Forearm', 'Clavicle') > .5))))
# ---- Baba Reghina, 74, knits
def reghina(pics=True):
    n = 'Business_Female_03'; b = build.load(n, 'body')
    def shape(c, h):
        for x, y, r, d, o in [(810, 770, .015, (0, -.0012, 0), .0018), (846, 800, .015, (0, 0, 0), -.0012), (860, 900, .014, (0, -.0032, 0), .0016), (890, 640, .008, (0, -.0008, .0010), 0), (836, 506, .010, (0, -.0016, 0), 0), (968, 520, .010, (0, -.0016, 0), 0), (980, 832, .008, (0, 0, -.0012), 0)]: c.push(x, y, r, np.array(d, float), o)
        c.push(1024, 692, .011, (0, -.0020, .0016), 0, False); c.push(1024, 940, .012, (0, .0010, .0020), 0, False)
    h = head(n, True, .55, .12, shape); f = b.join(h); keys = list(h.k); crew.locked(f); knit_ = lambda s: aim((-s * .74, .10, .66), (s * .30, .88, -.30))
    sit(f, (3, 8, 14, 20, 24, 14), (84, 5, 4, 0), {'R': ((-.098, 1.215, .300), (-.80, .85, -.10), knit_(-1)), 'L': ((.098, 1.215, .300), (.80, .85, -.10), knit_(1))}, curl=(.62, .72, .45)); settle(f, seat=.437, hip=-.075); f.refine(); felt(f, (.105, .092, .080)); skirt(f, (.125, .078, .070), (.36, .045, .050), hem=.055); f.keep(~((f.mat == 'body') & (f.w[:, [i for i, k in enumerate(f.bones) if 'Thigh' in k or 'Calf' in k]].sum(1)[f.t].mean(1) > .35))); shawl(f, (.30, .270, .225), (.085, .070, .060)); kerchief(f, (.36, .042, .050), (.66, .54, .34))
    near = done('reghina', f, ['body', 'head', 'wool'], dict(body=1500, head=900, wool=1500), keys)
    if pics:
        def paint(c, h, rough):
            crew.old(h, 1., True); dent = np.clip(-(h - blur(h, 14)) / .8, 0, 1.3); L = lum(c); mid = np.median(L[(np.abs(PX - 1024) < 90) & (np.abs(PY - 660) < 60)]); hair = np.clip(blur(smooth(.62 * mid, .36 * mid, blur(L, 3)) * ((np.hypot((PX - 1024) / 250, (PY - 660) / 300) > 1) | (PY < 474)) * (PY < 1180), 3), 0, 1)[..., None]; k = np.clip(L / np.maximum(blur(L, 10), .012), .4, 1.8)[..., None]; flat = blur(c, 26); c = c * .55 + flat * .45 + (c - blur(c, 5)) * .5; c = c * (1 - .26 * dent)[..., None] * (1 - np.array([0, .05, .08], np.float32) * dent[..., None]); c = c * np.array([.95, .90, .86], np.float32); lips = np.clip(spot(1024, 829, 100, 30, 2), 0, 1)[..., None]; c = c * (1 - lips) + (c * .55 + np.array([.66, .43, .38], np.float32) * .42) * lips; r = np.random.default_rng(8)
            for i in range(46): x = 1024 + r.choice([-1, 1]) * abs(r.normal(190, 80)); y = r.normal(640, 120); z = r.uniform(2, 6); c = c * (1 - r.uniform(.06, .20) * spot(x, y, z, z, 2))[..., None]
            return (c * (1 - hair) + np.array([.52, .50, .48], np.float32) * k * hair).astype(np.float32)
        build.pictures('reghina_head', *face(n, paint, .6, True), size=1024, nsize=1024, q=(54, 50))
        def coat(c, rough, hand): m = (hand < .25) & (lum(c) > .02); knit = (.80 + .20 * np.sin(PX * .55) * np.sin(PY * .5 + .8 * np.sin(PX * .27)))[..., None]; c = dye(c, m, (.040, .050, .070), .7); c = np.where(m[..., None], c * knit, c); return (c * (1 - np.clip(hand, 0, 1)[..., None] * np.array([.05, .13, .17], np.float32))).astype(np.float32), np.where(hand > .5, .60, .92).astype(np.float32)
        build.pictures('reghina_body', *clothes(n, coat), size=768, nsize=768, q=(48, 42))
    return near
# ---- Smaranda, 45, bakes gingerbread
def smaranda(pics=True):
    import crowd; n = 'Female_Adult_14'; b = build.load(n, 'body'); h = head(n, True, .55, .02); f = b.join(h); keys = list(h.k); f.woman, f.child = True, False; tie = lambda s: aim((-s * .60, -.34, .72), (s * .42, .84, .22))
    stand(f, (3, 3, 5, 9, 17, 13), {'R': ((-.085, 1.090, .335), (-.80, .80, -.20), tie(-1)), 'L': ((.085, 1.090, .335), (.80, .80, -.20), tie(1))}, (.50, .60, .35)); f.refine(); f.tint = np.ones((len(f.v), 3)); crowd.coat(f, 'wool', .66, thick=.013, waist=.014, flare=.06, collar=False, seed=4); e = f.head[f.b('REye')][1]; at = band(f, e + .050, e + .006)
    turned(f, at, [(-.002, .000, 1), (.007, -.008, 1), (.014, -.004, 1), (.0155, .020, 1), (.0150, .044, 1), (.010, .054, 1), (-.001, .050, 1)], 'knit', (.30, .035, .040), 72, .0012, seed=9, ribs=30); nk = f.head[f.b('Neck')]; y0 = chin(f); ring(f, [(y0 - .112, nk[1] + .004, .010), (y0 - .078, nk[1] + .036, .008)], 'knit', (.46, .42, .34), seed=8, w=.034, t=.015, mats=('body', 'head', 'wool'), outer=.075, loose=.006); paintit(f, wool=(.040, .085, .060), knob=(.30, .20, .10)); f.mat[f.mat == 'knob'] = 'wool'; bib(f, (.60, .55, .45), 1.24, .60, ('body', 'wool'), 'linen', 58, edge=(.30, .02, .025)); leaner(f, .66)
    near = done('smaranda', f, ['body', 'head', 'wool', 'knit', 'linen'], dict(body=700, head=950, wool=900, knit=500, linen=250), keys)
    if pics:
        build.pictures('smaranda_head', *face(n, None, .75, True), size=1024, nsize=1024, q=(54, 50))
        def coat(c, rough, hand): f_ = np.clip(blur((fractal(5, 60, 4) > .9).astype(np.float32), 3), 0, 1)[..., None] * np.clip(hand, 0, 1)[..., None]; return (c * (1 - np.clip(hand, 0, 1)[..., None] * np.array([.02, .09, .11], np.float32)) * (1 - f_ * .5) + f_ * .5 * .86).astype(np.float32), np.where(hand > .5, .60, rough).astype(np.float32)
        build.pictures('smaranda_body', *clothes(n, coat), size=768, nsize=768, q=(48, 42))
    return near
# ---- Bade Ion, 57, makes cheese
def ion(pics=True):
    import crowd; n = 'Male_Adult_05'; b = build.load(n, 'body'); h = head(n, False, .30, .06); core = b.w[:, [b.b(q) for q in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); b.v[:, 2] += .018 * core * bell(b.v[:, 1] - 1.06, .16) * smooth(-.04, .10, b.v[:, 2]); f = b.join(h); keys = list(h.k); f.woman, f.child = False, False; flat_ = lambda s: aim((-s * .30, -.20, .93), (s * .10, .96, .20))
    stand(f, (3, 4, 8, 12, 14, 6), {'R': ((-.150, 1.085, .345), (-.80, .80, -.20), flat_(-1)), 'L': ((.165, 1.075, .330), (.80, .80, -.20), flat_(1))}, (.35, .45, .28)); f.refine(); f.tint = np.ones((len(f.v), 3)); crowd.coat(f, 'wool', .72, thick=.020, flare=.05, collar=False, bag=.006, seed=7); paintit(f, wool=(.062, .046, .036), knob=(.12, .08, .05)); f.mat[f.mat == 'knob'] = 'wool'; nk = f.head[f.b('Neck')]; y0 = chin(f); ring(f, [(y0 - .100, nk[1] + .018, .006)], 'fleece', (.105, .072, .048), seed=4, w=.046, t=.021, mats=('body', 'head', 'wool'), outer=.075, loose=.004, folds=2)
    e = f.head[f.b('REye')][1]; at = band(f, e + .058, e + .030); hide(f, at, .024); turned(f, at, [(-.004, .006, 1), (.003, -.002, 1), (.030, -.003, 1), (.046, .002, 1), (.047, .006, 1), (.030, .003, 1), (.006, .005, 1), (.004, .014, 1), (.002, .060, 1), (-.004, .082, .98), (-.010, .092, .92), (-.010, .094, .70), (0, .088, .40), (0, .086, .0)], 'wool', (.014, .013, .014), 72, .0009, seed=6, lean=(0, -.004)); c, rx, rz, M = at; turned(f, at, [(.0052, .008, 1), (.0066, .010, 1), (.0060, .026, 1), (.0040, .028, 1)], 'leather', (.030, .020, .016), 48, .0, seed=1); leaner(f, .72)
    near = done('ion', f, ['body', 'head', 'wool', 'fleece', 'leather'], dict(body=900, head=1000, wool=1000, fleece=500, leather=60), keys)
    if pics:
        def paint(c, h, rough): crew.old(h, .6); dent = np.clip(-(h - blur(h, 14)) / .8, 0, 1.3); return (c * (1 - .20 * dent)[..., None] * np.array([.90, .85, .82], np.float32)).astype(np.float32)
        build.pictures('ion_head', *face(n, paint, .7), size=1024, nsize=1024, q=(56, 52)); build.pictures('ion_body', *clothes(n, lambda c, rough, hand: (np.where((hand < .3)[..., None], c * .5, c * np.array([.86, .76, .72], np.float32)).astype(np.float32), np.where(hand > .5, .62, rough).astype(np.float32))), size=768, nsize=768, q=(48, 42))
    return near
# ---- Matei, 24, carves toys
def matei(pics=True):
    n = 'Male_Adult_07'; b = build.load(n, 'body'); h = head(n, False, .35, .0); f = b.join(h); keys = list(h.k); hold = aim((-.60, .28, .74), (.42, -.40, .80)); cut = aim((.62, .05, .78), (-.35, .92, .0))
    stand(f, (2, 3, 6, 10, 18, 14), {'R': ((-.095, 1.130, .315), (-.80, .85, -.20), cut), 'L': ((.105, 1.120, .325), (.80, .80, -.20), hold)}, (.55, .65, .40)); f.refine(); f.tint = np.ones((len(f.v), 3)); e = f.head[f.b('REye')][1]; at = band(f, e + .052, e + .012); hide(f, at, .030)
    turned(f, at, [(-.003, .010, 1), (.004, -.006, 1), (.012, -.004, 1), (.014, .010, 1), (.013, .040, 1), (.008, .050, 1), (.005, .050, 1), (.007, .066, 1), (.009, .090, .95), (.008, .112, .82), (.005, .128, .60), (0, .136, .32), (0, .137, .0)], 'knit', (.055, .080, .110), 72, .0010, seed=12, ribs=34, lean=(.004, -.016)); nk = f.head[f.b('Neck')]; y0 = chin(f); bib(f, (.170, .088, .042), 1.30, .56, ('body',), 'leather', 60); ring(f, [(y0 - .104, nk[1] + .010, .008), (y0 - .076, nk[1] + .042, .012)], 'knit', (.26, .080, .035), seed=13, w=.034, t=.018)
    near = done('matei', f, ['body', 'head', 'knit', 'leather'], dict(body=1900, head=1000, knit=500, leather=350), keys)
    if pics:
        build.pictures('matei_head', *face(n, None, .65), size=1024, nsize=1024, q=(54, 50))
        def coat(c, rough, hand): R, _ = regions(build.load(n, 'body')); L = lum(c); m = (hand < .3) & (R != 1) & (R != 2) & (L > .02); return (dye(c, m, (.075, .070, .058), .75) * (1 - np.clip(hand, 0, 1)[..., None] * np.array([.02, .09, .11], np.float32))).astype(np.float32), np.where(hand > .5, .58, rough).astype(np.float32)
        build.pictures('matei_body', *clothes(n, coat), size=1024, nsize=768, q=(48, 42))
    return near
MAKE = dict(costel=costel, toma=toma, ilinca=ilinca, reghina=reghina, smaranda=smaranda, ion=ion, matei=matei)
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if x != '-g']
    for n in a or MAKE: MAKE[n](pics='-g' not in sys.argv)
