# The commons: where 62 people have eaten for eleven years. The warm opposite of the hold: oak, cork, wool and lamps with shades. Built in the frame of one of the twelve sides: x along the wall, y up from the deck, z away from the middle of the ship.
# Looked at while it was built: galleys and messes of research ships. What stands still is fixed: latches on every door, a bar in front of every shelf, screws under every table.
import math, numpy as np
from kit import *
import kit, hold as h, fittings as F
P = h.P; K = h.DECK['commons']; Y, H = K['y'], K['h']; HULL, OUT, TAN, W, INNER = h.HULL, h.OUT, h.TAN, h.W, h.INNER; N = P['rooms']['commons']['n']; PI = math.pi
OAK, OAK2, PINE, CREAMW, VINYL, RUST, WOOL, TEAL, STEEL_, BRASS, CORK = (.335, .155, .058), (.215, .072, .026), (.46, .27, .12), (.76, .735, .675), (.115, .165, .205), (.42, .125, .05), (.72, .66, .53), (.06, .20, .20), (.50, .50, .485), (.46, .33, .12), (.225, .143, .088)
COVER = (.125, .160, .140)  # the hard floor: gray-green
WARM, SOFT = (1., .80, .56), (1., .93, .83); FACE = HULL + .02  # where the wall panels begin
pr = lambda n, a0=0., a1=2 * PI: np.linspace(a0, a1, n)
NOW = []
def stick(g, c, d, axis, tint, b=.005, gloss=.46, layer='wood', step=.30, **k):
    """A long thin piece of wood with corners all along it, so that the light can change from one end to the other. axis: the way it runs"""
    c, d = np.asarray(c, float), np.asarray(d, float); u, v = [i for i in range(3) if i != axis]; L = d[axis]; n = max(1, round(L / step)); hu, hv = d[u] / 2, d[v] / 2; b = min(b, hu * .7, hv * .7); S_ = [(-hu + b, -hv, 0, -1), (hu - b, -hv, 0, -1), (hu, -hv + b, 1, 0), (hu, hv - b, 1, 0), (hu - b, hv, 0, 1), (-hu + b, hv, 0, 1), (-hu, hv - b, -1, 0), (-hu, -hv + b, -1, 0)]; m = 8; t = np.linspace(-L / 2, L / 2, n + 1); P, N_, U = np.zeros((n + 1, m, 3)), np.zeros((n + 1, m, 3)), np.zeros((n + 1, m, 2)); per = np.cumsum([0] + [math.dist(S_[i][:2], S_[(i + 1) % m][:2]) for i in range(m - 1)]); o = kit.q0.random(2)
    for i, (x, y, nx, ny) in enumerate(S_): P[:, i, u], P[:, i, v], P[:, i, axis] = x, y, t; N_[:, i, u], N_[:, i, v] = nx, ny; U[:, i, 0], U[:, i, 1] = t / LAY[layer][1] + o[0], per[i] / LAY[layer][1] + o[1]
    T = [q for r in range(n) for i in range(m) for a_, b_, c_, d_ in [(r * m + i, r * m + (i + 1) % m, (r + 1) * m + (i + 1) % m, (r + 1) * m + i)] for q in ((a_, b_, c_), (a_, c_, d_))]; g.put(P + c, N_, U, T, layer, tint, gloss=gloss, **k)
    for r, sg in ((0, -1), (n, 1)): e = np.zeros(3); e[axis] = sg; g.put(P[r] + c, np.tile(e, (m, 1)), np.stack([P[r][:, u], P[r][:, v]], 1) / LAY[layer][1], [[0, i, i + 1] for i in range(1, m - 1)], layer, tint, gloss=gloss, **k)
def board(t, k=.05):
    """No board is like the one beside it: lighter or darker, more like honey or more red"""
    e = min(1, k / .05); v = kit.q0.random(); return tuple(np.clip(np.asarray(t) * (1 + kit.q0.normal() * k * 1.7) * (1 + e * (np.array([.10, .16, .10]) * (1 - v) + np.array([.02, -.17, -.26]) * v)), 0, 1))
def wood(g, c, d, tint=OAK, b=.006, gloss=.46, k=.05, **kw):
    q = sorted(d)
    if g.name.startswith('room') and q[1] <= .21 and q[2] > .4: kw.pop('skip', 0); kw.pop('grain', 0); kw.pop('snow', 0); stick(NOW[0].goods, c, d, int(np.argmax(d)), board(tint, k), b=b, gloss=gloss, **kw)
    else: g.box(c, d, 'wood', board(tint, k), b=b, gloss=gloss, **kw)
def pad(g, c, size, layer='leather', tint=VINYL, k=6., fat=.05, n=12, seam=None, turn=0, seed=0, gloss=.36, folds=.0025, uv=1., paint=None, sag=0.):
    """A cushion: a box that has been filled. c: the middle of its underside. seam: the color of the piping. paint: a color for every place on it"""
    q = np.random.default_rng(seed + 5); w, hh, d = size; H_ = np.array([w, hh, d]) / 2; ph = q.random(8) * 6.28; m = LAY[layer][1] * uv
    def f(p): r = (np.abs(p) ** k).sum(-1, keepdims=True) ** (1 / k); s = p / r; X, Y_, Z = s[..., 0], s[..., 1], s[..., 2]; e = 1 + fat * 1.6 * np.stack([(1 - Y_ ** 2) * (1 - Z ** 2) * min(1, .2 / w), (1 - X ** 2) * (1 - Z ** 2) * min(1.6, .2 / hh), (1 - X ** 2) * (1 - Y_ ** 2) * min(1, .2 / d)], -1); x = s * H_ * e; L = x[..., 0] * math.cos(ph[0]) + x[..., 2] * math.sin(ph[0]) + x[..., 1] * .5; L2 = x[..., 0] * math.cos(ph[1]) - x[..., 2] * math.sin(ph[1]) + x[..., 1] * .7; x = x + unit(s) * (folds * (np.sin(L * 19 + 2 * np.sin(L2 * 7) + ph[2]) + np.sin(L2 * 27 + ph[3]) * .6))[..., None]; x[..., 1] -= sag * (1 - X ** 2) * (1 - Z ** 2) * (Y_ > 0); return x
    y0 = -hh / 2 * .98
    with g.at((c[0], c[1] - y0, c[2]), ay=turn):
        for i, F in enumerate(cube(n)):
            P_ = f(F); P_[..., 1] = np.maximum(P_[..., 1], y0); e = 1e-3; ax = [(0, 1), (0, 1), (2, 1), (2, 1), (0, 2), (0, 2)][i]; D1, D2 = np.zeros(3), np.zeros(3); D1[ax[0]] = e; D2[ax[1]] = e; N_ = unit(np.cross(f(F + D1) - f(F - D1), f(F + D2) - f(F - D2))); out = F * [[0, 0, 1], [0, 0, 1], [1, 0, 0], [1, 0, 0], [0, 1, 0], [0, 1, 0]][i]; N_ *= np.sign((N_ * out).sum(-1, keepdims=True)); I = (np.arange(n)[:, None] * (n + 1) + np.arange(n)).reshape(-1); T = np.concatenate([np.stack([I, I + 1, I + n + 2], 1), np.stack([I, I + n + 2, I + n + 1], 1)]); Q = P_.reshape(-1, 3); g.put(Q, N_.reshape(-1, 3), np.stack([P_[..., ax[0]], P_[..., ax[1]]], -1).reshape(-1, 2) / m + q.random(2), T, layer, paint(Q) if paint else tint, gloss=gloss)
        if seam is not None:
            for sg in (-1, 1): t = pr(41); cc, ss = np.cos(t), np.sin(t); mm = np.maximum(np.abs(cc), np.abs(ss)); x = f(np.stack([cc / mm, np.full(41, sg * .985), ss / mm], -1)); x[:, 1] = np.maximum(x[:, 1], y0 + .003); g.tube(x, .0042, 6, 'web', seam, caps=False, gloss=.1)
STRIPES = lambda cols, w=.05, ax=0: (lambda P_: np.array(cols)[(np.floor(P_[:, ax] / w + 100).astype(int)) % len(cols)])
def latch(a, x, y, z, up=False):
    """The kind that has to be pulled before a door opens, as on every ship: a plate of chrome, a hook over its edge, and a knob"""
    g = a.goods; T = (.62, .62, .605); s = (.036, .084) if up else (.084, .036); o = (0, -.020) if up else (.020, 0); g.box((x, y, z - .004), (*s, .008), 'metal', T, b=.003, gloss=.84); g.tube([(x + o[0], y + o[1], z - .006), (x + o[0], y + o[1], z - .022)], [.010, .007], 14, 'metal', T, gloss=.86); g.ball((x + o[0], y + o[1], z - .029), (.0145, .0145, .010), 'metal', T, 16, 10, gloss=.9); g.box((x - o[0] * .9, y - o[1] * .9, z - .012), (.022, .030, .012) if up else (.030, .022, .012), 'metal', T, b=.003, gloss=.84)
def door(a, x, y, z, w, hh, tint=OAK, side=1, t=.022, vent=False):
    """An oak door with a latch, standing a finger in front of its frame"""
    wood(a.room, (x, y, z - t / 2), (w, hh, t), tint, b=.005, grain=1); latch(a, x + side * (w / 2 - .045), y + hh * .22, z - t); [(a.goods.box((x - side * (w / 2 - .022), y + e * hh * .34, z - t - .0015), (.040, .058, .004), 'metal', (.58, .58, .56), b=.0015, gloss=.78), a.goods.tube([(x - side * (w / 2 + .001), y + e * hh * .34 - .031, z - t - .003), (x - side * (w / 2 + .001), y + e * hh * .34 + .031, z - t - .003)], .0062, 10, 'metal', (.58, .58, .56), gloss=.8)) for e in (-1, 1)]
    if vent: [a.goods.box((x, y - hh * .30 + k * .026, z - t - .003), (w * .5, .012, .010), 'wood', OAK2, b=.003, gloss=.3) for k in range(5)]
def drawer(a, x, y, z, w, hh, tint=OAK, t=.022): wood(a.room, (x, y, z - t / 2), (w, hh, t), tint, b=.005, grain=0); latch(a, x, y + hh * .10, z - t)
def bar(a, p0, p1, r=.011, tint=BRASS, layer='metal', feet=2, n=(0, 0, 1), off=.0):
    """The rod in front of a shelf that keeps everything where it is"""
    a.goods.tube([p0, p1], r, 10, layer, tint, gloss=.66); p0, p1 = np.array(p0, float), np.array(p1, float); [a.goods.ball(tuple(p), r * 1.5, layer, tint, 12, 8, gloss=.66) for p in (p0, p1)]
def leaf(g, p, d, L, w, tint, bend=.4):
    """One leaf, seen from both sides"""
    p, d = np.asarray(p, float), unit(np.asarray(d, float)); s = unit(np.cross(d, [0.02, 1, .03])); u = np.cross(s, d); t = np.linspace(0, 1, 5); W_ = w * np.sin(np.pi * np.clip(t * .93 + .05, 0, 1)) ** .8; P_ = np.concatenate([(p + d * L * q - np.array([0, 1, 0]) * bend * L * q * q)[None] + np.stack([-s * W_[k] / 2 + u * W_[k] * .22, 0 * s, s * W_[k] / 2 + u * W_[k] * .22]) for k, q in enumerate(t)]); T = [x for k in range(4) for c in range(2) for o in [k * 3 + c] for x in ((o, o + 1, o + 4), (o, o + 4, o + 3))]; n_ = unit(u + d * bend * .5); T = np.array(T); f = np.cross(P_[T[0, 1]] - P_[T[0, 0]], P_[T[0, 2]] - P_[T[0, 0]]); T = T if f @ n_ > 0 else T[:, ::-1]; N_ = np.tile(np.stack([unit(n_ + s * .35), n_, unit(n_ - s * .35)]), (5, 1)); U = np.stack([np.tile([0, .5, 1], 5), np.repeat(t, 3)], 1)
    g.put(P_, N_, U, T, 'plast', tint, gloss=.40); g.put(P_, -N_, U, T[:, ::-1], 'plast', tuple(np.array(tint) * .8), gloss=.25)
def plant(a, c, kind, seed, k=1.):
    """0 a bush of basil, 1 long leaves that hang over the rim, 2 a small tree with round leaves"""
    q = np.random.default_rng(seed); g = a.goods; c = np.array(c, float)
    if kind == 1:
        for j in range(26): b = q.random() * 6.28; e = q.uniform(.5, 1.1); leaf(g, c + (0, .01, 0), (math.cos(b), e, math.sin(b)), q.uniform(.20, .36) * k, .022 * k, shade((.10, .24, .07), .15), bend=q.uniform(.7, 1.3))
    else:
        for j in range(9 if kind == 0 else 5):
            b = q.random() * 6.28; hh = q.uniform(.13, .24) * k * (1 if kind == 0 else 1.9); top = c + np.array([math.cos(b) * hh * .35, hh, math.sin(b) * hh * .35]); mid = c + (top - c) * .5 + q.normal(size=3) * .008; S_ = curve([c, mid, top], .03); g.tube(S_, .0024 * k * (1 if kind == 0 else 1.7), 5, 'plast', (.13, .24, .07) if kind == 0 else (.16, .10, .05), caps=False, gloss=.3)
            for p in S_[2 if kind == 0 else 3:]:
                for e in range(3): b2 = q.random() * 6.28; leaf(g, p, (math.cos(b2), q.uniform(.1, .7), math.sin(b2)), q.uniform(.035, .06) * k * (1 if kind == 0 else 1.25), .030 * k * (1 if kind == 0 else 1.4), shade((.115, .30, .055) if kind == 0 else (.07, .20, .07), .14), bend=.35)
