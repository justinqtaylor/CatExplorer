"""From clay to a file for the game: a light mesh, its simpler twin for the distance, bones, hair, and the pictures that hold everything the light mesh cannot.
python -I bake.py <animal> <out folder> <work folder> [-g: no pictures]"""
import gzip, importlib, json, os, struct, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from numba import njit, prange
import clay
from clay import grads, many, settle, unit

T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:6.1f}', *a, flush=True)


# ---- Light mesh -----------------------------------------------------------------------------------------------

def biggest(P, F):
    """Only the body: crumbs in the hollows go away."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 3]]]); n, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P), len(P))), directed=False); k = np.bincount(l[F[:, 0]]).argmax(); keep = l == k; at = np.cumsum(keep) - 1; F = F[keep[F[:, 0]]]; return P[keep], at[F]


def thin(P, F, want, dense):
    """Fewer triangles, most of them kept where `dense` (0..1 per point) is high. The cut through the middle stays where it is."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], F.tolist())
    me.update(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    n = len(me.vertices); V = np.empty(n * 3, np.float32); me.vertices.foreach_get('co', V); V = V.reshape(-1, 3); w = dense(V); g = o.vertex_groups.new(name='d')
    for q in range(11): i = np.nonzero(np.round(w * 10) == q)[0]; len(i) and g.add(i.tolist(), 1 - q / 11, 'REPLACE')  # at 0 it would keep every point
    m = o.modifiers.new('d', 'DECIMATE'); m.vertex_group = 'd'; m.use_collapse_triangulate = True; k = 1e9; f = 1.4
    for _ in range(14):  # strong weights stop early or eat up everything else, so ask again, then with weaker ones
        m.ratio = min(1, want / len(me.polygons)) if k > want * 1.5 else m.ratio * max(.7, want / k); m.vertex_group_factor = f; dg = bpy.context.evaluated_depsgraph_get(); eo = o.evaluated_get(dg); ev = eo.to_mesh(); k = len(ev.polygons)
        C = np.empty(k * 3, np.float32); ev.polygons.foreach_get('center', C); plain = (dense(C.reshape(-1, 3)) < .1).mean(); say('light', round(m.ratio, 4), f, k, f'{plain:.2f}')
        if plain < .36 or k > want * 1.5: f *= .4; k = 1e9
        elif k < want * 1.06: break
    n = len(ev.vertices); V = np.empty(n * 3, np.float32); ev.vertices.foreach_get('co', V); L = np.empty(len(ev.loops), np.int32); ev.loops.foreach_get('vertex_index', L); V = V.reshape(-1, 3).astype(float); L = L.reshape(-1, 3)
    return V, L


def rim(F):
    """The points along the open edge: the middle of the animal."""
    e = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1); u, n = np.unique(e, axis=0, return_counts=True); return np.unique(u[n == 1])


