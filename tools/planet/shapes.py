# <blender python> shapes.py <game>/src/levels/planet/data : the large stones that one can tell apart, planet_shapes.bin. Made here and not scanned, after photographs of the most similar real things: Delicate Arch, the basalt of the Giant's Causeway, hoodoos, the slate needles of Skye and the round stones of Moeraki.
import sys, os, numpy as np, bpy
from scipy.spatial import Voronoi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pack import Pack, normals, shade; from noise import cells, fbm, noise, ridge, smooth
R = np.random.default_rng
def tube(n, m, f, ref=(0, 0, 1)):
    """A closed tube along a line. f(t): middle and two half widths"""
    t = np.linspace(0, 1, n + 1); C = np.array([f(v) for v in t], float); T = np.gradient(C[:, :3], axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); A = np.cross(np.broadcast_to(np.array(ref, float), T.shape), T); A /= np.linalg.norm(A, axis=1, keepdims=True); B = np.cross(T, A); w = np.arange(m) / m * 2 * np.pi
    p = (C[:, None, :3] + A[:, None] * (np.cos(w)[None, :, None] * C[:, None, 3:4]) + B[:, None] * (np.sin(w)[None, :, None] * C[:, None, 4:5])).reshape(-1, 3); i = np.arange(n)[:, None] * m + np.arange(m); j = np.arange(n)[:, None] * m + (np.arange(m) + 1) % m; tri = np.stack([i, j, i + m, j, j + m, i + m], -1).reshape(-1, 3)
    e = len(p); k = np.arange(m); q = (k + 1) % m; tri = np.r_[tri, np.c_[np.full(m, e), q, k], np.c_[np.full(m, e + 1), n * m + k, n * m + q]]; return np.r_[p, C[[0, -1], :3]], tri
def ball(n):
    """A ball with evenly spread corners"""
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n, radius=1); me = bpy.context.object.data; p = np.array([v.co[:] for v in me.vertices]); return p[:, [0, 2, 1]] * [1, 1, -1], np.array([f.vertices[:] for f in me.polygons])
def fewer(p, tri, want):
    """The same shape with fewer triangles"""
    me = bpy.data.meshes.new('m'); me.from_pydata(p.tolist(), [], tri.tolist()); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, want / len(tri)); q = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); q.calc_loop_triangles(); bpy.data.objects.remove(o)
    return np.array([v.co[:] for v in q.vertices]), np.array([t.vertices[:] for t in q.loop_triangles])
def beds(y, seed, thick):
    """Layers of harder and softer stone, one on top of the other: how far each stands out, 0 to 1, with a sharp upper edge"""
    r = R(seed); h = [-3.]; v = []
    while h[-1] < 30: h.append(h[-1] + thick * (.35 + r.random() ** 1.6 * 1.9)); v.append(r.random())
    h = np.array(h); v = np.array(v + [0.]); i = np.clip(np.searchsorted(h, y) - 1, 0, len(v) - 2); f = (y - h[i]) / (h[i + 1] - h[i]); return v[i] * (1 - .55 * smooth(.0, .30, .30 - f)) * (1 - .8 * smooth(.88, 1., f)), v[i]

def arch():
    """Two uneven legs of layered sandstone and the thin bridge between them, thicker on one side"""
    def f(t): w = np.pi * (1.07 - t * 1.14); k = abs(t - .46) * 2; foot = smooth(.75, 1.05, k); return [np.cos(w) * (5.6 + .5 * foot) + .5 * np.sin(w * 2), np.sin(w) * 9.4 - .4, np.sin(t * 5) * .5, 1.02 + .55 * k + 1.0 * foot + .28 * np.sin(t * 8 + 1), 1.42 + .75 * k + .9 * foot + .2 * np.sin(t * 11)]
    p, tri = tube(300, 128, f); n = normals(p, tri); out = n * [1, .35, 1]; out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; y = p[:, 1] + .35 * noise(p * [.22, .1, .22]) + p[:, 0] * .035; b, v = beds(y, 4, .62); side = np.clip(1 - np.abs(n[:, 1]) * 1.05, 0, 1)
    p = p + out * ((b - .45) * .42 * side + fbm(p * .42 + 3, 5) * .55 - smooth(.52, .9, ridge(p * [.55, .12, .55] + 9, 2)) * .20 * side)[:, None]; p[:, 1] += fbm(p * 1.3, 3) * .10; return p, tri, dict(bed=v, want=(11000, 900), reach=4)
