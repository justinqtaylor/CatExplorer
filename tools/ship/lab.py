# python lab.py <work folder> : puts the laboratory together (deck 3) and writes a world.pkl of its own, like cabins.py. What stands where is in src/levels/ship/lab.json.
# One light room: a table for whoever is being examined, a bench with a microscope, a bed, a computer that is always warm, and a chair on springs in which one is weighed while nothing weighs anything.
# Looked at while it was built: laboratories of research ships, doctors' rooms of the seventies, and the device for measuring body mass on a space station (a seat on a spring: the heavier, the slower it swings).
import sys, os, json, math, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
import kit, hold as h, commons as cm, fittings as F, cabins as cb
P, K = h.P, h.DECK['lab']; Y, H = K['y'], K['h']; HULL, OUT, TAN = h.HULL, h.OUT, h.TAN; N = P['rooms']['lab']['n']; PI = math.pi; pr = cm.pr
PLAN = json.load(open(h.SHIP + 'lab.json')); PR, PY, (PI_, PX) = PLAN['pane']['r'], PLAN['pane']['y'], PLAN['pane']['on']
OAK, OAK2, BRASS, WARM, SOFT = cm.OAK, cm.OAK2, cm.BRASS, cm.WARM, cm.SOFT
IVORY, MINT, PINE, IRON, COOL, LEATHER = (.56, .535, .465), (.200, .325, .262), (.075, .165, .130), (.205, .20, .20), (.93, .97, 1.), (.050, .135, .105)
wood, light = cb.wood, cb.light
def _tube(self, p, r, *a, _own=kit.Geo.tube, **k):
    """Small things get their light at their corners. A long straight tube has none in between, and its ends are often inside of something, so it would be black: it gets some more"""
    if len(p) == 2 and np.isscalar(r): p = np.asarray(p, float); L = np.linalg.norm(p[1] - p[0]); p = p[0] + (p[1] - p[0]) * np.r_[0, np.linspace(.035 / L, 1 - .035 / L, max(3, int(L / .16) + 1)), 1][:, None] if L > .24 else p
    return _own(self, p, r, *a, **k)
kit.Geo.tube = _tube
def steel(g, c, d, **k): g.box(c, d, 'metal', (.47, .475, .465), b=.004, gloss=.62, **k)
def handle(go, x, y, z, L=.12, up=False): e = np.array([0, L / 2, 0] if up else [L / 2, 0, 0]); go.tube([np.array([x, y, z - .022]) - e, np.array([x, y, z - .022]) + e], .0065, 10, 'metal', STEEL, gloss=.7); [go.beam(np.array([x, y, z - .022]) + s * e * .8, np.array([x, y, z]) + s * e * .8, .009, .009, 'metal', STEEL, gloss=.6) for s in (-1, 1)]
def front(a, x, y, z, w, hh, tint, up=False): plate(a.room, (x, y, z), w, hh, t=.018, r=.022, tint=shade(tint, .02), gloss=.5, snow=.15); handle(a.goods, x, y + (0 if up else hh * .28), z - .018, .11 if not up else .16, up)

# ---- the room
def room(a):
    was = h.Y, h.H, h.PINK, h.WHITE, h.PALE; h.Y, h.H = Y, H; h.PINK, h.WHITE = MINT, IVORY; W2 = HULL * TAN; ax = ((1, 0, 0), (0, 0, 1)); pts = lambda z0, z1, y=0.: [(-z1 * TAN, y, z1), (z1 * TAN, y, z1), (z0 * TAN, y, z0), (-z0 * TAN, y, z0)]
    for i in range(-N, N + 1):
        h.core(a, i, Y, H, 3); q = np.random.default_rng(3000 + i); g = a.room
        with a.side(i, Y):
            zs = np.linspace(OUT - .05, HULL + .03, 9)  # a floor of linoleum, laid in rings: pale green, and every other ring a little darker
            for r, (z0, z1) in enumerate(zip(zs, zs[1:])): g.poly(pts(z0, z1), 'cork', shade((.185, .245, .205) if r % 2 else (.30, .335, .285), .012), n=(0, 1, 0), axes=ax, off=q.random(2), gloss=.50)
            for z0, z1 in zip(zs[::2], zs[2::2]): g.poly(pts(z0, z1, H - .012)[::-1], 'paint', shade((.60, .585, .54), .01), n=(0, -1, 0), axes=ax, off=q.random(2), gloss=.25)
            [steel(g, (0, H - .025, z), (2 * z * TAN, .03, .06)) for z in (6.0, 10.9)]
            z = 6.55; g.poly(pts(z, z + .07, .0015), 'paint', (.50, .155, .030), n=(0, 1, 0), axes=ax, off=(0, 0), gloss=.45)  # a line goes round the room, at which one waits until one is called
            # pipes for air under the ceiling, and a tray with cables
            for z, r_, t_ in ((7.75, .15, MINT), (8.16, .085, IVORY)): e = z * TAN; a.goods.tube([(-e, H - .24, z), (e, H - .24, z)], r_, 24, 'paint', t_, gloss=.5, caps=False); [a.goods.tube([(x - .03, H - .24, z), (x + .03, H - .24, z)], r_ + .014, 24, 'metal', STEEL, gloss=.6) for x in (-e + .04, -.75, .75, e - .04)]; [a.goods.tube([(x, H - .24 + r_, z), (x, H, z)], .008, 7, 'metal', STEEL, gloss=.6) for x in (-.75, .75)]
            e = 11.45 * TAN; [g.box((0, H - .20, 11.45 + s_ * .15), (2 * e, .06, .012), 'metal', STEEL, b=.002, gloss=.5) for s_ in (-1, 1)]; [g.box((x, H - .225, 11.45), (.04, .010, .30), 'metal', STEEL, b=.002, gloss=.5) for x in np.linspace(-e + .1, e - .1, 12)]; cables(a.goods, [(-e, H - .19, 11.45), (0, H - .195, 11.45), (e, H - .19, 11.45)], n=8, wide=.03, seed=40 + i)
            hole = i == PI_; F_ = HULL - .01; g.box((0, H / 2, HULL + .30), (2 * W2 + .4, H, .04), 'paint', (.20, .18, .14), skip='xXyYZ', b=0) if not hole else [g.box(((x0 + x1) / 2, (y0 + y1) / 2, HULL + .30), (x1 - x0, y1 - y0, .04), 'paint', (.20, .18, .14), skip='xXyYZ', b=0) for O_ in (PR + .06,) for x0, x1, y0, y1 in ((-W2 - .2, PX - O_, 0, H), (PX + O_, W2 + .2, 0, H), (PX - O_, PX + O_, 0, PY - O_), (PX - O_, PX + O_, PY + O_, H))]
            e = np.linspace(-W2, W2, 6) if not hole else np.array([-W2, -1.75, PX - .64, PX + .64, 2.2, W2])
            for x0, x1 in zip(e, e[1:]):  # sheets of enamel, green below and ivory above, with a strip of steel between them
                w = x1 - x0 - .012; plate(g, ((x0 + x1) / 2, .55, F_), w, .86, t=.022, r=.03, tint=shade(MINT, .02), gloss=.5, snow=.2)
                if hole and x0 < PX < x1: plate(g, (PX, PY, F_), w, 1.28, t=.02, r=.03, tint=IVORY, gloss=.45, hole=(2 * PR + .02, 2 * PR + .02, PR + .0095), seg=14); plate(g, (PX, (PY + .65 + H - .02) / 2, F_), w, H - .02 - PY - .65, t=.02, r=.02, tint=IVORY, gloss=.45)
                else: plate(g, ((x0 + x1) / 2, (1.06 + H - .02) / 2, F_), w, H - 1.08, t=.022, r=.03, tint=shade(IVORY, .015), gloss=.45, snow=.12); bolts(a.goods, [(x, y, F_ - .022) for x in (x0 + .05, x1 - .05) for y in np.linspace(1.14, H - .1, 5)])
            steel(g, (0, 1.02, F_ - .008), (2 * W2, .055, .035)); g.box((0, .06, F_ - .006), (2 * W2, .12, .04), 'rubber', DARK, b=.006, gloss=.3)
            if hole: ring(a, PX, F_)
        with a.at((0, Y, 0), ay=(i + .5) * T30):
            if i < N: c = math.cos(PI / 12); a.room.beam((0, 0, HULL / c - .02), (0, H, HULL / c - .02), .12, .09, 'paint', PINE, b=.010, gloss=.45); a.goods.beam((0, H - .045, OUT / c + .05), (0, H - .045, HULL / c), .07, .07, 'paint', PINE, b=.008, gloss=.45)
    [h.bulkhead(a, s, 'lab', False) for s in (-1, 1)]; h.Y, h.H, h.PINK, h.WHITE, h.PALE = was
