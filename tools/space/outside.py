# What there is around the Kittiwake for somebody small who comes without the shuttle: the floor under the engine deck with its flap, and the three outlets behind the white tanks. Used by build.py (`outside`), which writes src/levels/space/data/outside.bin
# Places are those of the ship. az: degrees round her, 0 is the side with the large round window, 90 the one with the dish, 270 the one with the hatch
import os, json, math, numpy as np
from kit import *
import hull, probe
from boat import P2
P = hull.P; RUST = (.60, .19, .035); COLD = (.46, .47, .47)
D = math.pi / 180
def at_(az, r, y): return np.array([math.sin(az * D) * r, y, math.cos(az * D) * r])
def by(a, az, r, y, ax=0.): return a.at(at_(az, r, y), ay=az * D + math.pi, ax=ax)  # x to the right of somebody who looks at her, what faces -z faces him
VENTS, PIPE = (300, 240, 180), -16.6  # where the outlets are, and how high the pipe runs
FLAP = (0, 3.75, .90)  # the flap: az, distance from the middle, how wide the hole is (half)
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
    g.sheet(f, 144, 14, 'coat', (.30, .30, .295), uv=lambda u, v: (f(u, v)[0] / 1.7, f(u, v)[2] / 1.7), gloss=.3, snow=.5)
    for k in range(S):
        with A.at((0, 0, 0), ay=(k + .5) * T30): k in (0, S - 1) or g.beam((0, y - .05, 2.9 if k % 3 != 1 else 3.6), (0, y - .05, R1 - .02), .20, .14, 'paint', shade(GRAY), b=.03, gloss=.4, snow=.5); k in (0, S - 1) or bolts(g_, [(s * .06, y - .12, z) for z in np.arange(3.7, R1 - .1, .3) for s in (-1, 1)], n=(0, -1, 0), r=.018, h=.010)
        with hull.out_(A, k, y, R1): g.box((0, -.04, .10), (R1 * 2 * hull.T15 - .1, .16, .22), 'paint', shade((.40, .41, .41)), b=.03, grain=0, gloss=.4, snow=.5)
    w = P['spine']['w'] / 2 + .36
    for k in range(4):
        with A.at((0, 0, 0), ay=k * math.pi / 2): g.box((0, y - .05, w), (w * 2 + .16, .18, .20), 'paint', shade(GRAY), b=.03, grain=0, gloss=.4, snow=.6); bolts(g_, [(x, y - .14, w) for x in np.linspace(-w + .1, w - .1, 15)], n=(0, -1, 0), r=.018, h=.010)
    for x, z, r in ((-.9, -.7, .42), (.8, -.8, .30), (.1, .9, .55), (-1.3, .8, .16), (1.3, .7, .16)):
        with g.at((x, y, z)): g.lathe([(r + .16, 0), (r + .15, -.05), (r + .03, -.08), (r, -.08), (r, 0)][::-1], 32, 'metal', STEEL, gloss=.5)
    # The frame of the flap, with a stripe one can see from outside
    with g.at((c[0], y, c[1])): g.lathe([(FLAP[2] + .17, 0), (FLAP[2] + .165, -.10), (FLAP[2] + .14, -.13), (FLAP[2] + .04, -.13), (FLAP[2] + .01, -.10), (FLAP[2], -.05), (FLAP[2], .12)][::-1], 72, 'paint', YELLOW, gloss=.45, snow=.75); bolts(g_, [(math.cos(k) * (FLAP[2] + .09), -.13, math.sin(k) * (FLAP[2] + .09)) for k in np.arange(20) / 20 * P2], n=(0, -1, 0), r=.020, h=.012)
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
        g.lathe([(.001, -.030), (r - .05, -.030), (r - .01, -.020), (r, 0), (r - .01, .020), (r - .05, .030), (.001, .030)], 64, 'paint', OLD, gloss=.4, snow=.7); g_.tube([(math.cos(t) * r, 0, math.sin(t) * r) for t in np.linspace(0, P2, 65)], .016, 8, 'rubber', DARK, caps=False, gloss=.3)
        for s in (-1, 1): card(g_, 'signs', 'caution' if s < 0 else 'keep', (0, s * .031, .10), .30, n=(0, s, 0), right=(-1 if s < 0 else 1, 0, 0)); g_.tube([(-.13, s * .03, .58), (-.12, s * .075, .58), (.12, s * .075, .58), (.13, s * .03, .58)], .013, 8, 'paint', YELLOW, gloss=.5, snow=.5)
        bolts(g_, [(math.cos(k) * (r - .06), -.030, math.sin(k) * (r - .06)) for k in np.arange(12) / 12 * P2], n=(0, -1, 0), r=.012, h=.006)
    g_.tube([(-.24, 0, 0), (.24, 0, 0)], .028, 16, 'metal', STEEL, gloss=.5); return A