def pot(a, c, r=.07, hh=.11, tint=(.42, .16, .075), layer='plast', gloss=.12):
    a.goods.lathe([(r * .70, 0), (r * .92, hh * .78), (r * 1.02, hh * .78), (r * 1.04, hh), (r * .93, hh), (r * .90, hh * .86), (.001, hh * .86)], 26, layer, tint, gloss=gloss, hard=(1, 2)) if False else None
    with a.at(c): a.goods.lathe([(.001, 0), (r * .70, .001), (r * .92, hh * .78), (r * 1.03, hh * .79), (r * 1.05, hh), (r * .94, hh), (r * .90, hh * .84)], 26, layer, tint, gloss=gloss); a.goods.lathe([(r * .92, hh * .84), (.001, hh * .87)][::-1], 20, 'cork', (.07, .045, .03), gloss=.05)
def volumes(a, x0, x1, y, z, seed, hh=(.18, .27), deep=.17, lean=True):
    """A row of books, their backs toward -z at z"""
    q = np.random.default_rng(seed); x = x0; g = a.goods
    while x < x1 - .02:
        i = int(q.integers(36)); w = float(q.uniform(.022, .050)); w = min(w, x1 - x); k = float(q.uniform(*hh)); c = kit.CELL['books'][f'c{i}'][:3]; e = q.uniform(0, .012); t = q.normal() * .02 if lean else 0
        if lean and q.random() < .05 and x < x1 - .12: t = -.22; x += k * .19
        with a.at((x + w / 2, y, z + e), az=t): g.box((0, k / 2, deep / 2 + .001), (w - .0015, k, deep), 'cloth', c, b=.002, gloss=.2, skip='zy'); g.box((0, k - .001, deep / 2 + .004), (w - .007, .005, deep - .012), 'card', (.62, .56, .43), b=0, gloss=0); card(g, 'books', f'b{i}', (0, k / 2, 0), w - .0015, h=k, lift=.0005, gloss=.22)
        x += w + .0008
def framed(a, name, c, w, right=(-1, 0, 0), n=(0, 0, -1), tint=OAK2, border=.016, tape=False, tilt=0., layer='art'):
    """A picture on the wall: in a frame, or only held by strips of tape"""
    u, v, cw, ch = kit.CELL[layer][name]; hh = w * ch / cw; n, r = np.asarray(n, float), unit(np.asarray(right, float)); up = np.cross(n, r); r = r * math.cos(tilt) + up * math.sin(tilt); up = np.cross(n, r); c = np.asarray(c, float); e = 0 if tape else border * 1.15; card(a.goods, layer, name, c + n * (.004 if tape else .016), w - e, n=n, right=r, h=hh - e, gloss=.10 if tape else .5, seg=2)
    if tape: [strip(a.goods, [c + r * (sx * w * .47) + up * (hh * .47) + n * .0062 - r * .022 * sx, c + r * (sx * w * .47) + up * (hh * .47 + .012) + n * .0062 + r * .022 * sx], n, .020, layer='plast', tint=(.62, .55, .36), gloss=.3, both=False, t=.0006) for sx in (-1, 1)]
    else: [a.goods.beam(c + p + n * .008, c + q_ + n * .008, border, .020, 'wood', tint, b=.003, gloss=.5) for p, q_ in ((-r * w / 2 + up * hh / 2, r * w / 2 + up * hh / 2), (-r * w / 2 - up * hh / 2, r * w / 2 - up * hh / 2), (-r * w / 2 - up * hh / 2, -r * w / 2 + up * hh / 2), (r * w / 2 - up * hh / 2, r * w / 2 + up * hh / 2))]

# ---- the room itself
def shell(a, i):
    q = np.random.default_rng(800 + i); g = a.room; R, wy = P['window']['r'], P['window']['y']; top = 2.84; ends = i in (-N, N)
    with a.side(i, Y):
        if i: g.box((0, H / 2, HULL + .24), (2 * W + .5, H, .04), 'paint', (.30, .24, .16), skip='xXyYZ', b=0)
        wood(g, (0, .05, FACE - .005), (2 * W, .10, .03), OAK2, grain=0, skip='Zy')
        n = 8; pw = 2 * W / n; mid = [-1.42, 1.42] if i == 0 else None
        for k in range(n):  # oak up to the height of a table, cream above it
            x = -W + (k + .5) * pw
            if i == 0 and abs(x) < 1.7: continue
            wood(g, (x, .505, FACE + .004), (pw - .005, .82, .022), OAK, b=.004, grain=1, k=.11, snow=0)
        for s in ((-1, 1) if i == 0 else (0,)):
            L = 2 * W if s == 0 else W - 1.66; x = s * (1.66 + L / 2); wood(g, (x, .945, FACE - .012), (L, .060, .050), OAK2, grain=0)
        m = 4; pw = 2 * W / m
        for k in range(m):
            x = -W + (k + .5) * pw
            if i == 0 and k in (1, 2): continue
            plate(g, (x, (.98 + top) / 2, FACE + .012), pw - .004, top - .98, t=.012, r=.004, b=.002, tint=shade(CREAMW, .012), gloss=.30, snow=.05); k and wood(g, (x - pw / 2, (.98 + top) / 2, FACE - .003), (.050, top - .98, .018), OAK2, grain=1)
        if i == 0: [wood(g, (s * W / 2, (.98 + top) / 2, FACE - .003), (.050, top - .98, .018), OAK2, grain=1) for s in (-1, 1)]; window(a, R, wy, top)
        # under the ceiling: a trough of oak all the way round with a warm light in it, so that the wall ends in light and not in a gap
        wood(g, (0, top + .010, HULL - .055), (2 * W, .020, .19), OAK2, grain=0); wood(g, (0, top + .045, HULL - .150), (2 * W, .100, .020), OAK, grain=0, b=.005); g.box((0, (top + H) / 2, FACE + .012), (2 * W, H - top, .02), 'paint', CREAMW, b=0, skip='Z'); a.goods.box((0, top + .030, HULL - .06), (2 * W - .5, .012, .04), 'plast', SOFT, b=.003, emit=1.4)
        M = a.M[-1]; kit.LIGHTS.append(('main', (M @ [0, top + .052, HULL - .06, 1])[:3], M[:3, 0], M[:3, 2], M[:3, 1], 2 * W - .5, .05, 46., SOFT, 178))
        floor(a, i, q); ceiling(a, i, q)
    with a.at((0, Y, 0), ay=(i + .5) * T30): corner(a, i)
    if i == -N:
        with a.at((0, Y, 0), ay=(i - .5) * T30): corner(a, i - 1)
def corner(a, i):
    """Where two sides meet: a broad post of oak, and a beam under the ceiling to the wall of the shaft"""
    z0 = HULL / math.cos(PI / 12); g = a.room; inner = -N <= i < N; wood(g, (0, H / 2, z0 - .035), (.26, H, .05), OAK, grain=1, b=.010, skip='yY'); bolts(a.goods, [(s * .10, y, z0 - .060) for s in (-1, 1) for y in np.arange(.2, H, .52)], r=.009, tint=BRASS)
    if inner: z1 = OUT / math.cos(PI / 12); wood(g, (0, H - .07, (z0 + z1) / 2), (.12, .14, z0 - z1), OAK, grain=2, b=.010, skip='Y'); rail(a, (0, .72, z0 - .058), (0, 1.62, z0 - .058), tint=OAK2, layer='wood')
def floor(a, i, q):
    """A hard gray-green covering with specks in it, in broad sheets whose joints one only sees from near. Tiles in the galley, cork where one sits"""
    g = a.room; D0, D1 = OUT, HULL + .03; galley = i == -N; pts = lambda z0, z1, e=0.: [(-z1 * TAN + e, 0, z1), (z1 * TAN - e, 0, z1), (z0 * TAN - e, 0, z0), (-z0 * TAN + e, 0, z0)]; ax = ((1, 0, 0), (0, 0, 1))
    zs = [D0, 9.15, D1] if galley else [D0, 6.6, 8.15, D1] if i == 0 else [D0, 6.6, 9.4, D1]
    for r, (z0, z1) in enumerate(zip(zs, zs[1:])): t = 'tile' if galley and r else 'cork' if i == 0 and r == 2 else 'cover'; g.poly(pts(z0, z1), 'coat' if t == 'tile' else 'cork', (.155, .062, .040) if t == 'tile' else shade(CORK if t == 'cork' else COVER, .012), n=(0, 1, 0), axes=ax, off=q.random(2), gloss=.40 if t != 'cork' else .30, snow=.30 if t == 'tile' else 0.)
    if i == 0: z = 8.15; a.goods.beam((-z * TAN, .001, z), (z * TAN, .001, z), .040, .006, 'metal', BRASS, b=.001, gloss=.6); [a.goods.beam((s * z * TAN, .001, z), (s * D1 * TAN, .001, D1), .040, .006, 'metal', BRASS, b=.001, gloss=.6) for s in (-1, 1)]
    if i > 0:  # cork under the long tables, let into a rim of brass
        x0, x1, z0, z1 = (-1.42, 1.82, 7.52, 9.78) if i == 1 else (-1.62, 1.62, 7.47, 9.73); g.box(((x0 + x1) / 2, .002, (z0 + z1) / 2), (x1 - x0, .008, z1 - z0), 'cork', CORK, b=.001, gloss=.30, skip='y'); [a.goods.beam(p, q_, .034, .010, 'metal', BRASS, b=.002, gloss=.6) for p, q_ in (((x0, .002, z0), (x1, .002, z0)), ((x0, .002, z1), (x1, .002, z1)), ((x0, .002, z0), (x0, .002, z1)), ((x1, .002, z0), (x1, .002, z1)))]
    if galley: z = 9.15; g.poly([(-z * TAN, .003, z + .05), (z * TAN, .003, z + .05), (z * TAN, .003, z - .05), (-z * TAN, .003, z - .05)], 'metal', BRASS, n=(0, 1, 0), axes=ax, gloss=.6)
    for _ in range(1): z = q.uniform(5, 10.5); x = q.uniform(-1, 1) * z * TAN * .8; card(a.ink, 'dirt', f'd{[2, 10][int(q.integers(2))]}', (x, 0, z), q.uniform(.6, 1.3), n=(0, 1, 0), right=(math.cos(q.random() * 6), 0, math.sin(q.random() * 6)), tint=(.055, .062, .054), gloss=.05, h=q.uniform(.5, 1.0), lift=.0018, seg=3)
def ceiling(a, i, q):
    g = a.room; top = H - .012; pts = lambda z0, z1: [(-z1 * TAN, top, z1), (z1 * TAN, top, z1), (z0 * TAN, top, z0), (-z0 * TAN, top, z0)][::-1]
    for z0, z1 in ((OUT - .05, 6.4), (6.4, 9.2), (9.2, HULL + .03)): g.poly(pts(z0, z1), 'paint', shade((.80, .785, .74), .008), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), off=q.random(2), gloss=.25)
    for z in (6.4, 9.2): wood(g, (0, H - .025, z), (2 * z * TAN, .035, .07), OAK2, grain=0, b=.005)
    z = 5.25; lamp(a, (0, H - .075, z), 1.1, 105., SOFT, w=.12, body=(.60, .56, .47), spread=160)
    for s in (-1, 1):  # round lamps let into the ceiling, turned a little toward the wall
        x, z = s * (1.35 if i else 1.95), 10.75; t = pr(33); a.goods.tube([(x, H - .010, z), (x, H - .034, z)], [.135, .125], 30, 'metal', BRASS, gloss=.6); a.goods.tube([(x, H - .030, z), (x, H - .037, z)], .100, 30, 'plast', SOFT, emit=1.6); M = a.M[-1]; kit.LIGHTS.append(('main', (M @ [x, H - .045, z, 1])[:3], M[:3, 0], unit(M[:3, 2] + M[:3, 1] * .6), unit(-M[:3, 1] + M[:3, 2] * .6), .18, .18, 150. if i else 60., SOFT, 172))
    for s in (-1, 1): a.goods.tube([(s * 1.05, H - .02, 7.4), (s * 1.05, H - .045, 7.4)], [.10, .085], 22, 'paint', (.62, .59, .51), gloss=.35); [a.goods.tube([(s * 1.05 + math.cos(t) * .05, H - .0455, 7.4 + math.sin(t) * .05), (s * 1.05 + math.cos(t) * .05, H - .047, 7.4 + math.sin(t) * .05)], .010, 8, 'plast', (.03, .03, .03), gloss=.1) for t in pr(7)[:-1]]  # where the air comes in
