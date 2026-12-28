# python gardenskins.py <folder with the downloaded scans> <the picture pack of the ship> : adds the pictures of the garden to the pack: 21 soil, 22 bark, 23 birch, 24 clay, 25 moss, 26 pebbles, and 27, one sheet with single leaves.
# Color and relief as in skins.py. In the sheet of leaves the blue of the relief is the outline.
import sys, os, json, glob, math, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, label, find_objects, distance_transform_edt, rotate, binary_fill_holes
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from skins import S, lin, srgb, relief, cloud, even, strokes, scan as scan_
from leaves import KINDS
def scan(src, n, *k, **q): return scan_(src, n, *k, **q)
def clay(q):
    speck = even(cloud(q, 1.3)) ** 6; old = np.clip(cloud(q, 40) * .5 + cloud(q, 12) * .3 - .35, 0, 1); ring = cloud(q, 3) * 0 + gaussian_filter(q.random((S, S)), (2.2, 260), mode='wrap'); ring = (ring - ring.mean()) / ring.std(); d = np.array([.42, .185, .098]) * (1 + .05 * cloud(q, 30) + .03 * ring - .10 * speck)[..., None]; d = d * (1 - .62 * old[..., None]) + np.array([.50, .46, .40]) * .62 * old[..., None]; return d, relief(ring * .10 + speck * .35 + cloud(q, 1.2) * .05, .9, np.clip(.5 + .2 * ring, 0, 1))
def birch(q):
    """White bark that peels a little, with dark lines across it and black scars where branches have been. x runs up the trunk, as Geo.tube wants it"""
    y, x = np.mgrid[0:S, 0:S]; warm = cloud(q, 60) * .5 + cloud(q, 20) * .3; d = np.array([.70, .675, .615])[None, None] * (1 + .05 * warm + .03 * cloud(q, 3))[..., None]; d[..., 2] *= 1 - .06 * np.clip(warm, -1, 1); h = gaussian_filter(q.random((S, S)), (30, 1.6), mode='wrap'); h = (h - h.mean()) / h.std() * .35; k = np.zeros((S, S))
    for _ in range(330):  # lines
        cx, cy = q.random(2) * S; L = 14 + 95 * q.random() ** 2.2; w = 1.4 + 2.6 * q.random() ** 2; a = (x - cx + S / 2) % S - S / 2; b = (y - cy + S / 2) % S - S / 2; k = np.maximum(k, np.clip(1.25 - (np.abs(b) / L) ** 4 - (np.abs(a + .02 * b) / w / np.sqrt(np.clip(1 - (b / L) ** 2, .02, 1))) ** 2, 0, 1) * q.uniform(.45, .95))
    for _ in range(5):  # scars
        cx, cy = q.random(2) * S; a = (x - cx + S / 2) % S - S / 2; b = (y - cy + S / 2) % S - S / 2; r = 24 + 38 * q.random(); e = np.hypot(a / .55, b) + 9 * cloud(q, 7) + np.abs(b) * .2; k = np.maximum(k, np.clip((r - e) / 10, 0, 1)); h += .8 * np.exp(-((e - r) / 9) ** 2)
    k = np.clip(k * (.9 + .25 * cloud(q, 2)), 0, 1); d = d * (1 - k[..., None]) + np.array([.045, .038, .032]) * k[..., None]; return d, relief(h * .5 - k * .9, .8, np.clip(.6 - .4 * k, 0, 1))
