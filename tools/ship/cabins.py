# python cabins.py <work folder> : puts the cabin deck together (deck 4) and writes a world.pkl of its own, like engines.py. What stands where is in src/levels/ship/cabins.json.
# A passage goes round the shaft, with doors in its outer wall. Three of them stand open: Juno, the man who had the night watch, and Matti. Two are shut.
# Looked at while it was built: cabins of research ships and of night trains (berths with a board so that nobody falls out, drawers with latches, a round window, a reading lamp).
import sys, os, json, math, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
import kit, geo, hold as h, commons as cm, fittings as F, loose as ls, engines as en
P, K = h.P, h.DECK['cabins']; Y, H = K['y'], K['h']; HULL, OUT, TAN = h.HULL, h.OUT, h.TAN; N = P['rooms']['cabins']['n']; PI = math.pi; DEG = PI / 180
PLAN = json.load(open(h.SHIP + 'cabins.json')); Z0, Z1 = PLAN['wall']; DW, DH = PLAN['door']['w'], PLAN['door']['h']; PR, PY = PLAN['pane']['r'], PLAN['pane']['y']; THICK = PLAN['radial']; FREE = PLAN['open']; pr = cm.pr
OAK, OAK2, PINE, CREAMW, WOOL, RUST, BRASS, CORK, COVER, WARM, SOFT = cm.OAK, cm.OAK2, cm.PINE, cm.CREAMW, cm.WOOL, cm.RUST, cm.BRASS, cm.CORK, cm.COVER, cm.WARM, cm.SOFT
TONE = {0: (.42, .52, .56), -1: (.50, .54, .46), 1: (.62, .47, .30), 2: CREAMW, -2: CREAMW}; TOP = 2.84
wood = lambda *a, **k: cm.wood(*a, **k)

def light(a, c, along, down, l, w, power, colour=WARM, spread=170, kind='main'):
    M = a.M[-1][:3, :3]; x, d = unit(np.asarray(along, float)), unit(np.asarray(down, float)); kit.LIGHTS.append((kind, (a.M[-1] @ np.append(c, 1))[:3], M @ x, M @ np.cross(d, x), M @ d, l, w, power, colour, spread))
def slab(a, c, d, tint, ax='z', **k): a.room.box(c, d, 'paint', shade(tint, .012), b=.003, gloss=.30, **k)

# ---- the walls
def passage(a, i):
    """The outer wall of the passage on one side: oak to the height of a table, cream above, and a door in the middle"""
    g = a.room; w2 = Z0 * TAN; q = np.random.default_rng(900 + i); free = i in FREE; m = (Z0 + Z1) / 2; tone = TONE[i]
    for s in (-1, 1):
        x0, x1 = DW / 2 + .05, w2 + .02; c, L = s * (x0 + x1) / 2, x1 - x0
        slab(a, (c, (.95 + H) / 2, (Z0 + m) / 2), (L, H - .95, m - Z0), CREAMW, skip='yYxX'); n = 4
        for k in range(n): wood(g, (s * (x0 + (k + .5) * L / n), .505, Z0 - .004), (L / n - .004, .82, .022), OAK, b=.004, grain=1, k=.10)
        wood(g, (c, .05, Z0 - .010), (L, .10, .03), OAK2, grain=0); wood(g, (c, .945, Z0 - .012), (L, .058, .046), OAK2, grain=0); g.box((c, .5, m), (L, .92, .05), 'paint', OAK2, b=0, skip='xXyY')
        if free: slab(a, (s * (x0 + (Z1 * TAN - x0) / 2), H / 2, (Z1 + m) / 2), (Z1 * TAN - x0, H, Z1 - m), tone, skip='yYxX'); wood(g, (s * (x0 + (Z1 * TAN - x0) / 2), .05, Z1 + .010), (Z1 * TAN - x0, .10, .02), OAK2, grain=0)
    slab(a, (0, (DH + H) / 2, (Z0 + m) / 2), (DW + .1, H - DH, m - Z0), CREAMW, skip='xXY'); free and slab(a, (0, (DH + H) / 2, (Z1 + m) / 2), (DW + .1, H - DH, Z1 - m), tone, skip='xXY')
    for s in (-1, 1): wood(g, (s * (DW / 2 + .035), DH / 2, m), (.07, DH, Z1 - Z0 + .09), OAK2, b=.010, grain=1)
    wood(g, (0, DH + .035, m), (DW + .14, .07, Z1 - Z0 + .10), OAK2, b=.010, grain=0); a.goods.beam((-DW / 2, .003, m), (DW / 2, .003, m), Z1 - Z0 + .06, .008, 'metal', BRASS, b=.002, gloss=.6)
    if free:  # the leaf hangs from a rail inside and is pushed to one side
        z = Z1 + .045; x = DW + .02; a.goods.tube([(-DW / 2 - .02, DH + .10, z), (DW * 1.55, DH + .10, z)], .013, 10, 'metal', BRASS, gloss=.65); leaf(a, x, z, 1); [a.goods.box((x + e, DH + .075, z), (.05, .07, .03), 'metal', STEEL, b=.004, gloss=.6) for e in (-.3, .3)]
    else: leaf(a, 0, m, -1)
    # a number, the plate for the name (what stands on it is written in the game), and a small lamp over the door
    lamp(a, (0, DH + .28, Z0 - .075), .46, 42., WARM, w=.07, down=(0, -.92, -.38)); a.goods.box((DW / 2 + .30, 1.52, Z0 - .008), (.30, .11, .016), 'wood', OAK2, b=.004, gloss=.4)
    for s in (-1, 1):
        x = s * (DW / 2 + .16 + (w2 - DW / 2 - .16) / 2); L = w2 - DW / 2 - .34; rail(a, (x - L / 2, 1.08, Z0 - .002), (x + L / 2, 1.08, Z0 - .002), tint=OAK2, layer='wood')
def leaf(a, x, z, s):
    """The door itself, of oak boards with a round hole for a finger, a latch of brass and a slit for air"""
    g = a.room; t = .036; n = 5; [wood(g, (x + (k - (n - 1) / 2) * DW / n, DH / 2 + .005, z), (DW / n - .003, DH - .02, t), OAK, b=.003, grain=1, k=.09) for k in range(n)]
    for y in (.30, DH - .28): [wood(a.goods, (x, y, z + e * (t / 2 + .006)), (DW - .08, .13, .014), OAK2, b=.004, grain=0) for e in (-1, 1)]
    for e in (-1, 1): zz = z + e * (t / 2 + .003); xx = x - s * (DW / 2 - .09); a.goods.tube([(xx, 1.02, zz), (xx, 1.02, zz + e * .005)], .045, 26, 'metal', BRASS, gloss=.72); a.goods.tube([(xx, 1.02, zz + e * .005), (xx, 1.02, zz + e * .0056)], .031, 22, 'metal', (.06, .045, .02), gloss=.3); [a.goods.box((x, .52 + k * .03, zz), (.36, .012, .010), 'wood', OAK2, b=.003, gloss=.3) for k in range(5)]
def between(a, j):
    """The wall between two cabins, along a line that goes out from the shaft"""
    g = a.room; lo, hi = j, j + 1; z0, z1 = Z0 / math.cos(PI / 12) + .02, HULL / math.cos(PI / 12) + .02; t = THICK / 2; L = z1 - z0; m = (z0 + z1) / 2; n = 5
    with a.at((0, Y, 0), ay=(j + .5) * T30):
        for s, i in ((-1, lo), (1, hi)):
            if i not in FREE: slab(a, (s * t * .5, H / 2, m), (t, H, L), CREAMW, skip='yYzZ'); continue
            for k in range(n): slab(a, (s * t * .5, H / 2, z0 + (k + .5) * L / n), (t, H, L / n - .003), TONE[i], skip='yY'); k and wood(g, (s * (t + .006), H / 2, z0 + k * L / n), (.014, H - .02, .05), OAK2, grain=1, b=.004)
            wood(g, (s * (t + .008), .06, m), (.018, .12, L), OAK2, grain=2); wood(g, (s * (t + .008), H - .05, m), (.018, .08, L), OAK2, grain=2)
        g.box((0, H / 2, z0 - .02), (.16, H, .09), 'wood', OAK2, b=.010, grain=1, gloss=.45, skip='yY')