def ring(a, bx, F_):
    """The rim of the round window, as in the cabins"""
    with a.at((bx, PY, F_)):
        t = pr(57); c = lambda r, z: np.stack([r * np.cos(t), r * np.sin(t), 0 * t + z], 1); a.goods.tube(c(PR + .055, -.026), .030, 14, 'metal', STEEL, gloss=.68, caps=False); a.goods.tube(c(PR + .004, -.012), .012, 10, 'rubber', DARK, gloss=.3, caps=False); bolts(a.goods, [(math.cos(v) * (PR + .058), math.sin(v) * (PR + .058), -.052) for v in pr(13)[:-1]], r=.011, h=.008)
        A, B = c(PR + .005, -.01), c(PR, .20); n_ = np.stack([-np.cos(t), -np.sin(t), 0 * t], 1); k = np.arange(56); a.goods.put(np.r_[A, B], np.r_[n_, n_], np.tile(np.c_[t, 0 * t], (2, 1)), np.concatenate([np.stack([k, k + 1, 58 + k], 1), np.stack([k, 58 + k, 57 + k], 1)]), 'paint', (.52, .50, .44), gloss=.4)

# ---- glass things
def flask(go, c, r, tint=None, kind=0):
    """A vessel of glass, with something in it. kind: 0 a cone, 1 a round one, 2 a beaker, 3 a tall cylinder"""
    G = (.36, .43, .42); x, y, z = c; prof = {0: [(.001, .002), (r, .004), (r, .012), (r * .34, r * 1.7), (r * .32, r * 2.4), (r * .42, r * 2.45)], 1: [(.001, .0), (r * .5, .004), (r * .95, r * .55), (r, r), (r * .85, r * 1.55), (r * .30, r * 1.95), (r * .28, r * 2.7), (r * .38, r * 2.75)], 2: [(.001, .002), (r, .004), (r, r * 2.3), (r * 1.06, r * 2.34)], 3: [(.001, .002), (r * 1.3, .003), (r * 1.3, .010), (r, .014), (r, r * 7), (r * 1.1, r * 7.05)]}[kind]
    go.lathe([(p, y + q) for p, q in prof], 24, 'plast', tint if tint and kind == 3 else G, gloss=.96) if x == 0 == z else None
    with go.at((x, y, z)):
        go.lathe(prof, 24, 'plast', G, gloss=.96)
        if tint: top = prof[-1][1] * .42; pf = [(max(.001, p + .0006), q) for p, q in prof if q <= top] + [(np.interp(top, [q for _, q in prof], [p for p, _ in prof]) + .0006, top), (.001, top)]; go.lathe(pf, 24, 'plast', tint, gloss=.9)
def bottle(go, c, r, hh, tint, label=(.70, .66, .54)):
    with go.at(c): go.lathe([(.001, 0), (r, .003), (r, hh * .68), (r * .42, hh * .82), (r * .40, hh * .90)], 20, 'plast', tint, gloss=.9); go.tube([(0, hh * .89, 0), (0, hh, 0)], r * .5, 16, 'plast', (.05, .05, .055), gloss=.5); b = np.linspace(-1.0, 1.0, 9); strip(go, np.stack([(r + .0008) * np.sin(b), 0 * b + hh * .36, -(r + .0008) * np.cos(b)], 1), np.stack([np.sin(b), 0 * b, -np.cos(b)], 1), hh * .32, layer='card', tint=label, gloss=.1, t=.0006, both=False)
AMBER, BLUEG, CLEAR = (.20, .070, .012), (.03, .09, .26), (.40, .45, .44)

# ---- what stands in it
def exam(a, w, hh, d):
    """The table: a cabinet with drawers, a padded top, paper from a roll, and belts"""
    g, go = a.room, a.goods; g.box((0, .06, 0), (w - .14, .12, d - .14), 'rubber', DARK, b=.004, gloss=.25); g.box((0, .39, 0), (w - .06, .56, d - .06), 'paint', IVORY, b=.012, gloss=.5, snow=.1); steel(g, (0, .685, 0), (w, .03, d))
    for s in (-1, 1):
        with a.at((0, 0, 0), ay=0 if s < 0 else PI): [front(a, (k - 1) * (w - .1) / 3, y, -d / 2 + .042, (w - .1) / 3 - .02, .255, MINT if s < 0 else IVORY) for k in range(3) for y in (.265, .53)]
    cm.pad(go, (-.20, .70, 0), (w - .44, .098, d - .03), 'leather', LEATHER, k=7., fat=.04, n=22, gloss=.45, folds=.003); cm.pad(go, (w / 2 - .235, .70, 0), (.43, .098, d - .03), 'leather', LEATHER, k=7., fat=.04, n=18, gloss=.45, folds=.003)
    go.sheet(lambda u, v: (-w / 2 + .10 + (w - .62) * u, .8115 + .0012 * np.sin(u * 33) * np.sin(v * 9 + 1), (v - .5) * -.46), 30, 6, 'card', (.79, .78, .74), gloss=.08, both=True); go.tube([(-w / 2 - .045, .775, -.25), (-w / 2 - .045, .775, .25)], .042, 24, 'card', (.79, .78, .74), gloss=.08); [go.beam((-w / 2 - .045, .775, s * .27), (-w / 2 + .02, .69, s * .27), .02, .012, 'metal', STEEL, gloss=.6) for s in (-1, 1)]
    for x in (-.52,): z = np.linspace(-1, 1, 25); strip(go, np.stack([0 * z + x, .8125 - .115 * np.abs(z) ** 9, z * (d / 2 + .004)], 1), np.stack([0 * z, 1 - np.abs(z) ** 8, np.sign(z) * np.abs(z) ** 8 + 1e-4], 1), .045, tint=(.10, .13, .20), both=False); go.box((x, .818, -.17), (.07, .014, .06), 'metal', STEEL, b=.004, gloss=.6)
def scale(a, w, hh, d):
    """The scale: a plate of steel on a flat box, and a small screen on a post at the back"""
    g, go = a.room, a.goods; g.box((0, .024, 0), (w, .044, d), 'paint', IVORY, b=.010, gloss=.5); go.box((0, .058, 0), (w - .03, .022, d - .03), 'metal', (.50, .505, .495), b=.006, gloss=.66); [go.tube([(x, .046, z), (x, .054, z)], .02, 12, 'rubber', DARK) for x in (-.16, .16) for z in (-.14, .14)]
    go.beam((0, .02, d / 2 - .004), (0, .30, d / 2 + .02), .035, .022, 'metal', STEEL, b=.004, gloss=.6)
    with a.at((0, .36, d / 2 + .02), ax=.16): go.box((0, 0, 0), (.27, .125, .045), 'paint', IVORY, b=.012, gloss=.5); go.box((0, .0, -.0235), (.225, .082, .004), 'plast', (.012, .020, .016), b=.001, gloss=.9)
