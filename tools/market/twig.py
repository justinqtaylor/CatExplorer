# blender-python twig.py <pack> : four fir twigs, grown needle by needle and photographed from above: color, relief, outline (in the blue of the relief)
import bpy, sys, math, numpy as np
from PIL import Image
OUT = sys.argv[-1]; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; q = np.random.default_rng(3); V, F, C = [], [], []
def strip(p, d, l, w, z, c, lift):  # one needle: a thin roof of two faces
    d = np.array(d); n = np.array([-d[1], d[0]]); i = len(V); a = np.array(p); m = a + d * l * .55; e = a + d * l
    for (x, y), h in ((a, z), (m + n * w, z + lift * .55), (m, z + lift * .55 + w * .9), (m - n * w, z + lift * .55), (e, z + lift)): V.append((x, y, h)); C.append(c)
    F.extend([(i, i + 2, i + 1), (i, i + 3, i + 2), (i + 1, i + 2, i + 4), (i + 2, i + 3, i + 4)])
def shoot(p, th, L, r, z, l0=.046, w=.0021, step=300):
    """One shoot with its needles all around: dense and short, shorter and lighter toward the tip"""
    n = int(L * step); d0 = np.array([math.sin(th), math.cos(th)]); bow = .22 * q.normal()
    at = np.array(p, float); stem = [at.copy()]
    for k in range(n):
        t = k / n; b = th + bow * (t - .4); at = at + np.array([math.sin(b), math.cos(b)]) * L / n; stem.append(at.copy()); young = max(0, t - .72) * 1.6
        for sd in (-1, 1):
            a = b + sd * (1.02 - .42 * t ** 2 + .20 * q.normal()); l = l0 * (1 - .42 * t ** 4) * (.78 + .36 * q.random()); g = q.random(); strip(at, (math.sin(a), math.cos(a)), l, w, z + .006, (.036 + .034 * g + .05 * young, .098 + .062 * g + .08 * young, .044 + .030 * g + .01 * young, 1) if q.random() > .014 else (.16, .12, .05, 1), .010 + .024 * q.random())
        if k % 3 == 0: a = b + .75 * q.normal(); g = q.random(); strip(at, (math.sin(a), math.cos(a)), l0 * .72, w, z + .020, (.046 + .034 * g + .05 * young, .122 + .06 * g + .08 * young, .050 + .03 * g, 1), .022)
    i = len(V); K = [stem[0], stem[n // 2], stem[-1]]
    for k, c in enumerate(K):
        nn = np.array([-d0[1], d0[0]]) * r * (1 - .35 * k)
        for e, h in ((nn, 0), (nn * 0, r), (-nn, 0)): V.append((*(c + e), z + h)); C.append((.125, .080, .042, 1))
    for k in (0, 3): F.extend([(i + k, i + k + 1, i + k + 4, i + k + 3), (i + k + 1, i + k + 2, i + k + 5, i + k + 4)])
    return stem
for c in range(4):  # two whole boughs, and two smaller sprigs for garlands and tips
    ox, oy = (c % 2) - .5, .012 + (c // 2) - 1; big = c < 2; side = -1 if c % 2 else 1
    S = shoot((ox, oy), .05 * side, .90 if big else .86, .0085, .034, .044 if big else .056, .0021 if big else .0025)
    T = ((.10, .40), (.24, .39), (.38, .33), (.52, .27), (.65, .20), (.78, .13)) if big else ((.16, .36), (.42, .30), (.64, .19))
    for t, l in T:
        for sd in (-1, 1):
            u = t + .035 * (sd == side) + .02 * q.random(); th = sd * (.92 - .25 * t + .07 * q.normal()); p = S[int(u * (len(S) - 1))]; l1 = min(l * (.88 + .22 * q.random()), (.468 - abs(p[0] - ox)) / math.sin(abs(th)) - .02); B = shoot(p, th, l1, .0055, .016, .040 if big else .052, .0020 if big else .0024)
            if big and l1 > .24:  # and small ones on the side shoots
                for v, m in ((.42, .13), (.66, .09)): e = B[int(v * (len(B) - 1))]; shoot(e, th - sd * .62, m, .004, .012, .036, .0019); abs(e[0] - ox) < .30 and shoot(e, th + sd * .55, m * .8, .004, .012, .036, .0019)
me = bpy.data.meshes.new('t'); me.from_pydata(V, [], F); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array(C, np.float32).ravel()); o = bpy.data.objects.new('t', me); s.collection.objects.link(o)
m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); v = t.nodes.new('ShaderNodeAttribute'); v.attribute_name = 'c'; out = t.nodes.new('ShaderNodeOutputMaterial'); lk = t.links.new(v.outputs['Color'], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0]); me.materials.append(m)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2; co = bpy.data.objects.new('c', cam); co.location = (0, 0, 5); s.collection.objects.link(co); s.camera = co; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 48; s.cycles.use_denoising = False; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = 1024; s.view_settings.view_transform = 'Raw'; s.render.image_settings.file_format = 'OPEN_EXR' if False else 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.color_depth = '16'
def shot(f): s.render.filepath = f; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; a = np.empty(1024 * 1024 * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(1024, 1024, 4)[::-1]
A = shot(OUT + '/tw_c.png'); g = t.nodes.new('ShaderNodeNewGeometry'); mp = t.nodes.new('ShaderNodeVectorMath'); mp.operation = 'MULTIPLY_ADD'; mp.inputs[1].default_value = (.5, .5, .5); mp.inputs[2].default_value = (.5, .5, .5); t.links.new(g.outputs['Normal'], mp.inputs[0]); t.links.new(mp.outputs[0], e.inputs[0]); N = shot(OUT + '/tw_n.png')
al = A[..., 3]; col = A[..., :3].copy(); lin = lambda a: a; col = np.where(al[..., None] > .02, col, 0); from scipy.ndimage import distance_transform_edt as ed
ix = ed(al < .5, return_distances=False, return_indices=True); col = col[ix[0], ix[1]]; nn = N[..., :3][ix[0], ix[1]]; print('mean', col[al > .5].mean(0)); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
Image.fromarray(np.uint8(np.clip(srgb(col), 0, 1) * 255)).save(OUT + '/own_needle_c.png'); Image.fromarray(np.uint8(np.clip(np.dstack([nn[..., 0], nn[..., 1], al]), 0, 1) * 255)).save(OUT + '/own_needle_n.png')
