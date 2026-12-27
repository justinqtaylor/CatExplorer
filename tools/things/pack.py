"""Makes the small files of public/photo/things out of scanned and modeled things: shrinks the mesh, puts all its pictures onto one sheet and packs it.
Needs Blender as a Python module (bpy 4.5), numpy and Pillow with AVIF. make.py says what is done with each thing."""
import bpy, os, sys, json, gzip, math, numpy as np
from mathutils import Matrix, Vector, Euler
from PIL import Image
OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../../public/photo/things')) + '/'


def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.use_denoising = False
    try:
        p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
        for d in p.devices: d.use = True
        s.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)


def pick(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[-1]


def load(path, keep=None, drop=None):
    """One object out of everything in the file, in meters, its transforms applied. keep, drop: tests on the name of a piece or its material."""
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(path)); bpy.context.view_layer.update(); new = [o for o in bpy.data.objects if o not in old]; ms = []
    for o in new:
        if o.type != 'MESH': continue
        n = o.name + '|' + '|'.join(m.name for m in o.data.materials if m)
        if (keep and not keep(n)) or (drop and drop(n)): continue
        ms.append(o)
    for o in ms:
        M = o.matrix_world.copy(); o.data = o.data.copy(); o.parent = None; o.data.transform(M); o.matrix_world = Matrix()
        if M.determinant() < 0: o.data.flip_normals()
    for o in new:
        if o not in ms: bpy.data.objects.remove(o, do_unlink=True)
    pick(*ms)
    if len(ms) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.animation_data_clear(); return o


def box(o): v = verts(o); return v.min(0), v.max(0)
def verts(o): v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); return v.reshape(-1, 3)
def setverts(o, v): o.data.vertices.foreach_set('co', np.asarray(v, np.float32).ravel()); o.data.update()
def move(o, M): o.data.transform(M); o.data.update(); return o
def turn(o, x=0, y=0, z=0): return move(o, Euler([math.radians(a) for a in (x, y, z)]).to_matrix().to_4x4())
def scale(o, s): return move(o, Matrix.Diagonal((*(s if hasattr(s, '__len__') else (s,) * 3), 1)))
def floor(o, x=True):
    """Onto the floor, its middle over zero."""
    a, b = box(o); return move(o, Matrix.Translation((-(a[0] + b[0]) / 2 if x else 0, -(a[1] + b[1]) / 2 if x else 0, -a[2])))


def copy(o, name='low'): c = o.copy(); c.data = o.data.copy(); c.name = name; bpy.context.scene.collection.objects.link(c); return c
def tris(o): o.data.calc_loop_triangles(); return len(o.data.loop_triangles)


def weld(o, d=1e-4): pick(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=d); bpy.ops.object.mode_set(mode='OBJECT'); return o
def reduce(o, n):
    pick(o); k = n / max(1, tris(o))
    if k < 1: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = k; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    return o


