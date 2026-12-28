# The bridge: the topmost deck, and the only room that is kept dim, because whoever looks out of a bright room sees nothing but the room. Built in the frame of one of the twelve sides: x along the wall, y up from the deck, z away from the middle of the ship.
# Looked at while it was built: the bridges of container ships and ferries, the chart room of a survey ship, the control rooms of submarines. A table for charts with flat drawers and a lamp on an arm, a curtain that keeps this lamp out of everybody's eyes, instruments that hang above the window, chairs of brown leather with a bar behind the back.
import math, json, numpy as np
from kit import *
import kit, geo, hold as h, commons as cm, fittings as F
P = h.P; K = h.DECK['bridge']; Y, H = K['y'], K['h']; HULL, OUT, TAN, INNER = h.HULL, h.OUT, h.TAN, h.INNER; N = P['rooms']['bridge']['n']; PI = math.pi; BOW = P['bow']; pr = cm.pr
Z0, Y0, Z1, Y1, LOW, EDGE, BAR = (BOW[k] for k in ('z0', 'y0', 'z1', 'y1', 'low', 'edge', 'bar')); SLOPE = math.hypot(Z0 - Z1, Y1 - Y0); LEAN = -math.atan2(Z0 - Z1, Y1 - Y0)
SLATE, SLATE2, SOOT, PALE, IVORY = (.185, .205, .210), (.270, .290, .285), (.075, .080, .084), (.36, .36, .335), (.58, .55, .46)
HIDE, HIDE2, OAK, OAK2, BRASS, BLACK, CHROME = (.140, .072, .040), (.100, .050, .028), cm.OAK, cm.OAK2, cm.BRASS, (.040, .041, .044), F.CHROME
WARM, COOL, LOWLIGHT = (1., .72, .42), (.76, .86, 1.), (1., .52, .20)
SPOTS = []  # what panels.js draws in the game: screens, and what is printed on dials and paper. kind, picture, middle, half of its width, half of its height

def light(a, c, along, down, l, w, power, colour=WARM, spread=170, kind='main'):
    """A lamp. c: its middle, along: the way it is long, down: where it shines"""
    M = a.M[-1][:3, :3]; x, d = unit(np.asarray(along, float)), unit(np.asarray(down, float)); kit.LIGHTS.append((kind, (a.M[-1] @ np.append(c, 1))[:3], M @ x, M @ np.cross(d, x), M @ d, l, w, power, colour, spread))
def spot(a, kind, name, c, w, hh, n=(0, 0, -1), right=(-1, 0, 0), lift=.0012):
    M = a.M[-1]; n, r = unit(np.asarray(n, float)), unit(np.asarray(right, float)); up = np.cross(n, r); f = lambda v: np.round(M[:3, :3] @ v, 5).tolist(); SPOTS.append([kind, name, np.round((M @ np.append(np.asarray(c, float) + n * lift, 1))[:3], 5).tolist(), f(r * w / 2), f(up * hh / 2)])
def clip(P_, x, keep):
    """What is left of a flat piece on one side of a line"""
    o = []
    for (x0, z0), (x1, z1) in zip(P_, P_[1:] + P_[:1]):
        a, b = keep * (x0 - x) >= 0, keep * (x1 - x) >= 0
        if a: o.append((x0, z0))
        if a != b: t = (x - x0) / (x1 - x0); o.append((x, z0 + (z1 - z0) * t))
    return o
def tiles(g, z0, z1, w, y, tint, k, q, layer='cloth', up=1, gloss=.04, gap=0.):
    """A strip of the deck or the ceiling in pieces, w wide, no two quite the same"""
    e0, e1 = z0 * TAN, z1 * TAN; full = [(-e0, z0 + gap), (e0, z0 + gap), (e1, z1 - gap), (-e1, z1 - gap)]; n = math.ceil(e1 / w)
    for i in range(-n, n):
        p = clip(clip(full, i * w + gap, 1), (i + 1) * w - gap, -1)
        if len(p) > 2: turn = q.random() < .5; g.poly([(x, y, z) for x, z in p], layer, tuple(np.array(tint) * (1 + q.normal() * k)), n=(0, up, 0), axes=((1, 0, 0), (0, 0, 1)) if turn else ((0, 0, 1), (1, 0, 0)), off=q.random(2), gloss=gloss)

# ---- the room
def shell(a, i):
    q = np.random.default_rng(1100 + i); g, go = a.room, a.goods
    with a.side(i, Y):
        for z0, z1 in zip(np.linspace(OUT, HULL + .03, 11), np.linspace(OUT, HULL + .03, 11)[1:]): tiles(g, z0, z1, .88, 0, (.105, .112, .112), .09, q, 'weave')  # carpet, so that nobody is heard walking
        g.poly([(-EDGE * TAN, LOW - .012 + .03, EDGE), (EDGE * TAN, LOW + .018, EDGE), (OUT * TAN, LOW + .018, OUT - .05), (-OUT * TAN, LOW + .018, OUT - .05)], 'paint', (.03, .03, .03), n=(0, -1, 0)); [tiles(g, z0, z1, .80, LOW, (.150, .160, .160), .05, q, 'paint', -1, .2, .006) for z0, z1 in ((OUT - .03, 5.0), (5.0, EDGE))]
        g.poly([(-Z1 * TAN - .02, H + .018, Z1 + .1), (Z1 * TAN + .02, H + .018, Z1 + .1), (EDGE * TAN, H + .018, EDGE), (-EDGE * TAN, H + .018, EDGE)], 'paint', (.03, .03, .03), n=(0, -1, 0)); [tiles(g, z0, z1, 1.1, H, (.34, .335, .31), .03, q, 'paint', -1, .2, .007) for z0, z1 in ((EDGE, 7.9), (7.9, Z1 + .1))]
        w = EDGE * TAN; n = 3; [plate(g, ((k - 1) * 2 * w / n, (LOW + H) / 2, EDGE - .012), 2 * w / n - .014, H - LOW - .02, t=.03, r=.04, tint=shade(SLATE2, .03), gloss=.3, snow=.2) for k in range(n) if 0]
        with a.at((0, 0, EDGE), ay=PI): [plate(g, ((k - 1) * 2 * w / n, (LOW + H) / 2, 0), 2 * w / n - .014, H - LOW - .02, t=.03, r=.04, tint=shade((.30, .315, .31), .03), gloss=.3, snow=.2) for k in range(n)]
        g.box((0, LOW - .02, EDGE), (2 * w + .02, .10, .10), 'paint', SLATE2, b=.012, gloss=.35); g.box((0, (Y1 + H) / 2, Z1 + .02), (2 * Z1 * TAN + .1, H - Y1 + .02, .06), 'paint', SLATE, b=.01, skip='yYxX')
        # below the window: panels with doors, behind the bench
        w = Z0 * TAN; g.box((0, Y0 / 2, Z0 + .02), (2 * w, Y0, .04), 'paint', SLATE, b=0, skip='yxXZ')
        window(a, i, q)
        # the only light from above: a trough on the edge of the low ceiling that shines up
        x = EDGE * TAN - .16; go.box((0, LOW + .055, EDGE + .115), (2 * x, .012, .16), 'paint', SLATE2, b=.004); go.box((0, LOW + .085, EDGE + .19), (2 * x, .07, .012), 'paint', SLATE2, b=.004); go.tube([(-x + .06, LOW + .085, EDGE + .11), (x - .06, LOW + .085, EDGE + .11)], .017, 10, 'plast', (1., .82, .60), emit=6., gloss=.3); light(a, (0, LOW + .108, EDGE + .11), (1, 0, 0), (0, 1, .25), 2 * x - .1, .05, 205., WARM, 175)
        [go.beam((e * x * k, LOW - .02, EDGE + .05), (e * x * k, LOW + .05, EDGE + .15), .02, .02, 'metal', STEEL, gloss=.5) for e in (-1, 1) for k in (.3, .92)]
        # a rail under it, for when the engines rest
        rail(a, (-w * .5 + .35, LOW + .52, EDGE + .031), (w * .5 - .35, LOW + .52, EDGE + .031), n=(0, 0, 1))
        cables(go, [(-w * .52, LOW + .98, EDGE + .05), (0, LOW + 1.0, EDGE + .05), (w * .52, LOW + .98, EDGE + .05)], n=6, wide=.022, seed=i + 40)
    with a.at((0, Y, 0), ay=(i + .5) * T30): rib(a, q)
    if i == -N:
        with a.at((0, Y, 0), ay=(i - .5) * T30): rib(a, q)
