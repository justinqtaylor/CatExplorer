# The second half of the sheet of leaves, see gardenskins.py: what came out of the scans of whole plants, the leaf of the banana, which is painted here, and pictures of whole tufts, put together out of the single leaves. Such a tuft fills a wall or the inside of a crown with one shape instead of forty.
import glob, math, numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter, label, find_objects, distance_transform_edt, rotate, map_coordinates
from skins import lin
# kind: (scan, number in it, how far it is turned to the left until its tip is up), how high it is on the sheet, its color in this light (None: as it is)
SCAN = dict(fern=([('fern_02', 0, 0), ('fern_02', 5, 0), ('fern_02', 4, 0)], 900, (.082, .175, .032)), cala=([('calathea_orbifolia_01', 1, 0), ('calathea_orbifolia_01', 5, 0)], 470, (.062, .125, .048)),
    gold=([('flower_gazania', 151, 0), ('flower_gazania', 164, 0)], 290, None), clover=([('shrub_sorrel_01', 1, 0), ('shrub_sorrel_01', 2, 0)], 230, (.085, .180, .040)), fallen=([('periwinkle_plant', 14, -14), ('periwinkle_plant', 8, 70)], 180, None), sprig=([('moss_01', 24, 0), ('moss_01', 5, -20), ('moss_01', 22, 0)], 210, (.090, .150, .022)))
HAD = {}
def turned(c, n, a, deg):
    """The same leaf turned to the left, with its relief"""
    if not deg: return c, n, a
    f = lambda x, o: rotate(x, deg, axes=(1, 0) if deg else (0, 1), reshape=True, order=1, mode='constant', cval=o); c, n, a = f(c, 0), f(n, .5), np.clip(f(a, 0), 0, 1); t = math.radians(deg); x, y = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1; return c, np.dstack([(x * math.cos(t) - y * math.sin(t)) * .5 + .5, (x * math.sin(t) + y * math.cos(t)) * .5 + .5, n[..., 2]]), a
def filled(c, n, a, hard=.8): i = distance_transform_edt(a < hard, return_distances=False, return_indices=True); return c[i[0], i[1]], n[i[0], i[1]], a
def scan(D, s, k, deg):
    if s not in HAD:
        f = lambda *m: np.asarray(Image.open([g for q in m for g in glob.glob(f'{D}/{s}/*{q}*') if 'thumb' not in g][0]).convert('RGB').resize((2048, 2048)), np.float32) / 255; a = f('alpha', 'opacity')[..., 0]; L, _ = label(a > .4); HAD[s] = lin(f('diff')), f('nor_gl'), a, L, find_objects(L)
    c, n, a, L, O = HAD[s]; o = O[k]; m = L[o] == k + 1; c, n, a = c[o].copy(), n[o].copy(), a[o] * m; c, n, a = turned(*filled(c, n, a), deg); y, x = np.where(a > .4); o = slice(y.min(), y.max() + 1), slice(x.min(), x.max() + 1); return filled(c[o], n[o], a[o], .6)
def fit(x, h, w): f = lambda y: np.asarray(Image.fromarray(y.astype(np.float32)).resize((w, h), Image.LANCZOS)); return np.stack([f(x[..., k]) for k in range(x.shape[2])], -1) if x.ndim == 3 else f(x)
def relief(h, k): gy, gx = np.gradient(h); v = np.dstack([-gx * k, gy * k, np.ones_like(h)]); return v / np.linalg.norm(v, axis=-1, keepdims=True) * .5 + .5
def soft(v, x, y): return PchipInterpolator(x, y)(np.clip(v, 0, 1)).astype(np.float32)
def noise(q, H, W, s): a = gaussian_filter(q.normal(size=(H, W)), s, mode='wrap'); return a / a.std()