def glass(a, w, hh, d):
    """A cabinet along the wall: drawers below, bottles, jars and books behind bars above"""
    g, go = a.room, a.goods; q = np.random.default_rng(3100); steel(g, (0, .87, -.06), (w + .02, .035, d + .10)); g.box((0, .06, .0), (w - .06, .12, d - .06), 'rubber', DARK, b=.004, gloss=.25); g.box((0, .49, -.03), (w, .74, d + .02), 'paint', IVORY, b=.008, gloss=.5); n = 5
    for k in range(n): x = (k - 2) * w / n; [front(a, x, y, -d / 2 - .044, w / n - .02, .225, MINT) for y in (.255, .49, .725)]; card(go, 'signs', f'tag{k}', (x + .20, .76, -d / 2 - .0635), .07)
    ys = (1.02, 1.42, 1.80); g.box((0, (1. + hh) / 2, d / 2 - .02), (w, hh - 1., .02), 'paint', PINE, b=0, gloss=.35); [g.box((x, (1. + hh) / 2, .06), (.025, hh - 1., d - .14), 'paint', IVORY, b=.003, gloss=.5) for x in (-w / 2, -w / 6, w / 6, w / 2)]; [g.box((0, y - .012, .06), (w, .022, d - .14), 'paint', IVORY, b=.003, gloss=.5) for y in ys + (hh,)]; zf = -d / 2 + .13
    [cm.bar(a, (-w / 2 + .01, y + .10, zf + .008), (w / 2 - .01, y + .10, zf + .008), .0055, tint=STEEL, off=.0) for y in ys]
    for r, y in enumerate(ys):
        for c in range(3):
            x0, x1 = -w / 2 + .04 + c * w / 3, -w / 2 - .04 + (c + 1) * w / 3
            if (r, c) in ((0, 2), (2, 0)): cm.volumes(a, x0, x1 - .1, y, zf + .03, 3110 + r * 3 + c, hh=(.20, .28), deep=.18); continue
            x = x0 + .05
            while x < x1 - .03:
                t = q.random(); rr = q.uniform(.034, .050); z = q.uniform(.0, .08)
                if t < .55: bottle(go, (x, y, z), rr, q.uniform(.15, .24), [AMBER, AMBER, BLUEG, CLEAR][int(q.integers(4))])
                elif t < .85: flask(go, (x, y, z), rr * 1.25, [(.05, .22, .20), (.42, .20, .03), (.30, .045, .07), None][int(q.integers(4))], int(q.integers(3)))
                else: go.box((x, y + .06, z), (.085, .12, .12), 'paint', shade([MINT, (.52, .12, .05), IVORY][int(q.integers(3))], .04), b=.005, gloss=.4)
                x += rr * 2 + q.uniform(.02, .06)
    go.box((0, hh - .03, zf + .03), (w - .1, .012, .03), 'plast', COOL, b=.003, emit=1.1); light(a, (0, hh - .04, zf + .03), (1, 0, 0), (0, -1, .5), w - .15, .03, 70., COOL, 170); light(a, (0, 1.38, zf + .02), (1, 0, 0), (0, -1, .3), w - .2, .02, 24., COOL, 170)
    # on the counter: a tray, a mug with thermometers, and a plant that somebody has given her
    cm.pot(a, (-1.35, .888, -.12), .075, .11, (.10, .20, .22)); cm.plant(a, (-1.35, .98, -.12), 1, 3120); go.box((.55, .894, -.14), (.42, .012, .26), 'metal', STEEL, b=.004, gloss=.7); [go.tube([(.40 + k * .055, .905, -.23), (.40 + k * .055, .905, -.05)], .0045, 8, 'metal', STEEL, gloss=.8) for k in range(6)]; [bottle(go, (1.05 + k * .10, .888, -.12 + .03 * (k % 2)), .036, .15, (AMBER, CLEAR, BLUEG)[k]) for k in range(3)]
def bench(a, w, hh, d):
    """The bench: steel on top, a sink, the microscope, tubes in a rack, a thing that spins, and burners with round flasks over them"""
    g, go = a.room, a.goods; q = np.random.default_rng(3200); g.box((0, .06, .03), (w - .06, .12, d - .14), 'rubber', DARK, b=.004, gloss=.25); g.box((0, .49, .02), (w, .74, d - .06), 'paint', IVORY, b=.008, gloss=.5); steel(g, (0, hh - .02, 0), (w + .02, .04, d)); n = 6
    for k in range(n): x = (k - 2.5) * w / n; (front(a, x + .0, .47, -d / 2 + .030, w / n - .02, .66, MINT, True) if k in (0, 5) else [front(a, x, y, -d / 2 + .030, w / n - .02, .215, MINT) for y in (.245, .47, .695)])
    z = d / 2 - .02; [g.box((0, y, z - .06), (w - .1, .02, .17), 'paint', IVORY, b=.003, gloss=.5) for y in (1.34, 1.70)]; [go.beam((x, 1.10, z + .0), (x, 1.78, z), .03, .02, 'metal', STEEL, gloss=.55) for x in (-w / 2 + .2, 0, w / 2 - .2)]
    for y in (1.35, 1.71):
        x = -w / 2 + .12
        while x < w / 2 - .12: r = q.uniform(.034, .05); (bottle(go, (x, y, z - .06), r, q.uniform(.14, .22), [AMBER, CLEAR, BLUEG, AMBER][int(q.integers(4))]) if q.random() < .7 else flask(go, (x, y, z - .06), r * 1.2, [(.05, .22, .20), (.42, .20, .03), None][int(q.integers(3))], int(q.integers(4)) % 3)); x += 2 * r + q.uniform(.015, .10)
        cm.bar(a, (-w / 2 + .06, y + .07, z - .15), (w / 2 - .06, y + .07, z - .15), .005, tint=STEEL, off=0.)
    go.box((0, 1.325, z - .09), (w - .3, .012, .04), 'plast', COOL, b=.003, emit=1.2); light(a, (0, 1.315, z - .09), (1, 0, 0), (0, -1, -.25), w - .35, .04, 120., COOL, 170)
    micro(a, (-.55, hh, -.02)); box_ = (-.98, hh, -.10); go.box((box_[0], hh + .02, box_[2]), (.24, .04, .17), 'wood', OAK2, b=.005, gloss=.4); [go.box((box_[0] - .09 + k * .020, hh + .044, box_[2]), (.0016, .026, .078), 'plast', (.45, .52, .50), b=0, gloss=.95) for k in range(10)]
    # tubes in a rack
    with a.at((-1.45, hh, -.02)): [go.box((0, y, 0), (.34, .008, .09), 'wood', OAK, b=.002, gloss=.35) for y in (.012, .06, .11)]; [go.box((s * .165, .06, 0), (.010, .12, .09), 'wood', OAK, b=.002, gloss=.35) for s in (-1, 1)]; [(go.tube([(x, .018, 0), (x, .165, 0)], .0105, 14, 'plast', CLEAR, gloss=.96), go.tube([(x, .018, 0), (x, .018 + f, 0)], .0110, 14, 'plast', c, gloss=.9)) for x, f, c in zip(np.linspace(-.13, .13, 7), (.05, .07, .03, .08, .06, .045, .07), ((.42, .05, .04), (.45, .22, .03), (.05, .22, .20), (.05, .12, .32), (.42, .05, .04), (.25, .30, .05), (.45, .22, .03)))]
    # what spins, with its lid closed
    with a.at((.05, hh, .02)): g.box((0, .10, 0), (.34, .20, .34), 'paint', MINT, b=.03, gloss=.5); go.lathe([(.001, .262), (.08, .255), (.135, .232), (.142, .20)], 30, 'plast', (.10, .13, .12), gloss=.92); [go.tube([(x, .10, -.17), (x, .10, -.188)], .022, 18, 'plast', (.05, .05, .055), gloss=.6) for x in (-.08, .0)]; go.tube([(.09, .10, -.170), (.09, .10, -.176)], .010, 12, 'plast', (.10, .62, .20), gloss=.8, emit=1.2)
    # three flasks on stands, one after the other, with a bent tube between them
    for k, (x, t, kk) in enumerate(((.62, (.05, .24, .21), 1), (.92, (.44, .20, .03), 0), (1.20, (.30, .045, .07), 1))):
        go.tube([(x, hh, .12), (x, hh + .42, .12)], .006, 9, 'metal', STEEL, gloss=.7); go.box((x, hh + .006, .06), (.14, .012, .18), 'metal', IRON, b=.003, gloss=.45); e = pr(25); go.tube(np.stack([x + .042 * np.cos(e), 0 * e + hh + .115, .042 * np.sin(e)], 1), .004, 7, 'metal', STEEL, gloss=.6, caps=False); go.beam((x, hh + .115, .042), (x, hh + .115, .12), .008, .008, 'metal', STEEL, gloss=.6); flask(go, (x, hh + .12, 0), .062 if kk else .058, t, kk); go.tube([(x, hh + .012, 0), (x, hh + .07, 0)], [.022, .009], 14, 'metal', BRASS, gloss=.7)
    for x0, x1 in ((.62, .92), (.92, 1.20)): go.tube(curve([(x0, hh + .27, 0), (x0, hh + .36, 0), (x0 + .05, hh + .40, 0), (x1 - .05, hh + .38, 0), (x1, hh + .34, 0), (x1, hh + .25, 0)], .02), .0045, 8, 'plast', CLEAR, gloss=.95)
    # the sink
    g.box((1.58, hh + .001, -.02), (.34, .006, .40), 'metal', (.40, .405, .395), b=.002, gloss=.6); go.box((1.58, hh + .005, -.02), (.28, .003, .34), 'metal', (.09, .092, .09), b=0, gloss=.5); go.tube(curve([(1.58, hh, .24), (1.58, hh + .26, .24), (1.58, hh + .32, .16), (1.58, hh + .30, .05), (1.58, hh + .24, .04)], .02), .011, 12, 'metal', STEEL, gloss=.78)
    with a.at((-.18, hh + .002, -.18), ay=.15, ax=-PI / 2): F.clipboard(a, (0, 0, 0), 'list1', w=.21)