def rib(a, q):
    """The frame in the corner between two sides: up along the window, and back along the ceiling to the shaft"""
    c = math.cos(PI / 12); g = a.room; P_ = [(Z0, 0), (Z0, Y0), (Z1, Y1), (Z1, H - .06), (EDGE, H - .06)]
    for (z0, y0), (z1, y1) in zip(P_, P_[1:]): g.beam((0, y0, z0 / c - .04), (0, y1, z1 / c - .04), .16, .14, 'paint', PALE, b=.014, gloss=.35, snow=.35)
    d = np.array([Z1 / c - Z0 / c, Y1 - Y0]); u = d / np.linalg.norm(d); m = np.array([-u[1], u[0]]) * (-1 if u[0] * 1 > 0 else 1); m = m if m[0] < 0 else -m; L = np.linalg.norm(d)
    bolts(a.goods, [(s * .058, Y0 + u[1] * t + m[1] * .071, Z0 / c - .04 + u[0] * t + m[0] * .071) for s in (-1, 1) for t in np.arange(.2, L - .1, .30)], n=(0, m[1], m[0]), r=.008)
    pts = [(.0, Y0 + u[1] * t + m[1] * .085, Z0 / c - .04 + u[0] * t + m[0] * .085) for t in np.linspace(.1, L - .05, 7)]; cables(a.goods, [(-.02, .1, Z0 / c - .13), *pts, (0, H - .16, Z1 / c - .30), (0, H - .15, (Z1 + EDGE) / 2 / c), (0, H - .15, EDGE / c + .05)], n=3, r=.006, wide=.010, seed=int(q.integers(999)))
def window(a, i, q):
    """Three panes on every side, leaning in over whoever stands in front of them. In front of the two outermost ones the shutters are closed"""
    with a.at((0, Y0, Z0), ax=LEAN):
        g, go = a.room, a.goods; w0, w1 = Z0 * TAN, Z1 * TAN; b = lambda y: BAR * (1 + (w1 / w0 * 1.12 - 1) * y / SLOPE)
        g.box((0, .05, .02), (2 * w0, .14, .16), 'paint', PALE, b=.012, gloss=.35, snow=.3); g.box((0, SLOPE - .05, .02), (2 * w1, .14, .16), 'paint', PALE, b=.012, gloss=.35)
        for s in (-1, 1): g.beam((s * BAR, 0, .02), (s * b(SLOPE), SLOPE, .02), .11, .16, 'paint', PALE, b=.012, gloss=.35, snow=.3); bolts(go, [(s * b(y) + e * .036, y, -.062) for y in np.arange(.25, SLOPE - .1, .30) for e in (-1, 1)], r=.007)
        # the black seal round every pane
        for x0, x1 in ((-w0, -BAR), (-BAR, BAR), (BAR, w0)):
            e0, e1 = (x0 + .10 if abs(x0) < 2 else x0 + .14), (x1 - .10 if abs(x1) < 2 else x1 - .14); k = w1 / w0; t = lambda x, y: x + ((b(SLOPE) - BAR) * np.sign(x) if abs(x) < 2 else (w1 - w0) * np.sign(x)) * y / SLOPE; go.tube([(e0, .135, .05), (e1, .135, .05), (t(e1, SLOPE - .13), SLOPE - .13, .05), (t(e0, SLOPE - .13), SLOPE - .13, .05), (e0, .135, .05)], .014, 6, 'rubber', (.03, .03, .032), gloss=.3, caps=False)
        if abs(i) == N:  # the shutter
            s = 1 if i > 0 else -1; n = 11
            for j in range(n):
                y0, y1 = .12 + (SLOPE - .24) * j / n, .12 + (SLOPE - .24) * (j + 1) / n; x0, x1 = b(y0), w0 + (w1 - w0) * y1 / SLOPE + .02; g.box((s * (x0 + x1) / 2, (y0 + y1) / 2, .125), (x1 - x0, y1 - y0 - .008, .03), 'paint', shade((.24, .25, .245), .04), b=.008, gloss=.3, snow=.3)
        light(a, (0, SLOPE / 2, .32), (1, 0, 0), (0, 0, -1), 2 * w1, SLOPE - .3, .55, COOL, 160); light(a, (0, SLOPE / 2, .32), (1, 0, 0), (0, 0, -1), 2 * w1, SLOPE - .3, 1., (1., 1., 1.), 176, 'day')  # and for as long as the window shows its picture (keys.js): daylight, worked out on its own
def bulkhead(a, s):
    """The wall at the end, up to the slope of the window: panels, a rail at the height of a hand and one high up"""
    c = math.cos(PI / 12); b = s * (N + .5) * T30; d = -s; g, go = a.room, a.goods
    with a.at((0, Y, 0), ay=b):  # the wall stands in the plane x = 0 and looks toward d
        for (z0, z1, y0, y1) in ((OUT, EDGE, LOW, LOW), (EDGE, Z1, H, H), (Z1, Z0, Y1, Y0)): g.poly([(s * .02, 0, z0 / c), (s * .02, 0, z1 / c), (s * .02, y1, z1 / c), (s * .02, y0, z0 / c)], 'paint', (.10, .105, .105), n=(d, 0, 0), axes=((0, 0, 1), (0, 1, 0)), gloss=.3)
        with a.at((0, 0, 0), ay=s * PI / 2):  # x along the wall, -z into the room
            f = lambda z: -s * z  # from the distance to the middle to x
            Z = [OUT / c, 5.2, 6.6, 8.0, 9.4, 10.8]
            for r, (y0, y1) in enumerate(((.15, 1.42), (1.46, 2.90), (2.96, H - .05))):
                for u, v in zip(Z, Z[1:]):
                    if r == 2 and v < 6.7: continue
                    if y1 > Y0 + (Z0 / c - v) / (Z0 / c - Z1 / c) * (Y1 - Y0) - .05: continue
                    plate(g, (f((u + v) / 2), (y0 + y1) / 2, .0), v - u - .02, y1 - y0, t=.026, r=.05, tint=shade((.33, .345, .335) if r else (.24, .255, .25), .025), gloss=.3, snow=.2); x_ = f((u + v) / 2); bolts(go, [(x_ + e * (v - u - .10) / 2, y, -.027) for e in (-1, 1) for y in np.linspace(y0 + .06, y1 - .06, 5)], r=.0065)
            g.box((f((OUT + Z0) / 2 / c), .07, -.02), ((Z0 - OUT) / c, .14, .05), 'rubber', DARK, b=.008, gloss=.25, skip='y')
            if s > 0: left(a, f)
            else: right(a, f)
def left(a, f):
    """Beside the table with the charts: what they put on when it gets cold, and pictures"""
    F.extinguisher(a, (f(5.62), 1.02, -.028)); F.hooks(a, (f(4.62), 1.72, -.028), .98); rail(a, *sorted([(f(8.35), 2.35, -.027), (f(9.75), 2.35, -.027)])); cm.framed(a, 'pdunes', (f(8.75), 1.62, -.028), .30, tilt=.02); cm.framed(a, 'phills', (f(9.25), 1.74, -.028), .24, tape=True, tilt=-.03)
def files(a, s, n):
    """A cupboard with a shelf over it: a row of folders for every few years behind a bar, and what they drink"""
    go = a.goods; w = s[0]
    with a.at((0, 0, s[2] / 2 - .02)):
        g = a.room; cm.wood(g, (0, .47, -.22), (w, .80, .42), OAK2, grain=0, skip='yZ'); cm.wood(g, (0, .895, -.23), (w + .04, .035, .47), OAK, grain=0); [cm.door(a, -w / 2 + (k + .5) * w / 4, .47, -.431, w / 4 - .02, .74, side=1 if k % 2 else -1) for k in range(4)]
        for k, y in enumerate((1.32, 1.72)): cm.wood(g, (0, y, -.13), (w, .026, .26), OAK, grain=0); cm.bar(a, (-w / 2, y + .11, -.25), (w / 2, y + .11, -.25), r=.007)
        [cm.wood(g, (e * w / 2, 1.70, -.13), (.026, .80, .26), OAK, grain=1) for e in (-1, 1)]; cm.wood(g, (0, 2.10, -.13), (w, .026, .26), OAK, grain=0)
        q = np.random.default_rng(8)
        for y in (1.335, 1.735):  # folders: one row for every year
            x_ = -w / 2 + .03
            while x_ < w / 2 - .30: t = [(.05, .08, .15), (.05, .08, .15), (.42, .40, .34), (.33, .05, .04), (.10, .14, .12)][int(q.integers(5))]; go.box((x_ + .029, y + .145, -.13), (.054, .29, .21), 'card', shade(t, .08), b=.003, gloss=.35); go.box((x_ + .029, y + .20, -.2355), (.036, .11, .001), 'card', (.62, .59, .50), b=0, gloss=.1); go.tube([(x_ + .029, y + .06, -.2352), (x_ + .029, y + .06, -.2358)], .011, 12, 'metal', CHROME, gloss=.7); x_ += .058 if q.random() < .93 else .09
        cm.volumes(a, w / 2 - .28, w / 2 - .02, 1.735, -.20, 71)
        cm.kettle(a, (.62, .9125, -.22)); go.box((.55, .916, -.22), (.62, .008, .34), 'metal', (.42, .42, .41), b=.003, gloss=.6)
        for k, (x_, t) in enumerate(((.36, (.44, .16, .06)), (.27, (.58, .565, .52)), (.40, (.10, .24, .17)))): go.lathe([(.001, .92), (.034, .92), (.0405, .926), (.042, 1.012), (.0392, 1.013), (.037, .93), (.001, .928)], 24, 'plast', t, gloss=.75) if 0 else None; M_ = a.at((x_, .921, -.17 - .07 * (k == 2))); M_.__enter__(); go.lathe([(.001, 0), (.034, 0), (.0405, .006), (.042, .092), (.0392, .093), (.037, .010), (.001, .008)], 24, 'plast', t, gloss=.75); go.tube(np.stack([.039 + .028 * np.cos(pr(11, -PI / 2, PI / 2)), .046 + .028 * np.sin(pr(11, -PI / 2, PI / 2)), 0 * pr(11)], 1), .0055, 8, 'plast', t, gloss=.75); M_.__exit__()
        cm.pot(a, (-.70, .9125, -.22), r=.062, hh=.10); cm.plant(a, (-.70, 1.00, -.22), 1, 31, .75)
        with a.at((-.28, .9125, -.21), ay=.25): cassette(a)
        light(a, (0, 1.300, -.20), (1, 0, 0), (0, -1, 0), 1.2, .03, 22., WARM); go.tube([(-.62, 1.300, -.20), (.62, 1.300, -.20)], .008, 8, 'plast', (1., .80, .55), emit=3.)
