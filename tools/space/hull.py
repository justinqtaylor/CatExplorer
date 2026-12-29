# The Kittiwake from outside. Her measures are in src/levels/space/plan.json, and the windows are where the rooms of src/levels/ship/plan.json have them. Used by build.py
import os, json, math, numpy as np
from kit import *
from boat import lamp, P2
HERE = os.path.dirname(os.path.abspath(__file__)); P = json.load(open(HERE + '/../../src/levels/space/plan.json')); S = P['sides']; F = 12.95; T15 = math.tan(math.pi / S)
half = lambda f: f * T15
CREAM_, SOOT, NAVY = (.62, .60, .52), (.13, .132, .135), (.055, .13, .27)
class out_:
    """A place on one of her sides, seen by somebody who floats in front of it: x to his right, y up, and what faces -z faces him"""
    def __new__(cls, a, i, y, f=F, tilt=0.): return a.at((math.sin(i * T30) * f, y, math.cos(i * T30) * f), ay=i * T30 + math.pi, ax=tilt)
def window(a, x, y, r, lit=(1., .62, .30), e=.55, dark=False):
    """A round window with a thick frame. Behind it is a lamp, a curtain, or nobody"""
    g, g_ = a.room, a.goods
    with g.at((x, y, 0), ax=-math.pi / 2):
        g.lathe([(r * 1.34, 0), (r * 1.32, .06), (r * 1.22, .09), (r * 1.08, .09), (r * 1.02, .07), (r, .040)], 40, 'metal' if r < .5 else 'paint', (.40, .40, .39) if r < .5 else WHITE, gloss=.5, snow=.3); g_.lathe([(r * 1.02, .042), (.001, .042)], 40, 'plast', (.012, .014, .018) if dark else lit, gloss=.95, emit=0 if dark else e)
        n = 10 if r < .5 else 22; g_.lathe([(r * 1.06, .088), (r * 1.05, .098), (r * 1.01, .094), (r * 1.0, .07)], 36, 'rubber', DARK, gloss=.3)
    bolts(g_, [(x + math.cos(k / n * P2) * r * 1.2, y + math.sin(k / n * P2) * r * 1.2, -.09) for k in range(n)], r=.018 if r < .5 else .024, h=.010)
def handle(a, x0, y0, x1, y1, off=.11, tint=YELLOW):
    p, q = np.array([x0, y0, 0.]), np.array([x1, y1, 0.]); d = unit(q - p); o = np.array([0, 0, -off]); a.goods.tube([p, p + o * .8 + d * .02, p + o + d * .06, q + o - d * .06, q + o * .8 - d * .02, q], .017, 8, 'paint', tint, gloss=.5, snow=.5)
def box_(a, x, y, w, h, d, q, tint=None):
    """Some piece of equipment under its own lid"""
    t = tint or shade([WHITE, OLD, GRAY, CREAM_][int(q.integers(4))]); a.room.box((x, y, -d / 2), (w, h, d), 'paint', t, b=min(.03, d * .3), gloss=.4, snow=.45); s = [(x + i * (w / 2 - .05), y + j * (h / 2 - .05), -d) for i in (-1, 1) for j in (-1, 1)]; bolts(a.goods, s, r=.016, h=.008)
    if q.random() < .5: card(a.goods, 'signs', ['caution', 'blank', 'tag3', 'eng', 'o2', 'n2', 'air', 'press'][int(q.integers(8))], (x, y, -d - .002), min(.26, w * .5), lift=.004)
    if q.random() < .6 and w > .4: handle(a, x - w * .3, y - h / 2 - .08, x + w * .3, y - h / 2 - .08, .13)