def hullside(a, i):
    """The outer wall of a cabin: oak below, quilted cloth over the insulation, and a round window over the berth"""
    g = a.room; W2 = HULL * TAN; tone = TONE[i]; b0, b1 = -.72, .72; q = np.random.default_rng(930 + i); F_ = HULL - .02; bx = next(o['on'][2] for o in PLAN['things'] if o['k'] == 'berth' and o['on'][0] == i)
    O_ = PR + .06; E_ = W2 + .2; n = 10  # what is behind the wall, with an opening for the window
    [g.box(((x0 + x1) / 2, (y0 + y1) / 2, HULL + .30), (x1 - x0, y1 - y0, .04), 'paint', (.20, .18, .14), skip='xXyYZ', b=0) for x0, x1, y0, y1 in ((-E_, bx - O_, 0, H), (bx + O_, E_, 0, H), (bx - O_, bx + O_, 0, PY - O_), (bx - O_, bx + O_, PY + O_, H))]
    for k in range(n): wood(g, (-W2 + (k + .5) * 2 * W2 / n, .505, F_ + .01), (2 * W2 / n - .005, .82, .022), OAK, b=.004, grain=1, k=.10)
    wood(g, (0, .05, F_), (2 * W2, .10, .03), OAK2, grain=0); wood(g, (0, .945, F_ - .008), (2 * W2, .058, .046), OAK2, grain=0)
    for x0, x1 in ((-W2 + .03, bx + b0 - .02), (bx + b1 + .02, W2 - .03)): n = max(1, round((x1 - x0) / 1.25)); e = np.linspace(x0, x1, n + 1); [blanket(a, u + .01, v - .01, 1.0, TOP - .06, F_ + .02, seed=950 + int(u * 17) + i, tint=(.70, .67, .58), gx=.42, gy=.46, label=False) for u, v in zip(e, e[1:])]
    plate(g, (bx, (PY + .64 + TOP - .06) / 2, F_ + .012), b1 - b0, TOP - .06 - PY - .645, t=.02, r=.01, tint=CREAMW, gloss=.32); plate(g, (bx, PY, F_ + .012), b1 - b0, 1.27, t=.02, r=.03, tint=CREAMW, gloss=.32, hole=(2 * PR + .02, 2 * PR + .02, PR + .0095), seg=14)
    with a.at((bx, PY, F_)):
        t = pr(57); c = lambda r, z: np.stack([r * np.cos(t), r * np.sin(t), 0 * t + z], 1); a.goods.tube(c(PR + .055, -.026), .030, 14, 'metal', BRASS, gloss=.72, caps=False); a.goods.tube(c(PR + .004, -.012), .012, 10, 'rubber', DARK, gloss=.3, caps=False); bolts(a.goods, [(math.cos(v) * (PR + .058), math.sin(v) * (PR + .058), -.052) for v in pr(13)[:-1]], r=.011, h=.008, tint=(.55, .40, .18))
        for r0, z0, r1, z1 in ((PR + .005, -.01, PR, .20), (PR, .20, PR - .03, .205)): A, B = c(r0, z0), c(r1, z1); d = np.array([z1 - z0, r0 - r1]); d = d / np.linalg.norm(d); n_ = np.stack([-d[0] * np.cos(t), -d[0] * np.sin(t), 0 * t - d[1]], 1); k = np.arange(56); a.goods.put(np.r_[A, B], np.r_[n_, n_], np.tile(np.c_[t, 0 * t], (2, 1)), np.concatenate([np.stack([k, k + 1, 58 + k], 1), np.stack([k, 58 + k, 57 + k], 1)]), 'paint', (.52, .50, .44), gloss=.4)
    # the trough of light under the ceiling
    wood(g, (0, TOP + .01, HULL - .055), (2 * W2, .020, .19), OAK2, grain=0); wood(g, (0, TOP + .045, HULL - .150), (2 * W2, .100, .020), OAK, grain=0, b=.005); g.box((0, (TOP + H) / 2, HULL + .03), (2 * W2, H - TOP, .02), 'paint', CREAMW, b=0, skip='Z'); a.goods.box((0, TOP + .030, HULL - .06), (2 * W2 - .6, .012, .04), 'plast', SOFT, b=.003, emit=1.1); light(a, (0, TOP + .052, HULL - .06), (1, 0, 0), (0, 1, 0), 2 * W2 - .7, .05, 420., SOFT, 178)
    # what comes down from it over the wall, and a flat lamp over the middle of the room
    light(a, (0, TOP - .012, HULL - .10), (1, 0, 0), (0, -1, -.25), 2 * W2 - .7, .10, 120., SOFT, 165); lamp(a, (0, H - .075, 10.55), 1.0, 190., WARM, w=.14, body=(.60, .56, .47), spread=165)
def decks(a, i):
    g = a.room; q = np.random.default_rng(960 + i); ax = ((1, 0, 0), (0, 0, 1)); pts = lambda z0, z1, y=0.: [(-z1 * TAN, y, z1), (z1 * TAN, y, z1), (z0 * TAN, y, z0), (-z0 * TAN, y, z0)]; m = (Z0 + Z1) / 2
    g.poly(pts(OUT - .05, m), 'cork', shade(COVER, .012), n=(0, 1, 0), axes=ax, off=q.random(2), gloss=.42); g.poly(pts(OUT - .05, m, H - .012)[::-1], 'paint', (.80, .785, .74), n=(0, -1, 0), axes=ax, off=q.random(2), gloss=.25)
    # a runner of woven wool all the way round, with a stripe on both edges
    for z0, z1, c in ((4.36, 4.42, WOOL), (4.42, 4.47, (.10, .16, .22)), (4.47, 5.33, (.215, .038, .026)), (5.33, 5.38, (.10, .16, .22)), (5.38, 5.44, WOOL)): a.goods.poly(pts(z0, z1, .006), 'weave', shade(c, .02), n=(0, 1, 0), axes=ax, gloss=.03) if False else a.goods.sheet(lambda u, v, z0=z0, z1=z1: ((2 * u - 1) * (z0 + (z1 - z0) * v) * TAN, 0 * u + .006, z0 + (z1 - z0) * v), 18, 1 if z1 - z0 < .2 else 6, 'weave', shade(c, .02), gloss=.03, flip=True)
    wood(g, (0, H - .025, 5.0), (2 * 5.0 * TAN, .035, .07), OAK2, grain=0, b=.005) if False else None
    if i in FREE:
        zs = (m, 8.2, 10.4, HULL + .03)
        for z0, z1 in zip(zs, zs[1:]): g.poly(pts(z0, z1), 'cork', shade((.34, .215, .13), .012), n=(0, 1, 0), axes=ax, off=q.random(2), gloss=.32); g.poly(pts(z0, z1, H - .012)[::-1], 'paint', shade((.80, .785, .74), .01), n=(0, -1, 0), axes=ax, off=q.random(2), gloss=.25)
        [wood(g, (0, H - .025, z), (2 * z * TAN, .035, .07), OAK2, grain=0, b=.005) for z in (8.2, 10.4)]

