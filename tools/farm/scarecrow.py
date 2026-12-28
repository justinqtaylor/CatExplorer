"""The scarecrow in the ploughed field, second half: seams, hat, face, ropes, straw, dirt. Writes src/levels/farm/data.
   python -I scarecrow.py <cache folder of drape.py> <folder with the cloth pictures>
The cloth pictures: Poly Haven, CC0 (poly_wool_herringbone, ribbed_corduroy, hessian_230, caban). z is up, x to his left hand, he looks toward -y."""
import sys, os, math, json, gzip, numpy as np, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageDraw
CACHE, DL = sys.argv[1] + '/', sys.argv[2] + '/'; OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/levels/farm/data')) + '/'; os.makedirs(OUT, exist_ok=True)
rnd = np.random.default_rng(11); TAU = 2 * math.pi; BAR = lambda x: 1.500 - 0.045 * x
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
rgb = lambda h: lin(np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255)
P = []  # everything: material, points, normals, place in the weave, color, triangles

def normals(v, f):
    n = np.zeros_like(v); a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    for i in range(3): np.add.at(n, f[:, i], a)
    return unit(n)
def add(mat, v, f, uv=None, col=(1, 1, 1), n=None, tag=''):
    v = np.asarray(v, float); f = np.asarray(f, int); col = np.broadcast_to(np.asarray(col, float), v.shape).copy(); P.append(dict(mat=mat, v=v, n=normals(v, f) if n is None else n, uv=np.zeros((len(v), 2)) if uv is None else np.asarray(uv, float), col=col, f=f, tag=tag)); return P[-1]
def tris(q, v):
    """Four corners become two triangles, along the shorter way across"""
    a = np.linalg.norm(v[q[:, 0]] - v[q[:, 2]], axis=1); b = np.linalg.norm(v[q[:, 1]] - v[q[:, 3]], axis=1); s = a <= b; f = np.concatenate([np.where(s[:, None], q[:, [0, 1, 2]], q[:, [0, 1, 3]]), np.where(s[:, None], q[:, [0, 2, 3]], q[:, [1, 2, 3]])]); return f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 0] != f[:, 2])]
def tree(v, f): return BVHTree.FromPolygons([Vector(p) for p in v], [tuple(map(int, q)) for q in f])
def hit(t, p, d, far=3.):
    h = t.ray_cast(Vector(p), Vector(d), far); return (np.array(h[0]), np.array(h[1])) if h[0] is not None else (None, None)
def noise(v, size, seed=0):
    from mathutils import noise as N; return np.array([N.noise(Vector(p) / size + Vector((seed * 7.3, seed * 2.1, seed))) for p in v])
def grid(nu, nv, wrap=False):
    f = []
    for i in range(nu - 1):
        for j in range(nv if wrap else nv - 1): k = (j + 1) % nv; f += [(i * nv + j, i * nv + k, (i + 1) * nv + k), (i * nv + j, (i + 1) * nv + k, (i + 1) * nv + j)]
    return np.array(f)
def tube(path, r, n=6, mat='bits', col=(1, 1, 1), uv=None, ends=True, tag=''):
    """A round string along points; r one number or one for every point"""
    p = np.asarray(path, float); r = np.broadcast_to(r, len(p)); t = unit(np.gradient(p, axis=0)); s = np.cross(t[0], (0, 0, 1) if abs(t[0][2]) < .9 else (1, 0, 0)); s /= np.linalg.norm(s); v = []; N = []; U = []; L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    for i in range(len(p)):
        s = s - t[i] * s.dot(t[i]); s /= np.linalg.norm(s); o = np.cross(t[i], s)
        for j in range(n): a = j / n * TAU; d = s * math.cos(a) + o * math.sin(a); v.append(p[i] + d * r[i]); N.append(d); U.append((j / n, L[i]))
    f = grid(len(p), n, True); v = np.array(v); N = np.array(N)
    if ends:
        b = len(v); v = np.vstack([v, p[0], p[-1]]); N = np.vstack([N, -t[0], t[-1]]); U += [(.5, 0), (.5, L[-1])]; e = (len(p) - 1) * n; f = np.vstack([f, [(b, (j + 1) % n, j) for j in range(n)], [(b + 1, e + j, e + (j + 1) % n) for j in range(n)]])
    # the way round: outside is where the normals point
    a = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); w = (a * N[f].mean(1)).sum(1) < 0; f[w] = f[w][:, ::-1]
    c = np.asarray(col, float); c = np.repeat(c, n, 0) if c.ndim == 2 else np.broadcast_to(c, (len(p) * n, 3)); c = np.vstack([c, c[:1], c[-1:]]) if ends else c; return add(mat, v, f, U if uv is None else uv, c, N, tag)
def rope(path, r, col, turn=.026, tag='rope'):
    """Three strands around each other"""
    p = np.asarray(path, float); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); k = max(4, int(L[-1] / .0045)); l = np.linspace(0, L[-1], k); p = np.column_stack([np.interp(l, L, p[:, i]) for i in range(3)]); t = unit(np.gradient(p, axis=0)); s = np.cross(t[0], (0, 0, 1) if abs(t[0][2]) < .9 else (1, 0, 0)); S = []
    for i in range(k): s = s - t[i] * s.dot(t[i]); s = s / np.linalg.norm(s); S.append(s)
    S = np.array(S); O = np.cross(t, S)
    for q in range(3): a = l / turn * TAU + q * TAU / 3; tube(p + (S * np.cos(a)[:, None] + O * np.sin(a)[:, None]) * r * .52, r * .56, 5, col=np.array(col) * (1 + .12 * noise(p, .02, q))[:, None], tag=tag)
def smoothring(r, k=2):
    for _ in range(k): r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
    return r

