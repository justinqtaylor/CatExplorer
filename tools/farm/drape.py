"""The clothes of the scarecrow, first half: cut out, put on a stuffed body, and left to hang. Blender does the falling.
   python drape.py <cache folder> [trousers jacket sack]   writes <name>.npz: points, faces, and where every point was before it fell (for the weave)
z is up, x to his left hand, he looks toward -y. One unit is a meter."""
import sys, os, math, numpy as np, bpy, bmesh
from mathutils import Vector
OUT = sys.argv[1]; WANT = sys.argv[2:] or ['trousers', 'jacket', 'sack']; os.makedirs(OUT, exist_ok=True); rnd = np.random.default_rng(4)

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.gravity = (0, 0, -9.81); s.frame_start = 1; s.frame_end = 400; return s
def mesh(name, v, f):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(p) for p in v], [], [tuple(int(i) for i in q) for q in f]); m.update(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def tube(path, n=28, ends=True):
    """A closed tube along points (x, y, z, half width, half depth, how it is turned: the direction of its width)"""
    P = np.array([p[:3] for p in path], float); v = []; f = []
    for i, p in enumerate(path):
        t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t); side = np.array(p[5] if len(p) > 5 else (1, 0, 0), float); side -= t * side.dot(t); side /= np.linalg.norm(side); other = np.cross(t, side)
        for j in range(n): a = j / n * 2 * math.pi; v.append(P[i] + side * math.cos(a) * p[3] + other * math.sin(a) * p[4])
    for i in range(len(path) - 1):
        for j in range(n): k = (j + 1) % n; f.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if ends: f.append(tuple(range(n))[::-1]); f.append(tuple((len(path) - 1) * n + j for j in range(n)))
    return np.array(v), f
def curve(keys, n):
    """Smooth values between rows of numbers, the first number of each row says where"""
    K = np.array(keys, float); t = np.linspace(K[0, 0], K[-1, 0], n); from_ = [t]
    from scipy.interpolate import PchipInterpolator as C
    k = K if K[0, 0] < K[-1, 0] else K[::-1]; return np.column_stack([t] + [C(k[:, 0], k[:, i])(t) for i in range(1, K.shape[1])])
def join(parts):
    v = []; f = []; b = 0
    for q, g in parts: v.append(q); f += [tuple(i + b for i in k) for k in g]; b += len(q)
    return np.concatenate(v), f
def even(o, size, smooth=6):
    """One skin around everything, made of squares of the same size"""
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size; s = o.modifiers.new('s', 'SMOOTH'); s.factor = 0.5; s.iterations = smooth; return read(o)
def read(o):
    d = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(d); m = e.to_mesh(); v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', v); f = [tuple(p.vertices) for p in m.polygons]; e.to_mesh_clear(); return v.reshape(-1, 3), f
def cut(v, f, keep):
    """Only the faces whose middle is kept, and only what hangs together with the largest piece"""
    f = [q for q in f if keep(v[list(q)].mean(0))]; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    a = np.array([(q[i], q[(i + 1) % len(q)]) for q in f for i in range(len(q))]); n, lab = connected_components(coo_matrix((np.ones(len(a)), (a[:, 0], a[:, 1])), shape=(len(v), len(v))), directed=False); big = np.bincount(lab[a[:, 0]]).argmax(); f = [q for q in f if lab[q[0]] == big]
    use = np.unique([i for q in f for i in q]); new = -np.ones(len(v), int); new[use] = np.arange(len(use)); return v[use], [tuple(new[i] for i in q) for q in f]
def lumps(v, amount, size, seed=0):
    from mathutils import noise; return np.array([noise.noise(Vector(p) / size + Vector((seed * 7.1, seed * 3.3, 0))) for p in v])[:, None] * amount
def swell(v, f, amount, size, seed=0):
    o = mesh('t', v, f); n = np.empty(len(v) * 3); o.data.vertices.foreach_get('normal', n); bpy.data.objects.remove(o); return v + n.reshape(-1, 3) * lumps(v, amount, size, seed)
def solid(name, v, f, dist=0.004, fric=8.):
    o = mesh(name, v, f); o.modifiers.new('c', 'COLLISION'); c = o.collision; c.thickness_outer = dist; c.thickness_inner = 0.02; c.cloth_friction = fric; c.damping = 0.6; return o