def cut(o, where):
    """Throws away the triangles whose middle fulfils where(middles, normals)."""
    n = len(o.data.polygons); c = np.empty(n * 3, np.float32); o.data.polygons.foreach_get('center', c); q = np.empty(n * 3, np.float32); o.data.polygons.foreach_get('normal', q); s = where(c.reshape(-1, 3), q.reshape(-1, 3))
    pick(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); o.data.polygons.foreach_set('select', s); o.data.update(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.delete(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT'); return o


def unwrap(o, margin=.004, angle=66):
    pick(o)
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='sheet'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, correct_aspect=False); bpy.ops.object.mode_set(mode='OBJECT'); return o


def grab(img): a = np.empty(img.size[0] * img.size[1] * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(img.size[1], img.size[0], 4)[::-1]


def bake(high, low, size, cage=.01, far=None, samples=24, ao=1., aod=.25):
    """The colors, the relief and the roughness of `high` onto the sheet of `low`, and how much sky a spot sees into the color."""
    s = bpy.context.scene; s.cycles.samples = samples; m = bpy.data.materials.new('sheet'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); m.node_tree.nodes.active = t; low.data.materials.clear(); low.data.materials.append(m); low.data.polygons.foreach_set('material_index', np.zeros(len(low.data.polygons), np.int32)); low.data.update()
    res = {}; mats = [x for x in high.data.materials if x]; b = s.render.bake; b.use_selected_to_active = high is not low; b.cage_extrusion = cage; b.max_ray_distance = far or cage * 2.5; b.margin = max(4, size // 128); b.use_clear = True
    def emit(sock, plain):
        undo = []
        for x in mats:
            nt = x.node_tree; p = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output); e = nt.nodes.new('ShaderNodeEmission'); was = o.inputs[0].links[0].from_socket if o.inputs[0].links else None
            if p:
                i = p.inputs[sock]
                if i.links: nt.links.new(i.links[0].from_socket, e.inputs[0])
                else: v = i.default_value; e.inputs[0].default_value = tuple(v) if hasattr(v, '__len__') else (v, v, v, 1)
            else: # unlit: its picture is all there is
                q = sock == 'Base Color' and next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image), None); e.inputs[0].default_value = plain
                if q: nt.links.new(q.outputs[0], e.inputs[0])
            nt.links.new(e.outputs[0], o.inputs[0]); undo.append((nt, o, was, e))
        return undo
    def back(undo):
        for nt, o, was, e in undo:
            if was: nt.links.new(was, o.inputs[0])
            nt.nodes.remove(e)
    def go(kind, **k):
        im = bpy.data.images.new(kind, size, size, float_buffer=True, alpha=True); im.colorspace_settings.name = 'Non-Color'; t.image = im; pick(high, low) if high is not low and kind != 'AO' else pick(low); bpy.ops.object.bake(type=kind, **k); a = grab(im).copy(); bpy.data.images.remove(im); return a
    u = emit('Base Color', (.5, .5, .5, 1)); res['c'] = go('EMIT'); back(u); u = emit('Roughness', (.8, .8, .8, 1)); res['r'] = go('EMIT')[..., 0]; back(u); res['n'] = go('NORMAL')[..., :3]
    if ao:
        w = s.world or bpy.data.worlds.new('w'); s.world = w; w.light_settings.distance = aod; s.cycles.samples = 64; b.use_selected_to_active = False; hid = high is not low and (setattr(high, 'hide_render', True) or True); a = go('AO')[..., 0]; high.hide_render = False; res['ao'] = a
    return res


def srgb(x): x = np.clip(x, 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - .055)
def lin(x): return np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4)
def own(o, slot=0):
    """The pictures a thing brings along: color (linear), relief, roughness, shade."""
    nt = o.data.materials[slot].node_tree; p = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not p: H = lin(grab(next(n for n in nt.nodes if n.type == 'TEX_IMAGE').image)[..., :3]); return dict(c=H, n=None, r=np.full(H.shape[:2], .8, np.float32), ao=None)
    def pic(n):
        i = p.inputs[n]
        if not i.links: return None, i.default_value
        k = i.links[0].from_node; ch = None
        while k.type != 'TEX_IMAGE':
            if k.type in ('SEPARATE_COLOR', 'SEPRGB'): ch = {'Red': 0, 'Green': 1, 'Blue': 2}.get(i.links[0].from_socket.name, 1) if ch is None else ch
            q = next((x for x in k.inputs if x.links and x.name in ('Color', 'Image', 'A', 'Color1', 'Color2', 'B', 'Value')), None) or next(x for x in k.inputs if x.links); k = q.links[0].from_node
        return k.image, ch
    c, d = pic('Base Color'); r, rc = pic('Roughness'); n, _ = pic('Normal'); H = grab(c)[..., :3] if c else np.ones((512, 512, 3), np.float32) * np.array(d[:3], np.float32); H = lin(H) if c else H
    R = grab(r) if r else None; return dict(c=H, n=grab(n)[..., :3] if n else None, r=R[..., rc if rc is not None else 1] if r else np.full(H.shape[:2], rc if isinstance(rc, float) else .7, np.float32), ao=R[..., 0] if r and rc == 1 else None)


