# The old probe: it was sent ahead to take pictures of the planet, long before the Kittiwake, and one day it went quiet. Nobody has ever been on board, there is no room for anybody. Used by outside.py
# It lies around its own middle. The way in is at +z, where the round cover has come off its bolts, and -y is where something can lie. What is hollow is said again in src/levels/space/outside/probe.js
import math, numpy as np
from kit import *
from boat import P2
R, IN, Z0, Z1, BACK, NECK = 1.75, 1.30, -3.0, 3.0, -2.5, .90  # how wide it is, outside and inside, where it ends, where the wall at the back is, and the ring in the middle
FOIL, GOLD, SILVER, CELLS = (.86, .58, .22), (.62, .42, .13), (.58, .575, .55), (.012, .022, .075)
SOCKET, NEST = (1.19, .02, 1.35), (0, -1.265, -1.42)
LAMPS = []
D = math.pi / 180
def wob(a, z, k, s=0.): return k * (np.sin(a * 5 + z * 2.3 + s) * .4 + np.sin(a * 11 - z * 5.1 + s * 2) * .3 + np.sin(a * 17 + z * 9 + s) * .2 + np.sin(z * 14 + a * 3) * .25)
def foil(a, z, k):
    """Crumpled: sharp folds that run every which way, and between its bands it bulges a little"""
    h = 0
    for i, (p, q, w) in enumerate(((3, 1.7, 1.), (-7, 2.9, .8), (5, -4.6, .8), (13, 5.3, .55), (-17, 7.9, .5), (11, -11.3, .5), (29, 3.1, .35), (-23, 13.7, .35))): t = (a * p + z * q * 1.6 + 1.9 * np.sin(a * (i % 3 + 2) + z * (1.3 + i * .4) + i) + i * 1.7) / P2; h = h + w * (1 - 2 * np.abs(2 * (t - np.floor(t)) - 1))
    return k * h / 2.2
def drum(g, r, z0, z1, layer, tint, inward=False, k=0., n=96, m=1., a0=0., a1=P2, step=.10, wob=wob, **kw):
    """The wall of a round body along z"""
    nv = max(2, round((z1 - z0) / step)); f = lambda u, v: (lambda a, z: ((r + wob(a, z, k)) * np.cos(a), (r + wob(a, z, k)) * np.sin(a), z))(a0 + (a1 - a0) * u, z0 + (z1 - z0) * v); g.sheet(f, n, nv, layer, tint, uv=lambda u, v: ((a0 + (a1 - a0) * u) * r / m, (z1 - z0) * v / m), flip=inward, **kw)
def disc(g, r0, r1, z, layer, tint, back=False, k=0., m=1., wob=wob, step=.10, **kw): f = lambda u, v: (lambda a, q: (np.cos(a) * q, np.sin(a) * q, z + wob(a, q * 3, k)))(u * P2, r0 + (r1 - r0) * v); g.sheet(f, 72, max(2, round((r1 - r0) / step)), layer, tint, uv=lambda u, v: tuple(q / m for q in f(u, v)[:2]), flip=not back, **kw)
def ring(g, prof, *a, **k):
    with g.at(ax=math.pi / 2): g.lathe(prof, 72, *a, **k)
