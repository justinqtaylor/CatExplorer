# What holds things while the engines rest and nothing has any weight: straps with buckles, nets, elastic bands, clips and bars.
# It comes after everything else (build.py), and nothing that was made before changes: `add` puts new corners at the end of goods_hold, goods_commons and goods_bridge.
# Whatever is neither here nor behind a rod, on a hook or screwed down has to float: loose.py, and rooms.json under "loose".
import math, json, numpy as np
from kit import *
import kit, geo, hold as h, commons as cm, bridge as br
PI = math.pi; NAVY, SAND, RUSTY, RED_, OLIVE = (.10, .22, .45), (.74, .71, .62), (.62, .30, .03), (.36, .045, .03), (.17, .20, .10); BRASS = cm.BRASS

class Held:
    """The frame of one piece of furniture, as `things` and `furniture` place it, and straps that lie on what is there"""
    def __init__(s, area, Y, parts): s.a, s.Y = kit.Area(area), Y; s.P = [(d['p'], d['tri']) for d in parts]; s.area = area
    def on(s, id_, room=None, dx=0, dz=0):
        o = next(q for q in h.ROOMS[room or s.area] if q['id'] == id_); i, d, x = o['on']; b = i * T30; s.size = o['size']; return s.a.at((math.sin(b) * (d + dz) + math.cos(b) * (x + dx), s.Y + o.get('y', 0), math.cos(b) * (d + dz) - math.sin(b) * (x + dx)), ay=b + math.radians(o.get('turn', 0)))
    def cut(s, p0, p1, top, w):
        """What is in the way of a strap from p0 to p1: how far along and how high, for all that lies under it"""
        M = s.a.M[-1]; W = lambda p: M[:3, :3] @ np.asarray(p, float) + M[:3, 3]; A, B = W(p0), W(p1); d = (B - A) * (1, 0, 1); L = np.linalg.norm(d); d /= L; e = np.array([d[2], 0, -d[0]]); y1 = W((0, top, 0))[1]; out = [np.array([[0, A[1]], [L, B[1]]])]; lo, hi = np.minimum(A, B) - w, np.maximum(A, B) + w; hi[1] = y1 + .001; lo[1] = min(A[1], B[1])
        for P, T in s.P:
            q = P[T]; T_ = q[((q.max(1) > lo) & (q.min(1) < hi)).all(1) & (q[..., 1].max(1) < y1)]
            for o in (-.45 * w, 0, .45 * w):
                k = (T_ - A) @ e - o; x = np.stack([(T_ - A) @ d, T_[..., 1]], -1)
                for i, j in ((0, 1), (1, 2), (2, 0)):
                    m = k[:, i] * k[:, j] < 0
                    if m.any(): t = (k[m, i] / (k[m, i] - k[m, j]))[:, None]; out.append(x[m, i] * (1 - t) + x[m, j] * t)
        q = np.concatenate(out); q = q[(q[:, 0] >= 0) & (q[:, 0] <= L)]; q = q[np.lexsort((q[:, 1], q[:, 0]))]; H = []
        for p in q:  # only what a tight strap touches
            while len(H) > 1 and (H[-1][0] - H[-2][0]) * (p[1] - H[-2][1]) - (H[-1][1] - H[-2][1]) * (p[0] - H[-2][0]) >= 0: H.pop()
            if H and p[0] - H[-1][0] < 1e-6: H[-1] = p if p[1] > H[-1][1] else H[-1]; continue
            H.append(p)
        R_ = M[:3, :3].T; loc = lambda p: R_ @ (p - M[:3, 3]); return [loc(A * (1, 0, 1) + d * x + (0, y, 0)) for x, y in H], R_ @ d
    def taut(s, p0, p1, w=.045, tint=NAVY, top=9., lift=.003, cord=0, layer='web', gloss=.1, ends=(None, None), buckle=None):
        """A strap (or a cord as thick as `cord`) from p0 to p1, tight over all that lies between them, up to the height `top`"""
        P, d = s.cut(p0, p1, top, max(w, cord * 2)); g = s.a.goods; seg = [unit(b - a) for a, b in zip(P, P[1:])]; nn = [unit(np.array([0, 1., 0]) * (q @ d) - d * q[1]) for q in seg]; X, N = [], []
        for a_, b_, n in zip(P, P[1:], nn): X += [a_ + n * (lift + cord), b_ + n * (lift + cord)]; N += [n, n]
        if cord: g.tube(np.array(X), cord, 7, layer, tint, gloss=gloss)
        else: strip(g, X, N, w, layer=layer, tint=tint, gloss=gloss)
        for e, p in zip(ends, (p0, p1)): e and e(p, d)
        if buckle is not None: s.ratchet(X[0] + (X[1] - X[0]) * buckle, X[1] - X[0], N[0], w)
        return X, N
    def ratchet(s, c, along, n, w=.045):
        """The buckle with which one pulls it tight"""
        z, y = unit(np.asarray(along, float)), unit(np.asarray(n, float)); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = np.cross(y, z), y, z, c; k = w / .045
        with geo._In(s.a.goods, m): g = s.a.goods; g.box((0, .008 * k, 0), (.060 * k, .013 * k, .105 * k), 'metal', STEEL, b=.003, gloss=.55); g.box((0, .018 * k, .010 * k), (.044 * k, .010 * k, .085 * k), 'metal', (.38, .38, .38), b=.003, gloss=.55); g.tube([(-.032 * k, .012 * k, -.036 * k), (.032 * k, .012 * k, -.036 * k)], .008 * k, 10, 'metal', (.56, .56, .55), gloss=.65)
    def eye(s, p, d=(0, 0, 1)):
        """A ring on a small plate in the deck. The strap goes through it"""
        g = s.a.goods; x = np.array([d[2], 0, -d[0]]); c = np.array([p[0], 0, p[2]], float); g.beam(c - x * .038 + (0, .004, 0), c + x * .038 + (0, .004, 0), .052, .008, 'metal', STEEL, b=.002, gloss=.5); bolts(g, [c + x * k * .030 + (0, .008, 0) for k in (-1, 1)], n=(0, 1, 0), r=.006); t = np.linspace(0, PI, 11); g.tube(c + np.cos(t)[:, None] * x * .023 + np.stack([0 * t, .006 + .026 * np.sin(t), 0 * t], 1), .0035, 7, 'metal', (.56, .56, .55), gloss=.65)
    def stud(s, r=.007, tint=None, layer='metal'):
        """A screw with a broad head at the end of a band"""
        def f(p, d): g = s.a.goods; p = np.array(p, float); g.tube([p + (0, .000, 0), p + (0, .0065, 0)], r, 12, layer, tint or (.55, .55, .54), gloss=.6)
        return f
    def round_(s, w, d, y, off=.004, wide=.036, tint=SAND):
        """A belt round a box that is w wide and d deep"""
        x, z, r = w / 2 + off, d / 2 + off, .008; P, N = [], []
        for cx, cz, t0 in ((x - r, -z + r, -90), (x - r, z - r, 0), (-x + r, z - r, 90), (-x + r, -z + r, 180)):
            for t in np.radians([t0, t0 + 45, t0 + 90]): n = np.array([math.cos(t), 0, math.sin(t)]); P.append((cx + n[0] * r, y, cz + n[2] * r)); N.append(n)
        P = [(0, y, -z)] + P + [(0, y, -z)]; N = [(0, 0, -1)] + N + [(0, 0, -1)]; strip(s.a.goods, P, N, wide, tint=tint, both=True); s.ratchet((-w * .27, y, -z - .002), (1, 0, 0), (0, 0, -1), wide)
    def tie(s, p, q, n, w=.028, tint=SAND):
        """A short strap from the belt round a box down to something that is held"""
        p, q, n = (np.asarray(v, float) for v in (p, q, n)); g = s.a.goods; d = unit(q - p); x = unit(np.cross(d, n)); n = np.cross(x, d); strip(g, [p + n * .003, p + (q - p) * .5 + n * .002, q], n, w, tint=tint); g.beam(p - d * .016 + n * .005, p + d * .016 + n * .005, w + .010, .007, 'metal', (.45, .45, .44), b=.002, gloss=.55); g.beam(q - d * .022 + n * .003, q + d * .008 + n * .003, w * .8, .007, 'metal', (.45, .45, .44), b=.002, gloss=.55)
    def wire(s, foot, rim, over=.012, r=.0022):
        """A springy wire from a screw up over the rim of a pot. rim: its outer edge"""
        f, e = np.array(foot, float), np.array(rim, float); d = (e - f) * (1, 0, 1); d = unit(d) if np.linalg.norm(d) > 1e-6 else np.array([0, 0, 1.]); g = s.a.goods; g.tube(curve([f, f + (0, .012, 0) - d * .003, e - d * .006 - (0, .014, 0), e - d * .003 + (0, .004, 0), e + d * over + (0, .004, 0), e + d * (over + .003) - (0, .010, 0)], .008), r, 7, 'metal', (.55, .55, .54), gloss=.7); g.tube([f - (0, .001, 0), f + (0, .003, 0)], .006, 10, 'metal', (.45, .45, .44), gloss=.6)