def face(a, i, y0, y1, f0, f1, q, rows, cols, tint=WHITE, layer='paint', wear=.42, skip=None, gap=.03):
    """One flat side of a storey, from y0 (f0 from the middle) to y1 (f1), made of plates. skip(x, y): no plate there"""
    g = a.room; dy = y1 - y0; df = f1 - f0; L = math.hypot(dy, df); tilt = math.atan2(-df, dy)
    with out_(a, i, y0, f0, tilt):
        w0, w1 = half(f0), half(f1); g.sheet(lambda u, v: ((u * 2 - 1) * (w0 + (w1 - w0) * v), v * L, .10 + 0 * u), 8, max(2, int(L / .8)), 'paint', (.035, .036, .038), gloss=.2, flip=True)
        for r in range(rows):
            for c in range(cols):
                a0, a1, b0, b1 = r / rows, (r + 1) / rows, c / cols * 2 - 1, (c + 1) / cols * 2 - 1; xm, ym = (b0 + b1) / 2 * (w0 + (w1 - w0) * (a0 + a1) / 2), (a0 + a1) / 2 * L
                if skip and skip(xm, ym): continue
                z = -.02 * q.random(); quilt = layer == 'paint' and q.random() < .07; t = shade((.64, .58, .42) if quilt else tint if q.random() < .74 else OLD if q.random() < .7 else (.42, .43, .43), .035); e = gap / 2; W0, W1 = w0 + (w1 - w0) * a0, w0 + (w1 - w0) * a1; X = lambda u, v: (b0 + (b1 - b0) * u) * (W0 + (W1 - W0) * v); bw = (b1 - b0) * w0; bh = L / rows
                def f(u, v, X=X, a0=a0, a1=a1, z=z, quilt=quilt, bw=bw, bh=bh): x = X(u, v); uu = u * bw; vv = v * bh; x = x + np.where(u < .5, 1, -1) * e * (np.abs(u - .5) * 2) ** 8; y = (a0 + (a1 - a0) * v) * L + np.where(v < .5, 1, -1) * e * (np.abs(v - .5) * 2) ** 8; edge = np.minimum(np.minimum(uu, bw - uu), np.minimum(vv, bh - vv)); return x, y, z - (.05 * np.clip(edge / .25, 0, 1) ** .5 if quilt else .014 * np.clip(edge / .012, 0, 1))
                ax = lambda n: np.r_[0, .012 / max(bw, .2), np.linspace(0, 1, n + 1)[1:-1], 1 - .012 / max(bw, .2), 1]
                u, v = np.meshgrid(ax(max(3, int(bw / .45))), ax(max(3, int(bh / .45)))); Pp = np.stack(f(u, v), -1); nv, nu = u.shape[0] - 1, u.shape[1] - 1; N = np.zeros_like(Pp); N[..., 2] = -1
                rim = (u < 1e-6) | (u > 1 - 1e-6) | (v < 1e-6) | (v > 1 - 1e-6); N[rim] = unit(np.stack([np.where(u < 1e-6, -1, np.where(u > 1 - 1e-6, 1, 0)), np.where(v < 1e-6, -1, np.where(v > 1 - 1e-6, 1, 0)), -.3 + 0 * u], -1))[rim]; k = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).reshape(-1); T = np.concatenate([np.stack([k, k + 1, k + nu + 2], 1), np.stack([k, k + nu + 2, k + nu + 1], 1)]); m = 1.7 if layer == 'coat' else .9 if quilt else 2.0; o = q.random(2)
                g.put(Pp.reshape(-1, 3), N.reshape(-1, 3), np.stack([Pp[..., 0].ravel() / m + o[0], Pp[..., 1].ravel() / m + o[1]], 1), T, 'quilt' if quilt else layer, t, gloss=.2 if quilt else .40, snow=0 if quilt else wear * (.5 + q.random()))
                if not quilt and bw > .8: n = max(3, int(bw / .34)); bolts(a.goods, [(X(np.array(uu), np.array(vv)), (a0 + (a1 - a0) * vv) * L, z - .014) for uu in np.linspace(.07 / bw, 1 - .07 / bw, n) for vv in (.07 / bh, 1 - .07 / bh)], r=.017, h=.007, seg=5)
