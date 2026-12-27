# blender-python bake.py <work folder> [quality] [what,what] : works out the light of the market with Cycles. For big plain things a picture of the light, for small round ones a value in each corner,
# and for whatever moves a grid of points: how much light arrives there, and from where.
import sys, time, json, pickle, os, math, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import bpy, blend as bl, build as bd
from blend import B, C, D
ARG = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]; W = ARG[0]; Qk = float(ARG[1]) if len(ARG) > 1 else 1.; WHAT = ARG[2].split(',') if len(ARG) > 2 else ['uv', 'maps', 'dots', 'grid']; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), *a, flush=True)
w = pickle.load(open(W + '/world.pkl', 'rb')); G = w['G']; pack = os.path.dirname(W) + '/tex/pack'; mean = json.load(open(pack + '/stack.json'))['mean']; s = bl.start(); s.cycles.max_bounces = 7; s.cycles.diffuse_bounces = 6; s.cycles.use_denoising = False; s.render.bake.margin = 6; s.render.bake.margin_type = 'EXTEND'; s.cycles.use_auto_tile = False
s.render.threads_mode = 'FIXED'; s.render.threads = max(1, os.cpu_count() * 3 // 4)  # the rest of the machine stays free
SIZE = dict(house=2048, near=3072, far=2048, near2=2560, ground=2048, ground2=1536, ground3=768, field=1024); DOTS = ['goods', 'green', 'farv', 'farf', 'goods2', 'green2']
O = {k: bl.mesh(d, k, pack, mean, relief=False) for k, d in G.items()}; bl.lines(w['lines'], groups=(0, 1)); [bl.spot(*a) for a in w['spots']]; [bl.lamp(*a) for a in w['glow']]
# the people stand in the light as well: a dark shape for each, that only throws a shadow
def body(x, z, h=1.72, y=0.):
    me = D.meshes.new('body'); import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.); bm.to_mesh(me); m = D.materials.get('body') or D.materials.new('body'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.10, .08, .07, 1); me.materials.append(m)
    for c, r in (((x, y + h * .52, z), (.23, h * .36, .17)), ((x, y + h * .91, z), (.105, h * .09, .12))): o = D.objects.new('body', me); C.scene.collection.objects.link(o); o.location = B(np.array(c)); o.scale = (r[0], r[2], r[1]); o.visible_camera = False
K = w['mark']; at = lambda m, x=0., z=0.: (m['x'] + x * math.cos(m['yaw']) + z * math.sin(m['yaw']), m['z'] - x * math.sin(m['yaw']) + z * math.cos(m['yaw']))
for n, m in K.items():
    if n in ('roaster', 'seller') or n in ('wine', 'wine2', 'choc', 'cozonac', 'hats', 'candles', 'honey', 'grill', 'rugs', 'wreaths', 'baskets', 'spoons', 'fruit', 'tea', 'cans', 'smaranda', 'ion', 'matei'): body(m['x'], m['z'], y=m['y'])
    if n in ('ginger', 'cheese', 'toys'): body(*at(m, 0, .1), 1.66, .09)
    if n == 'potter': body(m['x'], m['z'], 1.28, m['y'])
    if n == 'wool': body(*at(m, 2.05, .85), 1.25)
say('scene', len(D.objects))
def alone(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active = o
if 'uv' in WHAT:
    for k in [q for q in ('house', 'near', 'far', 'near2') if len(ARG) < 4 or q in ARG[3].split(',')]:
        o = O[k]; me = o.data; me.uv_layers.new(name='light'); me.uv_layers.active = me.uv_layers['light']; alone(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=1.5 / SIZE[k], area_weight=0., correct_aspect=False, scale_to_bounds=False, margin_method='FRACTION'); bpy.ops.object.mode_set(mode='OBJECT'); a = np.empty(len(me.loops) * 2, np.float32); me.uv_layers['light'].data.foreach_get('uv', a); np.save(f'{W}/uv_{k}.npy', a.reshape(-1, 3, 2)); say('uv', k, 'filled', round(float(sum(abs(np.cross(q[1] - q[0], q[2] - q[0])) for q in a.reshape(-1, 3, 2)) / 2), 3), a.min(), a.max())
def load(im): a = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)
def smoothed(im, name):
    """Takes the grain out of a light picture"""
    f = f'{W}/{name}_raw.exr'; im.filepath_raw = f; im.file_format = 'OPEN_EXR'; im.save(); q = D.scenes.new('d'); q.use_nodes = True; t = q.node_tree; t.nodes.clear(); a, d, o = t.nodes.new('CompositorNodeImage'), t.nodes.new('CompositorNodeDenoise'), t.nodes.new('CompositorNodeComposite'); a.image = D.images.load(f); d.use_hdr = True; t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0]); q.render.resolution_x, q.render.resolution_y = im.size; q.render.resolution_percentage = 100; q.render.image_settings.file_format = 'OPEN_EXR'; q.render.image_settings.color_depth = '16'; q.render.filepath = f'{W}/{name}_soft.exr'; q.view_settings.view_transform = 'Raw'; bpy.ops.render.render(write_still=True, scene=q.name); return load(D.images.load(q.render.filepath))
