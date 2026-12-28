# The small things on the walls of the commons, and the ship somebody is building on the table near the hatch. Everything here is modelled from its measures.
# Each one is made round its own middle with the wall at z = 0, and it looks toward -z.
import math, numpy as np
from kit import *
import kit, commons as c
PI = math.pi; pr = lambda n, a0=0., a1=2 * PI: np.linspace(a0, a1, n)
CHROME, IVORY, RED_ = (.60, .60, .585), (.62, .575, .455), (.50, .028, .018)

def switch(a, p, n=1, tint=IVORY):
    """Light switches in a frame, some of them pressed"""
    g = a.goods
    with a.at(p):
        plate(g, (0, 0, 0), .086 * n + .004, .090, t=.010, r=.010, b=.003, layer='plast', tint=tint, gloss=.55)
        for k in range(n):
            with a.at(((k - (n - 1) / 2) * .086, 0, -.010), ax=(.10, -.10, .10, .10)[k % 4]): g.box((0, 0, -.003), (.050, .062, .012), 'plast', tuple(np.array(tint) * 1.06), b=.003, gloss=.6)
def socket(a, p, n=2, tint=IVORY):
    g = a.goods
    with a.at(p):
        plate(g, (0, 0, 0), .078 * n + .008, .086, t=.010, r=.010, b=.003, layer='plast', tint=tint, gloss=.55)
        for k in range(n): x = (k - (n - 1) / 2) * .078; g.tube([(x, 0, -.010), (x, 0, -.0112)], .026, 22, 'plast', tuple(np.array(tint) * .55), gloss=.4); [g.tube([(x + e * .010, 0, -.0112), (x + e * .010, 0, -.0118)], .0035, 8, 'plast', (.02, .02, .02), gloss=.1) for e in (-1, 1)]
def extinguisher(a, p, sign=True):
    """Red, in its bracket, with a hose along its side and a tag that says when somebody has looked at it"""
    g = a.goods; r, z = .078, -.115
    with a.at(p):
        with a.at((0, -.25, z)): g.lathe([(.001, 0), (r * .92, 0), (r, .012), (r, .40), (r * .93, .435), (r * .70, .470), (r * .40, .490), (.026, .497), (.026, .515)], 34, 'plast', RED_, gloss=.72); g.tube([(0, .505, 0), (0, .555, 0)], .021, 18, 'metal', c.BRASS, gloss=.7); g.beam((-.018, .568, 0), (.105, .590, 0), .024, .010, 'metal', CHROME, gloss=.8, b=.003); g.beam((-.010, .548, 0), (.095, .545, 0), .020, .010, 'plast', (.03, .03, .032), gloss=.5, b=.003); g.tube([(0, .535, -.018), (0, .535, -.034)], .019, 20, 'plast', (.62, .60, .54), gloss=.8); g.tube([(-.018, .578, -.02), (-.018, .578, -.034), (-.034, .560, -.036), (-.030, .545, -.034), (-.018, .555, -.032)], .0022, 6, 'metal', CHROME, gloss=.8, caps=False); g.tube(curve([(-.02, .530, 0), (-.075, .535, -.01), (-.112, .47, -.02), (-.108, .30, -.025), (-.100, .13, -.02)], .025), .010, 10, 'rubber', (.022, .022, .024), gloss=.35); g.tube([(-.100, .14, -.02), (-.098, .03, -.02)], [.012, .021], 14, 'plast', (.022, .022, .024), gloss=.45)
        g.box((0, -.02, -.012), (.060, .56, .018), 'metal', CHROME, b=.004, gloss=.6); g.box((0, -.262, -.075), (.13, .016, .15), 'metal', CHROME, b=.004, gloss=.6); t = pr(15, -PI / 2 - 2.0, -PI / 2 + 2.0); [strip(g, np.stack([(r + .002) * np.cos(t), 0 * t + y, z + (r + .002) * np.sin(t)], 1), np.stack([np.cos(t), 0 * t, np.sin(t)], 1), .030, layer='plast', tint=(.03, .03, .032), gloss=.45, both=False) for y in (-.15, .10)]
        card(g, 'signs', 'tag3', (0, -.02, z - r - .0005), .085, gloss=.4)
        if sign: card(g, 'art', 'exting', (0, .46, -.002), .27, gloss=.4)
