# The whole square: which house stands where. near: the corner by the Council Tower, far: the rest, simpler.
import math, numpy as np
from geo import Geo, R, noise, frame, LAY, unit
import town as T
def turn(a, b, c): p, q = np.subtract(b, a), np.subtract(c, b); return math.tan(math.atan2(-(p[0] * q[1] - p[1] * q[0]), p @ q) / 2)  # how much a roof is cut where a front turns the corner
CREAM, ORANGE, WHITE, YELLOW, OCHRE = (.80, .72, .55), (.78, .46, .22), (.80, .78, .72), (.80, .60, .28), (.72, .55, .30)
A0, A1, A2, A3 = (40.6, -42.6), (57., -46.1), (64.1, -50.7), (71., -54.4)

def tower(g):
    """The Council Tower: five storeys, each a little narrower, a cornice of tiles between them, a dial on each side, a dark dome"""
    a, b = np.array(A2), np.array(A3); ay = -math.atan2(*(b - a)[::-1]); w0 = 7.9; m = (a + b) / 2; out = np.array([-(b - a)[1], (b - a)[0]]) / np.hypot(*(b - a)); c = m - out * w0 / 2
    with g.at((c[0], 0, c[1]), ay):
        H = [0, 13.2, 17.6, 22., 26.4, 31.2, 35.6]; ws = [w0, 7.5, 7.25, 7.0, 6.8, 6.6]
        for k in range(6):
            w, y0, y1 = ws[k], H[k], H[k + 1]
            for side in range(4):
                with g.at((0, 0, 0), side * math.pi / 2), g.at((-w / 2, 0, w / 2)):
                    hs = []
                    if k == 0 and side in (0, 2): hs = [(w / 2 - 1.45, w / 2 + 1.45, 0, 3.9, 1.45)]
                    if k == 0 and side == 0: hs.append((w / 2 + 1.2, w / 2 + 1.8, 8.6, 9.9, 0))
                    if k in (1, 2, 3): hs = [(w / 2 - .14, w / 2 + .14, (y0 + y1) / 2 - .5, (y0 + y1) / 2 + .4, 0)]
                    if k == 5: hs = [(w / 2 - .62, w / 2 + .62, y0 + .9, y0 + 3.5, .62)]
                    T.skin(g, w, y0, y1, hs, 'plaster', (.80, .77, .69))
                    for h in hs:
                        if h[2] > 0: T.reveal(g, h, .35, 'plaster', (.70, .67, .6)); g.sheet(lambda u, v: (h[0] + (h[1] - h[0]) * u, h[2] + (h[3] - h[2]) * v, np.full_like(u, -.33)), 1, 1, 'paint', (.02, .02, .022), gloss=.8)
                    if k == 5: T.casing(g, w / 2, y0 + .9, 1.24, 2.0, .10, (.74, .55, .33), out=.03, sill=False)
                    if k: g.box((w / 2, y0 + .04, -.05), (ws[k - 1] + .16, .16, .34), 'plaster', (.70, .52, .34), b=.03); g.cap((w / 2, y0 + .11, .03), ws[k - 1] + .1, .16, .06, n=(30, 4))
                    if k == 4: dial(g, w / 2, y0 + 2.4, .02)
        w = ws[-1]; y = H[-1]; g.box((0, y + .18, 0), (w + .5, .36, w + .5), 'plaster', (.74, .60, .44), b=.08)
        ov = .55; W2 = w / 2 + ov; r = lambda s: [(-W2, y + .30, W2), (W2, y + .30, W2)]
        for side in range(4):
            with g.at((0, 0, 0), side * math.pi / 2): g.sheet(lambda u, v: ((2 * u - 1) * (W2 * (1 - v) + 2.35 * v), y + .3 + 1.35 * v ** 1.25, W2 * (1 - v) + 2.35 * v), 14, 5, 'dark', (.13, .13, .14), snow=.62)
        prof = [(2.5, 1.45), (2.55, 1.7), (3.05, 2.2), (3.25, 2.9), (3.05, 3.7), (2.35, 4.5), (1.3, 5.1), (.55, 5.5), (.32, 5.9), (.30, 6.3), (.42, 6.42), (.18, 6.6), (.10, 7.0)]
        with g.at((0, y, 0), math.pi / 8): g.lathe(prof, 32, 'iron', (.10, .105, .115), gloss=.35, snow=.40)
        g.ball((0, y + 7.25, 0), .30, 'iron', (.35, .27, .12), gloss=.6); g.tube([(0, y + 7.4, 0), (0, y + 9.2, 0)], [.035, .02], 6, 'iron', (.1, .1, .1)); g.sheet(lambda u, v: (.05 + .95 * u, y + 8.45 + (.5 - .2 * u) * v + .06 * np.sin(u * 6), 0 * u + .05 * np.sin(u * 5)), 8, 2, 'iron', (.2, .16, .08), both=True)
        # the two thick feet with their little tiled roofs
        for x, d, h in ((-w0 / 2 + .75, 1.5, 9.4), (w0 / 2 - .55, 1.1, 8.2)):
            with g.at((x, 0, w0 / 2)):
                g.box((0, h * .32, d * .5), (1.5, h * .64, d), 'plaster', (.79, .76, .68), b=.03, skip='zy'); g.box((0, h * .5, d * .27), (1.3, h, d * .54), 'plaster', (.79, .76, .68), b=.03, skip='zy')
                for yy, z0, z1 in ((h * .64, d + .14, d * .5), (h, d * .54 + .14, 0)): g.sheet(lambda u, v: ((u - .5) * 1.66, yy - .06 + .75 * v, z0 + (z1 - z0) * v), 6, 5, 'tile', (.50, .26, .16), snow=.42); g.sheet(lambda u, v: ((u - .5) * 1.66, yy - .06 - .09 * v, np.full_like(u, z0)), 6, 1, 'tile', (.50, .26, .16)); [g.poly([(sx * .75, yy, z1), (sx * .75, yy, z0 - .14), (sx * .75, yy + .72, z1)][::sx], 'plaster', (.79, .76, .68)) for sx in (-1, 1)]
        g.sheet(lambda u, v: ((u - .5) * 4.2, 4.55 + .45 * v, w0 / 2 + .42 * (1 - v)), 8, 3, 'tile', (.50, .26, .16), snow=.4)
    W = T.Wall(g, A2, A3)
    with W:
        L = W.L; T.arcade(g, W, L / 2 - 1.45, L / 2 + 1.45, 3.9, 1.45, w0, (.80, .62, .38), k=1.3); T.flood(W, [1.9, L - 1.7], 5.5, z=2.4, colour=(1., .74, .46), cone=.85); T.arched(g, L / 2 - 1.45, L / 2 + 1.45, 3.9, 1.45, 'plaster', (.74, .66, .52), t=.24, out=.07); [T.anchor(g, x, y, 1.15) for x in (2.35, L - 2.2) for y in (6.4, 10.6)]; T.flood(W, [L / 2], 10, z=5.5, y=3.2, colour=(1., .78, .52), cone=.5, up=2.6)
