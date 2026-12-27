# What the other stalls sell. Each function fills one hut: g big plain parts, v small round things, f fir green. A hut looks along z, its counter is at .9625.
import math, numpy as np
from geo import R, unit, noise, LAY
import town as T, stalls as S
from stalls import HONEY, RED, SOOT, W, col, glow, mark, vary, string, prop, twig, garland, bauble, star, shelf, sack, log, lantern, goods, chestnut, cone, with_shade, firtree
from extras import mug, wreath, slats, WOOD, GREY
TOP = .9625
cell = lambda i, m=.0: ((i % 4) * .25 + m * .25, 1 - (i // 4 + 1) * .25 + m * .25, .25 * (1 - 2 * m), .25 * (1 - 2 * m))
BREAD, WAX, GOLD = (.29, .118, .040), (.72, .52, .24), (.66, .30, .035)
# ---- flat things cut out of a sheet
_T = np.linspace(0, 2 * math.pi, 41)[:-1]
SHAPE = dict(heart=[(16 * math.sin(t) ** 3 / 17 * .93, (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17 * .93 + .02) for t in _T],
    star=[(.97 * (1 if i % 2 == 0 else .55) * math.sin(i * math.pi / 5), .97 * (1 if i % 2 == 0 else .55) * math.cos(i * math.pi / 5)) for i in range(10)], house=[(-.68, -.98), (.68, -.98), (.68, .02), (.96, .04), (0, .96), (-.96, .04), (-.68, .02)],
    sock=[(-.42, 1.0), (.30, 1.0), (.30, .1), (.34, -.30), (.62, -.52), (.92, -.62), (.95, -.86), (.70, -.98), (.05, -.98), (-.32, -.84), (-.44, -.50), (-.42, .2)], mitten=[(-.52, -1.0), (.42, -1.0), (.50, -.35), (.54, .30), (.40, .82), (.05, 1.0), (-.32, .85), (-.52, .35), (-.56, .05), (-.80, .28), (-.98, .22), (-.92, -.10), (-.60, -.42)])
def flat(v, shape, at, size, pic, ay=0, ax=0, az=0, th=.012, rim=BREAD, wide=1., layer='wares', tint=(1, 1, 1), gloss=.10):
    """A thing cut out of a sheet, `size` high, with a picture on the front, standing upright and looking along z"""
    P = np.array(SHAPE[shape]) * [size / 2 * wide, size / 2]; n = len(P); c = cell(pic, .02); U = np.array(SHAPE[shape]) * .5 + .5; U = U * c[2:] + c[:2]; a = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); o = P.mean(0); uo = U.mean(0); raw = layer == 'wares'
    if not raw: U = P / LAY[layer][1]; uo = o / LAY[layer][1]
    s = 1 if a > 0 else -1; tri = [[0, 1 + i, 1 + (i + 1) % n][::s] for i in range(n)]; puff = .35 * th
    with v.at(at, ay, ax, az):
        v.put(np.r_[[[*o, th / 2 + puff]], np.c_[P, np.full(n, th / 2)]], np.r_[[[0, 0, 1.]], unit(np.c_[P * .5 / size, np.ones(n)])], np.r_[[uo], U], tri, layer, tint, gloss=gloss); v.put(np.r_[[[*o, -th / 2]], np.c_[P, np.full(n, -th / 2)]], [(0, 0, -1)] * (n + 1), np.r_[[uo], U] if not raw else np.r_[[uo], (U - uo) * .2 + cell(15)[:2] + .125] if rim is BREAD else np.r_[[uo], U], [t[::-1] for t in tri], layer, tint, gloss=.05)
        q = np.roll(P, -1, 0); N = unit(np.c_[(q - P)[:, 1], -(q - P)[:, 0]]) * s; N = unit(N + np.roll(N, 1, 0)); i = np.arange(n); j = (i + 1) % n; t_ = np.r_[np.c_[i, i + n, j], np.c_[j, i + n, j + n]]; v.put(np.r_[np.c_[P, np.full(n, th / 2)], np.c_[P, np.full(n, -th / 2)]], np.r_[np.c_[N, np.zeros(n)], np.c_[N, np.zeros(n)]], np.zeros((2 * n, 2)) + .4, t_ if s > 0 else t_[:, ::-1], 'paint', rim, gloss=.08)
def ribbon(v, a, b, w=.012, tint=RED, sag=0.): v.tube([a, tuple((np.array(a) + b) / 2 - [0, sag, 0]), b], w * .22, 4, 'linen', tint, caps=False)
def block(v, c, d, tint, layer='paint', b=.006, **k): v.box(c, d, layer, vary(tint), b=b, **k)
# ---- vessels
def jar(v, at, r=.036, h=.095, tint=GOLD, lab=True, lid=(.42, .03, .03), ay=0.):
    """Honey in a glass: the lamp shines right through it"""
    with v.at(at, ay):
        v.lathe([(r * .92, 0), (r, .004), (r, h * .78), (r * .82, h * .86), (r * .82, h * .90)], 13, 'paint', vary(tint, .1), gloss=.93, emit=.035, hard=(1,)); v.lathe([(r * .90, h * .86), (r * .90, h), (.001, h)], 13, 'paint', lid, hard=(1,), gloss=.5)
        if lab: c = cell(4); v.sheet(lambda a, b: (r * 1.012 * np.sin((a - .5) * 1.75), h * (.10 + .62 * b), r * 1.012 * np.cos((a - .5) * 1.75)), 8, 1, 'wares', (1, 1, 1), uv=lambda a, b: (c[0] + c[2] * a, c[1] + c[3] * b), gloss=.2)
def candle(v, at, r=.022, h=.14, tint=WAX, lit=False, seg=12):
    with v.at(at): v.lathe([(r, 0), (r * 1.0, h * .96), (r * .86, h), (r * .30, h - .006), (.001, h - .008)], seg, 'paint', vary(tint, .08), gloss=.42, emit=.0 if not lit else np.repeat(.05, 1)[0]); v.tube([(0, h - .008, 0), (.001, h + .008, 0)], .0012, 4, 'paint', (.05, .04, .03), caps=False); lit and v.lathe([(.001, h + .004), (r * .30 + .002, h + .014), (.0035, h + .026), (.0004, h + .046)], 8, 'paint', (1., .58, .20), emit=16.)
def pot(v, at, k=1., ay=0.): prop(v, 'brass_pot_01', at, ay, k, (1.05, .92, .80), gloss=.55)
def kettle(g, v, at, r=.26, h=.42, tint=(.46, .19, .085), full=(.10, .008, .014)):
    """A big copper kettle over a flame, open at the top"""
    with v.at(at):
        v.lathe([(r * .62, 0), (r * .90, h * .10), (r, h * .30), (r * 1.0, h * .82), (r * .96, h * .94), (r * 1.06, h), (r * 1.05, h * 1.03), (r * .93, h * .96)], 34, 'iron', tint, gloss=.80); v.lathe([(r * .95, h * .97), (r * .94, h * .80), (.001, h * .80)], 28, 'paint', full, gloss=.92, hard=(1,)); [v.tube([(s * r * 1.0, h * .74, -.05), (s * r * 1.20, h * .80, -.045), (s * r * 1.24, h * .81, 0), (s * r * 1.20, h * .80, .045), (s * r * 1.0, h * .74, .05)], .009, 7, 'iron', (.10, .07, .05)) for s in (-1, 1)]
        [v.ball((r * .5 * math.sin(a), h * .80, r * .5 * math.cos(a)), (.028, .006, .028), 'paint', (.62, .26, .03), 10, 5, gloss=.6) for a in (.4, 2.2, 3.9, 5.1)]; v.tube([(r * .3, h * .78, 0), (r * .8, h * 1.25, .03), (r * .95, h * 1.55, .04)], .006, 6, 'iron', (.35, .34, .33), gloss=.7)
    MARKS.append(W(g, (at[0], at[1] + h, at[2])))
MARKS = []  # where steam rises
def board(v, at, d, ay=0): prop(v, 'wooden_cutting_board', at, ay, d) if False else v.box((at[0], at[1] + .010, at[2]), (d, .020, d * .62), 'hinoki', vary((.42, .26, .13)), b=.006, gloss=.3)
def cloth(g, w, z, tint, drop=.30, stripe=None, y=TOP + .004):
    """A cloth over the counter, hanging down in folds"""
    ph = R.random() * 6
    def f(a, b): h = np.clip(b - .55, 0, 1) / .45; k = np.sin(a * w * 14 + ph + 1.5 * np.sin(a * 7)) * .6 + np.sin(a * w * 8 + 2) * .4; return -w / 2 + w * a, y + .0015 * np.sin(a * 40) - np.where(h > 0, .004 + h ** 1.05 * (drop + .014 * k), 0), z - .22 + .575 * np.clip(b / .55, 0, 1) + (.012 + .026 * h) * (h > 0) + .022 * k * np.clip(h * 1.6, 0, 1)
    nu = int(w * 34); A, B = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, 19)); col_ = np.broadcast_to(np.array(tint, float), (*A.shape, 3)).copy()
    if stripe is not None: col_[(B > .88) & (B < .95)] = stripe
    g.sheet(f, nu, 18, 'linen', col_, flip=True, both=True)
def bulbs(g, v, xs, H, z, tint=(.05, .09, .07), pw=.5): [(glow(g, (x, H - .16, z), .05, pw), v.ball((x, H - .16, z), .032, 'paint', (1., .72, .42), 12, 8, emit=11.), v.tube([(x, H + .12, z), (x, H - .12, z)], .004, 5, 'iron', (.05, .05, .05)), with_shade(v, (x, 0, z), H - .10, tint)) for x in xs]
def chalkboard(v, at, ay=0, k=.72):
    prop(v, 'standing_chalkboard_01', at, ay, k); c = cell(14)
    with v.at(at, ay, 0, 0, k): v.put([(-.27, .42, .262), (.27, .42, .262), (.27, 1.30, .097), (-.27, 1.30, .097)], [(0, .18, .98)] * 4, [(c[0], c[1]), (c[0] + c[2], c[1]), (c[0] + c[2], c[1] + c[3]), (c[0], c[1] + c[3])], [[0, 1, 2], [0, 2, 3]], 'wares', gloss=.05)