# ---- cloth
def cloth(name, mat, place, passes=1):
    """place(rest middle of a face) -> function that gives every corner its place in the weave, in meters"""
    z = np.load(CACHE + name + '.npz'); v, rest, q = z['v'].astype(float), z['rest'].astype(float), z['f'].astype(int); f = tris(q, v); E = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); key = np.sort(E, 1); u, inv, cnt = np.unique(key, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); edge = E[cnt[inv] == 1]; rim = np.zeros(len(v), bool); rim[edge.ravel()] = True
    for _ in range(passes):  # a breath smoother than it fell
        s = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(s, u[:, 0], v[u[:, 1]]); np.add.at(s, u[:, 1], v[u[:, 0]]); np.add.at(c, u.ravel(), 1); w = np.where(rim, 0, .4)[:, None]; v = v * (1 - w) + s / np.maximum(c, 1)[:, None] * w
    for _ in range(5):  # the cut edge was a staircase of little squares
        s = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(s, edge[:, 0], v[edge[:, 1]]); np.add.at(s, edge[:, 1], v[edge[:, 0]]); np.add.at(c, edge.ravel(), 1); w = np.where(rim & (c == 2), .5, 0)[:, None]; v = v * (1 - w) + s / np.maximum(c, 1)[:, None] * w
    # Toward the outside
    n = normals(v, f); mid = v[f].mean(1); axis = np.column_stack([np.where(np.abs(mid[:, 0]) > .22, mid[:, 0], 0) if name == 'jacket' else (np.where(mid[:, 2] < .9, np.sign(mid[:, 0]) * (.082 + .045 * (.9 - mid[:, 2]) / .6), 0) if name == 'trousers' else mid[:, 0] * 0), mid[:, 1] * 0, np.where(np.abs(mid[:, 0]) > .22, BAR(mid[:, 0]), mid[:, 2]) if name == 'jacket' else mid[:, 2]])
    if ((mid - axis) * n[f].mean(1)).sum() < 0: f = f[:, ::-1]; n = -n; edge = edge[:, ::-1]
    # The hem: the edge turned over to the inside, as thick as two layers
    out = np.zeros_like(v); m = rest[f].mean(1); inner = np.zeros_like(v); cnt2 = np.zeros(len(v))
    for i in range(3): np.add.at(inner, f[:, i], v[f].mean(1)); np.add.at(cnt2, f[:, i], 1)
    inner = inner / np.maximum(cnt2, 1)[:, None]; out = v - inner; out -= n * (out * n).sum(1, keepdims=True); out = unit(out); uv = np.zeros((len(f), 3, 2))
    for lab, fun in place(m): uv[lab] = fun(rest[f[lab]])
    # Corners of the same point with another place in the weave become two points
    k = np.column_stack([f.ravel(), np.round(uv.reshape(-1, 2) * 2e4).astype(int)]); q, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); g = inv.reshape(-1, 3); o = f.ravel()[first]; part = add(mat, v[o], g, uv.reshape(-1, 2)[first], n=n[o], tag=name); part['rest'] = rest[o]
    near = {int(a): j for j, a in enumerate(o)}; ring = np.unique(edge); idx = {int(a): j for j, a in enumerate(ring)}; b = v[ring]; bn = n[ring]; bo = out[ring]; R = [b + bn * .0002, b + bn * .0022 + bo * .0030, b - bn * .0012 + bo * .0042, b - bn * .0034 + bo * .0006, b - bn * .0036 - bo * .014]; hv = np.vstack(R); hn = np.vstack([bn, unit(bn + bo), bo, -bn, -bn]); m = len(ring); base = part['uv'][[near[int(a)] for a in ring]]; huv = np.vstack([base + [0, d] for d in (0, .003, .006, .01, .024)]); hf = []
    for a, c in edge:
        a, c = idx[int(a)], idx[int(c)]
        for i in range(4): hf += [(i * m + c, i * m + a, (i + 1) * m + a), (i * m + c, (i + 1) * m + a, (i + 1) * m + c)]
    h = add(mat, hv, hf, huv, .86, hn, tag=name + ' hem'); h['rest'] = np.vstack([rest[ring]] * 5); return v, f, tree(v, f), n, rest
def around(cx, cy, r, vert=2, sign=1):
    """Round a trunk or an arm: how far around, and how far along"""
    def fun(p):
        c = cx(p) if callable(cx) else cx; a = np.arctan2(p[..., 1] - cy, p[..., 0] - c); d = a[:, 1:] - a[:, :1]; a[:, 1:] -= np.round(d / TAU) * TAU; return np.stack([a * r, p[..., 2]], -1)
    return fun
def sleeve(p): c = BAR(p[..., 0]); a = np.arctan2(p[..., 2] - c, p[..., 1]); d = a[:, 1:] - a[:, :1]; a[:, 1:] -= np.round(d / TAU) * TAU; return np.stack([a * .080, p[..., 0]], -1)
def jacketplace(m): s = (np.abs(m[:, 0]) > .235) & (m[:, 2] > 1.33); return [(s, sleeve), (~s, around(0, 0, .235))]
def legplace(m): h = m[:, 2] > .895; l = m[:, 0] > 0; c = lambda s: (lambda p: s * (.082 + .045 * np.clip((.92 - p[..., 2]) / .68, 0, 1))); return [(h, around(0, 0, .165)), (~h & l, around(c(1), 0, .100)), (~h & ~l, around(c(-1), 0, .100))]
Tv, Tf, Tt, _, _ = cloth('trousers', 'cord', legplace); Jv, Jf, Jt, Jn, Jr = cloth('jacket', 'tweed', jacketplace); Sv, Sf, St, _, _ = cloth('sack', 'sack', lambda m: [(np.ones(len(m), bool), around(0, 0, .145))])
for n, keep in (('trousers', lambda m: (m[:, 2] > 1.02) | (m[:, 2] < .37)), ('jacket', lambda m: (np.abs(m[:, 0]) > .50) | (m[:, 2] < .92) | (m[:, 2] > 1.50) | ((m[:, 1] < -.02) & (np.abs(m[:, 0]) < .175) & (m[:, 2] > 1.1)))):  # the straw inside, where one can see it
    z = np.load(CACHE + n + '.npz'); v = z['inside'].astype(float); f = tris(z['insidef'].astype(int), v); f = f[keep(v[f].mean(1))]; use = np.unique(f); new = -np.ones(len(v), int); new[use] = np.arange(len(use)); f = new[f]; v = v[use]; nn = normals(v, f)
    if (nn * (v - v.mean(0))).sum() < 0: f = f[:, ::-1]; nn = -nn
    uv = np.column_stack([v[:, 0] + v[:, 1] * .7, v[:, 2] + v[:, 1] * .3]); add('straw', v - nn * .004, f, uv, n=nn, tag='inside')

