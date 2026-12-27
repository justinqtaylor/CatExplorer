# The wide part of the market, south of the entrance: closed huts to walk round, a stall where cans are thrown down, a merry-go-round that has stopped for the night, a slide of ice, and what stands about behind the shops.
# near, goods, green as in stalls.py. Where everything stands is in plan.py.
import math, numpy as np
import stalls as S, extras as X, kits as K, plan as P, town as T
from geo import noise, unit
from stalls import col, mark, glow, vary, string
GOLD = (.62, .44, .14); CREAM = (.72, .66, .54); WINE = (.42, .03, .03); LEAF = (.05, .17, .09); NIGHT = (.05, .10, .24)

def shop(g, v, f, n, q):
    """A hut that is shut for tonight: boards over the counter, an iron bar with a lock, and snow on whatever sticks out"""
    x, z, a, w, d, H, rise, stain, roof, star, lamps, green = q
    with g.at((x, 0, z), a), v.at((x, 0, z), a), f.at((x, 0, z), a):
        S.HERE['stain'] = stain; S.hut(g, v, f, w, d, H, rise, closed=True, near=True, lamp=False, seed=300 + 7 * n, roofc=roof, star_=star, strings=lamps, garl=green, snow=.12 + .02 * (n % 3), bare=[.02, .08, .14][n % 3]); S.HERE['stain'] = None; front = d / 2
        g.box((0, H + .30, front + .010), (1.39, .37, .04), 'dark', vary((.16, .09, .06)), b=.008); v.cap((0, H + .49, front + .012), 1.38, .05, .04, n=(30, 4))
        v.cap((.04 * (n % 3 - 1), .964, front + .16), w - .16 - .1 * (n % 2), .30, .055 + .02 * (n % 3))  # snow on the counter that nobody has wiped tonight
        y = 1.50 + .06 * (n % 3); g.box((0, y, front + .012), (w - .5, .045, .012), 'iron', (.11, .10, .10), b=.003, gloss=.4); v.box((.12 + .1 * (n % 2), y - .065, front + .030), (.062, .072, .026), 'iron', (.30, .22, .09), b=.006, gloss=.6); v.tube([(.12 + .1 * (n % 2) + s * .020, y - .03 + .035 * c, front + .030) for s, c in ((-1, 0), (-1, .7), (-.6, 1.1), (.6, 1.1), (1, .7), (1, 0))], .0055, 6, 'iron', (.35, .34, .33), gloss=.6)
        for s in (-1, 1): g.box((s * (w / 2 - .42), (H + .9) / 2, front + .004), (.09, H - 1.12, .018), 'pine', vary(tuple(np.array(stain) * .8)), b=.004, gloss=.35)  # the battens that hold the boards together
        if n in P.WALLLAMPS:  # a lamp on a bent arm on the back wall, so that one can see where one steps
            q = (.55 if n % 2 else -.55, 0, -front - .34); g.tube([(q[0], H - .16, -front - .02), (q[0], H + .02, -front - .10), (q[0], H + .03, -front - .28), (q[0], H - .10, -front - .34)], .011, 8, 'iron', (.05, .05, .05)); g.box((q[0], H - .16, -front - .015), (.10, .14, .02), 'iron', (.05, .05, .05), b=.004); S.with_shade(v, q, H - .26, (.05, .09, .07)); v.ball((q[0], H - .30, q[2]), .030, 'paint', (1., .72, .42), 12, 8, emit=9.); glow(g, (q[0], H - .32, q[2]), .05, .62)
    S.MARK.setdefault('shops', []).append([round(float(t), 3) for t in (x, z, a, w, d, H, rise)])