def outside():
    A = Area('probe'); g, g_ = A.room, A.goods; q = np.random.default_rng(41)
    drum(g, R, -2.90, 2.90, 'metal', FOIL, k=.022, n=150, step=.068, wob=foil, m=1.1, gloss=.62); disc(g, .40, R, Z0 + .02, 'metal', FOIL, back=True, k=.018, step=.10, wob=foil, m=1.1, gloss=.62)
    for z in (-2.92, -.02, 2.92): ring(g, [(R - .02, z - .07), (R + .035, z - .06), (R + .035, z + .06), (R - .02, z + .07)], 'metal', (.42, .42, .41), gloss=.55)
    # The end that is open: a flat ring, twelve bolts that are gone, and a lip
    disc(g, .97, R, Z1, 'paint', (.46, .47, .47), m=1., gloss=.4, snow=.7); ring(g, [(.99, 2.98), (.985, 3.045), (.955, 3.06), (.925, 3.04), (.92, 2.98), (.92, 2.86)], 'paint', YELLOW, gloss=.45, snow=.9)
    for a in np.arange(12) / 12 * P2 + .13: g_.tube([(math.cos(a) * 1.12, math.sin(a) * 1.12, 2.995), (math.cos(a) * 1.12, math.sin(a) * 1.12, 3.006)], .026, 14, 'plast', (.02, .02, .022), gloss=.2); g_.tube([(math.cos(a) * 1.12, math.sin(a) * 1.12, 3.0), (math.cos(a) * 1.12, math.sin(a) * 1.12, 3.010)], .036, 18, 'metal', STEEL, gloss=.6) if q.random() < .8 else None
    # The cover, on its last hinge
    with g.at((-1.10, 0, 3.05), ay=-128 * D):
        with g.at((1.10, 0, 0), ax=math.pi / 2): g.lathe([(.001, .05), (.70, .05), (1.06, .03), (1.08, .0), (1.06, -.03), (.70, -.035), (.001, -.035)], 64, 'paint', (.50, .50, .49), gloss=.42, snow=.75); g.lathe([(.42, .049), (.42, .075), (.46, .075), (.46, .049)], 48, 'metal', STEEL, gloss=.5)
        card(g_, 'signs', 'caution', (1.10, .66, .062), .34, n=(0, 0, 1), right=(1, 0, 0)); g_.box((0, 0, 0), (.14, .34, .07), 'metal', STEEL, b=.012, gloss=.5)
    # Boxes on its skin, and foil that has come loose around them
    for a, z, w, l, h, t in ((70, 1.7, .8, 1.0, .26, WHITE), (112, -.9, .6, 1.3, .20, OLD), (248, 1.2, .9, .8, .22, (.30, .31, .31)), (300, -1.6, .7, 1.1, .24, WHITE), (205, -1.9, .5, .7, .30, OLD)):
        with g.at((math.cos(a * D) * (R + h * .4), math.sin(a * D) * (R + h * .4), z), az=a * D - math.pi / 2): g.box((0, 0, 0), (w, h, l), 'paint', shade(t), b=.03, gloss=.42, snow=.7); bolts(g_, [(i * (w / 2 - .05), h / 2, j * (l / 2 - .05)) for i in (-1, 1) for j in (-1, 1)], n=(0, 1, 0), r=.014, h=.008); card(g_, 'signs', ['tag1', 'caution', 'tag4', 'blank', 'eng'][int(q.integers(5))], (0, h / 2 + .003, 0), min(w, l) * .5, n=(0, 1, 0), right=(1, 0, 0))
    for a, z, s in ((20, 2.2, 1), (160, .6, 2), (330, .9, 3), (100, 2.55, 4), (225, -.4, 5)):
        with g_.at((math.cos(a * D) * (R + .01), math.sin(a * D) * (R + .01), z), az=a * D - math.pi / 2): g_.sheet(lambda u, v: ((u - .5) * .36 * (1 - .35 * v), .02 + .22 * v ** 1.6 + .025 * np.sin(u * 9 + s + v * 6), (v - .5) * .34 + .03 * np.sin(u * 7 + s)), 10, 10, 'metal', FOIL, gloss=.65); g_.sheet(lambda u, v: ((u - .5) * .36 * (1 - .35 * v), .017 + .22 * v ** 1.6 + .025 * np.sin(u * 9 + s + v * 6), (v - .5) * .34 + .03 * np.sin(u * 7 + s)), 10, 10, 'metal', (.72, .71, .68), flip=True, gloss=.6)
    # The camera that took the pictures, on top: it looks along +x, and turns (that is a part of its own)
    g.tube([(0, R - .05, 1.9), (0, R + .22, 1.9)], [.17, .13], 28, 'paint', (.46, .47, .47), gloss=.45, snow=.6)
    # Two wings with cells. The last piece of one of them hangs
    for s in (-1, 1):
        g.tube([(s * R * .98, 0, -.6), (s * 2.45, 0, -.6)], .06, 16, 'paint', OLD, gloss=.45, snow=.6); g.beam((s * 2.40, 0, -1.75), (s * 2.40, 0, .55), .09, .09, 'paint', OLD, b=.015, gloss=.45, snow=.6)
        for i in range(3):
            bent = s > 0 and i == 2; x = s * (3.28 + i * 1.72)
            with g.at((x - s * .84, 0, -.6), az=-.62 if bent else 0., ax=.30 if bent else 0.), g.at((s * .84, 0, 0)):
                g.box((0, 0, 0), (1.62, .045, 2.30), 'paint', (.50, .50, .48), b=.008, gloss=.4, snow=.6)
                for e in (-1, 1):
                    for ix in range(4):
                        for iz in range(6):
                            if bent and q.random() < .22: continue
                            g_.box(((ix - 1.5) * .385, e * .026, (iz - 2.5) * .366), (.365, .010, .346), 'plast', shade(CELLS, .25), b=.004, gloss=.93)
                for z in (-.75, .75): g_.box((-s * .85, 0, z), (.10, .07, .09), 'metal', STEEL, b=.01, gloss=.5)
    # A dish at the back, and thin rods
    g.tube([(0, 0, -2.95), (0, 0, -3.75)], [.20, .14], 28, 'paint', OLD, gloss=.45, snow=.6); z = lambda p: -3.70 - .30 * p * p / 1.3
    for e in (0, 1): g.sheet(lambda u, v: (np.cos(u * P2) * (.05 + v * 1.25), np.sin(u * P2) * (.05 + v * 1.25), z(.05 + v * 1.25) + .03 * e), 64, 10, 'coat', (.62, .615, .59), gloss=.35, snow=.5, flip=not e)
    for k in range(3): a = k / 3 * P2 + .4; g_.tube([(math.cos(a) * .95, math.sin(a) * .95, z(.95)), (math.cos(a) * .06, math.sin(a) * .06, -4.75)], .017, 8, 'paint', OLD, gloss=.4)
    g_.tube([(0, 0, -4.68), (0, 0, -4.88)], [.07, .11], 20, 'paint', (.46, .47, .47), gloss=.4)
    for a, z0, l, w in ((140, 2.3, 1.7, .25), (40, -2.2, 1.3, -.3), (255, 2.4, 1.1, .2)): c, s = math.cos(a * D), math.sin(a * D); g_.tube([(c * R, s * R, z0), (c * (R + l * .6), s * (R + l * .6), z0 + w * .4), (c * (R + l), s * (R + l), z0 + w)], [.022, .014, .007], 8, 'metal', STEEL, gloss=.6)
    return A
