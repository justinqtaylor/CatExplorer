# Tern 2 from inside and from outside, and her two arms. Her nose looks along +z. Used by build.py. In metres, with the building kit of tools/ship
import math, numpy as np
from kit import *
import kit
P2 = 2 * math.pi
R0, Z0, R1, Z1 = 1.04, 1.02, .50, 1.90  # the glass nose: a wide ring at the back, a small one in front, six panes between them and a round one in the small ring
WARM, PALE_ = (.62, .60, .54), (.44, .45, .44)
def ring(g, r, z, w, d, layer='paint', tint=WHITE, seg=72, b=.012, gloss=.42, wear=.35):
    """A flat round frame: from r - w/2 to r + w/2, d deep, its front at z"""
    with g.at((0, 0, z), ax=math.pi / 2): g.lathe([(r - w / 2, -b), (r - w / 2 + b, 0), (r + w / 2 - b, 0), (r + w / 2, -b), (r + w / 2, -d + b), (r + w / 2 - b, -d), (r - w / 2 + b, -d), (r - w / 2, -d + b), (r - w / 2, -b)][::-1], seg, layer, tint, gloss=gloss, snow=wear)
def at_(a, r, z): return np.array([math.cos(a) * r, math.sin(a) * r, z])
RIBS = [math.radians(30 + 60 * k) for k in range(6)]
def nose(g, out):
    """The frame of the windows. The same for both sides, only that the rubber lies inside and the bolts outside"""
    ring(g, R0, Z0 + .05, .15, .13); ring(g, R1, Z1 + .03, .085, .10)
    for a in RIBS:
        p, q = at_(a, R0 - .02, Z0), at_(a, R1 + .02, Z1); d = unit(q - p); s = np.array([-math.sin(a), math.cos(a), 0]); n = np.cross(s, d); n = n if n[2] > 0 else -n; L = np.linalg.norm(q - p)
        m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = s, n, np.cross(s, n), (p + q) / 2; import geo
        with geo._In(g, m): g.box((0, .012, 0), (.066, .055, L + .05), 'paint', shade(WHITE, .02), b=.008, grain=2, gloss=.42, snow=.4); g.box((0, -.036, 0), (.040, .05, L + .03), 'metal', (.36, .36, .35), b=.006, grain=2, gloss=.5); [g.box((e * .040, .010, 0), (.018, .024, L - .06), 'rubber', DARK, b=.004, grain=2, gloss=.3) for e in (-1, 1)]; bolts(g, [(e * .020, .0395 if out else -.061, z) for e in ((-1, 1) if out else (0,)) for z in np.linspace(-L / 2 + .05, L / 2 - .05, 9)], n=(0, 1 if out else -1, 0), r=.0085, h=.004)
    n = 36; bolts(g, [at_(i / n * P2, R0, Z0 + .0505 if out else Z0 - .0805) for i in range(n)], n=(0, 0, 1 if out else -1), r=.012, h=.005); bolts(g, [at_(i / 18 * P2, R1, Z1 + .0305 if out else Z1 - .0705) for i in range(18)], n=(0, 0, 1 if out else -1), r=.008, h=.004)
    with g.at((0, 0, Z1 - .02), ax=math.pi / 2): g.lathe([(R1 - .052, -.02), (R1 - .040, -.02), (R1 - .036, .02), (R1 - .052, .02)], 72, 'rubber', DARK, gloss=.3)
def lamp(a, c, l, n, tint=(1., .80, .54), e=.8, w=.05):
    """A flat strip of light with a frame. n: the way it shines"""
    n = unit(np.asarray(n, float)); r = np.array([0, 0, 1.]); u = np.cross(n, r); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = u, n, np.cross(u, n), c; import geo
    with geo._In(a, m): a.box((0, -.012, 0), (w + .03, .024, l + .03), 'plast', (.50, .50, .48), b=.006, grain=2, gloss=.4); a.box((0, .002, 0), (w, .008, l), 'plast', tint, b=.002, grain=2, gloss=.3, emit=e)
