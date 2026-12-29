# The building kit of the ship: walls, rails, bags, straps, nets and lamps, in metres. It uses the Geo of tools/market (boards, tubes, turned things, surfaces), with the picture stack of the ship.
# Every corner carries: place, normal, picture place, layer, tint, gloss (0 dull .. 1 glass), wear (0..1, how far its paint is gone at the edges and in patches), own light.
import sys, os, math, json, numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'market')); import geo
from layers import LAY
geo.LAY.clear(); geo.LAY.update(LAY); from geo import Geo, unit, noise, rot, frame
LIGHTS = []  # what bake.py puts there as real lamps: kind, middle, along, across, down, length, width, brightness, color
T30 = math.pi / 6; q0 = np.random.default_rng(3)
CELL = {}
WHITE, OLD, GRAY, GREEN, BLUE, DARK, STEEL, CREAM, ORANGE, YELLOW, RED = (.60, .595, .565), (.52, .505, .46), (.25, .26, .265), (.255, .275, .205), (.030, .105, .33), (.045, .046, .05), (.50, .50, .49), (.70, .63, .47), (.72, .17, .035), (.75, .47, .04), (.48, .045, .035)

class Area:
    """One part of the ship. room: large things that get a picture of their light. goods: small or soft things with their light in the corners. ink: what is printed, written or smeared on others. lens: the lamps along the handrails"""
    def __init__(s, name):
        s.name = name; s.room, s.goods, s.ink, s.lens = (Geo(f'{k}_{name}') for k in ('room', 'goods', 'ink', 'lens')); s.M = s.room.M
        for g in (s.goods, s.ink, s.lens): g.M = s.M
    def at(s, at=(0, 0, 0), ay=0, ax=0, az=0, k=1): return s.room.at(at, ay, ax, az, k)
    def side(s, i, y): return s.room.at((0, y, 0), ay=i * T30)

def rnd(a, b): return a + (b - a) * q0.random()
def shade(t, k=.04): t = np.asarray(t); return tuple(np.clip(t * (1 + q0.normal() * k), 0, 1))

# ---- flat things
def card(g, layer, name, c, w, n=(0, 0, -1), right=(-1, 0, 0), tint=(1, 1, 1), gloss=.25, h=None, lift=.0012, seg=1, **k):
    """A label, a letter or a stain out of one of the picture sheets, w wide, facing n"""
    u, v, cw, ch = CELL[layer][name]; h = h or w * ch / cw; c, n, r = np.asarray(c, float), unit(np.asarray(n, float)), unit(np.asarray(right, float)); up = np.cross(n, r); c = c + n * lift; P, U = [], []
    for j in range(seg + 1):
        for i in range(seg + 1): a, b = i / seg, j / seg; P.append(c + r * (a - .5) * w + up * (b - .5) * h); U.append((u + a * cw, 1 - v - ch + b * ch))
    T = [t for j in range(seg) for i in range(seg) for o in [j * (seg + 1) + i] for t in ((o, o + 1, o + seg + 2), (o, o + seg + 2, o + seg + 1))]; g.put(P, np.tile(n, (len(P), 1)), U, T, layer, tint, gloss=gloss, **k)
