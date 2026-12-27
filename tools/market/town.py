# The houses round the square. Their outlines come from OpenStreetMap (ODbL), turned so that the long side of the square lies along x; heights and faces from looking at photos.
import math, numpy as np
from geo import Geo, R, noise, unit, frame, LAY
WARM = (1., .62, .30); PALE = (1., .80, .55)
SPOTS = []   # lamps that shine up the walls: (place, direction, power, colour, cone)
GLOW = []    # round lamps: (place, radius, power, colour)
ROOMS = [None]  # the piece of the world that takes the rooms behind the windows, with their light in the corners

class Wall:
    """A house front from a to b (left to right for somebody who stands before it). Inside `with`, x runs along it, y up, z out of it"""
    def __init__(s, g, a, b): s.g, s.a, s.b = g, np.array(a, float), np.array(b, float); d = s.b - s.a; s.L = float(np.hypot(*d)); s.ay = -math.atan2(d[1], d[0]); s.o = (a[0], 0, a[1])
    def __enter__(s): s._c = [q.at(s.o, s.ay) for q in (s.g, ROOMS[0]) if q is not None]; [c.__enter__() for c in s._c]; return s
    def __exit__(s, *e): [c.__exit__() for c in s._c]
    def world(s, x, y, z): m = frame(s.o, s.ay); return tuple((m @ np.array([x, y, z, 1]))[:3])

def skin(g, L, y0, y1, holes, layer, tint, zones=None, z=0, snow=0.):
    """A wall with holes cut out. holes: (x0, x1, y0, y1, arch) ; arch: height of the round top inside y0..y1. zones: function of (x, y) for the tint"""
    xs = sorted({0., L, *[v for h in holes for v in h[:2]], *(np.arange(1, int(L / 3) + 1) * L / (int(L / 3) + 1))}); ys = sorted({y0, y1, *[v for h in holes for v in h[2:4] if y0 < v < y1], *[h[3] - h[4] for h in holes if h[4] and y0 < h[3] - h[4] < y1]}); m = LAY[layer][1]
    for x0, x1 in zip(xs, xs[1:]):
        for a, b in zip(ys, ys[1:]):
            cx, cy = (x0 + x1) / 2, (a + b) / 2
            if x1 - x0 < 1e-6 or b - a < 1e-6 or any(h[0] < cx < h[1] and h[2] < cy < h[3] for h in holes): continue
            t = zones(cx, cy) if zones else tint; g.put([(x0, a, z), (x1, a, z), (x1, b, z), (x0, b, z)], [(0, 0, 1)] * 4, [(x0 / m, a / m), (x1 / m, a / m), (x1 / m, b / m), (x0 / m, b / m)], [[0, 1, 2], [0, 2, 3]], layer, t, snow=snow)
    for h in holes:
        if not h[4] or not y0 <= h[3] - h[4] < y1: continue
        x0, x1, _, top, r = h; n = 10; c = (x0 + x1) / 2; w = (x1 - x0) / 2; an = np.linspace(math.pi, 0, 2 * n + 1); P = [(c + w * math.cos(t), top - r + r * math.sin(t), z) for t in an]
        for i in range(2 * n):
            k = (x0, top, z) if i < n else (x1, top, z); T = [P[i], P[i + 1], k]; g.put(T, [(0, 0, 1)] * 3, [(q[0] / m, q[1] / m) for q in T], [[0, 1, 2]] if np.cross(np.subtract(T[1], T[0]), np.subtract(T[2], T[0]))[2] > 0 else [[0, 2, 1]], layer, zones(c, top) if zones else tint)
        g.put([(x0, top, z), (c, top, z), P[n]], [(0, 0, 1)] * 3, [(0, 0)] * 3, [[0, 2, 1]], layer, tint)