def micro(a, c):
    """The microscope, black and brass. One looks into it from -z"""
    go = a.goods; B = (.030, .032, .034)
    with a.at(c):
        go.box((0, .016, .0), (.15, .032, .22), 'paint', B, b=.010, gloss=.62); go.beam((0, .03, .075), (0, .20, .085), .045, .040, 'paint', B, b=.010, gloss=.62); go.tube(curve([(0, .19, .085), (0, .25, .080), (0, .285, .045), (0, .285, .01)], .012), .022, 14, 'paint', B, gloss=.62)
        go.box((0, .115, -.005), (.12, .010, .12), 'paint', B, b=.003, gloss=.5); go.box((0, .1215, -.005), (.072, .0014, .025), 'plast', (.50, .56, .54), b=0, gloss=.95); [go.beam((s * .035, .123, .02), (s * .028, .123, -.012), .006, .002, 'metal', STEEL, gloss=.75) for s in (-1, 1)]
        go.tube([(0, .255, -.005), (0, .205, -.005)], .024, 18, 'metal', BRASS, gloss=.76)
        for b in (0, 2.094, 4.189): o = np.array([.013 * math.sin(b), 0, .013 * math.cos(b) - .005]); go.tube([o + (0, .205, 0), o * 1.0 + (0, .158 if b == 0 else .172, 0)], [.0095, .006], 14, 'metal', BRASS, gloss=.78)
        with a.at((0, .28, .005), ax=-.62): go.tube([(0, -.01, 0), (0, .115, 0)], .019, 20, 'metal', BRASS, gloss=.76); go.tube([(0, .11, 0), (0, .150, 0)], [.022, .024], 20, 'rubber', B, gloss=.4); go.tube([(0, .150, 0), (0, .152, 0)], .016, 18, 'plast', (.02, .03, .04), gloss=.95)
        [go.tube([(s * .022, y, .080), (s * .045, y, .080)], .017 if y > .12 else .012, 18, 'metal', BRASS, gloss=.7) for s in (-1, 1) for y in (.145, .075)]; go.tube([(0, .032, -.005), (0, .048, -.005)], .026, 20, 'plast', (1., .93, .80), gloss=.4, emit=2.5)
    light(a, (c[0], c[1] + .06, c[2] - .005), (1, 0, 0), (0, 1, 0), .05, .05, 7., SOFT, 170)
def stool(a, w, hh, d):
    go = a.goods; go.tube([(0, 0, 0), (0, .02, 0)], .17, 28, 'metal', IRON, gloss=.5); go.tube([(0, .02, 0), (0, hh - .06, 0)], .024, 16, 'metal', STEEL, gloss=.68); e = pr(33); go.tube(np.stack([.14 * np.cos(e), 0 * e + .20, .14 * np.sin(e)], 1), .009, 9, 'metal', STEEL, gloss=.68, caps=False); [go.tube([(0, .20, 0), (.14 * math.cos(b), .20, .14 * math.sin(b))], .007, 8, 'metal', STEEL, gloss=.6) for b in (0, 2.094, 4.189)]; go.lathe([(.001, hh - .062), (w / 2 - .02, hh - .058), (w / 2, hh - .035), (w / 2 - .012, hh - .006), (.10, hh), (.001, hh)], 32, 'leather', LEATHER, gloss=.45)
def reel(go, c, r):
    x, y, z = c; e = pr(37); go.tube([(x, y, z), (x, y, z - .012)], r * .93, 36, 'plast', (.050, .030, .022), gloss=.5); go.tube(np.stack([x + r * np.cos(e), y + r * np.sin(e), 0 * e + z - .014], 1), .007, 8, 'metal', STEEL, gloss=.75, caps=False); go.tube([(x, y, z - .010), (x, y, z - .024)], r * .32, 24, 'metal', (.50, .50, .49), gloss=.7); [go.beam((x + r * .3 * math.cos(b), y + r * .3 * math.sin(b), z - .018), (x + r * .98 * math.cos(b), y + r * .98 * math.sin(b), z - .018), .030, .005, 'metal', (.48, .48, .47), gloss=.7) for b in (.5, 2.594, 4.689)]