def body(a):
    q = np.random.default_rng(41); g, g_ = a.room, a.goods; ROWS = [(0, 3.6, 2, 4, SOOT), (3.6, 7.3, 2, 4, WHITE), (7.3, 11.2, 2, 4, WHITE), (11.2, 14.8, 2, 5, WHITE), (14.8, 18.4, 2, 5, CREAM_), (18.4, 22, 2, 5, WHITE), (22, 25.6, 2, 4, WHITE), (25.6, 29.2, 2, 4, WHITE)]; H = 1.56
    for i in range(S):
        for k, (y0, y1, r, c, t) in enumerate(ROWS):
            big = k == 5 and i == 0; garden = k in (6, 7) and i % 3 != 1; dock = i == S - 3 and k in (1, 2)
            skip = (lambda x, y: abs(x) < 1.6) if big else (lambda x, y: abs(x) < 1.8) if garden or dock else None
            face(a, i, y0, y1, F, F, q, r, c, t, wear=.7 if k == 0 else .42, skip=skip)
        # What the ship is held together by: a post at every corner, a belt round every deck
        with a.at((0, 0, 0), ay=(i + .5) * T30): R_ = F / math.cos(math.pi / S); [g.box((0, (y0 + y1) / 2, R_ - .04), (.62, y1 - y0 - .06, .30), 'paint', shade(GRAY if k == 0 else (.50, .50, .48)), b=.05, grain=1, gloss=.4, snow=.5) for k, (y0, y1, *_) in enumerate(ROWS)]; bolts(g_, [(x, y, R_ + .11) for y in np.arange(.3, 29, .6) for x in (-.2, .2)], n=(0, 0, 1), r=.022, h=.012, seg=5)
        for y in (0, 3.6, 11.2, 14.8, 18.4, 22, 29.2):
            with out_(a, i, y): g.box((0, 0, -.02), (half(F) * 2 - .30, .26, .28), 'paint', shade((.40, .41, .41)), b=.04, grain=0, gloss=.4, snow=.55)
        with out_(a, i, 0):
            for d, y in ((3, 11.2), (4, 14.8), (5, 18.4)):
                for x in ((-2.15, 0, 2.15) if d == 4 else (-1.9, 1.9)):
                    if d == 5 and i == 0: x *= 1.35
                    if d == 3 and q.random() < .45: continue
                    p = q.random(); window(a, x, y + H, .33, dark=p > .72, lit=(1., .60, .28) if p < .5 else (1., .78, .52) if p < .62 else (.62, .78, 1.), e=.30 + .5 * q.random())
            if i == 0: window(a, 0, 18.4 + H, 1.1, lit=(1., .64, .34), e=.62); plate(g, (0, 18.4 + H, .03), 4.19, 2.84, t=.05, r=.05, b=.012, tint=WHITE, hole=(2.4, 2.4, 1.2), gloss=.4, snow=.35, seg=14); plate(g, (0, 21.64, .03), 4.19, .44, t=.05, r=.05, b=.012, tint=OLD, gloss=.4, snow=.35); bolts(g_, [(x, y, -.02) for y in (18.62, 21.30, 21.50, 21.78) for x in np.linspace(-2.0, 2.0, 11)] + [(x, y, -.02) for x in (-2.0, 2.0) for y in np.linspace(18.95, 20.97, 6)], r=.017, h=.007, seg=5)
            if i % 3 != 1:  # the garden: tall panes with the violet light in which vegetables grow
                for y in (22.32, 28.88): plate(g, (0, y, .03), 3.50, .36, t=.05, r=.05, b=.012, tint=WHITE, gloss=.4, snow=.35); bolts(g_, [(x, y, -.02) for x in np.linspace(-1.66, 1.66, 10)], r=.017, h=.007, seg=5)
                for x in (-.85, .85):
                    plate(g, (x, 25.6, .05), 1.56, 6.1, t=.12, r=.18, b=.02, tint=shade((.44, .45, .45)), hole=(1.20, 5.7, .12), gloss=.4, snow=.4); g_.sheet(lambda u, v, x=x: (x + (u - .5) * 1.24, 22.75 + v * 5.7, -.02 + 0 * u), 3, 12, 'plast', (.74, .52, .80) if x < 0 else (.60, .66, .74), gloss=.95, emit=.26, flip=True)
                    for y in (24.6, 26.6): g.box((x, y, -.05), (1.2, .07, .08), 'paint', (.44, .45, .45), b=.01, gloss=.4)
            # Her name, once on every third side
            if i % 3 == 0 and i != S - 3: card(a.ink, 'ink', 'KITTIWAKE', (0, 9.25, -.040), 5.6, tint=NAVY, gloss=.3, lift=.012, seg=8)
            if i % 3 == 1: card(a.ink, 'ink', f'n{1 + (i // 3) % 7}', (-2.2, 5.45, -.040), 1.1, tint=NAVY, gloss=.3, lift=.012)
            for _ in range(5): x, y = q.uniform(-2.6, 2.6), q.uniform(3.9, 21); card(a.ink, 'dirt', f'd{int(q.integers(16))}', (x, y, -.036), q.uniform(.8, 2.4), tint=(.05, .046, .042), lift=.010)
            # Things that are bolted on, rails to climb along, cables
            for y in (4.6, 6.3, 8.0, 10.6, 13.9, 17.6, 21.4):
                if q.random() < .5 and not (i == S - 3 and y < 11): x = q.uniform(-2.3, 2.3); (abs(y - 9.2) > 1.3 or i % 3) and box_(a, x, y, q.uniform(.35, 1.1), q.uniform(.3, .6), q.uniform(.12, .4), q)
            for y in np.arange(3.9, 29, 1.25):
                if not (i == S - 3 and y < 11): handle(a, 3.02, y, 3.02, y + .95)
            for _ in range(4): x, y = q.uniform(-2.4, 1.6), q.uniform(4, 21.5); handle(a, x, y, x + .8, y)
            x = -3.0; g_.tube([(x, .4, -.10), (x, 11, -.10), (x + .06, 11.4, -.12), (x + .06, 21.8, -.10)], .030, 8, 'rubber', (.09, .09, .10), gloss=.3); g_.tube([(x + .09, .4, -.10), (x + .09, 17, -.10), (x + .5, 17.5, -.06)], .022, 8, 'plast', (.42, .17, .05), gloss=.35); [g_.box((x + .045, y, -.07), (.22, .06, .12), 'metal', STEEL, b=.01, gloss=.5) for y in np.arange(1, 21, 1.7)]
            for x in (-1.5, 0, 1.5): g_.tube([(x, .5, -.16), (x, 3.2, -.16)], .10, 14, 'metal', (.30, .29, .28), gloss=.5) if i % 2 else [g.box((x, y, -.10), (1.1, .10, .16), 'paint', (.20, .20, .20), b=.02, gloss=.3) for y in np.linspace(.6, 3., 7)]
        if i in (2, 5, 8, 11):  # small thrusters that turn her
            for y in (2.2, 28.4):
                with out_(a, i, y): g.box((2.0, 0, -.35), (.9, .8, .7), 'paint', GRAY, b=.06, gloss=.4, snow=.5); [g_.tube([(2.0 + d[0] * .4, d[1] * .36, -.35 + d[2] * .3), (2.0 + d[0] * .62, d[1] * .58, -.35 + d[2] * .55)], [.09, .17], 20, 'metal', (.15, .14, .14), gloss=.5) for d in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0))]
        if i in (1, 6, 10):  # lamps that shine down along her side
            with out_(a, i, 21.95): g_.tube([(0, 0, 0), (0, .1, -.9)], .04, 10, 'metal', STEEL, gloss=.5); g.tube([(0, .1, -.9), (0, -.18, -.95)], [.10, .16], 20, 'paint', GRAY, gloss=.4); g_.tube([(0, -.17, -.948), (0, -.19, -.952)], .14, 20, 'plast', (1., .90, .74), emit=1., gloss=.8)
