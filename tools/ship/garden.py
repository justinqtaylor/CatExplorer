# python garden.py <work folder> : puts the garden together (deck 6) and writes a world.pkl of its own for bake.py and pack.py, so that nothing else of the ship has to be made anew.
# Looked at while it was built: greenhouses with raised beds and tomatoes on strings, rooms with fish tanks that water the beds, the plant chambers on the space station, old orchard trees.
# Everything is built in the frame of one of the twelve sides: x along the wall, y up from the deck, z away from the middle of the ship. What stands where is in src/levels/ship/garden.json.
import sys, os, json, math, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
import kit, geo, layers
MORE = dict(soil=(21, .9), bark=(22, .8), birch=(23, .55), clay=(24, .5), moss=(25, .9), pebble=(26, .42)); layers.LAY.update(MORE); geo.LAY.update(MORE); LEAF = 27
import hold as h, commons as cm, fittings as F
from leaves import Leaves, expand
import greens, tied
P, K = h.P, h.DECK['garden']; Y, H = K['y'], K['h']; HULL, OUT, TAN, INNER = h.HULL, h.OUT, h.TAN, h.INNER; N = P['rooms']['garden']['n']; PI = math.pi; pr = cm.pr; W2 = HULL * TAN; PLAN = json.load(open(h.SHIP + 'garden.json')); WIN = PLAN['window']; THINGS = {o['id']: o for o in PLAN['things'] if 'id' in o}
SAGE, MINT, HIGH, FERN, LARCH, LARCH2, WORN, ZINC, COPPER, SLAB = (.115, .160, .105), (.150, .195, .130), (.170, .205, .145), (.060, .105, .055), (.33, .225, .130), (.22, .145, .082), (.235, .172, .112), (.44, .45, .44), (.50, .24, .12), (.105, .110, .096)
SUN, DAYLIGHT, PLUM = (1., .90, .74), (1., .96, .88), (1., .28, .62)
A_ = kit.Area('garden'); EARTH = geo.Geo('earth_garden'); EARTH.M = A_.M; GREEN_ = Leaves()  # earth: what is made of the pictures of the garden: soil, bark, clay, moss, pebbles

# What the setting Low leaves out: small things nobody misses there. Whatever is made while FINE is above 0 belongs to it. MID: what is there, but goes when it is some way off, on Low sooner than on Photo. STAY: cushions of moss, which are cheap; Low keeps them near by, or their shadows would lie there alone
FINE, MID, STAY = [0], [0], [0]; put_ = geo.Geo.put
def put(s, *q, **k): put_(s, *q, **k); s.__dict__.setdefault('fine', []).append(2 if FINE[0] else 3 if STAY[0] else 1 if MID[0] else 0)
geo.Geo.put = put
class tiny:
    """The same tools, for small things"""
    def __init__(s, g): s.g = g
    def __getattr__(s, k):
        def f(*q, **w): FINE[0] += 1; r = getattr(s.g, k)(*q, **w); FINE[0] -= 1; return r
        return f
class mid(tiny):
    """And for what is in between"""
    def __getattr__(s, k):
        def f(*q, **w): MID[0] += 1; r = getattr(s.g, k)(*q, **w); MID[0] -= 1; return r
        return f
class stay(tiny):
    def __getattr__(s, k):
        def f(*q, **w): STAY[0] += 1; r = getattr(s.g, k)(*q, **w); STAY[0] -= 1; return r
        return f
class Own: bolts, cables = staticmethod(kit.bolts), staticmethod(kit.cables)
bolts = kit.bolts = h.bolts = cm.bolts = F.bolts = tiny(Own).bolts; cables = h.cables = tiny(Own).cables

def light(a, c, along, down, l, w, power, colour=SUN, spread=170, kind='main'):
    M = a.M[-1][:3, :3]; x, d = unit(np.asarray(along, float)), unit(np.asarray(down, float)); kit.LIGHTS.append((kind, (a.M[-1] @ np.append(c, 1))[:3], M @ x, M @ np.cross(d, x), M @ d, l, w, power, colour, spread))
def leaves(a, *q, **k): GREEN_.add(*q, **k); GREEN_.place(a.M[-1], len(GREEN_.rows) - 1)
def ring(z0, z1, n, f, gap=.004):
    """The deck between two distances from the middle, in n plates: f(k, x at u, z at v)"""
    for k in range(n): f(k, lambda u, v, k=k: (-1 + 2 * (k + u) / n) * ((z0 + gap + v * (z1 - z0 - 2 * gap)) * TAN) + gap * (1 - 2 * u), lambda v: z0 + gap + v * (z1 - z0 - 2 * gap))

# ---- the room
def wall(a, i):
    q = np.random.default_rng(1600 + i); g, go = a.room, a.goods
    with a.side(i, Y):
        for x_, w_ in ((0, 2 * W2 + .5),) if i else [(s * (WIN['w'] / 2 + .08 + W2 + .25) / 2, W2 + .17 - WIN['w'] / 2) for s in (-1, 1)]: g.box((x_, H / 2, HULL + .26), (w_, H, .04), 'paint', (.10, .11, .08), skip='xXyYZ', b=0)
        g.box((0, .07, HULL + .03), (2 * W2 + .1, .14, .10), 'rubber', DARK, b=.01, gloss=.25, skip='Zy')
        rows = ((.15, 2.37), (2.55, 4.66), (4.86, 6.92)); wx = WIN['w'] / 2 + .26
        for r, (y0, y1) in enumerate(rows):
            for k in range(3 if i else 2):
                if i: w = 2 * W2 / 3; x = -W2 + (k + .5) * w
                else: w = W2 - wx; x = (-1 if k == 0 else 1) * (wx + w / 2)
                c = (x, (y0 + y1) / 2, HULL + .035); t = shade(SAGE if r == 0 else MINT if r == 1 else HIGH, .05); vent = r == 1 and i and k == (i + 4) % 3
                plate(g, c, w - .014, y1 - y0, t=.02, r=.05, tint=t, gloss=.40, snow=.22 + .14 * q.random(), hole=(w - .5, .62, .05) if vent else None); m = np.linspace(-(y1 - y0) / 2 + .05, (y1 - y0) / 2 - .05, 4); bolts(go, [(x + s * (w / 2 - .045), c[1] + e, HULL + .015) for s in (-1, 1) for e in m], r=.008)
                if vent: [go.box((x + (e - 1.5) * (w - .54) / 4, c[1] - .28 + j * .047, HULL + .045), ((w - .54) / 4, .032, .035), 'paint', (.10, .13, .09), b=0, gloss=.3, skip='xXZ') for j in range(13) for e in range(4)]
                if r == 0: card(a.ink, 'dirt', f'd{[2, 4, 10, 12][int(q.integers(4))]}', (x + q.uniform(-.3, .3), y0 + q.uniform(.15, .4), HULL + .013), .9, tint=(.09, .085, .06), h=.5, lift=.0018, seg=2)
        for y in (2.46, 4.76): g.box((0, y, HULL + .03), (2 * W2 + .1, .13, .10), 'paint', FERN, b=.008, gloss=.4, skip='Z', snow=.35) if i else [g.box((s * (wx + (W2 - wx) / 2), y, HULL + .03), (W2 - wx, .13, .10), 'paint', FERN, b=.008, gloss=.4, skip='Z', snow=.35) for s in (-1, 1)]
        if i:  # water: a line of copper and one of zinc, with a tap at every bed
            for y, z, r, t in ((2.62, HULL - .10, .024, ZINC), (2.72, HULL - .10, .017, COPPER)): go.tube([(x, y, z) for x in np.linspace(-W2 + .1, W2 - .1, 9)], r, 10, 'metal', t, gloss=.6)
            [go.box((x, 2.66, HULL - .06), (.035, .20, .10), 'metal', STEEL, b=.004, gloss=.5) for x in np.linspace(-W2 + .4, W2 - .4, 5)]
def tap(a, c, y=.62):
    """A pipe that comes down the wall, with a red wheel"""
    g = mid(a.goods); x, z = c; g.tube(curve([(x, 2.62, z), (x, 2.4, z), (x, 1.5, z), (x, y + .02, z)], .3), .017, 10, 'metal', ZINC, gloss=.6); t = pr(25); g.tube(np.stack([x + .042 * np.cos(t), y + .34 + .042 * np.sin(t), 0 * t + z - .055], 1), .0065, 8, 'paint', RED, gloss=.5, caps=False); [g.beam((x - .04 * math.cos(b), y + .34 - .04 * math.sin(b), z - .055), (x + .04 * math.cos(b), y + .34 + .04 * math.sin(b), z - .055), .009, .005, 'paint', RED, gloss=.5) for b in (.4, 1.45, 2.5)]; g.tube([(x, y + .34, z - .06), (x, y + .34, z)], .009, 8, 'metal', COPPER, gloss=.6); g.tube([(x, y + .28, z), (x, y + .40, z)], .026, 12, 'metal', COPPER, gloss=.55); g.tube(curve([(x, y + .04, z), (x, y, z - .02), (x, y - .01, z - .09), (x, y - .06, z - .13)], .02), .015, 10, 'metal', COPPER, gloss=.6)
def rib(a, i):
    q = np.random.default_rng(1700 + i)
    with a.at((0, Y, 0), ay=(i + .5) * T30):
        z0, z1 = HULL + .05, HULL / math.cos(PI / 12) + .1; g = a.room; g.box((0, H / 2, z0), (.22, H, .024), 'paint', FERN, b=.006, gloss=.40, skip='yY', snow=.4); g.box((0, H / 2, (z0 + z1) / 2), (.05, H, z1 - z0), 'paint', FERN, b=.004, gloss=.35, skip='yYZ'); [bolts(a.goods, [(s * .08, y, z0 - .012) for y in np.arange(.12, H, .48)], r=.009) for s in (-1, 1)]
        c = math.cos(PI / 12); g.beam((0, H - .11, OUT / c + .05), (0, H - .11, z1), .14, .20, 'paint', FERN, b=.012, gloss=.38, snow=.3); s = 1 if q.random() < .5 else -1; cables(a.goods, [(s * .17, H - .05, z0 + .1), (s * .18, 5.2, z0 + .1), (s * .16, 3.4, z0 + .1), (s * .18, 1.6, z0 + .1), (s * .17, .1, z0 + .1)], n=4, wide=.018, seed=i + 60)
def rails(a):
    # A handrail beside every post and not on it: when the engines rest its lamps turn amber, and on the green of a post that would look like yellow paint
    for i, s in ((0, 1), (0, -1), (-2, 1), (2, -1)):
        with a.side(i, Y): x = s * (W2 - .42); rail(a, (x, .75, HULL + .024), (x, 2.25, HULL + .024), tint=(.10, .30, .10))
        for k in range(-3, 0): kit.LIGHTS[k] = (*kit.LIGHTS[k][:7], kit.LIGHTS[k][7] * .012, *kit.LIGHTS[k][8:])  # they are few, and the wall behind them is right there
def floor(a, i):
    q = np.random.default_rng(1800 + i); g = a.room; D1 = HULL + .03; rows = 8; dz = (D1 - OUT) / rows
    with a.side(i, Y):
        g.poly([(-W2 - .1, -.03, D1 + .1), (W2 + .1, -.03, D1 + .1), (INNER, -.03, OUT - .1), (-INNER, -.03, OUT - .1)], 'paint', (.0135, .0142, .0135), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), emit=1.)
        BEDS = [(o['on'][2], o['on'][1], o['size'][0] / 2, o['size'][2] / 2) for o in PLAN['things'] if o['on'][0] == i and o['k'] in ('planter', 'bed', 'tub', 'channel', 'tank')]; beside = lambda x, z: np.min([np.hypot(np.maximum(np.abs(x - x0) - w_, 0), np.maximum(np.abs(z - z0) - d_, 0)) for x0, z0, w_, d_ in BEDS], axis=0)
        wet = lambda x, z: np.clip(np.clip(geo.noise(x + i * 7.3, z, .9, 21, 3) * 1.5 - .05, 0, 1) * np.clip(geo.noise(x, z + i * 3.1, 5., 22, 2) * .8 + .7, 0, 1) + np.clip(.62 + 1.1 * geo.noise(x + i * 5.1, z, 1.7, 23, 3), 0, 1.1) * np.maximum(np.exp(-((z - 7.0) / .34) ** 2), .9 * np.exp(-(beside(x, z) / .17) ** 2)), 0, 1)  # where water has been spilled it is darker, and shines: most of all at the gutter and along the beds
        for r in range(rows):
            z0, z1 = OUT + r * dz, OUT + (r + 1) * dz; n = max(1, round(2 * z0 * TAN / 1.15)); mid = (z0 + z1) / 2
            if r == 2:  # the gutter that goes round the whole room, under a grating
                z1 -= .22; g.poly([(-z1 * TAN, -.026, z1), (z1 * TAN, -.026, z1), ((z1 + .22) * TAN, -.026, z1 + .22), (-(z1 + .22) * TAN, -.026, z1 + .22)], 'paint', (.006, .006, .006), n=(0, 1, 0)); x1 = (z1 + .11) * TAN; [(tiny(a.goods) if j % 4 else a.goods).box((x, -.007, z1 + .11), (.010, .014, .184), 'metal', (.36, .365, .36), b=0, gloss=.55, skip='yZz') for j, x in enumerate(np.arange(-x1 + .02, x1, .034))]; [a.goods.box((0, -.006, z1 + e), (2 * (z1 + e) * TAN, .013, .012), 'metal', (.40, .405, .40), b=.001, gloss=.55) for e in (.008, .212)]
            def f(k, X, Z):
                t = np.array(shade(SLAB, .07)); g.sheet(lambda u, v: (X(u, v), 0 * u, Z(v)), 6, 5, 'coat', lambda_tint(t, X, Z, wet), uv=lambda u, v, o=q.random(2): (X(u, v) / 1.7 + o[0], Z(v) / 1.7 + o[1]), flip=True, gloss=lambda_gloss(X, Z, wet), snow=float(np.clip(.30 + .45 * math.exp(-((mid - 5.2) / 1.0) ** 2) + q.normal() * .06, 0, .8))); bolts(a.goods, [(X(u, v), .0002, Z(v)) for u in (.06, .94) for v in (.07, .93)], n=(0, 1, 0), r=.010, h=.0012, tint=(.30, .30, .30))
            ring(z0, z1, n, f)
        CRUMB = []
        for x0, z0, w_, d_ in BEDS:  # and there are crumbs of earth at their edges
            for _ in range(int(9 * (w_ + d_) + 3)):
                e = q.integers(4); u = q.uniform(-1, 1); c = np.array([x0 + (u * w_ if e < 2 else (1 if e == 2 else -1) * w_), 0, z0 + (u * d_ if e > 1 else (1 if e else -1) * d_)]); o = np.array([(e == 2) * 1. - (e == 3) * 1., 0, (e == 1) * 1. - (e == 0) * 1.])
                if abs(c[0]) > c[2] * TAN or i == 0 and abs(c[0]) < .66: continue
                for _ in range(int(q.integers(3, 9))): r_ = .0035 + .010 * q.random() ** 3; p_ = c + o * (.015 + abs(q.normal()) * .07) + np.array([q.normal(), 0, q.normal()]) * [.07, 0, .07] * (1 - np.abs(o)); CRUMB.append((*p_, r_))
                if q.random() < .30: card(a.ink, 'dirt', f'd{[2, 4, 7, 10, 12, 15, 3][int(q.integers(7))]}', tuple(c + o * .10), q.uniform(.30, .75), n=(0, 1, 0), right=(math.cos(u * 6), 0, math.sin(u * 6)), tint=(.040, .028, .018), h=q.uniform(.25, .6), lift=.0018, seg=2)
        if CRUMB:  # each is a small heap with five sides
            C_ = np.array(CRUMB); m = len(C_); b = np.arange(5) * 2 * PI / 5 + q.random((m, 1)) * 6; r_ = C_[:, 3:] * q.uniform(.7, 1.35, (m, 5)); o = np.stack([np.cos(b), 0 * b, np.sin(b)], -1); V = np.concatenate([C_[:, None, :3] + o * r_[..., None], C_[:, None, :3] + np.stack([0 * C_[:, 3], C_[:, 3] * 1.3, 0 * C_[:, 3]], 1)[:, None]], 1); N_ = np.concatenate([unit(o + [0, .5, 0]), np.tile([[[0, 1., 0]]], (m, 1, 1))], 1); T = np.array([[5, (j + 1) % 5, j] for j in range(5)]); tiny(EARTH).put(V.reshape(-1, 3), N_.reshape(-1, 3), V.reshape(-1, 3)[:, [0, 2]] / .9, (T[None] + np.arange(m)[:, None, None] * 6).reshape(-1, 3), 'soil', (.050, .034, .023), gloss=.1)
        for _ in range(7): z = q.uniform(5, 11.8); x = q.uniform(-1, 1) * z * TAN * .8; card(a.ink, 'dirt', f'd{[2, 4, 7, 10, 12, 15, 3][int(q.integers(7))]}', (x, 0, z), q.uniform(.6, 1.4), n=(0, 1, 0), right=(math.cos(q.random() * 6), 0, math.sin(q.random() * 6)), tint=(.050, .036, .022), h=q.uniform(.5, 1.2), lift=.0018, seg=3)  # earth that was carried around on boots