def dial(g, x, y, z, r=1.45):
    g.lathe if 0 else None
    with g.at((x, y, z), 0, math.pi / 2): g.lathe([(r + .16, 0), (r + .16, .07), (r + .02, .08), (r, .05)], 40, 'plaster', (.35, .33, .28), hard=(1, 2)); g.lathe([(r, .05), (0.001, .05)], 40, 'paint', (.42, .58, .55), emit=.10); g.lathe([(r * .66, .055), (r * .64, .055)], 40, 'paint', (.08, .09, .09))
    for i in range(12):
        a = i * math.pi / 6; q = [np.array([math.sin(a), math.cos(a)]) * r * k for k in (.68, .95)]; g.beam((x + q[0][0], y + q[0][1], z + .06), (x + q[1][0], y + q[1][1], z + .06), .11 if i % 3 else .17, .012, 'paint', (.06, .07, .07), b=.001)
    for a, l, w in ((-.62, .52, .10), (2.35, .86, .07)): g.beam((x, y, z + .085), (x + math.sin(a) * r * l, y + math.cos(a) * r * l, z + .085), w, .015, 'paint', (.05, .05, .05), b=.001)

def corner(g):
    """House number 1 with the eyes, the tower, the yellow house beside it, the end of the parish house"""
    W = T.Wall(g, A0, A1); L = W.L; ar = [(1.3, 4.5, 0, 3.0, 1.2), (5.7, 9.3, 0, 3.1, 1.3), (10.6, 14.2, 0, 3.1, 1.3)]
    T.front(g, A0, A1, 6.9, [(4.35, 1.35, .95, 2.9, 0)], CREAM, base=(.75, .62), doors=[(a, b, 0, t, r) for a, b, _, t, r in ar], roofs=dict(run=6.4, rise=8.2, eyes=(4.2, 11.9), x0=-.2, tint=(.30, .20, .16), snow=.52), seed=1, lit=.4, floodp=1.1, floods=False)
    with W:
        for i, (a, b, _, t, r) in enumerate(ar): T.arcade(g, W, a, b, t, r, 3.6, (.82, .60, .34), k=.8, back=True, win=((a + b) / 2 - .75, (a + b) / 2 + .75, .75, 2.25)); T.window(g, (a + b) / 2, .75, 1.5, 1.5, lit=1.1, d=3.72, panes=(3, 2))
        T.flood(W, [.75, 5.1, 9.95, L - 1.2], 1.25); [T.floodlamp(g, x) for x in (.75, 5.1, 9.95, L - 1.2)]; [T.walllamp(g, W, x, 3.35) for x in (5.1, 9.95)]; [T.anchor(g, x, 6.05, .8, False) for x in (2.9, 8.7, 14.5)]; T.chimney(g, 8.4, 13.0, -4.2, h=2.0); T.chimney(g, 14.6, 12.2, -3.6, w=.55, h=1.7)
    W2 = T.front(g, A1, A2, 7.0, [(4.4, 1.35, .95, 3.1, 0)], ORANGE, base=(.6, .55), doors=[(3.0, 6.6, 0, 3.4, 1.5)], roofs=dict(run=6.0, rise=8.0, eyes=(4.3,), x0=-.3, tint=(.31, .20, .155), snow=.48), seed=2, lit=.5, floods=False)
    with W2: T.arcade(g, W2, 3.0, 6.6, 3.4, 1.5, 5.0, (.86, .52, .24), k=1.1, back=True); T.flood(W2, [1.4, 7.6], 1.2); T.walllamp(g, W2, 1.9, 3.3); T.anchor(g, 7.3, 5.95, .8, False); [T.floodlamp(g, x) for x in (1.4, 7.6)]
    tower(g)
    Y0, Y1, Y2, Y3 = (71.6, -53.6), (75.2, -48.2), (80.4, -50.8), (92., -58.)
    r = dict(run=2.0, rise=3.4, layer='tile', tint=(.46, .22, .15), snow=.42, over=.35)
    h1, h2 = turn(Y0, Y1, Y2), turn(Y1, Y2, Y3); T.front(g, Y0, Y1, 7.4, [(1.0, 2.1, 1.35, 3.0, 0), (4.6, 1.7, 1.0, 3.0, 0)], YELLOW, roofs=dict(r, hip=(0, h1)), quoin=(.84, .76, .60), seed=4, lit=.6); T.front(g, Y1, Y2, 7.4, [(1.0, 2.1, 1.35, 2.6, 0), (4.6, 1.7, 1.0, 2.6, 0)], YELLOW, roofs=dict(r, hip=(h1, h2)), quoin=(.84, .76, .60), seed=5, lit=.7); T.front(g, Y2, Y3, 7.4, [(1.0, 2.1, 1.35, 2.7, 0), (4.6, 1.7, 1.0, 2.7, 0)], YELLOW, roofs=dict(r, hip=(h2, 0)), seed=6, lit=.5)
    for (a, b), hp in (((Y0, Y1), (0, h1)), ((Y1, Y2), (h1, h2)), ((Y2, Y3), (h2, 0))):
        d = unit(np.subtract(b, a)); o = np.array([-d[1], d[0]]) * -2.0; c = (np.add(a, o) + d * hp[0] * 2.0, np.add(b, o) - d * hp[1] * 2.0)
        with T.Wall(g, *c) as q_: T.roof(g, q_.L, 10.8, 3.4, 1.7, over=.12, tint=(.44, .22, .155), snow=.55, near=False, hip=hp)
    # the parish house: white, three floors. Its east end looks into the corner
    P0, P1, P2 = (7.2, -28.2), (40.2, -31.2), (40.9, -42.4); f = [(1.25, 1.75, 1.05, 3.2, 0), (5.1, 1.9, 1.05, 3.2, 0), (8.9, 1.5, 1.0, 3.2, 0)]
    T.front(g, P1, P2, 12.4, f, WHITE, roofs=dict(run=5.2, rise=6.4, eyes=(5.6,), tint=(.36, .21, .15), snow=.5, hip=(1., None)), quoin=(.74, .71, .64), seed=8, lit=.35); T.front(g, P0, P1, 12.4, f, WHITE, roofs=dict(run=5.2, rise=6.4, eyes=(6, 16, 26), tint=(.36, .21, .15), snow=.5, hip=(None, 1.)), quoin=(.74, .71, .64), seed=9, lit=.35)