def inside():
    """What the pilot has around her: the wall of the cabin in front of the camera, two boards with switches, a cushion"""
    A = Area('tern'); g = A.room; ink = A.ink; g_ = A.goods; nose(g, False); q = np.random.default_rng(5)
    # The wall: eight padded fields with a frame of bent metal between them
    zs = [-2.05, -1.05, -.10, .92]; Rw = 1.12
    for i, (z0, z1) in enumerate(zip(zs, zs[1:])):
        for k in range(10):
            a0, a1 = (k + .5) / 10 * P2 + .018, (k + 1.5) / 10 * P2 - .018; mid = math.degrees((a0 + a1) / 2) % 360; floor = 225 < mid < 315; soft = not floor and q.random() < .55; t = shade((.30, .31, .31) if floor else (.60, .585, .53) if soft else WHITE, .03)
            f = lambda u, v, a0=a0, a1=a1, z0=z0, z1=z1, soft=soft: (lambda th, z, r: (np.cos(th) * r, np.sin(th) * r, z))(a0 + (a1 - a0) * u, z0 + .015 + (z1 - z0 - .03) * v, Rw - (.055 * (np.clip(np.sin(u * math.pi), 0, 1) * np.clip(np.sin(v * math.pi), 0, 1)) ** .35 if soft else .010 * (np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) > .02)))
            g.sheet(f, 14, 14, 'quilt' if soft else 'coat' if floor else 'paint', t, flip=False, gloss=.2 if soft else .4, snow=0 if soft else .5 if floor else .3)
            if not soft: c = lambda th, z: np.array([math.cos(th) * (Rw - .010), math.sin(th) * (Rw - .010), z]); [bolts(g_, [c(th, z)], n=(-math.cos(th), -math.sin(th), 0), r=.0075, h=.003) for th in (a0 + .05, a1 - .05) for z in (z0 + .06, (z0 + z1) / 2, z1 - .06)]
    for z in zs[1:]: th = np.linspace(0, P2, 73); g.tube(np.stack([np.cos(th) * (Rw - .01), np.sin(th) * (Rw - .01), np.full(73, z)], 1), .026, 10, 'paint', PALE_, caps=False, gloss=.4, snow=.5)
    g.sheet(lambda u, v: (np.cos(u * P2) * Rw * 1.02, np.sin(u * P2) * Rw * 1.02, -2.05 + v * 3.02), 48, 2, 'paint', (.05, .05, .055), gloss=.2)
    with g.at((0, 0, -2.05), ax=math.pi / 2): g.lathe([(Rw * 1.02, 0), (.44, 0), (.44, -.05), (.001, -.05)], 48, 'paint', PALE_, gloss=.4, snow=.4)
    # Rails to hold on to: blue, as on board
    for s in (-1, 1):
        for y, z0, z1 in ((.50, -.55, .62),): x = s * math.sqrt(1 - y * y) * 1.0; P_ = [(x * 1.06, y * 1.06, z0), (x * .97, y * .97, z0 + .05), (x * .97, y * .97, z1 - .05), (x * 1.06, y * 1.06, z1)]; g_.tube(P_, .0135, 10, 'paint', BLUE, gloss=.5, snow=.45)
        lamp(g_, (s * .60, .80, .30), .62, (-s * .60, -.80, 0), e=.62)
        # A board with switches on each side, tilted toward her
        with g.at((s * .80, -.42, .70), ay=-s * .92, ax=-.46):
            g.box((0, 0, 0), (.42, .30, .05), 'paint', (.105, .115, .12), b=.012, gloss=.35, snow=.35)
            for r_ in range(3):
                for c in range(6): x, y = (c - 2.5) * .058, .085 - r_ * .062; on_ = q.random() < .3; g_.box((x, y, -.028), (.030, .030, .012), 'plast', (.78, .52, .20) if on_ else (.55, .55, .52), b=.004, gloss=.35, emit=.25 if on_ else 0); card(ink, 'signs', 'blank', (x, y - .026, -.0255), .030, h=.008, tint=(.8, .8, .76))
            for c in range(3): x = (c - 1) * .11; g_.tube([(x, -.105, -.025), (x, -.105, -.045)], [.020, .017], 18, 'plast', (.05, .05, .055), gloss=.5); g_.box((x, -.093, -.0465), (.004, .018, .003), 'plast', (.85, .85, .8), b=.0005)
            card(ink, 'signs', 'n2' if s > 0 else 'o2', (.14, .125, -.0255), .07, tint=(1, 1, 1))
        with g_.at((s * .985, .06, .50), ay=-s * math.pi / 2): card(g_, 'signs', f'list{(1 + s)}', (0, 0, -.012), .17, tint=(.88, .87, .82), gloss=.12, lift=.003)
        with g_.at((s * 1.0, -.10, -.42), ay=-s * math.pi / 2): card(g_, 'signs', 'fire' if s < 0 else 'keep', (0, 0, -.02), .14)
    # Under the window: a low board that ends below her view, two pads for two paws, a small screen
    with g.at((0, -.87, 1.02), ax=-.62):
        g.box((0, 0, 0), (1.22, .06, .36), 'paint', (.115, .125, .13), b=.014, gloss=.35, snow=.4)
        for s in (-1, 1): g_.box((s * .26, .036, -.02), (.19, .022, .19), 'leather', (.33, .13, .055), b=.010, gloss=.35); g_.tube([(s * .26, .032, .13), (s * .26, .10, .15)], [.012, .012], 12, 'metal', STEEL, gloss=.6); g_.ball((s * .26, .115, .154), .026, 'plast', (.55, .10, .04), 18, 12, gloss=.5)
        g_.box((0, .034, 0), (.22, .012, .20), 'plast', (.03, .035, .04), b=.006, gloss=.7)
        for c in range(7): g_.box((-.55 + c * .035, .034, .11), (.016, .012, .016), 'plast', [(.2, .6, .25), (.8, .5, .1), (.5, .5, .48)][c % 3], b=.003, emit=.3 if c % 3 < 2 else 0)
    # Her seat: a post, a round plate, a cushion somebody has sewn
    with g.at((0, -.20, 1.12)):
        g.lathe([(.16, -1.05), (.16, -1.02), (.045, -1.0), (.045, -.80), (.24, -.785), (.26, -.77), (.255, -.755)], 36, 'metal', (.42, .42, .41), gloss=.5)
        g_.lathe([(.05, -.76), (.25, -.755), (.285, -.725), (.292, -.69), (.275, -.655), (.22, -.636), (.08, -.628), (.001, -.632)], 48, 'knit', (.60, .24, .07), gloss=.05); th = np.linspace(0, P2, 61); g_.tube(np.stack([np.cos(th) * .291, np.full(61, -.692), np.sin(th) * .291], 1), .008, 8, 'web', (.72, .60, .36), caps=False)
    # What people leave lying about: a net with two bags, a cable, a photo
    with A.at((-.62, -.72, -.30), ay=.5): bag(A, (0, 0, 0), (.46, .30, .30), seed=3)
    with A.at((.66, -.70, -.42), ay=-.4): bag(A, (0, 0, 0), (.40, .34, .30), seed=8, tint=(.10, .20, .42))
    t = np.linspace(0, 1, 30); g_.tube(np.stack([-1.0 + .05 * np.sin(t * 6), .30 - .9 * t + .05 * np.sin(t * 13), .80 - .15 * np.sin(t * math.pi)], 1), .011, 8, 'rubber', (.10, .10, .11), gloss=.3)
    card(g_, 'art', 'acat', (.60, .845, .02), .16, n=(-.58, -.81, 0), right=(0, 0, 1), tint=(.9, .9, .88))
    return A