# ---- what stands in the cabins
def quilt(a, w, d, y, tint, seed, square=.17):
    """A bed cover sewn together out of squares, hanging down in front"""
    q = np.random.default_rng(seed); C_ = np.array(tint); S_ = curve([(0, y, d / 2 - .06), (0, y + .012, d / 4), (0, y + .012, -d / 4), (0, y + .002, -d / 2 + .05), (0, y - .05, -d / 2 - .012), (0, y - .20, -d / 2 - .022)], .03); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S_, axis=0), axis=1))]
    nu, nv = 38, 26
    def f(u, v): s = v * L[-1]; X = np.interp(s, L, S_[:, 1]), np.interp(s, L, S_[:, 2]); x = (u - .5) * w; puff = (np.abs(np.sin(PI * x / square)) * np.abs(np.sin(PI * s / square))) ** .5; return x, X[0] + .016 * puff * (s < L[-1] * .70) + .006 * np.sin(x * 5 + s * 3), X[1] - .012 * puff * (s >= L[-1] * .70)
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); pick = q.integers(len(C_), size=(40, 40)); col = C_[pick[np.floor((v * L[-1]) / square).astype(int) % 40, np.floor(((u - .5) * w) / square + 20).astype(int) % 40]]; a.goods.sheet(f, nu, nv, 'weave', col, gloss=.04, both=True)
PATCH = dict(juno=[(.46, .10, .05), (.09, .17, .30), WOOL, (.55, .36, .10), (.12, .22, .15), (.55, .26, .28)], emil=[(.16, .19, .21), (.20, .23, .24), (.17, .20, .22)], matti=[(.42, .125, .05), (.50, .33, .12), WOOL, (.30, .10, .05), (.20, .12, .07)])
def berth(a, o, w, hh, d):
    g, go = a.room, a.goods; who = o['who']; y = hh - .20; wood(g, (0, y / 2 + .02, .02), (w - .04, y - .04, d - .08), OAK2, grain=0); [cm.drawer(a, (k - 1) * (w - .06) / 3, y / 2 + .03, -d / 2 + .045, (w - .06) / 3 - .02, y - .09) for k in range(3)]; g.box((0, .03, .03), (w - .1, .06, d - .12), 'rubber', DARK, b=.003, gloss=.25)
    for s in (-1, 1): wood(g, (s * (w / 2 - .02), .41, 0), (.045, .82, d), OAK, grain=1, b=.012)
    wood(g, (0, y + .04, -d / 2 + .02), (w - .06, .12, .035), OAK, grain=0, b=.010); wood(g, (0, y + .01, 0), (w - .06, .03, d - .06), OAK2, grain=0)
    cm.pad(go, (0, y + .025, .0), (w - .10, .15, d - .09), 'weave', (.70, .67, .58), k=8., fat=.03, n=18, gloss=.04, seed=3); quilt(a, w * .70, d - .06, y + .20, PATCH[who], 7 + len(who)) if False else None
    with a.at((-w * .13, 0, 0)): quilt(a, w * .68, d - .06, y + .195, PATCH[who], 7 + len(who))
    with a.at((w / 2 - .33, y + .165, .03), ax=-.10): cm.pad(go, (0, 0, 0), (.46, .13, d - .30), 'weave', (.74, .71, .63), k=3.2, fat=.10, n=18, gloss=.03, seed=5)
    for x in (-w * .33, w * .06):  # the belts for when the engines rest
        z = np.linspace(-d / 2 + .0, d / 2 - .05, 15); strip(go, np.stack([0 * z + x, np.where(z < -d / 2 + .02, y + .16, y + .236), z], 1), (0, 1, 0), .045, tint=(.10, .13, .20), both=False); go.box((x, y + .243, -.10), (.075, .014, .06), 'metal', STEEL, b=.004, gloss=.6)
    # an alcove of oak, with curtains that are tied back
    for s in (-1, 1):
        wood(g, (s * (w / 2 + .03), 1.20, .0), (.045, 2.40, d + .02), OAK, grain=1, b=.008); x0 = s * (w / 2 - .03); C_ = dict(juno=(.50, .30, .07), emil=(.20, .27, .22), matti=(.42, .125, .05))[who]; ys = np.linspace(2.26, .20 + hh, 25)
        def fold(u, v, x0=x0, s=s): y = 2.26 - v * (2.26 - hh - .02); tie = np.exp(-((y - 1.28) / .16) ** 2); wide = (.30 - .17 * tie) * (1 - .10 * v); x = x0 - s * wide * u; return x, y, -d / 2 + .055 + (.036 - .014 * tie) * np.sin(u * 2 * PI * 5.5 + .6 * np.sin(v * 5)) + .010 * np.sin(v * 9 + u * 4)
        go.sheet(fold, 40, 18, 'weave', C_, gloss=.03, both=True); e = np.linspace(0, 2 * PI, 21); go.tube(np.stack([x0 - s * (.066 + .072 * np.cos(e)), 1.28 + .012 * np.sin(e * 2), -d / 2 + .055 + .040 * np.sin(e)], 1), .008, 7, 'web', WOOL, gloss=.05, caps=False)
    wood(g, (0, 2.36, -d / 2 + .02), (w + .10, .16, .04), OAK, grain=0, b=.010); wood(g, (0, 2.41, 0), (w + .06, .03, d), OAK2, grain=0); go.tube([(-w / 2, 2.27, -d / 2 + .055), (w / 2, 2.27, -d / 2 + .055)], .011, 10, 'metal', BRASS, gloss=.65)
    light(a, (0, 2.385, .1), (1, 0, 0), (0, -1, 0), w - .6, .05, 150. if who != 'emil' else 110., WARM, 170); go.box((0, 2.388, .1), (w - .5, .012, .05), 'plast', SOFT, b=.003, emit=1.)
    # a reading lamp on the wall
    c = np.array([w / 2 - .12, 1.24, d / 2 - .03]); go.tube([c, c + (0, 0, -.02)], .035, 20, 'metal', BRASS, gloss=.65); e = c + (-.10, .10, -.20); go.tube(curve([c + (0, 0, -.02), c + (0, .05, -.10), c + (-.05, .14, -.16), e + (0, .04, 0)], .02), .007, 9, 'metal', BRASS, gloss=.65)
    with a.at(tuple(e)): go.lathe([(.062, -.03), (.064, -.03), (.028, .035), (.001, .045)], 24, 'paint', dict(juno=(.55, .36, .06), emil=(.05, .15, .11), matti=(.42, .10, .04))[who], gloss=.6); go.ball((0, -.004, 0), .020, 'plast', (1., .84, .60), 14, 10, emit=14.)
    light(a, tuple(e + (0, -.036, 0)), (1, 0, 0), (0, -1, 0), .09, .09, 170. if who != 'emil' else 110., WARM, 160)
