# The building kit of the market: everything that stands still is put together here from boards, tiles, pots and snow, in metres (x right, y up, z towards the viewer).
# A Geo collects triangles. Each corner carries: place, normal, picture place, layer of the picture stack, tint, gloss (0 dull .. 1 glass), snow (0..1), own light.
import math, numpy as np
R = np.random.default_rng(7)
# Layers of the picture stack and how many metres one picture covers
LAY = dict(cob=(0, 1.5), sett=(1, 2.0), snow=(2, 2.2), slush=(3, 1.6), pine=(4, 1.5), hinoki=(5, 1.35), dark=(6, 1.8), tile=(7, 1.75), plaster=(8, 3.0), old=(9, 3.0), fleece=(10, .55), sack=(11, .35), wool=(12, .3), linen=(13, .3), leather=(14, .5), iron=(15, .8), atlasA=(16, 1), atlasB=(17, 1), atlasC=(18, 1), paint=(19, 1), plates=(20, 1), globes=(21, 1), signs=(22, 1), needle=(23, 1), knit=(24, .10), atlasD=(25, 1), atlasE=(26, 1), atlasF=(27, 1), wares=(28, 1))
RAW = (16, 17, 18, 20, 21, 22, 23, 25, 26, 27, 28)  # pictures that are shown as they are, not divided by their average
lay = lambda n: LAY[n][0]
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)

def rot(ax=0, ay=0, az=0):
    cx, sx, cy, sy, cz, sz = math.cos(ax), math.sin(ax), math.cos(ay), math.sin(ay), math.cos(az), math.sin(az)
    return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def frame(at=(0, 0, 0), ay=0, ax=0, az=0, s=1): m = np.eye(4); m[:3, :3] = rot(ax, ay, az) * s; m[:3, 3] = at; return m

