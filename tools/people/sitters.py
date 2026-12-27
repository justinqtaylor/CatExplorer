"""The two on the sea wall: one body with two sets of clothes. Swim top and jean shorts for A, a beach dress for B. Everything painted by measurements on the body, in metres."""
from skin import *
from figure import *
import build
def base(who):
    """Top, arms, hands and shorts of one dressed figure, bare legs and feet of another. All in the same picture layout."""
    a = build.load('Female_Party_01', 'body'); y = a.v[a.t][..., 1].mean(1); bone = lambda f, *n: f.w[:, [f.b(k) for k in n]].sum(1)[f.t].mean(1); legs = bone(a, 'L Thigh', 'R Thigh', 'L Calf', 'R Calf', 'L Foot', 'R Foot', 'L Toe0', 'R Toe0'); isl = a.islands(); short = np.zeros(len(a.t), bool); band = np.zeros(len(a.t), bool)
    for i in np.unique(isl):
        m = isl == i; u = a.uv[m].reshape(-1, 2) * [N, -N] + [0, N]
        if u[:, 1].min() > 1140 and u[:, 1].max() < 1360 and np.ptp(u[:, 0]) > 400: short |= m
        if u[:, 1].min() > 1560 and m.sum() < 60 and u[:, 0].min() > 700: band |= m
    # the step where the old top ended on the back: both rims of the narrow band inside its hem meet in the middle
    _, w = np.unique(np.round(a.v, 5), axis=0, return_inverse=True); w = w.reshape(-1); P = np.zeros((w.max() + 1, 3)); P[w] = a.v; low = set(w[a.t[isl == isl[np.argmax((a.v[a.t][..., 1].mean(1) < 1.1) & (a.v[a.t][..., 2].mean(1) < -.08) & (a.mat == 'body') & (np.abs(a.v[a.t][..., 0]).mean(1) < .1))]].ravel()]); q = np.unique(w[a.t[band]]); lo = np.array([i for i in q if i in low]); up = np.array([i for i in q if i not in low]); d, j = cKDTree(P[lo]).query(P[up]); print('band', len(lo), len(up), d.max().round(4)); M = P.copy()
    for i, k in zip(up, j): M[i] = P[lo[k]] * .7 + P[i] * .3
    for k, i in enumerate(lo): m = up[j == k]; M[i] = P[i] * .7 + P[m].mean(0) * .3 if len(m) else P[i]
    for i, k in zip(up, j): M[i] = M[lo[k]]
    a.v = M[w]; a.mat[short] = 'short'; a.keep(((legs < .5) | short) & ~band); b = build.load('Sports_Female_01', 'body'); y = b.v[b.t][..., 1].mean(1); g = bone(b, 'L Thigh', 'R Thigh', 'L Calf', 'R Calf', 'L Foot', 'R Foot', 'L Toe0', 'R Toe0'); b.mat[:] = 'leg'; b.keep((g > .5) & (y < .855))
    # the legs stay well inside the shorts
    a.relax(smooth(.05, .02, np.abs(a.v[:, 1] - 1.285)) * (a.v[:, 2] < .02) * (np.abs(a.v[:, 0]) < .16) * .6, 4, .5); a.relax(smooth(1.235, 1.265, a.v[:, 1]) * smooth(1.352, 1.325, a.v[:, 1]) * (a.v[:, 2] > .02) * smooth(.135, .10, np.abs(a.v[:, 0])), 30, .7); i = np.unique(a.t[a.mat == 'short']); a.v[i] += a.normals()[1][i] * .007
    for s in 'LR': h = b.head[b.b(s + ' Thigh')]; m = np.sign(b.v[:, 0]) == np.sign(h[0]); k = 1 - .16 * smooth(.765, .80, b.v[:, 1]) * m; b.v[:, 0] = h[0] + (b.v[:, 0] - h[0]) * k; b.v[:, 2] = -.012 + (b.v[:, 2] + .012) * k
    return a.join(b)
def collar(f):
    """A head whose neck ends higher than the clothes of this body: the neck of the body's own head closes the gap, a hair below the skin."""
    p = build.load('Female_Party_01', 'head'); y = p.v[p.t][..., 1]; p.keep((y.max(1) < 1.515) & (np.abs(p.v[p.t][..., 0]).max(1) < .13)); I = p.islands(); p.keep(I == np.bincount(I).argmax()); bv = f.v[np.unique(f.t[f.mat == 'body'])] if (f.mat == 'body').any() else p.v[p.v[:, 1] < 1.37]; rim = cKDTree(bv).query(p.v)[0]; p.v -= p.normals()[1] * (.0018 * smooth(.001, .022, rim))[:, None]; p.k = {}; return f.join(p)