# ---- the crawlway behind the flap: up a short shaft, along inside the slanted plates, through two tight frames and into a small room
from geo import _In
NODES = [(0, 3.75, -6.45, .89), (0, 3.75, -5.74, .89), (0.5, 3.82, -5.05, .93), (4.5, 4.13, -4.22, .95), (12.5, 4.83, -3.46, .95), (23, 5.50, -2.98, .95), (35, 5.92, -2.80, .95), (48, 6.0, -2.88, .95), (60, 6.05, -3.02, .95), (72, 6.1, -2.96, .95), (84, 6.2, -2.70, .95), (95, 6.3, -2.50, .90), (100, 6.3, -2.50, .95)]  # az, distance from the middle, height, how wide it is (half)
TIGHT = (40, 76); ROOM = dict(az=110, r=6.3, y=-2.50, half=(1.50, 1.18, 1.22)); LAMPS = {}; MAT = (8, 1.75, 36.178)  # with both of her friends the bubble needs .79
class Way:
    """The line through the middle of it, and at every place which way is on, up and to the side"""
    def __init__(w):
        Q = curve([(*at_(a, r, y), h) for a, r, y, h in NODES], .02); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q[:, :3], axis=0), axis=1))]); n = round(L[-1] / .10); w.s = np.linspace(0, L[-1], n + 1); w.p = np.stack([np.interp(w.s, L, Q[:, i]) for i in range(3)], 1); w.w = np.interp(w.s, L, Q[:, 3]); w.long = L[-1]
        w.t = unit(np.gradient(w.p, axis=0)); U = [np.array([0, 1., 0])]
        for t in w.t[::-1]: u = U[-1]; U.append(unit(u - t * (u @ t)))
        w.u = np.array(U[1:][::-1]); w.x = np.cross(w.u, w.t); az = np.degrees(np.arctan2(w.p[:, 0], w.p[:, 2])); w.tight = [float(np.interp(a, az[n // 3:], w.s[n // 3:])) for a in TIGHT]
        for b in w.tight: w.w = np.minimum(w.w, .86 + np.abs(w.s - b) * 1.5)
        w.start = float(np.interp(-5.74, w.p[:20, 1], w.s[:20])); w.end = float(np.interp(ROOM['az'] - math.degrees(ROOM['half'][0] / ROOM['r']) - .4, az[n // 3:], w.s[n // 3:]))
    def at(w, s): f = lambda a: np.stack([np.interp(s, w.s, a[:, i]) for i in range(3)], -1); return f(w.p), f(w.x), f(w.u), f(w.t)
    def frame(w, s): p, x, u, t = w.at(float(s)); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, u, t, p; return m
    def wall(w, s, th, a=0.):
        """A place on its wall. th: 0 to the side, a quarter turn is up. a: how far inside of the wall"""
        k = np.clip((np.asarray(s) - w.start) / .7, 0, 1); k = k * k * (3 - 2 * k); R = .905 + .145 * k - a; e = 2 / (2 + 2.6 * k); c, q = np.cos(th), np.sin(th); return R * np.sign(c) * np.abs(c) ** e, R * np.sign(q) * np.abs(q) ** e
    def on(w, s, th, a=0.): p, x, u, t = w.at(s); X, Y = w.wall(s, th, a); return p + x * np.asarray(X)[..., None] + u * np.asarray(Y)[..., None]
WAY = Way()
def ringed(g, m, r, hw, hh, layer, tint, nv=6, z=0., back=False, **k):
    """A plate with a round hole in the middle, in the frame m, facing -z"""
    def f(u, v): t = u * P2; c, s = np.cos(t), np.sin(t); far = np.minimum(hw / np.maximum(np.abs(c), 1e-6), hh / np.maximum(np.abs(s), 1e-6)); d = r + (far - r) * v; return c * d, s * d, z + 0 * d
    with _In(g, m): g.sheet(f, 72, nv, layer, tint, uv=lambda u, v: tuple(q / LAY_[layer] for q in f(u, v)[:2]), flip=back, **k)
from geo import LAY as LAY0
LAY_ = {k: v[1] for k, v in LAY0.items()}
PAINT = (.030, .150, .56)  # the blue she stepped in
def paw(g, p, fwd, up, k=1., size=.064, tint=PAINT, base=(.25, .26, .265), wet=1., q=None):
    """The print of one paw: the pad and four toes. wet: how much paint was left on it"""
    fwd, up = unit(np.asarray(fwd, float)), unit(np.asarray(up, float)); sd = np.cross(up, fwd) * k; col = tuple(np.array(base) * (1 - wet) + np.array(tint) * wet); a = np.arange(14) / 14 * P2
    for x, y, rx, ry, t in ((0, -.10, .27, .21, 0), (-.32, .16, .105, .15, .35), (-.12, .36, .105, .155, .1), (.13, .36, .105, .155, -.1), (.33, .15, .105, .15, -.35)):
        if q is not None and q.random() > .45 + wet: continue
        ex, ey = np.cos(a) * rx, np.sin(a) * ry; w = 1 + .10 * np.sin(a * 3 + x * 9); X, Y = x + (ex * math.cos(t) - ey * math.sin(t)) * w, y + (ex * math.sin(t) + ey * math.cos(t)) * w
        if y < 0: X = X * (1 - .25 * (Y - y) / ry)
        P_ = np.concatenate([[[x, y]], np.stack([X, Y], 1)]) * size; g.put(p + P_[:, :1] * sd + P_[:, 1:] * fwd + up * .0022, np.tile(up, (15, 1)), P_ / 1. + .3, [(0, i + 1, (i + 1) % 14 + 1) if k > 0 else (0, (i + 1) % 14 + 1, i + 1) for i in range(14)], 'plast', col, gloss=.42)
def crawl():
    A = Area('crawl'); g, g_ = A.room, A.goods; W = WAY; q = np.random.default_rng(12); s0, s1 = W.start, W.end; n = round((s1 - s0) / .085); S_ = lambda u: s0 + (s1 - s0) * u; L = LAMPS.setdefault('crawl', []); CR = (.66, .62, .50)
    def skin(a, b, nv, layer, tint, m, d=0., **k):
        f = lambda u, v: tuple(np.moveaxis(W.on(S_(u), a + (b - a) * v, d), -1, 0)); g.sheet(f, n, nv, layer, tint, uv=lambda u, v: (S_(u) / m, (a + (b - a) * v) * .92 / m), **k)
    skin(-.62, math.pi + .62, 44, 'quilt', CR, .9, gloss=.12); skin(math.pi + .62, P2 - .62, 18, 'coat', (.27, .285, .275), 1.7, gloss=.3, snow=.55)
    # What holds it: a frame every meter or so, with rivets
    ribs = [s for s in np.arange(s0 + .95, s1 - .3, .86) if min(abs(s - b) for b in W.tight) > .30]
    for s in ribs:
        th = np.linspace(0, P2, 73)
        for d, ds in ((.045, 0.),): f = lambda u, v: tuple(np.moveaxis(W.on(np.full_like(u, s) + (v - .5) * .075, u * P2, d), -1, 0)); g.sheet(f, 72, 2, 'paint', shade((.40, .42, .40)), flip=True, gloss=.4, snow=.7)
        for e in (-1, 1): f = lambda u, v: tuple(np.moveaxis(W.on(np.full_like(u, s) + e * .0375, u * P2, .045 * v), -1, 0)); g.sheet(f, 72, 1, 'paint', shade((.36, .38, .36)), flip=e < 0, gloss=.4, snow=.5)
        for t in np.arange(16) / 16 * P2 + .1: p = W.on(s, t, .045); c = W.at(float(s))[0]; bolts(g_, [p], n=unit(c - p), r=.010, h=.006)
    # The tight frames: a plate from wall to wall with a round hole in it, and a stripe around the hole
    for b in W.tight:
        m = W.frame(b)
        for e in (-1, 1): ringed(g, m, .92, 1.12, 1.12, 'paint', (.42, .44, .42), nv=4, z=e * .035, back=e > 0, gloss=.4, snow=.6)
        with _In(g, m), g.at(ax=math.pi / 2): g.lathe([(.985, -.055), (.97, -.075), (.93, -.082), (.895, -.055), (.885, 0), (.895, .055), (.93, .082), (.97, .075), (.985, .055)][::-1], 72, 'paint', YELLOW, gloss=.45, snow=.85)
        with _In(g, m): bolts(g_, [(math.cos(k) * 1.10, math.sin(k) * 1.10, -.035) for k in np.arange(4) * P2 / 4 + P2 / 8], r=.016, h=.010); card(g_, 'signs', 'keep', (0, .935, -.0835), .22)
    # In the corners: cables, pipes, and something to hold on to
    def line(th, d, a=s0 + .5, b=s1 + .02, wob=0., k=.09): s = np.arange(a, b, k); return W.on(s, th + wob * np.sin(s * 2.1), d)
    cables(g_, line(.80, .13), 7, .010, .032, seed=4, ties=.5); cables(g_, line(.62, .10, wob=.02), 4, .008, .020, seed=9, ties=.7)
    g_.tube(line(2.34, .115), .046, 16, 'paint', RUST, gloss=.42, snow=.5); g_.tube(line(2.52, .085), .022, 10, 'metal', STEEL, gloss=.55); g_.tube(line(2.17, .085), .022, 10, 'metal', (.40, .30, .16), gloss=.55)
    g_.tube(line(3.93, .125), .055, 16, 'paint', shade(GRAY), gloss=.4, snow=.5); hose(g_, line(5.50, .115, wob=.03), .038, tint=(.09, .09, .10), seg=10)
    for s in ribs:
        for th, d, w in ((2.34, .06, .20), (3.93, .06, .15), (.75, .06, .15)):
            m = W.frame(s); x, y = W.wall(s, th, d); m = m @ frame((x, y, 0), az=th - math.pi / 2)
            with _In(g_, m): g_.box((0, 0, 0), (w, .035, .05), 'metal', STEEL, b=.006, gloss=.5)
    # Rungs in the shaft, for hands
    for s in np.arange(s0 + .32, s0 + 2.0, .30):
        m = W.frame(s)
        with _In(g_, m): X, Y = W.wall(s, math.pi / 2, .055); g_.tube([(-.20, Y + .04, 0), (-.19, Y, 0), (.19, Y, 0), (.20, Y + .04, 0)], .014, 10, 'paint', YELLOW, gloss=.5, snow=.8)
    # Boxes, labels
    for s, th, w, h, name in ((s0 + 3.1, 0., .34, .30, 'tag1'), (s0 + 4.5, math.pi, .42, .26, 'press'), (s0 + 6.6, 0., .28, .40, 'tag4'), (s0 + 8.6, math.pi, .36, .30, 'caution')):
        x, y = W.wall(s, th, 0); m = W.frame(s) @ frame((x, 0, 0), ay=math.pi / 2 if th == 0 else -math.pi / 2)
        with _In(g, m): g.box((0, 0, -.03), (w, h, .07), 'paint', shade([OLD, WHITE, COLD][int(q.integers(3))]), b=.014, gloss=.4, snow=.6); card(g_, 'signs', name, (0, 0, -.066), min(w, h) * .62); bolts(g_, [(i * (w / 2 - .03), j * (h / 2 - .03), -.065) for i in (-1, 1) for j in (-1, 1)], r=.008, h=.005)
    # The small lamps that are always on. They are old, and there are not many of them
    for s in (s0 + 1.55, s0 + 4.25, s0 + 6.05, s0 + 8.95):
        x, y = W.wall(s, 1.25, .012); m = W.frame(s) @ frame((x, y, 0), az=1.25 - math.pi / 2)
        with _In(g_, m): g_.box((0, -.012, 0), (.11, .035, .24), 'metal', DARK, b=.01, gloss=.4); g_.box((0, -.034, 0), (.075, .02, .19), 'plast', (1., .66, .34), b=.008, emit=.95, gloss=.7); [g_.tube([(-.05, -.02, z), (-.045, -.055, z), (.045, -.055, z), (.05, -.02, z)], .0045, 6, 'metal', STEEL, gloss=.5) for z in (-.05, .05)]
        L.append(((m @ [0, -.09, 0, 1])[:3], 1.))
    # The prints. Somebody small has come out of the room at the end with wet paint on her paws, and the paint has run out on the way
    s = s1 + .02; i = 0
    while s > s0 + 2.3:
        far = (s1 - s) / (s1 - s0 - 2.3); wet = max(.30, 1 - far * .85); off = (.055 if i % 2 else -.055) + .05 * math.sin(s * 1.7); p, x, u, t = W.at(float(s)); th = -math.pi / 2 + off / .84; c = W.on(s, th); e = W.on(s, th + .02) - W.on(s, th - .02); up = unit(np.cross(unit(e), t)); up = up if up @ u > 0 else -up
        if min(abs(s - r) for r in ribs) > .07 and min(abs(s - b) for b in W.tight) > .12: paw(g_, c, -t + x * q.uniform(-.12, .12), up, 1, wet=wet, base=(.17, .18, .175), q=q if wet < .5 else None)
        s -= .125 + q.uniform(-.012, .012); i += 1
    return A
def room_(a): return a.at(at_(ROOM['az'], ROOM['r'], ROOM['y']), ay=ROOM['az'] * D + math.pi)
def nook():
    """Where it ends. The people who built her had a place of their own in here. x: to the left of somebody who looks at the wall with the names, which is toward the middle of the ship; she comes in from the left"""
    A = Area('nook'); g, g_ = A.room, A.goods; hx, hy, hz = ROOM['half']; hx += .10; hy += .08; hz += .06; q = np.random.default_rng(77); CR = (.60, .57, .47); L = LAMPS.setdefault('nook', []); n = lambda v: max(2, round(v / .085))
    with room_(A):
        for o, du, dv, nn, layer, tint, kw in (((-hx, -hy, hz), (2 * hx, 0, 0), (0, 2 * hy, 0), (0, 0, -1), 'paint', (.235, .27, .245), dict(gloss=.22, snow=.12)), ((-hx, -hy, -hz), (2 * hx, 0, 0), (0, 2 * hy, 0), (0, 0, 1), 'quilt', CR, dict(gloss=.12)), ((-hx, -hy, -hz), (2 * hx, 0, 0), (0, 0, 2 * hz), (0, 1, 0), 'coat', (.27, .285, .275), dict(gloss=.3, snow=.5)), ((-hx, hy, -hz), (2 * hx, 0, 0), (0, 0, 2 * hz), (0, -1, 0), 'quilt', CR, dict(gloss=.12)), ((-hx, -hy, -hz), (0, 0, 2 * hz), (0, 2 * hy, 0), (1, 0, 0), 'paint', OLD, dict(gloss=.35, snow=.5))): flat(g, o, du, dv, nn, n(np.linalg.norm(du)), n(np.linalg.norm(dv)), layer, tint, **kw)
        m = g.M[-1] @ frame((hx, 0, 0), ay=math.pi / 2); g.M.append(np.eye(4)); ringed(g, m, .93, hz, hy, 'paint', OLD, nv=5, gloss=.35, snow=.5)
        with _In(g, m), g.at(ax=math.pi / 2): g.lathe([(1.04, 0), (1.03, -.05), (.99, -.065), (.94, -.05), (.93, .10)][::-1], 72, 'paint', YELLOW, gloss=.45, snow=.8)
        g.M.pop()
        for sx in (-1, 1):  # beams along the edges
            for sy in (-1, 1): g.box((sx * hx, sy * hy, 0), (.12, .12, 2 * hz), 'paint', shade((.40, .42, .40)), b=.02, gloss=.4, snow=.65)
            for sz in (-1, 1): g.box((sx * hx, 0, sz * hz), (.12, 2 * hy, .12), 'paint', shade((.40, .42, .40)), b=.02, gloss=.4, snow=.65)
        for sy in (-1, 1):
            for sz in (-1, 1): g.box((0, sy * hy, sz * hz), (2 * hx, .12, .12), 'paint', shade((.40, .42, .40)), b=.02, gloss=.4, snow=.65)
        for x in np.linspace(-hx + .12, hx - .12, 13): bolts(g_, [(x, sy * (hy - .062), hz - .03) for sy in (-1, 1)], n=(0, -1, 0), r=.009, h=.005)
        # The two work lamps: long tubes under the ceiling. They only come on with the switch
        for z in (-.42, .30): g.box((0, hy - .035, z), (1.5, .06, .13), 'paint', WHITE, b=.012, gloss=.4, snow=.4); g_.box((0, hy - .073, z), (1.40, .024, .075), 'plast', (1., .87, .68), b=.010, emit=1., gloss=.6); L += [((g.M[-1] @ [x, hy - .15, z, 1])[:3], .5) for x in (-.5, 0, .5)]
        # The switch: a box on the wall across from the door, with a lever (a part of its own) and a socket for its small lamp
        with g.at((-hx, .02, -.10), ay=-math.pi / 2): g.box((0, 0, -.045), (.30, .42, .09), 'paint', shade(COLD), b=.02, gloss=.42, snow=.6); g_.box((0, -.02, -.093), (.05, .22, .012), 'plast', (.03, .03, .03), b=.004, gloss=.3); g_.tube([(0, .155, -.085), (0, .155, -.100)], .022, 20, 'metal', DARK, gloss=.4); bolts(g_, [(i * .125, j * .185, -.09) for i in (-1, 1) for j in (-1, 1)], r=.010, h=.006)
        cables(g_, [(-hx + .05, .24, -.10), (-hx + .03, .55, -.12), (-hx + .05, hy - .10, -.20), (-hx + .3, hy - .06, -.40), (-.7, hy - .05, -.42)], 3, .009, .016, seed=2)
        # An old camera in the corner, turned to the wall
        with g.at((-hx + .17, hy - .20, -hz + .18), ay=-.62, ax=.30): g.box((0, 0, 0), (.12, .11, .20), 'paint', WHITE, b=.018, gloss=.45, snow=.5); g_.tube([(0, 0, .09), (0, 0, .135)], .042, 24, 'metal', DARK, gloss=.6); g_.tube([(0, 0, .134), (0, 0, .139)], .032, 24, 'plast', (.02, .025, .04), gloss=.97); g_.tube([(0, .05, -.02), (0, .16, -.08)], .016, 10, 'metal', STEEL, gloss=.5)
        # A ledge under the names, with what they left: a tin of blue paint, dried up, with the brush still in it, and a tin cup
        g.box((.52, -.62, hz - .11), (.80, .03, .22), 'metal', STEEL, b=.006, gloss=.45); [g.box((.52 + s * .36, -.68, hz - .09), (.03, .12, .17), 'metal', STEEL, b=.004, gloss=.45) for s in (-1, 1)]; g.box((.52, -.59, hz - .215), (.80, .05, .012), 'metal', STEEL, b=.003, gloss=.45)
        with g_.at((.68, -.605, hz - .11)):
            g_.lathe([(.001, .002), (.062, .002), (.064, .010), (.062, .016), (.062, .118), (.066, .122), (.066, .128), (.060, .128), (.058, .05), (.001, .048)], 36, 'metal', (.52, .52, .50), gloss=.6); g_.lathe([(.0625, .03), (.0632, .031), (.0632, .100), (.0625, .101)], 36, 'plast', PAINT, gloss=.4); g_.lathe([(.058, .062), (.001, .060)], 30, 'plast', PAINT, gloss=.55)
            for a0, l in ((.6, .05), (1.1, .035), (2.9, .06)): g_.tube([(math.sin(a0) * .066, .126, math.cos(a0) * .066), (math.sin(a0) * .067, .126 - l, math.cos(a0) * .067)], [.007, .004], 8, 'plast', PAINT, gloss=.5)
            g_.tube([(.0, .062, 0), (-.05, .24, -.01)], [.010, .008], 10, 'wood', (.60, .40, .20), gloss=.3); g_.tube([(.004, .05, 0), (-.012, .105, -.002)], .013, 12, 'metal', STEEL, gloss=.6)
        with g_.at((.33, -.605, hz - .12)): g_.lathe([(.001, .002), (.038, .002), (.040, .008), (.040, .085), (.042, .088), (.039, .088), (.037, .012), (.001, .010)], 32, 'metal', (.58, .57, .54), gloss=.7); th = np.linspace(-1.35, 1.35, 13); g_.tube([(-.040 - .026 * math.cos(t), .046 + .030 * math.sin(t), 0) for t in th], .0045, 8, 'metal', (.58, .57, .54), gloss=.7)
        # Her box, as long as a cat who sleeps in it: boards, an old blanket, hollow in the middle, and hair on it. A strap keeps it on the floor
        with g.at((-.62, -hy, hz - .50), ay=.10):
            for sx in (-1, 1): g.box((sx * .385, .10, 0), (.022, .20, .54), 'wood', (.62, .44, .25), b=.004, gloss=.2)
            for sz in (-1, 1): g.box((0, .10 if sz > 0 else .075, sz * .26), (.77, .20 if sz > 0 else .15, .022), 'wood', shade((.62, .44, .25)), b=.004, gloss=.2)
            g_.sheet(lambda u, v: ((u - .5) * .755, .115 + .055 * np.clip(((u - .5) * 2) ** 2 * .9 + ((v - .5) * 2) ** 2 * .8, 0, 1.2) + .010 * np.sin(u * 13 + 2 * np.sin(v * 5)) * np.sin(v * 9 + 1), (v - .5) * .505), 32, 22, 'weave', (.50, .13, .07), flip=True, gloss=.05)
            strip(g_, [(-.395, .02, -.10), (-.403, .10, -.10), (-.403, .205, -.10), (-.385, .205, -.10), (-.30, .182, -.10), (-.17, .143, -.10), (0, .125, -.10), (.17, .143, -.10), (.30, .182, -.10), (.385, .205, -.10), (.403, .205, -.10), (.403, .10, -.10), (.395, .02, -.10)], [(-1, 0, 0), (-1, 0, 0), (-1, .5, 0), (0, 1, 0), (.3, 1, 0), (.3, 1, 0), (0, 1, 0), (-.3, 1, 0), (-.3, 1, 0), (0, 1, 0), (1, .5, 0), (1, 0, 0), (1, 0, 0)], .035)
        # Tools under straps on the padded wall, and a folding stool
        with g_.at((.55, .15, -hz), ay=math.pi):
            g_.tube([(-.30, -.12, -.035), (-.30, .16, -.035)], .013, 12, 'rubber', (.55, .10, .05), gloss=.35); g_.tube([(-.30, .16, -.035), (-.30, .34, -.035)], .007, 10, 'metal', STEEL, gloss=.7)
            g_.box((-.12, .10, -.032), (.035, .36, .012), 'metal', STEEL, b=.004, gloss=.7); g_.tube([(math.cos(t) * .042 - .12, .30 + math.sin(t) * .042, -.032) for t in np.linspace(-.6, math.pi + .6, 15)], .012, 10, 'metal', STEEL, gloss=.7); g_.tube([(.08, -.10, -.045), (.08, .20, -.045)], .017, 12, 'wood', (.58, .40, .22), gloss=.3); g_.tube([(-.01, .22, -.045), (.17, .22, -.045)], .027, 14, 'metal', (.30, .30, .30), gloss=.6)
            for y in (-.02, .20): strip(g_, [(-.42, y, -.004), (-.35, y, -.03), (-.28, y, -.056), (-.12, y, -.045), (.0, y, -.052), (.08, y, -.072), (.15, y, -.04), (.26, y, -.004)], (0, 0, -1), .04)
        # The prints begin here, under the ledge, where she jumped down
        P0, P1 = np.array([.55, -hy, hz - .30]), np.array([hx, -hy, 0.])
        for i, k in enumerate(np.arange(0, 1.0, .125 / np.linalg.norm(P1 - P0))): d = unit(P1 - P0); sd = np.cross([0, 1, 0], d); paw(g_, P0 + (P1 - P0) * k + sd * (.045 if i % 2 else -.045) + [0, 0, .04 * math.sin(k * 5)], d + sd * q.uniform(-.12, .12), (0, 1, 0), 1, wet=1.)
    return A
def lever():
    """The lever of the switch. Its origin is the hinge"""
    A = Area('lever'); g_ = A.goods; g_.tube([(0, 0, 0), (0, 0, -.10)], .012, 12, 'metal', STEEL, gloss=.6); g_.ball((0, 0, -.115), .026, 'plast', RED, 20, 12, gloss=.6); g_.tube([(-.03, 0, 0), (.03, 0, 0)], .016, 12, 'metal', STEEL, gloss=.5); return A
def mat():
    """A padded mat on top of the ship, over the bridge, held down with two straps. The sun shines on it, and from there one sees farther than from anywhere else. MAT is said again in outside/rests.js"""
    A = Area('mat'); g_ = A.goods; az, r, y = MAT; T = (.50, .215, .075)
    with A.at(at_(az, r, y), ay=az * D, ax=math.pi / 2):
        blanket(A, -.60, .60, -.46, .46, 0, seed=7, tint=T, gx=.60, gy=.46, deep=.060, label=False)
        for x in (-.30, .30): strip(g_, [(x, y, -z) for y, z in ((-.62, .004), (-.50, .014), (-.462, .034), (-.42, .072), (-.33, .086), (-.23, .089), (-.12, .084), (-.05, .066), (0, .050), (.05, .066), (.12, .084), (.23, .089), (.33, .086), (.42, .072), (.462, .034), (.50, .014), (.62, .004))], (0, 0, -1), .045, tint=(.60, .56, .46)); g_.box((x, .60, -.010), (.075, .05, .016), 'metal', STEEL, b=.004, gloss=.6); g_.box((x, -.60, -.010), (.075, .05, .016), 'metal', STEEL, b=.004, gloss=.6)
    return A
def shared():
    """What the game needs to know about it: the line, and the places in the room"""
    hx, hy, hz = ROOM['half']; M = frame(at_(ROOM['az'], ROOM['r'], ROOM['y']), ay=ROOM['az'] * D + math.pi); f = lambda *p: (M @ [*p, 1])[:3].round(3).tolist(); r = lambda v: np.round(v, 3).tolist(); W = WAY
    return dict(line=[r([*p, w]) for p, w in zip(W.p, W.w)], room=dict(at=r(at_(ROOM['az'], ROOM['r'], ROOM['y'])), turn=round(ROOM['az'] * D + math.pi, 5), half=[hx, hy, hz]), solid=[[[.52, -.60, hz - .05], [.42, .10, .14]], [[-.62, .02 - hy, hz - .44], [.33, .20, .28]], [[-hx - .08, .02, -.10], [.13, .22, .16]]], switch=[-hx - .005, .0, -.10], lamps=[r(p) for p, _ in LAMPS['crawl']], tight=[r(W.at(b)[0]) for b in W.tight])
def all_():
    a = [vents(), floor(), flap(), crawl(), nook(), lever(), mat(), *probe.all_()]; LAMPS['belly'] = probe.LAMPS; json.dump(shared(), open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/levels/space/outside/crawl.json'), 'w'), separators=(',', ':')); return a
TOGETHER = [('vents', 'floor'), ('crawl', 'nook')]; AROUND = ('below',)  # what is worked out together, and which parts of the ship stand around it and keep the light away
if __name__ == '__main__':  # how sharp its bends are: the line must not turn tighter than it is wide
    k = np.linalg.norm(np.gradient(WAY.t, WAY.s, axis=0), axis=1); i = int(k.argmax()); print('long', round(WAY.long, 2), 'tightest bend', round(1 / k[i], 2), 'at', WAY.p[i].round(2), 'start', WAY.start, 'end', WAY.end, 'tight', WAY.tight)