def lambda_tint(t, X, Z, wet): u, v = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 6)); return t[None, None] * (1 - .52 * wet(X(u, v), Z(v))[..., None])
def lambda_gloss(X, Z, wet): u, v = np.meshgrid(np.linspace(0, 1, 7), np.linspace(0, 1, 6)); return .42 + .50 * np.clip(wet(X(u, v), Z(v)) * 1.3, 0, 1)
def plank(a, c, d, axis, out, tint, b=.005, gloss=.16, k=.10, step=.42, sides=1):
    """A board of which one side is never seen: only its face, the soft edges beside it and its narrow sides. axis: the way it runs, out: the axis its face looks along, with its sign. sides 0: not even the narrow ones"""
    c, d = np.asarray(c, float), np.asarray(d, float); o, sg = abs(out) - 1, 1 if out > 0 else -1; w = 3 - axis - o; L, hw, ho = d[axis], d[w] / 2, d[o] / 2; n = max(1, round(L / step)); t = np.linspace(-L / 2, L / 2, n + 1); S_ = [(-hw, ho - b, -1, 0), (-hw + b, ho, 0, 1), (hw - b, ho, 0, 1), (hw, ho - b, 1, 0)]; S_ = [(-hw, -ho, -1, 0), *S_, (hw, -ho, 1, 0)] if sides else S_; m = len(S_); P, N_, U = np.zeros((n + 1, m, 3)), np.zeros((n + 1, m, 3)), np.zeros((n + 1, m, 2)); per = np.cumsum([0] + [math.dist(S_[i][:2], S_[i + 1][:2]) for i in range(m - 1)]); u0 = kit.q0.random(2); g = cm.NOW[0].goods; col = cm.board(tint, k); g_ = layers.LAY['wood'][1]
    for i, (x, y, nx, ny) in enumerate(S_): P[:, i, w], P[:, i, o], P[:, i, axis] = x, y * sg, t; N_[:, i, w], N_[:, i, o] = nx, ny * sg; U[:, i, 0], U[:, i, 1] = t / g_ + u0[0], per[i] / g_ + u0[1]
    i0 = np.arange(n)[:, None] * m + np.arange(m - 1); T = np.concatenate([np.stack([i0, i0 + 1, i0 + m + 1], -1).reshape(-1, 3), np.stack([i0, i0 + m + 1, i0 + m], -1).reshape(-1, 3)]); g.put(P + c, N_, U, T, 'wood', col, gloss=gloss)
    for r_, s_ in ((0, -1), (n, 1)): e = np.zeros(3); e[axis] = s_; g.put(P[r_] + c, np.tile(e, (m, 1)), P[r_][:, [w, o]] / g_, [[0, i, i + 1] for i in range(1, m - 1)], 'wood', col, gloss=gloss)
def duckboards(a):
    """A path of wooden slats from the hatch to the window"""
    q = np.random.default_rng(5); w = 1.25
    with a.side(0, Y):
        for z in np.arange(OUT + .32, 11.45, .118): plank(a, (q.normal() * .004, .028, z), (w, .020, .098), 0, 2, WORN if q.random() < .7 else LARCH2, b=.004, gloss=.24, k=.16)
        [cm.wood(a.room, (x, .010, (OUT + .28 + 11.45) / 2), (.05, .018, 11.45 - OUT - .3), LARCH2, b=.002, gloss=.1, grain=2) for x in (-.5, 0, .5)]
def ceiling(a, i):
    q = np.random.default_rng(1900 + i); g = a.room
    with a.side(i, Y):
        for r, (z0, z1) in enumerate(zip(np.linspace(OUT, HULL + .1, 6), np.linspace(OUT, HULL + .1, 6)[1:])):
            wa, wb = z0 * TAN - .01, z1 * TAN - .01; g.poly([(-wa, H, z0 + .008), (wa, H, z0 + .008), (wb, H, z1 - .008), (-wb, H, z1 - .008)], 'paint', shade((.150, .180, .130), .05), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), off=q.random(2), gloss=.3, snow=.15)
            if r: g.box((0, H - .07, z0), (2 * wa, .14, .07), 'paint', FERN, b=.006, gloss=.35, skip='xXY', snow=.2)
        z = 7.0; go = a.goods; go.tube([(x, H - .42, z) for x in np.linspace(-z * TAN - .02, z * TAN + .02, 4)], .11, 14, 'metal', (.40, .41, .40), gloss=.45, caps=False); [strip(go, [(x, H - .42 + .115 * math.sin(t) if abs(t) < PI / 2 else H - .02, z + .115 * math.cos(t)) for t in np.linspace(-PI / 2 - .01, PI / 2 - .01, 9)], [(0, math.sin(t), math.cos(t)) for t in np.linspace(-PI / 2, PI / 2, 9)], .03, tint=(.2, .2, .19)) for x in (-1.2, 1.2)]
        # the line that makes the mist in the morning: a thin steel pipe with small nozzles
        for z in (6.0, 10.4):
            e = z * TAN; go.tube([(x, 5.05, z) for x in np.linspace(-e, e, 5)], .011, 8, 'metal', STEEL, gloss=.65, caps=False); [(tiny(go).tube([(x, 5.05, z), (x, 5.012, z)], .013, 10, 'metal', COPPER, gloss=.6), tiny(go).tube([(x, 5.012, z), (x, 5.0, z)], .006, 8, 'metal', COPPER, gloss=.6)) for x in np.linspace(-e + .35, e - .35, 4)]; [go.tube([(x, 5.06, z), (x, H - .1, z)], .0025, 5, 'metal', STEEL, gloss=.6, caps=False) for x in (-e * .6, e * .6)]
def window(a):
    """One tall window, round at both ends, with a bar across it, high enough that nobody has it in front of the planet"""
    w, y0, y1, r = (WIN[k] for k in ('w', 'y0', 'y1', 'r')); hh = y1 - y0; cy = (y0 + y1) / 2
    with a.side(0, Y):
        g, go = a.room, a.goods; plate(g, (0, (.15 + 6.92) / 2, HULL + .035), w + .52, 6.92 - .15, t=.02, r=.05, tint=SAGE, gloss=.4, snow=.3, hole=(w + .10, hh + .10, r + .05), seg=10) if False else None
        # the wall round it, in one piece: from the edge of the opening to a square one
        n = 72; t = np.linspace(0, 2 * PI, n + 1)[:-1] + PI / n; A = outline(w + .06, hh + .06, r + .03, 17); X = w / 2 + .255; Y0, Y1 = .15 - cy, 6.92 - cy; d = A - np.clip(A, [-w / 2 - .03 + r + .03, -hh / 2 - .03 + r + .03], [w / 2 + .03 - r - .03, hh / 2 + .03 - r - .03]); d = unit(d); s = np.minimum(np.where(np.abs(d[:, 0]) > 1e-6, (np.sign(d[:, 0]) * X - A[:, 0]) / np.where(np.abs(d[:, 0]) > 1e-6, d[:, 0], 1), 9e9), np.where(np.abs(d[:, 1]) > 1e-6, (np.where(d[:, 1] > 0, Y1, Y0) - A[:, 1]) / np.where(np.abs(d[:, 1]) > 1e-6, d[:, 1], 1), 9e9)); B_ = A + d * s[:, None]; n = len(A); i = np.arange(n); j = (i + 1) % n
        V = np.r_[np.c_[A, np.zeros(n)], np.c_[B_, np.zeros(n)]] + [0, cy, HULL + .015]; T = np.concatenate([np.stack([i, j, n + j], 1), np.stack([i, n + j, n + i], 1)]); g.put(V, np.tile([0, 0, -1.], (2 * n, 1)), V[:, :2], T, 'paint', SAGE, gloss=.4, snow=.3)
        for sx in (-1, 1):
            for up in (0, 1): c_ = np.array([sx * X, Y1 if up else Y0]); k = np.where((np.sign(d[:, 0]) == sx) & ((d[:, 1] > 0) == bool(up)))[0]; a_ = [B_[q] for q in k if abs(abs(B_[q, 0]) - X) < 1e-6]; b_ = [B_[q] for q in k if abs(B_[q, 1] - c_[1]) < 1e-6]; pa = max(a_, key=lambda q: q[1] * (1 if up else -1)); pb = max(b_, key=lambda q: abs(q[0])); V = np.array([[*pa, 0], [*c_, 0], [*pb, 0]]) + [0, cy, HULL + .015]; g.put(V, np.tile([0, 0, -1.], (3, 1)), V[:, :2], [[0, 1, 2]], 'paint', SAGE, gloss=.4, snow=.3)
        was = h.outline, h.plate; h.outline = lambda w, hh, r, seg: kit.outline(w, hh, r, 26 if seg == 6 else 13); h.plate = lambda *q, seg=6, **k: plate(*q, seg=26, **k)  # its corners are ten times as large as those of a hatch, so they need more steps
        with a.at((0, cy, HULL + .02)): h.frame_(a, w, hh, r, -.06, .34, out=.12, tint=FERN)
        h.outline, h.plate = was
        for y in (y0 + hh * .70,): g.box((0, y, HULL + .22), (w, .075, .09), 'paint', FERN, b=.010, gloss=.4, snow=.3, skip='xX')
        light(a, (0, cy, HULL + .14), (0, 1, 0), (0, 0, -1), hh - 1.4, w - 1.2, WINDOW, (1., 1., 1.), 160, 'day')  # the light of the planet is baked by itself, so that it stays when the lamps go down. The game gives it its color
def bulkhead(a, s):
    """The walls at both ends are those of the hold, in the colors of the garden and with sheets of metal instead of cloth, because it is damp here"""
    was = h.WHITE, h.blanket; h.WHITE = SAGE; h.blanket = lambda a, x0, x1, y0, y1, z, seed=0, **k: plate(a.room, ((x0 + x1) / 2, (y0 + y1) / 2, .045), x1 - x0 + .02, y1 - y0, t=.03, r=.05, tint=shade(SAGE, .05), snow=.2); h.bulkhead(a, s, 'garden'); h.WHITE, h.blanket = was
    with a.at((0, Y, 0), ay=s * (N + .5) * T30): a.room.box((-s * .11, H / 2, 12.90), (.24, H, .26), 'paint', FERN, b=.008, gloss=.40, skip='yYZ', snow=.4); a.room.box((-s * .11, .07, 12.86), (.28, .14, .28), 'rubber', DARK, b=.01, gloss=.25, skip='yZ')  # a post in the corner

# ---- lamps
def sun(a, x, y, z, L=1.7, w=.5, power=150., turn=0.):
    """A large lamp for trees: a flat frame full of small lights, on four wires"""
    with a.at((x, y, z), ay=turn):
        g, go = a.room, a.goods; g.box((0, .045, 0), (L + .10, .05, w + .10), 'metal', (.40, .41, .40), b=.006, gloss=.5); g.box((0, .012, 0), (L + .02, .02, w + .02), 'plast', SUN, b=.004, emit=30., gloss=.3); [tiny(go).box((0, -.002, z_), (L + .06, .012, .012), 'metal', (.30, .31, .30), b=.001, gloss=.5) for z_ in np.linspace(-w / 2, w / 2, 5)]; [tiny(go).box((x_, -.002, 0), (.012, .012, w + .06), 'metal', (.30, .31, .30), b=.001, gloss=.5) for x_ in np.linspace(-L / 2, L / 2, 8)]
        for k in range(9): tiny(go).box((-L / 2 + (k + .5) * L / 9, .10, 0), (.012, .06, w * .9), 'metal', (.34, .35, .34), b=.001, gloss=.5)
        [go.tube([(sx * L * .42, .07, sz * w * .4), (sx * L * .30, H - y, sz * w * .2)], .003, 5, 'metal', STEEL, gloss=.6, caps=False) for sx in (-1, 1) for sz in (-1, 1)]; cables(go, [(L * .2, .12, 0), (L * .22, .5, .02), (L * .2, H - y, 0)], n=2, r=.006, wide=.006, seed=3)
        light(a, (0, -.02, 0), (1, 0, 0), (0, -1, 0), L, w, power, SUN, 165); light(a, (0, .20, 0), (1, 0, 0), (0, 1, 0), L, w, power * .20, DAYLIGHT, 170)  # some of it goes up, so that the ceiling isn't dark