# ---- sewn on: pieces that lie on the cloth, with stitches around them
THREAD = rgb(0x2a241d)
def patch(t, cx, cz, w, h, mat, col=(1, 1, 1), up=.0026, turn=0., n=13, shape=None, stitch=THREAD, spin=0., puff=0., every=.013, view=(0, 1, 0), tag='patch'):
    d = np.array(view, float); side = unit(np.cross(d, (0, 0, 1.))); g = []; N = []; U = []; ok = True; m = max(5, int(n * h / w))
    def at(a, b):
        x, y = a * w / 2, b * h / 2
        if shape: x, y = shape(x, y, a, b)
        c, s = math.cos(turn), math.sin(turn); x, y = x * c - y * s, x * s + y * c; o = -d * 1.2 + side * 0; o = o + side * (cx + x) if view[1] > .9 else o; o = np.array([cx + x if view[1] > .9 else o[0], o[1], cz + y]); return hit(t, o, d), (x, y)
    for i in range(m):
        for j in range(n):
            a, b = j / (n - 1) * 2 - 1, i / (m - 1) * 2 - 1; (p, q), (x, y) = at(a, b)
            if p is None: return None
            if q.dot(d) > 0: q = -q
            e = min(1 - abs(a), 1 - abs(b)); g.append(p + q * (up * (.35 + .65 * min(1, e * 6)) + puff * (1 - a * a) * (1 - b * b))); N.append(q); c, s = math.cos(spin), math.sin(spin); U.append((x * c - y * s + cx * 3, x * s + y * c))
    v = np.array(g); f = grid(m, n); nn = normals(v, f)
    if (nn * np.array(N)).sum() < 0: f = f[:, ::-1]; nn = -nn
    add(mat, v, f, U, col, nn, tag)
    if stitch is not None:
        G = v.reshape(m, n, 3); Q = nn.reshape(m, n, 3); line = lambda A, B, s: [(A[i] * (1 - s) + A[i + 1] * s) for i in range(0)]
        for A, An, I in ((G[0], Q[0], G[1]), (G[-1], Q[-1], G[-2]), (G[:, 0], Q[:, 0], G[:, 1]), (G[:, -1], Q[:, -1], G[:, -2])):
            L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(A, axis=0), axis=1))])
            for l in np.arange(every * .6, L[-1] - every * .3, every):
                l += rnd.uniform(-.0018, .0018); p = np.array([np.interp(l, L, A[:, k]) for k in range(3)]); i = np.array([np.interp(l, L, I[:, k]) for k in range(3)]); q = unit(np.array([np.interp(l, L, An[:, k]) for k in range(3)])); inn = unit(i - p); along = unit(np.array([np.interp(l + .002, L, A[:, k]) for k in range(3)]) - p) * rnd.uniform(-.3, .5); a = p - inn * .0035 + q * .0006; b = p + (inn + along) * .0055 + q * .0012; tube([a, (a + b) / 2 + q * .0016, b], .00085, 4, col=stitch, tag='thread')
    return True
print('knee', patch(Tt, .118, .605, .098, .118, 'sack', (.92, .86, .78), turn=.10, stitch=rgb(0x4a2f22), puff=.004), 'elbow', patch(Jt, -.415, BAR(-.415) - .004, .112, .074, 'cord', (.62, .50, .40), turn=-.07, stitch=rgb(0x8d7a58)), 'pocket', patch(Jt, .150, .905, .108, .112, 'tweed', (1.0, .99, .97), up=.0038, turn=.05, stitch=None, puff=.006), 'flap', patch(Jt, .147, .957, .114, .036, 'tweed', (.94, .93, .92), up=.0085, turn=.06, stitch=None))
# Lapels: the cloth beside the opening once more, a little above itself
def lapel(s):
    half = lambda z: .006 + .052 * np.clip((z - 1.24) / .32, 0, None); wide = lambda z: np.interp(z, [1.27, 1.33, 1.43, 1.468, 1.472, 1.50, 1.56], [.004, .034, .076, .086, .060, .074, .072]); m = Jr[Jf].mean(1); d = s * (m[:, 0] + .012) - half(m[:, 2]); f = Jf[(m[:, 1] < .01) & (np.abs(m[:, 0]) < .2) & (m[:, 2] > 1.272) & (d < wide(m[:, 2]))]; use = np.unique(f); new = -np.ones(len(Jv), int); new[use] = np.arange(len(use)); f = new[f]; v = Jv[use].copy(); n = Jn[use]; r = Jr[use]
    E = np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]); k = np.sort(E, 1); u, inv, cnt = np.unique(k, axis=0, return_inverse=True, return_counts=True); edge = E[cnt[inv.ravel()] == 1]
    for _ in range(9):
        q = np.zeros_like(v); c = np.zeros(len(v)); np.add.at(q, edge[:, 0], v[edge[:, 1]]); np.add.at(q, edge[:, 1], v[edge[:, 0]]); np.add.at(c, edge.ravel(), 1); w = np.where(c == 2, .5, 0)[:, None]; v = v * (1 - w) + q / np.maximum(c, 1)[:, None] * w
    away = np.clip(np.abs(s * (r[:, 0] + .012) - half(r[:, 2])) / .05, 0, 1); up = v + n * (.0042 + .0050 * away)[:, None]; uv = np.column_stack([r[:, 0] * .8 + r[:, 2] * .6 * s, r[:, 2] * .8 - r[:, 0] * .6 * s]); add('tweed', up, f, uv, (1.10, 1.09, 1.07), normals(up, f), 'lapel'); e = np.unique(edge); at = {int(a): i for i, a in enumerate(e)}; m = len(e); c = v[e].mean(0); out = unit(v[e] - v[f].mean((0, 1))); low = v[e] - n[e] * .003 + out * .0008; g = []
    for a, b in edge: a, b = at[int(a)], at[int(b)]; g += [(b, a, m + a), (b, m + a, m + b)]
    add('tweed', np.vstack([up[e], low]), g, np.vstack([uv[e], uv[e] + [.004, .008]]), .80, np.vstack([unit(n[e] + out), out]), 'lapel'); return len(f)