def hold(H):
    a = H.a; g = a.goods; e = (H.eye, H.eye)
    # the crates: two straps over each of them, one over the small one, from ring to ring
    for id_, xs, t in (('s1', (-.42, .42), NAVY), ('s2', (0,), NAVY), ('s3', (-.36, .36), RUSTY), ('s5', (-.42, .42), NAVY), ('s6', (-.30, .30), RUSTY)):
        with H.on(id_): w, hh, d = H.size; [H.taut((x, .026, -d / 2 - .045), (x, .026, d / 2 + .045), tint=t, top=hh + .03, ends=e, buckle=.52) for x in xs]
    with H.on('s4'): w, hh, d = H.size; [H.taut((-w / 2 - .045, .026, z), (w / 2 + .045, .026, z), tint=RUSTY, top=hh + .03, ends=e, buckle=.52) for z in (-.385, .385)]
    with H.on('t1'): w, hh, d = H.size; H.taut((-w / 2 - .06, .026, .02), (w / 2 + .06, .026, .02), tint=NAVY, top=hh + .03, ends=e, buckle=.60)
    # the open boxes: a belt round their sides, so that nothing is in the way of whoever wants to get in, and from there down to the deck or to the straps of what they stand on
    B = {o['id']: o for o in h.ROOMS['boxes']}
    for id_ in ('x1', 'x2', 'x3', 'x4'):
        with H.on(id_, 'boxes'):
            w, hh, d = H.size; y = hh * .52; H.round_(w, d, y)
            for s in (-1, 1): H.eye((s * (w / 2 + .055), 0, 0), (1, 0, 0)); H.tie((s * (w / 2 + .006), y, 0), (s * (w / 2 + .055), .030, 0), (s, .25, 0))
    def upon(id_, under, side, at, y1):
        o, u = B[id_], next(q for q in h.ROOMS['hold'] if q['id'] == under); w, hh, d = o['size']; flat_ = o.get('flat'); off = .030 if flat_ else .004; y = hh * (.46 if flat_ else .30)
        with H.on(id_, 'boxes'): H.round_(w, d, y, off)
        f = math.radians(o.get('turn', 0) - u.get('turn', 0)); dx, dz = o['on'][2] - u['on'][2], o['on'][1] - u['on'][1]; c, s_ = math.cos(f), math.sin(f); y0 = o['y'] + y
        with H.on(under):
            for s in (-1, 1): px, pz = (s * (w / 2 + off + .002), 0) if side == 'x' else (0, s * (d / 2 + off + .002)); p = np.array([dx + px * c + pz * s_, y0, dz - px * s_ + pz * c]); q = np.array([s * at, y1, p[2]] if side == 'x' else [p[0], y1, s * at]); H.tie(p, q, (s * .3, 1, 0) if side == 'x' else (0, 1, s * .3))
    upon('x5', 's4', 'z', .385, .612); upon('x6', 's1', 'x', .42, .862); upon('x7', 'b1', 'x', .72, 2.318)
    with H.on('w1'):
        w, hh, d = H.size
        # a net over the gray boxes and the bag under the bench, hooked onto the shelf in front and behind
        x0, x1 = -1.28, .52; L = curve([(0, .262, -.338), (0, .46, -.340), (0, .600, -.325), (0, .648, -.265), (0, .652, -.05), (0, .650, .28)], .03); c = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; c /= c[-1]
        def f(u, v): y, z = np.interp(v, c, L[:, 1]), np.interp(v, c, L[:, 2]); e_ = 1e-3; dy, dz = np.interp(v + e_, c, L[:, 1]) - np.interp(v - e_, c, L[:, 1]), np.interp(v + e_, c, L[:, 2]) - np.interp(v - e_, c, L[:, 2]); n = unit(np.stack([0 * y, dz, -dy], -1)); return np.stack([x0 + u * (x1 - x0), y - .010 * np.sin(u * 23) * np.sin(PI * v), z - .008 * np.sin(u * 17 + 1) * np.sin(PI * v)], -1), n
        net(a, f, 10, 6, w=.017, tint=(.04, .075, .17)); [g.tube([(x, .262, -.318), (x, .262, -.352)], .008, 8, 'metal', STEEL, gloss=.6) for x in np.linspace(x0, x1, 6)]
        # the list lies under a clip that is screwed to the bench
        with a.at((-.504 + .047, hh, -.10 + .137), ay=math.atan2(.3, .95)): g.box((0, .003, .012), (.120, .006, .046), 'metal', (.40, .40, .39), b=.0015, gloss=.55); g.box((0, .0085, -.004), (.108, .004, .030), 'metal', (.56, .56, .55), b=.0015, gloss=.65); g.tube([(-.050, .010, .012), (.050, .010, .012)], .0062, 10, 'metal', (.56, .56, .55), gloss=.65); g.beam((0, .013, .016), (0, .026, .040), .060, .003, 'metal', (.56, .56, .55), b=.001, gloss=.65); bolts(g, [(s * .050, .006, .027) for s in (-1, 1)], n=(0, 1, 0), r=.005)
        # two clamps for whatever is being worked on. Now they hold the fan by two of its feet (crew.js, `bench`)
        with a.at((.4722, hh, -.2252), ay=.3):
            for s in (-1, 1):
                z = -s * .0863; x = s * .135; top = .0187; g.beam((s * .099, top + .0045, z), (s * .166, top + .0045, z), .024, .009, 'metal', (.46, .46, .45), b=.002, gloss=.6); g.box((s * .159, top / 2, z), (.013, top, .024), 'metal', (.30, .30, .30), b=.001, gloss=.5); g.tube([(x, 0, z), (x, .046, z)], .0042, 9, 'metal', (.55, .55, .54), gloss=.7); g.tube([(x, top + .009, z), (x, top + .017, z)], .0085, 6, 'metal', (.55, .55, .54), gloss=.6); g.beam((x - .020, top + .019, z - .004), (x + .020, top + .019, z + .004), .005, .011, 'metal', (.55, .55, .54), b=.002, gloss=.6)
        # a cord across the tools on the board, and caps on the pegs of the rolls
        zb = d / 2 - .045; y = hh + .50; P = [(-w / 2 + .10, -.005), (-w / 2 + .19, .0185), (.05 - .012, .0355), (.22 + .012, .0355), (.36, -.005)]; g.tube([(x, y, zb - o) for x, o in P], .0026, 7, 'rubber', RUSTY, gloss=.3); [g.tube([(x, y, zb + .006), (x, y, zb - .006)], .009, 12, 'metal', STEEL, gloss=.6) for x in (P[0][0], P[-1][0])]; [g.tube([(x, hh + .70, zb - .049), (x, hh + .70, zb - .056)], .024, 16, 'rubber', (.05, .05, .055), gloss=.2) for x in (.52, .86)]
    with H.on('r1'):  # the one bay of the rack that had no straps
        w, hh, d = H.size; ys = (.12, 1.25, 2.4, hh - .02); x0, x1 = -w / 2 + .09, -.045; y = ys[2]; Hh = ys[3] - y
        for k, X_ in enumerate((x0 + (x1 - x0) * .27, x0 + (x1 - x0) * .74)): v = np.linspace(0, 1, 9); t = NAVY if k else SAND; strip(g, np.stack([X_ + .02 * np.sin(v * 3 + k), y - .05 + v * Hh, -d / 2 - .012 - .038 * np.sin(PI * v) ** .5], 1), (0, 0, -1), .044, tint=t); g.box((X_ + .02, y + Hh * (.42 + .1 * k), -d / 2 - .055), (.062, .075, .016), 'metal', STEEL, b=.005, gloss=.55); strip(g, [(X_ + .02, y + Hh * .40, -d / 2 - .062), (X_ + .035, y + Hh * .30, -d / 2 - .072), (X_ + .03, y + Hh * .14, -d / 2 - .058)], (0, 0, -1), .042, tint=t)

