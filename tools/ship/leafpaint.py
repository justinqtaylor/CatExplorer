# The second half of the sheet of leaves, see gardenskins.py: what came out of the scans of whole plants, two leaves that are painted here (banana and monstera), and pictures of whole tufts, put together out of the single leaves. Such a tuft fills a wall or the inside of a crown with one shape instead of forty.
import glob, math, numpy as np
from PIL import Image
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import binary_opening, gaussian_filter, label, find_objects, distance_transform_edt, rotate, map_coordinates
from skins import lin
# kind: (scan, number in it, how far it is turned to the left until its tip is up), how high it is on the sheet, its color in this light (None: as it is)
SCAN = dict(fern=([('fern_02', 0, 0), ('fern_02', 5, 0), ('fern_02', 4, 0)], 900, (.082, .175, .032)), cala=([('calathea_orbifolia_01', 1, 0), ('calathea_orbifolia_01', 5, 0)], 470, (.062, .125, .048)), arrow=([('potted_plant_02', 0, 0), ('potted_plant_02', 24, 0)], 560, (.070, .150, .052)), pachira=([('pachira_aquatica_01', 1, 0), ('pachira_aquatica_01', 0, 0)], 470, (.052, .125, .026)),
    glossy=([('periwinkle_plant', 17, 54), ('periwinkle_plant', 18, 60), ('periwinkle_plant', 9, 24)], 300, (.052, .125, .024)), pink=([('periwinkle_plant', 10, 0), ('periwinkle_plant', 15, 0)], 250, None), gold=([('flower_gazania', 151, 0), ('flower_gazania', 164, 0)], 290, None), clover=([('shrub_sorrel_01', 1, 0), ('shrub_sorrel_01', 2, 0)], 230, (.085, .180, .040)), fallen=([('periwinkle_plant', 14, -14), ('periwinkle_plant', 8, 70)], 180, None), sprig=([('moss_01', 24, 0), ('moss_01', 5, -20), ('moss_01', 22, 0)], 210, (.090, .150, .022)))
HAD = {}
def turned(c, n, a, deg):
    """The same leaf turned to the left, with its relief"""
    if not deg: return c, n, a
    f = lambda x, o: rotate(x, deg, axes=(1, 0) if deg else (0, 1), reshape=True, order=1, mode='constant', cval=o); c, n, a = f(c, 0), f(n, .5), np.clip(f(a, 0), 0, 1); t = math.radians(deg); x, y = n[..., 0] * 2 - 1, n[..., 1] * 2 - 1; return c, np.dstack([(x * math.cos(t) - y * math.sin(t)) * .5 + .5, (x * math.sin(t) + y * math.cos(t)) * .5 + .5, n[..., 2]]), a