print('lapels', lapel(1), lapel(-1))

def button(p, q, r, col, turn=0., sew=THREAD, hang=0.):
    q = unit(q); s = unit(np.cross(q, (0, 0, 1.))); o = np.cross(q, s); R = [(0, .30), (.42, .30), (.62, .36), (.72, .62), (.86, .74), (.97, .62), (1, .35), (.98, 0)]; n = 22; v = []
    for a, h in R:
        for j in range(n): t = j / n * TAU; v.append(p + (s * math.cos(t) + o * math.sin(t)) * r * a + q * r * h * .62)
    f = grid(len(R), n, True); v = np.array(v); nn = normals(v, f)
    if (nn @ q).sum() < 0: f = f[:, ::-1]; nn = -nn
    add('bits', v, f, None, np.array(col), nn, 'button'); h = [p + (s * math.cos(turn + k * TAU / 4 + TAU / 8) + o * math.sin(turn + k * TAU / 4 + TAU / 8)) * r * .27 + q * r * .19 for k in range(4)]
    for c in h: k = np.array([c + (s * math.cos(t) + o * math.sin(t)) * r * .095 + q * .0002 for t in np.arange(8) / 8 * TAU]); add('bits', np.vstack([k, c + q * .0002]), [(8, j, (j + 1) % 8) for j in range(8)], None, (.012, .010, .008), np.tile(q, (9, 1)), 'button')
    for a, b in ((0, 2), (1, 3)): tube([h[a], (h[a] + h[b]) / 2 + q * r * .13, h[b]], r * .055, 4, col=sew, tag='thread')
for x, z, r, c, t in ((.047, 1.842, .0205, 0x2b2320, .2), (-.046, 1.848, .0165, 0x6d4a2b, .6)):
    p, q = hit(St, (x, -1.2, z), (0, 1, 0)); q = q if q[1] < 0 else -q; button(p + q * .0005, unit(q + np.array([0, -.8, .1])), r, rgb(c), t, rgb(0xb8a888) if x < 0 else rgb(0x8a1f1a))
def onto(t, pts, up): r = []; [r.append((lambda h: h[0] + (h[1] if h[1][1] < 0 else -h[1]) * up)(hit(t, (x, -1.2, z), (0, 1, 0)))) for x, z in pts]; return np.array(r)
mouth = [(x, 1.748 + .020 * (x / .060) ** 2 + .006 * x / .06 + .0014 * math.sin(x * 190)) for x in np.linspace(-.064, .058, 34)]; tube(onto(St, mouth, .0014), .0017, 5, col=THREAD, tag='thread')
for i in range(2, 34, 4): x, z = mouth[i]; a = rnd.uniform(-.25, .25); l = rnd.uniform(.0075, .0105); tube(onto(St, [(x - a * l, z - l), (x, z), (x + a * l, z + l * .9)], .0028), .0013, 4, col=THREAD, tag='thread')
patch(St, .001, 1.795, .036, .040, 'cord', (.70, .36, .26), up=.003, n=9, puff=.011, shape=lambda x, y, a, b: (x * (.62 - .38 * b) / .62 * .62, y), every=.008, tag='nose')
for x, z, lean in ((.047, 1.884, -.12), (-.046, 1.886, .22)): tube(onto(St, [(x + k, z + .006 * (1 - (k / .022) ** 2) + lean * k) for k in np.linspace(-.022, .022, 9)], .0012), .0014, 4, col=THREAD, tag='thread')  # brows
for x, z in ((.028, 1.195), (.034, 1.035)):
    p, q = hit(Jt, (x + .012, -1.2, z), (0, 1, 0))
    if p is not None: button(p + (q if q[1] < 0 else -q) * .002, q if q[1] < 0 else -q, .0125, rgb(0x3a2a1c), .4, rgb(0x9a8a6a))

# ---- string and rope: they lie where the cloth is drawn in
HEMP = rgb(0xa98d5f)
def ring(t, c, z, n=72, up=.002, k=2, wob=lambda a: 0, from_=.5):
    a = np.arange(n) / n * TAU; r = []
    for q in a: d = np.array([math.cos(q), math.sin(q), 0]); p, _ = hit(t, np.array([c[0], c[1], z + wob(q)]) + d * from_, -d); r.append(np.linalg.norm(p - np.array([c[0], c[1], z + wob(q)])) if p is not None else np.nan)
    r = np.array(r); g = ~np.isnan(r); r = np.interp(np.arange(n), np.nonzero(g)[0], r[g], period=n); r = np.maximum(r, smoothring(np.maximum(np.roll(r, 1), np.maximum(r, np.roll(r, -1))), k) - .002); return a, r + up
def wind(t, c, z, turns, r=.0021, col=HEMP, pitch=.0042, from_=.5):
    a, q = ring(t, c, z, up=r * .8, from_=from_); n = len(a); k = np.arange(int(turns * n) + 1); zz = z + (k / n - turns / 2) * pitch; tube(np.column_stack([c[0] + np.cos(a[k % n]) * q[k % n], c[1] + np.sin(a[k % n]) * q[k % n], zz]), r, 5, col=np.array(col) * (1 + .15 * noise(np.column_stack([k * .02, k * 0, k * 0]), .1))[:, None], tag='twine')
    e = np.array([c[0] + math.cos(-1.3) * q[int(n * .8) % n], c[1] - q[int(n * .75) % n], z])
    for s in (1, -1): l = np.linspace(0, 1, 8)[:, None]; tube(e + np.array([s * .022, -.006, -.05 - .01 * s]) * l + np.array([s * .012, -.010, .012]) * np.sin(l * math.pi), r * .9, 5, col=col, tag='twine')