def desk(a, o, w, hh, d):
    g, go = a.room, a.goods; who = o['who']; q = np.random.default_rng(1000 + len(who) * 7); [wood(g, (0, hh - .018, (k - 1) * d / 3), (w, .036, d / 3 - .003), OAK, b=.006, grain=0) for k in range(3)]; [wood(g, (s * (w / 2 - .03), (hh - .036) / 2, .01), (.04, hh - .036, d - .06), OAK2, grain=1) for s in (-1, 1)]; wood(g, (0, hh * .60, d / 2 - .05), (w - .10, .30, .025), OAK2, grain=0)
    for s in (-1, 1): wood(g, (0, hh + .012, s * (d / 2 - .008)), (w, .028, .016), OAK2, grain=0, b=.005) if s > 0 else None
    x = w / 2 - .26; wood(g, (x, hh - .20, .02), (.42, .32, d - .10), OAK2, grain=0); [cm.drawer(a, x, hh - .115 - k * .155, -d / 2 + .075, .40, .14) for k in range(2)]
    f = np.array([w / 2 - .15, hh, d / 2 - .13]); e = f + (-.30, .36, -.10); T = dict(juno=(.55, .36, .06), emil=(.05, .15, .11), matti=(.42, .10, .04))[who]
    go.tube([f, f + (0, .02, 0)], .055, 24, 'metal', IRON_, gloss=.5); go.tube(curve([f + (0, .02, 0), f + (.03, .20, 0), f + (-.05, .40, -.02), e + (.05, .07, .02), e + (0, .045, 0)], .03), .009, 10, 'metal', BRASS, gloss=.65)
    with a.at(tuple(e)): go.lathe([(.080, -.036), (.082, -.036), (.034, .038), (.020, .052), (.001, .054)], 28, 'paint', T, gloss=.62); go.ball((0, -.008, 0), .024, 'plast', (1., .85, .62), 16, 10, emit=22.)
    light(a, tuple(e + (0, -.042, 0)), (1, 0, 0), (0, -1, 0), .12, .12, 290., (1., .80, .54), 150)
    if who == 'juno':
        for k in range(7): x_, z_ = -w / 2 + .14 + .028 * k, d / 2 - .10; go.tube([(x_, hh + .004, z_), (x_ + .02 * math.sin(k), hh + .17, z_ + .01 * math.cos(k * 2))], .0042, 6, 'plast', [(.55, .05, .04), (.62, .40, .04), (.06, .20, .45), (.10, .32, .14), (.45, .10, .30), (.62, .22, .03), (.05, .05, .06)][k], gloss=.5)
        go.box((-w / 2 + .225, hh + .045, d / 2 - .10), (.25, .09, .07), 'paint', (.52, .13, .05), b=.006, gloss=.4); card(go, 'art', 'acat', (-.22, hh + .002, -.06), .26, n=(0, 1, 0), right=(-.98, 0, .17), gloss=.05); card(go, 'art', 'afish', (.06, hh + .0035, -.10), .21, n=(0, 1, 0), right=(-.95, 0, -.3), gloss=.05)
        for k in range(4): x_, z_ = q.uniform(-.35, .20), q.uniform(-.22, .02); go.tube([(x_, hh + .0065, z_), (x_ + .09 * math.cos(k * 1.7), hh + .0065, z_ + .09 * math.sin(k * 1.7))], .0040, 6, 'plast', [(.55, .05, .04), (.06, .20, .45), (.62, .40, .04), (.10, .32, .14)][k], gloss=.5)
    elif who == 'emil':  # everything he has to write again
        for k, (x_, z_, n_) in enumerate(((-.50, .12, 26), (-.36, .14, 15), (-.50, -.10, 9))):
            for j in range(n_): t = q.normal() * .06; c = (x_ + q.normal() * .003, hh + .0016 + j * .0032, z_ + q.normal() * .003); go.box(c, (.115 if k else .12, .0030, .165), 'card', shade((.66, .60, .47) if j % 5 else (.55, .50, .42), .03), b=0, gloss=.05)
            y_ = hh + n_ * .0032; strip(go, [(x_, y_ + .0008, z_ + e_) for e_ in np.linspace(-.083, .083, 5)], (0, 1, 0), .008, layer='web', tint=(.42, .05, .04), both=False)
        card(go, 'signs', 'list3', (.02, hh + .002, -.15), .20, n=(0, 1, 0), right=(-1, 0, .06), gloss=.05) if False else go.box((.02, hh + .001, -.15), (.21, .0014, .29), 'card', (.74, .70, .58), b=0, gloss=.05); [strip(go, [(.02 - .08 + u, hh + .0022, -.27 + r * .022) for u in np.linspace(0, .16 if r % 4 != 3 else .09, 7)], (0, 1, 0), .0022, layer='card', tint=(.10, .14, .28), both=False, t=.0001) for r in range(5)]
        with a.at((.28, hh, -.02)): go.lathe([(.001, .002), (.040, .002), (.043, .098), (.040, .098), (.037, .012), (.001, .012)], 28, 'plast', (.12, .18, .24), gloss=.75); go.lathe([(.001, .074), (.0385, .074)], 24, 'plast', (.035, .016, .006), gloss=.9)
    else:  # a chart that is being drawn, rolled ones, a ruler and a pair of compasses
        go.box((-.12, hh + .002, -.02), (.84, .003, .50), 'card', (.72, .64, .47), b=0, gloss=.05); z_ = lambda k, u: -.22 + k * .045 + .03 * np.sin(u * 7 + k * .5) * (1 - .06 * k)
        for k in range(9): u = np.linspace(-.48, .24, 26); r_ = .06 + .022 * k; t = pr(40); X = -.18 + r_ * 1.25 * np.cos(t) + .02 * np.sin(3 * t + k * .3); Z = -.02 + r_ * .92 * np.sin(t) + .015 * np.cos(2 * t + k * .4); strip(go, [(x_, hh + .0042, zz) for x_, zz in zip(X, Z)], (0, 1, 0), .0022 if k % 3 else .0036, layer='card', tint=(.30, .14, .05), both=False, t=.0001) if k < 8 else None
        for k in range(5): x_ = -w / 2 + .16 + k * .03; go.tube([(-.62 + .058 * k, hh + .032 + .045 * (k % 2 == 1), d / 2 - .085), (.02 + .05 * k, hh + .032 + .045 * (k % 2 == 1), d / 2 - .085 + .01 * (k % 2))], .027, 16, 'card', shade((.70, .62, .45), .06), gloss=.08)
        go.box((.10, hh + .007, -.24), (.34, .004, .034), 'wood', PINE, b=.001, gloss=.4); [go.tube([(.30, hh + .010, -.02), (.30 + s * .035, hh + .006, -.16)], .003, 7, 'metal', BRASS, gloss=.7) for s in (-1, 1)]
IRON_ = (.205, .20, .20)
def seat(a, o, w, hh, d):
    """A chair on one foot that is screwed down. Its back is at +z"""
    g, go = a.room, a.goods; go.tube([(0, 0, 0), (0, .02, 0)], .15, 28, 'metal', IRON_, gloss=.5); go.tube([(0, .02, 0), (0, hh - .05, 0)], .026, 16, 'metal', STEEL, gloss=.6); bolts(go, [(.115 * math.cos(b), .02, .115 * math.sin(b)) for b in pr(7)[:-1]], n=(0, 1, 0), r=.011, h=.008)
    wood(go, (0, hh - .045, 0), (w - .02, .025, d - .02), OAK2, grain=0, b=.008); cm.pad(go, (0, hh - .034, 0), (w, .055, d), 'weave', {'seatJ': (.46, .10, .05), 'seatM': (.10, .20, .22)}.get(o['id'], (.16, .20, .16)), k=6., fat=.05, n=14, gloss=.05)
    if w > .4: [go.beam((s * (w / 2 - .05), hh - .03, d / 2 - .03), (s * (w / 2 - .06), hh + .38, d / 2 + .03), .030, .020, 'wood', OAK2, b=.006, gloss=.45) for s in (-1, 1)]; [go.beam((-w / 2 + .05, hh + y_, d / 2 + .004 + y_ * .07), (w / 2 - .05, hh + y_, d / 2 + .004 + y_ * .07), .020, .075, 'wood', OAK, b=.006, gloss=.45) for y_ in (.17, .33)]
def stool(a, o, w, hh, d):
    """Where somebody has been sitting in front of the open door: a chair, a mug and a book on it"""
    seat(a, o, w, hh, d)
    with a.at((.02, hh + .032, -.02), ay=.3): ls.open_book(a, .125, .185, (.30, .06, .05), 4, .010, False)
    with a.at((.31, 0, -.02)): a.goods.lathe([(.001, .002), (.040, .002), (.043, .098), (.040, .098), (.037, .012), (.001, .012)], 28, 'plast', (.58, .565, .52), gloss=.75); a.goods.lathe([(.001, .060), (.0385, .060)], 24, 'plast', (.05, .022, .008), gloss=.9)
def ward(a, o, w, hh, d):
    g = a.room; wood(g, (0, hh / 2, .01), (w, hh, d - .03), OAK2, grain=1, b=.006); g.box((0, .04, .0), (w - .04, .08, d - .04), 'rubber', DARK, b=.003, gloss=.25); [cm.door(a, s * w / 4, .08 + (hh - .12) * .62, -d / 2 + .024, w / 2 - .012, (hh - .12) * .72, side=-s, vent=s > 0) for s in (-1, 1)]; [cm.drawer(a, s * w / 4, .08 + (hh - .12) * .125, -d / 2 + .024, w / 2 - .012, (hh - .12) * .23) for s in (-1, 1)]
    i = o['on'][0]
    if i == 0: card(a.goods, 'art', 'aship', (-w / 4, 1.42, -d / 2 - .004), .30, right=(-1, .06, 0), gloss=.06); cm.case_(a, (-.2, hh + .001, .02), (.44, .24, .36), (.10, .20, .30))
    elif i == 1: cm.case_(a, (-.16, hh + .001, .02), (.52, .20, .38), (.30, .13, .05)); [a.goods.tube([(.28 + .07 * k, hh + .035, -.2), (.28 + .07 * k, hh + .035, .22)], .032, 16, 'card', shade((.70, .62, .45), .05), gloss=.08) for k in range(3)]
    else: cm.case_(a, (0, hh + .001, .02), (.50, .22, .38), (.12, .14, .15))