# ---- leaves: set, number in it (see comps in the folder of the scans), how many quarter turns to the left until its tip is up, and what color it has in this light
CUT = dict(apple=([('LeafSet024', 1, 0), ('LeafSet024', 2, 0), ('LeafSet024', 5, 0)], 400, (.072, .128, .034)), birch=([('LeafSet005', 1, 0), ('LeafSet001', 1, 0), ('LeafSet001', 5, 0)], 310, (.115, .200, .042)), lemon=([('LeafSet022', 2, 0), ('LeafSet022', 5, 0), ('LeafSet022', 1, 0)], 400, (.044, .102, .024)), tomato=([('Leaf003', 0, 0), ('Leaf003', 1, 0)], 600, (.066, .122, .032)),
    bean=([('LeafSet023', 2, 1), ('LeafSet023', 3, 1), ('LeafSet023', 5, 1)], 400, (.085, .175, .035)), lettuce=([('LeafSet018', 0, 0), ('LeafSet018', 1, 0), ('LeafSet009', 5, 0)], 430, (.215, .350, .070)), leafy=([('LeafSet020', 1, 0), ('LeafSet026', 3, 1)], 390, (.110, .205, .045)), herb=([('LeafSet002', 1, 0), ('LeafSet002', 2, 0), ('LeafSet002', 3, 0)], 430, (.080, .155, .038)),
    berry=([('three', 'LeafSet024', 3), ('three', 'LeafSet024', 4)], 390, (.066, .140, .032)), ivy=([('LeafSet029', 0, 1), ('LeafSet029', 6, 1), ('LeafSet029', 4, 1)], 360, (.048, .100, .028)), blade=([('Foliage001', 2, 0), ('Foliage001', 3, 0), ('Foliage001', 5, 0)], 600, (.085, .155, .036)))
def load(D, s):
    f = lambda m: np.asarray(Image.open(glob.glob(f'{D}/{s}/*{m}.jpg')[0]).convert('RGB'), np.float32) / 255; a = f('Opacity')[..., 0]; L, n = label(a > .43); O = [(i, o) for i, o in enumerate(find_objects(L)) if (L[o] == i + 1).sum() > 2500]; return lin(f('Color')), f('NormalGL'), a, L, O
SETS = {}
def one(D, s, k, turns):
    if s not in SETS: SETS[s] = load(D, s)
    c, n, a, L, O = SETS[s]; i, o = O[k]; m = L[o] == i + 1; m = binary_fill_holes(m) if s != 'Leaf003' else m; c, n, a = c[o].copy(), n[o].copy(), np.where(m, np.maximum(a[o], .6 if s != 'Leaf003' else 0), 0); ix = distance_transform_edt(a < .8, return_distances=False, return_indices=True); c, n = c[ix[0], ix[1]], n[ix[0], ix[1]]
    for _ in range(turns): c, a, n = np.rot90(c), np.rot90(a), np.rot90(n); n = np.dstack([1 - n[..., 1], n[..., 0], n[..., 2]])
    return c, n, a
def spun(c, n, a, deg, size, foot):
    """The same leaf turned round, with its stalk at `foot`, on an empty sheet"""
    H, W = a.shape; F = lambda x, o: np.asarray(Image.fromarray(x.astype(np.float32)).rotate(deg, Image.BICUBIC, center=(W / 2, H), translate=(foot[0] - W / 2, foot[1] - H))) if False else None; t = math.radians(deg); y, x = np.mgrid[0:size, 0:size].astype(np.float32); dx, dy = x - foot[0], y - foot[1]; u = dx * math.cos(t) - dy * math.sin(t) + W / 2; v = dx * math.sin(t) + dy * math.cos(t) + H - 1; ok = (u >= 0) & (u < W) & (v >= 0) & (v < H); u, v = np.clip(u, 0, W - 1).astype(int), np.clip(v, 0, H - 1).astype(int); nx, ny = n[v, u, 0] * 2 - 1, n[v, u, 1] * 2 - 1; c_, s_ = math.cos(t), math.sin(t); return c[v, u], np.dstack([(nx * c_ - ny * s_) * .5 + .5, (nx * s_ + ny * c_) * .5 + .5, n[v, u, 2]]), a[v, u] * ok