def reveal(g, h, d, layer, tint, sill=True):
    """The sides of a hole, d deep"""
    x0, x1, y0, y1, r = h; P = [(x0, y0), (x0, y1 - r)] + ([((x0 + x1) / 2 + (x1 - x0) / 2 * math.cos(t), y1 - r + r * math.sin(t)) for t in np.linspace(math.pi, 0, 15)[1:-1]] if r else []) + [(x1, y1 - r), (x1, y0)]
    if sill: P.append((x0, y0))
    L = 0
    for a, b in zip(P, P[1:]):
        t = unit(np.array([b[0] - a[0], b[1] - a[1], 0.])); n = (t[1], -t[0], 0); l = math.dist(a, b); m = LAY[layer][1]; g.put([(*a, 0), (*b, 0), (*b, -d), (*a, -d)], [n] * 4, [(0, L / m), (0, (L + l) / m), (d / m, (L + l) / m), (d / m, L / m)], [[0, 2, 1], [0, 3, 2]], layer, tint); L += l

L_ = [0.]
CLOTHS = [(.92, .70, .44), (.95, .78, .55), (.62, .20, .11), (.80, .50, .20), (.45, .42, .22), (.90, .66, .50)]
def behind(v, g, x, y, w, h, z, lit, q):
    """What one sees through a window: a bit of a room with a lamp in it and curtains before it, or dark glass with the curtains just to be made out"""
    c = np.array(CLOTHS[int(q.integers(len(CLOTHS)))]); fold = lambda u, n: .5 + .5 * np.sin(u * 6.2832 * n + 1.3 * np.sin(u * 9)); side = q.uniform(.16, .34)
    if not lit:
        nu = 36; U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, 5)); k = np.clip((side - np.minimum(U, 1 - U)) / .03, 0, 1) if q.random() < .7 else np.clip((.55 - V) / .05, 0, 1); t = .012 + k[..., None] * c * (.018 + .05 * fold(U, 9))[..., None]
        g.sheet(lambda u, v_: (x - w / 2 + w * u, y + h * v_, np.full_like(u, z)), nu, 4, 'paint', t, uv=lambda u, v_: (u * .3, v_ * .3), gloss=.95); return
    wall = np.array([(.80, .56, .32), (.66, .60, .40), (.82, .46, .28), (.70, .62, .50), (.52, .56, .46)][int(q.integers(5))]); warm = np.array([(1., .62, .30), (1., .70, .40), (1., .56, .24)][int(q.integers(3))]); a, b, d, up = x - w / 2 - .5, x + w / 2 + .4, 1.5, y + h + q.uniform(.12, .5); lx, ly, lz = x + q.uniform(-.25, .3) * w, up - .34, z - .8; lum = lambda px, py, pz: np.clip(.10 + .62 / (1 + ((px - lx) ** 2 + (py - ly) ** 2 + (pz - lz) ** 2) / .30), 0, 1)
    def plane(f, t, nu=6, nv=5): U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); P_ = np.broadcast_arrays(*f(U, V)); v.sheet(f, nu, nv, 'paint', lum(*P_)[..., None] * t * warm, uv=lambda u, v_: (u * .3, v_ * .3), emit=lit, both=True)
    plane(lambda u, s: (a + (b - a) * u, y - .1 + (up - y + .1) * s, np.full_like(u, z - d)), wall); plane(lambda u, s: (a + (b - a) * u, np.full_like(u, up), z - .02 - d * s), np.array((.92, .88, .80)))
    for e in (a, b): plane(lambda u, s: (np.full_like(u, e), y - .1 + (up - y + .1) * s, z - .02 - d * u), wall, 4, 4)
    if q.random() < .6: px = q.uniform(a + .5, b - .5); v.box((px, y + h * .62, z - d + .02), (.42, .52, .03), 'paint', tuple(np.array((.22, .12, .06)) * lum(px, y + h * .62, z - d + .1)), emit=lit)  # a picture on the wall
    else: v.box((a + .75, y + h * .4, z - d + .16), (.8, h * 1.1, .3), 'paint', tuple(np.array((.20, .10, .045)) * .6), emit=lit)  # a cupboard
    v.tube([(lx, up, lz), (lx, ly + .10, lz)], .006, 5, 'paint', (.02, .02, .02)); v.lathe([(.17, -.02), (.10, .10), (.03, .13)], 14, 'paint', tuple(warm), emit=lit * 2.6, cell=(0, 0, .1, .1)) if False else v.ball((lx, ly, lz), .10, 'paint', tuple(warm), 12, 8, emit=lit * 3.2)
    def drape(u0, u1, y0, y1, n, k, sheer=1.):
        nu = max(8, int(n * 7)); U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, 6)); s = (.42 + .58 * fold(U, n)) * (.72 + .28 * V) * k; v.sheet(lambda u, t: (x - w / 2 + w * (u0 + (u1 - u0) * u), y0 + (y1 - y0) * t, z - .07 + .020 * np.sin(u * 6.2832 * n + 1.3 * np.sin(u * 9))), nu, 5, 'paint', s[..., None] * (c * sheer + np.array((.95, .82, .62)) * (1 - sheer)) * warm, uv=lambda u, t: (u * .3, t * .3), emit=lit, both=True)
    kind = q.random()
    if kind < .50: drape(-.02, side, y, y + h, side * 12, .42); drape(1 - side, 1.02, y, y + h, side * 12, .42)
    elif kind < .72: drape(-.02, 1.02, y, y + h, 9, .40, .25)
    elif kind < .88: drape(-.02, 1.02, y, y + h * .52, 8, .42, .3); drape(-.02, 1.02, y + h * .86, y + h, 11, .36, .3)
    else: drape(-.02, side * .8, y, y + h, side * 10, .40); m = y + h * q.uniform(.45, .7); v.box((x, (m + y + h) / 2, z - .06), (w, y + h - m, .012), 'paint', tuple(np.array((.60, .42, .24)) * .42), emit=lit)
