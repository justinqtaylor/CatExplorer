# python pack.py <work folder> <public/photo/market> [m] : writes what the game loads. With m: the smaller set for Medium and Low (world_m.bin, n_*.avif): rounder numbers, a third fewer twigs, pictures of the light half as wide. world.bin: a small list of contents (JSON), then plain numbers, all gzipped.
# With 2 (also after the m): the second file, world2.bin or world2_m.bin, with the wide part of the market (yard.py). The game fetches it when everything else is there, so that nobody waits for it.
# Most of the market is made of the same few hundred shapes, stretched and turned: of those only the shape is kept, and for every copy where it goes. The game puts them together again (src/levels/market/world.js).
import sys, os, json, gzip, zlib, struct, pickle, numpy as np
from collections import defaultdict
from PIL import Image
W, OUT = sys.argv[1:3]; SMALL = 'm' in sys.argv[3:]; WIDE = '2' in sys.argv[3:]; os.makedirs(OUT, exist_ok=True); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from build import BOX; w = pickle.load(open(W + '/world.pkl', 'rb')); G = {k: d for k, d in w['G'].items() if (k in ('near2', 'goods2', 'green2')) == WIDE}; out = bytearray(); head = dict(parts=[], light={}); UVK, EMK = 2048, 16.; SIZES = {}
base = lambda k: k.rstrip('23')  # goods2 is packed like goods
TILE = dict(goods=8., green=8., near=8., far=42., farv=42., farf=42., house=16.)
def enc(a, b=1, name=None):
    """Numbers as rows of bytes, each as the step from the one before if that is shorter. b: bytes for one number"""
    a = np.asarray(a); a = a.reshape(len(a), -1); n, wd = a.shape; m = 256 ** b; best = None
    for dl in (1, 0):
        r = bytearray()
        for c in range(wd):
            v = a[:, c].astype(np.int64); v = np.diff(v, prepend=0) if dl else v; v = v % m
            for i in range(b): r += ((v >> (8 * i)) & 255).astype(np.uint8).tobytes()
        z = len(zlib.compress(bytes(r), 6)); best = (z, dl, r) if best is None or z < best[0] else best
    o = len(out); out.extend(best[2]); SIZES[name or '?'] = SIZES.get(name or '?', 0) + best[0]; return [o, n, wd, b, best[1]]