def steps():
    """Six-sided columns, close together and all a little different. They climb in one turn around the middle, in steps that a cat can jump"""
    r = R(8); S = 1.02; P = np.array([[S * (q + .5 * s), S * .866 * s] for q in range(-12, 13) for s in range(-10, 11)]) + r.normal(size=(525, 2)) * .10
    for _ in range(3): V = Voronoi(P); P = np.array([V.vertices[V.regions[V.point_region[i]]].mean(0) if -1 not in V.regions[V.point_region[i]] and V.regions[V.point_region[i]] and np.hypot(*P[i]) < 8 else P[i] for i in range(len(P))])
    V = Voronoi(P); ps, ts, sh = [], [], []; o = 0
    for i, c in enumerate(P):
        d = np.hypot(*c)
        if d > 6.3 or (d > 4.4 and r.random() < (d - 4.4) * .42): continue
        w = np.arctan2(c[1], c[0]); h = .42 + max(0, 1 - d / 5.4) * 2.2 + (w + np.pi) / (2 * np.pi) * 4.6 * smooth(5.3, 3.6, d) + r.random() * .12 if d < 4.4 else .10 + r.random() * .42; q = V.vertices[V.regions[V.point_region[i]]]; q = q[np.argsort(np.arctan2(*(q - c).T[::-1]))]; q = c + (q - c) * .972; m = []
        for a, b in zip(q, np.roll(q, -1, 0)): n = max(2, int(np.hypot(*(b - a)) / .16)); m += [a + (b - a) * k / n for k in range(n)]
        m = np.array(m); u = m - c; L = np.linalg.norm(u, axis=1, keepdims=True); u /= L; H = np.arange(-1.2, h - .05, .30); tilt = r.normal(size=2) * .035; dish = r.random() * .06 - .02; rows = []
        for y in H: k = noise(np.c_[m * .9, np.full(len(m), y * .8 + i * 3.1)]) * .035 + .014 * np.sin((y + r.random() * .02) * 9 + i) ; rows.append(np.c_[m[:, 0] + u[:, 0] * k, np.full(len(m), y), m[:, 1] + u[:, 1] * k])
        chip = np.clip(noise(np.c_[m * 1.7, np.full(len(m), i * 1.7)]) - .12, 0, 1) * .5; top = lambda e, dy: np.c_[c[0] + u[:, 0] * (L[:, 0] - e), h + (m - c) @ tilt + dy, c[1] + u[:, 1] * (L[:, 0] - e)]
        rows += [top(0, -.05 - chip), top(.035 + chip * .5, -.004 - chip * .1), top(L[:, 0] * .55, dish + noise(np.c_[m * 2.1, np.full(len(m), i * 2.3)]) * .03)]; n = len(m); p = np.concatenate(rows + [[[c[0], h + dish * 1.3, c[1]]]]); a = np.arange(len(rows) - 1)[:, None] * n + np.arange(n); b = np.arange(len(rows) - 1)[:, None] * n + (np.arange(n) + 1) % n
        t = np.r_[np.stack([a, a + n, b, b, a + n, b + n], -1).reshape(-1, 3), np.c_[(len(rows) - 1) * n + np.arange(n), np.full(n, len(p) - 1), (len(rows) - 1) * n + (np.arange(n) + 1) % n]]; ps.append(p); ts.append(t + o); o += len(p); sh.append(np.full(len(p), r.random()))
    return np.concatenate(ps), np.concatenate(ts), dict(bed=np.concatenate(sh), want=(17000, 2600), reach=2.2, sharp=np.arccos(.8))
