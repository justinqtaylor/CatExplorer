# blender-python bake.py <work folder> look <picture> ex,ey,ez ax,ay,az [fov] [samples]   : a picture out of Cycles, to compare
# blender-python bake.py <work folder> real <picture> ex,ey,ez ax,ay,az [fov] [samples]   : the same with exactly the lamps that the bake uses
# blender-python bake.py <work folder> bake [quality] [uv,maps,dots,grid] [part,part]      : works out the light: once with the lamps, once with only the small lamps along the handrails, and on the bridge once more with only daylight in the window (`day` instead of maps,dots: only that one). A part may also be grid0, grid1 ...: then only those grids are made anew
import sys, os, json, math, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import kit, bpy, blend as bl  # kit first: it finds the geo and blend of tools/market
from blend import B, C, D
from layers import LAY, RAW
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; W = ARG[0]; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), *a, flush=True); pack = os.path.dirname(os.path.abspath(W)) + '/tex/pack'
w = pickle.load(open(W + '/world.pkl', 'rb')); G = w['G']; mean = json.load(open(pack + '/stack.json'))['mean']; LAMP, RAIL = [], []; MATS = {}
def material(i, pack, mean, relief=True, kind='room'):
    """One layer of the stack: color = tint * picture / its average; `kind` ink lets what is under it show"""
    if (i, kind) in MATS: return MATS[i, kind]
    m = D.materials.new(f'{kind}{i}'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .5
    def tex(f, data=False): n = N.new('ShaderNodeTexImage'); n.image = D.images.load(f, check_existing=True); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
    def attr(a): n = N.new('ShaderNodeAttribute'); n.attribute_name = a; return n
    def mth(op, x, y): n = N.new('ShaderNodeMath'); n.operation = op; [L.new(q, n.inputs[j]) if hasattr(q, 'links') else setattr(n.inputs[j], 'default_value', q) for j, q in enumerate((x, y))]; return n.outputs[0]
    c, r = tex(f'{pack}/{i}c.png'), tex(f'{pack}/{i}n.png', True); ti, ex = attr('tint'), attr('extra'); sx = N.new('ShaderNodeSeparateColor'); L.new(ex.outputs['Color'], sx.inputs[0]); rs = N.new('ShaderNodeSeparateColor'); L.new(r.outputs[0], rs.inputs[0]); n = N.new('ShaderNodeVectorMath'); n.operation = 'DIVIDE'; L.new(c.outputs[0], n.inputs[0]); n.inputs[1].default_value = mean
    x = N.new('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; L.new(n.outputs[0], x.inputs[0]); L.new(ti.outputs['Color'], x.inputs[1]); L.new(x.outputs[0], b.inputs['Base Color']); L.new(mth('SUBTRACT', .92, mth('MULTIPLY', sx.outputs[0], .85)), b.inputs['Roughness']); L.new(ti.outputs['Color'], b.inputs['Emission Color']); e = mth('MULTIPLY', sx.outputs[2], 1.); L.new(e, b.inputs['Emission Strength'])
    if i == LAY['metal'][0]: b.inputs['Metallic'].default_value = .75
    v = N.new('ShaderNodeValue'); v.name = 'KEY'; v.outputs[0].default_value = 1.; ee = mth('MULTIPLY', sx.outputs[2], v.outputs[0]); L.new(ee, b.inputs['Emission Strength']); (RAIL if kind == 'lens' else LAMP).append(v)
    if relief and i not in RAW: nm = N.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .8; cb = N.new('ShaderNodeCombineColor'); L.new(rs.outputs[0], cb.inputs[0]); L.new(rs.outputs[1], cb.inputs[1]); cb.inputs[2].default_value = 1.; L.new(cb.outputs[0], nm.inputs[1]); L.new(nm.outputs[0], b.inputs['Normal'])
    if kind == 'ink': tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); L.new(mth('GREATER_THAN', rs.outputs[2], .5) if i == LAY['ink'][0] else rs.outputs[2], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
    if kind == 'leaf': tr, tl, mx, my = (N.new('ShaderNode' + q) for q in ('BsdfTransparent', 'BsdfTranslucent', 'MixShader', 'MixShader')); L.new(x.outputs[0], tl.inputs[0]); my.inputs[0].default_value = .4; L.new(b.outputs[0], my.inputs[1]); L.new(tl.outputs[0], my.inputs[2]); L.new(mth('GREATER_THAN', rs.outputs[2], .5), mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(my.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])  # light goes through a leaf
    MATS[i, kind] = m; return m
s = bl.start(); s.world.node_tree.nodes['Background'].inputs[1].default_value = 0.; s.cycles.max_bounces = 8; s.cycles.diffuse_bounces = 7; s.render.threads_mode = 'FIXED'; s.render.threads = max(1, os.cpu_count() * 3 // 4); O = {}
for k, d in G.items():
    kind = k.split('_')[0]; d = dict(d, emit=d['emit'] * (16 if ARG[1] == 'look' else 16)); bl.material = lambda i, p, m, r=True, kind=kind: material(i, p, m, r, kind); O[k] = bl.mesh(d, k, pack, mean, relief=ARG[1] == 'look')
say('scene')
if ARG[1] == 'look':
    v = lambda t: [float(x) for x in t.split(',')]; bl.look(ARG[2], v(ARG[3]), v(ARG[4]), float(ARG[5]) if len(ARG) > 5 else 55, 1440, 900, int(ARG[6]) if len(ARG) > 6 else 96, float(ARG[7]) if len(ARG) > 7 else 0.); say('done')
if ARG[1] not in ('bake', 'real'): sys.exit()
REALLY = ARG[1] == 'real'; Qk = float(ARG[2]) if len(ARG) > 2 and not REALLY else 1.; WHAT = ARG[3].split(',') if len(ARG) > 3 else ['uv', 'maps', 'dots', 'grid']; ONLY = ARG[4].split(',') if len(ARG) > 4 else None; s.cycles.use_denoising = False; s.cycles.use_adaptive_sampling = False; s.cycles.sample_clamp_indirect = 0.; s.render.bake.margin = 6; s.render.bake.margin_type = 'EXTEND'; s.cycles.use_auto_tile = False
for m in D.materials: # what a surface looks like from the side does not matter for the light that falls on it
    if m.node_tree and 'Principled BSDF' in m.node_tree.nodes: m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.
for m in D.materials: # what glows is replaced by real lamps, which are found much faster
    if m.node_tree and 'Principled BSDF' in m.node_tree.nodes: q = m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; [m.node_tree.links.remove(l) for l in list(q.links)]; q.default_value = 0.
for k, o in O.items():  # what is printed lies a hair above what it is printed on, and would leave its shadow there
    if k.startswith('ink'): [setattr(o, q, False) for q in ('visible_diffuse', 'visible_shadow')]
REAL = []
for kind, at, x, y, d, L, wd, power, colour, spread in w['lights']:
    from mathutils import Matrix
    l = D.lights.new(kind, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = L, wd; l.energy = power * L * wd * math.pi; l.color = colour; l.spread = math.radians(spread); o = D.objects.new(kind, l); C.scene.collection.objects.link(o); R = np.eye(4); X, Z = B(np.asarray(x, float)), -B(np.asarray(d, float)); R[:3, 0], R[:3, 1], R[:3, 2], R[:3, 3] = X, np.cross(Z, X), Z, B(np.asarray(at, float)); o.matrix_world = Matrix(R.tolist()); REAL.append((kind, o))
def keys(which):
    for k, o in REAL: o.hide_render = k != which
if REALLY:  # the same lamps as in the bake, seen by a camera: what the game ought to look like
    keys('main'); v = lambda t: [float(x) for x in t.split(',')]; bl.look(ARG[2], v(ARG[3]), v(ARG[4]), float(ARG[5]) if len(ARG) > 5 else 55, 1280, 720, int(ARG[6]) if len(ARG) > 6 else 256); s.render.image_settings.file_format = 'OPEN_EXR'; D.images['Render Result'].save_render(ARG[2] + '.exr'); say('done'); sys.exit()
SIZE = w.get('size', {}); want = lambda k: ONLY is None or k in ONLY
SETS = lambda k: (() if 'day' in WHAT else ('main', 'rail')) + (('day',) if k.endswith(('_bridge', '_garden')) else ())
def alone(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active = o
if 'uv' in WHAT:
    for k in [q for q in O if q.startswith('room') and want(q)]:
        o = O[k]; me = o.data; me.uv_layers.new(name='light'); me.uv_layers.active = me.uv_layers['light']; alone(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=1.6 / SIZE[k], area_weight=0., correct_aspect=False, scale_to_bounds=False, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); a = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['light'].data.foreach_get('uv', a); np.save(f'{W}/uv_{k}.npy', a.reshape(-1, 3, 2)); say('uv', k, 'filled', round(float(sum(abs(np.cross(q[1] - q[0], q[2] - q[0])) for q in a.reshape(-1, 3, 2)) / 2), 3))
def load(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def smoothed(im, name):
    """Takes the grain out of a light picture"""
    f = f'{W}/{name}_raw.exr'; im.filepath_raw = f; im.file_format = 'OPEN_EXR'; im.save(); q = D.scenes.new('d'); q.use_nodes = True; t = q.node_tree; t.nodes.clear(); a, d, o = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('CompositorNodeComposite'); a.image = D.images.load(f); d.use_hdr = True; t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); q.render.resolution_x, q.render.resolution_y = im.size; q.render.resolution_percentage = 100; q.render.image_settings.file_format = 'OPEN_EXR'; q.render.image_settings.color_depth = '16'; q.render.filepath = f'{W}/{name}_soft.exr'; q.view_settings.view_transform = 'Raw'; bpy.ops.render.render(write_still=True, scene=q.name); return load(D.images.load(q.render.filepath))
if 'maps' in WHAT or 'day' in WHAT:
    for k in [q for q in O if q.startswith('room') and want(q)]:
        o = O[k]; me = o.data; layer = me.uv_layers.get('light') or me.uv_layers.new(name='light'); layer.data.foreach_set('uv', np.load(f'{W}/uv_{k}.npy').ravel()); me.uv_layers.active = layer
        for which in SETS(k):
            n, spp = (SIZE[k], 900) if which == 'main' else (SIZE[k] // 2, 500); keys(which); im = D.images.new(f'm_{k}_{which}', n, n, float_buffer=True, is_data=True)
            for m in me.materials: t = m.node_tree; q = t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage'); q.name = 'BAKE'; q.image = im; t.nodes.active = q; [setattr(e, 'select', False) for e in t.nodes]; q.select = True
            alone(o); s.cycles.samples = max(8, int(Qk * spp)); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True); a = smoothed(im, f'{k}_{which}'); np.save(f'{W}/map_{k}_{which}.npy', a[..., :3].astype(np.float16)); say('map', k, which, 'mean', a[..., :3].mean((0, 1)).round(3), 'p99', np.percentile(a[..., :3], 99.5).round(2)); D.images.remove(im)
unseen = lambda o: [setattr(o, q, False) for q in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow')]
def dots(o, spp): me = o.data; c = me.color_attributes.get('lit') or me.color_attributes.new('lit', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; alone(o); s.cycles.samples = max(8, int(Qk * spp)); s.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['lit'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3]
if 'dots' in WHAT or 'day' in WHAT:
    for k in [q for q in O if not q.startswith('room') and want(q)]:
        o = O[k]; copy = k.startswith('ink')
        if copy: me = o.data.copy(); n = np.empty(len(me.vertices) * 3, np.float32); v = n.copy(); me.vertices.foreach_get('co', v); v += B(G[k]['n']).astype(np.float32).ravel() * .004; me.vertices.foreach_set('co', v); me.materials.clear(); m = D.materials.new('plain'); m.use_nodes = True; me.materials.append(m); o = D.objects.new('c', me); C.scene.collection.objects.link(o); unseen(o)  # what is printed has holes: a plain copy just in front of it, seen by nobody else
        out = []
        for which in SETS(k): keys(which); a = dots(o, 6000 if which == 'main' else 2500); np.save(f'{W}/day_{k}.npy', a.astype(np.float16)) if which == 'day' else out.append(a); say('dots', k, which, a.mean(0).round(3), 'p99', np.percentile(a, 99.5).round(2))
        copy and D.objects.remove(o); out and np.save(f'{W}/dots_{k}.npy', np.stack(out).astype(np.float16))
if 'leaf' in WHAT:  # every leaf of the garden gets its own light, on its face and on its back. Little windows as below, that nobody sees
    from leaves import spots; P, N = (q.reshape(-1, 3) for q in spots(w['leaves'])); u = np.cross(N, [.3, .9, .2]); u /= np.linalg.norm(u, axis=1, keepdims=True); v = np.cross(N, u); V = np.stack([P + (u * math.cos(t) + v * math.sin(t)) * .006 for t in (0, 2.0944, 4.18879)], 1).reshape(-1, 3); T = np.arange(len(V)).reshape(-1, 3); me = D.meshes.new('leaflight'); me.vertices.add(len(V)); me.vertices.foreach_set('co', B(V).astype(np.float32).ravel()); me.loops.add(len(V)); me.loops.foreach_set('vertex_index', T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(V), 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(T), 3, np.int32)); me.update(); o = D.objects.new('leaflight', me); C.scene.collection.objects.link(o); m = D.materials.new('leaflight'); m.use_nodes = True; me.materials.append(m); unseen(o); out = []
    for which in ('main', 'rail', 'day'): keys(which); out.append(dots(o, 900 if which == 'main' else 300).reshape(-1, 2, 2, 3, 3).mean(3)); say('leaf', which, out[-1].mean((0, 1)).round(3).tolist(), 'p99', np.percentile(out[-1], 99.5).round(2))
    np.save(W + '/leaves.npy', np.stack(out).astype(np.float16)); D.objects.remove(o)
if 'grid' in WHAT:
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    # Every point looks six ways through tiny windows that throw no shadow themselves. Points inside a wall or a crate are marked, so that they can take the light of their neighbors
    DIR = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); solid = [d for k, d in G.items() if k.startswith('room')]; o_ = np.cumsum([0] + [len(d['p']) for d in solid]); tree = BVHTree.FromPolygons(np.concatenate([d['p'] for d in solid]).tolist(), np.concatenate([d['tri'] + q for d, q in zip(solid, o_)]).tolist(), all_triangles=True); done = []; mine = [int(k[4:]) for k in ONLY or () if k[:4] == 'grid']; had = pickle.load(open(W + '/grid.pkl', 'rb')) if mine else []
    for gi, b in enumerate(w['grid']):
        if mine and gi not in mine: done.append(had[gi]); continue
        nx, ny, nz = b['n']; Z, Y, X = np.meshgrid(np.arange(nz), np.arange(ny), np.arange(nx), indexing='ij'); Q = np.stack([X, Y, Z], -1).reshape(-1, 3) * b['s'] + b['o']; use = np.zeros(len(Q), bool)
        for i, q in enumerate(Q):
            if any(z['y'][0] < q[1] < z['y'][1] and z['r'][0] < math.hypot(q[0], q[2]) < z['r'][1] and abs(math.atan2(q[0], q[2])) < z['a'] for z in w['zones']): hits = [tree.ray_cast(Vector(q), Vector(d)) for d in DIR]; use[i] = sum(1 for h, d in zip(hits, DIR) if h[0] is not None and h[1].dot(Vector(d)) > 0) < 2
        P = Q[use]; V, N = [], []
        for d in DIR: u = np.cross(d, [.3, .9, .2]); u /= np.linalg.norm(u); v = np.cross(d, u); V.append(np.stack([P + d * .02 + (u * math.cos(t) + v * math.sin(t)) * .012 for t in (0, 2.0944, 4.18879)], 1)); N.append(np.broadcast_to(d, (len(P), 3, 3)))
        V = np.stack(V, 1).reshape(-1, 3); N = np.stack(N, 1).reshape(-1, 3); T = np.arange(len(V)).reshape(-1, 3); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); bad = (fn * N[T[:, 0]]).sum(1) < 0; T[bad] = T[bad][:, ::-1]; me = D.meshes.new('grid'); me.vertices.add(len(V)); me.vertices.foreach_set('co', B(V).astype(np.float32).ravel()); me.loops.add(len(V)); me.loops.foreach_set('vertex_index', T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(V), 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(T), 3, np.int32)); me.update(); o = D.objects.new('grid', me); C.scene.collection.objects.link(o); m = D.materials.new('grid'); m.use_nodes = True; me.materials.append(m); unseen(o); out = []
        for which in ('main', 'rail'): keys(which); f = np.zeros((len(Q), 6, 3), np.float32); f[use] = dots(o, 700).reshape(-1, 6, 3, 3).mean(2); out.append(f.reshape(nz, ny, nx, 6, 3))
        D.objects.remove(o); done.append(dict(b, use=use.reshape(nz, ny, nx), main=out[0], rail=out[1])); say('grid', b['n'], 'points', int(use.sum()), out[0][use.reshape(nz, ny, nx)].mean((0, 1)).round(3))
    pickle.dump(done, open(W + '/grid.pkl', 'wb'), -1)
say('done')