def eye():
    """Its camera. It turns round y"""
    A = Area('eye'); g, g_ = A.room, A.goods; g.box((-.06, .16, 0), (.42, .30, .30), 'paint', WHITE, b=.03, gloss=.45, snow=.6); g.tube([(.14, .16, 0), (.38, .16, 0), (.42, .16, 0)], [.115, .115, .13], 32, 'metal', DARK, gloss=.5); g_.tube([(.405, .16, 0), (.425, .16, 0)], .105, 32, 'plast', (.012, .016, .035), gloss=.98); g.tube([(0, -.02, 0), (0, .03, 0)], .12, 28, 'metal', STEEL, gloss=.5); bolts(g_, [(-.06 + i * .18, .312, j * .12) for i in (-1, 1) for j in (-1, 1)], n=(0, 1, 0), r=.012, h=.007); return A
def pack(A, a, z, w, l, d, q, kind=0):
    """One box of instruments on the wall inside. a: where round it, in degrees"""
    g, g_ = A.room, A.goods; r = IN - d / 2 + .02
    with g.at((math.cos(a * D) * r, math.sin(a * D) * r, z), az=a * D + math.pi / 2):  # +y looks to the middle
        g.box((0, 0, 0), (w, d, l), 'paint', shade([WHITE, OLD, (.34, .36, .35), (.52, .50, .42)][kind % 4]), b=.016, gloss=.4, snow=.55); y = d / 2; bolts(g_, [(i * (w / 2 - .03), y, j * (l / 2 - .03)) for i in (-1, 1) for j in (-1, 1)], n=(0, 1, 0), r=.009, h=.006)
        if kind % 3 == 0:  # plugs in a row, with their cables
            for j in np.arange(-l / 2 + .10, l / 2 - .07, .115): g_.tube([(w * .22, y - .004, j), (w * .22, y + .022, j)], .021, 14, 'metal', STEEL, gloss=.6); g_.tube([(w * .22, y + .02, j), (w * .24, y + .036, j), (w * .42, y + .030, j + .02), (w * .52, y - .03, j + .03)], .009, 8, 'rubber', CABLES[int(q.integers(len(CABLES)))], gloss=.3)
            card(g_, 'signs', 'tag%d' % q.integers(8), (-w * .20, y + .002, 0), w * .42, n=(0, 1, 0), right=(1, 0, 0))
        elif kind % 3 == 1:  # dials
            for j in (-.28, .02): c = (0, y + .004, j * l); g_.tube([(c[0], y - .004, c[2]), (c[0], y + .014, c[2])], .062, 28, 'metal', STEEL, gloss=.55); g_.tube([(c[0], y + .010, c[2]), (c[0], y + .0155, c[2])], .053, 28, 'plast', (.62, .60, .52), gloss=.6); g_.box((c[0] + .012, y + .0165, c[2] + .012), (.004, .002, .052), 'plast', RED, b=.0005)
            card(g_, 'signs', 'press', (0, y + .002, l * .33), w * .5, n=(0, 1, 0), right=(1, 0, 0))
        else:
            for j in np.linspace(-l * .34, l * .34, 7): g_.box((0, y + .006, j), (w * .72, .016, .018), 'paint', (.20, .21, .21), b=.003, gloss=.35)
