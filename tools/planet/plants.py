# <blender python> plants.py <game>/src/levels/planet/data : everything that grows, planet_plants.bin. Made here, nothing scanned. No such plant exists, but every part of them does: leaves that sit on the stem like those of nasturtiums, trunks that store water, roots on stilts, fronds, catkins, cushions as in the high Andes, bracts in the spirals of a sunflower.
# Wherever there is a leaf, uv is across it (-1 to 1, or around it) and along it (0 to 1). tone: how open it is, along the whole plant (written down as (v + 1) / 4, because petals count from 1 to 2, the middle of a flower as 3 and leaves at the foot as -1), a number of its own for each leaf, how much the wind moves it.
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pack import Pack, normals, shade; from noise import fbm, noise, smooth
rng = np.random.default_rng; TAU = 2 * np.pi; GOLD = 2.399963; UP = np.array([0., 1, 0]); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
SUN = np.array([0, np.sin(.5), np.cos(.5)])  # the leaves of the morning look this way; whoever plants them turns +z to the star
def square(v): a = np.cross(v, UP if abs(unit(v)[1]) < .9 else [1., 0, 0]); a = unit(a); return a, unit(np.cross(v, a))
def bend(a, b, c, d, n): t = np.linspace(0, 1, n)[:, None]; return a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + d * t ** 3

class Mesh:
    def __init__(self): self.L = []
    def add(self, p, tri, uv, along, own=.5, flex=0., n=None): m = len(p); f = lambda v: np.broadcast_to(np.asarray(v, float), (m,)); self.L.append((np.asarray(p, float), np.asarray(tri), np.asarray(uv, float), f(along), f(own), f(flex), n)); return self
    def tube(self, C, r, m, own=.5, along=(0, 1), flex=0.):
        """A round stem along C, closed at the end"""
        C = np.asarray(C, float); n = len(C); r = np.broadcast_to(r, (n,)); T = unit(np.gradient(C, axis=0)); a = square(T[0])[0]; A = []
        for t in T: a = unit(a - t * (a @ t)); A.append(a)
        A = np.array(A); B = np.cross(T, A); w = np.arange(m) / m * TAU; p = (C[:, None] + (A[:, None] * np.cos(w)[None, :, None] + B[:, None] * np.sin(w)[None, :, None]) * r[:, None, None]).reshape(-1, 3); i = np.arange(n - 1)[:, None] * m + np.arange(m); j = np.arange(n - 1)[:, None] * m + (np.arange(m) + 1) % m
        tri = np.r_[np.stack([i, j, i + m, j, j + m, i + m], -1).reshape(-1, 3), np.c_[(n - 1) * m + np.arange(m), (n - 1) * m + (np.arange(m) + 1) % m, np.full(m, n * m)]]; t = np.r_[np.repeat(np.linspace(0, 1, n), m), 1]; return self.add(np.r_[p, C[-1:]], tri, np.c_[np.r_[np.tile(w / TAU, n), 0], t], along[0] + (along[1] - along[0]) * t, own, flex)
    def blade(self, C, w, S, fold=0., own=.5, along=(0, 1), flex=(0, 0), puff=None):
        """A narrow leaf along C, half as wide as w, lying along S. `fold`: how far its middle lies lower than its edges. puff: (middle, how much) its normals look away from there, which makes a crown of many leaves round"""
        C = np.asarray(C, float); n = len(C); w = np.broadcast_to(w, (n,)); S = np.broadcast_to(np.asarray(S, float), C.shape); T = unit(np.gradient(C, axis=0)); S = unit(S - T * (S * T).sum(1, keepdims=True)); N = np.cross(S, T); t = np.linspace(0, 1, n); k = 3 if fold else 2; x = np.array([-1, 0, 1.] if fold else [-1, 1.])
        p = (C[:, None] + S[:, None] * (x[None, :, None] * w[:, None, None]) + N[:, None] * (np.abs(x)[None, :, None] * w[:, None, None] * fold)).reshape(-1, 3); i = (np.arange(n - 1)[:, None] * k + np.arange(k - 1)).ravel(); tri = np.stack([i, i + 1, i + k, i + 1, i + k + 1, i + k], -1).reshape(-1, 3); q = np.repeat(t, k); no = None
        if w[-1] == 0: p = np.r_[p[:-k], C[-1:]]; q = np.r_[q[:-k], 1]; tri = np.minimum(tri, len(p) - 1); tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
        x = np.r_[np.tile(x, n)][:len(p)].copy(); x[-1] = 0 if w[-1] == 0 else x[-1]
        if puff is not None: f = normals(p, tri); f = np.where((f * (p - puff[0])).sum(1, keepdims=True) < 0, -f, f); no = unit(f * (1 - puff[1]) + unit(p - puff[0]) * puff[1])
        return self.add(p, tri, np.c_[x, q], along[0] + (along[1] - along[0]) * q, own, flex[0] + (flex[1] - flex[0]) * q ** 2, no)
    def done(self, open_=True, reach=2., count=28, floor=.0, soft=1., keep=None):
        """All in one: corners, normals, triangles, uv, tone"""
        o = 0; T = []
        for p, t, *_ in self.L: T.append(t + o); o += len(p)
        p = np.concatenate([l[0] for l in self.L]); t = np.concatenate(T); n = np.concatenate([l[6] if l[6] is not None else normals(l[0], l[1]) for l in self.L]); uv = np.concatenate([l[2] for l in self.L]); self.p, self.t, self.n, self.uv = p, t, n, uv; self.tone = np.stack([np.ones(len(p)), *(np.concatenate([l[k] for l in self.L]) for k in (3, 4, 5))], 1); return self
class Far(Mesh):
    """The small plants for further away. Every leaf is one triangle and every petal two, and they cover as much as the whole leaf did. Only what hangs over keeps a bend"""
    def blade(self, C, w, S, fold=0., own=.5, along=(0, 1), flex=(0, 0), puff=None):
        C = np.asarray(C, float); w = np.broadcast_to(w, (len(C),)).astype(float); S = np.asarray(S, float); S = S if S.ndim == 1 else S[0]; g = np.linalg.norm(np.diff(C, axis=0), axis=1); d = np.linalg.norm(C[-1] - C[0]); a = (g * (w[1:] + w[:-1])).sum() / 2 / d
        if along == (3, 3): return super().blade(C[[0, -1]], [2 * a, 0], S, 0, own, along, flex)
        if len(C) == 2 and 0 < w[0] < w[1] * .5: return super().blade(C[::-1], [2 * a, 0], S, 0, own, along[::-1], flex[::-1])
        m = len(C) // 2; bent = len(C) > 2 and np.linalg.norm(C[m] - (C[0] + C[-1]) / 2 * 1.) > .14 * d and np.linalg.norm(np.cross(C[m] - C[0], C[-1] - C[0])) / d > .10 * d
        if bent: return super().blade(C[[0, m, -1]], [a * 1.33, a * 1.33, 0] if w[-1] == 0 else a, S, 0, own, along, flex)
        return super().blade(C[[0, -1]], [2 * a, 0] if w[-1] == 0 else [a * .7, a * 1.3] if w[-1] > w[0] else a, S, 0, own, along, flex)