def machine(a, w, hh, d):
    """The computer: three cupboards with reels, lights and a slot for paper. Its heat goes out through the top, and there lies a blanket"""
    g, go = a.room, a.goods; q = np.random.default_rng(3300); g.box((0, .05, .01), (w - .06, .10, d - .08), 'rubber', DARK, b=.004, gloss=.25); g.box((0, .84, 0), (w, hh - .10, d), 'paint', (.44, .43, .375), b=.018, gloss=.45); zf = -d / 2
    for k in range(3):
        x = (k - 1) * w / 3; plate(g, (x, .40, zf - .002), w / 3 - .03, .56, t=.014, r=.02, tint=MINT, gloss=.45); [go.box((x, .20 + j * .026, zf - .018), (w / 3 - .16, .007, .006), 'paint', PINE, b=0, gloss=.3) for j in range(9)]
        if k != 1: plate(g, (x, 1.13, zf - .002), w / 3 - .03, .82, t=.014, r=.02, tint=(.060, .068, .066), gloss=.6); reel(go, (x - .13, 1.27, zf - .018), .125); reel(go, (x + .15, 1.12, zf - .018), .125); go.box((x + .0, .85, zf - .022), (.24, .08, .015), 'metal', STEEL, b=.004, gloss=.7); go.tube(curve([(x - .24, 1.24, zf - .026), (x - .15, .92, zf - .03), (x, .88, zf - .034), (x + .17, .90, zf - .03), (x + .27, 1.10, zf - .026)], .03), .003, 5, 'plast', (.05, .03, .02), gloss=.6)
        else:
            plate(g, (x, 1.13, zf - .002), w / 3 - .03, .82, t=.014, r=.02, tint=IVORY, gloss=.5)
            for r in range(5):
                for c in range(10): on = q.random() < .45; go.tube([(x - .245 + c * .054, 1.46 - r * .045, zf - .016), (x - .245 + c * .054, 1.46 - r * .045, zf - .024)], .0095, 9, 'plast', [(1., .42, .06), (.95, .80, .30), (.20, .85, .35)][int(q.integers(3))] if on else (.10, .045, .02), gloss=.8, emit=2.2 if on else 0)
            for c in range(12): go.box((x - .245 + c * .0445, 1.19, zf - .024), (.022, .05, .022), 'plast', [(.60, .57, .50), (.52, .12, .05), (.05, .13, .30)][c % 3 if c % 4 else 0], b=.004, gloss=.5)
            go.box((x, 1.02, zf - .018), (.46, .14, .01), 'plast', (.012, .020, .016), b=.002, gloss=.9); go.box((x, .885, zf - .020), (.40, .012, .02), 'metal', STEEL, b=.002, gloss=.6); go.sheet(lambda u, v: (x + (u - .5) * .34, .885 - .14 * v - .06 * v ** 2, zf - .026 - .05 * np.sin(v * 2.4)), 2, 12, 'card', (.76, .75, .69), gloss=.06, both=True)
    [go.box((x_, hh + .001, 0), (.012, .006, d - .24), 'paint', (.06, .06, .058), b=0, gloss=.3) for x_ in np.linspace(-w / 2 + .1, w / 2 - .1, 34)]
    cm.pad(go, (-.10, hh - .012, -.02), (.86, .055, .62), layer='weave', tint=(.50, .30, .07), k=7., fat=.06, n=18, gloss=.05, folds=.005, turn=.06); cm.pad(go, (-.12, hh + .030, .0), (.76, .032, .54), layer='weave', tint=(.54, .33, .085), k=7., fat=.08, n=18, gloss=.05, folds=.005, turn=-.05)
    light(a, (0, 1.36, zf - .05), (1, 0, 0), (0, 0, -1), .5, .22, 5., (1., .62, .25), 170); cables(go, [(w / 2 - .1, hh, d / 2 - .06), (w / 2 - .1, hh + .5, d / 2 - .04), (w / 2 - .06, H - .05, d / 2 - .04)], n=6, wide=.03, seed=33)
def drawers(a, w, hh, d):
    """A cabinet for cards. Its top is halfway up to the warm place"""
    g = a.room; g.box((0, .05, 0), (w - .06, .10, d - .06), 'rubber', DARK, b=.004, gloss=.25); g.box((0, (hh + .08) / 2, .01), (w, hh - .10, d - .02), 'paint', PINE, b=.010, gloss=.45); wood(g, (0, hh - .015, 0), (w + .02, .03, d + .02), OAK, grain=0, b=.006)
    for r in range(4):
        for c in range(3): x, y = (c - 1) * (w - .04) / 3, .195 + r * .175; plate(g, (x, y, -d / 2 + .002), (w - .04) / 3 - .012, .16, t=.014, r=.012, tint=shade((.10, .20, .16), .04), gloss=.45); a.goods.box((x, y + .02, -d / 2 - .014), (.10, .035, .006), 'metal', BRASS, b=.002, gloss=.65); a.goods.box((x, y + .02, -d / 2 - .0175), (.082, .022, .001), 'card', (.72, .68, .56), b=0, gloss=.1); a.goods.tube([(x - .025, y - .035, -d / 2 - .022), (x + .025, y - .035, -d / 2 - .022)], .006, 9, 'metal', BRASS, gloss=.7)
def bed(a, w, hh, d):
    """The bed for whoever is ill. Nobody is"""
    g, go = a.room, a.goods; T = (.62, .61, .57); [go.tube(curve([(s * w / 2, 0, -d / 2 + .04), (s * w / 2, .95 if s > 0 else .80, -d / 2 + .04), (s * w / 2, 1.02 if s > 0 else .87, 0), (s * w / 2, .95 if s > 0 else .80, d / 2 - .04), (s * w / 2, 0, d / 2 - .04)], .05), .019, 12, 'paint', T, gloss=.6) for s in (-1, 1)]; [go.tube([(s * w / 2, .36, z), (s * w / 2, .90 if s > 0 else .78, z)], .010, 9, 'paint', T, gloss=.6) for s in (-1, 1) for z in (-.22, 0, .22)]
    g.box((0, .37, 0), (w, .07, d - .06), 'paint', T, b=.010, gloss=.5); cm.pad(go, (0, .395, 0), (w - .06, .15, d - .06), 'weave', (.74, .73, .69), k=8., fat=.03, n=18, gloss=.04, seed=3)
    go.sheet(lambda u, v: ((u - .5) * (w * .68) - w * .14, hh - .010 + .010 * np.sin(u * 7 + v * 5) * np.sin(v * PI) - .20 * np.clip(np.abs(2 * v - 1) - .90, 0, 1) * 10 * .9, (v - .5) * (d + .01)), 34, 34, 'weave', (.30, .44, .42), gloss=.03, both=True); go.sheet(lambda u, v: (w * .20 + (u - .5) * .22, hh + .002 + .012 * np.sin(u * PI), (v - .5) * (d - .08)), 8, 14, 'weave', (.76, .75, .71), gloss=.03, both=True)
    with a.at((w / 2 - .30, .54, 0), ax=-.0): cm.pad(go, (0, 0, 0), (.42, .13, d - .28), 'weave', (.77, .76, .72), k=3.2, fat=.10, n=18, gloss=.03, seed=5)
    z = np.linspace(-d / 2, d / 2, 15); [strip(go, np.stack([0 * z + x, hh + .012 - .22 * np.clip(np.abs(z) / (d / 2) - .92, 0, 1) * 10, z], 1), (0, 1, 0), .045, tint=(.10, .13, .20), both=False) for x in (-w * .30, w * .04)]
    # a curtain on a rail, pushed to the foot
    x0, x1 = -w / 2 - .25, w / 2 + .15; zc = -d / 2 - .22; go.tube(curve([(x0, 2.30, d / 2 + .08), (x0, 2.30, zc + .15), (x0 + .15, 2.30, zc), (x1, 2.30, zc)], .05), .013, 10, 'metal', STEEL, gloss=.7); [go.tube([(x_, 2.30, z_), (x_, H, z_)], .008, 8, 'metal', STEEL, gloss=.6) for x_, z_ in ((x0, .2), (x0 + .1, zc + .05), (x1, zc))]
    go.sheet(lambda u, v: (x0 + .16 + .56 * u, 2.28 - 1.92 * v, zc + .05 * np.sin(u * 2 * PI * 7 + .5 * np.sin(v * 4)) * (1 - .15 * v)), 70, 12, 'weave', (.46, .40, .27), gloss=.03, both=True); light(a, (.2, 2.62, -.2), (1, 0, 0), (0, -1, 0), .5, .2, 60., WARM, 165)