def pillar(i):
    """A pale pillar under a cap of harder stone, worn thin where the layers are soft"""
    h, l, seed = [(7.6, .5, 3), (5.9, -.6, 17), (9.0, .35, 29)][i]
    def f(t): w = 1.06 - .50 * t ** .8 + .22 * smooth(.10, 0, t) + [.34, .42, .30][i] * smooth([.80, .84, .77][i], [.85, .875, .84][i], t) * smooth(1.06, .95, t) - .42 * smooth([.95, .975, .93][i], 1., t); return [l * t * t + .16 * np.sin(t * 7 + i), -.9 + t * h, .2 * np.sin(t * 5 + i * 2), w * (1.05 + .2 * np.sin(i * 2)), w * (.85 - .1 * np.sin(i * 3))]
    p, tri = tube(230, 96, f, (0, 0, 1) if i % 2 else (1, 0, 0)); n = normals(p, tri); out = n * [1, .3, 1]; out /= np.linalg.norm(out, axis=1, keepdims=True) + 1e-9; y = p[:, 1] + .2 * noise(p * .5 + seed) + p[:, 0] * .06; b, v = beds(y, seed, .34); side = np.clip(1.1 - np.abs(n[:, 1]) * 1.1, 0, 1)
    p = p + out * ((b - .5) * .34 * side + fbm(p * .7 + seed, 5) * .34 - smooth(.55, .95, ridge(p * [1.1, .2, 1.1] + seed, 2)) * .14 * side)[:, None]
    q = p[:-2].reshape(-1, 96, 3) # no edge may be so sharp that it folds over the one below it
    for k in range(3): q[1:-1] = q[1:-1] * .5 + (q[:-2] + q[2:]) * .25; q = q * .6 + (np.roll(q, 1, 1) + np.roll(q, -1, 1)) * .2 if k < 1 else q
    p = np.r_[q.reshape(-1, 3), p[-2:]]; return p, tri, dict(bed=v, want=(5200, 1100), reach=2.4)
def needle():
    """Slate, broken along steep planes: every few meters another piece is gone, and what is left leans a little"""
    r = R(5); cut = [(np.array([np.cos(a), .16 + r.random() * .10, np.sin(a)]), r.random()) for a in np.arange(9) * .698 + r.random(9) * .5]
    def f(t): w = 2.45 * (1 - t) ** 1.05 + .16; return [np.sin(t * 2.4) * .9, -1.4 + t * 21.5, np.sin(t * 3.7 + 1) * .5, w, w * .82]
    p, tri = tube(300, 96, f); t = np.repeat(np.linspace(0, 1, 301), 96); t = np.r_[t, 0, 1]; ax = np.array([f(v)[:3] for v in t]); wide = np.array([f(v)[3] for v in t]); q = p - ax
    for d, k in cut: # flat faces that end at different heights
        for j in range(4): lo = (j + k) / 4; on = smooth(lo - .012, lo, t) * smooth(lo + .30, lo + .27, t); lim = wide * (.60 + .28 * ((k * 7.3 + j * .37) % 1)); e = np.clip(q @ d - lim, 0, None) * on; q = q - e[:, None] * d * .94
    p = ax + q; n = normals(p, tri); p = p + n * (fbm(p * [.9, .35, .9] + 2, 5) * .24 - smooth(.6, 1., ridge(p * [1.4, .22, 1.4] + 5, 2)) * .13)[:, None] * np.minimum(1, wide * 1.4)[:, None]; return p, tri, dict(bed=smooth(-.3, .3, noise(p * .35)), want=(8000, 520), reach=2.5)