def dock(a):
    """Where the shuttles leave: a wide round hatch in a frame of its own, lamps round it, an arrow painted on the hull"""
    g, g_ = a.room, a.goods
    with out_(a, S - 3, P['dock']['y']):
        g.box((0, .75, -.10), (3.7, 7.2, .36), 'paint', (.46, .47, .47), b=.08, gloss=.4, snow=.5)
        with g.at((0, 0, 0), ax=-math.pi / 2): g.lathe([(1.75, .26), (1.72, .5), (1.45, .62), (1.30, .95), (1.30, 1.42), (1.24, 1.50), (1.10, 1.50), (1.06, 1.42), (1.06, .40), (.001, .40)], 64, 'paint', shade(WHITE), gloss=.42, snow=.5); g_.lathe([(1.22, 1.50), (1.20, 1.53), (1.14, 1.53), (1.12, 1.50)], 64, 'rubber', DARK, gloss=.3); g.lathe([(.98, .41), (.94, .48), (.30, .54), (.001, .54)], 48, 'paint', (.50, .32, .04), gloss=.4, snow=.5)
        for k in range(12): c, s = math.cos(k * T30), math.sin(k * T30); g_.ball((c * 1.95, s * 1.95, -.34), .075, 'plast', (1., .70, .30) if k % 3 else (.45, .8, 1.), 14, 8, emit=.8, gloss=.8); g_.box((c * 1.95, s * 1.95, -.29), (.22, .22, .06), 'metal', STEEL, b=.02, gloss=.5)
        for s in (-1, 1): handle(a, s * 1.55, 2.2, s * 1.55, 3.9, .16); card(a.goods, 'signs', 'caution', (s * 1.2, 2.9, -.285), .5)
        card(a.ink, 'ink', 'TERN', (0, 3.35, -.29), 1.8, tint=NAVY, gloss=.3, lift=.006)