def window(g, v, at, ay, w=.56, h=.46):
    """A small window with a lamp behind it, and snow on its sill"""
    with g.at(at, ay), v.at(at, ay):
        u, b = np.meshgrid(np.linspace(0, 1, 13), np.linspace(0, 1, 11)); fall = np.exp(-((u - .62) ** 2 + (b - .72) ** 2) * 5.); g.sheet(lambda p, q: ((p - .5) * w, (q - .5) * h, 0 * p + .006), 12, 10, 'paint', np.stack([.95 * (.35 + .65 * fall), .56 * (.25 + .75 * fall), .24 * (.18 + .82 * fall)], -1), emit=.55 + 1.5 * fall, gloss=.5)
        for s in (-1, 1): g.box((s * (w / 2 + .025), 0, .02), (.055, h + .10, .045), 'pine', (.30, .16, .08), b=.005); g.box((0, s * (h / 2 + .025), .02), (w + .10, .055, .045), 'pine', (.30, .16, .08), b=.005)
        g.box((0, 0, .014), (.026, h, .022), 'pine', (.30, .16, .08), b=.003); g.box((0, .06, .014), (w, .024, .022), 'pine', (.30, .16, .08), b=.003); g.box((0, -h / 2 - .062, .06), (w + .18, .03, .13), 'pine', (.32, .18, .09), b=.005); v.cap((0, -h / 2 - .047, .062), w + .16, .12, .045)
        for s in (-1, 1): v.sheet(lambda p, q: (s * (w / 2 - .19 * p * (1 - .35 * q ** 2) - .002), (q - .5) * h, .010 + .008 * np.sin(p * 19)), 14, 5, 'linen', (.62, .10, .08), both=True, emit=.10)
        glow(g, (0, .02, .16), .10, .34, (1., .62, .28)); col(g, (0, -h / 2 - .062, .06), (w + .18, .03, .13))

SPINE = np.array([(-.475, .860, .012, .012), (-.450, .855, .085, .105), (-.36, .835, .150, .172), (-.19, .795, .150, .166), (.02, .770, .148, .165), (.18, .790, .146, .182), (.31, .870, .124, .188), (.415, .990, .090, .152), (.495, 1.120, .070, .118), (.560, 1.228, .062, .098), (.640, 1.268, .060, .086), (.730, 1.218, .050, .068), (.810, 1.146, .040, .049), (.862, 1.098, .036, .039), (.886, 1.076, .012, .012)])
def body(t, a, k=1.):
    """A point on the body of a horse: t from tail to nose, a all the way round, 0 is its left side and a quarter is up"""
    from scipy.interpolate import CubicSpline
    n = len(SPINE); L = np.r_[0, np.cumsum(np.hypot(*np.diff(SPINE[:, :2], axis=0).T))]; f = CubicSpline(L / L[-1], SPINE); c, d = f(t), f(t, 1); m = np.maximum(np.hypot(d[..., 0], d[..., 1]), 1e-6); dz, dy = d[..., 0] / m, d[..., 1] / m; q = a * 2 * math.pi; r = np.maximum(c[..., 3], .004) * k * np.sin(q)
    return np.maximum(c[..., 2], .004) * k * np.cos(q), c[..., 1] + r * dz, c[..., 0] - r * dy