def watch(a, w, hh, d):
    """Beside the bed: a screen on wheels that shows a heartbeat, and it is always the same one, because it is only practicing"""
    g, go = a.room, a.goods; [go.tube([(x, .035, z - .01), (x, .035, z + .01)], .035, 16, 'rubber', DARK, gloss=.3) for x in (-.18, .18) for z in (-.14, .14)]; g.box((0, .10, 0), (.44, .05, .36), 'paint', IVORY, b=.010, gloss=.5); go.tube([(0, .12, .06), (0, .92, .06)], .024, 16, 'metal', STEEL, gloss=.65); g.box((0, .55, 0), (.40, .03, .32), 'paint', IVORY, b=.008, gloss=.5); [bottle(go, (-.12 + .09 * k, .566, .0), .028, .11, (CLEAR, AMBER, BLUEG)[k]) for k in range(3)]
    with a.at((0, 1.12, 0), ax=.10): g.box((0, 0, .03), (w, .40, .28), 'paint', MINT, b=.03, gloss=.5); go.box((-.06, .03, -.112), (.32, .26, .008), 'plast', (.010, .022, .016), b=.004, gloss=.92); [go.tube([(.18, .12 - .08 * k, -.11), (.18, .12 - .08 * k, -.132)], .018, 16, 'plast', (.05, .05, .055), gloss=.6) for k in range(3)]; t = np.linspace(-1, 1, 60); y_ = np.zeros(60); [y_.__iadd__(h_ * np.exp(-((t - c) / s_) ** 2)) for c0 in (-.62, .30) for c, h_, s_ in ((c0 - .14, .012, .035), (c0 - .03, -.018, .014), (c0, .095, .016), (c0 + .035, -.030, .016), (c0 + .20, .020, .05))]; go.tube(np.stack([-.06 + .145 * t, .01 + y_, 0 * t - .1165], 1), .0022, 5, 'plast', (.25, 1., .45), emit=5., gloss=.3)
def swing(a, w, hh, d):
    """The chair for weighing when nothing weighs anything: two rails, and between them a seat (a piece of its own, swingseat) that hangs on two long springs"""
    g, go = a.room, a.goods; g.box((0, .03, 0), (w, .06, d), 'paint', PINE, b=.012, gloss=.45); [go.box((x, .062, z), (.05, .006, .05), 'metal', STEEL, b=.002, gloss=.6) for x in (-w / 2 + .05, w / 2 - .05) for z in np.linspace(-d / 2 + .1, d / 2 - .1, 5)]
    for s in (-1, 1): go.tube([(s * .26, .20, -d / 2 + .06), (s * .26, .20, d / 2 - .06)], .018, 16, 'metal', (.55, .55, .54), gloss=.8); [g.box((s * .26, .13, z), (.07, .22, .06), 'paint', IVORY, b=.010, gloss=.5) for z in (-d / 2 + .06, d / 2 - .06)]
    [g.box((0, .20, z), (.46, .06, .05), 'paint', IVORY, b=.010, gloss=.5) for z in (-d / 2 + .06, d / 2 - .06)]
    # the dial that shows how long one swing takes
    go.tube([(w / 2 - .06, .06, d / 2 - .10), (w / 2 - .06, 1.02, d / 2 - .10)], .018, 14, 'metal', STEEL, gloss=.65)
    with a.at((w / 2 - .06, 1.12, d / 2 - .115)): go.tube([(0, 0, .02), (0, 0, -.03)], .135, 36, 'paint', MINT, gloss=.55); go.tube([(0, 0, -.030), (0, 0, -.033)], .118, 34, 'plast', (.72, .70, .62), gloss=.6); [go.beam((math.sin(b) * .088, math.cos(b) * .088, -.0338), (math.sin(b) * .108, math.cos(b) * .108, -.0338), .003 if k % 5 else .006, .0008, 'plast', (.04, .04, .045), b=0) for k, b in enumerate(np.linspace(-2.3, 2.3, 31))]
def cold(a, w, hh, d):
    """The cupboard for samples: cold light behind two panes, and small boxes with numbers"""
    g, go = a.room, a.goods; q = np.random.default_rng(3400); g.box((0, .06, .02), (w - .06, .12, d - .1), 'rubber', DARK, b=.004, gloss=.25); [g.box(c, s, 'paint', IVORY, b=.012, gloss=.5) for c, s in (((0, .28, .01), (w, .32, d - .02)), ((0, hh - .09, .01), (w, .18, d - .02)), ((-w / 2 + .03, hh / 2, .01), (.06, hh - .12, d - .02)), ((w / 2 - .03, hh / 2, .01), (.06, hh - .12, d - .02)))]; g.box((0, 1.1, d / 2 - .06), (w - .1, 1.4, .03), 'paint', (.60, .64, .64), b=0, gloss=.4); front(a, 0, .28, -d / 2 + .002, w - .06, .24, MINT)
    for r, y in enumerate((.50, .86, 1.22)):
        g.box((0, y - .01, .04), (w - .11, .014, d - .2), 'metal', STEEL, b=.002, gloss=.6)
        for k in range(6 if r else 4): x = -w / 2 + .14 + k * (.145 if r else .24); s = (.115, .16) if r else (.20, .22); c = shade([(.05, .22, .30), (.52, .12, .05), IVORY, (.55, .36, .06)][int(q.integers(4))], .04); go.box((x, y + s[1] / 2, -.02), (s[0], s[1], .26), 'plast', c, b=.006, gloss=.5); go.box((x, y + s[1] * .55, -.151), (s[0] * .66, .045, .001), 'card', (.74, .71, .60), b=0, gloss=.1)
    [g.box((s * .235, 1.10, -d / 2 + .012), (.028, 1.26, .024), 'metal', STEEL, b=.004, gloss=.65) for s in (-2.0, 0., 2.0)]; [g.box((0, y, -d / 2 + .012), (w - .04, .028, .024), 'metal', STEEL, b=.004, gloss=.65) for y in (.475, 1.735)]; [handle(go, s * .06, 1.10, -d / 2 + .0, .26, True) for s in (-1, 1)]
    go.box((0, 1.725, -.06), (w - .2, .012, .05), 'plast', (.72, .90, 1.), b=.003, emit=1.6); light(a, (0, 1.715, -.06), (1, 0, 0), (0, -1, 0), w - .2, .05, 90., (.70, .88, 1.), 170); go.tube([(.34, hh - .09, -d / 2 + .0), (.34, hh - .09, -d / 2 - .012)], .045, 24, 'plast', (.72, .70, .62), gloss=.6); go.beam((.34, hh - .09, -d / 2 - .013), (.315, hh - .065, -d / 2 - .013), .004, .001, 'plast', (.42, .05, .03), b=0)
def writing(a, w, hh, d):
    """Her desk, against the wall of the shaft. In front of it is the wall, so she can't look out of any window while she writes"""
    g, go = a.room, a.goods; q = np.random.default_rng(3500); [wood(g, (0, hh - .018, (k - 1) * d / 3), (w, .036, d / 3 - .003), OAK, b=.006, grain=0) for k in range(3)]
    for s in (-1, 1): g.box((s * (w / 2 - .22), .37, .01), (.40, .66, d - .08), 'paint', IVORY, b=.008, gloss=.5); [front(a, s * (w / 2 - .22), .15 + k * .21, -d / 2 + .048, .37, .19, MINT) for k in range(3)]
    f = np.array([w / 2 - .16, hh, d / 2 - .13]); e = f + (-.28, .34, -.10); go.tube([f, f + (0, .02, 0)], .055, 24, 'metal', IRON, gloss=.5); go.tube(curve([f + (0, .02, 0), f + (.03, .20, 0), f + (-.05, .40, -.02), e + (.05, .07, .02), e + (0, .045, 0)], .03), .009, 10, 'metal', STEEL, gloss=.65)
    with a.at(tuple(e)): go.lathe([(.080, -.036), (.082, -.036), (.034, .038), (.020, .052), (.001, .054)], 28, 'paint', (.52, .12, .05), gloss=.62); go.ball((0, -.008, 0), .024, 'plast', (1., .85, .62), 16, 10, emit=22.)
    light(a, tuple(e + (0, -.042, 0)), (1, 0, 0), (0, -1, 0), .12, .12, 230., (1., .80, .54), 150); cm.volumes(a, -w / 2 + .04, -.22, hh, d / 2 - .24, 3510, hh=(.19, .27), deep=.17); go.box((-.20, hh + .06, d / 2 - .13), (.02, .12, .14), 'metal', IRON, b=.003, gloss=.5)
    for j in range(14): go.box((.10 + q.normal() * .004, hh + .002 + j * .0032, -.10 + q.normal() * .004), (.21, .0030, .295), 'card', shade((.76, .74, .66), .03), b=0, gloss=.05)
    with a.at((.10, hh + .047, -.10), ax=-PI / 2): F.clipboard(a, (0, 0, 0), 'list3', w=.20)
    with a.at((-.30, hh, -.14)): go.lathe([(.001, .002), (.040, .002), (.043, .098), (.040, .098), (.037, .012), (.001, .012)], 28, 'plast', (.44, .16, .06), gloss=.75); go.lathe([(.001, .070), (.0385, .070)], 24, 'plast', (.09, .035, .008), gloss=.9)