def filled(c, n, a, hard=.8): i = distance_transform_edt(a < hard, return_distances=False, return_indices=True); return c[i[0], i[1]], n[i[0], i[1]], a
def scan(D, s, k, deg):
    if s not in HAD:
        f = lambda *m: np.asarray(Image.open([g for q in m for g in glob.glob(f'{D}/{s}/*{q}*') if 'thumb' not in g][0]).convert('RGB').resize((2048, 2048)), np.float32) / 255; a = f('alpha', 'opacity')[..., 0]; L, _ = label(a > .4); HAD[s] = lin(f('diff')), f('nor_gl'), a, L, find_objects(L)
    c, n, a, L, O = HAD[s]; o = O[k]; m = L[o] == k + 1; m = binary_opening(m, np.hypot(*np.mgrid[-11:12, -11:12]) < 11.5) if s == 'potted_plant_02' else m; c, n, a = c[o].copy(), n[o].copy(), a[o] * m; c, n, a = turned(*filled(c, n, a), deg); y, x = np.where(a > .4); o = slice(y.min(), y.max() + 1), slice(x.min(), x.max() + 1); return filled(c[o], n[o], a[o], .6)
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
def monstera(seed, H=640, W=600):
    """A great heart, slit between its veins from the rim inward, with a few holes along the rib"""
    q = np.random.default_rng(seed); y, x = np.mgrid[0:H, 0:W].astype(np.float32); v = 1 - (y + .5) / H; u = (x + .5) / W * 2 - 1; s = np.abs(u); f0 = .20; side = np.sign(u); X = s * W / 2; Z = (v - f0) * H; edge = soft(v, [0, .02, .06, .12, .22, .38, .55, .72, .86, .95, 1], [.10, .42, .62, .78, .92, .98, .90, .69, .41, .17, .01]); edge = edge * (1 + .02 * np.sin(v * 20 + seed + side)); a = np.clip((edge - s) * W / 2 / 1.6, 0, 1); a *= np.where(v < f0, np.clip((s - .30 * np.clip(1 - v / f0, 0, 1) ** 1.4 * .55 - .004) * W / 2 / 1.5, 0, 1), 1)
    h, c0 = np.zeros((H, W), np.float32), np.ones((H, W), np.float32); vein = np.zeros((H, W), np.float32); n = 7
    for d in (-1, 1):
        m = side == d; o = q.uniform(-.15, .15); rise = lambda b: .52 * X + .0009 * X ** 2 if b > 0 else 0
        for k in range(-2, n):  # veins that leave the rib at b and bend upward, and the slit above each
            b = (k + .35 + o) / n * H * .74; g = np.interp(k, [-2, 0, n - 1], [-1.35, .22, .95]); Y = b * (k > 0) + g * X + .0007 * X ** 2; e = Z - Y; r = np.where(m, np.exp(-(e / (1.6 + 1.6 * np.clip(1 - s, 0, 1))) ** 2), 0); vein = np.maximum(vein, r)
            b2 = b + H * .053; g2 = np.interp(k + .5, [-2, 0, n - 1], [-1.35, .22, .95]); Y2 = b2 * (k > -1) + g2 * X + .0007 * X ** 2; e2 = Z - Y2
            if k > -2 and k < n - 1: s0 = q.uniform(.30, .44) - .05 * max(k - 2, 0); w = (3. + 11. * np.clip((s - s0) / .5, 0, 1) ** .7) * W / 600; a = a * np.where(m & (s > s0), np.clip(np.abs(e2) - w + .5, 0, 1), 1)
            if 0 <= k < n - 2 and q.random() < .75: xh = q.uniform(.15, .19) * W / 2; e_ = np.hypot((X - xh) / (.040 * W), e2 / (.017 * W)); a = a * np.where(m, np.clip((e_ - 1) * 8 + .5, 0, 1), 1)
            h += np.where(m, 5. * np.exp(-(e2 / (H * .035)) ** 2) * np.clip(s * 4, 0, 1), 0)
    rib = np.where(v > f0 - .01, np.exp(-(X / (2 + 5 * (1 - v))) ** 2), 0); c = np.array([.040, .100, .022]) * (1 + .10 * noise(q, H, W, 24) + .05 * noise(q, H, W, 1.2) + .16 * (h / 5))[..., None]; k = np.clip(vein * .55 + rib * .85, 0, 1)[..., None]; c = c * (1 - k) + np.array([.115, .205, .055]) * k; h = h - vein * 1.5 + rib * 2.; return np.clip(c, 0, 1).astype(np.float32), relief(gaussian_filter(h, .8), .5).astype(np.float32), a.astype(np.float32)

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
        for kind, m, s0 in mix:
            M = n_(kind)
            for _ in range(m): r = q.random() ** .5 * .85; b = q.random() * 6.283; s = s0 * q.uniform(.8, 1.1); x, y = W / 2 + math.cos(b) * r * W * .38, H * .55 + math.sin(b) * r * H * .36; l.append((M[int(q.integers(len(M)))], x, y - s / 2, q.normal() * 25, s, q.uniform(.75, 1.), 1., .93 + .07 * q.random()))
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
            if mix: M = n_(mix[0]); [l.append((M[int(q.integers(len(M)))], px + q.normal() * 20, py - mix[1] / 2, q.normal() * 30, mix[1] * q.uniform(.8, 1.1), q.uniform(.7, 1.), 1., .96)) for j, (px, py) in enumerate(P) if q.random() < mix[2]]
        c, n, a = tuft(cells, H, W, l, tw); return np.rot90(c, 2), np.dstack([1 - np.rot90(n, 2)[..., :2], np.rot90(n, 2)[..., 2:]]), np.rot90(a, 2)  # its root is at the lower edge, as with every leaf, and the game lets it grow downward
    out['ivymat0'], out['ivymat1'] = blob('ivy', 500, 520, 120, 118, 1), blob('ivy', 520, 480, 100, 128, 2); out['heartmat0'], out['heartmat1'] = blob('bean', 500, 500, 64, 165, 3), blob('bean', 520, 470, 56, 175, 4)
    out['rosemat0'] = blob('glossy', 520, 540, 130, 128, 5, mix=(('pink', 6, 92), ('faded', 2, 80), ('bud', 4, 78))); out['glossmat0'], out['glossmat1'] = blob('glossy', 500, 500, 125, 126, 22, mix=(('bud', 3, 76),)), blob('glossy', 480, 520, 118, 134, 23)
    out['bunch0'], out['bunch1'] = blob('glossy', 500, 480, 44, 132, 24, mix=(('bud', 9, 84), ('pink', 21, 112), ('faded', 3, 92))), blob('glossy', 440, 420, 40, 124, 25, mix=(('pink', 17, 96), ('bud', 10, 80), ('faded', 2, 84))); out['strand0'], out['strand1'] = strand('ivy', 1000, 260, 92, 7), strand('glossy', 1000, 280, 96, 8, 30, ('pink', 84, .10)); out['strand2'] = strand('bean', 1000, 270, 118, 9, 40)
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
    # the same flower before it opens, and when it is over
    c, n, a = out['pink1']; w = a.shape[0]; h = round(w * 1.12); k = round(w * .30); c, n, a = fit(c, h, k), fit(n, h, k), np.clip(fit(a, h, k), 0, 1); v = 1 - (np.arange(h) + .5)[:, None, None] / h; t = np.clip((.42 - v) / .16, 0, 1); x = (np.arange(k) + .5)[None, :, None] / k * 2 - 1; c = np.clip(c / c[a > .5].mean(0) * np.array([.42, .055, .20]), 0, 1) * (1 - t) + np.array([.10, .20, .045]) * t; out['bud0'] = np.clip(c * (1.05 - .45 * x ** 2), 0, 1).astype(np.float32), n, a
    c, n, a = out['pink0']; h, w = a.shape; l = (c @ np.array([.3, .6, .1]))[..., None]; l = l / l[a > .5].mean(); r = (np.hypot(*(np.mgrid[0:h, 0:w] / np.array([h, w])[:, None, None] * 2 - 1)))[..., None]; out['faded0'] = np.clip(np.array([.215, .088, .060]) * l * (1 - .5 * np.clip(r - .35, 0, 1)) + np.array([.10, .075, .02]) * np.clip(r - .5, 0, 1), 0, 1).astype(np.float32), n, a
    out['banana0'], out['banana1'] = banana(1), banana(2); out['monstera0'], out['monstera1'] = monstera(3), monstera(4); return out
if __name__ == '__main__':
    import sys; from skins import srgb; S = singles(sys.argv[1])
    if len(sys.argv) > 3: import gardenskins as g; g.CUT and None; T = {n: t for n, t in g.old(sys.argv[3]).items()}; S = tufts({**T, **S})
    [print(k, v[2].shape) for k, v in S.items()]; W_ = 1900; x = y = r = 0; I = np.zeros((4600, W_, 3)) + .5
    for k, (c, n, a) in S.items():
        h, w = a.shape
        if x + w > W_: x, y, r = 0, y + r, 0
        I[y:y + h, x:x + w] = srgb(c) * a[..., None] + .9 * (1 - a[..., None]); r = max(r, h); x += w
    Image.fromarray((np.clip(I[:y + r], 0, 1) * 255).astype(np.uint8)).save(sys.argv[2], quality=88)