def step(a, k): return np.round(np.asarray(a) / k) * k  # rounder numbers pack much better; k is a power of two
FINE = lambda k: dict(near=.0003, goods=.0002, house=.0012, far=.0025, farv=.0025, farf=.003, green=.0003)[base(k)] * (2.5 if SMALL else 1)  # how exact a corner has to be, in metres
TURN = lambda k: 8 if SMALL or k in ('house', 'far', 'farv', 'farf') else 4  # and how exact a direction, in 127ths
def mend(k, d, uv):
    """Pieces thinner than a dot of the light picture were never reached by the baker. They borrow the light of the nearest big piece that looks nearly the same way"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.spatial import cKDTree
    im = np.load(f'{W}/map_{k}.npy', mmap_mode='r'); N = im.shape[0]; T = len(uv); q = np.round(uv.reshape(-1, 2) * 65535).astype(np.int64); f = d['tri'].ravel().astype(np.int64); _, inv = np.unique((f << 32) + q[:, 0] * 65536 + q[:, 1], return_inverse=True); t = inv.reshape(-1, 3); n = inv.max() + 1
    _, lab = connected_components(coo_matrix((np.ones(2 * T), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (n, n)), directed=False); lab = lab[t[:, 0]]; m = lab.max() + 1; U = uv * N; area = np.zeros(m); np.add.at(area, lab, abs(np.cross(U[:, 1] - U[:, 0], U[:, 2] - U[:, 0])) / 2); lo, hi = np.full((m, 2), 1e9), np.full((m, 2), -1e9); np.minimum.at(lo, lab, U.min(1)); np.maximum.at(hi, lab, U.max(1)); wide = area / np.maximum(np.hypot(*(hi - lo).T), 1e-6)
    thin = wide[lab] < .75; P = d['p'][d['tri']]; nr = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); A = np.linalg.norm(nr, axis=1); nr = d['n'][d['tri']].mean(1); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); e = np.abs(np.cross(U[:, 1] - U[:, 0], U[:, 2] - U[:, 0])); good = np.flatnonzero((wide[lab] > 1.6) & (e > 1.)); q = np.random.default_rng(3); c = np.clip(np.ceil(A[good] / 2 / .03), 1, 400).astype(int); own = np.repeat(good, c); w3 = q.dirichlet((1, 1, 1), len(own)); at = (P[own] * w3[..., None]).sum(1)
    b = np.flatnonzero(thin); _, j = cKDTree(np.c_[at, nr[own] * .8]).query(np.c_[P[b].mean(1), nr[b] * .8]); g = own[j]; a0, a1, a2 = P[g, 0], P[g, 1], P[g, 2]; v0, v1 = a1 - a0, a2 - a0; d00, d01, d11 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1); den = np.maximum(d00 * d11 - d01 ** 2, 1e-12); src = uv[g].copy()
    for i in range(3): v2 = P[b, i] - a0; x, y = (v2 * v0).sum(1), (v2 * v1).sum(1); y1 = (d11 * x - d01 * y) / den; y2 = (d00 * y - d01 * x) / den; B = np.clip(np.stack([1 - y1 - y2, y1, y2], 1), .03, 1); B /= B.sum(1, keepdims=True); uv[b, i] = (src * B[..., None]).sum(1)
    print(k, 'mended', len(b), 'of', T); return uv

SHORT = np.array([.30, .59, .11])
def split(k, d):
    """Triangles all the right way round, and corners apart where the picture of the light needs it. Gives: which old corner each is, triangles, place in the light picture, first corner and first triangle of every part"""
    p, tri = d['p'], d['tri'].copy(); turned = np.zeros(len(tri), bool)
    if base(k) not in ('green', 'farf'): turned = np.einsum('ij,ij->i', np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]), d['n'][tri].sum(1)) < 0; tri[turned] = tri[turned][:, ::-1]
    if os.path.exists(f'{W}/dots_{k}.npy'): src, inv = np.unique(tri.ravel(), return_inverse=True); uv1 = None
    else: uv = mend(k, d, np.load(f'{W}/uv_{k}.npy').reshape(-1, 3, 2).copy()); uv[turned] = uv[turned][:, ::-1]; q = np.round(np.clip(uv, 0, 1) * 65535).astype(np.int64).reshape(-1, 2); f = tri.ravel().astype(np.int64); _, first, inv = np.unique((f << 32) + q[:, 0] * 65536 + q[:, 1], return_index=True, return_inverse=True); src = f[first]; uv1 = q[first]
    return src, inv.reshape(-1, 3), uv1, np.searchsorted(src, d['cut']), d['tcut']
def back(i):
    """0 where a number comes for the first time (they come in order), otherwise how far it lies behind the newest one"""
    top = np.maximum.accumulate(np.r_[-1, i])[:-1] + 1; assert (i <= top).all(); return top - i
def flat3(P, N):
    """A shape that lies in one plane gets one more point beside it, so that turning it has only one answer"""
    q = P - P.mean(0); s = np.linalg.svd(q, compute_uv=False); 
    return s[-1] < 1e-4 * max(s[0], 1e-9)
for k, d in G.items():
    dots = os.path.exists(f'{W}/dots_{k}.npy'); H = dict(name=k)
    if k in BOX:
        p = d['p']; xs, zs = np.unique(p[:, 0]), np.unique(p[:, 2]); H.update(flat=1, x0=float(xs[0]), z0=float(zs[0]), dx=float(xs[1] - xs[0]), dz=float(zs[1] - zs[0]), nx=len(xs), nz=len(zs)); assert len(p) == len(xs) * len(zs); m = float(max(p[:, 1].max(), .01)); H['h'] = m
        H['y'] = enc(np.round(np.clip(p[:, 1], 0, m) / m * 4095), 2, k); H['more'] = enc(np.c_[np.round(np.clip(d['gloss'], 0, 1) * 127) * 2, np.round(np.clip(d['snow'], 0, 1) * 127) * 2, np.round(np.clip(d['tread'], 0, 1) * 63) * 4], 1, k); c = p[d['tri']].mean(1); H['hole'] = [] if k != 'field' else [[float(v) for v in b] for n, b in BOX.items() if n != 'field']; assert not any(((c[:, 0] > x0) & (c[:, 0] < x1) & (c[:, 2] > z0) & (c[:, 2] < z1)).any() for x0, z0, x1, z1 in H['hole'])
    else:
        src, tri, uv1, cut, tcut = split(k, d); P, N, U, C = d['p'][src], d['n'][src], d['uv'][src], np.clip(d['tint'][src], 0, 1); L = d['layer'][src].astype(int); Mo = np.c_[np.clip(d['gloss'][src], 0, 1), np.clip(d['snow'][src], 0, 1), np.sqrt(np.clip(d['emit'][src] / EMK, 0, 1))]; lit = np.maximum(np.load(f'{W}/dots_{k}.npy').astype(np.float32)[src], 0) if dots else None
        # Blender saves the pictures of light (ground, walls, roofs) with the curve of a screen on them, and the look of the level is made for that. The corners come without it. Under the lamps nobody sees that, but snow and barrels out in the open were three times too dark beside the ground
        if k in ('goods', 'goods2'): o_ = L == 2 if k == 'goods' else np.ones(len(L), bool); lit[o_] = np.where(lit[o_] <= .0031308, lit[o_] * 12.92, 1.055 * np.maximum(lit[o_], .0031308) ** (1 / 2.4) - .055)
        # which parts have the same corners and triangles
        lucky = np.random.default_rng(5).random(len(cut)) if SMALL and base(k) == 'green' else None
        groups, info = {}, []
        for i in range(len(cut) - 1):
            a, b = cut[i], cut[i + 1]; t = tri[tcut[i]:tcut[i + 1]] - a
            if b == a or not len(t) or (lucky is not None and lucky[i] < .33): continue
            lo, hi = P[a:b].min(0), P[a:b].max(0); c = (lo + hi) / 2; big = float(np.linalg.norm(hi - lo)); cls = 0 if big < .14 else 1 if big < .42 else 2; T_ = TILE[base(k)]; tile = int(np.floor(c[0] / T_)) * 100 + int(np.floor(c[2] / T_))
            f = t.ravel(); u, j = np.unique(f, return_index=True); r = u[np.argsort(j)]; m = np.empty(b - a, np.int64); m[r] = np.arange(len(r)); t = m[t]; v = a + r; key = (len(r), t.tobytes(), int(L[a])); info.append((tile, cls if base(k) in ('goods', 'green') else 2, groups.setdefault(key, len(groups)), i, v, t, L[a]))
        info.sort(key=lambda q: q[:4]); tm = defaultdict(list); T = []; I = []; own = dict(nor=[], uv=[], tint=[], more=[]); lum, chro, ownlit = [], [], []; order = []; K = float(np.percentile(lit, 99.7)) * 1.3 if dots else 0; pieces = []; now = None; nv = nt = 0
        for tile, cls, g, i, v, t, la in info:
            n = len(v); p, nn, uu, cc, mo = P[v], N[v], U[v], C[v], Mo[v]; hit = None; e0 = np.cross(p[t[0, 1]] - p[t[0, 0]], p[t[0, 2]] - p[t[0, 0]]); e0 = e0 / max(np.linalg.norm(e0), 1e-12)
            for q in tm[g][-24:]:
                X = np.r_[p, [p.mean(0) + e0 * q['s']]] if q['thin'] else p; A = q['inv'] @ X
                if np.abs(q['H'] @ A - X).max() > .0006: continue
                M = A[:3].T; dt = np.linalg.det(M)
                if abs(dt) < 1e-15: continue
                z = q['n'] @ (np.linalg.inv(M) * np.sign(dt)); z /= np.maximum(np.linalg.norm(z, axis=1, keepdims=True), 1e-12)
                if (1 - (z * nn).sum(1)).max() > .02: continue
                uvm = []
                for c in range(2):
                    a = q['uv'][:, c]; va = a.var(); s = 1. if va < 1e-10 else float(((a - a.mean()) * (uu[:, c] - uu[:, c].mean())).mean() / va); uvm += [s, float(uu[:, c].mean() - s * a.mean())]
                if max(np.abs(q['uv'][:, c] * uvm[2 * c] + uvm[2 * c + 1] - uu[:, c]).max() for c in range(2)) > .0025: continue
                rt = cc.mean(0) / np.maximum(q['tint'].mean(0), 1e-5)
                if np.abs(np.sqrt(q['tint'] * rt) - np.sqrt(cc)).max() > .03 or rt.max() > 15.9: continue
                rm = np.where(q['more'].mean(0) > 1e-5, mo.mean(0) / np.maximum(q['more'].mean(0), 1e-5), np.where(mo.max(0) < .004, 1, 99.))
                if rm.max() > 15.9 or np.abs(q['more'] * rm - mo).max() > .035: continue
                hit = q; break
            if hit is None:
                o = p.mean(0); s = float(max(np.abs(p - o).max(), 1e-4)); thin = flat3(p, nn); X = np.r_[p, [o + e0 * s]] if thin else p; Hm = np.c_[(X - o) / s, np.ones(len(X))]; hit = dict(id=len(T), H=Hm, inv=np.linalg.pinv(Hm), s=s, thin=thin, p=(p - o) / s, n=nn, uv=uu, tint=cc, more=mo, tri=t, layer=int(la)); A = np.r_[np.eye(3) * s, [o]]; uvm = [1., 0., 1., 0.]; rt = np.ones(3); rm = np.ones(3); T.append(hit); tm[g].append(hit)
            if now != (tile, cls) or nv + n > 65500: pieces.append([len(I), cls]); now = (tile, cls); nv = nt = 0
            nv += n; nt += len(t); I.append((hit['id'], A, uvm, rt, rm)); order.append(v)
            if dots:
                a = lit[v]; m = a.mean(0) + 1e-4; c = m / m.max(); s = (a @ SHORT) / (c @ SHORT); bad = np.abs(c * s[:, None] - a).max(1) / (a.max(1) + .03 * K); two = n > 40 and np.percentile(bad, 85) > .16; ownlit.append(two); chro.append(c)
                if two: own['tint'].append(np.round(np.sqrt(np.clip(a / K, 0, 1)) * 127))
                else: lum.append(np.round(np.sqrt(np.clip(s / K, 0, 1)) * 127))
        al = lambda f: np.concatenate([f(q) for q in T]); ni = len(I); A = np.stack([q[1] for q in I]); ids = np.array([q[0] for q in I]); lo, hi = A[:, 3].min(0) - .001, A[:, 3].max(0) + .001; ms = np.array([np.abs(A[ids == j, :3]).max() for j in range(len(T))]) if len(T) < 4000 else None
        H.update(n=int(sum(len(v) for v in order)), nt=int(sum(len(T[q[0]]['tri']) for q in I)), lo=[round(float(v), 4) for v in lo], size=[round(float(v), 4) for v in hi - lo], tn=enc([[len(q['p']), len(q['tri'])] for q in T], 2, k + ' shape'), layer=enc([q['layer'] for q in T], 1, k + ' shape'), pieces=pieces, many=ni)
        H['ms'] = enc(np.round(ms * 4000).clip(1, 65535) if ms.max() < 16 else np.round(ms * 200).clip(1, 65535), 2, k + ' shape'); H['mk'] = 4000 if ms.max() < 16 else 200; mq = np.maximum(np.round(ms * H['mk']), 1) / H['mk']
        long = np.concatenate([np.full(len(q['p']), mq[j]) for j, q in enumerate(T)]); soft = np.concatenate([np.full(len(q['p']), 5. if len(q['p']) > 160 and q['layer'] in (2, 7, 10, 11, 12, 13, 24) else 1.) for q in T])  # cloth, snow and tiles: the direction of a corner matters, not the last half millimetre
        kp = 2. ** np.floor(np.log2(np.clip(FINE(k) * soft / long * 32767, 1, 256)))[:, None]; rough = 8 if k in ('far', 'farv', 'farf') else 4 if SMALL or base(k) in ('house', 'near') else 2
        # The light needs many corners twice. Every different one is written once, and then a list says which comes next: 0 is a new one, n is the one n steps back
        at_ = np.r_[0, np.cumsum([len(q['p']) for q in T])]
        F = np.c_[np.clip(step(al(lambda q: q['p']) * 32767, kp), -32767, 32767), np.clip(step(al(lambda q: q['n']) * 127, TURN(k)), -127, 127), np.clip(step(al(lambda q: q['uv']) * UVK, rough), -32767, 32767), np.clip(step(np.sqrt(al(lambda q: q['tint'])) * 255, 4), 0, 255), np.clip(step(al(lambda q: q['more']) * 255, 4), 0, 255)].astype(np.int64)
        table, refs, count = [], [], []
        for j in range(len(T)):
            f = F[at_[j]:at_[j + 1]]; _, first, inv = np.unique(f, axis=0, return_index=True, return_inverse=True); o = np.argsort(first); rank = np.empty(len(o), int); rank[o] = np.arange(len(o)); table.append(f[first[o]]); refs.append(back(rank[inv.reshape(-1)])); count.append(len(o))
        F = np.concatenate(table); sh = k + ' shape'; H['tu'] = enc(count, 2, sh); H['ref'] = enc(np.concatenate(refs), 2, sh); H['pos'] = enc(F[:, :3], 2, sh); H['nor'] = enc(F[:, 3:6], 1, sh); H['uv'] = enc(F[:, 6:8], 2, sh); H['tint'] = enc(F[:, 8:11], 1, sh); H['more'] = enc(F[:, 11:], 1, sh); H['index'] = enc(np.concatenate([back(q['tri'].ravel()) for q in T]), 2, sh)
        H['id'] = enc(ids, 2, k + ' copies'); H['at'] = enc(step((A[:, 3] - lo) / (hi - lo) * 65535, (16 if SMALL else 8) if base(k) in ('green', 'farf') else 2 if SMALL else 1).clip(0, 65535), 2, k + ' copies'); H['turn'] = enc(step(np.clip(A[:, :3].reshape(ni, 9) / mq[ids][:, None], -1.0001, 1.0001) * 32767, (1024 if SMALL else 512) if base(k) in ('green', 'farf') else 16 if SMALL else 8).clip(-32767, 32767), 2, k + ' copies')
        uq = np.array([q[2] for q in I]); H['uvs'] = enc(np.clip(np.round(uq[:, [0, 2]] * 4096), -32767, 32767), 2, k + ' copies'); H['uvo'] = enc(np.clip(np.round(uq[:, [1, 3]] * UVK), -32767, 32767), 2, k + ' copies'); H['rt'] = enc(np.round(np.sqrt([q[3] for q in I]) * 63.75), 1, k + ' copies'); H['rm'] = enc(np.round(np.sqrt([q[4] for q in I]) * 63.75), 1, k + ' copies')
        if dots: H['K'] = round(K, 4); H['chro'] = enc(np.round(np.array(chro) * 255), 1, k + ' light'); H['two'] = enc(np.array(ownlit).astype(int), 1, k + ' light'); H['lum'] = enc(step(np.concatenate(lum), 4 if SMALL else 2), 1, k + ' light'); H['lit'] = enc(step(np.concatenate(own['tint']), 4 if SMALL else 2) if own['tint'] else np.zeros((1, 3)), 1, k + ' light')
        else: H['uv1'] = enc(step(uv1[np.concatenate(order)], 8 if SMALL else 4).clip(0, 65535), 2, k + ' light')
        print(k, 'corners', H['n'], 'triangles', H['nt'], 'shapes', len(T), 'with', sum(len(q['p']) for q in T), 'copies', ni, 'pieces', len(pieces), 'own light', sum(ownlit) if dots else '')
    if not dots:
        a = np.maximum(np.load(f'{W}/map_{k}.npy').astype(np.float32), 0); K = float(np.percentile(a, 99.93)) * 1.15; H['K'] = round(K, 4); e = np.sqrt(np.clip(a / K, 0, 1)); im = Image.fromarray((e[::-1] * 255 + np.random.default_rng(1).random(e.shape[:2])[..., None] * .999).astype(np.uint8)); f = f"{OUT}/{'n' if SMALL else 'l'}_{k}.avif"; im = im.resize((im.width // 2, im.height // 2), Image.BOX) if SMALL else im; im.save(f, quality=60 if SMALL else 58, subsampling='4:2:0', speed=3); H['map'] = os.path.getsize(f)
    head['parts'].append(H)
g = dict(box=[], val=[]) if WIDE else pickle.load(open(W + '/grid.pkl', 'rb')); head['grid'] = []; DR = 8 if SMALL else 5
for b, a in zip(g['box'], g['val']):  # E(n) = A + B.n, from looking along the six ways
    a = np.maximum(a, 0); A = a.mean(3); ok = A.sum(-1) > .004
    for _ in range(6):  # points inside a wall take the light of their neighbors
        if ok.all(): break
        s, c = np.zeros_like(a), np.zeros(ok.shape)
        for ax in range(3):
            for sh in (-1, 1): m = np.roll(ok, sh, ax).copy(); ix = [slice(None)] * 3; ix[ax] = 0 if sh > 0 else -1; m[tuple(ix)] = False; s += np.roll(a, sh, ax) * m[..., None, None]; c += m
        new = ~ok & (c > 0); a[new] = s[new] / c[new][:, None, None]; ok |= new
    j = round((.92 - b['o'][1]) / b['s'][1])  # just under the counters it is dark, but things lie on top of them: that row looks at the one above
    if abs(b['o'][1] + j * b['s'][1] - .92) < .03: m = a[:, j].mean((2, 3)) < .5 * a[:, j + 1].mean((2, 3)); a[:, j][m] = a[:, j + 1][m]; print('counters', int(m.sum()))
    A = a.mean(3); K = float(np.percentile(A, 99.9)) * 1.1; nz, ny, nx, _ = A.shape; D = np.stack([(a[..., 2 * i, :] - a[..., 2 * i + 1, :]) / 2 for i in range(3)]) / np.maximum(A, 1e-5); T = np.zeros((nz, ny * 4, nx, 4), np.uint8); T[:, :ny, :, :3] = np.round(np.sqrt(np.clip(A / K, 0, 1)) * 127) * 2
    for i in range(3): T[:, ny * (i + 1):ny * (i + 2), :, :3] = np.round((np.clip(D[i] / 6.4 + .5, 0, 1) * 255 - 128) / DR).clip(-128 // DR, 127 // DR) * DR + 128
    head['grid'].append(dict(o=b['o'], s=b['s'], n=b['n'], K=round(K, 4), data=enc(T.reshape(-1, 4)[:, :3], 1, 'grid'))); print('grid', b['n'], 'K', K)
cut = w['cut']; part = slice(cut['bulbs'], None) if WIDE else slice(cut['bulbs']); B = np.array(w['bulbs'])[part]; lo, hi = B[:, :3].min(0), B[:, :3].max(0); head['bulbs'] = dict(n=len(B), lo=lo.tolist(), size=(hi - lo).tolist(), at=enc(np.round((B[:, :3] - lo) / (hi - lo) * 65535), 2, 'bulbs'), look=enc(np.c_[np.round(np.clip(B[:, 3:6], 0, 1) * 255), np.round(np.clip(B[:, 6] / .05, 0, 1) * 255)], 1, 'bulbs'), group=enc(np.c_[B[:, 7], np.round(np.clip(B[:, 8] / 4, 0, 1) * 255)], 1, 'bulbs'))
head['col'] = w['col'][cut['col']:] if WIDE else w['col'][:cut['col']]; head['mark'] = {k: v for k, v in w['mark'].items() if (k not in cut['mark'] and k not in ('steam', 'huts')) == WIDE}; head['stack'] = json.load(open(os.path.dirname(W) + '/tex/pack/stack.json')); head['uvk'], head['emk'] = UVK, EMK
j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(out), 9, mtime=0); open(OUT + f"/world{'2' if WIDE else ''}{'_m' if SMALL else ''}.bin", 'wb').write(z); print(' '.join(f'{n}:{v // 1024}' for n, v in sorted(SIZES.items(), key=lambda q: -q[1]))); print('world', round(len(z) / 1e6, 2), 'MB; all', round(sum(os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT) if os.path.isfile(OUT + '/' + f)) / 1e6, 1))