def inside():
    """What it is like in there. The light is that of its own lamps, and those only burn when the plug is in"""
    A = Area('belly'); g, g_ = A.room, A.goods; q = np.random.default_rng(6); RIB = (.40, .42, .41)
    drum(g, IN, BACK, 2.95, 'quilt', SILVER, inward=True, k=.010, m=.8, gloss=.45); disc(g, .001, IN, BACK, 'paint', (.36, .38, .37), m=1.4, gloss=.35, snow=.5); disc(g, .925, IN, 2.90, 'paint', (.42, .43, .42), back=True, gloss=.35, snow=.6)
    for z in (-1.98, -.92, .55, 2.15): ring(g, [(IN + .01, z - .035), (IN - .05, z - .03), (IN - .05, z + .03), (IN + .01, z + .035)], 'paint', shade(RIB), gloss=.4, snow=.6)
    # The ring in the middle
    for e in (-1, 1): disc(g, NECK + .03, IN, e * .05, 'paint', (.44, .45, .44), back=e < 0, gloss=.4, snow=.6)
    ring(g, [(NECK + .035, -.052), (NECK + .01, -.066), (NECK, -.04), (NECK, .04), (NECK + .01, .066), (NECK + .035, .052)][::-1], 'paint', YELLOW, gloss=.45, snow=.8)
    for e in (-1, 1): bolts(g_, [(math.cos(a) * 1.16, math.sin(a) * 1.16, e * .05) for a in (np.arange(18) * 20 + 2.5) * D], n=(0, 0, e), r=.014, h=.010)
    for a, z, w, l, d, k in ((62, 1.35, .46, 1.15, .13, 0), (118, 1.38, .46, 1.10, .13, 1), (180, .98, .50, .62, .14, 2), (180, 1.72, .50, .60, .12, 0), (238, 1.35, .46, 1.10, .13, 3), (300, 1.38, .44, 1.05, .12, 1), (50, -1.45, .44, .85, .13, 2), (92, -1.45, .40, .80, .12, 0), (135, -1.42, .44, .85, .13, 1), (8, -1.45, .40, .82, .12, 0), (178, -1.45, .38, .78, .11, 2)): pack(A, a, z, w, l, d, q, k)
    # Cables along the walls
    line = lambda a, r, z0, z1, w=.02, s=0.: [(math.cos(a * D + w * math.sin(z * 3 + s)) * r, math.sin(a * D + w * math.sin(z * 3 + s)) * r, z) for z in np.arange(z0, z1, .16)]
    cables(g_, line(90, 1.235, -2.4, 2.8), 7, .010, .032, seed=3, ties=.5, step=.2); cables(g_, line(28, 1.245, -2.4, 2.8, s=1), 5, .009, .024, seed=5, ties=.6, step=.2); cables(g_, line(152, 1.245, -2.4, 2.8, s=2), 5, .009, .024, seed=8, ties=.6, step=.2); g_.tube(line(209, 1.24, -2.45, 2.85, 0), .030, 14, 'paint', RUST_, gloss=.42, snow=.5); g_.tube(line(214, 1.255, -2.45, 2.85, 0), .016, 10, 'metal', STEEL, gloss=.55); hose(g_, line(332, 1.24, -2.45, 2.85, .02), .030, tint=(.09, .09, .10), seg=9, step=.044)
    # Its lamps, four long ones: for whoever put it together
    for a in (75, 105):
        for z in (1.35, -1.40):
            r = 1.17
            with g_.at((math.cos(a * D) * r, math.sin(a * D) * r, z), az=a * D + math.pi / 2): g_.box((0, -.005, 0), (.060, .040, .92), 'metal', (.40, .40, .39), b=.008, gloss=.5); g_.box((0, .018, 0), (.040, .016, .86), 'plast', (1., .90, .74), b=.006, emit=1., gloss=.7)
            for j in (-.3, 0, .3): LAMPS.append(((math.cos(a * D) * 1.06, math.sin(a * D) * 1.06, z + j), .5 if z > 0 else .34))
    # The socket: a gray box, a ring of steel, and room for a small lamp (a part of the game)
    x, y, z = SOCKET
    g.box((x + .06, y, z), (.16, .36, .42), 'paint', (.50, .51, .50), b=.02, gloss=.45, snow=.5); g_.tube([(x - .015, y, z), (x - .045, y, z)], .070, 32, 'metal', (.52, .52, .50), gloss=.65); g_.tube([(x - .040, y, z), (x - .048, y, z)], .056, 28, 'plast', (.012, .012, .014), gloss=.3); g_.tube([(x - .018, y + .125, z), (x - .032, y + .125, z)], .022, 18, 'metal', DARK, gloss=.4); card(g_, 'signs', 'caution', (x - .0215, y - .125, z), .15, n=(-1, 0, 0), right=(0, 0, 1)); bolts(g_, [(x - .02, y + i * .15, z + j * .18) for i in (-1, 1) for j in (-1, 1)], n=(-1, 0, 0), r=.010, h=.006)
    nest(A); return A
