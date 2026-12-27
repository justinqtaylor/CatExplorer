"""Hair as ribbons with strands painted on them, laid over the skull. Built standing, before the figure sits down; it moves with the head."""
import numpy as np
from figure import *
STRIPS = 8
def picture(path, seed=1, W=1024, H=1024):
    """Eight strips side by side, root at the top. red: how light a strand is, green: which way it faces, blue: how deep it lies, alpha: strand or air. 0-3 full locks, 4-5 loose ones, 6-7 single hairs."""
    import cv2; from PIL import Image; r = np.random.default_rng(seed); K = 2; w = W // STRIPS; out = np.zeros((H * K, W * K, 4), np.float32)
    for s in range(STRIPS):
        n, wd, spread = ((150, (1.5, 3.4), .40), (150, (1.5, 3.4), .42), (130, (1.5, 3.2), .43), (130, (1.5, 3.2), .43), (62, (1.3, 2.7), .44), (56, (1.3, 2.7), .45), (15, (1.1, 1.9), .45), (11, (1.1, 1.9), .46))[s]; tile = np.zeros((H * K, w * K, 4), np.float32); order_ = np.argsort(r.random(n)); ph = r.uniform(0, 6.28)
        for j in order_:
            x0 = np.clip(r.normal(0, spread * .52), -spread, spread); end = r.uniform(.80, .995) if s < 6 else r.uniform(.55, .99); t = np.linspace(r.uniform(0, .075) if r.random() < .8 else r.uniform(.05, .3), end, 60); pull = 1 - .45 * t ** 3 if s < 4 else 1; x = .5 + x0 * pull + .022 * np.sin(t * r.uniform(5, 9) + ph + r.normal(0, .5)) + r.normal(0, .035) * t ** 2 + (.05 * np.sin(t * 7 + r.uniform(0, 6)) if s > 5 else 0); x = np.clip(x, .03, .97); P = np.stack([x * w * K, t * H * K], 1); g = np.clip(r.normal(.66, .17), .3, 1); d = r.random(); lw = r.uniform(*wd) * K / 2
            for q, m in ((1., 1.), (.45, 1.22)): cv2.polylines(tile, [np.round(P * 16).astype(np.int32).reshape(-1, 1, 2)], False, (float(np.clip(g * m, 0, 1)), .5, d, 1.), max(1, int(round(lw * q))), cv2.LINE_AA, 4)
        out[:, s * w * K:(s + 1) * w * K] = tile
    o = cv2.resize(out, (W, H), interpolation=cv2.INTER_AREA); a = o[..., 3]; c = o[..., :3] / np.maximum(a, 1e-3)[..., None]; hgt = cv2.GaussianBlur(c[..., 0] * .5 + c[..., 2] * .8, (0, 0), .8); gx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0); c[..., 1] = np.clip(.5 - gx * .28, 0, 1)
    m = (a > .1).astype(np.uint8); _, l = cv2.distanceTransformWithLabels(1 - m, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(m); t = np.zeros(l.max() + 1, int); t[l[ys, xs]] = ys * W + xs; c = c.reshape(-1, 3)[t[l]]; im = np.dstack([c, a]); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(path, quality=60, subsampling='4:4:4', speed=3); import os; print('hair picture kB', os.path.getsize(path) // 1024)
def fewer(f, every=6, fat=2.4):
    """Hair for a figure far away: every sixth lock, wider, with half the steps."""
    h = f.copy(); h.keep(h.mat == 'hair'); q = h.lock3.round().astype(int); at = {tuple(k): i for i, k in enumerate(q)}; ids = [i for i in np.unique(q[:, 0]) if i % every == 0]; T, U = [], []
    uv = np.zeros((len(h.v), 2)); uv[h.t.reshape(-1)] = h.uv.reshape(-1, 2)
    for i in ids:
        n = q[q[:, 0] == i, 2].max(); rows = sorted(set(range(0, n + 1, 2)) | {n}); G = {(c, r): at[(i, c, r)] for c in (-1, 0, 1) for r in rows if (i, c, r) in at}
        for r in rows:
            if (0, r) in G:
                for c in (-1, 1):
                    if (c, r) in G: h.v[G[c, r]] = h.v[G[0, r]] + (h.v[G[c, r]] - h.v[G[0, r]]) * fat
        for a, b in zip(rows, rows[1:]):
            for c in (-1, 0):
                if all(k in G for k in ((c, a), (c, b), (c + 1, a), (c + 1, b))): T += [(G[c, a], G[c + 1, a], G[c, b]), (G[c + 1, a], G[c + 1, b], G[c, b])]
    h.t = np.array(T); h.uv = uv[h.t]; h.sm = h.t.copy(); h.mat = np.array(['hair'] * len(h.t), object); return h.keep(np.ones(len(h.t), bool))
class Hair:
    def __init__(s, f, center, seed=1):
        import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector; s.V = Vector; h = f.t[f.mat == 'head']; s.tree = BVHTree.FromPolygons([Vector(p) for p in f.v], [tuple(map(int, t)) for t in h]); s.c = np.array(center, float); s.r = np.random.default_rng(seed); s.count = 0; s.v, s.uv, s.t, s.n, s.tint, s.free, s.id, s.k = [], [], [], [], [], [], [], 0
    def dir(s, az, el): a, e = np.radians(az), np.radians(el); return np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)])
    def skull(s, d):
        d = unit(d); h = s.tree.ray_cast(s.V(s.c + d * .4), s.V(-d), .4); return np.linalg.norm(np.array(h[0]) - s.c) if h[0] is not None else .09
    def over(s, a, b, lift, m=12, wave=(0, 0), side=0.):
        """From one direction to another, over the skull. lift(u): height above it."""
        a, b = unit(a), unit(b); w = np.arccos(np.clip(a @ b, -1, 1)); ax = unit(np.cross(a, b)); u = np.linspace(0, 1, m); P = []; ph = s.r.uniform(0, 6.28)
        for t in u: d = (np.sin((1 - t) * w) * a + np.sin(t * w) * b) / max(np.sin(w), 1e-6); d = unit(d + ax * (side * np.sin(np.pi * t) + wave[0] * np.sin(ph + t * wave[1]) * min(1, t * 4))); P.append(s.c + d * (s.skull(d) + lift(t)))
        return np.array(P)
    def lock(s, P, width, strip, tint, out=None, arch=.18, v=(0, 1), free=0.):
        """One ribbon along points. out: where it faces, else away from the head."""
        P = np.asarray(P, float); m = len(P); T = unit(np.gradient(P, axis=0)); O = unit(P - s.c) if out is None else unit(np.broadcast_to(out, P.shape) + 0.); B = unit(np.cross(T, O)); M = unit(np.cross(B, T)); u = np.linspace(0, 1, m); w = np.array([width(t) for t in u]); base = s.k
        for j, x in enumerate((-1, 0, 1)): s.v.append(P + B * (w * x * .5)[:, None] + M * (w * arch * (1 - abs(x)))[:, None]); s.n.append(unit(M + B * x * .55)); s.uv.append(np.stack([np.full(m, (strip + .5 + x * .47) / STRIPS), 1 - (v[0] + (v[1] - v[0]) * u)], 1)); s.tint.append(np.array([tint(t) for t in u])); s.free.append(free * u ** 1.5); s.id.append(np.stack([np.full(m, s.count), np.full(m, x), np.arange(m)], 1))
        for j in (0, 1):
            a = base + j * m; b = a + m
            for i in range(m - 1): s.t += [(a + i, b + i, a + i + 1), (b + i, b + i + 1, a + i + 1)]
        s.k += 3 * m; s.count += 1
    def give(s, f):
        """Hands the hair to the figure, as a material of its own."""
        v, uv, t, n, c = np.concatenate(s.v), np.concatenate(s.uv), np.array(s.t), np.concatenate(s.n), np.concatenate(s.tint); o = f.copy(); o.t = t; o.v = v; o.uv = uv[t]; o.sm = t.copy(); o.mat = np.array(['hair'] * len(t), object); o.w = np.zeros((len(v), len(f.bones))); o.w[:, f.b('Head')] = 1; o.k = {}; at = len(f.v); f.join(o); f.tint = np.r_[np.ones((at, 3)), c]; f.loose = np.zeros((len(f.v), 3)); f.loose[at:, 0] = np.concatenate(s.free); f.lock3 = np.full((len(f.v), 3), -1.); f.lock3[at:] = np.concatenate(s.id); f.own = np.r_[np.zeros((at, 3)), n]; return f