def egg(i):
    """A round stone out of cracked mud: its skin is split into plates, and here and there one is missing"""
    p, tri = ball(6); r = R(40 + i); s = r.normal(size=(17, 3)); s /= np.linalg.norm(s, axis=1, keepdims=True)
    for _ in range(6): d = p @ s.T; w = d.argmax(1); s = np.array([p[w == k].mean(0) if (w == k).any() else s[k] for k in range(len(s))]); s /= np.linalg.norm(s, axis=1, keepdims=True)
    q = p + np.stack([noise(p * 3 + k * 9 + i) for k in range(3)], -1) * .13; e, w = cells(q, s); lift = r.random(len(s)); gone = (lift < [.0, .16, .30][i]) & (s[:, 1] > -.2); h = -.055 * smooth(.055, .0, e) - .012 * smooth(.14, .0, e) + (lift[w] - .5) * .028 - gone[w] * .075 * smooth(.0, .035, e) + fbm(p * 2.2 + i * 3, 5) * .035
    k = [1, .93, .97][i]; return p * (1 + h)[:, None] * [1.04, k, 1] + [0, k * .97, 0], tri, dict(bed=np.where(gone[w], 0., .4 + lift[w] * .6) * smooth(.0, .05, e), want=(4200, 320), reach=1.0)
def bedstone(i):
    """A flat stone, worn smooth and a little hollow on top, as rivers leave them and as cats like them"""
    p, tri = ball(6); r = np.hypot(p[:, 0], p[:, 2]); k = (r ** 3.4 + np.abs(p[:, 1]) ** 3.4) ** (-1 / 3.4); p = p * k[:, None]; r = r * k; w = np.arctan2(p[:, 2], p[:, 0]); o = np.stack([np.cos(w) * 1.1, np.sin(w) * 1.1, np.full(len(w), i * 4.7)], -1); e = 1 + noise(o) * .30 + noise(o * 2.3 + 5) * .12
    p = p * np.array([[.80, .205, .60], [.74, .235, .64], [.88, .185, .57]][i]) * np.stack([e, np.where(p[:, 1] < 0, 1.3, 1), e], -1); up = smooth(.02, .12, p[:, 1]); q = np.minimum(1, r); p[:, 1] += up * (-.040 * (1 - q * q) ** 1.5 + noise(p * [1.7, 0, 1.7] + i * 3) * .035); n = normals(p, tri); side = np.clip(1 - np.abs(n[:, 1]) * 1.2, 0, 1); b, v = beds(p[:, 1] + p[:, 0] * .08, 11 + i, .055); return p + n * (fbm(p * 3.1 + i * 7, 4) * .020 + side * (b - .4) * .030)[:, None], tri, dict(bed=np.clip(.5 + noise(p * 2.1 + i) * .8, 0, 1), want=(1500, 200), reach=.6)
def main(out):
    P = Pack(); ball(1)
    for name, f, a in [('arch', arch, ()), ('steps', steps, ()), *[(f'pillar{i}', pillar, (i,)) for i in range(3)], ('needle', needle, ()), *[(f'egg{i}', egg, (i,)) for i in range(3)], *[(f'bed{i}', bedstone, (i,)) for i in range(3)]]:
        p, tri, o = f(*a); bed = o['bed']
        from scipy.spatial import cKDTree; near = cKDTree(p)
        for lv, want in enumerate(o['want']):
            q, t = fewer(p, tri, want) if want < len(tri) else (p, tri)
            if o.get('sharp'): # flat faces: corners are doubled wherever two faces meet at an angle
                fn = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12; g = np.round(np.degrees(np.arctan2(fn[:, 2], fn[:, 0])) / 40) * (np.abs(fn[:, 1]) < .7) + 99 * (fn[:, 1] >= .7); key = np.c_[t.ravel(), np.repeat(g, 3)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); q, flat, t = q[t.ravel()][first], np.repeat(g, 3)[first], inv.ravel().reshape(-1, 3); n = normals(q, t, flat[:, None])
            else: n = normals(q, t)
            a = shade(q, n, t, o['reach'], 40, 0.); b = bed[near.query(q)[1]]; P.add(name, lv, q, n, t, None, np.c_[a, b, a, a], high=round(float(q[:, 1].max()), 2))
    P.write(f'{out}/planet_shapes.bin')
if __name__ == '__main__': main(sys.argv[1])