def ship(a, c, L, k=0, ay=0.):
    """A small sailing ship on a stand, one of many that he has built: hull of thin planks, masts, sails of paper"""
    go = a.goods; hu, hv = [(.36, .055, .035), (.08, .16, .24), (.10, .20, .13)][k % 3], (.50, .33, .17)
    with a.at(c, ay=ay, k=L):
        wood(go, (0, .012, 0), (.62, .024, .14), OAK2, b=.004, grain=0); [go.beam((x, .02, 0), (x, .085, 0), .02, .09, 'wood', OAK2, b=.003, gloss=.4) for x in (-.18, .18)]
        def hull(u, v): x = (u - .5); b = .085 * np.clip(1 - np.abs(2 * x + .12) ** 2.6, 0, 1) ** .7; f = (v - .5) * PI; keel = .06 + .018 * (2 * x) ** 4; top = .165 + .05 * (2 * x) ** 2; r = np.abs(np.sin(f)) ** .75 * np.sign(np.sin(f)); y = keel + (top - keel) * (1 - np.cos(f)); return x, y, b * r
        v = np.linspace(0, 1, 21)[:, None] * np.ones((1, 33)); col = np.where((np.abs(v - .5) > .30)[..., None], np.array(hv), np.array(hu)); go.sheet(hull, 32, 20, 'wood', col, gloss=.4, both=True); go.sheet(lambda u, v: ((u - .5) * .97, .150 + .05 * (2 * (u - .5)) ** 2, (v - .5) * 2 * .080 * np.clip(1 - np.abs(2 * (u - .5) + .12) ** 2.6, 0, 1) ** .7), 24, 3, 'wood', PINE, gloss=.35, both=True)
        M_ = ((-.24, .50), (.02, .62), (.25, .48)) if k % 3 != 1 else ((-.12, .56), (.18, .50))
        for x, hh in M_:
            go.tube([(x, .14, 0), (x, .14 + hh, 0)], [.0065, .0035], 8, 'wood', PINE, gloss=.4)
            for y0, y1, w_ in ((.10, .50, .165), (.53, .80, .132), (.82, .97, .095)):  # the yards are turned to the wind, so one sees the sails from the front too
                yb, yt = .14 + hh * y0, .14 + hh * y1; ca, sa = math.cos(.96), math.sin(.96)
                turn = lambda p, z: (x + p * ca + z * sa, -p * sa + z * ca)
                go.tube([(turn(.008, z)[0], yt, turn(.008, z)[1]) for z in (-w_, w_)], .0034, 6, 'wood', PINE, gloss=.4)
                def sail(u, v): X, Z = turn(.012 + .045 * np.sin(v * PI) * (1 - .4 * (2 * u - 1) ** 2), (2 * u - 1) * w_ * (1.05 - .11 * v) * .96); return X, yb + (yt - yb) * v + .012 * (1 - v) * np.sin(u * PI), Z
                go.sheet(sail, 8, 6, 'weave', (.76, .71, .58), both=True, gloss=.05)
        top_ = .14 + M_[-1][1]
        for f0, x1_ in ((.80, .60), (.58, .47)):  # and two jibs in front
            A_, B_, C_ = np.array((M_[-1][0] + .02, .14 + M_[-1][1] * f0, 0)), np.array((x1_, .275 - .4 * (.62 - x1_), 0)), np.array((M_[-1][0] + .06 + .3 * (x1_ - .47), .235, .035))
            def jib(u, v): p = (A_[:, None, None] * (1 - v) + (B_[:, None, None] * u + C_[:, None, None] * (1 - u)) * v); return p[0], p[1], p[2] + .022 * np.sin(u * PI) * np.sin(v * PI)
            go.sheet(jib, 7, 8, 'weave', (.76, .71, .58), both=True, gloss=.05)
        go.tube([(.44, .19, 0), (.66, .29, 0)], [.006, .003], 8, 'wood', PINE, gloss=.4); T_ = [(M_[-1][0], .14 + M_[-1][1]), (.64, .285)]; [go.tube([(T_[0][0], T_[0][1] * f_, 0), (T_[1][0] - .10 * (1 - f_), T_[1][1], 0)], .0012, 4, 'web', (.20, .16, .10), caps=False) for f_ in (1., .82, .64)]; [go.tube([(x, .14 + hh * .8, 0), (x - .05, .185, s * .075)], .0012, 4, 'web', (.20, .16, .10), caps=False) for x, hh in M_ for s in (-1, 1)]
def shelf(a, o, w, hh, d):
    """Books, and in Matti's cabin the ships he has built before"""
    g = a.room; go = a.goods; zf = -d / 2; ys = [.10, .60, 1.10, 1.60]; m = o['on'][0] == 1; wood(g, (0, hh / 2, d / 2 - .010), (w, hh, .018), OAK2, grain=0, skip='Z'); [wood(g, (s * (w / 2 - .014), hh / 2, 0), (.028, hh, d), OAK, grain=1, b=.005) for s in (-1, 1)]; [wood(g, (0, y - .014, 0), (w, .028, d), OAK, grain=0, b=.006) for y in ys + [hh]]; [cm.bar(a, (-w / 2 + .02, y + .09, zf + .016), (w / 2 - .02, y + .09, zf + .016), .0065) for y in ys]
    x0, x1 = -w / 2 + .03, w / 2 - .03
    if m: cm.volumes(a, x0, x1 - .4, ys[0], zf + .05, 41, hh=(.22, .33), deep=.2); ship(a, (-.42, ys[1], -.01), .56, 0); ship(a, (.40, ys[1], -.01), .60, 1); ship(a, (-.10, ys[2], -.01), .62, 2); cm.volumes(a, .46, x1, ys[2], zf + .06, 42); ship(a, (.44, ys[3], .02), .54, 1); cm.volumes(a, x0, -.10, ys[3], zf + .06, 43); [cm.pot(a, (.62, ys[0], -.02), .07, .11), cm.plant(a, (.62, ys[0] + .09, -.02), 1, 71)]
    else: cm.volumes(a, x0, x1, ys[0], zf + .05, 51, hh=(.22, .33), deep=.2); cm.volumes(a, x0, .34, ys[1], zf + .06, 52); cm.pot(a, (.62, ys[1], -.02), .075, .12, (.10, .20, .22)); cm.plant(a, (.62, ys[1] + .10, -.02), 0, 72); cm.radio(a, (-.30, ys[2], .0)); cm.volumes(a, .16, x1, ys[2], zf + .06, 53); cm.volumes(a, x0, .1, ys[3], zf + .06, 54); cm.clock(a, (.45, ys[3], -.02))
    M = a.M[-1]; go.box((0, hh - .038, zf + .05), (w - .2, .012, .03), 'plast', SOFT, b=.004, emit=.9); light(a, (0, hh - .05, zf + .05), (1, 0, 0), (0, -1, .4), w - .25, .03, 40., SOFT, 170)
def low(a, o, w, hh, d):
    """Juno's toys: a low shelf that she can reach, and so can a cat"""
    g = a.room; go = a.goods; zf = -d / 2; wood(g, (0, hh / 2, d / 2 - .010), (w, hh, .018), OAK2, grain=0, skip='Z'); [wood(g, (x, hh / 2, 0), (.026, hh, d), OAK, grain=1, b=.005) for x in (-w / 2 + .013, 0, w / 2 - .013)]; [wood(g, (0, y - .013, 0), (w + (.03 if y == hh else 0), .026, d + (.02 if y == hh else 0)), OAK, grain=0, b=.006) for y in (.08, .34, hh)]
    q = np.random.default_rng(61); cm.games(a, -w / 2 + .04, -.03, .08, zf + .05, q); cm.volumes(a, .03, w / 2 - .04, .08, zf + .05, 62, hh=(.17, .22)); cm.volumes(a, -w / 2 + .04, -.22, .34, zf + .05, 63, hh=(.16, .21)); [cm.ball_of_wool(go, (.14 + .13 * k, .395, -.02), .054, c) for k, c in enumerate(((.50, .13, .045), (.09, .17, .30)))]; [cm.bar(a, (x0, y, zf + .014), (x1, y, zf + .014), .006) for x0, x1 in ((-w / 2 + .03, -.02), (.02, w / 2 - .03)) for y in (.17, .43)]
    # on top: a garage for the mouse, with its name on it, made of a carton
    with a.at((.42, hh, .02)): B = (.46, .30, .15); [go.box(c, s, 'card', shade(B, .03), b=.002, gloss=.06) for c, s in (((0, .066, .085), (.26, .13, .006)), ((-.127, .066, 0), (.006, .13, .17)), ((.127, .066, 0), (.006, .13, .17)), ((0, .134, 0), (.27, .006, .19)), ((-.092, .066, -.085), (.07, .13, .006)), ((.092, .066, -.085), (.07, .13, .006)), ((0, .112, -.085), (.12, .04, .006)))]