def horse(v, tint, saddle, trim=GOLD, up=0., mane=(.05, .035, .03)):
    """A carved horse for the merry-go-round, as if it were galloping. It hangs on its pole"""
    k = dict(gloss=.62); soft = lambda q, n=4: P.curve(np.array(q, float) + [0, up, 0], n); rad = lambda q, n=4: np.maximum(P.curve(np.array(q, float)[:, None], n)[:, 0], .004); dark = tuple(np.array(tint) * .55)
    on = lambda t, a, k_=1.: [np.asarray(q, float) for q in body(np.asarray(t, float), np.asarray(a, float), k_)]
    def skin(t0, t1, a0, a1, k_, tint_, n=(20, 34), gloss=.62): v.sheet(lambda p, q: (lambda x, y, z: (x, y + up, z))(*on(t0 + (t1 - t0) * q, a0 + (a1 - a0) * p, k_)), n[0], n[1], 'paint', tint_, both=False, flip=False, gloss=gloss)
    skin(0, 1, 0, 1, 1., tint)
    for s in (-1, 1):
        a = .05 if s > 0 else -.06  # the front legs are not together, nor are the back ones
        F = [(s * .040, .875, .235), (s * .072, .80, .27), (s * .098, .63, .385), (s * .102, .50, .505 + a), (s * .102, .375, .425 + a), (s * .102, .285, .340 + a)]; B = [(s * .035, .915, -.275), (s * .080, .845, -.30), (s * .112, .64, -.315), (s * .112, .49, -.385 - a), (s * .112, .325, -.525 - a), (s * .112, .205, -.590 - a)]
        for Q, R_ in ((F, [.030, .084, .068, .044, .032, .030]), (B, [.040, .112, .092, .054, .034, .031])):
            q = soft(Q); v.tube([tuple(e) for e in q], rad(R_), 12, 'paint', tint, **k); e = q[-1] - q[-2]; e /= np.linalg.norm(e); v.tube([tuple(q[-1] - e * .012), tuple(q[-1] + e * .012), tuple(q[-1] + e * .068)], [.033, .038, .050], 12, 'paint', (.085, .060, .040), **k)
        v.tube([(s * .034, 1.315 + up, .560), (s * .046, 1.375 + up, .572), (s * .040, 1.425 + up, .590)], [.017, .021, .003], 8, 'paint', tint, **k); v.ball((s * .053, 1.268 + up, .672), (.011, .016, .017), 'paint', (.010, .008, .008), 10, 7, gloss=.95); v.ball((s * .030, 1.108 + up, .868), (.008, .010, .010), 'paint', dark, 8, 6)
        rein = [(s * .046, 1.150 + up, .800), (s * .070, 1.135 + up, .600), (s * .105, 1.06 + up, .33), (s * .050, 1.010 + up, .115)]; v.tube([tuple(e) for e in P.curve(rein, 6)], .0062, 6, 'paint', saddle, **k)
        x, y, z = on(.44, .25 - s * .235, 1.045); v.tube([(float(x), float(y) + up, float(z)), (s * .176, .60 + up, .06)], .008, 6, 'paint', trim, **k); v.tube([(s * .176, .605 + up, .06), (s * .176 + s * .030, .560 + up, .06), (s * .176 + s * .030, .545 + up, .06), (s * .176 - s * .030, .545 + up, .06), (s * .176 - s * .030, .560 + up, .06), (s * .176, .605 + up, .06)], .007, 6, 'paint', trim, **k)
    # the cloth under the saddle, with a gilded hem, a strap over the chest, the saddle
    skin(.255, .505, -.035, .535, 1.045, saddle, (16, 10), .45); u = np.linspace(0, 1, 15); hem = lambda t, a: [tuple(float(c) for c in e) for e in np.stack([*on(t, a, 1.05)], -1) + [0, up, 0]]; [v.tube(hem(np.full(15, t), -.035 + .57 * u), .0085, 6, 'paint', trim, **k) for t in (.255, .505)]; [v.tube(hem(.255 + .25 * u, np.full(15, a)), .0085, 6, 'paint', trim, **k) for a in (-.035, .535)]
    v.tube(hem(np.full(15, .60), -.13 + .76 * u), .011, 6, 'paint', saddle, **k); [v.ball(hem(np.array([.60]), np.array([a]))[0], .017, 'paint', trim, 8, 6, **k) for a in (-.02, .10, .40, .52)]
    q = P.curve([(0, 1.02, -.185), (0, .955, -.12), (0, .945, -.03), (0, .965, .06), (0, 1.03, .10)], 4) + [0, up, 0]; w = np.interp(np.linspace(0, 1, len(q)), [0, .3, .7, 1], [.085, .095, .075, .035]); v.sheet(lambda a, b: (lambda j, f: ((a - .5) * 2 * (w[j] * (1 - f) + w[np.minimum(j + 1, len(q) - 1)] * f), (q[j, 1] * (1 - f) + q[np.minimum(j + 1, len(q) - 1), 1] * f) - .045 * (2 * a - 1) ** 2, q[j, 2] * (1 - f) + q[np.minimum(j + 1, len(q) - 1), 2] * f))(np.minimum((b * (len(q) - 1)).astype(int), len(q) - 1), b * (len(q) - 1) % 1.), 10, len(q) - 1, 'paint', tuple(np.array(saddle) * .5), both=True, gloss=.55)
    for t in np.linspace(0, 1, 13):  # the mane falls to one side in carved locks
        z, y = np.interp(t, [0, .3, .65, 1], [.285, .400, .490, .585]), np.interp(t, [0, .3, .65, 1], [1.055, 1.135, 1.245, 1.345]) + up; c = .5 + .5 * math.sin(t * 17); v.tube([(-.012, y - .01, z + .015), (.045, y + .012, z - .012), (.088 + .012 * c, y - .075, z - .022), (.098 + .014 * c, y - .150 - .02 * c, z + .004)], [.024, .029, .021, .004], 8, 'paint', mane, gloss=.45)
    v.tube([(0, 1.355 + up, .575), (.012, 1.365 + up, .625), (.010, 1.315 + up, .690), (.004, 1.255 + up, .715)], [.022, .027, .018, .004], 8, 'paint', mane, gloss=.45)
    q = P.curve([(0, .90, -.455), (0, .925, -.535), (.015, .83, -.635), (.03, .67, -.680), (.045, .50, -.645)], 4) + [0, up, 0]; [v.tube([tuple(e + [o * math.sin(i * .35), 0, abs(o) * .5]) for i, e in enumerate(q)], np.interp(np.linspace(0, 1, len(q)), [0, .25, .6, 1], [.018, .036, .040, .004]), 8, 'paint', mane, gloss=.45) for o in (-.022, .0, .022)]
    v.tube([(0, .34, 0), (0, 3.22, 0)], .021, 9, 'paint', GOLD, gloss=.85); col(v, (0, .74 + up, 0), (.32, .48, .84))