def outside():
    """The hull from outside, her engines, her lamps, the places where the arms are fixed, and a net on her back for whatever is brought home"""
    A = Area('boat'); g, g_ = A.room, A.goods; nose(g, True); q = np.random.default_rng(9); W, H, ZT, ZN = 1.17, 1.12, -2.42, 1.02
    X = np.r_[-2.42, -2.30, -2.10, -1.9, .8, ZN]; K = np.r_[.74, .87, .96, 1., 1., .955]
    def hull(z, th, out=0.): k_ = np.interp(z, X, K); c, s = np.cos(th), np.sin(th); m = 2.7; k = (np.abs(c) ** m + np.abs(s) ** m) ** (-1 / m) * k_; return np.stack([(W + out) * k * c, (H + out) * k * s, z + 0 * th], -1)
    g.sheet(lambda u, v: tuple(np.moveaxis(hull(ZT + v * (ZN - ZT), u * P2, -.022), -1, 0)), 48, 20, 'paint', (.05, .052, .055), gloss=.2)
    zs = [-2.42, -1.72, -.95, -.15, .48, ZN]; ts = np.radians([-62, -24, 24, 62, 118, 156, 204, 242, 298])
    for i, (z0, z1) in enumerate(zip(zs, zs[1:])):
        for j, (t0, t1) in enumerate(zip(ts, ts[1:])):
            low = j == 7; quilt = (i, j) in ((1, 0), (3, 4), (0, 3), (2, 6), (4, 7)); t = shade((.17, .175, .18) if low else (.66, .60, .44) if quilt else WHITE if q.random() < .8 else OLD, .03); e = .006
            g.sheet(lambda u, v, z0=z0, z1=z1, t0=t0, t1=t1: tuple(np.moveaxis(hull(z0 + e + v * (z1 - z0 - 2 * e), t0 + .006 + u * (t1 - t0 - .012)), -1, 0)), max(4, round(abs(t1 - t0) / .07)), max(4, round((z1 - z0) / .08)), 'quilt' if quilt else 'paint', t, gloss=.46 if not low else .3, snow=0 if quilt else .32 if not low else .5)
            if not quilt and not low: bolts(g_, [hull(np.array(z), np.array(t_), .001) for z in (z0 + .035, z1 - .035) for t_ in np.linspace(t0 + .04, t1 - .04, 6)], n=(math.cos((t0 + t1) / 2), math.sin((t0 + t1) / 2), 0), r=.008, h=.0025)
    # The tail: the ring she docks with, two engines
    with g.at((0, 0, ZT), ax=math.pi / 2): g.lathe([(.001, .06), (.86, .06), (.88, .03), (.88, -.02), (.80, -.05), (.46, -.05), (.46, -.12), (.40, -.14), (.36, -.12), (.36, -.03), (.001, -.03)][::-1], 56, 'paint', GRAY, gloss=.4, snow=.4)
    for s in (-1, 1):
        with g_.at((s * .60, -.42, ZT - .02), ax=-math.pi / 2): g_.lathe([(.05, -.02), (.09, .02), (.10, .10), (.16, .24), (.20, .40), (.215, .52), (.205, .52), (.19, .40), (.15, .24), (.09, .12), (.001, .10)], 36, 'metal', (.20, .19, .19), gloss=.55)
        # Where an arm is fixed: a foot of cast metal, a ring, two hoses
        with g.at((s * .98, -.52, 1.0)): g.box((0, 0, -.22), (.26, .30, .56), 'paint', PALE_, b=.03, gloss=.4, snow=.5); g.tube([(0, 0, .05), (0, 0, .30)], .115, 28, 'metal', (.40, .40, .39), gloss=.5); g.tube([(0, 0, .30), (0, 0, .86)], [.085, .075], 24, 'paint', shade(WHITE), gloss=.4, snow=.4); g.tube([(0, 0, .82), (0, 0, .95)], .12, 28, 'metal', (.34, .34, .33), gloss=.55); [g_.tube([(s * .10, e, -.40), (s * .15, e, -.10), (s * .12, e * .5, .45), (s * .06, 0, .84)], .013, 8, 'rubber', DARK, gloss=.3) for e in (-.06, .02, .09)]
        for z in (-1.95, .62):
            for up in (-1, 1): c = hull(np.array(z), np.array(math.atan2(up * .72, s)), .0); g.box(tuple(c), (.17, .17, .24), 'paint', GRAY, b=.03, gloss=.4); [g_.tube([c + np.array(d) * .08, c + np.array(d) * .15], [.028, .046], 16, 'metal', (.14, .13, .13), gloss=.5) for d in ((0, 0, 1), (0, 0, -1), (0, up, 0), (s, 0, 0))]
        r_ = [hull(np.array(z), np.array(math.pi / 2 - s * .62), .07) for z in np.linspace(-1.7, .7, 9)]; g_.tube(r_, .014, 10, 'paint', BLUE, gloss=.5, snow=.4); [g_.tube([hull(np.array(z), np.array(math.pi / 2 - s * .62), 0), hull(np.array(z), np.array(math.pi / 2 - s * .62), .07)], .010, 8, 'metal', STEEL, gloss=.5) for z in (-1.7, -.9, -.1, .7)]
        # Her lamps
        with g.at((s * .56, -.98, 1.05)): g.tube([(0, 0, -.14), (0, 0, .06), (0, 0, .09)], [.07, .10, .105], 28, 'metal', (.38, .38, .37), gloss=.5); g_.tube([(0, 0, .075), (0, 0, .092)], .088, 28, 'plast', (1., .93, .82), gloss=.9, emit=1.)
    # Under the nose: where the beam comes out
    with g.at((0, -.78, 1.10), ax=math.pi / 2): g.lathe([(.06, -.22), (.10, -.18), (.12, 0), (.24, .20), (.33, .34), (.345, .345), (.335, .32), (.25, .17), (.09, .02), (.001, .02)], 48, 'metal', (.44, .43, .41), gloss=.6); g_.lathe([(.05, .02), (.05, .15), (.03, .18), (.001, .19)], 24, 'plast', (.55, .80, 1.), gloss=.5, emit=.8)
    for a in (.6, 2.2, 3.8, 5.4): g_.tube([(math.cos(a) * .30, -.78 + math.sin(a) * .30, 1.41), (0, -.78, 1.32)], .008, 8, 'metal', STEEL, gloss=.5)
    # The hatch on her side, her name, a net on her back
    for s in (-1, 1):
        with A.at((s * (W + .012), .02, -.55), ay=-s * math.pi / 2):
            if s < 0: plate(g, (0, 0, 0), .84, 1.18, t=.03, r=.22, b=.012, tint=GRAY, gloss=.4, seg=6, snow=.4); plate(g, (0, 0, -.03), .72, 1.04, t=.03, r=.18, b=.014, tint=shade(WHITE), gloss=.45, seg=6, snow=.35); g_.tube([(0, .25, -.055), (0, .25, -.078)], .135, 28, 'metal', STEEL, gloss=.55); g_.tube([(0, .25, -.07), (0, .25, -.082)], .105, 26, 'plast', (.9, .62, .34), gloss=.97, emit=.35); g_.beam((-.17, -.10, -.09), (.17, -.10, -.09), .035, .02, 'paint', (.50, .32, .04), gloss=.5)
            else: card(A.ink, 'ink', 'TERN', (.10, .10, -.002), 1.0, tint=(.055, .13, .27), gloss=.3, lift=.012)
            card(A.ink, 'dirt', 'd2', (.7, -.35, 0), .8, tint=(.045, .042, .04), lift=.014)
    g.box((0, H + .03, -.75), (.95, .05, 1.5), 'coat', (.125, .137, .14), b=.01, gloss=.4, snow=.5)
    for x in (-.5, .5): g_.tube([(x, H, -1.5), (x, H + .30, -1.5), (x, H + .30, 0), (x, H, 0)], .016, 10, 'paint', YELLOW, gloss=.5, snow=.5)
    for z in np.linspace(-1.5, 0, 4): g_.tube([(-.5, H + .30, z), (.5, H + .30, z)], .012, 8, 'paint', YELLOW, gloss=.5)
    return A