def arched(g, x0, x1, top, r, layer, tint, t=.17, out=.055):
    """The flat stone band round an arch, with a key stone and the two stones it rises from"""
    c, w = (x0 + x1) / 2, (x1 - x0) / 2; S = [(x0, .0, -1, 0), (x0, top - r, -1, 0)] + [(c + w * math.cos(a), top - r + r * math.sin(a), math.cos(a) * r, math.sin(a) * w) for a in np.linspace(math.pi, 0, 23)[1:-1]] + [(x1, top - r, 1, 0), (x1, 0, 1, 0)]; m = LAY[layer][1]; I = np.array([[q[0], q[1]] for q in S]); N_ = np.array([np.array(q[2:]) / math.hypot(*q[2:]) for q in S]); O = I + N_ * t; n = len(S); L = np.r_[0, np.cumsum(np.hypot(*np.diff(I, axis=0).T))]; z = np.full(n, out); o = np.zeros(n); T = [k for i in range(n - 1) for k in ([i, i + n + 1, i + 1], [i, i + n, i + n + 1])]
    for A, za, B, zb, nn in ((O, z, I, z, np.c_[o, o, o + 1]), (O, o, O, z, np.c_[N_, o]), (I, z, I, o, np.c_[-N_, o])): g.put(np.r_[np.c_[A, za], np.c_[B, zb]], np.r_[nn, nn], np.r_[np.c_[L / m, o], np.c_[L / m, o + t / m]], T, layer, tint)
    g.box((c, top + t * .55, out * .8), (.20, t * 1.5, out * 1.9), layer, tint, b=.012, skip='z')
    for x in (x0 - t / 2, x1 + t / 2): g.box((x, top - r, out * .7), (t + .06, .10, out * 1.7), layer, tint, b=.012, skip='z'); g.box((x, .22, out * .6), (t + .04, .44, out * 1.5), 'old', tint, b=.012, skip='z')