if 'maps' in WHAT:
    for k in [q for q in SIZE if len(ARG) < 4 or q in ARG[3].split(',')]:
        o = O[k]; me = o.data; n = SIZE[k]; layer = me.uv_layers.get('light') or me.uv_layers.new(name='light')
        if k in bd.BOX: x0, z0, x1, z1 = bd.BOX[k]; vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi); p = G[k]['p'][vi]; layer.data.foreach_set('uv', np.stack([(p[:, 0] - x0) / (x1 - x0), 1 - (p[:, 2] - z0) / (z1 - z0)], 1).astype(np.float32).ravel())
        elif os.path.exists(f'{W}/uv_{k}.npy'): layer.data.foreach_set('uv', np.load(f'{W}/uv_{k}.npy').ravel())
        me.uv_layers.active = layer; im = D.images.new('m_' + k, n, n, float_buffer=True)
        for m in me.materials: t = m.node_tree; q = t.nodes.get('BAKE') or t.nodes.new('ShaderNodeTexImage'); q.name = 'BAKE'; q.image = im; t.nodes.active = q; [e.select_set(False) if 0 else setattr(e, 'select', False) for e in t.nodes]; q.select = True
        alone(o); s.cycles.samples = int(Qk * (1400 if k not in ('field', 'ground2', 'ground3') else 900)); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True); a = smoothed(im, k); np.save(f'{W}/map_{k}.npy', a[..., :3].astype(np.float16)); say('map', k, 'mean', a[..., :3].mean((0, 1)).round(3), 'p99', np.percentile(a[..., :3], 99.5).round(2))
unseen = lambda o: [setattr(o, q, False) for q in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow')]
def dots(o, spp): me = o.data; c = me.color_attributes.new('lit', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color = c; alone(o); s.cycles.samples = int(Qk * spp); s.render.bake.target = 'VERTEX_COLORS'; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); a = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['lit'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3]
if 'dots' in WHAT:
    for k in [q for q in DOTS if len(ARG) < 4 or q in ARG[3].split(',')]:
        o = O[k]
        if k in ('green', 'farf', 'green2'):  # cards with holes: a copy that stands a little in front of them, and is seen by nobody else
            me = o.data.copy(); n = np.empty(len(me.vertices) * 3, np.float32); v = n.copy(); me.vertices.foreach_get('co', v); v += B(G[k]['n']).astype(np.float32).ravel() * .004; me.vertices.foreach_set('co', v); me.materials.clear(); m = D.materials.new('plain'); m.use_nodes = True; me.materials.append(m); o = D.objects.new('c', me); C.scene.collection.objects.link(o); unseen(o)
        a = dots(o, 1500 if k in ('goods', 'green') else 1000 if k[-1] == '2' else 700); o is O[k] or bpy.data.objects.remove(o); np.save(f'{W}/dots_{k}.npy', a.astype(np.float16)); say('dots', k, a.mean(0).round(3), 'p99', np.percentile(a, 99.5).round(2))
if 'grid' in WHAT:
    # fine near the stalls, coarse over the whole square. Every point looks six ways through tiny windows that throw no shadow themselves
    BOX = [dict(o=[41.05, .12, -53.], s=[.45, .4, .45], n=[80, 9, 153]), dict(o=[-62., .3, -54.], s=[2., 1.5, 2.], n=[81, 8, 55])]; DIR = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); out = []
    for b in BOX:
        nx, ny, nz = b['n']; Z, Y, X = np.meshgrid(np.arange(nz), np.arange(ny), np.arange(nx), indexing='ij'); P = np.stack([X, Y, Z], -1).reshape(-1, 3) * b['s'] + b['o']; V, N = [], []
        for d in DIR: u = np.cross(d, [.3, .9, .2]); u /= np.linalg.norm(u); v = np.cross(d, u); an = [0, 2.0944, 4.18879]; V.append(np.stack([P + d * .02 + (u * math.cos(t) + v * math.sin(t)) * .012 for t in an], 1)); N.append(np.broadcast_to(d, (len(P), 3, 3)))
        V = np.stack(V, 1).reshape(-1, 3); N = np.stack(N, 1).reshape(-1, 3); T = np.arange(len(V)).reshape(-1, 3); fn = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); bad = (fn * N[T[:, 0]]).sum(1) < 0; T[bad] = T[bad][:, ::-1]; me = D.meshes.new('grid'); me.vertices.add(len(V)); me.vertices.foreach_set('co', B(V).astype(np.float32).ravel()); me.loops.add(len(V)); me.loops.foreach_set('vertex_index', T.astype(np.int32).ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(V), 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(T), 3, np.int32)); me.update(); o = D.objects.new('grid', me); C.scene.collection.objects.link(o); m = D.materials.new('grid'); m.use_nodes = True; me.materials.append(m)
        unseen(o)
        a = dots(o, 800).reshape(nz, ny, nx, 6, 3, 3).mean(4); out.append(a); bpy.data.objects.remove(o); say('grid', b['n'], a.mean((0, 1, 2, 3)).round(3))
    pickle.dump(dict(box=BOX, val=out), open(W + '/grid.pkl', 'wb'), -1)
say('done')
