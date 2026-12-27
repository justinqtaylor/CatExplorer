# Puts the market together. build(folder with models) returns the pieces; blend.py shows them, bake.py works out the light, pack.py writes the files of the game.
import math, numpy as np
import geo, town as T, stalls as S, square as Q, extras as X, kits as K, plan as P, yard as Y
from geo import Geo, R, noise, frame
NEAR = (44.8, -52.8, 75.2, -6.4)  # the ground of the market itself: x0, z0, x1, z1, on the grid of FAR (.8)
FAR = (-64., -56., 100., 56.)
BOX = dict(ground=NEAR, ground2=(38.4, -6.4, 84.8, 20.8), ground3=(38.4, -36., 44.8, -6.4), field=FAR)  # and the ground of the wide part: the south, and a strip behind the huts in the west
MAST = P.MAST

def dseg(x, z, a, b): d = np.subtract(b, a); t = np.clip(((x - a[0]) * d[0] + (z - a[1]) * d[1]) / (d @ d), 0, 1); return np.hypot(x - a[0] - t * d[0], z - a[1] - t * d[1])
def drect(x, z, c): s, k = math.sin(c['yaw']), math.cos(c['yaw']); dx, dz = x - c['x'], z - c['z']; u, v = dx * k - dz * s, dx * s + dz * k; return np.hypot(np.maximum(np.abs(u) - c['hx'], 0), np.maximum(np.abs(v) - c['hz'], 0))
def snow(x, z):
    """How the snow lies: (height, cover 0..1, how much it is trodden, how wet the stones are)"""
    walk, foot = np.full(np.shape(x), 9.), np.full(np.shape(x), 9.)
    for p, w in P.PATHS:
        for a, b in zip(p, p[1:]):
            if w < 1: foot = np.minimum(foot, dseg(x, z, a, b) / w * 2)  # a few people went here: trodden, but still white
            else: walk = np.minimum(walk, dseg(x, z, a, b) / w * 2)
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
    foot = 1 - np.clip((foot + .45 * n1 + .30 * n2 - .60) / 1.1, 0, 1); foot = foot * foot * (3 - 2 * foot); cover = cover * (1 - .30 * foot); h = h * (1 - .55 * foot); tread = np.maximum(tread, .95 * foot)
    for hx, hz, r, up in P.HEAPS: d = np.hypot(x - hx, z - hz) / r; e = np.clip(1 - (d * (1 + .22 * lump + .16 * n2)) ** 2, 0, 1) ** 1.35 * np.clip(drect_all(x, z) / .10, 0, 1); h = np.maximum(h, up * e * (1 + .20 * n2 + .12 * lump)); cover = np.maximum(cover, np.clip(e * 9, 0, 1)); tread = tread * (1 - np.clip(e * 5, 0, 1))
    for a, b in ((Q.A0, Q.A1), (Q.A1, Q.A2), (Q.A2, Q.A3)):  # under the arches it only blows in a little way
        t = np.subtract(b, a) / math.dist(a, b); u, v = (x - a[0]) * t[0] + (z - a[1]) * t[1], (x - a[0]) * t[1] - (z - a[1]) * t[0]; e = np.clip((v - .10 + .35 * n1) / .7, 0, 1) * ((u > -.2) & (u < math.dist(a, b) + .2) & (v < 11)); h = h * (1 - e); cover = cover * (1 - e * .97)
    for n, lx, lz, r in P.SWEPT: q = P.spot(n, lx, lz); e = 1 - np.clip((np.hypot(x - q[0], z - q[1]) / r * (1 + .16 * n2) - .72) / .42, 0, 1); e = e * e * (3 - 2 * e); h = h * (1 - e); cover = cover * (1 - e * .97)
    a, b, w = P.ICE[:2], P.ICE[2:4], P.ICE[4]; d = dseg(x, z, a, b) / (w / 2); e = 1 - np.clip((d - 1.02) / .16, 0, 1); h = h * (1 - e) + np.exp(-((d - 1.45) / .28) ** 2) * (.05 + .03 * n1) * (d > .9); cover = np.maximum(cover * (1 - e), np.exp(-((d - 1.45) / .28) ** 2))  # nothing lies on the slide, but along both its edges
    wet = np.clip(free * 1.1 + .25 * n1, 0, 1) * (1 - under * .8)
    for wx, wz, r in P.WARM: e = 1 - np.clip((np.hypot(x - wx, z - wz) / r * (1 + .22 * n2 + .10 * lump) - .62) / .42, 0, 1); e = e * e * (3 - 2 * e); h = h * (1 - e); cover = cover * (1 - e); wet = np.maximum(wet, e * .75)
    return h * (1 - under), cover, tread, wet
def drect_all(x, z):
    d = np.full(np.shape(x), 9.)
    for c in S.COL:
        if not c.get('roof') and c['bottom'] < .1 and c['top'] > .5: d = np.minimum(d, drect(x, z, c))
    return d
