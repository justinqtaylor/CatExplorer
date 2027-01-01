# The cargo hold, piece by piece. Everything is built in the frame of one of the twelve sides: x along the wall, y up from the deck, z away from the middle of the ship.
import json, math, os, numpy as np
from kit import *
import kit
SHIP = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/levels/ship/'); P = json.load(open(SHIP + 'plan.json')); ROOMS = json.load(open(SHIP + 'rooms.json'))
HULL, OUT = P['hull'], P['shaft']['out']; TAN = math.tan(math.pi / 12); DECK = {d['key']: d for d in P['decks']}; Y, H = DECK['hold']['y'], DECK['hold']['h']; W = HULL * TAN; N = P['rooms']['hold']['n']; INNER = OUT * TAN

def wall(a, i, low=6, skip=()):
    """One side of the hull. low: what the panels of the lowest row are"""
    q = np.random.default_rng(40 + i); g = a.room
    with a.side(i, Y):
        g.box((0, H / 2, HULL + .24), (2 * W + .5, H, .04), 'paint', (.20, .21, .17), skip='xXyYZ', b=0)  # the skin behind it all
        for y, h in ((2.46, .13), (4.76, .13), (6.93, .13)):
            g.box((0, y, HULL + .05), (2 * W + .1, h, .10), 'paint', GRAY, b=.008, gloss=.4, skip='Z', snow=.3); track(g, (-W, y, HULL - .0015), (W, y, HULL - .0015), (0, 0, -1)); bolts(a.goods, [(x, y + s * .045, HULL) for x in np.arange(-W + .2, W, .30) for s in (-1, 1)])
        g.box((0, .07, HULL + .03), (2 * W + .1, .14, .10), 'rubber', DARK, b=.01, gloss=.25, skip='Zy')
        n = low; pw = 2 * W / n; y0, y1 = .15, 2.385; ph = y1 - y0; cy = (y0 + y1) / 2
        for k in range(n):
            if ('A', k) in skip: continue
            x = -W + (k + .5) * pw; w = pw - .012; c = (x, cy, HULL + .035); t = shade(WHITE if q.random() < .8 else OLD, .025); kind = int(q.integers(0, 7)); hw = snow = .12 + .25 * q.random()
            if kind == 1:  # a hatch with turn fasteners
                plate(g, c, w, ph, tint=t, hole=(w - .30, .80, .06), snow=snow); plate(g, (x, cy, HULL + .040), w - .312, .788, r=.055, tint=shade(OLD, .03), snow=.45); bolts(a.goods, [(x + sx * (w / 2 - .19), cy + sy, HULL + .026) for sx in (-1, 1) for sy in (-.34, 0, .34)], r=.016, h=.004, tint=(.16, .16, .16)); a.goods.box((x, cy - .30, HULL + .02), (.16, .035, .012), 'plast', DARK, b=.004, gloss=.4)
            elif kind == 2:  # a grille
                plate(g, c, w, ph, tint=t, hole=(w - .34, .52, .04), snow=snow); [a.goods.box((x, cy - .24 + j * .043, HULL + .045), (w - .32, .028, .03), 'paint', shade(GRAY, .04), b=.003, gloss=.3) for j in range(12)]
            elif kind == 3:  # a valve behind a round window
                plate(g, c, w, ph, tint=t, snow=snow); a.goods.tube([(x, cy + .35, HULL + .022), (x, cy + .35, HULL + .010)], .115, 28, 'plast', DARK, gloss=.45); a.goods.tube([(x, cy + .35, HULL + .012), (x, cy + .35, HULL + .006)], .088, 24, 'metal', (.42, .42, .40), gloss=.6); a.goods.box((x, cy + .35, HULL - .002), (.13, .028, .022), 'paint', (.62, .54, .22), b=.005, gloss=.4); card(a.goods, 'signs', ['fire', 'press'][int(q.integers(2))], (x + .02, cy + .58, HULL + .021), .19)
            else: plate(g, c, w, ph, tint=t, snow=snow)
            m = [-ph / 2 + .035 + j * (ph - .07) / 7 for j in range(8)]; bolts(a.goods, [(x + s * (w / 2 - .035), cy + e, HULL + .021) for s in (-1, 1) for e in m] + [(x + e, cy + s * (ph / 2 - .035), HULL + .021) for s in (-1, 1) for e in np.linspace(-w / 2 + .3, w / 2 - .3, 2)])
            if q.random() < .55: card(a.goods, 'signs', f'tag{int(q.integers(8))}', (x + q.uniform(-.3, .3), cy + q.uniform(.3, .9), HULL + .021), q.uniform(.07, .13))
            if q.random() < .35: card(a.goods, 'signs', f'list{int(q.integers(4))}', (x + q.uniform(-.25, .25), cy + q.uniform(.1, .5), HULL + .021), .19)
            for _ in range(int(q.integers(1, 4))): a.goods.box((x + q.uniform(-.38, .38), cy + q.uniform(-.2, 1.), HULL + .0205), (.05, .05, .003), 'cloth', [BLUE, (.62, .60, .52), (.62, .60, .52)][int(q.integers(3))], b=.001, gloss=0)  # patches of hook and loop
            card(a.ink, 'dirt', f'd{[1, 9][k % 2]}', (x + q.uniform(-.2, .2), cy + q.uniform(-.2, .5), HULL + .021), q.uniform(.5, .9), tint=(.44, .41, .35), h=q.uniform(.4, .8), lift=.0015, seg=3); card(a.ink, 'dirt', 'd5', (x, y0 + .16, HULL + .021), w * .97, tint=(.10, .085, .07), h=.32, lift=.0022, seg=2, right=(1, 0, 0), up=1) if 0 else None
            card(a.ink, 'dirt', f'd{[2, 4, 10, 12][int(q.integers(4))]}', (x + q.uniform(-.2, .2), y0 + q.uniform(.2, .5), HULL + .021), .62, tint=(.10, .09, .08), h=.36, lift=.0018, seg=2)
        for k, (z0, z1) in enumerate(((2.54, 4.68), (4.84, 6.85))):
            m = 3; pw = 2 * W / m
            for j in range(m): blanket(a, -W + j * pw + .012, -W + (j + 1) * pw - .012, z0, z1, HULL + .12, seed=i * 31 + j * 7 + k)
            j = int(q.integers(m)); x = -W + (j + .5) * pw + q.uniform(-.25, .25); v = np.linspace(0, 1, 26); strip(a.goods, np.stack([x + 0 * v, z0 + v * (z1 - z0), HULL + .036 + .006 * np.cos(v * np.pi * 8)], 1), (0, 0, -1), .046, tint=[(.10, .22, .45), (.62, .30, .03)][(i + k) % 2], both=False); a.goods.box((x, z0 + (z1 - z0) * .62, HULL + .028), (.062, .085, .018), 'metal', STEEL, b=.005, gloss=.55)  # a strap with a buckle across one of them

def rib(a, i, rails=True):
    """The frame in the corner between side i and the next one, from the deck to the ceiling"""
    q = np.random.default_rng(90 + i)
    with a.room.at((0, Y, 0), ay=(i + .5) * T30):
        z0, z1 = HULL + .07, HULL / math.cos(math.pi / 12) + .1; g = a.room; g.box((0, H / 2, z0), (.24, H, .022), 'paint', GREEN, b=.006, gloss=.38, skip='yY', snow=.35)
        with g.at((0, H / 2, (z0 + z1) / 2), ay=math.pi / 2): holed(g, z1 - z0, H, .125, 1, 18)
        for s in (-1, 1): bolts(a.goods, [(s * .085, y, z0 - .011) for y in np.arange(.12, H, .24)], r=.009)
        track(g, (0, .1, z0 - .0125), (0, H - .4, z0 - .0125), (0, 0, -1))
        if rails: rail(a, (0, .75, z0 - .012), (0, 2.25, z0 - .012), lamp=True)
        for s in (-1, 1):
            if q.random() < .8: x = s * .19; cables(a.goods, [(x, H, z0 + .13), (x + .01, 5.2, z0 + .12), (x - .01, 3.4, z0 + .13), (x + .015, 1.6, z0 + .13), (x, .1, z0 + .14)], n=int(q.integers(3, 7)), wide=.02, seed=i * 5 + s)

def floor(a, i):
    """The deck: plates of coated metal between steel rails, with the paint gone where people walk"""
    q = np.random.default_rng(140 + i); g = a.room; D0, D1 = OUT, HULL + .03; rows = 8; dz = (D1 - D0) / rows
    with a.side(i, Y):
        g.poly([(-W - .1, -.03, D1 + .1), (W + .1, -.03, D1 + .1), (INNER, -.03, D0 - .1), (-INNER, -.03, D0 - .1)], 'paint', (.0135, .0142, .0145), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), emit=1.)  # no light gets into the joints: they have a dark gray of their own (shown five times as bright, like the lamps), because black breaks up into dashes far away
        for r in range(rows):
            za, zb = D0 + r * dz + .004, D0 + (r + 1) * dz - .004; wa, wb = za * TAN - .004, zb * TAN - .004; xs = [x for x in (-3.3, -2.2, -1.1, 0, 1.1, 2.2, 3.3) if abs(x) < wb - .02]; xs = [-9] + xs + [9]
            for xa, xb in zip(xs, xs[1:]):
                A = [(max(xa + .004, -9), za), (min(xb - .004, 9), za), (min(xb - .004, 9), zb), (max(xa + .004, -9), zb)]
                for sg in (-1, 1): e = [z * TAN - .004 - sg * x for x, z in A]; A = [p for k in range(len(A)) for p in ([A[k]] if e[k] >= 0 else []) + ([tuple(np.array(A[k]) + (np.array(A[(k + 1) % len(A)]) - A[k]) * e[k] / (e[k] - e[(k + 1) % len(A)]))] if e[k] * e[(k + 1) % len(A)] < 0 else [])]  # cut along both edges of this side
                if len(A) < 3: continue
                t = shade((.128, .140, .142), .07); wear = float(np.clip(.22 + .5 * math.exp(-((r * dz + dz / 2 + D0 - 6.3) / 1.5) ** 2) + q.normal() * .06, 0, .8)); g.poly([(x, 0, z) for x, z in A], 'coat', t, n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), off=q.random(2), gloss=.46, snow=wear)
                c = np.mean(A, 0); L = [(x + (c[0] - x) * .05 + np.sign(c[0] - x) * .012, .0002, z + np.sign(c[1] - z) * .045) for x, z in A]; bolts(a.goods, L, n=(0, 1, 0), r=.010, h=.0012, tint=(.30, .30, .30))
        for x in (-1.1, 1.1): track(g, (x, .0012, max(D0, abs(x) / TAN) + .02), (x, .0012, HULL - .1), (0, 1, 0), .045, (.42, .42, .41), .5)
        for x in (-2.2, 0, 2.2):  # rings to tie things down
            for z in (7.1, 9.3, 11.4):
                if abs(x) > z * TAN - .15: continue
                a.goods.tube([(x, -.001, z), (x, .0016, z)], .062, 20, 'metal', (.12, .12, .12), gloss=.4); a.goods.tube([(x, .0010, z), (x, .0030, z)], .068, 20, 'metal', STEEL, gloss=.55, caps=False); t = np.linspace(0, 2 * math.pi, 17); a.goods.tube(np.stack([x + .034 * np.cos(t), np.full(17, .0065), z + .034 * np.sin(t)], 1), .0055, 6, 'metal', STEEL, gloss=.6, caps=False)
        for _ in range(6): z = q.uniform(5, 11.8); x = q.uniform(-1, 1) * z * TAN * .8; card(a.ink, 'dirt', f'd{[2, 4, 7, 10, 12, 15, 3][int(q.integers(7))]}', (x, 0, z), q.uniform(.5, 1.2), n=(0, 1, 0), right=(math.cos(q.random() * 6), 0, math.sin(q.random() * 6)), tint=(.075, .074, .072), h=q.uniform(.5, 1.0), lift=.0018, seg=3)