def anchor(g, x, y, k=1., cross=True):
    """The iron end of a tie rod that holds an old wall together"""
    [g.beam((x - s * .42 * k, y - .42 * k, .045), (x + s * .42 * k, y + .42 * k, .045 + .012 * s), .055, .022, 'iron', (.13, .12, .115), gloss=.3) for s in ((-1, 1) if cross else ())]; cross or g.beam((x, y - .36 * k, .045), (x, y + .36 * k, .045), .05, .022, 'iron', (.13, .12, .115), gloss=.3); g.ball((x, y, .06), .038, 'iron', (.13, .12, .115), 10, 6)
def walllamp(g, W, x, y, power=.55):
    """A lantern on an iron arm"""
    I = dict(layer='iron', tint=(.055, .055, .058)); g.box((x, y, .012), (.09, .30, .024), b=.006, **I); g.tube([(x, y - .10, .02), (x, y + .02, .22), (x, y + .14, .42), (x, y + .12, .50)], .012, 7, **I); g.tube([(x, y + .12, .50), (x, y + .04, .50)], .008, 6, **I)
    with g.at((x, y - .30, .50)):
        g.lathe([(.001, .36), (.035, .33), (.115, .27), (.12, .255), (.10, .25)], 4, **I); g.lathe([(.085, 0), (.09, .012), (.075, -.02), (.001, -.03)], 4, **I); [g.beam((sx * .058, .01, sz * .058), (sx * .078, .25, sz * .078), .010, .010, **I) for sx in (-1, 1) for sz in (-1, 1)]; g.ball((0, .12, 0), .036, 'paint', (1., .66, .32), 10, 8, emit=9.)
    GLOW.append((W.world(x, y - .18, .50), .05, power, WARM))
def pipe(g, x, H, z=.10):
    """A downpipe: the funnel under the eave, clamps, and the bent foot"""
    t = (.34, .30, .27); g.tube([(x, H + .10, z + .34), (x, H - .02, z + .26), (x, H - .30, z + .04), (x, H - .5, z)], .05, 9, 'iron', t); g.tube([(x, y, z) for y in np.linspace(.32, H - .5, 8)], .05, 9, 'iron', t); g.tube([(x, .34, z), (x, .18, z + .02), (x, .10, z + .13)], .052, 9, 'iron', t); g.lathe([(.05, 0), (.10, .12), (.105, .20), (.09, .20)], 14, 'iron', t) if False else None
    for y in np.arange(1.3, H - .6, 1.9): g.box((x, y, z - .04), (.135, .035, .13), 'iron', (.20, .18, .17), b=.006)
STRING_ = [(0, 0), (.045, .015), (.075, .06), (.075, .12), (.03, .15), (.03, .17)]
def window(g, x, y, w, h, lit=0., near=True, d=.16, frame_t=(.62, .60, .56), case=None, panes=(2, 3), arch=0, glow=(1., .70, .38)):
    """A wooden window in its hole, middle at x, sill at y"""
    f = .055; z = -d
    if near:
        for sx in (-1, 1): g.box((x + sx * (w / 2 - f / 2), y + h / 2, z + .03), (f, h, .06), 'paint', frame_t, b=.006)
        for yy in (y + f / 2, y + h - f / 2): g.box((x, yy, z + .03), (w, f, .06), 'paint', frame_t, b=.006)
        for i in range(1, panes[0]): g.box((x - w / 2 + w * i / panes[0], y + h / 2, z + .035), (f * (1.3 if panes[0] == 2 else .6), h, .05), 'paint', frame_t, b=.005)
        for i in range(1, panes[1]): g.box((x, y + h * i / panes[1], z + .028), (w, f * .55, .035), 'paint', frame_t, b=.004)
    if near and ROOMS[0] is not None: behind(ROOMS[0], g, x, y, w, h, z, lit, np.random.default_rng(int(abs(x * 977 + y * 331 + w * 71 + L_[0]) * 10) % 99991)); L_[0] += 1.7; return
    n = 6; q = R.random()
    def look(u, v):  # curtains and the lamp behind them
        k = .35 + .65 * np.clip(1.2 - ((u - .3 - .4 * q) ** 2 * 3 + (v - .75) ** 2 * 1.6), 0, 1); c = .55 + .45 * (np.abs(u - .5) > .27 + .05 * np.sin(v * 5)) * (.6 + .4 * np.sin(u * 60)); return k * c
    U, V = np.meshgrid(np.linspace(0, 1, n + 1), np.linspace(0, 1, n + 1)); K = look(U, V)[..., None]; t = np.array(glow) * K if lit else np.full((n + 1, n + 1, 3), .02)
    g.sheet(lambda u, v: (x - w / 2 + w * u, y + h * v, np.full_like(u, z)), n, n, 'paint', t, uv=lambda u, v: (u * .3, v * .3), gloss=.95 if not lit else .6, emit=lit)
