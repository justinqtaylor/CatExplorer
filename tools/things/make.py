"""python -I -B make.py <folder of the downloads> [names]: every thing of public/photo/things. The downloads: ph/<id>/<id>.gltf from Poly Haven (2K glTF), ob/<first 8 letters of the uid>/m.glb from Objaverse. Sources and licenses: public/photo/things/LICENSE.txt."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import *
SRC = os.path.abspath(sys.argv[1]) + '/'; ph = lambda n: f'{SRC}ph/{n}/{n}.gltf'; ob = lambda n: f'{SRC}ob/{n}/m.glb'; ALL = {}
def thing(f): ALL[f.__name__] = f; return f
def simple(name, o, n, size=1024, nsize=512, pics=None, **k):
    """Smaller versions of one mesh with its own pictures."""
    save(name, [reduce(copy(o), t) for t in n], pics or own(o), size, nsize, **k)


@thing
def tyre(): o = load(ph('old_tyre')); print(box(o)); floor(o); simple('tyre', o, [1400, 260], 512, 512)
@thing
def conch():
    """Lies as the one made by the code does: the spire along z, the mouth up where that one has it."""
    o = load(ob('3858726a')); weld(o, 1e-3); a, b = box(o); move(o, Matrix.Translation(-Vector((a + b) / 2))); scale(o, .25 / max(b - a)); f = 2.17; t = math.radians(61); S, M = Vector((0, 0, 1)), Vector((math.cos(f), math.sin(f), 0)); S2, M2 = Vector((0, -1, 0)), Vector((math.cos(t), 0, math.sin(t)))
    A = Matrix((S, M, S.cross(M))).transposed(); B = Matrix((S2, M2, S2.cross(M2))).transposed(); move(o, (B @ A.inverted()).to_4x4()); simple('conch', o, [2000, 300], 1024, 512, shade=0)
@thing
def generator(): o = load(ph('portable_generator')); print(box(o)); floor(o); simple('generator', o, [9000, 1500])
def husk(n=1300):
    """A coconut in its fibers, its middle at zero and its long side upright. The islands on the sheet of the scan are too torn to shrink it, so it gets a new sheet; the fibers get relief from how light they are."""
    h = load(ob('afe32219')); a, b = box(h); scale(h, .235 / max(b - a)); k = int(np.argmax(b - a)); turn(h, x=90) if k == 1 else turn(h, y=90) if k == 0 else None; weld(h, 1e-5); a, b = box(h); move(h, Matrix.Translation(-Vector((a + b) / 2))); o = unwrap(reduce(copy(h), n)); p = bake(h, o, 1024, .006, samples=8)
    c = p['c'][..., :3]; gap = c.sum(-1) < 1e-4; c[gap] = c[~gap].mean(0); p['c'] = c; p['r'][gap] = p['r'][~gap].mean(); g = srgb(c).mean(-1); g = g - sum(np.roll(g, (y, x), (0, 1)) for x in (-9, -5, 0, 5, 9) for y in (-9, -5, 0, 5, 9)) / 25; p['n'] = relief(g * .0042, (.00055, .00055)); return o, p
@thing
def coconut(): o, p = husk(); floor(o); save('coconut', [o], p, 512, 512)
@thing
def drum(): o = load(ph('barrel_03')); print(box(o)); floor(o); simple('drum', o, [1500, 400])

@thing
def crate():
    """The six boxes in the cellar of the Brown House are 62 x 36 x 44 cm."""
    o = load(ph('wooden_crate_01')); a, b = box(o); scale(o, (.62 / .80, .44 / .40, .36 / (b - a)[2])); floor(o); g = lambda c: (c * .30 + c.mean(-1, keepdims=True) * .70) * [1.95, 1.66, 1.12]; simple('crate', o, [2600, 500], 1024, 512, tone=g) # old, dry wood
@thing
def basket(): o = load(ph('plastic_crate_02')); print(box(o)); floor(o); simple('basket', o, [3600, 900], 512, 512) # two of them in each other are as high as the box they stand for
@thing
def wicker():
    """42 cm wide, 21 high, open: for the fruit on the back seat of a golf cart."""
    o = load(ph('wicker_basket_01')); a, b = box(o); scale(o, (.42 / (b - a)[0], .34 / (b - a)[1], .21 / (b - a)[2])); floor(o); simple('wicker', o, [4200], 512, 512, tone=lambda c: c * [1.75, 1.6, 1.35])
@thing
def cooler():
    o = load(ob('bcda7ff9'), keep=lambda n: 'Cooler2' in n); a, b = box(o); scale(o, .62 / (b - a)[0]); a, b = box(o); scale(o, (1, .42 / (b - a)[1], .43 / (b - a)[2])); floor(o); simple('cooler', o, [1400], 1024, 512)
def rest(o):
    """Tips it over until it lies on what it would lie on: the two lowest places on both sides of its middle, first along, then across."""
    for _ in range(3):
        for i, j in ((0, 2), (1, 2)):
            v = verts(o); m = v[:, i].mean(); p = v[np.argsort(v[:, i])]; h = []
            for x, z in p[:, [i, j]]:
                while len(h) > 1 and (h[-1][0] - h[-2][0]) * (z - h[-2][1]) - (h[-1][1] - h[-2][1]) * (x - h[-2][0]) <= 0: h.pop()
                h.append((x, z))
            q = next((a, b) for a, b in zip(h, h[1:]) if a[0] <= m <= b[0]); t = math.degrees(math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0])); print('tips', 'xy'[i], round(t, 1)); turn(o, y=t) if i == 0 else turn(o, x=-t)
def lay(name, path, l, n, **k):
    """Driftwood, `l` meters long along x."""
    o = load(path); a, b = box(o); scale(o, l / (b - a)[0]); weld(o, 1e-5); rest(o); floor(o); simple(name, o, n, 1024, 1024, **k)
@thing
def drift(): lay('drift', ph('dead_tree_trunk_02'), 2.6, [6000, 900])
@thing
def root(): lay('root', ob('05e73047'), 2.1, [6000, 900], shade=0)


def spots(o, size, keep):
    """Where on the sheet the triangles lie whose middle fulfils keep(middles), as a picture of 0 and 1."""
    from PIL import ImageDraw, ImageFilter
    im = Image.new('L', (size, size)); d = ImageDraw.Draw(im); me = o.data; me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * [1, -1] + [0, 1]; L = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get('loops', L); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); T = L.reshape(-1, 3); c = verts(o)[vi[T]].mean(1)
    for t in T[keep(c)]: d.polygon([tuple(p) for p in uv[t] * size], fill=255, outline=255)
    return np.asarray(im.filter(ImageFilter.MaxFilter(5)), np.float32) / 255


@thing
def cannon():
    """The one on Little Bluff is painted: barrel and wheels dark red, carriage and mouth black. The paint goes over the scan and is gone where the iron is worn."""
    P = load(ph('cannon_01'), keep=lambda n: 'barrel' in n); W = load(ph('cannon_01'), keep=lambda n: 'wheel' in n); F = load(ph('cannon_01'), keep=lambda n: 'frame' in n or 'pusher' in n); p = own(P); S = 2048; c = fit(p['c'], S); y = lambda a, b: a.mean(axis=-1, keepdims=True) if b else a
    red = np.maximum(spots(P, S, lambda c: c[:, 1] > -1.28), spots(W, S, lambda c: c[:, 0] > -9)); g = c.mean(-1); m = np.median(g[red > 0]); wear = np.clip((g / m - 1.9) / 1.2, 0, 1) * .7; coat = np.array([.170, .030, .018], np.float32) * np.clip(g / m, .35, 2.2)[..., None] ** .55; rust = np.array([.12, .055, .03], np.float32) * np.clip(g / m, .4, 2)[..., None]
    k = (red * (1 - wear))[..., None]; black = np.array([.022, .021, .020], np.float32) * np.clip(g / np.median(g[red == 0]), .4, 3)[..., None] ** .7; p['c'] = red[..., None] * (coat * (1 - wear[..., None]) + rust * wear[..., None]) + (1 - red[..., None]) * (black * .75 + c * .25); r = fit(p['r'], S); p['r'] = np.clip(red * (r * .5 + .32) + (1 - red) * np.maximum(r, .55), 0, 1)
    pick(P, W, F); bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; turn(o, z=180); scale(o, 1.1); a, b = box(o); print(a, b); simple('cannon', o, [9000, 1600], 1024, 1024, pics=p)


def loose(o):
    pick(o); bpy.ops.mesh.separate(type='LOOSE'); return [x for x in bpy.context.selected_objects]
@thing
def buoy():
    """Two pieces: the buoy, and its bell, which hangs from zero."""
    o = load(ph('ocean_buoy')); weld(o, 1e-5); p = own(o); bell, rest = [], []
    for x in loose(o):
        a, b = box(x); (bell if a[2] > .3 and b[2] < .95 and max(abs(a[:2]).max(), abs(b[:2]).max()) < .16 else rest).append(x); print([round(float(v), 2) for v in (*a, *b)], tris(x)) if max(abs(a[:2]).max(), abs(b[:2]).max()) < .2 else None
    j = lambda l: (pick(*l), bpy.ops.object.join() if len(l) > 1 else 0, bpy.context.view_layer.objects.active)[-1]; B, R = j(bell), j(rest); top = box(B)[1][2]; move(B, Matrix.Translation((0, 0, -top)))
    for q, n in ((R, 6500), (B, 700)): scale(q, 1.25); reduce(q, n)
    save('buoy', [R, B], p, 1024, 1024, extra=dict(hang=round(float(top) * 1.25, 3)))


def mesh(name, P, F, UV, smooth=True):
    """P: corners, F: quads, UV: a place on the sheet for each corner of each quad."""
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in P], [], [tuple(f) for f in F]); l = me.uv_layers.new(name='sheet'); l.data.foreach_set('uv', np.asarray(UV, np.float32).ravel()); me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons)); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def tube(C, r, n, per):
    """A tube along C with n sides; the picture is repeated every `per` meters."""
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; A = np.cross(T, [0, 0, 1.]); A /= np.linalg.norm(A, axis=1)[:, None]; B = np.cross(A, T); a = np.linspace(0, 2 * np.pi, n + 1)[:-1]; P = (C[:, None] + r * (np.cos(a)[None, :, None] * A[:, None] + np.sin(a)[None, :, None] * B[:, None])).reshape(-1, 3); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))] / per; F, U = [], []
    for i in range(len(C) - 1):
        for j in range(n): k = (j + 1) % n; F.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j)); U.append([(s[i], j / n), (s[i], (j + 1) / n), (s[i + 1], (j + 1) / n), (s[i + 1], j / n)])
    return P, F, U
@thing
def rope():
    """A coil of three-strand rope, 28 mm thick, laid down by hand: 58 cm wide, 28 cm high."""
    S = 512; r = .0235; per = .15; rnd = np.random.default_rng(4); v, u = np.meshgrid((np.arange(S)[::-1] + .5) / S, (np.arange(S) + .5) / S, indexing='ij'); q = 3 * v + 3 * u; p = q % 1 - .5; h = np.sqrt(np.maximum(0, 1 - (2 * p) ** 2 * .97)) * .42
    def noise(fu, fv, k):
        """Threads that run across the strands and close at the edges of the picture."""
        out = np.zeros((S, S))
        for _ in range(k): a, b = rnd.integers(-fu, fu + 1), rnd.integers(1, fv + 1); out += np.sin(2 * np.pi * (a * u + b * v) + rnd.uniform(0, 7))
        return out / math.sqrt(k)
    along = 11 * u - 5 * v; f = np.zeros((S, S))
    for k in range(1, 10): f += np.sin(2 * np.pi * (k * 3 * along + noise(2, 2, 3) * .35) + k) / math.sqrt(k)
    f /= 2.2; H = h * .011 + f * .0009; gu = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * per / S); gv = (np.roll(H, 1, 0) - np.roll(H, -1, 0)) / (2 * 2 * math.pi * r / S); N = np.stack([-gu, -gv, np.ones_like(gu)], -1); N /= np.linalg.norm(N, axis=-1)[..., None]
    c = np.array([.42, .325, .205]) * (1 + .22 * f + .10 * noise(3, 3, 6))[..., None] * np.clip(.30 + h * 1.75, 0, 1.05)[..., None]; pics = dict(c=np.clip(c, 0, 1).astype(np.float32), n=(N * .5 + .5).astype(np.float32), r=np.full((S, S), .93, np.float32), ao=None); lods = []
    for sides, per_turn in ((9, 30), (5, 14)):
        t = np.linspace(0, 6.35, int(6.35 * per_turn) + 1); w = lambda k, s: np.sin(t * k * 1.7 + s) * .6 + np.sin(t * k * 2.9 + s * 2) * .4; R = .262 - .010 * (t % 2) + w(1, 1) * .012; z = r + np.maximum(0, t - .25) * .041 + w(2.3, 4) * .005; tail = np.maximum(0, t - 5.9); R = R - tail * .25; a = 2 * np.pi * t
        C = np.stack([np.cos(a) * R + w(.31, 2) * .012, np.sin(a) * R + w(.37, 5) * .012, z], 1); start = np.stack([C[0, 0] + np.linspace(.05, .002, 6)[::-1][::-1], C[0, 1] - np.linspace(.42, .05, 6), np.full(6, r)], 1); C = np.concatenate([start, C]); lods.append(mesh('rope', *tube(C, r, sides, per)))
    save('rope', lods, pics, 512, 512, shade=0)


def join(l): pick(*l); len(l) > 1 and bpy.ops.object.join(); return bpy.context.view_layer.objects.active
def cartparts():
    """The golf cart in meters, its front along z, the driver on the right: what is painted, the rest, one wheel, the steering wheel."""
    o = load(ob('5fd13a53'), drop=lambda n: 'glass' in n); weld(o, 1e-3); turn(o, z=90); scale(o, (-.01903, .01903, .01903)); o.data.flip_normals(); m = o.data.materials[0]; P, R, W, S, pads = [], [], [], [], []
    for x in loose(o):
        a, b = box(x); n = tris(x)
        if n == 1512: (W if a[0] > 0 and a[1] < 0 else R if False else []).append(x); continue
        if a[2] > .8 and b[0] < 0 and a[1] > -.4 and b[1] < 0: S.append(x)
        else: (P if n in (476, 340) else [] if n == 16 and a[0] > -.3 and b[0] < -.2 else R).append(x); n in (600, 664) and pads.append(copy(x, 'pad'))
    return P, R, W, S, pads
def cartpics(P, W, pads):
    """Its own sheet, 1024 wide: the name of the maker's game goes, blue seats become cream, and it has been standing beside the sea for years."""
    from PIL import ImageFilter
    p = own(P[0]); c = srgb(p['c']).astype(np.float32); S = 1024; rnd = np.random.default_rng(2)
    for y0, y1, x0, x1 in ((826, 880, 124, 276), (980, 1016, 140, 244)):
        for y in range(y0, y1): c[y, x0:x1] = np.linspace(c[y, x0 - 4], c[y, x1 + 4], x1 - x0)
    def cloud(n, seed): # a soft noise that closes at its edges
        r = np.random.default_rng(seed); out = np.zeros((S, S), np.float32); w = 1.
        for k in range(5): g = r.random((n << k, n << k)).astype(np.float32); g = np.pad(g, 1, mode='wrap'); q = S // (n << k); out += w * np.asarray(Image.fromarray(g).resize((S + 2 * q, S + 2 * q), Image.BICUBIC))[q:-q, q:-q]; w *= .55
        return (out - out.mean()) / out.std()
    big, small = cloud(4, 1), cloud(16, 2); seat = np.asarray(Image.fromarray((np.maximum.reduce([spots(x, S, lambda c: c[:, 0] > -9) for x in pads]) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9)), np.float32) / 255 * (c[..., 2] > c[..., 0] * 1.12); l = c.mean(-1); blue = np.median(l[seat > .5]); tan = np.clip(l / blue, 0, 1.35)[..., None] * [.80, .745, .63] * (1 + .035 * big + .03 * small)[..., None]; c = c * (1 - seat[..., None]) + tan * seat[..., None]
    white = (l > .55) * (1 - seat); chip = np.clip((small * .6 + big * .8 - 2.05) * 2.5, 0, 1) * white; c *= (1 - white * .035 * np.abs(big) - white * np.clip(big - .6, 0, 1) * .06)[..., None]; c = c * (1 - chip[..., None] * .55) + np.array([.36, .30, .24]) * chip[..., None] * .55; dark = (l < .4) * (1 - seat); c = c + (dark * (.045 + .022 * big + .02 * small))[..., None] * [1.05, 1, .88]
    r = np.where(seat > .5, .62 + .05 * small, np.where(white > .5, .34 + .07 * big + .04 * small + chip * .4, .80 + .05 * small)); d = -.0016 * chip - .00006 * small * (dark + seat); k = S / 2.2; gx, gy = (np.roll(d, -1, 1) - np.roll(d, 1, 1)) * k, (np.roll(d, 1, 0) - np.roll(d, -1, 0)) * k; N = np.stack([-gx, -gy, np.ones_like(gx)], -1); N /= np.linalg.norm(N, axis=-1)[..., None]; return dict(c=lin(np.clip(c, 0, 1)).astype(np.float32), n=(N * .5 + .5).astype(np.float32), r=r.astype(np.float32), ao=None)
