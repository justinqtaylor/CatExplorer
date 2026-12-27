"""A dressed figure as arrays: load, sculpt, sit down, refine, write as GLB. Used by build.py. Units: metres, y up, facing +z, their left at +x."""
import gzip, json, struct, numpy as np
from scipy.sparse import coo_matrix, diags
from scipy.spatial import cKDTree

unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x) - a) / (b - a), 0, 1))
bell = lambda d, w: np.exp(-(np.asarray(d) / w) ** 2)
def rot(axis, a):
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[x*x*C+c, x*y*C-z*s, x*z*C+y*s], [y*x*C+z*s, y*y*C+c, y*z*C-x*s], [z*x*C-y*s, z*y*C+x*s, z*z*C+c]])
def between(a, b):
    a, b = unit(np.asarray(a, float)), unit(np.asarray(b, float)); c = np.cross(a, b); s = np.linalg.norm(c); return np.eye(3) if s < 1e-9 else rot(c, np.arctan2(s, a @ b))

EXTRA = ('tint', 'own', 'loose', 'lock3')
class Figure:
    """v: places. t: three corners per triangle. c: per corner: vertex. uv, s: per corner: picture place, smoothing id. mat: per triangle. w: weights. k: shape keys as offsets."""
    def __init__(s, path):
        d = np.load(path, allow_pickle=True); s.v = d['v'].astype(float); T = d['tl']; s.t = d['lv'][T]; s.uv = d['uv'][T].copy(); s.mats = [m.split('_', 1)[1] for m in d['mats']]; s.mat = np.array([s.mats[i] for i in d['mat']], object); s.w = d['w'].astype(float); s.bones = list(d['bones']); s.par = list(d['par']); s.head = d['head'].astype(float); s.k = {n[2:]: d[n].astype(float) for n in d.files if n.startswith('k_')}
        # corners of one vertex with the same normal belong to one smooth patch
        N = d['n'][T]; q = np.round(N.reshape(-1, 3) * 40).astype(int); _, s.sm = np.unique(np.c_[s.t.reshape(-1), q], axis=0, return_inverse=True); s.sm = s.sm.reshape(-1, 3)
    def copy(s):
        import copy; return copy.deepcopy(s)
    def b(s, n): return s.bones.index(n)
    def keep(s, m):
        """Only these triangles."""
        s.t, s.uv, s.sm, s.mat = s.t[m], s.uv[m], s.sm[m], s.mat[m]; u, i = np.unique(s.t, return_inverse=True); s.t = i.reshape(-1, 3); s.v = s.v[u]; s.w = s.w[u]; s.k = {n: a[u] for n, a in s.k.items()}; [setattr(s, a, getattr(s, a)[u]) for a in EXTRA if hasattr(s, a)]; _, i = np.unique(s.sm, return_inverse=True); s.sm = i.reshape(-1, 3); return s
    def join(s, o):
        n = len(s.v); s.t = np.r_[s.t, o.t + n]; s.uv = np.r_[s.uv, o.uv]; s.sm = np.r_[s.sm, o.sm + s.sm.max() + 1]; s.mat = np.r_[s.mat, o.mat]; s.v = np.r_[s.v, o.v]; s.w = np.r_[s.w, o.w]
        for k in sorted(set(s.k) | set(o.k)): s.k[k] = np.r_[s.k.get(k, np.zeros((n, 3))), o.k.get(k, np.zeros((len(o.v), 3)))]
        return s
    def mat_i(s, name): return np.unique(s.t[s.mat == name])
    def normals(s, v=None):
        """Per smooth patch (index by s.sm) and per vertex."""
        v = s.v if v is None else v; a, b, c = (v[s.t[:, i]] for i in range(3)); f = np.cross(b - a, c - a); n = np.zeros((s.sm.max() + 1, 3)); m = np.zeros_like(v)
        for i, (p, q, r) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
            g = np.arccos(np.clip((unit(q - p) * unit(r - p)).sum(1), -1, 1))[:, None] * unit(f); np.add.at(n, s.sm[:, i], g); np.add.at(m, s.t[:, i], g)
        return unit(n), unit(m)
    def adjacency(s):
        # vertices that lie on top of each other count as one
        _, w = np.unique(np.round(s.v, 5), axis=0, return_inverse=True); w = w.reshape(-1); t = w[s.t]; e = np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]; n = w.max() + 1; A = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); A.data[:] = 1; A.setdiag(0); A.eliminate_zeros(); d = np.asarray(A.sum(1)).ravel(); return w, diags(1 / np.maximum(d, 1)) @ A
    def relax(s, m, n=10, k=.5):
        """Smooths places, per vertex as much as m says."""
        w, A = s.adjacency(); c = np.bincount(w); P = np.stack([np.bincount(w, s.v[:, i]) / c for i in range(3)], 1); M = np.bincount(w, np.broadcast_to(m, len(w))) / c
        for _ in range(n): P += (A @ P - P) * (M * k)[:, None]
        s.v = P[w]; return s
    def islands(s):
        """Pieces of the picture: a number per triangle."""
        from scipy.sparse.csgraph import connected_components; q = np.round(s.uv.reshape(-1, 2) * 8192).astype(int); _, u = np.unique(np.c_[s.t.reshape(-1), q], axis=0, return_inverse=True); u = u.reshape(-1, 3); e = np.r_[u[:, [0, 1]], u[:, [1, 2]]]; return connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (u.max() + 1,) * 2), directed=False)[1][u[:, 0]]
    # ---- bones
    def fk(s, R):
        """R: turn of a bone about its joint, in world axes, on top of its parent's. Returns 3x3 and joint places."""
        n = len(s.bones); G = [None] * n; H = np.zeros((n, 3))
        for i in range(n):
            p = s.par[i]; r = R.get(s.bones[i], np.eye(3)); sh = R.get('+' + s.bones[i], 0)
            if p < 0: G[i] = r; H[i] = s.head[i] + sh
            else: H[i] = H[p] + G[p] @ (s.head[i] - s.head[p]) + sh; G[i] = G[p] @ r
        return np.array(G), H
    def bend(s, R, mush=24, lock=None):
        """Bends the figure for good. mush: delta mush, so that hips, knees and shoulders keep their shape."""
        G, H = s.fk(R); L = lambda P: np.einsum('vb,bij,vbj->vi', s.w, G, P[:, None] - s.head[None]) + s.w @ H if len(P) < 9000 else np.concatenate([np.einsum('vb,bij,vbj->vi', s.w[a:a+4000], G, P[a:a+4000, None] - s.head[None]) + s.w[a:a+4000] @ H for a in range(0, len(P), 4000)])
        new = L(s.v); B = np.einsum('vb,bij->vij', s.w, G)
        if mush:
            w, A = s.adjacency(); c = np.bincount(w); mean = lambda P: np.stack([np.bincount(w, P[:, i]) / c for i in range(3)], 1); P0, P1 = mean(s.v), mean(new)
            def soft(P):
                P = P.copy()
                for _ in range(mush): P += .5 * (A @ P - P)
                return P
            S0, S1 = soft(P0), soft(P1)
            def frames(P):
                n = np.zeros_like(P); t = w[s.t]; f = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); [np.add.at(n, t[:, i], f) for i in range(3)]; n = unit(n); e = np.zeros(len(P), int); e[t[:, 0]] = t[:, 1]; e[t[:, 1]] = t[:, 2]; e[t[:, 2]] = t[:, 0]; d = P[e] - P; x = unit(d - n * (d * n).sum(1, keepdims=True)); return np.stack([x, np.cross(n, x), n], 2)
            F0, F1 = frames(S0), frames(S1); D = np.einsum('vij,vi->vj', F0, P0 - S0); Q = (S1 + np.einsum('vij,vj->vi', F1, D))[w]; k = 1 if lock is None else 1 - lock[:, None]; new = new + (Q - new) * k
        s.k = {n: np.einsum('vij,vj->vi', B, a) for n, a in s.k.items()}; s.own = np.einsum('vij,vj->vi', B, s.own) if hasattr(s, 'own') else np.zeros((len(s.v), 3)); s.v = new; s.head = H; s.G = G; return s
    def merge(s, table):
        """Fewer bones: table maps a bone to the one that takes its weights. The skeleton keeps only what is left."""
        to = lambda n: to(table[n]) if n in table else n; keep = [i for i, n in enumerate(s.bones) if n not in table]; W = np.zeros((len(s.w), len(keep))); pos = {s.bones[i]: j for j, i in enumerate(keep)}
        for i, n in enumerate(s.bones): W[:, pos[to(n)]] += s.w[:, i]
        par = [(lambda p: -1 if p < 0 else pos[to(s.bones[p])])(s.par[i]) for i in keep]
        s.w = W; s.head = s.head[keep]; s.bones = [s.bones[i] for i in keep]; s.par = par; return s
    def twist(s, bone, end, name):
        """A second bone along a limb that takes the turning, so that a wrist does not wring like a cloth."""
        i, j = s.b(bone), s.b(end); a, e = s.head[i], s.head[j]; u = np.clip(((s.v - a) @ (e - a)) / ((e - a) @ (e - a)), 0, 1); k = s.w[:, i] * smooth(.05, .95, u); s.w = np.c_[s.w, k]; s.w[:, i] -= k; s.bones.append(name); s.par.append(i); s.head = np.r_[s.head, [a + (e - a) * .5]]; return s
    # ---- finer
    def refine(s, m=None, k=.7):
        """Cuts triangles in four and rounds them (Phong tessellation). m: which triangles; their neighbors are cut to fit."""
        m = np.ones(len(s.t), bool) if m is None else m; _, w = np.unique(np.round(s.v, 5), axis=0, return_inverse=True); w = w.reshape(-1); e = s.t[:, [[0, 1], [1, 2], [2, 0]]]; key = np.sort(w[e], 2); K = key[..., 0] * (w.max() + 1) + key[..., 1]; cut = np.isin(K, np.unique(K[m]))
        def mids(v):
            _, N = s.normals(v); Nw = np.zeros((w.max() + 1, 3)); np.add.at(Nw, w, N); N = unit(Nw)[w]; a, b = v[e[..., 0]], v[e[..., 1]]; na, nb = N[e[..., 0]], N[e[..., 1]]; p = (a + b) / 2; d = p - (((p - a) * na).sum(-1, keepdims=True) * na + ((p - b) * nb).sum(-1, keepdims=True) * nb) * .5 * 1.0; return p + (d - p) * k
        ev = np.sort(e, 2); q = (ev[..., 0] * len(s.v) + ev[..., 1])[cut]; u, first, inv = np.unique(q, return_index=True, return_inverse=True); n0 = len(s.v); idx = np.full(cut.shape, -1); idx[cut] = n0 + inv
        def put(v): return np.r_[v, mids(v)[cut][first]]
        new = put(s.v); s_k = {n: put(s.v + a) - new for n, a in s.k.items()}; ab = e[cut][first]; s.w = np.r_[s.w, (s.w[ab[:, 0]] + s.w[ab[:, 1]]) / 2]; [setattr(s, a, np.concatenate([getattr(s, a), (getattr(s, a)[ab[:, 0]] + getattr(s, a)[ab[:, 1]]) / 2])) for a in EXTRA if hasattr(s, a)]
        # smoothing ids of new corners: by the pair of ids at the ends
        se = np.sort(s.sm[:, [[0, 1], [1, 2], [2, 0]]], 2); sk = se[..., 0] * (s.sm.max() + 1) + se[..., 1]; _, si = np.unique(sk, return_inverse=True); si = si.reshape(sk.shape) + s.sm.max() + 1; ue = (s.uv[:, [0, 1, 2]] + s.uv[:, [1, 2, 0]]) / 2
        T, U, S, M = [], [], [], []
        def add(sel, corners):
            if not sel.any(): return
            C = lambda A, B: np.stack([A[sel][:, c] if c < 3 else B[sel][:, c - 3] for c in corners], 1); T.append(C(s.t, idx)); U.append(C(s.uv, ue)); S.append(C(s.sm, si)); M.append(s.mat[sel])
        c0, c1, c2 = cut.T; three = c0 & c1 & c2
        for f in ((0, 3, 5), (3, 1, 4), (5, 4, 2), (3, 4, 5)): add(three, f)
        add(~(c0 | c1 | c2), (0, 1, 2))
        for r in range(3):
            a, b, c = r, (r + 1) % 3, (r + 2) % 3; ca, cb, cc = cut[:, a], cut[:, b], cut[:, c]; one = ca & ~cb & ~cc; add(one, (a, 3 + a, c)); add(one, (3 + a, b, c)); two = ca & cb & ~cc; add(two, (3 + a, b, 3 + b)); add(two, (a, 3 + a, 3 + b)); add(two, (a, 3 + b, c))
        s.v = new; s.k = s_k; s.t = np.concatenate(T); s.uv = np.concatenate(U); s.sm = np.concatenate(S); s.mat = np.concatenate(M); _, i = np.unique(s.sm, return_inverse=True); s.sm = i.reshape(-1, 3); return s
    # ---- out
    def primitive(s, name, keys=()):
        """Vertex arrays for one material."""
        m = s.mat == name if isinstance(name, str) else name; t, uv, sm = s.t[m], s.uv[m], s.sm[m]; N, _ = s.normals(); q = np.c_[t.reshape(-1), sm.reshape(-1), np.round(uv.reshape(-1, 2) * 16384).astype(int)]; _, f, i = np.unique(q, axis=0, return_index=True, return_inverse=True); vi = t.reshape(-1)[f]; own = getattr(s, 'own', np.zeros((len(s.v), 3)))[vi]; o = dict(v=s.v[vi], n=np.where((np.abs(own).sum(1) > .1)[:, None], unit(own), N[sm.reshape(-1)[f]]), uv=uv.reshape(-1, 2)[f], i=order(i.reshape(-1, 3))); bad = np.linalg.norm(o['n'], axis=1) < .5; o['n'][bad] = [0, 1, 0]; print(name, 'vertices without a normal:', bad.sum()) if bad.any() else None; W = s.w[vi]; j = np.argsort(-W, 1)[:, :4]; x = np.take_along_axis(W, j, 1); x[x < .004] = 0; x /= x.sum(1, keepdims=True); o['j'] = np.where(x > 0, j, 0)
        if name == 'hair': o['j'][:, 1] = np.round(s.loose[vi][:, 0] * 15) # how loose a strand hangs, 0..15, in a place without weight
        o['w'] = x; o['k'] = {}
        for k in keys: Nk, _ = s.normals(s.v + s.k[k]); o['k'][k] = (s.k[k][vi], Nk[sm.reshape(-1)[f]] - o['n'])
        r, o['i'] = renumber(o['i'], len(vi)); o['ao'] = np.c_[np.sqrt(getattr(s, 'tint', np.ones((len(s.v), 3)))[vi]), getattr(s, 'ao', np.ones(len(s.v)))[vi]]; [o.__setitem__(a, o[a][r]) for a in ('v', 'n', 'uv', 'j', 'w', 'ao')]; o['k'] = {k: (a[r], b[r]) for k, (a, b) in o['k'].items()}; return o

