# The shaft: a tower of galleries round an open middle, from the engines to the bridge. Every deck has its own light and its own name on the wall, and between them it is darker, so that one can see how far it goes.
import math, numpy as np
from kit import *
import kit, hold as h
P, IN, HOLE, TOP, L = h.P, h.P['shaft']['in'], h.P['shaft']['hole'], h.P['shaft']['top'], h.P['lift']; TAN = h.TAN; DECKS = P['decks']; NIGHT = (.10, .105, .095)
# Every deck has its color above the white, so that one knows where one is
COLOR = dict(engines=(.27, .275, .28), hold=(.52, .355, .275), lab=(.33, .42, .33), cabins=(.50, .45, .29), commons=(.50, .37, .22), garden=(.26, .38, .20), bridge=(.27, .36, .44))

def walls(a):
    w = 2 * IN * TAN
    for j, k in enumerate(DECKS):
        y0, y1 = k['y'], DECKS[j + 1]['y'] if j + 1 < len(DECKS) else TOP; q = np.random.default_rng(500 + j); tall = y1 - y0 > 5; n = k['n']; C_ = COLOR[k['key']]
        for i in range(12):
            with a.side(i, 0):
                z = IN + .035; g = a.room; f0 = y0 + P['door']['h'] + .1 if i == 0 else y0; g.box((0, (f0 + y1) / 2, IN + .09), (w + .05, y1 - f0, .02), 'paint', NIGHT, b=0, skip='xXyYZ')
                rows = [(y0 + .14, y0 + 2.42, h.PALE)] + ([(y0 + 2.48, y0 + 4.7, C_), (y0 + 4.76, y1 - .62, tuple(np.array(C_) * .72))] if tall else [(y0 + 2.48, y1 - .5, C_)] if y1 - .5 > y0 + 2.7 else [])
                for r, (b0, b1, t) in enumerate(rows):
                    if i == 0 and r == 0: continue
                    plate(g, (0, (b0 + b1) / 2, z), w - .10, b1 - b0, t=.03, r=.05, tint=shade(t, .03), snow=.25); bolts(a.goods, [(s * (w / 2 - .085), e, z - .031) for s in (-1, 1) for e in np.arange(b0 + .06, b1, .36)])
                if i == 0:
                    D = P['door']; m = (w / 2 - .02 - D['hw'] - .13); [g.box((s * (D['hw'] + .13 + m / 2), y0 + 1.28, z - .012), (m, 2.28, .036), 'paint', h.PALE, b=.004, gloss=.4) for s in (-1, 1)]; g.box((0, y0 + D['h'] + .13 + .07, z - .012), (w - .1, .13, .036), 'paint', h.PALE, b=.004, gloss=.4)
                g.box((0, y0 + .07, IN + .03), (w, .14, .07), 'rubber', DARK, b=.008, gloss=.25, skip='y')
                # the dark belt between two decks, with the great ring that holds the gallery above
                if j + 1 < len(DECKS): c = y1 - .30; g.box((0, c, IN + .02), (w + .02, .30, .06), 'paint', (.13, .14, .11), b=.01, gloss=.35, snow=.3); [g.box((s * w * .25, c - .02, IN - .06), (.05, .24, .14), 'paint', GREEN, b=.006, gloss=.35) for s in (-1, 1)] if i != 6 else None
                if i in (2, 5, 7, 10) and i != 6: card(a.ink, 'ink', f'n{n}', (0, y0 + 1.42, z - .031), .74, tint=(.055, .13, .27), gloss=.3)
                if i in (1, 11): t = {'Engines': 'ENGINES', 'Cargo hold': 'CARGO', 'Laboratory': 'LABORATORY', 'Cabins': 'CABINS', 'Commons': 'COMMONS', 'Garden': 'GARDEN', 'Bridge': 'BRIDGE'}[k['name']]; card(a.ink, 'ink', t if t == 'CARGO' else 'w' + t, (0, y0 + 1.78, z - .031), 1.15 if len(t) > 6 or t == 'CARGO' else .9, tint=(.055, .13, .27), gloss=.3)
                if i in (3, 4, 8, 9): rail(a, (-.62, y0 + 1.02, z - .03), (.62, y0 + 1.02, z - .03))
            with a.at((0, 0, 0), ay=(i + .5) * T30):  # posts in the corners, with pipes that run the whole way
                z = IN / math.cos(math.pi / 12); a.room.box((0, (y0 + y1) / 2, z - .02), (.10, y1 - y0, .06), 'paint', GREEN, b=.008, gloss=.38, skip='yY', snow=.35)
                if i in (3, 8): [a.goods.tube([(s, y0 + .1, z - .13), (s, y1, z - .13)], r, 12, 'paint', c, gloss=.5, caps=False) for s, r, c in ((-.10, .045, (.45, .45, .43)), (.02, .034, (.07, .19, .12)), (.11, .024, (.42, .20, .03)))]; [a.goods.box((0, y, z - .10), (.30, .03, .06), 'metal', STEEL, b=.004, gloss=.5) for y in (y0 + .9, y0 + 2.3)]
                if i in (2, 9): cables(a.goods, [(.0, y0, z - .11), (.02, y0 + 1.2, z - .11), (-.02, y0 + 2.4, z - .11), (0, y1, z - .11)], n=7, wide=.03, seed=600 + i + j)