def bend(o, Z, Y):
    """Moves everything along and up so that wheels, floor, seats and roof are where those of the cart made by the code are. Z: pairs of z; Y: rows of (z, pairs of heights), in between it is mixed."""
    v = verts(o); z = -v[:, 1]; h = v[:, 2]; zz = np.interp(z, *zip(*Z)); rows = [np.interp(h, *zip(*q)) for _, q in Y]; at = np.array([q for q, _ in Y]); y = np.empty(len(h))
    for i in range(len(h)):
        k = int(np.clip(np.searchsorted(at, z[i]) - 1, 0, max(0, len(at) - 2))); y[i] = rows[0][i] if len(at) == 1 else rows[k][i] + (rows[k + 1][i] - rows[k][i]) * np.clip((z[i] - at[k]) / (at[k + 1] - at[k]), 0, 1)
    v = v.copy(); v[:, 1] = -zz; v[:, 2] = y; setverts(o, v); return o
RIDE = .285 # radius of a wheel
def _cart(name, Z, Y, rod, pics):
    P, R, W, S, pads = cartparts(); p = cartpics(P, W, pads) if pics else None; [bpy.data.objects.remove(x) for x in pads]; P, R, W, S = join(P), join(R), join(W), join(S)
    for q in (P, R): bend(q, Z, Y)
    if rod: # the column of the steering wheel, up to where that one is
        A, B = np.array(rod[0]), np.array(rod[1]); t = np.linspace(0, 1, 2)[:, None]; V, F, U = tube(A + (B - A) * t, .017, 10, 1); q = mesh('rod', V, F, [[(.90, .10)] * 4 for _ in F]); q.data.materials.append(R.data.materials[0]); q.data.uv_layers[0].name = R.data.uv_layers.active.name; R = join([q, R])
    a, b = box(W); c = (a + b) / 2; move(W, Matrix.Translation(-Vector(c))); scale(W, (.92, RIDE * 2 / (b - a)[1], RIDE * 2 / (b - a)[2])); reduce(W, 900); t = np.linspace(0, 2 * np.pi, 17)[:-1]; q = mesh('hub', [(x, .11 * np.cos(i), .11 * np.sin(i)) for x in (-.05,) for i in t] + [(-.075, 0, 0)], [(i, (i + 1) % 16, 16) for i in range(16)], [[(.90, .10)] * 3 for _ in range(16)]); q.data.flip_normals(); q.data.materials.append(W.data.materials[0]); q.data.uv_layers[0].name = W.data.uv_layers.active.name; W = join([q, W])
    # the wheel in the driver's hands lies flat in its own measures, as the one made by the code does
    v = verts(S); c = v.mean(0); u, s, vt = np.linalg.svd(v - c, full_matrices=False); n = vt[2] * np.sign(vt[2][2]); print('steering', c, 'normal', n); move(S, Matrix.Translation(-Vector(c))); q = Vector(n).rotation_difference(Vector((0, -1, 0))); move(S, q.to_matrix().to_4x4()); v = verts(S); r = np.percentile(np.hypot(v[:, 0], v[:, 2]), 95); scale(S, .177 / r); a, b = box(S); move(S, Matrix.Translation((0, -float(np.median(verts(S)[:, 1])), 0))); print('steer', box(S))
    for q in (P, R, W, S): print(box(q), tris(q))
    save(name, [P, R, W, S], p, 1024, 512, extra=dict(ride=RIDE, **({} if pics else dict(pics='cart'))))