def window(a, R, wy, top):
    """The round window: a wall with a hole, a deep ring, and glass at its end. The stars behind it are made in the game (outside.js)"""
    g = a.room; w2 = W / 2; y0, y1 = .10, top; t = np.sort(np.r_[np.arange(64) / 64 * 2 * PI, [math.atan2(y_ - wy, x_) % (2 * PI) for x_ in (-w2, w2) for y_ in (y0, y1)]]); n_ = len(t); c, s = np.cos(t), np.sin(t); up, dn = y1 - wy, wy - y0; m = np.maximum(np.abs(c) / w2, np.where(s > 0, s / up, -s / dn)); Q = np.stack([c / m, s / m], 1); C_ = np.stack([c, s], 1) * (R + .03); o = np.array([0, wy]); z = FACE; Z = np.full((n_, 1), z); j = np.arange(n_); k = (j + 1) % n_
    g.put(np.r_[np.c_[Q + o, Z], np.c_[C_ + o, Z]], np.tile([0, 0, -1.], (2 * n_, 1)), np.r_[Q, C_], np.concatenate([np.stack([j, k, n_ + k], 1), np.stack([j, n_ + k, n_ + j], 1)]), 'paint', CREAMW, gloss=.30)
    ring = lambda r, z_, th=pr(97): np.stack([r * np.cos(th), wy + r * np.sin(th), np.full(len(th), z_)], 1); b = pr(97)
    prof = [(R + .135, FACE), (R + .135, FACE - .030), (R + .125, FACE - .040), (R + .030, FACE - .040), (R + .012, FACE - .030), (R + .012, FACE + .10)]; row = [ring(r, z_) for r, z_ in prof]; nn = [(1, 0), (.7, -.7), (0, -1), (-.3, -1), (-1, -.3), (-1, 0)]
    for q0_, q1_, n0, n1 in zip(row, row[1:], nn, nn[1:]): f = lambda n: unit(np.stack([n[0] * np.cos(b), n[0] * np.sin(b), np.full(97, float(n[1]))], 1)); i_ = np.arange(96); L = b * R; T = np.concatenate([np.stack([i_, i_ + 1, 97 + i_ + 1], 1), np.stack([i_, 97 + i_ + 1, 97 + i_], 1)]); a.goods.put(np.r_[q0_, q1_], np.r_[f(n0), f(n1)], np.r_[np.c_[L, np.zeros(97)], np.c_[L, np.full(97, .1)]] / LAY['wood'][1], T, 'wood', OAK2, gloss=.55)
    deep = [(R + .012, FACE + .10), (R, FACE + .10), (R, FACE + .34), (R - .035, FACE + .345), (R - .035, FACE + .40)]
    for (r0, z0), (r1, z1) in zip(deep, deep[1:]): d = np.array([z1 - z0, r0 - r1]); d = d / np.linalg.norm(d); n1 = np.stack([-d[0] * np.cos(b), -d[0] * np.sin(b), np.full(97, -d[1])], 1); i_ = np.arange(96); T = np.concatenate([np.stack([i_, i_ + 1, 97 + i_ + 1], 1), np.stack([i_, 97 + i_ + 1, 97 + i_], 1)]); a.goods.put(np.r_[ring(r0, z0), ring(r1, z1)], np.tile(n1, (2, 1)), np.r_[np.c_[b * R, np.full(97, z0)], np.c_[b * R, np.full(97, z1)]], T, 'paint' if r1 > R - .02 else 'rubber', (.50, .49, .45) if r1 > R - .02 else DARK, gloss=.35, snow=.15)
    bolts(a.goods, [(math.cos(v) * (R + .085), wy + math.sin(v) * (R + .085), FACE - .040) for v in pr(25)[:-1]], r=.012, h=.005, tint=BRASS, gloss=.7); a.goods.tube(ring(R - .02, FACE + .335), .012, 8, 'rubber', DARK, caps=False, gloss=.3)

# ---- lamps with shades
def pendant(a, x, y, z, r=.17, tint=RUST, power=330., colour=WARM, up=0.):
    """An enamel shade on a stiff rod: whatever hangs loose would swing when the engines rest"""
    g = a.goods; H = K['h'] - up
    with a.at((x, y, z)): prof = [(.030, .150), (.036, .135), (.050, .118), (r * .62, .085), (r * .90, .035), (r, .0)]; g.lathe(prof[::-1], 36, 'plast', tint, gloss=.62); g.lathe([(p[0] - .004, p[1] - .003) for p in prof], 36, 'plast', (.80, .76, .66), gloss=.4, emit=0); g.tube([(0, .145, 0), (0, H - y - .05, 0)], .009, 10, 'metal', BRASS, gloss=.6); g.tube([(0, H - y - .055, 0), (0, H - y - .015, 0)], [.045, .055], 20, 'metal', BRASS, gloss=.6); g.ball((0, .052, 0), .042, 'plast', (1., .80, .52), 20, 14, emit=1.7); g.tube(np.stack([r * np.cos(pr(37)), 0 * pr(37), r * np.sin(pr(37))], 1), .0035, 6, 'plast', tuple(np.array(tint) * .7), caps=False, gloss=.6)
    M = a.M[-1]; kit.LIGHTS.append(('main', (M @ [x, y + .018, z, 1])[:3], M[:3, 0], M[:3, 2], -M[:3, 1], .13, .13, power, colour, 165))
# ---- the galley
def counter(a, s, seed):
    """Along the wall: oak fronts under a top of steel, a sink, a stove with a rail round it, and a hood"""
    w, hh, d = s; g = a.room; go = a.goods; zf = -d / 2 + .03; wood(g, (0, (hh - .04) / 2 + .04, .02), (w, hh - .10, d - .06), OAK2, grain=0, skip='yYZ'); g.box((0, .05, -.0), (w - .02, .10, d - .16), 'rubber', DARK, b=.004, skip='yYZ')
    x0 = -w / 2; units = [('door', .50), ('door', .50), ('sink', .90), ('drawers', .55), ('stove', .95), ('drawers', .55), ('door', .52), ('door', .53)]
    for k, (u, uw) in enumerate(units):
        x = x0 + uw / 2
        if u == 'door': door(a, x, .47, zf, uw - .016, .68, side=1 if k % 2 else -1)
        elif u == 'sink': [door(a, x + e * uw / 4, .47, zf, uw / 2 - .012, .68, side=-e, vent=True) for e in (-1, 1)]; X = x
        elif u == 'drawers': [drawer(a, x, y, zf, uw - .016, e) for y, e in ((.745, .13), (.575, .19), (.31, .32))]
        else: stove(a, x, uw, hh, d); XS = x
        x0 += uw
    # the top of steel, with the hole for the sink
    top = lambda x1, x2, z1=-d / 2 - .012, z2=d / 2: g.box(((x1 + x2) / 2, hh - .018, (z1 + z2) / 2), (x2 - x1, .036, z2 - z1), 'metal', STEEL_, b=.005, gloss=.62, grain=0); a0, b0 = X - .30, X + .30; top(-w / 2, a0); top(b0, XS - .475); top(XS + .475, w / 2); top(a0, b0, -d / 2 - .012, -d / 2 + .10); top(a0, b0, d / 2 - .14, d / 2)
    z1, z2 = -d / 2 + .10, d / 2 - .14; [flat(go, o, u, v, n, 6, 5, 'metal', (.46, .46, .45), gloss=.6) for o, u, v, n in (((a0, hh - .24, z1), (b0 - a0, 0, 0), (0, 0, z2 - z1), (0, 1, 0)), ((a0, hh - .24, z1), (0, 0, z2 - z1), (0, .23, 0), (1, 0, 0)), ((b0, hh - .24, z1), (0, 0, z2 - z1), (0, .23, 0), (-1, 0, 0)), ((a0, hh - .24, z2), (b0 - a0, 0, 0), (0, .23, 0), (0, 0, -1)), ((a0, hh - .24, z1), (b0 - a0, 0, 0), (0, .23, 0), (0, 0, 1)))]; go.tube([(X, hh - .2395, (z1 + z2) / 2), (X, hh - .236, (z1 + z2) / 2)], .036, 20, 'metal', (.3, .3, .3), gloss=.6)
    t = pr(17, 0, PI); go.tube(np.r_[[[X, hh, d / 2 - .075], [X, hh + .42, d / 2 - .075]], np.stack([0 * t + X, hh + .42 + .085 * np.sin(t), d / 2 - .16 + .085 * np.cos(t)], 1)[1:], [[X, hh + .35, d / 2 - .245]]], .013, 14, 'metal', (.62, .62, .60), gloss=.88); go.tube([(X, hh, d / 2 - .075), (X, hh + .05, d / 2 - .075)], .024, 18, 'metal', (.62, .62, .60), gloss=.88); [(go.tube([(X + e * .09, hh, d / 2 - .075), (X + e * .09, hh + .055, d / 2 - .075)], .017, 14, 'metal', (.62, .62, .60), gloss=.88), go.beam((X + e * .09, hh + .058, d / 2 - .075), (X + e * .15, hh + .066, d / 2 - .10), .016, .010, 'metal', (.62, .62, .60), gloss=.88, b=.003), go.tube([(X + e * .09, hh + .064, d / 2 - .075), (X + e * .09, hh + .067, d / 2 - .075)], .008, 10, 'plast', c, gloss=.5)) for e, c in ((-1, (.05, .15, .5)), (1, (.55, .04, .03)))]
    # the wall behind it: steel, and a rail with hooks
    g.box((0, hh + .32, d / 2 - .010), (w, .64, .012), 'metal', (.44, .44, .43), b=.002, gloss=.50, grain=0, skip='Z'); bar(a, (-w / 2 + .1, hh + .46, d / 2 - .055), (X - .45 + .9, hh + .46, d / 2 - .055), .008, STEEL_); bar(a, (XS + .55, hh + .46, d / 2 - .055), (w / 2 - .1, hh + .46, d / 2 - .055), .008, STEEL_)
    q = np.random.default_rng(seed)
    for k, x in enumerate(np.linspace(XS + .62, w / 2 - .20, 6)):  # ladles, a sieve, a whisk
        L = q.uniform(.24, .30); y = hh + .455; z = d / 2 - .07; go.tube(np.stack([0 * pr(9) + x, y + .012 * np.sin(pr(9, -PI / 2, PI)), z + .012 * np.cos(pr(9, -PI / 2, PI))], 1), .0028, 6, 'metal', STEEL_, gloss=.7); go.tube([(x, y - .01, z), (x, y - L, z - .004)], [.004, .0055], 8, 'metal' if k % 3 else 'wood', STEEL_ if k % 3 else OAK, gloss=.7); [go.ball((x, y - L - .02, z - .015), (.040, .022, .034), 'metal', STEEL_, 18, 10, gloss=.75), go.box((x, y - L - .035, z - .006), (.055, .085, .003), 'metal', STEEL_, b=.001, gloss=.7), go.ball((x, y - L - .03, z - .02), (.052, .052, .022), 'metal', (.4, .4, .39), 18, 10, gloss=.6)][k % 3]
    # fixed on the top: a board with a loaf, a rack with plates, and the row of nine jars on the shelf above
    x = -w / 2 + .48; wood(go, (x, hh + .016, -.02), (.46, .030, .28), PINE, grain=0); [go.box((x + e * .235, hh + .012, -.02), (.018, .03, .16), 'metal', STEEL_, b=.003, gloss=.6) for e in (-1, 1)]; loaf(a, (x - .02, hh + .031, -.02))
    x = w / 2 - .62; [go.tube([(x + k * .034, hh + .005, -.06), (x + k * .034, hh + .13, .02), (x + k * .034, hh + .005, .12)], .003, 6, 'metal', STEEL_, gloss=.7, caps=False) for k in range(-5, 6)]; [go.beam((x - .19, hh + .008, z), (x + .19, hh + .008, z), .012, .010, 'metal', STEEL_, gloss=.7, b=.002) for z in (-.06, .12)]
    for k in range(8):
        with a.at((x - .15 + k * .036, hh + .125, .03), az=PI / 2, ay=0): go.lathe([(.001, -.004), (.066, -.004), (.112, .008), (.110, .011), (.064, .001), (.001, .001)], 32, 'plast', [(.60, .575, .51), (.60, .575, .51), (.10, .20, .26)][k % 3], gloss=.75)
def loaf(a, c, L=.26):
    with a.at(c, ay=.12): paint = lambda P_: np.where((P_[:, 1:2] > .085), [[.42, .20, .065]], [[.30, .125, .035]]) * (1 + .25 * np.sin(P_[:, :1] * 70)); pad(a.goods, (0, 0, 0), (L, .115, .125), 'cork', k=2.8, fat=.10, n=12, gloss=.12, folds=.0035, paint=paint, uv=1.3); [a.goods.tube(curve([(x - .02, .102, -.045), (x, .1185, 0), (x + .02, .102, .045)], .015), .0055, 6, 'cork', (.52, .30, .12), gloss=.05) for x in (-.07, 0, .07)]