def casing(g, x, y, w, h, t, tint, layer='plaster', out=.035, sill=True, hood=False):
    for sx in (-1, 1): g.box((x + sx * (w / 2 + t / 2), y + h / 2, out / 2), (t, h, out), layer, tint, b=.008, skip='z')
    g.box((x, y + h + t / 2, out / 2), (w + 2 * t, t, out), layer, tint, b=.008, skip='z')
    if sill: g.box((x, y - .04, .06), (w + 2 * t + .06, .08, .12), layer, tint, b=.012, skip='z'); g.cap((x, y, .06), w + 2 * t, .13, .055, n=(14, 4))
    if hood: g.box((x, y + h + t + .06, .08), (w + 2 * t + .14, .09, .16), layer, tint, b=.02, skip='z'); g.cap((x, y + h + t + .10, .08), w + 2 * t + .14, .17, .07, n=(14, 4))
def cornice(g, L, y, prof, layer, tint, x0=0., snow=True):
    """A moulding along the wall. prof: (out, up) from the wall below to the wall above"""
    pr = [np.array(q, float) for q in prof]; m = LAY[layer][1]; n = max(1, int(L / 4)); X = np.linspace(x0, x0 + L, n + 1)
    for a, b in zip(pr, pr[1:]):
        d = b - a; nr = unit(np.array([0, d[0] * -1 if False else -d[0], d[1]])); nr = np.array([0, -d[0], d[1]]) / math.hypot(*d); P = [(x, y + q[1], q[0]) for q in (a, b) for x in X]; k = n + 1; T = [t for i in range(n) for t in ([i, i + 1, i + 1 + k], [i, i + 1 + k, i + k])]; g.put(P, [nr] * len(P), [(p[0] / m, (p[1] + p[2]) / m) for p in P], T, layer, tint)
    if snow: o = max(q[0] for q in pr); t = max(q[1] for q in pr); g.sheet(lambda u, v: (x0 + L * u, y + t + .05 * np.sqrt(np.clip(1 - (2 * v - 1) ** 4, 0, 1)) * (1 + .5 * noise(u * L, v, 2.2, 3)), o * 1.02 * v), max(6, int(L / .35)), 4, 'snow', snow=1.)
CORN = [(0, 0), (.06, .02), (.06, .10), (.14, .16), (.20, .26), (.30, .32), (.34, .34), (.34, .44)]