def fall(name, v, f, pin, goal, frames, mass=0.35, stiff=14., bend=0.8, loose=0.05, inside=0., wind=None):
    """pin: 0..1 for every point, how much it is led to `goal` instead of hanging. It goes there in the first third of the time"""
    o = mesh(name, v, f); o.shape_key_add(name='a'); k = o.shape_key_add(name='b'); k.data.foreach_set('co', np.asarray(goal, float).ravel()); k.value = 0; k.keyframe_insert('value', frame=1); k.value = 1; k.keyframe_insert('value', frame=max(8, frames // 3)); g = o.vertex_groups.new(name='pin')
    for i in np.nonzero(pin > 0)[0]: g.add([int(i)], float(pin[i]), 'REPLACE')
    m = o.modifiers.new('cloth', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = stiff; s.shear_stiffness = stiff * 0.5; s.bending_stiffness = bend; s.tension_damping = s.compression_damping = 6; s.shear_damping = 5; s.bending_damping = 0.6; s.air_damping = 1.5; s.shrink_min = -loose; s.shrink_max = -loose
    if pin.any(): s.vertex_group_mass = 'pin'; s.pin_stiffness = 2.
    if inside: s.use_pressure = True; s.uniform_pressure_force = inside
    c = m.collision_settings; c.collision_quality = 4; c.distance_min = 0.004; c.use_self_collision = True; c.self_distance_min = 0.0035; c.self_friction = 6; m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    if wind: bpy.ops.object.effector_add(type='WIND', location=(0, 0, 0), rotation=wind[1]); e = bpy.context.object.field; e.strength = wind[0]; e.flow = 0; e.noise = 1.5
    import time; t = time.time(); S = bpy.context.scene
    for i in range(1, frames + 1):
        S.frame_set(i)
        if i % 10 == 0: print(name, i, round(time.time() - t, 1), flush=True)
    q, _ = read(o); return q
def save(name, **k): np.savez_compressed(os.path.join(OUT, name + '.npz'), **k)
def quads(f): return np.array([q if len(q) == 4 else (q[0], q[1], q[2], q[2]) for q in f], np.int32)

# ---- who is inside: straw, tied to two poles
BAR = lambda x: 1.500 - 0.045 * x          # the bar is not level
body = curve([(1.60, .040, .040), (1.55, .075, .062), (1.50, .165, .085), (1.44, .200, .108), (1.32, .190, .122), (1.20, .170, .118), (1.10, .140, .098), (1.00, .155, .108), (.90, .150, .105), (.80, .115, .085)], 40)
def torso(): v, f = tube([(0, 0, r[0], r[1], r[2]) for r in body], 40); return v + np.column_stack([lumps(v, .030, .11, 1), lumps(v, .030, .10, 2), lumps(v, 0, .1)]), f
def arm(s): v, f = tube([(s * x, 0.0, BAR(s * x) - .004, .034 + .012 * math.sin(x * 21 + s), .040 + .010 * math.sin(x * 17), (0, 1, 0)) for x in np.linspace(.10, .63, 26)], 18); return v + lumps(v, .014, .07, 3 + s), f
KNEE = {1: (.030, -.055), -1: (.018, -.030)}
def leg(s, r, z0, z1, n=30, m=28):
    out = []
    for z in np.linspace(z0, z1, n): t = (z0 - z) / (z0 - z1); b = math.sin(min(1, t) * math.pi); out.append((s * (.082 + .045 * t) + s * KNEE[s][0] * b, KNEE[s][1] * b + .012 * t, z, r(t), r(t) * 1.04))
    return tube(out, m)

if 'trousers' in WANT:
    fresh(); t_in = join([tube([(0, 0, z, .150, .104) for z in np.linspace(1.06, .84, 8)], 36), leg(1, lambda t: .066 - .012 * t, .90, .30), leg(-1, lambda t: .069 - .014 * t, .90, .28)]); o = mesh('in', *t_in); iv, jf = even(o, .014, 4); bpy.data.objects.remove(o); iv = swell(iv, jf, .026, .085, 9); solid('straw', iv, jf)
    t_out = join([tube([(0, 0, z, .186, .140) for z in np.linspace(1.10, .82, 10)], 40), leg(1, lambda t: .104 - .008 * t, .92, .24), leg(-1, lambda t: .106 - .008 * t, .92, .22)]); o = mesh('out', *t_out); v, f = even(o, .0115, 8); bpy.data.objects.remove(o); v, f = cut(v, f, lambda c: c[2] < 1.075 and c[2] > .262 + (.02 if c[0] > 0 else 0)); print('trousers', len(v), len(f))
    # The waist is gathered, and there is string round both legs a little over the end
    goal = v.copy(); pin = np.zeros(len(v)); w = v[:, 2] > 1.045; pin[w] = 1; a = np.arctan2(v[w, 1] / .140, v[w, 0] / .186); rr = 1 + .035 * np.sin(a * 13) ; goal[w, 0] = np.cos(a) * .162 * rr; goal[w, 1] = np.sin(a) * .116 * rr
    for s, z in ((1, .375), (-1, .350)):
        k = (np.abs(v[:, 2] - z) < .0085) & (v[:, 0] * s > 0); c = v[k].mean(0); d = v[k] - c; a = np.arctan2(d[:, 1], d[:, 0]); r = .058 * (1 + .06 * np.sin(a * 9 + s)); goal[k, 0] = c[0] + np.cos(a) * r; goal[k, 1] = c[1] + np.sin(a) * r; pin[k] = 1
    q = fall('trousers', v, f, pin, goal, 75, mass=.4, bend=1.1, loose=.07); save('trousers', v=q, f=quads(f), rest=v, inside=iv, insidef=quads(jf))
if 'jacket' in WANT:
    fresh(); T = np.load(os.path.join(OUT, 'trousers.npz')); o = mesh('in', *join([torso(), arm(1), arm(-1)])); iv, jf = even(o, .013, 5); bpy.data.objects.remove(o); solid('straw', iv, jf); solid('trousers', T['v'], T['f'], .005)
    coat = curve([(1.585, .083, .076), (1.555, .105, .086), (1.525, .175, .105), (1.48, .222, .130), (1.40, .238, .150), (1.25, .235, .160), (1.10, .228, .158), (.95, .245, .172), (.80, .262, .186), (.74, .268, .190)], 40)
    sleeve = lambda s: tube([(s * x, .004, BAR(s * x) - .016 - .012 * (x - .1), .083 - .020 * (x - .1), .088 - .022 * (x - .1), (0, 1, 0)) for x in np.linspace(.10, .74, 26)], 28)
    o = mesh('out', *join([tube([(0, 0, r[0], r[1], r[2]) for r in coat], 48), sleeve(1), sleeve(-1)])); v, f = even(o, .0112, 8); bpy.data.objects.remove(o)
    def keep(c):
        x, y, z = c
        if z > 1.560 and abs(x) < .2 or z < .770: return False # the neck; the sleeve on his right is higher than that
        if abs(x) > (.672 if x > 0 else .655): return False
        if y < 0 and abs(x) < .25: # open in front, a little further at the top and at the bottom
            half = .006 + .052 * max(0, (z - 1.24) / .32) + .045 * max(0, (1.0 - z) / .23) ** 1.4
            if abs(x + .012) < half: return False
        return True
    v, f = cut(v, f, keep); print('jacket', len(v), len(f)); goal = v.copy(); pin = np.zeros(len(v))
    # A rope round the middle draws it in
    k = np.abs(v[:, 2] - 1.115) < .009; k &= np.abs(v[:, 0]) < .3; a = np.arctan2(v[k, 1] / .158, v[k, 0] / .228); r = 1 + .040 * np.sin(a * 11 + 1); goal[k, 0] = np.cos(a) * .186 * r; goal[k, 1] = np.sin(a) * .140 * r; goal[k, 2] = 1.118 + .008 * np.sin(a + .7); pin[k] = 1
    # Along both arms it is tacked to the bar
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromPolygons([Vector(p) for p in iv], [tuple(q) for q in jf])
    for i in np.nonzero((np.abs(v[:, 1]) < .017) & (np.abs(v[:, 0]) > .13) & (v[:, 2] > 1.47))[0]:
        h = bvh.ray_cast(Vector((v[i][0], v[i][1], 2.)), Vector((0, 0, -1)))
        if h[0] is not None and h[0].z > 1.40: goal[i, 2] = h[0].z + .007; pin[i] = 1
    q = fall('jacket', v, f, pin, goal, 90, mass=.5, stiff=16., bend=1.6, loose=.045, wind=(9., (math.pi / 2, 0, .9))); save('jacket', v=q, f=quads(f), rest=v, inside=iv, insidef=quads(jf))
if 'sack' in WANT:
    fresh(); prof = [(1.955, .010), (1.950, .055), (1.930, .098), (1.89, .124), (1.83, .134), (1.77, .128), (1.71, .106), (1.67, .078), (1.63, .052), (1.60, .046), (1.50, .044)]; n = 34; p = curve([(a, b) for a, b in prof], 40)
    iv, jf = tube([(0, 0, r[0], r[1], r[1] * .97) for r in p], n); iv = iv + lumps(iv, .016, .075, 21) * (iv - np.array([0, 0, 1.8])) / .13; solid('straw', iv, jf)
    pr = curve([(1.975, .012), (1.972, .060), (1.955, .112), (1.915, .146), (1.85, .156), (1.70, .156), (1.60, .150), (1.51, .146)], 40); v, f = tube([(0, 0, r[0], r[1], r[1]) for r in pr], 60); o = mesh('out', v, f); v, f = even(o, .0088, 5); bpy.data.objects.remove(o); v, f = cut(v, f, lambda c: c[2] > 1.525); print('sack', len(v), len(f))
    goal = v.copy(); pin = np.zeros(len(v)); k = np.abs(v[:, 2] - 1.640) < .0075; a = np.arctan2(v[k, 1], v[k, 0]); r = .060 * (1 + .10 * np.sin(a * 12) + .05 * np.sin(a * 19 + 1)); goal[k, 0] = np.cos(a) * r; goal[k, 1] = np.sin(a) * r; goal[k, 2] = 1.652; pin[k] = 1
    q = fall('sack', v, f, pin, goal, 80, mass=.3, bend=.35, stiff=12., loose=.02); save('sack', v=q, f=quads(f), rest=v, inside=iv, insidef=quads(jf))