def way(a):
    """The yellow line on the deck that leads round the hold to the shaft"""
    for i in range(-N, N + 1):
        with a.side(i, Y):
            z, e = 5.45, 5.45 * TAN
            if i: card(a.ink, 'dirt', 'line', (0, 0, z), 2 * e, n=(0, 1, 0), right=(1, 0, 0), tint=YELLOW, h=.09, lift=.0015, seg=8, gloss=.2, snow=1.)

def ceiling(a, i):
    q = np.random.default_rng(190 + i); g = a.room; top = H - .015
    with a.side(i, Y):
        g.poly([(-W - .1, H + .05, HULL + .2), (W + .1, H + .05, HULL + .2), (INNER, H + .05, OUT - .1), (-INNER, H + .05, OUT - .1)][::-1], 'paint', (.10, .105, .10), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)))
        for r, (za, zb) in enumerate(((OUT + .02, 5.92), (6.0, 8.05), (8.35, 10.4), (10.48, HULL))):
            wa, wb = za * TAN - .13, zb * TAN - .13; n = max(1, round(wa / .75))
            for k in range(n):
                A = [(-wa + 2 * wa * k / n + .006, za), (-wa + 2 * wa * (k + 1) / n - .006, za), (-wb + 2 * wb * (k + 1) / n - .006, zb), (-wb + 2 * wb * k / n + .006, zb)]
                if q.random() < .10: continue
                g.poly([(x, top, z) for x, z in A][::-1], 'paint', shade((.40, .40, .385), .035), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), off=q.random(2), gloss=.3, snow=.1); bolts(a.goods, [(x + (np.mean([p[0] for p in A]) - x) * .08, top, z + (np.mean([p[1] for p in A]) - z) * .05) for x, z in A], n=(0, -1, 0), r=.010)
        z = 8.2; e = z * TAN + .02; g.box((0, H - .10, z), (2 * e, .20, .012), 'paint', GREEN, b=.002, gloss=.35); [g.box((0, H - y, z), (2 * e, .016, .16), 'paint', GREEN, b=.004, gloss=.35) for y in (.012, .205)]
        # what runs round under the ceiling: the great duct, a tray full of cables, thin pipes
        z = 10.95; e = z * TAN; A = 24; d = .24; n = round(2 * e / .06); X_ = np.linspace(-e, e, n + 1); seam = np.abs((X_ + e) / (2 * e) * 6 % 1 - .5) > .47; a.goods.tube([(x, H - .52, z) for x in X_], d + .016 * seam, A, 'paint', (.63, .62, .585), gloss=.46, caps=False, snow=.12); [a.goods.tube([(x - .02, H - .52, z), (x + .02, H - .52, z)], d + .005, A, 'metal', STEEL, gloss=.55) for x in np.linspace(-e + .5, e - .5, 4)]; card(a.goods, 'signs', f'tag{(i + 8) % 8}', (.9, H - .52, z - d - .001), .13); [a.goods.tube([(x, H - .26, z), (x, H, z)], .008, 6, 'metal', STEEL, gloss=.5) for x in np.linspace(-e + .5, e - .5, 4)]
        z = 5.35; e = z * TAN; a.goods.box((0, H - .34, z), (2 * e, .012, .30), 'metal', (.38, .38, .37), b=.002, gloss=.45); [a.goods.box((0, H - .315, z + s * .15), (2 * e, .055, .006), 'metal', (.38, .38, .37), b=.002, gloss=.45) for s in (-1, 1)]; [cables(a.goods, [(x, H - .305 + .01 * ((k + int(x * 3)) % 2), z - .09 + k * .06) for x in np.linspace(-e, e, 7)], n=5, wide=.022, seed=i * 9 + k, ties=.7) for k in range(4)]; [a.goods.tube([(x, H - .34, z + s * .15), (x, H, z + s * .15)], .005, 5, 'metal', STEEL, gloss=.5) for x in (-e * .6, e * .6) for s in (-1, 1)]
        for k, (z, r, c) in enumerate(((9.55, .035, (.55, .55, .53)), (9.42, .024, (.12, .32, .20)), (9.33, .018, (.50, .33, .08)))): e = z * TAN; a.goods.tube([(-e, H - .16, z), (e, H - .16, z)], r, 12, 'paint', c, gloss=.5, caps=False); [a.goods.box((x, H - .08, z), (.03, .17, .05), 'metal', STEEL, b=.004, gloss=.5) for x in np.linspace(-e + .4, e - .4, 3)]
def beam(a, i):
    """Under the ceiling, from the shaft to the corner of the hull"""
    with a.room.at((0, Y, 0), ay=(i + .5) * T30):
        z0, z1 = OUT, HULL + .1; g = a.room; m = (z0 + z1) / 2; L = z1 - z0
        with g.at((0, H - .15, m), ay=math.pi / 2): holed(g, L, .30, .085, 26, 1)
        for y in (H - .30, H - .008): g.box((0, y, m), (.17, .016, L), 'paint', GREEN, b=.004, gloss=.38, snow=.2)
        bolts(a.goods, [(s * .06, H - .308, z) for z in np.arange(z0 + .15, z1, .28) for s in (-1, 1)], n=(0, -1, 0), r=.009)

def lamps(a, i, ks=(8.75,), emit=300.):
    emit = emit * {-3: .30, -2: .85, -1: .75, 0: 1., 1: .7, 2: .9, 3: .35}[i]  # not every lamp is as strong as on the first day
    with a.side(i, Y):
        for z in ks:
            L = 1.45; lamp(a, (0, H - .50, z), L, emit * 1.12, spread=152); [a.goods.tube([(s * .6, H - .42, z), (s * .6, H - .02, z)], .007, 6, 'metal', STEEL, gloss=.5) for s in (-1, 1)]; cables(a.goods, [(.26, H - .40, z), (.45, H - .30, z + .03), (.70, H - .10, z + .1), (.8, H, z + .15)], n=1, r=.007, wide=.001, ties=9)

