"""python -I -B make.py <folder of the downloads> [names]: the corals, sponges and animals of src/levels/beach/dive/data. The downloads: <first 8 letters of the uid>/m.glb from Objaverse. Sources and licenses: src/levels/beach/dive/data/LICENSE.txt.
Works like tools/things/make.py and uses its pack.py."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../things'))
import pack; from pack import *
from scipy import ndimage as nd
pack.OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/levels/beach/dive/data')) + '/'
SRC = os.path.abspath(sys.argv[1]) + '/'; ob = lambda n: f'{SRC}{n}/m.glb'; ALL = {}
def thing(f): ALL[f.__name__] = f; return f
lum = lambda c: (c * [.3, .59, .11]).sum(-1, keepdims=True)
def even(target, k=1., s=1., lo=0.):
    """Takes the blue or green of the water out of a scan: brings its mean color to `target`."""
    def f(c): m = c[c.sum(-1) > .004].reshape(-1, 3).mean(0); c = c * (np.array(target) / np.maximum(m, 1e-3)) ** k; l = lum(c); return np.clip(l + (c - l) * s, lo, 1)
    return f
def center(o): a, b = box(o); return move(o, Matrix.Translation(-Vector((a + b) / 2)))
def plain(o):
    """Forgets the hard edges that come with some files: a coral is round everywhere."""
    pick(o); o.data.shade_smooth()
    if o.data.has_custom_normals: bpy.ops.mesh.customdata_custom_splitnormals_clear()
    for k in ('sharp_edge', 'sharp_face'):
        if k in o.data.attributes: o.data.attributes.remove(o.data.attributes[k])
    return o
def covered(o, size):
    """Where on the sheet the triangles of o are, and 5 dots around them."""
    from PIL import ImageDraw; m = o.data; m.calc_loop_triangles(); L = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get('loops', L); u = np.empty(len(m.loops) * 2, np.float32); m.uv_layers.active.data.foreach_get('uv', u); t = u.reshape(-1, 2)[L].reshape(-1, 6) * size; t[:, 1::2] = size - t[:, 1::2]
    im = Image.new('L', (size, size)); d = ImageDraw.Draw(im); [d.polygon(list(map(float, k)), fill=1, outline=1) for k in t]; return nd.binary_dilation(np.asarray(im) > 0, iterations=5)
def scan(name, o, n, size=1024, nsize=1024, cage=.02, tone=None, shade=.7, samples=8, ao=.3, extra=None, angle=66, q=(58, 52)):
    """The scan o as smaller and smaller meshes. Each has its own part of the one sheet, because a mesh made smaller on the sheet of a finer one runs over the gaps in it."""
    w = float((box(o)[1] - box(o)[0]).max()); plain(o); lods = [plain(reduce(weld(copy(o), w * 2e-5), n[0]))]
    for k in n[1:]: lods.append(plain(reduce(weld(copy(lods[-1]), w * 1e-4), k)))
    parts = {1: [(0, 0, 1, 1)], 2: [(0, .26, 1, .74), (0, 0, 1, .255)], 3: [(0, .26, 1, .74), (0, 0, .68, .255), (.685, 0, .315, .255)]}[len(n)]; P = None
    for i, (low, (x, y, sx, sy)) in enumerate(zip(lods, parts)):
        unwrap(low, .003 if i == 0 else .012, angle if i == 0 else 80); u = low.data.uv_layers.active.data; t = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', t); t = t.reshape(-1, 2) * [sx, sy] + [x, y]; u.foreach_set('uv', t.astype(np.float32).ravel())
        for k in lods: k.hide_render = k is not low
        p = bake(o, low, size, cage * (1 if i == 0 else 2 if i == 1 else 4), samples=samples, aod=ao); full = covered(low, size); p['c'] = p['c'][..., :3]
        if P is None: P = p; F = full
        else: new = full & ~F; F |= new; [P[k].__setitem__(new, p[k][new]) for k in ('c', 'r', 'n', 'ao')]
    gap = ~F | (P['c'].sum(-1) < 1e-4); c = P['c']; far = nd.distance_transform_edt(gap, return_distances=False, return_indices=True); P['c'] = c[far[0], far[1]]; P['r'][~F] = .8; P['n'][~F] = [.5, .5, 1]; P['ao'] = P['ao'][far[0], far[1]]
    print('sheet used', F.mean()); save(name, lods, P, size, nsize, q=q, shade=shade, tone=tone, extra=extra)
def rim(o, w, d):
    """Bends the edge of a piece of reef down, so that it always ends in the ground."""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.spatial import cKDTree
    weld(o, 1e-4); v = verts(o); m = o.data; n = len(m.loops); vi = np.empty(n, np.int32); m.loops.foreach_get('edge_index', vi); c = np.bincount(vi, minlength=len(m.edges)); e = np.empty(len(m.edges) * 2, np.int32); m.edges.foreach_get('vertices', e); e = e.reshape(-1, 2)[c == 1]
    g = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(v), len(v))), directed=False)[1]; l = np.bincount(g[e[:, 0]]).argmax(); r = np.unique(e[g[e[:, 0]] == l]); k = cKDTree(v[r, :2]).query(v[:, :2])[0]; t = 1 - np.clip(k / w, 0, 1); v[:, 2] -= d * t ** 1.7
    v[:, 2] -= np.percentile(v[k > w, 2], 30); setverts(o, v); print('rim', len(r), 'of', len(e)); return o
def disc(o, x, y, r, wob=.18):
    """Only what is round a place, with a ragged edge."""
    return cut(o, lambda c, n: np.hypot(c[:, 0] - x, c[:, 1] - y) > r * (1 + wob * np.sin(np.arctan2(c[:, 1] - y, c[:, 0] - x) * 5 + 1) * .6 + wob * np.sin(np.arctan2(c[:, 1] - y, c[:, 0] - x) * 9) * .4))
def at(o, x, y, z=0): return move(o, Matrix.Translation((-x, -y, -z)))
def low_at(o, r):
    """How high the ground is round the rim of what is in the middle."""
    v = verts(o); d = np.hypot(v[:, 0], v[:, 1]); s = v[(d > r * .8) & (d < r * 1.1)]; return float(np.median(s[:, 2]))
REEF = (.20, .17, .115)

@thing
def barrel(): o = load(ob('14302a1d')); disc(o, .459, -.758, .72); at(o, .459, -.758); at(o, 0, 0, low_at(o, .6)); scale(o, 1.25); scan('barrel', o, [7000, 1500, 260], tone=lambda c: even((.25, .16, .125), .9, 1.15)(c))
@thing
def reefa():
    o = load(ob('9bffdf55')); at(o, .07, -.72); cut(o, lambda c, n: (np.hypot(c[:, 0] - .185, c[:, 1] + .31) < .36) & (c[:, 2] > .02)); scale(o, 1.35); center(o); rim(o, .55, 1.); scan('reefa', o, [14000, 3000, 420], 2048, tone=even(REEF, .9, 1.15), q=(50, 50))
@thing
def reefb(): o = load(ob('14302a1d')); cut(o, lambda c, n: (c[:, 1] < -.34) | (c[:, 0] > 2.24)); scale(o, 1.25); center(o); rim(o, .55, 1.); scan('reefb', o, [14000, 3000, 420], 2048, tone=even(REEF, .9, 1.2), q=(50, 50))
@thing
def reefc(): o = load(ob('4df33551')); at(o, -.2, -1.0); cut(o, lambda c, n: (np.hypot(c[:, 0] - .1, c[:, 1] - .1) < 1.25) & (c[:, 2] > .2)); scale(o, .42); center(o); rim(o, .55, 1.); scan('reefc', o, [14000, 3000, 420], 2048, tone=even(REEF, .95, .9), q=(50, 50))
@thing
def elkhorn(): o = load(ob('ce0fdf05')); a, b = box(o); at(o, 0, -.9, a[2]); scale(o, .85); scan('elkhorn', o, [12000, 3200, 600], tone=even((.36, .24, .10), .8, 1.1), cage=.015, shade=.85)
@thing
def lettuce(): o = load(ob('52202eac')); center(o); scale(o, .42); scan('lettuce', o, [7000, 1500, 260], tone=even((.24, .15, .09), .9, 1.05), cage=.01)
@thing
def boulder(): o = load(ob('c0cd7232')); center(o); scale(o, .75); scan('boulder', o, [9000, 2000, 320], tone=even((.21, .17, .075), 1., 1.05), cage=.015, shade=.6)
@thing
def brain(S=1024, steps=7000):
    """A brain coral, drawn. Its ridges and valleys come out of two substances that spread and use each other up (Gray and Scott), worked out on the ball itself: the sheet is the ball seen from the top, laid flat without changing any area, and the spreading knows how it was stretched. So there is no seam, and every valley is as wide as the next."""
    r = np.random.default_rng(5); TH = np.radians(138); W = 2 * np.sin(TH / 2) * 1.03; y, x = np.mgrid[0:S, 0:S].astype(np.float32); x = (x + .5 - S / 2) / (S / 2) * W; y = -(y + .5 - S / 2) / (S / 2) * W
    R = np.hypot(x, y) + 1e-6; c = np.sqrt(np.clip(1 - (R / 2) ** 2, .55 ** 2, 1)); ex, ey = x / R, -y / R; gr, gt = c * c, 1 / (c * c); gxx = (gr * ex * ex + gt * ey * ey).astype(np.float32); gyy = (gr * ey * ey + gt * ex * ex).astype(np.float32); gxy = ((gr - gt) * ex * ey).astype(np.float32)
    hx = (gxx + np.roll(gxx, -1, 1)) / 2; hy = (gyy + np.roll(gyy, -1, 0)) / 2; k = gxy / 4
    def lap(a):
        f = hx * (np.roll(a, -1, 1) - a); g = hy * (np.roll(a, -1, 0) - a); m = k * (np.roll(a, -1, 0) - np.roll(a, 1, 0)); n = k * (np.roll(a, -1, 1) - np.roll(a, 1, 1)); return f - np.roll(f, 1, 1) + g - np.roll(g, 1, 0) + np.roll(m, -1, 1) - np.roll(m, 1, 1) + np.roll(n, -1, 0) - np.roll(n, 1, 0)
    u = np.ones((S, S), np.float32); v = np.zeros_like(u); spot = nd.gaussian_filter(r.standard_normal((S, S)).astype(np.float32), 3); on = spot > np.percentile(spot, 88); u[on] = .5; v[on] = .25; v += r.random((S, S), np.float32) * .02
    for i in range(steps): q = u * v * v; u += .100 * lap(u) - q + .037 * (1 - u); v += .050 * lap(v) + q - (.037 + .060) * v
    v = nd.gaussian_filter(v, .7); lo, hi = np.percentile(v[R < W * .9], [4, 96]); t = np.clip((v - lo) / (hi - lo), 0, 1); h = t * t * (3 - 2 * t)  # 1 on the ridges, 0 in the valleys
    def noise(s): a = nd.gaussian_filter(r.standard_normal((S, S)), s); return ((a - a.mean()) / a.std())[..., None]
    fine = noise(.8); H = nd.gaussian_filter(h, .6) * 3.1 + fine[..., 0] * .10; dx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / 2; dy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / 2; n = np.stack([-dx, dy, np.ones_like(H)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    col = np.array([.088, .066, .027]) * (1 - h[..., None]) + np.array([.330, .190, .072]) * h[..., None]; col = col * (1 + .13 * noise(60) + .10 * noise(14) + .07 * fine) * (1 + noise(70) * [.05, 0, -.06])
    # Round, but not a ball: a few low swellings
    at, amp = r.normal(size=(9, 3)), r.uniform(.03, .075, 9); at /= np.linalg.norm(at, axis=1, keepdims=True); wave = lambda p: .97 + (amp * np.exp((p @ at.T - 1) * 5)).sum(-1); lods = []
    for rings, segs in ((30, 72), (15, 36), (8, 18)):
        a = np.linspace(0, TH, rings + 1)[1:]; f = np.arange(segs) / segs * 2 * np.pi; A, B = [k.ravel() for k in np.meshgrid(a, f, indexing='ij')]; P = np.concatenate([[[0, 0, 1.]], np.stack([np.sin(A) * np.cos(B), np.sin(A) * np.sin(B), np.cos(A)], -1)]); L = np.concatenate([[[0, 0]], 2 * np.sin(A / 2)[:, None] * np.stack([np.cos(B), np.sin(B)], -1)]) / W * .5 + .5
        F = [(0, 1 + j, 1 + (j + 1) % segs) for j in range(segs)] + [t for i in range(rings - 1) for j in range(segs) for a0, a1, b0, b1 in [(1 + i * segs + j, 1 + i * segs + (j + 1) % segs, 1 + (i + 1) * segs + j, 1 + (i + 1) * segs + (j + 1) % segs)] for t in ((a0, b0, b1), (a0, b1, a1))]
        o = link('brain', P * .5 * wave(P)[:, None] * [1, 1, .98], F); o.data.uv_layers.new(name='uv'); vi = np.empty(len(o.data.loops), np.int32); o.data.loops.foreach_get('vertex_index', vi); o.data.uv_layers.active.data.foreach_set('uv', L[vi].astype(np.float32).ravel()); lods.append(plain(o))
    save('brain', lods, dict(c=col.astype(np.float32), r=.86 - .16 * h, n=n * .5 + .5, ao=None), S, S, q=(56, 50), shade=0)
@thing
def tubes(): o = load(ob('e927c82f')); a, b = box(o); s = .75 / (b - a)[2]; center(o); scale(o, s); a, b = box(o); at(o, 0, 0, a[2]); scan('tubes', o, [6000, 1500, 260], 512, 512, tone=lambda c: c * [1.1, .95, .5], cage=.01)
@thing
def finger(): o = load(ob('50ba9217')); a, b = box(o); s = .62 / (b - a)[2]; center(o); scale(o, s); a, b = box(o); at(o, 0, 0, a[2]); scan('finger', o, [3000, 900, 200], 512, 512, cage=.006, tone=lambda c: c * [.95, .85, .8])
@thing
def greentube(): o = load(ob('652890c4')); a, b = box(o); s = .5 / (b - a)[2]; center(o); scale(o, s); a, b = box(o); at(o, 0, 0, a[2]); scan('greentube', o, [6000, 1400, 260], 512, 512, cage=.006, tone=lambda c: (c * .7 + lum(c) * .3) * [1.1, .85, .7])

def beast(name, o, l, n, size=1024, nsize=512, keep=False, **k):
    """An animal: its head along +y (that is -z in the game), l meters long, its middle at zero."""
    a, b = box(o); scale(o, l / (b - a)[1]); center(o); o.data.shade_smooth(); k.setdefault('shade', 0)
    if keep: save(name, [reduce(copy(o), t) for t in n], own(o), size, nsize, **k)
    else: scan(name, o, n, size, nsize, **k)
def link(name, vs, fs):
    """A mesh out of points and faces."""
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, v)) for v in vs], [], [tuple(map(int, f)) for f in fs]); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def dye(o, *cols):
    """Plain colors, one material each."""
    o.data.materials.clear()
    for c in cols: m = bpy.data.materials.new('dye'); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = .8; o.data.materials.append(m)
    return o
def unbend(o, body, k=.85):
    """The model lifts its tail. Here the spine is laid straight, the length along it stays the same; `k`: how much of it."""
    v = verts(body); xs = np.linspace(-2.2, 7.8, 60); mid = []
    for x in xs: q = v[(np.abs(v[:, 0] - x) < .45) & (np.abs(v[:, 1]) < .7), 2]; mid.append((np.percentile(q, 4) + np.percentile(q, 90)) / 2 if len(q) else mid[-1])
    z = nd.gaussian_filter1d(np.array(mid), 4, mode='nearest'); v = verts(o); z0 = z[0]; z = z0 + (z - z0) * smooth01((xs + 2.2) / 2.); T = np.stack([np.gradient(xs), np.gradient(z)], 1); T /= np.linalg.norm(T, axis=1, keepdims=True); L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(z)))])
    p = v[:, [0, 2]]; d = p[:, None] - np.stack([xs, z], 1)[None]; along = (d * T[None]).sum(-1); i = np.argmin(np.abs(along) + (np.abs(v[:, 0:1] - xs[None]) > 2.2) * 9, 1); r = np.arange(len(v)); up = np.stack([-T[:, 1], T[:, 0]], 1); h = (d[r, i] * up[i]).sum(-1); s = xs[0] + L[i] + along[r, i]; m = v[:, 0] > xs[0]
    n = v.copy(); n[m, 0] = v[m, 0] + (s[m] - v[m, 0]) * k; n[m, 2] = v[m, 2] + (z0 + h[m] - v[m, 2]) * k; setverts(o, n); return o
smooth01 = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))
@thing
def whale():
    """A humpback with everything that belongs to one: knobs on the head, grooves in the throat, an eye. The spine is laid straight, the mouth closed, the undersides of the fins are white as in the Atlantic, and the barnacles are new. The last mesh is the barnacles alone: the calf has none."""
    from mathutils.bvhtree import BVHTree
    o = load(ob('5a6a09f1'), keep=lambda n: 'hujitubo' not in n); weld(o, 1e-3); spots = load(ob('5a6a09f1'), keep=lambda n: 'hujitubo1' in n and 'pCylinder' in n); v = verts(o); eyes = [p.center[:] for p in o.data.polygons if 'eye' in o.data.materials[p.material_index].name]; e = np.array(eyes); print('eyes', e[e[:, 1] > 0].mean(0), e[e[:, 1] < 0].mean(0), np.ptp(e[e[:, 1] > 0], 0))
    # A dark tongue of a sheet where the lips do not meet
    lip = np.array([[-8.02, 1.33], [-7.4, 1.33], [-6.8, 1.36], [-6.3, 1.45], [-5.95, 1.5], [-5.6, 1.42], [-5.2, 1.1], [-4.8, .66], [-4.3, .62]]); vs = []; fs = []; wide = []
    for x, z in lip: q = v[(np.abs(v[:, 0] - x) < .2) & (np.abs(v[:, 2] - z) < .22)]; wide.append(np.abs(q[:, 1]).max() - .06 if len(q) else .05)
    for (x, z), w in zip(lip, wide):
        for t in (.10, -.10): vs += [(x, y * w, z + t) for y in np.linspace(-1, 1, 7)]
    for i in range(len(lip) - 1):
        for j in range(6): a, b = i * 14 + j, (i + 1) * 14 + j; fs += [(a, b, b + 1, a + 1), (a + 7, a + 8, b + 8, b + 7)]
        for j in (0, 6): a, b = i * 14 + j, (i + 1) * 14 + j; fs.append((a, a + 7, b + 7, b))
    print('lips', np.round(wide, 2)); tongue = dye(link('lips', vs, fs), (.012, .012, .014)); o.data.materials.append(tongue.data.materials[0]); inner = 0
    for p in o.data.polygons: # the pale edge inside the lips
        c, n = p.center, p.normal
        if -8.2 < c.x < -4.2 and abs(c.z - np.interp(c.x, lip[:, 0], lip[:, 1])) < .20 and (abs(n.z) > .62 or n.y * c.y < 0 or abs(c.y) < np.interp(c.x, lip[:, 0], wide) - .02): p.material_index = len(o.data.materials) - 1; inner += 1
    print('inner lips', inner)
    # Barnacles: rings of lime with a hole, in crowds round the places where the model has single ones
    tree = BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()); R = np.random.default_rng(5); s = verts(spots); keep = []; left = np.ones(len(s), bool)
    while left.any(): c = s[left][0]; m = np.linalg.norm(s - c, axis=1) < .28; keep.append(s[m & left].mean(0)); left &= ~m
    print('barnacles', len(keep)); vs = []; fs = []; hole = []; seats = []
    for c in keep:
        for i in range(R.integers(7, 15)):
            q = c + R.normal(0, .17, 3); p, n, _, l = tree.find_nearest(Vector(q)); r = R.uniform(.022, .058)
            if p is None or any((p - k).length < r + h for k, h in seats): continue
            seats.append((p, r)); n = n.normalized(); t = n.orthogonal().normalized(); b = n.cross(t); a0 = len(vs); g = R.uniform(.7, 1.1)
            for w, h in ((1.15, -.25), (.8, .75 * g), (.48, .85 * g), (.34, .25)): vs += [p + (t * math.cos(a) + b * math.sin(a)) * r * w * (1 + .12 * math.sin(a * 3 + i)) + n * r * h for a in np.arange(7) * math.tau / 7]
            for k in range(3): fs += [(a0 + k * 7 + j, a0 + k * 7 + (j + 1) % 7, a0 + k * 7 + 7 + (j + 1) % 7, a0 + k * 7 + 7 + j) for j in range(7)]; hole += [k == 2] * 7
            fs.append(tuple(a0 + 21 + j for j in range(7))); hole.append(True)
    barn = dye(link('barn', vs, fs), (.42, .40, .34), (.03, .03, .03)); barn.data.polygons.foreach_set('material_index', np.array(hole, np.int32)); barn.data.update(); bpy.data.objects.remove(spots)
    # White undersides: how white, for every point
    pick(tongue, o); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; v = verts(o); m = o.data; N = np.empty(len(v) * 3, np.float32); m.vertex_normals.foreach_get('vector', N); N = N.reshape(-1, 3); ay = np.abs(v[:, 1]); fin = smooth01((ay - 1.45) / .45) * (v[:, 0] < 1) * smooth01((1.1 - v[:, 2]) / 1.2); inner = smooth01((-N[:, 2] * .55 - N[:, 1] * np.sign(v[:, 1]) * .85 + .05) / .3); fluke = smooth01((v[:, 0] - 6.1) / .5) * smooth01((ay - .25) / .4) * smooth01((-N[:, 2] - .1) / .3)
    w = np.clip(fin * inner + fluke * .75, 0, 1); A = m.color_attributes.new('white', 'FLOAT_COLOR', 'POINT'); A.data.foreach_set('color', np.stack([w, w, w, w * 0 + 1], 1).astype(np.float32).ravel()); print('white', (w > .5).mean())
    for x in m.materials:
        nt = x.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); i = p.inputs['Base Color']
        if 'body' not in x.name or not i.links: continue
        q = i.links[0].from_socket; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'white'; n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.7; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .68; g = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(g.outputs['Object'], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeMath'); r.operation = 'MULTIPLY_ADD'; nt.links.new(n.outputs[0], r.inputs[0]); r.inputs[1].default_value = 5.; r.inputs[2].default_value = -1.75; c = nt.nodes.new('ShaderNodeMath'); c.operation = 'MULTIPLY'; c.use_clamp = True; nt.links.new(a.outputs[0], c.inputs[0]); nt.links.new(r.outputs[0], c.inputs[1])
        k = nt.nodes.new('ShaderNodeMix'); k.data_type = 'RGBA'; nt.links.new(c.outputs[0], k.inputs[0]); nt.links.new(q, k.inputs[6]); k.inputs[7].default_value = (.60, .62, .60, 1); nt.links.new(k.outputs[2], i)
    # Its head along +y, 13 m long
    unbend(barn, o); unbend(o, o); L = float(np.ptp(verts(o)[:, 0])); mid = (box(o)[0] + box(o)[1]) / 2
    for k in (o, barn): move(k, Matrix.Translation(-Vector(mid))); turn(k, z=-90); scale(k, 13 / L)
    plain(o); print('box', box(o)); q = verts(o); eye = [i for i, p in enumerate(o.data.polygons) if 'eye' in o.data.materials[p.material_index].name]; c = np.array([o.data.polygons[i].center[:] for i in eye]); c = c[c[:, 0] > 0]; print('EYE', c.mean(0), np.ptp(c, 0))
    lods = [plain(reduce(copy(o), 17000))]; lods += [plain(reduce(copy(lods[0]), 4500))]; lods += [plain(reduce(copy(lods[1]), 1100))]; lods.append(copy(barn)); P = None
    for i, (low, src, (x, y, sx, sy)) in enumerate(zip(lods, (o, o, o, barn), [(0, .26, 1, .74), (0, 0, .5, .255), (.505, 0, .24, .255), (.75, 0, .25, .255)])):
        unwrap(low, .003 if i == 0 else .01, 66 if i < 3 else 89); u = low.data.uv_layers.active.data; t = np.empty(len(u) * 2, np.float32); u.foreach_get('uv', t); t = t.reshape(-1, 2) * [sx, sy] + [x, y]; u.foreach_set('uv', t.astype(np.float32).ravel())
        for k in (o, barn): k.hide_render = k is not src
        for k in lods: k.hide_render = k is not low
        p = bake(src, low, 2048, .004 if i == 3 else .05 * (1 + i * 1.5), samples=6, aod=.5); full = covered(low, 2048); p['c'] = p['c'][..., :3]
        if P is None: P = p; F = full
        else: new = full & ~F; F |= new; [P[k].__setitem__(new, p[k][new]) for k in ('c', 'r', 'n', 'ao')]
    gap = ~F | (P['c'].sum(-1) < 1e-4); print('not hit', (gap & F).mean()); far = nd.distance_transform_edt(gap, return_distances=False, return_indices=True); P['c'] = P['c'][far[0], far[1]]; P['r'][~F] = .8; P['n'][~F] = [.5, .5, 1]; P['ao'] = P['ao'][far[0], far[1]]
    def tone(c): l = lum(c); return np.clip(c * (1.25 + 1.1 * smooth01((l - .035) / .16)) + .006, 0, .62) * [.97, 1, 1.02]
    save('whale', lods, P, 2048, 1024, q=(56, 55), shade=.55, tone=tone)
@thing
def hawksbill(): o = load(ob('bd6c9327'), drop=lambda n: 'lenses' in n); beast('hawksbill', o, .95, [9000, 2200, 500], tone=lambda c: c * [.62, .72, .62], cage=.01)
@thing
def stingray(): o = load(ob('87fc0c78')); print(box(o)); beast('stingray', o, 1.7, [5000, 1200], cage=.01)
@thing
def barracuda(): o = load(ob('d67b17fe')); beast('barracuda', o, 1.25, [3955, 900], keep=False, cage=.01)
@thing
def shark():
    """A blacktip, scanned."""
    o = load(ob('3bdfcf9c'), keep=lambda n: 'Shark' in n); turn(o, z=90); print(box(o)); beast('shark', o, 1.9, [9000, 2200, 500], cage=.01, tone=lambda c: np.maximum(c, .05 + lum(c) * .4) * [.95, .92, .85])
@thing
def anchor(): o = load(ob('abb9321a')); a, b = box(o); scale(o, 2.6 / max(b - a)); center(o); save('anchor', [reduce(copy(o), t) for t in (3300, 700)], own(o), 512, 512, tone=lambda c: c * [.9, .8, .7])

@thing
def plane():
    """A twin of the same family as the one that lies off Salt Cay. No engines, propellers, wheels, glass or instruments, and one seat, as it was sunk. The nose is at -x, the open door on the left at the back of the cabin."""
    import bmesh; part = lambda n: load(ob('3d933b6f'), keep=lambda q: q.split('|')[0] == n); skin, wing, tanks, room, dash, seats = (part('Object_' + k) for k in ('3', '2', '6', '25', '22', '30'))
    cut(skin, lambda c, n: (c[:, 2] < -1.13) | ((np.abs(c[:, 1]) > 1.0) & (np.abs(c[:, 1]) < 2.6) & (c[:, 2] < -.45) & (c[:, 0] < -.9))); cut(tanks, lambda c, n: np.abs(c[:, 1]) < 5); cut(seats, lambda c, n: (c[:, 0] > -1.55) | (c[:, 1] > 0))
    D = ((.12, 0), (1.10, 0), (-.76, 2), (.36, 2)) # the opening: where it is cut, along x and up
    for o in (skin, room):
        weld(o, 1e-4); b = bmesh.new(); b.from_mesh(o.data)
        for v, ax in D: q = [0, 0, 0]; q[ax] = v; n = [0, 0, 0]; n[ax] = 1; f = [k for k in b.faces if k.calc_center_median().y < -.2 and abs(k.calc_center_median().x) < 3.4]; bmesh.ops.bisect_plane(b, geom=f + list({e for k in f for e in k.edges}) + list({w for k in f for w in k.verts}), plane_co=q, plane_no=n)
        kill = [k for k in b.faces if .12 < k.calc_center_median().x < 1.10 and k.calc_center_median().y < -.3 and -.76 < k.calc_center_median().z < .36]; bmesh.ops.delete(b, geom=kill, context='FACES'); b.to_mesh(o.data); b.free()
    pick(skin, tanks, room, dash, seats, wing); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; print('box', box(o), tris(o)); v = verts(o)
    # What the landing in the salt pond did to it: one wing hangs, the nose is pushed in, dents
    k = v[:, 1] > .95; a = math.radians(-7); y, z = v[k, 1] - .95, v[k, 2] + .75; v[k, 1] = .95 + y * math.cos(a) - z * math.sin(a); v[k, 2] = -.75 + y * math.sin(a) + z * math.cos(a); k = v[:, 0] < -4.3; v[k, 0] = -4.3 + (v[k, 0] + 4.3) * .72; v[k, 2] -= (-4.3 - v[k, 0]) * .12
    r = np.random.default_rng(2); f = r.uniform(.7, 2.2, (5, 3)); v[:, 2] += sum(np.sin(v @ f[i] * 2.2 + i) for i in range(5)) * .007; setverts(o, v); o.data.shade_smooth(); pick(o); bpy.ops.object.shade_auto_smooth(angle=.6); bpy.ops.object.convert(target='MESH')
    low = unwrap(copy(o), .002, 50); p = bake(o, low, 2048, .002, samples=4, aod=.5); c = p['c'][..., :3]
    # The paint: the pictures on it go, it is bleached and dull
    paint = np.array([.97, 1., .65]); l = c @ [.3, .6, .1]; hue = np.abs(c / (l[..., None] + 1e-3) - paint / (paint @ [.3, .6, .1])).sum(-1); gap = c.sum(-1) < 1e-5; light = nd.uniform_filter((l > .5).astype(np.float32), 41) > .25; bad = nd.binary_dilation((((hue > .35) & (l > .03)) | (l < .25)) & light & ~gap, iterations=5); black = nd.binary_opening(l < .02, iterations=14) & (l < .05)
    white = (l > .2) | (bad & ~black); c = np.where(white[..., None], np.array([.46, .47, .43]) * np.clip(np.where(bad, .9, l), .3, 1)[..., None], c); p['c'] = c; p['r'][:] = .7; save('plane', [low, reduce(copy(low), 5000)], p, 2048, 512, q=(50, 45), shade=.85)

if __name__ == '__main__':
    for n in sys.argv[2:] or ALL: fresh(); print('===', n, flush=True); ALL[n]()