def phone(a, p):
    """The telephone"""
    g = a.goods
    with a.at(p):
        g.box((0, 0, -.034), (.185, .245, .066), 'plast', IVORY, b=.014, gloss=.6); g.box((-.030, -.035, -.068), (.092, .122, .006), 'plast', (.045, .045, .048), b=.002, gloss=.5); [g.box((-.030 + (i - 1) * .028, -.035 + (1.5 - j) * .028, -.072), (.021, .020, .008), 'plast', (.66, .64, .56), b=.003, gloss=.5) for i in range(3) for j in range(4)]; g.tube([(-.055, .075, -.066), (-.055, .075, -.072)], .009, 12, 'plast', (.60, .05, .03), gloss=.7, emit=.5)
        [g.box((.062, y, -.072), (.050, .030, .022), 'plast', IVORY, b=.006, gloss=.55) for y in (-.072, .080)]; g.tube([(-.03, -.118, -.034), (-.03, -.135, -.034)], .006, 10, 'plast', (.045, .045, .048), gloss=.45)
def handset(a):
    """The receiver, round its own middle. It hangs on the telephone at (.062, 0, -.092); the cord is made in the game (phone.js)"""
    g = a.goods; T = (.045, .045, .048); g.tube(curve([(0, -.095, .004), (0, -.05, -.014), (0, .055, -.014), (0, .10, .004)], .012), .0165, 14, 'plast', T, gloss=.55); [g.tube([(0, y, -.016), (0, y, .020)], [.026, .031], 22, 'plast', T, gloss=.55) for y in (-.098, .104)]
def clipboard(a, p, name='list0', w=.24, tilt=0.):
    """A board with a sheet that is not finished, and a pencil on a string"""
    g = a.goods; h = w * 1.42
    with a.at(p, az=tilt): g.box((0, 0, -.007), (w, h, .006), 'wood', (.17, .075, .032), b=.002, grain=1, gloss=.4); card(g, 'signs', name, (0, -.012, -.0105), w * .87, gloss=.08); g.box((0, h / 2 - .014, -.015), (w * .42, .030, .012), 'metal', CHROME, b=.004, gloss=.8); g.tube([(-w * .15, h / 2 + .004, -.018), (w * .15, h / 2 + .004, -.018)], .006, 10, 'metal', CHROME, gloss=.85); g.tube([(0, h / 2 + .030, 0), (0, h / 2 + .030, -.016)], .006, 10, 'metal', c.BRASS, gloss=.7); g.tube(curve([(w * .20, h / 2 - .02, -.022), (w * .47, h * .22, -.016), (w * .40, -h * .02, -.018)], .02), .0014, 4, 'web', (.55, .50, .40), caps=False); g.tube([(w * .40, -h * .02, -.018), (w * .36, -h * .36, -.018)], .0045, 6, 'plast', (.62, .36, .03), gloss=.5); g.tube([(w * .36, -h * .36, -.018), (w * .3575, -h * .385, -.018)], [.0045, .001], 6, 'wood', (.50, .34, .18))