def commons(H):
    a = H.a; g = a.goods; s0 = H.stud(); band = dict(w=.018, tint=RED_, layer='rubber', gloss=.3, ends=(s0, s0), lift=.0015); steel = dict(cord=.0030, tint=(.50, .50, .49), layer='metal', gloss=.7, lift=0.)
    with H.on('c1'):  # the counter
        w, hh, d = H.size; x = -w / 2 + .46; H.taut((x, hh + .033, -.150), (x, hh + .033, .105), top=hh + .2, **{**band, 'w': .026})  # over the loaf
        x = w / 2 - .62; H.taut((x - .188, hh + .012, .03), (x + .188, hh + .012, .03), top=hh + .3, **{**band, 'w': .022, 'ends': (None, None)})  # over the plates in their rack
        # on the stove: springs of steel from rail to rail, over the lids, and two loops through the handles of the big pot. Its own lid is held by the cook
        XS = .425; y = hh + .075; L, M_, R = XS - .440, XS, XS + .440; H.taut((M_, y + .006, -.16), (R, y + .010, -.16), top=hh + .1925, **steel); H.taut((L, y + .010, .16), (M_, y + .006, .16), top=hh + .24, **steel); H.taut((M_, y + .006, .16), (R, y + .010, .16), top=hh + .12, **steel)
        x0, x1, yl, z = XS + .62, w / 2 - .20, hh + .315, d / 2 - .0835; g.tube([(x0 - .09, yl, d / 2 - .016), (x0 - .004, yl, z), (x1 + .004, yl, z), (x1 + .09, yl, d / 2 - .016)], .0024, 7, 'rubber', RED_, gloss=.3); [g.tube([(x, yl, d / 2 - .014), (x, yl, d / 2 - .024)], .008, 12, 'metal', (.55, .55, .54), gloss=.6) for x in (x0 - .09, x1 + .09)]  # a cord across the ladles
        for r, s in ((L, 1), (M_, -1)): q = XS - .22 - s * .150; z = -.14; yh = hh + .014 + .19 * .72; t = np.linspace(0, 2 * PI, 25); u = unit(np.array([q - r, yh - y, 0])); v = np.array([-u[1], u[0], 0]); m = np.array([(q + r) / 2, (yh + y) / 2, z]); l = np.linalg.norm([q - r, yh - y]) / 2; g.tube([m + u * (l * np.clip(1.5 * math.cos(k), -1, 1) + .0135 * math.cos(k)) + v * .0135 * math.copysign(abs(math.sin(k)) ** .6, math.sin(k)) for k in t], .0024, 6, 'metal', (.50, .50, .49), caps=False, gloss=.7)
    with H.on('c4'):  # the bar with the four stools
        w, hh, d = H.size; f = lambda u, v: (np.stack([.785 + .39 * u, hh + .0812 - .004 * np.sin(PI * u) * np.sin(PI * v), -.013 + .226 * v], -1), np.tile([0, 1., 0], (len(u), 1))); net(a, f, 6, 4, w=.0065, tint=RED_, seg=2, off=.0005); [s0((.785 + .39 * u, hh + .080, -.013 + .226 * v), None) for u in (0, 1) for v in (0, 1)]  # an elastic net over the spoons
        x = -1.25; H.taut((x + .005, hh + .036, .055), (x + .115, hh + .036, .055), top=hh + .1, **{**band, 'w': .016})  # over the knife
    with H.on('o3'):  # rods round the row of books under the low table
        w, hh, d = H.size; z0, z1 = -d / 2 + .080, -d / 2 + .290; y0, y = .132, .215; Q = [(-.200, z0), (.200, z0), (.200, z1), (-.200, z1)]; [g.tube([(x, y0 - .001, z), (x, y + .006, z)], .0055, 9, 'metal', BRASS, gloss=.6) for x, z in Q]; [g.tube([(*p[:1], y, p[1]), (q[0], y, q[1])], .0048, 9, 'metal', BRASS, gloss=.6) for p, q in zip(Q, Q[1:] + Q[:1])]
    # what lies on the seats: a band that is sewn to the seat in front of it and goes over it to the wall, or over the back
    def sewn(p, d): g.beam(np.array(p) - np.array(d) * .030 + (0, .001, 0), np.array(p) + np.array(d) * .012 + (0, .001, 0), .046, .003, 'leather', (.10, .055, .03), b=.0008, gloss=.3)
    with H.on('o4'): w, hh, d = H.size; [H.taut((x, hh + .006, -.14), (x, hh + .02, .235), w=.030, tint=SAND, top=.86, ends=(sewn, None)) for x in (-w / 2 + .24, -w / 2 + .56, w / 2 - .26)]; H.taut((.74, .10, -.330), (.74, hh + .006, .26), w=.030, tint=OLIVE, top=.6, ends=(None, sewn), buckle=.55)
    L = h.ROOMS['commons']
    for id_ in ('o1', 'o2'):
        n = next(i for i, o in enumerate(L) if o['id'] == id_)
        with H.on(id_): w, hh, d = H.size; sx = 1 if n % 2 else -1; H.taut((sx * (w / 2 - .40), .4335, -.21), (sx * (w / 2 - .40), .30, d / 2 + .004), w=.030, tint=SAND, top=1.1, ends=(sewn, None)); H.taut((-sx * w * .20, .4335, .02), (-sx * w * .20, .24, d / 2 + .024), w=.030, tint=OLIVE, top=1.1, ends=(sewn, None), buckle=.45)
    with H.on('l1'):  # the lockers with the open places: the tin beside the games, the balls of wool in their basket
        w, hh, d = H.size; pw = w / 5; y1 = .92; m = y1 + (hh - y1) * .52; zf = -d / 2; x = -w / 2 + 2 * pw - .13; H.taut((x, y1 + .007, zf + .05), (x, y1 + .007, zf + .36), top=y1 + .3, **{**band, 'w': .020}); x = -w / 2 + pw - .12
        for z in (-.055, .015): H.taut((x - .100, m + .092, z), (x + .100, m + .092, z), top=m + .17, cord=.0022, tint=RED_, layer='rubber', gloss=.3, lift=0.)
    with H.on('c2'):  # the bowl of onions
        w, hh, d = H.size; x1 = -w / 2 + 2.925 - .52; m = (-w / 2 + x1) / 2; x, y, z = m + .67, hh * .52 + .012, -.01; [H.taut((x - .117 * math.cos(t), y + .076, z - .117 * math.sin(t)), (x + .117 * math.cos(t), y + .076, z + .117 * math.sin(t)), top=y + .20, cord=.0022, tint=RED_, layer='rubber', gloss=.3, lift=0.) for t in (0, PI / 3, -PI / 3)]
        x0 = -w / 2; y -= .012; flat_ = {**band, 'ends': (None, None)}  # bands over the piles of plates and bowls, and a cord that closes all the hooks under them
        for x, r in ((m + .13, .122), (m + .39, .122), (x0 + .16, .108), (x0 + .43, .098), (x0 + .70, .108)): H.taut((x - r, y + .013, -.02), (x + r, y + .013, -.02), top=y + .22, **flat_)
        g.tube([(x0 + .06, -.034, .083), (x1 - .06, -.034, .083)], .0022, 7, 'rubber', RED_, gloss=.3); [g.tube([(x, .002, .083), (x, -.040, .083)], .0045, 9, 'metal', (.55, .55, .54), gloss=.6) for x in (x0 + .06, x1 - .06)]
    with H.on('f1'):  # the pots on the low shelf
        w, hh, d = H.size
        for x, r in ((-1.95, .11), (-1.55, .09), (-1.20, .08), (1.35, .10), (1.72, .085), (2.10, .12)): H.wire((x, hh + .036, -.100), (x, hh + r * 1.5, .04 - r * 1.05)); H.wire((x, hh + .036, .170), (x, hh + r * 1.5, .04 + r * 1.05))
    was = [r.bit_generator.state for r in (kit.q0, geo.R)]  # and the bridge comes out as before
    for id_ in ('e1', 'e4'):  # the two long tables: a flat bar of wood over each end of the cloth
        with H.on(id_):
            w, hh, d = H.size
            for sx in (-1, 1): x = sx * ((w - .5) / 2 - .018); cm.wood(g, (x, hh + .0085, 0), (.030, .006, .384), cm.OAK2, grain=2, b=.002, gloss=.5); [g.tube([(x, hh + .010, z), (x, hh + .0128, z)], .0058, 12, 'metal', BRASS, gloss=.6) for z in (-.177, .177)]
    for r, s in zip((kit.q0, geo.R), was): r.bit_generator.state = s