def outline(w, h, r, seg=4):
    P = [];
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(seg + 1): a = math.radians(a0 + 90 * k / seg); P.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return np.array(P)
def plate(g, c, w, h, t=.014, r=.05, b=.004, layer='paint', tint=WHITE, gloss=.42, hole=None, seg=4, back=False, **k):
    """A sheet of metal with round corners, standing in x and y, its face toward -z. hole: (width, height, corner) left open in the middle"""
    m = LAY[layer][1]; o = np.random.default_rng(int(abs(c[0] * 977 + c[1] * 331 + c[2] * 71) * 100)).random(2); A = outline(w, h, r, seg); B = outline(w - 2 * b, h - 2 * b, max(r - b, .002), seg); n = len(A); c = np.asarray(c, float); d = unit(np.c_[A, np.zeros(n)] * [1 / w ** 1, 1 / h ** 1, 0]); e = A - np.clip(A, [-w / 2 + r, -h / 2 + r], [w / 2 - r, h / 2 - r]); d = np.c_[unit(e), np.zeros(n)]
    P = [np.c_[A, np.zeros(n)], np.c_[A, np.full(n, -(t - b))], np.c_[B, np.full(n, -t)]]; N = [d, d, np.tile([0, 0, -1.], (n, 1))]; T = []; i = np.arange(n); j = (i + 1) % n
    for a, bb in ((0, 1), (1, 2)): T += [np.stack([a * n + i, a * n + j, bb * n + j], 1), np.stack([a * n + i, bb * n + j, bb * n + i], 1)]
    if hole:
        C = outline(hole[0], hole[1], hole[2], seg); P += [np.c_[C, np.full(n, -t)], np.c_[C, np.full(n, -t)], np.c_[C, np.full(n, 0.)]]; e = C - np.clip(C, [-hole[0] / 2 + hole[2], -hole[1] / 2 + hole[2]], [hole[0] / 2 - hole[2], hole[1] / 2 - hole[2]]); f = -np.c_[unit(e), np.zeros(n)]; N += [np.tile([0, 0, -1.], (n, 1)), f, f]
        T += [np.stack([2 * n + i, 2 * n + j, 3 * n + j], 1), np.stack([2 * n + i, 3 * n + j, 3 * n + i], 1), np.stack([4 * n + i, 4 * n + j, 5 * n + j], 1), np.stack([4 * n + i, 5 * n + j, 5 * n + i], 1)]
    else: P.append(np.array([[0, 0, -t]])); N.append(np.array([[0, 0, -1.]])); T.append(np.stack([np.full(n, 3 * n), 2 * n + i, 2 * n + j], 1))
    P, N, T = np.concatenate(P), np.concatenate(N), np.concatenate(T); f = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); s = (f * N[T].mean(1)).sum(1) < 0; T[s] = T[s][:, ::-1]; g.put(P + c, N, (P[:, :2] - [0, 0] + P[:, 2:3]) / m + o, T, layer, tint, gloss=gloss, **k)
def bolts(g, P, n=(0, 0, -1), r=.0075, h=.003, tint=(.42, .42, .41), gloss=.6, layer='metal', seg=6):
    """Heads of screws"""
    n = unit(np.asarray(n, float)); u = unit(np.cross(n, [.31, .9, .2])); v = np.cross(n, u); a = np.arange(seg) / seg * 2 * math.pi; ring = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; P = np.asarray(P, float).reshape(-1, 3); k = len(P); i = np.arange(seg); j = (i + 1) % seg
    p = np.concatenate([ring * r, ring * r * .72 + n * h, [n * h]]); nn = np.concatenate([unit(ring + n * .4), unit(ring * .3 + n), [n]]); t = np.concatenate([np.stack([i, j, seg + j], 1), np.stack([i, seg + j, seg + i], 1), np.stack([seg + i, seg + j, np.full(seg, 2 * seg)], 1)]); m = 2 * seg + 1
    g.put((P[:, None] + p).reshape(-1, 3), np.tile(nn, (k, 1)), np.tile(p @ np.stack([u, v], 1) * 3, (k, 1)), (t[None] + np.arange(k)[:, None, None] * m).reshape(-1, 3), layer, tint, gloss=gloss)