@thing
def cart():
    _cart('cart', [(-1.245, -1.60), (-.865, -1.10), (-.51, -.80), (-.06, -.24), (.50, .47), (.825, .88), (1.095, 1.26)], [(0, [(0, 0), (.09, .25), (.20, .40), (.50, .665), (.73, .85), (1.10, 1.35), (1.57, 1.955), (1.72, 2.07)])], [(-.27, -.50, .78), (-.27, -.01, 1.295)], True)
@thing
def parked():
    """The one that stands in the shade: 2.3 m long, its front seat 92 cm high, the one behind it 82."""
    f = [(0, 0), (.09, .25), (.20, .425), (.50, .67), (.73, .925), (1.10, 1.36), (1.57, 1.86), (1.72, 1.98)]; _cart('parked', [(-1.245, -1.19), (-.865, -.80), (-.51, -.90), (-.06, -.37), (.50, .47), (.825, .80), (1.095, 1.14)], [(-.80, [(0, 0), (.09, .25), (.20, .425), (.50, .66), (.79, .83), (1.10, 1.30), (1.57, 1.86), (1.72, 1.98)]), (-.55, f)], [(-.27, -.58, .78), (-.27, -.31, 1.12)], False)



# ---- Cactus: grown here, after photos of Melocactus intortus and Opuntia stricta
def cloud(S, n, seed, k=5):
    """A soft noise that closes at its edges, mean 0, spread 1."""
    r = np.random.default_rng(seed); out = np.zeros((S, S), np.float32); w = 1.
    for i in range(k):
        g = np.pad(r.random((n << i, n << i)).astype(np.float32), 2, mode='wrap'); q = S // (n << i)
        if q < 1: break
        out += w * np.asarray(Image.fromarray(g).resize((S + 4 * q, S + 4 * q), Image.BICUBIC))[2 * q:2 * q + S, 2 * q:2 * q + S]; w *= .55
    return (out - out.mean()) / out.std()