# ---- things that stand about: k(a, size, seed), in their own frame, with their front toward -z
def rack(a, s, seed):
    w, h, d = s; q = np.random.default_rng(seed); g = a.room; ys = (.12, 1.25, 2.4, h - .02); post = (.09, .06)
    for x in (-w / 2 + .045, 0, w / 2 - .045):
        for z in (-d / 2 + .03, d / 2 - .03): g.box((x, h / 2, z), (.075, h, .055), 'paint', BLUE if 0 else (.30, .31, .305), b=.006, gloss=.4, skip='y', snow=.4); track(g, (x, .1, z - .0285), (x, h - .05, z - .0285), (0, 0, -1), .04) if z < 0 else None
        for y in (ys[0] + .3, ys[1] + .35, ys[2] + .35): g.beam((x, y, -d / 2 + .06), (x, y + .35, d / 2 - .06), .03, .012, 'metal', STEEL, gloss=.5)
    for y in ys:
        g.box((0, y - .012, 0), (w - .02, .018, d - .05), 'metal', (.40, .40, .39), b=.003, gloss=.42, grain=0); [g.box((0, y - .035, s_ * (d / 2 - .02)), (w, .07, .03), 'paint', (.50, .23, .025), b=.006, gloss=.42, snow=.35) for s_ in (-1, 1)]
    bays = [(-w / 2 + .09, -.045), (.045, w / 2 - .09)]; n = 0
    for lv, y in enumerate(ys[:3]):
        for b, (x0, x1) in enumerate(bays):
            free = ys[lv + 1] - y - .10; card(a.goods, 'signs', f'bay{lv * 2 + b + 1}', ((x0 + x1) / 2 - .6, y - .035, -d / 2 - .0055), .26, h=.058); kind = (lv * 2 + b + seed) % 6; x = x0 + .02; j = 0
            while x < x1 - .30:
                k = q.integers(0, 10); room_ = x1 - x
                if kind in (1, 4) and k < 8:  # gray boxes with lids
                    bw = min(.60, room_ - .01); hh = .32; n_ = int(min(3, free // (hh + .01))) - (q.random() < .35)
                    for e in range(max(1, n_)): tote(a, (x + bw / 2, y + e * (hh + .006), -.02 + q.uniform(-.02, .02)), (bw - .03, hh, .74), q)
                    x += bw
                else:
                    bw = min(float(q.choice([.44, .50, .62, .80])), room_ - .01); hh = float(np.clip(q.uniform(.40, .62), 0, free)); m = q.random() * .05; bag(a, (x + bw / 2, y, -.02 + m), (bw - .015, hh, float(q.uniform(.66, .80))), turn=q.normal() * .03, seed=int(q.integers(1e6)), name=f'h{int(q.integers(16))}' if q.random() < .75 else None, tag=f'tag{int(q.integers(8))}' if q.random() < .5 else None, straps=int(q.choice([1, 2, 2])), tint=shade((.74, .73, .695), .03), fat=.02 + .035 * q.random())
                    if free - hh > .30 and q.random() < .75: h2 = min(.42, free - hh - .02); bag(a, (x + bw / 2, y + hh * .985, -.03), (bw - .05, h2, .62), turn=q.normal() * .09, seed=int(q.integers(1e6)), name=f'h{int(q.integers(16))}' if q.random() < .5 else None, straps=1, tint=shade((.70, .69, .655), .03), fat=.055, k=9.)
                    x += bw + .008
            if lv * 2 + b in (2, 5):  # a net in front of two of them, hooked onto the frame, bulging where the bags press
                Hh = ys[lv + 1] - y - .10; ph = q.random(2) * 6
                def f(u, v): X_ = x0 + .01 + u * (x1 - x0 - .02); Y_ = y + .03 + v * (Hh - .02); s_ = np.sin(np.pi * u) ** .5 * np.sin(np.pi * v) ** .5; Z_ = -d / 2 + .005 - .055 * s_ - .012 * np.sin(X_ * 5 + ph[0]) * np.sin(Y_ * 6 + ph[1]) * s_; return np.stack([X_ + .012 * np.sin(Y_ * 9 + ph[0]) * s_, Y_ - .022 * np.sin(np.pi * u) * s_ + .008 * np.sin(X_ * 11 + ph[1]), Z_], -1), np.tile([0, 0, -1.], (len(u), 1))
                net(a, f, round((x1 - x0) / .21), round(Hh / .21), w=.019, tint=(.04, .075, .17)); [a.goods.tube([(X_, Y_, -d / 2 + .02), (X_, Y_, -d / 2 - .022)], .009, 8, 'metal', STEEL, gloss=.6) for X_ in np.linspace(x0 + .01, x1 - .01, 5) for Y_ in (y + .03, y + Hh + .01)]
            elif lv < 2 or b:
                for k, X_ in enumerate((x0 + (x1 - x0) * .27, x0 + (x1 - x0) * .74)):  # two straps with buckles
                    v = np.linspace(0, 1, 9); Hh = ys[lv + 1] - y; strip(a.goods, np.stack([X_ + .02 * np.sin(v * 3 + k), y - .05 + v * Hh, -d / 2 - .012 - .038 * np.sin(np.pi * v) ** .5], 1), (0, 0, -1), .044, tint=(.10, .22, .45) if k else (.74, .71, .62)); a.goods.box((X_ + .02, y + Hh * (.42 + .1 * k), -d / 2 - .055), (.062, .075, .016), 'metal', STEEL, b=.005, gloss=.55); strip(a.goods, [(X_ + .02, y + Hh * .40, -d / 2 - .062), (X_ + .035, y + Hh * .30, -d / 2 - .072), (X_ + .03, y + Hh * .14, -d / 2 - .058)], (0, 0, -1), .042, tint=(.10, .22, .45) if k else (.74, .71, .62))
def tote(a, c, s, q, tint=None, lid=True):
    """A gray box of plastic with ribs and a lid"""
    w, h, d = s; t = tint or shade([(.17, .19, .215), (.17, .19, .215), (.27, .28, .27), (.05, .10, .21)][int(q.integers(4))], .05); g = a.room
    with a.at((c[0], c[1], c[2])):
        g.box((0, h * .44, 0), (w - .03, h * .88, d - .03), 'plast', t, b=.018, gloss=.34, skip='y'); [g.box((0, y, 0), (w - .008, .022, d - .008), 'plast', t, b=.006, gloss=.34) for y in (h * .62, h * .80)]
        if lid: g.box((0, h * .94, 0), (w, h * .10, d), 'plast', tuple(np.array(t) * .82), b=.012, gloss=.36)
        a.goods.box((0, h * .52, -d / 2 + .010), (.17, .045, .018), 'plast', tuple(np.array(t) * .6), b=.008, gloss=.3); [a.goods.box((s_ * w * .33, h * .88, -d / 2 - .004), (.045, .075, .016), 'plast', (.05, .05, .055), b=.005, gloss=.4) for s_ in (-1, 1)]; [a.goods.box((x, h * .30, -d / 2 + .011), (.010, h * .5, .016), 'plast', t, b=.003, gloss=.3) for x in np.linspace(-w * .4, w * .4, 5)]
        if q.random() < .7: card(a.goods, 'signs', f'tag{int(q.integers(8))}', (w * .20, h * .27, -d / 2 + .0015), .12)
def case(a, s, seed, tint=(.52, .525, .52), layer='metal'):
    """A case of ribbed aluminum with corners, latches and handles that fold down"""
    w, h, d = s; q = np.random.default_rng(seed); g = a.room; lid = h * .80 if h > .5 else h * .72; G = .46
    g.box((0, lid / 2 + .01, 0), (w - .02, lid - .02, d - .02), layer, tint, b=.012, gloss=G, skip='y', snow=.3); g.box((0, (h + lid) / 2, 0), (w - .02, h - lid - .006, d - .02), layer, tint, b=.012, gloss=G, snow=.3)
    for y, t in ((.022, .04), (lid - .016, .03), (lid + .016, .03), (h - .014, .028)): g.box((0, y, 0), (w, t, d), layer, tuple(np.array(tint) * .86), b=.006, gloss=G + .05)
    for sx in (-1, 1):
        for sz in (-1, 1):
            a.goods.ball((sx * (w / 2 - .024), h - .024, sz * (d / 2 - .024)), .036, 'plast', DARK, seg=12, rings=8, gloss=.3); g.box((sx * (w / 2 - .013), h / 2, sz * (d / 2 - .013)), (.036, h - .05, .036), layer, tuple(np.array(tint) * .9), b=.010, gloss=G + .04)
    for f, (L, D_) in enumerate(((w, d), (w, d), (d, w), (d, w))):
        with a.at((0, 0, 0), ay=[0, math.pi, math.pi / 2, -math.pi / 2][f]):
            z = -D_ / 2 + .008; nr = max(2, round(L / .28)); [g.box((x, lid * .5, z), (.03, lid - .13, .012), layer, tint, b=.005, gloss=G) for x in np.linspace(-L / 2 + .12, L / 2 - .12, nr)]
            if f < 2: [(a.goods.box((x, lid + .004, z - .012), (.055, .085, .016), 'metal', STEEL, b=.004, gloss=.6), a.goods.box((x, lid - .02, z - .024), (.03, .04, .012), 'metal', (.4, .4, .4), b=.004, gloss=.6)) for x in (-L * .28, L * .28)]
            else: a.goods.box((0, lid * .62, z - .006), (.20, .09, .010), 'metal', (.35, .35, .35), b=.003, gloss=.5); a.goods.tube(curve([(-.075, lid * .64, z - .014), (-.075, lid * .60, z - .022), (0, lid * .585, z - .024), (.075, lid * .60, z - .022), (.075, lid * .64, z - .014)], .02), .009, 8, 'plast', DARK, gloss=.3)
    card(a.goods, 'signs', f'tag{seed % 8}', (w * .16, lid * .42, -d / 2 + .0005), .15); card(a.ink, 'ink', ['s0', 's1', 'h14', 'h10', 'h9'][seed % 5], (-w * .12, lid * .74, -d / 2 + .0005), min(.36, w * .4), tint=(.05, .05, .06), gloss=.1)
    card(a.ink, 'dirt', 'd12', (0, h - .0005, 0), w * .8, n=(0, 1, 0), right=(1, 0, 0), tint=(.75, .75, .75), h=d * .8, lift=.001)

PINK, PALE = (.44, .235, .165), (.54, .535, .51)  # the shaft is the pink wall on every deck: whoever is lost looks for it
def frame_(a, w, h, r, z0, z1, out=.13, tint=GREEN, face=None, lip=True):
    """The frame of a hatch: a passage with round corners from z0 (toward the viewer) to z1, a flange on the viewer's side, a red seal and screws. x and y from the middle of the opening"""
    g = a.room; A = outline(w, h, r, 6); n = len(A); i = np.arange(n); j = (i + 1) % n; e = A - np.clip(A, [-w / 2 + r, -h / 2 + r], [w / 2 - r, h / 2 - r]); d = -np.c_[unit(e), np.zeros(n)]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))]; T = np.concatenate([np.stack([i[:-1], i[:-1] + 1, n + i[:-1] + 1], 1), np.stack([i[:-1], n + i[:-1] + 1, n + i[:-1]], 1), [[n - 1, 0, n], [n - 1, n, 2 * n - 1]]]); g.put(np.concatenate([np.c_[A, np.full(n, z0)], np.c_[A, np.full(n, z1)]]), np.tile(d, (2, 1)), np.concatenate([np.c_[L, np.zeros(n)], np.c_[L, np.full(n, z1 - z0)]]), T, 'paint', PALE, gloss=.4, snow=.45)
    plate(g, (0, 0, z0 + .03), w + 2 * out, h + 2 * out, t=.045, r=r + out, b=.008, tint=tint, gloss=.4, hole=(w, h, r), seg=6, snow=.4)
    if lip: B = outline(w + .07, h + .07, r + .035, 6); a.goods.tube(np.c_[np.r_[B, B[:1]], np.full(n + 1, z0 - .016)], .009, 6, 'rubber', (.42, .05, .03), gloss=.35, caps=False)
    B = outline(w + out * 1.35, h + out * 1.35, r + out * .67, 5); K = [B[q] + (B[(q + 1) % len(B)] - B[q]) * f for q in range(len(B)) for f in ([0] if np.linalg.norm(B[(q + 1) % len(B)] - B[q]) < .3 else np.linspace(0, 1, 8)[:-1])]; bolts(a.goods, [(x, y, z0 - .015) for x, y in K], r=.010, h=.005)