def bar(a, x, y, z, L, power=130., top=None, colour=DAYLIGHT, along=(1, 0, 0)):
    """A narrow lamp over a bed, on two wires"""
    go = a.goods; u = np.asarray(along, float); c = np.array([x, y, z]); go.beam(c - u * L / 2 + (0, .022, 0), c + u * L / 2 + (0, .022, 0), .085, .035, 'metal', (.46, .47, .46), b=.006, gloss=.5); go.beam(c - u * (L / 2 - .02), c + u * (L / 2 - .02), .055, .012, 'plast', colour, b=.004, emit=22., gloss=.3); top = top or H - .1; [go.tube([c + u * e * L * .4 + (0, .04, 0), (*(c + u * e * L * .4 + (0, 0, 0))[[0]], top, (c + u * e * L * .4)[2])], .0028, 5, 'metal', STEEL, gloss=.6, caps=False) for e in (-1, 1)]; light(a, c - (0, .012, 0), u, (0, -1, 0), L - .04, .055, power, colour, 150)
WINDOW, FILL, GALLERY = 12., (.86, 1., .84), 6.5
def spot(a, o):
    """A strong lamp no wider than a plate, on a bracket under the ceiling. Because it is so small, every leaf in its way throws a clear shadow on the floor"""
    p, q = np.array(o['at'], float), np.array(o['aim'], float); d = unit(q - p); u = unit(np.cross(d, [0, 0, 1.] if abs(d[2]) < .8 else [1., 0, 0])); v = np.cross(u, d); r = o['size'] / 2; g, go = a.room, a.goods; M = np.eye(4); M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = u, -d, v, p; a.M.append(a.M[-1] @ M)
    go.lathe([(.001, -.006), (r * .98, -.006)], 26, 'plast', SUN, emit=34., gloss=.3) if False else go.tube([(0, .010, 0), (0, -.004, 0)], r * .96, 18, 'plast', SUN, emit=34., gloss=.3); go.lathe([(r * 1.00, -.05), (r * 1.10, -.05), (r * 1.10, .06), (r * .96, .09), (r * .90, .24), (.001, .25)], 14, 'metal', (.115, .120, .110), gloss=.45, hard=(1, 2, 3, 4)); [tiny(go).lathe([(r * .90, .10 + k * .030), (r * 1.10, .10 + k * .030), (r * 1.10, .106 + k * .030), (r * .90, .106 + k * .030)], 22, 'metal', (.14, .145, .135), gloss=.45, hard=(1, 2)) for k in range(5)]; light(a, (0, -.02, 0), (1, 0, 0), (0, -1, 0), o['size'] * .88, o['size'] * .88, o['power'], SUN, o['spread']); a.M.pop()
    for s in (-1, 1): go.tube(curve([p + u * s * r * 1.12 - d * -.02, p + u * s * r * 1.45 + (0, .22, 0), (*(p + u * s * r * .5)[[0]], H - .05, (p + u * s * r * .5)[2])], .08), .009, 7, 'metal', (.115, .120, .110), gloss=.5)
def lamps(a):
    with a.side(0, Y): [spot(a, o) for o in PLAN['suns']]; light(a, (0, 1.15, OUT + .12), (0, 1, 0), (0, 0, 1), 1.7, 1.1, GALLERY, (1., .98, .90), 165); light(a, (0, 2.9, 1.7), (1, 0, 0), (0, -.45, 1), 1.6, .5, 32., (1., .84, .62), 170)  # and what comes in through the hatch, from the lamps of the gallery: it falls on the first arch from the side one sees first
    for i in range(-N, N + 1):  # what the leaves and the ceiling throw back, all over the room and very little of it: the dark corners stay green and don't turn black
        with a.side(i, Y): light(a, (0, H - .25, 8.2), (1, 0, 0), (0, -1, 0), 3.6, 5.2, 1.7, FILL, 175)
def lamps_before(a):
    for i, x, y, z, L, w, p, t in ((1, -1.0, 5.7, 8.5, 1.9, .55, 120., 0), (-1, .9, 6.45, 9.1, 1.5, .5, 120., 0), (-2, .7, 6.35, 8.7, 2.3, .6, 130., 0), (0, 0, 6.2, 6.6, 1.7, .45, 80., 0), (2, -.5, 6.0, 9.2, 2.4, .5, 95., 0), (1, 1.2, 6.0, 10.4, 1.7, .45, 80., 0), (-1, -1.4, 6.0, 10.6, 1.7, .45, 85., 0), (-2, -1.2, 6.0, 6.0, 1.4, .4, 70., 0), (2, 1.0, 6.0, 6.0, 1.4, .4, 70., 0)):
        with a.side(i, Y): sun(a, x, y, z, L, w, p, t)

# ---- beds
def timber(a, w, hh, d, n=3, tint=LARCH, ledge=0):
    """A box of boards with posts in its corners and a broad rim. ledge: how high the strip under the rim is. The shadow of the rim stays on it, and does not run down over the first board. The boards then end beside the posts and not behind them, for the same reason"""
    g = a.room; b = (hh - ledge) / n; e = .075 if ledge else 0; ledge and [cm.wood(g, p, s, tint, b=0, gloss=.16, k=.10) for k in (-1, 1) for p, s in (((0, hh - ledge / 2, k * (d / 2 - .02)), (w - .02, ledge, .026)), ((k * (w / 2 - .02), hh - ledge / 2, 0), (.026, ledge, d - .08)))]
    for k in range(n):
        for s in (-1, 1): plank(a, (0, (k + .5) * b, s * (d / 2 - .02)), (w - .02 - 2 * e, b - .006, .036), 0, 3 * s, tint, k=.12, step=.36); plank(a, (s * (w / 2 - .02), (k + .5) * b, 0), (.036, b - .006, d - .08 - e), 2, s, tint, k=.12, step=.36)
    for sx in (-1, 1):
        for sz in (-1, 1): cm.wood(g, (sx * (w / 2 - .035), hh / 2, sz * (d / 2 - .035)), (.075, hh, .075), LARCH2, b=.006, gloss=.16, k=.08, grain=1)
        cm.wood(g, (sx * (w / 2 - .035), hh + .012, 0), (.10, .024, d + .03), tint, b=.006, gloss=.22, k=.10, step=.45)
    for sz in (-1, 1): cm.wood(g, (0, hh + .0125, sz * (d / 2 - .035)), (w - .13, .024, .10), tint, b=.006, gloss=.22, k=.10, step=.45)
    bolts(a.goods, [(sx * (w / 2 - .035), (k + .5) * b + e, -d / 2 - .001) for sx in (-1, 1) for k in range(n) for e in (-.03, .03)], r=.009); bolts(a.goods, [(sx * (w / 2 - .035), (k + .5) * b, d / 2 + .001) for sx in (-1, 1) for k in range(n)], n=(0, 0, 1), r=.009)
def soil(w, d, y, seed=0, rough=.016, step=.10, layer='soil', tint=(.062, .042, .028), rise=.03, rows=0):
    """Earth inside a frame: a little higher in the middle, with crumbs and furrows"""
    q = np.random.default_rng(seed); ph = q.random() * 9
    def f(u, v): x, z = (u - .5) * w, (v - .5) * d; e = np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * d); return x, y + rise * (1 - np.exp(-e / .12)) - .012 + rough * geo.noise(x + ph, z + seed, 7., seed, 4) * 1.6 + (.014 * np.cos(z / d * 2 * PI * rows) if rows else 0), z
    EARTH.sheet(f, max(4, int(w / step)), max(4, int(d / step)), layer, tint, uv=lambda u, v: (u * w / .9 + ph, v * d / .9), flip=True, gloss=.12); q.random()
    return lambda x, z: float(f(np.array(x / w + .5), np.array(z / d + .5))[1])
def jute(a, w, d, y, seed=0, step=.16):
    """A coarse net of jute over the earth, so that it stays where it is while the engines rest"""
    tied.net(a, np.arange(-w / 2 + .12, w / 2 - .05, step), np.arange(-d / 2 + .12, d / 2 - .05, step), np.linspace(-w / 2, w / 2, 14), np.linspace(-d / 2, d / 2, 8), y, seed, half=step < .2)
def drip(a, w, z, y):
    mid(a.goods).tube([(x, y(x, z) + .014, z + .008 * math.sin(x * 5)) for x in np.linspace(-w / 2 + .06, w / 2 - .06, 14)], .008, 7, 'rubber', (.018, .018, .02), gloss=.4)
def label(a, c, turn=0.):
    """A stick with a name on it"""
    with a.at(c, ay=turn, ax=-.12): cm.wood(a.goods, (0, .055, 0), (.028, .15, .004), (.62, .50, .34), b=.001, gloss=.1, grain=1); card(a.goods, 'signs', f'tag{int(kit.q0.integers(8))}', (0, .10, -.002), .05, lift=.001)

def rosette(a, c, r, seed, kind='lettuce', n=16, tone=.6):
    """A head of lettuce"""
    q = np.random.default_rng(seed); b = np.arange(n) * 2.4 + q.random() * 6; k = np.arange(n) / n; up = .25 + 1.5 * k ** 1.3; d = np.stack([np.cos(b), up, np.sin(b)], 1); nn = np.stack([-np.cos(b) * up, np.ones(n), -np.sin(b) * up], 1); leaves(a, kind, np.asarray(c) + np.stack([np.cos(b) * .012, 0 * b, np.sin(b) * .012], 1), d, nn, r * (1.05 - .45 * k) * q.uniform(.9, 1.1, n), np.clip(tone + .25 * k + q.normal(size=n) * .08, 0, 1), .55 + .45 * np.clip(1 - k * .6, 0, 1), .12)
def clump(a, c, r, hh, kind, n, seed, lean=.5, size=.08, tone=.5, sway=.35):
    """A bushy herb: stalks from one place, with leaves up along them"""
    q = np.random.default_rng(seed); b = q.random(n) * 6.28; t = q.random(n) ** .6; o = q.random(n) ** .5 * r; p = np.stack([np.cos(b) * o * (.4 + .8 * t), t * hh * (1 - .35 * (o / r) ** 2), np.sin(b) * o * (.4 + .8 * t)], 1); b2 = b + q.normal(size=n) * .9; d = np.stack([np.cos(b2) * .8, lean + q.normal(size=n) * .3 + .4 * t, np.sin(b2) * .8], 1); leaves(a, kind, np.asarray(c) + p, d, np.tile([0, 1, 0.], (n, 1)) + q.normal(size=(n, 3)) * .25, size * q.uniform(.7, 1.15, n), np.clip(tone + .35 * (t - .5) + q.normal(size=n) * .1, 0, 1), .45 + .55 * t, sway * t)
def stem(a, pts, r0, r1, tint=(.10, .17, .045), seg=6, step=.05): S = curve(pts, step); a.goods.tube(S, np.linspace(r0, r1, len(S)), seg, 'plast', tint, gloss=.25, caps=False); return S
def tomato(a, c, hh, seed):
    """Up a string to the wire, tied every now and then, with bare legs and ripe fruit below, and flowers above"""
    q = np.random.default_rng(seed); go = a.goods; c = np.asarray(c, float); t = np.linspace(0, 1, 12); S = c + np.stack([.02 * np.sin(t * 14 + q.random() * 6), t * hh, .02 * np.cos(t * 13 + q.random() * 6)], 1); mid(go).tube(S, np.linspace(.0085, .004, 12), 5, 'plast', (.13, .20, .055), gloss=.2, caps=False); tiny(go).tube([c + (0, .02, 0), c + (0, hh + .45, 0)], .0016, 5, 'web', (.70, .64, .50), gloss=.05, caps=False)
    n = int(hh / .095); b = q.random() * 6
    for k in range(2, n):
        y = k / n * hh; b += 2.4 + q.normal() * .3; L = q.uniform(.24, .33) * (1 if k < n - 3 else .55); u = np.array([math.cos(b), .42, math.sin(b)]); p = c + (0, y, 0); e = p + unit(u) * L * .30; tiny(go).tube(curve([p, p + unit(u) * L * .16 + (0, .006, 0), e], .05), .0032, 5, 'plast', (.13, .22, .06), gloss=.2, caps=False); leaves(a, 'tomato', e, u + (0, -.25, 0), (0, 1, 0), L, np.clip(.45 + q.normal() * .12 + .2 * (k / n), 0, 1), .75 + .25 * k / n, .6)
        for s in (-1, 1): d = u * .5 + np.array([-math.sin(b), .1, math.cos(b)]) * s; leaves(a, 'tomato', p + unit(u) * L * .2, d, (0, 1, 0), L * .55, .5, .8, .5)
        if k % 3 == 1 and k < n * .72:
            b2 = b + 1.6; v = np.array([math.cos(b2), 0, math.sin(b2)]); T_ = curve([p, p + v * .05 + (0, .015, 0), p + v * .10 - (0, .03, 0), p + v * .11 - (0, .13, 0)], .02); tiny(go).tube(T_, .0026, 5, 'plast', (.13, .22, .06), gloss=.2, caps=False); ripe = 1.15 - k / (n * .72)
            for j in range(int(q.integers(4, 7))): o = T_[min(len(T_) - 1, 4 + j)]; s = 1 if j % 2 else -1; f = np.clip(ripe + q.normal() * .18 - j * .10, 0, 1); col = np.array([.13, .22, .035]) * (1 - f) ** 1 + np.array([.62, .045, .012]) * f + np.array([.5, .2, 0]) * f * (1 - f) * 2; r = q.uniform(.017, .024); m = o + np.array([-v[2], -.4, v[0]]) * s * (r + .008); (tiny(go) if j > 1 or j and k % 2 else mid(go)).ball(m, (r, r * .94, r), 'plast', tuple(col), 8, 5, gloss=.82); tiny(go).tube([o, m + (0, r * .85, 0)], .0016, 4, 'plast', (.13, .22, .06), caps=False)