def mix(a, b, k): k = np.clip(k, 0, 1); return a * (1 - (k[..., None] if np.ndim(k) else k)) + np.asarray(b, np.float32) * (k[..., None] if np.ndim(k) else k)
def ramp(a, b, x): x = np.clip((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x)
def relief(H, px, wrap=True):
    """Slopes out of heights; both in meters, px: how large a point of the picture is."""
    gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px[0]); gy = (np.roll(H, 1, 0) - np.roll(H, -1, 0)) / (2 * px[1]); N = np.stack([-gx, -gy, np.ones_like(gx)], -1); return (N / np.linalg.norm(N, axis=-1)[..., None] * .5 + .5).astype(np.float32)
class Shape:
    """Collects triangles with places on the sheet."""
    def __init__(s): s.P, s.F, s.U, s.n = [], [], [], 0
    def add(s, P, F, U): s.P.append(np.asarray(P, float)); s.F += [tuple(int(i) + s.n for i in f) for f in F]; s.U += [list(map(tuple, u)) for u in U]; s.n += len(P)
    def spike(s, a, b, r, uv, sides=3):
        a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; d /= np.linalg.norm(d); e = np.cross(d, [.3, .5, .8]); e /= np.linalg.norm(e); f = np.cross(d, e); t = np.linspace(0, 2 * np.pi, sides + 1)[:-1]; u0, u1 = uv; s.add(np.r_[[a + r * (np.cos(i) * e + np.sin(i) * f) for i in t], [b]], [(i, (i + 1) % sides, sides) for i in range(sides)], [[u0, u0, u1]] * sides)
    def mesh(s, name): return mesh(name, np.concatenate(s.P), s.F, [q for u in s.U for q in u])