def board(a, p, w=.98, h=.64, seed=1):
    """The notice board: cork in a frame, notes under pins, one on top of the other"""
    g = a.goods; q = np.random.default_rng(seed); PIN = [(.55, .04, .03), (.05, .14, .44), (.62, .42, .04), (.08, .30, .14), (.62, .60, .54)]
    with a.at(p):
        flat(g, (-w / 2, -h / 2, -.010), (w, 0, 0), (0, h, 0), (0, 0, -1), 8, 6, 'cork', (.36, .225, .125), gloss=.05); [c.wood(g, (0, e * h / 2, -.012), (w + .05, .036, .026), c.OAK2, grain=0) for e in (-1, 1)]; [c.wood(g, (e * w / 2, 0, -.012), (.036, h + .02, .026), c.OAK2, grain=1) for e in (-1, 1)]
        for k, (sh, n, x, y, w_, t) in enumerate((('art', 'note0', -.36, .19, .19, .05), ('signs', 'list1', -.355, -.09, .16, -.03), ('art', 'pfield', -.14, -.15, .21, .06), ('art', 'note2', -.13, .11, .18, -.06), ('art', 'atree', .09, .17, .23, .03), ('art', 'note1', .10, -.06, .17, -.04), ('signs', 'list2', .31, .08, .19, .02), ('art', 'note3', .33, -.19, .18, .05), ('art', 'numbers', .13, -.215, .10, 0.))):
            u, v, cw, ch = kit.CELL[sh][n]; hh = w_ * ch / cw; r = (-math.cos(t), -math.sin(t), 0); z = -.0112 - .0009 * k; card(g, sh, n, (x, y, z), w_, right=r, gloss=.08, lift=0); [g.ball((x + e * w_ * .36, y + hh * .40, z - .005), (.0072, .0072, .0085), 'plast', PIN[int(q.integers(5))], 10, 8, gloss=.7) for e in ((-1, 1) if w_ > .2 else (0,))]
def bell(a, p, r=.075):
    """Of brass, on an arm, with a rope. It rings when the food is ready"""
    g = a.goods
    with a.at(p):
        plate(g, (0, .02, 0), .05, .15, t=.010, r=.018, b=.003, layer='metal', tint=c.BRASS, gloss=.7); z = -.135; g.tube(curve([(0, .06, -.01), (0, .095, -.05), (0, .10, -.10), (0, .085, z)], .015), .0085, 10, 'metal', c.BRASS, gloss=.7); g.tube([(0, -.02, -.01), (0, .07, -.075)], .006, 8, 'metal', c.BRASS, gloss=.7)
        with a.at((0, -.085, z)): g.lathe([(r, 0), (r * 1.02, .006), (r * .93, .018), (r * .74, .050), (r * .64, .085), (r * .58, .108), (r * .40, .124), (.012, .130), (.012, .150), (.001, .152)], 40, 'metal', (.58, .40, .13), gloss=.86); g.lathe([(.001, .118), (r * .52, .104), (r * .60, .080), (r * .90, .014), (r * .985, .001)], 40, 'metal', (.20, .13, .04), gloss=.5); g.tube([(0, .11, 0), (0, .006, 0)], .004, 8, 'metal', CHROME); g.ball((0, .002, 0), .013, 'metal', CHROME, 14, 10, gloss=.7); P = np.array([(0, -.010, 0), (0, -.20, .012)]); [g.tube(np.stack([.005 * np.cos(pr(30, 0, 26) + k * 2.09), np.linspace(-.010, -.20, 30), .012 * np.linspace(0, 1, 30) + .005 * np.sin(pr(30, 0, 26) + k * 2.09)], 1), .0048, 6, 'web', (.62, .54, .38), gloss=.05, caps=False) for k in range(3)]; g.ball((0, -.205, .012), (.017, .022, .017), 'web', (.62, .54, .38), 14, 10, gloss=.05)
def speaker(a, p):
    """For the announcements"""
    g = a.goods
    with a.at(p): g.box((0, 0, -.052), (.27, .22, .10), 'wood', c.OAK2, b=.010, gloss=.5, grain=0); g.box((0, .012, -.104), (.225, .155, .006), 'weave', (.36, .30, .19), b=.002, gloss=.05); g.tube([(.085, -.088, -.102), (.085, -.088, -.118)], [.013, .011], 16, 'plast', (.05, .05, .052), gloss=.5); g.box((-.05, -.088, -.1035), (.09, .012, .002), 'metal', c.BRASS, b=0, gloss=.7)
