# What stands about between the stalls: tables with mugs, benches, a sled, a hand cart, wreaths, trees that wait for a buyer
import math, numpy as np
from geo import R, noise, unit
from stalls import HONEY, RED, STRING, COL, W, col, mark, glow, vary, string, prop, twig, garland, bauble, star, sack, lantern, firtree, goods, chestnut
WOOD = (.24, .165, .105); GREY = (.20, .165, .13)
def mug(v, at, ay=None, full=True, tint=(.27, .017, .016), seg=20):
    """A red mug for hot wine, as every market hands them out"""
    with v.at(at, R.random() * 6.3 if ay is None else ay):
        v.lathe([(.030, 0), (.034, .003), (.0365, .020), (.0375, .088), (.0365, .090), (.0345, .088), (.033, .012), (.001, .010)], seg, 'paint', vary(tint, .1), hard=(), gloss=.86); full and v.lathe([(.0340, .070), (.0005, .0705)], seg // 2 + 3, 'paint', (.060, .004, .008), gloss=.92)
        v.tube([(.034 + .029 * math.sin(math.pi * i / n) ** .62, .047 + .027 * math.cos(math.pi * i / n), 0) for n in (seg // 2,) for i in range(n + 1)], .0050, seg // 4 + 2, 'paint', tint, gloss=.86)
def barrel(v, at, ay=0, k=1., snow=.3, lid=True):
    """An old wine barrel: staves with a groove between them, six iron hoops, the head set in a little"""
    H, n = .872, 22; q = np.random.default_rng(int(abs(at[0] * 97 + at[2] * 31)) + 5); r = lambda y: .305 + .072 * math.sin(math.pi * y / H) ** .85; Y = [0, .035, .11, .20, .32, .436, .55, .67, .76, .835, H]; a = math.pi / n; oak = (.215, .118, .058)
    with v.at(at, ay, 0, 0, k):
        P, N, U = [], [], []
        for y in Y:
            s = (r(min(H, y + .01)) - r(max(0, y - .01))) / .02 if .01 < y < H - .01 else 0
            for t, dr, tilt in ((-1, -.0045, -.75), (-.86, 0, -.18), (.86, 0, .18), (1, -.0045, .75)): b = a * t; R_ = r(y) + dr; P.append((R_ * math.sin(b), y, R_ * math.cos(b))); N.append(unit(np.array([math.sin(b + tilt), -s, math.cos(b + tilt)]))); U.append((R_ * b / 1.8, y / 1.8))
        T = [t for i in range(len(Y) - 1) for j in range(3) for o in [i * 4 + j] for t in ([o, o + 1, o + 5], [o, o + 5, o + 4])]
        T0 = [(o * math.sin(a * t), H - d, o * math.cos(a * t)) for o, d in ((r(H), 0), (r(H) - .026, 0), (r(H) - .030, .045)) for t in (-1, 1)]; Tu = [(p_[0] / 1.8, p_[2] / 1.8) for p_ in T0]
        for i in range(n):
            tint = tuple(np.array(oak) * (.72 + .56 * q.random()) * [1, 1 + .06 * q.normal(), 1 + .08 * q.normal()]); o = q.random(2)
            with v.at((0, 0, 0), i * 2 * a): v.put(P, N, np.array(U) + o, T, 'dark', tint, gloss=.30); lid and v.put(T0, [(0, 1, 0)] * 2 + [(0, .8, -.6)] * 2 + [(0, .1, -1)] * 2, np.array(Tu) + o, [[0, 1, 3], [0, 3, 2], [2, 3, 5], [2, 5, 4]], 'dark', tint, gloss=.2, snow=snow)
        for y0, w in ((.012, .036), (.105, .034), (.235, .032), (H - .235, .032), (H - .105, .034), (H - .012, .036)):
            lo, hi = (y0, y0 + w) if y0 < H / 2 else (y0 - w, y0); rust = .85 + .3 * q.random()
            v.lathe([(r(lo) - .002, lo), (r(lo) + .0035, lo + .001), (r(hi) + .0035, hi - .001), (r(hi) - .002, hi)], 32, 'iron', (.125 * rust, .108 * rust, .098), hard=(1, 2), gloss=.42)
            for e in (-.017, .017): b = 1.1 + y0 * 3 + e / .33; m = (lo + hi) / 2; v.ball(((r(m) + .0035) * math.sin(b), m, (r(m) + .0035) * math.cos(b)), (.0045, .0045, .0035), 'iron', (.14, .12, .105), 6, 4, gloss=.4)
        if lid: v.poly([((r(H) - .027) * math.sin(t), H - .045, (r(H) - .027) * math.cos(t)) for t in np.arange(24) * 2 * math.pi / 24], 'dark', tuple(np.array(oak) * .8), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.2, snow=snow)
def bartable(g, v, f, at, ay=0, n=3, lamp=True):
    """A barrel with a round board on it, to stand round with something hot"""
    x, z = at
    with g.at((x, 0, z), ay), v.at((x, 0, z), ay), f.at((x, 0, z), ay):
        barrel(v, (0, 0, 0), .3 + x, 1.08, lid=False); g.lathe([(.001, .945), (.455, .945), (.465, .953), (.465, .975), (.455, .985), (.001, .985)], 36, 'dark', vary((.30, .20, .13)), hard=(1, 2, 3, 4), gloss=.40, cell=(0, 0, .8, .8)) if False else g.lathe([(.44, .945), (.465, .950), (.465, .980), (.455, .988)], 36, 'dark', vary((.26, .175, .115)), gloss=.4)
        g.poly([(.457 * math.sin(a), .988, .457 * math.cos(a)) for a in np.arange(48) * 2 * math.pi / 48], 'dark', vary((.30, .20, .13)), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.42); q = R.random() * 6
        for i in range(n): a = q + i * 2.1 + .5 * R.random(); r = .20 + .16 * R.random(); mug(v, (r * math.sin(a), .989, r * math.cos(a)), full=i % 3 != 2, seg=28)
        if lamp: lantern(v, (.02, .989, -.02), .4 + q, .50)
        [twig(f, (.10 * math.sin(b), .995, .10 * math.cos(b)), (math.sin(b), .12, math.cos(b)), (0, 1, 0), .17, snow=.1) for b in (q, q + 1.4, q + 3.4, q + 4.6)]; col(g, (0, .49, 0), (.72, .99, .72))
def bench(g, v, at, ay=0, L=1.7, snow=True):
    x, z = at
    with g.at((x, 0, z), ay), v.at((x, 0, z), ay):
        for s in (-1, 0, 1): g.box((0, .44, s * .125), (L, .042, .115), 'dark', vary(GREY), b=.008, snow=.0)
        for s in (-1, 1): g.box((s * (L / 2 - .24), .21, 0), (.07, .42, .34), 'dark', vary(GREY), b=.008); g.box((s * (L / 2 - .24), .40, 0), (.09, .05, .38), 'dark', vary(GREY), b=.006)
        g.box((0, .20, 0), (L - .5, .06, .05), 'dark', vary(GREY), b=.006)
        if snow: v.cap((L * .24, .462, 0), L * .46, .36, .085)
        col(g, (0, .235, 0), (L, .47, .38))
def sled(g, v, at, ay=0, k=1.):
    """A wooden sled with curled horns"""
    x, z = at
    with g.at((x, .02, z), ay), v.at((x, .02, z), ay):
        t = (.44, .27, .12)
        for s in (-1, 1):
            v.tube([(s * .19, .012, -.48), (s * .19, .010, .10), (s * .19, .022, .38), (s * .19, .09, .54), (s * .185, .20, .63), (s * .18, .30, .60), (s * .18, .335, .53)], [.013, .013, .013, .013, .013, .012, .009], 7, 'paint', t, gloss=.6)
            for zz in (-.36, .0, .32): v.tube([(s * .19, .02, zz), (s * .155, .20, zz)], .011, 6, 'paint', t, gloss=.6)
            g.box((s * .15, .215, 0), (.028, .024, .98), 'pine', vary(t), b=.005, gloss=.6)
        for zz in (-.36, .0, .32): g.box((0, .20, zz), (.36, .022, .028), 'pine', vary(t), b=.004, gloss=.6)
        for i in range(5): g.box((-.10 + i * .05, .234, -.02), (.034, .013, .94), 'pine', vary(t), b=.004, gloss=.6)
        v.tube([(-.18, .30, .60), (-.10, .18, .74), (.02, .05, .92), (.10, .02, 1.05), (.02, .015, 1.16), (-.10, .015, 1.10)], .006, 6, 'sack', (.42, .33, .22)); col(g, (0, .12, 0), (.42, .25, 1.))
def cart(g, v, f, at, ay=0):
    """A hand cart with fir branches and a sack"""
    x, z = at
    with g.at((x, 0, z), ay), v.at((x, 0, z), ay), f.at((x, 0, z), ay):
        t = (.22, .15, .10)
        for s in (-1, 1):
            with v.at((s * .52, .36, 0), 0, 0, math.pi / 2):
                v.lathe([(.36, -.022), (.365, .0), (.36, .022), (.315, .020), (.310, .0), (.315, -.020), (.36, -.022)], 40, 'dark', t, gloss=.25); v.lathe([(.363, -.024), (.369, -.024), (.369, .024), (.363, .024)], 40, 'iron', (.09, .08, .075), hard=(1, 2), gloss=.5); v.lathe([(.001, -.07), (.045, -.07), (.055, 0), (.045, .07), (.001, .07)], 14, 'dark', t, hard=(1, 3))
                [v.tube([(.05 * math.cos(a), 0, .05 * math.sin(a)), (.318 * math.cos(a), 0, .318 * math.sin(a))], [.017, .013], 7, 'dark', vary(t)) for a in np.arange(10) * math.pi / 5]
        g.beam((-.55, .36, 0), (.55, .36, 0), .045, .045, 'dark', t); 
        for i in range(6): g.box((-.36 + i * .144, .50, -.05), (.138, .028, 1.25), 'dark', vary(GREY), b=.004)
        for s in (-1, 1): g.beam((s * .40, .455, -.70), (s * .38, .47, 1.28), .05, .06, 'dark', vary(t), b=.008); [g.box((s * .45, .60 + j * .13, -.05), (.024, .115, 1.25), 'dark', vary(GREY), b=.004) for j in range(2)]; [g.box((s * .47, .58, zz), (.03, .34, .05), 'dark', vary(t), b=.004) for zz in (-.6, .5)]; g.box((s * .33, .22, .52), (.045, .46, .045), 'dark', t, b=.005)
        [g.box((0, .60 + j * .13, -.67), (.90, .115, .024), 'dark', vary(GREY), b=.004) for j in range(2)]; g.box((0, .47, 1.22), (.80, .04, .04), 'dark', t, b=.008)
        for i in range(34): a = R.normal() * .5; twig(f, (-.30 + .60 * R.random(), .60 + .22 * R.random(), -.50 + .7 * R.random()), (math.sin(a) * .5, .18 + .25 * R.random(), 1), (0, 1, 0), .55 + .3 * R.random(), snow=.5 * R.random())
        sack(v, (.02, .515, -.44), .17, .34); col(g, (0, .40, -.02), (1.06, .80, 1.35))
def wreath(f, v, at, r=.20, ay=0):
    with f.at(at, ay), v.at(at, ay):
        for i in range(46): a = i / 46 * 6.2832 * 2; d = (math.cos(a), math.sin(a) * -1, .25 * R.normal() * .6); twig(f, (r * math.sin(a) * (1 + .1 * R.normal()), r * math.cos(a) * (1 + .1 * R.normal()), .02 + .02 * R.random()), unit(np.array(d) + np.array([math.sin(a), math.cos(a), .3]) * .45 * R.normal()), (0, 0, 1), .15, snow=.05)
        [v.ball((r * math.sin(a), r * math.cos(a), .055), .013, 'paint', (.45, .015, .015), 8, 6, gloss=.85) for a in np.arange(9) * .698 + .2]
        for s in (-1, 1): v.sheet(lambda a, b: (s * (.012 + .085 * a), -r + (.035 * np.sin(a * math.pi) + .012) * (2 * b - 1) + .01, .075 + .022 * np.sin(a * math.pi) * (1 - .3 * b)), 8, 3, 'linen', (.42, .012, .014), both=True); v.sheet(lambda a, b: (s * (.008 + .05 * a) + (b - .5) * .032, -r - .19 * a, .068 + .010 * np.sin(a * 5)), 8, 2, 'linen', (.42, .012, .014), both=True)
        v.ball((0, -r + .01, .085), .018, 'linen', (.42, .012, .014), 8, 6)
def slats(v, at, w=.6, h=.24, d=.38, ay=0, tint=(.46, .33, .20), snow=0.):
    """An open crate of thin slats, as fruit comes in"""
    with v.at(at, ay):
        for sx in (-1, 1):
            for sz in (-1, 1): v.box((sx * (w / 2 - .016), h / 2, sz * (d / 2 - .016)), (.028, h, .028), 'hinoki', vary(tint, .2), b=.002)
        n = max(2, round(h / .095)); [v.box((0, (i + .5) * h / n, s * (d / 2)), (w, h / n * .80, .009), 'hinoki', vary(tint, .25), b=.002) for i in range(n) for s in (-1, 1)]; [v.box((s * (w / 2), (i + .5) * h / n, 0), (.009, h / n * .80, d), 'hinoki', vary(tint, .25), b=.002) for i in range(n) for s in (-1, 1)]; [v.box((0, .012, -d / 2 + (i + .5) * d / 4), (w, .009, d / 4 * .86), 'hinoki', vary(tint, .25), b=.002) for i in range(4)]
        if snow: v.sheet(lambda a, b: ((a - .5) * (w - .03), h * .45 + snow * np.sin(math.pi * np.clip(a, .02, .98)) ** .4 * np.sin(math.pi * np.clip(b, .02, .98)) ** .4 * (1 + .2 * np.sin(a * 9)), (b - .5) * (d - .03)), 8, 6, 'snow', (.84, .87, .92), snow=1.)
def apples(v, at, ay=0, n=40):
    with v.at(at, ay): slats(v, (0, 0, 0), .62, .19, .38); [prop(v, 'food_apple_01', (-.25 + .076 * (i % 8), .115 + .035 * R.random() + (.03 if 8 <= i < 32 else 0), -.135 + .070 * (i // 8)), R.random() * 6, 1.05, ax=R.random() * .8) for i in range(n)]
# ---- what stands in the gaps between the huts, where the people of the market put whatever they need
def firewood(v, at, ay=0, L=1.4, h=.9, dp=.32, snow=True):
    """Split logs between two posts, snow on top"""
    q = R; r0 = .055
    with v.at(at, ay):
        [v.box((s * (L / 2 + .04), h * .54, 0), (.06, h * 1.12, .07), 'dark', vary(WOOD), b=.006) for s in (-1, 1)]; [v.box((0, .035, s * .11), (L + .1, .05, .06), 'dark', vary(WOOD), b=.006) for s in (-1, 1)]; y = .06 + r0; row = 0
        while y < h:
            n = int(L / (r0 * 2)); off = r0 if row % 2 else 0
            for i in range(n - row % 2):
                r = r0 * (.82 + .30 * q.random()); x = -L / 2 + r0 + off + i * 2 * r0; zz = .03 * q.normal() * .4; k = 3 + int(q.integers(3)); a0 = q.random() * 6; t = vary((.17, .125, .09), .3); an = np.sort(a0 + np.arange(k + 3) * 6.283 / (k + 3)); P = [(x + r * math.cos(a), y + r * math.sin(a)) for a in an]; m = len(P)
                for s in (-1, 1): v.put([(x, y, zz + s * dp / 2)] + [(a, b, zz + s * dp / 2) for a, b in P], [(0, 0, s)] * (m + 1), [(.5, .5)] + [(.5 + .4 * math.cos(a), .5 + .4 * math.sin(a)) for a in an], [[0, 1 + j, 1 + (j + 1) % m][::s] for j in range(m)], 'hinoki', vary((.50, .35, .21), .3), gloss=.05)
                for j in range(m): (xa, ya), (xb, yb) = P[j], P[(j + 1) % m]; nn = unit(np.array([(xa + xb) / 2 - x, (ya + yb) / 2 - y, 0])); v.put([(xa, ya, zz - dp / 2), (xb, yb, zz - dp / 2), (xb, yb, zz + dp / 2), (xa, ya, zz + dp / 2)], [nn] * 4, [(0, j * .1), (0, j * .1 + .06), (.25, j * .1 + .06), (.25, j * .1)], [[0, 1, 2], [0, 2, 3]], 'dark' if j % 3 else 'hinoki', t if j % 3 else vary((.42, .29, .17), .2))
            y += r0 * 1.74; row += 1
        snow and v.cap((0, y - r0 * .7, 0), L * .98, dp * .95, .10); col(v, (0, h / 2, 0), (L + .14, h + .05, dp))
def boxes(v, at, ay=0, n=3, seed=0):
    """Cardboard, damp at the bottom, a little crooked"""
    q = np.random.default_rng(seed); P = [(0, 0, 0, 0, .96), (.50, 0, .04, .2, .82), (.05, .455, .02, -.25, .80), (.52, .385, .06, .5, .62)][:n]
    with v.at(at, ay): [prop(v, 'cardboard_box_01', (x, y, z), a + .08 * q.normal(), k, vary((1., .95, .9), .15), snow=.55) for x, y, z, a, k in P]; col(v, (.24 if n > 1 else 0, .23, .02), (.98 if n > 1 else .48, .46, .5)); n > 2 and col(v, (.05, .62, .02), (.40, .40, .40))
def crates(v, at, ay=0, n=3, snow=.05):
    with v.at(at, ay): [slats(v, (.02 * R.normal(), i * .245, .02 * R.normal()), .62, .24, .40, .06 * R.normal(), snow=snow if i == n - 1 else 0) for i in range(n)]; col(v, (0, n * .1225, 0), (.64, n * .245, .42))
def bin_(v, at, ay=0): prop(v, 'metal_trash_can', at, ay, 1., snow=.8); x, y, z = at; col(v, (x, y + .36, z), (.50, .72, .50))
def tables(g, v, at, ay=0, n=3):
    """Folded tables that lean against a wall"""
    with g.at(at, ay), v.at(at, ay):
        for i in range(n): a = .16 + .025 * i; z = .10 * i; t = vary([(.40, .29, .19), (.30, .21, .14), (.42, .40, .37)][i % 3]); _lean(g, (0, 0, z), 1.55 - .15 * i, .72, .032, a, t); [v.tube([(s * (.62 - .07 * i), .06, .14 + z), (s * (.62 - .07 * i), .62, .055 + z)], .013, 6, 'iron', (.10, .10, .10)) for s in (-1, 1)]
        col(g, (0, .36, .12), (1.6, .74, .20 + .1 * n))
def _lean(g, at, w, h, t, a, tint):
    with g.at(at, 0, -a): g.box((0, h / 2, .10), (w, h, t), 'dark', tint, b=.005, grain=0); [g.box((0, y, .125), (w * .96, .05, .02), 'dark', vary(tint), b=.003) for y in (.10, h - .10)]
def bale(v, at, ay=0, k=1., seed=0):
    """A bale of straw with two strings round it, and loose straw below"""
    q = np.random.default_rng(seed + 5); w, h, d = .86 * k, .36 * k, .44 * k
    with v.at(at, ay):
        def f(a, b): t = a * 6.2832; e = lambda c: np.sign(c) * np.abs(c) ** .32; n1 = 1 + .035 * np.sin(t * 9 + b * 23) + .03 * np.sin(b * 41 + t * 4); return (b - .5) * w, h / 2 + h / 2 * e(np.sin(t)) * n1, d / 2 * e(np.cos(t)) * n1
        fold = lambda t: .505 + .490 * np.abs((t + 1) % 2 - 1)  # the picture, to and fro, inside its cell
        v.sheet(f, 28, 12, 'atlasB', (.92, .92, .92), uv=lambda a, b: (fold(b * 1.7 + .43 + seed * .31 + .45 * np.cos(a * 6.2832 + .9)), fold(a * 4 + .8 * b + seed * .37)), flip=True)  # askew, so that nobody sees the mirror
        def end(s):
            def g(a, r): _, y, z = f(a, np.full_like(a, .5 + s / 2)); return s * (w / 2 + .016 * (1 - r) * (1 + np.sin(a * 31) * .4)), h / 2 + (y - h / 2) * r, z * r
            v.sheet(g, 28, 3, 'atlasB', (.80, .80, .80), uv=lambda a, r: (.75 + .24 * np.cos(a * 6.2832) * r, .75 + .20 * np.sin(a * 6.2832) * r), both=True)
        end(-1); end(1); [v.tube([(x, h / 2 + h * .52 * np.sign(math.sin(t)) * abs(math.sin(t)) ** .3, d * .52 * np.sign(math.cos(t)) * abs(math.cos(t)) ** .3) for t in np.linspace(0, 6.283, 21)], .0035, 4, 'paint', (.30, .05, .04), caps=False) for x in (-.2 * k, .2 * k)]
        for _ in range(170):  # single straws that stick out
            t = q.random() * 6.283; x = (q.random() - .5) * w; p = np.array([x, h / 2 + h * .525 * np.sign(math.sin(t)) * abs(math.sin(t)) ** .32, d * .525 * np.sign(math.cos(t)) * abs(math.cos(t)) ** .32]); e = unit(q.normal(size=3) + np.array([0, math.sin(t), math.cos(t)]) * .8) * (.04 + .07 * q.random()); s_ = unit(np.cross(e, [.3, .8, .4])) * .0022; v.put([p - s_, p + s_, p + e], [unit(np.array([0, math.sin(t), math.cos(t)]))] * 3, [(0, 0)] * 3, [[0, 1, 2]], 'paint', vary((.60, .44, .20), .25))
        col(v, (0, h / 2, 0), (w, h, d))
def straw(v, at, rx, rz, n=500, ay=0, seed=0, y=.004):
    """Straw strewn on the ground"""
    q = np.random.default_rng(seed + 9); r = np.sqrt(q.random(n)); a = q.random(n) * 6.283; x, z = r * np.cos(a) * rx, r * np.sin(a) * rz; th = q.random(n) * 6.283; L = .05 + .10 * q.random(n); yy = y + .022 * q.random(n) * (1 - r * .7); P, N, T, C = [], [], [], []
    for i in range(n): d = np.array([math.cos(th[i]), .10 * q.normal(), math.sin(th[i])]) * L[i]; s = np.array([-math.sin(th[i]), 0, math.cos(th[i])]) * .0024; p = np.array([x[i], yy[i] + .010, z[i]]); k = len(P); P += [p - d / 2 - s, p - d / 2 + s, p + d / 2 + s, p + d / 2 - s]; N += [(0, 1, 0)] * 4; T += [[k, k + 1, k + 2], [k, k + 2, k + 3]]; C += [vary((.58, .43, .20), .3)] * 4
    with v.at(at, ay): v.put(P, N, np.zeros((len(P), 2)), T, 'paint', np.array(C))
def cables(v, pts, n=2, mat=None):
    """Power for the lamps lies on the stones, and under a rubber mat where people walk"""
    P = np.array(pts, float); q = R
    for j in range(n): o = (j - (n - 1) / 2) * .035; L = np.concatenate([a * (1 - t) + b * t for a, b in zip(P, P[1:]) for t in [np.linspace(0, 1, max(3, int(math.dist(a, b) / .22)), endpoint=False)[:, None]]]); w = np.cumsum(q.normal(size=len(L))) * .006; w -= np.linspace(w[0], w[-1], len(w)); v.tube([(x + o + w[i], .013 + .002 * j, z + o * .7 + w[i] * .8) for i, (x, z) in enumerate(L)], .0085, 6, 'iron', [(.03, .03, .032), (.30, .10, .02)][j % 2], caps=False, gloss=.35)
    if mat: a, b = np.array(mat[0]), np.array(mat[1]); _mat(v, (a + b) / 2, math.atan2(*(b - a)), math.dist(a, b))
def _mat(v, m, ay, L):
    with v.at((m[0], .0, m[1]), ay): v.sheet(lambda a, b: ((a - .5) * .30, .004 + .026 * np.exp(-(((a - .5) / .22) ** 2)), (b - .5) * L), 12, 8, 'leather', (.055, .055, .058), flip=False, gloss=.35); [v.box((s * i * .04, .006 + .026 * math.exp(-((i * .04 / .30 / .22) ** 2)), 0), (.009, .005, L), 'iron', (.05, .05, .052), b=.001) for i in range(4) for s in (-1, 1)]
def truck(v, at, ay=0): prop(v, 'hand_truck', at, ay, 1.); col(v, (at[0], .5, at[2]), (.5, 1., .4))
def tub(v, f, at, h=1.5, seed=0, lamps=64):
    """A young tree in half a barrel"""
    x, z = at
    with v.at((x, .0, z)): v.lathe([(.22, 0), (.26, .16), (.275, .36), (.25, .362), (.245, .29), (.001, .30)], 24, 'dark', (.20, .135, .09), hard=(2, 3, 4)); [v.lathe([(r0, y), (r0 + .004, y + .002), (r0 + .006, y + .036), (r0 + .002, y + .038)], 24, 'iron', (.08, .075, .07), hard=(1, 2), gloss=.45) for r0, y in ((.232, .05), (.270, .27))]; v.cap((0, .315, 0), .46, .46, .05)
    firtree(f, v, (x, .28, z), h, h * .345, seed=seed, balls=12, lamps=lamps); near_col(x, z)
def favortree(g, v, f, at):
    """The tree of the market. Its lamps are put on by the game, when the last ball hangs"""
    x, z = at
    with g.at((x, 0, z), .5): [g.box((sx * .42, .22, sz * .42), (.08, .46, .08), 'dark', (.24, .17, .11), b=.006) for sx in (-1, 1) for sz in (-1, 1)]; [g.box((0, .06 + i * .115, sg * .42), (.82, .105, .022), 'dark', (.27 - .02 * i, .19, .125), b=.004) for i in range(4) for sg in (-1, 1)]; [g.box((sg * .42, .06 + i * .115, 0), (.022, .105, .82), 'dark', (.25, .18 - .01 * i, .12), b=.004) for i in range(4) for sg in (-1, 1)]; g.box((0, .39, 0), (.80, .02, .80), 'dark', (.10, .07, .05)); mark(g, 'tree', (0, 0, 0))
    v.cap((x, .402, z), .72, .72, .07); firtree(f, v, (x, .39, z), 3.6, 1.16, seed=77, balls=44, lamps=420, snow=.38, group=2); COL.append(dict(x=x, z=z, hx=.46, hz=.46, bottom=0, top=.45, yaw=.5)); COL.append(dict(x=x, z=z, hx=.14, hz=.14, bottom=0, top=3.6, yaw=0, tag='trunk'))
def near_col(x, z, top=1.6):
    COL.append(dict(x=x, z=z, hx=.24, hz=.24, bottom=0, top=.38, yaw=0)); COL.append(dict(x=x, z=z, hx=.10, hz=.10, bottom=0, top=top, yaw=0, tag='trunk'))
def side(g, v, f, kind, hut, sgn, seed=0, power=.55):
    """What hangs on the outside wall of a hut, so that no wall is only a wall. In the frame of the hut; sgn: which side"""
    w = hut[3] / 2 + .012; ay = sgn * math.pi / 2; q = np.random.default_rng(seed + 90); P = lambda z, y, o=0.: (sgn * (w + o), y, z)
    if kind in ('wreath', 'big'): wreath(f, v, P(.25 if kind == 'wreath' else .1, 1.52, .02), .20 if kind == 'wreath' else .30, ay)
    if kind == 'sled':  # hung up by its runners
        with v.at(P(.0, 1.02, .05), ay, -math.pi / 2 + .03), g.at(P(.0, 1.02, .05), ay, -math.pi / 2 + .03): n = len(COL); sled(g, v, (0, 0)); del COL[n:]
    if kind == 'boughs':
        for j in range(3): c = -.55 + .55 * j; [twig(f, P(c + .03 * q.normal(), 1.72, .03 + .03 * q.random()), (.10 * sgn, -1, .30 * q.normal()), (sgn, .1, 0), .34 + .14 * q.random(), snow=.1 * q.random()) for _ in range(13)]; [v.ball(P(c + .05 * q.normal(), 1.64 - .05 * k, .07), .024, 'paint', (.42, .02, .02), 12, 9, gloss=.9) for k in range(3)]; v.tube([P(c, 1.70, .03), P(c, 1.82, .01)], .006, 5, 'linen', (.42, .012, .014))
    if kind == 'tools': prop(v, 'wooden_broom', P(.55, .0, .12), ay + math.pi, 1., ax=-.05); prop(v, 'rusted_spade_01', P(.25, .0, .10), ay + math.pi, 1.2, ax=-.06); prop(v, 'wooden_bucket_01', P(-.35, .0, .22), 1.1, .95); col(g, P(-.35, .18, .22), (.34, .36, .34))
    if kind == 'lantern': g.beam(P(.35, 1.78, 0), P(.35, 1.84, .30), .03, .035, 'dark', WOOD); v.tube([P(.35, 1.82, .27), P(.35, 1.72, .27)], .004, 5, 'iron', (.06, .06, .06)); lantern(v, P(.35, 1.38, .27), .3, .80, power=power)
    if kind == 'rug': c = (.0, .0, .25, .25); v.sheet(lambda a, b: (sgn * (w + .012 + .012 * np.sin(a * 7) * b), 1.98 - 1.35 * b, .55 - sgn * 0 - 1.0 * a), 10, 10, 'wares', (.9, .9, .95), uv=lambda a, b: (c[0] + c[2] * a, c[1] + c[3] * (1 - b)), both=True)