def bridge(H):
    a = H.a; g = a.goods; s0 = H.stud(.006, BRASS); band = dict(w=.013, tint=(.045, .05, .055), layer='rubber', gloss=.25, ends=(s0, s0), lift=.0015); wood = lambda c, s: cm.stick(g, c, s, 0, cm.OAK2, b=.004)
    def cap(x, y, z, r):
        with a.at((x, y, z)): g.lathe([(r, -.008), (r, 0), (.001, 0)], 20, 'rubber', (.05, .05, .055), gloss=.15)
    with H.on('t1'):  # the chart: elastic bands from rim to rim over all that lies on it, and a rubber lid with holes for the pencils
        w, hh, d = H.size; z = d / 2 - .012; y = hh + .0225; [H.taut((x, y, -z), (x, y, z), top=hh + .06, **band) for x in (.68, .10, -.41, -.70)]; cap(-.80, hh - .008 + .097, -.36, .0372)
    with H.on('d3'): w, hh, d = H.size; cap(-.2, 1.150 + .087, d / 2 - .20 + .085, .0392)
    with H.on('f1'):  # the cupboard: a rail along its edge, a bar over the mugs, a cord over the kettle, a band over the recorder, a wire over the pot
        w, hh, d = H.size
        with a.at((0, 0, d / 2 - .02)):
            y = .9125; z = -.448; X = np.linspace(-w / 2 + .02, w / 2 - .02, 5); g.tube([(-w / 2 + .004, y + .062, z), (w / 2 - .004, y + .062, z)], .0085, 10, 'metal', BRASS, gloss=.65); [g.tube([(x, y - .002, z), (x, y + .062, z)], .0062, 9, 'metal', BRASS, gloss=.65) for x in X]; [g.tube([(x, y - .001, z), (x, y + .003, z)], .013, 14, 'metal', BRASS, gloss=.6) for x in X]
            y1 = .921 + .0945; wood((.335, y1 + .006, -.205), (.290, .012, .032)); [g.tube([(x, .920, -.205), (x, y1 + .018, -.205)], .0050, 9, 'metal', BRASS, gloss=.65) for x in (.203, .467)]; [g.tube([(x, y1 + .012, -.205), (x, y1 + .020, -.205)], .010, 12, 'metal', BRASS, gloss=.6) for x in (.203, .467)]
            H.taut((.62, y + .070, z), (.62, y + .110, -.012), top=y + .180, cord=.0028, tint=(.045, .05, .055), layer='rubber', gloss=.25, lift=0., ends=(None, H.stud(.008, BRASS))); H.wire((-.70, y, -.300), (-.70, y + .10, -.22 - .062 * 1.05)); H.wire((-.70, y, -.140), (-.70, y + .10, -.22 + .062 * 1.05))
        with a.at((-.28, .9125, d / 2 - .02 - .21), ay=.25): H.taut((.030, .0015, -.118), (.030, .0015, .112), top=.12, **{**band, 'w': .020})
    with H.on('r1'): w, hh, d = H.size; [H.taut((x, hh - .06, -d / 2 - .012), (x, hh + .012, d / 2 - .02), w=.034, tint=SAND, top=hh + .2, ends=(None, H.stud(.009)), buckle=.3) for x in (.27, .77)]  # the blankets on the warm cabinet
    with H.on('l0'):  # the telescope: its feet in cups, and a cord from its head down to a ring. The cushion under a band
        w, hh, d = H.size; zf = -d / 2; c = np.array([2.35, hh, zf + .28]); [g.lathe(p, 16, 'metal', BRASS, gloss=.6) if 0 else g.tube([c + (.17 * math.cos(b), -.001, .17 * math.sin(b)), c + (.17 * math.cos(b), .016, .17 * math.sin(b))], .019, 14, 'metal', BRASS, gloss=.6) for b in (.4, 2.5, 4.6)]; g.tube([c + (0, .012, 0), c + (0, .50, 0)], .0026, 7, 'web', (.42, .33, .18), gloss=.1); g.tube([c, c + (0, .012, 0)], .012, 12, 'metal', BRASS, gloss=.6)
        H.taut((.80, hh + .078, zf + .04), (.80, hh + .078, zf + .515), w=.026, tint=SAND, top=hh + .35)
    with H.on('l1'): w, hh, d = H.size; zf = -d / 2; H.wire((-2.2, hh, zf + .28 - .105), (-2.2, hh + .13, zf + .28 - .084)); H.wire((-2.2, hh, zf + .28 + .105), (-2.2, hh + .13, zf + .28 + .084))
    with H.on('l2'):  # the leather case
        w, hh, d = H.size; zf = -d / 2
        with a.at((1.9, hh + .001, zf + .27), ay=-.2): [H.taut((x, .001, -.19), (x, .001, .19), w=.026, tint=SAND, top=.3, ends=(H.stud(.008, BRASS),) * 2) for x in (-.192, .192)]

