# What there is around the Kittiwake for somebody small who comes without the shuttle: the floor under the engine deck with its flap, and the three outlets behind the white tanks. Used by build.py (`outside`), which writes src/levels/space/data/outside.bin
# Places are those of the ship. az: degrees round her, 0 is the side with the large round window, 90 the one with the dish, 270 the one with the hatch
import os, json, math, numpy as np
from kit import *
import hull
from boat import P2
P = hull.P; RUST = (.60, .19, .035); COLD = (.46, .47, .47)
D = math.pi / 180
def at_(az, r, y): return np.array([math.sin(az * D) * r, y, math.cos(az * D) * r])
def by(a, az, r, y, ax=0.): return a.at(at_(az, r, y), ay=az * D + math.pi, ax=ax)  # x to the right of somebody who looks at her, what faces -z faces him
VENTS, PIPE = (300, 240, 180), -16.6  # where the outlets are, and how high the pipe runs
FLAP = (0, 3.65, .60)  # the flap: az, distance from the middle, how wide the hole is (half)
def ringway(az): return 3.30 + .36 * math.exp(-((az - 225) / 7.5) ** 2) + .36 * math.exp(-((az - 315) / 7.5) ** 2)
def vents():
    """One orange pipe behind the tanks, and on it three outlets that point down. What hangs on the spine there fills the room between its four posts"""
    A = Area('vents'); g, g_ = A.room, A.goods; q = np.random.default_rng(88); a = np.linspace(170, 309, 150)
    g.tube([at_(x, ringway(x), PIPE) for x in a], .092, 20, 'paint', RUST, gloss=.42, snow=.55); g_.tube([at_(x, ringway(x) + .02, PIPE - .17) for x in a], .030, 10, 'rubber', DARK, gloss=.3); g_.tube([at_(x, ringway(x) - .02, PIPE + .15) for x in a], .022, 8, 'metal', STEEL, gloss=.5)
    for x in (170, 309): g.ball(at_(x, ringway(x), PIPE), .13, 'paint', COLD, 20, 12, gloss=.4)
    for x in np.arange(176, 308, 11.5):  # clamps that hold it, and what holds the clamps
        if min(abs(x - v) for v in VENTS) < 5: continue
        with by(A, x, ringway(x), PIPE): g.box((0, -.01, .02), (.07, .46, .25), 'metal', STEEL, b=.01, gloss=.5); g.box((0, 0, .32), (.06, .08, .5), 'paint', OLD, b=.01, gloss=.4)
    for i, v in enumerate(VENTS):
        with by(A, v, 3.45, PIPE):
            g.box((0, .02, .05), (.52, .42, .40), 'paint', shade(WHITE), b=.04, gloss=.42, snow=.5); bolts(g_, [(x, y, -.15) for x in (-.21, 0, .21) for y in (-.14, .18)], r=.016, h=.010); card(g_, 'signs', 'press', (0, .03, -.152), .26)
            for s in (-1, 1): g.tube([(s * .24, 0, .12), (s * .36, 0, .12)], .125, 20, 'metal', STEEL, gloss=.5); g.box((s * .45, .02, .55), (.09, .14, .95), 'paint', OLD, b=.012, gloss=.4, snow=.5); g.box((s * .45, .46, .55), (.09, .10, .95), 'paint', OLD, b=.012, gloss=.4, snow=.5); g.box((s * .45, .24, .10), (.08, .52, .09), 'paint', OLD, b=.012, gloss=.4, snow=.5)
            # The outlet itself: a neck, a bell, and the dark inside of it. It leans a little away from the ship
            with g.at((0, -.17, -.02), ax=.16):
                g.lathe([(.205, -.62), (.215, -.60), (.200, -.56), (.150, -.42), (.105, -.28), (.090, -.18), (.120, -.17), (.120, -.10), (.090, -.09), (.085, .06)], 40, 'metal', (.44, .43, .41), gloss=.55); g.lathe([(.001, -.20), (.085, -.28), (.140, -.44), (.190, -.60), (.205, -.62)], 40, 'metal', (.05, .05, .05), gloss=.3); bolts(g_, [(math.cos(k) * .108, -.172, math.sin(k) * .108) for k in np.arange(8) / 8 * P2], n=(0, -1, 0), r=.012, h=.012)
            # A hand wheel nobody has turned for a long time, and a lamp in a cage above it
            with g.at((.30, .06, -.17)): th = np.linspace(0, P2, 33); g_.tube(np.stack([np.cos(th) * .11, np.sin(th) * .11, 0 * th], 1), .011, 10, 'paint', RED, caps=False, gloss=.45, snow=.6); [g_.tube([(0, 0, 0), (math.cos(k) * .11, math.sin(k) * .11, 0)], .008, 8, 'paint', RED, gloss=.45, snow=.6) for k in np.arange(5) / 5 * P2]; g_.tube([(0, 0, -.02), (0, 0, .12)], .020, 12, 'metal', STEEL, gloss=.5)
            g.box((0, .52, .02), (.34, .20, .20), 'paint', COLD, b=.02, gloss=.4, snow=.4); g_.box((0, .505, -.085), (.27, .125, .03), 'plast', (1., .80, .52), b=.012, emit=1., gloss=.8); [g_.tube([(x, .43, -.085), (x, .44, -.135), (x, .57, -.135), (x, .58, -.085)], .006, 8, 'metal', STEEL, gloss=.5) for x in (-.10, 0, .10)]
            g.tube([(-.34, .20, -.02), (-.34, .20, -.10)], .034, 20, 'metal', DARK, gloss=.4)  # the socket of the small lamp that says whether it is open
            g_.tube([(-.10, .52, .10), (-.26, .60, .16), (-.40, .30, .16), (-.36, .05, .12)], .014, 8, 'rubber', DARK, gloss=.3)
    # Tanks for pressure, boxes, a coil: whatever has to be near the pipe
    for az, side in ((270, 0), (180, 1)):
        for y, w, h, d, x in ((-13.9, 1.3, .8, .45, -.9), (-13.7, .8, .5, .55, .75), (-15.2, .7, 1.1, .40, 1.15), (-19.5, 1.5, 1.0, .40, .55), (-20.9, 1.0, .7, .50, -.9), (-19.3, .6, 1.3, .45, -1.15)):
            with by(A, az, 2.42, y): hull.box_(A, x, 0, w, h, d, q)
        with by(A, az, 2.86, -15.1): g.tube([(-.85, .1, 0), (-.80, .1, 0), (-.66, .1, 0), (.06, .1, 0), (.20, .1, 0), (.25, .1, 0)], [.02, .13, .22, .22, .13, .02], 28, 'quilt', (.60, .58, .50), gloss=.25); [g.tube([(x, .1, 0), (x + .05, .1, 0)], .232, 28, 'paint', COLD, gloss=.4) for x in (-.58, -.08)]
        with by(A, az, 2.60, -18.0): hose(g_, curve([(-1.5, .2, 0), (-.8, -.1, -.16), (0, .15, -.10), (.7, -.15, -.18), (1.4, .1, 0)]), .045, tint=(.10, .10, .11))
    return A