def door(a, name='shaft', deck=2, y0=0.):
    """The way to the shaft: a hatch that stands open. Built on side 0, looking from the ring toward the shaft (toward -z), so everything is turned round once"""
    D = P['door']; w, h = D['hw'] * 2, D['h']; IN = P['shaft']['in']
    with a.at((0, y0, OUT), ay=math.pi):  # now -z looks out into the ring
        with a.at((0, h / 2, 0)): frame_(a, w, h, .24, -.05, OUT - IN + .02, tint=GREEN)
        card(a.goods, 'signs', name, (0, h + .36, -.012), 1.05, h=.255, gloss=.3, tint=(.85, .85, .85)); lamp(a, (0, h + .60, -.20), .9, 150., (1., .80, .55), w=.10, down=(0, -.92, .38)); [a.goods.beam((x, h + .60, -.17), (x, h + .66, .02), .02, .02, 'metal', STEEL, gloss=.5) for x in (-.35, .35)]
def core(a, i, y, h, deck=2):
    """The outside of the shaft, as one sees it from a deck"""
    q = np.random.default_rng(260 + i + deck * 20); g = a.room; w = 2 * INNER
    with a.at((0, y, 0), ay=i * T30):
        with a.at((0, 0, OUT), ay=math.pi):
            for r, (y0, y1) in enumerate([(.15, 2.385), (2.42, 4.70), (4.74, h - .1)] if h > 4 else [(.15, h - .05)]):
                if i == 0 and r == 0:  # beside and above the hatch
                    for s_ in (-1, 1): g.box((s_ * (w / 2 - .06), (y0 + y1) / 2, .02), (.10, y1 - y0, .04), 'paint', PINK, b=.004, gloss=.4)
                    g.box((0, (y1 + P['door']['h'] + .13) / 2, .03), (w - .2, y1 - P['door']['h'] - .13, .03), 'paint', PINK, b=.004, gloss=.4); continue
                t = shade(PINK if r == 0 or h < 4 else (.47, .345, .275) if r == 1 else PALE, .02); plate(g, (0, (y0 + y1) / 2, .02), w - .05, y1 - y0, t=.03, r=.05, tint=t, snow=.2 + .1 * q.random()); m = np.linspace(y0 + .06, y1 - .06, 8); bolts(a.goods, [(s_ * (w / 2 - .075), e, -.010) for s_ in (-1, 1) for e in m] + [(e, k, -.010) for k in (y0 + .05, y1 - .05) for e in (-.45, 0, .45)])
            g.box((0, .07, .02), (w, .14, .08), 'rubber', DARK, b=.008, gloss=.25, skip='y')
            if h > 4: [g.box((0, k, .02), (w, .03, .05), 'paint', GRAY, b=.004, gloss=.4) for k in (2.402, 4.72)]
        with a.at((0, 0, 0), ay=T30 / 2): z = OUT / math.cos(math.pi / 12); a.room.box((0, h / 2, z - .01), (.13, h, .06), 'paint', GREEN, b=.008, gloss=.38, skip='yY', snow=.35); bolts(a.goods, [(0, k, z + .02) for k in np.arange(.15, h, .3)], n=(0, 0, 1), r=.008)
def bulkhead(a, s, deck='hold', hatch=True):
    """The wall at the end of the ring, with a hatch that is closed, or with none"""
    K = DECK[deck]; y, h = K['y'], K['h']; n = P['rooms'][deck]['n']; q = np.random.default_rng(300 + s); b = s * (n + .5) * T30; g = a.room; x0, x1 = OUT - .05, HULL + .2; L = x1 - x0
    # x runs from the shaft to the hull, and -z looks back into the room
    M = np.eye(4); d = np.array([math.sin(b), 0, math.cos(b)]); back = np.array([-math.cos(b), 0, math.sin(b)]) * s; M[:3, 0] = d; M[:3, 1] = (0, 1, 0); M[:3, 2] = -back; M[1, 3] = y; M[:3, 0] *= 1
    if np.linalg.det(M[:3, :3]) < 0: M[:3, 0] = -d; flip = -1
    else: flip = 1
    with geo._In(a.room, M):
        X = lambda x: flip * x; hx = 8.1; hw, hh = 1.7, 2.0; R = (-1, 0, 0)
        g.box((X((x0 + x1) / 2), h / 2, .10), (L, h, .02), 'paint', (.16, .165, .14), b=0, skip='xXyYZ')
        cols = [(x0, 5.6), (5.6, 7.05), (7.05, 9.15), (9.15, 10.6), (10.6, x1)]; rows = [(.15, 2.385), (2.46, 4.68), (4.76, 6.9)] if h > 4 else [(.15, h - .06)]
        for u, v in cols:
            for r, (y0, y1) in enumerate(rows):
                w = v - u - .02; c = (X((u + v) / 2), (y0 + y1) / 2, .045); hole = (hw + .3, 1.95, .3) if hatch and u == 7.05 and r == 0 else None
                if r == 2: blanket(a, min(X(u), X(v)) + .02, max(X(u), X(v)) - .02, y0, y1, .09, seed=int(u * 10) + 400 + s, gx=.5); continue
                plate(g, c, w, y1 - y0, t=.03, r=.05, tint=shade(WHITE, .02), snow=.2, hole=hole); bolts(a.goods, [(c[0] + sx * (w / 2 - .04), c[1] + e, .014) for sx in (-1, 1) for e in np.linspace(-(y1 - y0) / 2 + .05, (y1 - y0) / 2 - .05, 7)])
        for k in ([2.42, 4.72] if h > 4 else []): g.box((X((x0 + x1) / 2), k, .02), (L, .07, .08), 'paint', GRAY, b=.008, gloss=.4)
        g.box((X((x0 + x1) / 2), .07, .03), (L, .14, .07), 'rubber', DARK, b=.008, gloss=.25, skip='y')
        if not hatch: return
        with a.at((X(hx), 1.16, 0)):
            frame_(a, hw, hh, .32, -.02, .12, out=.15); plate(g, (0, 0, .085), hw - .03, hh - .03, t=.05, r=.31, b=.02, tint=(.55, .56, .55), gloss=.42, seg=6, snow=.35); plate(g, (0, 0, .045), hw - .42, hh - .42, t=.03, r=.2, b=.012, tint=(.50, .51, .50), gloss=.42, snow=.35)
            for e in (-1, 1): [g.box((e * .30, k, -.002), (.06, .9, .035), 'paint', (.50, .51, .50), b=.008, gloss=.42) for k in (0,)]
            t = np.linspace(0, 2 * math.pi, 29); a.goods.tube(np.stack([.0 + .16 * np.cos(t), .16 * np.sin(t), np.full(29, -.055)], 1), .013, 8, 'paint', (.62, .42, .05), gloss=.5, caps=False); [a.goods.beam((0, 0, -.05), (.155 * math.cos(q_), .155 * math.sin(q_), -.055), .018, .012, 'paint', (.62, .42, .05), gloss=.5) for q_ in (.5, 2.6, 4.7)]; a.goods.tube([(0, 0, .02), (0, 0, -.065)], .03, 14, 'metal', STEEL, gloss=.55)
            card(a.goods, 'signs', 'caution', (.45, .72, .014), .22); card(a.goods, 'signs', 'list3', (-.48, .55, .014), .17)
            if deck == 'hold': porthole(a.goods)
            else: a.goods.tube([(0, .62, .02), (0, .62, -.004)], .12, 26, 'metal', STEEL, gloss=.55); a.goods.tube([(0, .62, -.002), (0, .62, -.008)], .095, 24, 'plast', (.012, .014, .02), gloss=.95)
        for e in (-1, 1): rail(a, (X(hx) + e * 1.17, .75, .012), (X(hx) + e * 1.17, 1.85, .012))
        rail(a, (X(9.55), 1.15, .012), (X(11.3), 1.15, .012)) if flip > 0 else rail(a, (X(11.3), 1.15, .012), (X(9.55), 1.15, .012))
        if deck == 'hold': card(a.goods, 'signs', 'air' if s > 0 else 'keep', (X(hx), 2.60 + .16, .013), .95); card(a.ink, 'ink', 'KITTIWAKE' if s < 0 else 'n2', (X(8.1 if s < 0 else 5.0), 3.72, .014), 3.4 if s < 0 else .85, tint=(.055, .13, .27) if s < 0 else (.07, .07, .08), gloss=.3)
        cables(a.goods, [(X(10.9), 6.8, 0), (X(10.85), 5, -.01), (X(10.95), 3.2, 0), (X(10.9), 1.5, 0), (X(10.9), .1, 0)], n=6, wide=.025, seed=77 + s)
def porthole(g):
    """The round window in a hatch, seen from the middle of the hatch. Somebody has to be able to look through it (lock.js knows where it is and how wide)"""
    y, r = .555, .185; t = np.linspace(0, 2 * math.pi, 41); ring = lambda q, z: np.stack([q * np.cos(t), y + q * np.sin(t), 0 * t + z], 1); g.tube(ring(r + .014, -.004), .016, 10, 'metal', STEEL, gloss=.55, caps=False); g.tube(ring(r - .001, -.001), .006, 8, 'rubber', DARK, gloss=.25, caps=False); bolts(g, [(math.cos(q) * (r + .014), y + math.sin(q) * (r + .014), -.019) for q in np.linspace(0, 2 * math.pi, 9)[:-1] + .2], r=.006)
    g.tube([(0, y, .016), (0, y, .004)], r, 40, 'plast', (.012, .014, .02), gloss=.95)