def rack(a, p, w=.44):
    """Of wood, for what there is to read. Everybody has read all of it"""
    g = a.goods; T = [(.10, .22, .34), (.46, .10, .05), (.52, .38, .10), (.12, .26, .18)]; P_ = ['psea', 'phills', 'pdunes', 'pwood']
    with a.at(p):
        [c.wood(g, (e * w / 2, 0, -.062), (.018, .46, .11), c.OAK2, grain=1) for e in (-1, 1)]
        for j in range(2):
            y = -.20 + j * .23; z0 = -.030 - (1 - j) * .012; c.wood(g, (0, y, -.066), (w - .02, .014, .095), c.OAK2, grain=0); [c.wood(g, (0, y + e, -.114), (w, .028, .012), c.OAK2, grain=0) for e in (.040, .095)]
            for k in range(2):
                n = j * 2 + k; x = (k - .5) * .205
                for m, dx in ((1, .012), (0, 0)):
                    with a.at((x + dx, y + .010, z0 - .052 + m * .012), ax=.13): g.box((0, .135, 0), (.186, .27, .007), 'card', T[(n + m * 2) % 4], b=.0015, gloss=.5)
                    if m == 0:
                        with a.at((x, y + .010, z0 - .052), ax=.13): card(g, 'art', P_[n], (0, .150, -.0036), .160, gloss=.55); g.box((0, .238, -.0040), (.13, .020, .0008), 'card', (.70, .66, .54), b=0, gloss=.4)
def jacket(a, p, tint, seed, L=.70, band=None, w=.20):
    """A work jacket hanging by its loop"""
    g = a.goods; q = np.random.default_rng(seed); h1, h2, h3 = q.random(3) * 6.28; wx = lambda v: np.interp(v, [0, .03, .10, .20, .5, 1], [.040, .075, .8 * w, w, 1.02 * w, 1.10 * w]); dz = lambda v: np.interp(v, [0, .05, .2, 1], [.026, .044, .062, .078])
    def f(u, v): t = u * 2 * PI; k = np.clip(v * 1.5, 0, 1); e = 1 + k * (.085 * np.sin(5 * t + h1 + 1.5 * v) + .06 * np.sin(9 * t + h2 - 2 * v) + .03 * np.sin(14 * t + h3)); x = np.sin(t) * wx(v) * (1 + (e - 1) * .35); return x, -v * L - .30 * x * x / w * (v < .9) * (1 - v), np.minimum(-.078 - np.cos(t) * dz(v) * e, -.004)
    dark = tuple(np.array(tint) * .55)
    with a.at(p):
        g.sheet(f, 56, 18, 'cloth', tint, both=True, gloss=.16); at = lambda u, v, o=.003: (lambda x, y, z: np.stack([x, y, z - o], -1))(*f(np.asarray(u, float), np.asarray(v, float)))
        for e in (-1, 1):  # the sleeves
            P = curve([(e * w * .72, -.085, -.080), (e * (w + .030), -.20, -.084), (e * (w + .052), -.40, -.094), (e * (w + .040), -.58, -.112)], .03); n = len(P); k = np.linspace(0, 1, n); r = np.interp(k, [0, .15, 1], [.040, .058, .044]) * (1 + .07 * np.sin(k * 34 + h1 + e) + .04 * np.sin(k * 57 + h2)); g.tube(P, r, 16, 'cloth', tint, gloss=.16, caps=False); g.tube([P[-1] + (0, .020, 0), P[-1] - (0, .018, 0)], .047, 16, 'cloth', dark, gloss=.12); g.tube([P[-1] - (0, .018, 0), P[-1] - (0, .0185, 0)], .036, 14, 'cloth', (.02, .02, .02), gloss=0)
            if band: m = P[int(n * .62)]; g.tube([m + (0, .022, 0), m - (0, .022, 0)], .0535, 16, 'plast', band, gloss=.6, caps=False)
            flap = at(.0 + e * .085, .62); g.box(tuple(flap + (0, 0, -.002)), (.105, .030, .006), 'cloth', dark, b=.002, gloss=.1)
        t = pr(25); g.tube(np.stack([.066 * np.sin(t), -.012 - .014 * np.cos(t) * 1.0, -.072 - .040 * np.cos(t)], 1), .015, 10, 'cloth', dark, gloss=.12, caps=False); v = np.linspace(.06, .985, 18); strip(g, at(0 * v, v), (0, 0, -1), .016, tint=dark, both=False); u = np.linspace(0, 1, 57)
        if band: strip(g, at(u, 0 * u + .50, .002)[::-1], unit(np.stack([np.sin(u * 2 * PI), 0 * u, -np.cos(u * 2 * PI)], 1)), .045, layer='plast', tint=band, gloss=.6, both=False)
        g.box(tuple(at(.075, .24)), (.070, .022, .003), 'cloth', (.62, .58, .46), b=.001, gloss=.1); g.tube(np.stack([.012 * np.cos(pr(9)), .012 + .016 * np.sin(pr(9)), 0 * pr(9) - .045], 1), .0025, 5, 'web', dark, caps=False)