def strip(g, P, N, w, layer='web', tint=CREAM, gloss=.1, t=.0025, m=None, both=True, **k):
    """A strap along a line, lying on something: N is the way up at every point"""
    P, N = np.asarray(P, float), unit(np.broadcast_to(np.asarray(N, float), np.shape(P))); d = unit(np.gradient(P, axis=0)); s = unit(np.cross(d, N)); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); n = len(P); m = m or LAY[layer][1]; o = q0.random()
    x = np.array([-.5, -.36, .36, .5]); hh = np.array([.25, 1, 1, .25]) * t; ns = np.array([-.8, -.12, .12, .8]); W = np.broadcast_to(w, n); Q = (P[:, None] + s[:, None] * (x[None] * W[:, None])[..., None] + N[:, None] * hh[None, :, None]).reshape(-1, 3); NN = unit(N[:, None] + s[:, None] * ns[None, :, None]).reshape(-1, 3); wk = max(1, round(float(np.mean(W)) / m)) if layer == 'web' else float(np.mean(W)) / m
    U = np.stack([np.tile((x + .5) * wk, n), np.repeat(L / m + o, 4)], 1); i = (np.arange(n - 1)[:, None] * 4 + np.arange(3)).reshape(-1); T = np.concatenate([np.stack([i, i + 1, i + 5], 1), np.stack([i, i + 5, i + 4], 1)]); f = np.cross(Q[T[0, 1]] - Q[T[0, 0]], Q[T[0, 2]] - Q[T[0, 0]]); T = T if f @ NN[T[0, 0]] > 0 else T[:, ::-1]; g.put(Q, NN, U, T, layer, tint, gloss=gloss, **k)
    if both: g.put(Q - np.repeat(N, 4, 0) * .001, -np.repeat(N, 4, 0), U, T[:, ::-1], layer, tint, gloss=gloss, **k)

# ---- soft things
def cube(n):
    """The six sides of a cube as nets of points, each -1..1"""
    a = np.linspace(-1, 1, n + 1); a = np.sign(a) * (np.abs(a) ** .72); u, v = np.meshgrid(a, a); o = np.ones_like(u); return [np.stack(q, -1) for q in ((u, v, -o), (-u, v, o), (-o, v, -u), (o, v, u), (u, o, v), (u, -o, -v))]