def hatch(a, k):
    """On side 0: open where there is a room, shut where there is none yet"""
    D = P['door']; w, hh = D['hw'] * 2, D['h']; y = k['y']
    with a.at((0, y, IN)):
        with a.at((0, hh / 2, 0)):
            h.frame_(a, w, hh, .24, -.03, .14, tint=GREEN)
            if k.get('shut'): leaf(Area('t'))  # its leaf is a piece of its own, see loose.py. This one is thrown away, and is only here so that everything after it comes out as before
            if not k.get('open'): leaf(a)
def leaf(a, ink=True):
    """The closed leaf of a hatch, seen from the shaft. The middle of the opening is at 0"""
    w, hh = P['door']['hw'] * 2, P['door']['h']; z = .125; plate(a.room, (0, 0, z), w - .03, hh - .03, t=.05, r=.23, b=.018, tint=(.42, .43, .42), gloss=.42, seg=6, snow=.35); plate(a.room, (0, -.05, z - .045), w - .44, hh - .55, t=.03, r=.16, b=.012, tint=(.39, .40, .39), gloss=.42, snow=.35); t = np.linspace(0, 2 * math.pi, 29); a.goods.tube(np.stack([.15 * np.cos(t), .15 * np.sin(t) - .1, np.full(29, z - .11)], 1), .012, 8, 'paint', (.50, .32, .04), gloss=.5, caps=False); [a.goods.beam((0, -.1, z - .10), (.145 * math.cos(q), .145 * math.sin(q) - .1, z - .11), .018, .012, 'paint', (.50, .32, .04), gloss=.5) for q in (.5, 2.6, 4.7)]
    a.goods.tube([(0, .62, z - .06), (0, .62, z - .092)], .15, 28, 'metal', STEEL, gloss=.55); a.goods.tube([(0, .62, z - .090), (0, .62, z - .097)], .12, 26, 'plast', (.012, .014, .02), gloss=.95); ink and card(a.ink, 'ink', 's4', (0, .30, z - .076), .34, tint=(.35, .05, .03), gloss=.2)