def stove(a, x, w, hh, d):
    """Black iron and steel. The rail round the top keeps the pots where they are"""
    g, go = a.room, a.goods; zf = -d / 2 + .012; g.box((x, hh / 2 + .02, .01), (w - .012, hh - .06, d - .05), 'paint', (.032, .033, .035), b=.006, gloss=.5, skip='yZ', snow=.25); g.box((x, hh - .012, 0), (w - .01, .030, d), 'metal', (.36, .36, .355), b=.006, gloss=.55, grain=0)
    plate(g, (x, .40, zf + .010), w - .12, .46, t=.022, r=.03, b=.005, tint=(.045, .046, .05), gloss=.6, snow=.3); go.box((x, .42, zf - .013), (w - .34, .22, .004), 'plast', (.012, .010, .010), b=.001, gloss=.95); go.tube([(x - w * .34, .605, zf - .055), (x + w * .34, .605, zf - .055)], .012, 12, 'metal', STEEL_, gloss=.8); [go.tube([(x + e * w * .32, .605, zf - .01), (x + e * w * .32, .605, zf - .055)], .008, 8, 'metal', STEEL_, gloss=.8) for e in (-1, 1)]
    plate(g, (x, .755, zf + .006), w - .06, .13, t=.012, r=.012, b=.003, tint=(.40, .40, .39), layer='metal', gloss=.6); [(go.tube([(x + k * .125, .755, zf - .006), (x + k * .125, .755, zf - .034)], [.026, .021], 18, 'plast', (.03, .03, .032), gloss=.5), go.box((x + k * .125, .769, zf - .0345), (.004, .016, .002), 'plast', (.6, .57, .5), b=0)) for k in (-3, -2, -1, 1, 2, 3)]; go.tube([(x, .755, zf - .006), (x, .755, zf - .012)], .034, 24, 'plast', (.62, .60, .54), gloss=.8)
    for sx in (-1, 1):
        for z in (-.16, .15): go.tube([(x + sx * .22, hh + .003, z), (x + sx * .22, hh + .013, z)], [.115, .110], 32, 'metal', (.05, .05, .052), gloss=.35); go.tube(np.stack([x + sx * .22 + .07 * np.cos(pr(33)), 0 * pr(33) + hh + .0145, z + .07 * np.sin(pr(33))], 1), .003, 6, 'metal', (.10, .10, .10), caps=False, gloss=.3)
    y = hh + .075; e = .035; R_ = [(x - w / 2 + e, y, d / 2 - .06), (x - w / 2 + e, y, -d / 2 + .02), (x + w / 2 - e, y, -d / 2 + .02), (x + w / 2 - e, y, d / 2 - .06)]; [go.tube([p, q_], .010, 10, 'metal', STEEL_, gloss=.8) for p, q_ in zip(R_, R_[1:])]; [go.tube([(p[0], hh, p[2]), (p[0], y, p[2])], .009, 8, 'metal', STEEL_, gloss=.8) for p in R_]; [go.tube([(x + k, y, -d / 2 + .02), (x + k, y, d / 2 - .06)], .005, 6, 'metal', STEEL_, gloss=.7) for k in (-.0,)]
    kettle(a, (x + .22, hh + .014, -.16)); stewpot(a, (x - .22, hh + .014, -.14), .125, .19, (.44, .44, .43)); stewpot(a, (x - .21, hh + .014, .16), .095, .13, RUST, 'plast'); skillet(a, (x + .22, hh + .014, .16))
def stewpot(a, c, r, hh, tint, layer='metal', lid=True):
    with a.at(c): g = a.goods; gl = .72; g.lathe([(.001, 0), (r * .96, .001), (r, .012), (r, hh), (r * 1.03, hh + .004), (r * .97, hh + .004)], 36, layer, tint, gloss=gl); [g.tube(np.stack([e * (r + .030 * np.sin(pr(11, 0, PI))), 0 * pr(11) + hh * .72, .045 * np.cos(pr(11, 0, PI))], 1), .007, 8, layer, tuple(np.array(tint) * .8), gloss=gl) for e in (-1, 1)]; lid and (g.lathe([(r * 1.02, hh + .004), (r * 1.0, hh + .012), (r * .6, hh + .028), (.020, hh + .034), (.016, hh + .048), (.024, hh + .058), (.001, hh + .062)], 36, layer, tint, gloss=gl))
def kettle(a, c):
    with a.at(c, ay=-.6): g = a.goods; T = (.055, .15, .15); g.lathe([(.001, 0), (.098, .001), (.108, .012), (.112, .05), (.098, .105), (.060, .138), (.030, .146), (.030, .152), (.014, .156), (.014, .172), (.001, .176)], 36, 'plast', T, gloss=.78); g.tube(curve([(.095, .055, 0), (.135, .085, 0), (.165, .125, 0)], .02), np.linspace(.024, .012, len(curve([(.095, .055, 0), (.135, .085, 0), (.165, .125, 0)], .02))), 14, 'plast', T, gloss=.78); t = pr(15, .12 * PI, .88 * PI); g.tube(np.stack([.095 * np.cos(t), .10 + .125 * np.sin(t), 0 * t], 1), .0075, 10, 'wood', OAK2, gloss=.5)
def skillet(a, c):
    with a.at(c): g = a.goods; g.lathe([(.001, 0), (.085, .001), (.115, .035), (.117, .038), (.112, .036), (.082, .007), (.001, .006)], 36, 'metal', (.045, .045, .047), gloss=.45); g.beam((-.11, .034, 0), (-.27, .050, .02), .024, .010, 'metal', (.045, .045, .047), gloss=.45, b=.004)
MUGS = [((.58, .565, .52), 0), ((.055, .10, .21), 1), ((.44, .16, .06), 2), ((.10, .24, .17), 3), ((.60, .42, .10), 0), ((.05, .05, .055), 2), ((.34, .06, .05), 1), ((.42, .50, .52), 3), ((.60, .50, .36), 2), ((.12, .19, .30), 0)]
def cup(a, c, tint, kind, ay=0.):
    """A mug hanging by its handle. Everybody has bent, wound or carved a handle of their own"""
    with a.at(c, ay=ay): g = a.goods; g.lathe([(.001, -.096), (.034, -.096), (.0405, -.090), (.042, 0), (.0392, .001), (.037, -.086), (.001, -.088)], 26, 'plast', tint, gloss=.75); t = pr(13, -PI / 2, PI / 2); [lambda: g.tube(np.stack([.039 + .029 * np.cos(t), -.046 + .028 * np.sin(t), 0 * t], 1), .0058, 8, 'plast', tint, gloss=.75), lambda: g.tube([(.038, -.016, 0), (.072, -.016, 0), (.072, -.078, 0), (.038, -.078, 0)], .0050, 8, 'metal', BRASS, gloss=.7), lambda: g.tube(np.stack([.039 + .031 * np.cos(t), -.046 + .032 * np.sin(t), 0 * t], 1), .0085 + .0012 * np.cos(np.arange(13) * PI), 8, 'web', (.55, .44, .28), gloss=.1), lambda: g.beam((.072, -.012, 0), (.072, -.082, 0), .014, .020, 'wood', OAK, gloss=.5, b=.004) or [g.tube([(.038, y, 0), (.066, y, 0)], .0045, 8, 'metal', STEEL_, gloss=.7) for y in (-.022, -.072)]][kind]()