def bow(a):
    """The top, where the bridge is: twelve sides that lean in, three of them glass"""
    q = np.random.default_rng(17); g, g_ = a.room, a.goods; B = P['bow']; y0, y1, f1 = P['hull']['y1'], B['y'], B['r'] * math.cos(math.pi / S); tilt = math.atan2(F - f1, y1 - y0); L = math.hypot(F - f1, y1 - y0)
    for i in range(S):
        see = i in (0, 1, S - 1); face(a, i, y0, y1, F, f1, q, 3, 4, WHITE, skip=(lambda x, y: .95 < y) if see else None)
        with a.at((0, 0, 0), ay=(i + .5) * T30): c = math.cos(math.pi / S); g.beam((0, y0, F / c - .04), (0, y1, f1 / c - .04), .5, .26, 'paint', shade((.50, .50, .48)), b=.05, gloss=.4, snow=.5)
        with out_(a, i, y0, F, tilt):
            if see:
                w0, w1 = half(F - .3), half(f1 + .2); g_.sheet(lambda u, v: ((u * 2 - 1) * (w0 + (w1 - w0) * v), .95 + v * (L - 1.25), .04 + 0 * u), 6, 6, 'plast', (.030, .036, .046), gloss=.97, emit=0, flip=True)
                g.box((0, .86, -.06), (w0 * 2, .24, .30), 'paint', (.46, .47, .47), b=.03, gloss=.4, snow=.4); g.box((0, L - .2, -.06), (w1 * 2, .24, .30), 'paint', (.46, .47, .47), b=.03, gloss=.4, snow=.4); [g.beam((s * w0 * .34, .95, -.05), (s * w1 * .34, L - .3, -.05), .13, .20, 'paint', (.46, .47, .47), b=.02, gloss=.4, snow=.4) for s in (-1, 1)]
            elif i % 2: box_(a, q.uniform(-1.4, 1.4), 2.4, 1.2, .7, .4, q)
            for y in (.5, 1.8, 3.1): not see and handle(a, 2.5, y, 2.5, y + .9)
    # The roof: a flat ring, a dome, masts
    R1 = f1 / math.cos(math.pi / S)
    with g.at((0, y1, 0)): g.lathe([(R1 + .05, -.1), (R1 + .02, .16), (R1 - .3, .22), (R1 - 1.6, .30), (6.2, .75), (4.2, 1.35), (3.9, 1.9), (2.6, 2.15), (.001, 2.2)], 72, 'coat', (.44, .45, .44), gloss=.35, snow=.5, uv=None); [g.lathe([(r + .09, h), (r + .09, h + .10), (r - .09, h + .10), (r - .09, h)], 72, 'paint', (.36, .37, .37), gloss=.4) for r, h in ((8.2, .40), (6.2, .73), (4.0, 1.60))]
    for k in range(9): c, s = math.cos(k * .7 + .2), math.sin(k * .7 + .2); r = q.uniform(5.2, 9.0); h = q.uniform(.4, 1.1); g.box((c * r, y1 + .45 + h / 2, s * r), (q.uniform(.6, 1.4), h, q.uniform(.6, 1.4)), 'paint', shade(WHITE if k % 2 else GRAY), b=.05, gloss=.4, snow=.45)
    for x, z, h in ((1.2, .4, 5.4), (-1.5, -.8, 3.6), (.2, -2.0, 2.4)): g_.tube([(x, y1 + 2, z), (x, y1 + 2 + h * .5, z), (x, y1 + 2 + h, z)], [.06, .04, .015], 10, 'metal', STEEL, gloss=.5); g_.ball((x, y1 + 2 + h, z), .07, 'plast', (1., .25, .12), 12, 8, emit=.9)