def banana(seed, H=1320, W=380):
    """A long blade with one thick rib, fine veins that run out to the rim, and splits along them, as the wind of the vents makes them"""
    q = np.random.default_rng(seed); y, x = np.mgrid[0:H, 0:W].astype(np.float32); v = 1 - (y + .5) / H; u = (x + .5) / W * 2 - 1 - .035 * np.sin(v * 3.1 + seed); s = np.abs(u); edge = soft(v, [0, .025, .07, .16, .45, .75, .90, .97, 1], [.05, .30, .62, .86, .97, .90, .66, .36, .02]) * (1 + .018 * noise(q, H, 1, (26, 0))[:, :1] * 0 + .02 * np.sin(v * 31 + seed) * (v > .1))
    a = np.clip((edge - s) * W / 2 / 1.6, 0, 1); a = np.where(v < .012, np.clip((.045 - s) * W / 2, 0, 1), a); t = (H * v - W / 2 * (.20 * s + .20 * s ** 2)); side = np.sign(u); wob = noise(q, H, W, (30, 60)); t = t + 3 * wob; fl = np.zeros((H, W), np.float32); gaps = []
    for d in (-1, 1):
        for _ in range(7): gaps.append((d, q.uniform(.10, .94) * H, q.uniform(.12, .75), q.uniform(3., 11.)))
        fl += np.where(side == d, .30 * np.sin(t / H * 46 + d * 2 + 1.2 * np.sin(t / H * 13)), 0)
    for d, t0, s0, g in gaps: k = np.clip((s - s0) / np.maximum(edge - s0, .05), 0, 1); w = g * k ** .8; m = np.where((side == d) & (s > s0), np.clip((np.abs(t - t0) - w) + .5, 0, 1), 1); a = a * m; fl += np.where((side == d), np.sign(t - t0) * np.exp(-np.abs(t - t0) / 60) * k * .9, 0)
    vein = .5 + .5 * np.sin(t * .62) * .6 + .4 * np.sin(t * .155); fine = noise(q, H, W, (.8, 3)); rib = np.exp(-(s * W / 2 / (2.5 + 7.5 * (1 - v))) ** 4); by = np.exp(-(s * W / 2 / 26) ** 2)
    c = np.array([.066, .150, .022]) * (1 + .13 * (vein - .5) + .05 * fine + .10 * noise(q, H, W, (50, 30)) * .5)[..., None]; c = c * (1 + .35 * by[..., None]); c = c * (1 - rib[..., None]) + np.array([.24, .34, .09]) * rib[..., None]; rim = np.clip(1 - (edge - s) * W / 2 / 5, 0, 1) * np.clip(noise(q, H, W, (24, 24)) + .1, 0, 1); c = c * (1 - .7 * rim[..., None]) + np.array([.20, .12, .035]) * .7 * rim[..., None]; h = vein * 1.1 + rib * 7 + fl * 9; h = gaussian_filter(h, .7); return np.clip(c, 0, 1).astype(np.float32), relief(h, .55).astype(np.float32), a.astype(np.float32)