def container(a, s, seed):
    """An aluminum box like the ones that go into aircraft: frame, riveted skin, a door with a bar, and room for a fork underneath"""
    w, h, d = s; q = np.random.default_rng(seed); g = a.room; skin = [(.54, .54, .52), (.42, .425, .42), (.17, .25, .28), (.48, .455, .38), (.50, .19, .045), (.54, .54, .52)][seed % 6]; lay = 'metal' if seed % 6 == 1 else 'paint'; e = .06; F = (.42, .425, .42)
    g.box((0, h / 2 + .05, 0), (w - .05, h - .14, d - .05), lay, skin, b=.01, gloss=.42, skip='y', snow=.5)
    for sx in (-1, 1):
        for sz in (-1, 1): g.box((sx * (w - e) / 2, h / 2, sz * (d - e) / 2), (e, h, e), 'metal', F, b=.008, gloss=.5, skip='yY')
        for y in (h - e / 2, .15): g.box((sx * (w - e) / 2, y, 0), (e, e, d), 'metal', F, b=.008, gloss=.5)
        for sz in (-1, 1): g.box((sx * w * .36, .06, sz * (d / 2 - .05)), (w * .24, .12, .08), 'metal', F, b=.006, gloss=.45); [a.goods.box((sx * (w / 2 - .055), y, sz * (d / 2 - .055)), (.12, .12, .12), 'metal', STEEL, b=.012, gloss=.55) for y in (.06, h - .058)]
    for sz in (-1, 1):
        for y in (h - e / 2, .15): g.box((0, y, sz * (d - e) / 2), (w, e, e), 'metal', F, b=.008, gloss=.5)
        g.box((0, .06, sz * (d / 2 - .05)), (w * .2, .12, .08), 'metal', F, b=.006, gloss=.45)
    g.box((0, .025, 0), (w, .05, d), 'metal', F, b=.006, gloss=.45); z = -d / 2 + .024
    for f, (L, D_) in enumerate(((w, d), (d, w), (d, w), (w, d))):
        with a.at((0, 0, 0), ay=[0, math.pi / 2, -math.pi / 2, math.pi][f]):
            zf = -D_ / 2 + .024
            if f: [g.box((x, h / 2 + .06, zf - .004), (.05, h - .32, .022), lay, skin, b=.008, gloss=.42) for x in np.linspace(-L / 2, L / 2, 6)[1:-1]]; bolts(a.goods, [(x + k * .017, y, zf - .015) for x in np.linspace(-L / 2, L / 2, 6)[1:-1] for k in (-1, 1) for y in np.arange(.28, h - .15, .12)], r=.0055, h=.003, tint=skin)
    for sx in (-1, 1): plate(g, (sx * w * .235, h / 2 + .06, z), w * .455, h - .34, t=.026, r=.03, tint=tuple(np.array(skin) * .97), layer=lay, snow=.5, gloss=.42); a.goods.tube([(sx * .10, .22, z - .05), (sx * .10, h - .12, z - .05)], .016, 10, 'metal', STEEL, gloss=.6); [a.goods.box((sx * .10, y, z - .035), (.09, .06, .035), 'metal', STEEL, b=.006, gloss=.5) for y in (.32, h * .5, h - .22)]; a.goods.beam((sx * .10, h * .44, z - .06), (sx * .36, h * .42, z - .058), .035, .014, 'metal', (.55, .12, .06), gloss=.5); [a.goods.tube([(sx * (w / 2 - .055), y - .05, z - .03), (sx * (w / 2 - .055), y + .05, z - .03)], .017, 8, 'metal', STEEL, gloss=.5) for y in (.4, h * .5, h - .4)]
    k = seed % 4; card(a.ink, 'ink', f'k{k}', (-w * .235, h * .80, z - .026), .60, tint=(.05, .05, .055) if lay == 'metal' or skin[0] > .45 else (.75, .75, .72), gloss=.2); card(a.goods, 'signs', f'tag{seed % 8}', (w * .30, h * .56, z - .026), .20); card(a.goods, 'signs', f'list{seed % 4}', (w * .14, h * .63, z - .026), .20); card(a.ink, 'ink', 's1', (w * .24, h * .84, z - .026), .42, tint=(.05, .05, .055), gloss=.2)
    for f in (1, 2):
        with a.at((0, 0, 0), ay=[0, math.pi / 2, -math.pi / 2][f]): card(a.ink, 'ink', f'k{k}', (0, h * .72, -w / 2 + .008), .85, tint=(.05, .05, .055) if skin[0] > .45 else (.75, .75, .72), gloss=.2); card(a.ink, 'dirt', 'd4', (.2, h * .35, -w / 2 + .008), 1.1, tint=(.09, .08, .07), h=.7, lift=.002)
    for x in (-w * .30, w * .30): t = [(x, .06, -d / 2 - .022), (x, h * .5, -d / 2 - .024), (x, h - .02, -d / 2 - .022), (x, h + .008, -d / 2 + .02), (x, h + .010, 0), (x, h + .008, d / 2 - .02), (x, h - .02, d / 2 + .02), (x, .06, d / 2 + .02)]; strip(a.goods, t, [(0, 0, -1), (0, 0, -1), (0, .5, -1), (0, 1, -.4), (0, 1, 0), (0, 1, .4), (0, 0, 1), (0, 0, 1)], .05, tint=(.62, .30, .03), both=False); a.goods.box((x, h * .46, -d / 2 - .04), (.075, .16, .035), 'metal', STEEL, b=.006, gloss=.55); a.goods.box((x, h * .50, -d / 2 - .06), (.05, .11, .015), 'metal', (.4, .4, .4), b=.004, gloss=.55)
def pallet(a, s, seed):
    """Things on a base plate under a net"""
    w, h, d = s; q = np.random.default_rng(seed); g = a.room; g.box((0, .085, 0), (w, .05, d), 'plast', (.12, .13, .14), b=.01, gloss=.35, skip='y'); [g.box((x, .03, 0), (.14, .06, d - .04), 'plast', (.12, .13, .14), b=.008, gloss=.3, skip='y') for x in (-w / 2 + .1, 0, w / 2 - .1)]
    y = .11; n = 2 if h > 1 else 1; hh = (h - y - .04) / n
    for lv in range(n):
        for ix, x in enumerate((-w / 4, w / 4)):
            for iz, z in enumerate((-d / 4, d / 4)):
                if (ix + iz + lv + seed) % 3 == 0: tote(a, (x, y + lv * hh, z), (w / 2 - .05, hh * .97, d / 2 - .05), q)
                else: bag(a, (x, y + lv * hh, z), (w / 2 - .05, hh * (1. if lv == n - 1 else .99), d / 2 - .04), seed=int(q.integers(1e6)), name=f'h{int(q.integers(16))}' if q.random() < .7 else None, fat=.03)
    over(a, (0, y - .03, 0), (w + .07, h - y + .09, d + .07), n=(8, 5 if h > 1 else 3, 6), seed=seed)
def over(a, c, s, n=(8, 5, 6), seed=0, tint=(.09, .12, .19), k=9., w=.020):
    """A net thrown over something and tied down at the foot"""
    H_ = np.array(s) / 2; q = np.random.default_rng(seed); ph = q.random(6) * 6.28
    def f(p): r = (np.abs(p) ** k).sum(-1, keepdims=True) ** (1 / k); u = p / r; x = u * H_; return x * (1 + .012 * np.sin(x[..., 0:1] * 11 + ph[0]) * np.sin(x[..., 1:2] * 9 + ph[1]) + .010 * np.sin(x[..., 2:3] * 12 + ph[2]))
    def loop(axis, at):
        t = np.linspace(0, 2 * math.pi, 61) + math.pi / 2; cc, ss = np.cos(t), np.sin(t); m = np.maximum(np.abs(cc), np.abs(ss)); cc, ss = cc / m, ss / m; at = np.full_like(cc, at); p = np.stack([at, -ss, cc] if axis == 0 else [cc, at, ss] if axis == 1 else [cc, -ss, at], -1); x = f(p); e = p * 1.; e[:, axis] = 0; r = (np.abs(e) ** 6).sum(-1, keepdims=True) ** (1 / 6); N = unit(np.sign(e) * np.abs(e / r) ** 5)
        if axis != 1: keep = x[:, 1] > -H_[1] * .97; x, N = x[keep], N[keep]
        return x, N
    with a.at((c[0], c[1] + H_[1], c[2])):
        for ax in range(3):
            for u in np.linspace(-.92, .92, n[ax]) if ax != 1 else np.linspace(-.9, .80, n[1]): x, N = loop(ax, u); strip(a.goods, x + N * (.004 + .0025 * (ax == 1)), N, w * (1.6 if ax == 1 and u == -.9 else 1), tint=tint, both=False)