def below(a):
    """What pushes her: a skirt, a long spine with pipes, six tanks in quilted cloth, four large plates that give away the heat, a shield, three bells"""
    q = np.random.default_rng(23); g, g_ = a.room, a.goods; K = P['skirt']; f1 = K['r'] * math.cos(math.pi / S)
    for i in range(S):
        face(a, i, K['y'], 0, f1, F, q, 3, 3, (.30, .31, .31), wear=.6)
        with a.at((0, 0, 0), ay=(i + .5) * T30): c = math.cos(math.pi / S); g.beam((0, K['y'], f1 / c - .04), (0, 0, F / c - .06), .5, .30, 'paint', shade(GRAY), b=.05, gloss=.4, snow=.6)
    Z = P['spine']; w = Z['w'] / 2; n = 10; ys = np.linspace(Z['y0'], Z['y1'], n + 1); C = [(-w, -w), (w, -w), (w, w), (-w, w)]
    for x, z in C: g.tube([(x, Z['y0'] + .5, z), (x, Z['y1'], z)], .20, 16, 'paint', shade(WHITE), gloss=.4, snow=.5)
    for j, y in enumerate(ys):
        for (x0, z0), (x1, z1) in zip(C, C[1:] + C[:1]):
            g.tube([(x0, y, z0), (x1, y, z1)], .12, 12, 'paint', OLD, gloss=.4, snow=.5); g.box((x0, y, z0), (.56, .5, .56), 'paint', GRAY, b=.05, gloss=.4, snow=.5)
            if j < n: y_ = ys[j + 1]; g_.tube([(x0, y, z0), (x1, y_, z1)] if j % 2 else [(x1, y, z1), (x0, y_, z0)], .075, 10, 'paint', OLD, gloss=.4)
    for x, z, r, t, l in ((-.9, -.7, .42, (.60, .58, .50), 'quilt'), (.8, -.8, .30, (.34, .35, .35), 'metal'), (.1, .9, .55, (.62, .56, .40), 'quilt'), (-1.3, .8, .16, (.42, .17, .05), 'plast'), (1.3, .7, .16, (.42, .42, .41), 'metal')): g.tube([(x, y, z) for y in np.linspace(Z['y0'] + .4, Z['y1'], 24)], r, 24, l, t, gloss=.3)
    Tn = P['tanks']; r, y0, y1 = Tn['r'], Tn['y0'], Tn['y1']
    for k in range(Tn['n']):
        u = (k + .5) / Tn['n'] * P2; t = shade((.66, .64, .57), .03)
        with a.at((math.sin(u) * Tn['at'], 0, math.cos(u) * Tn['at']), ay=u):
            prof = [(math.cos(t_) * r, y1 + math.sin(t_) * r * .62) for t_ in np.linspace(-math.pi / 2 + .001, 0, 12)] + [(r, y1 + (y0 - y1) * v) for v in np.linspace(0, 1, 12)[1:-1]] + [(max(.001, math.cos(t_) * r), y0 + math.sin(t_) * r * .62) for t_ in np.linspace(0, math.pi / 2, 12)]; g.lathe(prof, 72, 'quilt', t, uv=(26, 19), gloss=.22)
            for y in np.linspace(y1 + .4, y0 - .4, 5): g.lathe([(r + .015, y - .16), (r + .06, y - .13), (r + .06, y + .13), (r + .015, y + .16)], 72, 'paint', (.42, .43, .43), gloss=.4, snow=.5)
            for s in (-1, 1): g_.tube([(s * .5, y0 + r * .62 - .1, 0), (s * .5, y0 + r * .62 + .5, -.4), (s * .4, y0 + r * .62 + .9, -Tn['at'] + 3.4)], .14, 14, 'metal', (.40, .40, .39), gloss=.5); g_.tube([(s * r * .72, y1 + .3, r * .72), (s * r * .72, y0 - .3, r * .72)], .05, 8, 'paint', YELLOW, gloss=.4, snow=.4)
            for y in (y1 + .4, y0 - .4): [g.tube([(s * 1.6, y, -r * .85), (s * .6, y + .4, -Tn['at'] + w * 1.15)], .11, 12, 'paint', OLD, gloss=.4, snow=.5) for s in (-1, 1)]
            card(a.ink, 'ink', f'n{k + 1}', (0, (y0 + y1) / 2, r + .02), 2.0, n=(0, 0, 1), right=(1, 0, 0), tint=NAVY, gloss=.2, lift=.03, seg=10) if False else None
    N = P['fins']
    for k in range(N['n']):
        u = (k + .5) / N['n'] * P2
        with a.at((0, 0, 0), ay=u):
            m = 9; zs = np.linspace(N['in'], N['out'], m + 1)
            for c, (z0, z1) in enumerate(zip(zs, zs[1:])):
                for r_ in range(3):
                    ya, yb = N['y1'] + (N['y0'] - N['y1']) * r_ / 3 + .06, N['y1'] + (N['y0'] - N['y1']) * (r_ + 1) / 3 - .06; t = shade((.52, .52, .50) if q.random() < .85 else (.40, .40, .39), .05)
                    for s in (-1, 1): g.sheet(lambda a_, b_, z0=z0, z1=z1, ya=ya, yb=yb, s=s: (s * .06 + 0 * a_, ya + (yb - ya) * b_, z0 + .05 + (z1 - z0 - .1) * a_), 4, 8, 'coat', t, flip=s < 0, gloss=.35, snow=.35)
                    g.box((0, (ya + yb) / 2, z0 + .05), (.115, yb - ya, .03), 'paint', (.3, .3, .3), b=.004)
                g_.tube([(0, N['y1'] - .1, z0), (0, N['y0'] + .1, z0)], .085, 12, 'metal', (.36, .36, .35), gloss=.5)
            for y in (N['y0'] + .15, (N['y0'] + N['y1']) / 2, N['y1'] - .15): g.tube([(0, y, w), (0, y, N['out'] + .1)], .13, 14, 'paint', OLD, gloss=.4, snow=.5)
            for y in (N['y0'] + .15, N['y1'] - .15): g_.ball((0, y, N['out'] + .2), .12, 'plast', (1., .25, .12), 14, 8, emit=.9)
    D = P['shield']; y = D['y']; R_ = D['r']
    with g.at((0, y, 0)): g.lathe([(.001, -D['h']), (R_ - .6, -D['h']), (R_ - .1, -D['h'] + .3), (R_, -D['h'] / 2), (R_ - .15, -.2), (R_ - .6, 0), (3.6, .25), (.001, .25)], 72, 'coat', (.30, .30, .29), gloss=.3, snow=.7); [g.lathe([(r + .2, -D['h'] - .001), (r + .16, -D['h'] - .14), (r - .16, -D['h'] - .14), (r - .2, -D['h'] - .001)][::-1], 72, 'metal', (.22, .21, .2), gloss=.4) for r in (3.0, 6.4)]
    E = P['bells']
    for k in range(E['n']):
        u = k / E['n'] * P2; h = E['y0'] - E['y1']; r = E['r']; v_ = np.linspace(0, 1, 14); R2 = lambda v: .55 + (r - .55) * v ** .62
        with a.at((math.sin(u) * E['at'], E['y0'], math.cos(u) * E['at']), ay=u):
            g.tube([(0, 1.0, 0), (0, .2, 0), (0, 0, 0)], [1.0, .9, .6], 32, 'metal', (.26, .25, .25), gloss=.5)
            g.lathe([(R2(v), -h * v) for v in v_[::-1]], 64, 'metal', (.20, .185, .18), gloss=.5); g.lathe([(R2(v) - .05, -h * v) for v in v_], 64, 'metal', (.085, .075, .07), gloss=.35); [g.lathe([(R2(v) + .01, -h * v - .07), (R2(v) + .09, -h * v - .05), (R2(v) + .09, -h * v + .05), (R2(v) + .01, -h * v + .07)], 64, 'metal', (.30, .28, .27), gloss=.5) for v in (.25, .5, .75, .985)]
            for s in range(10): c, d = math.cos(s / 10 * P2), math.sin(s / 10 * P2); g_.tube([(c * (R2(v) + .05), -h * v, d * (R2(v) + .05)) for v in v_], .035, 8, 'metal', (.28, .26, .25), gloss=.5)