def tent(a, o, w, hh, d):
    """A blanket over a line, held at its corners, with a lantern and cushions inside. It is open at -z"""
    go = a.goods; q = np.random.default_rng(67); C_ = np.array([(.52, .12, .05), WOOL, (.52, .12, .05), WOOL, (.09, .17, .30), WOOL]); nu, nv = 30, 60
    def f(u, v): z = (u - .5) * d; s = 2 * v - 1; r = np.abs(s); sag = .05 * np.sin(u * PI); y = (hh - sag) * (1 - r ** 1.12) + .012; x = np.sign(s) * w / 2 * (r ** .94) * (1 - .10 * np.sin(r * PI)); fold = .016 * np.sin(u * 17 + s * 3) * r; return x + fold, y, z + .02 * np.sin(v * 9) * r
    v = np.linspace(0, 1, nv + 1)[:, None] * np.ones((1, nu + 1)); col = C_[np.floor(np.linspace(0, 1, nu + 1)[None, :] * 17.99).astype(int) % 6] * np.ones((nv + 1, 1, 1)); go.sheet(f, nu, nv, 'weave', col, gloss=.03, both=True)
    for z in (-d / 2 - .02, d / 2 + .02): go.tube([(0, 0, z), (0, hh + .06, z)], .017, 14, 'wood', PINE, gloss=.35); go.tube([(0, 0, z), (0, .012, z)], .06, 20, 'metal', BRASS, gloss=.6)
    go.tube([(0, hh + .02, -d / 2 - .02), (0, hh - .045, 0), (0, hh + .02, d / 2 + .02)], .006, 8, 'web', (.70, .65, .5), gloss=.05); [go.ball((s * w / 2 * 1.0, .02, z), .022, 'metal', BRASS, 12, 8, gloss=.6) for s in (-1, 1) for z in (-d / 2 + .06, d / 2 - .06)]
    cm.pad(go, (0, .004, .06), (w - .34, .085, d - .30), 'weave', (.10, .20, .24), k=6., fat=.06, n=20, gloss=.04, folds=.004); cm.cushion(a, (-.20, .085, d / 2 - .34), .34, 1, turn=.3, lean=-.5); cm.cushion(a, (.20, .085, d / 2 - .30), .32, 3, turn=-.25, lean=-.55)
    with a.at((0, hh - .30, d / 4)): go.tube([(0, .21, 0), (0, .09, 0)], .003, 6, 'metal', BRASS, gloss=.6); go.tube([(0, .085, 0), (0, .070, 0)], [.02, .045], 18, 'metal', BRASS, gloss=.6); go.tube([(0, .070, 0), (0, -.02, 0)], .038, 20, 'plast', (1., .74, .40), emit=5., gloss=.4); go.tube([(0, -.02, 0), (0, -.034, 0)], .046, 18, 'metal', BRASS, gloss=.6)
    light(a, (0, hh - .36, d / 4), (1, 0, 0), (0, -1, 0), .07, .07, 90., (1., .70, .36), 178); light(a, (0, hh - .22, d / 4), (1, 0, 0), (0, 0, -1), .07, .07, 45., (1., .70, .36), 178)
def scope(a, o, w, hh, d):
    """His telescope, turned to the round window"""
    go = a.goods; [go.beam((0, .78, 0), (.24 * math.sin(b), .01, .24 * math.cos(b)), .028, .020, 'wood', OAK2, b=.005, gloss=.45) for b in (0, 2.094, 4.189)]; [go.tube([(.24 * math.sin(b), 0, .24 * math.cos(b)), (.24 * math.sin(b), .016, .24 * math.cos(b))], .035, 16, 'metal', IRON_, gloss=.5) for b in (0, 2.094, 4.189)]; go.tube([(0, .74, 0), (0, .90, 0)], .024, 16, 'metal', BRASS, gloss=.7)
    with a.at((0, .97, 0), ax=-.42): go.tube([(0, 0, -.42), (0, 0, .10)], .036, 26, 'metal', BRASS, gloss=.76); go.tube([(0, 0, .10), (0, 0, .46)], .048, 28, 'leather', (.14, .055, .03), gloss=.4); [go.tube([(0, 0, z), (0, 0, z + .018)], r, 28, 'metal', BRASS, gloss=.76) for z, r in ((.10, .052), (.45, .054), (-.20, .040), (-.43, .040))]; go.tube([(0, 0, -.43), (0, 0, -.50)], .020, 18, 'metal', (.06, .06, .06), gloss=.4); go.tube([(0, 0, .466), (0, 0, .468)], .044, 26, 'plast', (.012, .014, .02), gloss=.95)
def shoe(a, c, ay, tint, kind, L=.27):
    """One shoe, its toe at -z"""
    go = a.goods
    with a.at(c, ay=ay, k=L / .27):
        t = pr(33); s = np.stack([.040 * np.sin(t) * (1 + .12 * np.cos(t)), 0 * t, .134 * np.cos(t)], 1); go.prism([(x, -z) for x, _, z in s[:-1]], 0, .022, 'rubber', (.62, .58, .48) if kind else (.06, .055, .05), bottom=False, gloss=.25)
        prof = curve([(0, .030, -.128), (0, .052, -.112), (0, .066, -.070), (0, .080, -.025), (0, .100, .010)], .012); f = lambda u, v: ((np.sin(v * PI * 2 - PI) * (.038 - .004 * np.abs(2 * u - 1) ** 3) * np.interp(u, [0, .06, .25, .5, .8, .95, 1], [.15, .70, 1, .90, .80, .74, .3])), .020 + np.interp(u, [0, .08, .3, .5, .6, .8, 1], [.018, .036, .052, .074, .086 + .05 * (kind == 2), .088 + .06 * (kind == 2), .080 + .055 * (kind == 2)]) * (.5 - .5 * np.cos(v * 2 * PI)) ** .62, (u - .5) * .262); go.sheet(f, 14, 14, 'leather' if kind != 1 else 'weave', tint, gloss=.32 if kind != 1 else .05, both=True); go.ball((0, .10 + .05 * (kind == 2), .062), (.026, .006, .045), 'cloth', (.03, .025, .02), 16, 8, gloss=0); [go.tube([(-.018, .088 - .010 * k, -.012 - .018 * k), (.018, .088 - .010 * k, -.016 - .018 * k)], .0022, 5, 'web', (.70, .66, .55), gloss=.05) for k in range(3)]
def shoes(a, o, w, hh, d):
    """What everybody takes off before going in, from the largest to the smallest, under a net of elastic bands"""
    g = a.room; [wood(g, (0, y, 0), (w, .024, d), OAK, grain=0, b=.006) for y in (.07, .26, hh - .012)]; [wood(g, (s * (w / 2 - .014), hh / 2, 0), (.028, hh, d), OAK2, grain=1) for s in (-1, 1)]; C_ = [(.13, .045, .02), (.05, .05, .055), (.40, .07, .04), (.08, .16, .26), (.30, .18, .07), (.16, .20, .13)]
    for r, y in enumerate((.082, .272)):
        for k in range(4):
            if r and k == 2: continue
            x = -w / 2 + .17 + k * .235; [shoe(a, (x + s * .046, y, .0), .03 * s, C_[(r * 4 + k) % 6], (r + k) % 3 if r else [0, 1, 0, 1][k], .27 - .014 * k) for s in (-1, 1)]
        strip(a.goods, [(x, y + .085, -d / 2 - .004) for x in np.linspace(-w / 2, w / 2, 9)], (0, 0, -1), .020, tint=(.10, .13, .20), both=False)
    [shoe(a, (-.30 + s * .036, hh, -.0), .06 * s, (.52, .10, .05), 1, .19) for s in (-1, 1)]; cm.cushion(a, (.25, hh, .02), .30, 2, turn=.2)