def seeds(a, w, hh, d):
    """A table with trays of seedlings from the garden, under a lamp on two posts. Somebody has to find out why the third row doesn't want to"""
    g, go = a.room, a.goods; q = np.random.default_rng(3600); steel(g, (0, hh - .02, 0), (w, .04, d)); steel(g, (0, .24, 0), (w - .10, .025, d - .10)); [g.box((sx * (w / 2 - .05), hh / 2 - .02, sz * (d / 2 - .05)), (.045, hh - .04, .045), 'metal', STEEL, b=.004, gloss=.55) for sx in (-1, 1) for sz in (-1, 1)]
    for k in range(3):
        x = (k - 1) * .60 - .06; go.box((x, hh + .035, .06), (.54, .07, .44), 'plast', (.030, .034, .032), b=.008, gloss=.45); go.box((x, hh + .066, .06), (.51, .012, .41), 'cork', (.060, .036, .020), b=.002, gloss=.05)
        for r in range(4):
            for c in range(6):
                if k == 2 and q.random() < .55: continue
                o = np.array([x - .21 + c * .084 + q.normal() * .006, hh + .070, -.09 + r * .10 + q.normal() * .006]); up = q.uniform(.035, .075) * (1 if k < 2 else .6); tp = o + (q.normal() * .008, up, q.normal() * .008); go.tube([o, tp], .0014, 5, 'plast', (.22, .34, .08), gloss=.3); b = q.random() * 6.28; [cm.leaf(go, tp, unit((math.cos(b + j), .35, math.sin(b + j))), q.uniform(.03, .052), .022, shade((.09, .25, .045) if k < 2 else (.24, .27, .06), .1)) for j in (0, 3.14, 1.6)[:2 + int(q.integers(2))]]
        go.box((x - .22, hh + .10, -.175), (.05, .09, .003), 'card', (.76, .73, .62), b=0, gloss=.05)
    [go.tube([(s * (w / 2 - .06), hh, .06), (s * (w / 2 - .06), hh + .62, .06)], .012, 10, 'metal', STEEL, gloss=.7) for s in (-1, 1)]; go.box((0, hh + .63, .06), (w - .06, .06, .26), 'paint', IVORY, b=.012, gloss=.5); [go.box((0, hh + .596, .06 + z), (w - .22, .012, .05), 'plast', (1., .84, .95), b=.003, emit=3.) for z in (-.07, .07)]; light(a, (0, hh + .585, .06), (1, 0, 0), (0, -1, 0), w - .25, .20, 75., (1., .83, .93), 150)
    bottle(go, (.86, hh, .15), .05, .20, CLEAR); go.lathe([(.001, 0), (.06, .002), (.066, .11), (.062, .11), (.056, .008), (.001, .008)], 24, 'paint', (.50, .12, .05), gloss=.55) if False else None
    for k in range(4): x = -w / 2 + .32 + k * .45; go.box((x, .36, 0), (.36, .20, .44), 'plast', shade([(.10, .20, .22), (.50, .46, .36), (.36, .13, .05)][k % 3], .04), b=.012, gloss=.4); card(go, 'signs', f'tag{k + 2}', (x, .37, -.2215), .10)
def racks(a, w, hh, d):
    """Shelves full of boxes and jars, against the wall at the end of the room"""
    g, go = a.room, a.goods; q = np.random.default_rng(int(3700 + w * 100)); n = 3; [g.box((x, hh / 2, 0), (.03, hh, d), 'paint', PINE, b=.004, gloss=.45) for x in np.linspace(-w / 2, w / 2, n + 1)]; g.box((0, hh / 2, d / 2 - .01), (w, hh, .015), 'paint', PINE, b=0, gloss=.35); ys = np.linspace(.08, hh - .02, 6); [g.box((0, y, 0), (w, .024, d), 'paint', IVORY, b=.004, gloss=.5) for y in ys]
    for r, y in enumerate(ys[:-1]):
        for c in range(n):
            x0, x1 = -w / 2 + c * w / n + .04, -w / 2 + (c + 1) * w / n - .04; t = q.random(); x = x0; top = ys[1] - ys[0] - .06
            if t < .28: cm.volumes(a, x0, x1 - .06, y + .012, -d / 2 + .05, 3710 + r * 7 + c, hh=(.20, min(.28, top)), deep=.18); continue
            while x < x1 - .10:
                if t < .62: b = min(q.uniform(.18, .32), x1 - x); h_ = q.uniform(.15, min(.27, top)); go.box((x + b / 2, y + .012 + h_ / 2, -.02), (b - .012, h_, d - .12), 'card' if q.random() < .5 else 'plast', shade([(.48, .35, .20), (.10, .20, .22), (.42, .12, .05), (.52, .48, .38)][int(q.integers(4))], .05), b=.006, gloss=.2); card(go, 'signs', f'tag{int(q.integers(8))}', (x + b / 2, y + .012 + h_ * .55, -d / 2 + .0385), .075); x += b + .01
                else: rr = q.uniform(.045, .062); (bottle(go, (x + rr, y + .012, -.05), rr, q.uniform(.17, .25), [AMBER, CLEAR, BLUEG][int(q.integers(3))]) if q.random() < .6 else flask(go, (x + rr, y + .012, -.05), rr, [(.05, .22, .20), (.42, .20, .03), (.12, .24, .05)][int(q.integers(3))], 2)); x += 2 * rr + q.uniform(.02, .07)
def screen(a, w, hh, d):
    """A folding screen on small wheels, so that whoever is in bed has some peace"""
    go = a.goods; n = 4; p = [np.array([-w / 2 + w * k / n, 0, (-1) ** k * d / 2]) for k in range(n + 1)]
    for A, B in zip(p, p[1:]):
        [go.tube([q_ + (0, .06, 0), q_ + (0, hh, 0)], .013, 10, 'paint', IVORY, gloss=.6) for q_ in (A * .985 + B * .015, B * .985 + A * .015)]; [go.tube([A + (0, y, 0), B + (0, y, 0)], .010, 9, 'paint', IVORY, gloss=.6) for y in (.24, hh - .02)]; [go.ball(tuple(q_ + (0, .03, 0)), .028, 'rubber', DARK, 12, 8) for q_ in (A * .96 + B * .04, B * .96 + A * .04)]; o = unit(np.cross(B - A, (0, 1, 0)))
        go.sheet(lambda u, v, A=A, B=B, o=o: tuple(A[j] + (B - A)[j] * (.04 + .92 * u) + o[j] * .012 * np.sin(u * 40) * (.4 + .6 * np.abs(2 * v - 1)) + (hh - .03 - (hh - .30) * v if j == 1 else 0) for j in range(3)), 36, 6, 'weave', (.46, .40, .27), gloss=.03, both=True)