@thing
def turk():
    """Turk's head: 14 ribs with bunches of spines, and the brown-red head of wool and bristles on top. The sheet: two ribs side by side, above them the head, above that the colors of the spines."""
    S = 1024; RIB = 14; BODY, HEAD = .62, .95; v, u = np.meshgrid((np.arange(S)[::-1] + .5) / S, (np.arange(S) + .5) / S, indexing='ij'); big, mid, fine = cloud(S, 4, 1), cloud(S, 16, 2), cloud(S, 64, 3, 3); rnd = np.random.default_rng(7)
    q = np.abs((u * 2) % 1 - .5) * 2 # 0 in the middle of a rib, 1 in the furrow
    c = np.array([.215, .265, .085]) * (1 + .13 * big + .10 * mid)[..., None]; c = mix(c, [.30, .33, .12], ramp(.45, .0, q) * .55); c = mix(c, [.075, .105, .035], ramp(.55, 1., q) * .8); t = v / BODY; c = mix(c, np.array([.27, .215, .14]) * (1 + .2 * mid + .15 * fine)[..., None], ramp(.30, .06, t + big * .04)); H = (1 - q) * .001 + fine * .00006
    px = (.10 / S, .34 / (S * BODY)); from PIL import ImageDraw; im = Image.new('L', (S * 2, S * 2)); d = ImageDraw.Draw(im); wool = np.zeros((S, S), np.float32); rows = 9; at = lambda j, k: ((j * .5 + .25), (j % 2 * .5 + .55 + k) / rows * BODY)
    for j in (0, 1):
        for k in range(rows):
            x, y = at(j, k)
            if y > BODY * .985: continue
            dx = (u - x) * .10; dy = (v - y) * .34 / BODY; wool = np.maximum(wool, ramp(.0052, .0022, np.hypot(dx, dy * .8)))
            for a in np.linspace(0, 2 * np.pi, 10)[:-1] + rnd.uniform(0, .6): l = rnd.uniform(.016, .028); X = x + math.cos(a) * l / .10; Y = y + math.sin(a) * l / .34 * BODY; d.line([(x * S * 2, (1 - y) * S * 2), (X * S * 2, (1 - Y) * S * 2)], fill=255, width=9)
    sp = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255 * (v < BODY); c = mix(c, np.array([.36, .25, .16]) * (1 + .25 * fine)[..., None], sp * .8); H = H + sp * .0009; c = mix(c, np.array([.50, .43, .31]) * (1 + .2 * fine)[..., None], wool); H += wool * .0016
    # The head: bristles that stand close together, brown and matted at the sides, orange red where it still grows
    h = (v - BODY) / (HEAD - BODY); hair = np.zeros((S, S), np.float32); im = Image.new('L', (S, S)); d = ImageDraw.Draw(im)
    for _ in range(9000): x, y = rnd.uniform(0, S), rnd.uniform(S * (1 - HEAD), S * (1 - BODY)); l = rnd.uniform(14, 34); a = rnd.normal(0, .45); [d.line([(x + o, y), (x + o + math.sin(a) * l, y - math.cos(a) * l)], fill=int(rnd.uniform(60, 255)), width=2) for o in (0, S, -S)]
    hair = np.asarray(im, np.float32) / 255; ring = .5 + .5 * np.sin(h * 34 + big * .8); hc = mix(np.array([.085, .040, .028]) * (.55 + .9 * hair)[..., None], np.array([.36, .085, .040]) * (.35 + 1.15 * hair)[..., None], ramp(.35, .80, h + mid * .05)); hc *= (.72 + .28 * ring * (h < .75) + .28 * (h >= .75))[..., None]; hc = mix(hc, [.42, .36, .29], ramp(1.3, 2.6, fine + mid) * .35 * (hair < .4)); top = v > BODY; c = np.where(top[..., None], hc, c); H = np.where(top, hair * .0014 + ring * .0006, H)
    strip = v > HEAD; sc = mix(np.array([.40, .30, .21])[None, None] * np.ones((S, S, 1)), [.27, .075, .045], ramp(.2, .9, u)); c = np.where(strip[..., None], sc, c); H = np.where(strip, 0, H); pics = dict(c=np.clip(c, .004, 1).astype(np.float32), n=relief(H, px), r=np.where(top, .92, np.where(wool > .4, .95, .62 + .05 * mid)).astype(np.float32), ao=None)
    def one(seed, tall, head, seg, rows_, spines, bristles, thick):
        R = np.random.default_rng(seed); s = Shape(); r0, hh = .112, .215 * tall; prof = lambda t: r0 * np.where(t < .35, .72 + .28 * np.sin(np.clip(t / .35, 0, 1) * np.pi / 2), np.sqrt(np.maximum(0, 1 - np.clip((t - .35) / .72, 0, 1) ** 2.6))) # a pear standing on its thin end
        lean = R.uniform(-.06, .06, 2); n = RIB * seg; T = np.r_[-.16, np.linspace(0, 1.06, rows_ - 1)]; ph_ = R.uniform(0, 6)
        def P(a, t, out=0): x = np.abs(((a / (2 * np.pi) * RIB) % 1) - .5) * 2; dep = .30 * np.clip(1.25 - t, .25, 1); w = 1 - x ** 1.25; r = prof(np.maximum(t, 0)) * (1 - dep * (1 - w)) * (1 + .03 * np.sin(a * 2 + ph_)) + out; z = t * hh; return np.stack(np.broadcast_arrays(np.cos(a) * r + lean[0] * z, np.sin(a) * r + lean[1] * z, z), -1)
        a = np.arange(n + 1) / n * 2 * np.pi; G = P(a[None, :], T[:, None]).reshape(-1, 3); F, U = [], []
        uu = lambda i: i / seg / 2; vv = lambda t: float(np.clip(t, 0, 1)) * BODY
        for i in range(rows_ - 1):
            for j in range(n): k = i * (n + 1) + j; F.append((k, k + 1, k + n + 2, k + n + 1)); U.append([(uu(j), vv(T[i])), (uu(j + 1), vv(T[i])), (uu(j + 1), vv(T[i + 1])), (uu(j), vv(T[i + 1]))])
        s.add(G, F, U)
        # the head
        m = 20 if seg > 3 else 9; z0 = hh * .90; hr = .043; Q = [(hr * 1.02, 0), (hr * 1.08, .3), (hr, .72), (hr * .82, .90), (hr * .5, .985), (0, 1.02)] if seg > 3 else [(hr * 1.05, 0), (hr, .74), (hr * .7, .95), (0, 1.02)]; b = np.arange(m + 1) / m * 2 * np.pi; G = np.concatenate([np.stack([np.cos(b) * r + lean[0] * (z0 + z * head), np.sin(b) * r + lean[1] * (z0 + z * head), np.full(m + 1, z0 + z * head)], 1) for r, z in Q]); F, U = [], []; vh = lambda z: BODY + .004 + (HEAD - BODY - .01) * min(1, z / 1.02 * min(1, .55 + head * 4) + (1 - min(1, .55 + head * 4)))
        for i in range(len(Q) - 1):
            for j in range(m): k = i * (m + 1) + j; F.append((k, k + 1, k + m + 2, k + m + 1)); U.append([(j / m * 2, vh(Q[i][1])), ((j + 1) / m * 2, vh(Q[i][1])), ((j + 1) / m * 2, vh(Q[i + 1][1])), (j / m * 2, vh(Q[i + 1][1]))])
        s.add(G, F, U); sv = (HEAD + 1) / 2
        for j in range(RIB):
            for k in range(rows):
                x, y = at(j % 2, k); t = y / BODY
                if t > .9 or t < .03: continue
                A = (j + .5) / RIB * 2 * np.pi; o, nrm = P(np.array(A), np.array(t)), P(np.array(A), np.array(t), .02); nrm = nrm - o; up = P(np.array(A), np.array(t + .02)) - o; nrm /= np.linalg.norm(nrm); up /= np.linalg.norm(up); nrm = nrm - up * nrm.dot(up); nrm /= np.linalg.norm(nrm); side = np.cross(nrm, up); b0 = R.uniform(0, 6)
                for i in range(spines):
                    mid_ = i == 0; an = b0 + i * 2 * np.pi / max(1, spines - 1); el = 1.3 if mid_ else R.uniform(.28, .75); l = R.uniform(.020, .033) * (1.05 if mid_ else 1); d_ = nrm * math.sin(el) + (up * math.sin(an) + side * math.cos(an)) * math.cos(el); s.spike(o - nrm * .001, o + d_ * l, thick, ((.05, sv), (.8, sv)))
        for i in range(bristles):
            f = R.uniform(0, 1); an = R.uniform(0, 2 * np.pi); z = f ** .7; rr = np.interp(z, [0, .3, .72, .9, .985], [hr * 1.02, hr * 1.08, hr, hr * .82, hr * .5]); o = np.array([math.cos(an) * rr, math.sin(an) * rr, z0 + z * head]); o[:2] += lean * o[2]; e = np.array([math.cos(an) * (1.1 - z), math.sin(an) * (1.1 - z), .35 + z]); e /= np.linalg.norm(e); s.spike(o - e * .002, o + e * R.uniform(.004, .010), .0007, ((.75, sv), (.98, sv)))
        return s.mesh('turk')
    for name, seed, tall, head in (('turk0', 1, 1.0, .062), ('turk1', 2, 1.12, .135)): save(name, [one(seed, tall, head, 6, 15, 10, 170, .0011), one(seed, tall, head, 4, 8, 5, 0, .0019), one(seed, tall, head, 2, 5, 0, 0, 0)], pics if name == 'turk0' else None, 1024, 512, shade=0)