def bag(a, c, size, turn=0, tint=(.74, .73, .695), k=13., fat=.03, seed=0, n=14, name=None, straps=2, layer='cloth', loop=True, tag=None, web=(.72, .69, .60), pocket=None, soft=1., corners=True):
    """A stuffed bag of white cloth, as they are used for everything that has to be sent anywhere. c: middle of its underside, its front is -z. k: how square it is"""
    q = np.random.default_rng(seed); w, h, d = size; H = np.array([w, h, d]) / 2; ph = q.random(16) * 6.28; lean = q.normal(size=2) * .02; pocket = q.random() < .6 if pocket is None else pocket
    def f(p):
        r = (np.abs(p) ** k).sum(-1, keepdims=True) ** (1 / k); s = p / r; X, Y_, Z = s[..., 0], s[..., 1], s[..., 2]; e = 1 + fat * np.stack([(1 - Y_ ** 2) * (1 - Z ** 2), (1 - X ** 2) * (1 - Z ** 2), (1 - X ** 2) * (1 - Y_ ** 2)], -1) * 1.6; x = s * H * e; sag = .5 - .5 * Y_; x[..., 0] *= 1 + .02 * sag; x[..., 2] *= 1 + .03 * sag; x[..., 0] += lean[0] * x[..., 1]; x[..., 2] += lean[1] * x[..., 1]
        # What is inside presses against the cloth: a few flat dents and bulges, and folds that run out from the corners
        near = np.maximum(np.minimum(np.abs(X), np.abs(Y_)), np.minimum(np.maximum(np.abs(X), np.abs(Y_)), np.abs(Z))); m = min(1, min(size) / .3) * soft; big = np.sin(x[..., 0] * 6 + ph[0]) * np.sin(x[..., 1] * 7 + ph[1]) + np.sin(x[..., 2] * 7 + ph[2]) * np.sin(x[..., 1] * 5 + ph[3]); L = x[..., 0] * math.cos(ph[4]) + x[..., 1] * math.sin(ph[4]) + x[..., 2] * .6; L2 = x[..., 0] * math.cos(ph[5]) - x[..., 1] * math.sin(ph[5]) - x[..., 2] * .7; fold = (1 - np.abs(np.sin(L * 17 + 1.5 * np.sin(L2 * 9) + ph[6]))) ** 3 + (1 - np.abs(np.sin(L2 * 21 + 1.5 * np.sin(L * 8) + ph[7]))) ** 3
        return x + unit(s) * ((big * .0040 + fold * .0032 * np.clip(near * 1.4 - .1, 0, 1)) * m)[..., None]
    y0 = -h / 2 * .985
    def ground(x): x = x.copy(); x[..., 1] = np.maximum(x[..., 1], y0); return x
    M = a.at((c[0], c[1] - y0, c[2]), ay=turn)
    with M:
        g = a.goods; m = LAY[layer][1]
        for i, F in enumerate(cube(n)):
            P = ground(f(F)); e = 1e-3; ax = [(0, 1), (0, 1), (2, 1), (2, 1), (0, 2), (0, 2)][i]; D1 = np.zeros(3); D2 = np.zeros(3); D1[ax[0]] = e; D2[ax[1]] = e; N = np.cross(f(F + D1) - f(F - D1), f(F + D2) - f(F - D2)); out = F * [[0, 0, 1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 1, 0]][i]; N = unit(N); N *= np.sign((N * out).sum(-1, keepdims=True)); o = q.random(2)
            I = (np.arange(n)[:, None] * (n + 1) + np.arange(n)).reshape(-1); T = np.concatenate([np.stack([I, I + 1, I + n + 2], 1), np.stack([I, I + n + 2, I + n + 1], 1)]); g.put(P.reshape(-1, 3), N.reshape(-1, 3), np.stack([P[..., ax[0]], P[..., ax[1]]], -1).reshape(-1, 2) / m + o, T, layer, tint, gloss=.20)
        def round_(axis, at):  # a line round the bag, for straps, seams and the zipper
            t = np.linspace(0, 2 * math.pi, 49); cc, ss = np.cos(t), np.sin(t); mm = np.maximum(np.abs(cc), np.abs(ss)); cc, ss = cc / mm, ss / mm; at = np.full_like(cc, at); p = np.stack([at, ss, cc] if axis == 0 else [cc, at, ss] if axis == 1 else [cc, ss, at], -1); x = ground(f(p)); s = p * 1.; s[:, axis] = 0; r = (np.abs(s) ** 8).sum(-1, keepdims=True) ** (1 / 8); return x, unit(np.sign(s) * np.abs(s / r) ** 7)
        for sg in (-1, 1): x, nn = round_(2, sg * .992); g.tube(x + nn * .001, .0045, 6, 'web', tuple(np.array(web) * .96), caps=False, gloss=.1)  # the piping along the edges
        for j in range(straps): x, nn = round_(0, (-.5 + j) * .95 if straps == 2 else 0.); strip(g, x + nn * .003, nn, .042, tint=web, both=False)
        x, nn = round_(1, .70); strip(g, x + nn * .002, nn, .020, tint=(.60, .58, .53), both=False)  # the zipper of the lid
        face = lambda u, v: f(np.array([[u, v, -1.]]))[0]
        for sx in (-1, 1):
            for sy in (-1, 1) if corners else (): z = face(sx * .86, sy * .82); card(g, 'signs', 'blank', (sx * (w / 2 - .055), z[1], z[2]), .055, tint=(.80, .77, .66), gloss=.05, lift=.0035)  # squares of hook and loop in the corners
        if loop: t = np.linspace(-1, 1, 13); b = face(0, .30); x = np.stack([t * w * .15, b[1] - .045 * np.sqrt(np.clip(1 - t * t, 0, 1)) + .01, b[2] - .010 - .014 * (1 - t * t)], -1); strip(g, x, (0, .25, -1), .030, tint=web)
        if pocket and w > .4: z = face(.52, -.2); card(g, 'signs', 'blank', (w * .27, -h * .10, z[2] - .003), .13, tint=(.62, .63, .63), gloss=.88, h=.17, lift=.003); card(g, 'signs', f'list{int(q.integers(4))}', (w * .27, -h * .10, z[2] - .003), .095, tint=(.8, .8, .78), gloss=.8, lift=.0036)
        elif tag: z = face(.5, -.25); card(g, 'signs', tag, (w * .25, -h * .12, z[2] - .003), min(.13, w * .3), lift=.003)
        if name: ch = CELL['ink'][name]; z = face(-.45, .1); ww = min(w * .42, h * .30 * ch[2] / ch[3]); card(a.ink, 'ink', name, (-w * .22, h * .02, z[2] - .003), ww, tint=(.03, .03, .035), gloss=0, lift=.004)
    return f
