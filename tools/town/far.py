"""The land around Provincetown and Race Point: heights (USGS 3DEP), a picture from the air (USGS, The National Map), the houses beyond the map (laser scan) and the woods. All of it is in the public domain.
python tools/town/far.py <docs/provincetown of the archive>     after far/tiles.py, far/fetch.py and houses_all.py in there
->  public/town/far.avif, src/levels/town/data/far.bin, src/levels/race/data/far.bin
Meters of the town: x east, z south, from Town Hall. Race Point has its own middle, and its file is in meters from there."""
import json, math, os, sys, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as blur, distance_transform_edt as edt, map_coordinates, label, uniform_filter
doc = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__)) + '/../../'; R = np.random.default_rng(7)
X0, X1, Z0, Z1 = -5200, 5000, -4400, 3000; O = (-70.1876559999089, 42.0512489991138); KX = 111319.49 * math.cos(math.radians(O[1])); RACE = ((-70.2172 - O[0]) * KX, -(42.0790 - O[1]) * 111132.)
# heights, 10 m
H = np.array(Image.open(doc + '/far/dem.tif')).astype('f4'); H[(np.abs(H) > 200) | np.isnan(H)] = -3; n = H.shape[0]; v = (n - 1) / 2 + (np.arange(n) - (n - 1) / 2) * ((Z1 - Z0) / 111132. / n) / ((X1 - X0) / KX / H.shape[1]); H = map_coordinates(H, np.meshgrid(v, np.arange(H.shape[1]), indexing='ij'), order=1, mode='nearest'); # the server keeps its pixels square in degrees and so sends more to the north and south than asked for
low = H < .45; lab, n = label(low); big = np.bincount(lab.ravel()); sea = low & np.isin(lab, [i for i in range(1, n + 1) if big[i] > 1500]); H = np.where(sea, -np.minimum(3, .2 + edt(sea) * .5), np.maximum(H, .55)); H = np.where(sea, H, blur(H, .6))
def hat(x, z): return map_coordinates(H, [(np.asarray(z, 'f4') - Z0) / 10 - .5, (np.asarray(x, 'f4') - X0) / 10 - .5], order=1, mode='nearest')
# the picture, 2.5 m. The water gets the color of the nearest land, so the edge of the land stays clean
A = np.asarray(Image.open(doc + '/far/far.png')).astype('f4'); big = np.asarray(Image.fromarray((~sea).astype('u1') * 255).resize((A.shape[1], A.shape[0]), Image.BILINEAR)) > 120; wet = ~big | ((A[..., 2] > A[..., 0] * 1.05 + 6) & (A.mean(2) < 95) & (edt(big) < 30)); i = edt(wet, return_distances=False, return_indices=True); B = A[i[0], i[1]]; k = np.clip(edt(wet) / 12, 0, 1)[..., None]; B = B * (1 - k) + np.stack([blur(B[..., c], 8) for c in range(3)], 2) * k; A = np.where(wet[..., None], B, A)
Image.fromarray(A.clip(0, 255).astype('u1')).save(here + 'public/town/far.avif', quality=52); print('picture', os.path.getsize(here + 'public/town/far.avif'))
lum = A.mean(2); green = (A[..., 1] > A[..., 0] * 1.06) & (lum < 92) & ~wet; green = uniform_filter(green.astype('f4'), 3) > .5
Image.fromarray((green * 255).astype('u1')).resize((1020, 740)).save(doc + '/far/green.png')
at = lambda x, z: (np.clip(((np.asarray(z) - Z0) / 2.5).astype(int), 0, A.shape[0] - 1), np.clip(((np.asarray(x) - X0) / 2.5).astype(int), 0, A.shape[1] - 1))

def lines(a, b, lo, hi):   # close together along the map, wider and wider away from it
    o = list(np.arange(a, b + .1, 5)); s = 4.; v = a
    while v > lo: v -= s; o.insert(0, v); s = min(s * 1.16, 42)
    s = 4.; v = b
    while v < hi: v += s; o.append(v); s = min(s * 1.16, 42)
    return np.array(o)