def galleries(a):
    g = a.room
    for j, k in enumerate(DECKS):
        y = k['y']; q = np.random.default_rng(700 + j)
        if j == 0:
            for i in range(12):
                with a.side(i, 0): w = IN * TAN + .05; g.poly([(-w, 0, IN + .1), (w, 0, IN + .1), (.0, 0, 0)], 'coat', shade((.10, .11, .11), .08), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.4, snow=.4)
            continue
        for i in range(12):
            if i == 6: continue
            with a.side(i, y):
                za, zb = HOLE, IN + .04; cut = 0.42; lo, hi = (-9, cut) if i == 5 else (-cut, 9) if i == 7 else (-9, 9); A = [(max(lo, -za * TAN), za), (min(hi, za * TAN), za), (min(hi, zb * TAN), zb), (max(lo, -zb * TAN), zb)]
                g.poly([(x, 0, z) for x, z in A], 'coat', shade((.125, .137, .14), .05), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), off=q.random(2), gloss=.42, snow=.55); g.poly([(x, -.115, z) for x, z in A], 'paint', (.17, .175, .16), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.3, snow=.2)
                x0, x1 = A[0][0], A[1][0]; g.box(((x0 + x1) / 2, -.075, HOLE), (x1 - x0, .19, .035), 'paint', tuple(np.array(COLOR[k['key']]) ** 1.35), b=.006, gloss=.4, skip='xX', snow=.4); g.poly([(x0, .0012, za + .02), (x1, .0012, za + .02), (x1, .0012, za + .09), (x0, .0012, za + .09)], 'paint', YELLOW, n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.4, snow=.8)
                for x in (-.45, .45): x > lo and x < hi and g.box((x, -.16, (za + zb) / 2), (.04, .10, zb - za), 'paint', GREEN, b=.005, gloss=.35)
                for yy in (.55, 1.05):  # the rail round the hole: two blue bars
                    a.goods.tube([(x, yy, HOLE + .04) for x in np.linspace(x0, x1, 5)], .021, 10, 'paint', BLUE, gloss=.70, snow=.3, caps=False)
                e = HOLE * TAN
                for x in ([-e] if i not in (5, 7) else [-e, cut] if i == 5 else [-cut]): g.box((x, .53, HOLE + .04), (.034, 1.06, .034), 'metal', (.42, .42, .41), b=.005, gloss=.55, skip='y')
                m = (x0 + x1) / 2; ln = min(.34, (x1 - x0) * .4); a.goods.box((m, 1.020, HOLE + .04), (ln, .022, .030), 'plast', (.08, .08, .09), b=.003, gloss=.3); a.lens.box((m, 1.006, HOLE + .04), (ln - .03, .008, .020), 'plast', (.8, .8, .8), b=.002, gloss=.4, emit=1.); M = a.M[-1]; kit.LIGHTS.append(('rail', (M @ [m, .995, HOLE + .04, 1])[:3], M[:3, 0], M[:3, 2], -M[:3, 1], .3, .02, 75., (1, 1, 1), 180))
                if i in (0, 2, 4, 8, 10): card(a.ink, 'ink', f"n{k['n']}", (m, -.075, HOLE - .0185), .105, n=(0, 0, -1), right=(-1, 0, 0), tint=(.62, .58, .48), gloss=.2)
        for s in (-1, 1): g.box((s * (L['hx'] + .35), y - .06, (L['z0'] + L['z1']) / 2 - .05), (.62, .12, 1.22), 'coat', (.125, .137, .14), b=.004, gloss=.4, snow=.5)
def lights(a):
    for j, k in enumerate(DECKS):
        y0 = k['y']; y1 = DECKS[j + 1]['y'] if j + 1 < len(DECKS) else TOP; warm = {'commons': (1., .74, .46), 'garden': (.93, 1., .80), 'engines': (1., .60, .30)}.get(k['key'], (1., .93, .83)); e = {'hold': 170., 'commons': 165., 'engines': 45., 'garden': 150.}.get(k['key'], 95.)
        for i in (2, 4, 8, 10):
            with a.side(i, y0):
                if j + 1 < len(DECKS) and y1 - y0 < 5 or j == len(DECKS) - 1: yy = y1 - y0 - (.15 if j + 1 < len(DECKS) else .3); lamp(a, (0, yy, 2.95), .80, e, warm, w=.10, spread=150)
                else: lamp(a, (0, 2.62, IN - .16), .80, e, warm, w=.10, down=(0, -.94, -.34), spread=150); [a.goods.beam((s * .3, 2.66, IN - .12), (s * .3, 2.72, IN + .03), .022, .022, 'metal', STEEL, gloss=.5) for s in (-1, 1)]
        if k.get('open') and not k.get('shut'):
            with a.at((0, y0, IN)): lamp(a, (0, P['door']['h'] + .36, -.10), .8, 120., warm, w=.09, down=(0, -.92, -.38), spread=150)