def right(a, f):
    """Above the rack: a round duct with warm air"""
    go = a.goods; u = 3.72; go.tube([(f(6.35), u, -.20), (f(9.4), u, -.20)], .125, 26, 'metal', (.40, .40, .39), gloss=.45); [go.tube([(f(z) - .012, u, -.20), (f(z) + .012, u, -.20)], .134, 26, 'metal', (.46, .46, .45), gloss=.6) for z in (6.9, 7.7, 8.5, 9.3)]; [strip(go, [(f(z), u + .137 * math.sin(t), -.20 - .137 * math.cos(t)) for t in np.linspace(PI / 2 + .9, -PI / 2 - .9, 15)], [(0, math.sin(t), -math.cos(t)) for t in np.linspace(PI / 2 + .9, -PI / 2 - .9, 15)], .03, tint=(.10, .13, .20)) for z in (7.3, 8.9)]
    go.tube([(f(7.1), 2.635, -.13), (f(9.2), 2.635, -.13)], .010, 8, 'plast', (1., .80, .55), emit=3.); go.beam((f(7.05), 2.655, -.13), (f(9.25), 2.655, -.13), .05, .014, 'metal', (.34, .34, .33), gloss=.5); [go.beam((f(z), 2.665, -.15), (f(z), 2.665, -.02), .02, .02, 'metal', (.34, .34, .33), gloss=.5) for z in (7.3, 8.15, 9.0)]; light(a, (f(8.15), 2.62, -.13), (1, 0, 0), (0, -1, -.45), 2.1, .03, 60., WARM, 160)
    rail(a, *sorted([(f(5.0), 1.05, -.027), (f(6.3), 1.05, -.027)])); F.clipboard(a, (f(5.35), 1.58, -.028), 'list2', .25, .03); F.phone(a, (f(5.85), 1.55, -.028))
    with a.at((f(5.85), 1.55, -.028)):
        with a.at((.062, 0, -.092)): F.handset(a)

# ---- what stands in it
def cassette(a):
    """A small tape recorder. On the tape is an hour of rain on a tin roof"""
    g = a.goods; g.box((0, .035, 0), (.27, .07, .17), 'plast', (.075, .075, .08), b=.010, gloss=.45); g.box((-.035, .0715, -.012), (.14, .003, .09), 'plast', (.16, .15, .13), b=.001, gloss=.85); [g.tube([(-.035 + e * .032, .0725, -.012), (-.035 + e * .032, .0745, -.012)], .013, 14, 'plast', (.50, .48, .42), gloss=.4) for e in (-1, 1)]; [g.box((-.105 + k * .029, .072, .062), (.024, .010, .022), 'plast', (.42, .06, .04) if k == 0 else (.50, .49, .45), b=.002, gloss=.5) for k in range(5)]; [g.box((.095, .0712, -.05 + k * .012), (.05, .002, .005), 'plast', (.012, .012, .013), b=0) for k in range(9)]; g.box((-.035, .0742, .021), (.095, .0008, .016), 'card', (.62, .58, .46), b=0); spot(a, 'print', 'rain', (-.035, .0748, .021), .09, .015, n=(0, 1, 0)); g.tube(curve([(-.12, .05, -.09), (-.12, .055, -.115), (.12, .055, -.115), (.12, .05, -.09)], .03), .005, 8, 'metal', CHROME, gloss=.7)
def dial(a, c, r, name, n=(0, 0, -1), rim=CHROME, lit=0.):
    """A round instrument"""
    g = a.goods; c, n = np.asarray(c, float), np.asarray(n, float); g.tube([c, c + n * .022], r, 32, 'plast', BLACK, gloss=.5); t = pr(33); u = unit(np.cross(n, [0, 1, .01])); v = np.cross(n, u); g.tube(c + n * .022 + (np.cos(t)[:, None] * u + np.sin(t)[:, None] * v) * r * .95, r * .075, 7, 'metal', rim, gloss=.8, caps=False); g.tube([c + n * .0205, c + n * .0222], r * .90, 32, 'plast', (.66, .63, .54), gloss=.3, emit=lit); spot(a, 'print', name, c + n * .0222, r * 1.76, r * 1.76, n=n)
def lever(a, c, tilt, knob=BLACK, L=.13):
    g = a.goods
    with a.at(c): g.box((0, .006, 0), (.066, .012, .20), 'plast', BLACK, b=.003, gloss=.4); g.box((0, .0125, 0), (.012, .002, .17), 'plast', (.004, .004, .004), b=0); e = np.array([0, math.cos(tilt), math.sin(tilt)]); g.tube([e * .0, e * L], .0055, 10, 'metal', CHROME, gloss=.8); g.ball(tuple(e * L), .021, 'plast', knob, 18, 12, gloss=.7); [g.box((.026, .0125, -.08 + k * .02), (.008 + .004 * (k % 4 == 0), .001, .002), 'plast', (.60, .58, .50), b=0) for k in range(9)]
CAPS = [(.60, .57, .48), (.60, .57, .48), (.36, .36, .34), (.62, .33, .05), (.10, .30, .16), (.44, .05, .035)]
def caps(a, c, nx, ny, s, q, lit=.25, p=(.34, .24, .20, .10, .08, .04)):
    """A field of square keys. Some of them glow a little"""
    g = a.goods; g.box((c[0], c[1] - .001, c[2]), (nx * s + .016, .006, ny * s + .016), 'plast', BLACK, b=.002, gloss=.4)
    for i in range(nx):
        for j in range(ny): k = int(q.choice(6, p=p)); on = q.random() < lit; g.box((c[0] + (i - (nx - 1) / 2) * s, c[1] + .006, c[2] + (j - (ny - 1) / 2) * s), (s * .80, .009, s * .80), 'plast', tuple(np.array(CAPS[k]) * (1.05 if on else .85)), b=.002, gloss=.5, emit=(.55 if k > 2 else .30) if on else 0.)
def keyboard(a, c, q):
    """The one she lies down on: every key can be seen, and the letters are worn off the ones in the middle"""
    g = a.goods; g.box((c[0], c[1] + .006, c[2]), (.50, .018, .205), 'plast', (.46, .44, .37), b=.005, gloss=.4)
    for r, row in enumerate(([1] * 15, [1.5] + [1] * 12 + [1.5], [1.8] + [1] * 11 + [2.2], [2.4] + [1] * 10 + [2.6], [1.4, 1.2, 1.2, 6.4, 1.2, 1.2, 1.2, 1.2])):
        x = -.235; z = c[2] + .073 - r * .0355; k = .47 / sum(row)
        for i, w in enumerate(row): g.box((c[0] - x - w * k / 2, c[1] + .0205, z), (w * k - .004, .013, .0305), 'plast', shade((.60, .575, .49) if 0 < i < len(row) - 1 or r == 4 else (.33, .33, .31), .03), b=.003, gloss=.45 + .2 * (4 < i < 9)); x += w * k
def screen(a, x, y, w, hh, name, z=0., colour=(.72, 1., .74), power=5.5):
    """A picture tube in its frame, a little behind the panel"""
    g = a.goods
    with a.at((x, y, z)): plate(g, (0, 0, 0), w + .07, hh + .07, t=.022, r=.022, b=.005, layer='plast', tint=(.055, .056, .060), gloss=.45, hole=(w, hh, .012)); g.box((0, 0, .001), (w, hh, .004), 'plast', (.012, .014, .013), b=0, gloss=.9); spot(a, 'screen', name, (0, 0, -.002), w, hh); [g.tube([(-w / 2 + .02 + k * .022, -hh / 2 - .018, -.021), (-w / 2 + .02 + k * .022, -hh / 2 - .018, -.027)], .0055, 9, 'plast', (.30, .30, .28), gloss=.5) for k in range(4)]; g.tube([(w / 2 - .015, -hh / 2 - .018, -.022), (w / 2 - .015, -hh / 2 - .018, -.0235)], .0035, 8, 'plast', (.20, .75, .22), emit=1.4); light(a, (0, 0, -.026), (1, 0, 0), (0, 0, -1), w * .92, hh * .92, power, colour, 160)