def nest(A):
    """Behind the ring, where one only sees it from inside: somebody has torn the lining to strips and lain on them"""
    g, g_ = A.room, A.goods; q = np.random.default_rng(2024); X, Y, Z = NEST
    with g_.at((X, Y, Z)):
        (lambda P: g_.sheet(lambda u, v: P(u, .001 + .999 * v), 48, 12, 'cloth', (.52, .49, .42), gloss=.1, uv=lambda u, v: (np.cos(u * P2) * v * .7, np.sin(u * P2) * v * .7)))(lambda u, v: (np.cos(u * P2) * v * .36, .020 + .070 * v ** 3 + .010 * np.sin(u * P2 * 3 + v * 9) * v + .006 * np.sin(u * P2 * 7 - v * 14) * v, np.sin(u * P2) * v * .33))
        for i in range(130):  # strips of foil, laid round and round
            a0 = q.random() * P2; l = q.uniform(.5, 1.5); r = q.normal(.345, .035); h = q.uniform(.0, .12) * (1 - min(1, abs(r - .345) / .09)) + .012; w = q.uniform(.010, .026); t = np.linspace(0, 1, 7); a = a0 + l * t; out = q.uniform(-.03, .055); rr = r + out * (t - .5) + .008 * np.sin(t * 9 + i); hh = h + q.uniform(-.02, .035) * (t - .5) + .006 * np.sin(t * 11 + i * 2); P = np.stack([np.cos(a) * rr * 1.04, hh, np.sin(a) * rr * .96], 1); n = np.stack([np.cos(a) * q.uniform(-.5, 1), np.full(7, q.uniform(.2, 1)), np.sin(a) * q.uniform(-.5, 1)], 1); strip(g_, P, n / np.linalg.norm(n, axis=1)[:, None], w, layer='metal' if q.random() < .45 else 'cloth', tint=shade(SILVER if q.random() < .7 else GOLD, .12), gloss=.6, both=True)
        for i in range(26):  # a few hairs that stayed
            a, r = q.random() * P2, q.random() ** .5 * .24; c = np.array([math.cos(a) * r, .036 + .05 * (r / .33) ** 3, math.sin(a) * r]); d = q.random() * P2; l = q.uniform(.02, .035); u = np.linspace(-1, 1, 5); g_.tube([c + [math.cos(d) * l * k + math.sin(d) * .006 * k * k, .004 + .003 * (1 - k * k), math.sin(d) * l * k - math.cos(d) * .006 * k * k] for k in u], .0007, 4, 'cloth', (.70, .64, .54) if i % 2 else (.30, .30, .31), gloss=.1)
        # Three small things, from three places
        with g_.at((-.255, .118, .135), ax=.3): g_.ball((0, 0, 0), .0145, 'metal', (.74, .54, .18), 22, 14, gloss=.8); g_.tube([(0, .013, 0), (0, .020, 0)], .0045, 10, 'metal', (.74, .54, .18), gloss=.8); g_.box((0, -.0085, 0), (.021, .0025, .0045), 'plast', (.03, .025, .01), b=.0006)
        with g_.at((-.30, .112, .02), ax=.5, az=.4): g_.sheet(lambda u, v: (lambda a, b: (np.sin(b) * np.cos(a) * .0185, np.cos(b) * .0150 + .0018 * np.maximum(np.cos(b), 0) ** 6, np.sin(b) * np.sin(a) * .0170))(u * P2, v * math.pi), 24, 14, 'wood', (.30, .11, .035), gloss=.7, flip=True); g_.sheet(lambda u, v: (lambda a, b: (np.sin(b) * np.cos(a) * .0188, -np.cos(b) * .0153, np.sin(b) * np.sin(a) * .0173))(u * P2, v * .62), 20, 6, 'wood', (.56, .42, .28), gloss=.2)
        with g_.at((.285, .115, .06), ay=.75, az=.38, ax=-.12):  # the feather
            sh = lambda v: .012 * np.sin(v * 2.2); g_.tube([(sh(v), .002, -.055 + v * .15) for v in np.linspace(0, 1, 9)], [.0016, .0015, .0014, .0013, .0012, .0010, .0008, .0006, .0004], 6, 'plast', (.66, .62, .54), gloss=.4)
            for e in (-1, 1): [g_.sheet(lambda u, v, e=e: (sh(.24 + v * .76) + e * u * (.015 if e > 0 else .010) * np.sin(np.clip(v * 1.05, 0, 1) * math.pi) ** .55, .002 + .004 * u * u, -.055 + (.24 + v * .76) * .15 - u * .012), 5, 26, 'cloth', (.17, .25, .36), gloss=.3, flip=f) for f in (False, True)]
    # The marks on the lining beside it, four and four: that high up, and not from yesterday
    for a, z, l, s in ((241, -1.02, .55, 0), (243, -1.50, .66, 1), (239, -1.27, .42, 2), (246, -1.88, .50, 3), (300, -1.66, .48, 4)):
        for i in range(4): t = np.linspace(0, 1, 10); ang = (a - l * 22 * t + .8 * np.sin(t * 3 + s)) * D if a < 270 else (a + l * 22 * t) * D; r = IN - .013; zz = z + i * .017 + .020 * np.sin(t * 2 + s) + .004 * i * t; P = np.stack([np.cos(ang) * r, np.sin(ang) * r, zz], 1); n = np.stack([-np.cos(ang), -np.sin(ang), 0 * ang], 1); strip(g_, P, n, .0058 - .0007 * abs(i - 1.5), layer='plast', tint=(.045, .045, .042), gloss=.2, t=.001, both=False)
def plug():
    """The plug that came loose. Its front, with the pins, looks along +x, and its cable begins at (-.17, 0, 0)"""
    A = Area('plug'); g = A.goods; g.tube([(-.01, 0, 0), (-.075, 0, 0)], .062, 32, 'metal', (.55, .55, .53), gloss=.65); g.tube([(-.07, 0, 0), (-.13, 0, 0), (-.17, 0, 0)], [.050, .042, .022], 28, 'rubber', (.52, .13, .05), gloss=.35); g.tube([(-.012, 0, 0), (-.006, 0, 0)], .054, 28, 'plast', (.03, .03, .032), gloss=.4)
    [g.tube([(-.008, math.cos(a) * r, math.sin(a) * r), (.022, math.cos(a) * r, math.sin(a) * r)], .005, 8, 'metal', (.72, .56, .24), gloss=.75) for r, k in ((.018, 4), (.038, 8)) for a in np.arange(k) / k * P2]; [g.box((-.043, math.cos(a) * .062, math.sin(a) * .062), (.05, .008, .008), 'metal', (.40, .40, .39), b=.002, gloss=.5) for a in np.arange(12) / 12 * P2]; return A
RUST_ = (.60, .19, .035)
def all_(): return [outside(), eye(), inside(), plug()]