for s, z in ((1, .372), (-1, .347)): m = Tv[(np.abs(Tv[:, 2] - z) < .012) & (Tv[:, 0] * s > 0)]; wind(Tt, m.mean(0), z, 3.4, from_=.105)
wind(St, Sv[np.abs(Sv[:, 2] - 1.650) < .01].mean(0), 1.650, 4.3, .0025)
wob = lambda a: .008 * math.sin(a + .7); a, r = ring(Jt, (0, 0), 1.117, 120, .0042, 6, wob); front = int(120 * .745); k = np.arange(front, front + 121) % 120; belt = np.column_stack([np.cos(a[k]) * r[k], np.sin(a[k]) * r[k], [1.117 + wob(q) for q in a[k]]]); rope(belt, .0068, HEMP * .92)
kn = belt[0] + np.array([0, -.010, 0]); h = np.linspace(0, 1, 40); rope(kn + np.column_stack([np.cos(h * TAU * 2.2) * .0105, np.sin(h * TAU * 2.2) * .008 - .002, (h - .5) * .026]), .0062, HEMP * .9)
for s, L in ((1, .175), (-1, .125)):
    l = np.linspace(0, 1, 16); q = [];
    for u in l:
        x = kn[0] + s * (.010 + .030 * u ** .7); z = kn[2] - .006 - L * u; p, _ = hit(Jt, (x, -1.2, z), (0, 1, 0)); y = (p[1] if p is not None else kn[1] + .02) - .0085; q.append((x, min(y, kn[1] + .035), z))
    q = np.array(q); q[:, 1] = np.convolve(np.pad(q[:, 1], 2, 'edge'), np.ones(5) / 5, 'valid'); q[0] = kn; rope(q, .0060, HEMP * .9); e = q[-1]
    for i in range(12): d = unit(np.array([rnd.normal(0, .35), rnd.normal(0, .25), -1])); tube([e, e + d * .012, e + d * rnd.uniform(.02, .034) + np.array([rnd.normal(0, .004), 0, 0])], .0007, 3, col=HEMP, tag='twine')

# ---- the hat: old felt, pinched in front, its brim gone soft
def hat():
    prof = np.array([(1.0, 0), (.93, .001), (.86, .002), (.79, .003), (.73, .0035), (.67, .004), (.625, .006), (.605, .012), (.597, .024), (.59, .040), (.582, .058), (.572, .076), (.560, .092), (.542, .107), (.515, .118), (.47, .125), (.41, .128), (.33, .128), (.24, .127), (.14, .126), (.05, .125)]); n = 84; v = []
    for i, (r, z) in enumerate(prof):
        for j in range(n):
            a = j / n * TAU; x, y = math.cos(a), math.sin(a); R = r * .232; b = max(0, (r - .625) / .375); X, Y, Z = x * R * 1.0, y * R * 1.06, z
            if b: Z += b ** 1.6 * (-.034 * (-y > 0) * y * y - .012 * (1 - y * y) + .026 * max(0, x) ** 3 - .020 * max(0, -x) ** 2 + .010 * math.sin(3 * a + 1.) + .005 * math.sin(7 * a)); X *= 1 + b * .03 * math.sin(2 * a + .6)
            if z > .03:
                k = min(1, (z - .03) / .09); fr = math.exp(-((a - TAU * .75) / .42) ** 2)
                for s in (-1, 1): w = math.exp(-((a - TAU * .75 - s * .62) / .30) ** 2) * k; X -= s * .024 * w; Y += .012 * w
                Z -= .028 * math.exp(-(X / .030) ** 2) * min(1, max(0, (z - .07) / .05)) * (1 - .45 * y); Z += .010 * k * (Y / .13); X += .010 * k
            v.append((X, Y, Z))
    v = np.array(v); v += np.column_stack([noise(v, .05, 31), noise(v, .05, 32), noise(v, .06, 33)]) * .0055; f = grid(len(prof), n, True); top = len(v); v = np.vstack([v, v[-n:].mean(0)]); f = np.vstack([f, [(top, top - n + j, top - n + (j + 1) % n) for j in range(n)]]); N = normals(v, f)
    if N[top][2] < 0: f = f[:, ::-1]; N = -N
    a = np.arctan2(v[:, 1], v[:, 0]); uv = np.column_stack([v[:, 0], v[:, 1]]); wall = np.repeat(np.arange(len(prof)), n); w = (wall > 6) & (wall < 14); U = uv + np.append(np.repeat(prof[:, 1], n), .125)[:, None] * uv / np.maximum(np.linalg.norm(uv, axis=1), .02)[:, None] * 1.0
    ax, ay = .10, -.09; A = np.array([[1, 0, 0], [0, math.cos(ax), -math.sin(ax)], [0, math.sin(ax), math.cos(ax)]]); B = np.array([[math.cos(ay), 0, math.sin(ay)], [0, 1, 0], [-math.sin(ay), 0, math.cos(ay)]]); M = B @ A; put = lambda p: p @ M.T + np.array([.002, .004, 1.898]); ed = np.arange(n); col = np.ones((len(v), 3)); o = add('felt', put(v), f, U, col, N @ M.T, 'hat'); under = v - N * .0036
    add('felt', put(under), f[:, ::-1], U, .72, -N @ M.T, 'hat'); e = np.vstack([v[:n], v[:n] + unit(v[:n] * [1, 1, 0]) * .0018 - N[:n] * .0018, under[:n]]); g = grid(3, n, True); en = np.vstack([N[:n], unit(v[:n] * [1, 1, 0]), -N[:n]]); g2 = g if (np.cross(e[g[:, 1]] - e[g[:, 0]], e[g[:, 2]] - e[g[:, 0]]) * en[g].mean(1)).sum() > 0 else g[:, ::-1]; add('felt', put(e), g2, np.vstack([U[:n]] * 3), 1.12, en @ M.T, 'hat')
    b = [v[k * n:(k + 1) * n] + N[k * n:(k + 1) * n] * .0022 for k in (7, 8, 9, 10)]; b = [b[0] + N[7 * n:8 * n] * -.0016] + b + [b[-1] + N[10 * n:11 * n] * -.0018 + [0, 0, .001]]; bn = np.vstack([N[k * n:(k + 1) * n] for k in (7, 7, 8, 9, 10, 10)]); b = np.vstack(b); g = grid(6, n, True); g = g if (np.cross(b[g[:, 1]] - b[g[:, 0]], b[g[:, 2]] - b[g[:, 0]]) * bn[g].mean(1)).sum() > 0 else g[:, ::-1]; add('felt', put(b), g, np.vstack([np.column_stack([a[:n] * .14, np.full(n, q * .008)]) for q in range(6)]), (.36, .30, .27), bn @ M.T, 'band'); return put(v), f