def tape(a, c, w, t=0.):
    """A strip of tape with something written on it"""
SCREENS = [['course', 'approach'], ['engine', 'stars'], ['decks', 'air'], ['radar'], ['text']]
def desk(a, s, n):
    """A console: cupboards below, keys in front, screens under a hood behind"""
    w, hh, d = s; g, go = a.room, a.goods; k = n - 1; q = np.random.default_rng(60 + k); zf, zb = -d / 2, d / 2; T = shade(SLATE2, .02); pw = .40 if w > 1.5 else .30; big = w > 1.5
    for e in (-1, 1):  # the cupboards
        x = e * (w / 2 - pw / 2 - .01); g.box((x, .41, .05), (pw, .66, d - .14), 'paint', T, b=.014, gloss=.35, snow=.3, skip='y'); g.box((x, .045, .07), (pw - .04, .09, d - .22), 'rubber', DARK, b=.004, skip='yY'); plate(g, (x, .42, zf + .118), pw - .05, .56, t=.016, r=.02, tint=shade(T, .03), gloss=.35, snow=.3); cm.latch(a, x - e * (pw / 2 - .075), .60, zf + .102)
        go.box((x, .088, zf + .112), (pw - .08, .012, .016), 'plast', (1., .62, .28), b=.002, emit=2.2); light(a, (x, .080, zf + .098), (1, 0, 0), (0, -.75, -.66), pw - .08, .02, 46., LOWLIGHT)  # a strip of light for the feet
    g.box((0, .41, .09), (w - 2 * pw, .66, d - .22), 'paint', SLATE, b=.01, gloss=.3, skip='yxX'); g.box((0, .045, .10), (w - 2 * pw, .09, d - .28), 'rubber', DARK, b=.004, skip='yY'); mw = w - 2 * pw - .05; plate(g, (0, .42, zf + .197), mw, .56, t=.014, r=.02, tint=shade(SLATE, .03), gloss=.35, snow=.3); [go.box((0, .60 - j * .020, zf + .182), (mw * .62, .009, .004), 'plast', (.012, .012, .013), b=0) for j in range(7)]; bolts(go, [(e * (mw / 2 - .03), y_, zf + .183) for e in (-1, 1) for y_ in (.18, .66)]); go.box((0, .088, zf + .192), (mw - .02, .012, .016), 'plast', (1., .62, .28), b=.002, emit=2.2); light(a, (0, .080, zf + .178), (1, 0, 0), (0, -.75, -.66), mw - .02, .02, 40., LOWLIGHT)
    g.box((0, .44, zb - .06), (w - .04, .70, .05), 'paint', SLATE, b=.01, skip='y'); g.box((0, .755, .0), (w + .04, .035, d - .04), 'paint', (.165, .175, .175), b=.010, gloss=.35)
    cm.stick(go, (0, .757, zf + .012), (w + .05, .052, .052), 0, OAK, b=.018, gloss=.62)  # the wooden edge everybody has had a hand on
    with a.at((0, .776, zf + .30), ax=-.09):  # the desk with the keys
        plate_ = (w - .06, .50); go.box((0, .010, 0), (plate_[0], .022, plate_[1]), 'paint', (.235, .245, .24), b=.006, gloss=.3, snow=.25); y = .022
        if k == 0: keyboard(a, (0, y, -.08), q); caps(a, (.55, y, -.09), 7, 4, .036, q); caps(a, (-.60, y, -.12), 5, 3, .036, q); [lever(a, (-.42 - j * .082, y, .10), t, kn) for j, (t, kn) in enumerate(((-.45, BLACK), (-.45, (.42, .05, .035))))]; caps(a, (0, y, .135), 14, 1, .036, q, .4); paper = (.46, .12)
        elif k in (1, 2): e = 1 if k == 1 else -1; caps(a, (e * .46, y, -.02), 10, 6, .036, q); keyboard(a, (-e * .22, y, -.09), q); go.ball((-e * .60, y + .008, -.08), .030, 'plast', (.40, .06, .04), 20, 12, gloss=.85); go.tube([(-e * .60, y - .002, -.08), (-e * .60, y + .006, -.08)], .042, 24, 'plast', BLACK, gloss=.5); caps(a, (-e * .28, y, .12), 12, 2, .036, q, .35); paper = None
        else: e = 1 if k == 3 else -1; caps(a, (e * .28, y, .0), 8, 7, .036, q, .3); [go.tube([(-e * (.12 + .10 * (j % 3)), y - .002, .10 - .11 * (j // 3)), (-e * (.12 + .10 * (j % 3)), y + .022, .10 - .11 * (j // 3))], [.022, .018], 18, 'plast', BLACK, gloss=.55) for j in range(6)]; paper = None
        if k in (0, 3):  # the receiver, on its rest
            with a.at((-.715 if k == 0 else .50, y + .024, .04), ax=PI / 2, az=.0): F.handset(a)
        q2 = np.random.default_rng(90 + k)
        for j in range(3 if big else 2): x_ = (q2.random() - .5) * (w - .5); go.box((x_, y + .0008, .215), (.09 + .05 * q2.random(), .0010, .016), 'card', (.62, .57, .42), b=0, gloss=.15); spot(a, 'print', f'tape{(k * 3 + j) % 8}', (x_, y + .0014, .215), .085, .014, n=(0, 1, 0))
    # the hood
    zh = zb - .20
    with a.at((0, .940, zh), ax=.28):
        g.box((0, 0, .075), (w, .39, .11), 'paint', T, b=.016, gloss=.35, snow=.35); m = len(SCREENS[k]); [screen(a, (.5 * (m - 1) - j) * (w / m - .02), .0, .555, .30, nm, .018, ((.76, 1., .74), (1., .84, .58))[(k + j) % 2]) for j, nm in enumerate(SCREENS[k])]
        g.box((0, .205, -.030), (w + .02, .022, .23), 'paint', (.12, .125, .125), b=.008, gloss=.25)  # a visor, so that the window does not show in the screens
        if big: [(go.tube([(-.045 + e_ * .022, y_, .019), (-.045 + e_ * .022, y_, .004)], .009, 12, 'plast', t_, gloss=.6, emit=.8 * (y_ > .06)) if 0 else None) for e_ in (0, 1) for y_, t_ in ((0, RED),)]
    # its back, which only whoever lies under the window sees
    with a.at((0, 0, zb - .03), ay=PI):
        [go.box((x_, .62 - j * .022, -.006), (.34, .010, .006), 'plast', (.02, .02, .022), b=0) for x_ in ((-.42, .42) if big else (0,)) for j in range(8)]; cables(go, [(w * .1, .92, -.05), (w * .12, .6, -.03), (w * .05, .25, -.03), (w * .06, .02, -.03)], n=6, wide=.022, seed=n * 7); card(go, 'signs', f'tag{(n * 2) % 8}', (-w * .34, .30, -.006), .13, gloss=.3)
        rail(a, (-w / 2 + .16, .80, -.0), (w / 2 - .16, .80, -.0))
    on_top(a, k, w, zh + .085, 1.150)
def on_top(a, k, w, z, y):
    """What has collected on the hoods in eleven years"""
    go = a.goods
    if k == 0:
        tin(a, (.66, y - .006, z), -.5); cm.clock(a, (-.62, y - .010, z))
        with a.at((-.30, y + .001, z), ay=.1): go.box((0, .000, 0), (.16, .008, .11), 'leather', (.05, .10, .09), b=.002)
    elif k == 1: gooseneck(a, (.74, .776, z - .19), (.46, 1.13, z - .54), 260.); cm.framed(a, 'psea', (-.79, .98, z - .19), .13, tape=True, tilt=.05) if 0 else None
    elif k == 2: gooseneck(a, (-.74, .776, z - .19), (-.46, 1.13, z - .54), 260.); go.tube([(-.2, y, z), (-.2, y + .09, z)], [.036, .040], 20, 'metal', (.40, .40, .39), gloss=.6); [go.tube([(-.2 + .012 * math.cos(t), y + .02, z + .012 * math.sin(t)), (-.2 + .034 * math.cos(t), y + .17, z + .034 * math.sin(t))], .0040, 6, 'plast', c, gloss=.5) for t, c in ((.3, (.62, .36, .03)), (1.9, (.40, .05, .04)), (3.6, (.05, .10, .30)), (5., (.62, .36, .03)))]
def tin(a, c, ay):
    """A kittiwake, cut out of tin and painted. Everybody on watch touches it once"""
    g = a.goods
    with a.at(c, ay=ay):
        g.tube([(0, 0, 0), (0, .10, 0)], .003, 8, 'metal', STEEL, gloss=.7); g.tube([(0, 0, 0), (0, .008, 0)], .032, 20, 'wood', OAK2, gloss=.5); W_ = (.66, .65, .60); g.ball((0, .118, 0), (.022, .022, .062), 'metal', W_, 18, 12, gloss=.35); g.ball((0, .132, .058), (.0155, .0155, .019), 'metal', W_, 14, 10, gloss=.35); g.tube([(0, .130, .074), (0, .127, .093)], [.0055, .001], 8, 'metal', (.62, .42, .05), gloss=.4)
        for s in (-1, 1): Q = [(s * .016, .126, .034), (s * .085, .160, .030), (s * .175, .150, -.012), (s * .165, .148, -.022), (s * .085, .156, -.010), (s * .016, .124, -.026)]; [g.poly(p, 'metal', t, n=nn, gloss=.35) for p, t, nn in ((Q[:2] + Q[4:], (.42, .43, .44), (0, 1, 0)), (Q[1:5], (.10, .10, .11), (0, 1, 0)), ((Q[:2] + Q[4:])[::-1], W_, (0, -1, 0)), (Q[1:5][::-1], (.10, .10, .11), (0, -1, 0)))]
        g.poly([(-.012, .119, -.050), (.012, .119, -.050), (.022, .121, -.098), (-.022, .121, -.098)], 'metal', W_, n=(0, 1, 0), gloss=.35); g.poly([(-.022, .1205, -.098), (.022, .1205, -.098), (.012, .1185, -.050), (-.012, .1185, -.050)], 'metal', W_, n=(0, -1, 0), gloss=.35)
def gooseneck(a, foot, head, power=420.):
    """A small lamp on a neck that stays where it is bent"""
    g = a.goods; f, t = np.array(foot, float), np.array(head, float); g.tube([f, f + (0, .02, 0)], [.034, .026], 20, 'metal', BLACK, gloss=.4); top = (f + t) / 2; top[1] = max(f[1], t[1]) + .12; hose(g, [f + (0, .02, 0), f + (0, .20, 0), top, t + (0, .06, 0)], .0075, (.30, .30, .29), .012, 8, 'metal', .6, .12)
    with a.at(tuple(t)): g.lathe([(.055, -.012), (.050, .010), (.030, .045), (.012, .058), (.001, .060)], 26, 'plast', (.035, .065, .055), gloss=.55); g.lathe([(.001, .040), (.028, .040), (.047, .008), (.0535, -.011)], 26, 'plast', (.66, .62, .50), gloss=.4); g.ball((0, .010, 0), .016, 'plast', (1., .84, .60), 14, 10, emit=9.); light(a, (0, -.008, 0), (1, 0, 0), (0, -1, 0), .07, .07, power * 3.4, WARM, 140)
def slide(a):
    """Two rails in the floor, on which the captain's chair stands"""
    g = a.goods
    for e in (-1, 1): g.box((0, .004, e * .13), (1.56, .008, .050), 'metal', (.20, .20, .205), b=.002, gloss=.5); g.box((0, .010, e * .13), (1.50, .010, .022), 'metal', CHROME, b=.003, gloss=.8); bolts(g, [(x, .009, e * .13 + s * .018) for x in np.linspace(-.72, .72, 7) for s in (-1, 1)], n=(0, 1, 0), r=.005); [g.box((x, .022, e * .13), (.030, .034, .040), 'rubber', DARK, b=.005) for x in (-.755, .755)]
def foot(a):
    """What runs on them: it goes to the side with the chair, but does not turn with it"""
    g = a.goods; g.box((0, .040, 0), (.42, .030, .40), 'metal', (.24, .24, .24), b=.010, gloss=.5, snow=.3); [g.tube([(x - .03, .034, z), (x + .03, .034, z)], .020, 14, 'rubber', DARK) for x in (-.16, .16) for z in (-.13, .13)]; bolts(g, [(x, .055, z) for x in (-.17, .17) for z in (-.16, .16)], n=(0, 1, 0), r=.010); g.tube([(0, .05, 0), (0, .22, 0)], .050, 22, 'metal', (.24, .24, .24), gloss=.5); g.beam((.10, .058, .17), (.20, .058, .25), .035, .010, 'paint', (.52, .10, .04), b=.003, gloss=.5)
def reading(a, foot, head):
    """A little lamp that is clamped to the arm of a chair: a frosted tube under a shade that keeps it out of everybody's eyes but hers"""
    g = a.goods; f, t = np.array(foot, float), np.array(head, float); g.box(f + (0, -.012, 0), (.092, .012, .034), 'metal', BLACK, b=.003, gloss=.4); g.box(f + (.043, -.045, 0), (.008, .070, .034), 'metal', BLACK, b=.002, gloss=.4); hose(g, [f, f + (.02, .10, .02), (f + t) / 2 + (.085, .07, .02), t + (.09, .035, .03), t + (.052, .008, .012)], .0055, (.30, .30, .29), .010, 8, 'metal', .6, .12)
    g.tube([t + (-.052, 0, 0), t + (.052, 0, 0)], .0115, 14, 'plast', (1., .84, .60), emit=5.); g.sheet(lambda u, v: (t[0] + (u - .5) * .118, t[1] + .021 * np.sin(-.35 + v * (PI * .72 + .35)), t[2] + .021 * np.cos(-.35 + v * (PI * .72 + .35))), 3, 12, 'metal', (.035, .065, .055), both=True, gloss=.5); [g.tube([t + (e * .054, 0, 0), t + (e * .060, 0, 0)], .021, 16, 'metal', (.035, .065, .055), gloss=.5) for e in (-1, 1)]
def chair(a, s, n):
    """Brown leather, a bar behind the back to hold on to, belts, a net for papers. The one in the middle has arms, and somebody has knitted a cover for its head"""
    w, hh, d = s; g = a.goods; boss = w > .6; q = np.random.default_rng(20 + n); y = .44 if boss else .42
    if not boss: g.lathe([(.001, .02), (.20, .02), (.235, .012), (.235, 0)], 36, 'metal', (.24, .24, .24), gloss=.5); bolts(g, [(.205 * math.cos(t), .020, .205 * math.sin(t)) for t in pr(7)[:-1]], n=(0, 1, 0), r=.012); g.tube([(0, .02, 0), (0, .22, 0)], .050, 22, 'metal', (.24, .24, .24), gloss=.5)
    g.tube([(0, .20, 0), (0, y - .06, 0)], .032, 20, 'metal', CHROME, gloss=.85); g.box((0, y - .045, 0), (w * .72, .05, d * .66), 'metal', (.20, .20, .205), b=.012, gloss=.4); g.tube([(w * .3, y - .05, .05), (w * .56, y - .05, .08)], .006, 8, 'metal', CHROME, gloss=.8); g.ball((w * .56, y - .05, .08), .014, 'plast', BLACK, 12, 8, gloss=.6)
    cm.pad(g, (0, y - .02, .02), (w * .86, .11, d * .84), 'leather', HIDE, k=5., fat=.06, n=18, seam=(.060, .026, .012), seed=n, gloss=.42, folds=.004, sag=.012)
    H_ = hh - y - .02 if boss else hh - y - .02
    with a.at((0, y + .07, -d / 2 + .10), ax=-.13):  # the back
        with a.at((0, H_ * .5, 0), ax=-PI / 2): cm.pad(g, (0, -.055, 0), (w * .80, .10, H_ * .96), 'leather', HIDE, k=5., fat=.05, n=18, seam=(.060, .026, .012), seed=n + 3, gloss=.42, folds=.004)
        g.box((0, H_ * .47, -.062), (w * .74, H_ * .86, .016), 'plast', (.115, .115, .112), b=.006, gloss=.35); t = pr(13, 0, PI); g.tube(np.stack([np.cos(t) * w * .37, H_ * .80 + np.sin(t) * H_ * .16, np.full(13, -.10)], 1), .0095, 10, 'metal', CHROME, gloss=.8); [g.tube([(e * w * .37, H_ * .80, -.10), (e * w * .37, H_ * .30, -.075), (e * w * .37, H_ * .22, -.05)], .0095, 10, 'metal', CHROME, gloss=.8) for e in (-1, 1)]
        [g.beam((e * w * .30, .03, .075), (e * w * .24, H_ * .80, .066), .034, .003, 'web', (.09, .11, .15), b=.001, gloss=.15) for e in (-1, 1)]
        if boss:
            net(a, lambda u, v: ((u - .5) * w * .62, .06 + v * H_ * .34, -.078 - .035 * math.sin(math.pi * u) * (1 - v * .4), 0, 0, -1), 7, 5, w=.010) if 0 else None
            for k in range(8): x_ = (k / 7 - .5) * w * .62; g.tube([(x_, .05, -.073), (x_, .12, -.115), (x_, .05 + H_ * .34, -.100)], .0020, 5, 'web', (.30, .29, .25), caps=False)
            for v in np.linspace(0, 1, 6): g.tube([(-w * .31, .05 + v * H_ * .34, -.074), (-w * .31, .05 + v * H_ * .34, -.090 - .02 * math.sin(v * 2.6)), (w * .31, .05 + v * H_ * .34, -.090 - .02 * math.sin(v * 2.6)), (w * .31, .05 + v * H_ * .34, -.074)], .0020 if 0 < v < 1 else .006, 5, 'web', (.30, .29, .25), caps=False)
            for k, (x_, w_, h_, t_) in enumerate(((-.06, .20, .27, (.05, .09, .16)), (.07, .17, .235, (.62, .59, .50)), (.015, .16, .20, (.36, .06, .04)))): g.box((x_, .06 + h_ / 2, -.082 - .008 * (2 - k)), (w_, h_, .007), 'card', t_, b=.001, gloss=.25)
            g.sheet(lambda u, v: ((u - .5) * w * .64 * (1 - .06 * np.sin(v * PI)), H_ * (.72 + .285 * np.sin(np.clip(v * 1.05, 0, 1) * PI)) + .012, .078 - v * .168), 14, 16, 'knit', (.30, .34, .32), both=True, gloss=.02)
    if boss:
        for e in (-1, 1): g.tube([(e * w * .43, y - .02, -.10), (e * w * .47, y + .10, -.10), (e * w * .47, y + .21, -.06)], .013, 10, 'metal', CHROME, gloss=.7); cm.pad(g, (e * w * .47, y + .205, .03), (.075, .05, .36), 'leather', HIDE2, k=5., fat=.05, n=10, seed=n + 7 + e, gloss=.45)
        g.tube([(-w * .47, y + .10, .16), (-w * .47 - .045, y + .10, .18)], .006, 8, 'metal', STEEL); g.tube(np.stack([-w * .47 - .085 + .043 * np.cos(pr(21)), np.full(21, y + .13), .19 + .043 * np.sin(pr(21))], 1), .0045, 7, 'metal', STEEL, caps=False)
        # a blanket over one arm, because it is never warm up here
        t = np.linspace(0, 1, 15); f = lambda u, v: (w * .47 + np.interp(v, [0, .42, .5, .58, 1], [-.055, -.052, 0, .054, .066]) + .006 * np.sin(u * 22 + v * 3), y + .265 - np.interp(v, [0, .42, .5, .58, 1], [.20, .02, -.004, .02, .30]) - .008 * np.sin(u * 9), -.10 + u * .24 + .01 * np.sin(v * 5)); g.sheet(f, 16, 18, 'weave', (.36, .13, .06), both=True, gloss=.03)
        reading(a, (w * .47, y + .235, .19), (.20, 1.055, .47)); g.tube([(-.16, .13, .30), (.16, .13, .30)], .014, 12, 'metal', CHROME, gloss=.7); g.tube([(0, .12, .04), (0, .13, .30)], .012, 10, 'metal', (.24, .24, .24), gloss=.5)  # for the feet
def table(a, s, n):
    """The table for the charts: flat drawers, a rim so that nothing slides off, one sheet that is worked on, and a lamp"""
    w, hh, d = s; g, go = a.room, a.goods; q = np.random.default_rng(5); cm.wood(g, (0, .46, .02), (w - .14, .76, d - .16), OAK2, grain=0, skip='y'); g.box((0, .04, .04), (w - .24, .08, d - .28), 'rubber', DARK, b=.004, skip='yY'); cm.wood(g, (0, hh - .025, 0), (w, .034, d), OAK, grain=0, b=.008)
    for j in range(5):
        for e in (-1, 1): x, y, W_ = e * (w - .14) / 4, .165 + j * .138, (w - .14) / 2 - .02; cm.wood(g, (x, y, -d / 2 + .092), (W_, .126, .022), OAK, grain=0, b=.004); [go.tube([(x + k * .20 - .035, y, -d / 2 + .080), (x + k * .20 - .035, y - .008, -d / 2 + .062), (x + k * .20 + .035, y - .008, -d / 2 + .062), (x + k * .20 + .035, y, -d / 2 + .080)], .0045, 8, 'metal', BRASS, gloss=.7) for k in (-1, 1)]; go.box((x, y, -d / 2 + .0795), (.085, .036, .003), 'metal', BRASS, b=.001, gloss=.7); go.box((x, y, -d / 2 + .0775), (.074, .026, .001), 'card', (.62, .58, .46), b=0); spot(a, 'print', f'tape{(j * 2 + (e > 0)) % 8}', (x, y, -d / 2 + .0768), .068, .0115)
    for e in (-1, 1): cm.stick(go, (0, hh + .006, e * (d / 2 - .012)), (w, .034, .022), 0, OAK2, b=.005); cm.stick(go, (e * (w / 2 - .012), hh + .006, 0), (.022, .034, d - .05), 2, OAK2, b=.005)
    y = hh - .008; go.box((0, y + .0005, 0), (w - .08, .001, d - .08), 'leather', (.030, .055, .045), b=0, gloss=.2)
    flat(go, (.72, y + .0025, -.42), (-1.18, 0, .03), (.02, 0, .80), (0, 1, 0), 26, 18, 'card', (.60, .565, .47), gloss=.08); c = np.array([.72 - .59 + .01, y + .0025, -.42 + .015 + .40]); spot(a, 'print', 'chart', c, 1.17, .79, n=(0, 1, 0), right=(-1, 0, .0254))  # looked at from the side of the drawers
    # what is used for it
    G = (.42, .52, .44); go.box((.20, y + .006, .16), (.46, .004, .045), 'plast', G, b=.001, gloss=.75); go.beam((-.16, y + .006, -.20), (.18, y + .006, -.31), .045, .004, 'plast', G, gloss=.75, b=.001)
    with a.at((-.40, y + .004, -.05)): go.lathe([(.047, 0), (.050, .006), (.047, .013), (.041, .013), (.040, .006), (.041, 0)], 30, 'metal', BRASS, gloss=.75); go.lathe([(.040, .006), (.030, .012), (.001, .015)], 30, 'plast', (.52, .55, .50), gloss=.95); go.tube([(.048, .006, 0), (.12, .010, .01)], .0085, 10, 'wood', OAK2, gloss=.5)
    for x, z in ((.68, -.38), (-.42, .34), (.68, .33)): cm.pad(go, (x, y + .003, z), (.085, .030, .055), 'leather', (.07, .10, .085), k=3.5, fat=.10, n=8, seed=int(x * 90 + 80), gloss=.3)
    for k, (z, x0, x1, t) in enumerate(((.42, -.88, -.50, (.62, .58, .48)), (.34, -.86, -.52, (.58, .53, .42)))): go.tube([(x0, y + .026, z), (x1, y + .026, z + .02)], .022, 14, 'card', t, gloss=.08)
    go.tube([(-.80, y, -.36), (-.80, y + .10, -.36)], [.034, .038], 20, 'wood', OAK2, gloss=.45); [go.tube([(-.80 + .012 * math.cos(t), y + .02, -.36 + .012 * math.sin(t)), (-.80 + .032 * math.cos(t), y + .165 + .02 * math.sin(3 * t), -.36 + .032 * math.sin(t))], .0040, 6, 'plast', c_, gloss=.5) for t, c_ in ((.2, (.62, .36, .03)), (1.3, (.62, .36, .03)), (2.8, (.06, .12, .32)), (4.4, (.42, .05, .04)))]
    gooseneck(a, (-.62, y, .40), (-.02, y + .46, .06), 270.)
    with a.at((-w / 2 - .28, 0, .05), ay=-PI / 2): curtain(a)
def curtain(a):
    """It keeps the lamp over the charts out of the eyes of whoever is on watch. Now it is drawn back"""
    g = a.goods; L = 2.3; y = 2.55; g.tube([(-L / 2, y, 0), (L / 2, y, 0)], .011, 10, 'metal', BRASS, gloss=.7); [g.tube([(e * L / 2, y, 0), (e * L / 2, H, 0)], .008, 8, 'metal', BRASS, gloss=.7) for e in (-1, 1)]; x0, x1 = L / 2 - .72, L / 2 - .04
    f = lambda u, v: (x0 + (x1 - x0) * u * (1 - .34 * np.exp(-((v - .56) / .10) ** 2)) + .16 * np.exp(-((v - .56) / .10) ** 2), y - .035 - v * 2.33, .058 * np.sin(u * 2 * PI * 7 + .5 * np.sin(v * 4)) * (1 - .55 * np.exp(-((v - .56) / .10) ** 2)) * (.75 + .35 * v)); g.sheet(f, 84, 26, 'weave', (.050, .095, .085), both=True, gloss=.03); [g.tube(np.stack([np.full(13, x0 + (x1 - x0) * (k + .25) / 7), y + .0 + .017 * np.sin(pr(13)), .017 * np.cos(pr(13))], 1), .0025, 5, 'metal', BRASS, caps=False) for k in range(7)]; t = pr(19); xm = (x0 + x1) / 2 + .04; g.tube(np.stack([xm + .235 * np.cos(t), np.full(19, y - .035 - .56 * 2.33), .062 * np.sin(t)], 1), .012, 7, 'web', (.42, .30, .12), caps=False, gloss=.1)
def unit_(a, x, y, w, hh, kind, q):
    """One drawer of the rack, its face toward -z"""
    g = a.goods; T = shade([(.20, .21, .21), (.26, .27, .265), (.15, .155, .16)][int(q.integers(3))], .04)
    with a.at((x, y, 0)):
        plate(g, (0, 0, 0), w, hh - .006, t=.010, r=.004, b=.002, tint=T, gloss=.35, snow=.3); [g.tube([(e * (w / 2 - .020), -min(hh * .32, .06), -.010), (e * (w / 2 - .020), -min(hh * .32, .06), -.034), (e * (w / 2 - .020), min(hh * .32, .06), -.034), (e * (w / 2 - .020), min(hh * .32, .06), -.010)], .0042, 7, 'metal', CHROME, gloss=.75) for e in (-1, 1)]; z = -.0105; u = w - .10
        if kind == 'vent': [g.box((0, k * .013 - hh / 2 + .03, z), (u, .006, .003), 'plast', (.012, .012, .013), b=0) for k in range(int((hh - .05) / .013))]
        elif kind == 'leds':
            for j in range(max(1, int(hh / .05))): [g.box((-u / 2 + (i + .5) * u / 16, (j + .5) * hh / max(1, int(hh / .05)) - hh / 2, z), (.011, .006, .003), 'plast', c, b=.001, emit=1.1 if q.random() < .75 else .05) for i in range(16) for c in [((.25, .85, .30), (.25, .85, .30), (.95, .55, .12))[int(q.integers(3))]]]
        elif kind == 'dials': [dial(a, (x_, 0, -.010), hh * .36, nm) for x_, nm in ((u * .30, 'gauge0'), (0, 'gauge1'), (-u * .30, 'gauge2'))]
        elif kind == 'switch':
            for i in range(9): x_ = (i - 4) * u / 9; g.box((x_, 0, z - .003), (.026, .050, .008), 'plast', (.42, .41, .36), b=.002, gloss=.5); g.box((x_, .010 if q.random() < .8 else -.010, z - .009), (.014, .020, .010), 'plast', (.03, .03, .032) if q.random() < .85 else (.45, .05, .03), b=.002, gloss=.6)
        elif kind == 'patch':
            P_ = [((i - 5.5) * u / 12, (j - .5) * hh * .42) for i in range(12) for j in range(2)]; [g.tube([(*p, z), (*p, z - .005)], .009, 10, 'metal', (.35, .35, .34), gloss=.6) for p in P_]
            for _ in range(6): i, j = q.integers(len(P_), size=2); p, r = P_[i], P_[j]; m = ((p[0] + r[0]) / 2, min(p[1], r[1]) - .05 - .10 * q.random(), z - .05); g.tube(curve([(*p, z - .004), (p[0], p[1] - .01, z - .03), m, (r[0], r[1] - .01, z - .03), (*r, z - .004)], .02), .0042, 6, 'rubber', [(.55, .30, .03), (.05, .09, .24), (.05, .05, .055), (.42, .05, .035), (.45, .43, .36)][int(q.integers(5))], gloss=.4)
        elif kind == 'scope': screen(a, u * .22, 0, hh * 1.05, hh * .74, 'scope', -.004, (.6, 1., .66), 3.); [g.tube([(-u * (.06 + .13 * (k % 3)), hh * (.20 - .36 * (k // 3)), z), (-u * (.06 + .13 * (k % 3)), hh * (.20 - .36 * (k // 3)), z - .018)], [.017, .014], 16, 'plast', BLACK, gloss=.5) for k in range(6)]
        elif kind == 'paper': g.box((u * .1, 0, z - .001), (u * .62, hh * .70, .004), 'card', (.64, .60, .49), b=0, gloss=.08); spot(a, 'print', 'trace', (u * .1, 0, z - .0035), u * .60, hh * .68); g.tube([(-u * .38, 0, z), (-u * .38, 0, z - .02)], [.022, .018], 18, 'plast', BLACK, gloss=.5); g.tube([(u * .42, hh * .38, z - .012), (-u * .22, hh * .38, z - .012)], .012, 10, 'metal', CHROME, gloss=.6)
def rackb(a, s, n):
    """The instruments: four columns of drawers with handles, and on top the place where the warm air comes out"""
    w, hh, d = s; g, go = a.room, a.goods; zf = -d / 2; q = np.random.default_rng(12); g.box((0, hh / 2, .03), (w, hh, d - .06), 'paint', (.095, .10, .10), b=.006, gloss=.3, skip='yZ'); W_ = w / 4
    [g.box((-w / 2 + k * W_ + (.016 if k == 0 else -.016 if k == 4 else 0), hh / 2, zf + .02), (.032, hh, .05), 'paint', PALE, b=.006, gloss=.35, snow=.4, skip='y') for k in range(5)]; [g.box((0, y, zf + .02), (w, .05, .05), 'paint', PALE, b=.006, gloss=.35, snow=.4) for y in (.045, hh - .025)]
    COL = [[('vent', .20), ('leds', .16), ('patch', .24), ('scope', .32), ('switch', .12), ('vent', .16), ('leds', .16), ('dials', .22), ('blank', 9)], [('blank', .30), ('switch', .12), ('switch', .12), ('paper', .34), ('dials', .24), ('leds', .22), ('patch', .22), ('vent', .14), ('blank', 9)], [('vent', .30), ('leds', .12), ('leds', .12), ('blank', .18), ('switch', .12), ('scope', .32), ('dials', .22), ('patch', .20), ('vent', 9)], [('blank', .22), ('patch', .24), ('vent', .16), ('dials', .24), ('leds', .22), ('paper', .30), ('switch', .12), ('leds', .10), ('blank', 9)]]
    with a.at((0, 0, zf + .012)):
        for k, col in enumerate(COL):
            y = .075; x = -w / 2 + (k + .5) * W_
            for kind, u in col: u = min(u, hh - .055 - y); unit_(a, x, y + u / 2, W_ - .04, u, kind, q) if u > .05 else None; y += u
    with a.at((0, 0, zf + .0)): go.box((-W_ / 2, hh - .025, -.007), (.30, .034, .003), 'card', (.62, .58, .46), b=0, gloss=.2); spot(a, 'print', 'label0', (-W_ / 2, hh - .025, -.0088), .27, .030)
    rail(a, (-w / 2 + .12, hh - .16, zf - .012), (w / 2 - .12, hh - .16, zf - .012)) if 0 else None
    # the top: a grille with warm air, a blanket somebody has folded on it, straps round what is stored behind
    go.box((0, hh + .004, 0), (w, .012, d), 'paint', (.13, .135, .135), b=.004, gloss=.3); [go.box((-.55, hh + .012, -d / 2 + .10 + k * .030), (.86, .004, .012), 'plast', (.008, .008, .009), b=0) for k in range(14)]
    [cm.pad(go, (.52 + .012 * k, hh + .010 + k * .042, -.02 + .01 * k), (.74 - .02 * k, .046, .46 - .02 * k), 'weave', t, k=9., fat=.02, n=14, seed=k + 3, gloss=.03, turn=.06 - .05 * k, sag=.012) for k, t in enumerate(((.36, .13, .06), (.52, .47, .36)))]
def locker(a, s, n):
    """A step on the way up: a locker with two doors, or a chest with a cushion on it"""
    w, hh, d = s; g, go = a.room, a.goods; zf = -d / 2; T = shade(SLATE2, .02); g.box((0, hh / 2, .02), (w, hh, d - .04), 'paint', T, b=.012, gloss=.35, snow=.35, skip='yZ')
    if hh > 1: [plate(g, (e * (w / 4 - .005), hh / 2 + .03, zf + .02), w / 2 - .03, hh - .16, t=.018, r=.03, tint=shade(T, .03), gloss=.35, snow=.35) for e in (-1, 1)]; [cm.latch(a, e * .06, hh * .62, zf + .002, up=True) for e in (-1, 1)]; card(go, 'signs', 'tools', (-w * .24, hh * .86, zf + .001), .20, gloss=.3); go.box((0, hh + .006, 0), (w - .02, .014, d - .02), 'rubber', (.035, .036, .038), b=.004, gloss=.2)
    else: plate(g, (0, hh / 2, zf + .02), w - .06, hh - .14, t=.018, r=.03, tint=shade(T, .03), gloss=.35, snow=.35); cm.latch(a, 0, hh * .70, zf + .002); cm.pad(go, (0, hh - .012, 0), (w - .03, .075, d - .03), 'leather', (.105, .046, .021), k=7., fat=.03, n=14, seam=(.05, .022, .010), seed=9, gloss=.40)
def ledge(a, s, n):
    """The bench under the window. In the middle it is padded, and behind it warm air comes out of a duct along the foot of the panes"""
    w, hh, d = s; g, go = a.room, a.goods; side = n - SIDE0; zf = -d / 2; m = 6
    g.box((0, hh / 2, .03), (w, hh, d - .06), 'paint', SLATE, b=.01, gloss=.3, skip='yZxX'); g.box((0, .045, zf + .055), (w, .09, .02), 'rubber', DARK, b=0, skip='yY')
    for k in range(m): x = -w / 2 + (k + .5) * w / m; plate(g, (x, hh / 2 + .03, zf + .03), w / m - .02, hh - .12, t=.018, r=.025, tint=shade(SLATE2, .04), gloss=.35, snow=.3); [go.box((x, hh / 2 - .06 + j * .02, zf + .0115), (w / m * .55, .009, .003), 'plast', (.010, .010, .011), b=0) for j in range(6)] if k % 2 else cm.latch(a, x + .32, hh * .72, zf + .012)
    cm.wood(g, (0, hh - .012, 0), (w, .026, d), OAK, grain=0, b=.008); g.box((0, hh + .06, .26), (w, .13, d - .56), 'paint', shade(SLATE2, .02), b=.012, gloss=.35, snow=.3, skip='yZxX'); [go.box((k * .021 - w * .40, hh + .1265, d / 2 - .20), (.011, .003, .13), 'plast', (.010, .010, .011), b=0) for k in range(int(w * .8 / .021))]
    rail(a, (-w / 2 + .35, hh - .055, zf + .012), (-.35, hh - .055, zf + .012), off=.06); rail(a, (.35, hh - .055, zf + .012), (w / 2 - .35, hh - .055, zf + .012), off=.06)
    [rail(a, (e * .10, hh + .126, zf + .60), (e * (w / 2 - .22), hh + .126, zf + .60), n=(0, 1, 0), off=.18) for e in (-1, 1)]  # to hold on to, and so that nobody leans on the glass
    if side == 0:
        [cm.pad(go, (e * .52, hh + .001, zf + .27), (1.02, .085, .50), 'weave', (.36, .115, .045), k=8., fat=.03, n=18, seam=(.20, .06, .02), seed=30 + e, folds=.002, gloss=.05, sag=.010) for e in (-1, 1)]; cm.cushion(a, (.86, hh + .086, -.02), .36, 12, turn=-.3, lean=-.35) if 0 else cm.pad(go, (.80, hh + .080, zf + .28), (.40, .12, .36), 'knit', (.52, .47, .36), k=3.4, fat=.10, n=14, seed=5, gloss=.02, turn=.4)
        telescope(a, (2.35, hh, zf + .28))
    elif side == 1: cm.volumes(a, -1.45, -.95, hh, .10, 77) if 0 else None; cm.pot(a, (-2.2, hh, zf + .28), r=.08, hh=.13); cm.plant(a, (-2.2, hh + .11, zf + .28), 2, 44, 1.0)
    else:
        with a.at((1.9, hh + .001, zf + .27), ay=-.2): go.box((0, .10, 0), (.46, .20, .30), 'leather', (.13, .07, .035), b=.014, gloss=.4); go.box((0, .135, 0), (.462, .006, .302), 'metal', BRASS, b=.001, gloss=.6); [go.box((e * .14, .135, -.154), (.03, .034, .008), 'metal', BRASS, b=.003, gloss=.7) for e in (-1, 1)]; card(go, 'signs', 'tag5', (0, .06, -.151), .11, gloss=.3)
def dividers(a): g = a.goods; [g.tube([(0, 0, .06), (e * .030, 0, -.09)], [.0042, .0012], 8, 'metal', BRASS if e > 0 else CHROME, gloss=.8) for e in (-1, 1)]; g.tube([(0, -.006, .06), (0, .006, .06)], .010, 14, 'metal', BRASS, gloss=.8)
def glasses(a, y=0., strap_=True):
    """Binoculars"""
    M_ = a.at((0, y, 0)); M_.__enter__(); g = a.goods; [(g.tube([(e * .034, .034, -.075), (e * .034, .034, -.02), (e * .036, .034, .0), (e * .044, .034, .02), (e * .046, .034, .085)], [.019, .021, .022, .028, .031], 22, 'rubber', (.030, .032, .030), gloss=.35), g.tube([(e * .046, .034, .0852), (e * .046, .034, .0858)], .027, 20, 'plast', (.03, .02, .04), gloss=.98), g.tube([(e * .034, .034, -.0752), (e * .034, .034, -.090)], [.019, .016], 18, 'rubber', (.02, .02, .021), gloss=.2)) for e in (-1, 1)]; g.tube([(0, .036, -.055), (0, .036, .02)], .010, 14, 'metal', BLACK, gloss=.5); g.box((0, .036, .0), (.05, .012, .05), 'metal', BLACK, b=.003, gloss=.4); strap_ and g.tube(curve([(-.058, .036, -.03), (-.12, .006, -.05), (-.10, .004, -.14), (.05, .004, -.16), (.13, .006, -.07), (.058, .036, -.03)], .02), .0035, 6, 'leather', (.09, .045, .02), caps=False); M_.__exit__()
def telescope(a, c):
    """The captain's own, of brass, on three legs of wood. It is tied down with a cord"""
    g = a.goods; c = np.array(c, float); t = c + (0, .52, 0); [g.tube([c + (.17 * math.cos(b), 0, .17 * math.sin(b)), t], .010, 8, 'wood', OAK2, gloss=.5) for b in (.4, 2.5, 4.6)]; g.tube([t - (0, .02, 0), t + (0, .05, 0)], .020, 16, 'metal', BRASS, gloss=.75)
    with a.at(tuple(t + (0, .075, 0)), ay=.35, ax=-.22): g.tube([(0, 0, -.30), (0, 0, -.12), (0, 0, -.118), (0, 0, .12), (0, 0, .122), (0, 0, .36)], [.017, .017, .023, .023, .031, .031], 26, 'metal', BRASS, gloss=.8); g.tube([(0, 0, .36), (0, 0, .385)], .035, 26, 'metal', BRASS, gloss=.7); g.tube([(0, 0, .3855), (0, 0, .386)], .030, 24, 'plast', (.02, .025, .03), gloss=.98); g.tube([(0, 0, -.30), (0, 0, -.325)], [.020, .023], 20, 'plast', BLACK, gloss=.5); g.tube([(0, 0, -.06), (0, 0, .08)], .0245, 26, 'leather', HIDE2, gloss=.4)
def repeaters(a):
    """The instruments over the window. From every chair they can be read without looking down"""
    with a.at((0, 3.74, Z1 - .30), ax=.30):
        g, go = a.room, a.goods; w = 1.86; g.box((0, 0, .02), (w, .34, .22), 'paint', SLATE2, b=.02, gloss=.35, snow=.3); [g.beam((e * .70, .15, .05), (e * .70, .46, .20), .05, .05, 'paint', PALE, b=.006) for e in (-1, 1)]; [dial(a, (x, 0, -.090), .112, nm, lit=.30) for x, nm in ((.70, 'big0'), (.42, 'big1'), (-.42, 'big2'), (-.70, 'big3'))]
        with a.at((0, .0, -.092)): plate(go, (0, 0, 0), .46, .19, t=.012, r=.02, b=.003, layer='plast', tint=BLACK, gloss=.5); spot(a, 'live', 'clock', (0, 0, -.0125), .42, .15); light(a, (0, 0, -.03), (1, 0, 0), (0, 0, -1), .4, .14, 3., (1., .66, .25))
SIDE0 = 0
MAKE = dict(desk=desk, chair=chair, plot=table, ledge=ledge, rackb=rackb, box=locker, files=files)
def furniture(a):
    global SIDE0; L = h.ROOMS['bridge']; SIDE0 = next(n for n, o in enumerate(L) if o['k'] == 'ledge')
    for n, o in enumerate(L):
        i, d, x = o['on']; b = i * T30; c = (math.sin(b) * d + math.cos(b) * x, Y + o.get('y', 0), math.cos(b) * d - math.sin(b) * x)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): MAKE[o['k']](a, o['size'], n) if o['id'] != 'k1' else slide(a)
def all_(a):
    was = cm.NOW[:]; cm.NOW[:] = [a]; SPOTS.clear()
    for i in range(-N, N + 1): shell(a, i); h.core(a, i, Y, LOW, 7)
    bulkhead(a, 1); bulkhead(a, -1); furniture(a); k = len(kit.LIGHTS)
    with a.at((0, Y, 0)): h.door(a); h.intercom(a); repeaters(a)
    kit.LIGHTS[k:] = [(*l[:7], l[7] * (.20 if l[7] > 20 else 1), *l[8:]) for l in kit.LIGHTS[k:]]
    with a.side(-1, Y): rail(a, (-.75, 1.02, OUT + .02), (.75, 1.02, OUT + .02), n=(0, 0, 1))
    with a.side(1, Y): rail(a, (-.9, 1.62, OUT + .02), (.9, 1.62, OUT + .02), n=(0, 0, 1))
    with a.side(0, Y): F_ = a.at((-1.32, 1.98, OUT + .02), ay=PI); F_.__enter__(); F.bell(a, (0, 0, 0)); F_.__exit__()
    cm.NOW[:] = was