def merry(g, v, at):
    """The merry-go-round, shut for the night: two rings of horses, two sleighs, a drum with looking glasses in the middle, a striped roof with snow on it"""
    x, z = at; n = 16; pi = math.pi
    with g.at((x, 0, z)), v.at((x, 0, z)):
        g.lathe([(3.62, .0), (3.62, .27), (3.60, .30), (3.50, .335), (.60, .34)], 48, 'dark', (.32, .085, .06), hard=(1, 3), gloss=.35, snow=0.); g.lathe([(3.635, .05), (3.65, .06), (3.65, .24), (3.635, .25)], 48, 'paint', CREAM, hard=(1, 2), gloss=.6)
        for i in range(32): a = i * pi / 16; v.ball((3.655 * math.sin(a), .15, 3.655 * math.cos(a)), .034, 'paint', [WINE, GOLD][i % 2], 8, 6, gloss=.7)
        [col(g, (0, .17, 0), (6.9, .34, 3.5)) for _ in [0]]
        for k in (1, 2, 3):
            with g.at((0, 0, 0), k * pi / 4): col(g, (0, .17, 0), (6.9, .34, 3.1))
        # the drum: eight sides, each with a looking glass in a gilded frame above a painted panel
        r = .82; pts = [(r * math.sin(a), r * math.cos(a)) for a in (np.arange(8) + .5) * pi / 4]; g.prism(pts, .34, 3.30, 'paint', CREAM, gloss=.5); col(g, (0, 1.8, 0), (1.5, 2.95, 1.5)); wd = 2 * r * math.sin(pi / 8)
        for i in range(8):
            with g.at((0, 0, 0), i * pi / 4), v.at((0, 0, 0), i * pi / 4):
                e = r * math.cos(pi / 8) + .004; g.box((0, .72, e), (wd - .12, .56, .016), 'paint', [WINE, LEAF][i % 2], b=.005, gloss=.55); v.ball((0, .72, e + .012), (.12, .17, .012), 'paint', GOLD, 12, 8, gloss=.7); g.box((0, 1.78, e), (wd - .14, 1.18, .012), 'paint', (.55, .58, .62), b=.003, gloss=1.)
                for s in (-1, 1): g.box((s * (wd / 2 - .055), 1.78, e + .008), (.042, 1.26, .03), 'paint', GOLD, b=.008, gloss=.75); g.box((0, 1.78 + s * .61, e + .008), (wd - .08, .042, .03), 'paint', GOLD, b=.008, gloss=.75)
                g.box((0, 2.72, e), (wd - .10, .36, .016), 'paint', [LEAF, WINE][i % 2], b=.005, gloss=.55); v.ball((0, 2.72, e + .01), .05, 'paint', GOLD, 10, 7, gloss=.7)
        # beams and the roof, with a painted board all round its rim
        for i in range(n): a = i * 2 * pi / n; g.beam((.7 * math.sin(a), 3.27, .7 * math.cos(a)), (3.86 * math.sin(a), 3.22, 3.86 * math.cos(a)), .05, .08, 'pine', vary((.32, .17, .08)), b=.006)
        u = np.linspace(0, 1, 97); bands = np.where((np.floor(np.meshgrid(u * 32 - 1e-6, np.zeros(9))[0]) % 2)[..., None] > 0, np.array(WINE), np.array(CREAM)); g.sheet(lambda a, b: ((4.0 * (1 - b) + .10) * np.sin(a * 2 * pi), 3.30 + 1.45 * b ** 1.35, (4.0 * (1 - b) + .10) * np.cos(a * 2 * pi)), 96, 8, 'linen', bands, both=True, flip=True, snow=.16)
        g.sheet(lambda a, b: ((3.95 - 3.55 * b) * np.sin(a * 2 * pi), 3.30 + 1.45 * ((.05 + 3.55 * b) / 4.0) ** 1.35 + .10 * np.sqrt(np.clip(np.minimum(b, 1 - b) * 9, 0, 1)) * (1 + .3 * noise(np.sin(a * 2 * pi) * 3, np.cos(a * 2 * pi) * 3 + b * 4, 1.4, 5)) - .012 * (np.minimum(b, 1 - b) < .001), (3.95 - 3.55 * b) * np.cos(a * 2 * pi)), 96, 26, 'snow', (.84, .87, .92), flip=True, snow=1.)
        for i in range(n):
            a = (i + .5) * 2 * pi / n; w = 2 * 4.02 * math.sin(pi / n)
            with g.at((0, 0, 0), a), v.at((0, 0, 0), a):
                e = 4.02 * math.cos(pi / n); g.box((0, 3.24, e), (w + .01, .34, .03), 'paint', [WINE, CREAM][i % 2], b=.004, gloss=.5); [g.box((0, 3.24 + s * .165, e + .012), (w + .02, .035, .035), 'paint', GOLD, b=.008, gloss=.75) for s in (-1, 1)]; v.ball((0, 3.24, e + .016), (.20, .085, .012), 'paint', [CREAM, WINE][i % 2], 12, 8, gloss=.6)
                for j in range(4): xx = -w / 2 + (j + .5) * w / 4; t = np.linspace(0, pi, 7); g.poly([(xx - w / 8 * math.cos(s), 3.07 - .10 * math.sin(s), e + .002) for s in t], 'paint', [CREAM, WINE][(i + j) % 2], n=(0, 0, 1), axes=((1, 0, 0), (0, 1, 0)), gloss=.4); g.poly([(xx + w / 8 * math.cos(s), 3.07 - .10 * math.sin(s), e - .002) for s in t], 'paint', [CREAM, WINE][(i + j) % 2], n=(0, 0, -1), axes=((1, 0, 0), (0, 1, 0)), gloss=.4)
        string(g, v, [(4.05 * math.sin(a), 3.44, 4.05 * math.cos(a)) for a in np.linspace(0, 2 * pi, 33)], .17, size=.016, k=.8); string(g, v, [(4.03 * math.sin(a), 3.045, 4.03 * math.cos(a)) for a in np.linspace(0, 2 * pi, 33)], .24, size=.013, k=.6)
        v.lathe([(.10, 4.74), (.16, 4.80), (.05, 4.92), (.10, 5.02), (.03, 5.12), (.004, 5.42)], 14, 'paint', GOLD, gloss=.75); v.cap((0, 4.79, 0), .30, .30, .05, n=(8, 8)); [glow(g, (1.9 * math.sin(a), 3.0, 1.9 * math.cos(a)), .08, .42) or v.ball((1.9 * math.sin(a), 3.06, 1.9 * math.cos(a)), .036, 'paint', (1., .72, .42), 10, 8, emit=9.) for a in (0., pi / 2, pi, 3 * pi / 2)]
        C = [((.66, .62, .54), WINE), ((.075, .055, .05), GOLD), ((.38, .17, .07), LEAF), ((.36, .36, .38), NIGHT), ((.52, .36, .18), WINE), ((.66, .62, .54), NIGHT), ((.20, .09, .045), CREAM)]
        for i in range(8):
            a = i * pi / 4 + .1
            with g.at((2.92 * math.sin(a), 0, 2.92 * math.cos(a)), a + pi / 2), v.at((2.92 * math.sin(a), 0, 2.92 * math.cos(a)), a + pi / 2):
                if i in (2, 6): sleigh(g, v, [WINE, LEAF][i // 4])
                else: t, s = C[i % 7]; horse(v, t, s, up=[.05, -.10, 0, .14, -.04, .10, 0, -.08][i], mane=(.05, .035, .03) if i % 3 else (.62, .56, .46))
        for i in range(5):
            a = i * 2 * pi / 5 + .55
            with v.at((1.75 * math.sin(a), 0, 1.75 * math.cos(a)), a + pi / 2): t, s = C[(i * 2 + 1) % 7]; horse(v, t, s, up=[-.06, .10, .0, -.10, .08][i], mane=(.05, .035, .03) if i % 2 else (.40, .30, .20))
    S.MARK['merry'] = dict(x=x, y=.34, z=z, yaw=0.)

def sleigh(g, v, tint):
    """A bench with curled sides, for those who do not want a horse"""
    for s in (-1, 1):

        lo = [(zz, .38) for zz in np.linspace(-.52, .62, 13)]; top = np.interp([q[0] for q in lo], [-.52, -.36, -.12, .30, .50, .62], [1.08, .90, .62, .55, .74, .60])
        for i in range(12): (a, y0), (b, _) = lo[i], lo[i + 1]; Q = [(s * .40, y0, a), (s * .40, y0, b), (s * .40, top[i + 1], b), (s * .40, top[i], a)]; g.poly(Q, 'paint', tint, n=(s, 0, 0), axes=((0, 0, 1), (0, 1, 0)), gloss=.55); g.poly([(s * .37, p[1], p[2]) for p in Q], 'paint', tint, n=(-s, 0, 0), axes=((0, 0, 1), (0, 1, 0)), gloss=.55)
        v.tube([(s * .385, t, q[0]) for q, t in zip(lo, top)], .020, 8, 'paint', GOLD, gloss=.75); v.tube([(s * .385, .60 + .13 * math.sin(t) * (1 - t / 8), .60 + .13 * math.cos(t) * (1 - t / 8)) for t in np.linspace(-1.2, 5.2, 16)], .018, 7, 'paint', GOLD, gloss=.75)
    g.box((0, .56, -.12), (.76, .05, .40), 'pine', (.34, .18, .09), b=.01, gloss=.45); g.box((0, .84, -.40), (.76, .50, .045), 'pine', (.34, .18, .09), b=.01, gloss=.45); g.box((0, .37, .05), (.78, .05, 1.10), 'pine', (.30, .15, .08), b=.01); col(g, (0, .47, -.12), (.80, .27, .44)); col(g, (0, .72, -.42), (.80, .76, .10))

def cans(g, v, f, at, ay, w=3.4, d=2.4):
    """The stall where empty cans are thrown down with balls of rags: a deep shelf at the back, a striped cloth behind it, and small prizes on the walls"""
    x, z = at; H = 2.24
    with g.at((x, 0, z), ay), v.at((x, 0, z), ay), f.at((x, 0, z), ay):
        S.HERE['stain'] = P.NUT; S.hut(g, v, f, w, d, H, .96, seed=371, roofc=(.05, .10, .19), lamp=1.15); S.HERE['stain'] = None; b = -d / 2; g.box((0, H + .30, d / 2 + .010), (1.39, .37, .04), 'dark', (.16, .09, .06), b=.008); v.cap((0, H + .49, d / 2 + .012), 1.38, .05, .04, n=(30, 4))
        u = np.meshgrid(np.linspace(0, 1, 57) * 14 - 1e-6, np.zeros(4))[0]; g.sheet(lambda p, q: ((p - .5) * (w - .22), .98 + 1.10 * q, b + .075 + .012 * np.sin(p * 88)), 56, 3, 'linen', np.where((np.floor(u) % 2)[..., None] > 0, np.array([.30, .025, .025]), np.array([.62, .56, .46])), both=True)
        g.box((0, 1.065, b + .31), (2.36, .04, .40), 'pine', vary((.34, .19, .09)), b=.006, gloss=.4); [g.box((s * 1.06, .55, b + .31), (.06, 1.02, .34), 'pine', vary((.30, .165, .08)), b=.006) for s in (-1, 1)]; g.box((0, .52, b + .31), (2.10, .03, .36), 'pine', vary((.30, .165, .08)), b=.005)
        g.box((0, 1.10, b + .50), (2.36, .075, .022), 'paint', (.40, .03, .03), b=.004, gloss=.5); glow(g, (0, H - .16, b + .82), .07, .9); v.ball((0, H - .16, b + .82), .034, 'paint', (1., .72, .42), 12, 8, emit=11.); S.with_shade(v, (0, 0, b + .82), H - .11, (.05, .09, .07))
        for s in (-1, 1):  # what one can win hangs and stands along the sides
            xx = s * (w / 2 - .16); g.box((xx, 1.42, -.10), (.20, .022, 1.25), 'pine', vary((.34, .19, .09)), b=.004)
            [K.beast(v, (xx, 1.431, -.60 + i * .235), 1.15, [(.46, .30, .15), (.30, .17, .08), (.58, .42, .24)][i % 3], -s * 1.4, 'horse' if (i + (s > 0)) % 2 else 'sheep') for i in range(5)]
            [S.star(v, (xx, 1.86, -.55 + i * .42), .068, emit=.9) for i in range(3)]; [v.tube([(xx, 1.92, -.55 + i * .42), (xx, H - .02, -.55 + i * .42)], .0022, 4, 'paint', (.4, .3, .2)) for i in range(3)]
        [K.bird(v, (-.95 + .38 * i, H - .30 - .05 * (i % 2), .52), [(.42, .03, .03), (.62, .56, .46), (.08, .20, .36)][i % 3], i * 1.3, 1.5) for i in range(6)]; [v.tube([(-.95 + .38 * i, H - .26 - .05 * (i % 2), .52), (-.95 + .38 * i, H - .02, .52)], .0018, 4, 'paint', (.4, .3, .2)) for i in range(6)]
        col(g, (0, .045, 0), (w, .09, d)); col(g, (0, 1.065, b + .31), (2.36, .05, .40)); mark(g, 'cans', (-1.02, .09, -.02)); mark(g, 'shelf', (0, 1.086, b + .33)); S.MARK['stand'] = [round(float(t), 3) for t in (x, z, ay, w, d, H, .96)]

def rampart(g, at, ay, L=1.7, h=.58):
    """A wall that children have rolled together out of snow, to duck behind"""
    with g.at((at[0], 0, at[1]), ay):
        def f(a, b): t = b * math.pi; e = np.clip(np.minimum(a, 1 - a) * 5.5, 0, 1) ** .55; x = (a - .5) * L; m = .5 + .5 * np.cos(x / L * 8 * math.pi); return x, np.maximum(0, np.sin(t)) ** .62 * h * e * (.86 + .10 * m + .16 * noise(x * 3 + at[0], t * .8, .5, 31)) - .01, -np.cos(t) * (.27 - .09 * np.sin(t)) * (.55 + .45 * e) * (.90 + .13 * m)
        g.sheet(f, 44, 18, 'snow', (.84, .87, .92), snow=1.); col(g, (0, h * .42, 0), (L - .16, h * .84, .34))

def yard(g, v, f):
    for i, q in enumerate(P.SHOPS): shop(g, v, f, i, q)
    x, z, a, w, d, *_ = P.SHOPS[P.WINDOW]; window(g, v, (x + .35 * math.cos(a) - (d / 2 + .02) * math.sin(a), 1.36, z - .35 * math.sin(a) - (d / 2 + .02) * math.cos(a)), a + math.pi); cans(g, v, f, *P.CANS); merry(g, v, P.MERRY); S.MARK['ice'] = [round(float(q), 3) for q in P.ICE]; [rampart(g, (x, z), t) for x, z, t in P.RAMPARTS]; S.MARK['walls'] = [[x, z] for x, z, _ in P.RAMPARTS]; [S.post(g, v, (x, 0, z), a) for x, z, a in (P.POSTS[i] for i in P.YARDPOSTS)]
    for i, (n, x, z, t, *r) in enumerate(P.YARD):
        at = (x, 0, z)
        if n == 'crates': X.crates(v, at, t, *r)
        elif n == 'boxes': X.boxes(v, at, t, *r, seed=90 + i)
        elif n == 'bin': X.bin_(v, at, t)
        elif n == 'truck': X.truck(v, at, t)
        elif n == 'tables': X.tables(g, v, at, t, *r)
        elif n == 'bale': X.bale(v, at, t, seed=90 + i)
        elif n == 'firewood': X.firewood(v, at, t, *r)
        elif n == 'barrel': X.barrel(v, at, t, .92, snow=.8); S.COL.append(dict(x=x, z=z, hx=.31, hz=.31, bottom=0, top=.80, yaw=t))
        elif n == 'bench': X.bench(g, v, (x, z), t, *r)
        elif n == 'sled': X.sled(g, v, (x, z), t)
        elif n == 'spade': S.prop(v, 'rusted_spade_01', at, t, 1.15, ax=-.16)
        elif n == 'ladder': S.prop(v, 'wooden_ladder', at, t, 1.25); S.COL.append(dict(x=x, z=z, hx=.45, hz=.25, bottom=0, top=1.5, yaw=t))
        elif n == 'table': X.bartable(g, v, f, (x, z), t, *r, lamp=True)
        elif n == 'tub': X.tub(v, f, (x, z), t, 80 + i)
        elif n == 'fir': S.firtree(f, v, (x, .02, z), t, t * .33, seed=200 + i, lamps=r[0] if r else 0); S.COL.append(dict(x=x, z=z, hx=.16, hz=.16, bottom=0, top=t * .8, yaw=0, tag='trunk'))
        elif n == 'cart': X.cart(g, v, f, (x, z), t)
    for a, b in P.YARDSWAGS: a, b = (a[0], a[2] if len(a) > 2 else 2.62, a[1]), (b[0], b[2] if len(b) > 2 else 2.62, b[1]); S.garland(f, v, [a, b], .070, 70, .34, 5, snow=.35); string(g, v, [(a[0], a[1] + .08, a[2]), (b[0], b[1] + .08, b[2])], .13, sag=.40, size=.013)
