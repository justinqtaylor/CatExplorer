"""python -I -B big.py <folder of the downloads> [names]: more of the large animals of src/levels/beach/dive/data: the dolphin, the green turtle and the grouper out of models, the eagle ray and the nurse shark made here from nothing but numbers.
Uses make.py beside it. The downloads: <first 8 letters of the uid>/m.glb from Objaverse. Sources and licenses: src/levels/beach/dive/data/LICENSE.txt."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make import *; import make
from make import beast, covered, plain, ob, smooth01, link, center, lum
BIG = {}
def thing(f): BIG[f.__name__] = f; return f
lerp = lambda a, b, t: a + (b - a) * t
ss = lambda a, b, x: smooth01((x - a) / (b - a))
def table(rows):
    """Smooth numbers between a few given ones: rows of (where, value, value ...)."""
    from scipy.interpolate import PchipInterpolator; a = np.array(rows, float); a = a[np.argsort(a[:, 0])]; f = PchipInterpolator(a[:, 0], a[:, 1:]); return lambda x: np.moveaxis(f(np.clip(x, a[0, 0], a[-1, 0])), -1, 0)
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def shape(f, lo, hi, d):
    """The skin of a body: where f(x, y, z), a distance, is zero. d: how fine."""
    sys.path.append(os.path.join(bpy.utils.resource_path('LOCAL'), 'python/lib/site-packages')); import openvdb; n = [int(np.ceil((b - a) / d)) for a, b in zip(lo, hi)]; g = np.empty(n, np.float32); y, z = np.meshgrid(lo[1] + np.arange(n[1]) * d, lo[2] + np.arange(n[2]) * d, indexing='ij')
    for i in range(n[0]): g[i] = f(np.full_like(y, lo[0] + i * d), y, z)
    v = openvdb.FloatGrid(float(4 * d)); v.copyFromArray(np.clip(g, -4 * d, 4 * d)); p, t, q = v.convertToPolygons(isovalue=0., adaptivity=0.); p = p * d + np.array(lo); F = [tuple(k[::-1]) for k in t] + [tuple(k[::-1]) for k in q]; o = link('skin', p, F); weld(o, d * .02); pick(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); print('skin', len(p), box(o)); return o
def fin(x, y, z, at, span, chord, lead, trail, thick, wide):
    """A fin like a wing. at: the middle of its root, span and chord: which way it goes out and which way is forward, lead and trail: where its edges are for 0 to 1 out, thick: half of its thickness, wide: how far out it goes."""
    s_, c_ = (np.array(k, float) / np.linalg.norm(k) for k in (span, chord)); n_ = np.cross(s_, c_); d = (x - at[0], y - at[1], z - at[2]); dot = lambda k: d[0] * k[0] + d[1] * k[1] + d[2] * k[2]; s, c, n = dot(s_) / wide, dot(c_), dot(n_); t = np.clip(s, 0, 1); a, b = lead(t)[0], trail(t)[0]; u = np.clip((a - c) / np.maximum(a - b, 1e-3), 0, 1)
    h = thick(t)[0] * np.maximum(2.6 * np.sqrt(u) * (1 - u) ** .9, .0); side = np.maximum(np.maximum(c - a, b - c), np.maximum(s - 1, -s - .3) * wide); return np.where(side > 0, np.hypot(side, np.maximum(np.abs(n) - h, 0)) + .0, np.maximum(np.abs(n) - h, side * .6)) - .0035
def sheet(name, hi, n, paint, size=1024, nsize=512, cage=.01, q=(58, 52), ao=.3, shade=.5, rough=.7, extra=None):
    """Like scan() in make.py, but the color comes from paint(places, normals, baked): of every dot on the sheet, where on the animal it is."""
    lods = [plain(reduce(copy(hi), n[0]))]; [lods.append(plain(reduce(copy(lods[-1]), k))) for k in n[1:]]; parts = [(0, .26, 1, .74), (0, 0, .68, .255), (.685, 0, .315, .255)]; P = None
    if not [m for m in hi.data.materials if m]: make.dye(hi, (.5, .5, .5))
    for i, (low, (x, y, sx, sy)) in enumerate(zip(lods, parts)):
        unwrap(low, .003 if i == 0 else .012, 66 if i == 0 else 80); u = low.data.uv_layers.active.data; t = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', t); t = t.reshape(-1, 2) * [sx, sy] + [x, y]; u.foreach_set('uv', t.astype(np.float32).ravel())
        for k in lods: k.hide_render = k is not low
        p = bake(hi, low, size, cage * (1, 2, 4)[i], samples=8, aod=ao); full = covered(low, size); s = bpy.context.scene; im = bpy.data.images.new('where', size, size, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; tn = low.data.materials[0].node_tree; tn.nodes.active.image = im; pick(low); s.render.bake.use_selected_to_active = False; s.cycles.samples = 1; bpy.ops.object.bake(type='POSITION'); w = grab(im)[..., :3].copy(); bpy.ops.object.bake(type='NORMAL', normal_space='OBJECT'); nn = grab(im)[..., :3] * 2 - 1; bpy.data.images.remove(im)
        p['c'] = paint(w, nn, p).astype(np.float32)
        if P is None: P = p; F = full
        else: new = full & ~F; F |= new; [P[k].__setitem__(new, p[k][new]) for k in ('c', 'r', 'n', 'ao')]
    far = nd.distance_transform_edt(~F, return_distances=False, return_indices=True); P['c'] = P['c'][far[0], far[1]]; P['n'][~F] = [.5, .5, 1]; P['ao'] = P['ao'][far[0], far[1]]; P['r'] = np.full(F.shape, rough, np.float32) if np.isscalar(rough) else P['r']; save(name, lods, P, size, nsize, q=q, shade=shade, extra=extra)
def cloud(p, k, seed=0):
    """Soft noise, -1 to 1, in space. k: how fine."""
    q = p * k + seed * 17.3; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): h = np.sin((i[..., 0] + a) * 127.1 + (i[..., 1] + b) * 311.7 + (i[..., 2] + c) * 74.7) * 43758.5453; r = r + (h - np.floor(h)) * np.abs(1 - a - f[..., 0]) * np.abs(1 - b - f[..., 1]) * np.abs(1 - c - f[..., 2])
    return r * 2 - 1
@thing
def dolphin():
    """A bottlenose dolphin. Its eyes, two balls stuck on, stay."""
    o = load(ob('ece0cd54')); turn(o, z=-90); weld(o, 1e-3); beast('dolphin', o, 2.6, [9000, 2400, 600], cage=.006, ao=.2, q=(62, 52), shade=.35)
@thing
def grouper():
    o = load(ob('69df7327')); turn(o, z=90); beast('grouper', o, .95, [3744, 1000], keep=True, tone=lambda c: c * [.9, .92, .82])
@thing
def green():
    """A green turtle, a sculpture without colors. What lies deep between the plates is pale, what stands out is brown, the belly is the color of cream."""
    from scipy.sparse import coo_matrix; o = load(ob('6ec6be4b')); weld(o, 1e-4); turn(o, z=180); a, b = box(o); scale(o, 1.15 / (b - a)[1]); center(o); plain(o); v = verts(o); m = o.data; e = np.empty(len(m.edges) * 2, np.int32); m.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); N = np.empty(len(v) * 3, np.float32); m.vertices.foreach_get('normal', N); N = N.reshape(-1, 3)
    i, j = np.concatenate([e[:, 0], e[:, 1]]), np.concatenate([e[:, 1], e[:, 0]]); A = coo_matrix((np.ones(len(i)), (i, j)), shape=(len(v),) * 2).tocsr(); dg = np.maximum(np.asarray(A.sum(1)).ravel(), 1); s = v.astype(np.float64)
    for _ in range(40): s = (A @ s) / dg[:, None]
    k = ((v - s) * N).sum(1); k = np.clip(k / np.percentile(np.abs(k), 90) * .5 + .5, 0, 1); c = m.color_attributes.new('deep', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.stack([k, k, k, np.ones_like(k)], 1).astype(np.float32).ravel()); m.materials.clear(); mt = bpy.data.materials.new('deep'); mt.use_nodes = True; t = mt.node_tree; at = t.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'deep'; t.links.new(at.outputs[0], t.nodes['Principled BSDF'].inputs['Base Color']); m.materials.append(mt); print('deep', k.mean())
    def paint(p, n, b):
        d = b['c'][..., 0]; x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; f = lambda *c: np.array(c); shell = ss(1.06, .98, np.hypot(x / .315, (y + .055) / .40)) * ss(-.05, .02, z); g = cloud(p, 9)[..., None]; fine = cloud(p * [1, .35, 1], 60, 2)[..., None]; w = ss(.34, .56, d)[..., None]
        back = lerp(f(.20, .17, .085), f(.085, .060, .026), np.clip(.5 + .5 * g + .45 * fine, 0, 1)); back = lerp(f(.27, .25, .15), back, w); skin_ = lerp(f(.50, .45, .29), f(.115, .088, .046), ss(.38, .60, d)[..., None]) * (1 + .18 * g); belly = f(.58, .52, .34) * (1 + .06 * g); c = lerp(skin_, back, shell[..., None]); return np.clip(lerp(c, belly, (ss(-.15, -.6, n[..., 2]) * ss(.45, .25, x))[..., None]), .01, 1)
    sheet('green', o, [11000, 2600, 600], paint, cage=.006, ao=.15, q=(60, 54))
@thing
def eagleray():
    """A spotted eagle ray, 1.9 m from tip to tip: two wings, a head with a flat bill, and a whip of a tail."""
    R = .95; lead = table([(0, .40), (.12, .375), (.25, .30), (.45, .185), (.65, .075), (.82, -.03), (.93, -.115), (1, -.20)]); trail = table([(0, -.44), (.12, -.425), (.22, -.37), (.35, -.29), (.5, -.245), (.7, -.222), (.88, -.215), (1, -.225)]); thick = table([(0, .085), (.15, .062), (.3, .038), (.55, .018), (.8, .008), (1, .003)]); one = lambda v: (lambda t: np.array([np.full_like(t, v)]))
    ell = lambda x, y, z, c, r: (np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2) - 1) * min(r)
    def f(x, y, z):
        x = np.abs(x); d = fin(x, y, z, (0, 0, 0), (1, 0, 0), (0, 1, 0), lead, trail, thick, R); d = smin(d, ell(x, y, z, (0, -.02, .004), (.15, .47, .092)), .05); d = smin(d, ell(x, y, z, (0, .44, .012), (.112, .15, .078)), .05); d = smin(d, ell(x, y, z, (0, .575, -.012), (.072, .085, .026)), .04); d = smin(d, ell(x, y, z, (.102, .47, .018), (.018, .03, .022)), .02)
        d = smin(d, fin(x, y, z, (.03, -.40, -.004), (.42, -1, 0), (1, .42, 0), table([(0, .055), (.5, .05), (1, .012)]), table([(0, -.05), (.5, -.045), (1, -.02)]), table([(0, .012), (1, .004)]), .19), .02); d = smin(d, fin(x, y, z, (0, -.50, .018), (0, -.55, 1), (0, 1, .55), table([(0, .035), (1, .0)]), table([(0, -.035), (1, -.03)]), table([(0, .008), (1, .003)]), .075), .012); t = np.clip((-.42 - y) / .30, 0, 1); return smin(d, np.maximum(np.hypot(x, z - .004) - lerp(.028, .0115, t), np.maximum(y + .40, -.74 - y)), .02)
    o = shape(f, (-1, -.78, -.13), (1, .70, .13), .0065); k = [plain(o)]; vs = []; fs = []; n = 40
    for i in range(n + 1): t = i / n; r = lerp(.0118, .0022, t ** .8); y = lerp(-.70, -2.35, t); vs += [(np.cos(a) * r, y, .004 + np.sin(a) * r) for a in np.arange(6) / 6 * 2 * np.pi]; fs += [(i * 6 + j, i * 6 + (j + 1) % 6, i * 6 + 6 + (j + 1) % 6, i * 6 + 6 + j) for j in range(6)] if i < n else []
    # The spots lie on a loose grid, smaller toward the head, as rings on the wings
    r = np.random.default_rng(5); S = []
    for _ in range(9000):
        x, y = r.uniform(-R, R), r.uniform(-.47, .6); w = (.011 + .010 * min(1, abs(x) / .6) + .004 * r.random()) * (.62 if y > .33 else 1); t = abs(x) / R
        if y > lead(np.array([t]))[0][0] - .012 and y < .40 and abs(x) > .1 or y < trail(np.array([t]))[0][0] + .015: continue
        if all((x - a) ** 2 + (y - b) ** 2 > (w + c + .013) ** 2 for a, b, c, _ in S): S.append((x, y, w, r.random()))
    print('spots', len(S)); S = np.array(S); from scipy.spatial import cKDTree; T = cKDTree(S[:, :2])
    def paint(p, nn, b):
        q = p[..., :2].reshape(-1, 2); q = q + .004 * np.stack([cloud(p, 45, 1).ravel(), cloud(p, 45, 2).ravel()], 1); d, i = T.query(q); w = S[i, 2]; ring = (S[i, 3] > .35) & (np.abs(S[i, 0]) > .22); s = ss(1.1, .86, d / w) * np.where(ring, .35 + .65 * ss(.30, .62, d / w), 1); s = s.reshape(p.shape[:2]) * (p[..., 1] > -.5); g = cloud(p, 7)[..., None]; top = np.array([.030, .040, .052]) * (1.1 + .5 * g); head = ss(.50, .66, p[..., 1])[..., None]; top = lerp(top, np.array([.22, .20, .17]), head * .6); c = lerp(top, np.array([.62, .66, .66]), (s * .92)[..., None])
        under = (ss(.12, -.25, nn[..., 2]) * (p[..., 1] > -.56))[..., None]; c = lerp(c, np.array([.70, .72, .70]) * (1 + .05 * g), under); e = np.sqrt(((np.abs(p[..., 0]) - .119) / .016) ** 2 + ((p[..., 1] - .476) / .015) ** 2 + ((p[..., 2] - .021) / .013) ** 2)[..., None]; return np.where(e < 1, np.array([.004, .004, .006]), lerp(np.array([.16, .15, .13]), c, ss(1.0, 1.5, e)))
    pick(o); tail = link('tail', vs, fs); plain(tail); body = o
    def joined(low): return low
    # The whip is too thin to be made coarser: it is added to every mesh as it is
    raw = globals()['reduce']
    def reduce_(q, m): u = raw(q, m); t = copy(tail); pick(t, u); bpy.ops.object.join(); return u if 'tailed' not in u else u
    lows = []; hi = copy(body); th = copy(tail); pick(th, hi); bpy.ops.object.join(); src = {'n': 0}
    def once(q, m):
        # from the body without the whip every time
        pick(q); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.object.mode_set(mode='OBJECT'); q.data = body.data.copy(); raw(q, m); t = copy(tail); t.data = tail.data.copy(); pick(t, q); bpy.ops.object.join(); return q
    globals()['reduce'] = once; sheet('eagleray', hi, [8000, 2200, 700], paint, size=2048, nsize=512, cage=.006, ao=.15, q=(56, 52), shade=.35); globals()['reduce'] = raw
@thing
def nurse():
    """A nurse shark, 2.4 m: a broad flat head with two barbels, two round fins far back on the back, and a long low tail."""
    B = table([(1.20, .012, .008, -.035), (1.17, .085, .035, -.03), (1.11, .135, .058, -.022), (1.0, .172, .082, -.012), (.85, .185, .105, 0), (.65, .178, .128, .01), (.4, .165, .142, .012), (.1, .145, .132, .006), (-.15, .118, .112, .0), (-.4, .082, .085, .004), (-.62, .052, .058, .012), (-.8, .032, .045, .03), (-1.0, .016, .034, .07), (-1.2, .004, .010, .115)])
    def f(x, y, z):
        x = np.abs(x); w, h, c = B(y); c = z - c; h = np.where(c < 0, h * .86, h); d = (np.sqrt((x / w) ** 2 + (np.abs(c) / h) ** 2) - 1) * np.minimum(w, h); d = np.maximum(d, np.maximum(y - 1.2, -1.2 - y)) * .9; L = lambda *r: table([(i / (len(r) - 1), k) for i, k in enumerate(r)])
        d = smin(d, fin(x, y, z, (.12, .60, -.045), (1, -.48, -.26), (.48, 1, 0), L(.13, .125, .105, .06, -.03), L(-.12, -.135, -.135, -.12, -.075), L(.024, .016, .010, .006, .003), .36), .03); d = smin(d, fin(x, y, z, (.06, -.10, -.06), (1, -.55, -.35), (.55, 1, 0), L(.09, .08, .05, -.01), L(-.08, -.085, -.08, -.05), L(.014, .009, .006, .003), .17), .02)
        d = smin(d, fin(x, y, z, (0, -.08, .08), (0, -.62, 1), (0, 1, .0), L(.15, .125, .09, .03), L(-.11, -.10, -.085, -.05), L(.018, .012, .008, .004), .20), .02); d = smin(d, fin(x, y, z, (0, -.42, .06), (0, -.62, 1), (0, 1, .0), L(.11, .09, .065, .02), L(-.08, -.075, -.065, -.04), L(.014, .010, .007, .003), .145), .02); d = smin(d, fin(x, y, z, (0, -.52, -.03), (0, -.75, -1), (0, 1, 0), L(.07, .055, .03, 0), L(-.06, -.055, -.05, -.03), L(.010, .007, .005, .003), .11), .015)
        # The tail: a long low blade, with a notch near its tip
        t = np.clip((-.66 - y) / .54, 0, 1); ax = .012 + .10 * t; hi_, lo_ = table([(0, .03), (.3, .075), (.6, .085), (.85, .08), (.97, .05), (1, .02)])(t)[0], table([(0, .03), (.25, .085), (.45, .10), (.68, .075), (.76, .05), (.86, .085), (.97, .06), (1, .02)])(t)[0]; q = z - ax; e = np.maximum(np.where(q > 0, q - hi_, -q - lo_), np.maximum(y + .66, -1.2 - y)); th = .010 * np.clip(1 - np.abs(q) / .12, .25, 1); d = smin(d, np.maximum(e, np.abs(x) - th), .018)
        b = np.clip((1.135 - y) / .05, 0, 1); d = smin(d, np.hypot(np.hypot(x - .042, z + .075 + .03 * 0), np.maximum(np.abs(y - 1.145) - .008, 0)) - .0085, .012); return smin(d, np.maximum(np.hypot(x - .045, y - 1.15 + .25 * (z + .07)) - .0055, np.maximum(z + .05, -.125 - z)), .008)
    o = shape(f, (-.56, -1.26, -.26), (.56, 1.26, .34), .0075); plain(o)
    def paint(p, n, b):
        g = cloud(p, 5)[..., None]; h = cloud(p, 26, 3)[..., None]; fine = cloud(p, 95, 4)[..., None]; x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; c = np.array([.190, .135, .078]) * (1 + .16 * g + .10 * h + .12 * fine); c = lerp(c, np.array([.46, .38, .27]) * (1 + .05 * g), ss(.1, -.75, n[..., 2])[..., None]); e = np.hypot(np.hypot((y - 1.035) / .011, (z - .020) / .009), np.maximum(.10 - x, 0) * 40)[..., None]; c = np.where(e < 1, np.array([.012, .011, .010]), lerp(np.array([.33, .26, .16]), c, ss(1., 1.7, e)))
        for k in range(5): s = y - .80 + k * .036 + .14 * (z - .0) * 0; c = c * (1 - .62 * (ss(.0045, .002, np.abs(s)) * ss(-.06, -.04, z) * ss(.055, .035, z) * (x > .1)))[..., None]
        return np.clip(c, .004, 1)
    sheet('nurse', o, [8000, 2200, 600], paint, cage=.007, ao=.2, q=(58, 50), shade=.5)
if __name__ == '__main__':
    for n in sys.argv[2:] or BIG: fresh(); print('===', n, flush=True); BIG[n]()