# ---- tufts: many leaves in one picture, the lower ones darker, each with its shadow on what is under it
def tuft(cells, H, W, list_, twigs=(), deep=.42):
    """list_: (name of a cell, x and y of its foot in dots from the lower left, which way it points in degrees to the left of up, how long, how much of its width one sees, tint, how high it lies 0..1)"""
    C, N, A = np.zeros((H, W, 3), np.float32), np.zeros((H, W, 3), np.float32) + [0, 0, 1.], np.zeros((H, W), np.float32); yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); yy = H - 1 - yy
    for P, r, col in twigs:
        P = np.asarray(P, np.float32); d = np.full((H, W), 9e9, np.float32); 
        for p, q in zip(P, P[1:]): e = q - p; t = np.clip(((xx - p[0]) * e[0] + (yy - p[1]) * e[1]) / max(e @ e, 1e-6), 0, 1); d = np.minimum(d, np.hypot(xx - p[0] - t * e[0], yy - p[1] - t * e[1]))
        m = np.clip(r - d + .5, 0, 1); C = C * (1 - m[..., None]) + np.array(col) * m[..., None]; A = np.maximum(A, m)
    for name, x, y, deg, L, sl, tint, z in sorted(list_, key=lambda q: q[-1]):
        c, n, a = cells[name]; h, w = a.shape; k = h / L; t = math.radians(deg); dx, dy = xx - x, yy - y; r = L * 1.5; i0, i1, j0, j1 = [int(np.clip(q, 0, m)) for q, m in ((H - 1 - y - r, H), (H - 1 - y + r, H), (x - r, W), (x + r, W))]
        if i1 <= i0 or j1 <= j0: continue
        o = slice(i0, i1), slice(j0, j1); dx, dy = dx[o], dy[o]; v = -dx * math.sin(t) + dy * math.cos(t); u = (dx * math.cos(t) + dy * math.sin(t)) / max(abs(sl), .2) * (1 if sl > 0 else -1); I = np.stack([h - 1 - v * k, u * k + w / 2]); s = max(1, k); f = lambda q: map_coordinates(small(name, q, s), I / s, order=1, mode='constant', cval=0); al = np.clip(f('a'), 0, 1)
        if al.max() < .1: continue
        sh = gaussian_filter(al, L * .05); sh = np.pad(sh, ((int(L * .07), 0), (int(L * .03), 0)))[:sh.shape[0], :sh.shape[1]]; C[o] *= (1 - .55 * sh[..., None]); col = np.stack([f(f'c{q}') for q in range(3)], -1) * tint * (deep + (1 - deep) * z); nx, ny = f('n0') * 2 - 1, f('n1') * 2 - 1; q = math.asin(np.clip(1 - abs(sl), 0, .95)) * (1 if (x + y) % 2 > 1 else -1); nx = nx + math.sin(q) * .8; nn = np.stack([nx * math.cos(t) - ny * math.sin(t), nx * math.sin(t) + ny * math.cos(t), np.full_like(nx, .9)], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True); e = al[..., None]; C[o] = C[o] * (1 - e) + col * e; N[o] = N[o] * (1 - e) + nn * e; A[o] = np.maximum(A[o], al)
    c, n, a = filled(C, N * .5 + .5, A); return c, n, np.clip((a - .5) * 1.4 + .5, 0, 1)
SMALL = {}
def small(name, q, s):
    """One channel of a cell, made as small as it will be seen"""
    s = round(s, 1); k = name, q, s
    if k not in SMALL: c, n, a = CELLS[name]; x = a if q == 'a' else (c if q[0] == 'c' else n)[..., int(q[1])]; SMALL[k] = np.asarray(Image.fromarray(x.astype(np.float32)).resize((max(2, round(x.shape[1] / s)), max(2, round(x.shape[0] / s))), Image.BOX if s > 1 else Image.BICUBIC))
    return SMALL[k]