TONE = dict(A=(.665, .438, .338), B=(.430, .212, .100))
def flowers(area, size, seed, px):
    """White hibiscus on blue, thick as on a beach dress. size in m, px: pixels per m. Drawn at twice the size."""
    r = np.random.default_rng(seed); K = 2; o = np.zeros((N * K, N * K), np.uint8); v = np.zeros_like(o); ys, xs = np.where(area); P = []; g = size * px
    for _ in range(9000):
        i = r.integers(len(ys)); x, y, s = xs[i], ys[i], g * r.uniform(.72, 1.12)
        if all((x - a) ** 2 + (y - b) ** 2 > (.5 * (s + c)) ** 2 * .88 for a, b, c in P): P.append((x, y, s))
    for x, y, s in P:
        a0 = r.uniform(0, 6.28); q = lambda rad, a: (int((x + rad * np.cos(a)) * K * 16), int((y + rad * np.sin(a)) * K * 16))
        for j in range(5):
            a = a0 + j * 2 * np.pi / 5; w = 2 * np.pi / 5 * .47; L = s * .5 * r.uniform(.92, 1.05); pts = [q(s * .06, a - w), q(L * .62, a - w * 1.02), q(L * .90, a - w * .80), q(L * 1.0, a - w * .35), q(L * .95, a), q(L * 1.0, a + w * .35), q(L * .90, a + w * .80), q(L * .62, a + w * 1.02), q(s * .06, a + w)]; cv2.fillPoly(o, [np.array(pts, np.int32)], 255, cv2.LINE_AA, 4)
            for b in (-.45, 0, .45): cv2.line(v, q(s * .10, a + b * w * .5), q(L * .72, a + b * w), 255, max(1, int(s * K / 34)), cv2.LINE_AA, 4)
        cv2.circle(v, q(0, 0), int(s * .055 * K * 16), 255, -1, cv2.LINE_AA, 4); a = a0 + .5; cv2.line(v, q(0, 0), q(s * .24, a), 255, max(1, int(s * K / 18)), cv2.LINE_AA, 4)
    # small leaves and buds between
    for _ in range(len(P) * 5):
        i = r.integers(len(ys)); x, y, s = xs[i], ys[i], g * r.uniform(.10, .17)
        if all((x - a) ** 2 + (y - b) ** 2 > (.5 * c + s) ** 2 for a, b, c in P): cv2.ellipse(o, (int(x * K * 16), int(y * K * 16)), (int(s * K * 16), int(s * .45 * K * 16)), r.uniform(0, 180), 0, 360, 235, -1, cv2.LINE_AA, 4)
    f = lambda a: cv2.resize(a, (N, N), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    return f(o), f(v)
SKIRT = ((44, 1150, 604, 1545), (1444, 1150, 2004, 1545)) # where the skirt lies in the picture of B
def body(who):
    f = base(who); pos, ok = bake(f, f.mat != 'short', f.v); nor, _ = bake(f, f.mat != 'short', f.normals()[1]); leg = bake(f, f.mat == 'leg', f.v)[1]; ps, short = bake(f, f.mat == 'short', f.v); p, q = load('Female_Party_01', 'body_color'), load('Sports_Female_01', 'body_color'); n, nq = load('Female_Party_01', 'body_normal') * 2 - 1, load('Sports_Female_01', 'body_normal') * 2 - 1; c = np.where(leg[..., None], q, p); n = np.where(leg[..., None], nq, n); PX, PY, PZ = np.moveaxis(pos, -1, 0); r = np.random.default_rng(5)
    # skin: the photograph keeps its small marks, the tone is ours
    isskin = (c[..., 0] > c[..., 2] * 1.18) & (lum(c) > .2) & ok; isskin = cv2.erode(isskin.astype(np.uint8), np.ones((9, 9))) > 0; w = isskin.astype(np.float32); m = blur(c * w[..., None], 34) / np.maximum(blur(w, 34), .03)[..., None]; det = np.where(isskin[..., None], np.clip(c / np.maximum(m, .05), .7, 1.3), 1); tone = np.array(TONE[who]); low = (1 + .06 * fractal(3, 260) + .035 * fractal(4, 70))[..., None]; s = lin(srgb(tone)[None, None] * det ** (1.2 if who == 'A' else 1.35) * low ** .5)
    sun = np.clip(smooth(.05, .85, nor[..., 1]) * smooth(1.18, 1.36, PY) + .35 * smooth(.3, .9, nor[..., 1]) * ok, 0, 1)
    if who == 'A': s = s * (1 - sun[..., None] * np.array([.02, .12, .13]))
    else: s = s * (1 - .16 * sun[..., None])
    s *= 1 + (.05 * fractal(8, 30, 3) * (1 if who == 'B' else .5))[..., None] * np.array([.5, 1, 1]); hand = (Y < 500) & (np.minimum(X, N - X) < 370); knuckle = np.zeros_like(PY)
    # freckles and sun spots, on shoulders, arms and shins
    for i in range(700 if who == 'B' else 420):
        x, y = r.uniform(80, 1970), r.uniform(540, 990); z = r.uniform(.8, 2.2 if who == 'A' else 3.); s_ = s[int(y) - 9:int(y) + 10, int(x) - 9:int(x) + 10]; yy, xx = np.mgrid[-9:10, -9:10]; g = np.exp(-((xx + int(x) - x) ** 2 + (yy + int(y) - y) ** 2) / z ** 2); s_ *= 1 - (g * r.uniform(.08, .30))[..., None] * np.array([.7, 1, 1.05])
    s = srgb(s); h = np.zeros((N, N), np.float32); h += (blur(lum(det), .6) - blur(lum(det), 4)) * .7 * isskin; rough = np.full((N, N), .52 if who == 'A' else .50, np.float32) + .02 * fractal(11, 20, 3); flat = blur((~isskin & ok).astype(np.float32), 5)
    # clothes
    ax = np.abs(PX); back = PZ < -.028; torso = (ax < .19) & ~leg & ok & ~hand & (Y < 1640) & (X > 700) & (X < 1348); wob = .0022 * np.sin(PX * 160) + .0012 * fractal(12, 90)
    if who == 'A': edge = np.where(back, 1.252 + .020 * smooth(.05, .16, ax), np.minimum(1.386 - .05 * smooth(.085, .15, ax), 1.40)); 
    else: edge = np.where(back, 1.155 + 1.9 * np.maximum(0, ax - .030) ** 1.55 + .0, 1.378 - .055 * smooth(.075, .15, ax)); edge = np.where(back, np.minimum(edge, 1.275), edge)
    e = edge - PY + 0 * wob; k = torso * smooth(-.0012, .0012, e); L = lum(p); mm = blur(np.where(torso, L, 0), 60) / np.maximum(blur(torso.astype(np.float32), 60), .03); fold_ = np.clip(L / np.maximum(mm, .1), .6, 1.35); was = blur((torso & ~isskin & (p[..., 2] < p[..., 0] * 1.12)).astype(np.float32), 3); was = was * (1 - np.where(back, smooth(1.250, 1.265, PY), smooth(1.19, 1.24, PY))); fold_ = 1 + (fold_ - 1) * was
    if who == 'A':
        base_ = np.array([.006, .030, .235]); streak = fractal(14, 20, 4); st2 = cv2.resize(np.random.default_rng(3).standard_normal((512, 40)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC); y = PY + .0030 * fractal(15, 420) + .0012 * fractal(16, 120); W = np.zeros((N, N), np.float32); H = np.zeros((N, N), np.float32)
        for i, (yb, a, wd) in enumerate([(1.352, .5, .004), (1.312, .7, .0045), (1.262 - .016, .85, .004), (1.198, 1., .0055), (1.150, .55, .0035), (1.098, 1., .0060), (1.052, .7, .004), (1.004, .9, .0052), (.960, .6, .004)]): d = y - yb; g = np.clip(.75 + .35 * fractal(20 + i, 240, 3) + .18 * st2, 0, 1.2) * a; W = np.maximum(W, np.exp(-(d / wd) ** 2) * g); H = np.maximum(H, np.exp(-(np.abs(d) / (wd * 3.1)) ** 1.5) * (.75 + .25 * g))
        cl = base_ * (1 - H[..., None]) + np.array([.045, .20, .62]) * H[..., None]; cl = cl * (1 - np.clip(W, 0, 1)[..., None]) + np.array([.74, .84, .90]) * np.clip(W, 0, 1)[..., None]; cl *= (1 + .10 * fractal(30, 40, 3))[..., None]; cl = srgb(cl) * (fold_ ** 1.2)[..., None]; hem = np.exp(-((e - .004) / .0028) ** 2); cl *= (1 - .22 * hem)[..., None]
    else:
        fl, ve = flowers(torso, .030, 7, 1385); cl = srgb(np.array([.028, .085, .33]) * (1 + .10 * fractal(30, 40, 3))[..., None]); cl = cl * (1 - fl[..., None]) + np.array([.90, .92, .95]) * fl[..., None]; cl = cl * (1 - .55 * (ve * fl)[..., None]) + np.array([.25, .36, .66]) * .55 * (ve * fl)[..., None]; cl *= (fold_ ** 1.1)[..., None]; hem = np.exp(-((e - .005) / .003) ** 2); cl *= (1 - .18 * hem)[..., None]
    c = s * (1 - k[..., None]) + cl * k[..., None]; h += k * (smooth(0, .004, e) * .7 + .25 * np.exp(-((e - .009) / .0015) ** 2) * -1); rough = rough * (1 - k) + (.80 if who == 'B' else .62) * k
    groove = back & torso; h += (1 - k) * groove * (-3.2 * bell(PX, .013) * smooth(1.10, 1.17, PY) * smooth(1.42, 1.32, PY)); c = c * (1 - .10 * ((1 - k) * groove * bell(PX, .010) * smooth(1.42, 1.30, PY))[..., None])
    # feet and hands keep the photograph's nails
    if who == 'A':
        d = p * 1.; D = lum(d); D2 = np.clip(D / np.maximum(blur(np.where(short, D, 0), 70) / np.maximum(blur(short.astype(np.float32), 70), .03), .05), .35, 1.9); den = srgb(np.array([.0125, .026, .075]))[None, None] * (D2 ** .85)[..., None]; warm = np.clip(d[..., 0] - d[..., 2] * 1.02, 0, .25)[..., None] * 1.6; den = den + warm * np.array([1, .72, .42]) * .5; c = np.where(short[..., None], den, c); rough = np.where(short, .86, rough); n = np.where(short[..., None], load('Female_Party_01', 'body_normal') * 2 - 1, n); ok = ok | short; flat[short] = 0; h[short] = 0
    keep = np.where(k > .5, was, 1 - flat); keep = np.where(leg, 1, keep); keep = np.where(short & (who == 'A'), 1, keep); nx = n[..., 0] / np.maximum(n[..., 2], .2) * keep; ny = n[..., 1] / np.maximum(n[..., 2], .2) * keep
    if who == 'B':
        # the skirt: cloth of its own, soft folds running down from the hips
        for x0, y0, x1, y1 in SKIRT:
            A = np.zeros((N, N), bool); A[y0:y1, x0:x1] = True; fl, ve = flowers(A, .030, 11 + x0, 1080); u, v = (X - x0) / (x1 - x0), (Y - y0) / (y1 - y0); gz = fractal(41 + x0, 90, 3); fo = np.sin(u * 40 + 3 * np.sin(u * 9) + gz * .7) * (.35 + .65 * v); g = srgb(np.array([.028, .085, .33]) * (1 + .10 * fractal(30, 40, 3))[..., None]); g = g * (1 - fl[..., None]) + np.array([.90, .92, .95]) * fl[..., None]; g = g * (1 - .55 * (ve * fl)[..., None]) + np.array([.25, .36, .66]) * .55 * (ve * fl)[..., None]; g *= (1 + .10 * fo - .15 * np.exp(-((v - .975) / .006) ** 2))[..., None]; c = np.where(A[..., None], g, c); hs = np.where(A, 1.6 * fo + .5 * gz + .4 * smooth(.972, .978, v), 0).astype(np.float32); rough = np.where(A, .82, rough); ok = ok | A; nx = np.where(A, 0, nx); ny = np.where(A, 0, ny); sx, sy = slopes(blur(hs, 2), .93); nx -= np.where(A, sx, 0); ny -= np.where(A, sy, 0)
    sx, sy = slopes(blur(h, .8), .72); nx -= np.clip(sx, -.8, .8); ny -= np.clip(sy, -.8, .8); c[1980:2040, 1000:1100] = np.array([.05, .045, .04]); rough[1980:2040, 1000:1100] = .10; nx[1980:2040, 1000:1100] = ny[1980:2040, 1000:1100] = 0; ok[1980:2040, 1000:1100] = True; q = np.s_[1980:2040, 1130:1230]; c[q] = np.array([.055, .10, .24]); rough[q] = .85; nx[q] = ny[q] = 0; ok[q] = True; return c, nx, ny, rough, ok
from hair import Hair, picture
def strap(f, tree, pts, width, uv0, scale, lift=.0022, m=26, twist=0., thick=0.):
    """A band of cloth on the skin through some points. It takes the weights of the skin below."""
    from mathutils import Vector; P = curve(pts); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, d[-1], m); P = np.stack([np.interp(u, d, P[:, i]) for i in range(3)], 1); Q, M, W = [], [], []
    for p in P: h = tree.find_nearest(Vector(p)); q, n = np.array(h[0]), np.array(h[1]); Q.append(q); M.append(n)
    even = lambda A: np.stack([np.convolve(np.pad(A[:, i], 2, 'edge'), np.ones(5) / 5, 'valid') for i in range(3)], 1); M = unit(even(np.array(M))); Q = np.array(Q); Q0 = Q; Q = even(Q); Q += M * np.maximum(0, even(((Q0 - Q) * M).sum(1)[:, None].repeat(3, 1))); Q = Q + M * lift; T = unit(np.gradient(Q, axis=0)); B = unit(np.cross(T, M)); V, U = [], []
    for x in (-1, -.4, .4, 1): V.append(Q + B * x * width / 2 + M * (.0012 + thick) * (1 - x * x) ** .5 - M * .0014 * (abs(x) == 1)); U.append((np.stack([uv0[0] + x * width / 2 * scale + 0 * u, uv0[1] + u * scale], 1) if scale >= 0 else np.stack([uv0[0] - u * scale, uv0[1] - x * width / 2 * scale + 0 * u], 1)) / N * [1, -1] + [0, 1])
    t = [(j * m + i, (j + 1) * m + i, j * m + i + 1) for j in range(3) for i in range(m - 1)] + [((j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1) for j in range(3) for i in range(m - 1)]; U = np.concatenate(U); return np.concatenate(V), U, np.array(t)
def blob(c, r, uv0, scale=.0, n=(10, 7)):
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, n[0] + 1), np.linspace(0, np.pi, n[1] + 1)); P = np.stack([np.sin(b) * np.sin(a), np.cos(b), np.sin(b) * np.cos(a)], -1).reshape(-1, 3) * r + c; k = n[0] + 1; t = [q for i in range(n[1]) for j in range(n[0]) for q in ((i * k + j, (i + 1) * k + j, i * k + j + 1), ((i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1))]; return P, np.tile(np.array(uv0) / N * [1, -1] + [0, 1], (len(P), 1)) + np.stack([a, b], -1).reshape(-1, 2) * .001, np.array(t)
def ribbon(pts, out, width, uv0, scale, m=14):
    """A free band: loops and ends of a bow, or a cord."""
    P = curve(pts); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; u = np.linspace(0, d[-1], m); P = np.stack([np.interp(u, d, P[:, i]) for i in range(3)], 1); T = unit(np.gradient(P, axis=0)); B = unit(np.cross(T, np.array(out, float))); M = np.cross(B, T); V, U = [], []
    for x, y in ((-1, 0), (0, 1), (1, 0), (0, -1), (-1, 0)): V.append(P + B * x * width / 2 + M * y * min(width * .3, .0016)); U.append(np.stack([uv0[0] + x * width / 2 * scale + 0 * u, uv0[1] + u * scale], 1) / N * [1, -1] + [0, 1])
    t = [q for j in range(4) for i in range(m - 1) for q in ((j * m + i, (j + 1) * m + i, j * m + i + 1), ((j + 1) * m + i, (j + 1) * m + i + 1, j * m + i + 1))]; return np.concatenate(V), np.concatenate(U), np.array(t)
def dress_on(f, parts, mat='cloth'):
    """Adds pieces of cloth; each vertex is moved by the bones that move the skin nearest to it."""
    keep = f.mat != 'hair'; vi = np.unique(f.t[keep]); tr = cKDTree(f.v[vi])
    for v, uv, t in parts: o = f.copy(); o.t = t; o.v = v; o.uv = uv[t]; _, w = np.unique(np.round(v, 5), axis=0, return_inverse=True); o.sm = w.reshape(-1)[t]; o.mat = np.array([mat] * len(t), object); d, i = tr.query(v, k=4); g = 1 / (d + .002); g /= g.sum(1, keepdims=True); o.w = (f.w[vi[i]] * g[..., None]).sum(1); o.k = {}; at = len(f.v); f.join(o); [setattr(f, a, np.r_[getattr(f, a), np.full((len(v), 3), x)]) for a, x in (('tint', 1.), ('own', 0.), ('loose', 0.), ('lock3', -1.)) if hasattr(f, a)]
    return f
def bvh(f, mats):
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector; return BVHTree.FromPolygons([Vector(p) for p in f.v], [tuple(map(int, t)) for t in f.t[np.isin(f.mat, mats)]])
def shades(f, dark=(1050, 2010)):
    """Sunglasses."""
    eyes = [f.head[f.b(n)] for n in ('LEye', 'REye')]; parts = []; uv0 = np.array(dark, float); y = eyes[0][1] + .001; z = eyes[0][2] + .0335
    for s in (1, -1):
        a = np.linspace(0, 2 * np.pi, 29); rx, ry = .0285, .0215; R = [(0, 0)] + [(q * rx * np.cos(t) * (1 + .06 * np.sin(t)), q * ry * np.sin(t) * (1 - .10 * np.cos(t))) for q in (.5, .85, 1., 1.07) for t in a[:-1]]; P = np.array([(s * (.0335 + x), y + h, z - 5.5 * np.maximum(0, .0335 + x - .005) ** 2 - 2.2 * h * h + (.0012 if i > 57 else 0)) for i, (x, h) in enumerate(R)]); t = [(0, 1 + j, 1 + (j + 1) % 28) for j in range(28)] + [q for k in range(3) for j in range(28) for q in ((1 + k * 28 + j, 1 + (k + 1) * 28 + j, 1 + k * 28 + (j + 1) % 28), (1 + (k + 1) * 28 + j, 1 + (k + 1) * 28 + (j + 1) % 28, 1 + k * 28 + (j + 1) % 28))]; t = np.array(t); t = t if s > 0 else t[:, ::-1]; uv = np.tile(uv0 / N * [1, -1] + [0, 1], (len(P), 1)) + P[:, :2] * .002; parts.append((P, uv, t)); parts.append((P - [0, 0, .0014], uv, t[:, ::-1]))
        parts.append(ribbon([(s * .0605, y + .007, z - .0175), (s * .0710, y + .010, z - .040), (s * .0770, y + .009, z - .085), (s * .0745, y - .002, z - .128)], (s, 0, 0), .0052, uv0, 40, 12))
    parts.append(ribbon([(-.0075, y + .005, z + .0005), (0, y + .0075, z + .0025), (.0075, y + .005, z + .0005)], (0, 0, 1), .0045, uv0, 40, 6)); return parts
def hairline():
    """Where hair grows, read off a head with dark hair combed back: the same on all of these heads."""
    d = lum(load('Female_Adult_02', 'head_color')); m = smooth(.30, .17, blur(d, 5)) * (Y < 1000) * (d > .004); m *= smooth(1000, 860, Y + 30 * fractal(77, 9, 3) + 60 * np.abs(X - 1024) / 1024 - 50); m *= 1 - np.clip(1.6 * np.exp(-(((X - 1024) / 330) ** 4 + ((Y - 700) / 330) ** 4)), 0, 1); return np.clip(blur(m, 5), 0, 1)
HAIR = dict(A=((.066, .034, .015), (.185, .102, .046), (.480, .310, .165)), B=((.034, .014, .008), (.092, .040, .020), (.215, .108, .054)), C=((.16, .155, .15), (.34, .33, .31), (.62, .60, .57)), D=((.006, .0045, .004), (.020, .0145, .012), (.075, .055, .045)))
def face(who):
    name = 'Female_Adult_01' if who == 'A' else 'Female_Adult_02'; c = load(name, 'head_color'); n = load(name, 'head_normal') * 2 - 1; f = build.load(name, 'head'); hm = hairline(); ok = lum(c) > .010; own_ = bake(f, f.w[:, f.b('REye')][f.t].mean(1) < .5, f.v)[1]; at = len(f.t); collar(f); patch_ = bake(f, np.arange(len(f.t)) >= at, f.v)[1]; eyes = (Y > 1216 + np.maximum(0, X - 200) * .56) & (X < 690) & ~patch_; pos, on = bake(f, f.w[:, f.b('REye')][f.t].mean(1) < .5, f.v); nor, _ = bake(f, f.w[:, f.b('REye')][f.t].mean(1) < .5, f.normals()[1]); L = lin(c); tone = np.array(TONE[who]); neck = on & ~eyes & (Y > 1080) & (hm < .02) & (c[..., 0] > c[..., 2] * 1.1); mean = L[neck].mean(0)
    g = c * (1 - hm)[..., None] * ok[..., None]; low = lin(blur(g, 60) / np.maximum(blur((1 - hm) * ok, 60), .05)[..., None]); s = L * (tone / mean); flat = L / np.maximum(low, .01) * tone; k = np.clip(smooth(960, 1260, Y) + smooth(330, 560, np.abs(X - 1024)) * smooth(760, 960, Y), 0, 1)[..., None]; s = s * (1 - k) + flat * k; m = spot(1024, 420, 200, 70) + spot(860, 760, 50, 60) + spot(1188, 760, 50, 60); seen = (s * m[..., None]).sum((0, 1)) / m.sum(); fix = tone / seen; s = s * (k + (1 - k) * fix ** .85); bare = on & ~eyes & (Y > 1000) & (cv2.erode((own_ & ok).astype(np.uint8), np.ones((9, 9))) < 1); bare = bare | (on & ~eyes & (Y > 1080) & (lum(s) < .30 * lum(tone))); bare = bare | (on & ~eyes & (Y > 1000) & (pos[..., 1] < 1.475) & (np.hypot(pos[..., 0], pos[..., 2] + .045) > .072)); g = blur(bare.astype(np.float32), 3)[..., None]; s = s * (1 - g) + tone * g; ok = ok | on; print(who, 'face to body', fix.round(2)); cheek = np.clip(spot(1024, 660, 60, 60) + .8 * spot(850, 720, 90, 70) + .8 * spot(1198, 720, 90, 70) + .4 * spot(1024, 380, 220, 90), 0, 1); sun = np.clip(smooth(.05, .85, nor[..., 1]) * smooth(1.18, 1.36, pos[..., 1]) * smooth(1.57, 1.50, pos[..., 1]) + .35 * smooth(.3, .9, nor[..., 1]) * smooth(1.57, 1.50, pos[..., 1]) + .6 * cheek, 0, 1)
    s = s * (1 - sun[..., None] * (np.array([.02, .12, .13]) if who == 'A' else .16)); s *= (1 + .03 * fractal(4, 70))[..., None]; r0, r1, r2 = (np.array(q) for q in HAIR[who]); d = np.clip(lum(c) / np.maximum(blur(lum(c), 14), .01), .3, 1.9); hr = r0 + (r1 - r0) * np.clip((d - .62) / .95 + .10 * fractal(31, 5, 3), 0, 1)[..., None] ** 1.3 * (.62 + .38 * smooth(900, 700, Y))[..., None]; s = s * (1 - hm[..., None]) + hr * hm[..., None]; c = np.where((eyes & ok)[..., None], c, srgb(np.clip(s, 0, 1))); rough = np.full((N, N), .50, np.float32) + .15 * hm - .06 * spot(1024, 640, 60, 130); rough = np.where(eyes, .42, rough)
    nx = n[..., 0] / np.maximum(n[..., 2], .2); ny = n[..., 1] / np.maximum(n[..., 2], .2); return c, nx * (1 - g[..., 0]), ny * (1 - g[..., 0]), rough, ok
def style(f, who):
    """A: combed back into a loose knot low at the back, short ends sticking out. B: wavy, pinned up loosely in the nape, blown about by the wind."""
    r0, r1, r2 = (np.array(q) for q in HAIR[who]); H = Hair(f, (0, 1.655, -.050), 9 if who == 'B' else 4); r = H.r; A = who != 'B'; G = H.dir(180 if A else 188, -12 if A else -27)
    line = lambda az: np.interp(abs(az), [0, 25, 50, 68, 84, 100, 120, 150, 180], [36, 35, 26, 12, 6, -3, -24, -39, -43])
    def tint(dark=0., k=1., light=0.): b = np.clip(r.normal(0, .22) + light, -.4, .75); return lambda t: np.clip((r0 + (r1 - r0) * min(1, t * 2.4 + .15 + dark * -.5) + (r2 - r1) * max(0, b + .15) * (.3 + .7 * t)) * (1 + b * .55) * k, 0, 1)
    def comb(az, el, off, strip, w0, w1, wave, k=1., bulge=0.): a = H.dir(az, el); side = np.sign(((az + 180) % 360) - 180) * -.05; H.lock(H.over(a, G, lambda t: off * min(1, t * 5 + .55) + bulge * np.sin(np.pi * min(1, t * 1.05)) ** .8, 14, wave, side * r.uniform(.2, 1.4)), lambda t: (w0 + (w1 - w0) * t) * min(1, .55 + t * 4), strip, tint(k=k, light=(.30 if A else .10) * smooth(25, 60, el) * (r.random() < .5)))
    for i in range(64): az = -180 + (i + r.uniform(-.3, .3)) * 360 / 64; comb(az, line(az) + r.uniform(-1, 2), .0040, i % 4, .030, .012, (.012, 6) if A else (.045, 9), .85, .003 if A else .010)
    for i in range(74 if A else 96):
        az = r.uniform(-180, 180); top = r.uniform(0, 1) ** .8; el = line(az) + (86 - line(az)) * top * .92; comb(az, el, r.uniform(.003, .006) if A else r.uniform(.005, .012), i % 4 if r.random() < .8 else 4, r.uniform(.022, .032), .011, (.014, 6) if A else (.055, r.uniform(7, 12)), r.uniform(.9, 1.12), r.uniform(.002, .006) if A else r.uniform(.004, .015))
    for i in range(26 if A else 44): az = r.uniform(-170, 170); comb(az, line(az) + r.uniform(0, 45), r.uniform(.005, .010) if A else r.uniform(.010, .020), 5 + i % 3, .030, .024, (.03, 7) if A else (.09, r.uniform(8, 13)), 1.15, r.uniform(.003, .010) if A else r.uniform(.006, .022))
    # the knot
    d = unit(G); K = H.c + d * (H.skull(d) + (.022 if A else .024)); X_, Z_ = np.array([1., 0, 0]), d; Y_ = np.cross(Z_, X_); R = (.026, .023, .020) if A else (.036, .032, .025)
    for i in range(34 if A else 46):
        a0 = r.uniform(0, 6.28); turn = r.uniform(3.4, 5.6); tilt = r.normal(0, .45 if A else .7); q = r.uniform(.72, 1.08) if A else r.uniform(.6, 1.25); t = np.linspace(0, 1, 13); a = a0 + turn * t; ring = np.stack([np.cos(a), np.sin(a), np.sin(a * 1. + tilt * 5) * .55 * np.sin(tilt) + .30 * np.cos(tilt * 3 + a * 2)], 1) * q; P = K + X_ * (ring[:, :1] * R[0]) + Y_ * (ring[:, 1:2] * R[1]) + Z_ * (ring[:, 2:] * R[2] + .006 * q); w = r.uniform(.011, .018); H.lock(P, lambda t: w * np.sin(np.pi * np.clip(t * .9 + .07, 0, 1)) ** .5, i % 4, tint(.2), out=P - K, arch=.3)
    for i in range(20 if A else 50):
        a = r.uniform(0, 6.28) if A else r.uniform(2.6, 6.8); L = r.uniform(.028, .060) if A else r.uniform(.045, .135); o = unit(X_ * np.cos(a) + Y_ * np.sin(a) * .8 + Z_ * r.uniform(.1, .6)); P0 = K + o * .014; t = np.linspace(0, 1, 9)[:, None]; w = r.uniform(.007, .013) if A else r.uniform(.006, .011); bend = np.array([r.normal(-.15 if A else -.35, .2), -1., r.normal(-.1, .15)]) * (.55 if A else .95); wav = unit(np.cross(o, bend)) * (np.sin(t * r.uniform(4, 9) + r.uniform(0, 6)) * (.003 if A else .007) * t); P = P0 + (o * t + bend * t ** 2 * .6) * L + wav; H.lock(P, lambda t: w * (1 - .75 * t ** 2), (4, 5, 2 if A else 6)[i % 3] if i % 4 else 6, tint(-.3), out=o * .4 + Z_, arch=.2, v=(.25, 1), free=.7)
    # strands at the temples and in the nape
    for i in range(12 if A else 26):
        s = 1 if i % 2 else -1; az = s * r.uniform(66, 88 if A else 104); a = H.dir(az, line(az) + 3); P0 = H.c + a * (H.skull(a) + .003); L = r.uniform(.05, .10) if A else r.uniform(.07, .15); t = np.linspace(0, 1, 11)[:, None]; go = np.array([s * r.uniform(.10, .45) - (.0 if A else .25), -1, r.uniform(-.25, .35)]); P = P0 + go * L * t + np.array([-s * .25, .10, .1]) * L * t * (1 - t) + np.array([1, 0, 1]) * np.sin(t * r.uniform(4, 8) + r.uniform(0, 6)) * (.004 if A else .009) * t; w = r.uniform(.006, .012); H.lock(P, lambda t: w * (1 - .7 * t ** 2), (5, 6, 4, 7)[i % 4], tint(-.2), out=(s, .1, .2), v=(.1, 1), free=1.)
    for i in range(14 if A else 52):
        az = r.uniform(130, 230); a = H.dir(az, line(az if az < 180 else 360 - az) + 2); P0 = H.c + a * (H.skull(a) + .002); L = r.uniform(.025, .05) if A else r.uniform(.05, .125); t = np.linspace(0, 1, 8)[:, None]; P = P0 + (np.array([r.normal(-.1, .3) if A else r.normal(-.32, .30), -1, -.25 if A else -.45]) * t + a * (.25 if A else .5) * t * t) * L + np.array([1, 0, .4]) * np.sin(t * (6 if A else r.uniform(5, 10)) + i) * (.004 if A else .010) * t; H.lock(P, lambda t: (.009 if A else .012) * (1 - .7 * t ** 2), (5, 6, 7)[i % 3], tint(), out=a, v=(.1, 1), free=.7)
    return H.give(f)
def cloth(f, who):
    """Straps, cords and bows."""
    tree = bvh(f, ['body', 'head']); parts = []
    if who == 'A':
        blue = (900, 200)
        for s in (1, -1): parts.append(strap(f, tree, [(s * .088, 1.375, .075), (s * .078, 1.425, .045), (s * .062, 1.468, -.010), (s * .045, 1.482, -.060), (s * .020, 1.478, -.095), (0, 1.474, -.108)], .013, blue, 900, lift=.0045))
        parts.append(blob((0, 1.473, -.121), (.0085, .0075, .006), blue)); z = lambda y: tree.find_nearest(__import__('mathutils').Vector((0, y, -.2)))[0][2] - .006
        for s, L, a in ((1, .150, .010), (-1, .115, -.016)): ys = np.linspace(0, 1, 7); parts.append(ribbon([(a * t + .006 * np.sin(t * 5 + s) * t, 1.470 - L * t, z(1.470 - L * t) - .004 * (1 - t)) for t in ys], (0, 0, -1), .0052, blue, 900, 18)); parts.append(blob((a + .006 * np.sin(5 + s), 1.470 - L, z(1.470 - L)), (.004, .006, .004), blue))
        for s in (1, -1): parts.append(ribbon([(0, 1.473, -.122), (s * .016, 1.482, -.130), (s * .030, 1.474, -.126), (s * .018, 1.464, -.128), (0, 1.472, -.124)], (0, .2, -1), .006, blue, 900, 14))
    else:
        fl, navy = (800, 330), (1050, 2010)
        for s in (1, -1): parts.append(strap(f, tree, [(s * .090, 1.355, .080), (s * .098, 1.415, .030), (s * .095, 1.445, -.035), (s * .078, 1.425, -.095), (s * .042, 1.330, -.140), (0, 1.235, -.135), (-s * .040, 1.185, -.120), (-s * .085, 1.150, -.095)], .0125, (70, 1300 + s * 60), -950, lift=.0024 + .0014 * (s > 0), m=44))
        tie = (1024, 1010); band = [(a * .1, 0, 0) for a in ()]
        for s in (1, -1): parts.append(strap(f, tree, [(0, 1.212, -.140), (s * .055, 1.215, -.135), (s * .110, 1.222, -.100), (s * .150, 1.235, -.040)], .007, tie, 0, lift=.0052, m=18))
        c = np.array(tree.find_nearest(__import__('mathutils').Vector((0, 1.212, -.2)))[0]) + [0, 0, -.009]; parts.append(blob(c, (.008, .007, .006), tie))
        for s, L, w in ((1, .050, .010), (-1, .043, .010)): parts.append(ribbon([c, c + [s * L * .5, .012, -.008], c + [s * L, .002, -.004], c + [s * L * .55, -.010, -.006], c], (0, .2, -1), w, tie, 0, 16))
        for s, L in ((1, .075), (-1, .060)): parts.append(ribbon([c, c + [s * .012, -L * .4, -.002], c + [s * .024, -L * .75, .004], c + [s * .026, -L, .006]], (0, 0, -1), .008, tie, 0, 12))
    return dress_on(f, parts)
def skirt(f, seat, hem=.265, waist=1.0):
    """The lower half of the dress: a cloth stretched over hips and thighs, ring by ring: level round the waist, turning about the crease of the hip, upright along the thighs."""
    from scipy.spatial import ConvexHull; m = np.unique(f.t[np.isin(f.mat, ['body', 'short', 'leg'])]); arm = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('UpperArm', 'Forearm', 'Hand')]].sum(1) + f.w[:, [f.b(n) for n in build.FINGERS]].sum(1); T = f.t[(arm[f.t].max(1) < .3) & np.isin(f.mat, ['body', 'short', 'leg'])]; B_ = np.array([(a, b, 1 - a - b) for a in np.linspace(0, 1, 6) for b in np.linspace(0, 1, 6) if a + b < 1.001]); P = (B_ @ f.v[T].transpose(1, 0, 2).reshape(3, -1)).reshape(-1, 3); hip = f.head[f.b('L Thigh')]; crease = np.array([hip[1] + .085, hip[2] + .095]); M = 64; C = []
    # planes: a point on the hinge line and the way the ring opens (y, z)
    S = [((crease[0] + h, crease[1]), 180.) for h in np.linspace(.075, .0, 5)] + [((crease[0], crease[1]), a) for a in np.linspace(190, 262, 9)] + [((crease[0], crease[1] + q), 270.) for q in np.linspace(0.0, hem - crease[1] + hip[2] + .0, 9)]; rings = []
    for (y0, z0), a in S:
        d = np.array([np.sin(np.radians(a)), np.cos(np.radians(a))]); q = np.stack([P[:, 1] - y0, P[:, 2] - z0], 1); rho = q @ d; off = q @ np.array([-d[1], d[0]]); k = (np.abs(off) < .016) & (rho > -.05); X_ = np.stack([P[k, 0], rho[k]], 1); X_ = np.r_[X_, X_ * [-1, 1]]; h = X_[ConvexHull(X_).vertices]; c = np.array([0, (h[:, 1].min() + h[:, 1].max()) / 2]); an = np.linspace(-np.pi / 2, 1.5 * np.pi, M + 1); D2 = np.stack([np.cos(an), np.sin(an)], 1); h = np.r_[h, h[:1]] - c; R = np.full(M + 1, 1e9)
        for i in range(len(h) - 1): e = h[i + 1] - h[i]; nn = np.array([e[1], -e[0]]); dd = D2 @ nn; pp = h[i] @ nn; R = np.where(dd > 1e-9, np.minimum(R, np.where(pp / np.maximum(dd, 1e-9) > 0, pp / np.maximum(dd, 1e-9), 1e9)), R)
        q = X_ - c; b = np.round((np.arctan2(q[:, 1], q[:, 0]) + np.pi / 2) % (2 * np.pi) / (2 * np.pi) * M).astype(int) % M; S_ = np.zeros(M); np.maximum.at(S_, b, np.linalg.norm(q, axis=1)); S_ = np.where(S_ > 0, S_, np.interp(np.arange(M), np.where(S_ > 0)[0], S_[S_ > 0], period=M)); rings.append((R, c, d, y0, z0, D2, np.r_[S_, S_[:1]]))
    RR = np.array([g[0] for g in rings]); from scipy.ndimage import gaussian_filter1d as gf; RR = np.c_[gf(RR[:, :-1], 1.6, axis=1, mode='wrap')]; RR = gf(RR, 1.0, axis=0, mode='nearest'); TT = gf(np.array([g[6] for g in rings])[:, :-1], 1.2, axis=1, mode='wrap'); RR = RR + (TT - RR) * smooth(5.5, .5, np.arange(len(rings)))[:, None]; RR = np.c_[RR, RR[:, :1]]; n = len(rings); V = []
    for i, (_, c, d, y0, z0, D2, _) in enumerate(rings):
        v = i / (n - 1); an = np.linspace(0, 1, M + 1); fold_ = (.0030 * np.sin(an * 2 * np.pi * 9 + 1.3 * np.sin(v * 3)) + .0022 * np.sin(an * 2 * np.pi * 14 + 2 + v * 2)) * smooth(.15, 1, v); r = RR[i] + .0065 * smooth(-.02, .16, v) + .0008 + fold_ + .003 * smooth(.6, 1, v); q = D2 * r[:, None] + c; q[:, 1] += .040 * smooth(.45, 1, v) * bell(q[:, 0], .055) * (D2[:, 1] < 0); V.append(np.stack([q[:, 0], y0 + q[:, 1] * d[0], z0 + q[:, 1] * d[1]], 1))
    V = np.array(V); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(V, axis=0), axis=2).mean(1))]; L /= L[-1]; under = seat - .0045; low = V[..., 1] < under + .02; V[..., 1] = np.where(V[..., 1] < under + .02, under + np.maximum(V[..., 1] - under, 0) * .3, V[..., 1]); arc = np.concatenate([np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(V, axis=1), axis=2), axis=1)], 1); arc /= arc[:, -1:]
    inner = V[-1] + 0; ins = V[-1] * [.985, 1, 1]; ins = ins + (np.array([0, V[-1][:, 1].mean(), 0]) - ins * [0, 1, 0]) * .03 - [0, 0, .007]; mid = ins.mean(0) - [0, 0, .004]; parts = []
    for side, (x0, y0, x1, y1) in ((0, SKIRT[1]), (1, SKIRT[0])):
        J = np.arange(0, M // 2 + 1) + side * (M // 2); u = (arc[:, J] - side * .5) * 2; vv = np.repeat(L[:, None], len(J), 1); W = V[:, J].reshape(-1, 3); k = len(J); uv = np.stack([(x0 + 6 + (x1 - x0 - 12) * u) / N, 1 - (y0 + 6 + (y1 - y0 - 12) * vv) / N], -1).reshape(-1, 2); t = np.array([q for i in range(n - 1) for j in range(k - 1) for q in ((i * k + j, i * k + j + 1, (i + 1) * k + j), (i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j))]); parts.append((W, uv, t))
        # turned-in hem and the dark behind it
        W2 = np.r_[V[-1, J], ins[J], [mid]]; q2 = np.r_[ins[J], [mid]]; uv2 = np.r_[uv[-k:], np.c_[(324 + (q2[:, 0] - mid[0]) * 1080) / N, 1 - (1350 - (q2[:, 1] - mid[1]) * 1080) / N]]; t2 = np.array([q for j in range(k - 1) for q in ((j, j + 1, k + j), (j + 1, k + j + 1, k + j), (k + j, k + j + 1, 2 * k))]); parts.append((W2, uv2, t2))
    s = np.cross(parts[0][0][parts[0][2][:, 1]] - parts[0][0][parts[0][2][:, 0]], parts[0][0][parts[0][2][:, 2]] - parts[0][0][parts[0][2][:, 0]]); cen = parts[0][0][parts[0][2]].mean(1); flip = (s * (cen - V.reshape(-1, 3).mean(0))).sum() < 0; return [(v, u, t[:, ::-1] if flip else t) for v, u, t in parts]
SHAPE = dict(A=dict(k=.947, spine=(-12, -2, 9, 17, 22, 1), legs=(87, 4, -4, 24)), B=dict(k=.908, spine=(-12, 0, 13, 23, 28, 3), legs=(87, 2.5, -2, 20)))
def make(who, pics=True):
    S = SHAPE[who]; A = who == 'A'; f = base(who); h = build.load('Female_Adult_01' if A else 'Female_Adult_02', 'head'); I = h.islands(); cen = np.array([h.v[np.unique(h.t[I == i])].mean(0) for i in range(I.max() + 1)]); size = np.bincount(I); h.keep(~((cen[I][:, 2] < -.128) & (size[I] < 1000)))
    K = h.k; sm = build.sealed(h, K['smileL'] + K['smileR'] + .6 * (K['cheekL'] + K['cheekR']), (0, 1.552, .058)); h.v += .25 * sm; h.k = dict(blink=K['blinkL'] + K['blinkR'], jaw=K['jaw'], smile=sm, brow=K['brow'], oo=K['oo'], ee=K['ee'])
    # build
    f.join(h); collar(f)
    arm = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('UpperArm', 'Forearm')]].sum(1); core = f.w[:, [f.b(n) for n in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); y = f.v[:, 1]; wide = np.interp(y, [.85, .98, 1.10, 1.25, 1.40], [1.05, 1.08, 1.10, 1.05, 1.02] if A else [.97, .97, .98, .97, .97]); deep = np.interp(y, [.85, 1.05, 1.25, 1.40], [1.04, 1.12, 1.06, 1.0] if A else [.96, .98, .96, .97]); f.v[:, 0] *= 1 + (wide - 1) * core; f.v[:, 2] = -.02 + (f.v[:, 2] + .02) * (1 + (deep - 1) * core); idx = np.arange(len(f.v))
    for s in 'LR':
        for a, b, k in (('UpperArm', 'Forearm', .94 if A else .86), ('Forearm', 'Hand', .97 if A else .90), ('Thigh', 'Calf', 1.03 if A else .95), ('Calf', 'Foot', 1.02 if A else .94)): build.thin(f, f'{s} {a}', f'{s} {b}', idx, lambda u: np.full_like(u, k))
    dress_on(f, shades(f)); cloth(f, who); style(f, who); f.lock = np.clip(f.w[:, [f.b('Head')] + [f.b(n) for n in build.DROP + build.FACE] + [f.b(s + ' Hand') for s in 'LR'] + [f.b(n) for n in build.FINGERS]].sum(1), 0, 1); top = np.unique(f.t[np.isin(f.mat, ['head', 'hair'])]); f.lock[top] = np.maximum(f.lock[top], smooth(1.465, 1.515, f.v[top][:, 1])); f.lock[np.unique(f.t[f.mat == 'hair'])] = 1
    down = lambda s: frame_(( -s * .55, -.16, .82), (s * .08, .97, .24)); frame_ = build.frame; hands = {'L': ((.105, .660, .230), (.72, .25, -.25), down(1)), 'R': ((-.105, .660, .230), (-.72, .25, -.25), down(-1))} if A else {'L': ((.100, .650, .235), (.70, .25, -.25), down(1)), 'R': ((-.115, .665, .290), (-.72, .30, -.10), down(-1))}
    build.sit(f, S['spine'], S['legs'], hands_to_figure(f, S, hands), curl=(.25, .32, .22), inn=0., shrug=0.)
    seat = .39 / S['k']; build.perch(f, seat, -.048)
    if not A: parts = skirt(f, seat); gone = f.v[f.t][..., :].mean(1); low = f.mat == 'short'; legs_ = (f.mat == 'leg') & (gone[:, 2] < f.head[f.b('L Thigh'), 2] + .235) & (gone[:, 1] > seat - .03); dress_on(f, parts); keep = ~np.r_[low | legs_, np.zeros(len(f.t) - len(low), bool)]; f.keep(keep)
    palm = f.w[:, [f.b(s + ' Hand') for s in 'LR'] + [f.b(n) for n in build.FINGERS]].sum(1)[f.t].min(1) > .5; f.refine(np.isin(f.mat, ['body', 'short', 'leg']) & ~palm); f.mat[np.isin(f.mat, ['short', 'leg', 'cloth'])] = 'body'; near = build.lean(f, True); near.ao = build.shade(near); near.notes = dict(k=S['k']); build.save('sitter' + who, near, ['body', 'head', 'hair'], list(near.k), build.light(near, dict(body=2600, head=700, hair=0)))
    if pics: build.pictures('sitter' + who + '_head', *face(who), size=1024, nsize=1024); build.pictures('sitter' + who + '_body', *body(who)); picture(build.OUT + 'hair.avif')
    return near
def hands_to_figure(f, S, hands): return {s: ((np.array(w) + [0, .923 - .50, -.0 + .045 - .0]), np.array(p) + [0, .923 - .50, 0], a) for s, (w, p, a) in hands.items()}