def track(g, p0, p1, n, w=.045, tint=(.55, .55, .54), gloss=.55):
    """The steel rail with holes, w wide, on a wall, a post or the deck"""
    p0, p1, n = (np.asarray(v, float) for v in (p0, p1, n)); d = p1 - p0; L = np.linalg.norm(d); s = np.cross(n, d / L) * w / 2; g.put([p0 - s, p1 - s, p1 + s, p0 + s], np.tile(n, (4, 1)), [(0, 0), (L / LAY['track'][1], 0), (L / LAY['track'][1], 1), (0, 1)], [[0, 1, 2], [0, 2, 3]], 'track', tint, gloss=gloss)
def net(a, f, nu, nv, w=.022, tint=(.10, .13, .20), seg=3, rim=True, off=.004):
    """A cargo net over something. f(u, v) gives the place and the way up"""
    for i in range(nu + 1): v = np.linspace(0, 1, nv * seg + 1); P, N = f(np.full_like(v, i / nu), v); strip(a.goods, P + N * off, N, w * (1.7 if i in (0, nu) and rim else 1), tint=tint)
    for j in range(nv + 1): u = np.linspace(0, 1, nu * seg + 1); P, N = f(u, np.full_like(u, j / nv)); strip(a.goods, P + N * (off + .0025), N, w * (1.7 if j in (0, nv) and rim else 1), tint=tint)
def blanket(a, x0, x1, y0, y1, z, seed=0, tint=(.82, .81, .77), gx=.40, gy=.50, deep=.064, tape=True, label=True):
    """Quilted white cloth over the insulation: one pillow beside the other, sewn along the lines between, with a tape round the edge. Its face looks toward -z. The picture of the cloth holds two by two pillows with their seams"""
    q = np.random.default_rng(seed & 0xffff); w, h = x1 - x0, y1 - y0; nx, ny = max(1, round(w / gx)), max(1, round(h / gy)); ph = q.random(8) * 6.28; fat = q.uniform(.8, 1.12, (ny, nx)); o = q.integers(0, 2, 2) / 2
    seam = lambda x, y: ((x - x0) / w * nx + .03 * np.sin(y * 3 + ph[6]), (y - y0) / h * ny + .03 * np.sin(x * 3 + ph[7]))
    def f(u, v):
        x, y = x0 + u * w, y0 + v * h; e = np.minimum(np.minimum(u * w, (1 - u) * w), np.minimum(v * h, (1 - v) * h)); U_, V_ = seam(x, y); i, j = np.clip(U_.astype(int), 0, nx - 1), np.clip(V_.astype(int), 0, ny - 1); p = (np.abs(np.sin(np.pi * U_)) * np.abs(np.sin(np.pi * V_))) ** .42 * fat[j, i]; s = 1 - np.exp(-(e / .03) ** 1.2)
        return x, y, z - .008 - deep * p * s - .004 * s * np.sin(x * 2.1 + ph[0]) * np.sin(y * 2.7 + ph[1])
    k = .040; a.goods.sheet(f, max(4, round(w / k)), max(4, round(h / k)), 'quilt', shade(tint, .012), uv=lambda u, v: tuple(c / 2 + o[n] for n, c in enumerate(seam(x0 + u * w, y0 + v * h))), gloss=.12, flip=True)
    if tape:
        t = tuple(np.array(tint) * .86)
        for P in ([(x0 + .016, y, z - .012) for y in np.linspace(y0, y1, 12)], [(x1 - .016, y, z - .012) for y in np.linspace(y0, y1, 12)], [(x, y0 + .016, z - .013) for x in np.linspace(x0, x1, 12)], [(x, y1 - .016, z - .013) for x in np.linspace(x0, x1, 12)]): strip(a.goods, P, (0, 0, -1), .034, tint=t, both=False)
        bolts(a.goods, [(x, y, z - .015) for y in (y0 + .016, y1 - .016) for x in np.linspace(x0 + .05, x1 - .05, nx + 1)], r=.010, h=.004, tint=(.55, .55, .53), gloss=.6)  # snap fasteners
    if label: c = f(np.array((q.integers(nx) + .5) / nx), np.array((ny - .5) / ny)); card(a.goods, 'signs', f'tag{int(q.integers(8))}', (float(c[0]) + q.uniform(-.05, .05), float(c[1]) + .02, float(c[2]) - .002), .11, gloss=.1)