def eye(u, w): return np.where(np.abs(u) < w, np.cos(np.clip(u / w, -1, 1) * math.pi / 2) ** 2, 0)
def roof(g, L, y0, run, rise, eyes=(), x0=0., over=.45, layer='tile', tint=(.40, .27, .21), snow=.5, hip=(None, None), near=True, ev=.36, ew=1.25, eh=.46, seed=1, wall=(.7, .64, .52)):
    """A slope of tiles above a front: from the eave up to the ridge, run back and rise up. eyes: where the eyes sit along it"""
    S = math.hypot(run, rise); sl = rise / run; nu = max(4, int(L / (.22 if near else .8))); m = LAY[layer][1]
    def P(u, v, lift=0):
        x = x0 + L * u; w = v; o = -over + (run + over) * v; a = (hip[0] or 0) * o; b = L - (hip[1] or 0) * o; xx = x0 + a + (b - a) * u; back = over - (run + over) * v; y = y0 - over * sl + (rise + over * sl) * v; sag = -.07 * np.sin(math.pi * v) * np.sin(math.pi * u) + .02 * noise(xx, v * S, .7, seed); return xx, y + sag + lift, back
    def hump(u, v):
        x = P(u, v)[0]; h = 0
        for e in eyes: h = h + eh * eye(x - e, ew) * (1 - np.clip((v - ev) * S / 2.6, 0, 1) ** 2 * (3 - 2 * np.clip((v - ev) * S / 2.6, 0, 1)))
        return h
    sn = lambda u, v: np.clip(snow * (.72 + .55 * (1 - v) + .55 * noise(u * L, v * S, .55, seed + 5)), 0, 1)
    uv = lambda u, v: ((x0 + L * u) / m, v * S / m)
    tn = lambda u, v: np.stack([np.broadcast_to(c * (1 + .16 * noise(u * L, v * S, .9, seed + 9)), u.shape) for c in tint], -1)
    def part(va, vb, up):
        n = max(2, int((vb - va) * S / (.25 if near else 1.2))); U, V = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(va, vb, n + 1)); g.sheet(lambda u, v: P(u, va + (vb - va) * v, hump(u, va + (vb - va) * v) if up else 0), nu, n, layer, tn(U, V), uv=lambda u, v: uv(u, va + (vb - va) * v), snow=sn(U, V))
    if not eyes: part(0, 1, False)
    else:
        part(0, ev, False); part(ev, 1, True)
        for i, e in enumerate(eyes):  # the lid is a row of tiles that stands out, under it a low window
            u = np.linspace(-ew, ew, 25); yb, zb = [q for q in (P(np.array((e - x0) / L), np.array(ev))[1:])]; h = eh * eye(u, ew)
            g.sheet(lambda a, b: (e - ew + 2 * ew * a, yb + h[(a * 24 + .5).astype(int)] * b, np.full_like(a, zb - .07)), 24, 2, 'old', (.66, .63, .57))
            g.tube([(e + a, yb + b + .012, zb + .03) for a, b in zip(u, h)], .035, 6, layer, tuple(c * 1.15 for c in tint), snow=.75)
            w = ew * .20; hh = eh * .56; g.sheet(lambda a, b: (e - w + 2 * w * a, yb + .04 + hh * b, np.full_like(a, zb - .062)), 1, 1, 'paint', (1., .62, .30) if i % 2 == 0 else (.015, .015, .017), gloss=.3, emit=.9 if i % 2 == 0 else 0.); [g.box((e + sx * w, yb + .04 + hh / 2, zb - .05), (.05, hh + .05, .05), 'dark', (.30, .22, .17)) for sx in (-1, 1)]; g.box((e, yb + .04 + hh, zb - .05), (2 * w, .05, .05), 'dark', (.30, .22, .17))
    for k, x in ((0, x0), (1, x0 + L)):
        if hip[k] is None: q_ = [(x, y0 - 3.5, 0), (x, y0, 0), (x, y0 + rise - .05, -run), (x, y0 - 3.5, -run)]; g.poly(q_ if k == 0 else q_[::-1], 'plaster', wall, axes=((0, 0, 1), (0, 1, 0))); g.tube([(x, y0 - over * sl + .03, over), (x, y0 + rise + .02, -run)], .07, 6, layer, tint, snow=.7)
    # the lip of snow at the eave, the gutter, some icicles
    n = nu; f = lambda u, v: (P(u, 0 * u)[0], P(u, 0 * u)[1] + .015 + (.075 + .03 * noise(u * L, 0, 1.3, seed + 2)) * np.sin(math.pi * np.clip(v, 0, 1)) + (1 - v) * .16 * sl - .03 * (v < .1), over + .035 * np.sin(math.pi * v) - (1 - v) * .16); g.sheet(f, n, 5, 'snow', snow=1.)
    if near:
        g.tube([(x0 + t * L, y0 - over * sl - .05, over + .055) for t in np.linspace(0, 1, 12)], .065, 10, 'iron', (.30, .27, .25)); 
        for x in R.random(int(L * 1.6)) * L: h = .06 + .26 * R.random() ** 2; g.lathe([(.0015, -h), (.007, -h * .5), (.013, 0)], 6, 'snow', (.9, .95, 1), gloss=.8) if False else icicle(g, (x0 + x, y0 - over * sl - .10, over + .09), h)
