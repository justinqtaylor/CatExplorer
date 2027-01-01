"""Race Point Beach: heights, ways and grass from the laser scan (USGS 3DEP) and the map (OpenStreetMap).
python tools/town/race.py <folder with dem.npy and osm.json>   ->  src/levels/race/data/ground.bin, ways.png, race.json
Meters, x east, z south, from 42.0790 N 70.2172 W. The heights stand 2 m apart, the picture has 2 pixels to the meter."""
import json, math, sys, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, zoom
src = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/levels/race/data/')
X0, Z0, W, D = -420, -420, 980, 750; LA, LO = 42.0790, -70.2172; KX = 111320 * math.cos(math.radians(LA)); KY = 111132
H = np.load(src + '/dem.npy').astype(np.float32); R, C = H.shape
ways = {e['id']: np.array([((p['lon'] - LO) * KX, -(p['lat'] - LA) * KY) for p in e['geometry'] if p]) for e in json.load(open(src + '/osm.json'))['elements'] if e['type'] == 'way' and 'geometry' in e}

# the edge of the water at half tide: one smooth line along the beach. North of it the laser saw nothing, so the floor is made: out over a shallow step and a bar, then down
SEA = 0.3; B = blur(H, 2); x = X0 + 2 * np.arange(C); line = np.array([Z0 + 2 * (np.where(B[:200, i] < SEA)[0].max() + .5) for i in range(C)]); line = blur(line, 9, mode='nearest')
z = (Z0 + 2 * np.arange(R))[:, None]; slant = 1 / np.sqrt(1 + np.gradient(line, 2) ** 2); shore = (z - line[None]) * slant[None]     # meters from the edge of the water, land is positive
bar = lambda f: -0.25 - f * 0.052 + 1.0 * np.exp(-((f - 40) / 11) ** 2); floor = SEA + np.where(shore < 0, bar(-shore) * np.clip(-shore / 5, 0, 1) ** .8, 0); rise = SEA + np.clip(shore, 0, 60) * .115 + .012 * np.clip(shore - 4, 0, 8) ** 1.5
k = np.clip((shore - 9) / 12, 0, 1); k = k * k * (3 - 2 * k); H = np.where(shore < 0, np.maximum(floor, -9), np.where(shore < 21, np.minimum(rise, np.maximum(B, rise * .8)) * (1 - k) + B * k, H)); e = np.exp(-((shore - 21) / 5) ** 2); H = H * (1 - e) + blur(H, 1.5) * e

# a sandbar that falls dry in front of the station, where the seals lie
bank = np.exp(-(np.abs((x[None] - 72) / 31) ** 4 + np.abs((shore + 27) / 7.5) ** 2.6)); H = np.where(shore < 0, H * (1 - bank) + bank * (1.02 + .16 * np.sin(x[None] * .21) + .09 * np.sin(x[None] * .47 + shore * .3)), H)

# level ground where the houses stand: the scan only has the sand around them. (middle, direction east, half sizes, height, how far the slope reaches)
XX, ZZ = np.meshgrid(X0 + 2. * np.arange(C), Z0 + 2. * np.arange(R))
def houses(H):
    for (cx, cz, t, hx, hz, y, far_) in [(66.6, -114.6, -.0564, 10.4, 8.4, 12.42, 8), (-52, -49, .19, 29, 6.5, 12.45, 7), (-256.5, 20.5, -.6, 8, 7.5, 12.4, 7), (-309.5, 65, -.6, 7.5, 6.5, 12.3, 6), (84, -111, 0, 4, 5, 12.35, 6)]:
        a = (XX - cx) * math.cos(t) + (ZZ - cz) * math.sin(t); b = (ZZ - cz) * math.cos(t) - (XX - cx) * math.sin(t); q = np.hypot(np.maximum(np.abs(a) - hx, 0), np.maximum(np.abs(b) - hz, 0)); k = np.clip(1 - q / far_, 0, 1); k = k * k * (3 - 2 * k); H = H * (1 - k) + y * k
    return H