def bench(a, s, seed):
    """The workbench: a wooden top, drawers, a board with tools and a warm lamp"""
    w, h, d = s; q = np.random.default_rng(seed); g = a.room; g.box((0, h - .022, 0), (w, .044, d), 'ply', (.34, .20, .10), b=.006, gloss=.38, grain=0); g.box((0, h - .075, 0), (w - .04, .06, d - .06), 'paint', GRAY, b=.004, gloss=.4)
    for x in (-w / 2 + .06, w / 2 - .06): [g.box((x, (h - .1) / 2, z), (.07, h - .1, .07), 'paint', GRAY, b=.006, gloss=.4, skip='yY', snow=.5) for z in (-d / 2 + .08, d / 2 - .08)]; g.box((x, .22, 0), (.045, .045, d - .2), 'paint', GRAY, b=.005, gloss=.4)
    x0 = w / 2 - .50; g.box((x0, h - .46, .02), (.72, .70, d - .12), 'paint', (.20, .27, .33), b=.008, gloss=.42, snow=.4)
    for k, (y, hh) in enumerate(((h - .17, .10), (h - .30, .13), (h - .47, .17), (h - .67, .19))): plate(g, (x0, y, -d / 2 + .085), .68, hh - .012, t=.016, r=.012, tint=(.22, .30, .37), snow=.45); a.goods.box((x0, y + hh * .22, -d / 2 + .062), (.34, .018, .02), 'metal', STEEL, b=.004, gloss=.55); card(a.goods, 'signs', f'tag{k + 2}', (x0 - .25, y, -d / 2 + .069), .07)
    g.box((-.35, .24, .02), (w - 1.1, .02, d - .12), 'metal', (.4, .4, .4), b=.003, gloss=.45); tote(a, (-.95, .25, 0), (.52, .30, .56), q); tote(a, (-.36, .25, .02), (.52, .30, .56), q); bag(a, (.16, .25, .02), (.42, .34, .5), seed=9, straps=1)
    # the board: tools on hooks, each with its outline painted behind it
    zb = d / 2 - .045; g.box((0, h + .47, d / 2 - .02), (w, .92, .03), 'paint', (.30, .33, .32), b=.004, gloss=.35, snow=.2); [g.box((x, h + .47, zb + .012), (.012, .90, .03), 'metal', STEEL, b=.002, gloss=.5) for x in (-w / 2 + .01, w / 2 - .01)]; card(a.goods, 'signs', 'tools', (-w / 2 + .24, h + .86, zb + .008), .26); T = (.42, .42, .42)
    def spanner(x, y, L): a.goods.box((x, y, zb - .012), (.022 * L / .2, L, .008), 'metal', T, b=.003, gloss=.62); [a.goods.tube([(x, y + e * L / 2, zb - .017), (x, y + e * L / 2, zb - .006)], .024 * L / .2, 14, 'metal', T, gloss=.62) for e in (-1, 1)]; card(a.ink, 'dirt', 'line', (x, y, zb + .009), .055 * L / .2, h=L * 1.25, tint=(.10, .14, .20), snow=1.)
    for k in range(7): spanner(-w / 2 + .20 + k * .085, h + .52 - k * .006, .26 - k * .022)
    for k, c in enumerate(((.60, .08, .04), (.60, .08, .04), (.06, .06, .07), (.70, .42, .03))): x = -.42 + k * .085; a.goods.tube([(x, h + .64, zb - .02), (x, h + .53, zb - .02)], [.014, .017], 10, 'plast', c, gloss=.55); a.goods.tube([(x, h + .53, zb - .02), (x, h + .40 + k * .01, zb - .02)], .004, 6, 'metal', T, gloss=.65)
    for x in (.05, .22): a.goods.tube([(x, h + .36, zb - .02), (x, h + .64, zb - .02)], .013, 10, 'ply', (.45, .27, .12), gloss=.3); a.goods.box((x, h + .67, zb - .02), (.11, .035, .035), 'metal', (.25, .25, .26), b=.006, gloss=.55)
    t = np.linspace(0, 2 * math.pi, 33); [a.goods.tube(np.stack([x + r * np.cos(t), h + .60 + r * np.sin(t), zb - .016 - .010 * k + 0 * t], 1), .006, 6, 'rubber', c, gloss=.35, caps=False) for x, r, c in ((.52, .10, ORANGE), (.86, .11, (.05, .05, .055))) for k in range(4)]; [a.goods.tube([(x, h + .70, zb + .01), (x, h + .70, zb - .05)], .007, 8, 'metal', T, gloss=.6) for x in (.52, .86)]
    for k in range(6): a.goods.box((.45 + k * .13, h + .30, zb - .05), (.115, .09, .11), 'plast', [(.60, .30, .03), (.10, .17, .32)][k % 2], b=.008, gloss=.4)
    lamp(a, (-.1, h + 1.02, zb - .20), 1.3, 95., (1., .74, .44), w=.09, down=(0, -.96, .27)); [a.goods.beam((x, h + 1.05, zb - .18), (x, h + .90, zb), .02, .012, 'metal', STEEL, gloss=.5) for x in (-.6, .4)]
    a.goods.box((w / 2 - .28, h + .06, -.12), (.14, .10, .20), 'paint', (.10, .16, .24), b=.012, gloss=.45); a.goods.box((w / 2 - .28, h + .13, -.21), (.15, .06, .03), 'metal', T, b=.004, gloss=.5); a.goods.box((w / 2 - .28, h + .13, -.14), (.15, .06, .03), 'metal', T, b=.004, gloss=.5); a.goods.tube([(w / 2 - .28, h + .09, -.22), (w / 2 - .28, h + .09, -.36)], .011, 8, 'metal', T, gloss=.6); a.goods.tube([(w / 2 - .37, h + .09, -.35), (w / 2 - .19, h + .09, -.35)], .007, 8, 'metal', T, gloss=.6)
    card(a.goods, 'signs', 'list1', (-w * .18, h, -.10), .20, n=(0, 1, 0), right=(-.95, 0, .3)); card(a.ink, 'dirt', 'd3', (.25, h, -.16), .10, n=(0, 1, 0), right=(1, 0, 0), tint=(.07, .04, .02), h=.10); card(a.ink, 'dirt', 'd4', (-.2, h, -.05), 1.4, n=(0, 1, 0), right=(1, 0, 0), tint=(.07, .045, .03), h=.6)
def chest(a, s, seed):
    """A tool chest on wheels"""
    w, h, d = s; g = a.room; t = (.36, .045, .035); g.box((0, (h + .10) / 2, 0), (w - .02, h - .12, d - .03), 'paint', t, b=.012, gloss=.55, snow=.4); g.box((0, h - .02, 0), (w, .04, d), 'rubber', DARK, b=.012, gloss=.25)
    for k, (y, hh) in enumerate(zip((.23, .43, .59, .72, .84, .94), (.22, .17, .14, .11, .10, .09))): plate(g, (0, y, -d / 2 + .018), w - .07, hh - .012, t=.018, r=.01, tint=t, gloss=.55, snow=.45); a.goods.box((0, y + hh * .25, -d / 2 - .010), (w - .16, .016, .02), 'metal', STEEL, b=.004, gloss=.65)
    for sx in (-1, 1): [a.goods.tube([(sx * (w / 2 - .1) - .018, .045, z), (sx * (w / 2 - .1) + .018, .045, z)], .045, 18, 'rubber', DARK, gloss=.3) for z in (-d / 2 + .1, d / 2 - .1)]
    card(a.goods, 'signs', 'tag5', (w * .22, .43, -d / 2 - .001), .10); card(a.ink, 'ink', 'h12', (-w * .12, .23, -d / 2 - .001), .30, tint=(.75, .74, .70))
def bottles(a, s, seed):
    """Bottles of gas in a rack, held by two belts"""
    w, h, d = s; g = a.room; n = 5; r = min(.135, w / n / 2 - .01); C_ = [(.10, .32, .17), (.10, .32, .17), (.62, .62, .60), (.62, .62, .60), (.05, .05, .055)]; g.box((0, .03, 0), (w, .06, d), 'paint', GRAY, b=.006, gloss=.4, skip='y')
    for k in range(n):
        x = -w / 2 + (k + .5) * w / n; prof = [(.001, .06), (r * .96, .06), (r, .09), (r, h - .36)] + [(r * math.cos(t) + .0 * t, h - .36 + .13 * math.sin(t)) for t in np.linspace(.2, 1.25, 6)] + [(.034, h - .225), (.034, h - .16)]
        with a.at((x, 0, -.02)): a.goods.lathe(prof, 26, 'paint', C_[k], gloss=.55, snow=.3); a.goods.box((0, h - .13, 0), (.05, .07, .05), 'metal', (.45, .36, .16), b=.006, gloss=.6); a.goods.tube([(0, h - .13, 0), (0, h - .13, -.07)], .014, 10, 'metal', (.45, .36, .16), gloss=.6); a.goods.tube([(0, h - .09, 0), (0, h - .055, 0)], .036, 14, 'paint', (.05, .05, .055), gloss=.4); card(a.goods, 'signs', 'o2' if k < 2 else 'n2', (0, h * .62, -r - .001), .13)
    for y in (.45, .98): g.box((0, y, d / 2 - .05), (w, .07, .04), 'paint', GRAY, b=.006, gloss=.4, snow=.3); x = np.linspace(-w / 2, w / 2, 41); z = -.02 - r * np.sqrt(np.clip(1 - ((((x + w / 2) / (w / n)) % 1 - .5) * w / n / r) ** 2 * .8, .35, 1)) - .006; strip(a.goods, np.stack([x, np.full(41, y + .05), z], 1), (0, 0, -1), .045, tint=(.62, .30, .03))
    for x in (-w / 2 + .02, w / 2 - .02): g.box((x, .60, d / 2 - .05), (.05, 1.2, .05), 'paint', GRAY, b=.006, gloss=.4, skip='y')
    card(a.goods, 'signs', 'press', (0, 1.32, d / 2 - .06), .26)
def carton(a, s, seed, down=False):
    """An open cardboard box: walls with an edge one can see, four flaps that stand out. down: they are folded back against its sides"""
    w, h, d = s; q = np.random.default_rng(seed); g = a.goods; t = .008; T = shade((.36, .225, .115), .06); IN = tuple(np.minimum(np.array(T) * 1.30, 1)); m = lambda l: max(3, round(l / .07))
    for sx in (-1, 1): g.box((sx * (w - t) / 2, h / 2, 0), (t, h, d), 'card', T, b=.0015, gloss=.12, skip='X' if sx < 0 else 'x')
    for sz in (-1, 1): g.box((0, h / 2, sz * (d - t) / 2), (w - 2 * t, h, t), 'card', T, b=.0015, gloss=.12, skip='Z' if sz < 0 else 'z')
    # the inside has many corners, so that the light can run down into it
    x, z = w / 2 - t, d / 2 - t; [flat(g, (sx * x, .010, -z), (0, 0, 2 * z), (0, h - .012, 0), (-sx, 0, 0), m(d), m(h), 'card', IN, gloss=.1) for sx in (-1, 1)]; [flat(g, (-x, .010, sz * z), (2 * x, 0, 0), (0, h - .012, 0), (0, 0, -sz), m(w), m(h), 'card', IN, gloss=.1) for sz in (-1, 1)]
    for s_ in (-1, 1): flat(g, (-x, .011, 0 if s_ > 0 else -z), (2 * x, 0, 0), (0, .0015, z), (0, 1, 0), m(w), m(d / 2), 'card', IN, gloss=.1)
    strip(g, [(e, .0125, 0) for e in np.linspace(-x, x, 6)], (0, 1, 0), .05, layer='plast', tint=(.50, .38, .22), gloss=.6, both=False, t=.0008)
    for k, (L, D_) in enumerate(((w, d), (d, w), (w, d), (d, w))):
        with a.at((0, h, 0), ay=k * math.pi / 2):
            f = min(D_ * .48, .26); tl = q.uniform(.25, 1.25); tl = q.uniform(-1.50, -1.42) if down else tl
            with a.at((0, 0, -D_ / 2 + .003), ax=-(math.pi / 2 - tl) * 1.): g.box((0, .002, -f / 2 * 0 - 0), (.001, .001, .001), 'card', T, b=0); g.box((0, f / 2, 0), (L - .012, f, .005), 'card', T, b=.001, gloss=.12)
    card(a.ink, 'ink', ['s0', 'h10', 'h8', 'h9', 'h11', 'h14', 's0'][seed % 7], (0, h * .55, -d / 2), min(w * .55, .32), tint=(.07, .05, .04), gloss=0); card(a.goods, 'signs', f'tag{seed % 8}', (w * .26, h * .28, -d / 2), min(.10, w * .25)); strip(a.goods, [(0, .02, -d / 2 - .001), (0, h * .4, -d / 2 - .001)], (0, 0, -1), .045, layer='plast', tint=(.50, .38, .22), gloss=.6, both=False)