def fit(a, s):
    if a.shape[0] == s and a.shape[1] == s: return a
    a = np.asarray(a, np.float32)
    if a.shape[0] % s == 0 and a.shape[0] == a.shape[1]: k = a.shape[0] // s; return a.reshape(s, k, s, k, *a.shape[2:]).mean((1, 3))
    f = lambda x: np.asarray(Image.fromarray(x).resize((s, s), Image.LANCZOS)); return f(a) if a.ndim == 2 else np.stack([f(a[..., i]) for i in range(a.shape[2])], -1)


def save(name, lods, pics, size=1024, nsize=None, q=(62, 58), shade=.8, tone=None, extra=None, uvs=None):
    """name.bin: every mesh of `lods` (y up), positions, normals and places on the sheet as short numbers, gzipped. name_c.avif: color. name_n.avif: relief in red and green, roughness in blue."""
    os.makedirs(OUT, exist_ok=True); head = dict(lods=[], **(extra or {})); body = b''
    for o in lods:
        me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); L = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', L); vi = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', vi)
        N = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)[L][:, [0, 2, 1]] * [1, 1, -1]; P = verts(o)[vi[L]][:, [0, 2, 1]] * [1, 1, -1]; uv = np.zeros(len(me.loops) * 2, np.float32); me.uv_layers.active and me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)[L]; uv[:, 1] = 1 - uv[:, 1]
        lo, hi = P.min(0), P.max(0); ul, uh = uv.min(0), uv.max(0); e = np.maximum(hi - lo, 1e-6); ue = np.maximum(uh - ul, 1e-6); a = np.round((P - lo) / e * 65535).astype(np.uint16); b = np.round((uv - ul) / ue * 65535).astype(np.uint16); c = np.round(np.clip(N, -1, 1) * 127).astype(np.int8)
        by = lambda x: np.ascontiguousarray(x).view(np.uint8).reshape(len(x), -1); rec = np.concatenate([by(a), by(b), by(c)], 1); _, first, inv = np.unique(rec, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        seen = np.full(len(first), -1, np.int64); k = np.unique(inv, return_index=True)[1]; order = np.argsort(k); seen[order] = np.arange(len(order)); ix = seen[inv].astype(np.uint32); f = first[order]; m = len(f)
        head['lods'].append(dict(v=m, i=len(ix), lo=[round(float(x), 5) for x in lo], e=[round(float(x), 5) for x in e], ul=[round(float(x), 5) for x in ul], ue=[round(float(x), 5) for x in ue]))
        # each row on its own and as steps from the vertex before: packs far better
        dl = lambda x, t: np.diff(x.astype(np.int64), axis=0, prepend=np.zeros((1, x.shape[1]), np.int64)).astype(t).T.tobytes()
        di = np.diff(ix.astype(np.int64), prepend=0).astype(np.int32).view(np.uint8).reshape(-1, 4); body += dl(a[f], np.uint16) + dl(b[f], np.uint16) + dl(c[f], np.uint8) + di.T.tobytes()
        pad = -len(body) % 4; body += b'\0' * pad
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(OUT + name + '.bin', 'wb').write(gzip.compress(np.uint32(len(j)).tobytes() + j + body, 9, mtime=0)); out = [os.path.getsize(OUT + name + '.bin') // 1024]
    if pics:
        c = fit(pics['c'][..., :3], size)
        if pics.get('ao') is not None and shade: c = c * (1 - shade + shade * np.clip(fit(pics['ao'], size), 0, 1))[..., None]
        if tone: c = tone(c)
        ns = nsize or size; n = pics.get('n'); n = fit(n, ns) if n is not None else np.ones((ns, ns, 3), np.float32) * [.5, .5, 1]; R = np.stack([n[..., 0], n[..., 1], np.clip(fit(pics['r'], ns), .04, 1)], -1); g = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
        g(srgb(c)).save(OUT + name + '_c.avif', quality=q[0], subsampling='4:2:0', speed=3); g(R).save(OUT + name + '_n.avif', quality=q[1], subsampling='4:4:4', speed=3); out += [os.path.getsize(OUT + name + s) // 1024 for s in ('_c.avif', '_n.avif')]
    print('THING', name, 'KB', out, sum(out), [(l['v'], l['i'] // 3) for l in head['lods']], 'box', head['lods'][0]['lo'], head['lods'][0]['e'])