def icicle(g, at, h, r=.011):
    with g.at(at): g.lathe([(.001, -h), (r * .45, -h * .62), (r, -h * .1), (r * 1.2, .01)], 6, 'paint', (.80, .88, .95), gloss=.92, snow=0)
def chimney(g, x, y, z, w=.7, d=.55, h=1.6, tint=(.72, .70, .66)):
    g.box((x, y + h / 2, z), (w, h, d), 'old', tint, b=.02); g.box((x, y + h + .05, z), (w + .16, .12, d + .16), 'old', tint, b=.02); g.cap((x, y + h + .11, z), w + .16, d + .16, .13)

def flood(W, xs, power=1., z=.55, y=.12, colour=WARM, up=1., cone=1.15):
    for x in xs: p = W.world(x, y, z); q = W.world(x, y + 1.6 * up, z - .33); SPOTS.append((p, tuple(np.subtract(q, p)), power, colour, cone))
def floodlamp(g, x, z=.55): g.box((x, .06, z), (.30, .12, .24), 'iron', (.16, .16, .17), b=.02); g.box((x, .125, z), (.24, .012, .18), 'paint', (1., .72, .42), emit=5.)

def front(g, a, b, H, rows, tint, base=(.8, .55), roofs=None, near=True, corn=True, lit=.35, layer='plaster', quoin=None, seed=0, casec=None, doors=(), zone=None, floodp=1., floods=True, back=None):
    """A plain old house: rows = (sill, height, width, step, arch) for each floor. roofs: dict for roof(). near: with frames and sills; a number: only that far along it"""
    nr = (lambda x: near) if isinstance(near, bool) else (lambda x: x < near)
    q = np.random.default_rng(seed + 11); W = Wall(g, a, b); L = W.L; holes = []; wins = []; cc = casec or tuple(min(1, c * 1.12) for c in tint)
    with W:
        for (sy, h, w, step, arch) in rows:
            n = max(1, int(round((L - .9) / step))); xs = [(i + .5) * L / n for i in range(n)]
            for x in xs:
                if any(d[0] - w / 2 < x + 0 < d[1] + w / 2 and sy < d[3] for d in doors): continue
                holes.append((x - w / 2, x + w / 2, sy, sy + h, arch)); wins.append((x, sy, w, h, arch, q.random() < lit))
        for d in doors: holes.append((d[0], d[1], 0., d[3], d[4] if len(d) > 4 else 0))
        ht = base[0]; skin(g, L, 0, ht, [h for h in holes if h[2] < ht], 'old', tuple(c * base[1] for c in tint)); skin(g, L, ht, H, [(h[0], h[1], max(h[2], ht), h[3], h[4]) for h in holes if h[3] > ht], layer, tint, zone)
        e = [0., *[v for d in sorted(doors) if d[3] > ht for v in (d[0] - .17, d[1] + .17)], L]; [g.box(((a + b) / 2, ht, .02), (b - a, .07, .06), layer, cc, b=.02, skip='z') for a, b in zip(e[::2], e[1::2]) if b - a > .05]  # the plinth stops at every arch
        for (x, y, w, h, arch, on) in wins:
            t = zone(x, y) if zone else tint; reveal(g, (x - w / 2, x + w / 2, y, y + h, arch), .2, layer, t); window(g, x, y, w, h, lit=(q.uniform(.45, 1.) if on else 0.), near=nr(x), d=.17, panes=(2, 3 if h > 1.3 else 2)); nr(x) and not arch and casing(g, x, y, w, h, .13, cc, out=.03, hood=h > 1.6)
        if corn: cornice(g, L, H - .44, CORN, layer, cc)
        if near and len(rows) > 1:
            for lo_, hi_ in zip(rows, rows[1:]): cornice(g, L, hi_[0] - .34 if hi_[0] - lo_[0] - lo_[1] > .7 else (lo_[0] + lo_[1] + hi_[0]) / 2 + .10, STRING_, layer, cc)
        elif near and doors: cornice(g, L, max(d[3] for d in doors) + .42, STRING_, layer, cc)
        if near:
            for d in doors: arched(g, d[0], d[1], d[3], d[4] if len(d) > 4 else .01, layer, tuple(min(1., c * 1.06) for c in cc))
        if quoin:
            for sx, x in ((1, 0), (-1, L)):
                for i in range(int(H / .42)): w = .5 if i % 2 else .34; g.box((x + sx * w / 2, .3 + i * .42, .018), (w, .38, .036), layer, quoin, b=.01, skip='z')
        if roofs: roof(g, L, H, near=near is True, seed=seed + 3, wall=tint, **roofs)
        if floods:
            n = max(1, int(round(L / 4.6))); xs = [(i + .5) * L / n for i in range(n)]; xs = [x for x in xs if not any(d[0] - .3 < x < d[1] + .3 for d in doors)]; flood(W, xs, floodp); [floodlamp(g, x) for x in xs if nr(x)]
        if near: pipe(g, .18, H)
    return W