def bar(l, r, name, n):
    """One half of an arm, along +y: a joint, a sleeve of white cloth with straps round it, a striped collar"""
    A = Area(name); g, g_ = A.room, A.goods; q = np.random.default_rng(n)
    with g.at(az=math.pi / 2): g.tube([(0, -r * 1.75, 0), (0, -r * 1.6, 0), (0, r * 1.6, 0), (0, r * 1.75, 0)], [r * 1.25, r * 1.5, r * 1.5, r * 1.25], 36, 'metal', (.40, .40, .39), gloss=.52); bolts(g_, [(math.cos(a) * r * .95, e * r * 1.75, math.sin(a) * r * .95) for a in np.arange(8) / 8 * P2 for e in (1,)], n=(0, 1, 0), r=.008, h=.004); bolts(g_, [(math.cos(a) * r * .95, -r * 1.75, math.sin(a) * r * .95) for a in np.arange(8) / 8 * P2], n=(0, -1, 0), r=.008, h=.004)
    g.tube([(0, r * 1.2, 0), (0, r * 1.9, 0)], r * 1.12, 28, 'paint', PALE_, gloss=.4, snow=.5); y0, y1 = r * 1.9, l - r * 1.7; ph = q.random(6) * 6
    g.sheet(lambda u, v: (lambda R_, y: (np.cos(-u * P2) * R_, y, np.sin(-u * P2) * R_))(r * (.96 + .05 * np.sin(v * 38 + 2 * np.sin(u * P2 + ph[0])) * np.sin(v * math.pi) ** .3 + .03 * np.sin(u * P2 * 3 + v * 17 + ph[1])), y0 + (y1 - y0) * v), 40, 90, 'quilt', shade((.72, .71, .67), .02), gloss=.18)
    for y in np.linspace(y0 + .06, y1 - .06, 4): g.tube([(0, y - .014, 0), (0, y + .014, 0)], r * 1.05, 28, 'web', (.30, .33, .36), gloss=.1)
    for k in range(4): y = y1 - .02 + k * .024; g.tube([(0, y, 0), (0, y + .024, 0)], r * 1.07, 28, 'paint', YELLOW if k % 2 else (.05, .05, .055), gloss=.45, snow=.35)
    a = .8; g_.tube([(math.cos(a) * r * 1.3, r * .6, math.sin(a) * r * 1.3), (math.cos(a) * r * 1.22, y0 + .1, math.sin(a) * r * 1.22), (math.cos(a + .2) * r * 1.2, (y0 + y1) / 2, math.sin(a + .2) * r * 1.2), (math.cos(a) * r * 1.22, y1 - .1, math.sin(a) * r * 1.22), (math.cos(a) * r * 1.35, l - r * .6, math.sin(a) * r * 1.35)], .011, 8, 'rubber', (.08, .08, .09), gloss=.3); card(g_, 'signs', 'caution', (0, y0 + .22, r * 1.02), .10, n=(0, 0, 1), right=(1, 0, 0)); return A