Hv, Hf = hat(); Ht = tree(Hv, Hf)

# ---- straw
STRAW = [rgb(c) for c in (0xc2a566, 0xd2ba80, 0xab8d4e, 0xdcc896, 0x967a44, 0xb9a26e)]
def straw(pts, r=None):
    p = np.array(pts, float); r = r or rnd.uniform(.0011, .0021); c = STRAW[rnd.integers(len(STRAW))] * rnd.uniform(.8, 1.12); tube(p, [r, r, r * .55][:len(p)] if len(p) == 3 else r, 3, col=c, ends=False, tag='straws')
def bundle(p0, d, n, tie=None, spread=.05, fan=.09, long=(.12, .20)):
    d = unit(np.array(d, float)); s = unit(np.cross(d, (0, .3, 1.))); o = np.cross(d, s)
    for _ in range(n):
        a, q = rnd.uniform(0, TAU), math.sqrt(rnd.uniform(0, 1)); e = s * math.cos(a) * q + o * math.sin(a) * q; l = rnd.uniform(*long); a0 = p0 + e * spread
        if tie: m = p0 + d * tie[0] + e * tie[1]; w = m + d * (l - tie[0]) + e * fan + rnd.normal(0, .012, 3) + np.array([0, 0, -.16 * l * rnd.uniform(.3, 1.2)]); straw([a0, m, w])
        else: m = a0 + (d + e * .35) * l * .5 + rnd.normal(0, .004, 3); straw([a0, m, m + (d + e * .8) * l * .5 + rnd.normal(0, .012, 3) + np.array([0, 0, -.10 * l])])
for s in (1, -1): x = s * .615; p = np.array([x, .0, BAR(x) - .012]); bundle(p, (s, 0, -.10), 125, (.088, .021), .044, .060, (.15, .27)); q = np.array([s * .703, 0, BAR(s * .703) - .021]); h = np.linspace(0, 1, 60); tube(np.column_stack([q[0] + (h - .5) * .014, q[1] + np.cos(h * TAU * 3.3) * .0245, q[2] + np.sin(h * TAU * 3.3) * .0245]), .0021, 5, col=HEMP, tag='twine')
for s in (1, -1):
    g = Tv[Tv[:, 0] * s > 0]; m = g[g[:, 2] < g[:, 2].min() + .025].mean(0); bundle(np.array([m[0], m[1], .335]), (s * .05, 0, -1), 95, None, .046, 0, (.12, .22))
for _ in range(60): z = rnd.uniform(1.22, 1.50); x = rnd.uniform(-.045, .035) * (z - 1.1) / .4; p = np.array([x, -.085 - .02 * rnd.uniform(), z]); d = unit(np.array([rnd.normal(0, .5), -.55, -rnd.uniform(.1, 1.1)])); l = rnd.uniform(.05, .11); straw([p, p + d * l * .5, p + d * l + np.array([rnd.normal(0, .012), 0, -.012])])
for _ in range(70): a = rnd.uniform(0, TAU); p = np.array([math.cos(a) * .17, math.sin(a) * .115, .86]); d = unit(np.array([math.cos(a) * .55, math.sin(a) * .55, -1])); l = rnd.uniform(.11, .19); straw([p, p + d * l * .55, p + d * l + rnd.normal(0, .012, 3)])
for _ in range(64):
    a = rnd.uniform(-.35, math.pi + .35); p = np.array([math.cos(a) * .116, math.sin(a) * .116, 1.880]); d = unit(np.array([math.cos(a) * .55, math.sin(a) * .55, -rnd.uniform(.7, 1.5)])); l = rnd.uniform(.07, .14); straw([p, p + d * l * .5 + np.array([math.cos(a), math.sin(a), 0]) * .012, p + d * l + rnd.normal(0, .010, 3)])
for _ in range(9): p = np.array([rnd.uniform(-.05, .05), rnd.uniform(-.02, .07), 2.012]); d = unit(np.array([rnd.normal(.2, .4), rnd.normal(.1, .4), 1])); l = rnd.uniform(.035, .07); straw([p, p + d * l * .5, p + d * l + rnd.normal(0, .006, 3)])
for _ in range(7): p, q = hit(Jt, (.150 + rnd.uniform(-.035, .035), -1.2, .962), (0, 1, 0)); d = unit(np.array([rnd.normal(0, .3), -.25, 1])); l = rnd.uniform(.04, .08); straw([p + np.array([0, -.004, -.02]), p + np.array([0, -.006, 0]) + d * l * .5, p + d * l + np.array([rnd.normal(0, .01), -.01, 0])])

# ---- wood: the pole in the ground, and the bar through the sleeves
def pole(a, b, r0, r1, rings, sides, seed):
    a, b = np.array(a, float), np.array(b, float); t = np.linspace(0, 1, rings)[:, None]; p = a + (b - a) * t; p += np.column_stack([noise(p, .5, seed), noise(p, .5, seed + 1), noise(p, .5, seed + 2)]) * .010; o = tube(p, (r0 + (r1 - r0) * t[:, 0]) * (1 + .10 * noise(p, .09, seed + 3)), sides, 'wood', tag='wood'); v = o['v']; k = noise(np.column_stack([v[:, 0] * 9, v[:, 1] * 9, v @ unit(b - a) * .6]), .16, seed + 5); o['v'] = v + o['n'] * k[:, None] * .0022; o['col'] *= (.92 + .22 * k)[:, None]; o['uv'] = np.column_stack([o['uv'][:, 0] * .30, o['uv'][:, 1]]); return o