def fit(x, h, w): return np.stack([np.asarray(Image.fromarray(x[..., k].astype(np.float32)).resize((w, h), Image.LANCZOS)) for k in range(x.shape[2])], -1) if x.ndim == 3 else np.asarray(Image.fromarray(x.astype(np.float32)).resize((w, h), Image.LANCZOS))
def sheet(D, size=2048, pad=8):
    C, N, A = np.zeros((size, size, 3), np.float32) + np.array([.07, .13, .03]), np.zeros((size, size, 3), np.float32) + .5, np.zeros((size, size), np.float32); cells = {}; todo = []
    for kind, (L, h, col) in CUT.items():
        for k, (s, i, t) in enumerate(L):
            if s == 'three': c, n, a = one(D, i, t, 0); Q = 900; H = a.shape[0]; z = 520 / H; c, n, a = fit(c, 520, int(a.shape[1] * z)), fit(n, 520, int(a.shape[1] * z)), fit(a, 520, int(a.shape[1] * z)); parts = [spun(c, n, a, d, Q, (Q / 2 + ox, Q - 330)) for d, ox in ((78, -4), (-78, 4), (0, 0))]; c, n, a = parts[0]; [(c.__setitem__(p[2] > .5, p[0][p[2] > .5]), n.__setitem__(p[2] > .5, p[1][p[2] > .5])) for p in parts[1:]]; a = np.maximum.reduce([p[2] for p in parts]); a[Q - 331:, Q // 2 - 6:Q // 2 + 6] = 1; c[Q - 331:, Q // 2 - 6:Q // 2 + 6] = c[a > .5].mean(0) * 1.2; m = np.argwhere(a > .5); y0, x0 = m.min(0); y1, x1 = m.max(0) + 1; y1 = min(y1, Q - 230); c, n, a = c[y0:y1, x0:x1], n[y0:y1, x0:x1], a[y0:y1, x0:x1]; ix = distance_transform_edt(a < .5, return_distances=False, return_indices=True); c, n = c[ix[0], ix[1]], n[ix[0], ix[1]]
            else: c, n, a = one(D, s, i, t)
            w = round(h * KINDS[kind][1]); c, n, a = fit(c, h, w), fit(n, h, w), np.clip(fit(a, h, w), 0, 1); m = c[a > .5]; l = m.mean(0); c = np.clip(c / l * np.array(col), 0, 1); g = c.mean(-1, keepdims=True); c = np.clip(c + (c - g) * .0, 0, 1); todo.append((h, w, f'{kind}{k}', c, n, a))
    todo.sort(key=lambda q: -q[0]); x = y = pad; row = 0
    for h, w, name, c, n, a in todo:
        if x + w + pad > size: x = pad; y += row + 2 * pad; row = 0
        assert y + h + pad <= size, 'the sheet is full'; e = pad; o = (slice(y - e, y + h + e), slice(x - e, x + w + e)); p = ((e, e), (e, e)); C[o] = np.pad(c, (*p, (0, 0)), 'edge'); N[o] = np.pad(n, (*p, (0, 0)), 'edge'); A[y:y + h, x:x + w] = a; cells[name] = [round(v, 5) for v in (x / size, 1 - (y + h) / size, w / size, h / size)]; row = max(row, h); x += w + 2 * pad
    print('leaves fill', round(float((A > .5).mean()), 3), 'last row ends at', y + row); return C, np.dstack([N[..., 0], N[..., 1], A]), cells
def main(src, out):
    q = np.random.default_rng(12); J = json.load(open(f'{out}/stack.json')); J['mean'], J['names'] = J['mean'][:21], J['names'][:21]
    for i, n in enumerate(('soil', 'bark', 'birch', 'clay', 'moss', 'pebble'), 21):
        d, r = scan(src, 'Ground048', .5, .85) if n == 'soil' else scan(src, 'Bark004', .6, .8) if n == 'bark' else scan(src, 'Ground037', .4, .9) if n == 'moss' else scan(src, 'Rocks022', .3, .85) if n == 'pebble' else globals()[n](q)
        if n == 'bark': d, r = np.rot90(d), np.rot90(r); r = np.dstack([1.00392 - r[..., 1], r[..., 0], r[..., 2]])  # up the trunk is along x
        J['mean'].append([round(float(v), 4) for v in d.mean((0, 1))]); J['names'].append(n); Image.fromarray((np.clip(srgb(d), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}c.png'); Image.fromarray((np.clip(r, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}n.png'); print(n, J['mean'][-1])
    C, N, cells = sheet(src); J['mean'].append([1, 1, 1]); J['names'].append('leaf'); Image.fromarray((np.clip(srgb(C), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/27c.png'); Image.fromarray((np.clip(N, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/27n.png'); c = json.load(open(f'{out}/cells.json')); c['leaf'] = cells; json.dump(c, open(f'{out}/cells.json', 'w')); json.dump(J, open(f'{out}/stack.json', 'w'))
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