def order(I):
    """Triangles in an order that is kind to the vertex cache: along a walk over neighbors."""
    I = np.asarray(I); n = I.max() + 1; at = [[] for _ in range(n)]
    for i, t in enumerate(I):
        for v in t: at[v].append(i)
    done = np.zeros(len(I), bool); out = []; from collections import deque
    for s0 in range(len(I)):
        if done[s0]: continue
        q = deque([s0]); done[s0] = True
        while q:
            i = q.popleft(); out.append(i)
            for v in I[i]:
                for k in at[v]:
                    if not done[k]: done[k] = True; q.append(k)
    return I[out]
def renumber(I, n):
    u, f = np.unique(I.reshape(-1), return_index=True); r = u[np.argsort(f)]; m = np.full(n, -1); m[r] = np.arange(len(r)); return r, m[I]

def glb(path, meshes, bones, extras=None):
    """meshes: { name: [ (material name, primitive) ] }. Everything quantized: places 16 bit, normals 8 bit, weights 8 bit. The file is a GLB, gzipped."""
    J = dict(asset=dict(version='2.0', generator='CatExplorer tools/people'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[0])], nodes=[], meshes=[], skins=[], materials=[], accessors=[], bufferViews=[], buffers=[]); B = bytearray(); mats = {}
    if extras: J['asset']['extras'] = extras
    def view(a, target=None, stride=None):
        while len(B) % 4: B.append(0)
        J['bufferViews'].append({k: x for k, x in dict(buffer=0, byteOffset=len(B), byteLength=a.nbytes, target=target, byteStride=stride).items() if x is not None}); B.extend(a.tobytes()); return len(J['bufferViews']) - 1
    def acc(a, ct, ty, norm=False, target=34962, mm=False, pad=0):
        n = len(a); lo, hi = a.min(0), a.max(0)
        if pad: a = np.c_[a, np.zeros((n, pad), a.dtype)]
        d = dict(bufferView=view(np.ascontiguousarray(a), target, a.dtype.itemsize * a.shape[1] if a.ndim > 1 and target == 34962 else None), componentType=ct, count=n, type=ty)
        if norm: d['normalized'] = True
        if mm: d['min'] = [int(x) for x in lo]; d['max'] = [int(x) for x in hi]
        J['accessors'].append(d); return len(J['accessors']) - 1
    def few(a, ct):
        # only the vertices that move
        n = len(a); i = np.where(np.abs(a).max(1) > (0 if ct == 5122 else 1))[0]; i = i if len(i) else np.array([0]); x = a[i]; lo, hi = np.minimum(x.min(0), 0), np.maximum(x.max(0), 0); J['accessors'].append(dict(componentType=ct, count=n, type='VEC3', normalized=True, min=[int(q) for q in lo], max=[int(q) for q in hi], sparse=dict(count=len(i), indices=dict(bufferView=view(i.astype(np.uint16)), componentType=5123), values=dict(bufferView=view(np.ascontiguousarray(x)))))); return len(J['accessors']) - 1
    names, par, head = bones; nb = len(names); base = 1; J['nodes'].append(dict(name='figure', children=[]))
    for i, n in enumerate(names): p = par[i]; J['nodes'].append(dict(name=n, translation=[round(float(x), 6) for x in head[i] - (head[p] if p >= 0 else 0)]))
    for i in range(nb):
        if par[i] >= 0: J['nodes'][base + par[i]].setdefault('children', []).append(base + i)
        else: J['nodes'][0]['children'].append(base + i)
    allv = np.concatenate([p['v'] for ps in meshes.values() for _, p in ps]); lo, hi = allv.min(0), allv.max(0); mid = (lo + hi) / 2; S = float((hi - lo).max() / 2) * 1.001
    IB = np.tile(np.eye(4), (nb, 1, 1))
    for i in range(nb): IB[i, :3, :3] *= S; IB[i, :3, 3] = mid - head[i]
    a = IB.transpose(0, 2, 1).reshape(nb, 16).astype(np.float32); J['skins'].append(dict(joints=[base + i for i in range(nb)], inverseBindMatrices=acc(a, 5126, 'MAT4', target=None)))
    q16 = lambda a: np.clip(np.round(a * 32767), -32767, 32767).astype(np.int16); q8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8)
    for name, prims in meshes.items():
        P = []; kn = []
        for mn, p in prims:
            mats.setdefault(mn, len(mats)); W = np.round(p['w'] * 255).astype(int); W[:, 0] += 255 - W.sum(1); uv = p['uv'].copy(); uv[:, 1] = 1 - uv[:, 1]
            A = dict(POSITION=acc(q16((p['v'] - mid) / S), 5122, 'VEC3', True, mm=True, pad=1), NORMAL=acc(q8(p['n']), 5120, 'VEC3', True, pad=1), TEXCOORD_0=acc(np.clip(np.round(uv * 65535), 0, 65535).astype(np.uint16), 5123, 'VEC2', True), JOINTS_0=acc(p['j'].astype(np.uint8), 5121, 'VEC4'), WEIGHTS_0=acc(W.astype(np.uint8), 5121, 'VEC4', True), COLOR_0=acc(np.clip(np.round(p['ao'] * 255), 0, 255).astype(np.uint8), 5121, 'VEC4', True)); i = p['i'].reshape(-1); d = dict(attributes=A, indices=acc(i.astype(np.uint16) if i.max() < 65535 else i.astype(np.uint32), 5123 if i.max() < 65535 else 5125, 'SCALAR', target=34963), material=mats[mn])
            if p['k']: kn = list(p['k']); d['targets'] = [dict(POSITION=few(q16(a / S), 5122), NORMAL=few(q8(b), 5120)) for a, b in p['k'].values()]
            P.append(d)
        m = dict(name=name, primitives=P)
        if kn: m['extras'] = dict(targetNames=kn); m['weights'] = [0] * len(kn)
        J['meshes'].append(m); J['nodes'].append(dict(name=name, mesh=len(J['meshes']) - 1, skin=0)); J['nodes'][0]['children'].append(len(J['nodes']) - 1)
    J['materials'] = [dict(name=n) for n in mats]; J['buffers'] = [dict(byteLength=len(B))]; j = json.dumps(J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    while len(B) % 4: B.append(0)
    out = gzip.compress(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(B)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(B), 0x004E4942) + bytes(B), 9, mtime=0); open(path, 'wb').write(out); return len(out)