class Least(Far):
    """And for where one plant is only a few pixels: a third or a quarter of the leaves, as much wider. Stems stay"""
    def __init__(self, skip): super().__init__(); self.skip = skip; self.i = {}
    def blade(self, C, w, S, fold=0., own=.5, along=(0, 1), flex=(0, 0), puff=None):
        if along == (3, 3): return self
        C = np.asarray(C, float); w = np.broadcast_to(w, (len(C),)).astype(float); stem = along[0] == 0 and (w.max() < .0036 and along[1] <= .5 or along[1] == .8); k = 'stem' if stem else 'petal' if along[0] >= 1 else 'leaf'; i = self.i[k] = self.i.get(k, -1) + 1
        if stem: return Mesh.blade(self, C[[0, -1]], [w.max() * 2.4, w.max() * 1.2], S, 0, own, along, flex) if i % 2 == 0 else self
        return super().blade(C, w * self.skip ** .85, S, 0, own, along, flex) if i % self.skip == 0 else self
def pack(P, name, lv, wood, leaf, reach=2.2, count=26, soft=.8, both=.6, **info):
    """Works out together how open both parts are, and writes them down. `both`: a leaf gets this much of what its better side gets"""
    parts = [m.done() for m in (wood, leaf) if m and m.L]; o = 0; T = []
    for m in parts: T.append(m.t + o); o += len(m.p)
    p, n, t = np.concatenate([m.p for m in parts]), np.concatenate([m.n for m in parts]), np.concatenate(T); a = shade(p, n, t, reach, count, 0., soft); o = 0
    for m, k in zip(parts, ('wood', 'leaf') if wood and wood.L else ('leaf',)):
        q = a[o:o + len(m.p)]
        if k == 'leaf': b = shade(m.p, -m.n, t, reach, 14, 0., soft, p); q = np.maximum(q, b * both)
        m.tone[:, 0] = q; o += len(m.p); m.tone[:, 1] = (m.tone[:, 1] + 1) / 4 if k == 'leaf' else m.tone[:, 1]; P.add(f'{name}_{k}', lv, m.p, m.n, m.t, m.uv if k == 'leaf' else None, m.tone, **info)

def grow(M, root, tips, r1, m, wander=.12, rnd=None, up=.35, seed=0, along=(0, .5), power=.5, flex=0., first=.22):
    """Branches that fork again and again until every tip has its own. The thicker, the more tips one carries. `first`: how much wider the first one starts, 0 if it grows out of a trunk of the same width"""
    r = rnd or rng(seed)
    def go(a, da, ix, lv):
        n = len(ix); c = tips[ix].mean(0); far = np.linalg.norm(c - a)
        if n == 1: b = tips[ix[0]]
        else: b = a + (c - a) * (.42 + .16 * r.random()); b[1] = a[1] + (c[1] - a[1]) * (.40 + up * r.random() * .6)
        b = b + r.normal(size=3) * wander * far * .3 * (n > 1); k = max(3, int(np.linalg.norm(b - a) / .22) if m > 6 else 3); k = min(k, 7); C = bend(a, a + da * far * .22, b - (c - b) * .16, b, k); w0, w1 = r1 * n ** power, r1 * (max(1, n * .55)) ** power; M.tube(C, np.linspace(w0, w1, k) * (1 + (.22 if lv else first) * np.exp(-((np.linspace(0, 1, k) - .0) / .18) ** 2)), m if n > 3 else max(3, m - 3), r.random(), along, flex)
        if n == 1: return
        x = tips[ix] - b; w = np.linalg.eigh(np.cov(x[:, [0, 2]].T) if n > 2 else np.eye(2) * 1e-6 + np.outer(x[0, [0, 2]] - x[1, [0, 2]], x[0, [0, 2]] - x[1, [0, 2]]))[1][:, -1]; s = x[:, [0, 2]] @ w; o = np.argsort(s); h = max(1, min(n - 1, int(round(n * (.38 + .24 * r.random()))))); d = unit(C[-1] - C[-2]); go(b, d, ix[o[:h]], lv + 1); go(b, d, ix[o[h:]], lv + 1)
    go(np.asarray(root, float), UP, np.arange(len(tips)), 0)
def scatter(n, wide, r, gap=.8):
    """n places in a circle, none too close to another"""
    P = []; g = gap * wide / np.sqrt(n) * 1.6
    while len(P) < n:
        for _ in range(60):
            q = np.sqrt(r.random()) * wide * np.exp(1j * r.random() * TAU)
            if all(abs(q - o) > g for o in P): P.append(q); break
        else: g *= .93
    return np.array([[q.real, q.imag] for q in P])