pole((.004, .012, -.45), (0, .010, 1.62), .031, .024, 60, 14, 40); pole((-.835, .006, BAR(-.835)), (.845, .004, BAR(.845)), .0165, .019, 50, 10, 60)

# ---- shade in the folds, sun on the shoulders, mud below
solids = [p for p in P if p['tag'] not in ('straws', 'thread', 'twine')]; b = 0; av = []; af = []
for p in solids: av.append(p['v']); af.append(p['f'] + b); b += len(p['v'])
world = tree(np.vstack(av), np.vstack(af)); k = int(os.environ.get('RAYS', 40)); u = (np.arange(k) + .5) / k; ph = np.arange(k) * 2.399963; D = np.column_stack([np.sqrt(u) * np.cos(ph), np.sqrt(u) * np.sin(ph), np.sqrt(1 - u)])
def shade(p):
    n = p['n']; s = unit(np.cross(n, np.where(np.abs(n[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]]))); o = np.cross(n, s); a = np.zeros(len(n)); few = D[::max(1, k // 10)] if p['tag'] in ('straws', 'thread', 'twine') else D
    for d in few:
        w = s * d[0] + o * d[1] + n * d[2]; q = p['v'] + n * .004 + w * .002
        for i in range(len(n)):
            h = world.ray_cast(Vector(q[i]), Vector(w[i]), .45)
            if h[0] is None: a[i] += 1 if w[i][2] > -.25 or q[i][2] > .25 else .6
            else: a[i] += min(1, h[3] / .45) ** 1.5 * .6
    return a / len(few)
import time; t0 = time.time(); TINT = dict(tweed=rgb(0x706752), cord=rgb(0x474a43), sack=rgb(0xb59c72), felt=rgb(0x54463a), straw=rgb(0xb0945a), wood=rgb(0x7d7060), bits=np.array([1., 1, 1]))
for p in P:
    v, n, c = p['v'], p['n'], p['col']; ao = shade(p); z = v[:, 2]; c *= (.30 + .74 * ao ** .85)[:, None]
    if p['mat'] in ('tweed', 'cord', 'sack', 'felt'):
        big = noise(v, .22, 3); mid = noise(v, .06, 5); up = np.clip(n[:, 2], 0, 1); c *= (1 + .20 * big + .10 * mid)[:, None]; sun = (up ** 1.3 * (.55 if p['mat'] == 'felt' else .42) * np.clip((z - .9) / .5, 0, 1))[:, None]; c[:] = c * (1 - sun) + sun * c.mean(1, keepdims=True) * np.array([1.75, 1.68, 1.55])
        mud = np.clip((.62 + .16 * mid + .22 * big - z) / .34, 0, 1)[:, None] * (.75 if p['mat'] == 'cord' else 0) ; c[:] = c * (1 - mud) + mud * (rgb(0x5b4630) / TINT[p['mat']]) * (.42 + .5 * ao[:, None]) * .8
        run = np.clip(noise(np.column_stack([v[:, 0], v[:, 1], v[:, 2] * .18]), .035, 8) - .12, 0, 1)[:, None]; c *= 1 - run * .8 * np.array([.8, .9, 1.])  # where the rain has run down
    # What hangs loose moves in the wind: the hem of the jacket, the sleeves, ends of rope, tips of straw
    up = np.clip; w = np.zeros(len(v))
    if p['mat'] == 'tweed': w = np.maximum(up((1.05 - z) / .29, 0, 1) ** 1.5, up((BAR(v[:, 0]) - .02 - z) / .12, 0, 1) * .35 * (np.abs(v[:, 0]) > .30) * (z > 1.2))
    elif p['tag'] == 'rope': w = up((1.095 - z) / .17, 0, 1)
    elif p['tag'] == 'straws': w = np.repeat([0, .3, .8], 3)
    elif p['tag'].startswith('trousers'): w = up((.335 - z) / .07, 0, 1) * .3
    p['loose'] = w
    if p['mat'] == 'wood': c *= np.where(z < .16, .55 + z.clip(0, .16) * 2.8, 1)[:, None] * np.array([1.0, .97, .92])
print('shade', round(time.time() - t0, 1), 's')

# ---- pictures: the cloth, brought to one brightness; its color comes from the points
SIZE = 512; M = .50; info = {}
def picture(name, src, crop=1., size=SIZE):
    c = lin(np.asarray(Image.open(DL + src + '_Diffuse.jpg').convert('RGB'), float) / 255); n = np.asarray(Image.open(DL + src + '_nor_gl.jpg').convert('RGB'), float) / 255; r = np.asarray(Image.open(DL + src + '_Rough.jpg').convert('L'), float) / 255; k = int(len(c) * crop); red = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((size, size), Image.LANCZOS), float) / 255
    g = (c * [.3, .59, .11]).sum(-1); m = c.mean((0, 1)); c = c / m * .62 + (g / g.mean())[..., None] * .38; c = red(srgb(np.clip(c * M, 0, 1))[:k, :k]); n = red(n[:k, :k]); save(c, name + '_c', 62); save(np.dstack([n[..., :2], n[..., 2]]), name + '_n', 60); info[name] = round(float(r.mean()), 2)
def save(a, name, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + name + '.avif', quality=q, speed=3); print(name, os.path.getsize(OUT + name + '.avif'))
picture('tweed', 'poly_wool_herringbone', .5); picture('cord', 'ribbed_corduroy', .5); picture('sack', 'hessian_230', .5); picture('felt', 'caban', .5)
def strawpicture(s=1024):
    H = np.zeros((s, s)); C = np.zeros((s, s, 3)); C[:] = STRAW[4] * .35
    for i in range(1500):
        x, y = rnd.uniform(0, s, 2); a = rnd.normal(1.35, .55); l = rnd.uniform(160, 460); w = rnd.uniform(6, 11); n = int(l); c = STRAW[rnd.integers(6)] * rnd.uniform(.75, 1.15); bend = rnd.normal(0, .0007); t = np.arange(n)[:, None]; u = np.arange(-int(w / 2), int(w / 2) + 1)[None]; aa = a + bend * t; X = np.rint(x + np.cos(a) * t + np.cos(a + math.pi / 2) * (u + bend * t * t * .5)).astype(int) % s; Y = np.rint(y + np.sin(a) * t + np.sin(a + math.pi / 2) * (u + bend * t * t * .5)).astype(int) % s
        pr = np.sqrt(np.clip(1 - (u / (w / 2 + .5)) ** 2, 0, 1)); h = i / 1500 * 6 + pr * 3.2 * np.ones_like(t); H[Y, X] = h; C[Y, X] = c * (.45 + .6 * pr)[..., None] * (1 + .10 * np.sin(t * .09 + i))[..., None] * (.55 + .45 * i / 1500)
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)); gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)); N = unit(np.dstack([-gx * .55, gy * .55, np.ones_like(H)])); red = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((512, 512), Image.LANCZOS), float) / 255; m = C.mean((0, 1)); save(red(srgb(np.clip(C / m * .36, 0, 1))), 'straw_c', 58); save(red(N * .5 + .5), 'straw_n', 56); info['straw'] = .95
strawpicture(); LEVEL = dict(tweed=M, cord=M, sack=M, felt=M, straw=.36, wood=1, bits=1); TILE = dict(tweed=.155, cord=.150, sack=.135, felt=.16, straw=.34, wood=1, bits=1)