H = houses(H)
S = 2; w, d = W * S, D * S; P = lambda g: [((x - X0) * S, (z - Z0) * S) for x, z in g]
def draw(lines, polys=()):
    im = Image.new('L', (w * 2, d * 2)); q = ImageDraw.Draw(im)
    for g, r in lines:
        p = [(x * 2, y * 2) for x, y in P(g)]; k = r * S * 2; q.line(p, fill=255, width=int(round(k * 2)), joint='curve')
        for x, y in p: q.ellipse([x - k, y - k, x + k, y + k], fill=255)
    for g in polys: q.polygon([(x * 2, y * 2) for x, y in P(g)], fill=255)
    return np.asarray(im.resize((w, d), Image.BOX)) > 127
sd = lambda m: (edt(m) - edt(~m)) / S       # meters inside (+) or outside (-)
LOT = {1135034781: 9.5, 167541858: 11.5, 167541857: 11.5, 167541855: 11.5, 1135034779: 4.6, 1135034782: 3.6, 1135034783: 5, 167541854: 4, 161377451: 4, 9498028: 4, 657958646: 7}
PLAZA = [(-84, -34), (-60, -26), (-44, -20), (-27, -33), (-26, -48), (-50, -58), (-80, -62)]
road = draw([(ways[i], r) for i, r in LOT.items() if i in ways] + [(ways[9497465], 4.6), (ways[1280578213], 2.5), (ways[170403718], 1.6), (ways[1280578208], 1.6)], [PLAZA])
# the lot lies even: what the scan has there of banks, curbs and parked cars is rubbed out, and the ground next to it runs up to its edge
inside = sd(draw([(ways[i], r) for i, r in LOT.items() if r > 9 and i in ways]))[::4, ::4]; inside = np.pad(inside, ((0, R - inside.shape[0]), (0, C - inside.shape[1])), mode='edge'); much = np.clip((inside - 1) / 6, 0, 1) ** 1.5
even = blur(H * much, 4.5) / np.maximum(blur(much, 4.5), 1e-4); k = np.clip((inside + 5) / 4.5, 0, 1); k = k * k * (3 - 2 * k); H = houses(H * (1 - k) + even * k)
# so does the paved place in front of the bathhouse, which is younger than the scan: one plane, falling gently from the house to the road
inside = sd(draw([], [PLAZA]))[::4, ::4]; inside = np.pad(inside, ((0, R - inside.shape[0]), (0, C - inside.shape[1])), mode='edge'); m = inside > 0; A = np.stack([XX[m], ZZ[m], np.ones(m.sum())], 1); q = np.linalg.lstsq(A, np.clip(H[m], 10.8, 12.6), rcond=None)[0]; print('plaza', q); k = np.clip((inside + 7) / 7, 0, 1); k = k * k * (3 - 2 * k); H = houses(H * (1 - k) + (q[0] * XX + q[1] * ZZ + q[2]) * k)
PATH = {170403721: 1.7, 542584280: 1.9, 542584282: 1.5, 542584285: 1.5, 1190922420: 1.3, 1190922421: 1.3, 161377459: 2.6, 570324159: 3.4, 167542032: 2, 9498027: 3, 1280578238: .8}
path = draw([(ways[i], r) for i, r in PATH.items() if i in ways] + [(np.array([(-15, 74), (20, -52), (47, -80), (60, -98), (80, -100)]), 2.2), (np.array([(110, -100), (200, -98), (331, -87)]), 1.6)], [[(48, -100), (62, -96), (96, -94), (122, -98), (124, -112), (92, -120), (84, -126), (50, -124)], [(-196, -44), (-170, -66), (-178, -44)]])
# grass: thick on the dunes, thin where the wind has blown them open, none on the beach
px = lambda a: [((x - 728) * .441 - 54, (y - 568) * .441 - 49) for x, y in a]   # places read off a picture from above
blown = draw([], [px([(760, 600), (880, 560), (960, 505), (1060, 465), (1230, 455), (1420, 540), (1420, 690), (1180, 730), (1040, 690), (900, 660), (800, 640)]), px([(1040, 520), (1120, 510), (1250, 560), (1130, 575)]), px([(430, 860), (640, 880), (690, 930), (480, 930), (360, 880)]), px([(70, 620), (240, 640), (340, 660), (240, 700), (60, 780)])])
island = draw([], [px([(400, 612), (640, 604), (660, 632), (430, 636)]), px([(360, 640), (420, 660), (430, 694), (700, 690), (700, 722), (380, 712)])])
rng = np.random.default_rng(3); noise = lambda s: (lambda a: (a - a.mean()) / a.std())(blur(rng.standard_normal((d // 4, w // 4)), s / 2))
up = lambda a: zoom(a, (d / a.shape[0], w / a.shape[1]), order=1)[:d, :w]
sh = up(shore.astype(np.float32)); hh = up(H); foot = up(blur(H, 3)); n1, n2 = up(noise(14)), up(noise(4))
g = np.clip((sh - 40 - n1 * 3) / 9, 0, 1) * np.clip((foot - 3.1) / 1.0, 0, 1); g *= np.clip(.86 + n1 * .12 + n2 * .16, .25, 1)
g *= 1 - blur(blown.astype(np.float32), 5) * np.clip(.82 - n1 * .35 - n2 * .25, .1, .97); g *= np.where(island, .75, 1)
dr, dp = sd(road), sd(path); dw = sd(draw([(ways[170403720], 1.05), (ways[170403719], 1.05)])); g *= np.clip((-dw - .05) / .5, 0, 1); g *= np.clip((-dr - .3 - n2 * .25) / 1.3, 0, 1) * np.clip((-dp - .1 - n2 * .35) / 1.4, 0, 1); g = np.clip(g, 0, 1)
enc = lambda v, r: np.clip(v / r * .5 + .5, 0, 1); im = np.stack([enc(dr, 4), enc(dp, 4), g], -1); Image.fromarray((im * 255 + .5).astype(np.uint8)).save(out + 'ways.png', optimize=True)
np.concatenate([np.round(H * 100).astype(np.int16).ravel(), np.round(line * 50).astype(np.int16)]).tofile(out + 'ground.bin')

# the stalls of the parking lot: slanted, on both sides of every lane
def along(g, step):
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(g, axis=0).T))]; t = np.arange(4, s[-1] - 4, step); x, z = np.interp(t, s, g[:, 0]), np.interp(t, s, g[:, 1]); a, b = np.interp(t + .5, s, g[:, 0]) - np.interp(t - .5, s, g[:, 0]), np.interp(t + .5, s, g[:, 1]) - np.interp(t - .5, s, g[:, 1]); l = np.hypot(a, b); return zip(x, z, a / l, b / l)
look = lambda a, x, z: a[min(d - 1, max(0, int((z - Z0) * S))), min(w - 1, max(0, int((x - X0) * S)))]
stalls = []
for i, r in {1135034781: 9.5, 167541858: 11.5, 167541857: 11.5, 167541855: 11.5}.items():
    for x, z, a, b in along(ways[i], 2.95):
        for e in (1, -1):
            nx, nz = -b * e, a * e; o = r - 2.9; cx, cz = x + nx * o, z + nz * o; fx, fz = nx * .88 + a * .47, nz * .88 + b * .47; l = math.hypot(fx, fz); fx, fz = fx / l, fz / l
            q = [(cx + fx * u + (-fz) * v, cz + fz * u + fx * v) for u in (-2.3, 2.3) for v in (-1.1, 1.1)]
            if min(look(dr, *p) for p in q) < .15 or look(dr, cx + fx * 5, cz + fz * 5) > .6: continue   # must stand on asphalt with the nose to the edge
            if any(math.hypot(cx - s[0], cz - s[1]) < 2.5 for s in stalls): continue
            stalls.append([round(cx, 2), round(cz, 2), round(math.atan2(fx, fz), 3)])
keep = lambda i, n=1: [[round(float(x), 2), round(float(z), 2)] for x, z in ways[i]][::n]
fit = lambda g: [p for p in g if X0 < p[0] < X0 + W and Z0 < p[1] < Z0 + D]
json.dump(dict(rect=[X0, Z0, W, D], stalls=stalls, road=fit(keep(9497465)), walk=keep(170403720), walk2=keep(170403719), paths=[keep(i) for i in (170403721, 542584280, 542584282, 542584285)], trail=fit(keep(1280578216))), open(out + 'race.json', 'w'), separators=(',', ':'))
print([round(float(v),2) for v in H[:,(66+420)//2][70:130]]); print('stalls', len(stalls), 'heights', H.min(), H.max(), os.path.getsize(out + 'ways.png')); Image.fromarray((im * 255).astype(np.uint8)).save(src + '/ways_look.png')