def crops(a):
    q = np.random.default_rng(77)
    for id in ('lettuce', 'herbs', 'tomatoes', 'tomatoes2', 'strawberries', 'beans', 'soft'):
        o = THINGS[id]; i, d_, x_ = o['on']; w, hh, d = o['size']; b = i * T30; c = (math.sin(b) * d_ + math.cos(b) * x_, Y, math.cos(b) * d_ - math.sin(b) * x_)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))):
            timber(a, w, hh, d, 3 if hh > .4 else 2); n_ = int(q.integers(999)); y = soil(w - .07, d - .07, hh - .055, n_, rows=3 if id in ('lettuce', 'strawberries') else 0) if id != 'soft' else soil(w - .07, d - .07, hh - .020, n_, rough=0, rise=0, step=.034)  # flat: how high it lies is worked out in the game, because the cat digs in it (src/levels/ship/soil.js)
            if id == 'soft': jute(a, w - .09, d - .09, lambda x, z: hh + .004, 5, .22)  # so coarse that her paws go through, and tight, a little over the soil: that rises and sinks under it
            if id != 'soft': jute(a, w - .10, d - .10, y, 3); [drip(a, w, z, y) for z in ((-d / 6, d / 6) if d > .85 else (0,))]
            if id == 'lettuce':
                for r, z in enumerate((-.31, 0, .31)):
                    for k, x in enumerate(np.arange(-w / 2 + .19, w / 2 - .1, .255)):
                        if (r, k) in ((0, 3), (1, 3)): continue  # somebody has already had dinner
                        red = r == 1; young = r == 2 and k in (4, 5)  # the two that Hana is just putting in
                        if young: rosette(a, (x, y(x, z + .06) + .004, z + .06), .062, 40 + k, 'lettuce', 7, .8); continue
                        rosette(a, (x + q.normal() * .012, y(x, z) + .004, z + q.normal() * .012), q.uniform(.13, .19), int(q.integers(1e6)), 'lollo' if red else 'lettuce', 18, .55 if red else .62)
                bar(a, 0, 1.75, 0, w - .2, 55.); [label(a, (-w / 2 + .10, hh, z - .1), .3) for z in (-.31, 0, .31)]
            if id == 'herbs':
                for k, (kind, n, r, H_, s, tone, lean) in enumerate((('herb', 150, .15, .26, .075, .45, .5), ('fern', 60, .13, .20, .12, .7, .9), ('leafy', 40, .10, .16, .20, .55, 1.6), ('herb', 190, .16, .18, .05, .25, .4), ('blade', 90, .07, .02, .30, .5, 3.), ('fern', 70, .15, .26, .15, .5, .9), ('herb', 160, .14, .30, .09, .8, .6), ('leafy', 36, .10, .14, .18, .2, 1.4))):
                    x = -w / 2 + .20 + (k % 4) * (w - .4) / 3; z = -.23 if k < 4 else .22; clump(a, (x + q.normal() * .02, y(x, z), z), r, H_, kind, n, int(q.integers(1e6)), lean, s, tone); label(a, (x - .16, hh - .02, z - .14), q.normal() * .3)
                bar(a, 0, 1.75, 0, w - .2, 55.)
            if id == 'strawberries':
                for z in (-.24, .24):
                    for x in np.arange(-w / 2 + .20, w / 2 - .1, .32):
                        s_ = int(q.integers(1e6)); n = 11; b_ = np.arange(n) * 2.4; p0 = np.array([x, y(x, z), z]); u = np.stack([np.cos(b_), .9 + .8 * q.random(n), np.sin(b_)], 1); L = q.uniform(.07, .13, n); e = p0 + unit(u) * L[:, None]; [tiny(a.goods).tube([p0, e[k]], .0018, 4, 'plast', (.18, .26, .08), caps=False) for k in range(n)]; leaves(a, 'berry', e, u * [1, .25, 1], np.tile([0, 1, 0.], (n, 1)) + q.normal(size=(n, 3)) * .2, q.uniform(.07, .10, n), np.clip(.4 + q.normal(size=n) * .15, 0, 1), .85, .3)
                        for k in range(int(q.integers(2, 5))): bb = q.random() * 6.28; r = q.uniform(.10, .15); m = np.array([x + math.cos(bb) * r, y(x, z) + .022, z + math.sin(bb) * r]); f = q.random(); a.goods.lathe([(.0005, -.017), (.007, -.010), (.0115, .001), (.0105, .008), (.001, .011)], 12, 'plast', (.56, .02 + .1 * (1 - f), .02), gloss=.75) if False else mid(a.goods).ball(m, (.0115, .015, .0115), 'plast', (.56, .022, .018) if f > .3 else (.50, .42, .20), 8, 6, gloss=.72); tiny(a.goods).tube(curve([p0, (p0 + m) / 2 + (0, .06, 0), m + (0, .012, 0)], .03), .0012, 4, 'plast', (.18, .26, .08), caps=False)
                bar(a, 0, 1.75, 0, w - .2, 50.)
            if id.startswith('tom'):
                n = round(w / .42); H_ = 2.05; [tomato(a, (x, y(x, 0), q.normal() * .02), H_ * q.uniform(.85, 1.05), int(q.integers(1e6))) for x in np.linspace(-w / 2 + .24, w / 2 - .24, n)]; go = a.goods; top = hh + 2.55
                go.tube([(-w / 2 + .05, top, 0), (w / 2 - .05, top, 0)], .010, 8, 'metal', STEEL, gloss=.6); [go.tube([(s * (w / 2 - .05), hh, 0), (s * (w / 2 - .05), top + .03, 0)], .014, 10, 'metal', ZINC, gloss=.55) for s in (-1, 1)]; bar(a, 0, top + .42, -.12, w - .3, 95.)
            if id == 'beans':
                go = a.goods; [go.tube([(x, hh, .22), (x, hh + 2.0 + .1 * math.sin(x * 5), .30)], .007, 7, 'wood', (.42, .30, .13), gloss=.25) for x in np.linspace(-w / 2 + .15, w / 2 - .15, 12)]; [go.tube([(-w / 2 + .1, hh + y_, .22 + y_ * .04), (w / 2 - .1, hh + y_, .22 + y_ * .04)], .006, 7, 'wood', (.42, .30, .13), gloss=.25) for y_ in (.9, 1.8)]
                for x in np.linspace(-w / 2 + .15, w / 2 - .15, 12):
                    t = np.linspace(0, 1, 26); b0 = q.random() * 6; L_ = 1.75 + .3 * q.random(); S = np.stack([x + .014 * np.cos(t * 30 + b0), y(x, .2) + t * L_, .22 + t * .08 + .014 * np.sin(t * 30 + b0)], 1); mid(go).tube(S, .0035, 4, 'plast', (.13, .20, .05), caps=False)
                    n = 32; k = np.sort(q.uniform(.05, 1, n)); m = np.stack([np.interp(k, t, S[:, j]) for j in range(3)], 1); bb = -PI / 2 + q.normal(size=n) * 1.1; o_ = np.stack([np.cos(bb), .1 + 0 * bb, np.sin(bb)], 1); e = m + o_ * q.uniform(.06, .14, (n, 1))
                    for j in range(n): tiny(go).tube([m[j], e[j]], .0016, 4, 'plast', (.15, .24, .07), caps=False); [leaves(a, 'bean', e[j], o_[j] * .7 + np.array([-o_[j][2], 0, o_[j][0]]) * s + (0, -.55, 0), o_[j] + (0, .8, 0), q.uniform(.08, .125), np.clip(.5 + q.normal() * .15, 0, 1), .9, .55) for s in (-1.1, 0, 1.1)]
                    for j in range(3): p_ = m[int(q.integers(4, n))] + (q.normal() * .02, 0, -.03); tiny(go).tube(curve([p_, p_ - (.005, .06, .008), p_ - (0, .13, 0)], .03), [.0016, *[.0045] * (len(curve([p_, p_ - (.005, .06, .008), p_ - (0, .13, 0)], .03)) - 2), .001], 5, 'plast', (.17, .30, .07), gloss=.3)
                tap(a, (w / 2 - .2, d / 2 + .30), .66); bar(a, 0, 2.95, -.30, w - .5, 90.)
            if id == 'soft':  # nothing has been planted here yet. A small spade stands in it
                with a.at((w * .36, y(w * .36, .25) - .03, .25), ax=.22, az=.12): spade(a); top = a.M[-1] @ [0, .69, 0, 1]
                tied.cord(a, (np.linalg.inv(a.M[-1]) @ top)[:3], (w / 2 - .035, hh + .026, -.10), .05)
                heap = [(-.7, .2, .16), (.2, -.2, .13)]
                tap(a, (-w / 2 + .3, d / 2 + .28), .62)
def spade(a, L=.62):
    g = a.goods; cm.wood(g, (0, .12 + L / 2, 0), (.028, L, .028), (.46, .30, .15), b=.010, gloss=.45, grain=1); g.tube([(0, .10, 0), (0, .24, 0)], .019, 12, 'metal', (.24, .25, .25), gloss=.5); g.sheet(lambda u, v: ((u - .5) * .15 * (1 - .35 * v ** 3), .13 - v * .20, .02 * np.cos((u - .5) * 3) - .02), 8, 8, 'metal', (.30, .31, .31), both=True, gloss=.6); cm.wood(g, (0, .12 + L, 0), (.12, .028, .030), (.46, .30, .15), b=.012, gloss=.45, grain=0)

# ---- trees
def grown(seed, start, crown, n=420, step=.11, near=.75, kill=.20, most=420, pull=(0, .10, 0)):
    """Lets a tree grow toward the light: every point in the crown calls the nearest twig (space colonization). start: a list of (place, number of the one it grew out of); crown: a function that gives n places. Gives places and parents"""
    q = np.random.default_rng(seed); X = [np.asarray(p, float) for p, _ in start]; F_ = [f for _, f in start]; A = crown(q, n)
    for _ in range(most):
        if not len(A): break
        T = np.array(X); d = np.linalg.norm(A[:, None] - T[None], axis=2); j = d.argmin(1); m = d[np.arange(len(A)), j]; ok = m < near
        if not ok.any(): near *= 1.3; continue
        new = 0
        for k in np.unique(j[ok]): v = unit(A[ok & (j == k)] - T[k]).sum(0); v = unit(v + np.array(pull) * len(A[ok & (j == k)]) + q.normal(size=3) * .22); p = T[k] + v * step; (np.linalg.norm(T - p, axis=1).min() > step * .45) and (X.append(p), F_.append(int(k))); new += 1
        T = np.array(X); A = A[np.linalg.norm(A[:, None] - T[None], axis=2).min(1) > kill]
        if len(X) > 1600: break
    return np.array(X), np.array(F_)
def tree(a, X, Fa, r_tip, power, layer, tint, r_min=0., fix=None, m=None, base=0, step=.065):
    """Wood along the twigs. How thick: as thick as everything it carries. Gives the radius at every place"""
    n = len(X); kids = [[] for _ in range(n)]; [kids[f].append(i) for i, f in enumerate(Fa) if f >= 0]; R_ = np.zeros(n)
    for i in range(n - 1, -1, -1): R_[i] = max(r_tip, sum(R_[k] ** power for k in kids[i]) ** (1 / power)) if kids[i] else r_tip
    if fix is not None: R_ = np.maximum(R_, fix[:n] if len(fix) >= n else np.r_[fix, np.zeros(n - len(fix))])
    seen = set()
    for i in range(n):
        if Fa[i] >= 0 and i == max(kids[Fa[i]], key=lambda k: R_[k]): continue
        path = [Fa[i]] if Fa[i] >= 0 else []; k = i
        while True:
            path.append(k)
            if not kids[k]: break
            k = max(kids[k], key=lambda q: R_[q])
        if len(path) < 2: continue
        Q = X[path]; r = R_[path].copy(); r[0] = min(r[0], r[1] * 1.25) if Fa[i] >= 0 else r[0]; big = r.max(); S = curve(Q, step if big > .05 else .08 if big > .02 else .12); s0 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; s1 = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))]; rr = np.interp(s1 / s1[-1] * s0[-1], s0, r); seg = 14 if big > .06 else 9 if big > .025 else 6 if big > .008 else 4; m_ = m or geo.LAY[layer][1]; (tiny(EARTH) if seg == 4 else mid(EARTH) if seg == 6 else EARTH).tube(S, rr, seg, layer, tint if big > .012 else tuple(np.array(tint) * .75), caps=False, gloss=.12, m=2 * PI * big / max(1, round(2 * PI * big / m_)) if big > .03 else m_)
    return R_, kids
def shoots(a, X, Fa, R_, kids, kind, each, size, seed, thin=.010, mid=(0, 0, 0), r=1.5, tone=.45, hang=0., spread=1., sway=.5, spur=0., tint=(.17, .14, .10), gap=None):
    """Leaves along everything that is thin enough, turned to the light, and darker further inside the crown. spur: how long the short shoots are that stand off from the twigs, with a tuft of leaves on each. gap(p): where none shall be"""
    q = np.random.default_rng(seed); I = [i for i in range(len(X)) if Fa[i] >= 0 and R_[i] < thin]; p0 = X[Fa[I]]; p1 = X[I]; k = np.repeat(np.arange(len(I)), each); t = q.random(len(k)); d = unit(p1 - p0)[k]; p = p0[k] + (p1 - p0)[k] * t[:, None]; b = q.random(len(k)) * 6.28; u = unit(np.cross(d, [.3, .9, .2])); v = np.cross(d, u); o = u * np.cos(b)[:, None] + v * np.sin(b)[:, None]; g = unit(d * .55 + o * spread + np.array([0, .10 - hang, 0]) + q.normal(size=(len(k), 3)) * .25); out = unit(p - np.asarray(mid)); n = unit(np.array([0, 1., 0]) + out * .5 + q.normal(size=(len(k), 3)) * .35)
    if spur:
        b = q.random(len(I)) * 6.28; D_ = unit(unit(p1 - p0) * .35 + np.stack([np.cos(b), .35 - hang + 0 * b, np.sin(b)], 1)); L = spur * q.uniform(.35, 1., len(I)); m0 = p0 + (p1 - p0) * q.random((len(I), 1)); own = q.random(len(k)) < .62; e = q.uniform(.45, 1., len(k)) ** .7; p = np.where(own[:, None], m0[k] + D_[k] * (L[k] * e)[:, None] - np.array([0, 1., 0]) * (hang * .25 * L[k] * e)[:, None], p); g = np.where(own[:, None], unit(D_[k] * .6 + o * .85 * spread + np.array([0, .10 - hang, 0])), g); [tiny(EARTH).tube([m0[j], m0[j] + D_[j] * L[j] * .5 + (0, .004, 0), m0[j] + D_[j] * L[j] * .95], [.0024, .0019, .0012], 3, 'bark', tint, caps=False, gloss=.1, m=.4) for j in range(len(I)) if L[j] > spur * .45 and not (gap and gap(m0[j]))]
    if gap: o_ = ~gap(p); p, g, n, k = p[o_], g[o_], n[o_], k[o_]
    far = np.linalg.norm(p - np.asarray(mid), axis=1) / r
    leaves(a, kind, p, g, n, size * q.uniform(.7, 1.2, len(k)), np.clip(tone + q.normal(size=len(k)) * .14 + .15 * (far - .7), 0, 1), np.clip(.30 + .75 * far, .3, 1), sway); return len(k)