def unwrap(P, F, zoom, margin):
    """Cuts the skin into pieces and lays them flat. zoom: how much larger each point's surroundings are drawn."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(zoom(P).tolist(), [], F.tolist()); me.update(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=np.radians(62), island_margin=0, area_weight=.4, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, rotate_method='ANY', scale=True, margin_method='FRACTION', margin=margin, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    u = np.empty(len(me.loops) * 2, np.float32); o.data.uv_layers[0].data.foreach_get('uv', u); return u.reshape(-1, 3, 2)


def split(F, uv, *per):
    """One point for every different place in the picture."""
    k = np.concatenate([F.reshape(-1, 1), np.round(uv.reshape(-1, 2) * 16384)], 1).astype(np.int64); _, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); src = F.reshape(-1)[first]; return inv.reshape(-1, 3), uv.reshape(-1, 2)[first], src


def smooth_normals(P, F, group=None):
    n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P)
    for i in range(3): np.add.at(N, F[:, i], n)
    return N / (np.linalg.norm(N, axis=1)[:, None] + 1e-12)


# ---- Pictures -------------------------------------------------------------------------------------------------

@njit(cache=True)
def draw(F, UV, S):
    """Which triangle covers each point of the picture, and where in it."""
    tri = np.full((S, S), -1, np.int32); bar = np.zeros((S, S, 2), np.float32)
    for f in range(len(F)):
        a = UV[f, 0] * S - .5; b = UV[f, 1] * S - .5; c = UV[f, 2] * S - .5; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9: continue
        for y in range(max(0, int(np.floor(min(a[1], b[1], c[1])))), min(S - 1, int(np.ceil(max(a[1], b[1], c[1])))) + 1):
            for x in range(max(0, int(np.floor(min(a[0], b[0], c[0])))), min(S - 1, int(np.ceil(max(a[0], b[0], c[0])))) + 1):
                u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / d; v = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / d
                if u >= -1e-4 and v >= -1e-4 and u + v <= 1.0001: tri[y, x] = f; bar[y, x, 0] = u; bar[y, x, 1] = v
    return tri, bar


def bleed(img, have, n=24):
    """The colour at an edge runs on beyond it, so that no seam shows from far away."""
    from scipy.ndimage import distance_transform_edt
    d, i = distance_transform_edt(~have, return_indices=True); near = d <= n; out = img.copy(); out[near] = img[i[0][near], i[1][near]]; far = ~near; out[far] = img[have].mean(0); return out


def pictures(A, P, N, F, UV, part, info, pack, S, flow):
    """Every point of the picture: its place on the light mesh, the place on the clay below it, and there the shape, the hair and the colour."""
    tri, bar = draw(F, UV, S); have = tri >= 0; f = tri[have]; b = np.stack([1 - bar[have].sum(1), bar[have][:, 0], bar[have][:, 1]], 1); say('covered', round(have.mean() * 100), '%'); at = lambda Q: (Q[F[f]] * b[:, :, None]).sum(1)
    p = at(P); n = at(N); n /= np.linalg.norm(n, axis=1)[:, None]; k = part[f]; d = at(flow); q = p.copy(); hn = n.copy(); s = k == 0
    q[s] = settle(p[s], pack, 4); far = np.linalg.norm(q - p, axis=1) > .02; q[far] = p[far]; hn[s] = grads(q[s], pack, .0009); hn[far] = n[far]; d -= hn * (d * hn).sum(1)[:, None]; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; say('laid on the clay', len(p))
    i = at(info); ctx = dict(p=q, n=hn, d=d, part=k, info=i, len=len(p)); H, rgb, extra = A.paint(ctx); say('painted')
    # Slope of the hair, from its height a step to the side and a step along
    t = d; w = np.cross(hn, t); e = .0007; H1 = A.height({**ctx, 'p': q + t * e}); H2 = A.height({**ctx, 'p': q + w * e}); gn = hn - t * ((H1 - H) / e)[:, None] - w * ((H2 - H) / e)[:, None]; gn /= np.linalg.norm(gn, axis=1)[:, None]
    # As the game will turn it back: steepest ways along the picture, square to the normal of the light mesh
    a, c, g = P[F[f, 0]], P[F[f, 1]], P[F[f, 2]]; ua, uc, ug = UV[f, 0], UV[f, 1], UV[f, 2]; q0 = c - a; q1 = g - a; s0 = uc - ua; s1 = ug - ua; geo = np.cross(q0, q1); flip = np.sign((geo * n).sum(1))[:, None]
    det = np.sign(s0[:, 0] * s1[:, 1] - s0[:, 1] * s1[:, 0])[:, None]; q1p = np.cross(q1, n); q0p = np.cross(n, q0); T = (q1p * s0[:, :1] + q0p * s1[:, :1]) * flip; B = (q1p * s0[:, 1:] + q0p * s1[:, 1:]) * flip; m = np.sqrt(np.maximum((T * T).sum(1), (B * B).sum(1)))[:, None] + 1e-20; T /= m; B /= m
    M = np.stack([T, B, n], 2); x = np.linalg.solve(M + np.eye(3) * 1e-7, gn[:, :, None])[:, :, 0]; x /= np.linalg.norm(x, axis=1)[:, None]; x[x[:, 2] < .15, 2] = .15; x /= np.linalg.norm(x, axis=1)[:, None]
    # How much of the sky each spot sees
    ao = np.ones(len(p)); 
    if s.any():
        o = np.zeros(s.sum()); W = 0
        for r in (.006, .014, .03, .06, .11): v = many(q[s] + hn[s] * r, pack) / r; o += np.clip(v, 0, 1) * r ** .15; W += r ** .15
        ao[s] = np.clip(o / W, 0, 1) ** .9
    ao *= extra[:, 1]
    def pic(cols, name):  # the fourth number never gets near zero, or a browser may forget the other three
        import cv2
        I = np.zeros((S, S, cols.shape[1]), np.float32); I[have] = cols; I = bleed(I, have); I = np.clip(I * 255 + .5, 0, 255).astype(np.uint8); I[:, :, 3] = 102 + I[:, :, 3] * .6; I = I[:, :, [2, 1, 0, 3]]; cv2.imwrite(name, I)
    return pic, x, ao, rgb, extra


def half(c, h): return (np.concatenate([c, c * [-1, 1, 1]]), np.concatenate([h, h[:, ::-1] + len(c)]))


# ---- Bones ----------------------------------------------------------------------------------------------------

def rig(P, F, part, A):
    """Which bones move each point: the nearest ones, then smoothed over the skin. The middle belongs to both sides alike."""
    names = list(A.BONES); reach = A.REACH; d = np.full((len(P), len(names)), 9.)
    for n, a, b, r, *_ in reach:
        for m in ((n, 1), (n.translate(str.maketrans('l', 'r')) if n[:2] in ('fl', 'bl', 'el') else n, -1)):
            if m[1] < 0 and m[0] == n: continue
            a1, b1 = np.array(a, float) * [m[1], 1, 1], np.array(b, float) * [m[1], 1, 1]; t = np.clip(((P - a1) @ (b1 - a1)) / max(1e-9, ((b1 - a1) ** 2).sum()), 0, 1); j = names.index(m[0]); d[:, j] = np.minimum(d[:, j], np.linalg.norm(P - a1 - (b1 - a1) * t[:, None], axis=1) - r)
    w = np.exp(-(d - d.min(1)[:, None]) / A.SOFT)
    for k, bone in A.FIXED.items(): w[part == k] = 0; w[part == k, names.index(bone)] = 1
    w /= w.sum(1)[:, None]; from scipy.sparse import coo_matrix; e = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); M = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P), len(P))).tocsr(); M = M.multiply(1 / np.maximum(1, M.sum(1))).tocsr(); keep = part > 0
    for _ in range(A.SMOOTH): v = .5 * w + .5 * (M @ w); v[keep] = w[keep]; w = v
    if hasattr(A, 'rig_more'): w = A.rig_more(P, w)
    mid = np.abs(P[:, 0]) < 1e-5; other = [names.index(n.translate(str.maketrans('lr', 'rl')) if n[:2] in ('fl', 'bl', 'el', 'fr', 'br', 'er') else n) for n in names]; w[mid] = (w[mid] + w[mid][:, other]) / 2; return w, other


def pack4(w):
    i = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, i, 1); v /= v.sum(1)[:, None]; q = np.round(v * 255).astype(int); q[:, 0] += 255 - q.sum(1); return i.astype(np.uint8), q.astype(np.uint8)


# ---- All together ---------------------------------------------------------------------------------------------

def main(name, out, work, pics=True):
    A = importlib.import_module(name.split(':')[0]); A = A.kind(name.split(':')[1]) if ':' in name else A; name = A.NAME; os.makedirs(work, exist_ok=True); c = A.build(); lo, hi = A.BOX; P, Q, pack = clay.mesh(c, lo, hi, A.VOXEL); say('clay', len(Q)); Q = Q[(P[Q][:, :, 0] > -.3 * A.VOXEL).all(1)]; P[np.abs(P[:, 0]) < .3 * A.VOXEL, 0] = 0; P, Q = biggest(P, Q)  # the middle of the grid lies on the middle of the animal
    F = np.concatenate([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]); V, F = thin(P, F, A.TRIS[0], A.dense); mid = np.abs(V[:, 0]) < 2e-4; V[~mid] = settle(V[~mid], pack, 3); V[mid, 0] = 0; V[rim(F), 0] *= (V[rim(F), 0] > .02); V[:, 0] = np.maximum(V[:, 0], 0); say('light mesh', len(V), len(F))
    # Ears, horns and the like join in
    P = [V]; FF = [F]; part = [np.zeros(len(V), int)]; info = [np.zeros((len(V), 3))]
    for k, p, f, i in A.parts(): f = clay.outward(p, f); f = np.concatenate([f[:, [0, 1, 2]], f[:, [0, 2, 3]]]); FF.append(f + sum(map(len, P))); P.append(p); part.append(np.full(len(p), k)); info.append(i)
    P = np.concatenate(P); F = np.concatenate(FF); part = np.concatenate(part); info = np.concatenate(info); ar = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1); F = F[ar > 1e-10]; uv = unwrap(P, F, A.zoom, A.MARGIN); say('unwrapped')
    N = smooth_normals(P, F); w, other = rig(P, F, part, A); flow = A.flow(P, N, w, part, info); flow -= N * (flow * N).sum(1)[:, None]; flow /= np.linalg.norm(flow, axis=1)[:, None] + 1e-9
    mid = (np.abs(P[:, 0]) < 1e-5) & (part == 0); N[mid, 0] = 0; N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12; flow[mid, 0] = 0
    odd = (np.linalg.norm(N, axis=1) < .5) & (part == 0); N[odd] = grads(P[odd], pack) if odd.any() else 0; odd = np.linalg.norm(flow, axis=1) < .5; flow[odd] = np.where(np.abs(N[odd][:, 2:]) > .9, [0, 1, 0], [0, 0, -1]); flow -= N * (flow * N).sum(1)[:, None]; flow /= np.linalg.norm(flow, axis=1)[:, None] + 1e-9
    # The simpler one, cut from the same picture
    coarse = simpler(P, F, uv, part, A.TRIS[1]); say('far mesh', len(coarse[1]))
    fur = A.fur(P, N, w, part, info); 
    if pics:
        S = A.PICTURE; pic, x, ao, rgb, extra = pictures(A, P, N, F, uv, F_part(F, part), info, pack, S, flow); pic(np.concatenate([x[:, :2] * .5 + .5, extra[:, :1], ao[:, None]], 1), f'{work}/{name}_n.png'); pic(rgb, f'{work}/{name}_c.png'); say('pictures')
    open_ = np.ones(len(P)); s = part == 0; o = np.zeros(s.sum())
    for r in (.012, .03, .07): o += np.clip(many(P[s] + N[s] * r, pack) / r, 0, 1) / 3
    open_[s] = o; write(f'{work}/{name}.bin', A, [(P, F, uv, N, w, flow, fur, open_), lod(P, N, w, flow, fur, open_, coarse)], other, locks(A.locks(), P, w, part) if hasattr(A, 'locks') else None); say('done', os.path.getsize(f'{work}/{name}.bin') // 1024, 'KB')


def F_part(F, part): return part[F[:, 0]]


def simpler(P, F, uv, part, want):
    """Far away: fewer triangles of the same skin. The points along the cuts of the picture hold their place well enough."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(P.tolist(), [], F.tolist()); l = me.uv_layers.new(name='u'); l.data.foreach_set('uv', uv.reshape(-1).astype(np.float32)); me.update(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = want / len(F); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); eo = o.evaluated_get(dg); ev = eo.to_mesh()
    V = np.empty(len(ev.vertices) * 3, np.float32); ev.vertices.foreach_get('co', V); L = np.empty(len(ev.loops), np.int32); ev.loops.foreach_get('vertex_index', L); u = np.empty(len(ev.loops) * 2, np.float32); ev.uv_layers[0].data.foreach_get('uv', u); V = V.reshape(-1, 3).astype(float); V[np.abs(V[:, 0]) < 3e-3, 0] = 0; return V, L.reshape(-1, 3), u.reshape(-1, 3, 2)