CELLS = {}
def tufts(cells):
    """cells: every single leaf of the sheet by its name"""
    CELLS.update(cells); out = {}; n_ = lambda k: [c for c in cells if c.rstrip('0123456789') == k]
    def blob(kinds, H, W, many, size, seed, hang=.75, twig=None, mix=(), fill=1.):
        """A piece of a grown wall: round, thin at its rim, and the leaves hang like tiles"""
        q = np.random.default_rng(seed); l = []; K = n_(kinds)
        for i in range(many): r = q.random() ** .55 * fill; b = q.random() * 6.283; s = size * q.uniform(.65, 1.15); x = W / 2 + math.cos(b) * r * (W / 2 - size * .62); y = H * .5 + s * .5 + math.sin(b) * r * (H / 2 - size * .62); d = 180 + q.normal() * 38 + (x / W - .5) * 50 * (1 if hang else 0); l.append((K[int(q.integers(len(K)))], x, y, d, s, q.uniform(.6, 1.) * q.choice([-1, 1]), q.uniform(.75, 1.25), q.random()))
        for kind, m, s0, *hangs in mix:  # flowers stand up, fruit hangs down. One beside the other, not all in a heap
            M = n_(kind); b0 = q.random() * 6
            for j in range(m): r = ((j + .6) / m) ** .5 * .92; b = b0 + j * 2.39996; s = s0 * q.uniform(.85, 1.12); k = 1 if hangs else -1; x, y = W / 2 + math.cos(b) * r * W * .36, H * .52 + math.sin(b) * r * H * .33; l.append((M[int(q.integers(len(M)))], x, y + k * s / 2, (180 if hangs else 0) + q.normal() * (9 if hangs else 25), s, q.uniform(.85, 1.), 1., .90 + .10 * q.random()))
        return tuft(cells, H, W, l)
    def spray(kind, H, W, size, seed, step, bend=.16, wood=(.055, .038, .024), pair=False, side=.9, droop=0.):
        """The end of a twig, with side shoots and leaves on both sides"""
        q = np.random.default_rng(seed); K = n_(kind); l, tw = [], []
        def shoot(x, y, d, L, r, lev):
            P = [(x, y)]; m = max(3, int(L / 18)); d0 = d
            for i in range(m): d0 += q.normal() * 4 + bend * 6 * (1 if lev else math.sin(i)) + droop * 5 * np.sign(d0 or 1); x += -math.sin(math.radians(d0)) * L / m; y += math.cos(math.radians(d0)) * L / m; P.append((x, y))
            tw.append((P, r, wood)); P = np.array(P); t = np.linspace(.12, 1, max(2, int(L / step)))
            for j, e in enumerate(t):
                px, py = np.interp(e, np.linspace(0, 1, len(P)), P[:, 0]), np.interp(e, np.linspace(0, 1, len(P)), P[:, 1])
                for sd in ((-1, 1) if pair else ((-1) ** j,)): l.append((K[int(q.integers(len(K)))], px, py, d + (sd * q.uniform(38, 72) if e < .97 else q.normal() * 12), size * q.uniform(.7, 1.1) * (1 - .25 * e), q.uniform(.5, 1.) * q.choice([-1, 1]), q.uniform(.8, 1.2), q.random()))
                if lev == 0 and .1 < e < .8 and j % 2 == 0: shoot(px, py, d + (-1) ** (j // 2) * q.uniform(38, 55), L * (.52 - .32 * e) * side, r * .6, 1)
        shoot(W / 2, 4, q.normal() * 4, H * .80, 3.2, 0); return tuft(cells, H, W, l, tw)
    def strand(kind, H, W, size, seed, step=26, mix=None):
        """What hangs down: one or two shoots with leaves that point down and outward"""
        q = np.random.default_rng(seed); K = n_(kind); l, tw = [], []
        for s in range(3):
            y, x, dr, P = H - 4., W / 2 + q.normal() * W * .06, q.normal() * .4, []; end = [0., .22, .45][s] * H + 40
            while y > end: P.append((x, y)); y -= step * .5; dr = dr * .9 + q.normal() * .9; x = float(np.clip(x + dr, W * .3, W * .7))
            tw.append((P, 2.4, (.060, .080, .025)))
            for j, (px, py) in enumerate(P): l.append((K[int(q.integers(len(K)))], px, py, 180 + (-1) ** j * q.uniform(15, 75), size * q.uniform(.7, 1.1) * (.62 + .38 * min(1, (py - end) / (.4 * H))), q.uniform(.55, 1.) * q.choice([-1, 1]), q.uniform(.8, 1.2), q.random()))
            if mix: M = n_(mix[0]); [l.append((M[int(q.integers(len(M)))], float(np.clip(px + q.normal() * 34, W * .22, W * .78)), py - 8, 180 + q.normal() * 9, mix[1] * q.uniform(.8, 1.1), q.uniform(.85, 1.), 1., .92 + .08 * q.random())) for j, (px, py) in enumerate(P) if j > 2 and py > end + mix[1] and q.random() < mix[2]]
        c, n, a = tuft(cells, H, W, l, tw); return np.rot90(c, 2), np.dstack([1 - np.rot90(n, 2)[..., :2], np.rot90(n, 2)[..., 2:]]), np.rot90(a, 2)  # its root is at the lower edge, as with every leaf, and the game lets it grow downward
    out['ivymat0'], out['ivymat1'] = blob('ivy', 500, 520, 120, 118, 1), blob('ivy', 520, 480, 100, 128, 2); out['heartmat0'], out['heartmat1'] = blob('bean', 500, 500, 64, 165, 3), blob('bean', 520, 470, 56, 175, 4)
    out['vinemat0'], out['vinemat1'] = blob('vine', 510, 510, 46, 170, 5, fill=.86), blob('vine', 510, 510, 40, 185, 22, fill=.80); out['beanmat0'] = blob('bean', 510, 490, 54, 162, 24, mix=(('raceme', 1, 170), ('pods', 5, 215, 1)))
    out['tomat0'], out['tomat1'] = blob('tomato', 520, 500, 40, 235, 31, mix=(('truss', 3, 285, 1),)), blob('tomato', 520, 500, 36, 245, 32, mix=(('truss', 2, 330, 1),)); out['strawmat0'] = blob('berry', 510, 510, 74, 138, 33, mix=(('blossom', 4, 58), ('strawb', 11, 84, 1))); out['cucmat0'] = blob('gherkin', 520, 510, 40, 175, 34, mix=(('trumpet', 2, 84), ('cuke', 4, 245, 1)))
    out['strand0'], out['strand2'] = strand('ivy', 1000, 260, 92, 7), strand('bean', 1000, 270, 118, 9, 40)
    out['berrytrail0'], out['tomtrail0'] = strand('berry', 1000, 270, 120, 41, 36, ('strawb', 72, .13)), strand('tomato', 1000, 290, 190, 42, 54, ('truss', 205, .15))
    out['birchspray0'], out['birchspray1'] = spray('birch', 680, 500, 74, 12, 19, .10, droop=.02, wood=(.085, .055, .035)), spray('birch', 660, 500, 74, 16, 19, .10, droop=.02, wood=(.085, .055, .035)); out['lemonspray0'], out['lemonspray1'] = spray('lemon', 540, 500, 138, 14, 34), spray('lemon', 520, 480, 134, 15, 34)
    return out
def singles(D):
    """The new single leaves: name, height on the sheet, picture"""
    out = {}
    for kind, (L, h, col) in SCAN.items():
        for k, (s, i, deg) in enumerate(L):
            c, n, a = scan(D, s, i, deg); w = max(8, round(h * a.shape[1] / a.shape[0])); c, n, a = fit(c, h, w), fit(n, h, w), np.clip(fit(a, h, w), 0, 1)
            c, n, a = filled(c, n, a, .97)
            if col is not None: c = np.clip(c / c[a > .5].mean(0) * np.array(col), 0, 1); c[..., 2] = np.minimum(c[..., 2], .62 * c[..., 1])
            out[f'{kind}{k}'] = np.clip(c, 0, 1), n, a
    out['banana0'], out['banana1'] = banana(1), banana(2); return out
if __name__ == '__main__':
    import sys; from skins import srgb; S = singles(sys.argv[1])
    if len(sys.argv) > 3: import gardenskins as g; g.CUT and None; T = {n: t for n, t in g.old(sys.argv[3]).items()}; S = tufts({**T, **S})
    [print(k, v[2].shape) for k, v in S.items()]; W_ = 1900; x = y = r = 0; I = np.zeros((4600, W_, 3)) + .5
    for k, (c, n, a) in S.items():
        h, w = a.shape
        if x + w > W_: x, y, r = 0, y + r, 0
        I[y:y + h, x:x + w] = srgb(c) * a[..., None] + .9 * (1 - a[..., None]); r = max(r, h); x += w
    Image.fromarray((np.clip(I[:y + r], 0, 1) * 255).astype(np.uint8)).save(sys.argv[2], quality=88)