def floor():
    """What closes her underneath, between the slanted plates and the long spine. There is a round hole in it for the flap"""
    A = Area('floor'); g, g_ = A.room, A.goods; q = np.random.default_rng(31); y = -5.86; S = hull.S; R1 = P['skirt']['r'] * math.cos(math.pi / S) + .02; c = at_(FLAP[0], FLAP[1], 0)[[0, 2]]; r0 = FLAP[2] + .02
    def f(u, v):
        t = u * P2; d = np.stack([np.sin(t), np.cos(t)], -1); far = np.full(t.shape, 99.)
        for k in range(S): n = np.array([math.sin(k * T30), math.cos(k * T30)]); s = d @ n; far = np.minimum(far, np.where(s > 1e-6, (R1 - c @ n) / np.maximum(s, 1e-6), 99.))
        r = r0 + (far - r0) * v; return c[0] + d[..., 0] * r, y + 0 * r, c[1] + d[..., 1] * r
    g.sheet(f, 144, 14, 'coat', (.30, .30, .295), uv=lambda u, v: (f(u, v)[0] / 1.7, f(u, v)[2] / 1.7), flip=True, gloss=.3, snow=.5)
    for k in range(S):
        with A.at((0, 0, 0), ay=(k + .5) * T30): g.beam((0, y - .05, 2.9 if k % 3 != 1 else 3.6), (0, y - .05, R1 - .02), .20, .14, 'paint', shade(GRAY), b=.03, gloss=.4, snow=.5); bolts(g_, [(s * .06, y - .12, z) for z in np.arange(3.7, R1 - .1, .3) for s in (-1, 1)], n=(0, -1, 0), r=.018, h=.010)
        with hull.out_(A, k, y, R1): g.box((0, -.04, .10), (R1 * 2 * hull.T15 - .1, .16, .22), 'paint', shade((.40, .41, .41)), b=.03, grain=0, gloss=.4, snow=.5)
    w = P['spine']['w'] / 2 + .36
    for k in range(4):
        with A.at((0, 0, 0), ay=k * math.pi / 2): g.box((0, y - .05, w), (w * 2 + .16, .18, .20), 'paint', shade(GRAY), b=.03, grain=0, gloss=.4, snow=.6); bolts(g_, [(x, y - .14, w) for x in np.linspace(-w + .1, w - .1, 15)], n=(0, -1, 0), r=.018, h=.010)
    for x, z, r in ((-.9, -.7, .42), (.8, -.8, .30), (.1, .9, .55), (-1.3, .8, .16), (1.3, .7, .16)):
        with g.at((x, y, z)): g.lathe([(r + .16, 0), (r + .15, -.05), (r + .03, -.08), (r, -.08), (r, 0)][::-1], 32, 'metal', STEEL, gloss=.5)
    # The frame of the flap, with a stripe one can see from outside
    with g.at((c[0], y, c[1])): g.lathe([(FLAP[2] + .30, 0), (FLAP[2] + .29, -.06), (FLAP[2] + .24, -.09), (FLAP[2] + .05, -.09), (FLAP[2] + .01, -.07), (FLAP[2], -.03), (FLAP[2], .12)][::-1], 72, 'paint', YELLOW, gloss=.45, snow=.75); bolts(g_, [(math.cos(k) * (FLAP[2] + .17), -.09, math.sin(k) * (FLAP[2] + .17)) for k in np.arange(16) / 16 * P2], n=(0, -1, 0), r=.020, h=.012)
    for az, r, w_, d in ((60, 3.9, 1.0, .7), (118, 3.8, .7, .9), (205, 3.9, 1.1, .6), (262, 3.9, .8, .8), (325, 4.05, .5, .5)):
        with A.at(at_(az, r, y), ay=az * D): h = q.uniform(.15, .35); g.box((0, -h / 2, 0), (w_, h, d), 'paint', shade([WHITE, OLD, GRAY][int(q.integers(3))]), b=.03, gloss=.4, snow=.45); bolts(g_, [(i * (w_ / 2 - .06), -h, j * (d / 2 - .06)) for i in (-1, 1) for j in (-1, 1)], n=(0, -1, 0), r=.016, h=.008)
    for r, t, tint, l in ((4.42, .035, DARK, 'rubber'), (4.52, .024, (.42, .17, .05), 'plast')): a = np.linspace(28, 332, 160); g_.tube([at_(x, r + .05 * math.sin(x * .21), y - .05) for x in a], t, 10, l, tint, gloss=.35)
    for az in (40, 75, 100, 140, 175, 220, 250, 290, 315):  # clips for the cables, and rails to hold on to
        with A.at(at_(az, 4.47, y), ay=az * D): g_.box((0, -.05, 0), (.06, .11, .26), 'metal', STEEL, b=.01, gloss=.5)
    for az in (-22, 22):
        with A.at(at_(az, 3.95, y), ay=0): g_.tube([(0, 0, -.45), (0, -.10, -.43), (0, -.13, -.38), (0, -.13, .38), (0, -.10, .43), (0, 0, .45)], .018, 10, 'paint', YELLOW, gloss=.5, snow=.5)
    return A