def lift(a):
    """The cage the lift runs in, and a ladder on its front"""
    g = a.goods; x0, z0, z1 = L['hx'] + .06, L['z0'] - .05, L['z1'] + .04; S = np.arange(0, TOP + .01, 1.5); gate = [(k['y'], k['y'] + L['gate']) for k in DECKS]; W_ = (.30, .30, .295)
    for x, z in ((-x0, z0), (x0, z0), (-x0, z1), (x0, z1)): [a.room.box((x, (p + q) / 2, z), (.05, q - p, .05), 'paint', GRAY, b=.006, gloss=.42, skip='yY', snow=.3) for p, q in zip(S, np.r_[S[1:], TOP])]
    def wires(p, q, out, skip=False):
        p, q = np.array(p), np.array(q); D = np.linalg.norm(q - p); n = int(D / .075)
        for u in np.linspace(0, 1, n + 1)[1:-1]:
            c = p + (q - p) * u
            for y0, y1 in zip(S, np.r_[S[1:], TOP]):
                if not skip: g.beam((c[0], y0, c[1]), (c[0], y1, c[1]), .0045, .0045, 'metal', W_, b=0, gloss=.5)
                else:
                    for s0, s1 in ([(y0, y1)]):
                        cuts = [(max(s0, t[1]), min(s1, b[0])) for t, b in zip([(-1, 0)] + gate, gate + [(TOP, 0)])]; [g.beam((c[0], b0, c[1]), (c[0], b1, c[1]), .0045, .0045, 'metal', W_, b=0, gloss=.5) for b0, b1 in cuts if b1 - b0 > .02]
        for y in np.arange(.075, TOP, .075):
            if skip and any(b0 < y < b1 for b0, b1 in gate): continue
            g.beam((p[0], y, p[1]), (q[0], y, q[1]), .0045, .0045, 'metal', W_, b=0, gloss=.5)
    wires((-x0, z0), (-x0, z1), 1); wires((x0, z0), (x0, z1), 1, True)
    for b0, b1 in gate: [a.room.box((x0, y, (z0 + z1) / 2), (.05, .05, z1 - z0), 'paint', (.50, .32, .04), b=.006, gloss=.42, snow=.4) for y in (b1 + .02,)]
    # toward the open middle it has clear panels, so that one sees who is in it: a frame, screws, and the marks of many hands
    for p, q in zip(S, np.r_[S[1:], TOP]):
        a.room.box((0, p + .015, z1), (2 * x0, .03, .035), 'paint', GRAY, b=.004, gloss=.42, snow=.3); [bolts(g, [(x, y, z1 + .027)], n=(0, 0, 1), r=.010) for x in (-x0, x0) for y in np.linspace(p + .2, q - .2, 4)]; r_ = np.random.default_rng(int(p * 10)); [card(a.ink, 'dirt', f'd{int(r_.choice([1, 9, 2, 12, 4]))}', (r_.uniform(-.4, .4), p + r_.uniform(.35, 1.1), z1 + .004), r_.uniform(.4, .7), n=(0, 0, 1), right=(1, 0, 0), tint=(.42, .43, .42), h=r_.uniform(.3, .6)) for _ in range(2)]
    with a.side(9, 0):  # the ladder, at the edge of the opening
        z = HOLE - .10
        for x in (-.19, .19): [a.room.box((x, (p + q) / 2, z), (.035, q - p, .022), 'metal', STEEL, b=.004, gloss=.5, skip='yY') for p, q in zip(S, np.r_[S[1:], TOP])]
        for y in np.arange(.3, TOP - .2, .30): g.tube([(-.19, y, z), (.19, y, z)], .0125, 8, 'metal', STEEL, gloss=.6, caps=False)
        for k in DECKS[1:]: [g.beam((x, k['y'] - .08, z), (x, k['y'] - .08, HOLE + .01), .03, .012, 'metal', STEEL, gloss=.5) for x in (-.19, .19)]
def top(a):
    g = a.room
    for i in range(12):
        with a.side(i, TOP): w = IN * TAN + .05; g.poly([(-w, 0, IN + .1), (w, 0, IN + .1), (0, 0, 0)], 'paint', (.10, .105, .10), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.3); g.box((0, -.10, IN / 2 + .5), (.06, .2, IN - 1.), 'paint', GREEN, b=.006, gloss=.35)
    t = np.linspace(0, 2 * math.pi, 37); a.goods.tube(np.stack([.95 * np.cos(t), np.full(37, TOP - .05), .95 * np.sin(t)], 1), .06, 10, 'paint', GRAY, gloss=.45, caps=False); a.goods.tube([(0, TOP, 0), (0, TOP - .06, 0)], .85, 36, 'paint', (.30, .31, .30), gloss=.45)
def all_(a): walls(a); galleries(a); [hatch(a, k) for k in DECKS]; lights(a); lift(a); top(a)