@thing
def pear():
    """Prickly pear: flat pads that grow out of each other, spines in bunches, purple fruit and some yellow flowers. The sheet: an old pad on the left, a young one on the right, above that one plain colors: spine, fruit, flower, bark."""
    S = 1024; v, u = np.meshgrid((np.arange(S)[::-1] + .5) / S, (np.arange(S) + .5) / S, indexing='ij'); big, mid, fine = cloud(S, 4, 11), cloud(S, 16, 12), cloud(S, 64, 13, 3); rnd = np.random.default_rng(3); young = u > .5; x = (u * 2) % 1 - .5; y = np.where(young, v / .84, v); W, L = .155, .21 # a pad in meters
    c = np.where(young[..., None], np.array([.255, .335, .140]), np.array([.225, .285, .155])) * (1 + .12 * big + .09 * mid + .03 * fine)[..., None]; scar = ramp(1.15, 1.9, mid * .8 + big * .7 + fine * .25) * (~young); c = mix(c, np.array([.30, .235, .145]) * (1 + .25 * fine)[..., None], scar * .85); foot = ramp(.22, .02, y + mid * .03); c = mix(c, np.array([.25, .21, .14]) * (1 + .2 * mid)[..., None], foot * np.where(young, .35, .8)); edge = ramp(.80, 1., np.hypot(x * 2, (y - .52) * 2)); c = mix(c, [.33, .31, .14], edge * .35)
    H = mid * .00035 + fine * .00007 + scar * .0004; dots, wool, spine = [], np.zeros((S, S), np.float32), np.zeros((S, S), np.float32); from PIL import ImageDraw; im = Image.new('L', (S * 2, S * 2)); d = ImageDraw.Draw(im)
    for half in (0, 1):
        l = []
        for r in range(9):
            for k in range(-3, 4):
                a, b = (k + (r % 2) * .5) * .172 + rnd.normal(0, .012), .075 + r * .108 + abs(k) * -.018 + rnd.normal(0, .010)
                if math.hypot(a * 2, (b - .53) * 1.95) > .93 or b < .04: continue
                l.append((a, b)); X, Y = (a + .5 + half) / 2, b * (.84 if half else 1); dx, dy = (u - X) * 2 * W, (v - Y) / (.84 if half else 1) * L; q = np.hypot(dx, dy); m = (young == bool(half)); wool = np.maximum(wool, ramp(.0030, .0014, q) * m); H += np.exp(-(q / .006) ** 2) * .0010 * m
                for a2 in rnd.uniform(0, 6.3, 3 if half else 4): g = rnd.uniform(.006, .015); d.line([(X * S * 2, (1 - Y) * S * 2), ((X + math.cos(a2) * g / W / 2) * S * 2, (1 - Y - math.sin(a2) * g / L * (.84 if half else 1)) * S * 2)], fill=230, width=5)
        dots.append(l)
    sp = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; c = mix(c, [.50, .42, .25], sp * .75); c = mix(c, np.array([.34, .235, .13]) * (1 + .3 * fine)[..., None], wool); r = np.clip(.60 + .06 * mid + .2 * scar + .3 * wool, .3, 1)
    band = young & (v > .86); k = np.minimum(3, ((u - .5) * 8).astype(int)); plain = np.array([[.56, .46, .26], [.235, .030, .075], [.72, .50, .035], [.26, .215, .15]], np.float32)[k] * (1 + .10 * mid + .06 * fine)[..., None]; plain = np.where((k == 1)[..., None], mix(plain, [.12, .17, .06], ramp(.90, .87, v)), plain); c = np.where(band[..., None], plain, c); H = np.where(band, fine * .00005, H); pics = dict(c=np.clip(c, .004, 1).astype(np.float32), n=relief(H, (2 * W / S, L / S)), r=np.where(band, .6, r).astype(np.float32), ao=None)
    swatch = lambda i, a=.5, b=.5: (.5 + (i + a) / 8, .875 + b * .115)
    def grow(seed):
        """The pads of one plant: foot, side, up, face, size, sheet, how high it grows."""
        R = np.random.default_rng(seed); out = []; nz = lambda q: q / np.linalg.norm(q)
        def pad(o, n, up, s, dd):
            side = np.cross(up, n); out.append((o, side, up, n, s, 1 if dd <= 1 and R.random() < .75 else 0, dd, R.uniform(-.25, .25), R.uniform(.86, 1.1)))
            for _ in range(1 + int(R.random() * 2.2) if dd > 0 else 0):
                a = R.uniform(-1.0, 1.0); e = o + up * s * (.95 + math.cos(a) * .90) + side * math.sin(a) * s * .70; u2 = nz(up * math.cos(a) + side * math.sin(a) + np.array([R.uniform(-.3, .3), R.uniform(-.3, .3), .38])); t = R.uniform(-1.2, 1.2); n2 = n * math.cos(t) + np.cross(up, n) * math.sin(t); n2 = nz(n2 - u2 * n2.dot(u2)); pad(e, n2, u2, s * R.uniform(.74, .97), dd - 1)
        for i in range(4): a = i * 2.2 + R.uniform(-.5, .5); t = .45 if i else .08; up = nz(np.array([math.cos(a) * t, math.sin(a) * t, 1])); n = nz(np.array([-math.sin(a), math.cos(a), 0])); pad(np.array([math.cos(a) * .085 * i, math.sin(a) * .085 * i, -.05]), nz(n - up * n.dot(up)), up, R.uniform(.115, .155), 2 if i % 2 else 3 if i == 0 else 1)
        return out
    def one(seed, seg, rings, spines, extra):
        R = np.random.default_rng(seed + 50); s = Shape(); uv = lambda a, b, h: ((a + .5 + h) / 2, max(.004, b) * (.84 if h else 1)) # a, b: place on the pad, a from -.5 to .5
        for o, side, up, n, sz, h, dd, curl, slim in grow(seed):
            hw, ln, th = sz * .72 * slim, sz * 1.9, sz * .105; out = lambda t: hw * np.sin(np.pi * np.clip(t, 0, 1) ** .80) ** .70 * (.62 + .46 * t) # narrow at the foot, widest above the middle
            pt = lambda a, b, f: o + side * a + up * b + n * (f + curl * (a * a / hw * .5) - curl * sz * .1 * (b / ln) ** 2 * 3)
            T = np.linspace(.012, .995, rings + 1); X = np.linspace(-1, 1, seg + 1); P, F, U = [], [], []
            for f in (1, -1):
                k0 = len(P)
                for t in T:
                    w = out(t)
                    for x_ in X: g = math.sqrt(max(0, 1 - abs(x_) ** 2.6)); q = min(1, math.sqrt(max(0, 1 - abs(2 * t - 1) ** 6))); P.append(pt(x_ * w, t * ln, f * th * g * q * (1.35 - .5 * t)))
                for i in range(rings):
                    for j in range(seg):
                        a = k0 + i * (seg + 1) + j; q = (a, a + 1, a + seg + 2, a + seg + 1); w0, w1 = out(T[i]) / hw / 2.04, out(T[i + 1]) / hw / 2.04; z = [uv(X[j] * w0, T[i], h), uv(X[j + 1] * w0, T[i], h), uv(X[j + 1] * w1, T[i + 1], h), uv(X[j] * w1, T[i + 1], h)]
                        F.append(q if f < 0 else q[::-1]); U.append(z if f < 0 else z[::-1])
            P = np.array(P); ctr = o + up * ln * .5; e1, e2 = P[F[0][1]] - P[F[0][0]], P[F[0][3]] - P[F[0][0]]; nn = np.cross(e1, e2)
            if nn.dot(-n if True else n) < 0: F = [q[::-1] for q in F]; U = [q[::-1] for q in U]
            s.add(P, F, U)
            if spines:
                for a, b in dots[h]:
                    for f in (1, -1):
                        if R.random() > spines: continue
                        w = out(b) / hw / 2.04; x_ = a / max(w, .05)
                        if abs(x_) > .95: continue
                        g = math.sqrt(max(0, 1 - abs(x_) ** 2.6)); p0 = pt(a * hw * 2.04, b * ln, f * th * g * (1.35 - .5 * b)); d0 = n * f + side * a * 1.2
                        for _ in range(2): e = d0 + side * R.uniform(-.8, .8) + up * R.uniform(-.7, .7); s.spike(p0, p0 + e / np.linalg.norm(e) * R.uniform(.014, .030), .0009, (swatch(0), swatch(0)))
                for t in np.linspace(.18, .99, 8): # on the rim
                    for f in (1, -1):
                        w = out(t); p0 = pt(f * w * .985, t * ln, 0); d0 = side * f * (1.05 - t) + up * (t - .25)
                        for _ in range(2): e = d0 / np.linalg.norm(d0) + n * R.uniform(-.7, .7) + up * R.uniform(-.4, .4); s.spike(p0, p0 + e / np.linalg.norm(e) * R.uniform(.014, .030), .0009, (swatch(0), swatch(0)))
            if dd <= 1 and extra:
                for _ in range(4):
                    if R.random() > .42: continue
                    t = R.uniform(.80, .99); f = R.choice([-1, 1]); p0 = pt(f * out(t) * .97, t * ln, 0); d0 = side * f * (1.02 - t) * 2.2 + up * .8 + n * R.uniform(-.2, .2); d0 /= np.linalg.norm(d0); e1 = np.cross(d0, n); e1 /= np.linalg.norm(e1); e2 = np.cross(d0, e1); m = 8 if extra > 1 else 5; l = R.uniform(.030, .044); bloom = R.random() < .22; prof = [(.0055, 0), (.0105, .35), (.0125, .72), (.0105, .97), (.004, .93)]; b = np.arange(m + 1) / m * 2 * np.pi
                    G = np.concatenate([[p0 + d0 * z * l + (e1 * math.cos(i) + e2 * math.sin(i)) * r_ for i in b] for r_, z in prof]); F2 = [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(4) for j in range(m)]; U2 = [[swatch(1, .5, .1 + .8 * i / 4)] * 2 + [swatch(1, .5, .1 + .8 * (i + 1) / 4)] * 2 for i in range(4) for j in range(m)]
                    if np.dot(np.cross(G[1] - G[0], G[m + 1] - G[0]), G[0] - p0) < 0: F2 = [q[::-1] for q in F2]; U2 = [q[::-1] for q in U2]
                    s.add(G, F2, U2)
                    if bloom and extra > 1:
                        for i in range(9): a = i / 9 * 6.28 + R.uniform(-.1, .1); q = e1 * math.cos(a) + e2 * math.sin(a); g = np.cross(d0, q); o2 = p0 + d0 * l * .92; A = [o2 + q * .004 - g * .003, o2 + q * .004 + g * .003, o2 + q * .026 + d0 * .020 + g * .011, o2 + q * .028 + d0 * .026, o2 + q * .026 + d0 * .020 - g * .011]; s.add(A + A, [(0, 1, 2, 3), (0, 3, 4), (8, 7, 6, 5), (9, 8, 5)], [[swatch(2)] * 4, [swatch(2)] * 3, [swatch(2)] * 4, [swatch(2)] * 3])
        return s.mesh('pear')
    for i, seed in enumerate((4, 9)): save(f'pear{i}', [one(seed, 8, 8, .42, 2), one(seed, 4, 5, 0, 1), one(seed, 2, 3, 0, 0)], None if i else pics, 1024, 1024, shade=0)