# ---- the file
def merged(mats):
    v, n, u, c, f, b = [], [], [], [], [], 0
    for p in P:
        if p['mat'] in mats: v.append(p['v']); n.append(p['n']); u.append(p['uv'] / TILE[p['mat']]); c.append(np.column_stack([p['col'], 1 - p['loose']])); f.append(p['f'] + b); b += len(p['v'])
    return [np.vstack(a) for a in (v, n, u, c, f)]
def tidy(v, n, u, c, f):
    """Triangles in an order that the graphics card likes, points in the order they are used"""
    used, inv = np.unique(f, return_inverse=True); order = np.full(len(used), -1); g = inv.reshape(-1, 3); q, first = np.unique(g.ravel(), return_index=True); rank = np.empty(len(q), int); rank[np.argsort(first)] = np.arange(len(q)); g = rank[g]; back = np.empty(len(q), int); back[rank] = np.arange(len(q)); s = used[back]; return v[s], n[s], u[s], c[s], g
blob = b''; head = {'parts': [], 'rough': info}
def put(name, v, n, u, c, f, color, map_):
    global blob
    y = np.column_stack([v[:, 0], v[:, 2], -v[:, 1]]); N = np.column_stack([n[:, 0], n[:, 2], -n[:, 1]]); lo, hi = y.min(0), y.max(0); u = u - np.floor(u.min(0)); uh = np.maximum(u.max(0), 1e-3); C = c[:, :3] / 1.6; pos = np.column_stack([np.rint((y - lo) / (hi - lo) * 65535), np.zeros(len(y))]).astype('<u2'); nor = np.column_stack([np.rint(np.clip(unit(N), -1, 1) * 127), np.zeros(len(y))]).astype('i1'); uv = np.rint(u / uh * 65535).astype('<u2'); col = np.column_stack([np.rint(np.sqrt(np.clip(C, 0, 1)) * 255), np.rint(c[:, 3] * 255)]).astype('u1'); big = len(y) > 65535; idx = f.astype('<u4' if big else '<u2').ravel(); e = dict(name=name, at=len(blob), points=len(y), corners=len(idx), lo=[round(float(a), 5) for a in lo], size=[round(float(a), 5) for a in hi - lo], uv=[round(float(a), 5) for a in uh], color=[round(float(a), 4) for a in np.array(color) * 1.6], map=map_, big=big)
    for a in (pos, nor, uv, col, idx[:, None]): a = np.diff(a, axis=0, prepend=np.zeros((1, a.shape[1]), a.dtype)).astype(a.dtype); blob += a.T.tobytes(); blob += b'\0' * (-len(blob) % 4)
    head['parts'].append(e); print(name, len(y), 'points', len(f), 'triangles')
for m in ('tweed', 'cord', 'sack', 'felt', 'straw', 'wood', 'bits'): put(m, *tidy(*merged([m])), TINT[m] / LEVEL[m], m not in ('wood', 'bits'))
# From afar: one skin, a tenth of it
def far(target):
    v, c, f, b = [], [], [], 0; skip = 0
    for p in P:
        if p['tag'] in ('thread', 'twine') or 'hem' in p['tag'] or (p['tag'] == 'straws' and (skip := skip + 1) % 5): continue
        w = p['v']
        if p['tag'] == 'straws': w = w + p['n'] * .0022
        v.append(w); c.append(p['col'] * TINT[p['mat']] * 1); f.append(p['f'] + b); b += len(w)
    v, c, f = np.vstack(v), np.vstack(c), np.vstack(f); bpy.ops.wm.read_factory_settings(use_empty=True); q, inv = np.unique(np.round(v * 2e4).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); first = np.zeros(len(q), int); first[inv] = np.arange(len(v)); g = inv[f]; g = g[(g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2])]; me = bpy.data.meshes.new('f'); me.from_pydata([tuple(p) for p in v[first]], [], [tuple(map(int, t)) for t in g]); me.update(); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = target / len(g); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); w = np.array([tuple(p.co) for p in e.vertices]); t = np.array([tuple(k.vertices) for k in e.loop_triangles]); from scipy.spatial import cKDTree; k = cKDTree(v).query(w, 6)[1]; return w, normals(w, t), np.zeros((len(w), 2)), np.column_stack([c[k].mean(1), np.ones(len(w))]), t
put('far', *tidy(*far(6500)), (1, 1, 1), False)
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-(len(j) + 4) % 4); open(OUT + 'scarecrow.bin', 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + j + blob, 9)); print('file', os.path.getsize(OUT + 'scarecrow.bin'))