def cart(a, o, w, hh, d):
    """The laundry: a sack of canvas in a frame of tubes, with a net over it"""
    go = a.goods; q = np.random.default_rng(71); T = (.44, .45, .44); [go.tube(curve([(s * w / 2, .09, -d / 2), (s * w / 2, hh, -d / 2), (s * w / 2, hh, d / 2), (s * w / 2, .09, d / 2)], .06), .014, 10, 'metal', T, gloss=.6) for s in (-1, 1)]; [go.tube([(-w / 2, y, z), (w / 2, y, z)], .012, 10, 'metal', T, gloss=.6) for y in (.14, hh) for z in (-d / 2, d / 2)]; [go.tube([(s * w / 2 - .012, .045, z), (s * w / 2 + .012, .045, z)], .045, 20, 'rubber', DARK, gloss=.3) for s in (-1, 1) for z in (-d / 2, d / 2)]
    f = lambda u, v: (np.sign(np.cos(u * 2 * PI)) * np.abs(np.cos(u * 2 * PI)) ** .45 * (w / 2 - .02) * (.86 + .14 * v), .16 + (hh - .15) * v, np.sign(np.sin(u * 2 * PI)) * np.abs(np.sin(u * 2 * PI)) ** .45 * (d / 2 - .015) * (.84 + .16 * v) + .006 * np.sin(u * 40)); go.sheet(f, 48, 10, 'cloth', (.52, .47, .36), both=True, gloss=.05)
    for k in range(9): c = [(.46, .10, .05), (.09, .17, .30), WOOL, (.55, .36, .10), (.12, .22, .15), (.62, .58, .48)][k % 6]; cm.pad(go, (q.uniform(-.24, .24), hh - .20 + .02 * k, q.uniform(-.10, .10)), (q.uniform(.26, .40), .12, q.uniform(.22, .32)), ['weave', 'knit', 'cloth'][k % 3], c, k=2.8, fat=.10, n=9, gloss=.03, folds=.016, seed=k, turn=q.uniform(0, 3))
    card(a.ink, 'ink', 'k1', (0, hh * .55, -d / 2 + .010), .24, tint=(.07, .07, .08), gloss=.05)
def easy(a, o, w, hh, d): en.easy(a, w, hh, d)
def bean(a, o, w, hh, d):
    "A sack filled with something soft, for reading in"
    cm.pad(a.goods, (0, 0, 0), (w, hh, d), 'weave', (.09, .17, .30), k=2.3, fat=.06, n=24, gloss=.03, folds=.012, seed=9); ls.ball_(a) if False else None
def chest(a, o, w, hh, d):
    "An old sea chest at the foot of the berth"
    g, go = a.room, a.goods; [wood(g, (0, .10 + k * .14, 0), (w, .136, d), shade(OAK2, .06), grain=0, b=.008) for k in range(2)]; go.sheet(lambda u, v: ((u - .5) * w, .315 + (hh - .315) * np.sin(v * PI) ** .8, (v - .5) * -d), 2, 16, 'wood', OAK2, gloss=.4, both=True)
    for s in (-1, 1): go.poly([(s * w / 2, .31, d / 2)] + [(s * w / 2, .315 + (hh - .315) * math.sin(v * PI) ** .8, (v - .5) * -d) for v in np.linspace(0, 1, 13)] + [(s * w / 2, .31, -d / 2)], 'wood', OAK2, n=(s, 0, 0), axes=((0, 0, 1), (0, 1, 0)), gloss=.4)
    for x in (-w * .36, w * .36): t = np.linspace(0, 1, 17); strip(go, [(x, .03, -d / 2 - .002), (x, .30, -d / 2 - .002)], (0, 0, -1), .045, layer='metal', tint=IRON_, gloss=.5, both=False); strip(go, np.stack([0 * t + x, .319 + (hh - .315) * np.sin(t * PI) ** .8, (t - .5) * -d * 1.01], 1)[::-1], np.stack([0 * t, np.sin(t * PI) + .1, -np.cos(t * PI) * -1], 1)[::-1], .045, layer='metal', tint=IRON_, gloss=.5, both=False)
    go.box((0, .27, -d / 2 - .010), (.09, .11, .02), 'metal', BRASS, b=.004, gloss=.65)
MAKE = dict(easy=easy, bean=bean, chest=chest, berth=berth, desk=desk, seat=seat, stool=stool, ward=ward, shelf=shelf, low=low, tent=tent, scope=scope, shoes=shoes, cart=cart)
def things(a):
    for o in PLAN['things']:
        i, d_, x_ = o['on']; b = i * T30; c = (math.sin(b) * d_ + math.cos(b) * x_, Y, math.cos(b) * d_ - math.sin(b) * x_)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): n = len(a.goods.parts); MAKE[o['k']](a, o, *o['size']); print('  ', o['id'], sum(len(q[3]) for q in a.goods.parts[n:]))
def on(a, i, r, s, y, e=.0):
    """A frame on the wall between two cabins, seen from cabin i: s = -1 the left one, 1 the right one, r: how far from the shaft"""
    b = s * PI / 12; t = THICK / 2 + e; return (r * math.sin(b) - s * t * math.cos(b), y, r * math.cos(b) + s * t * math.sin(b)), s * 7 * PI / 12
def walls(a):
    W2 = Z0 * TAN
    with a.side(0, Y):  # hers: everything she has drawn, stars on the ceiling
        for r, s, y, n, w, t in ((8.45, 1, 1.42, 'ahome', .36, .05), (9.0, 1, 1.60, 'atree', .30, -.04), (9.52, 1, 1.38, 'afolk', .38, .03), (9.95, 1, 1.72, 'arain', .26, -.06), (8.72, 1, 1.86, 'acook', .24, .04), (10.9, -1, 1.45, 'aship', .34, -.03), (11.5, -1, 1.70, 'afish', .28, .05)):
            c, ay = on(a, 0, r, s, y)
            with a.at(c, ay=ay): cm.framed(a, n, (0, 0, -.002), w, tape=True, tilt=t)
        q = np.random.default_rng(72)
        for k in range(38):
            z = q.uniform(8.4, 12.2); x = q.uniform(-1, 1) * (z * TAN - .3); r = q.uniform(.028, .062); b = q.uniform(0, 6); e = b + np.arange(10) * PI / 5; R = np.where(np.arange(10) % 2, r * .42, r); a.goods.poly([(x + R[j] * math.cos(e[j]), H - .0145, z + R[j] * math.sin(e[j])) for j in range(10)][::-1], 'plast', (.62, .80, .42), n=(0, -1, 0), gloss=.2, emit=.55)
        cm.hopscotch(a, (-1.02, 0, 4.62), PI / 2) if False else None; cm.rug(a, (.25, 0, 9.7), 1.0); cm.pendant(a, .1, 2.30, 8.3, r=.17, tint=(.50, .33, .05), power=170.) if False else hang(a, .15, 2.32, 8.1, (.50, .33, .05), 900.)
    with a.side(-1, Y):
        c, ay = on(a, -1, 9.0, -1, 1.62)
        with a.at(c, ay=ay): cm.framed(a, 'psea', (0, 0, -.002), .46)
        cm.rug(a, (-.7, 0, 10.4), .85); hang(a, -.2, 2.32, 7.9, (.06, .16, .12), 760.)
    with a.side(1, Y):
        for r, s, y, n, w in ((10.55, -1, 1.55, 'phills', .40), (11.2, -1, 1.80, 'pdunes', .34)):
            c, ay = on(a, 1, r, s, y)
            with a.at(c, ay=ay): cm.framed(a, n, (0, 0, -.002), w)
        cm.rug(a, (.2, 0, 10.2), .95); hang(a, .15, 2.32, 7.9, (.42, .125, .05), 900.)
    with a.side(1, Y), a.at((0, 0, OUT), ay=PI): F.hooks(a, (0, 1.36, .0))
    with a.side(-1, Y), a.at((0, 0, OUT), ay=PI): F.board(a, (0, 1.36, .0), seed=5); cm.framed(a, 'ptown', (-.66, 1.75, -.004), .26) if False else None
    with a.side(2, Y), a.at((0, 0, OUT), ay=PI): cm.framed(a, 'pwood', (.28, 1.55, -.012), .40); cm.framed(a, 'pfield', (-.30, 1.55, -.012), .40)
    with a.side(-2, Y), a.at((0, 0, OUT), ay=PI): card(a.goods, 'signs', 'list0', (.0, 1.50, -.014), .30, gloss=.1); cm.framed(a, 'ptown', (-.52, 1.55, -.012), .34)
    with a.side(0, Y): cm.hopscotch(a, (-.62, .0075, 5.72), PI / 2)