# ---- rails, pipes, cables, lamps
def rail(a, p0, p1, n=(0, 0, -1), off=.075, lamp=True, tint=BLUE, posts=None, layer='paint'):
    """A blue handrail on standoffs of bare metal, with a small lamp at every standoff. n: away from the wall"""
    p0, p1, n = (np.asarray(v, float) for v in (p0, p1, n)); d = p1 - p0; L = np.linalg.norm(d); d = d / L; s = np.cross(d, n); k = posts or max(2, round(L / 1.15) + 1); c = [(-.016, -.008), (-.013, -.013), (.013, -.013), (.016, -.008), (.016, .008), (.013, .013), (-.013, .013), (-.016, .008)]; t = np.array(c) @ np.stack([s, n]); m = len(t); nn = unit(t); P = np.concatenate([p0 + n * off + t, p1 + n * off + t]); i = np.arange(m); j = (i + 1) % m; T = np.concatenate([np.stack([i, j, m + j], 1), np.stack([i, m + j, m + i], 1)])
    f = np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]]); T = T if f @ nn[0] > 0 else T[:, ::-1]; ends = [[0, q, q + 1] for q in range(1, m - 1)]; g = a.goods; g.put(P, np.tile(nn, (2, 1)), np.stack([np.r_[np.zeros(m), np.full(m, L)] / .8, np.tile(np.arange(m) / m * .1, 2)], 1), T, layer, tint, gloss=.72 if layer == 'paint' else .5, snow=.35 if layer == 'paint' else 0.)
    for o, e in ((p0, -d), (p1, d)): Q = o + n * off + t; tr = ends if np.dot(np.cross(Q[1] - Q[0], Q[2] - Q[0]), e) > 0 else [q[::-1] for q in ends]; g.put(Q, np.tile(e, (m, 1)), np.zeros((m, 2)), tr, layer, tint, gloss=.6)
    for q in range(k):
        o = p0 + d * (.05 + (L - .1) * q / (k - 1)); g.beam(o - n * .002, o + n * (off - .010), .030, .022, 'metal', STEEL, b=.003, gloss=.6); g.beam(o - d * .034 + n * .003, o + d * .034 + n * .003, .046, .006, 'metal', STEEL, b=.002, gloss=.6)
    if lamp:  # one long strip of light on the side toward the wall. What it throws on the wall is even along the rail and gets softer away from it
        e, e2 = p0 + d * .10, p1 - d * .10; g.beam(e + n * (off - .020), e2 + n * (off - .020), .026, .012, 'plast', (.10, .10, .11), b=.002, gloss=.3); a.lens.beam(e + d * .008 + n * (off - .0285), e2 - d * .008 + n * (off - .0285), .018, .006, 'plast', (.8, .8, .8), b=.002, gloss=.4, emit=1.)
        A = a.M[-1]; T_ = A[:3, :3]; at = lambda v: (A @ np.append((e + e2) / 2 + v, 1))[:3]; l_ = L - .22; [LIGHTS.append(('rail', at(n * h_), T_ @ d, T_ @ s, -T_ @ n, l_, w_, p_, (1, 1, 1), 180)) for h_, w_, p_ in ((off - .036, .05, .75), (off * .55, .20, .48), (off * .60, .42, .28))]