def flap():
    """The flap itself. It turns round its upper edge, which lies in the middle here; closed, it lies along +z"""
    A = Area('flap'); g, g_ = A.room, A.goods; r = FLAP[2] - .015
    with A.at((0, 0, r)):
        g.lathe([(.001, -.030), (r - .05, -.030), (r - .01, -.020), (r, 0), (r - .01, .020), (r - .05, .030), (.001, .030)][::-1], 64, 'paint', OLD, gloss=.4, snow=.7); g_.tube([(math.cos(t) * r, 0, math.sin(t) * r) for t in np.linspace(0, P2, 65)], .016, 8, 'rubber', DARK, caps=False, gloss=.3)
        for s in (-1, 1): card(g_, 'signs', 'caution' if s < 0 else 'keep', (0, s * .031, .10), .30, n=(0, s, 0), right=(-1 if s < 0 else 1, 0, 0)); g_.tube([(-.13, s * .03, .34), (-.12, s * .075, .34), (.12, s * .075, .34), (.13, s * .03, .34)], .013, 8, 'paint', YELLOW, gloss=.5, snow=.5)
        bolts(g_, [(math.cos(k) * (r - .06), -.030, math.sin(k) * (r - .06)) for k in np.arange(12) / 12 * P2], n=(0, -1, 0), r=.012, h=.006)
    g_.tube([(-.24, 0, 0), (.24, 0, 0)], .028, 16, 'metal', STEEL, gloss=.5); return A
def all_(): return [vents(), floor(), flap()]
TOGETHER = [('vents', 'floor')]; AROUND = ('below',)  # what is worked out together, and which parts of the ship stand around it and keep the light away