def wait(a, w, hh, d):
    """Three seats in a row for those who wait"""
    go = a.goods; [go.tube([(-w / 2, y, z), (w / 2, y, z)], .018, 12, 'metal', STEEL, gloss=.65) for y, z in ((.34, .06),)]
    for s in (-1, 1): go.tube(curve([(s * w * .36, .0, -.20), (s * w * .36, .03, -.18), (s * w * .36, .33, .05), (s * w * .36, .03, .24), (s * w * .36, .0, .26)], .02), .016, 10, 'metal', STEEL, gloss=.65)
    for k in range(3): x = (k - 1) * w / 3; c = [(.44, .135, .03), MINT, (.44, .135, .03)][k]; go.sheet(lambda u, v: (x + (u - .5) * (w / 3 - .06), .43 - .055 * np.sin(np.clip(v / .55, 0, 1) * PI) * .6 + np.clip(v - .5, 0, 1) ** 1.25 * 1.02 + .03 * (2 * u - 1) ** 2, -.22 + .46 * np.clip(v / .55, 0, 1) + .10 * np.clip(v - .55, 0, 1)), 14, 26, 'plast', c, gloss=.5, both=True); go.tube([(x, .34, .06), (x, .41, .04)], .03, 12, 'metal', IRON, gloss=.5)
MAKE = dict(seeds=seeds, racks=racks, screen=screen, wait=wait, exam=exam, scale=scale, glass=glass, bench=bench, stool=stool, machine=machine, drawers=drawers, bed=bed, watch=watch, swing=swing, cold=cold, writing=writing)
def things(a):
    for o in PLAN['things']:
        i, d_, x_ = o['on']; b = i * T30; c = (math.sin(b) * d_ + math.cos(b) * x_, Y + o.get('lift', 0), math.cos(b) * d_ - math.sin(b) * x_)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): n = len(a.goods.parts); MAKE[o['k']](a, *o['size']); print('  ', o['k'], sum(len(q[3]) for q in a.goods.parts[n:]))
    with a.side(2, Y), a.at((0, 0, OUT), ay=PI): F.hooks(a, (0, 1.42, .0))
    with a.side(-1, Y), a.at((0, 0, OUT), ay=PI): F.board(a, (0, 1.40, .0), seed=9)
    with a.side(-2, Y), a.at((0, 0, OUT), ay=PI): cm.framed(a, 'phills', (-.32, 1.58, -.012), .42); cm.framed(a, 'pdunes', (.32, 1.58, -.012), .42)
    with a.side(0, Y):  # the big lamp over the table, on an arm that comes from the ceiling
        go = a.goods; c = np.array([-.10, 2.12, 7.35]); p = np.array([.55, H, 7.9]); go.tube([p, p - (0, .05, 0)], .11, 28, 'paint', IVORY, gloss=.5); go.tube([p - (0, .05, 0), p - (0, .28, 0)], .028, 16, 'metal', STEEL, gloss=.7); j = p + (-.36, -.42, -.10); go.tube([p - (0, .26, 0), j], .024, 14, 'paint', IVORY, gloss=.55); go.ball(tuple(j), .036, 'metal', STEEL, 16, 10, gloss=.7); go.tube([j, c + (0, .13, 0)], .020, 14, 'paint', IVORY, gloss=.55)
        with a.at(tuple(c)):
            go.lathe([(.30, -.020), (.315, -.005), (.29, .045), (.16, .095), (.05, .125), (.001, .13)], 48, 'paint', MINT, gloss=.6); go.lathe([(.001, .010), (.298, .010), (.302, -.020)], 48, 'paint', (.74, .73, .69), gloss=.4)
            for b in np.arange(6) * PI / 3: x_, z_ = .185 * math.cos(b), .185 * math.sin(b); go.tube([(x_, .008, z_), (x_, -.004, z_)], .058, 22, 'plast', (1., .96, .88), gloss=.4, emit=9.)
            go.tube([(0, .008, 0), (0, -.09, 0)], [.045, .016], 18, 'rubber', DARK, gloss=.4)
        light(a, tuple(c + (0, -.03, 0)), (1, 0, 0), (0, -1, 0), .42, .42, 85., (1., .95, .86), 130)
def lamps(a):
    for i in range(-N, N + 1):
        with a.side(i, Y): [lamp(a, (x, H - .30, z), 1.2, e, SOFT, w=.16, body=(.60, .60, .55), spread=165) for x, z, e in ((0, 5.3, 58.), (-1.25, 9.9, 74.), (1.25, 9.9, 74.))]

def swingseat(a):
    """The seat, round the middle of the two rails: a padded tray with a low rim, on four rollers"""
    g = a.goods; [g.tube([(s * .235, .0, z), (s * .285, .0, z)], .034, 20, 'rubber', DARK, gloss=.35) for s in (-1, 1) for z in (-.17, .17)]; g.box((0, .045, 0), (.60, .03, .46), 'metal', (.48, .485, .475), b=.006, gloss=.62); cm.pad(g, (0, .06, 0), (.52, .07, .40), 'leather', LEATHER, k=6., fat=.05, n=18, gloss=.45, folds=.003)
    e = pr(49); sq = lambda v: np.sign(v) * np.abs(v) ** .35; g.tube(np.stack([.275 * sq(np.cos(e)), 0 * e + .15, .215 * sq(np.sin(e))], 1), .011, 10, 'metal', STEEL, gloss=.75, caps=False); [g.beam((x, .05, z), (x, .15, z), .012, .012, 'metal', STEEL, gloss=.7) for x in (-.265, .265) for z in (-.17, .17)]
def spring(a):
    """One of its two springs, one meter long, from z = 0 to z = 1. In the game it is stretched"""
    t = np.linspace(0, 1, 26 * 14 + 1); b = t * 26 * 2 * PI; a.goods.tube(np.stack([.045 * np.cos(b), .045 * np.sin(b), t], 1), .006, 6, 'metal', (.55, .55, .54), gloss=.8, caps=False)

def all_(a):
    cm.NOW[:] = [a]; [f(a) for f in (room, things, lamps)]
    with a.at((0, Y, 0)): h.intercom(a); h.door(a, 'caution', 3)
if __name__ == '__main__':
    W = sys.argv[1]; t = time.time(); C = json.load(open(W + '/../tex/pack/cells.json')); kit.CELL.update(C); kit.CELL['dirt']['line'] = [.375, .94, .02, .02]; A_ = kit.Area('lab'); all_(A_); G = {g.name: g.done() for g in (A_.room, A_.goods, A_.ink, A_.lens)}; G = {k: v for k, v in G.items() if v}; free = {}; n = len(kit.LIGHTS)
    for k, f in dict(swingseat=swingseat, spring=spring).items(): b = kit.Area(k); f(b); free['loose_' + k] = b.goods.done()
    for d in [*G.values(), *free.values()]: p, T = d['p'], d['tri']; f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); b = (f * d['n'][T].sum(1)).sum(1) < 0; T[b] = T[b][:, ::-1]; d['tri'] = T[np.linalg.norm(f, axis=1) > 1e-10]
    for k, d in G.items(): print(k, len(d['p']), 'corners', len(d['tri']), 'triangles')
    zones = [dict(y=(Y + .05, Y + H - .08), r=(OUT + .05, HULL + .05), a=PI * 5 / 12), dict(y=(Y, Y + 2.1), r=(3.3, 3.9), a=.2)]; grid = [dict(o=[-13.0, Y + .12, -.3], s=[.5, .4, .5], n=[53, 9, 28])]
    pickle.dump(dict(G=G, free=free, size=dict(room_lab=2048), zones=zones, grid=grid, lights=kit.LIGHTS[:n], spots=[], own=[], grids=['lab'], files=['lab']), open(W + '/world.pkl', 'wb'), -1); print(n, 'lamps', round(time.time() - t), 's')