def hose(g, path, r, tint=ORANGE, step=.022, seg=12, layer='plast', gloss=.35, amp=.10):
    """A ribbed hose"""
    P = curve(path, step / 2); i = np.arange(len(P)); g.tube(P, r * (1 + amp * np.where(i % 2, 1, -1)), seg, layer, tint, gloss=gloss)
def curve(path, step=.05):
    """A soft line through points"""
    P = np.asarray(path, float); Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); out = []
    for i in range(1, len(Q) - 2): n = max(1, int(np.linalg.norm(Q[i + 1] - Q[i]) / step)); t = (np.arange(n) / n)[:, None]; out.append(.5 * (2 * Q[i] + (Q[i + 1] - Q[i - 1]) * t + (2 * Q[i - 1] - 5 * Q[i] + 4 * Q[i + 1] - Q[i + 2]) * t ** 2 + (3 * Q[i] - Q[i - 1] - 3 * Q[i + 1] + Q[i + 2]) * t ** 3))
    return np.concatenate(out + [P[-1:]])
CABLES = [(.045, .045, .05), (.045, .045, .05), (.62, .61, .58), (.05, .09, .22), (.42, .40, .34), (.55, .14, .04), (.20, .20, .21)]
def cables(g, path, n=5, r=.007, wide=.016, seed=0, step=.10, ties=.45, tie=(.75, .73, .66)):
    """A bundle of cables, tied by hand"""
    q = np.random.default_rng(seed & 0xffff); P = curve(path, step); t = unit(np.gradient(P, axis=0)); u = np.where(np.abs(t[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); u = unit(np.cross(t, u)); v = np.cross(t, u); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]); pin = np.abs((L / ties) % 1 - .5) * 2
    for i in range(n): a = i * 2.4 + q.random(); b = wide * (.25 + .75 * math.sqrt((i + .4) / n)); w = 1 + .55 * (1 - pin) * np.sin(L * 5 + q.random() * 6); g.tube(P + (u * math.cos(a) + v * math.sin(a)) * (b * w)[:, None], r * q.uniform(.6, 1.25), 6, 'rubber', CABLES[int(q.integers(len(CABLES)))], gloss=.34, caps=False)
    for s in np.arange(ties / 2 * 0 + ties, L[-1], ties): i = int(np.searchsorted(L, s)); i < len(P) - 1 and g.tube([P[i] - t[i] * .008, P[i] + t[i] * .008], wide + r * 1.25, 9, 'web', tie, caps=True, gloss=.05)
def lamp(a, c, L=1.3, emit=40., colour=(1., .965, .91), down=(0, -1, 0), along=(1, 0, 0), w=.15, body=(.50, .50, .48), spread=180):
    """A flat lamp in a metal housing, with a frosted cover and a guard of two bars"""
    y = -unit(np.asarray(down, float)); x = unit(np.asarray(along, float)); z = np.cross(x, y); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, z, c; g = a.goods; A = a.M[-1] @ m; LIGHTS.append(('main', A[:3, 3] - A[:3, 1] * .024, A[:3, 0], A[:3, 2], -A[:3, 1], L, w, emit, colour, spread))
    with geo._In(a.room, m):
        g.box((0, .035, 0), (L + .07, .07, w + .05), 'paint', body, b=.012, gloss=.45); g.box((0, -.006, 0), (L, .024, w), 'plast', colour, b=.010, emit=emit, gloss=.3)
        for s in (-1, 1): g.box((s * (L / 2 + .025), -.012, 0), (.03, .05, w + .055), 'metal', STEEL, b=.004, gloss=.55); g.tube([(-L / 2, -.034, s * w * .28), (L / 2, -.034, s * w * .28)], .0045, 6, 'metal', STEEL, gloss=.6)
        g.box((L * .18, .085, 0), (.12, .035, .08), 'paint', GRAY, b=.005, gloss=.4)