def cupboard(a, s, seed):
    """Above the counter: doors on both sides of the hood, open shelves over the sink with jars and bowls behind brass rods"""
    w, hh, d = s; g, go = a.room, a.goods; zf = -d / 2; XS = -w / 2 + .50 + .50 + .90 + .55 + .475; q = np.random.default_rng(seed)
    x0, x1 = -w / 2, XS - .52  # the open part
    for x in (x0 + .012, (x0 + x1) / 2, x1 - .012): wood(g, (x, hh / 2, 0), (.024, hh, d), OAK, grain=1)
    for y in (.012, hh * .52, hh - .012): wood(g, ((x0 + x1) / 2, y, 0), (x1 - x0 - .03, .024, d), OAK, grain=0)
    g.box(((x0 + x1) / 2, hh / 2, d / 2 - .008), (x1 - x0, hh, .012), 'wood', OAK2, b=0, grain=0, gloss=.3)
    for y in (.095, hh * .52 + .095): [bar(a, (u + .02, y, zf + .016), (v - .02, y, zf + .016), .006) for u, v in ((x0 + .012, (x0 + x1) / 2), ((x0 + x1) / 2, x1 - .012))]
    for k in range(9): x = x0 + .115 + k * (x1 - x0 - .23) / 8; jar(a, (x, .024, -.03), k, q)
    m = (x0 + x1) / 2
    for k in range(3):
        for j in range(4 - k % 2): bowl_(a, (x0 + .16 + k * .27, hh * .52 + .012 + j * .022, -.02), .098 - .010 * (k == 1), [(.25, .36, .37), (.58, .55, .47), (.42, .16, .07)][k])
    for k in range(3): x = m + .13 + k * .26; [bowl_(a, (x, hh * .52 + .012 + j * .010, -.02), .118, (.60, .575, .51), flat_=True) for j in range(7 - 2 * k)] if k < 2 else basket(a, (x + .02, hh * .52 + .012, -.01), q)
    for k in range(10): c, kd = MUGS[k]; x = x0 + .13 + k * (x1 - x0 - .24) / 9; go.tube(np.stack([0 * pr(9) + x, -.030 + .013 * np.sin(pr(9, -PI / 2, PI)), .085 + .013 * np.cos(pr(9, -PI / 2, PI))], 1), .003, 6, 'metal', BRASS, gloss=.7); go.tube([(x, 0, .085), (x, -.018, .085)], .003, 6, 'metal', BRASS, gloss=.7); hang(a, (x, -.040, .085), c, kd)
    # the hood
    hx, hy = XS, .02; go.lathe([(.001, 0), (.001, .001)], 4, 'metal', STEEL_) if False else None; T_ = STEEL_; b0, b1 = .50, .16; V = np.array([(-b0, hy - .05, -d / 2 - .22), (b0, hy - .05, -d / 2 - .22), (b0, hy - .05, d / 2), (-b0, hy - .05, d / 2), (-b0, hy + .02, -d / 2 - .22), (b0, hy + .02, -d / 2 - .22), (b0, hy + .02, d / 2), (-b0, hy + .02, d / 2), (-b1, hy + .34, -.10), (b1, hy + .34, -.10), (b1, hy + .34, d / 2), (-b1, hy + .34, d / 2)]) + (hx, 0, 0)
    for f in ((0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (4, 5, 9, 8), (5, 6, 10, 9), (7, 4, 8, 11)): p = V[list(f)]; n = unit(np.cross(p[1] - p[0], p[2] - p[0])); n = n if n @ (p.mean(0) - V.mean(0)) > 0 else -n; g.poly(p if np.cross(p[1] - p[0], p[2] - p[0]) @ n > 0 else p[::-1], 'metal', T_, n=n, gloss=.62)
    g.poly(V[[3, 2, 1, 0]] + (0, .012, 0), 'metal', (.20, .20, .20), n=(0, -1, 0), gloss=.3); g.box((hx, hy + .34 + (H - 1.5 - hy - .34) / 2, .05), (.30, H - 1.5 - hy - .34, .28), 'metal', T_, b=.006, gloss=.6, skip='yY'); go.box((hx, hy - .040, -.16), (.55, .012, .09), 'plast', SOFT, b=.004, emit=1.5); M = a.M[-1]; kit.LIGHTS.append(('main', (M @ [hx, hy - .055, -.16, 1])[:3], M[:3, 0], M[:3, 2], -M[:3, 1], .55, .09, 95., SOFT, 165)); card(go, 'signs', 'list2', (hx - .33, hy + .12, -.36), .001)
    for y in (hh - .030, hh * .52 - .018): go.box((m, y, zf + .035), (x1 - x0 - .08, .010, .022), 'plast', SOFT, b=.003, emit=1.3); kit.LIGHTS.append(('main', (M @ [m, y - .010, zf + .035, 1])[:3], M[:3, 0], M[:3, 2], unit(-M[:3, 1] + M[:3, 2] * .8), x1 - x0 - .10, .022, 42., SOFT, 170))
    # doors on the other side, and a strip of light under all of it
    u = XS + .52; n = 2; dw = (w / 2 - u) / n; g.box(((u + w / 2) / 2, hh / 2, .012), (w / 2 - u, hh, d - .024), 'wood', OAK2, b=.003, grain=0, skip='Z'); [door(a, u + (k + .5) * dw, hh / 2, zf + .024, dw - .014, hh - .02, side=1 if k == 0 else -1) for k in range(n)]
    for x_, L in (((x0 + x1) / 2, x1 - x0 - .3), ((u + w / 2) / 2, w / 2 - u - .2)): go.box((x_, -.012, zf + .055), (L, .020, .045), 'plast', SOFT, b=.005, emit=1.4); kit.LIGHTS.append(('main', (M @ [x_, -.030, zf + .055, 1])[:3], M[:3, 0], M[:3, 2], unit(-M[:3, 1] + M[:3, 2] * .5), L, .045, 46., SOFT, 170))
def hang(a, c, tint, kind):
    with a.at((c[0], c[1], c[2]), ay=1.15, az=1.15):
        with a.at((-.066, .046, 0)): cup(a, (0, 0, 0), tint, kind)
def jar(a, c, k, q):
    with a.at(c): g = a.goods; F = [(.30, .13, .05), (.62, .58, .48), (.66, .62, .53), (.50, .38, .20), (.26, .20, .08), (.50, .26, .10), (.68, .67, .64), (.07, .045, .03), (.64, .60, .53)][k]; g.lathe([(.001, 0), (.050, .001), (.056, .008), (.056, .170), (.048, .186), (.048, .196)], 28, 'plast', (.22, .25, .24), gloss=.93); g.lathe([(.0565, .012), (.0565, .012 + .150 * q.uniform(.7, 1.))], 28, 'cork' if k in (0, 3, 4, 7) else 'coat', F, gloss=.7); g.lathe([(.052, .194), (.054, .198), (.054, .222), (.050, .226), (.001, .227)], 28, 'cork', (.42, .27, .15), gloss=.1); card(g, 'books', f'j{k}', (0, .092, -.0575), .088, gloss=.15, lift=.0016)
def bowl_(a, c, r, tint, flat_=False):
    with a.at(c): k = r / .075; a.goods.lathe([(.001, 0), (.034 * k, 0), (.036 * k, .004), (.058 * k, .012 if flat_ else .020 * k), (.0745 * k, .017 if flat_ else .056 * k), (.0735 * k, .019 if flat_ else .058 * k), (.055 * k, .015 if flat_ else .025 * k), (.001, .006)], 30, 'plast', tint, gloss=.74)
def basket(a, c, q):
    """A bowl of wood full of onions under a net"""
    with a.at(c): a.goods.lathe([(.001, 0), (.075, .001), (.115, .06), (.120, .075), (.114, .076), (.07, .01), (.001, .008)], 30, 'wood', OAK, gloss=.4); [a.goods.ball((.055 * math.cos(b) * (k < 6), .065 + .035 * (k >= 6), .055 * math.sin(b) * (k < 6)), (.036, .033, .036), 'plast', shade((.50, .22, .07), .12), 16, 12, gloss=.55) for k, b in enumerate(np.r_[pr(7)[:-1], 0])]
def fridge(a, s, seed):
    """Steel, tall, with a handle one can hang on to. On its door hangs what Juno drew"""
    w, hh, d = s; g, go = a.room, a.goods; g.box((0, hh / 2, .01), (w, hh, d - .02), 'metal', (.43, .43, .42), b=.012, gloss=.52, grain=1, skip='yZ'); [plate(g, (0, y, -d / 2 + .012), w - .03, k, t=.030, r=.02, b=.008, tint=(.47, .47, .46), layer='metal', gloss=.58) for y, k in ((.42, .74), (1.44, 1.24))]
    for y, k in ((.62, .24), (1.20, .46)): x = -w / 2 + .085; go.tube([(x, y - k / 2, -d / 2 - .058), (x, y + k / 2, -d / 2 - .058)], .013, 12, 'metal', STEEL_, gloss=.8); [go.tube([(x, y + e * k * .4, -d / 2 - .015), (x, y + e * k * .4, -d / 2 - .058)], .009, 8, 'metal', STEEL_, gloss=.8) for e in (-1, 1)]
    z = -d / 2 - .019
    for n, x, y, w_, t in (('acat', .06, 1.62, .30, .05), ('acook', .08, 1.30, .26, -.06), ('psea', -.03, 1.93, .15, .09), ('asoup' if 0 else 'arain', .10, .60, .27, .04)): framed(a, n, (x, y, z), w_, tape=True, tilt=t); go.tube([(x, y + w_ * .33, z - .004), (x, y + w_ * .33, z - .012)], .013, 14, 'plast', [(.55, .05, .04), (.05, .15, .45), (.60, .42, .05)][int(x * 100) % 3], gloss=.5)
def island(a, s, seed):
    """Where he works and they lean: oak toward the room, a thick top of wood with a rim of steel"""
    w, hh, d = s; g, go = a.room, a.goods; wood(g, (0, hh - .035, 0), (w, .070, d), PINE, grain=0, b=.012, gloss=.42, k=.02); [g.box((0, hh - .035, e * (d / 2 + .004)), (w + .02, .046, .012), 'metal', STEEL_, b=.003, gloss=.65) for e in (-1, 1)]; [g.box((e * (w / 2 + .004), hh - .035, 0), (.012, .046, d), 'metal', STEEL_, b=.003, gloss=.65) for e in (-1, 1)]
    g.box((0, (hh - .07) / 2, .06), (w - .08, hh - .07, d - .20), 'wood', OAK2, b=.004, grain=0, skip='yY'); n = 12
    for k in range(n): x = -w / 2 + .04 + (k + .5) * (w - .08) / n; wood(g, (x, (hh - .07) / 2 + .05, -d / 2 + .145), ((w - .08) / n - .004, hh - .17, .018), OAK, b=.004, grain=1, k=.08)
    wood(g, (0, .055, -d / 2 + .15), (w - .10, .11, .03), OAK2, grain=0); bar(a, (-w / 2 + .15, .17, -d / 2 + .04), (w / 2 - .15, .17, -d / 2 + .04), .017); [go.tube([(x, .17, -d / 2 + .04), (x, .17, -d / 2 + .14)], .011, 8, 'metal', BRASS, gloss=.6) for x in np.linspace(-w / 2 + .3, w / 2 - .3, 4)]
    for k in range(4): x = -w / 2 + .04 + (k + .5) * (w - .08) / 4; door(a, -x, .47, d / 2 - .040 + .022, (w - .08) / 4 - .02, .74, side=1) if False else backdoor(a, x, d, (w - .08) / 4 - .02, hh)
    # fixed on it: a tray with spoons, knives on a strip, a bowl under a net, a book on a stand
    x = .98; wood(go, (x, hh + .010, .10), (.40, .020, .24), OAK, grain=0); [wood(go, (x + e * .195, hh + .045, .10), (.012, .070, .24), OAK, grain=2) for e in (-1, -.33, .33, 1)]; [wood(go, (x, hh + .045, .10 + e * .115), (.40, .070, .012), OAK, grain=0) for e in (-1, 1)]; q = np.random.default_rng(seed)
    for k in range(18): x_ = x - .13 + (k % 3) * .13; go.tube([(x_ + q.uniform(-.03, .03), hh + .028 + (k // 3) * .005, .02), (x_ + q.uniform(-.03, .03), hh + .030 + (k // 3) * .005, .17)], .0042, 6, 'metal', (.55, .55, .53), gloss=.82); go.ball((x_ + q.uniform(-.03, .03), hh + .030 + (k // 3) * .005, .185), (.012, .004, .018), 'metal', (.55, .55, .53), 10, 6, gloss=.82)
    x = -1.25; wood(go, (x, hh + .018, .02), (.44, .034, .30), OAK, grain=0, b=.008); go.beam((x + .06, hh + .037, -.09), (x + .06, hh + .037, .10), .040, .002, 'metal', (.6, .6, .58), gloss=.85, b=.0005); go.beam((x + .06, hh + .044, .10), (x + .06, hh + .044, .21), .026, .018, 'wood', (.10, .05, .025), gloss=.4, b=.005); [go.tube([(x - .10 + k * .018, hh + .036, -.02 + .01 * (k % 2)), (x - .098 + k * .018, hh + .040, -.02 + .01 * (k % 2))], .024, 16, 'plast', (.62, .22, .045), gloss=.4) for k in range(7)]
def backdoor(a, x, d, w, hh):
    with a.at((x, 0, d / 2 - .040), ay=PI): door(a, 0, .50, 0, w, .80)
def stool(a, s, seed, c=None):
    """A round seat on a post that is screwed to the deck"""
    w, hh, d = s; go = a.goods; r = w / 2; T = [RUST, TEAL, (.30, .19, .07), VINYL, (.17, .20, .085)][seed % 5]; go.lathe([(.001, hh - .058), (r * .96, hh - .056), (r, hh - .040), (r * .985, hh - .018), (r * .80, hh - .004), (.001, hh)], 34, 'leather', T, gloss=.38); go.tube(np.stack([(r + .001) * np.cos(pr(41)), 0 * pr(41) + hh - .046, (r + .001) * np.sin(pr(41))], 1), .006, 8, 'metal', BRASS, caps=False, gloss=.6); go.tube([(0, .01, 0), (0, hh - .055, 0)], .024, 16, 'metal', (.40, .40, .39), gloss=.62); go.lathe([(.001, .030), (.035, .028), (.12, .012), (.135, .0)][::-1], 30, 'metal', (.36, .36, .35), gloss=.5); bolts(go, [(.105 * math.cos(t), .014, .105 * math.sin(t)) for t in pr(7)[:-1]], n=(0, 1, 0), r=.009, h=.004)

# ---- tables and seats
def table(a, s, seed, runner=RUST):
    """A long table of oak boards on two feet of steel"""
    w, hh, d = s; g, go = a.room, a.goods; n = 5; e = d / n
    for k in range(n): wood(g, (0, hh - .021, -d / 2 + (k + .5) * e), (w, .042, e - .0012), OAK, grain=0, b=.004, gloss=.50, k=.06)
    [wood(g, (sx * (w / 2 + .014), hh - .021, 0), (.028, .046, d + .004), OAK2, grain=2, b=.006, gloss=.5) for sx in (-1, 1)]; g.box((0, hh - .066, 0), (w - .5, .05, .10), 'paint', (.20, .205, .20), b=.004, gloss=.4)
    f = lambda u, v: (-(w - .5) / 2 + u * (w - .5), hh + .0035 + .0010 * np.sin(u * 60) * np.sin(v * 9), -.16 + v * .32); go.sheet(f, 60, 8, 'weave', lambda: None, flip=True) if False else go.sheet(f, 70, 10, 'weave', cloth_rows(70, 10, runner), flip=True, gloss=.05); [go.tube([(sx * (w - .5) / 2, hh + .004, z), (sx * ((w - .5) / 2 + .035), hh + .003, z + .003)], .0016, 4, 'web', WOOL, caps=False) for sx in (-1, 1) for z in np.linspace(-.155, .155, 26)]
    for sx in (-1, 1): x = sx * (w / 2 - .55); g.box((x, (hh - .06) / 2, 0), (.075, hh - .06, .13), 'paint', (.20, .205, .20), b=.010, gloss=.45, skip='yY'); g.box((x, .012, 0), (.16, .024, d * .62), 'paint', (.20, .205, .20), b=.006, gloss=.45); g.box((x, hh - .058, 0), (.10, .030, d * .72), 'paint', (.20, .205, .20), b=.006, gloss=.45); bolts(go, [(x + e_ * .055, .024, z) for e_ in (-1, 1) for z in (-d * .26, d * .26)], n=(0, 1, 0), r=.012, h=.006)
    q = np.random.default_rng(seed)
    for _ in range(5): card(a.ink, 'dirt', f'd{[3, 11][int(q.integers(2))]}', (q.uniform(-w * .42, w * .42), hh, q.choice([-1, 1]) * q.uniform(.24, .34)), .10, n=(0, 1, 0), right=(1, 0, 0), h=.10, tint=(.16, .075, .03), lift=.001)  # rings of eleven years of tea
    card(a.ink, 'dirt', 'd4', (0, hh, -.3), w * .8, n=(0, 1, 0), right=(1, 0, 0), h=.25, tint=(.20, .10, .045), lift=.0008)
def cloth_rows(nu, nv, c):
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); t = np.tile(np.array(c, float), (nv + 1, nu + 1, 1)); e = np.minimum(u, 1 - u) * nu; t[(e > 2) & (e < 5)] = WOOL; t[(e > 6) & (e < 7.5)] = (.09, .16, .22); k = np.abs(v - .5) * 2; t[(k > .62) & (k < .84)] = np.array(WOOL) * .9; return t
def form(a, s, seed):
    """A bench with a flat cushion of vinyl"""
    w, hh, d = s; g, go = a.room, a.goods; wood(g, (0, hh - .065, 0), (w, .034, d), OAK, grain=0, b=.006); n = 3; T = [VINYL, (.21, .095, .045)][seed % 2]
    for k in range(n): pad(go, (-w / 2 + (k + .5) * w / n, hh - .052, 0), (w / n - .008, .050, d - .008), 'leather', T, k=9., fat=.02, n=10, seam=tuple(np.array(T) * 1.7), seed=seed * 7 + k, folds=.0012)
    for sx in (-1, 1): x = sx * (w / 2 - .4); g.box((x, (hh - .08) / 2, 0), (.06, hh - .08, .10), 'paint', (.20, .205, .20), b=.008, gloss=.45, skip='yY'); g.box((x, .010, 0), (.13, .020, d * .9), 'paint', (.20, .205, .20), b=.005, gloss=.45); bolts(go, [(x + e * .045, .020, z) for e in (-1, 1) for z in (-d * .34, d * .34)], n=(0, 1, 0), r=.011, h=.005)
def small(a, s, seed):
    """A small table with a chessboard whose men stand on magnets. The game has been going on for a while"""
    w, hh, d = s; g, go = a.room, a.goods; wood(g, (0, hh - .018, 0), (w, .036, d), OAK, grain=0, b=.010); g.box((0, hh / 2 - .02, 0), (.09, hh - .05, .09), 'paint', (.20, .205, .20), b=.012, gloss=.45, skip='yY'); g.box((0, .012, 0), (.46, .024, .46), 'paint', (.20, .205, .20), b=.02, gloss=.45); e = .052; wood(go, (0, hh + .006, 0), (e * 8 + .05, .014, e * 8 + .05), OAK2, grain=0, b=.003)
    for i in range(8):
        for j in range(8): go.box(((i - 3.5) * e, hh + .0135, (j - 3.5) * e), (e, .002, e), 'wood', (.10, .05, .025) if (i + j) % 2 else (.58, .42, .24), b=0, gloss=.5, skip='xXyzZ')
    q = np.random.default_rng(4); U = [(0, 0, 3), (4, 0, 5), (6, 0, 5), (1, 1, 1), (3, 1, 1), (5, 1, 1), (6, 1, 1), (2, 2, 2), (3, 3, 1), (4, 3, 1), (0, 7, 3), (4, 7, 5), (3, 7, 4), (0, 6, 1), (1, 6, 1), (5, 6, 1), (6, 6, 1), (2, 5, 2), (4, 4, 1), (5, 5, 2)]
    for n_, (i, j, k) in enumerate(U):
        M_ = a.at(((i - 3.5) * e + q.normal() * .003, hh + .0145, (j - 3.5) * e + q.normal() * .003))
        if (i, j) in MOVED: continue
        M_.__enter__(); man(a, k, n_ < 10); M_.__exit__()
MOVED = ((3, 3), (0, 0), (2, 2), (5, 5), (1, 6), (4, 4), (0, 6), (4, 7), (4, 0))  # these are moved in the game (chess.js), or taken along by somebody
def man(a, k, light):
    hh_ = .030 + .011 * k; r = .0125 + .001 * k; a.goods.lathe([(.001, 0), (r * 1.25, .0005), (r * 1.25, .005), (r * .8, .010), (r * .45, hh_ * .55), (r * .7, hh_ * .66), (r * (.8 if k == 1 else .95), hh_ * .84), (r * .45, hh_ * .97), (.001, hh_)], 14, 'wood', (.62, .47, .28) if light else (.075, .035, .02), gloss=.55)
def sofa(a, s, seed):
    """Three seats of blue-gray vinyl, mended with tape, with a blanket somebody knitted"""
    w, hh, d = s; g, go = a.room, a.goods; q = np.random.default_rng(seed); T = VINYL; T2 = tuple(np.array(T) * 1.9); wood(g, (0, .055, 0), (w - .06, .07, d - .10), OAK2, grain=0); pad(go, (0, .07, 0), (w - .02, .20, d - .04), 'leather', T, k=14., fat=.0, n=16, seed=seed, folds=.0015); n = 3; aw = .17; W_ = (w - 2 * aw) / n
    for k in range(n): x = -w / 2 + aw + (k + .5) * W_; pad(go, (x, .255, -.085), (W_ - .006, .170, d - .24), 'leather', T, k=7., fat=.07, n=14, seam=T2, seed=seed * 3 + k, folds=.0028, sag=.010); M_ = a.at((x, .40, d / 2 - .215), ax=-.17 * -1); M_.__enter__(); pad(go, (0, 0, 0), (W_ - .008, .40, .17), 'leather', T, k=6., fat=.08, n=14, seam=T2, seed=seed * 5 + k, folds=.0030); M_.__exit__()
    pad(go, (0, .10, d / 2 - .075), (w - .04, hh - .14, .14), 'leather', T, k=9., fat=.02, n=16, seed=seed + 9, folds=.0015); [pad(go, (sx * (w / 2 - aw / 2), .08, -.01), (aw, .50, d - .05), 'leather', T, k=6., fat=.04, n=14, seam=T2, seed=seed + 11 + sx, folds=.002) for sx in (-1, 1)]
    sx = 1 if seed % 2 else -1; strip(go, [(-sx * w * .16 + e * .10, .4335 + .004 * abs(e), -.19 + e * .05) for e in np.linspace(-1, 1, 5)], (0, 1, 0), .046, layer='plast', tint=(.34, .345, .34), gloss=.5, both=False, t=.001)
    cushion(a, (sx * (w / 2 - .40), .43, .03), .40, seed, turn=.25 * sx, lean=-.55)
    # the blanket over the back
    x0, L = -sx * w * .20, .62; path = np.array([(.36, -.315), (.43, -.27), (.60, .10), (.72, .19), (.80, .235), (.835, .30), (.825, .36), (.74, .435), (.52, .445), (.34, .447)]); path[:, 1] += d / 2 - .43; S_ = curve(np.c_[0 * path[:, :1], path], .03)
    def f(u, v): t = v * (len(S_) - 1); i = np.clip(t.astype(int), 0, len(S_) - 2); p = S_[i] + (S_[i + 1] - S_[i]) * (t - i)[..., None]; return x0 + (u - .5) * L + .012 * np.sin(v * 9), p[..., 1] + .012 + .004 * np.sin(u * 17 + v * 5), p[..., 2] - .010 * (v < .6) + .006 * (v > .8) * np.sin(u * 14)
    nv = len(S_) * 2; col = np.array([RUST, WOOL, (.07, .16, .20), (.55, .36, .10), WOOL])[(np.linspace(0, 1, nv + 1) * 15).astype(int) % 5]; go.sheet(f, 24, nv, 'knit', np.repeat(col[:, None], 25, 1), both=True, gloss=.02, flip=True)
def cushion(a, c, w, seed, turn=0., lean=0.):
    """Knitted, with stripes"""
    C_ = [[RUST, WOOL, (.07, .16, .20)], [(.55, .36, .10), (.55, .36, .10), WOOL, (.10, .20, .12), WOOL], [(.09, .17, .30), WOOL], [(.36, .07, .06), (.60, .30, .12), WOOL]][seed % 4]
    with a.at(c, ay=turn, ax=lean): pad(a.goods, (0, 0, 0), (w, .13, w), 'knit', k=3.2, fat=.10, n=18, gloss=.02, folds=.003, paint=STRIPES(C_, .034), seed=seed)
def low(a, s, seed):
    """The low table in front of the window, with a rim and a mat on which nothing slides"""
    w, hh, d = s; g, go = a.room, a.goods; wood(g, (0, hh - .020, 0), (w, .036, d), OAK, grain=2, b=.008); [wood(g, (e * (w / 2 - .010), hh - .004, 0), (.020, .034, d), OAK2, grain=2, b=.007) for e in (-1, 1)]; [wood(g, (0, hh - .004, e * (d / 2 - .010)), (w, .034, .020), OAK2, grain=0, b=.007) for e in (-1, 1)]; go.box((0, hh + .001, 0), (w - .06, .005, d - .06), 'weave', (.36, .055, .035), b=.001, gloss=.1); wood(g, (0, .12, 0), (w - .10, .024, d - .12), OAK, grain=2); [wood(g, (sx * (w / 2 - .05), hh / 2 - .02, sz * (d / 2 - .06)), (.05, hh - .05, .05), OAK2, grain=1, skip='yY') for sx in (-1, 1) for sz in (-1, 1)]; volumes(a, -.18, .18, .132, -d / 2 + .10, seed, hh=(.13, .16), lean=False)
def seat(a, s, seed):
    """The bench under the round window"""
    w, hh, d = s; g, go = a.room, a.goods; wood(g, (0, (hh - .10) / 2, .02), (w - .04, hh - .10, d - .06), OAK2, grain=0, skip='yZ'); n = 4; [door(a, -w / 2 + (k + .5) * w / n, (hh - .10) / 2 + .01, -d / 2 + .052, w / n - .02, hh - .15, side=1 if k % 2 else -1) for k in range(n)]; wood(g, (0, hh - .095, 0), (w, .026, d), OAK, grain=0, b=.008); n = 3; T = (.055, .13, .14)
    for k in range(n): pad(go, (-w / 2 + (k + .5) * w / n, hh - .083, -.004), (w / n - .008, .088, d - .02), 'weave', T, k=8., fat=.035, n=16, seam=(.16, .28, .28), seed=seed + k, folds=.002, gloss=.05)
    cushion(a, (-w / 2 + .24, hh + .002, .10), .40, 1, turn=.3, lean=-.50); cushion(a, (-w / 2 + .56, hh + .002, .14), .34, 2, turn=-.2, lean=-.62); cushion(a, (w / 2 - .26, hh + .002, .08), .42, 3, turn=-.35, lean=-.45)
    x0, L = .74, .46; S_ = curve([(0, hh + .012, .22), (0, hh + .016, 0), (0, hh + .012, -d / 2 + .06), (0, hh - .01, -d / 2 - .010), (0, hh - .12, -d / 2 - .016), (0, hh - .30, -d / 2 - .012)], .03)
    def f(u, v): t = v * (len(S_) - 1); i = np.clip(t.astype(int), 0, len(S_) - 2); p = S_[i] + (S_[i + 1] - S_[i]) * (t - i)[..., None]; return x0 + (u - .5) * L + .02 * np.sin(v * 5), p[..., 1] + .004 * np.sin(u * 19 + v * 4), p[..., 2] - .005 * np.sin(u * 15) * (v > .6)
    nv = len(S_) * 2; col = np.array([WOOL, (.36, .07, .06), WOOL, (.09, .17, .30)])[(np.linspace(0, 1, nv + 1) * 12).astype(int) % 4]; go.sheet(f, 20, nv, 'knit', np.repeat(col[:, None], 21, 1), both=True, gloss=.02, flip=True)
def rug(a, c, R):
    """Braided from what was left of eleven years of worn-out shirts"""
    q = np.random.default_rng(12); C_ = [WOOL, RUST, (.10, .17, .24), WOOL, (.42, .29, .10), (.12, .20, .15), WOOL, (.30, .07, .055)]; r = .0; k = 0
    with a.at(c):
        while r < R:
            w = .032; m = max(10, round(2 * PI * (r + w / 2) / .045)); t = pr(m + 1); c_ = np.array(shade(C_[(k // 3 + (k % 3 == 2)) % 8], .08)); y = .0095 + .0022 * np.cos(t * m / 2); P_ = [np.stack([rr * np.sin(t), yy, rr * np.cos(t)], 1) for rr, yy in ((r, 0 * t + .001), (r + w * .22, y), (r + w * .78, y[::-1]), (r + w, 0 * t + .001))]; n_ = [unit(np.stack([e * np.sin(t), 0 * t + 1, e * np.cos(t)], 1)) for e in (-.9, -.25, .25, .9)]; i = np.arange(m); T = np.concatenate([np.stack([j * (m + 1) + i, (j + 1) * (m + 1) + i, (j + 1) * (m + 1) + i + 1], 1) for j in range(3)] + [np.stack([j * (m + 1) + i, (j + 1) * (m + 1) + i + 1, j * (m + 1) + i + 1], 1) for j in range(3)]); a.goods.put(np.concatenate(P_), np.concatenate(n_), np.concatenate([np.c_[t * (r + .01) / .11, 0 * t + j * .28] for j in range(4)]), T, 'knit', c_ * np.where(np.tile(np.arange(m + 1) % 4 < 2, 4)[:, None], 1., .82), gloss=.02); r += w; k += 1

# ---- cupboards and shelves
def lockers(a, s, seed):
    """Built in, like on any ship: doors with latches below, and above them open places for what everybody uses"""
    w, hh, d = s; g, go = a.room, a.goods; q = np.random.default_rng(seed); zf = -d / 2; wood(g, (0, hh / 2, d / 2 - .012), (w, hh, .02), OAK2, grain=0, skip='Z'); n = 5; pw = w / n; y1 = .92
    g.box((0, y1 / 2 + .03, .03), (w - .02, y1 - .10, d - .08), 'wood', OAK2, b=.003, grain=0, skip='yYZ'); g.box((0, .05, .02), (w - .04, .10, d - .10), 'rubber', DARK, b=.004, skip='yYZ')
    for k in range(n): x = -w / 2 + (k + .5) * pw; drawer(a, x, y1 - .115, zf + .034, pw - .018, .13); door(a, x, .42, zf + .034, pw - .018, .62, side=1 if k % 2 else -1, vent=k == 2)
    wood(g, (0, y1 - .012, -.004), (w + .02, .034, d + .02), OAK, grain=0, b=.010); wood(g, (0, hh - .015, 0), (w + .02, .034, d + .01), OAK, grain=0, b=.008); [wood(g, (-w / 2 + k * pw + (.013 if k == 0 else -.013 if k == n else 0), (y1 + hh) / 2, .0), (.026, hh - y1 - .03, d), OAK, grain=1) for k in range(n + 1)]
    m = y1 + (hh - y1) * .52; cell = lambda k: (-w / 2 + k * pw + .03, -w / 2 + (k + 1) * pw - .03)
    for k in (0, 1, 3, 4): x0, x1 = cell(k); wood(g, ((x0 + x1) / 2, m, .02), (x1 - x0 + .02, .022, d - .06), OAK, grain=0); [bar(a, (x0 - .01, y, zf + .018), (x1 + .01, y, zf + .018), .006) for y in ((y1 + .10, m + .10) if k != 1 else (m + .10,))]
    x0, x1 = cell(0); volumes(a, x0, x1, y1 + .006, zf + .06, 21); volumes(a, x0, x1 - .2, m + .012, zf + .06, 22); basket(a, (x1 - .10, m + .012, .02), q) if 0 else yarn(a, (x1 - .09, m + .012, -.02), q)
    x0, x1 = cell(1); games(a, x0, x1, y1 + .006, zf + .05, q); volumes(a, x0, x1, m + .012, zf + .06, 23)
    x0, x1 = cell(2); radio(a, ((x0 + x1) / 2, y1 + .006, .0)); framed(a, 'phills', ((x0 + x1) / 2, m + .26, d / 2 - .024), .36)
    x0, x1 = cell(3); [pot(a, (x0 + .15 + k * .27, y1 + .006, -.05), .075, .12, [(.42, .16, .075), (.10, .20, .22), (.55, .50, .40)][k]) for k in range(3)]; [plant(a, (x0 + .15 + k * .27, y1 + .105, -.05), [1, 0, 2][k], 60 + k) for k in range(3)]; volumes(a, x0, x1, m + .012, zf + .06, 24)
    x0, x1 = cell(4); volumes(a, x0 + .22, x1, y1 + .006, zf + .06, 25); clock(a, (x0 + .10, y1 + .006, -.06)); [case_(a, (x0 + .20 + k * .38, m + .012, .02), (.34, .20 - .03 * k, .34), [(.10, .17, .19), (.35, .10, .05)][k]) for k in range(2)]
    M = a.M[-1]; go.box((0, hh - .038, zf + .09), (w - .2, .014, .035), 'plast', SOFT, b=.004, emit=1.2); [kit.LIGHTS.append(('main', (M @ [-w / 2 + (k + .5) * pw, y - .03, zf + .06, 1])[:3], M[:3, 0], M[:3, 2], unit(-M[:3, 1] + M[:3, 2] * .5), pw - .12, .03, p_, SOFT, 170)) for k in range(n) for y, p_ in ((hh - .02, 34.), (m, 16.)) if not (k == 2 and y == m)]
def yarn(a, c, q):
    g = a.goods
    with a.at(c): g.lathe([(.001, 0), (.075, .001), (.092, .05), (.095, .085), (.090, .086), (.07, .01), (.001, .008)], 26, 'web', (.50, .36, .20), gloss=.05); [ball_of_wool(g, p, r, t) for p, r, t in (((-.032, .085, .01), .046, RUST), ((.040, .082, .02), .042, (.09, .17, .30)), ((.004, .095, -.040), .040, WOOL))]; [g.tube([(-.05 + k * .03, .09, .0), (.03 + k * .05, .30, -.03)], .0028, 6, 'wood', (.50, .32, .16), gloss=.5) for k in (0, 1)]
def ball_of_wool(g, c, r, tint):
    q = np.random.default_rng(int(r * 1e4)); g.ball(c, r * .95, 'knit', tint, 20, 14, uv=(3, 2), gloss=.02)
    for _ in range(9): n = unit(q.normal(size=3)); u = unit(np.cross(n, [.3, .8, .4])); v = np.cross(n, u); [g.tube(np.array(c) + (np.cos(pr(25))[:, None] * u + np.sin(pr(25))[:, None] * v) * r * math.cos(e) + n * r * math.sin(e), r * .045, 5, 'web', tuple(np.array(tint) * q.uniform(.85, 1.15)), caps=False, gloss=.02) for e in (-.16, -.05, .06, .17)]
def games(a, x0, x1, y, z, q):
    """Boxes with games, on top of each other, under a strap"""
    g = a.goods; k = 0; y0 = y; m = (x0 + x1) / 2 - .10
    for t in ((.35, .05, .04), (.08, .16, .32), (.55, .38, .08), (.09, .24, .15), (.50, .46, .36), (.28, .07, .15)): hh = q.uniform(.045, .07); w = q.uniform(.38, .46); g.box((m + q.normal() * .012, y + hh / 2, z + .17), (w, hh - .002, .28), 'card', t, b=.003, gloss=.25); g.box((m, y + hh / 2, z + .0285), (w * .45, hh * .5, .002), 'card', (.62, .56, .42), b=0, gloss=.2); y += hh
    strip(g, [(m + .10, y0, z + .026), (m + .10, y + .001, z + .026), (m + .10, y + .003, z + .05), (m + .10, y + .003, z + .30)], [(0, 0, -1), (0, .7, -.7), (0, 1, 0), (0, 1, 0)], .032, tint=(.10, .22, .45)); [g.lathe(p, 16, 'wood', t, gloss=.5) for p, t in ()]; M_ = a.at((x1 - .10, y0, z + .14)); M_.__enter__(); g.lathe([(.001, 0), (.055, .001), (.060, .01), (.060, .15), (.052, .165), (.052, .175), (.001, .176)], 24, 'card', (.10, .20, .24), gloss=.3); M_.__exit__()
def radio(a, c):
    """The old receiver. Nobody has heard anything on it for eight years, but it is dusted every week"""
    g = a.goods
    with a.at(c): g.box((0, .15, .0), (.62, .29, .26), 'wood', OAK2, b=.022, gloss=.55); g.box((-.13, .155, -.128), (.30, .22, .012), 'weave', (.42, .34, .20), b=.004, gloss=.05); g.box((.165, .205, -.130), (.22, .10, .010), 'plast', (.72, .50, .22), b=.003, gloss=.8, emit=.62); [g.box((.075 + k * .018, .205 + .012 * (k % 3), -.136), (.0016, .03, .001), 'plast', (.08, .05, .03), b=0) for k in range(11)]; [g.tube([(.10 + k * .13, .09, -.126), (.10 + k * .13, .09, -.158)], [.028, .024], 24, 'plast', (.10, .06, .035), gloss=.6) for k in (0, 1)]; strip(g, [(-.312, .02, 0), (-.313, .29, 0), (-.29, .299, 0), (.29, .299, 0), (.313, .29, 0), (.312, .02, 0)], [(-1, 0, 0), (-1, .3, 0), (-.2, 1, 0), (.2, 1, 0), (1, .3, 0), (1, 0, 0)], .034, tint=(.62, .55, .40))
def clock(a, c):
    g = a.goods
    with a.at(c): g.tube([(0, .10, .03), (0, .10, -.03)], .085, 36, 'metal', BRASS, gloss=.65); g.tube([(0, .10, -.029), (0, .10, -.032)], .072, 36, 'plast', (.68, .65, .56), gloss=.8); [g.beam((.060 * math.sin(t), .10 + .060 * math.cos(t), -.033), (.068 * math.sin(t), .10 + .068 * math.cos(t), -.033), .003, .001, 'plast', (.05, .05, .05), b=0) for t in pr(13)[:-1]]; [g.beam((0, .10, -.034), (L * math.sin(t), .10 + L * math.cos(t), -.034), .005, .001, 'plast', (.05, .05, .05), b=0) for L, t in ((.038, 5.4), (.056, 1.1))]; g.box((0, .012, 0), (.14, .024, .07), 'wood', OAK2, b=.005, gloss=.5)
def case_(a, c, s, tint): g = a.goods; w, hh, d = s; g.box((c[0], c[1] + hh / 2, c[2]), s, 'leather', tint, b=.014, gloss=.35); g.box((c[0], c[1] + hh * .62, c[2]), (w + .002, .006, d + .002), 'metal', BRASS, b=.001, gloss=.6); [g.box((c[0] + e * w * .3, c[1] + hh * .62, c[2] - d / 2 - .004), (.03, .03, .008), 'metal', BRASS, b=.003, gloss=.7) for e in (-1, 1)]; g.tube([(c[0] - .05, c[1] + hh * .40, c[2] - d / 2 - .004), (c[0] - .045, c[1] + hh * .33, c[2] - d / 2 - .020), (c[0] + .045, c[1] + hh * .33, c[2] - d / 2 - .020), (c[0] + .05, c[1] + hh * .40, c[2] - d / 2 - .004)], .007, 8, 'leather', (.10, .05, .03), gloss=.4)
def shelf(a, s, seed):
    """Books behind brass rods. The low one is a place for plants, the tall one goes up to where only tall people reach"""
    w, hh, d = s; g = a.room; go = a.goods; zf = -d / 2; n = max(2, round(w / 1.05)); pw = w / n; ys = [.09, hh] if hh < 1 else [.10, .74, 1.36, hh]; wood(g, (0, hh / 2, d / 2 - .010), (w, hh, .018), OAK2, grain=0, skip='Z'); wood(g, (0, .045, .01), (w - .03, .09, d - .06), OAK2, grain=0, skip='yZ')
    for k in range(n + 1): wood(g, (-w / 2 + k * pw + (.014 if k == 0 else -.014 if k == n else 0), hh / 2, 0), (.028, hh, d), OAK, grain=1, b=.005)
    for y in ys: wood(g, (0, y - .014, 0), (w, .028, d + (.02 if y == hh else 0)), OAK, grain=0, b=.006)
    q = np.random.default_rng(seed)
    for lv, (y0, y1) in enumerate(zip(ys, ys[1:])):
        for k in range(n):
            x0, x1 = -w / 2 + k * pw + .024, -w / 2 + (k + 1) * pw - .024; free = y1 - y0 - .06
            if hh < 1 and free > .6: ym = y0 + free * .52; wood(g, ((x0 + x1) / 2, ym, .01), (x1 - x0 + .01, .022, d - .04), OAK, grain=0); R_ = [(y0, .30), (ym + .011, .27)]
            else: R_ = [(y0, .27)]
            for y, m in R_:
                bar(a, (x0 - .006, y + .10, zf + .016), (x1 + .006, y + .10, zf + .016), .0065); r = q.random()
                if hh > 1 and r < .22: [case_(a, (x0 + .22 + j * .44, y, .02), (.38, q.uniform(.22, .34), .36), shade([(.09, .16, .18), (.30, .09, .05), (.34, .24, .11)][int(q.integers(3))], .1)) for j in range(2)]
                elif hh > 1 and r < .36: [bag(a, (x0 + .24 + j * .46, y, .02), (.42, q.uniform(.26, .36), .36), tint=shade((.55, .47, .33), .05), seed=int(q.integers(1e6)), straps=1, name=['h8', 'h9', 'h13'][int(q.integers(3))]) for j in range(2)]
                else: volumes(a, x0, x1 - (.18 if r > .8 else 0), y, zf + .055, int(q.integers(1e6)), hh=(.19, m)); r > .8 and (pot(a, (x1 - .09, y, -.06), .055, .09, (.10, .20, .22)), plant(a, (x1 - .09, y + .075, -.06), 1, int(q.integers(1e6)), .75))
    if hh < 1:  # what stands on top is fixed in a tray
        for k, (x, kd, r) in enumerate(((-1.95, 2, .11), (-1.55, 1, .09), (-1.20, 0, .08), (1.35, 1, .10), (1.72, 0, .085), (2.10, 2, .12))): pot(a, (x, hh, .04), r, r * 1.5, [(.42, .16, .075), (.10, .20, .22), (.55, .50, .40)][k % 3]); plant(a, (x, hh + r * 1.27, .04), kd, 80 + k, r / .075)
        [wood(go, (x, hh + .018, z), (.98 + .0 * x, .036, .014), OAK2, grain=0) for x in (-1.58, 1.72) for z in (-.10, .17)]
def guitar(a, c, tilt=.16):
    """It hangs on the wall under two straps. One of its strings is a wire from the engine room"""
    g = a.goods
    with a.at(c, az=tilt):
        t = pr(73)[:-1]; y = -np.cos(t); r = .150 + .030 * -np.cos(t) * -1 * -1; w = np.sin(t) * (.185 - .035 * (y > .15) - .052 * np.exp(-((y - .22) / .26) ** 2)); P_ = np.stack([w, y * .245], 1)
        for z0, z1, l, tt in ((0., -.085, 'wood', (.24, .09, .035)),):
            V = np.concatenate([np.c_[P_, np.full(72, z0)], np.c_[P_, np.full(72, z1)]]); d = unit(np.c_[np.roll(P_, -1, 0) - np.roll(P_, 1, 0), np.zeros(72)]); n = np.stack([d[:, 1], -d[:, 0], 0 * d[:, 0]], 1); n = n * np.sign((n * np.c_[P_, np.zeros(72)]).sum(1).sum()); i = np.arange(72); j = (i + 1) % 72; T = np.concatenate([np.stack([i, j, 72 + j], 1), np.stack([i, 72 + j, 72 + i], 1)]); L = np.linspace(0, 1.5, 72); g.put(V, np.tile(n, (2, 1)), np.r_[np.c_[L, 0 * L], np.c_[L, 0 * L + .08]], T, l, tt, gloss=.6)
        T = np.array([[72, i_, (i_ + 1) % 72] for i_ in range(72)]); g.put(np.r_[np.c_[P_, np.full(72, -.085)], [[0, 0, -.085]]], np.tile([0, 0, -1.], (73, 1)), np.r_[P_[:, ::-1], [[0, 0]]] / 1.2 + .3, T if np.cross(np.r_[P_[0], 0], np.r_[P_[1], 0])[2] < 0 else T[:, ::-1], 'wood', (.52, .31, .13), gloss=.62); g.tube([(0, .03, -.0852), (0, .03, -.0865)], .046, 28, 'plast', (.015, .010, .008), gloss=.1); g.tube(np.stack([.050 * np.cos(pr(33)), .03 + .050 * np.sin(pr(33)), 0 * pr(33) - .086], 1), .0025, 5, 'wood', (.10, .04, .02), caps=False)
        g.box((0, -.115, -.090), (.13, .024, .010), 'wood', (.08, .035, .02), b=.003, gloss=.4); g.box((0, .40, -.083), (.052, .48, .022), 'wood', (.24, .11, .05), b=.006, gloss=.5, grain=1); g.box((0, .37, -.097), (.050, .54, .005), 'wood', (.07, .035, .02), b=.001, gloss=.45, grain=1); g.box((0, .69, -.078), (.070, .13, .018), 'wood', (.24, .11, .05), b=.006, gloss=.5, grain=1); [g.tube([((k - 2.5) * .0085, -.115, -.097), ((k - 2.5) * .0072, .64, -.103)], .0006, 4, 'metal', (.6, .6, .55), caps=False, gloss=.8) for k in range(6)]; [g.tube([(e * .035, .645 + k * .036, -.078), (e * .056, .645 + k * .036, -.078)], .006, 8, 'metal', STEEL_, gloss=.7) for e in (-1, 1) for k in range(3)]; [g.box((0, .15 + k * .045, -.1000), (.050, .0022, .0012), 'metal', BRASS, b=0, gloss=.7) for k in range(10)]
        for y in (-.17, .36): w_ = .21 if y < 0 else .06; strip(g, [(-w_, y, -.001), (-w_ + .012, y, -.088 if y < 0 else -.100), (w_ - .012, y, -.088 if y < 0 else -.100), (w_, y, -.001)], [(-1, 0, 0), (-.5, 0, -1), (.5, 0, -1), (1, 0, 0)], .028, tint=(.62, .30, .03))

def stow(a, s, seed):
    """Blankets and somebody's sleeping bag in a net under the ceiling, out of the way"""
    for k, (x, w_, t) in enumerate(((-1.17, .72, RUST), (-.37, .66, (.55, .47, .33)), (.40, .74, (.10, .17, .20)), (1.18, .64, (.20, .24, .10)))): pad(a.goods, (x, .04, 0), (w_, .24, .62), 'cloth', t, k=3.4, fat=.05, n=12, seed=300 + k, gloss=.1, folds=.006)
    w, hh, d = s; f = lambda u, v: (np.stack([(u - .5) * w, hh - .31 * np.sin(np.pi * np.clip(v, 0, 1)) ** .45 * (np.sin(np.pi * np.clip(u, .0, 1)) ** .25), (v - .5) * d], -1), np.tile([0, -1., 0], (len(u), 1))); net(a, f, 16, 6, w=.016, tint=(.60, .52, .36))
SHADES = dict(g=(TEAL, 260.), b=((.10, .20, .13), 200.), r=(RUST, 300.), o=((.50, .34, .09), 300.))
def rigging(a):
    """What reminds one that this is a ship: rails under the ceiling to pull oneself along, loops for the feet, cables and pipes along the shaft, and a net full of blankets"""
    g = a.goods; IN = OUT + .16
    for i in range(-N, N + 1):
        with a.side(i, Y):
            x = 6.4 * TAN - .35; rail(a, (-x, H - .045, 6.4), (x, H - .045, 6.4), n=(0, -1, 0), off=.085, posts=3); c = lambda r, y: [(-r * TAN * 1.0, y, r), (0, y, r + .01), (r * TAN * 1.0, y, r)]; cables(g, c(IN, H - .16), n=6, r=.008, wide=.026, seed=70 + i, ties=.5); g.tube([(-(IN + .10) * TAN, H - .10, IN + .10), ((IN + .10) * TAN, H - .10, IN + .10)], .030, 14, 'paint', (.44, .40, .30), gloss=.4); [g.tube([(s * .55 - .02, H - .10, IN + .10), (s * .55 + .02, H - .10, IN + .10)], .036, 14, 'metal', STEEL, gloss=.6) for s in (-1, 1)]; card(g, 'signs', ['tag1', 'tag4', 'tag6'][i % 3], (.1, H - .105, IN + .1305), .10, n=(0, 0, 1), right=(1, 0, 0))
            for x, z in {1: [(-1., 7.25), (0, 7.25), (1., 7.25), (-.35, 8.36), (.05, 8.96)], 2: [(-1., 7.2), (0, 7.2), (1., 7.2), (1., 8.90)], -1: [(.1, 8.70)], -2: [(-1., 10.55), (.1, 10.55), (1.2, 10.55)], 0: [(-.5, 11.6), (.5, 11.6)]}.get(i, []): t = np.linspace(-1, 1, 11); strip(g, np.stack([x + t * .15, .004 + .055 * np.clip(1 - t ** 2, 0, 1) ** .7, 0 * t + z], 1), np.stack([t * .9, 0 * t + 1, 0 * t], 1), .045, tint=BLUE); [g.box((x + s * .155, .004, z), (.045, .008, .06), 'metal', STEEL, b=.002, gloss=.6) for s in (-1, 1)]
def tops(a):
    """A strip of oak where the walls that are not made of oak meet the ceiling"""
    for i in range(-N, N + 1):
        with a.at((0, Y, 0), ay=i * T30): stick(a.goods, (0, H - .045, OUT + .022), (2 * INNER, .090, .05), 0, OAK2)
    for s in (-1, 1):
        b = s * (N + .5) * T30  # x runs from the shaft to the hull
        with a.at((0, Y, 0), ay=b - s * PI / 2): stick(a.goods, (s * (OUT + HULL) / 2, H - .050, .025), (HULL - OUT + .3, .100, .06), 0, OAK2)
def walls(a):
    """What hangs on the walls"""
    with a.side(1, Y):  # over the plants: pictures from Earth, and between them what Juno has drawn
        z = FACE; [framed(a, n, (x, y, z), w, tint=t) for n, x, y, w, t in (('psea', -1.25, 1.95, .52, OAK2), ('pwood', -.55, 1.80, .40, (.12, .06, .03)), ('pfield', -.62, 2.22, .34, OAK), ('ptown', .28, 2.14, .46, OAK2), ('pdunes', 1.72, 1.98, .44, (.12, .06, .03)))]; [framed(a, n, (x, y, z), w, tape=True, tilt=t) for n, x, y, w, t in (('aship', .20, 1.66, .34, .04), ('atree', .95, 1.86, .36, -.05), ('afish', 1.12, 2.30, .32, .06), ('afolk', -2.05, 1.74, .38, -.03), ('ahome', -1.98, 2.20, .34, .05))]
    with a.side(2, Y): guitar(a, (-2.72, 1.62, FACE - .001))
    with a.side(0, Y): F.clipboard(a, (3.02, 1.36, FACE), 'list0'); F.switch(a, (1.86, 1.16, FACE), 2); F.socket(a, (2.40, .70, FACE - .008)); F.rack(a, (-2.44, 1.34, FACE)); F.speaker(a, (-2.44, 2.28, FACE)); F.switch(a, (-1.86, 1.16, FACE), 1); F.clipboard(a, (-2.98, 1.40, FACE), 'list3', w=.22, tilt=.03)
    with a.side(-1, Y): F.extinguisher(a, (-2.98, .52, FACE - .008), sign=False); card(a.goods, 'art', 'exting', (-2.98, 1.13, FACE), .27, gloss=.4); F.switch(a, (2.86, 1.18, FACE), 2); [framed(a, n, (x, y, FACE), w, tape=t, tilt=e) for n, x, y, w, t, e in (('day', -2.72, 1.70, .24, True, 0.), ('phills', 2.98, 1.75, .30, False, 0.))]
    with a.side(-2, Y): framed(a, 'menu', (2.96, 1.62, FACE), .46, tint=OAK, border=.03); framed(a, 'arain', (2.95, 2.30, FACE), .27, tape=True, tilt=-.05); F.bell(a, (3.20, 1.22, FACE)); F.switch(a, (2.86, 1.14, FACE), 1)
    with a.at((0, Y, 0), ay=-T30):  # on the pink wall beside the hatch, low enough for its owner: how tall she was, every year
        with a.at((0, 0, OUT), ay=PI): card(a.goods, 'art', 'grow', (.62, .85, -.0125), 1.10, right=(0, 1, 0), h=.11, seg=2, gloss=.15); [framed(a, n, (x, y, -.012), w, tape=True, tilt=t) for n, x, y, w, t in (('acat', -.22, 1.20, .40, .05), ('ahome', .20, .84, .30, -.04))]
    with a.at((0, Y, 0), ay=2 * T30):
        with a.at((0, 0, OUT), ay=PI): framed(a, 'duty', (0, 1.55, -.012), .80, tint=(.35, .35, .34)); F.phone(a, (.84, 1.42, -.004)); framed(a, 'numbers', (.585, 1.42, -.012), .19, tape=True, tilt=.03)
    for s in (-1, 1):
        with a.at((0, Y, 0), ay=s * 2 * T30):
            with a.at((0, 0, OUT), ay=PI): rail(a, (-.72, 1.02, -.010), (.72, 1.02, -.010), tint=OAK2, layer='wood'); s < 0 and F.board(a, (0, 1.58, -.010))
        with a.at((0, Y, 0), ay=s * ((N + .5) * T30 - PI / 2)):  # beside the closed hatches
            with a.at((s * 6.20, 0, .013), ay=PI):
                if s > 0: F.hooks(a, (0, 1.52, 0))
                else: F.extinguisher(a, (.22, .58, 0)); F.clipboard(a, (-.22, 1.30, 0), 'list2')
                F.switch(a, (s * .52, 1.16, 0), 2)
DIGITS = {1: [[(-.4, .6), (0, 1), (0, 0)]], 2: [[(-.5, .75), (-.2, 1), (.3, 1), (.5, .72), (-.5, 0), (.5, 0)]], 3: [[(-.5, 1), (.5, 1), (0, .58), (.5, .3), (.2, 0), (-.5, .05)]], 4: [[(.3, 0), (.3, 1), (-.5, .35), (.5, .35)]], 5: [[(.5, 1), (-.4, 1), (-.4, .58), (.3, .58), (.5, .3), (.2, 0), (-.5, .05)]], 6: [[(.4, 1), (-.3, .6), (-.5, .25), (-.2, 0), (.3, 0), (.5, .28), (.2, .52), (-.4, .42)]], 7: [[(-.5, 1), (.5, 1), (-.1, 0)]], 8: [[(0, .52), (-.4, .75), (-.1, 1), (.3, .95), (.35, .72), (0, .52), (-.45, .25), (-.2, 0), (.3, 0), (.45, .27), (0, .52)]]}
def hopscotch(a, c, ay):
    """Laid with colored tape by somebody who is nine. The corners are worn"""
    e = .36; q = np.random.default_rng(9); C_ = [(.46, .07, .045), (.60, .40, .05), (.06, .22, .42), (.10, .30, .16), (.52, .20, .04)]; put = lambda pts, t: strip(a.goods, [(x + q.normal() * .003, .0004, z + q.normal() * .003) for x, z in pts], (0, 1, 0), .026, layer='plast', tint=shade(t, .08), gloss=.35, both=False, t=.0008)
    with a.at(c, ay=ay):
        for n_, (x, r) in enumerate([(0, 0), (0, 1), (0, 2), (-.5, 3), (.5, 3), (0, 4), (-.5, 5), (.5, 5)]):
            t = C_[n_ % 5]; x0, x1, z0, z1 = (x - .47) * e, (x + .47) * e, (r - .47) * e, (r + .47) * e; [put(p, t) for p in ([(x0, z0), (x1, z0)], [(x1, z0), (x1, z1)], [(x1, z1), (x0, z1)], [(x0, z1), (x0, z0)])]
            for l in DIGITS[n_ + 1]: [put([(x * e - u[0] * .13, r * e - .10 + u[1] * .20), (x * e - v[0] * .13, r * e - .10 + v[1] * .20)], C_[(n_ + 2) % 5]) for u, v in zip(l, l[1:])]
def mat(a, c, w, d):
    """Of rubber with holes, for somebody who stands all day"""
    with a.at(c): a.room.box((0, .007, 0), (w, .014, d), 'rubber', (.030, .030, .032), b=.006, gloss=.25, skip='y'); n, m = round(w / .11), round(d / .11); [a.goods.tube([((i + .5) * w / n - w / 2, .0141, (j + .5) * d / m - d / 2), ((i + .5) * w / n - w / 2, .0146, (j + .5) * d / m - d / 2)], .026, 10, 'rubber', (.010, .010, .011), gloss=.1) for i in range(n) for j in range(m)]
MAKE = dict(counter=counter, cupboard=cupboard, tower=fridge, island=island, stool=stool, table=table, form=form, small=small, sofa=sofa, low=low, lockers=lockers, shelf=shelf, seat=seat, stow=stow, model=F.model)
def furniture(a):
    for n, o in enumerate(h.ROOMS['commons']):
        i, d, x = o['on']; b = i * T30; c = (math.sin(b) * d + math.cos(b) * x, Y + o.get('y', 0), math.cos(b) * d - math.sin(b) * x)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): t = SHADES.get(o['id'][0]); pendant(a, 0, 0, 0, o['size'][0] / 2, *t, up=o['y']) if o['k'] == 'pendant' else MAKE[o['k']](a, o['size'], n)
def all_(a):
    NOW[:] = [a]; first = len(kit.LIGHTS)
    for i in range(-N, N + 1): shell(a, i); h.core(a, i, Y, H, 5)
    h.bulkhead(a, 1, 'commons'); h.bulkhead(a, -1, 'commons'); furniture(a); walls(a); rigging(a); tops(a)
    for m in h.ROOMS['mugs']:  # a round mat for every mug that can be moved
        i, d, x = m['on']; b = i * T30; q = kit.q0.random()
        with a.at((math.sin(b) * d + math.cos(b) * x, Y + m['y'] - .004, math.cos(b) * d - math.sin(b) * x), ay=q * 6): a.goods.lathe([(.055, 0), (.056, .002), (.054, .0040), (.001, .0040)], 30, 'cork', (.26, .145, .075), gloss=.05); a.goods.tube(np.stack([.0545 * np.cos(pr(31)), 0 * pr(31) + .0022, .0545 * np.sin(pr(31))], 1), .0022, 6, 'web', [RUST, TEAL, (.50, .34, .09)][int(q * 3)], caps=False, gloss=.05)
    with a.at((0, Y, 0)): h.door(a); h.intercom(a); rug(a, (0, .001, 10.15), 1.62)
    with a.side(-1, Y): hopscotch(a, (-1.0, .001, 5.6), PI / 2)
    with a.side(-2, Y): mat(a, (.15, .001, 11.32), 3.6, .66)
    with a.side(0, Y):  # two small lamps for reading, beside the window
        for s in (-1, 1): x = s * 1.60; z = FACE - .012; a.goods.tube([(x, 1.62, z + .01), (x, 1.62, z - .014)], .035, 20, 'metal', BRASS, gloss=.65); a.goods.tube(curve([(x, 1.62, z), (x, 1.66, z - .09), (x, 1.76, z - .16), (x, 1.74, z - .24)], .02), .0065, 8, 'metal', BRASS, gloss=.65); pendant_(a, (x, 1.62, z - .25))
        M = a.M[-1]; kit.LIGHTS.append(('main', (M @ [.5, P['window']['y'], HULL + .30, 1])[:3], M[:3, 0], M[:3, 1], -M[:3, 2], 1.5, 1.5, .34, (.52, .72, 1.), 150))  # a little light from outside
    post = lambda i, y: tuple(np.array([math.sin((i + .5) * T30), 0, math.cos((i + .5) * T30)]) * (HULL / math.cos(PI / 12) - .10) + (0, Y + y, 0))
    kit.LIGHTS[first:] = [(*l[:7], l[7] * (1.75 if l[0] == 'main' else 1), *l[8:]) for l in kit.LIGHTS[first:]]
def pendant_(a, c):
    g = a.goods
    with a.at(c): g.lathe([(.078, 0), (.070, .030), (.036, .085), (.020, .105), (.001, .108)], 26, 'plast', (.50, .34, .09), gloss=.6); g.lathe([(.001, .100), (.034, .080), (.067, .028), (.075, .001)], 26, 'plast', (.8, .75, .62), gloss=.4); g.ball((0, .032, 0), .024, 'plast', (1., .80, .52), 16, 10, emit=1.5)
    M = a.M[-1]; kit.LIGHTS.append(('main', (M @ [c[0], c[1] + .004, c[2], 1])[:3], M[:3, 0], M[:3, 2], -M[:3, 1], .07, .07, 210., WARM, 165))