# ---- the huts
def wine(g, v, f, w=3.2, d=2.3, k_=None, seed=11, tint=(.50, .27, .10), **k):
    """Mulled wine: two copper kettles, rows of red mugs, a ladle"""
    H = 2.2; S.hut(g, v, f, w, d, H, sign=3, seed=seed, tint=tint, lamp=1.15, **k); z = d / 2; cloth(g, w - .1, z, (.28, .012, .016), .26, (.62, .57, .48)); shelf(g, -w / 2 + .12, w / 2 - .12, 1.45, -z + .17); shelf(g, -w / 2 + .12, w / 2 - .12, 1.80, -z + .17)
    for y in (1.45, 1.80): [mug(v, (-w / 2 + .22 + i * .115, y, -z + .13 + .10 * (j % 2)), full=False, seg=12) for i in range(int((w - .4) / .115)) for j in range(2) if R.random() < .84]
    for x in (-.95, -.28): g.box((x, TOP + .035, z - .02), (.50, .07, .42), 'iron', (.10, .10, .10), b=.01); kettle(g, v, (x, TOP + .07, z - .02), .235, .36); 
    for i in range(5):  # clean ones in a block, some on top of others
        for j in range(4): mug(v, (.28 + i * .098, TOP + .004, z - .16 + j * .098), full=False); (i * 3 + j) % 4 < 2 and i < 4 and mug(v, (.28 + i * .098 + .01, TOP + .095, z - .16 + j * .098), full=False)
    [mug(v, (.98 + (i % 3) * .11, TOP + .004, z + .02 + (i // 3) * .11)) for i in range(6)]; prop(v, 'wicker_basket_01', (1.28, TOP, z - .12), .2, .75); [v.ball((1.28 + .09 * (R.random() - .5), TOP + .07 + .03 * R.random(), z - .12 + .09 * (R.random() - .5)), .030, 'paint', vary((.68, .24, .02)), 12, 9, gloss=.35) for _ in range(9)]
    chalkboard(v, (w / 2 + .10, 0, z + .42), .25); col(g, (w / 2 + .10, .5, z + .42), (.5, 1., .3)); mark(g, k_ or 'wine', (.0, .09, .0))
def choc(g, v, f, w=2.7, d=2.2, **k):
    """Hot chocolate and tea: a brass urn, pots, white mugs, biscuits"""
    H = 2.12; S.hut(g, v, f, w, d, H, sign=15, seed=17, tint=(.34, .18, .09), roofc=(.085, .045, .030), **k); z = d / 2; cloth(g, w - .1, z, (.52, .46, .36), .20, (.30, .03, .03)); [shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .17) for y in (1.30, 1.68)]
    with v.at((-.85, TOP, z - .04)): v.lathe([(.12, 0), (.125, .02), (.07, .035), (.07, .07), (.13, .10), (.14, .12), (.14, .36), (.15, .37), (.15, .385), (.12, .40), (.05, .42), (.05, .46), (.065, .47), (.065, .48), (.001, .485)], 28, 'paint', (.44, .27, .075), hard=(1, 2, 3, 5, 6, 7, 8, 10, 11, 12, 13), gloss=.86); v.tube([(0, .13, .13), (0, .13, .21), (0, .09, .215)], .010, 7, 'iron', (.5, .33, .11), gloss=.8); [v.tube([(s * .14, .34, 0), (s * .20, .33, 0), (s * .20, .26, 0)], .007, 6, 'dark', (.10, .06, .04)) for s in (-1, 1)]
    MARKS.append(W(g, (-.85, TOP + .5, z - .04))); kettle(g, v, (-.33, TOP + .02, z - .03), .17, .24, (.30, .29, .28), (.052, .016, .007))
    for i in range(15): mug(v, (.12 + (i % 5) * .10, TOP + .004, z - .14 + (i // 5) * .12), full=i % 4 == 1, tint=(.62, .58, .50))
    [mug(v, (-w / 2 + .22 + i * .12, 1.68, -z + .16), full=False, seg=12, tint=[(.62, .58, .50), (.10, .22, .30), (.30, .03, .03)][i % 3]) for i in range(int((w - .4) / .12))]; [jar(v, (-w / 2 + .24 + i * .13, 1.30, -z + .17), .045, .13, [(.12, .045, .02), (.45, .20, .05), (.50, .42, .30)][i % 3], False, (.50, .33, .11)) for i in range(int((w - .45) / .13))]
    prop(v, 'wicker_basket_01', (.98, TOP, z + .02), .3, .90); [flat(v, 'star', (.98 + .16 * (R.random() - .5), TOP + .07 + .010 * i, z + .02 + .10 * (R.random() - .5)), .085, 2, R.random() * 6, -1.5 + .3 * R.random(), 0, .009) for i in range(9)]; mark(g, 'choc', (.05, .09, .0))
def cozonac(g, v, f, w=2.9, d=2.3, **k):
    """Cake from the spit: dough on wooden rolls over coals, and the finished ones standing in a row"""
    H = 2.18; S.hut(g, v, f, w, d, H, sign=5, seed=13, tint=(.62, .37, .15), **k); z = d / 2; C = cell(5, .02); [shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .17) for y in (1.42,)]
    def roll(at, ax=0, ay=0, h=.24, raw=0.):
        r = .048; t = tuple(np.array([1., 1., 1.]) * (1 - raw) + np.array([1.5, 1.6, 1.9]) * raw)
        with v.at(at, ay, ax): v.lathe([(r, 0), (r * 1.06, .012), (r * 1.06, h - .012), (r, h)], 20, 'wares', t, uv=(1, 1), cell=C, gloss=.32); v.lathe([(r, h), (r * .80, h - .004), (r * .78, 0), (r, 0)], 16, 'paint', (.42, .22, .09), hard=(1, 2))
    x0 = -.72; g.box((x0, TOP + .11, z - .05), (1.15, .22, .46), 'iron', (.12, .115, .11), b=.012, gloss=.5); v.box((x0, TOP + .215, z - .05), (1.05, .02, .36), 'iron', (1., .13, .018), b=.004, emit=1.3)
    for i in range(6): x = x0 - .44 + i * .175; roll((x, TOP + .33, z - .22), math.pi / 2, 0, .30, .55 * (i % 3) / 2); v.tube([(x, TOP + .33, z - .30), (x, TOP + .33, z + .32)], [.028, .028], 10, 'hinoki', (.42, .27, .13)); 
    glow(g, (x0, TOP + .36, z - .05), .10, .22, (1., .34, .08)); g.box((x0, TOP + .27, z - .30), (1.15, .13, .02), 'iron', (.16, .155, .15), b=.004); g.box((x0, TOP + .27, z + .20), (1.15, .10, .02), 'iron', (.16, .155, .15), b=.004)
    v.box((.75, TOP + .012, z + .0), (1.15, .022, .58), 'hinoki', (.44, .28, .14), b=.006)
    for i in range(15): 
        if i not in (4, 11): roll((.30 + (i % 5) * .215, TOP + .023, z - .17 + (i // 5) * .17), 0, i, .22 + .03 * R.random())
    [roll((-w / 2 + .22 + i * .15, 1.42, -z + .16), 0, i, .24) for i in range(int((w - .4) / .15))]; [cone(v, (x_, TOP + .02, z + .24), full=False) for x_ in ()]; MARKS.append(W(g, (x0, TOP + .5, z - .05))); mark(g, 'cozonac', (.1, .09, 0.))
    prop(v, 'cardboard_box_01', (.6, .10, -.55), .3, .9); prop(v, 'metal_jug', (w / 2 + .28, 0, z - .15), .4, 1.35); col(g, (w / 2 + .28, .2, z - .15), (.28, .4, .28))
def fur(v, at, r=.105, h=.17, tint=(.10, .085, .075), ay=0, tip=.5):
    """The tall lambskin hat of the mountains"""
    with v.at(at, ay): v.lathe([(r * .98, 0), (r * 1.05, h * .10), (r * 1.0, h * .45), (r * .86, h * .80), (r * tip, h * .97), (.001, h)], 22, 'fleece', vary(tint, .15)); v.lathe([(r * .94, .002), (.001, .02)], 14, 'linen', (.10, .05, .04))
def bobble(v, at, tint, tip=(.6, .56, .5), k=1.):
    with v.at(at, R.random() * 6, 0, 0, k): v.lathe([(.090, 0), (.098, .012), (.098, .048), (.092, .055), (.094, .085), (.080, .135), (.045, .172), (.001, .184)], 20, 'knit', tint); v.ball((0, .205, 0), .034, 'fleece', tip, 12, 9)
def scarf(v, at, L, tint, band=False, w=.16, ay=0):
    """Hangs over a bar, in a soft fold"""
    c = cell(9); ph = R.random() * 6
    for s in (-1, 1): v.sheet(lambda a, b: at_(at, ay, (a - .5) * w * (1 + .10 * np.sin(b * 5 + ph)), -L * (1 - .10 * (s < 0)) * b, s * (.014 + .012 * np.sin(b * 3)) + .010 * np.sin(a * 9 + ph + b * 2)), 6, 7, 'wares' if band else 'knit', (1, 1, 1) if band else tint, uv=(lambda a, b: (c[0] + c[2] * a, c[1] + c[3] * (1 - (b * 1.6) % 1))) if band else None, both=True)
def at_(at, ay, x, y, z): c, s = math.cos(ay), math.sin(ay); return at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c
def hats(g, v, f, w=2.8, d=2.2, **k):
    H = 2.16; S.hut(g, v, f, w, d, H, sign=11, seed=19, tint=(.56, .315, .115), roofc=(.05, .085, .055), **k); z = d / 2; F = [(.10, .085, .075), (.42, .36, .30), (.60, .52, .42), (.20, .13, .08), (.055, .05, .05)]; K_ = [(.34, .04, .045), (.62, .58, .50), (.10, .20, .30), (.10, .24, .15), (.55, .36, .10), (.22, .20, .20)]
    for y in (1.12, 1.45, 1.78): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .19, .30); [fur(v, (-w / 2 + .26 + i * .235, y, -z + .19), .098, .15 + .04 * R.random(), F[int(R.integers(5))]) for i in range(int((w - .4) / .235))]
    for i in range(6):  # on wooden heads on the counter
        x = -w / 2 + .30 + i * .24; h = .10 + .10 * (i % 2); v.lathe([(.055, 0), (.055, .012), (.013, .02), (.013, h), (.05, h + .03), (.06, h + .07), (.05, h + .10)], 14, 'hinoki', (.42, .27, .13), hard=(1, 2)) if False else None
        with v.at((x, TOP, z - .13 + .07 * (i % 2))): v.lathe([(.055, 0), (.055, .012), (.013, .02), (.013, h), (.05, h + .03), (.06, h + .07)], 14, 'hinoki', (.42, .27, .13), hard=(1, 2), gloss=.3)
        fur(v, (x, TOP + h + .05, z - .13 + .07 * (i % 2)), .100, .17, F[(i * 2 + 1) % 5])
    for i in range(8): bobble(v, (.30 + (i % 4) * .22, TOP + .002, z - .08 + (i // 4) * .22), K_[i % 6], F[2] if i % 3 else K_[(i + 2) % 6])
    [fur(v, (-w / 2 + .22 + i * .23, TOP, z + .19), .096, .14, F[(i + 3) % 5]) for i in range(6)]; v.tube([(-w / 2 + .06, H - .20, z - .30), (w / 2 - .06, H - .20, z - .30)], .010, 7, 'hinoki', (.42, .27, .13))
    [scarf(v, (-w / 2 + .20 + i * .20, H - .19, z - .30), .50 + .16 * R.random(), K_[(i * 5) % 6], i % 4 == 1) for i in range(13) if abs(-w / 2 + .20 + i * .20 - .1) > .32]; mark(g, 'hats', (.1, .09, .0))
def candles(g, v, f, w=2.6, d=2.2, **k):
    H = 2.10; S.hut(g, v, f, w, d, H, sign=8, seed=23, tint=(.40, .22, .10), roofc=(.24, .03, .025), lamp=.62, **k); z = d / 2; q = np.random.default_rng(23); TI = [WAX, (.66, .60, .48), (.40, .045, .04), (.62, .42, .12), (.14, .22, .13)]
    for y in (1.08, 1.40, 1.74):
        shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .19, .30); x = -w / 2 + .19
        while x < w / 2 - .18: r = .018 + .022 * q.random(); t = TI[int(q.integers(5))]; [candle(v, (x, y, -z + .13 + .11 * j), r, .08 + .16 * q.random(), t) for j in range(2)]; x += r * 2 + .022
    for i in range(48): r = .018 + .020 * q.random(); candle(v, (-w / 2 + .15 + (i % 16) * .148 + .03 * q.random(), TOP, z - .16 + (i // 16) * .125 + .02 * q.random()), r, (.16 - .045 * (i // 16)) * (.6 + .7 * q.random()), TI[int(q.integers(4))], lit=i in (2, 12, 21, 25, 34, 38, 46))
    [glow(g, (x, TOP + .20, z - .05), .03, .12, (1., .52, .20)) for x in (-.6, .1, .8)]
    for i in range(12):  # dipped in pairs, hanging by the wick
        x = -w / 2 + .20 + i * .195; h = .26 + .04 * q.random()
        if abs(x) < .3: continue
        for s in (-1, 1): v.tube([(x + s * .020, H - .28 - h, z - .34), (x + s * .020, H - .28, z - .34)], [.0105, .0075], 8, 'paint', vary(TI[i % 3], .08), gloss=.4); v.tube([(x + s * .020, H - .28, z - .34), (x, H - .20, z - .34)], .0012, 4, 'paint', (.5, .45, .35), caps=False)
    v.tube([(-w / 2 + .06, H - .20, z - .34), (w / 2 - .06, H - .20, z - .34)], .009, 7, 'hinoki', (.42, .27, .13)); lantern(v, (w / 2 - .22, TOP, z + .14), .4, .62); lantern(v, (-w / 2 - .30, 0, z + .16), 1., .92); col(g, (-w / 2 - .30, .2, z + .16), (.28, .4, .28)); mark(g, 'candles', (-.05, .09, .0))
def honey(g, v, f, w=2.8, d=2.2, **k):
    H = 2.14; S.hut(g, v, f, w, d, H, sign=14, seed=29, tint=(.62, .37, .15), roofc=(.10, .045, .03), **k); z = d / 2; T_ = [GOLD, (.40, .125, .018), (.80, .52, .14), (.62, .24, .025)]; cloth(g, w - .1, z, (.50, .33, .08), .18, (.62, .57, .48))
    for y in (1.10, 1.42, 1.76): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .19, .30); n = int((w - .36) / .098); [jar(v, (-w / 2 + .20 + i * .098, y, -z + .25 - .10 * j), .037 + .004 * (y > 1.7), .100, T_[(i // 5 + int(y * 7)) % 4], j == 0) for i in range(n) for j in range(2)]
    for i in range(24): jar(v, (-w / 2 + .20 + (i % 8) * .115, TOP + .004 + .100 * (i % 8 in (2, 3, 4)) * (i // 8 == 0) * 1, z - .13 + (i // 8) * .115), .040, .100, T_[(i // 3) % 4], True)
    [jar(v, (-w / 2 + .20 + i * .115, TOP + .004, z - .13), .040, .100, T_[1], False) for i in (2, 3, 4)]
    for x in (.45, .78, 1.08):  # combs in a wooden frame, wax
        v.box((x, TOP + .10, z - .08), (.27, .19, .022), 'hinoki', (.46, .30, .15), b=.004); v.box((x, TOP + .10, z - .066), (.235, .155, .012), 'paint', (.52, .25, .035), b=.002, gloss=.8, emit=.04)
    [v.lathe([(.05, 0), (.052, .004), (.048, .03), (.001, .032)], 14, 'paint', WAX, gloss=.4) if False else candle(v, (.40 + i * .12, TOP + .004, z + .18), .040, .035, WAX) for i in range(7)]; mark(g, 'honey', (0, .09, 0))
def grill(g, v, f, w=3.1, d=2.3, **k):
    """The grill: coals under a grate, rows of mici, bread, smoke"""
    H = 2.3; S.hut(g, v, f, w, d, H, sign=12, seed=37, tint=(.34, .18, .09), roofc=(.05, .048, .046), garl=False, **k); z = d / 2; q = np.random.default_rng(37); x0 = -.62
    g.box((x0, TOP + .10, z - .0), (1.50, .20, .56), 'iron', (.07, .068, .066), b=.012, gloss=.45); E = np.clip(.35 + .65 * q.random((7, 25, 1)), 0, 1); v.sheet(lambda a, b: (x0 - .70 + 1.40 * a, TOP + .185 + .012 * np.sin(a * 60) * np.sin(b * 25), z + .24 - .48 * b), 24, 6, 'iron', np.array([1., .15, .02]) * E + .02, flip=False, emit=3.2 * E[..., 0] ** 2)
    [v.tube([(x0 - .72, TOP + .235, z - .24 + i * .034), (x0 + .72, TOP + .235, z - .24 + i * .034)], .003, 5, 'iron', (.10, .10, .10), caps=False, gloss=.6) for i in range(15)]; glow(g, (x0, TOP + .30, z), .14, .20, (1., .30, .06))
    for i in range(44): x, zz = x0 - .60 + (i % 11) * .120, z - .19 + (i // 11) * .125; a = .1 * q.normal(); q.random() < .90 and v.tube([(x + s * .5 * math.sin(a), TOP + .252, zz + s * .5 * math.cos(a)) for s in (-.092, -.075, .0, .075, .092)], [.006, .0135, .0145, .0135, .006], 9, 'leather', vary((.16, .065, .032), .35), gloss=.5)
    cloth(g, 1.35, z, (.50, .46, .38), .18, (.30, .03, .03)) if False else None
    v.box((.62, TOP + .012, z + .02), (.60, .022, .40), 'hinoki', (.42, .26, .13), b=.006); [v.ball((.46 + .15 * i, TOP + .065, z - .02), (.062, .045, .135), 'plaster', vary((.52, .28, .11)), 14, 9, gloss=.15) for i in range(3)]; [v.lathe([(.075, 0), (.105, .018), (.104, .021), (.070, .006), (.001, .005)], 20, 'paint', (.62, .60, .55), gloss=.5) for _ in ()]
    for i in range(3): 
        with v.at((1.13, TOP + .003 + i * .008, z + .10)): v.lathe([(.075, 0), (.105, .018), (.104, .021), (.070, .006), (.001, .005)], 22, 'paint', (.62, .60, .55), gloss=.5)
    jar(v, (1.10, TOP, z - .16), .045, .14, (.70, .42, .04), False, (.3, .03, .03)); jar(v, (1.24, TOP, z - .12), .04, .13, (.5, .03, .02), False); shelf(g, -w / 2 + .12, w / 2 - .12, 1.5, -z + .17); [goods(v, ['jug', 'bowl', 'mug'][i % 3], (-w / 2 + .28 + i * .30, 1.5, -z + .17)) for i in range(int((w - .4) / .3))]
    for i in range(9):  # dried peppers and garlic on strings
        x = -w / 2 + .20 + i * .34
        if abs(x - .55) < .4: continue
        for j in range(9): a = j * 2.4; p = (x + .026 * math.cos(a), H - .24 - .045 * j, z - .30 + .026 * math.sin(a)); v.tube([p, (p[0] + .02 * math.cos(a), p[1] - .05, p[2] + .02 * math.sin(a)), (p[0] + .02 * math.cos(a), p[1] - .085, p[2] + .02 * math.sin(a))], [.007, .009, .001], 6, 'paint', vary((.36, .02, .015), .3), gloss=.6) if i % 2 else v.ball(p, .023, 'paint', vary((.62, .56, .48)), 9, 7, gloss=.2)
    MARKS.append((*W(g, (x0 - .3, TOP + .3, z)), 2)); MARKS.append((*W(g, (x0 + .35, TOP + .3, z)), 2)); mark(g, 'grill', (.0, .09, .0)); prop(v, 'small_lpg_tank', (w / 2 + .30, 0, -.3), .6, 1.); col(g, (w / 2 + .3, .3, -.3), (.34, .6, .34))
def rugs(g, v, f, w=2.7, d=2.2, **k):
    """Woven rugs: hung up outside on both sides, over a bar, and rolled up"""
    H = 2.2; S.hut(g, v, f, w, d, H, sign=10, seed=41, tint=(.50, .27, .10), **k); z = d / 2
    def hang(at, ww, L, pic, ay=0, tint=(1, 1, 1)):
        c = cell(pic, .01); ph = R.random() * 6
        v.sheet(lambda a, b: at_(at, ay, (a - .5) * ww, -L * b, .010 + .012 * np.sin(a * 7 + ph) * b + .008 * np.sin(b * 6 + ph)), 10, 12, 'wares', tint, uv=lambda a, b: (c[0] + c[2] * a, c[1] + c[3] * (1 - b)), both=True, gloss=0.); [v.tube([at_(at, ay, (i / 15 - .47) * ww, -L, .012), at_(at, ay, (i / 15 - .47) * ww + .004, -L - .055, .014)], .0022, 3, 'linen', (.55, .48, .36), caps=False) for i in range(15)]
    for i, (x, p) in enumerate(((-.92, 12), (.0, 11), (.90, 12))): hang((x, H - .10, -z + .10), .80, 1.05, p, 0, [(1, 1, 1), (1.25, 1.1, 1.), (.55, 1.0, .85)][i])
    for s, p, t in ((-1, 11, (1, 1, 1)), (1, 12, (.75, .85, 1.35))): hang((s * (w / 2 + .035), H - .06, .22), 1.05, 1.62, p, s * math.pi / 2, t); g.box((s * (w / 2 + .03), H - .05, .22), (.04, .035, 1.2), 'hinoki', (.4, .26, .13), b=.004)
    for i in range(9): v.tube([(-w / 2 + .20, TOP + .045 + (.078 if i > 5 else 0), z - .17 + (i % 6) * .083 + (.04 if i > 5 else 0)), (-w / 2 + .20 + .72, TOP + .045 + (.078 if i > 5 else 0), z - .17 + (i % 6) * .083 + (.04 if i > 5 else 0))], .041, 12, 'linen', [(.30, .03, .03), (.05, .045, .05), (.42, .36, .26), (.09, .18, .12), (.44, .26, .07), (.08, .12, .22)][(i * 5) % 6], gloss=0.)
    for i, t in enumerate(((.34, .04, .04), (.55, .48, .36), (.10, .18, .13), (.42, .26, .08), (.06, .06, .07))): v.box((.12, TOP + .024 + i * .040, z + .02), (.56, .038, .42), 'linen', vary(t), b=.014)
    c = cell(12, .01); v.put([(-.16, TOP + .205, z + .23), (.40, TOP + .205, z + .23), (.40, TOP + .205, z - .19), (-.16, TOP + .205, z - .19)], [(0, 1, 0)] * 4, [(c[0], c[1]), (c[0] + c[2], c[1]), (c[0] + c[2], c[1] + c[3]), (c[0], c[1] + c[3])], [[0, 1, 2], [0, 2, 3]], 'wares'); [flat(v, 'mitten', (.62 + i * .13, TOP + .012, z + .05 * (i % 2)), .20, 9, 0, -math.pi / 2, .1, .02, (.5, .47, .42)) for i in range(5)]; mark(g, 'rugs', (.05, .09, .1))
def wreaths(g, v, f, w=2.7, d=2.1, **k):
    H = 2.16; S.hut(g, v, f, w, d, H, sign=13, seed=43, tint=(.56, .315, .115), roofc=(.05, .085, .055), **k); z = d / 2; q = np.random.default_rng(43)
    for i in range(9): wreath(f, v, (-w / 2 + .32 + (i % 5) * .52 - .26 * (i // 5) + .26 * (i // 5) * 2, 1.86 - .50 * (i // 5), -z + .07), .17 + .02 * (i % 2))
    for s in (-1, 1): [wreath(f, v, (s * (w / 2 + .03), 1.80 - .56 * j, -.10 + .1 * j), .20, s * math.pi / 2) for j in range(2)]
    for i in range(5): wreath_flat(f, v, (-w / 2 + .32 + i * .50, TOP + .02, z + .02), .16, [RED, (.62, .57, .46), (.60, .38, .10)][i % 3])
    for i in range(60): a = q.normal() * .4; twig(f, (-.9 + 1.8 * q.random(), .12 + .25 * q.random(), z + .30 + .14 * q.random()), (math.sin(a), .10, math.cos(a) * .4), (0, 1, .4), .5, snow=.3 * q.random())
    mark(g, 'wreaths', (0, .09, 0))
def wreath_flat(f, v, at, r, tint):
    """Lies on the counter with four candles in it"""
    with f.at(at), v.at(at): [twig(f, (r * math.sin(a), .012 + .012 * R.random(), r * math.cos(a)), (math.cos(a) + .4 * R.normal(), .12, -math.sin(a) + .4 * R.normal()), (0, 1, 0), .13, snow=.04) for a in np.linspace(0, 12.56, 34)]; [candle(v, (r * math.sin(a), .02, r * math.cos(a)), .022, .09, tint) for a in np.arange(4) * math.pi / 2 + .4]; [v.ball((r * math.sin(a), .045, r * math.cos(a)), .014, 'paint', (.42, .02, .02), 8, 6, gloss=.85) for a in np.arange(8) * math.pi / 4]

def baskets(g, v, f, w=2.6, d=2.1, **k):
    """Wicker: round ones, flat ones, one inside the other, and brooms"""
    H = 2.14; S.hut(g, v, f, w, d, H, sign=16, seed=67, tint=(.44, .24, .095), roofc=(.05, .048, .046), **k); z = d / 2; q = np.random.default_rng(67); t = lambda: vary([(1, 1, 1), (.75, .62, .5), (1.2, 1.1, .95)][int(q.integers(3))], .1)
    for y in (1.14, 1.56): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .24, .38); [prop(v, 'wicker_basket_01' if (i + int(y * 5)) % 2 else 'wicker_basket_02', (-w / 2 + .36 + i * .46, y, -z + .24), q.normal() * .3, 1.0 + .15 * q.random(), t()) for i in range(int((w - .3) / .46))]
    for i in range(4): x = -w / 2 + .34 + i * .62; [prop(v, 'wicker_basket_01', (x, TOP + .05 * j, z - .02), .1 * q.normal() + .2 * i, 1.15, t()) for j in range(1 + i % 2)]
    for i in range(6):  # hanging from the beam
        x = -w / 2 + .28 + i * .42
        if abs(x) > .3: v.tube([(x, H, z - .30), (x, H - .10, z - .30)], .003, 4, 'sack', (.45, .36, .24), caps=False); prop(v, 'wicker_basket_01', (x, H - .30, z - .36), .3 * q.normal(), .72, t(), ax=1.35)
    [prop(v, 'wooden_broom', (s * (w / 2 + .14), .0, z - .1 - .2 * j), 1.57 + .2 * j, .98, az=s * .10) for s in (-1, 1) for j in range(2)]; [prop(v, 'wicker_basket_02', (w / 2 + .42, .02 + .10 * j, z + .10), .2 * j, 1.25, t(), snow=.5 * (j == 1)) for j in range(2)]; col(g, (w / 2 + .42, .2, z + .10), (.5, .4, .4)); mark(g, 'baskets', (0, .09, 0))
SPOON = [(.0, 0), (.5, .02), (.95, .10), (1., .20), (.7, .30), (.24, .36), (.17, .45), (.16, .8), (.22, .95), (.001, 1.)]
def spoon(v, at, L=.30, tint=(.42, .26, .13), ay=0, ax=0, az=0):
    """Carved out of one piece: a bowl and a long handle with a notch"""
    with v.at(at, ay, ax, az): v.lathe([(a * L * .105, b * L) for a, b in SPOON], 12, 'hinoki', vary(tint, .15), squash=.42, gloss=.38); v.lathe([(L * .001, L * .055), (L * .06, L * .09), (L * .078, L * .19), (L * .05, L * .28), (.0005, L * .32)], 10, 'hinoki', tuple(np.array(tint) * .55), squash=.62, gloss=.3)
def spoons(g, v, f, w=2.6, d=2.1, **k):
    """Carved spoons, bowls, boards"""
    H = 2.12; S.hut(g, v, f, w, d, H, sign=17, seed=71, tint=(.56, .315, .115), roofc=(.24, .03, .025), **k); z = d / 2; q = np.random.default_rng(71); TT = [(.42, .26, .13), (.30, .17, .08), (.55, .38, .21), (.22, .115, .055)]; bowl = [(.40, 0), (.45, .06), (.80, .45), (.96, .85), (1., 1.)]
    def bw(at, r, t): 
        with v.at(at, q.random() * 6): v.lathe([(a * r, b * r * .55) for a, b in bowl], 26, 'hinoki', vary(t, .12), gloss=.42); v.lathe([(r, r * .55), (r * .95, r * .55), (r * .74, r * .28), (r * .36, r * .09), (.001, r * .07)], 26, 'hinoki', vary(tuple(np.array(t) * .82), .1), gloss=.45, hard=(1,))
    for i in range(16): spoon(v, (-w / 2 + .22 + i * .143, 1.94, -z + .06), .30 + .05 * (i % 3), TT[(i * 3) % 4], 0, math.pi, .03 * q.normal())
    v.box((0, 1.90, -z + .045), (w - .24, .05, .02), 'hinoki', (.3, .18, .09), b=.004)
    for y in (1.06, 1.36): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .18); [bw((-w / 2 + .28 + i * .29, y + .035 * j, -z + .18), .115 + .02 * q.random(), TT[int(q.integers(4))]) for i in range(int((w - .4) / .29)) for j in range(1 + i % 3)]
    for i in range(3): bw((-w / 2 + .30 + i * .36, TOP, z - .06), .15 - .012 * i, TT[i]); 
    for i in range(3):  # bundles standing in jugs
        x = .10 + i * .24; goods(v, 'jug', (x, TOP, z - .10), k=.86); [spoon(v, (x + .012 * math.cos(a), TOP + .36, z - .10 + .012 * math.sin(a)), .27, TT[int(q.integers(4))], a, math.pi + .16, 0) for a in np.arange(6) * 1.05]
    for i in range(12): spoon(v, (-w / 2 + .22 + i * .118, TOP + .014, z + .29), .27, TT[(i * 5) % 4], 0, -math.pi / 2 + .02, .03 * q.normal())
    for i in range(3): v.box((.72 + i * .05, TOP + .16, z - .12 - .0 * i), (.022, .32 - .03 * i, .22), 'hinoki', vary(TT[i]), b=.008, gloss=.3)
    for i in range(6): spoon(v, (.52 + i * .13, TOP + .016, z + .24), .22, TT[i % 4], .5 + .1 * q.normal(), -math.pi / 2 + .02); mark(g, 'spoons', (0, .09, 0))
def fruit(g, v, f, w=2.8, d=2.2, **k):
    """Apples in crates, walnuts and hazelnuts in sacks, dried rings on strings"""
    H = 2.18; S.hut(g, v, f, w, d, H, sign=18, seed=73, tint=(.50, .27, .10), roofc=(.10, .045, .03), **k); z = d / 2; q = np.random.default_rng(73); NUT = (.40, .245, .125)
    def crate(at, ay=0, kind=0, k_=.8):
        with v.at(at, ay, 0, 0, k_): slats(v, (0, 0, 0), .74, .20, .42); [prop(v, 'food_apple_01', (-.29 + .083 * (i % 8) + .010 * q.normal(), .135 + .035 * q.random() + (.03 if 0 < i // 8 < 3 else 0), -.130 + .086 * (i // 8) + .008 * q.normal()), q.random() * 6, 1.05 + .18 * q.random(), [(1, 1, 1), (.95, 1.25, .55), (1.15, .85, .6)][kind % 3], ax=q.random() * .8) for i in range(0, 32, 1 if k_ > .75 else 2)]
    for i in range(3): crate((-w / 2 + .42 + i * .70, TOP, z + .02), .05 * q.normal(), i, .80)
    for i, x in enumerate((.86, 1.16)): basket_nuts(v, (x, TOP, z + .02 - .16 * i), q, NUT if i else (.34, .17, .075), .010 if i else .014)
    for y in (1.10, 1.50, 1.84): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .19, .30)
    [jar(v, (-w / 2 + .22 + i * .125, y, -z + .2), .046, .14, [(.42, .06, .03), (.50, .26, .04), (.10, .03, .06)][(i // 3) % 3], False, (.50, .33, .11)) for y in (1.50, 1.84) for i in range(int((w - .4) / .125))]; [crate((-w / 2 + .48 + i * .75, 1.10, -z + .20), 0, i + 1, .72) for i in range(3)]
    for i in range(10):
        x = -w / 2 + .20 + i * .265
        if abs(x) > .34: v.tube([(x, H, z - .28), (x, H - .42, z - .28)], .002, 3, 'sack', (.5, .42, .3), caps=False); [v.lathe([(.034, 0), (.036, .004), (.034, .008), (.012, .008), (.012, 0)], 12, 'paint', vary((.52, .33, .13), .2), gloss=.2) if False else v.tube([(x + .024 * math.cos(a), H - .10 - .030 * j + .01 * math.sin(a + j), z - .28 + .024 * math.sin(a)) for a in np.linspace(0, 6.283, 9)], .0085, 5, 'paint', vary((.52, .33, .13), .2), caps=False) for j in range(11)]
    for s, x in ((-1, -w / 2 - .30), (1, w / 2 + .30)): sack(v, (x, 0, z - .1), .22, .46, .4, fill=False); nuts(v, (x, .40, z - .1), .19, q, NUT if s > 0 else (.34, .17, .075), .016); col(g, (x, .23, z - .1), (.42, .46, .42))
    crate((-.5, 0, z + .62), .1, 1, .95); col(g, (-.5, .15, z + .62), (.70, .30, .36)); mark(g, 'fruit', (0, .09, 0))
def tea(g, v, f, w=2.7, d=2.2, **k):
    """Mountain tea: bunches of herbs hung up to dry, paper bags, a pot that steams"""
    H = 2.13; S.hut(g, v, f, w, d, H, sign=19, seed=79, tint=(.34, .18, .09), roofc=(.05, .085, .055), **k); z = d / 2; q = np.random.default_rng(79); cloth(g, w - .1, z, (.16, .20, .13), .22, (.62, .57, .48)); HERB = [(.36, .33, .16), (.30, .22, .12), (.42, .30, .34), (.50, .44, .22), (.26, .30, .18)]
    def bunch(at, t, k_=1.):
        for i in range(17): a = q.random() * 6.283; r = .035 + .055 * q.random(); e = (at[0] + r * math.cos(a), at[1] - (.20 + .12 * q.random()) * k_, at[2] + r * math.sin(a)); v.tube([(at[0], at[1] - .05 * k_, at[2]), e], [.0016, .0010], 3, 'paint', tuple(np.array(t) * .7), caps=False); [v.ball((e[0] + .010 * q.normal(), e[1] + .016 * j, e[2] + .010 * q.normal()), (.010, .014, .010), 'paint', vary(t, .35), 4, 3, gloss=.05) for j in range(3)]
        v.tube([(at[0], at[1] + .04, at[2]), (at[0], at[1] - .07 * k_, at[2])], [.010, .013], 7, 'sack', (.42, .33, .20))
    for j, zz in enumerate((z - .28, z - .80)): v.tube([(-w / 2 + .06, H - .12, zz), (w / 2 - .06, H - .12, zz)], .008, 6, 'hinoki', (.42, .27, .13)); [bunch((x, H - .13, zz + .02 * q.normal()), HERB[int(q.integers(5))]) for x in np.arange(-w / 2 + .20, w / 2 - .1, .20) if abs(x) > .33 or j]
    for y in (1.08, 1.42): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .18); [jar(v, (-w / 2 + .22 + i * .135, y, -z + .18), .050, .15, HERB[int(q.integers(5))], False, (.42, .27, .13)) for i in range(int((w - .4) / .135))]
    for i in range(18): x, zz = -w / 2 + .22 + (i % 9) * .135, z - .10 + (i // 9) * .15; h = .15 + .02 * q.random(); v.box((x, TOP + .004 + h / 2, zz), (.085, h, .055), 'paint', vary((.47, .35, .215), .08), b=.004, gloss=.08); v.box((x, TOP + h, zz + .001), (.087, .022, .057), 'paint', vary((.36, .26, .15), .08), b=.002); v.put([(x - .026, TOP + .04, zz + .0285), (x + .026, TOP + .04, zz + .0285), (x + .026, TOP + .09, zz + .0285), (x - .026, TOP + .09, zz + .0285)], [(0, 0, 1)] * 4, [(0, 0)] * 4, [[0, 1, 2], [0, 2, 3]], 'paint', HERB[(i * 3) % 5])
    kettle(g, v, (.66, TOP + .02, z - .04), .16, .22, (.36, .22, .09), (.17, .085, .02)); [mug(v, (.94 + (i % 3) * .10, TOP + .004, z - .10 + (i // 3) * .11), full=i % 2 == 0, tint=[(.10, .22, .16), (.62, .58, .50)][i % 2]) for i in range(9)]; mark(g, 'tea', (0, .09, 0))
def nuts(v, at, r, q, tint, s): v.sheet(lambda a, b: (at[0] + r * b * np.sin(a * 6.2832), at[1] + .05 * (1 - b * b) - .006, at[2] + r * b * np.cos(a * 6.2832)), 14, 4, 'paint', tuple(np.array(tint) * .3), flip=False); [v.ball((at[0] + r * .95 * math.sqrt(i / 90) * math.cos(i * 2.4), at[1] + .05 * (1 - i / 90) + .006 * q.random(), at[2] + r * .95 * math.sqrt(i / 90) * math.sin(i * 2.4)), (s, s * .9, s * 1.12), 'hinoki', vary(tint, .25), 7, 5, gloss=.25) for i in range(90)]
def basket_nuts(v, at, q, tint, s): prop(v, 'wicker_basket_01', at, .2, .78); nuts(v, (at[0], at[1] + .055, at[2]), .105, q, tint, s)

# ---- the four that have something to do for a cat
def wool(g, v, f, w=3.0, d=2.3, **k):
    """Baba Reghina: socks and mittens on a line, piles of pullovers, skeins, a basket with balls of yarn"""
    H = 2.16; S.hut(g, v, f, w, d, H, sign=6, seed=47, tint=(.52, .285, .105), **k); z = d / 2; Y = [(.62, .57, .48), (.34, .035, .04), (.17, .155, .145), (.40, .33, .25), (.085, .12, .18), (.50, .46, .40), (.25, .17, .11)]
    for y in (1.12, 1.46, 1.80): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .20, .32); [[folded(v, (-w / 2 + .32 + i * .40, y + j * .046, -z + .20), .34, .27, Y[(i * 3 + j * (1 + i % 2) + int(y * 10)) % 7]) for j in range(3 + (i + int(y * 9)) % 3)] for i in range(int((w - .3) / .40))]
    for i in range(3): x = -w / 2 + .30 + i * .42; [folded(v, (x, TOP + j * .048, z + .0), .37, .36, Y[(i * 2 + j) % 7], j == 2 + i % 2 and i != 1) for j in range(3 + i % 2)]
    prop(v, 'wicker_basket_01', (.42, TOP, z + .02), .2, 1.2); [yarn(v, (.42 + .135 * math.sin(a) * (i > 0), TOP + .095 + .045 * (i == 0), z + .02 + .085 * math.cos(a) * (i > 0)), .046, Y[i % 7]) for i, a in enumerate(np.linspace(0, 6.3, 7))]
    for i in range(5): flat(v, ['mitten', 'sock'][i % 2], (.78 + .14 * i, TOP + .014 + .006 * (i % 2), z + .06 * (i % 2) + .02), .24, 9 if i % 3 != 1 else 10, 0, -math.pi / 2, .15 * (i % 3 - 1), .022, (.5, .47, .42), .9)
    line = [(-w / 2 + .05, H - .16, z - .05), (0, H - .21, z - .05), (w / 2 - .05, H - .16, z - .05)]; v.tube(line, .003, 5, 'sack', (.45, .36, .24), caps=False)
    for i in range(13):
        x = -w / 2 + .17 + i * .222; yy = H - .16 - .05 * (1 - (2 * x / w) ** 2)
        if abs(x - .1) < .34: continue
        t = i % 4; flat(v, 'sock' if t != 2 else 'mitten', (x, yy - .15, z - .05), .30 if t != 2 else -.24, 9 if t in (0, 2) else 10, .15 * R.normal(), 0, .05 * R.normal(), .016, (.5, .47, .42), .95, tint=(1, 1, 1) if t in (0, 2) else [(1.1, 1., .85), (1.35, .32, .32), (.45, .60, .85)][i % 3]); [v.box((x + s * .05, yy + .0, z - .045), (.008, .04, .012), 'hinoki', (.5, .34, .18), b=.002) for s in (-1, 1)]
    for i in range(3): yarn(v, (.86 + .105 * i, TOP + .045, z + .30), .044, Y[(i * 3 + 2) % 7], 7)
    for i in range(4): skein(v, (w / 2 + .05, 1.72, -.55 + i * .22), Y[(i * 2 + 1) % 7], math.pi / 2)
    g.box((w / 2 + .04, 1.90, -.22), (.04, .04, 1.0), 'hinoki', (.4, .26, .13), b=.004); mark(g, 'wool', (0, 0, 0))
def folded(v, at, w, d, tint, band=False, h=.046):
    """A pullover, folded: two thick soft layers, round at the front, a little crooked"""
    a = .05 * R.normal(); t = vary(tint); c = cell(9, .02)
    with v.at(at, a):
        for k in (0, 1):
            y0 = h * .5 * k; dx, dz = .006 * R.normal(), .006 * R.normal()
            def f(u, q): th = q * 2 * math.pi; e = np.abs(np.cos(th)) ** .50 * np.sign(np.cos(th)); s_ = np.abs(np.sin(th)) ** .50 * np.sign(np.sin(th)); r = np.clip(1 - np.abs(2 * u - 1) ** 7, 0, 1) ** .5; return dx + (u - .5) * w, y0 + h * .25 + h * .28 * s_ * (.62 + .38 * r) * (1 + .10 * np.sin(u * 14 + k)), dz + d / 2 * e * (.93 + .07 * r)
            v.sheet(f, 7, 16, 'knit', t, uv=lambda u, q: (u * w / .10, q * 2 * (d + h) / .10), flip=True)
        if band: v.sheet(lambda u, q: ((u - .5) * w * .92, h * 1.06 - .012 * np.abs(2 * u - 1) ** 5 - .010 * np.abs(2 * q - 1) ** 6, (.5 - q) * d * .88), 8, 8, 'wares', (1, 1, 1), uv=lambda u, q: (c[0] + c[2] * u, c[1] + c[3] * q), flip=True)
def yarn(v, at, r, tint, n=9, seg=18):
    """A ball of yarn: windings that cross"""
    v.ball(at, r * .93, 'knit', tuple(np.array(tint) * .6), 14, 9)
    for i in range(n): t = np.linspace(0, 6.2832, seg + 1); u = unit(np.array([math.sin(i * 1.9), .9 * math.cos(i * 2.7), math.cos(i * 1.3 + .4)])); a = unit(np.cross(u, [.3, .8, .5])); b = np.cross(u, a); [v.tube([np.array(at) + u * o * r + (a * math.cos(s) + b * math.sin(s)) * r * math.sqrt(1 - o * o) for s in t], r * .070, 3, 'knit', vary(tint, .12), caps=False) for o in (-.17, 0., .17)]
def skein(v, at, tint, ay=0, L=.36):
    """A hank of wool, twisted, hanging from a peg"""
    for s in range(5): ph = s * 1.2566; v.tube([at_(at, ay, .020 * math.cos(t * 7 + ph) * (1.0 + .4 * math.sin(t * math.pi)), -L * t + .02, .020 * math.sin(t * 7 + ph) * (1.0 + .4 * math.sin(t * math.pi)) + .035) for t in np.linspace(0, 1, 12)], .0145, 6, 'knit', vary(tint, .1))
def ginger(g, v, f, w=3.0, d=2.2, **k):
    """Smaranda: hearts on ribbons, stars in trays, a gingerbread house, parcels waiting for their ribbon"""
    H = 2.14; S.hut(g, v, f, w, d, H, sign=4, seed=53, tint=(.60, .345, .135), lamp=1.15, **k); z = d / 2; q = np.random.default_rng(53); cloth(g, w - .1, z, (.56, .51, .42), .22, (.34, .02, .024)); g.box((0, 1.50, -z + .055), (w - .2, 1.15, .012), 'linen', (.30, .028, .030), b=0)
    for y in (1.06, 1.40, 1.76):
        shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .17)
        for i in range(int((w - .3) / .20)): kd = ['heart', 'star', 'heart', 'house'][(i + int(y * 10)) % 4]; flat(v, kd, (-w / 2 + .24 + i * .20, y + .088, -z + .15), .17 + .02 * q.random(), dict(heart=(i // 2) % 2, star=2, house=3)[kd], .1 * q.normal(), -.18)
    for i in range(17):  # on ribbons from the beam
        x = -w / 2 + .16 + i * .168; r = .12 + .07 * q.random(); y = H - .16 - .22 * q.random()
        if abs(x + .05) < .36: continue
        flat(v, 'heart', (x, y - r / 2, z - .02 - .05 * (i % 2)), r, i % 2, .35 * q.normal(), 0, .06 * q.normal()); ribbon(v, (x, y - r * .18, z - .02 - .05 * (i % 2)), (x, H + .0, z - .02 - .05 * (i % 2)), .012)
    for tx in (-1.05, -.52):  # trays
        v.box((tx, TOP + .012, z + .02), (.48, .012, .46), 'hinoki', (.44, .28, .14), b=.003); [v.box((tx, TOP + .022, z + .02 + s * .225), (.48, .03, .012), 'hinoki', (.44, .28, .14), b=.003) for s in (-1, 1)]
        for i in range(9): kd = 'star' if tx < -.8 else 'heart'; [flat(v, kd, (tx - .15 + (i % 3) * .15, TOP + .026 + .0135 * j, z - .13 + (i // 3) * .15), .135, 2 if kd == 'star' else (i + j) % 2, .3 * q.normal() , -math.pi / 2, 0) for j in range(1 + int(q.integers(3)))]
    house(v, (1.18, TOP + .006, z - .04), .9, -.35); mark(g, 'ginger', (0, 0, 0)); mark(g, 'smaranda', (.06, .09, .44)); [parcel(v, (.62 + .20 * (i % 2), TOP + .006 + .062 * (i // 2), z - .16), .3 * q.normal(), False) for i in range(5)]
def parcel(v, at, ay=0, tied=True, k=1., tint=(.44, .31, .185)):
    """Brown paper, folded, with a red string"""
    with v.at(at, ay, 0, 0, k):
        v.box((0, .030, 0), (.17, .060, .12), 'paint', vary(tint, .06), b=.006, gloss=.12); [v.put([(s * .0855, .003, -.055), (s * .0855, .003, .055), (s * .0855, .040, 0)], [(s, 0, 0)] * 3, [(0, 0), (.1, 0), (.05, .1)], [[0, 1, 2][::-s]], 'paint', tuple(np.array(tint) * .82)) for s in (-1, 1)]
        if tied: v.box((0, .0305, 0), (.006, .064, .124), 'paint', RED, b=.001); v.box((0, .0305, 0), (.174, .064, .006), 'paint', RED, b=.001); [v.tube([(0, .063, 0), (s * .022, .078, .012), (s * .036, .070, .004), (s * .018, .064, 0)], .0025, 5, 'paint', RED) for s in (-1, 1)]
def house(v, at, k=1., ay=0):
    """A gingerbread house with a roof of icing"""
    c = lambda i: cell(i, .02); w, d, h, r = .13, .15, .13, .10
    with v.at(at, ay, 0, 0, k):
        for s in (-1, 1): q = c(3); v.put([(-w, 0, s * d), (w, 0, s * d), (w, h, s * d), (0, h + r, s * d), (-w, h, s * d)], [(0, 0, s)] * 5, [(q[0] + q[2] * a, q[1] + q[3] * b) for a, b in ((.12, .02), (.88, .02), (.88, .52), (.5, .98), (.12, .52))], [t[::s] for t in ([0, 1, 2], [0, 2, 4], [4, 2, 3])], 'wares', gloss=.1)
        for s in (-1, 1): v.box((s * w, h / 2, 0), (.012, h, 2 * d), 'paint', BREAD, b=.002); a = np.array([s * (w + .035), h - .028, 0]); b = np.array([0, h + r + .012, 0]); v.beam(tuple((a + b) / 2 - [0, 0, d + .03]), tuple((a + b) / 2 + [0, 0, d + .03]), math.dist(a, b), .012, 'paint', BREAD, roll=-s * math.atan2(r + .04, w + .035)); [v.ball((s * (w + .035) * (1 - t) + 0, h - .012 + (r + .034) * t, zz), (.019, .007, .019), 'paint', (.62, .60, .56), 8, 5, gloss=.3) for t in (.12, .37, .62, .87) for zz in np.linspace(-d, d, 8)]
        [v.ball((s * (w + .03) * (1 - t), h - .020 + (r + .03) * t, d + .03), .011, 'paint', (.7, .68, .64), 8, 6, gloss=.3) for s in (-1, 1) for t in np.linspace(0, 1, 7)]; v.box((0, -.004, 0), (.42, .008, .46), 'hinoki', (.44, .28, .14), b=.002); v.box((.07, h + r - .01, -.05), (.035, .09, .035), 'paint', BREAD, b=.003)
def cheese(g, v, f, w=3.0, d=2.3, **k):
    """Bade Ion: wheels and halves, smoked ones with a pattern, cheese in fir bark, milk cans, straw for the dog"""
    H = 2.18; S.hut(g, v, f, w, d, H, sign=7, seed=59, tint=(.44, .24, .095), roofc=(.075, .05, .035), **k); z = d / 2; q = np.random.default_rng(59)
    for y in (1.10, 1.44, 1.80): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .20, .34); [[wheel(v, (-w / 2 + .30 + i * .33 + .01 * q.normal(), y + j * .088, -z + .20), .135 + .012 * q.random(), .085, j == 0 and q.random() < .2) for j in range(1 + int(q.integers(2)) + (y > 1.7))] for i in range(int((w - .3) / .33))]
    for i, x in enumerate((-1.22, -.86, -.50)): wheel(v, (x, TOP, z + .0), .150, .095, i == 1); i != 1 and wheel(v, (x + .01, TOP + .096, z), .140, .090, i == 2)
    v.box((-.05, TOP + .012, z + .02), (.46, .024, .30), 'hinoki', (.44, .28, .14), b=.006, gloss=.3); wedge(v, (-.13, TOP + .024, z + .10), .14, .085, .8); [v.box((.06 + .035 * i, TOP + .040, z + .05), (.028, .030, .09), 'paint', (.80, .72, .50), b=.004, gloss=.3) for i in range(4)]; v.box((.02, TOP + .030, z + .15), (.20, .004, .028), 'iron', (.42, .42, .42), b=.001, gloss=.85); v.box((-.12, TOP + .033, z + .15), (.10, .016, .024), 'dark', (.12, .07, .05), b=.004)
    for i in range(12): 
        with v.at((.34 + (i % 4) * .135, TOP + (.05 if i > 7 else 0) * 0, z - .13 + (i // 4) * .135), i): c = cell(8, .02); v.lathe([(.050, 0), (.058, .008), (.058, .040), (.050, .048), (.001, .049)], 20, 'wares', (1, 1, 1), uv='flat', cell=c, gloss=.42)
    for i in range(6):  # cheese in fir bark, a dark roll sewn up with white twine
        with v.at((.98 + (i % 3) * .15, TOP, z - .10 + (i // 3) * .17), .5 * q.normal()):
            v.lathe([(.049, 0), (.054, .004), (.055, .08), (.053, .16), (.048, .162)], 14, 'dark', vary((.105, .058, .036), .25)); v.lathe([(.048, .157), (.03, .165), (.001, .167)], 14, 'wares', (1, 1, 1), uv='flat', cell=cell(7))
            at = lambda a, y, r=.0565: (r * math.sin(a), y, r * math.cos(a)); tw = (.66, .60, .48)
            [v.tube([at(-.17, y), at(0, y + .008, .059), at(.17, y + .016)], .0016, 4, 'linen', tw, caps=False) for y in np.arange(.012, .145, .021)]; [v.tube([at(t, .146), at(t + .06, .163, .054), at(t + .12, .1655, .043)], .0015, 4, 'linen', tw, caps=False) for t in np.arange(0, 6.2, .42)]
    for i in range(9):
        x = -w / 2 + .22 + i * .32
        if abs(x) < .36: continue
        v.tube([(x, H, z - .28), (x, H - .16, z - .28)], .003, 4, 'sack', (.45, .36, .24), caps=False); v.ball((x, H - .27, z - .28), (.062, .115, .062), 'wares', (1, 1, 1), 14, 10, cell=cell(6), gloss=.25); v.lathe([(.022, 0), (.028, .01), (.022, .02)], 10, 'sack', (.45, .36, .24)) if False else None
    [(prop(v, 'metal_jug', (x_, 0, zz), a, 1.7, snow=.4), col(g, (x_, .25, zz), (.32, .5, .32))) for x_, zz, a in ((w / 2 + .30, z - .2, .3), (w / 2 + .34, z - .62, 1.4))]; mark(g, 'cheese', (0, 0, 0)); mark(g, 'ion', (-.02, .09, .50))
def wheel(v, at, r, h, cut=False):
    c, e = cell(6, .02), cell(7, .02)
    with v.at(at, R.random() * 6):
        a = (0, 2 * math.pi) if not cut else (.5, 2 * math.pi - .5); v.lathe([(r * .90, 0), (r * .99, h * .14), (r, h * .5), (r * .99, h * .86), (r * .90, h)], 26, 'wares', vary((1, 1, 1), .12), uv=(1, 1), arc=a, cell=c, gloss=.28); v.lathe([(r * .90, h), (.001, h * 1.0)], 26, 'wares', (1, 1, 1), uv='flat', arc=a, cell=c, gloss=.25)
        if cut: [v.put([(0, 0, 0), (r * .92 * math.sin(t), 0, r * .92 * math.cos(t)), (r * .99 * math.sin(t), h * .5, r * .99 * math.cos(t)), (r * .92 * math.sin(t), h, r * .92 * math.cos(t)), (0, h, 0)], [(-math.cos(t) * s, 0, math.sin(t) * s)] * 5, [(e[0], e[1]), (e[0] + e[2], e[1]), (e[0] + e[2], e[1] + e[3] * .35), (e[0] + e[2], e[1] + e[3] * .7), (e[0], e[1] + e[3] * .7)], [x[::s] for x in ([0, 1, 2], [0, 2, 4], [2, 3, 4])], 'wares', gloss=.35) for t, s in ((.5, 1), (2 * math.pi - .5, -1))]
def wedge(v, at, r, h, a):
    e, c = cell(7, .02), cell(6, .02)
    with v.at(at): v.lathe([(r, 0), (r, h)], 10, 'wares', (1, 1, 1), uv=(1, 1), arc=(0, a), cell=c); v.put([(0, h, 0)] + [(r * math.sin(t), h, r * math.cos(t)) for t in np.linspace(0, a, 9)], [(0, 1, 0)] * 10, [(c[0], c[1])] + [(c[0] + c[2] * math.sin(t), c[1] + c[3] * math.cos(t)) for t in np.linspace(0, a, 9)], [[0, i, i + 1] for i in range(1, 9)], 'wares'); [v.put([(0, 0, 0), (r * math.sin(t), 0, r * math.cos(t)), (r * math.sin(t), h, r * math.cos(t)), (0, h, 0)], [(math.cos(t) * s, 0, -math.sin(t) * s)] * 4, [(e[0], e[1]), (e[0] + e[2], e[1]), (e[0] + e[2], e[1] + e[3] * .6), (e[0], e[1] + e[3] * .6)], [x[::s] for x in ([0, 1, 2], [0, 2, 3])], 'wares', gloss=.35) for t, s in ((0, -1), (a, 1))]
def turned(v, at, prof, h, r, tint, ay=0, gloss=.55, seg=14):
    with v.at(at, ay): v.lathe([(a * r, b * h) for a, b in prof], seg, 'paint', vary(tint, .1), gloss=gloss)
def toptoy(v, at, r=.035, lean=0., ay=0, pic=True):
    """A spinning top, turned and painted"""
    with v.at(at, ay, 0, lean): v.lathe([(.0004, 0), (r * .10, r * .16), (r * .55, r * .50), (r, r * 1.02), (r * .97, r * 1.18), (r * .62, r * 1.34), (r * .16, r * 1.42)], 22, 'wares', (1, 1, 1), uv=(1, 1), cell=cell(13), gloss=.6); v.lathe([(r * .15, r * 1.40), (r * .11, r * 1.7), (r * .13, r * 2.2), (r * .15, r * 2.3), (.0004, r * 2.36)], 10, 'hinoki', (.42, .27, .13), gloss=.4)
def beast(v, at, k=1., tint=(.46, .30, .15), ay=0, kind='horse', legs=(.36, .24, .13)):
    """Small carved animals: a horse on wheels, a sheep"""
    with v.at(at, ay, 0, 0, k):
        if kind == 'horse':
            v.ball((0, .085, 0), (.022, .026, .052), 'hinoki', tint, 14, 10, gloss=.45); v.tube([(0, .095, .038), (0, .125, .056), (0, .152, .064)], [.020, .015, .013], 10, 'hinoki', tint, gloss=.45); v.tube([(0, .150, .056), (0, .148, .080), (0, .138, .100)], [.013, .012, .008], 10, 'hinoki', tint, gloss=.45); [v.lathe([(.004, 0), (.001, .014)], 6, 'hinoki', tint) if False else v.tube([(s * .008, .158, .058), (s * .009, .174, .056)], [.005, .001], 5, 'hinoki', tint) for s in (-1, 1)]
            [v.tube([(s * .013, .075, zz), (s * .014, .020, zz + .004)], [.009, .006], 7, 'hinoki', tint, gloss=.45) for s in (-1, 1) for zz in (-.034, .034)]; v.box((0, .014, 0), (.050, .010, .115), 'paint', (.34, .035, .035), b=.002, gloss=.6); [v.tube([(s * .026, .012, zz), (s * .034, .012, zz)], .012, 12, 'paint', (.50, .34, .06), gloss=.6) for s in (-1, 1) for zz in (-.042, .042)]; v.tube([(0, .150, .046), (0, .120, .028), (0, .100, .022)], [.006, .009, .004], 6, 'paint', (.10, .06, .04)); v.tube([(0, .098, -.048), (0, .085, -.066), (0, .055, -.068)], [.005, .009, .002], 6, 'paint', (.10, .06, .04))
        else:
            v.ball((0, .072, 0), (.034, .034, .050), 'hinoki', tint, 14, 10, gloss=.4); v.ball((0, .090, .056), (.014, .015, .022), 'hinoki', legs, 10, 8, gloss=.4); [v.tube([(s * .012, .096, .046), (s * .028, .092, .046)], [.006, .003], 5, 'hinoki', legs) for s in (-1, 1)]; [v.tube([(s * .017, .055, zz), (s * .018, 0, zz)], [.008, .007], 7, 'hinoki', legs, gloss=.4) for s in (-1, 1) for zz in (-.026, .026)]
def train(v, at, ay=0, k=1.):
    with v.at(at, ay, 0, 0, k):
        for j, t in enumerate(((.34, .035, .035), (.08, .20, .36), (.52, .36, .06), (.09, .24, .13))):
            z0 = -j * .115; v.box((0, .026, z0), (.055, .014, .098), 'hinoki', (.44, .28, .14), b=.003); [v.tube([(s * .028, .016, z0 + zz), (s * .036, .016, z0 + zz)], .016, 12, 'paint', (.34, .035, .035) if j else (.05, .05, .05), gloss=.6) for s in (-1, 1) for zz in (-.030, .030)]
            if j == 0: v.tube([(0, .058, -.012), (0, .058, .048)], .022, 14, 'paint', t, gloss=.6); v.box((0, .066, -.030), (.050, .066, .036), 'paint', (.08, .20, .36), b=.003, gloss=.6); v.lathe([(.008, 0), (.007, .02), (.012, .034), (.001, .034)], 10, 'paint', (.05, .05, .05)) if False else v.tube([(0, .076, .034), (0, .104, .034)], [.007, .011], 9, 'paint', (.05, .05, .05))
            else: v.box((0, .050, z0), (.050, .034, .088), 'paint', t, b=.004, gloss=.6)
def car(v, at, tint, ay=0, k=1.):
    """A little wooden car: a sawn body, a cabin, four turned wheels"""
    with v.at(at, ay, 0, 0, k): v.box((0, .030, 0), (.048, .026, .112), 'paint', vary(tint), b=.007, gloss=.55); v.box((0, .053, -.010), (.042, .028, .054), 'hinoki', (.50, .33, .16), b=.009, gloss=.4); [v.tube([(s * .023, .017, zz), (s * .034, .017, zz)], .017, 12, 'hinoki', (.30, .18, .08), gloss=.45) for s in (-1, 1) for zz in (-.034, .034)]
def plane(v, at, tint, ay=0, k=1., roll=0.):
    """A wooden biplane on two threads"""
    with v.at(at, ay, .06, roll, k):
        v.tube([(0, 0, -.115), (0, .002, -.02), (0, 0, .070)], [.010, .020, .021], 10, 'hinoki', (.50, .33, .16), gloss=.4); v.tube([(0, 0, .070), (0, 0, .084)], [.024, .018], 12, 'paint', vary(tint), gloss=.55); v.box((0, 0, .091), (.110, .012, .004), 'hinoki', (.36, .22, .10), b=.002)
        for y in (-.020, .046): v.box((0, y, .030), (.290, .006, .052), 'paint', vary(tint), b=.003, gloss=.55)
        [v.tube([(s * .100, -.018, zz), (s * .100, .044, zz)], .0028, 5, 'hinoki', (.44, .28, .14)) for s in (-1, 1) for zz in (.014, .046)]; v.box((0, .006, -.108), (.100, .005, .034), 'paint', vary(tint), b=.002, gloss=.55); v.box((0, .028, -.110), (.005, .042, .032), 'paint', vary(tint), b=.002, gloss=.55); [v.tube([(s * .026, -.018, .034), (s * .034, -.046, .038)], .003, 5, 'iron', (.1, .1, .1)) for s in (-1, 1)]; [v.tube([(s * .030, -.050, .038), (s * .040, -.050, .038)], .015, 10, 'paint', (.06, .05, .05), gloss=.4) for s in (-1, 1)]
def rings(v, at, k=1., C=()):
    """Rings on a peg, large ones below"""
    with v.at(at, 0, 0, 0, k): v.lathe([(.050, 0), (.050, .010), (.001, .011)], 18, 'hinoki', (.46, .30, .14)); y = .011; [v.lathe([(.012, y + .017 * i), (r_ * .8, y + .017 * i), (r_, y + .017 * i + .0085), (r_ * .8, y + .017 * i + .017), (.012, y + .017 * i + .017)], 18, 'paint', vary(C[i % len(C)]), gloss=.6) for i, r_ in enumerate((.044, .039, .034, .029, .024))]; v.ball((0, y + .017 * 5 + .012, 0), .015, 'paint', vary(C[0]), 12, 8, gloss=.6)
DOLL = [(.55, 0), (.72, .02), (.80, .25), (.62, .55), (.34, .63), (.44, .72), (.46, .82), (.34, .93), (.001, .97)]
def toys(g, v, f, w=3.0, d=2.2, **k):
    """Matei: tops, horses, trains, dolls and blocks, and a board in the middle where a top can spin"""
    H = 2.16; S.hut(g, v, f, w, d, H, sign=9, seed=61, tint=(.62, .37, .15), roofc=(.09, .16, .20), **k); z = d / 2; q = np.random.default_rng(61); C = [(.34, .035, .035), (.08, .20, .36), (.52, .36, .06), (.09, .24, .13), (.60, .56, .48)]
    for y in (1.08, 1.42, 1.78): shelf(g, -w / 2 + .12, w / 2 - .12, y, -z + .18, .30)
    for i in range(12): turned(v, (-w / 2 + .24 + i * .225, 1.78, -z + .18), DOLL, .15 + .05 * q.random(), .046, C[i % 5]); turned(v, (-w / 2 + .24 + i * .225, 1.78 + .118, -z + .18), [(.001, 0), (.7, .3), (.72, .6), (.4, .95), (.001, 1)], .035, .026, (.62, .44, .28)) if False else None
    [beast(v, (-w / 2 + .28 + i * .30, 1.42, -z + .20), 1.35, [(.46, .30, .15), (.30, .17, .08), (.58, .42, .24)][i % 3], .9 + .3 * q.normal(), 'horse' if i % 3 != 1 else 'sheep') for i in range(int((w - .4) / .30))]; [train(v, (-w / 2 + .72 + i * 1.0, 1.08, -z + .20), math.pi / 2, 1.5) for i in range(3)] if w > 2.9 else None
    for i in range(3): [v.box((-w / 2 + .30 + (i + .5 * (j % 2)) * .062, TOP + .029 + (j // 2) * .058, z - .14 + (j % 2) * .06), (.055, .055, .055), 'paint', vary(C[(i + j) % 5]), b=.004, gloss=.5) for j in range(4)]
    train(v, (-w / 2 + .44, TOP, z + .19), math.pi / 2, 1.15); [toptoy(v, (-w / 2 + .62 + (i % 4) * .092, TOP + .030, z - .12 + (i // 4) * .10), .034, 1.13, q.random() * 6) for i in range(8)]
    # the board for the top: a round one with a low rim
    with v.at((.18, TOP, z - .14)): v.lathe([(.205, 0), (.222, .006), (.222, .028), (.211, .032), (.203, .018), (.001, .010)], 44, 'hinoki', (.40, .245, .115), hard=(1, 2, 4), gloss=.62)
    [beast(v, (.66 + .145 * i, TOP, z - .10 + .02 * (i % 2)), 1.1, [(.46, .30, .15), (.58, .42, .24)][i % 2], .4 + .2 * i, 'sheep' if i == 2 else 'horse') for i in range(5)]; prop(v, 'wicker_basket_01', (.92, TOP, z + .19), .2, .72); [turned(v, (.92 + .12 * (q.random() - .5), TOP + .055 + .03 * q.random(), z + .19 + .09 * (q.random() - .5)), [(.001, 0), (.8, .3), (1, .5), (.8, .8), (.001, 1)], .035, .020, C[i % 5]) for i in range(20)]
    [turned(v, (1.22 + .10 * (i % 2), TOP, z + .08 + .10 * (i // 2)), DOLL, .16, .045, C[(i + 2) % 5]) for i in range(4)]; mark(g, 'toys', (0, 0, 0))
    # in front, along the edge, what small hands reach for. The middle stays free: there she sits
    for i, x in enumerate((-1.36, -1.20, -1.03, -.60, -.46)): car(v, (x, TOP, z + (.31 if i < 3 else .27)), C[(i * 2 + 1) % 5], 1.2 + .2 * q.normal(), 1.05)
    for i, x in enumerate((-1.38, -1.25)): rings(v, (x, TOP, z + .02 + .11 * i), 1.05, C[i:] + C[:i])
    for i, x in enumerate((1.12, 1.27, 1.40)): car(v, (x, TOP, z + .31), C[(i * 3) % 5], 1.5 + .3 * q.normal(), 1.05)
    for i, (x, yy, a) in enumerate(((-1.16, .42, .5), (-.62, .32, -.4), (.72, .33, .7), (1.20, .43, -.3))): plane(v, (x, H - yy, z - .02), [(.56, .38, .05), (.40, .035, .03), (.08, .22, .38), (.10, .27, .14)][i], a, 1.15, .10 * (-1) ** i); [v.tube([(x + s * .09, H - .02, z - .02), (x + s * .09 * math.cos(a), H - yy + .05, z - .02 - s * .09 * math.sin(a))], .0009, 3, 'paint', (.5, .45, .35), caps=False) for s in (-1, 1)]
    mark(g, 'disc', (.18, TOP + .010, z - .14)); mark(g, 'matei', (.18, .09, .42))
    for i in range(7): x = -w / 2 + .3 + i * .40; abs(x - .1) > .35 and i % 2 == 0 and (v.tube([(x, H, z - .26), (x, H - .22, z - .26)], .0012, 3, 'paint', (.5, .45, .35), caps=False), bird(v, (x, H - .25, z - .26), C[i % 5], q.random() * 6))
def bird(v, at, tint, ay=0, k=1.):
    with v.at(at, ay, 0, 0, k): v.ball((0, 0, 0), (.020, .019, .042), 'paint', vary(tint), 12, 8, gloss=.5); v.ball((0, .016, .036), .015, 'paint', vary(tint), 10, 7, gloss=.5); v.tube([(0, .014, .048), (0, .012, .062)], [.004, .0004], 5, 'paint', (.5, .33, .06)); v.box((0, .004, -.056), (.022, .003, .040), 'hinoki', (.5, .34, .18), b=.001); [v.sheet(lambda a, b: (s * (.018 + .055 * a), .010 + .020 * a, -.022 + .040 * b * (1 - .4 * a) + .0 * a), 3, 1, 'hinoki', (.52, .36, .2), both=True) for s in (-1, 1)]