def strip(p, colors, S, part=.1):
    """Room for plain colors above the pictures of a thing: they become a little lower, and `part` of the sheet holds one field for each color (linear, roughness)."""
    n = round(S * part); f = lambda a: np.concatenate([np.zeros((n, S, *a.shape[2:]), np.float32), np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((S, S - n), Image.LANCZOS), np.float32) / 255]); c, N, r = f(srgb(fit(p['c'], S))), (f(fit(p['n'], S)) if p['n'] is not None else np.ones((S, S, 3), np.float32) * [.5, .5, 1]), f(fit(p['r'], S)); no = cloud(S, 16, 5)[:n]; k = S // len(colors)
    for i, (q, ro) in enumerate(colors): c[:n, i * k:(i + 1) * k] = np.clip(srgb(np.array(q)) * (1 + .05 * no[:, i * k:(i + 1) * k, None]), 0, 1); r[:n, i * k:(i + 1) * k] = ro; N[:n, i * k:(i + 1) * k] = [.5, .5, 1]
    return dict(c=lin(c).astype(np.float32), n=N, r=r, ao=None)
def field(i, n, part=.1): return ((i + .5) / n, 1 - part / 2)
def squeeze(o, part=.1): l = o.data.uv_layers.active.data; a = np.empty(len(l) * 2, np.float32); l.foreach_get('uv', a); a[1::2] *= 1 - part; l.foreach_set('uv', a); return o
def lathe(prof, n, uv): b = np.arange(n + 1) / n * 2 * np.pi; return np.concatenate([np.stack([np.cos(b) * r, np.sin(b) * r, np.full(n + 1, z)], 1) for r, z in prof]), [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(len(prof) - 1) for j in range(n)], [[uv[i]] * 2 + [uv[i + 1]] * 2 for i in range(len(prof) - 1) for j in range(n)]