def rest(g):
    C1, C2, C3, C4, C5, C6, C7 = (98, -47), (80.4, -35.4), (92, -11), (81.3, 22.8), (48.9, 12.9), (43, 52), (24, 52)
    f3 = [(1.1, 1.9, 1.1, 3.1, 0), (5.2, 1.8, 1.0, 3.1, 0), (8.9, 1.5, 1.0, 3.1, 0)]; f2 = [(1.0, 2.2, 1.3, 3.2, .65), (5.0, 1.7, 1.05, 3.2, 0)]; N = dict(near=False)
    roofs = lambda s, e=(), run=6.5, rise=6.8, hip=(None, None): dict(hip=hip, run=run, rise=rise, eyes=e, tint=[(.36, .21, .15), (.31, .2, .16), (.42, .21, .14), (.28, .2, .17)][s % 4], snow=.5)
    # the Catholic church: tall windows with round tops, a steep roof, its tower with the onion top at the far end
    T.front(g, (-38, -26), (7, -28.2), 17, [(1.3, 2.3, 1.7, 7.4, .8), (7.6, 4.4, 2.2, 7.4, 1.1)], (.80, .70, .50), roofs=roofs(1, (8, 22, 36), 11, 15), seed=20, lit=.3, floodp=2.2, **N)
    with g.at((-43, 0, -38.6)):
        for k, (w, y0, y1) in enumerate(((7.6, 0, 20), (7.2, 20, 28), (6.8, 28, 35))):
            for s in range(4):
                with g.at((0, 0, 0), s * math.pi / 2), g.at((-w / 2, 0, w / 2)): h = [(w / 2 - .8, w / 2 + .8, y0 + 2.2, y0 + 5.6, .8)] if k else []; T.skin(g, w, y0, y1, h, 'plaster', (.80, .70, .50)); [g.sheet(lambda u, v: (h[0][0] + 1.6 * u, y0 + 2.2 + 3.4 * v, 0 * u - .3), 1, 1, 'paint', (.02, .02, .02)) for _ in h]; g.box((w / 2, y1, 0), (w + .5, .5, .5), 'plaster', (.80, .72, .55), b=.1)
        g.lathe([(4.9, 35.2), (3.9, 36.6), (2.6, 37.6), (2.3, 38.4), (2.9, 39.6), (2.8, 41), (1.6, 42.6), (.9, 43.4), (.9, 45), (1.2, 45.6), (.5, 47), (.1, 49.5)], 16, 'iron', (.10, .10, .11), snow=.35)
    # the town hall and the houses all the way round
    T.front(g, (-62, 6), (-62 + 4, -28), 19, [(1.4, 3.0, 1.7, 4.2, .8), (7., 2.8, 1.5, 4.2, 0), (12.6, 2.4, 1.5, 4.2, .7)], (.78, .66, .42), roofs=roofs(3, (), 5, 7), seed=21, lit=.45, floodp=2., **N)
    T.front(g, (-62, 58), (-62, 8), 14, f3, (.78, .74, .64), roofs=roofs(1, (7, 19, 31, 43), 7, 8), seed=22, floodp=1.4, **N)
    row = [(43, 24, 11, OCHRE, f2), (24, 7, 12.8, (.74, .68, .52), f3), (7, -12, 10.4, (.80, .62, .34), f2), (-12, -27, 13, (.70, .60, .44), f3), (-27, -46, 11.6, (.78, .72, .58), f3), (-46, -62, 10.6, (.72, .50, .30), f2)]
    for i, (a, b, H, t, f) in enumerate(row): T.front(g, (a, 52 + .3 * (i % 2)), (b, 52 + .3 * (i % 2)), H, f if H > 11.5 else f2, t, roofs=roofs(i, tuple(np.arange(4 + i % 3, a - b - 2, 5.5 + i % 2))), seed=30 + i, floodp=1.3, **N)
    T.front(g, (48.9, 12.9), (43, 52), 11.4, f3[:2] + [(8.4, 1.3, 1., 3.1, 0)], (.76, .66, .46), roofs=roofs(2, (6, 17, 28), hip=(turn(C4, C5, C6), None)), seed=41, floodp=1.3, near=7.)  # only its beginning is seen from close by
    w = T.front(g, (81.3, 22.8), (48.9, 12.9), 10.6, f2, (.80, .64, .40), roofs=roofs(0, (5, 13, 22, 29), hip=(0, turn(C4, C5, C6))), seed=40, floodp=1.3, doors=[(13.4, 15.6, 0, 3.0, 1.1)])  # one can walk along this one
    with w:
        for s in (-1, 1):  # its gate: two wings of old boards
            t = np.linspace(0, math.pi / 2, 9); g.poly([(14.5 + s * x, y, -.30) for x, y in [(.012, 0), (1.12, 0), *[(1.12 * math.cos(a), 1.9 + 1.12 * math.sin(a)) for a in t[:-1]], (.012, 3.02)]], 'old', (.16, .20, .15), n=(0, 0, 1), axes=((0, 1, 0), (1, 0, 0)), gloss=.35); [g.box((14.5 + s * (.13 + .19 * i), 1.30, -.287), (.012, 2.56 - .10 * i, .016), 'dark', (.05, .06, .05)) for i in range(6)]; [g.box((14.5 + s * .56, y, -.275), (1.0, .10, .03), 'iron', (.07, .07, .07), b=.008, gloss=.4) for y in (.42, 1.72)]
        g.tube([(14.62, 1.10, -.27), (14.62, 1.06, -.22), (14.62, .96, -.21), (14.62, .92, -.27)], .012, 7, 'iron', (.10, .09, .08)); g.box((14.5, .05, .12), (2.5, .10, .55), 'old', (.50, .48, .45), b=.02)
    T.front(g, (80.6, -21), (81.3, 22.8), 11.8, f3[:2] + [(8.6, 1.4, 1., 3.1, 0)], (.74, .62, .44), roofs=roofs(1, (6, 18, 30, 39)), seed=42, floodp=1.3, **N) if False else None
    T.front(g, (92, -11), (81.3, 22.8), 10.8, f2, (.78, .60, .36), roofs=roofs(2, (6, 17, 27)), seed=43, floodp=1.3); T.front(g, (80.4, -35.4), (92, -11), 11.6, f3[:2] + [(8.6, 1.4, 1., 3.1, 0)], (.80, .74, .60), roofs=roofs(1, (5, 14, 22), hip=(turn(C1, C2, C3), None)), seed=44, floodp=1.3); T.front(g, (98, -47), (80.4, -35.4), 11.6, f2, (.80, .74, .60), roofs=roofs(1, (5, 14), hip=(None, turn(C1, C2, C3))), seed=45, floodp=1.3, **N)
