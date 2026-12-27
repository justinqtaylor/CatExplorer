"""Builds the people: python -I tools/build.py [names]. Needs the avatars as arrays (extract.py). Writes GLB and AVIF files into the folder OUT."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from figure import *
OUT = os.environ.get('OUT', 'out').rstrip('/') + '/'; os.makedirs(OUT, exist_ok=True); D = np.radians
X, Y, Z = np.eye(3)
FACE = ['REye', 'LEye']; DROP = 'MJaw MBottomLip MTongue LMouthBottom RMouthBottom RMasseter LMasseter MUpperLip RCaninus LCaninus REyeBlinkBottom LEyeBlinkBottom RUpperlip LUpperlip RMouthCorner LMouthCorner RCheek LCheek REyeBlinkTop LEyeBlinkTop RInnerEyebrow LInnerEyebrow MMiddleEyebrow ROuterEyebrow LOuterEyebrow MNose'.split()
def load(name, mat):
    f = Figure(f'work/npz/{name}.npz'); f.keep(np.isin(f.mat, mat if isinstance(mat, (list, tuple)) else [mat])); p = f.par; p[f.b('L Thigh')] = p[f.b('R Thigh')] = f.b('Pelvis'); p[f.b('L Clavicle')] = p[f.b('R Clavicle')] = f.b('Spine2'); return f
# ---- shaping
class Clay:
    """Pushes a head about. Places are given in the picture (2048 wide), the same for all heads of one kind."""
    def __init__(s, f, mat='head'): s.f = f; m = f.mat == mat; s.i = np.unique(f.t[m]); s.T = np.where(m)[0]; s.P = np.stack([f.uv[m][..., 0] * 2048, (1 - f.uv[m][..., 1]) * 2048], -1)
    def at(s, x, y):
        a, b, c = s.P[:, 0], s.P[:, 1], s.P[:, 2]; p = np.array([x, y], float); d = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (b[:, 1] - a[:, 1]); d = np.where(np.abs(d) < 1e-9, 1e-9, d); u = ((p[0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (c[:, 0] - a[:, 0]) * (p[1] - a[:, 1])) / d; v = ((b[:, 0] - a[:, 0]) * (p[1] - a[:, 1]) - (p[0] - a[:, 0]) * (b[:, 1] - a[:, 1])) / d; i = np.argmax(np.minimum(np.minimum(u, v), 1 - u - v)); return (np.array([1 - u[i] - v[i], u[i], v[i]])[:, None] * s.f.v[s.f.t[s.T[i]]]).sum(0)
    def push(s, x, y, r, d, out=0., both=True, only=None):
        """r: reach in m. d: way in m (for the side at +x). out: along the skin."""
        f = s.f; _, n = f.normals(); i = s.i if only is None else only
        for q in ((x, 1), (2048 - x, -1)) if both else ((x, 1),):
            c = s.at(q[0], y); k = bell(np.linalg.norm(f.v[i] - c, axis=1), r)[:, None]; g = 1 if c[0] >= 0 else -1; f.v[i] += k * (np.array(d) * [g if both else 1, 1, 1] + n[i] * out)
    def within(s, x, y, rx, ry):
        o = []
        for q in (x, 2048 - x): m = (((s.P[..., 0] - q) / rx) ** 2 + ((s.P[..., 1] - y) / ry) ** 2 < 1); o.append(np.unique(s.f.t[s.T][m]))
        return o
def thin(f, a, b, idx, k):
    """Draws a limb toward the line from joint a to joint b. k(u): what is left of the thickness along it."""
    A, B = f.head[f.b(a)], f.head[f.b(b)] if isinstance(b, str) else b; d = B - A; u = ((f.v[idx] - A) @ d) / (d @ d); w = f.w[idx, f.b(a)]; c = A + u[:, None] * d; q = 1 + (k(np.clip(u, 0, 1)) - 1) * w; f.v[idx] = c + (f.v[idx] - c) * q[:, None]
def sealed(f, key, mouth=(0, 1.618, .118)):
    """A face shape without the gap it leaves between the lips: the lower lip follows the upper one."""
    j = -f.k['jaw'][:, 1]; m = np.unique(f.t[f.mat == 'head']); near = m[np.linalg.norm((f.v[m] - mouth) * [.6, 1, .8], axis=1) < .034]; lo = near[j[near] > .55 * j.max()]; up = near[j[near] < .25 * j.max()]; d, i = cKDTree(f.v[up]).query(f.v[lo]); p = d < .0028; P, G = f.v[lo[p]], (key[up[i[p]]] - key[lo[p]]); low = m[j[m] > .35 * j.max()]; D2 = ((f.v[low][:, None] - P[None]) ** 2).sum(-1); W = np.exp(-D2 / .0045 ** 2); k = np.exp(-D2.min(1) / .010 ** 2); o = key.copy(); o[low] += (W @ G) / np.maximum(W.sum(1), 1e-9)[:, None] * k[:, None] * [.3, 1, .6]; return o
# ---- sitting down
def frame(d, n): z = unit(d); y = unit(n - z * (n @ z)); return np.stack([np.cross(y, z), y, z], 1)
def hand(f, s):
    """How a hand lies at rest: columns thumb side (for the right hand), back of the hand, fingers."""
    P = {k: f.head[f.b(f'{s} {k}')] for k in ('Hand', 'Finger1', 'Finger2', 'Finger3', 'Finger4', 'Finger0')}; z = unit((P['Finger2'] + P['Finger3']) / 2 - P['Hand']); x = unit(P['Finger1'] - P['Finger4']); x = unit(x - z * (x @ z)) * (1 if s == 'R' else -1); return np.stack([x, np.cross(z, x), z], 1)
def arm(f, s, G, H, wrist, pole, aim):
    """Global turns of one arm so that its wrist comes to a place. aim: 3x3 like hand()."""
    n = lambda k: f.b(f'{s} {k}'); a, e, w = (f.head[n(k)] for k in ('UpperArm', 'Forearm', 'Hand')); L1, L2 = np.linalg.norm(e - a), np.linalg.norm(w - e); S = H; t = np.asarray(wrist, float); d = t - S; l = min(np.linalg.norm(d), (L1 + L2) * .995); u = unit(d); p = np.asarray(pole, float) - S; p = unit(p - u * (p @ u)); x = (L1 * L1 - L2 * L2 + l * l) / (2 * l); E = S + u * x + p * np.sqrt(max(0, L1 * L1 - x * x)); W = S + u * l
    n0 = unit(np.cross(e - a, w - e)); n1 = unit(np.cross(E - S, W - E)); U = frame(E - S, n1) @ frame(e - a, n0).T; F = frame(W - E, n1) @ frame(w - e, n0).T; return U, F, aim @ hand(f, s).T
def sit(f, spine, legs, arms, curl=(.25, .35, .25), shrug=0., inn=0.):
    """spine: lean of pelvis, three spine bones, neck, head in degrees. legs: (thigh, spread, shin). arms: { side: (wrist, pole, aim) }. Returns the turns used."""
    R = {}; gl = {}; B = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']
    for b, a in zip(B, spine): gl[b] = rot(X, D(a))
    for s, g in (('L', 1), ('R', -1)):
        t = rot(Y, D(legs[1]) * g) @ rot(X, D(-legs[0])); gl[s + ' Thigh'] = t; gl[s + ' Calf'] = rot(Y, D(legs[1]) * g * .8) @ rot(X, D(legs[2])); gl[s + ' Foot'] = rot(Y, D(legs[1]) * g * 1.1) @ rot(X, D(legs[3] if len(legs) > 3 else 0)); gl[s + ' Toe0'] = gl[s + ' Foot']; R[f'+{s} Clavicle'] = np.array([-inn * g, shrug, 0])
    def locals_():
        Q = dict(R)
        for i, b in enumerate(f.bones):
            p = f.par[i]
            while p >= 0 and f.bones[p] not in gl: p = f.par[p]
            if b in gl: Q[b] = (gl[f.bones[p]].T if p >= 0 else np.eye(3)) @ gl[b]
        return Q
    G, H = f.fk(locals_())
    for s, (w, p, a) in arms.items(): U, F, K = arm(f, s, G, H[f.b(s + ' UpperArm')], w, p, a); gl[s + ' UpperArm'], gl[s + ' Forearm'], gl[s + ' Hand'] = U, F, K
    Q = locals_(); C = {s: hand(f, s) for s in 'LR'}
    for s in 'LR':
        for i in range(1, 5):
            d = unit(f.head[f.b(f'{s} Finger{i}1')] - f.head[f.b(f'{s} Finger{i}')]); ax = unit(np.cross(d, C[s][:, 1])) * -1
            for j, n in enumerate((f'{s} Finger{i}', f'{s} Finger{i}1', f'{s} Finger{i}2')): Q[n] = rot(ax, curl[j])
    f.bend(Q, mush=20, lock=f.lock if hasattr(f, 'lock') else None); return Q
def ambient(f, extra=(), rays=72, far=.45, skip=None, own=False, only=None):
    """How much of the sky each vertex sees, 0..1."""
    import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector; T = f.t if skip is None else f.t[~skip]; V = [Vector(p) for p in f.v]; P = [tuple(map(int, t)) for t in T]
    for v, t in extra: P += [tuple(int(i) + len(V) for i in q) for q in t]; V += [Vector(p) for p in v]
    tree = BVHTree.FromPolygons(V, P); _, N = f.normals(); N = np.where((np.abs(f.own).sum(1) > .1)[:, None], f.own, N) if own else N; g = (1 + 5 ** .5) / 2; i = np.arange(rays) + .5; th = np.arccos(1 - 2 * i / rays); ph = 2 * np.pi * i / g; S = np.stack([np.sin(th) * np.cos(ph), np.cos(th), np.sin(th) * np.sin(ph)], 1); o = np.ones(len(f.v)); sky = .35 + .65 * smooth(-.6, .5, S[:, 1])
    for k in range(len(f.v)) if only is None else only:
        c = S @ N[k]; m = np.where(c > .08)[0]; s = 0.; q = 0.; p = Vector(f.v[k] + N[k] * .0025)
        for j in m:
            a = c[j] * sky[j]; q += a; h = tree.ray_cast(p, Vector(S[j]), far)
            s += a * (1. if h[0] is None else .55 * (h[3] / far) ** 1.2)
        o[k] = s / max(q, 1e-6)
    return o
def shade(f):
    """Faces keep more light than the rest, the inside of a mouth very little."""
    hair = f.mat == 'hair'; a = ambient(f, skip=hair if hair.any() else None, own=hair.any()) ** .9; h = np.unique(f.t[f.mat == 'head']); a[h] = 1 - (1 - a[h]) * (1 - .38 * f.w[h][:, [f.b('Head'), *(f.b(n) for n in FACE)]].sum(1)); m = (f.mat == 'head') & (f.uv[..., 0].mean(1) < .225) & (f.uv[..., 1].mean(1) < .405); a[np.unique(f.t[m])] = .16; return a
def free(f):
    """Hands that move about: the arms get no shade from the body, and the lap none from the arms."""
    A = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('UpperArm', 'Forearm', 'Twist', 'Hand')] + [f.b(n) for n in FINGERS]].sum(1); arm = A[f.t].mean(1) > .5; a = np.unique(f.t[arm & (f.mat == 'body')]); a = a[A[a] > .9]; lap = np.where((f.w[:, f.b('Pelvis')] > .5) & (A < .1))[0]; old = f.ao.copy(); f.ao[a] = ambient(f, skip=~arm, only=a)[a] ** .9 * .94; f.ao[lap] = ambient(f, skip=arm, only=lap)[lap] ** .9; print('sky, arms', old[a].mean().round(2), '->', f.ao[a].mean().round(2), 'lap', old[lap].mean().round(2), '->', f.ao[lap].mean().round(2))
def straw(f, at, tilt=(-8, 2), brim=.185, crown=.108, r=(.092, .108), seed=1, wave=.010, droop=.022):
    """A straw hat round a point on the head, with its own inner layer. UV: once around, v along the outline: 0 top .. 1 edge."""
    n = 72; P = np.array([(0, crown - .012), (.022, crown - .010), (.048, crown - .002), (r[0] * .80, crown + .001), (r[0] * .96, crown - .006), (r[0] * 1.02, crown - .022), (r[0] * 1.06, crown - .05), (r[0] * 1.11, .026), (r[0] * 1.13, .010), (r[0] * 1.17, .002), (r[0] * 1.28, -.003), ((r[0] + brim) * .5, -.006), (brim * .88, -.010), (brim, -.013)]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; L /= L[-1]; V, U, T = [], [], []; ph = np.random.default_rng(seed).uniform(0, 6.28, 4); a = np.linspace(0, 2 * np.pi, n + 1); m = n + 1
    for layer in (0, 1):
        b = len(V) * m; q = P - np.array([.0022, .0016]) * layer; q[:, 0] = np.maximum(q[:, 0], 0)
        for i, (rr, y) in enumerate(q):
            k = smooth(r[0] * 1.1, brim, rr); e = r[1] / r[0] * (1 - k) + k; yy = y + k * (wave * (np.sin(2 * a + ph[0]) + .5 * np.sin(3 * a + ph[1])) - droop * (.5 + .5 * np.cos(a)) + .012 * np.abs(np.sin(a)) ** 3) - (1 - k) * .016 * np.exp(-(rr / .06) ** 2); V.append(np.stack([np.sin(a) * rr, yy, np.cos(a) * rr * e], 1)); U.append(np.stack([a / (2 * np.pi), np.full(m, 1 - L[i])], 1))
        for i in range(len(P) - 1):
            for j in range(n): a0, c0 = b + i * m + j, b + (i + 1) * m + j; T += [(a0, c0, a0 + 1), (a0 + 1, c0, c0 + 1)] if layer == 0 else [(a0, a0 + 1, c0), (a0 + 1, c0 + 1, c0)]
    V = np.concatenate(V); T = np.array(T); area = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[area > 1e-10]; M = rot(Z, D(tilt[1])) @ rot(X, D(tilt[0])); return V @ M.T + at, np.concatenate(U), T
def bald(f, at, tilt, y=.022):
    """Takes away what a hat hides."""
    q = (f.v - at) @ (rot(Z, D(tilt[1])) @ rot(X, D(tilt[0]))); return f.keep(~((q[:, 1] > y)[f.t].all(1) & (f.mat == 'head')))
def wear(f, v, uv, t, mat, bone='Head'):
    """Adds a thing that moves with one bone."""
    o = f.copy(); o.t = t; o.v = v; o.uv = uv[t]; _, w = np.unique(np.round(v, 5), axis=0, return_inverse=True); o.sm = w.reshape(-1)[t]; o.mat = np.array([mat] * len(t), object); o.w = np.zeros((len(v), len(f.bones))); o.w[:, f.b(bone)] = 1; o.k = {}; n = len(f.v); f.join(o); [setattr(f, a, np.r_[getattr(f, a), np.full((len(v), 3), x)]) for a, x in (('tint', 1.), ('own', 0.), ('loose', 0.), ('lock3', -1.)) if hasattr(f, a)]; return f
FINGERS = [f'{s} Finger{a}{b}' for s in 'LR' for a in range(5) for b in ('', '1', '2')]
def lean(f, legs=False):
    """Only the bones that the game moves, and a twist bone per forearm."""
    T = {n: 'Head' for n in DROP}; T |= {f'{s} {n}': f'{s} Calf' for s in 'LR' for n in ('Foot', 'Toe0')} | {f'{s} Thigh': 'Pelvis' for s in 'LR'}
    if not legs: T |= {f'{s} Calf': 'Pelvis' for s in 'LR'}
    f.merge(T); [f.twist(f'{s} Forearm', f'{s} Hand', f'{s} Twist') for s in 'LR']; return f
def notes(f):
    """What the game must know about the resting hands: how they lie, and round which axis each finger bends."""
    o = {}
    for s in 'LR':
        C = hand(f, s); ax = []
        for i in range(5):
            for j in range(3):
                a = f.head[f.b(f"{s} Finger{i}{j or ''}")]; d = unit(f.head[f.b(f'{s} Finger{i}{j + 1}')] - a) if j < 2 else unit(a - f.head[f.b(f'{s} Finger{i}1')])
                ax.append(unit(np.cross(C[:, 1], d)) if i else unit(np.cross(d, f.head[f.b(f'{s} Finger4')] - C[:, 1] * .03 - a)))
        o[s] = dict(hand=[round(float(x), 4) for x in C.T.reshape(-1)], bend=[[round(float(x), 3) for x in a] for a in ax])
    return o
def light(f, counts):
    """The figure for far away: about so many triangles per material. Weights and shade come from the nearest places of the fine one."""
    import bpy; from hair import fewer; out = None; m0 = np.unique(f.t[f.mat != 'hair']); tree = cKDTree(f.v[m0])
    for mat, n in counts.items():
        if mat == 'hair': g = fewer(f); g.ao = f.ao[f.mat_i('hair')][cKDTree(f.v[f.mat_i('hair')]).query(g.v)[1]]
        else:
            g = f.copy(); g.keep(g.mat == mat); I = g.islands(); g.t = g.t + 0; c = g.t.reshape(-1); q = np.c_[np.round(g.v[c], 5), np.repeat(I, 3)]; _, a, w = np.unique(q, axis=0, return_index=True, return_inverse=True); a = c[a]; t = w.reshape(-1, 3); ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t, uv = t[ok], g.uv[ok]; me = bpy.data.meshes.new('far'); me.from_pydata([tuple(p) for p in g.v[a]], [], [tuple(map(int, q)) for q in t]); L = me.uv_layers.new(name='uv'); L.data.foreach_set('uv', uv.reshape(-1).astype(np.float32)); o = bpy.data.objects.new('far', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n / len(t)); d.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
            V = np.array([p.co[:] for p in e.vertices]); T = np.array([p.vertices[:] for p in e.polygons]); U = np.zeros((len(e.loops), 2), np.float32); e.uv_layers[0].data.foreach_get('uv', U.reshape(-1)) if False else None; U = np.array([q.uv[:] for q in e.uv_layers[0].data]); li = np.array([p.loop_indices[:] for p in e.polygons]); bpy.data.objects.remove(o); i = m0[tree.query(V)[1]]; g.v = V; g.t = T; g.uv = np.clip(U[li], 0, 1); g.sm = T.copy(); g.mat = np.array([mat] * len(T), object); g.w = f.w[i]; g.ao = f.ao[i]; g.k = {}; [setattr(g, q, getattr(f, q)[i]) for q in ('tint', 'own', 'loose', 'lock3') if hasattr(f, q)]
        g.k = {}; ao = g.ao if out is None else np.r_[out.ao, g.ao]; ex = {q: getattr(g, q) if out is None else np.r_[getattr(out, q), getattr(g, q)] for q in ('tint', 'own', 'loose', 'lock3') if hasattr(g, q)}; out = g if out is None else out.join(g); out.ao = ao; [setattr(out, q, v) for q, v in ex.items()]
    return out
def save(name, f, prims, keys, far=None):
    meshes = {'near': [(m, f.primitive(m, keys if m == 'head' else ())) for m in prims]}
    if far: meshes['far'] = [(m, far.primitive(m)) for m in prims]
    n = glb(OUT + name + '.bin', meshes, (f.bones, f.par, f.head), extras={**notes(f), **getattr(f, 'notes', {})}); print(name, 'kB', n // 1024, {k: sum(len(p['i']) for _, p in v) for k, v in meshes.items()}, 'vertices', {k: sum(len(p['v']) for _, p in v) for k, v in meshes.items()}); return n
def pictures(name, c, nx, ny, rough, ok, size=2048, nsize=1024, q=(62, 58)):
    import cv2, skin; from PIL import Image; c = skin.fill(np.clip(c, 0, 1).astype(np.float32), ok, 48); P = np.stack([np.where(ok, nx, 0), np.where(ok, ny, 0), np.ones_like(nx)], -1); P /= np.linalg.norm(P, axis=-1, keepdims=True); P = np.dstack([P[..., :2] * .5 + .5, np.clip(np.where(ok, rough, .8), 0, 1)]).astype(np.float32); g = lambda a, s: a if len(a) == s else cv2.resize(a, (s, s), interpolation=cv2.INTER_AREA); out = []
    for k, a, s, qq in (('c', c, size, q[0]), ('n', P, nsize, q[1])): Image.fromarray((np.clip(g(a, s), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}{name}_{k}.avif', quality=qq, subsampling='4:2:0' if k == 'c' else '4:4:4', speed=3); out.append(os.path.getsize(f'{OUT}{name}_{k}.avif') // 1024)
    print(name, 'pictures kB', out)
def plait(name, tint, ribbon, seed=1, aged=1., W=512, H=1024):
    """Plaited straw, row upon row: a quarter of the way round (across) by the whole outline (down), ribbon and all."""
    import cv2; from PIL import Image; r = np.random.default_rng(seed); y, x = np.mgrid[0:H, 0:W].astype(np.float32); rows = 40; v = y / H * rows; k = np.floor(v).astype(int); f = v - k; n = 26; off = r.random(rows + 1)[k]; u = x / W * n + off; j = np.floor(u).astype(int); a = u - j; over = (f + a) % 1; under = (f - a) % 1; top = ((j + (f > .5)) % 2) == 0; s = np.where(top, over, under); strand = np.sin(np.pi * s) ** .7; h = (.55 * strand + .8 * np.sin(np.pi * np.clip(f, 0, 1)) ** .6); fine = cv2.GaussianBlur(r.standard_normal((H, W)).astype(np.float32), (0, 0), 1.); fine /= fine.std()
    tone = r.normal(0, 1, (rows + 1, n + 1, 2)).astype(np.float32); t = np.where(top, tone[k, j % n, 0], tone[k, j % n, 1]); c = np.array(tint)[None, None] * (1 + .10 * t + .035 * fine)[..., None] * (.52 + .48 * np.clip(h / 1.1, 0, 1))[..., None]; big = cv2.resize(r.standard_normal((6, 4)).astype(np.float32), (W, H), interpolation=cv2.INTER_CUBIC); L = y / H; c *= (1 - .07 * aged * np.clip(big, -1, 1.5))[..., None]; c *= (1 - aged * .32 * bell(L - .69, .035) - aged * .22 * smooth(.94, 1, L))[..., None] ** np.array([.8, 1, 1.25]); rough = np.full((H, W), .82, np.float32)
    band = smooth(.525, .528, L) * smooth(.672, .669, L); g = np.sin(x / W * 2 * np.pi * 128) * .5 + .5; edge = np.maximum(bell(L - .534, .004), bell(L - .663, .004)); cloth = np.array(ribbon) * (.82 + .22 * g + .05 * fine + .22 * edge)[..., None]; c = c * (1 - band[..., None]) + cloth * band[..., None]; h = h * (1 - band) + band * (1.6 + .16 * g + .25 * edge); rough = rough * (1 - band) + .92 * band; h = cv2.GaussianBlur(h.astype(np.float32), (0, 0), .7); P = np.stack([-cv2.Sobel(np.hstack([h[:, -4:], h, h[:, :4]]), cv2.CV_32F, 1, 0)[:, 4:-4] * .42, cv2.Sobel(h, cv2.CV_32F, 0, 1) * .42, np.ones_like(h)], -1); P /= np.linalg.norm(P, axis=-1, keepdims=True); P = np.dstack([P[..., :2] * .5 + .5, rough])
    for kind, a, q in (('c', c, 58), ('n', P, 55)): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}{name}_{kind}.avif', quality=q, subsampling='4:4:4', speed=3)
    print(name, [os.path.getsize(f'{OUT}{name}_{k}.avif') // 1024 for k in 'cn'])
# ---- Mr. Lightbourne
def lightbourne(pics=True):
    b = load('Male_Adult_11', 'body'); h = load('Construction_Male_03', 'head'); c = Clay(h); eyes = np.where(h.w[:, [h.b('LEye'), h.b('REye')]].sum(1) > .5)[0]; keep_eyes = h.v[eyes].copy()
    # an old, lean face: hollow cheeks and temples, deep sockets, bags, a nose and ears that never stopped growing, thin lips
    for x, y, r, d, o in [(842, 806, .019, (0, 0, 0), -.0068), (800, 770, .016, (0, 0, 0), -.0035), (812, 716, .012, (.0008, 0, .0008), .0012), (742, 520, .021, (0, 0, 0), -.0055), (700, 470, .018, (0, 0, 0), -.003), (888, 540, .008, (0, 0, -.0016), 0), (950, 560, .007, (0, 0, -.0018), 0), (884, 503, .011, (0, -.0012, .0022), 0), (836, 506, .009, (0, -.0022, .0008), 0), (886, 656, .008, (0, -.0008, .0014), 0), (890, 632, .006, (0, 0, -.0008), 0), (856, 770, .011, (0, -.0022, .0012), 0), (806, 935, .015, (0, -.0040, 0), .0018), (770, 880, .014, (0, 0, 0), -.002)]: c.push(x, y, r, np.array(d, float), o)
    c.push(1024, 692, .012, (0, -.0030, .0018), 0, False); c.push(966, 712, .008, (.0016, -.0006, 0)); c.push(1024, 806, .010, (0, -.0004, -.0020), 0, False); c.push(1024, 850, .010, (0, .0006, -.0022), 0, False); c.push(922, 826, .008, (0, -.0010, -.0006)); c.push(1024, 960, .013, (0, .0006, .0028), 0, False); c.push(1024, 900, .010, (0, 0, -.0014), 0, False)
    for i in c.within(518, 716, 96, 140): m = h.v[i].mean(0); k = (np.abs(h.v[i][:, 0]) - .066).clip(0, .02) / .02; q = (h.v[i] - m) * [1.05, 1.13, 1.10] + m + [0, -.002, 0]; h.v[i] += (q - h.v[i]) * k[:, None]
    # neck: thinner, two cords, Adam's apple, a hollow above the breastbone
    y = h.v[:, 1]; a = np.arctan2(h.v[:, 0], h.v[:, 2]); k = smooth(1.588, 1.545, y) * smooth(1.440, 1.500, y); k *= np.where(h.v[:, 2] > .085, .5, 1); h.v[:, 0] *= 1 - .15 * k; h.v[:, 2] = .012 + (h.v[:, 2] - .012) * (1 - .13 * k); k = smooth(1.60, 1.56, y) * smooth(1.455, 1.50, y); up = np.clip((y - 1.46) / .13, 0, 1); cord = bell(np.abs(a) - (.30 + .95 * up), .16); n = h.normals()[1]; h.v += n * (k * (cord * .0052 - bell(np.abs(a) - .02 - .5 * up, .26) * .0040))[:, None]; h.v += np.array([0, 0, 1]) * (bell(np.linalg.norm(h.v - [0, 1.538, .062], axis=1), .012) * .0062)[:, None]; h.v += np.array([0, 0, -1]) * (bell(np.linalg.norm(h.v - [0, 1.478, .052], axis=1), .016) * .006)[:, None]
    h.v[eyes] = keep_eyes - [0, 0, .0010]; m = np.setdiff1d(np.unique(h.t[(h.uv[..., 0].mean(1) < .225) & (h.uv[..., 1].mean(1) < .405)]), eyes); h.v[m] = h.v[m] * [.90, 1, 1] - [0, 0, .0016] # teeth clear of the corners of the mouth
    # face shapes: heavy lids and a trace of a smile are always there
    K = h.k; blink = K['blinkL'] + K['blinkR']; smile = sealed(h, K['smileL'] + K['smileR'] + .5 * (K['cheekL'] + K['cheekR'])); h.v += .16 * blink + .42 * smile; h.k = dict(blink=.80 * blink, jaw=K['jaw'], smile=smile + .35 * (K['squintL'] + K['squintR']), brow=K['brow'], oo=K['oo'], ee=K['ee'])
    # under the hat the skull gives way
    top = smooth(1.725, 1.76, h.v[:, 1] + h.v[:, 2] * .20); m = np.array([0, 1.70, .0]); h.v = m + (h.v - m) * (1 - .055 * top)[:, None]
    # body: narrow shoulders, no belly, arms of skin and bone, trousers two sizes too wide
    isl = b.islands(); arms = np.zeros(len(b.v), bool); fore = b.w[:, [b.b(s + ' ' + n) for s in 'LR' for n in ('Hand', 'Finger1', 'Finger3')]].sum(1) > .5
    for i in np.unique(isl):
        if fore[np.unique(b.t[isl == i])].any(): arms[np.unique(b.t[isl == i])] = True
    core = b.w[:, [b.b(n) for n in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); y = b.v[:, 1]; b.v[:, 0] *= 1 - .055 * core; zc = np.interp(y, [.9, 1.05, 1.25, 1.45], [.0, .0, -.01, -.02]); b.v[:, 2] = zc + (b.v[:, 2] - zc) * (1 - core * np.interp(y, [.9, 1.05, 1.2, 1.4, 1.5], [.08, .16, .17, .10, 0]))
    skin_ = np.where(arms)[0]; cloth = np.where(~arms)[0]
    for s in 'LR':
        A, E, W = (f'{s} UpperArm', f'{s} Forearm', f'{s} Hand'); thin(b, A, E, skin_, lambda u: .70 + .16 * bell(u - 1, .14)); thin(b, E, W, skin_, lambda u: .76 + .12 * bell(u, .12) + .10 * bell(u - 1, .10)); thin(b, A, E, cloth, lambda u: np.full_like(u, .93)); thin(b, f'{s} Thigh', f'{s} Calf', cloth, lambda u: np.full_like(u, .90)); thin(b, f'{s} Calf', f'{s} Foot', cloth, lambda u: np.full_like(u, .92))
        for i in range(5): N = [f"{s} Finger{i}{j or ''}" for j in range(3)]; thin(b, N[0], N[1], skin_, lambda u: .86 + .16 * bell(np.minimum(u, 1 - u), .2)); thin(b, N[1], N[2], skin_, lambda u: .86 + .17 * bell(np.minimum(u, 1 - u), .22))
    f = b.join(h); f.lock = np.clip(f.w[:, [f.b('Head')] + [f.b(n) for n in DROP + FACE] + [f.b(s + ' Hand') for s in 'LR'] + [f.b(n) for n in FINGERS]].sum(1), 0, 1); f.lock[np.unique(f.t[f.mat == 'head'])] = 1
    down = lambda s: frame((-s * .42, -.22, .88), (s * .10, .97, .24)); sit(f, (-16, -9, 8, 20, 30, 4), (85, 8, 4, 0), {'L': ((.135, .705, .268), (.75, .30, -.18), down(1)), 'R': ((-.135, .705, .268), (-.75, .30, -.18), down(-1))}, curl=(.32, .45, .28), inn=.016, shrug=-.006)
    settle(f)
    hat = f.head[f.b('Head')] + rot(X, D(4)) @ np.array([0, .138, .015]); hv, hu, ht = straw(f, hat, (-7, 3), brim=.182, crown=.098, wave=.013, droop=.018); bald(f, hat, (-7, 3)); f.refine()
    near = wear(lean(f), hv, hu, ht, 'hat'); near.ao = shade(near); free(near); save('elder', near, ['body', 'head', 'hat'], list(near.k), light(near, dict(body=2600, head=1300, hat=600)))
    if pics:
        import elder; pictures('elder_head', *elder.head()[:5]); pictures('elder_body', *elder.body()); plait('straw', (.86, .735, .52), (.13, .16, .21))
    return near
def settle(f, seat=.4446, hip=-.090, spare=.004, round_=9.):
    """Feet on the ground, thighs on the seat."""
    f.mat_v = np.full(len(f.v), "body", object); f.mat_v[np.unique(f.t[f.mat == "head"])] = "head"
    f.sitting = (f.w[:, [f.b(n) for n in ('L Thigh', 'R Thigh', 'Pelvis')]].sum(1) > .5) & (f.mat_v != 'head'); legs = (f.w[:, [f.b(s + n) for s in 'LR' for n in (' Thigh',)]].sum(1) > .7) & (f.v[:, 2] < f.head[f.b('Pelvis'), 2] + .22); feet = f.w[:, [f.b(s + n) for s in 'LR' for n in (' Foot', ' Toe0')]].sum(1) > .8; low = np.percentile(f.v[legs][:, 1], 2); sole = f.v[feet][:, 1].min(); print('underside', round(low - sole, 3), 'pelvis', f.head[f.b('Pelvis')].round(3), 'head', f.head[f.b('Head')].round(3))
    d = np.array([0, -sole, hip - f.head[f.b('L Thigh')][2]]); f.v += d; f.head = f.head + d; lift = seat - spare - (low - sole); f.v[:, 1] += lift * smooth(.30, .52, f.v[:, 1]); f.head[:, 1] += lift * smooth(.30, .52, f.head[:, 1]); press(f, seat - spare, round_=round_); return f
def perch(f, seat, hip, spare=.003):
    """On the edge of a wall: nothing under the feet."""
    f.mat_v = np.full(len(f.v), 'body', object); f.mat_v[np.unique(f.t[np.isin(f.mat, ['head', 'hair'])])] = 'head'; f.sitting = (f.w[:, [f.b(n) for n in ('L Thigh', 'R Thigh', 'Pelvis')]].sum(1) > .5) & (f.mat_v != 'head'); th = (f.w[:, [f.b(s + ' Thigh') for s in 'LR']].sum(1) > .7) & (f.v[:, 2] < f.head[f.b('Pelvis'), 2] + .24) & (f.v[:, 2] > f.head[f.b('Pelvis'), 2] + .05); low = np.percentile(f.v[th][:, 1], 4); d = np.array([0, seat - spare - low, hip - f.head[f.b('L Thigh')][2]]); f.v += d; f.head = f.head + d; press(f, seat - spare, front=.20); print('hip', f.head[f.b('L Thigh')].round(3), 'knee', f.head[f.b('L Calf')].round(3), 'head', f.head[f.b('Head')].round(3)); return f
def press(f, seat, front=.17, tall=.17, round_=9.):
    """What sits on the seat gives way and lies flat on it. round_: what is higher than this above the seat is not pulled down."""
    m = np.where(f.sitting & (f.v[:, 2] < front + .05) & (f.v[:, 1] > seat - .09 * smooth(front + .06, front - .04, f.v[:, 2])))[0]; z, y = f.v[m, 2], f.v[m, 1]; e = np.arange(z.min() - .02, front + .08, .02); low = np.array([np.percentile(y[np.abs(z - a) < .03], 6) if (np.abs(z - a) < .03).sum() > 5 else np.nan for a in e]); ok = ~np.isnan(low); env = np.minimum(np.interp(z, e[ok], low[ok]), seat + round_); k = smooth(front + .05, front - .03, z); t = np.clip((y - env) / (seat + tall - env), 0, 1); f.v[m, 1] = np.where(y < seat + tall, y + k * (np.maximum(seat, seat + t * tall) - y), y)
import sitters, crew
MAKE = dict(elder=lightbourne, sitterA=lambda pics=True: sitters.make('A', pics), sitterB=lambda pics=True: sitters.make('B', pics), **{n: (lambda pics=True, n=n: crew.man(n, pics)) for n in crew.MEN}, **{n: (lambda pics=True, n=n: crew.woman(n, pics)) for n in crew.WOMEN})
if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if x != '-g']
    for n in a or MAKE: MAKE[n](pics='-g' not in sys.argv)