def hand():
    A = Area('hand'); g, g_ = A.room, A.goods
    with g.at(az=math.pi / 2): g.tube([(0, -.10, 0), (0, .10, 0)], .078, 32, 'metal', (.36, .36, .35), gloss=.52)
    g.lathe([(.055, .03), (.070, .05), (.092, .10), (.098, .15), (.090, .175), (.050, .185), (.001, .185)], 36, 'paint', shade(WHITE), gloss=.42, snow=.45); g.tube([(0, .09, 0), (0, .105, 0)], .097, 32, 'paint', YELLOW, gloss=.4, snow=.4); g_.tube([(0, .183, 0), (0, .194, 0)], .034, 24, 'plast', (1., .92, .80), gloss=.8, emit=.5); bolts(g_, [(math.cos(a) * .075, .1755, math.sin(a) * .075) for a in np.arange(9) / 9 * P2], n=(0, 1, 0), r=.006, h=.003)
    return A
def finger(tip):
    """The lower half of a finger, or its tip with a rubber pad. It bends toward -z, along +y"""
    A = Area('tip' if tip else 'finger'); g, g_ = A.room, A.goods; l = .13 if tip else .17
    with g.at(az=math.pi / 2): g.tube([(0, -.028, 0), (0, .028, 0)], .024, 20, 'metal', (.38, .38, .37), gloss=.5)
    g.beam((0, .01, 0), (0, l, 0), .040, .030, 'paint' if not tip else 'metal', PALE_ if not tip else (.30, .30, .30), b=.006, gloss=.45, snow=.5)
    if tip:
        g_.box((0, l * .60, -.020), (.046, l * .80, .020), 'rubber', (.045, .045, .048), b=.007, gloss=.25)
        for k in range(5): g_.box((0, l * .28 + k * .019, -.031), (.044, .006, .005), 'rubber', (.03, .03, .032), b=.002, gloss=.2)
    return A