class Geo:
    def __init__(s, name, kind='map'): s.name, s.kind, s.parts, s.M = name, kind, [], [np.eye(4)]
    # a place to work in: with g.at(...): ...
    def at(s, at=(0, 0, 0), ay=0, ax=0, az=0, k=1): return _In(s, frame(at, ay, ax, az, k))
    def put(s, p, n, uv, tri, layer, tint=(1, 1, 1), gloss=0., snow=0., emit=0., raw=False):
        p, n, uv, tri = np.asarray(p, float).reshape(-1, 3), np.asarray(n, float).reshape(-1, 3), np.asarray(uv, float).reshape(-1, 2), np.asarray(tri, int).reshape(-1, 3); k = len(p)
        if not raw: M = s.M[-1]; p = p @ M[:3, :3].T + M[:3, 3]; n = unit(n @ M[:3, :3].T)
        l = lay(layer) if isinstance(layer, str) else layer; f = lambda v, w=1: np.broadcast_to(np.asarray(v, float).reshape(-1, w) if w > 1 or np.ndim(v) else float(v), (k, w)).copy()
        s.parts.append((p, n, uv, tri, f(l), f(tint, 3), f(gloss), f(snow), f(emit)))
    def done(s):
        if not s.parts: return None
        o = 0; T = []
        for q in s.parts: T.append(q[3] + o); o += len(q[0])
        c = lambda i: np.concatenate([q[i] for q in s.parts])
        d = dict(cut=np.cumsum([0] + [len(q[0]) for q in s.parts]), tcut=np.cumsum([0] + [len(q[3]) for q in s.parts]), p=c(0), n=c(1), uv=c(2), tri=np.concatenate(T), layer=c(4)[:, 0], tint=c(5), gloss=c(6)[:, 0], snow=c(7)[:, 0], emit=c(8)[:, 0]); return outward(d) if s.kind == 'dots' else d

    # ---- shapes
    def box(s, c, d, layer='pine', tint=(1, 1, 1), b=.004, grain=None, off=None, skip='', **k):
        """A board or block with softened edges. c: middle, d: size, grain: axis of the long side (0 x, 1 y, 2 z). skip: sides nobody sees (x X y Y z Z; small is the negative one)"""
        c, d = np.asarray(c, float), np.asarray(d, float); h = d / 2; b = min(b, h.min() * .8); g = int(np.argmax(d)) if grain is None else grain; m = LAY[layer][1] if isinstance(layer, str) else 1; o = R.random(2) if off is None else np.asarray(off, float); P = []; N = []; U = []; T = []; at = {}
        for a in range(3):
            u, v = [i for i in range(3) if i != a]
            if g == u: u, v = v, u  # the grain runs along v → picture x
            for sg in (-1, 1):
                i0 = len(P); at[a, sg] = {}
                for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    q = np.zeros(3); q[a] = sg * h[a]; q[u] = su * (h[u] - b); q[v] = sv * (h[v] - b); e = np.zeros(3); e[a] = sg; at[a, sg][tuple(np.sign([x if i != a else 0 for i, x in enumerate(su * np.eye(3)[u] + sv * np.eye(3)[v])]).astype(int))] = len(P); P.append(q + c); N.append(e); U.append((q[u] / m + o[0], q[v] / m + o[1]) if layer == 'dark' else (q[v] / m + o[0], q[u] / m + o[1] + a * .13))
                if 'xyz'[a] in skip and sg < 0 or 'XYZ'[a] in skip and sg > 0: continue
                f = [[i0, i0 + 1, i0 + 2], [i0, i0 + 2, i0 + 3]]; T += [t if np.dot(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]), N[i0]) > 0 else t[::-1] for t in f]
        def key(a, *z): return at[a, z[a]][tuple(0 if i == a else z[i] for i in range(3))]
        if b > 1e-5:
            for a in range(3):  # the twelve edges run along a
                u, v = [i for i in range(3) if i != a]
                for su in (-1, 1):
                    for sv in (-1, 1):
                        z0 = [0] * 3; z0[u], z0[v] = su, sv; z1 = list(z0); z0[a], z1[a] = -1, 1; A, B, C, D = key(u, *z0), key(u, *z1), key(v, *z1), key(v, *z0)
                        for t in ([A, B, C], [A, C, D]): T.append(t if np.dot(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]), N[A] + N[C]) > 0 else t[::-1])
            for z in [(x, y, w) for x in (-1, 1) for y in (-1, 1) for w in (-1, 1)]: t = [key(0, *z), key(1, *z), key(2, *z)]; T.append(t if np.dot(np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]), z) > 0 else t[::-1])
        s.put(P, N, U, T, layer, tint, **k)
    def beam(s, p0, p1, w, h, layer='pine', tint=(1, 1, 1), roll=0, **k):
        """A board from a to b, w wide and h high"""
        a, q = np.asarray(p0, float), np.asarray(p1, float); d = q - a; L = np.linalg.norm(d); z = d / L; up = np.array([0, 1, 0.]) if abs(z[1]) < .98 else np.array([1, 0, 0.]); x = unit(np.cross(up, z)); y = np.cross(z, x); m = np.eye(4); m[:3, 0], m[:3, 1], m[:3, 2] = x * math.cos(roll) + y * math.sin(roll), y * math.cos(roll) - x * math.sin(roll), z; m[:3, 3] = (a + q) / 2
        with _In(s, m): s.box((0, 0, 0), (w, h, L), layer, tint, grain=2, **k)
    def lathe(s, prof, seg=24, layer='plaster', tint=(1, 1, 1), uv=None, arc=(0, 2 * math.pi), hard=(), squash=1., cell=(0, 0, 1, 1), **k):
        """Turned round the upright axis. prof: (radius, height) from the bottom up on the outside. hard: numbers of corners that stay sharp. uv: 'flat' looks at it from above (radius as wide as the picture), otherwise round and up"""
        pr = [np.asarray(q, float) for q in prof]; m = LAY[layer][1] if isinstance(layer, str) else 1; rows = []; L = 0
        for i in range(len(pr) - 1):
            d = pr[i + 1] - pr[i]; l = math.hypot(*d) or 1e-9; rows.append((i, i + 1, np.array([d[1], -d[0]]) / l, L, L + l)); L += l
        Rm = max(q[0] for q in pr); an = np.linspace(arc[0], arc[1], seg + 1); C, S = np.cos(an), np.sin(an); P, N, U, T = [], [], [], []
        def ring(q, n, v):
            i0 = len(P) * (seg + 1); P.append(np.stack([q[0] * S, np.full(seg + 1, q[1]), q[0] * C * squash], 1)); N.append(np.stack([n[0] * S, np.full(seg + 1, n[1]), n[0] * C], 1))
            if uv == 'flat': U.append(np.stack([.5 + q[0] * S / Rm * .5, .5 - q[0] * C / Rm * .5], 1))
            else: U.append(np.stack([an / (2 * math.pi) * (uv[0] if uv else max(1, round(2 * math.pi * Rm / m))), np.full(seg + 1, v / L * uv[1] if uv else v / m)], 1))
            return i0
        prev = None
        for j, (a, b, n, l0, l1) in enumerate(rows):
            na = n if prev is None or a in hard else unit(prev[1] + n); nx = rows[j + 1][2] if j + 1 < len(rows) else n; nb = n if j + 1 == len(rows) or b in hard else unit(nx + n); i0 = ring(pr[a], na, l0) if prev is None or a in hard else prev[0]; i1 = ring(pr[b], nb, l1)
            k0 = np.arange(seg); T.append(np.stack([i0 + k0, i0 + k0 + 1, i1 + k0 + 1], 1)); T.append(np.stack([i0 + k0, i1 + k0 + 1, i1 + k0], 1)); prev = (i1, n)
        U = [np.broadcast_to(u, (seg + 1, 2)) * cell[2:] + cell[:2] for u in U]; s.put(np.concatenate(P), np.concatenate(N), np.concatenate(U), np.concatenate(T), layer, tint, **k)
    def ball(s, c, r, layer='plaster', tint=(1, 1, 1), seg=16, rings=10, uv=(1, 1), **k):
        a = np.linspace(-math.pi / 2, math.pi / 2, rings + 1); r = np.broadcast_to(np.asarray(r, float), 3); m = np.eye(4); m[:3, 3] = c; m[0, 0], m[1, 1], m[2, 2] = r
        with _In(s, m): s.lathe([(max(1e-4, math.cos(t)), math.sin(t)) for t in a], seg, layer, tint, uv=uv, **k)
    def tube(s, path, r, seg=8, layer='iron', tint=(1, 1, 1), caps=True, m=None, **k):
        """A round bar along a line; r may change along the way"""
        Q = np.asarray(path, float); n = len(Q); r = np.broadcast_to(np.asarray(r, float), n); t = unit(np.gradient(Q, axis=0)); m = m or (LAY[layer][1] if isinstance(layer, str) else 1); u = np.array([0, 1, 0.]) if abs(t[0][1]) < .9 else np.array([1, 0, 0.]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); a = np.linspace(0, 2 * math.pi, seg + 1); P, N, U = [], [], []
        for i in range(n):
            u = unit(u - t[i] * np.dot(u, t[i])); v = np.cross(t[i], u); d = np.cos(a)[:, None] * u + np.sin(a)[:, None] * v; P.append(Q[i] + d * r[i]); N.append(d); U.append(np.stack([np.full(seg + 1, L[i] / m), a / (2 * math.pi) * max(.05, 2 * math.pi * r.max() / m)], 1))
        i0 = np.arange(n - 1)[:, None] * (seg + 1) + np.arange(seg); T = [np.stack([i0, i0 + 1, i0 + seg + 2], -1).reshape(-1, 3), np.stack([i0, i0 + seg + 2, i0 + seg + 1], -1).reshape(-1, 3)]; P, N, U = np.concatenate(P), np.concatenate(N), np.concatenate(U); s.put(P, N, U, np.concatenate(T), layer, tint, **k)
        if caps:
            for i, sg in ((0, -1), (n - 1, 1)):
                if r[i] < 1e-3: continue
                d = P[i * (seg + 1):(i + 1) * (seg + 1) - 1]; tr = [[0, j, j + 1] for j in range(1, seg - 1)]; s.put(d, np.tile(t[i] * sg, (seg, 1)), np.zeros((seg, 2)) + .3, tr if sg > 0 else [x[::-1] for x in tr], layer, tint, **k)
    def sheet(s, f, nu, nv, layer, tint=(1, 1, 1), uv=None, flip=False, both=False, m=None, **k):
        """A surface from a function of (u, v), each 0..1, given as arrays. uv: None for metres along the sides, or a function"""
        u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); P = np.asarray(np.stack(f(u, v), -1), float); du, dv = np.gradient(P, axis=1), np.gradient(P, axis=0); flip = np.cross(dv, du)[..., 1].sum() > 0 if layer == 'snow' else flip; n = unit(np.cross(dv, du)) * (1 if flip else -1);  # snow always lies with its face up
        m = m or (LAY[layer][1] if isinstance(layer, str) else 1)
        U = np.stack(uv(u, v), -1) if uv else np.stack([np.concatenate([np.zeros((nv + 1, 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=1), axis=-1), 1)], 1), np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=-1), 0)], 0)], -1) / m
        i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).reshape(-1); A = np.stack([i, i + 1, i + nu + 2], 1); B = np.stack([i, i + nu + 2, i + nu + 1], 1); T = np.concatenate([A, B]); T = T[:, ::-1] if flip else T; e = {q: (np.asarray(w).reshape(-1, *np.asarray(w).shape[2:]) if np.ndim(w) > 1 and np.asarray(w).shape[:2] == u.shape else w) for q, w in {**k, 'tint': tint}.items()}
        s.put(P.reshape(-1, 3), n.reshape(-1, 3), U.reshape(-1, 2), T, layer, **e)
        if both: s.put(P.reshape(-1, 3), -n.reshape(-1, 3), U.reshape(-1, 2), T[:, ::-1], layer, **e)
    def poly(s, pts, layer, tint=(1, 1, 1), n=None, axes=None, m=None, off=(0, 0), **k):
        """A flat piece with corners given in order (convex)"""
        P = np.asarray(pts, float); N = unit(np.cross(P[1] - P[0], P[2] - P[0])) if n is None else np.asarray(n, float); m = m or LAY[layer][1]; ux, uy = axes or ((unit(P[1] - P[0])), None); ux = np.asarray(ux, float); uy = np.cross(N, ux) if uy is None else np.asarray(uy, float)
        s.put(P, np.tile(N, (len(P), 1)), np.stack([P @ ux / m + off[0], P @ uy / m + off[1]], 1), [[0, i, i + 1] for i in range(1, len(P) - 1)], layer, tint, **k)
    def prism(s, pts, y0, y1, layer, tint=(1, 1, 1), top=True, bottom=False, **k):
        P = np.asarray(pts, float); a = P[:, 0] @ np.roll(P[:, 1], -1) - P[:, 1] @ np.roll(P[:, 0], -1); P = P if a < 0 else P[::-1]
        for i in range(len(P)): (x0, z0), (x1, z1) = P[i], P[(i + 1) % len(P)]; s.poly([(x0, y0, z0), (x1, y0, z1), (x1, y1, z1), (x0, y1, z0)], layer, tint, axes=(unit(np.array([x1 - x0, 0, z1 - z0])), (0, 1, 0)), **k)
        if top: s.poly([(x, y1, z) for x, z in P], layer, tint, n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), **k)
        if bottom: s.poly([(x, y0, z) for x, z in P[::-1]], layer, tint, n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), **k)
    def cap(s, c, w, d, h, over=.012, ay=0, n=None, seed=None, tint=(1, 1, 1), rough=1.):
        """Snow that lies on something: thick in the middle, round and a little hanging over at the rim"""
        q = np.random.default_rng(int(abs(c[0] * 971 + c[2] * 313 + c[1] * 77) * 10) if seed is None else seed); nx, nz = n or (max(4, min(40, int(w / .035))), max(4, min(40, int(d / .035)))); ph = q.random(6) * 6.28
        def f(u, v):
            a, b = u * 2 - 1, v * 2 - 1; ea = np.sign(a) * np.abs(a) ** .55; eb = np.sign(b) * np.abs(b) ** .55; x, z = ea * (w / 2 + over), eb * (d / 2 + over); wob = 1 + rough * (.16 * np.sin(x * 9 / max(.3, w) + ph[0]) * np.cos(z * 8 / max(.3, d) + ph[1]) + .12 * np.sin(x * 23 + ph[2]) * np.sin(z * 19 + ph[3])); e = np.maximum(0, 1 - np.abs(a) ** 6) ** .5 * np.maximum(0, 1 - np.abs(b) ** 6) ** .5; y = h * wob * e ** .8 - .3 * h * (e < .02); return x, y, z
        with s.at(c, ay): s.sheet(f, nx, nz, 'snow', tint, uv=lambda u, v: ((u * w + c[0]) / 2.2, (v * d + c[2]) / 2.2), flip=True, snow=1.)