def ball_crown(c, r, inner=.35, squash=(1, 1, 1)):
    def f(q, n): v = unit(q.normal(size=(n * 2, 3))); s = q.uniform(inner ** 3, 1, n * 2) ** (1 / 3); return (np.asarray(c) + v * s[:, None] * np.asarray(squash) * r)[:n]
    return f
def planter(a, id, seed):
    o = THINGS[id]; i, d_, x_ = o['on']; w, hh, d = o['size']; b = i * T30; c = (math.sin(b) * d_ + math.cos(b) * x_, Y, math.cos(b) * d_ - math.sin(b) * x_); M_ = a.at(c, ay=b + math.radians(o.get('turn', 0))); M_.__enter__(); timber(a, w, hh, d, 4, LARCH); y = soil(w - .07, d - .07, hh - .05, seed, layer='moss' if id != 'lemon' else 'soil', tint=(.070, .085, .028) if id != 'lemon' else (.062, .042, .028), rise=.06, rough=.022); jute(a, w - .1, d - .1, y, 4) if id == 'lemon' else None
    q = np.random.default_rng(seed)
    if id != 'lemon':
        for _ in range(26):  # grass and small things round its foot
            p = q.uniform(-.44, .44, 2) * [w, d]
            if np.hypot(*p) < .22: continue
            clump(a, (p[0], y(*p), p[1]), .05, .02, 'blade', 16, int(q.integers(1e6)), 2.6, q.uniform(.12, .24), .5, .5)
        for _ in range(12): p = q.uniform(-.42, .42, 2) * [w, d]; clump(a, (p[0], y(*p), p[1]), .05, .02, 'leafy', 7, int(q.integers(1e6)), .8, .12, .4, .2)
    return M_, y, q
def lemon(a):
    M_, y, q = planter(a, 'lemon', 31); y0 = y(0, 0) - .03; fork = y0 + .62; S = [((0, y0, 0), -1), ((.015, y0 + .16, .01), 0), ((.02, y0 + .32, .0), 1), ((.0, y0 + .47, -.01), 2), ((0, fork, 0), 3)]
    for k, b in enumerate((.3, 2.4, 4.4)): p = np.array([0, fork, 0]); f = 4; [S.append((tuple(p + np.array([math.cos(b) * .10 * j, .115 * j, math.sin(b) * .10 * j])), f if j == 1 else len(S) - 1)) for j in (1, 2, 3)]
    c = np.array([0, fork + 1.15, 0]); X, Fa = grown(8, S, ball_crown(c, 1.12, .45, (1, .92, 1)), 420, .10, .8, .19); R_, kids = tree(a, X, Fa, .0032, 2.35, 'bark', (.30, .265, .20), fix=np.array([.062, .055, .052, .052, .056])); n = shoots(a, X, Fa, R_, kids, 'lemon', 15, .105, 12, .0095, c, 1.15, .42, 0, 1.1, .35, .13)
    tips = [i for i in range(len(X)) if R_[i] < .008 and np.linalg.norm(X[i] - c) > .62 and X[i][1] < c[1] + .5]; q.shuffle(tips)
    for j, i in enumerate(tips[:24]): p = X[i] - (0, .062, 0); ripe = q.random(); r = q.uniform(.032, .039); tiny(a.goods).tube([X[i], p + (0, .036, 0)], .0022, 5, 'plast', (.16, .22, .06), caps=False); m = a.at(p, ay=q.random() * 6, ax=q.normal() * .2, az=q.normal() * .2); m.__enter__(); (tiny(a.goods) if j % 2 else mid(a.goods)).lathe([(.0006, -r * 1.42), (.0055, -r * 1.32), (.010, -r * 1.16), (r * .72, -r * .78), (r * .97, -r * .22), (r, r * .10), (r * .80, r * .70), (r * .34, r * 1.10), (.001, r * 1.18)], 12, 'plast', (.78, .56, .035) if ripe > .25 else (.42, .50, .06), gloss=.55); m.__exit__()
    print('lemon', len(X), 'places', n, 'leaves'); M_.__exit__()
def birch(a):
    M_, y, q = planter(a, 'birch', 32); y0 = y(0, 0) - .03; t = np.linspace(0, 1, 46); top = 5.55; X0 = np.stack([.10 * np.sin(t * 5) * t + .16 * t, y0 + t * (top - y0), .08 * np.sin(t * 4 + 1) * t], 1); S = [(tuple(p), i - 1) for i, p in enumerate(X0)]; r = np.interp(t, [0, .06, .5, .9, 1], [.088, .070, .046, .014, .006])
    for k in range(15):  # boughs that go up and out, and hang down at their ends
        i = int(np.interp(k / 14, [0, 1], [14, 42])); b = k * 2.4 + .6; L = np.interp(i, [14, 24, 45], [1.25, 1.15, .35]); f = i; p = X0[i].copy(); m = max(3, int(L / .11))
        for j in range(m): s = j / m; p = p + np.array([math.cos(b) * (.72 + .2 * s), .72 - 1.35 * s ** 1.4, math.sin(b) * (.72 + .2 * s)]) * .11 + q.normal(size=3) * .012; S.append((tuple(p), f)); f = len(S) - 1; r = np.r_[r, 0]
    c = np.array([.1, 3.95, 0]); X, Fa = grown(9, S, lambda q, n: (lambda u: np.stack([.1 + u[0], 3.9 + u[1], u[2]], 1))((lambda v, s, y: (v[:, 0] * s, y, v[:, 1] * s))(unit(q.normal(size=(n, 2))), q.uniform(.2, 1, n) ** .5 * np.interp(np.linspace(-1.7, 1.75, n), [-1.7, -.8, .4, 1.75], [.75, 1.25, 1.05, .30]), np.linspace(-1.7, 1.75, n))), 520, .10, .7, .18, pull=(0, -.10, 0)); R_, kids = tree(a, X, Fa, .0024, 2.5, 'birch', (.66, .64, .58), fix=r); n = shoots(a, X, Fa, R_, kids, 'birch', 16, .070, 13, .0085, c, 1.7, .55, .55, 1., .9, .11, (.10, .06, .04)); print('birch', len(X), 'places', n, 'leaves'); M_.__exit__()
NEST = np.array([.08, 3.235, .29])  # where the basket stands in the apple tree. tree.js knows it as well
LIMBS = []  # of the apple tree, for the game: where a cat can walk on it. Place and radius, in the frame of its planter
LOOK = np.array([.941, -.296, -.162]); EYE = NEST + [.02, .35, -.22] - LOOK * 1.9
def outlook(p, k=1.):
    # The way in which one looks past the sleeping cat out into the room (`view` in src/levels/ship/tree.js). Hana keeps it open, she has to get at the basket. The ends of the low limbs keep their leaves
    r_, u = np.array([.170, 0, .985]), np.array([.291, .956, -.050]); e = np.asarray(p) - EYE; t = e @ LOOK; return (t > 0) & (t < 4.6) & (np.asarray(p)[..., 1] > 2.75) & ((e @ r_ / (.1 + .45 * k * np.abs(t))) ** 2 + (e @ u / (.1 + .33 * k * np.abs(t))) ** 2 < 1)
def apple(a):
    """An old one: a short thick trunk, three great limbs nearly level, and a crown over them. She can walk on the limbs"""
    M_, y, q = planter(a, 'apple', 33); y0 = y(-.15, 0) - .05; S, r = [], []
    def limb(pts, r0, r1, f):
        Q = curve(pts, .115); R = np.linspace(r0, r1, len(Q))
        for k, p in enumerate(Q):
            if k == 0 and f >= 0: continue
            S.append((tuple(p + (q.normal(size=3) * .010 if 0 < k < len(Q) - 1 else 0)), f if (k == (1 if f >= 0 else 0)) else len(S) - 1)); r.append(R[k])
        return len(S) - 1
    trunk = limb([(-.15, y0, 0), (-.12, y0 + .35, .03), (-.05, y0 + .75, .02), (0, y0 + 1.05, 0)], .185, .150, -1); at = lambda k: S[k][0]; o = np.array(at(trunk))
    A = limb([o, o + (.35, .22, -.20), o + (.85, .30, -.42), o + (1.40, .36, -.55), o + (1.95, .62, -.62)], .115, .045, trunk)                  # a low one, out over the way
    B1 = limb([o, o + (-.12, .42, .10), o + (-.30, .95, .22), o + (-.42, 1.42, .28)], .135, .105, trunk); b = np.array(at(B1)); B2 = limb([b, b + (-.35, .20, -.15), b + (-.80, .30, -.35), b + (-1.25, .55, -.45)], .080, .036, B1); B3 = limb([b, b + (.26, .19, .24), b + (.60, .26, .42), b + (1.00, .42, .47), b + (1.38, .80, .46)], .086, .034, B1); limb([b, b + (.26, .17, -.20), b + (.60, .24, -.38), b + (.98, .40, -.48), b + (1.28, .74, -.58)], .080, .032, B1)  # these two hold the basket
    C1 = limb([o, o + (.32, .20, .24), o + (.78, .40, .42), o + (1.22, .60, .50), o + (1.60, .98, .46)], .102, .040, trunk); D_ = limb([b, b + (-.05, .40, .20), b + (.05, .95, .25), b + (.10, 1.45, .10)], .070, .022, B1)
    LIMBS.append(dict(fork=(b - (0, 0, 0)).round(3).tolist(), y0=round(y0, 3), o=o.round(3).tolist()))
    def crown(q, n): v = unit(q.normal(size=(n * 3, 3))); s = q.uniform(.25, 1, n * 3) ** (1 / 3); p = np.array([.15, 3.75, -.02]) + v * s[:, None] * [1.95, 1.45, 1.65]; p = p[(p[:, 1] > 2.35) & (p[:, 1] < 5.7)][:n]; low = [np.array(e) + unit(q.normal(size=(90, 3))) * (q.random((90, 1)) ** .4 * [.62, .40, .5]) for e in ((1.95, 2.42, -.68), (1.68, 2.68, .52), (-1.75, 3.65, -.2))]; p = np.concatenate([p, *low]); e = p - NEST - (0, .35, 0); return p[(np.linalg.norm(e, axis=1) > .62) & ~outlook(p, .85) & ~((e[:, 0] > 0) & (np.abs(e[:, 2]) < .42) & (np.abs(e[:, 1]) < .5))]  # room for her in the basket, and in front of it, so that she can look out
    X, Fa = grown(10, S, crown, 760, .115, .8, .21); dead = np.zeros(len(X), bool)
    for i in range(len(S), len(X)): dead[i] = dead[Fa[i]] or outlook(X[i], .8)  # nor does a twig cross the view
    new = np.cumsum(~dead) - 1; Fa = np.array([new[f_] if f_ >= 0 else -1 for f_ in np.asarray(Fa)[~dead]]); X = np.asarray(X)[~dead]; R_, kids = tree(a, X, Fa, .0030, 2.3, 'bark', (.215, .180, .135), fix=np.array(r)); c = np.array([.1, 3.6, 0]); n = shoots(a, X, Fa, R_, kids, 'apple', 17, .086, 14, .0095, c, 1.8, .45, .05, 1., .5, .15, gap=outlook)
    tips = [i for i in range(len(X)) if R_[i] < .008 and X[i][1] < 4.6]; q.shuffle(tips)
    tips = [i for i in tips if not outlook(X[i] - (0, .06, 0), 1.2) and np.linalg.norm(X[i] - EYE) > 1.5]
    for j, i in enumerate(tips[:52]):
        p = X[i] - (0, .070, 0); f = q.random() ** .6; R1 = q.uniform(.038, .046); tiny(a.goods).tube([X[i], p + (0, .022, 0)], .0018, 5, 'plast', (.16, .12, .05), caps=False); m = a.at(p, ay=q.random() * 6, az=q.normal() * .15); m.__enter__(); prof = [(.001, -R1 * .80), (R1 * .30, -R1 * .92), (R1 * .72, -R1 * .70), (R1 * .98, -R1 * .10), (R1 * .98, R1 * .35), (R1 * .66, R1 * .80), (R1 * .28, R1 * .82), (.002, R1 * .58)]; (tiny(a.goods) if j % 3 == 1 else mid(a.goods) if j % 3 else a.goods).lathe(prof, 9, 'plast', np.repeat(((np.array([.56, .030, .022]) * f + np.array([.44, .40, .06]) * (1 - f))[None] * 1.0), 1, 0)[0], gloss=.62); m.__exit__()
    basket(a, NEST); print('apple', len(X), 'places', n, 'leaves', LIMBS); M_.__exit__()