def join(d, e):
    """Two parts as one: what is new comes last"""
    n, t = len(d['p']), len(d['tri']); o = {k: np.concatenate([d[k], e[k]]) for k in ('p', 'n', 'uv', 'layer', 'tint', 'gloss', 'snow', 'emit')}; return dict(o, tri=np.concatenate([d['tri'], e['tri'] + n]), cut=np.r_[d['cut'], e['cut'][1:] + n], tcut=np.r_[d['tcut'], e['tcut'][1:] + t])
def make(G):
    """The new corners for each deck"""
    was = [r.bit_generator.state for r in (kit.q0, geo.R)]; n = len(kit.LIGHTS); out = {}
    for k, Y, f in (('hold', h.Y, hold), ('commons', cm.Y, commons), ('bridge', br.Y, bridge)): H = Held(k, Y, [G[q] for q in (f'room_{k}', f'goods_{k}')]); f(H); assert not (H.a.room.parts or H.a.ink.parts or H.a.lens.parts); out[f'goods_{k}'] = H.a.goods.done()
    assert len(kit.LIGHTS) == n; [setattr(r.bit_generator, 'state', s) for r, s in zip((kit.q0, geo.R), was)]; return out
def add(G): return {**G, **{k: join(G[k], e) for k, e in make(G).items()}}