def scarf(a, p, seed=3):
    g = a.goods; C_ = [c.RUST, c.WOOL, (.07, .16, .22), c.WOOL]
    with a.at(p):
        for s, L, z in ((-1, .78, -.055), (1, .64, -.078)): f = lambda u, v: (s * .030 + (u - .5) * (.05 + .10 * np.clip(v * 5, 0, 1)) + .012 * np.sin(v * 7 + s) * v, .02 - v * L, z - .010 * np.sin(u * 11 + s) * np.clip(v * 4, 0, 1) - .008 * np.sin(v * 9)); nv = 40; col = np.array(C_)[(np.linspace(0, 1, nv + 1) * 14).astype(int) % 4]; g.sheet(f, 10, nv, 'knit', np.repeat(col[:, None], 11, 1), both=True, gloss=.02); [g.tube([(s * .030 + e * .14 + .012 * math.sin(7 + s), .02 - L, z - .006), (s * .030 + e * .145 + .012 * math.sin(7 + s), -.03 - L, z - .004)], .003, 5, 'web', c.WOOL, caps=False, gloss=.02) for e in np.linspace(-.48, .48, 9)]
        g.tube(np.stack([.045 * np.cos(pr(9, 0, PI)), .02 + .035 * np.sin(pr(9, 0, PI)), 0 * pr(9) - .066], 1), .026, 12, 'knit', c.RUST, gloss=.02)
def hooks(a, p, w=1.06):
    """A rail with hooks, and what they came in with"""
    g = a.goods
    with a.at(p):
        c.wood(g, (0, 0, -.012), (w, .095, .022), c.OAK, grain=0, b=.006); X = np.linspace(-w / 2 + .10, w / 2 - .10, 5)
        for x in X: g.tube(curve([(x, .010, -.022), (x, -.002, -.055), (x, .018, -.074), (x, .034, -.070)], .008), .0055, 8, 'metal', c.BRASS, gloss=.75); g.ball((x, .036, -.069), .009, 'metal', c.BRASS, 12, 8, gloss=.75); g.tube([(x, .012, -.020), (x, .012, -.028)], .017, 14, 'metal', c.BRASS, gloss=.7)
        jacket(a, (X[0], -.018, 0), (.44, .135, .028), 5, .70, band=(.56, .56, .53)); scarf(a, (X[2], -.012, 0)); jacket(a, (X[3], -.018, 0), (.045, .085, .115), 8, .66, w=.185)