def tube_lamp(a, c, L=1.3, emit=3., colour=(1., .90, .76), up=(0, 1, 0), along=(1, 0, 0), out=(0, 0, -1), r=.042):
    """A round lamp of frosted plastic that sits on a wall and shines to all sides, so that the wall is brightest right beside it. c: the wall behind its middle"""
    c, x, y, z = np.asarray(c, float), unit(np.asarray(along, float)), unit(np.asarray(up, float)), unit(np.asarray(out, float)); g = a.goods; m = c + z * .062; g.beam(c - x * (L / 2 + .02) + z * .012, c + x * (L / 2 + .02) + z * .012, .062, .024, 'paint', (.60, .595, .57), b=.004, gloss=.4) if abs(y[1]) < .5 else g.box(tuple(c + z * .012), tuple(np.abs(x * (L + .04) + y * .062 + z * .024)), 'paint', (.60, .595, .57), b=.004, gloss=.4)
    g.tube([m - x * L / 2, m + x * L / 2], r, 18, 'plast', colour, emit=emit, gloss=.3)
    for s in (-1, 1): g.tube([m + x * s * (L / 2 - .004), m + x * s * (L / 2 + .030)], r + .006, 18, 'paint', (.50, .50, .48), gloss=.45)
    for f in np.linspace(-.33, .33, 3): t = np.linspace(-1.9, 1.9, 13); g.tube(m + x * f * L + np.cos(t)[:, None] * z * (r + .012) + np.sin(t)[:, None] * y * (r + .012), .0032, 6, 'metal', STEEL, gloss=.6, caps=False)
    A = a.M[-1]; T_ = A[:3, :3]; h = lambda v: (A @ np.append(v, 1))[:3]; w = r * 1.7
    for n, k in ((y, 1.7), (-y, .9), (z, .9)): LIGHTS.append(('main', h(m + n * (r + .010)), T_ @ x, T_ @ np.cross(n, x), T_ @ n, L, w, emit * k, colour, 180))
def flat(g, o, du, dv, n, nu, nv, layer, tint=(1, 1, 1), **k):
    """A flat piece with many corners, so that light can change along it. o: one corner, du and dv: its sides, n: where it faces"""
    o, du, dv = (np.asarray(v, float) for v in (o, du, dv)); f = np.dot(np.cross(dv, du), n) > 0; g.sheet(lambda u, v: tuple(o[i] + u * du[i] + v * dv[i] for i in range(3)), nu, nv, layer, tint, flip=f, **k)
def holed(g, w, h, r, nx, ny, t=.012, layer='paint', tint=GREEN, gloss=.35, seg=16, **k):
    """A web of sheet metal with round holes and turned-in rims, from the middle, standing in x and y, seen from both sides"""
    cw, ch = w / nx, h / ny; a = np.arange(seg) / seg * 2 * math.pi + math.pi / seg; C, S = np.cos(a), np.sin(a); m = np.maximum(np.abs(C) / cw, np.abs(S) / ch) * 2; Q = np.stack([C / m, S / m], 1); R = np.stack([C, S], 1) * r; i = np.arange(seg); j = (i + 1) % seg; Z = np.zeros((seg, 1))
    for sg in (-1, 1):
        for X in range(nx):
            for Y in range(ny): c = np.array([(X + .5) * cw - w / 2, (Y + .5) * ch - h / 2, sg * t / 2]); P = np.concatenate([np.c_[Q, Z], np.c_[R * 1.12, Z], np.c_[R, Z + sg * .012]]) + c; T = np.concatenate([np.stack([i, j, seg + j], 1), np.stack([i, seg + j, seg + i], 1), np.stack([seg + i, seg + j, 2 * seg + j], 1), np.stack([seg + i, 2 * seg + j, 2 * seg + i], 1)]); T = T[:, ::-1] if (np.cross(P[T[0, 1]] - P[T[0, 0]], P[T[0, 2]] - P[T[0, 0]])[2] * sg) < 0 else T; N = np.concatenate([np.tile([0, 0, sg], (2 * seg, 1)), unit(np.c_[R / r * .7, Z + sg])]); g.put(P, N, P[:, :2] / LAY[layer][1], T, layer, tint, gloss=gloss, **k)