def basket(a, c, r=.27, R1=.35, hh=.17):
    """What Hana picks apples into: a wide flat basket of willow, tied into the fork, with an old blanket in it"""
    q = np.random.default_rng(77); go = a.goods; n = 27; W_ = (.36, .235, .115); f = lambda y: r + (R1 - r) * np.clip(y / hh, 0, 1) ** .7
    with a.at(c, ay=.4):
        go.lathe([(.001, .010), (r - .012, .010), (f(.05) - .014, .05), (f(.1) - .014, .10), (R1 - .014, hh)], 28, 'weave', (.17, .105, .05), gloss=.1)
        for b in np.arange(n) * 2 * PI / n: tiny(go).tube([(math.cos(b) * (f(y) - .004), y, math.sin(b) * (f(y) - .004)) for y in (.004, .05, .10, hh)], .0055, 5, 'wood', W_, caps=False, gloss=.3)
        t = np.linspace(0, 2 * PI, 82)
        for j, y in enumerate(np.arange(.010, hh - .012, .0145)): t_ = shade(W_, .16); w = np.sign(np.cos(np.round(t * n / (2 * PI)) * PI + j * PI)) * np.abs(np.cos((t * n / (2 * PI) - np.round(t * n / (2 * PI))) * PI)); tiny(go).tube(np.stack([np.cos(t) * (f(y) - .004 + .0078 * w), y + .002 * np.sin(t * 3 + j), np.sin(t) * (f(y) - .004 + .0078 * w)], 1), .0072, 4, 'wood', t_, caps=False, gloss=.32)
        for ph in (0, PI): go.tube(np.stack([np.cos(t) * (R1 + .010 * np.cos(t * 16 + ph)), hh + .004 + .010 * np.sin(t * 16 + ph), np.sin(t) * (R1 + .010 * np.cos(t * 16 + ph))], 1), .0125, 6, 'wood', shade(W_, .1), caps=False, gloss=.32)
        for b in (.95, .95 + PI): e = np.linspace(0, PI, 13); go.tube(np.stack([np.cos(b + (np.cos(e)) * .28) * (R1 + .004), hh + .085 * np.sin(e), np.sin(b + np.cos(e) * .28) * (R1 + .004)], 1), .011, 7, 'wood', W_, caps=False, gloss=.32)
        # the blanket: down in the middle, with folds, and out over the rim on one side
        def sheet(u, v):
            b = u * 2 * PI; out = np.clip(np.cos(b - 2.2) * 1.5 - .62, 0, 1) ** .7; far = .335 + .20 * out + .010 * np.sin(b * 5); m = v * far; x = np.minimum(m, R1 - .012); over = np.clip(m - (R1 - .012), 0, 1); y = .034 + .105 * np.clip((x - .16) / (R1 - .17), 0, 1) ** 1.6 + .010 * np.sin(b * 6 + v * 5) * np.clip(v * 1.6, 0, 1) * (1 - np.clip(over * 9, 0, 1)) + .008 * np.sin(b * 11 - v * 7) * v; turn = np.clip(over / .045, 0, 1); y = y + .030 * np.sin(turn * PI / 2) * (over > 0) - np.clip(over - .045, 0, 1); rr = x + .040 * np.sin(turn * PI / 2) + .006 * np.sin(b * 14) * (over > .05); return np.cos(b) * rr, y, np.sin(b) * rr
        nu, nv = 44, 14; U, V_ = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); go.sheet(sheet, nu, nv, 'knit', np.array([(.21, .050, .036), (.21, .050, .036), (.52, .47, .37), (.21, .050, .036), (.21, .050, .036), (.075, .10, .085)])[np.floor((np.cos(U * 2 * PI + .5) * V_ * .4 + .01 * np.sin(U * 30)) / .045).astype(int) % 6], uv=lambda u, v: (u * 9, v * 3), both=True, gloss=.02)
    for b, y in ((.96, -.02), (-1.02, -.03)):  # rope round the limb and the rim
        p = np.array(c) + (.10, .075 + y, 0) + np.array([0, 0, math.copysign(.385, b)]); t = np.linspace(0, 6 * PI, 48); go.tube(np.stack([p[0] + (t / (6 * PI) - .5) * .055, p[1] + .098 * np.sin(t), p[2] + .092 * np.cos(t)], 1), .0065, 4, 'web', (.40, .30, .17), gloss=.05); s_ = -math.copysign(1, b); [go.tube(curve([p + (e, .08, .04 * s_), p + (e * .6, .125, .075 * s_), p + (e * .3, .06, .10 * s_)], .03), .006, 5, 'web', (.40, .30, .17), gloss=.05) for e in (-.03, .03)]
def ivy(a):
    """What climbs on the pink wall of the shaft: along steel wires, up to the lamps"""
    q = np.random.default_rng(41)
    for i in (-2, -1, 1, 2):
        with a.side(i, Y):
            z = OUT + .045; w = INNER - .12; go = a.goods; [tiny(go).tube([(x, .1, z), (x, 5.3, z)], .0022, 5, 'metal', STEEL, gloss=.6, caps=False) for x in np.linspace(-w, w, 6)]; [tiny(go).tube([(-w, y, z), (w, y, z)], .0022, 5, 'metal', STEEL, gloss=.6, caps=False) for y in np.arange(.5, 5.3, .8)]
            clay(a, (-w * .62, 0, OUT + .28), .17, .30); clay(a, (w * .55, 0, OUT + .27), .15, .27)
            for k in range(9):
                x = (-w * .62 if k % 2 else w * .55) + q.normal() * .05; y = .28; x0 = x; P_ = [(x, y, OUT + .24)]; top = q.uniform(1.8, 5.2) * (1 if abs(i) == 1 else .85); dr = q.normal() * .22; y = .42; low = abs(i) == 1 and k % 2 == 0
                while y < top: P_.append((x, y, z + .012 + .01 * q.random())); dr = np.clip(dr * .92 + q.normal() * .12, -.7, .7); x = np.clip(x + dr * .11, -w + .02, w - .02); y += .10
                S = curve(P_, .14); (tiny(go) if k % 3 else go).tube(S, np.linspace(.0065, .0022, len(S)), 5, 'wood', (.22, .15, .08), gloss=.15, caps=False); n = len(S) * 8; t = q.uniform(.04, 1, n); m = S[(t * (len(S) - 1)).astype(int)]; b = q.random(n) * 6.28; e = np.stack([np.cos(b) * q.uniform(.02, .11, n), np.sin(b) * q.uniform(.02, .08, n), q.uniform(.012, .055, n)], 1); far = np.clip(m + e, [-w - .02, .1, 0], [w + .02, 9, 99])
                leaves(a, 'ivy', far, np.stack([np.cos(b) * .5, np.sin(b) * .5 - .55, .16 + 0 * b], 1), np.stack([q.normal(size=n) * .35, .35 + q.normal(size=n) * .25, np.ones(n)], 1), q.uniform(.05, .095, n) * (1.1 - .35 * t), np.clip(.35 + q.normal(size=n) * .15 + .25 * t, 0, 1), np.clip(.55 + e[:, 2] * 8, 0, 1), .25)

# ---- things
def clay(a, c, r=.09, hh=.16, soil_=True, tint=None, tilt=0., small=False):
    """A clay pot"""
    q = kit.q0; t = shade(tint or (.40, .165, .085), .10)
    with a.at(c, ay=q.random() * 6, ax=tilt): (tiny(EARTH) if small else EARTH).lathe([(r * .30, .002), (r * .66, 0), (r * .90, hh * .76), (r * 1.03, hh * .765), (r * 1.06, hh * .98), (r * 1.01, hh), (r * .92, hh), (r * .88, hh * .76), *([] if soil_ else [(r * .60, .02), (.001, .02)])], 16, 'clay', t, gloss=.10, hard=(1, 3, 4, 6)); soil_ and EARTH.lathe([(r * .885, hh * .80), (r * .5, hh * .84), (.001, hh * .85)], 12, 'soil', (.062, .042, .028), gloss=.1)
def tank(a, w, hh, d):
    """The fish tank: a steel table, a frame, and behind it all what keeps it clean. The glass and the water are made in the game"""
    g, go = a.room, a.goods; base = .36; t = .04; G = (.20, .22, .20)
    g.box((0, base / 2, 0), (w - .10, base - .03, d - .10), 'paint', (.10, .13, .10), b=.01, gloss=.35, snow=.3); g.box((0, base - .015, 0), (w, .05, d), 'paint', G, b=.008, gloss=.4, snow=.3); [g.box((s * (w / 2 - t / 2), (base + hh) / 2, e * (d / 2 - t / 2)), (t, hh - base, t), 'paint', G, b=.005, gloss=.4, snow=.3) for s in (-1, 1) for e in (-1, 1)]
    for y, f_ in ((base + .055, .12), (hh - .03, .05)): [g.box((0, y, e * (d / 2 - t / 2)), (w, f_, t), 'paint', G, b=.005, gloss=.4, snow=.3) for e in (-1, 1)]; [g.box((s * (w / 2 - t / 2), y, 0), (t, f_, d), 'paint', G, b=.005, gloss=.4, snow=.3) for s in (-1, 1)]
    g.box((0, (base + hh) / 2, d / 2 - .012), (w - .06, hh - base - .06, .012), 'paint', (.018, .034, .032), b=0, gloss=.2, skip='xXyYZ'); [bolts(go, [(x, .12 + k * .16, -d / 2 + .049) for x in np.linspace(-w / 2 + .12, w / 2 - .12, 7)], r=.009) for k in (0, 1)]
    cm.wood(g, (0, base + .160, -d / 2 - .031), (w + .04, .080, .058), LARCH2, b=.014, gloss=.34, k=.08, grain=0); [go.box((x, base + .09, -d / 2 - .012), (.035, .10, .022), 'metal', STEEL, b=.003, gloss=.5) for x in np.linspace(-w / 2 + .25, w / 2 - .25, 4)]; [g.box((x, hh - .012, 0), (.035, .022, d - .06), 'paint', G, b=.004, gloss=.4) for x in (-w / 6, w / 6)]  # a rail of wood to lean on, and the bars of the lid, which keeps the water in while the engines rest
    q = np.random.default_rng(5); up = lambda v: .14 * np.clip((np.asarray(v, float) - .60) / .40, 0, 1) ** 2 * (3 - 2 * np.clip((np.asarray(v, float) - .60) / .40, 0, 1)); f = lambda u, v: ((u - .5) * (w - .05), base + .055 + .03 * v + up(v) + .030 * geo.noise(u * w, v * d, 3., 5, 3) + .05 * np.exp(-((u - .28) / .13) ** 2), (v - .5) * (d - .05)); EARTH.sheet(f, 44, 14, 'pebble', (.30, .265, .21), uv=lambda u, v: (u * w / .42, v * d / .42), flip=True, gloss=.3)
    bed = lambda x, z: float(f(np.array(x / (w - .05) + .5), np.array(z / (d - .05) + .5))[1])
    # the ground rises toward the back. There lie an old root and stones with moss on them, and behind it all it is dark and overgrown
    for x, z, r in ((-.95, .14, .17), (-.70, .26, .12), (.62, .20, .20), (.92, .05, .11), (1.25, .25, .15), (.30, .34, .15), (-1.38, .30, .16)): m = a.at((x, bed(x, z) + r * .2, z), ay=q.random() * 6, az=q.normal() * .3); m.__enter__(); EARTH.sheet(lambda u, v: ((lambda s: (s * np.cos(u * 2 * PI) * r * 1.2, np.cos(v * PI) * r * .75, s * np.sin(u * 2 * PI) * r))(np.sin(v * PI) * (1 + .22 * geo.noise(np.cos(u * 2 * PI) * 2 + x, np.sin(u * 2 * PI) * 2 + v * 3, 1.6, 6, 3)))), 18, 9, 'pebble', (.15, .15, .135), uv=lambda u, v: (u * .9, v * .5), gloss=.3, flip=False); m.__exit__(); r > .13 and greens.moss(a, (x, bed(x, z) + r * .78, z), r * .72, int(q.integers(1e6)), .05, (.030, .055, .014))
    for pts, r0, r1 in ((((-.62, .02, .30), (-.42, .20, .36), (-.12, .42, .38), (.16, .60, .34), (.40, .80, .22), (.52, .98, .12)), .062, .020), (((-.12, .40, .38), (-.18, .62, .40), (-.36, .82, .37), (-.44, 1.02, .28)), .040, .015), (((.14, .58, .35), (.42, .56, .39), (.72, .66, .37), (.92, .86, .30), (.98, 1.00, .22)), .036, .012), (((-.42, .20, .36), (-.66, .30, .30), (-.92, .52, .30), (-1.02, .74, .24)), .034, .012), (((-.50, .12, .34), (-.36, .02, .12), (-.24, -.06, .02)), .040, .018), (((.40, .80, .22), (.56, .82, .30), (.70, .96, .36)), .018, .008), (((-.36, .82, .37), (-.60, .92, .40), (-.76, 1.04, .38)), .018, .007)):
        P_ = curve([(x + .05, base + .07 + y, z) for x, y, z in pts], .045); t_ = np.linspace(0, 1, len(P_)); EARTH.tube(P_, (r0 + (r1 - r0) * t_) * (1 + .12 * np.sin(t_ * 23 + r0 * 90)), 10, 'bark', (.105, .070, .045), gloss=.12)
        for k in range(1, len(P_) - 1, 3):  # java fern and small leaves hold on to it
            if q.random() < .62: c = P_[k] + (0, r0 * .7, -r0 * .3); greens.fern(a, c, q.uniform(.12, .23), int(q.integers(1e6)), 7, .35, .2, 1.8) if q.random() < .55 else clump(a, c, .03, .05, 'leafy' if q.random() < .5 else 'herb', 9, int(q.integers(1e6)), .8, q.uniform(.05, .085), .4, .5)
    def grass(n, x, z, L, tone): p = np.stack([x, 0 * x, z], 1); p[:, 1] = [bed(*e) for e in p[:, [0, 2]]]; o = np.stack([q.normal(size=n) * .16, 0 * x + 1., q.normal(size=n) * .10 - .06], 1); leaves(a, 'blade', p, o, np.stack([q.normal(size=n) * .5, 0 * x + .1, 0 * x - 1.], 1), L, np.clip(tone + q.normal(size=n) * .15, 0, 1), 1., .85)
    n = 150; x = q.choice([-1.32, -.86, .02, .78, 1.36], n, p=[.26, .16, .12, .20, .26]) + q.normal(size=n) * .13; x = np.clip(x, -1.52, 1.52); grass(n, x, q.uniform(.20, .47, n), q.uniform(.60, 1.12, n), .45); n = 90; grass(n, q.uniform(-1.5, 1.5, n), q.uniform(.40, .49, n), q.uniform(.45, .95, n), .15); n = 130; grass(n, np.clip(q.choice([-1.2, -.35, .55, 1.15], n) + q.normal(size=n) * .20, -1.5, 1.5), q.uniform(-.40, .10, n), q.uniform(.09, .24, n), .75)
    greens.cover(a, lambda u, v: np.stack([u, v, 0 * u + d / 2 - .03], 1), -w / 2 + .06, w / 2 - .06, base + .12, hh - .16, [0, 0, -1.], 77, ('ivymat', 'heartmat'), .17, .26, .45, None, .22, 0.)
    n = 46; x = np.where(q.random(n) < .75, q.choice([-1.1, .95], n) + q.normal(size=n) * .26, q.uniform(-1.5, 1.5, n)); x = np.clip(x, -1.48, 1.48); z = q.uniform(-.42, .42, n); b = q.random(n) * 6.283; leaves(a, 'cala', np.stack([x, 0 * x + hh - .094, z], 1), np.stack([np.cos(b), 0 * b + .02, np.sin(b)], 1), (0, 1, 0), q.uniform(.045, .105, n), np.clip(.75 + q.normal(size=n) * .15, 0, 1), 1., .06); x, z = np.repeat(x, 2), np.repeat(z, 2); leaves(a, 'blade', np.stack([x, 0 * x + hh - .10, z], 1) + q.normal(size=(2 * n, 3)) * [.012, 0, .012], np.stack([q.normal(size=2 * n) * .2, 0 * x - 1., q.normal(size=2 * n) * .2], 1), (0, 0, -1), q.uniform(.07, .24, 2 * n), .1, 1., .9)  # what floats on it, with its roots in the water
    bar(a, 0, hh + .42, -.02, w - .3, 205., colour=(.86, 1., .97)); light(a, (0, 1.0, -d / 2 - .02), (1, 0, 0), (0, -.55, -1), w - .3, .9, 2.4, (.46, 1., .92), 170)  # and what comes out through the glass, on the floor in front of it
    [go.tube(curve([(s, 2.62, d / 2 + .28), (s, hh + .25, d / 2 + .26), (s, hh + .14, d / 2 - .02), (s, hh + .10, d / 2 - .18), (s, hh - .02, d / 2 - .20)], .05), .026, 14, 'metal', ZINC, gloss=.55) for s in (1.2, 1.34)]