def lod(P, N, w, flow, fur, open_, coarse):
    from scipy.spatial import cKDTree
    V, F, uv = coarse; i = cKDTree(P).query(V)[1]; n = smooth_normals(V, F); mid = V[:, 0] == 0; n[mid, 0] = 0; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; odd = np.linalg.norm(n, axis=1) < .5; n[odd] = N[i][odd]; return V, F, uv, n, w[i], flow[i], fur[i], open_[i]


def locks(L, P, w, part):
    """All the long hair in one mesh."""
    from scipy.spatial import cKDTree
    t = cKDTree(P[part == 0]); W = w[part == 0]; names = None; n = 0; F = []; K = []
    for l in L: K.append((l, len(l['P']))); F.append(l['F'] + n); n += len(l['P'])
    return dict(P=np.concatenate([l['P'] for l in L]), N=np.concatenate([l['N'] for l in L]), D=np.concatenate([l['D'] for l in L]), uv=np.concatenate([l['uv'] for l in L]), F=np.concatenate(F), tone=np.concatenate([np.full(k, l['tone']) for l, k in K]), W=[(l['bone'], W[t.query(l['root'] * [np.sign(l['root'][0]) or 1, 1, 1])[1]], l['root'][0] < 0, k) for l, k in K])


def write(path, A, levels, other, hair=None):
    """Both sides, as plain numbers. A short note in front says where everything lies."""
    chunks = []; note = {'bones': A.BONES, 'eye': A.EYES, 'levels': []}; at = 0
    def put(a, kind):
        nonlocal at
        b = a.tobytes(); r = {'at': at, 'n': int(a.size), 't': kind}; b += b'\0' * (-len(b) % 4); chunks.append(b); at += len(b); return r
    for P, F, uv, N, w, flow, fur, open_ in levels:
        G, u, src = split(F, uv); n = len(src); p = P[src]; box = np.abs(p).max(0); one = np.array([-1, 1, 1]); i1, w1 = pack4(w[src]); i2, w2 = pack4(w[src][:, other]); q = lambda a, s: np.clip(np.round(a * s), -s, s)
        pos = np.concatenate([p, p * one]) / box; nor = np.concatenate([N[src], N[src] * one]); lay = np.concatenate([flow[src], flow[src] * one]); f = np.concatenate([fur[src]] * 2); o = np.concatenate([open_[src]] * 2); idx = np.concatenate([G, G[:, ::-1] + n]).astype(np.uint16 if 2 * n < 65536 else np.uint32); pad = lambda a, b: np.concatenate([a, b[:, None]], 1)
        note['levels'].append({'count': 2 * n, 'box': box.tolist(), 'position': put(pad(q(pos, 32767), np.zeros(2 * n)).astype(np.int16), 'i16'), 'normal': put(pad(q(nor, 127), np.zeros(2 * n)).astype(np.int8), 'i8'), 'uv': put(np.concatenate([u, u]).clip(0, 1).__mul__(65535).round().astype(np.uint16), 'u16'), 'skinIndex': put(np.concatenate([i1, i2]), 'u8'), 'skinWeight': put(np.concatenate([w1, w2]), 'u8'), 'lay': put(pad(q(lay, 127), np.clip(f / .05, 0, 1) * 127).astype(np.int8), 'i8'), 'open': put(np.stack([o * 255, np.zeros(2 * n), np.zeros(2 * n), np.zeros(2 * n)], 1).astype(np.uint8), 'u8'), 'index': put(idx.reshape(-1), 'u16' if idx.dtype == np.uint16 else 'u32')}); say('points', 2 * n, 'triangles', len(idx))
    if hair:
        names = list(A.BONES); n = len(hair['P']); box = np.abs(hair['P']).max(0); W = np.concatenate([np.tile(np.eye(len(names))[names.index(b)] if b else (w[other] if right else w), (k, 1)) for b, w, right, k in hair['W']]); i1, w1 = pack4(W); pad = lambda a, b: np.concatenate([a, b[:, None]], 1); o = np.zeros(n)
        note['locks'] = {'count': n, 'box': box.tolist(), 'position': put(pad(q(hair['P'] / box, 32767), o).astype(np.int16), 'i16'), 'normal': put(pad(q(hair['N'], 127), o).astype(np.int8), 'i8'), 'uv': put((hair['uv'] * 65535).round().astype(np.uint16), 'u16'), 'skinIndex': put(i1, 'u8'), 'skinWeight': put(w1, 'u8'), 'lay': put(pad(q(hair['D'], 127), o).astype(np.int8), 'i8'), 'open': put(np.stack([hair['tone'] * 127, o, o, o], 1).clip(0, 255).astype(np.uint8), 'u8'), 'index': put(hair['F'].reshape(-1).astype(np.uint16), 'u16')}; say('locks', n, len(hair['F']))
    h = json.dumps(note, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = struct.pack('<I', len(h)) + h + b''.join(chunks); open(path, 'wb').write(gzip.compress(raw, 9, mtime=0))


def pack(name, out, work, small=1024, good=(62, 60)):
    """As small as they can be without it being seen."""
    import shutil
    from PIL import Image
    os.makedirs(out, exist_ok=True); shutil.copyfile(f'{work}/{name}.bin', f'{out}/{name}.bin'); Image.open(f'{work}/{name}_n.png').save(f'{out}/{name}_n.avif', quality=good[0], subsampling='4:4:4', speed=5); c = Image.open(f'{work}/{name}_c.png'); c.resize((small, small), Image.LANCZOS).save(f'{out}/{name}_c.avif', quality=good[1], subsampling='4:4:4', speed=5); say(*(f'{e} {os.path.getsize(f"{out}/{name}{e}") // 1024} KB' for e in ('.bin', '_n.avif', '_c.avif')))


if __name__ == '__main__': main(sys.argv[1], sys.argv[2], sys.argv[3], '-g' not in sys.argv); pack(sys.argv[1].split(':')[-1], sys.argv[2], sys.argv[3])