class _In:
    def __init__(s, g, m): s.g, s.m = g, m
    def __enter__(s): s.g.M.append(s.g.M[-1] @ s.m); return s.g
    def __exit__(s, *a): s.g.M.pop()

def noise(x, z, f, seed=0, oct=4):
    """Soft random hills, about -1..1"""
    q = np.random.default_rng(seed); r = 0; a = 1; t = 0
    for _ in range(oct):
        for _ in range(3): th, ph = q.random(2) * 6.28; r = r + a * np.sin((x * math.cos(th) + z * math.sin(th)) * f + ph + 1.3 * np.sin((x * -math.sin(th) + z * math.cos(th)) * f * .73 + ph * 2)); t += a * .6
        a *= .5; f *= 2.13
    return r / t

def outward(d):
    """Closed pieces that came out inside out are turned round: they would be lit from within, which is black. The scans are left as they are."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    p, T = d['p'], d['tri']; _, w = np.unique(np.round(p * 20000).astype(np.int64), axis=0, return_inverse=True); t = w.ravel()[T]; n = int(t.max()) + 1
    _, lab = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(n, n)), directed=False); lt = lab[t[:, 0]]; k = int(lab.max()) + 1; m = np.maximum(np.bincount(lt, minlength=k), 1)
    e = np.sort(np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]], 1); _, inv, cnt = np.unique(e[:, 0] * n + e[:, 1], return_inverse=True, return_counts=True); rim = np.bincount(lt, (cnt[inv.ravel()] == 1).reshape(3, -1).any(0), k) / m
    mid = np.stack([np.bincount(lt, p[T].mean(1)[:, i], k) / m for i in range(3)], 1); q = p[T] - mid[lt][:, None]; c = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); vol = np.bincount(lt, (q[:, 0] * c).sum(1) / 6, k)
    lay_ = np.zeros(k); lay_[lt] = d['layer'][T[:, 0]]; bad = (vol < -1e-7) & (rim < .25) & (m > 8) & ~np.isin(lay_, [16, 17, 18, 25, 26, 27]); print('turned round:', int(bad.sum()), 'pieces')
    if bad.any(): f = bad[lt]; T[f] = T[f][:, ::-1]; v = np.zeros(len(p), bool); v[T[f].ravel()] = True; d['n'][v] *= -1
    return d