@thing
def half():
    """Half a coconut, open at the top, its edge at zero: the scan cut in two, with a hard shell and white flesh inside."""
    o, p = husk(1800); pick(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.bisect(plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_outer=True); bpy.ops.object.mode_set(mode='OBJECT'); squeeze(o); v = verts(o); e = v[v[:, 2] > -.002]; ang = np.arctan2(e[:, 1], e[:, 0]); q = np.argsort(ang); ang, rad = ang[q], np.hypot(e[q, 0], e[q, 1])
    n = 36; t = np.arange(n + 1) / n * 2 * np.pi; r = np.interp((t + np.pi) % (2 * np.pi) - np.pi, np.r_[ang - 2 * np.pi, ang, ang + 2 * np.pi], np.r_[rad, rad, rad]); shell, meat = field(0, 3), field(1, 3); rows = [(1, 0, shell), (.955, .0012, shell), (.95, .0008, meat), (.84, .0004, meat), (.80, -.004, meat), (.74, -.030, meat), (.58, -.062, meat), (.32, -.080, meat), (0, -.085, meat)]
    P = np.concatenate([np.stack([np.cos(t) * r * f, np.sin(t) * r * f, np.full(n + 1, z)], 1) for f, z, _ in rows]); F = [(i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j + 1, (i + 1) * (n + 1) + j) for i in range(len(rows) - 1) for j in range(n)]; U = [[rows[i + 1][2] if i == 1 else rows[i][2]] * 2 + [rows[i + 1][2]] * 2 for i in range(len(rows) - 1) for j in range(n)]; m = mesh('in', P, F, [x for u in U for x in u]); m.data.materials.append(o.data.materials[0]); m.data.uv_layers[0].name = o.data.uv_layers.active.name; o = join([m, o]); print(box(o)); save('half', [o], strip(p, [([.16, .085, .04], .8), ([.80, .77, .68], .5), ([.5, .5, .5], .6)], 512), 512, 256, shade=0)


@thing
def motor():
    """An outboard motor of about 15 horsepower, tipped up as it hangs on a skiff in the harbor: +y (z in the game: -y) is to the stern of the boat, the clamp at zero. No maker."""
    s = Shape(); n = 7; black, grey, steel, brass, rubber, red, white = [field(i, n, .5) for i in range(n)]
    def loft(rows, uv, m=20, e=2.6):
        """Rounded boxes above each other: (z, middle y, half width x, half width y), tops and bottoms closed."""
        t = np.arange(m + 1) / m * 2 * np.pi; f = lambda c: np.sign(c) * np.abs(c) ** (2 / e); rows = [(rows[0][0], rows[0][1], 1e-4, 1e-4)] + list(rows) + [(rows[-1][0], rows[-1][1], 1e-4, 1e-4)]; P = np.concatenate([np.stack([f(np.cos(t)) * a, y + f(np.sin(t)) * b, np.full(m + 1, z)], 1) for z, y, a, b in rows]); s.add(P, [(i * (m + 1) + j, i * (m + 1) + j + 1, (i + 1) * (m + 1) + j + 1, (i + 1) * (m + 1) + j) for i in range(len(rows) - 1) for j in range(m)], [[uv(rows[i][0]) if callable(uv) else uv] * 4 for i in range(len(rows) - 1) for j in range(m)])
    loft([(.30, .17, .118, .172), (.315, .17, .130, .188), (.335, .17, .134, .193)], grey); loft([(.338, .17, .130, .190), (.36, .17, .136, .196), (.44, .172, .137, .198), (.50, .178, .133, .190), (.545, .186, .122, .170), (.572, .195, .098, .135), (.585, .205, .060, .080)], black); loft([(.395, .172, .1385, .1995), (.425, .172, .1390, .2000)], white) # hood, with a pale band
    loft([(.10, .165, .062, .095), (.22, .165, .072, .115), (.30, .165, .095, .145)], grey); loft([(-.30, .175, .020, .072), (-.05, .170, .030, .082), (.10, .165, .058, .090)], black, 16, 2.2); loft([(-.245, .19, .085, .135), (-.235, .19, .085, .135)], black, 18, 3) # leg, with the plate over the propeller
    loft([(-.37, .175, .018, .066), (-.30, .175, .020, .072)], black, 14, 2.1); loft([(-.50, .150, .003, .030), (-.42, .165, .007, .062), (-.37, .175, .012, .066)], black, 12, 2) # the fin
    P, F, U = lathe([(1e-4, -.115), (.016, -.100), (.030, -.060), (.034, 0), (.033, .070), (.027, .105), (.027, .112)], 16, [black] * 7); P = P @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]) * [1, 1, 1] + [0, .175, -.36]; s.add(P, F, U)
    P, F, U = lathe([(.027, 0), (.030, .03), (.022, .07), (1e-4, .085)], 14, [grey] * 4); P = P @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]]); hub = np.array([0, .175 + .115, -.36]); s.add(P * [1, -1, 1] * [1, np.sign(-P[-1][1]) if P[-1][1] else 1, 1] + hub, F, U)
    for k in range(3): # blades
        a = k * 2 * np.pi / 3 + .4; G = [];
        for i, (r, w, tw) in enumerate(((.022, .020, .95), (.050, .040, .75), (.080, .046, .60), (.105, .030, .52), (.114, .008, .50))):
            for q in (-1, 0, 1): G.append((q * w * math.cos(tw), .035 + q * w * math.sin(tw) + (.004 if q == 0 else 0), r))
        G = np.array(G); R = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); G = G @ R.T + hub; F = [(i * 3 + j, i * 3 + j + 1, i * 3 + j + 4, i * 3 + j + 3) for i in range(4) for j in range(2)]; s.add(np.r_[G, G + [0, .003, 0]], F + [tuple(x + 15 for x in f[::-1]) for f in F], [[grey] * 4] * 16)
    for x in (-.075, .075): loft([(.02, .035, .012, .040), (.16, .025, .013, .055), (.20, .02, .013, .050)], steel, 10, 4); P = s.P[-1]; P[:, 0] += x
    loft([(.075, .055, .10, .020), (.115, .055, .10, .020)], steel, 10, 4)
    for x in (-.055, .055): P, F, U = lathe([(1e-4, 0), (.012, .002), (.012, .045), (.026, .046), (.026, .054), (1e-4, .055)], 10, [steel] * 6); s.add(P @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]]) * [1, -1, 1] + [x, -.02, .07], [f[::-1] for f in F], U)
    def rod(a, b, r, uv, m=10): a, b = np.array(a, float), np.array(b, float); P, F, U = tube(np.linspace(a, b, 2), r, m, 1); s.add(P, F, [[uv] * 4] * len(F)); s.add(np.r_[P[m:], [b]], [(i, (i + 1) % m, m) for i in range(m)], [[uv] * 3] * m)
    rod((.02, .02, .315), (.02, -.17, .345), .014, black); rod((.02, -.17, .345), (.02, -.32, .37), .019, rubber, 12); rod((0, -.018, .345), (0, -.030, .345), .017, rubber); rod((.05, -.012, .325), (.05, -.022, .325), .010, red)
    o = s.mesh('motor'); o.data.update(); pick(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); pick(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38)); move(o, Matrix.Translation((0, 0, -.12))); turn(o, x=-14); print(box(o), tris(o)); flat_ = dict(c=np.full((256, 256, 3), .1, np.float32), n=None, r=np.full((256, 256), .5, np.float32)); save('motor', [o], strip(flat_, [([.012, .013, .015], .28), ([.16, .17, .18], .42), ([.42, .43, .44], .38), ([.35, .24, .10], .4), ([.02, .02, .02], .85), ([.45, .03, .02], .5), ([.62, .63, .62], .35)], 256, .5), 256, 256, shade=0, q=(80, 80))


if __name__ == '__main__':
    for n in sys.argv[2:] or ALL: fresh(); ALL[n]()