def shuttle(a, s, seed, flies=False):
    """The small boat that goes outside: a white hull of panels on a cradle, tied to the deck with straps. x runs from its tail to its nose. flies: out there, without cradle, straps and covers, and it is the other one of the two"""
    q = np.random.default_rng(seed); g = a.room; cy, B, HH = 1.36, 1.0, .82; X = np.r_[-2.42, -2.36, -2.24, -2.05, np.linspace(1.0, 2.5, 40)]; f_ = np.clip((np.linspace(1.0, 2.5, 40) - 1.0) / 1.5, 0, 1); n_ = np.maximum(1 - f_ ** 2.3, 0) ** (1 / 2.1); Wd = np.r_[.74, .84, .95, 1., np.maximum(n_, .004)]; Ht = np.r_[.60, .72, .92, 1., np.maximum(n_, .004)]; Lo = np.r_[0, 0, 0, 0, -.13 * f_ ** 2]
    def hull(x, th, out=0.):
        w, h, l = np.interp(x, X, Wd) * B, np.interp(x, X, Ht) * HH, np.interp(x, X, Lo); c, sn = np.cos(th), np.sin(th); m_ = 3.4 - 1.4 * np.clip((x - 1.2) / 1.2, 0, 1); k = (np.abs(c) ** m_ + np.abs(sn) ** m_) ** (-1 / m_); return np.stack([x + 0 * th, cy + l + (h + out) * k * sn, (w + out) * k * c], -1)
    g.sheet(lambda u, v: tuple(np.moveaxis(hull(-2.42 + u * 4.92, v * 2 * math.pi, -.022), -1, 0)), 26, 40, 'paint', (.05, .052, .055), gloss=.2)
    xs = [-2.42, -1.72, -1.06, -.04, 1.15, 1.78, 2.28]; ts = np.radians([-58, -26, 26, 58, 122, 154, 206, 238, 302])
    for i, (x0, x1) in enumerate(zip(xs, xs[1:])):
        for j, (t0, t1) in enumerate(zip(ts, ts[1:])):
            low = j == 7; lat = j in (1, 5); t = shade((.17, .175, .18) if low else WHITE if q.random() < .8 else OLD, .03); e = .006
            if i > 3 and j == 2: t = (.035, .036, .038)  # dull black between the windows, against the glare
            f = lambda u, v, x0=x0, x1=x1, t0=t0, t1=t1: tuple(np.moveaxis(hull(x0 + e + u * (x1 - x0 - 2 * e), t0 + .006 + v * (t1 - t0 - .012)), -1, 0)); g.sheet(f, max(4, round((x1 - x0) / .06)), max(4, round(abs(t1 - t0) / .07)), 'paint', t, gloss=.46 if not low else .3, snow=.32 if not low else .5)
            if i < 5: P = [hull(np.array(x), np.array(y), .001) for x in (x0 + .035, x1 - .035) for y in np.linspace(t0 + .04, t1 - .04, 6)] + [hull(np.array(x), np.array(y), .001) for x in np.linspace(x0 + .035, x1 - .035, 7)[1:-1] for y in (t0 + .035, t1 - .035)]; [bolts(a.goods, [p_], n=(0, p_[1] - cy, p_[2] * 1.2), r=.008, h=.0025) for p_ in P if not low]
    g.sheet(lambda u, v: tuple(np.moveaxis(hull(2.288 + (1 - (1 - u) ** 2) * .211, v * 2 * math.pi, .0), -1, 0)), 12, 56, 'paint', shade(WHITE, .02), gloss=.46, snow=.3); c_ = hull(np.array(2.47), np.array(-math.pi / 2)); a.goods.tube([(2.42, cy - .13, 0), (2.535, cy - .13, 0)], [.10, .085], 26, 'metal', STEEL, gloss=.55); a.goods.tube([(2.53, cy - .13, 0), (2.540, cy - .13, 0)], .066, 24, 'plast', (.35, .36, .36), gloss=.97)  # its lamp
    def pane(x0, t0, rx, rt, tint=(.010, .012, .016)):  # glass with a frame, lying in the hull
        f = lambda u, v: tuple(np.moveaxis(hull(x0 + rx * u * np.sign(np.cos(v * 2 * math.pi)) * np.abs(np.cos(v * 2 * math.pi)) ** .55, t0 + rt * u * np.sign(np.sin(v * 2 * math.pi)) * np.abs(np.sin(v * 2 * math.pi)) ** .55, .004), -1, 0)); a.goods.sheet(f, 5, 36, 'plast', tint, gloss=.97)
        v = np.linspace(0, 1, 49); C = np.stack(f(np.full(49, 1.02), v), -1); a.goods.tube(C, .016, 8, 'rubber', DARK, gloss=.35, caps=False); C = np.stack(f(np.full(49, 1.10), v), -1); a.goods.tube(C, .010, 8, 'metal', STEEL, gloss=.55, caps=False)
    for sg in (-1, 1): pane(1.80, math.pi / 2 + sg * .60, .29, .25); pane(1.76, math.pi / 2 + sg * 1.40, .20, .24)
    # the tail: the ring it docks with, and two small engines under red covers
    with a.at((-2.42, cy, 0), ay=math.pi / 2):
        g.box((0, 0, .05), (1.30, 1.06, .08), 'paint', GRAY, b=.03, gloss=.4); t = np.linspace(0, 2 * math.pi, 41)
        for R_, r_, z, c, l in ((.44, .035, -.02, (.42, .42, .41), 'metal'), (.37, .018, -.045, DARK, 'rubber')): a.goods.tube(np.stack([R_ * np.cos(t), R_ * np.sin(t) + .06, np.full(41, z)], 1), r_, 10, l, c, gloss=.5, caps=False)
        a.goods.tube([(0, .06, .03), (0, .06, -.012)], .36, 36, 'paint', (.40, .41, .40), gloss=.42); a.goods.tube([(0, .06, -.01), (0, .06, -.05)], .05, 16, 'metal', STEEL, gloss=.55); [a.goods.beam((0, .06, -.045), (.26 * math.cos(b), .06 + .26 * math.sin(b), -.03), .03, .014, 'paint', (.50, .32, .04), gloss=.5) for b in (.5, 2.6, 4.7)]
    if flies: [(a.goods.tube([(-2.36, .92, sg * .52), (-2.50, .90, sg * .53), (-2.62, .895, sg * .535)], [.07, .10, .15], 22, 'metal', (.30, .30, .29), gloss=.5, caps=False), a.goods.tube([(-2.44, .90, sg * .53), (-2.45, .90, sg * .53)], .085, 18, 'rubber', (.02, .02, .02))) for sg in (-1, 1)]
    for sg in () if flies else (-1, 1): a.goods.tube([(-2.36, .92, sg * .52), (-2.52, .90, sg * .53), (-2.60, .895, sg * .535)], [.10, .15, .155], 22, 'cloth', (.50, .07, .035), gloss=.15); strip(a.goods, [(-2.62, .93, sg * .535), (-2.625, .80, sg * .54), (-2.61, .66, sg * .55), (-2.63, .52, sg * .545)], (-1, 0, 0), .05, tint=(.50, .07, .035))
    # the hatch on the side that looks into the hold, and rails all round to hold on to
    for sg, x in ((-1, -.55),):
        with a.at((x, cy + .02, -B - .004)):
            frame_(a, .74, 1.02, .2, -.035, .05, out=.085, tint=(.40, .41, .40)); plate(g, (0, 0, .03), .72, 1.0, t=.04, r=.19, b=.014, tint=shade(WHITE), gloss=.45, seg=6, snow=.35); a.goods.tube([(0, .25, 0), (0, .25, -.024)], .135, 28, 'metal', STEEL, gloss=.55); a.goods.tube([(0, .25, -.022), (0, .25, -.028)], .105, 26, 'plast', (.010, .012, .016), gloss=.97); a.goods.beam((-.17, -.10, -.035), (.17, -.10, -.035), .035, .02, 'paint', (.50, .32, .04), gloss=.5); [a.goods.beam((e_ * .15, -.10, 0), (e_ * .15, -.10, -.03), .025, .025, 'metal', STEEL, gloss=.55) for e_ in (-1, 1)]; card(a.ink, 'ink', 's3', (0, -.24, -.012), .26, tint=(.35, .05, .03), gloss=.2); card(a.goods, 'signs', 'press', (0, -.38, -.012), .17)
            for e_ in (-1, 1): rail(a, (e_ * .60, -.38, .004), (e_ * .60, .42, .004), lamp=False, off=.06)
    if flies: u, v, cw, ch = CELL['ink']['TERN']; CELL['ink']['TERN_'] = (u, v, cw * .735, ch); card(a.ink, 'ink', 'TERN_', (.674, cy + .16, -B - .006), .86 * .735, tint=(.055, .13, .27), gloss=.3, lift=.006); card(a.ink, 'ink', 'n1', (.20, cy + .16, -B - .006), .115, tint=(.055, .13, .27), gloss=.3, lift=.006)
    else: card(a.ink, 'ink', 'TERN', (.56, cy + .16, -B - .006), .86, tint=(.055, .13, .27), gloss=.3, lift=.006)
    card(a.ink, 'ink', 'n1' if flies else 'n2', (-1.95, cy + .02, -B - .006), .24, tint=(.055, .13, .27), gloss=.3, lift=.006); card(a.goods, 'signs', 'fire', (.30, cy - .30, -B - .004), .17, lift=.004); rail(a, (.15, cy + .55, -B + .06), (1.25, cy + .55, -B + .06), n=(0, .5, -1), lamp=False, off=.06)
    g.box((-.55, cy + HH + .025, 0), (2.7, .05, .56), 'coat', (.125, .137, .14), b=.01, gloss=.4, snow=.5); [rail(a, (-1.85, cy + HH + .005, sg * .37), (.75, cy + HH + .005, sg * .37), n=(0, 1, 0), lamp=False, off=.07) for sg in (-1, 1)]; a.goods.tube([(-1.62, cy + HH, 0), (-1.62, cy + HH + .12, 0)], [.075, .06], 18, 'paint', PALE, gloss=.45); card(a.ink, 'dirt', 'd2', (-.4, cy + HH + .05, 0), 1.0, n=(0, 1, 0), right=(1, 0, 0), tint=(.045, .042, .04), h=.5)
    for x in (-1.95, 1.32):  # small thrusters at the corners, each with a cap
        for sg in (-1, 1):
            for up in (-1, 1): c = hull(np.array(x), np.array(math.atan2(up * .72, sg * 1.)), .0); g.box(tuple(c), (.24, .17, .17), 'paint', GRAY, b=.03, gloss=.4); [a.goods.tube([c + np.array(d) * .08, c + np.array(d) * .15], [.028, .042], 14, 'plast', (.50, .07, .035), gloss=.4) for d in ((1, 0, 0), (-1, 0, 0), (0, up, 0))]
    for x in () if flies else (-1.5, 1.5):  # the cradle
        g.box((x, .10, 0), (.24, .16, 2.05), 'paint', GREEN, b=.012, gloss=.4, snow=.45); [g.box((x, .012, z), (.40, .024, .34), 'metal', (.40, .40, .39), b=.004, gloss=.5) for z in (-.84, .84)]; bolts(a.goods, [(x + i * .16, .024, z + k * .12) for i in (-1, 1) for k in (-1, 1) for z in (-.84, .84)], n=(0, 1, 0), r=.016, h=.008)
        for sg in (-1, 1): g.beam((x, .16, sg * .84), (x, .92, sg * 1.055), .16, .05, 'paint', GREEN, gloss=.4, snow=.45); g.beam((x, .17, sg * .30), (x, .56, sg * .62), .10, .05, 'paint', GREEN, gloss=.4, snow=.45)
        th = np.radians(np.linspace(188, 352, 30)); a.goods.tube(hull(np.full(30, x), th, .022), .03, 8, 'rubber', DARK, gloss=.3, caps=False)
        th = np.radians(np.linspace(8, 172, 44)); L_ = hull(np.full(44, x + .04), th, .006); d = hull(np.full(44, x + .04), th, .1) - L_; strip(a.goods, np.r_[[[x + .04, .74, 1.07]], L_, [[x + .04, .74, -1.07]]], np.r_[[[0, 0, 1]], unit(d), [[0, 0, -1]]], .062, tint=(.10, .22, .45), both=False); a.goods.box((x + .04, 1.02, -B - .035), (.085, .15, .035), 'metal', STEEL, b=.008, gloss=.55); a.goods.beam((x + .04, 1.02, -B - .05), (x + .04, 1.14, -B - .085), .05, .012, 'metal', STEEL, gloss=.55)
