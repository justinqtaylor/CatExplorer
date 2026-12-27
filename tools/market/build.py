# Puts the market together. build(folder with models) returns the pieces; blend.py shows them, bake.py works out the light, pack.py writes the files of the game.
import math, numpy as np
import geo, town as T, stalls as S, square as Q, extras as X, kits as K, plan as P
from geo import Geo, R, noise, frame
NEAR = (44.8, -52.8, 75.2, -6.4)  # the ground of the market itself: x0, z0, x1, z1, on the grid of FAR (.8)
FAR = (-64., -56., 100., 56.)
MAST = P.MAST

def dseg(x, z, a, b): d = np.subtract(b, a); t = np.clip(((x - a[0]) * d[0] + (z - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(x - a[0] - t * d[0], z - a[1] - t * d[1])
def drect(x, z, c): s, k = math.sin(c['yaw']), math.cos(c['yaw']); dx, dz = x - c['x'], z - c['z']; u, v = dx * k - dz * s, dx * s + dz * k; return np.hypot(np.maximum(np.abs(u) - c['hx'], 0), np.maximum(np.abs(v) - c['hz'], 0))
def snow(x, z):
    """How the snow lies: (height, cover 0..1, how much it is trodden, how wet the stones are)"""
    walk = np.full(np.shape(x), 9.)
    for p, w in P.PATHS:
        for a, b in zip(p, p[1:]): walk = np.minimum(walk, dseg(x, z, a, b) / w * 2)
    walk = walk + .32 * noise(x, z, .55, 3) + .20 * noise(x, z, 1.9, 4); free = 1 - np.clip((walk - .55) / .75, 0, 1); free = free * free * (3 - 2 * free)
    wall = np.full(np.shape(x), 9.)
    for a, b in ((Q.A0, Q.A1), (Q.A1, Q.A2), (Q.A2, Q.A3), ((71.6, -53.6), (75.2, -48.2)), ((75.2, -48.2), (92, -58)), ((40.2, -31.2), (40.9, -42.4)), ((7.2, -28.2), (40.2, -31.2)), ((-38, -26), (7, -28.2))): wall = np.minimum(wall, dseg(x, z, a, b))
    hut = np.full(np.shape(x), 9.); under = np.zeros(np.shape(x))
    for c in S.COL:
        if c.get('roof'): under = np.maximum(under, 1 - np.clip(drect(x, z, {**c, 'hx': c['hx'] - .15, 'hz': c['hz'] - .15}) / .35, 0, 1))
        elif c['bottom'] < .1: hut = np.minimum(hut, drect(x, z, c))
    n1, n2 = noise(x, z, .9, 8), noise(x, z, 3.1, 9); lump = noise(x, z, 6.5, 10, 3)
    bank = np.exp(-((wall - .75) / .55) ** 2) * (.20 + .12 * n1) + np.exp(-((hut - .42) / .28) ** 2) * (.11 + .07 * n1) * (1 - under); bank = bank * (1 - free * .95) * np.clip(.75 + .6 * noise(x, z, .42, 21), 0, 1.4)
    cover = np.clip(1.05 - free * 1.25 + .14 * n2 + .10 * lump + bank * 2.2, 0, 1) * (1 - under * .93); tread = np.clip(1.3 - np.clip(walk - .7, 0, 3) * .55 + .3 * n2, 0, 1) * (1 - np.clip(bank * 6, 0, 1)); h = cover ** 1.5 * (.050 + .020 * n1 + .016 * n2 * tread + .013 * lump * tread) + bank * cover
    for hx, hz, r, up in P.HEAPS: d = np.hypot(x - hx, z - hz) / r; e = np.clip(1 - (d * (1 + .22 * lump + .16 * n2)) ** 2, 0, 1) ** 1.35 * np.clip(drect_all(x, z) / .10, 0, 1); h = np.maximum(h, up * e * (1 + .20 * n2 + .12 * lump)); cover = np.maximum(cover, np.clip(e * 9, 0, 1)); tread = tread * (1 - np.clip(e * 5, 0, 1))
    for a, b in ((Q.A0, Q.A1), (Q.A1, Q.A2), (Q.A2, Q.A3)):  # under the arches it only blows in a little way
        t = np.subtract(b, a) / math.dist(a, b); u, v = (x - a[0]) * t[0] + (z - a[1]) * t[1], (x - a[0]) * t[1] - (z - a[1]) * t[0]; e = np.clip((v - .10 + .35 * n1) / .7, 0, 1) * ((u > -.2) & (u < math.dist(a, b) + .2) & (v < 11)); h = h * (1 - e); cover = cover * (1 - e * .97)
    for n, lx, lz, r in P.SWEPT: q = P.spot(n, lx, lz); e = 1 - np.clip((np.hypot(x - q[0], z - q[1]) / r * (1 + .16 * n2) - .72) / .42, 0, 1); e = e * e * (3 - 2 * e); h = h * (1 - e); cover = cover * (1 - e * .97)
    return h * (1 - under), cover, tread, np.clip(free * 1.1 + .25 * n1, 0, 1) * (1 - under * .8)
def drect_all(x, z):
    d = np.full(np.shape(x), 9.)
    for c in S.COL:
        if not c.get('roof') and c['bottom'] < .1 and c['top'] > .5: d = np.minimum(d, drect(x, z, c))
    return d
def ground(name, box, step, hole=None):
    g = Geo(name, 'flat'); x0, z0, x1, z1 = box; nx, nz = round((x1 - x0) / step), round((z1 - z0) / step); X, Z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1)); H, C, D, WET = snow(X, Z)
    if hole: e = np.clip(np.minimum.reduce([X - hole[0], hole[2] - X, Z - hole[1], hole[3] - Z]) / .4, 0, 1); H = H - .0 * e
    dz, dx = np.gradient(H, (z1 - z0) / nz, (x1 - x0) / nx); N = np.stack([-dx, np.ones_like(H), -dz], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); i = (np.arange(nz)[:, None] * (nx + 1) + np.arange(nx)); cx, cz = (X[:-1, :-1] + X[1:, 1:]) / 2, (Z[:-1, :-1] + Z[1:, 1:]) / 2; keep = np.ones_like(cx, bool) if hole is None else ~((cx > hole[0]) & (cx < hole[2]) & (cz > hole[1]) & (cz < hole[3])); i = i[keep]
    T_ = np.concatenate([np.stack([i, i + nx + 1, i + nx + 2], 1), np.stack([i, i + nx + 2, i + 1], 1)]); PT = np.stack([X, H, Z], -1).reshape(-1, 3); g.put(PT, N.reshape(-1, 3), PT[:, [0, 2]] / 1.5, T_, 'cob', (.085, .085, .09), gloss=(WET * .55).reshape(-1), snow=C.reshape(-1), emit=0.); d = g.done(); d['tread'] = D.reshape(-1); return d, dict(x0=x0, z0=z0, x1=x1, z1=z1, nx=nx, nz=nz, h=H)

def build(props, only=None):
    S.HERE['props'] = props; house, near, far, goods, green, farv, farf = Geo('house'), Geo('near'), Geo('far'), Geo('goods', 'dots'), Geo('green', 'dots'), Geo('farv', 'dots'), Geo('farf', 'dots')
    T.ROOMS[0] = farv; Q.corner(house); T.ROOMS[0] = None
    KIT = dict(chestnuts=S.chestnuts, potter=S.potter, glass=S.glassware, wine2=lambda g, v, f, **k: K.wine(g, v, f, k_='wine2', seed=83, tint=(.40, .22, .10), roofc=(.05, .085, .055), **k))
    for n, (x, z, a, w, d) in P.HUTS.items():
        fr = dict(at=(x, 0, z), ay=a); f = KIT.get(n) or getattr(K, n); S.HERE['stain'] = P.STAIN[n]
        with near.at(**fr), goods.at(**fr), green.at(**fr): f(near, goods, green, **({} if n in ('chestnuts', 'potter', 'glass') else dict(w=w, d=d)))
    S.HERE['stain'] = None; a = P.HUTS['potter'][2]; o = P.spot('potter', P.WHEEL[0], P.WHEEL[2]); o = (o[0], 0, o[1])
    with near.at(o, a), goods.at(o, a), green.at(o, a): S.wheelplace(near, goods, green)
    o = P.spot('potter', P.STAND[0], P.STAND[2]); o = (o[0], 0, o[1])
    with near.at(o, a - .25), goods.at(o, a - .25): S.platestand(near, goods)
    for i, (px, pz, pa) in enumerate(P.POSTS): n = i < 4; S.post(near if n else far, goods if n else farv, (px, 0, pz), pa)
    barrel = lambda x, z, ay: (X.barrel(goods, (x, 0, z), ay, .92, snow=.8), S.COL.append(dict(x=x, z=z, hx=.31, hz=.31, bottom=0, top=.80, yaw=ay)))
    for i, (n, h, lx, lz, t, *r) in enumerate(P.GAPS):
        x, z = P.spot(h, lx, lz); at, ay = (x, 0, z), P.turned(h) + t
        if n == 'crates': X.crates(goods, at, ay, *r)
        elif n == 'boxes': X.boxes(goods, at, ay, *r, seed=i)
        elif n == 'bin': X.bin_(goods, at, ay)
        elif n == 'truck': X.truck(goods, at, ay)
        elif n == 'tables': X.tables(near, goods, at, ay, *r)
        elif n == 'bale': X.bale(goods, at, ay, seed=i)
        elif n == 'bale2': X.bale(goods, (x, .36, z), ay, .94, seed=i)
        elif n == 'straw': X.straw(goods, at, 1.05, .95, 1500, ay, seed=i)
        elif n == 'bed': [X.straw(goods, at, .66 - .10 * j, .60 - .10 * j, 1900 - 350 * j, ay, seed=70 + j, y=.004 + .013 * j) for j in range(4)]; S.MARK['bed'] = dict(x=x, y=.045, z=z, yaw=ay)
        elif n == 'firewood': X.firewood(goods, at, ay, *r, h=[.95, 1.1, .85][i % 3])
        elif n == 'barrel': barrel(x, z, i * 1.3)
        elif n == 'knits':  # where Baba Reghina sits: a stool, and her basket with the yarn
            S.prop(goods, 'wooden_stool_01', at, ay, 1.); S.COL.append(dict(x=x, z=z, hx=.30, hz=.30, bottom=0, top=1.25, yaw=ay, tag='person')); q = P.spot(h, lx + .50, lz + .16); S.MARK['yarn'] = dict(x=q[0], y=.0, z=q[1], yaw=ay); S.MARK['reghina'] = dict(x=x, y=.0, z=z, yaw=ay); S.prop(goods, 'wicker_basket_01', (q[0], 0, q[1]), .4, 1.25)
            for j, (u, w, y_, c) in enumerate(((-.09, .03, .075, (.62, .57, .48)), (.08, .07, .075, (.17, .155, .145)), (.02, -.08, .075, (.34, .035, .04)), (.0, .02, .135, (.40, .33, .25)))): K.yarn(goods, (q[0] + u, y_, q[1] + w), .052, c)
        elif n == 'spade': S.prop(goods, 'rusted_spade_01', at, ay, 1.15, ax=-.16)
        elif n == 'ladder': S.prop(goods, 'wooden_ladder', at, ay, 1.25); S.COL.append(dict(x=x, z=z, hx=.45, hz=.25, bottom=0, top=1.5, yaw=ay))
        elif n == 'sacks': S.sack(goods, at, .22, .45, ay, fill=False); q = P.spot(h, lx + .34, lz + .14); S.sack(goods, (q[0], 0, q[1]), .19, .38, ay + 1, fill=False); S.COL.append(dict(x=(x + q[0]) / 2, z=(z + q[1]) / 2, hx=.38, hz=.24, bottom=0, top=.42, yaw=P.turned(h)))
        elif n == 'fir': h_ = t; S.firtree(green, goods, (x, .02, z), h_, h_ * .35, seed=20 + i, balls=0, lamps=80 if i % 2 else 0); S.COL.append(dict(x=x, z=z, hx=.18, hz=.18, bottom=0, top=h_ * .8, yaw=0, tag='trunk'))
    for x, z, a, n in P.TABLES: X.bartable(near, goods, green, (x, z), a, n, lamp=n != 2)
    for x, z, a, L in P.BENCHES: X.bench(near, goods, (x, z), a, L)
    for x, z, a in P.SLEDS: X.sled(near, goods, (x, z), a)
    for i, (x, z, h, s) in enumerate(P.TUBS): X.tub(goods, green, (x, z), h, 60 + s)
    for pts, mat in P.CABLES: X.cables(goods, pts, 2, mat)
    X.cart(near, goods, green, (62.6, -47.9), 2.5); X.favortree(near, goods, green, P.TREE)
    for a, b in P.SWAGS:  # garlands with lamps from roof to roof
        a, b = (a[0], 2.62, a[1]), (b[0], 2.62, b[1]); S.garland(green, goods, [a, b], .070, 70, .34, 7, snow=.35); S.string(near, goods, [(a[0], 2.70, a[2]), (b[0], 2.70, b[2])], .13, sag=.40, size=.013)
    x, z = P.spot('chestnuts', 1.41, 1.0); X.wreath(green, goods, (x, 1.62, z), .19, P.turned('chestnuts'))
    for i, (n, sg, k) in enumerate(P.WALLS):
        x, z, a, *_ = P.HUTS[n]; fr = dict(at=(x, 0, z), ay=a)
        with near.at(**fr), goods.at(**fr), green.at(**fr): X.side(near, goods, green, k, P.HUTS[n], sg, i, P.BRIGHT.get(n, .55))
    x, z = P.spot('chestnuts', 1.75, .62); X.apples(goods, (x, .01, z), P.turned('chestnuts') + 1.2); X.near_col(x, z, .3)
    for i, (hx, hz, ha, sg) in enumerate(P.HUTFAR):
        q = [3.0, 2.7, 3.2, 2.8, 2.9][i % 5]; fr = dict(at=(hx, 0, hz), ay=ha)
        with far.at(**fr), farv.at(**fr), farf.at(**fr): S.hut(far, farv, farf, q, 2.2 + .2 * (i % 2), 2.1 + .06 * (i % 3), .86 + .05 * (i % 4), tint=[(.56, .315, .115), (.50, .27, .10), (.62, .37, .15), (.40, .22, .10)][i % 4], sign=sg, near=False, closed=True, seed=60 + i, roofc=[(.30, .028, .024), (.24, .03, .025), (.10, .045, .03)][i % 3], star_=i % 3 != 1)
    mx, mz = MAST; HOUSES = ((Q.A0, Q.A1), (Q.A1, Q.A2), (Q.A2, Q.A3), ((40.2, -31.2), (40.9, -42.4)), ((71.6, -53.6), (75.2, -48.2)), ((75.2, -48.2), (92, -58)))
    def reach(a):
        d = np.array([math.sin(a), math.cos(a)]); best = 25 + 3 * math.sin(a * 2 + 1), 5.6
        for p, q in HOUSES:
            p, q = np.array(p, float), np.array(q, float); e = q - p; k = d[0] * e[1] - d[1] * e[0]
            if abs(k) < 1e-6: continue
            o = p - MAST; t = (o[0] * e[1] - o[1] * e[0]) / k; u = (o[0] * d[1] - o[1] * d[0]) / k
            if 0 < t < 38 and 0 <= u <= 1: best = min(best, (t - .12, 6.45)) if best[1] > 6 else (t - .12, 6.45)
        return best
    S.tent(far, farv, MAST, reach); S.bigtree(far, farv, farf, (27, -13))
    # the rink and the merry-go-round: only their size for now
    for a, b in (((8, 4), (30, 4)), ((30, 4), (30, 20)), ((30, 20), (8, 20)), ((8, 20), (8, 4))): far.beam((a[0], .55, a[1]), (b[0], .55, b[1]), .06, 1.1, 'paint', (.62, .64, .68), b=.01, gloss=.5); far.beam((a[0], 1.13, a[1]), (b[0], 1.13, b[1]), .12, .08, 'paint', (.30, .03, .03), b=.02, gloss=.5); S.COL.append(dict(x=(a[0] + b[0]) / 2, z=(a[1] + b[1]) / 2, hx=abs(a[0] - b[0]) / 2 + .05, hz=abs(a[1] - b[1]) / 2 + .05, bottom=0, top=1.15, yaw=0)); S.string(far, farv, [(a[0], 3.4, a[1]), (b[0], 3.4, b[1])], .30, (1., .82, .62), .016, sag=.4)
    far.poly([(8, .06, 20), (30, .06, 20), (30, .06, 4), (8, .06, 4)], 'snow', (.62, .72, .80), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.75)
    with far.at((71.5, 0, -8.5)), farv.at((71.5, 0, -8.5)):
        far.lathe([(3.6, 0), (3.6, .35), (.01, .36)], 32, 'dark', (.30, .06, .05), hard=(1,)); far.lathe([(.5, .36), (.5, 3.2)], 16, 'paint', (.62, .50, .28)); u = np.linspace(0, 1, 49); far.sheet(lambda a, b: ((3.9 * (1 - b) + .1) * np.sin(a * 6.2832), 3.2 + 1.5 * b ** 1.4, (3.9 * (1 - b) + .1) * np.cos(a * 6.2832)), 48, 4, 'linen', np.where((np.floor(np.meshgrid(np.linspace(0, 1, 49) * 24, np.zeros(5))[0]) % 2)[..., None] > 0, np.array([.42, .03, .03]), np.array([.72, .66, .54])), both=True, flip=True, snow=.45)
        [far.tube([(3.3 * math.sin(a), .3, 3.3 * math.cos(a)), (3.3 * math.sin(a), 3.3, 3.3 * math.cos(a))], .035, 8, 'paint', (.62, .44, .14), gloss=.7) for a in np.arange(12) * math.pi / 6]; S.string(far, farv, [(3.95 * math.sin(a), 3.16, 3.95 * math.cos(a)) for a in np.linspace(0, 6.2832, 33)], .16, size=.018, k=1.); S.col(far, (0, 1.7, 0), (6.6, 3.4, 6.6))
    Q.rest(far); gr, hf = ground('ground', NEAR, .14); fl, _ = ground('field', FAR, .8, NEAR)
    S.MARK['steam'] = [[round(float(v), 3) for v in m[:3]] + [int(m[3]) if len(m) > 3 else 1] for m in K.MARKS]
    S.MARK['huts'] = {n: [float(v) for v in h] for n, h in P.HUTS.items()}
    T.SPOTS[:] = [(p, d, pw * 1.75, c, k) for p, d, pw, c, k in T.SPOTS]
    return dict(house=house.done(), near=near.done(), far=far.done(), goods=goods.done(), green=green.done(), farv=farv.done(), farf=farf.done(), ground=gr, field=fl), hf