def hang(a, x, y, z, tint, power):
    was = cm.H; cm.H = H; r = .17; g = a.goods
    with a.at((x, y, z)): prof = [(.030, .150), (.036, .135), (.050, .118), (r * .62, .085), (r * .90, .035), (r, .0)]; g.lathe(prof[::-1], 36, 'plast', tint, gloss=.62); g.lathe([(p[0] - .004, p[1] - .003) for p in prof], 36, 'plast', (.80, .76, .66), gloss=.4, emit=0); g.tube([(0, .145, 0), (0, H - y - .05, 0)], .009, 10, 'metal', BRASS, gloss=.6); g.tube([(0, H - y - .055, 0), (0, H - y - .015, 0)], [.045, .055], 20, 'metal', BRASS, gloss=.6); g.ball((0, .052, 0), .042, 'plast', (1., .80, .52), 20, 14, emit=1.7)
    light(a, (x, y + .018, z), (1, 0, 0), (0, -1, 0), .13, .13, power, WARM, 165); light(a, (x, y + .16, z), (1, 0, 0), (0, 1, 0), .2, .2, power * .30, WARM, 175); cm.H = was
def room(a):
    was = h.Y, h.H, h.PINK, h.WHITE, h.PALE; h.Y, h.H = Y, H; h.WHITE = CREAMW
    for i in range(-N, N + 1):
        h.core(a, i, Y, H, 4)
        with a.side(i, Y):
            decks(a, i); passage(a, i); i in FREE and hullside(a, i); lamp(a, (0, H - .075, 4.9), .8, 74., SOFT, w=.12, body=(.60, .56, .47), spread=160)
            wood(a.room, (0, H - .05, 5.90), (2 * 5.9 * TAN, .08, .05), OAK2, grain=0, b=.006)
    for j in range(-N, N): between(a, j)
    for s in (-1, 1): h.bulkhead(a, s, 'cabins', False)
    h.Y, h.H, h.PINK, h.WHITE, h.PALE = was
def lamps(a):
    with a.at((0, Y, 0)): pass

def mouse(a):
    """A mouse out of a drive: gray felt, a tail of string, ears of leather, and a key in its back that turns by itself (mousekey). Its nose at -z, its wheels on y = 0"""
    go = a.goods; f = lambda u, v: ((.030 * np.sin(u * PI) ** .62 * (1 - .35 * (1 - u) ** 2)) * np.cos(v * PI), .010 + (.052 * np.sin(u * PI) ** .55 * (.62 + .38 * u)) * np.sin(v * PI), (u - .5) * .125); go.sheet(f, 26, 18, 'cloth', (.34, .34, .35), gloss=.03, both=True); go.box((0, .010, 0), (.042, .006, .096), 'metal', IRON_, b=.002, gloss=.5)
    go.ball((0, .021, -.062), .0055, 'plast', (.05, .02, .02), 12, 8, gloss=.8); [go.ball((s * .0145, .038, -.043), .0038, 'plast', (.012, .012, .014), 12, 8, gloss=.95) for s in (-1, 1)]; [go.ball((s * .021, .058, -.022), (.0125, .0135, .003), 'leather', (.46, .20, .16), 16, 10, gloss=.2) for s in (-1, 1)]
    go.tube(curve([(0, .016, .060), (0, .020, .085), (.012, .022, .115), (.004, .030, .150), (-.012, .036, .170)], .008), [*np.linspace(.0034, .0016, len(curve([(0, .016, .060), (0, .020, .085), (.012, .022, .115), (.004, .030, .150), (-.012, .036, .170)], .008)))], 7, 'web', (.55, .22, .18), gloss=.05); [go.tube([(s * .022, .011, z), (s * .029, .011, z)], .011, 16, 'rubber', DARK, gloss=.3) for s in (-1, 1) for z in (-.032, .034)]; [go.tube([(s * .010, .020, -.058), (s * .040, .024 + .006 * k, -.066)], .0005, 4, 'web', (.70, .68, .6), caps=False) for s in (-1, 1) for k in range(3)]
def mousekey(a):
    """It stands on the mouse's back at (0, .066, .012), and turns round y"""
    go = a.goods; go.tube([(0, -.012, 0), (0, .022, 0)], .0032, 10, 'metal', BRASS, gloss=.75); t = pr(21); [go.tube(np.stack([s * .0125 + .0105 * np.cos(t), .031 + .0105 * np.sin(t), 0 * t], 1), .0030, 7, 'metal', BRASS, gloss=.75, caps=False) for s in (-1, 1)]
def pen(a): g = a.goods; g.tube([(0, 0, -.075), (0, 0, .055)], .0050, 12, 'plast', (.03, .05, .12), gloss=.7); g.tube([(0, 0, -.082), (0, 0, -.075)], [.0012, .0046], 10, 'metal', BRASS, gloss=.7); g.tube([(0, 0, .005), (0, 0, .010)], .0055, 12, 'metal', BRASS, gloss=.7)

def all_(a):
    cm.NOW[:] = [a]; n = lambda: sum(len(q[3]) for q in a.goods.parts); m = 0
    for f in (room, things, walls, lamps): f(a); print(f.__name__, n() - m); m = n()
    with a.at((0, Y, 0)): h.intercom(a); h.door(a, 'deck2' if False else 'hold', 4) if False else h.door(a, 'caution', 4)
if __name__ == '__main__':
    W = sys.argv[1]; t = time.time(); C = json.load(open(W + '/../tex/pack/cells.json')); kit.CELL.update(C); kit.CELL['dirt']['line'] = [.375, .94, .02, .02]; A_ = kit.Area('cabins'); all_(A_); G = {g.name: g.done() for g in (A_.room, A_.goods, A_.ink, A_.lens)}; G = {k: v for k, v in G.items() if v}; free = {}; n = len(kit.LIGHTS)
    for k, f in dict(mouse=mouse, mousekey=mousekey, pen=pen).items(): b = kit.Area(k); f(b); free['loose_' + k] = b.goods.done()
    for d in [*G.values(), *free.values()]: p, T = d['p'], d['tri']; f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); b = (f * d['n'][T].sum(1)).sum(1) < 0; T[b] = T[b][:, ::-1]; d['tri'] = T[np.linalg.norm(f, axis=1) > 1e-10]
    for k, d in G.items(): print(k, len(d['p']), 'corners', len(d['tri']), 'triangles')
    zones = [dict(y=(Y + .05, Y + H - .08), r=(OUT + .05, HULL + .05), a=PI * 5 / 12), dict(y=(Y, Y + 2.1), r=(3.3, 3.9), a=.2)]; grid = [dict(o=[-13.0, Y + .12, -.3], s=[.5, .4, .5], n=[53, 9, 28])]
    pickle.dump(dict(G=G, free=free, size=dict(room_cabins=2048), zones=zones, grid=grid, lights=kit.LIGHTS[:n], spots=[], own=[], grids=['cabins'], files=['cabins']), open(W + '/world.pkl', 'wb'), -1); print(n, 'lamps', round(time.time() - t), 's')