def wash(a, i):
    """Lamps on the rail between the two rows of cloth. The wall is brightest beside them"""
    with a.side(i, Y): [tube_lamp(a, (x, 4.76, HULL - .003), 1.3, 11.) for x in (-1.6, 1.6)]
MAKE = {'shuttle': shuttle, 'rack': rack, 'crate': lambda a, s, k: case(a, s, k), 'container': container, 'pallet': pallet, 'bench': bench, 'chest': chest, 'bottles': bottles, 'carton': carton}
def things(a, ids=None):
    for n, o in enumerate(ROOMS['hold'] + [dict(b, k='carton') for b in ROOMS['boxes']]):
        if (ids and o['id'] not in ids) or o['k'] not in MAKE: continue
        i, d, x = o['on']; b = i * T30; c = (math.sin(b) * d + math.cos(b) * x, Y + o.get('y', 0), math.cos(b) * d - math.sin(b) * x)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): MAKE[o['k']](a, o['size'], n + 5, **({'down': True} if o.get('flat') else {}))
def intercom(a):
    """On the pink wall beside the hatch, low enough for whoever cannot stand up"""
    with a.at((0, 0, 0), ay=T30):
        with a.at((0, .80, OUT), ay=math.pi):
            plate(a.room, (0, 0, -.008), .30, .40, t=.045, r=.03, b=.008, tint=(.30, .31, .305), gloss=.45, snow=.3); [a.goods.box((0, .10 + k * .016, -.055), (.17, .007, .006), 'plast', (.02, .02, .022), b=0) for k in range(5)]; a.goods.tube([(0, -.06, -.05), (0, -.06, -.064)], .062, 26, 'metal', STEEL, gloss=.6); a.goods.tube([(0, -.06, -.062), (0, -.06, -.078)], .046, 24, 'plast', (.62, .30, .03), gloss=.6, emit=1.)
            card(a.goods, 'signs', 'eng', (0, -.155, -.0535), .20); card(a.goods, 'signs', 'call', (0, .275, -.011), .30); cables(a.goods, [(.10, -.20, -.02), (.11, -.45, -.015), (.10, -.66, -.02)], n=1, r=.008, wide=.001, ties=9)
def free(a):
    """What hangs on the walls that nothing stands in front of"""
    with a.side(1, Y):
        z = HULL + .02; rail(a, (-1.9, 1.12, z), (.4, 1.12, z)); hose(a.goods, [(-3.0, 2.3, z - .10), (-2.2, 2.05, z - .12), (-1.2, 2.18, z - .12), (0, 2.02, z - .12), (1.2, 2.2, z - .12), (2.4, 2.05, z - .12), (3.1, 2.3, z - .1)], .075); [strip(a.goods, [(x - .0, 2.32, z - .01), (x, 2.25, z - .19), (x, 2.02, z - .21), (x, 1.93, z - .01)], [(0, .6, -1), (0, .2, -1), (0, -.2, -1), (0, -.7, -1)], .04, tint=(.10, .22, .45)) for x in (-2.2, 0, 1.8)]
        card(a.ink, 'ink', 'CARGO', (.1, 3.62, HULL + .035), 3.0, tint=(.055, .13, .27), gloss=.1, lift=.004) if 0 else None
    with a.side(-1, Y): rail(a, (-3.0, 1.12, HULL + .02), (-2.1, 1.12, HULL + .02))
    for i in (-3, -2): 
        with a.side(i, Y): rail(a, (-2.9, 1.12, HULL + .02), (-.6, 1.12, HULL + .02)) if i == -2 else None; rail(a, (.6, 1.12, HULL + .02), (2.9, 1.12, HULL + .02)) if i == -2 else None
    def bottle(x, y, z):  # an extinguisher in its bracket
        a.goods.lathe([(.001, 0), (.062, .002), (.070, .02), (.070, .36), (.052, .41), (.022, .43), (.020, .46), (.001, .46)], 24, 'paint', (.42, .035, .022), gloss=.62, snow=.3) if 0 else None
        with a.at((x, y, z - .10)): a.goods.tube([(0, 0, 0), (0, .02, 0), (0, .36, 0), (0, .41, 0), (0, .43, 0)], [.058, .070, .070, .048, .022], 24, 'paint', (.42, .035, .022), gloss=.62, snow=.3); a.goods.tube([(0, .43, 0), (0, .47, 0)], .018, 12, 'metal', STEEL, gloss=.55); a.goods.beam((0, .475, .03), (0, .50, -.10), .025, .012, 'plast', DARK, gloss=.4); hose(a.goods, [(0, .455, -.02), (.10, .43, -.03), (.115, .28, -.02), (.095, .12, -.02)], .012, tint=DARK, step=.012); [a.goods.box((0, k, .045), (.17, .03, .09), 'metal', STEEL, b=.004, gloss=.5) for k in (.09, .31)]; card(a.goods, 'signs', 'fire', (0, .20, -.0705), .085)
        card(a.goods, 'signs', 'fire', (x, y + .72, z), .24)
    with a.side(1, Y): bottle(1.05, .75, HULL + .02)
    with a.side(-3, Y): bottle(2.35, .75, HULL + .02)
    with a.side(1, Y):  # cloth pockets with what one needs every day
        z = HULL + .018; plate(a.goods, (-.72, 1.72, z), 1.0, .62, t=.008, r=.03, layer='cloth', tint=(.10, .13, .20), gloss=.1)
        for k in range(8): c = (-1.08 + (k % 4) * .24, 1.55 + (k // 4) * .29, z - .008); bag(a, (c[0], c[1] - .10, c[2] - .022), (.205, .20, .055), tint=(.11, .145, .22), straps=0, seed=900 + k, fat=.10, k=7., n=7, loop=False, pocket=False, web=(.10, .13, .20), soft=.5); card(a.goods, 'signs', f'tag{k}', (c[0], c[1] - .03, c[2] - .055), .075, lift=.002)
        for x_, l_ in ((.35, 'list1'), (.62, 'list2'), (1.62, 'list0')): card(a.goods, 'signs', l_, (x_, 1.62 + .05 * math.sin(x_ * 9), z), .20, right=(-1, .03 * math.sin(x_ * 7), 0)); a.goods.box((x_, 1.76 + .05 * math.sin(x_ * 9), z - .002), (.07, .025, .002), 'cloth', (.62, .60, .52), b=0)
        cables(a.goods, [(1.9, 2.36, z - .02), (1.86, 1.9, z - .03), (1.5, 1.38, z - .05), (1.2, 1.44, z - .05), (.8, 1.28, z - .04), (.4, 1.36, z - .05), (.1, 1.12, z - .09)], n=4, wide=.018, seed=31)
    for i in (-3, -2, -1, 1, 2, 3):
        if i == 1: continue
        with a.at((0, Y, 0), ay=i * T30): 
            with a.at((0, 0, OUT), ay=math.pi): rail(a, (-.72, 1.12, -.010), (.72, 1.12, -.010))
    with a.at((0, Y, 0)): intercom(a)
    with a.at((0, Y, OUT), ay=math.pi): [rail(a, (s_ * 1.0, .75, -.02) if 0 else (s_ * .985, .7, -.02), (s_ * .985, 1.9, -.02)) for s_ in (-1, 1)]
    for i in (-2, -1, 1, 2):
        with a.at((0, Y, 0), ay=i * T30):
            with a.at((0, 0, OUT), ay=math.pi): card(a.ink, 'ink', 'n2', (0, 3.55, -.010), .82, tint=(.62, .58, .52), gloss=.25)
    for s_ in (-1, 1):  # arrows on the pink wall that point to the hatch
        for i in (1, 2, 3):
            with a.at((0, Y, 0), ay=s_ * i * T30):
                with a.at((0, 0, OUT), ay=math.pi): u, v, cw, ch = kit.CELL['ink']['arrow']; kit.CELL['ink']['arrow_'] = [u + cw, v, -cw, ch]; card(a.ink, 'ink', 'arrow_' if s_ < 0 else 'arrow', (0, 1.78, -.010), .62, tint=(.62, .58, .52), gloss=.25, h=.33)
