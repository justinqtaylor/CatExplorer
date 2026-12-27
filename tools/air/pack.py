# python pack.py <work folder> <public/photo/air> : what the plane sees, from the pictures and lists of maps.mjs, crowns.cjs and ground.cjs. Needs numpy, scipy and Pillow with AVIF.
import sys, os, json, glob, gzip, struct
import numpy as np
from PIL import Image
from scipy import ndimage as nd
W, OUT = sys.argv[1] + '/', sys.argv[2] + '/'; only = set(sys.argv[3:]); os.makedirs(OUT, exist_ok=True); J = json.load(open(W + 'maps.json')); B = J['box']; X0, Z0, NX, NZ = B['x0'], B['z0'], B['w'], B['h']; PEAK = 1.1
do = lambda k: not only or k in only
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
code = lambda c: np.where(c < 0.0031308, c * 12.92, 1.055 * np.power(np.maximum(c, 1e-9), 1 / 2.4) - 0.055)
def save(a, name, q, sub='4:2:0'): Image.fromarray(a).save(OUT + name, quality=q, subsampling=sub, speed=3); print(name, os.path.getsize(OUT + name) // 1024, 'KB')
rs = np.random.RandomState(7)
def cloud(h, w, size, octaves=4, seed=0):
    """Soft noise, 0 to 1, its largest forms `size` points wide."""
    r = np.random.RandomState(seed); o = np.zeros((h, w), np.float32); k = 1.0; s = 0
    for _ in range(octaves):
        g = r.rand(int(h / size) + 4, int(w / size) + 4).astype(np.float32); y = np.arange(h, dtype=np.float32) / size + 0.5; x = np.arange(w, dtype=np.float32) / size + 0.5; o += k * nd.map_coordinates(g, np.meshgrid(y, x, indexing='ij'), order=3, mode='nearest', prefilter=False); s += k; k *= 0.5; size /= 2
    o /= s; return np.clip((o - 0.5) * 1.9 + 0.5, 0, 1)
# ---- heights and how far it is to the sea
near = np.fromfile(W + 'near.f32', np.float32).reshape(J['near']['nz'], J['near']['nx']); far = np.fromfile(W + 'far.f32', np.float32).reshape(J['far']['nz'], J['far']['nx']); M = J['map']; out4 = np.fromfile(W + 'sea.f32', np.float32).reshape(M['nz'], M['nx'])
xs, zs = X0 + np.arange(NX) + 0.5, Z0 + np.arange(NZ) + 0.5
def at(a, g, x, z, order=1): return nd.map_coordinates(a, np.meshgrid((z - g['z0']) / g['cell'], (x - g['x0']) / g['cell'], indexing='ij'), order=order, mode='nearest')
# The game knows the bed of the sea only close to the island. Further out it goes on here: a white bay in the north, and a wall that follows the west coast and runs on straight beyond the point
_F = J['far']; _fx, _fz = _F['x0'] + np.arange(_F['nx']) * 16.0, _F['z0'] + np.arange(_F['nz']) * 16.0; _n = [cloud(_F['nz'], _F['nx'], c, 4, 30 + i) for i, c in enumerate((60, 22, 9))]; _out = nd.distance_transform_edt(far < 0.1) * 16.0; _out = nd.gaussian_filter(_out, 2)
def refine(h, x, z):
    X, Z = np.meshgrid(x, z); n1, n2, n3 = [at(n, _F, x, z) for n in _n]; d = at(_out, _F, x, z); D = -h
    wall = -318 - 0.088 * np.minimum(0, X + 2400) - 190 * smooth(900, 2300, X) - 0.07 * np.maximum(0, X - 1800) + 44 * (n2 - 0.5) + 18 * (n3 - 0.5); inside = Z - wall; north = smooth(2600, 1300, Z - (X - 1500) * 0.25) * smooth(700, 1300, X)
    bank = north * (3.0 + 5.2 * smooth(200, 3400, d) + 3.0 * (n1 - 0.5) * smooth(100, 700, d)) + (1 - north) * (10 + 15 * smooth(300, 2700, d) + 5 * (n1 - 0.5)); bank = np.maximum(bank, 1.5) * (1 + 0.5 * (n2 - 0.5))
    own = np.maximum.reduce([smooth(1450, 2380, X + 300 * (n2 - 0.5)), smooth(1080, 1350, X) * smooth(-230, -330, Z), smooth(2450, 3420, Z), smooth(-3420, -3760, X)]); keep = smooth(0.5, 2.5, D); D2 = np.where(D > 0, D * (1 + 0.55 * (n2 - 0.5) * keep * smooth(26, 14, D)), D); D2 = D2 * (1 - own) + np.where(D > 0, bank, D) * own
    drop = smooth(26, -95, inside) * np.maximum(smooth(800, 1080, X), smooth(-3420, -3700, X)); D2 = np.where(D > 0, D2 + (np.maximum(D2, 40) - D2) * drop, D2); return -D2
near = refine(near, J['near']['x0'] + np.arange(near.shape[1]) * 4.0, J['near']['z0'] + np.arange(near.shape[0]) * 4.0); far = refine(far, _fx, _fz)
# ---- the ground, a point for every metre
if do('ground'):
    G = np.zeros((NZ, NX, 3), np.float32); have = np.zeros((NZ, NX), bool)
    for f in glob.glob(W + 'ground2/*.f32'):
        x, z = os.path.basename(f)[:-4].split('_'); x = int(x) - X0; z = int(z) - Z0; a = np.fromfile(f, np.float32).reshape(256, 256, 3); h, w = min(256, NZ - z), min(256, NX - x); G[z:z + h, x:x + w] = a[:h, :w]; have[z:z + h, x:x + w] = True
    u = at(out4, M, xs, zs); sand = np.median(G[have & (u > 30)], 0); print('sand', sand); G[~have] = sand
    cov = np.fromfile(W + 'cov.i8', np.int8).reshape(NZ, NX, 2)[..., 0].astype(np.float32) / 100
    # Out in the sea only the sand is left: what the shadows of the edge of a square did there goes away
    k = smooth(18, 40, u)[..., None]; G = G * (1 - k) + (sand * (1 + (cloud(NZ, NX, 90, 4, 3)[..., None] - 0.5) * 0.12)) * k
    # Where nobody walks, seen from far: the scrub is browner and denser, and old beach ridges run through it, as they do there
    lum = G @ np.array([0.3, 0.55, 0.15], np.float32); dry = at(np.fromfile(W + 'pond.f32', np.float32).reshape(M['nz'], M['nx']), M, xs, zs) < 0; veg = dry * nd.gaussian_filter(np.clip((G[..., 1] - G[..., 2]) / np.maximum(lum, 0.02) * 2.2, 0, 1), 5); land = smooth(-6, -30, u); ax, az = 640.0, 1330.0; d = np.hypot(*np.meshgrid(xs - ax, zs - az)); away = smooth(260, 900, d) * land
    n1, n2, n3 = cloud(NZ, NX, 420, 5, 1), cloud(NZ, NX, 110, 4, 2), cloud(NZ, NX, 26, 3, 4)
    north = nd.distance_transform_edt(~((u > 0) & (np.add.outer(zs * 0.0, xs) > 1000))[::4, ::4]) * 4; north = nd.zoom(north, 4, order=1)[:NZ, :NX]; line = north + (n1 - 0.5) * 60 + (n2 - 0.5) * 22; ridge = 0.5 + 0.5 * np.sin(line / 34.0 * 2 * np.pi); ridge = ridge ** 1.6 * smooth(700, 420, north) * smooth(30, 70, north)
    old = np.where(veg > 0.15, 1, 0.3); tone = np.stack([0.90 - 0.18 * n1, 0.86 - 0.16 * n1, 0.72 - 0.14 * n1], -1) * (1.02 - 0.26 * (n2 - 0.5) - 0.20 * (n3 - 0.5))[..., None]; tone *= (1 - 0.46 * ridge)[..., None]; w = (away * veg)[..., None]; G *= 1 - w + w * tone
    G = np.clip(G / PEAK, 0, 1); np.save(W + 'ground_done.npy', G.astype(np.float16)); a = (code(G) * 255 + rs.rand(NZ, NX, 1) * 0.6).astype(np.uint8); save(a, 'ground.avif', 68); Image.fromarray(a).resize((NX // 4, NZ // 4), Image.BOX).save(W + 'p_ground.jpg', quality=90)
# ---- the crowns: colour above, how much of it is there below
if do('crowns'):
    C = json.load(open(W + 'crowns.json')); c = np.fromfile(W + 'crowns.f32', np.float32).reshape(C['h'], C['w'], 4); S = C['cell']; al = np.clip(c[..., 3], 0, 1); col = c[..., :3] / np.maximum(al, 1e-3)[..., None]; col[al < 0.02] = 0; rgb = np.zeros_like(col); A = np.zeros_like(al)
    for j in range(C['h'] // S):
        for i in range(C['w'] // S):
            s = np.s_[j * S:(j + 1) * S, i * S:(i + 1) * S]; a, q = al[s], col[s]; tree = C['info'][j]['kind'] >= 37
            # Under the leaves there is more plant than the few cards of it: dark twigs, so that no ground shines through the middle
            body = nd.gaussian_filter(a, 5.0 if not tree else 3.0); fill = smooth(0.24, 0.52, body) * (0.93 if not tree else 0.55); mean = (q * a[..., None]).sum((0, 1)) / max(a.sum(), 1); a2 = a + (1 - a) * fill; mix = (q * a[..., None] + mean * 0.42 * ((1 - a) * fill)[..., None]) / np.maximum(a2, 1e-3)[..., None]
            wt = a2 + 1e-5; spread = mix.copy()
            for r in (1.5, 4, 14): e = np.stack([nd.gaussian_filter(mix[..., k] * wt, r) for k in range(3)], -1) / np.maximum(nd.gaussian_filter(wt, r), 1e-6)[..., None]; spread = np.where((a2 < 0.06)[..., None] & (np.abs(spread).sum(-1) < 1e-6)[..., None], e, spread) if r > 1.5 else np.where((a2 < 0.06)[..., None], e, spread)
            rgb[s], A[s] = spread, a2
    P = np.concatenate([(code(np.clip(rgb / PEAK, 0, 1)) * 255).astype(np.uint8), np.repeat((np.clip(A, 0, 1) * 255).astype(np.uint8)[..., None], 3, 2)]); save(P, 'crowns.avif', 62)
    bg = np.array([0.55, 0.45, 0.33]); Image.fromarray((code(rgb * A[..., None] + bg * (1 - A[..., None])).clip(0, 1) * 255).astype(np.uint8)).save(W + 'p_crowns.jpg', quality=90)
# ---- the bed of the sea: reef, seagrass, and where waves break
SEA8 = {'x0': -4864, 'z0': -1536, 'cell': 6, 'nx': 1536, 'nz': 1024}
if do('sea'):
    g = SEA8; x = g['x0'] + np.arange(g['nx']) * g['cell']; z = g['z0'] + np.arange(g['nz']) * g['cell']; X, Z = np.meshgrid(x, z); h = at(far, J['far'], x, z); f = smooth(0, 200, np.minimum(np.minimum(X - J['near']['x0'], J['near']['x0'] + 5888 - X), np.minimum(Z - J['near']['z0'], J['near']['z0'] + 3712 - Z))); h = h * (1 - f) + at(near, J['near'], x, z) * f; D = -h
    land = h > 0.1; dist = nd.distance_transform_edt(~land) * g['cell']; big, mid, fine = cloud(g['nz'], g['nx'], 120, 4, 11), cloud(g['nz'], g['nx'], 46, 4, 12), cloud(g['nz'], g['nx'], 18, 3, 13); seaside = nd.gaussian_filter(D, 3); steep = np.hypot(*np.gradient(seaside, g['cell']))
    # Which side of the island it is: the wall in the west, the open side in the east, the white bay in the north
    west = smooth(60, -160, Z) * smooth(1500, 900, X)
    lip = np.exp(-((D - 10.5) / 5.5) ** 2) * smooth(0.02, 0.09, steep) # the edge of the wall
    windward = smooth(2.2, 4.5, D) * smooth(1500, 500, dist) * (1 - west); bay = smooth(700, 1300, X) * smooth(1900, 900, Z)
    reef = np.clip(lip * (0.55 + 0.7 * mid) + windward * smooth(0.36, 0.66, big * 0.6 + mid * 0.4) * (1 - 0.75 * bay) + bay * smooth(0.70, 0.78, mid) * smooth(1.8, 3, D) * 0.9 + west * smooth(1.8, 3.2, D) * smooth(9, 6, D) * smooth(0.52, 0.70, mid) * 0.8, 0, 1) * smooth(26, 14, D)
    grass = np.clip(smooth(0.50, 0.68, cloud(g['nz'], g['nx'], 70, 4, 14)) * smooth(2.0, 3.6, D) * smooth(17, 9, D) * (1 - west * 0.7) * (1 - 0.55 * bay), 0, 1) * (1 - reef * 0.7)
    # Open water in front of a shore: how far one can go in the directions the swell comes from
    sm = 12; L = land[::4, ::4]; open_ = np.zeros(L.shape, np.float32)
    for a in np.radians([20, 45, 70, 95, 120, 340]):
        run = np.ones(L.shape, bool)
        for r in range(1, 60): dx, dz = int(round(np.sin(a) * r * 1.6)), int(round(np.cos(a) * r * 1.6)); run &= ~nd.shift(L.astype(np.uint8), (-dz, -dx), order=0, cval=0).astype(bool)
        open_ += run / 6
    surf = nd.zoom(nd.gaussian_filter(open_, 1.2), 4, order=1)[:g['nz'], :g['nx']]; surf = np.clip(surf * 1.15 * (1 - west * 0.8) + 0.06, 0, 1)
    P = np.stack([reef, grass, surf], -1); P = (np.clip(P, 0, 1) * 255).astype(np.uint8); save(P, 'sea.avif', 70, '4:4:4'); Image.fromarray(P).save(W + 'p_sea.jpg', quality=88)
# ---- plants and heights
if do('list'):
    P = np.fromfile(W + 'plants.f32', np.float32).reshape(-1, 7); K = P[:, 0].astype(int); bad = np.fromfile(W + 'blocked.i16', np.int16).reshape(-1, 2); no = set(map(tuple, bad.tolist())); cell = np.floor(P[:, [1, 3]]).astype(int)
    key = lambda a: (a[:, 0].astype(np.int64) + 8192) * 65536 + a[:, 1] + 8192
    ok = ((K <= 13) | ((K >= 37) & (K <= 39))) & ~np.isin(key(cell), key(bad.astype(int))); P, K = P[ok], K[ok]; row = np.where(K >= 37, K - 37 + 14, K); S = 256; ci, cj = ((P[:, 1] - X0) // S).astype(int), ((P[:, 3] - Z0) // S).astype(int); ni, nj = -(-NX // S), -(-NZ // S); order = np.lexsort((-P[:, 4], cj * ni + ci)); P, row, ci, cj = P[order], row[order], ci[order], cj[order]
    # Six bytes: place in its square in quarters of a metre with the size in the upper bits, kind and turn
    big = np.where(row >= 14, 2.0, 1.0); sx, sy = P[:, 4] / big, P[:, 5] / big; print('sizes', [(int(r), round(float(P[row == r, 4].min()), 2), round(float(P[row == r, 4].max()), 2), round(float(P[row == r, 5].max()), 2), int((row == r).sum())) for r in range(17) if (row == r).any()])
    q = lambda v: np.clip(np.round(np.sqrt(np.clip(v, 0, 4) / 4) * 63), 1, 63).astype(np.uint16); a = np.clip(np.floor((P[:, 1] - X0 - ci * S) * 4), 0, 1023).astype(np.uint16) | (q(sx) << 10); b = np.clip(np.floor((P[:, 3] - Z0 - cj * S) * 4), 0, 1023).astype(np.uint16) | (q(sy) << 10); c = (row | ((np.round(P[:, 6] / (2 * np.pi) * 8).astype(int) % 8) << 5)).astype(np.uint8)
    count = np.bincount(cj * ni + ci, minlength=ni * nj); print('plants', len(P), 'per square up to', count.max())
    h = near
    def flat(v, step): v = np.round(np.clip(v, -60, 40) / step).astype(np.int32); d = v.copy(); d[:, 1:] -= v[:, :-1]; e = d.copy(); e[1:] -= d[:-1]; e = e.astype(np.int16).view(np.uint16); return np.concatenate([(e & 255).astype(np.uint8).ravel(), (e >> 8).astype(np.uint8).ravel()]).tobytes()
    # Deep down nobody needs centimetres
    n2 = np.where(h < -8, nd.gaussian_filter(h, 1.2), h); step = 0.03; parts = [flat(n2, step), flat(far, 0.1), count.astype(np.uint32).tobytes(), a.astype(np.uint16).tobytes(), b.astype(np.uint16).tobytes(), c.tobytes()]; C = json.load(open(W + 'crowns.json'))
    head = json.dumps({'peak': PEAK, 'ground': {'x0': X0, 'z0': Z0, 'w': NX, 'h': NZ}, 'near': {**J['near'], 'step': step}, 'far': {**J['far'], 'step': 0.1}, 'sea': SEA8, 'square': S, 'ni': ni, 'nj': nj, 'plants': len(P), 'crown': {'w': C['w'], 'h': C['h'], 'cell': C['cell'], 'az': C['az'], 'el': C['el'], 'mid': [round(i['mid'], 3) for i in C['info']], 'r': [round(i['r'], 3) for i in C['info']], 'top': [round(i['top'], 3) for i in C['info']]}, 'parts': [len(p) for p in parts]}).encode(); head += b' ' * (-(len(head) + 4) % 4)
    raw = struct.pack('<I', len(head)) + head + b''.join(parts); open(OUT + 'air.bin', 'wb').write(gzip.compress(raw, 9, mtime=0)); print('air.bin', os.path.getsize(OUT + 'air.bin') // 1024, 'KB of', len(raw) // 1024, [len(gzip.compress(p, 6)) // 1024 for p in parts])