def ground(name, box, step, hole=None):
    g = Geo(name, 'flat'); x0, z0, x1, z1 = box; nx, nz = round((x1 - x0) / step), round((z1 - z0) / step); X, Z = np.meshgrid(np.linspace(x0, x1, nx + 1), np.linspace(z0, z1, nz + 1)); H, C, D, WET = snow(X, Z)
    dz, dx = np.gradient(H, (z1 - z0) / nz, (x1 - x0) / nx); N = np.stack([-dx, np.ones_like(H), -dz], -1); N /= np.linalg.norm(N, axis=-1, keepdims=True); i = (np.arange(nz)[:, None] * (nx + 1) + np.arange(nx)); cx, cz = (X[:-1, :-1] + X[1:, 1:]) / 2, (Z[:-1, :-1] + Z[1:, 1:]) / 2; keep = ~np.any([(cx > h[0]) & (cx < h[2]) & (cz > h[1]) & (cz < h[3]) for h in hole or [(0, 0, 0, 0)]], 0); i = i[keep]
    T_ = np.concatenate([np.stack([i, i + nx + 1, i + nx + 2], 1), np.stack([i, i + nx + 2, i + 1], 1)]); PT = np.stack([X, H, Z], -1).reshape(-1, 3); g.put(PT, N.reshape(-1, 3), PT[:, [0, 2]] / 1.5, T_, 'cob', (.085, .085, .09), gloss=(WET * .55).reshape(-1), snow=C.reshape(-1), emit=0.); d = g.done(); d['tread'] = D.reshape(-1); return d, dict(x0=x0, z0=z0, x1=x1, z1=z1, nx=nx, nz=nz, h=H)

def build(props, only=None):
    S.HERE['props'] = props; house, near, far, goods, green, farv, farf = Geo('house'), Geo('near'), Geo('far'), Geo('goods', 'dots'), Geo('green', 'dots'), Geo('farv', 'dots'), Geo('farf', 'dots'); near2, goods2, green2 = Geo('near2'), Geo('goods2', 'dots'), Geo('green2', 'dots')
    T.ROOMS[0] = farv; Q.corner(house); T.ROOMS[0] = None
    KIT = dict(chestnuts=S.chestnuts, potter=S.potter, glass=S.glassware, wine2=lambda g, v, f, **k: K.wine(g, v, f, k_='wine2', seed=83, tint=(.40, .22, .10), roofc=(.05, .085, .055), **k))
    for n, (x, z, a, w, d) in P.HUTS.items():
        fr = dict(at=(x, 0, z), ay=a); f = KIT.get(n) or getattr(K, n); S.HERE['stain'] = P.STAIN[n]
        with near.at(**fr), goods.at(**fr), green.at(**fr): f(near, goods, green, **({} if n in ('chestnuts', 'potter', 'glass') else dict(w=w, d=d)))
    S.HERE['stain'] = None; a = P.HUTS['potter'][2]; o = P.spot('potter', P.WHEEL[0], P.WHEEL[2]); o = (o[0], 0, o[1])
    with near.at(o, a), goods.at(o, a), green.at(o, a): S.wheelplace(near, goods, green)
    o = P.spot('potter', P.STAND[0], P.STAND[2]); o = (o[0], 0, o[1])
    with near.at(o, a - .25), goods.at(o, a - .25): S.platestand(near, goods)
    for i, (px, pz, pa) in enumerate(P.POSTS): n = i < 4; i in P.YARDPOSTS or S.post(near if n else far, goods if n else farv, (px, 0, pz), pa)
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
    # the rink: only its size for now
    for a, b in (((8, 4), (30, 4)), ((30, 4), (30, 20)), ((30, 20), (8, 20)), ((8, 20), (8, 4))): far.beam((a[0], .55, a[1]), (b[0], .55, b[1]), .06, 1.1, 'paint', (.62, .64, .68), b=.01, gloss=.5); far.beam((a[0], 1.13, a[1]), (b[0], 1.13, b[1]), .12, .08, 'paint', (.30, .03, .03), b=.02, gloss=.5); S.COL.append(dict(x=(a[0] + b[0]) / 2, z=(a[1] + b[1]) / 2, hx=abs(a[0] - b[0]) / 2 + .05, hz=abs(a[1] - b[1]) / 2 + .05, bottom=0, top=1.15, yaw=0)); S.string(far, farv, [(a[0], 3.4, a[1]), (b[0], 3.4, b[1])], .30, (1., .82, .62), .016, sag=.4)
    far.poly([(8, .06, 20), (30, .06, 20), (30, .06, 4), (8, .06, 4)], 'snow', (.62, .72, .80), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.75)
    Q.rest(far); cut = dict(bulbs=len(S.BULBS), col=len(S.COL), mark=list(S.MARK)); Y.yard(near2, goods2, green2)  # from here on everything goes into the second file
    gr, hf = ground('ground', NEAR, .14); g2, _ = ground('ground2', BOX['ground2'], .2); g3, _ = ground('ground3', BOX['ground3'], .2); fl, _ = ground('field', FAR, .8, [BOX[k] for k in ('ground', 'ground2', 'ground3')])
    S.MARK['steam'] = [[round(float(v), 3) for v in m[:3]] + [int(m[3]) if len(m) > 3 else 1] for m in K.MARKS]
    S.MARK['huts'] = {n: [float(v) for v in h] for n, h in P.HUTS.items()}
    T.SPOTS[:] = [(p, d, pw * 1.75, c, k) for p, d, pw, c, k in T.SPOTS]
    return dict(house=house.done(), near=near.done(), far=far.done(), goods=goods.done(), green=green.done(), farv=farv.done(), farf=farf.done(), near2=near2.done(), goods2=goods2.done(), green2=green2.done(), ground=gr, ground2=g2, ground3=g3, field=fl), hf, cut