def boom(a):
    """The arm on her side that carries the large dish, as far as the joint in which it turns"""
    D = P['dish']; g, g_ = a.room, a.goods; q = np.random.default_rng(4)
    with out_(a, D['side'], D['y']):
        g.box((0, 0, -.2), (1.7, 1.7, .5), 'paint', GRAY, b=.06, gloss=.4, snow=.5); bolts(g_, [(x, y, -.45) for x in np.linspace(-.7, .7, 5) for y in (-.7, .7)], r=.04, h=.02)
        L = D['boom']; C = [(-.36, -.36), (.36, -.36), (.36, .36), (-.36, .36)]; zs = -np.linspace(.4, L - .5, 7)
        for x, y in C: g.tube([(x, y, -.4), (x * .8, y * .8, -L + .5)], .06, 12, 'paint', shade(WHITE), gloss=.4, snow=.5)
        for j, z in enumerate(zs):
            for (x0, y0), (x1, y1) in zip(C, C[1:] + C[:1]): k = 1 - .2 * j / 6; g_.tube([(x0 * k, y0 * k, z), (x1 * k, y1 * k, z)], .035, 8, 'paint', OLD, gloss=.4); j < 6 and g_.tube([(x0 * k, y0 * k, z), (x1 * k, y1 * k, zs[j + 1])], .026, 8, 'paint', OLD, gloss=.4)
        g.box((0, 0, -L + .3), (.9, .9, .5), 'paint', (.44, .45, .45), b=.06, gloss=.4, snow=.5); hose(g_, curve([(.42, .2, -.4), (.5, .1, -2), (.42, .25, -3.6), (.46, .1, -L + .5)]), .05, tint=(.10, .10, .11))
        g.tube([(0, 0, -L + .1), (0, 0, -L - .25)], .34, 32, 'metal', (.38, .38, .37), gloss=.5)