# ---- a ship that is not finished
def model(a, s, seed):
    """On a low table: a sailing ship, about as long as a cat with her tail. Ribs at the back, planks at the front, two masts, no sails yet"""
    w, hh, d = s; g, go = a.room, a.goods; q = np.random.default_rng(7)
    for k in range(4): c.wood(g, (0, hh - .018, -d / 2 + (k + .5) * d / 4), (w - .06, .036, d / 4 - .0014), c.OAK, grain=0, b=.004, gloss=.5, k=.07)
    [c.wood(g, (e * (w / 2 - .015), hh - .013, 0), (.030, .052, d + .004), c.OAK2, grain=2, b=.007, gloss=.5) for e in (-1, 1)]; [c.wood(g, (0, hh - .013, e * (d / 2 - .010)), (w - .06, .052, .020), c.OAK2, grain=0, b=.006, gloss=.5) for e in (-1, 1)]; [c.wood(g, (x, .10, 0), (.045, .045, d - .16), c.OAK2, grain=2) for x in (-w / 2 + .12, w / 2 - .12)]; c.wood(g, (0, .10, 0), (w - .26, .045, .045), c.OAK2, grain=0)
    for sx in (-1, 1):
        for sz in (-1, 1): x, z = sx * (w / 2 - .12), sz * (d / 2 - .10); g.box((x, (hh - .036) / 2, z), (.055, hh - .036, .055), 'wood', c.OAK2, b=.007, gloss=.45, grain=1, skip='Yy'); g.box((x, .006, z), (.10, .012, .10), 'metal', (.40, .40, .39), b=.003, gloss=.5); bolts(go, [(x + sx * .038, .012, z + sz * e) for e in (-.03, .03)], n=(0, 1, 0), r=.008)
    # the hull. t runs from the stern (0) to the bow (1), b from the keel (0) to the rail (1)
    L, B, D = .80, .118, .150; T_ = lambda t: (t - .5) * L
    half = lambda t: B * np.where(t < .5, 1 - .42 * np.clip((.5 - t) / .5, 0, 1) ** 2.4, np.clip(1 - np.clip((t - .5) / .5, 0, 1) ** 2.3, 0, 1) ** .85); top = lambda t: D + .030 * ((t - .42) / .58) ** 2; low = lambda t: .012 + .050 * np.clip((t - .72) / .28, 0, 1) ** 2.2 + .045 * np.clip((.16 - t) / .16, 0, 1) ** 1.6
    def H(t, b, sd, o=0.): t, b = np.asarray(t, float), np.asarray(b, float); fine = .75 + 1.1 * np.abs(t - .48) ** 1.3; e = np.sin(b * PI / 2) ** fine; return np.stack([T_(t) + 0 * b, low(t) + (top(t) - low(t)) * (1 - np.cos(b * PI / 2)) ** .92, sd * (half(t) * e + o + .003)], -1)
    WD, LT, DK = (.42, .215, .085), (.56, .37, .185), (.20, .080, .032); y0 = hh + .060
    with a.at((.03, y0, .02), ay=.0):
        go.beam((T_(.06), .006, 0), (T_(.80), .006, 0), .012, .020, 'wood', DK, gloss=.45, b=.002); go.tube(curve([(T_(.80), .008, 0), (T_(.92), .045, 0), (T_(1.0) + .004, .115, 0), (T_(1.0) + .020, .196, 0)], .015), .0075, 8, 'wood', DK, gloss=.45); go.beam((T_(.045), .004, 0), (T_(.005), .175, 0), .012, .014, 'wood', DK, gloss=.45, b=.002)
        for t in np.linspace(.05, .955, 25):  # the ribs
            b = np.linspace(0.02, 1, 12); P = np.r_[H(t + 0 * b, b, -1, -.006)[::-1], H(t + 0 * b, b, 1, -.006)]; go.tube(P, .0042, 6, 'wood', shade(LT, .10), gloss=.3)
        n = 9; b = np.linspace(.10, 1, n + 1)
        for sd in (-1, 1):  # the planks: all of them at the front, only the lowest and the highest one further back
            for k in range(n):
                end = [.10, .10, .10, .22, .40, .47, .50, .44, .05][k] + (.03 if sd > 0 else 0); m = 26; f = lambda u, v: tuple(np.moveaxis(H(end + (.985 - end) * u, b[k] + .003 + (b[k + 1] - b[k] - .006) * v, sd), -1, 0)); tt = np.array(shade(WD if k not in (7,) else DK, .10)) * (1, q.uniform(.86, 1.04), q.uniform(.75, 1.05)); go.sheet(f, m, 2, 'wood', tuple(tt), both=True, gloss=.42, flip=sd < 0)
            t = np.linspace(.03, .99, 30); P = H(t, 0 * t + 1, sd, .001) + (0, .004, 0); go.tube(P, .0050, 6, 'wood', DK, gloss=.5)
        for t in np.linspace(.08, .92, 15): h_ = float(half(t)) - .004; y = float(top(t)) - .022; go.beam((T_(t), y, -h_), (T_(t), y + 0, h_), .007, .008, 'wood', shade(LT, .1), gloss=.3, b=.001)  # beams of the deck
        for k in range(-4, 5):  # and its boards, which reach from the bow to the middle
            z = k * .0235; t = np.linspace([.50, .56, .47, .60][k % 4], .97, 14); ok = half(t) - .006 > abs(z) - .004
            if ok.sum() > 2: t = t[ok]; y = top(t) - .0165; strip(go, np.stack([T_(t), y, 0 * t + z], 1), (0, 1, 0), .0222, layer='wood', tint=shade(LT, .08), gloss=.35)
        go.box((T_(.62), float(top(.62)) - .006, 0), (.075, .022, .062), 'wood', DK, b=.003, gloss=.45); go.box((T_(.80), float(top(.80)) - .008, 0), (.040, .018, .040), 'wood', DK, b=.003, gloss=.45)
        [go.beam((T_(.07), float(top(.07)) - .02 + .03 * e, -float(half(.07)) + .01), (T_(.07), float(top(.07)) - .02 + .03 * e, float(half(.07)) - .01), .008, .012, 'wood', DK, gloss=.45, b=.002) for e in (0, .5)]
        M_ = ((.34, .56), (.70, .62))
        for t, h_ in M_:
            x, y = T_(t), float(top(t)); go.tube([(x, .02, 0), (x - .006, y + h_ * .62, 0)], [.0085, .0062], 10, 'wood', LT, gloss=.45); go.tube([(x + .002, y + h_ * .52, 0), (x - .004, y + h_, 0)], [.0055, .0030], 8, 'wood', LT, gloss=.45); go.box((x - .002, y + h_ * .55, 0), (.030, .006, .062), 'wood', DK, b=.001); go.tube([(x - .002, y + h_ * .60, 0), (x - .002, y + h_ * .625, 0)], .009, 8, 'wood', DK)
            for sd in (-1, 1):  # what holds the masts, and the ladders between
                f3 = [np.array([x + e * .030, float(top(t + e * .038)), sd * (float(half(t + e * .038)) + .004)]) for e in (-1, 0, 1)]; up = np.array([x - .002, y + h_ * .545, sd * .026]); [go.tube([p_, up], .0011, 4, 'web', (.055, .045, .035), caps=False, gloss=.05) for p_ in f3]; [go.tube([f3[0] + (up - f3[0]) * v, f3[2] + (up - f3[2]) * v], .0008, 4, 'web', (.055, .045, .035), caps=False, gloss=.05) for v in np.linspace(.12, .86, 9)] if t > .5 or sd > 0 else None
        x, y = T_(.70), float(top(.70)); [go.tube([(x - .014, y + .62 * v, -k_), (x - .014, y + .62 * v, 0), (x - .014, y + .62 * v, k_)], [.0022, .0048, .0022], 8, 'wood', LT, gloss=.45) for v, k_ in ((.46, .17), (.80, .115))]; tip = (T_(1.0) + .150, .262, 0); go.tube([(T_(.90), .172, 0), tip], [.0070, .0036], 8, 'wood', LT, gloss=.45)
        a_ = lambda t, h_, v: (T_(t) - .003, float(top(t)) + h_ * v, 0); [go.tube([p_, r_], .0011, 4, 'web', (.055, .045, .035), caps=False, gloss=.05) for p_, r_ in ((a_(.70, .62, .97), tip), (a_(.70, .62, .56), (T_(1.0) + .07, .222, 0)), (a_(.70, .62, .95), a_(.34, .56, .96)), (a_(.34, .56, .54), a_(.70, .62, .06)), (a_(.34, .56, .95), (T_(.03), .185, 0)))]
        for t in (.24, .72):  # two blocks that hold it up
            x = T_(t); P = np.array([(x, -.060, z_) for z_ in (0,)]); go.box((x, -.052, 0), (.022, .016, .20), 'wood', c.OAK2, b=.003); [go.beam((x, -.050, e * .070), (x, float(low(t)) + .055, e * (float(half(t)) * .74 + .010)), .020, .012, 'wood', c.OAK2, b=.003) for e in (-1, 1)]; go.box((x, -.026, 0), (.022, .046, .030), 'wood', c.OAK2, b=.003)
    # what one needs for it: a mat, strips of wood under a band, a knife in its sheath, glue, clamps, and the plan under a bar
    y = hh; go.box((.02, y + .001, -.22), (.92, .003, .17), 'rubber', (.050, .115, .085), b=.001, gloss=.15); x = -.24
    for k in range(9): z = -.262 + (k % 5) * .0085; h_ = .006 + (k // 5) * .005; go.box((x + q.normal() * .012, y + h_, z), (.40 + q.uniform(-.05, .05), .0036, .0075), 'wood', shade([LT, WD][k % 2], .1), b=.0005, gloss=.3)
    [strip(go, [(x + e, y + .002, -.272), (x + e, y + .015, -.262), (x + e, y + .015, -.226), (x + e, y + .002, -.216)], [(0, .3, -1), (0, 1, 0), (0, 1, 0), (0, .3, 1)], .012, tint=(.10, .22, .45)) for e in (-.11, .12)]
    go.tube([(.10, y + .012, -.235), (.20, y + .012, -.225)], .0085, 10, 'wood', (.36, .06, .035), gloss=.6); go.beam((.20, y + .012, -.225), (.262, y + .012, -.219), .013, .002, 'metal', CHROME, gloss=.85); go.beam((.095, y + .003, -.195), (.265, y + .003, -.178), .018, .0015, 'metal', CHROME, gloss=.8)
    with a.at((.38, y + .002, -.215)): go.lathe([(.001, 0), (.024, 0), (.024, .044), (.012, .054), (.010, .070), (.003, .086), (.001, .086)], 20, 'plast', (.64, .60, .50), gloss=.5); go.lathe([(.0245, .008), (.0245, .034)], 20, 'plast', (.08, .22, .42), gloss=.5)
    for k, (cx, cz, t) in enumerate(((.60, -.20, .4), (.63, .12, -.5))):
        with a.at((cx, y, cz), ay=t): go.box((0, .006, 0), (.070, .010, .020), 'metal', CHROME, b=.002, gloss=.7); go.box((-.030, .026, 0), (.010, .042, .018), 'metal', CHROME, b=.002, gloss=.7); go.box((-.006, .044, 0), (.058, .010, .018), 'metal', CHROME, b=.002, gloss=.7); go.tube([(.016, .072, 0), (.016, .014, 0)], .004, 8, 'metal', c.BRASS, gloss=.7); go.tube([(.002, .070, 0), (.030, .070, 0)], .003, 8, 'metal', c.BRASS, gloss=.7)
    lines = lambda u, v: None; card(go, 'signs', 'blank', (-.56, y, .06), .27, n=(0, 1, 0), right=(0, 0, 1), h=.24, tint=(.42, .52, .62), gloss=.1, lift=.0012); o = np.array([-.56, y + .0022, .06])
    for v in (-1, 1): t = np.linspace(.02, .99, 16); P = np.stack([0 * t + v * half(t) * .52, 0 * t, (t - .5) * .22], 1) + o + (.052, 0, 0); go.tube(P, .0013, 4, 'plast', (.75, .78, .80), caps=False)
    t = np.linspace(.0, 1, 16); [go.tube(np.stack([-.075 + f_(t) * .42, 0 * t, (t - .5) * .22], 1) + o, .0013, 4, 'plast', (.75, .78, .80), caps=False) for f_ in (top, low)]; [go.tube([o + (-.075 + float(top(t_)) * .42, 0, (t_ - .5) * .22), o + (.012, 0, (t_ - .5) * .22)], .0013, 4, 'plast', (.75, .78, .80), caps=False) for t_ in (.34, .70)]; [go.box((-.56 + e * .108, y + .006, .06), (.014, .010, .285), 'metal', c.BRASS, b=.002, gloss=.7) for e in (-1, 1)]