def arcade(g, W, x0, x1, top, r, depth, tint, lamp=True, back=False, colour=(1., .50, .18), layer='plaster', k=1., win=None):
    """An open arch with a vaulted room or a way through behind it"""
    c = (x0 + x1) / 2; w = (x1 - x0) / 2; n = 14; an = np.linspace(math.pi, 0, n + 1); sec = [(x0, 0)] + [(c + w * math.cos(t), top - r + r * math.sin(t)) for t in an] + [(x1, 0)]; L = np.concatenate([[0], np.cumsum([math.dist(a, b) for a, b in zip(sec, sec[1:])])]); m = LAY[layer][1]; N = max(3, int(depth / .8))
    P = np.array([[(x, y, -depth * j / N) for x, y in sec] for j in range(N + 1)]); U = np.array([[(l / m, depth * j / N / m) for l in L] for j in range(N + 1)]); nr = []
    for i in range(len(sec)):
        a = sec[max(0, i - 1)]; b = sec[min(len(sec) - 1, i + 1)]; t = unit(np.array([b[0] - a[0], b[1] - a[1], 0.])); nr.append((t[1], -t[0], 0))
    k0 = len(sec); T = [t for j in range(N) for i in range(k0 - 1) for t in ([j * k0 + i, (j + 1) * k0 + i + 1, j * k0 + i + 1], [j * k0 + i, (j + 1) * k0 + i, (j + 1) * k0 + i + 1])]; g.put(P.reshape(-1, 3), np.tile(nr, (N + 1, 1)), U.reshape(-1, 2), T, layer, tint)
    if back:
        with g.at((x0, 0, -depth)): skin(g, x1 - x0, 0, top, [(win[0] - x0, win[1] - x0, win[2], win[3], 0)] if win else [], layer, tint); win and reveal(g, (win[0] - x0, win[1] - x0, win[2], win[3], 0), .16, layer, tint)
    if lamp:
        for z in np.arange(1.6, depth, 3.4): p = W.world(c, top - .42, -z); GLOW.append((p, .09, 1.5 * k, colour)); g.ball((c, top - .42, -z), .085, 'paint', (1., .62, .28), 12, 8, emit=9.); g.tube([(c, top - .34, -z), (c, top - .01, -z)], .012, 6, 'iron', (.1, .1, .1))