def pipes(a, w, hh, d):
    """Salad out of the water of the fish: a pump under the tank lifts it to the top, it runs down through six pipes with a plant in every hole, and back under the tank"""
    g, go = a.room, a.goods; q = np.random.default_rng(15); r = .058; ys = np.linspace(hh - .14, .62, 6); W_ = (.60, .61, .56); L = w / 2 - .20; z = -.02
    for s in (-1, 0, 1): x = s * (w / 2 - .42); g.box((x, hh / 2, d / 2 - .07), (.05, hh, .05), 'paint', FERN, b=.006, gloss=.4, skip='y', snow=.3); g.box((x, .012, d / 2 - .10), (.12, .024, .16), 'paint', FERN, b=.005, gloss=.4); [g.box((x, y - r - .016, z + .05), (.035, .022, .20), 'paint', FERN, b=.004, gloss=.4) for y in ys]; [tiny(go).tube(np.stack([0 * pr(17) + x, y + (r + .003) * np.sin(pr(17)), z + (r + .003) * np.cos(pr(17))], 1), .006, 5, 'metal', STEEL, gloss=.6, caps=False) for y in ys]
    for j, y in enumerate(ys):
        sl = .012 * (1 if j % 2 else -1); go.tube([(-L, y + sl, z), (0, y, z), (L, y - sl, z)], r, 14, 'plast', shade(W_, .04), gloss=.5, caps=False); s = 1 if j % 2 == 0 else -1
        for e in (-1, 1): go.tube([(e * (L - .03), y, z), (e * (L + .035), y, z)], r + .009, 14, 'plast', W_, gloss=.5)
        if j < 5: go.tube(curve([(s * (L + .02), y, z), (s * (L + .085), y, z), (s * (L + .115), y - .04, z), (s * (L + .115), ys[j + 1] + .04, z), (s * (L + .085), ys[j + 1], z), (s * (L + .02), ys[j + 1], z)], .055), .032, 11, 'plast', W_, gloss=.5)
        n = int(round(2 * L / .185))
        for k in range(n):
            x = -L + .11 + (k + .5) * (2 * L - .22) / n; u = (j * 5 + k * 3) % 11; go.tube([(x, y + r - .016, z), (x, y + r + .010, z)], [.034, .037], 12, 'plast', (.045, .05, .045), gloss=.35, caps=False); tiny(EARTH).ball((x, y + r + .002, z), (.032, .009, .032), 'pebble', (.24, .13, .08), 8, 4)
            c = (x, y + r + .006, z); size = q.uniform(.095, .145)
            if j in (0, 3) and u < 9: clump(a, c, .035, .13, 'herb' if j else 'leafy', 20, int(q.integers(1e6)), .9, .095 if j else .135, .6, .3)
            elif j == 2 and u < 9: clump(a, c, .035, .07, 'berry', 16, int(q.integers(1e6)), .9, .095, .55, .3)
            elif u < 10: rosette(a, c, size * 1.15, int(q.integers(1e6)), 'lollo' if (k + j) % 3 == 1 else 'lettuce', n=12, tone=.75 if j % 2 else .5)
    go.tube(curve([(L + .02, ys[0], z), (L + .16, ys[0], z), (L + .20, ys[0] - .05, z), (L + .20, 1.2, z), (L + .20, .26, z), (L + .20, .20, z - .05), (L + .21, .20, z - .24), (L + .27, .20, z - .30), (L + .46, .20, z - .30)], .08), .017, 9, 'metal', COPPER, gloss=.6); go.tube(curve([(-L - .02, ys[-1], z), (-L - .085, ys[-1], z), (-L - .115, ys[-1] - .05, z), (-L - .115, .16, z), (-L - .07, .10, z), (0, .09, z), (L + .08, .08, z), (L + .15, .08, z - .08), (L + .16, .08, z - .32), (L + .24, .08, z - .40), (L + .46, .08, z - .40)], .10), .030, 11, 'plast', W_, gloss=.5)
    go.tube([(L + .20, .96, z - .03), (L + .20, .96, z)], .012, 8, 'metal', COPPER, gloss=.6); t = pr(21); go.tube(np.stack([L + .20 + .036 * np.cos(t), .96 + .036 * np.sin(t), 0 * t + z - .035], 1), .006, 6, 'paint', RED, gloss=.5, caps=False); go.beam((L + .166, .96, z - .035), (L + .234, .96, z - .035), .008, .005, 'paint', RED, gloss=.5)
    bar(a, 0, hh + .28, -.42, w - .5, 70.)
def bench(a, w, hh, d):
    """The table for potting, with everything on it that belongs there"""
    g, go = a.room, a.goods; q = np.random.default_rng(6); [cm.wood(g, (0, hh - .02, -d / 2 + (k + .5) * d / 5), (w, .04, d / 5 - .004), LARCH, b=.005, gloss=.25, k=.10, grain=0) for k in range(5)]; [cm.wood(g, (s * (w / 2 - .06), (hh - .04) / 2, e * (d / 2 - .06)), (.085, hh - .04, .085), LARCH2, b=.008, gloss=.2, grain=1) for s in (-1, 1) for e in (-1, 1)]; [cm.wood(g, (0, hh - .10, e * (d / 2 - .06)), (w - .2, .10, .035), LARCH2, b=.005, gloss=.2, grain=0) for e in (-1, 1)]; [cm.wood(g, (0, .22, -d / 2 + (k + .5) * d / 4), (w - .1, .026, d / 4 - .02), LARCH2, b=.004, gloss=.2, grain=0) for k in range(4)]
    cm.wood(g, (0, hh + .42, d / 2 + .06), (w, .80, .024), LARCH2, b=.004, gloss=.2, grain=0); [cm.wood(g, (0, y, d / 2 - .06), (w, .026, .24), LARCH, b=.004, gloss=.25, grain=0) for y in (hh + .86, hh + 1.22)]; [cm.wood(g, (s * (w / 2 - .013), hh + .62, d / 2 - .05), (.026, 1.24, .22), LARCH2, b=.004, gloss=.2, grain=1) for s in (-1, 1)]
    for y in (hh + .875, hh + 1.235):
        x = -w / 2 + .12
        while x < w / 2 - .12:
            r = q.uniform(.045, .085); k = q.random()
            if k < .5: m = int(q.integers(1, 4)); [clay(a, (x + r, y + j * r * .55, d / 2 - .06), r, r * 1.7, False, small=j > 0 or k < .28) for j in range(m)]; tied.over(a, x + r, y, d / 2 - .06, r * 1.06, r * (1.7 + .55 * (m - 1)), .004, small=m > 1 or k < .28)
            elif k < .8: clay(a, (x + r, y, d / 2 - .06), r, r * 1.7); clump(a, (x + r, y + r * 1.4, d / 2 - .06), r, .07, ['herb', 'berry', 'leafy', 'fern'][int(q.integers(4))], 26, int(q.integers(1e6)), .6, .07, .5)
            x += 2 * r + q.uniform(.03, .10)
    EARTH.sheet(lambda u, v: ((u - .5) * .62 + .55, hh + .10 * np.exp(-(((u - .5) * 3.2) ** 2 + ((v - .5) * 3.4) ** 2)) + .006 * geo.noise(u, v, 14, 3) - .006, (v - .5) * .44 - .05), 22, 18, 'soil', (.062, .042, .028), flip=True, gloss=.1)
    for k, x in enumerate((-1.05, -.86, -.67, -.48)): clay(a, (x, hh, -.14 + .03 * (k % 2)), .072, .125); clump(a, (x, hh + .11, -.14 + .03 * (k % 2)), .03, .05, 'leafy' if k % 2 else 'herb', 9, 50 + k, 1., .07, .8)
    go.box((-.10, hh + .025, .10), (.38, .05, .26), 'plast', (.03, .035, .03), b=.006, gloss=.3); EARTH.box((-.10, hh + .045, .10), (.35, .016, .23), 'soil', (.062, .042, .028), b=.004); [clump(a, (-.10 + (i_ - 3) * .052, hh + .052, .10 + (j - 1.5) * .055), .006, .012, 'leafy', 3, i_ * 9 + j, .9, .028, .9, .2) for i_ in range(7) for j in range(4)]
    for k, x in enumerate(np.linspace(-1.05, .25, 6)):  # tools on their hooks
        m = a.at((x, hh + .60, d / 2 + .035)); m.__enter__(); tiny(go).tube([(0, .02, .01), (0, .02, -.03), (0, .035, -.035)], .003, 6, 'metal', STEEL, gloss=.6)
        cm.wood(go, (0, -.055, -.020), (.026, .13, .026), [(.46, .30, .15), (.30, .05, .03), (.08, .16, .07)][k % 3], b=.009, gloss=.45, grain=1); go.tube([(0, -.12, -.02), (0, -.17, -.018)], .006, 8, 'metal', STEEL, gloss=.6)
        if k % 3 == 0: go.sheet(lambda u, v: ((u - .5) * .07 * np.sqrt(np.clip(1 - (v * .97) ** 3, 0, 1)), -.17 - v * .15, -.018 + .012 * np.cos((u - .5) * 3)), 8, 10, 'metal', (.40, .41, .41), both=True, gloss=.65)
        elif k % 3 == 1: go.beam((-.032, -.175, -.018), (.032, -.175, -.018), .010, .006, 'metal', STEEL, gloss=.6); [go.tube([(e * .028, -.175, -.018), (e * .030, -.28, -.026)], [.0036, .0018], 6, 'metal', STEEL, gloss=.6) for e in (-1, 0, 1)]
        else: go.tube([(0, -.17, -.018), (0, -.30, -.018)], [.011, .002], 10, 'metal', STEEL, gloss=.6)
        m.__exit__()
    kit.bag(a, (-.80, .235, .02), (.50, .34, .42), .06, (.42, .34, .22), 6., .06, 5, 9, straps=0, loop=False, pocket=False, tag='tag2'); FINE.__setitem__(0, 1); kit.bag(a, (-.18, .235, .0), (.46, .28, .42), -.08, (.40, .33, .22), 6., .06, 6, 9, straps=0, loop=False, pocket=False, tag='tag4'); FINE.__setitem__(0, 0); tied.sack(a, (-.80, .235, .02), .06, .34); tied.sack(a, (-.18, .235, .0), -.08, .28, True); can(a, (.72, .235, .02), 1.0, .6); tied.table(a, w, hh, d, lambda x, z: hh + .10 * math.exp(-(((x - .55) / .62 * 3.2) ** 2 + ((z + .05) / .44 * 3.4) ** 2)) - .002); bar(a, 0, hh + 1.60, -.10, w - .5, 60., top=H - .1)
def can(a, c, k=1., turn=0.):
    """A watering can of zinc"""
    with a.at(c, ay=turn, k=k): g = a.goods; g.lathe([(.001, .004), (.100, .004), (.104, .012), (.100, .20), (.092, .235), (.060, .245), (.056, .255)], 28, 'metal', ZINC, gloss=.5, hard=(1, 2)); g.tube(curve([(.095, .05, 0), (.18, .12, 0), (.26, .235, 0), (.30, .27, 0)], .03), [.022] * 3 + [.015] * (len(curve([(.095, .05, 0), (.18, .12, 0), (.26, .235, 0), (.30, .27, 0)], .03)) - 3), 12, 'metal', ZINC, gloss=.5); g.tube([(.298, .268, 0), (.325, .292, 0)], [.018, .042], 16, 'metal', COPPER, gloss=.55); t = np.linspace(-.3, PI + .5, 16); g.tube(np.stack([-.10 + -.075 * np.sin(t), .155 + .095 * np.cos(t), 0 * t], 1), .008, 8, 'metal', ZINC, gloss=.5); g.tube(np.stack([.075 * np.cos(np.linspace(0, PI, 12)), .235 + .07 * np.sin(np.linspace(0, PI, 12)), 0 * np.linspace(0, 1, 12)], 1), .007, 8, 'metal', ZINC, gloss=.5)
def bucket(a, c, r=.15, hh=.26, tint=(.12, .20, .12), fill=None):
    with a.at(c, ay=kit.q0.random() * 6):
        a.goods.lathe([(.001, .006), (r * .74, .006), (r * .76, .012), (r * .98, hh - .02), (r * 1.03, hh - .015), (r * 1.03, hh), (r * .96, hh), (r * .73, .02), (.001, .02)], 18, 'plast', tint, gloss=.45, hard=(1, 3, 4, 5)); t = np.linspace(-.1, PI + .1, 18); a.goods.tube(np.stack([r * 1.02 * np.cos(t), hh - .03 - .11 * np.sin(t) * .5, r * 1.05 * np.sin(t)], 1), .0035, 6, 'metal', STEEL, gloss=.6, caps=False)
        tied.bucket(a, r, hh, bool(fill)); fill and EARTH.lathe([(r * .92, hh * .80), (r * .4, hh * .86), (.001, hh * .87)], 18, fill, (.062, .042, .028), gloss=.1)