# ---- Morning: large round leaves on thin stems, all of them turned to the star that never moves ----
def disc(M, c, n, R, K, J, r, own, along=.8, flex=.3):
    a, b = square(n); th = np.linspace(0, TAU, K + 1); ph = r.random() * TAU; k1, k2 = 3 + int(r.random() * 3), 7; off = np.array([.10, .06]) * R; p, uv = [], []
    for j in range(J + 1): q = j / J; rr = R * q * (1 + .05 * np.sin(k1 * th + ph) * q + .012 * np.cos(14 * th) * q); h = R * (.17 * q * q - .10 * q ** 4 + (.055 * np.sin(k1 * th + ph * 2) + .022 * np.sin(k2 * th + ph)) * q ** 3 + .012 * np.cos(14 * th) * q * (1 - q)); x, y = np.cos(th) * rr + off[0] * q, np.sin(th) * rr + off[1] * q; p.append(c + a * x[:, None] + b * y[:, None] + n * h[:, None]); uv.append(np.c_[th / TAU, np.full(K + 1, q)])
    p = np.concatenate(p); i = (np.arange(J)[:, None] * (K + 1) + np.arange(K)).ravel(); t = np.stack([i, i + K + 1, i + 1, i + 1, i + K + 1, i + K + 2], -1).reshape(-1, 3); q = np.concatenate(uv)[:, 1]; M.add(p, t[K * 3 // 3 * 0:], np.concatenate(uv), along + .2 * q, own, flex * (.4 + .6 * q))
def sunleaf(v, lv):
    r = rng(60 + v); W, L = Mesh(), Mesh(); n, hi, wide = [(9, 5.2, 2.0), (6, 3.6, 1.5), (12, 6.6, 2.7)][v]; s = scatter(n, wide, r); o = np.argsort(s[:, 1])[::-1]
    for i, (x, z) in enumerate(s[o]):
        R = (.62 + r.random() * .62) * (1.12 if v == 2 else 1); k = (wide - z) / (2 * wide); c = np.array([x * 1.15, 1.1 + (hi - 1.3) * k ** .85 + r.normal() * .22, z * 1.05]); nn = unit(SUN + r.normal(size=3) * .13); b = np.array([x * .16 + r.normal() * .05, -.25, z * .16 + r.normal() * .05]); C = bend(b, b + [x * .10, c[1] * .55, z * .10], c - nn * .55 - UP * c[1] * .16, c, 16 if not lv else 6); W.tube(C, np.linspace(.062, .024, len(C)) * (.8 + R * .3), 7 if not lv else 3, r.random(), (0, .8), 0.); disc(L, c, nn, R, 42 if not lv else 21, 6 if not lv else 2, r, r.random())
    for i in range(3 if v != 1 else 2): # leaves that are still rolled up, like the scroll of a violin
        a = r.random() * TAU; h = hi * (.35 + r.random() * .35); b = np.array([np.sin(a) * .22, -.2, np.cos(a) * .22]); C = bend(b, b + UP * h * .5, b + [np.sin(a) * .3, h * .85, np.cos(a) * .3], b + [np.sin(a) * .35, h, np.cos(a) * .35], 9 if not lv else 4); q = np.linspace(0, TAU * 1.6, 22 if not lv else 9); d = np.array([np.sin(a), 0, np.cos(a)]); rr = .26 * np.exp(-q * .16); e = C[-1] + d * .26; cur = np.array([e - d * np.cos(x) * y + UP * np.sin(x) * y for x, y in zip(q, rr)]); C = np.r_[C[:-1], cur]; W.tube(C, np.r_[np.linspace(.055, .045, len(C) - len(cur)), np.linspace(.05, .012, len(cur))], 6 if not lv else 3, r.random(), (0, 1.), 0.)
    return W, L
# ---- Noon: trunks that store water, under flat roofs of silver leaves ----
def parasol(v, lv):
    r = rng(80 + v); W, L = Mesh(), Mesh(); H, wide, n = [(5.0, 3.5, 74), (6.6, 4.3, 104), (3.7, 2.6, 44)][v]; s = scatter(n, wide, r); d = np.hypot(*s.T) / wide; y = H + .75 * (1 - d ** 2) + r.normal(size=n) * .10
    if v == 1: low = s[:, 0] * .7 + s[:, 1] * .7 > wide * .38; y = np.where(low, y - 1.55, y); s = s * np.where(low, 1.14, 1)[:, None]
    tips = np.c_[s[:, 0], y, s[:, 1]]; f = H * [.42, .36, .40][v]; t = np.linspace(0, 1, 15 if not lv else 6); lean_ = r.normal(size=2) * .35; C = np.c_[lean_[0] * t ** 2, -.4 + (f + .4) * t, lean_[1] * t ** 2]; w = [.50, .58, .46][v]; k1 = [.050, .046, .054][v]; end = k1 * n ** .5 * 1.01; W.tube(C, (w * (.95 + .62 * np.sin(np.pi * np.clip(t * 1.10, 0, 1) ** .72) + .25 * np.exp(-(t / .06) ** 2))) * (1 - smooth(.45, 1, t)) + end * smooth(.45, 1, t), 18 if not lv else 8, .5, (0, .3)); W.L[-1] = (W.L[-1][0] + normals(*W.L[-1][:2]) * (noise(W.L[-1][0] * [1.6, 5., 1.6] + v) * .045)[:, None], *W.L[-1][1:])
    grow(W, C[-1] - unit(C[-1] - C[-2]) * .26, tips, k1, 9 if not lv else 3, .16, r, .4, first=0)
    for i, p in enumerate(tips):
        own = r.random(); m = 21 if not lv else 9; mid = np.array([p[0] * .4, H - 1.6, p[2] * .4])
        for k in range(m):
            a = k * GOLD + own * 9; q = np.sqrt((k + .5) / m); e = 1.35 - 1.25 * q + r.normal() * .08; d = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); l = (.42 + .22 * q) * (1 + r.normal() * .10); S = np.array([np.cos(a), 0, -np.sin(a)]); t = np.linspace(0, 1, 4 if not lv else 2)[:, None]; C = p + d * l * t - UP * (.12 * l * q) * t ** 2.4 + UP * .02; L.blade(C, np.array([.026, .040, .028, 0.] if not lv else [.095, 0.]), S, .45 if not lv else 0, (own + r.random()) / 2, (.6, 1), (0, .35), (mid, .55))
    return W, L
# ---- Evening: roots like stilts, and a curtain of catkins that hangs down to the water ----
def stilt(v, lv):
    r = rng(120 + v); W, L = Mesh(), Mesh(); H, wide, n, base = [(6.4, 3.5, 40, 1.9), (4.9, 2.7, 28, 1.5), (7.8, 3.1, 36, 2.6)][v]; s = scatter(n, wide, r); d = np.hypot(*s.T) / wide; tips = np.c_[s[:, 0], H + 1.0 * (1 - d ** 1.6) - .5 * d ** 3 + r.normal(size=n) * .15, s[:, 1]]; l = r.normal(size=2) * .5; C = bend(np.array([0, base * .72, 0.]), np.array([l[0] * .5, base * 1.2, l[1] * .5]), np.array([-l[0] * .4, H * .5, -l[1] * .4]), np.array([l[0] * .5, H * .62, l[1] * .5]), 10 if not lv else 4); W.tube(C, np.linspace(.24, .031 * n ** .5 * 1.01, len(C)), 10 if not lv else 5, .5, (.2, .4)); grow(W, C[-1] - unit(C[-1] - C[-2]) * .15, tips, .031, 6 if not lv else 3, .30, r, .5, along=(.4, .7), first=0)
    m = [12, 9, 14][v]
    for i in range(m): # the roots
        a = i / m * TAU + r.normal() * .22; q = .75 + r.random() * .9; h = base * (.70 + r.random() * .62); o = np.array([np.sin(a), 0, np.cos(a)]); b = np.array([np.interp(h, C[:, 1], C[:, 0]), h, np.interp(h, C[:, 1], C[:, 2])]); e = o * base * q * .72 - UP * 1.25; K = bend(b, b + o * base * q * .38 + UP * .10, o * base * q * .70 + UP * h * .45, e, 11 if not lv else 5); W.tube(K, np.linspace(.10, .050, len(K)) * (.75 + r.random() * .5), 6 if not lv else 3, r.random(), (0, .2))
        if r.random() < .5 and not lv: g = K[5]; o2 = unit(o + r.normal(size=3) * [.8, 0, .8]) * [1, 0, 1]; W.tube(bend(g, g + o2 * .25, g * [1, .4, 1] + o2 * .5, g * [1, 0, 1] + o2 * .55 - UP * 1.2, 7), np.linspace(.045, .028, 7), 5, r.random(), (0, .2))
    for p in tips:
        for k in range(7 if not lv else 3): # small oval leaves on top
            a = r.random() * TAU; e = r.random() * .9; q = np.array([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)]); c = p + r.normal(size=3) * [.24, .06, .24]; l_ = .20 + r.random() * .12; C2 = c + q * l_ * np.linspace(0, 1, 3)[:, None] - UP * .05 * np.linspace(0, 1, 3)[:, None] ** 2; L.blade(C2, [.02, .055 if not lv else .10, 0.], np.cross(q, UP) + [1e-3, 0, 0], .2 if not lv else 0, r.random(), (.7, .8), (.1, .3), (np.array([0, H - 2., 0]), .5))
        for k in range([4, 4, 5][v] if not lv else 2): # the catkins
            c = p + r.normal(size=3) * [.26, .10, .26]; l_ = (.7 + r.random() ** 1.5 * 2.0) * min(1, (H - 1.1) / 4); m2 = 13 if not lv else 5; t = np.linspace(0, 1, m2); o = r.normal(size=2) * .16; K = np.c_[c[0] + o[0] * np.sqrt(t), c[1] - l_ * t + .10 * np.sin(np.pi * np.clip(t * 6, 0, 1)), c[2] + o[1] * np.sqrt(t)]; w = (.013 + .020 * smooth(0, .25, t) * (1 - .55 * t)) * (np.where(np.arange(m2) % 2, 1.35, .62) if not lv else 1.1); w[-1] = 0; own = r.random()
            for a in ((0, 1.57) if not lv else (.6,)): L.blade(K, w, [np.sin(a + own * 6), 0, np.cos(a + own * 6)], 0, own, (0, .5), (.05, 1.))
    return W, L