def place(name, rect, own, mid, reach, tall, houses, inner):
    x0, z0, w, d = rect; xs, zs = lines(x0, x0 + w, *(X0 - mid[0], X1 - mid[0])), lines(z0, z0 + d, *(Z0 - mid[1], Z1 - mid[1])); XX, ZZ = np.meshgrid(xs, zs); Y = hat(XX + mid[0], ZZ + mid[1]); ins = (XX >= x0) & (XX <= x0 + w) & (ZZ >= z0) & (ZZ <= z0 + d); qx, qz = np.clip(XX, x0, x0 + w), np.clip(ZZ, z0, z0 + d); off = np.hypot(XX - qx, ZZ - qz)
    E = own(qx, qz); k = np.clip(off / 45, 0, 1); k = k * k * (3 - 2 * k); Y = np.where(ins, E, E * (1 - k) + Y * k); Y = np.where(~ins & (E < .3) & (off < 45), np.minimum(Y, hat(XX + mid[0], ZZ + mid[1])), Y); deep = ins & (XX > x0 + 1) & (XX < x0 + w - 1) & (ZZ > z0 + 1) & (ZZ < z0 + d - 1); land = (Y > -2.2) & ~deep
    out = [np.array([len(xs), len(zs)], 'i2'), np.round(xs * 2).astype('i2'), np.round(zs * 2).astype('i2'), np.where(land, np.round(Y * 50), -32000).astype('i2').ravel()]; print(name, len(xs), len(zs), 'corners on land', int(land.sum()))
    # woods: one tree where the picture is dark green, closer together near the map
    T = []; S = 4.2
    for gz in np.arange(z0 - reach, z0 + d + reach, S):
        gx = np.arange(x0 - reach, x0 + w + reach, S); x = gx + R.uniform(-1.9, 1.9, len(gx)); z = gz + R.uniform(-1.9, 1.9, len(gx)); o = np.hypot(x - np.clip(x, x0, x0 + w), z - np.clip(z, z0, z0 + d)); j, i = at(x + mid[0], z + mid[1]); ok = green[j, i] & (o < reach) & (R.random(len(x)) < np.clip(1.15 - o / reach * 2.2, .13, 1)) & ((o > 2) | inner(x, z)); T += [(x[q], z[q], o[q], *A[j[q], i[q]]) for q in np.flatnonzero(ok)]
    T = np.array(T); y = np.where(T[:, 2] > 0, hat(T[:, 0] + mid[0], T[:, 1] + mid[1]), own(T[:, 0], T[:, 1])); far = green[at(T[:, 0] + mid[0], T[:, 1] + mid[1])]; wide = blur(green.astype('f4'), 6)[at(T[:, 0] + mid[0], T[:, 1] + mid[1])]; h = (tall[0] + (tall[1] - tall[0]) * np.clip(wide * 1.3 - .25, 0, 1)) * R.uniform(.75, 1.2, len(T)) * (1 + .7 * np.clip(T[:, 2] / reach, 0, 1)); k = y > .7; T, y, h = T[k], y[k], h[k]; order = np.argsort(T[:, 2], kind='stable'); T, y, h = T[order], y[order], h[order]
    V = np.c_[T[:, 0] * 8, T[:, 1] * 8, y * 50, h * 100, T[:, 3] * 256 + T[:, 4] - 32768, T[:, 5]]; V[:, 4] = np.round(T[:, 3]) * 256 + np.round(T[:, 4]) - 32768; out += [np.array([len(V) & 32767, len(V) >> 15, int((T[:, 2] <= 0).sum())], 'i2'), np.round(V).clip(-32768, 32767).astype('i2').ravel()]; print(name, 'trees', len(V), 'on the map', int((T[:, 2] <= 0).sum()))
    # houses beyond the map, a few boxes each
    P = []
    for v in houses:
        m = (v['mid'][0] - mid[0], -v['mid'][1] - mid[1]); o = math.hypot(m[0] - min(max(m[0], x0), x0 + w), m[1] - min(max(m[1], z0), z0 + d))
        if o < 3 or o > 1500: continue
        j, i = at(m[0] + mid[0], m[1] + mid[1]); c, s = math.cos(v['turn']), math.sin(v['turn']); num = int(abs(v['mid'][0] * 7 + v['mid'][1] * 13)) % 97
        for n, b in enumerate(v['parts'][:4]):
            a, e = b['at']
            if b['half'][0] * b['half'][1] < 3 or b['ridge'] < 2 or b['ridge'] > 22: continue
            P.append([(m[0] + a * c - e * s) * 8, (m[1] - (a * s + e * c)) * 8, v['turn'] * 5000, b['half'][0] * 100, b['half'][1] * 100, v['base'] * 50, max(1.8, b['eave']) * 100, b['ridge'] * 100, ['flat', 'x', 'y', 'hip'].index(b['kind']) + 10 * num, 0])
    out += [np.array([len(P)], 'i2'), np.round(np.array(P).reshape(-1, 10)).clip(-32768, 32767).astype('i2').ravel()]; print(name, 'house parts', len(P)); np.concatenate(out).tofile(here + f'src/levels/{name}/data/far.bin')
def sampler(path, rect, scale):
    x0, z0, w, d = rect; n, m = w // 2 + 1, d // 2 + 1; G = np.fromfile(path, '<i2')[:n * m].reshape(m, n) / scale; return lambda x, z: map_coordinates(G, [(np.asarray(z, 'f4') - z0) / 2, (np.asarray(x, 'f4') - x0) / 2], order=1, mode='nearest')
hs = json.load(open(doc + '/data/houses_all.json')); td, rd = (-440, -440, 880, 1020), (-420, -420, 980, 750)
place('town', td, sampler(here + 'src/levels/town/data/ground.bin', td, 100), (0, 0), 800, (4.5, 10), hs, lambda x, z: np.zeros(len(x), bool))
W = np.asarray(Image.open(here + 'src/levels/race/data/ways.png').convert('RGB')).astype(int); wat = lambda x, z: W[np.clip(((np.asarray(z) + 420) * 2).astype(int), 0, W.shape[0] - 1), np.clip(((np.asarray(x) + 420) * 2).astype(int), 0, W.shape[1] - 1)]
def free(x, z): q = wat(x, z); return (q[:, 0] < 90) & (q[:, 1] < 90) & (z > -60 - .1 * x)
place('race', rd, sampler(here + 'src/levels/race/data/ground.bin', rd, 100), RACE, 700, (1.7, 6.2), hs, free); print('race middle', RACE)