def drawers(a, w, hh, d):
    """Seeds: eight rows of small drawers, each with a card"""
    g, go = a.room, a.goods; q = np.random.default_rng(8); T_ = (.095, .16, .115); g.box((0, hh / 2, .01), (w, hh, d - .02), 'paint', T_, b=.008, gloss=.40, snow=.55); nx, ny = 6, 8; cw, ch = (w - .06) / nx, (hh - .20) / ny
    for i_ in range(nx):
        for j in range(ny): x, y = -w / 2 + .03 + (i_ + .5) * cw, .14 + (j + .5) * ch; o = .0 if q.random() < .93 else .045; g.box((x, y, -d / 2 - .004 - o / 2), (cw - .014, ch - .014, .022 + o), 'paint', shade((.13, .21, .15), .10), b=.004, gloss=.42, snow=.5); card(go, 'signs', f'tag{int(q.integers(8))}', (x, y + .032, -d / 2 - .0165 - o), .085, h=.045); tiny(go).tube([(x, y - .035, -d / 2 - .014 - o), (x, y - .035, -d / 2 - .032 - o)], [.006, .010], 10, 'metal', cm.BRASS, gloss=.7)
    cm.wood(g, (0, hh + .012, 0), (w + .03, .028, d + .02), LARCH, b=.006, gloss=.3, grain=0)
    for x, r in ((-.55, .08), (-.34, .065), (.46, .09)): clay(a, (x, hh + .026, .03), r, r * 1.7); clump(a, (x, hh + .026 + r * 1.4, .03), r * .9, .12, 'ivy' if x > 0 else 'herb', 34, int(x * 99) + 200, .1, .075, .5)
    tied.rail(a, -w / 2 + .02, w / 2 - .02, hh + .026, -d / 2 + .05)
def seat(a, w, hh, d):
    """The bench at the window"""
    g = a.room; [cm.wood(g, (0, hh - .02, -d / 2 + (k + .5) * d / 4), (w, .04, d / 4 - .008), LARCH, b=.008, gloss=.32, k=.08, grain=0) for k in range(4)]; [(cm.wood(g, (s * (w / 2 - .28), (hh - .04) / 2, 0), (.07, hh - .04, d - .06), LARCH2, b=.008, gloss=.25, grain=1), None) for s in (-1, 1)]; cm.wood(g, (0, .16, 0), (w - .6, .08, .05), LARCH2, b=.006, gloss=.25, grain=0); cm.NOW[:] = [a]
    # A small wooden speaker with one key, held by a strap. What is in it is in src/levels/ship/birds.js
    go = a.goods; c = (.80, hh + .078, .05); cm.wood(go, c, (.27, .148, .12), (.30, .150, .062), b=.014, gloss=.50, k=.10, grain=0); go.box((c[0] - .018, c[1], c[2] - .0605), (.190, .106, .006), 'web', (.46, .38, .26), b=.003, gloss=.05); go.box((c[0] + .101, c[1] + .032, c[2] - .0605), (.028, .012, .004), 'metal', (.50, .42, .26), b=.002, gloss=.6)
    go.tube([(c[0] - .06, c[1] + .070, c[2] + .01), (c[0] - .06, c[1] + .083, c[2] + .01)], .021, 26, 'metal', (.52, .43, .26), gloss=.62); go.tube([(c[0] - .06, c[1] + .070, c[2] + .01), (c[0] - .06, c[1] + .0765, c[2] + .01)], .026, 26, 'rubber', (.02, .02, .02), gloss=.3)
    x, y, z = c[0] + .045, c[1] + .0745, c[2]; strip(go, [(x, hh - .05, z - .0655), (x, y - .010, z - .0655), (x, y - .002, z - .062), (x, y + .0015, z - .052), (x, y + .0015, z + .052), (x, y - .002, z + .062), (x, y - .010, z + .0615), (x, hh - .05, z + .0615)], [(0, 0, -1), (0, .2, -1), (0, 1, -1), (0, 1, 0), (0, 1, 0), (0, 1, 1), (0, .2, 1), (0, 0, 1)], .018, tint=(.115, .070, .036), t=.0018)
def stool(a, w, hh, d):
    """What Hana sits on at the lettuce, and beside it a tray with what still has to go into the bed"""
    g = a.room; go = a.goods; [cm.wood(g, (0, hh - .016, (k - 1) * d / 3), (w * (1. if k == 1 else .88), .032, d / 3 - .004), LARCH2, b=.010, gloss=.34, k=.10, grain=0) for k in range(3)]; [cm.wood(g, (s * (w / 2 - .06), (hh - .032) / 2, 0), (.034, hh - .032, d - .10), LARCH2, b=.006, gloss=.2, k=.10, grain=1) for s in (-1, 1)]; cm.wood(g, (0, hh * .45, 0), (w - .13, .05, .028), LARCH2, b=.005, gloss=.2, grain=0)
    x0, z0 = .52, .10; go.box((x0, .030, z0), (.44, .06, .28), 'plast', (.03, .034, .03), b=.008, gloss=.35); EARTH.box((x0, .058, z0), (.41, .012, .25), 'soil', (.055, .038, .026), b=.003); q = np.random.default_rng(12); [clump(a, (x0 + (u - 2) * .080, .064, z0 + (v - 1) * .078), .012, .008, 'lettuce', 6, int(q.integers(1e6)), 1., .05 * q.uniform(.8, 1.2), .75, .12) for u in range(5) for v in range(3) if (u, v) not in ((0, 0), (1, 0), (0, 1))]; tied.tray(a, x0, z0)
def shelf(a, w, hh, d):
    """Where the seedlings are, under lamps that are pink, because that is the light leaves can use best"""
    g, go = a.room, a.goods; q = np.random.default_rng(9); [g.box((s * (w / 2 - .02), hh / 2, e * (d / 2 - .02)), (.035, hh, .035), 'metal', (.42, .43, .42), b=.004, gloss=.5) for s in (-1, 1) for e in (-1, 1)]
    for k, y in enumerate((.30, .92, 1.54)):
        g.box((0, y, 0), (w, .03, d), 'metal', (.40, .41, .40), b=.004, gloss=.5); g.box((0, y + .56, 0), (w - .04, .02, d - .06), 'metal', (.40, .41, .40), b=.004, gloss=.5); [(go.box((0, y + .545, e), (w - .16, .010, .03), 'plast', PLUM, b=.002, emit=9.), light(a, (0, y + .538, e), (1, 0, 0), (0, -1, 0), w - .16, .03, 26., PLUM, 160)) for e in (-.14, .14)]
        for j in range(4):
            x = -w / 2 + .27 + j * .485; go.box((x, y + .042, 0), (.44, .05, d - .10), 'plast', (.03, .034, .03), b=.006, gloss=.35); EARTH.box((x, y + .062, 0), (.41, .018, d - .13), 'soil', (.055, .038, .026), b=.003); kind, size, n, H_, tone = [('leafy', .05, 5, .02, .8), ('herb', .05, 9, .05, .7), ('lettuce', .06, 7, .008, .8), ('fern', .07, 7, .04, .6), ('berry', .045, 7, .04, .6), ('lettuce', .07, 9, .01, .1)][(k * 4 + j) % 6]
            for u in range(5):
                for v in range(5): clump(a, (x + (u - 2) * .078, y + .07, (v - 2) * .092), .012, H_, kind, n, int(q.integers(1e6)), 1., size * q.uniform(.8, 1.2), tone, .15)
    tied.shelf(a, w, d, (.30, .92, 1.54))
def tanks(a, w, hh, d):
    """Two tall tanks of steel for the water that comes back from everywhere"""
    g, go = a.room, a.goods; r = .46
    for s in (-1, 1):
        with a.at((s * .55, 0, 0)):
            g.lathe([(.001, .16), (r * .86, .16), (r, .24), (r, hh - .22), (r * .80, hh - .08), (r * .30, hh - .02), (.001, hh)], 28, 'metal', (.43, .44, .43), gloss=.48); [go.tube(np.stack([(r + .004) * np.cos(pr(41)), 0 * pr(41) + y, (r + .004) * np.sin(pr(41))], 1), .010, 4, 'metal', (.36, .37, .36), gloss=.5, caps=False) for y in (.32, 1.15, hh - .32)]; [go.tube([(r * .75 * math.cos(b), 0, r * .75 * math.sin(b)), (r * .75 * math.cos(b), .2, r * .75 * math.sin(b))], .03, 10, 'metal', (.3, .31, .3), gloss=.5) for b in (.8, 2.4, 3.9, 5.5)]
            card(a.ink, 'signs', 'air' if False else 'tag3', (0, 1.52, -r - .002), .16) if False else card(go, 'signs', 'tag3', (0, 1.52, -r - .004), .16, seg=1); go.tube([(-.16, 1.30, -r + .01), (-.16, .62, -r + .01)], .006, 8, 'plast', (.35, .55, .60), gloss=.9); go.tube([(.0, 1.18, -r + .03), (.0, 1.18, -r - .035)], .055, 22, 'metal', STEEL, gloss=.6); go.tube([(.0, 1.18, -r - .034), (.0, 1.18, -r - .037)], .047, 22, 'plast', (.66, .63, .54), gloss=.5); go.beam((0, 1.18, -r - .039), (.028, 1.205, -r - .039), .005, .002, 'plast', (.5, .04, .03)); go.tube(curve([(.24, .34, -r + .08), (.24, .30, -r - .02), (.24, .20, -r - .06), (.24, .10, -r - .05)], .03), .017, 10, 'metal', COPPER, gloss=.6)
    go.tube(curve([(-.55, hh - .02, 0), (-.55, hh + .18, 0), (-.40, hh + .26, 0), (.40, hh + .26, 0), (.55, hh + .18, 0), (.55, hh - .02, 0)], .06), .030, 14, 'metal', COPPER, gloss=.55); go.tube([(.0, hh + .26, 0), (0, H - .4, 0)], .030, 14, 'metal', COPPER, gloss=.55)
tied.begin(sys.modules[__name__]); MAKE = dict(tank=tank, pipes=pipes, bench=bench, drawers=drawers, seat=seat, stool=stool, shelf=shelf, tanks=tanks)
def things(a):
    for o in PLAN['things']:
        if o['k'] not in MAKE: continue
        i, d_, x_ = o['on']; b = i * T30; c = (math.sin(b) * d_ + math.cos(b) * x_, Y, math.cos(b) * d_ - math.sin(b) * x_)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): MAKE[o['k']](a, *o['size'])
    with a.side(0, Y): [clay(a, (x, 0, z), r, r * 1.6) for x, z, r in ((1.72, 11.75, .20), (-1.78, 11.8, .17))]; can(a, (2.25, 0, 6.95), 1.1, 2.4); tied.clip(a, (2.25, 0, 6.95), .114, .065, 2.4)
    with a.side(-2, Y): bucket(a, (-1.25, 0, 11.35), .15, .27, (.10, .19, .10), 'soil'); bucket(a, (-1.05, 0, 11.75), .14, .25, (.36, .06, .03))
    with a.side(2, Y): bucket(a, (.45, 0, 11.85), .15, .27, (.10, .19, .10)); bucket(a, (2.35, 0, 11.6), .16, .28, (.30, .30, .28), 'soil')

def behind(a, i):
    """Something dark behind the plates of the shaft wall, or one looks through the joints between them, and over the top, into the shaft"""
    w, z, o = OUT * TAN + .02, OUT - .05, P['door']['hw'] + .08; top = P['door']['h'] + .13
    with a.side(i, Y): [a.goods.poly([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], 'paint', (.0135, .0142, .0145), n=(0, 0, 1), axes=((1, 0, 0), (0, 1, 0)), emit=1.) for x0, x1, y0, y1 in (((-w, w, 0, H + .04),) if i else ((-w, -o, 0, H + .04), (o, w, 0, H + .04), (-o, o, top, H + .04)))]
def all_(a):
    cm.NOW[:] = [a]; greens.G, greens.cm = sys.modules[__name__], cm
    for i in range(-N, N + 1): wall(a, i); floor(a, i); ceiling(a, i); h.core(a, i, Y, H, 6); behind(a, i)
    for i in range(-N, N): rib(a, i)
    rails(a)
    window(a); duckboards(a); bulkhead(a, 1); bulkhead(a, -1); lamps(a); crops(a); lemon(a); birch(a); apple(a); things(a); greens.grow(a, sys.modules[__name__])
    with a.at((0, Y, 0)): h.door(a, deck=6); h.intercom(a)
if __name__ == '__main__':
    W = sys.argv[1]; t = time.time(); C = json.load(open(W + '/../tex/pack/cells.json')); kit.CELL.update(C); kit.CELL['dirt']['line'] = [.375, .94, .02, .02]; all_(A_); G = {g.name: g.done() for g in (A_.room, A_.goods, EARTH, A_.ink, A_.lens)}; small = {g.name: np.repeat(g.fine, np.diff(G[g.name]['tcut'])) for g in (A_.goods, EARTH)}; R = greens.clear(greens.readable(GREEN_.done())); G['leaf_garden'] = expand(R, C['leaf'], LEAF)
    for k, d in G.items():
        p, T = d['p'], d['tri']; f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); b = (f * d['n'][T].sum(1)).sum(1) < 0; T[b] = T[b][:, ::-1]; ok = np.linalg.norm(f, axis=1) > 1e-10; d['tri'] = T[ok]
        if k in small: small[k] = small[k][ok]; print(k, 'without the small things', int((small[k] != 2).sum()), 'and without those in between', int((small[k] < 1).sum()), 'moss that stays', int((small[k] == 3).sum()))
    for k, d in G.items(): print(k, len(d['p']), 'corners', len(d['tri']), 'triangles')
    print(len(R), 'leaves', len(kit.LIGHTS), 'lamps'); zones = [dict(y=(Y + .05, Y + H - .1), r=(OUT + .05, HULL + .15), a=PI * 5 / 12), dict(y=(Y, Y + 2.1), r=(3.3, 3.9), a=.2)]; grid = [dict(o=[-13.95, Y - .85, -.3], s=[.45, .5, .45], n=[63, 18, 33])]  # two steps larger than the room on every side, because the coarse grid of the ship knows nothing of it
    pickle.dump(dict(G=G, free={}, size=dict(room_garden=4096), zones=zones, grid=grid, lights=kit.LIGHTS, spots=[], own=[], leaves=R, limbs=LIMBS, grids=['garden'], files=['garden'], small=small), open(W + '/world.pkl', 'wb'), -1); print(round(time.time() - t), 's')