def reeds(v, lv):
    """Tall grass with plumes that let the low light through"""
    r = rng(150 + v); W, L = Mesh(), Mesh(); n, hi = [(17, 3.1), (11, 2.3), (24, 3.9)][v]
    for i in range(n if not lv else n * 2 // 3):
        a = i * GOLD + r.normal() * .3; q = np.sqrt(i / n); b = np.array([np.sin(a), 0, np.cos(a)]) * .42 * q; h = hi * (.72 + .36 * r.random()) * (1 - .18 * q); o = np.array([np.sin(a), 0, np.cos(a)]) * h * (.08 + .20 * q) + np.array([.22, 0, .10]) * h * .5; C = bend(b - UP * .1, b + UP * h * .45, b + o * .5 + UP * h * .86, b + o + UP * h, 9 if not lv else 4); own = r.random(); L.blade(C, np.linspace(.011, .005, len(C)) * (1 if not lv else 1.8), [np.cos(a), 0, -np.sin(a)], 0, own, (0, .45), (0, .5)); d = unit(C[-1] - C[-2]); side = unit(np.cross(d, UP) + 1e-6); m = 34 if not lv else 9; l = (.50 + .25 * r.random()) * hi / 3
        for k in range(m): # the plume: fine tufts, longest in the middle, combed to one side
            t = (k + .5) / m; c = C[-1] + d * l * (t - .35) - UP * .22 * l * t ** 2; w = np.sin(np.pi * min(1, t * .92 + .08)) ** .7; g = unit(d * (.9 + t * .4) + side * np.sin(k * GOLD) * .55 + unit(o + 1e-9) * (.35 + .3 * np.cos(k * GOLD)) - UP * .25); q_ = np.linspace(0, 1, 3)[:, None]; e = l * (.34 * w + .08); L.blade(c + g * e * q_ - UP * e * .22 * q_ ** 2, np.array([.008, .017, 0.]) * (1 if not lv else 2.6), np.cross(g, UP) + side * np.cos(k), 0, own, (.6 + .3 * t, .7 + .3 * t), (.5, 1.))
    for i in range(26 if not lv else 9): a = i * GOLD * 1.3; l = hi * (.28 + .30 * r.random()); o = np.array([np.sin(a), 0, np.cos(a)]); t = np.linspace(0, 1, 6 if not lv else 3)[:, None]; L.blade(o * .22 * r.random() + o * l * .75 * t ** 1.5 + UP * l * (1.25 * t - .72 * t ** 2.2), np.linspace(1, 0, len(t)) ** .6 * (.013 if not lv else .024), [np.cos(a), 0, -np.sin(a)], .3 if not lv else 0, r.random(), (0, .4), (0, .5))
    return W, L
def pad(v, lv):
    """Floats on the water, with an upright rim. A cat can walk on it"""
    r = rng(170 + v); W, L = Mesh(), Mesh(); R = [1.0, .72, 1.3][v]; K, prof = (44, [(0, .02), (.35, .025), (.7, .03), (.90, .032), (.97, .040), (1., .062 + .012 * v), (1.008, .064 + .012 * v)]) if not lv else (16, [(0, .02), (.92, .03), (1., .062)]); th = np.linspace(0, TAU, K + 1); p, uv = [], []
    for q, y in prof: w = 1 + .02 * np.sin(3 * th + v) + .012 * np.sin(5 * th); p.append(np.c_[np.cos(th) * R * q * w, y + .006 * np.cos(22 * th) * (q > .2) * (q < .9) + (y > .05) * .010 * np.sin(4 * th + v), np.sin(th) * R * q * w]); uv.append(np.c_[th / TAU, np.full(K + 1, q)])
    i = (np.arange(len(prof) - 1)[:, None] * (K + 1) + np.arange(K)).ravel(); L.add(np.concatenate(p), np.stack([i, i + 1, i + K + 1, i + 1, i + K + 2, i + K + 1], -1).reshape(-1, 3), np.concatenate(uv), np.concatenate(uv)[:, 1], .3 + v * .2, 0.); return W, L
# ---- The bog: rushes, leaves with drops on them, and moss that floats ----
def rush(v, lv):
    """A tuft of thin round stems, some with a rusty tuft of flowers below the tip"""
    r = rng(330 + v); W, L = Mesh(), Mesh(); n, hi = [(40, .74), (26, .56), (52, .92)][v]
    for i in range(n if not lv else n // 3):
        a = i * GOLD + r.normal() * .4; q = np.sqrt(i / n); o = np.array([np.sin(a), 0, np.cos(a)]); b = o * .13 * q; h = hi * (.62 + .42 * r.random()) * (1 - .15 * q); e = b + o * h * (.10 + .42 * q * r.random()) + UP * h * (.98 - .12 * q); C = bend(b - UP * .06, b + UP * h * .5, b + (e - b) * .55 + UP * h * .22, e, 6 if not lv else 3); own = r.random(); L.blade(C, np.linspace(.0048, .0012, len(C)) * (1 if not lv else 3.), [np.cos(a), 0, -np.sin(a)], 0, own, (0, 1), (0, .5))
        if r.random() < .55:
            k = 4 if not lv else 1; c = C[-2]
            for j in range(5 if not lv else 1): g = unit(r.normal(size=3) * [1, .5, 1] + [0, .6, 0] + o * .6); m = .028 + .022 * r.random(); L.blade(c + g * m * np.linspace(0, 1, 3 if not lv else 2)[:, None], np.array([.003, .0065, 0.]) if not lv else [.016, 0.], square(g)[0], 0, own, (1.5, 1.5), (.35, .4))
    return W, L
def spoon(v, lv):
    """Round leaves on long stalks, with red hairs all over them, and a clear drop on every hair"""
    r = rng(350 + v); W, L = Mesh(), Mesh(); n, hi = [(11, .25), (8, .19), (14, .31)][v]; O = np.array([[1, 0, 0], [0, 1, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 0], [0, 0, -1.]]); T = np.array([[0, 1, 2], [2, 1, 3], [3, 1, 5], [5, 1, 0], [2, 4, 0], [3, 4, 2], [5, 4, 3], [0, 4, 5]])
    for i in range(n):
        a = i * GOLD + r.normal() * .25; q = np.sqrt((i + .5) / n); o = np.array([np.sin(a), 0, np.cos(a)]); h = hi * (1.10 - .72 * q) * (.85 + .3 * r.random()); e = o * hi * (.16 + .85 * q) + UP * h; own = r.random(); C = bend(-UP * .03 + o * .012, o * .02 + UP * h * .6, e * [.6, 1, .6] + UP * h * .06, e, 6 if not lv else 3); L.blade(C, np.linspace(.0050, .0034, len(C)) * (1 if not lv else 1.8), [np.cos(a), 0, -np.sin(a)], .3 if not lv else 0, own, (0, .45), (0, .25))
        N = unit(o * (.25 + .55 * q) + UP); f = unit(C[-1] - C[-2]); f = unit(f - N * (f @ N)); s = np.cross(N, f); R = hi * (.095 + .035 * r.random()); K = 12 if not lv else 6; w = np.arange(K) / K * TAU; c = e + f * R * .9; rim = lambda k, y: c + (f[None] * np.cos(w)[:, None] * 1.12 + s[None] * np.sin(w)[:, None]) * R * k + N * y
        p = np.r_[[c - N * R * .16], rim(.62, -R * .08), rim(1., R * .06)] if not lv else np.r_[[c], rim(1., R * .04)]; j = np.arange(K); g = (j + 1) % K; t = np.c_[np.zeros(K, int), 1 + j, 1 + g]; t = t if lv else np.r_[t, np.c_[1 + j, 1 + K + j, 1 + g], np.c_[1 + g, 1 + K + j, 1 + K + g]]; ring = np.r_[0, np.full(K, .62), np.ones(K)] if not lv else np.r_[0, np.ones(K)]; L.add(p, t, np.c_[np.r_[0, np.tile(np.sin(w), len(p) // K)], ring], .75, own, .25)
        for k in range(12 if not lv else 3): # the hairs, longest around the edge. From afar only the drops are left
            u = k * GOLD + i; z = np.sqrt((k + 1.5) / (12 if not lv else 3) * .95); b = c + (f * np.cos(u) * 1.12 + s * np.sin(u)) * R * min(1, z) ; g = unit(N * (1.15 - z) + (f * np.cos(u) + s * np.sin(u)) * z); m = R * (.36 + .55 * z); y = b + g * m; own2 = r.random(); lv or L.blade(np.array([b, y]), [.0011, .0007], square(g)[0], 0, own, (1.5, 1.5), (.25, .3)); d = (.0052 if not lv else .0086) * (.8 + .5 * r.random()) * hi / .25; L.add(y + O * d, T if not lv else T[[0, 5]], np.zeros((6, 2)), 2.6, own2, .3, O)
    return W, L
def mat(v, lv):
    """A piece of bog that has come loose: moss as thick as a mattress, a little higher in the middle, with sprigs on it"""
    from shapes import ball, fewer
    r = rng(370 + v); p, t = ball(6 if not lv else 5); d = unit(p * [1, 0, 1] + [1e-9, 0, 0]); w = np.arctan2(d[:, 2], d[:, 0]); R = [1.35, 1.05, 1.62][v]; e = 1 + .10 * np.sin(2 * w + v) + .07 * np.sin(3 * w + 1 + v * 2) + .035 * np.sin(7 * w + v); q = np.hypot(p[:, 0], p[:, 2]); q2 = q ** .72
    s = np.sign(p[:, 1]); y = np.where(s > 0, .215 * np.clip(1 - q2 ** 7, 0, 1) ** .5 + .075 * np.clip(1 - q2 ** 2, 0, 1), -.30 * np.clip(1 - q2 ** 5, 0, 1) ** .6); X = np.c_[d[:, 0] * q2 * R * e, y, d[:, 2] * q2 * R * e]; b = fbm(X * 3.1 + v * 3, 3) * .055 + np.maximum(0, fbm(X * 7 + 9, 2)) * .045; X[:, 1] += b * (s > 0) * np.clip(1.15 - q2 ** 4, 0, 1); X[:, [0, 2]] *= (1 + fbm(X * 4 + 5, 3) * .10 * q2 ** 3)[:, None]
    X, t = fewer(X, t, 1300 if not lv else 220); W, L = Mesh(), Mesh(); W.add(X, t, X[:, :2], np.clip(X[:, 1] * 3, 0, 1), .3 + .2 * v, 0.); up = X[X[:, 1] > .16]
    for i in range([46, 30, 60][v] if not lv else 14): # a few rushes, most of them at one side
        a = r.normal() * .7 + v * 2; m = R * (.55 + .36 * r.random()); b = np.array([np.sin(a) * m, 0, np.cos(a) * m]); b[1] = up[np.hypot(*(up[:, [0, 2]] - b[[0, 2]]).T).argmin(), 1] - .02; h = .20 + .34 * r.random(); o = unit(r.normal(size=3) * [1, 0, 1] + b * [.5, 0, .5]); C = bend(b, b + UP * h * .5, b + o * h * .15 + UP * h * .8, b + o * h * (.2 + .3 * r.random()) + UP * h, 5 if not lv else 3); L.blade(C, np.linspace(.0045, .0012, len(C)) * (1 if not lv else 2.6), square(o)[0], 0, r.random(), (0, 1), (0, .4))
    return W, L
# ---- The cold: pieces of ice that the pond has pushed up onto its shore, and frost that grows like leaves ----
def floe(v, lv):
    """A broken piece of clear ice, as thick as a hand is long, with straight edges that have splintered a little"""
    from shapes import ball, fewer
    r = rng(390 + v); p, t = ball(6 if not lv else 5); d = unit(p * [1, 0, 1] + [1e-9, 0, 0]); w = np.arctan2(d[:, 2], d[:, 0]); K = [5, 6, 4, 7][v]; a = (np.arange(K) + r.uniform(-.28, .28, K)) / K * TAU; c = np.array([1.35, 1.0, .62, 1.7])[v] * r.uniform(.72, 1.12, K); R = np.min(np.where(np.cos(w[:, None] - a) > .12, c / np.maximum(np.cos(w[:, None] - a), .12), 9), 1); R = np.minimum(R, c.max() * 1.35)
    q = np.hypot(p[:, 0], p[:, 2]); q2 = np.minimum(1, q * 1.12); side = np.clip((q - .892) / .108, 0, 1); h = [.135, .115, .10, .15][v]; y = np.sign(p[:, 1]) * h * np.where(q < .892, 1, np.clip(1 - side ** 3, 0, 1)); X = np.c_[d[:, 0] * q2 * R, y, d[:, 2] * q2 * R]; e = np.clip((q - .8) / .2, 0, 1)
    X[:, [0, 2]] *= (1 + e * (fbm(np.c_[X[:, 0] * 2.2, X[:, 1] * 9, X[:, 2] * 2.2] + v * 5, 3) * .10 + .03 * np.sign(np.sin(X[:, 1] * 46 + fbm(X * 2, 2) * 5))))[:, None]; X[:, 1] += fbm(X * [1.1, .1, 1.1] + 7 * v, 3) * .035; X, t = fewer(X, t, 620 if not lv else 90); W = Mesh(); W.add(X, t, X[:, :2], .5, .5, 0.); return W, Mesh()
def feather(v, lv):
    """Feathers of frost, as they grow on still, clear nights: a tuft of them, each with fine rays to both sides"""
    r = rng(410 + v); W, L = Mesh(), Mesh(); n, hi, low = [(13, .17, .55), (9, .27, 1.05), (17, .13, .30)][v]
    for i in range(n):
        a = i * GOLD + r.normal() * .3; q = np.sqrt((i + .5) / n); o = np.array([np.sin(a), 0, np.cos(a)]); e = low * (1.12 - .8 * q) + .12; l = hi * (.65 + .5 * r.random()); u = o * np.cos(e) + UP * np.sin(e); C = bend(o * .008, o * .008 + u * l * .4, u * l * .75 + UP * l * .05, u * l + (UP * -.10 + o * .10) * l, 9 if not lv else 3); s = np.array([np.cos(a), 0, -np.sin(a)]); own = r.random(); tw = s * np.cos(.35) + np.cross(u, s) * np.sin(.35) * r.choice([-1, 1])
        if lv: L.blade(C, [l * .05, l * .20, 0.], tw, .1, own, (0, 1), (0, 0)); continue
        L.blade(C, np.linspace(.0042, .0010, len(C)), tw, 0, own, (0, 1), (0, 0)); T = unit(np.gradient(C, axis=0)); m = 11
        for k in range(m):
            f = (k + 1.2) / (m + .8); j = f * (len(C) - 1); j0 = min(int(j), len(C) - 2); c = C[j0] + (C[j0 + 1] - C[j0]) * (j - j0); g = l * .30 * np.sin(np.pi * min(1, f * .86 + .14)) ** .8 * (.8 + .4 * r.random())
            for z in (-1, 1): b = unit(tw * z + T[j0] * 1.05); L.blade(c + np.outer([0, .5, 1], b) * g + np.outer([0, .0, .12], UP) * g, [.0022, .0034, 0.], unit(np.cross(b, np.cross(tw, T[j0]))), 0, own, (f, 1), (0, 0))
    return W, L
# ---- Night: tall and pale, with fronds, and flowers that only open in the dark ----
def frond(L, a, d, l, n, r, droop, wide, own, along=(.5, 1), mid=None, rows=3, flex=.5):
    t = np.linspace(0, 1, n + 1); o = unit(d * [1, 0, 1]); C = a + np.outer(t, d) * l - np.outer(t ** 2.1, UP) * droop * l + np.outer(t ** 2, o) * l * .10; T = unit(np.gradient(C, axis=0)); S = unit(np.cross(T, UP)); L.blade(C[::max(1, n // 7)], np.linspace(.022, .006, len(C[::max(1, n // 7)])) * (1 if rows > 2 else 2), S[0], 0, own, along, (0, flex)); N = np.cross(S, T)
    for i in range(1, n + 1):
        w = wide * np.sin(np.pi * (.10 + .86 * t[i]) ** .82) ** .8 * (1 + r.normal() * .05)
        for s in (-1, 1): g = unit(S[i] * s + T[i] * (.34 + .5 * t[i]) + N[i] * -.12); q = np.linspace(0, 1, rows)[:, None]; L.blade(C[i] + g * w * q - UP * w * .26 * q ** 2 + T[i] * w * .10 * q ** 2, np.array([.30, .42, 0.] if rows == 3 else [.38, 0.]) * l / n * (.95 if rows == 3 else 1.2), T[i], .16 if rows == 3 else 0, own, (along[0] + (along[1] - along[0]) * t[i],) * 2, (flex * t[i] ** 2, flex * t[i] ** 2 + .15), None if mid is None else (mid, .35))
def trumpet(L, c, d, l, r, K, lv):
    """A white flower that hangs down"""
    a, b = square(d); th = np.linspace(0, TAU, K + 1); prof = [(0, .05), (.25, .055), (.55, .10), (.80, .19), (.94, .32), (1.0, .46), (.95, .54)] if not lv else [(0, .06), (.7, .15), (1., .5)]; ph = r.random() * 6; p, uv = [], []
    for i, (t, w) in enumerate(prof): f = max(0, t - .5) * 2 if i < len(prof) - 1 else 1.; q = w * (1 + .20 * f * np.cos(5 * th + ph)); p.append(c + d * l * (t - .10 * f * np.cos(5 * th + ph))[:, None] + a * (np.cos(th) * q * l)[:, None] + b * (np.sin(th) * q * l)[:, None]); uv.append(np.c_[th / TAU, np.full(K + 1, i / (len(prof) - 1))])
    i = (np.arange(len(prof) - 1)[:, None] * (K + 1) + np.arange(K)).ravel(); L.add(np.concatenate(p), np.stack([i, i + 1, i + K + 1, i + 1, i + K + 2, i + K + 1], -1).reshape(-1, 3), np.concatenate(uv), 2., r.random(), .5)
def tier(v, lv):
    """A jointed pale trunk with one ring of feathery branches above the other, each larger than the one below. They lie flat and turn up at the end, like bowls stacked on a pole"""
    r = rng(200 + v); W, L = Mesh(), Mesh()
    for H, x, z, rings in [[(10.5, 0, 0, 4)], [(7.6, -.8, .2, 3), (12.2, .6, -.3, 5)], [(6.4, 0, 0, 3)]][v]:
        l = r.normal(size=2) * .55 + [x * 1.3, z * 1.3]; C = bend(np.array([x, -.5, z]), np.array([x * 1.1, H * .35, z * 1.1]), np.array([x + l[0] * .3, H * .7, z + l[1] * .3]), np.array([x + l[0], H, z + l[1]]), 56 if not lv else 9); t = np.linspace(0, 1, len(C)); k = H / 11.5; W.tube(C, k * .21 * (1 - .80 * t) * (1 + .55 * np.exp(-(t / .05) ** 2)) + .012 + (.017 * k * (np.cos(t * TAU * 18) > .82) if not lv else 0), 12 if not lv else 5, r.random(), (0, .5))
        for i in range(rings):
            q = i / (rings - 1); u = (.42 if rings > 3 else .52) + (.565 if rings > 3 else .465) * q ** .92; c = np.array([np.interp(u, t, C[:, a]) for a in range(3)]); m = int(round((9 + 7 * q) * (k ** .4))) if not lv else int(round((9 + 7 * q) * (k ** .4))); ll = k ** .8 * (1.25 + 1.95 * q ** 1.2)
            for b in range(m):
                a = (b + .5 * (i % 2)) / m * TAU + r.normal() * .06; e = -.06 + .10 * q + r.normal() * .05; o = np.array([np.sin(a), 0, np.cos(a)]); d = o * np.cos(e) + UP * np.sin(e); l_ = ll * (1 + r.normal() * .07); own = r.random(); n = 12 + int(7 * q) if not lv else 3; g = np.linspace(0, 1, n + 1); P = c + np.outer(g, d) * l_ + np.outer(.30 * g ** 2.6 - .10 * np.sin(np.pi * g), UP) * l_; T = unit(np.gradient(P, axis=0)); S = unit(np.cross(T, UP) + 1e-9)
                if lv: L.blade(P, np.array([.010, .040, .046, 0]) * ll, S[0], 0, own, (.5, 1), (0, .5), (c - UP * 2.5, .6)); b % 3 == 1 and trumpet(L, P[2] - UP * .15 * k, unit(-UP + o * .16), .38 * k ** .5, r, 5, 1); continue
                L.blade(P[::2] if n > 9 else P, np.linspace(.015, .004, len(P[::2] if n > 9 else P)) * k, S[0], 0, own, (.5, 1), (0, .5))
                for h in range(1, n + 1):
                    w = (.13 + .34 * np.sin(np.pi * min(1, .12 + g[h] * .80)) ** .8) * (.62 + .38 * q) * k
                    for sd in (-1, 1): f = unit(S[h] * sd + T[h] * .85 + UP * .06); y = np.linspace(0, 1, 3)[:, None]; L.blade(P[h] + f * w * y - UP * w * .16 * y ** 2, np.array([.011, .014, 0.]), np.cross(f, UP), 0, own, (.5 + .5 * g[h],) * 2, (.5 * g[h] ** 2, .5 * g[h] ** 2 + .12), (c - UP * 2.5, .6))
                if b % 3 == 1: y = P[int(n * .72)]; W.tube(np.array([y, y - UP * .16 * k]), .006, 3, .5, (.5, .5)); trumpet(L, y - UP * .15 * k, unit(-UP + o * .16), (.32 + r.random() * .14) * k ** .5, r, 14, lv)
    return W, L
# ---- First light: columns wound out of hundreds of small bracts ----
def spire(v, lv):
    r = rng(230 + v); W, L = Mesh(), Mesh()
    for H, x, z, w in [[(4.4, 0, 0, .30)], [(3.0, -.28, .1, .24), (5.6, .30, -.1, .33), (2.0, .1, .55, .19)], [(2.6, 0, 0, .25)]][v]:
        l = r.normal(size=2) * .22; t = np.linspace(0, 1, 18 if not lv else 7); R = lambda q: w * (np.sin(np.pi * np.clip(.16 + q * .84, 0, 1) ** .62) ** .7 * (1 - .35 * q) + .02); C = np.c_[x + l[0] * t ** 2, -.1 + (H + .1) * t, z + l[1] * t ** 2]; W.tube(C, R(t) * .80 + .008, 12 if not lv else 6, .5, (0, 1)); n = int((620 if not lv else 230) * (H / 4.4) ** .8); own = r.random()
        for i in range(n):
            q = ((i + .5) / n) ** .92; a = i * GOLD; o = np.array([np.sin(a), 0, np.cos(a)]); e = .10 + .85 * q; d = o * np.cos(e) + UP * np.sin(e); c = np.array([x + l[0] * q ** 2, H * q, z + l[1] * q ** 2]) + o * R(q) * .74; s = (.17 - .085 * q) * (w / .3) ** .5 * (1 + .12 * r.normal()) * (1 if not lv else 1.45); g = np.linspace(0, 1, 3 if not lv else 2)[:, None]; L.blade(c + d * s * 1.25 * g - UP * s * .42 * g ** 2 * (1 - q), np.array([.42, .46, 0.] if not lv else [.62, 0.]) * s, [np.cos(a), 0, -np.sin(a)], .38 if not lv else 0, (own * .4 + r.random() * .6), (q, q), (0, .10))
        m = 44 if not lv else 12
        for i in range(m): # the leaves at its foot
            a = i * GOLD + 1; q = (i + .5) / m; e = 1.05 - 1.0 * q; o = np.array([np.sin(a), 0, np.cos(a)]); s = (.62 + .55 * q) * (w / .3) ** .6 * (1 + .1 * r.normal()); g = np.linspace(0, 1, 5 if not lv else 3)[:, None]; L.blade(np.array([x, .02, z]) + (o * np.cos(e) + UP * np.sin(e)) * s * g - UP * .34 * s * g ** 2.2 * q + UP * .16 * s * g ** 4, np.sin(np.pi * (.22 + .78 * g[:, 0])) ** .8 * .062 * (1 if not lv else 1.7) * np.r_[np.ones(len(g) - 1), 0], [np.cos(a), 0, -np.sin(a)], .40 if not lv else 0, r.random(), (-1, -1), (0, .2))
    return W, L
# ---- Cushions: one plant with thousands of tight little heads, as hard as wood and as old as the stones ----
def cushion(v, lv):
    from shapes import ball, fewer
    r = rng(260 + v); p, t = ball(6 if not lv else 4); s = unit(r.normal(size=(15, 3)) * [1, .55, 1] + [0, .25, 0]); w = .42 + r.random(15) * .30; f = np.zeros(len(p))
    for c, k in zip(s, w): d = np.arccos(np.clip(p @ c, -1, 1)) / k; f = np.maximum(f, np.sqrt(np.clip(1 - d * d, 0, 1)) * (.18 + .16 * k))
    p = p * (.80 + f + fbm(p * 5 + v, 3) * .016)[:, None] * [[1.25, .62, 1.0], [1.0, .74, 1.05], [1.5, .46, 1.15]][v]; p[:, 1] -= .10; ok = (p[t][:, :, 1] > -.16).any(1); t = t[ok]; u, i = np.unique(t, return_inverse=True); p, t = p[u], i.reshape(-1, 3); p, t = fewer(p, t, 2200 if not lv else 260); W = Mesh(); W.add(p, t, p[:, :2], np.clip(p[:, 1], 0, 1), .3 + .2 * v, 0.); return W, None

# ---- Small ones, drawn by the thousand (src/levels/planet/meadow.js) ----
def small(name, far=False):
    r = rng(sum(map(ord, name))); L = Least(far) if far > 1 else Far() if far else Mesh(); ring = lambda a: np.array([np.sin(a), 0, np.cos(a)]); side = lambda a: [np.cos(a), 0, -np.sin(a)]
    if name == 'grass':
        for i in range(13): a = i * GOLD; h = .07 + r.random() ** 1.4 * .19; o = ring(a); m = 4 if h > .15 else 3; t = np.linspace(0, 1, m)[:, None]; b = .25 + .75 * r.random(); L.blade(o * (.008 + .060 * r.random()) + o * h * b * t ** 1.8 + UP * h * (t - .28 * b * t ** 2.6), np.array([.0026, .0026, .0019, 0] if m > 3 else [.0024, .0022, 0]), side(a), 0, r.random(), (0, 1), (0, 1))
    if name == 'moss': # soft low stems, the fur of the ground
        for i in range(16): a = i * GOLD; q = np.sqrt((i + .5) / 16); h = (.030 + r.random() * .040) * (1 - .35 * q); o = ring(a); t = np.linspace(0, 1, 3)[:, None]; L.blade(o * .100 * q + o * h * .5 * q * t ** 1.5 + UP * h * t, np.array([.0030, .0036, 0]), side(a + r.random()), 0, r.random(), (.15, 1), (0, .25))
    if name in ('cup', 'star', 'bell'): # stem, leaves at the foot, petals
        for i in range(5): a = i * GOLD + .5; o = ring(a); t = np.linspace(0, 1, 3)[:, None]; L.blade(o * .075 * t + UP * (.05 * t - .02 * t ** 2), np.array([.008, .016, 0]), side(a), 0, r.random(), (0, .3), (0, .1))
        H = dict(cup=.24, star=.115, bell=.30)[name]; t = np.linspace(0, 1, 4)[:, None]; C = np.array([.03, 0, .012]) * t ** 2 + UP * H * t; L.blade(C, .0034, [1, 0, 0], 0, .5, (0, .4), (0, 1)); c = C[-1]
        if name == 'cup': # five broad petals like a poppy of the north
            for ly, (n, e, s) in enumerate([(3, .62, .050), (3, .42, .054)]):
                for i in range(n): a = (i + ly * .5) * TAU / n; o = ring(a); t = np.linspace(0, 1, 4)[:, None]; L.blade(c + o * s * np.cos(e) * t + UP * s * np.sin(e) * t ** 1.6, np.array([.007, .030, .034, .013]), side(a), .35, r.random(), (1.0, 2.0), (1, 1))
            for i in range(4): L.blade(c + ring(i * 1.6) * np.linspace(0, .010, 2)[:, None] + UP * np.linspace(.002, .015, 2)[:, None], [.004, .006], side(i * 1.6), 0, .5, (3, 3), (1, 1))
        if name == 'star': # narrow petals, two flowers on short stems
            for dx, k in ((np.zeros(3), 1.), (np.array([-.055, -.03, .03]), .8)):
                if k < 1: L.blade(np.array([[0, .02, 0], c + dx]), .003, [1, 0, 0], 0, .5, (0, .4), (0, 1))
                for i in range(7): a = i * TAU / 7; o = ring(a); t = np.linspace(0, 1, 3)[:, None]; L.blade(c + dx + (o * .040 * t + UP * (.016 * t - .010 * t ** 2)) * k, np.array([.0045, .0095, 0]) * k, side(a), 0, r.random(), (1.0, 2.0), (1, 1))
                L.blade(c + dx + UP * np.array([[.001], [.008]]), [.007, .005], [1, 0, 0], 0, .5, (3, 3), (1, 1)); L.blade(c + dx + UP * np.array([[.001], [.008]]), [.007, .005], [0, 0, 1], 0, .5, (3, 3), (1, 1))
        if name == 'bell': # many small flowers up the stem
            for i in range(10): q = i / 9; a = i * GOLD; o = ring(a); s = .036 * (1 - .55 * q); b = np.array([.03, 0, .012]) * (.42 + .58 * q) ** 2 + UP * H * (.40 + .62 * q); t = np.linspace(0, 1, 3)[:, None]; L.blade(b + o * s * t - UP * s * .35 * t ** 2 + UP * s * .4 * t, np.array([.006, .012, .007]) * (1 - .45 * q), side(a), .4, r.random(), (1.0, 2.0), (.5, 1))
    if name == 'carpet': # three small open flowers that lie on their cushion
        for x, z, k in ((0, 0, 1.), (.052, .026, .85), (-.036, .046, .9)):
            for i in range(5): a = i * TAU / 5 + x * 40; o = ring(a); c = np.array([x, .030 + .010 * np.cos(x * 90), z]); L.blade(c + np.outer([.05, 1], o) * .020 * k + np.outer([0, .5], UP) * .006, np.array([.0030, .0102]) * k, side(a), 0, r.random(), (1., 2.), (0, 0))
            L.blade(np.array([x, .0315, z]) + np.array([[-.0032, .002, 0], [.0032, .002, 0]]), [.0030, .0030], [0, 0, 1], 0, .5, (3, 3), (0, 0))
    if name == 'cotton': # three stems with white tufts
        for k in range(3):
            a = k * GOLD; H = .26 + .07 * k; t = np.linspace(0, 1, 4)[:, None]; C = ring(a) * .05 * t ** 2 + ring(a) * .02 + UP * H * t; L.blade(C, .0028, side(a), 0, .5, (0, .4), (0, 1)); c = C[-1]
            for i in range(11): b = i * GOLD; e = 1.2 - i * .19; d = ring(b) * np.cos(e) + UP * np.sin(e); t = np.linspace(0, 1, 3)[:, None]; L.blade(c + d * .042 * t - UP * .012 * t ** 2, np.array([.004, .0135, 0]), np.cross(d, UP) + [1e-3, 0, 0], 0, r.random(), (1., 2.), (1, 1))
    if name == 'rosette': # fat leaves in a flat spiral
        for i in range(21): a = i * GOLD; q = (i + 1) / 21; e = 1.35 - 1.15 * q; o = ring(a); s = .035 + .085 * q; t = np.linspace(0, 1, 3)[:, None]; L.blade(o * .01 + (o * np.cos(e) + UP * np.sin(e)) * s * t + UP * .02 * s * t ** 3, np.array([.016, .030, 0]) * (.45 + .55 * q), side(a), .35, r.random(), (1 - q, 1 - q + .3), (0, 0))
    if name == 'plume': # feather grass
        for i in range(5):
            a = i * GOLD; H = .30 + r.random() * .22; o = ring(a); t = np.linspace(0, 1, 4)[:, None]; C = o * .02 + o * H * .22 * t ** 2 + UP * H * t; L.blade(C, .0018, side(a), 0, r.random(), (0, .5), (0, .7)); d = unit(C[-1] - C[-2])
            for k in range(0, 23, 2 if far else 1): q = k / 23; c = C[-1] + d * .20 * (q - .45); g = unit(d * (.8 + q) + ring(k * GOLD) * .42 - UP * .1); s = .070 * np.sin(np.pi * (q * .85 + .12)) + .018; t = np.linspace(0, 1, 2)[:, None]; L.blade(c + g * s * t, [.0018, 0.], np.cross(g, UP) + ring(k) * .4, 0, r.random(), (1., 2.), (.7, 1))
            if far: r.random(11) # as many numbers as the near one uses, so that both look alike
    if name == 'straw': # tall dry grass in one tuft, some of it with an ear, as on a steppe in late summer
        for i in range(21):
            a = i * GOLD; q = np.sqrt((i + .5) / 21); h = (.62 - .30 * q) * (.75 + .5 * r.random()); o = ring(a); t = np.linspace(0, 1, 4)[:, None]; b = .10 + .75 * q * r.random(); C = o * .045 * q + o * h * b * t ** 2.2 + UP * h * (t - .30 * b * t ** 3); L.blade(C, np.array([.0030, .0034, .0026, 0]), side(a + r.random()), 0, r.random(), (0, 1), (0, 1))
            if i % 3 == 0:
                d = unit(C[-1] - C[-2])
                for k in range(4): L.blade(C[-1] + d * (.020 * k - .045) + np.outer([0, 1], d + ring(a + k * 2.4) * .45) * .042, [.0062, 0.], np.cross(d, ring(a + k * 2.4)) + [1e-3, 0, 0], 0, r.random(), (1., 2.), (.9, 1))
    if name == 'thorn': # a ball of thorns with small leaves deep inside, as goats leave it on dry mountains
        for i in range(46):
            q = (i + .5) / 46; e = np.arccos(1 - q * .96); a = i * GOLD; d = ring(a) * np.sin(e) + UP * np.cos(e) * .78; s = .135 * (.82 + .34 * r.random()); L.blade(np.outer([.30, 1.], d) * s, [.0044, 0.], np.cross(d, ring(a + 1.)) + [1e-3, 0, 0], 0, r.random(), (.35, 1), (0, 0), (np.zeros(3), .7))
            if i % 2 == 0: L.blade(np.outer([.42, .78], d) * s + np.outer([0, .012], ring(a + 1.6)), [.0075, .0060], np.cross(d, UP) + [1e-3, 0, 0], 0, r.random(), (0, .4), (0, 0), (np.zeros(3), .8))
        for i in range(5): a = i * 2.1 + .4; d = unit(ring(a) * (.35 + .5 * r.random()) + UP * .8); [L.blade(d * .118 + np.outer([0, 1], unit(ring(a + k * 2.09) + d * .5)) * .014, [.0020, .0066], np.cross(d, ring(a + k * 2.09)) + [1e-3, 0, 0], 0, r.random(), (1., 2.), (0, 0)) for k in range(3)]
    if name == 'whisk': # jointed stems with a ring of needles at every joint, which is how the oldest plants on wet ground look
        for i in range(4):
            a = i * GOLD + .3; H = (.52, .40, .31, .20)[i]; o = ring(a); t = np.linspace(0, 1, 4)[:, None]; f = lambda t: o * (.012 + .030 * (i > 0)) + o * H * .10 * t ** 2 + UP * H * t; L.blade(f(t), np.array([.0050, .0046, .0038, .0016]), side(a), 0, .5, (0, .8), (0, .6)); n = (6, 5, 4, 3)[i]
            for j in range(n):
                u = (j + 1.1) / (n + .6); c = f(u); s = .105 * (1.05 - u) * (.6 + .4 * H / .52) + .016
                for k in range(8): b = k * TAU / 8 + j * .4; d = ring(b) * .86 + UP * (.42 + .25 * u); L.blade(c + np.outer([0, 1], d) * s, [.0030, 0.], side(b), 0, r.random(), (.25 + .4 * u, 1), (.2, .8))
    if name == 'fern':
        for i in range(8): a = i * GOLD; e = .95 - .07 * i; o = ring(a); frond(L, o * .02, o * np.cos(e) + UP * np.sin(e), .62 + .22 * r.random(), 9 if far else 17, r, .42, .15, r.random(), (.1, 1), None, 2, .4); far and r.normal(size=8)
    if name == 'pebble':
        from shapes import ball, fewer
        p, t = ball(2); p = p * (1 + fbm(p * 1.3 + 4, 2) * .42)[:, None] * [1.0, .62, .82]; p, t = fewer(p, t, 8 if far > 1 else 18 if far else 44); L.add(p, t, p[:, :2], .5, .5, 0.)
    return L
def main(out):
    P = Pack()
    for name, f, n in (('sunleaf', sunleaf, 3), ('parasol', parasol, 3), ('stilt', stilt, 3), ('reeds', reeds, 3), ('pad', pad, 3), ('tier', tier, 3), ('spire', spire, 3), ('cushion', cushion, 3), ('rush', rush, 3), ('spoon', spoon, 3), ('mat', mat, 2), ('floe', floe, 4), ('feather', feather, 3)):
        for v in range(n):
            for lv in (0, 1): W, L = f(v, lv); pack(P, f'{name}{v}', lv, W, L, reach=dict(cushion=.8, pad=.5, reeds=1.2, spire=.9, rush=.35, spoon=.16, mat=.4, floe=.5, feather=.12).get(name, 2.4), count=24)
    for name in ('grass', 'moss', 'carpet', 'cup', 'star', 'bell', 'cotton', 'rosette', 'plume', 'fern', 'pebble', 'straw', 'thorn', 'whisk'): [pack(P, name, lv, None, small(name, (0, 2 if name in ('straw', 'thorn', 'whisk') else 1, dict(plume=5, cotton=4, fern=3, star=3, bell=3, grass=3, moss=3, straw=4, thorn=4, whisk=4).get(name, 2))[lv]), reach=.12 if name != 'fern' else .4, count=20) for lv in (0, 1, 2)]
    P.write(f'{out}/planet_plants.bin')
if __name__ == '__main__': main(sys.argv[1])