def dish():
    """The large dish that listens for Earth. It looks along +z and turns round its own middle"""
    A = Area('dish'); g, g_ = A.room, A.goods; r = P['dish']['r']; z = lambda q: .24 * q * q / r + .25
    g.sheet(lambda u, v: (np.cos(u * P2) * (.25 + v * (r - .25)), np.sin(u * P2) * (.25 + v * (r - .25)), z(.25 + v * (r - .25))), 72, 14, 'coat', (.64, .635, .61), gloss=.35, snow=.3); g.sheet(lambda u, v: (np.cos(-u * P2) * (.25 + v * (r - .25)), np.sin(-u * P2) * (.25 + v * (r - .25)), z(.25 + v * (r - .25)) - .04), 72, 8, 'paint', (.40, .41, .41), gloss=.35, snow=.3)
    P_ = np.array(A.room.parts[-2][0]); [q.__setitem__(slice(None), q * np.sign((q[:, 2:3]))) for q in (A.room.parts[-2][1],)]; [q.__setitem__(slice(None), -q * np.sign((q[:, 2:3]))) for q in (A.room.parts[-1][1],)]
    th = np.linspace(0, P2, 97); g.tube(np.stack([np.cos(th) * r, np.sin(th) * r, np.full(97, z(r) - .01)], 1), .065, 12, 'paint', shade(WHITE), caps=False, gloss=.45, snow=.4)
    for k in range(16):
        a = k / 16 * P2; q = np.linspace(.4, r - .02, 8); g_.tube(np.stack([np.cos(a) * q, np.sin(a) * q, z(q) - .10], 1), .035, 8, 'paint', OLD, gloss=.4, snow=.4); g_.tube([(math.cos(a) * .45, math.sin(a) * .45, -.30), (math.cos(a) * r * .62, math.sin(a) * r * .62, z(r * .62) - .10)], .028, 8, 'paint', OLD, gloss=.4)
    for q in (r * .36, r * .68): g_.tube(np.stack([np.cos(th) * q, np.sin(th) * q, np.full(97, z(q) - .10)], 1), .028, 8, 'paint', OLD, caps=False, gloss=.4)
    for k in range(3): a = k / 3 * P2 + .5; g.tube([(math.cos(a) * r * .72, math.sin(a) * r * .72, z(r * .72)), (math.cos(a) * .12, math.sin(a) * .12, 2.35)], .036, 10, 'paint', shade(WHITE), gloss=.4, snow=.4)
    g.tube([(0, 0, 2.25), (0, 0, 2.45), (0, 0, 2.75)], [.14, .20, .20], 28, 'paint', (.46, .47, .47), gloss=.4); g_.tube([(0, 0, 2.02), (0, 0, 2.26)], [.17, .10], 28, 'metal', (.42, .42, .41), gloss=.6); g_.ball((0, 0, 2.78), .07, 'plast', (1., .25, .12), 14, 8, emit=.9)
    g.tube([(0, 0, .28), (0, 0, -.35)], .42, 36, 'paint', (.44, .45, .45), gloss=.4, snow=.5); g.tube([(-.52, 0, -.30), (.52, 0, -.30)], .17, 24, 'metal', (.36, .36, .35), gloss=.5); bolts(g_, [(math.cos(b) * .34, math.sin(b) * .34, -.351) for b in np.arange(12) / 12 * P2], r=.03, h=.015)
    for k in range(4): a = k / 4 * P2 + .785; A.goods.tube([(math.cos(a - .12) * r, math.sin(a - .12) * r, z(r)), (math.cos(a - .10) * (r + .12), math.sin(a - .10) * (r + .12), z(r)), (math.cos(a + .10) * (r + .12), math.sin(a + .10) * (r + .12), z(r)), (math.cos(a + .12) * r, math.sin(a + .12) * r, z(r))], .024, 10, 'paint', YELLOW, gloss=.5, snow=.4)
    return A
def ship():
    """In four parts, so that what is out of sight is not drawn"""
    out = []
    for n, f in (('body', body), ('bow', bow), ('below', below)): a = Area(n); f(a); n == 'body' and (dock(a), boom(a)); out.append(a)
    return out
