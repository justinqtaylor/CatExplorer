# The same things in Blender, to see them and to work out their light. Blender counts upwards along z.
import bpy, math, json, os, numpy as np
from geo import RAW
from mathutils import Matrix
B = lambda p: np.stack([p[..., 0], -p[..., 2], p[..., 1]], -1)
C = bpy.context; D = bpy.data
def start(gpu=True):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.engine = 'CYCLES'; p = C.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    s.cycles.device = 'GPU'; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.max_bounces = 6; s.cycles.diffuse_bounces = 5; s.cycles.glossy_bounces = 3; s.cycles.caustics_reflective = s.cycles.caustics_refractive = False; s.cycles.sample_clamp_indirect = 8; s.view_settings.view_transform = 'AgX'; w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.0030, .0048, .0125, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.; return s
MATS = {}
def material(i, pack, mean, relief=True):
    """One layer of the picture stack: color = tint * picture / its average, with snow over it"""
    if i in MATS: return MATS[i]
    m = D.materials.new(f'L{i}'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']; mk = lambda k, **a: [setattr(n := N.new(k), q, v) for q, v in a.items()] and n or N.new(k)
    def tex(f, data=False): n = N.new('ShaderNodeTexImage'); n.image = D.images.load(f, check_existing=True); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
    def attr(a): n = N.new('ShaderNodeAttribute'); n.attribute_name = a; return n
    def math_(op, x, y): n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = False; [L.new(q, n.inputs[j]) if hasattr(q, 'links') else setattr(n.inputs[j], 'default_value', q) for j, q in enumerate((x, y))]; return n.outputs[0]
    def mix(mode, a, bb, f): n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode; [L.new(q, n.inputs[j]) if hasattr(q, 'links') else setattr(n.inputs[j], 'default_value', q) for j, q in ((0, f), (6, a), (7, bb))]; return n.outputs[2]
    c, r = tex(f'{pack}/{i}c.png'), tex(f'{pack}/{i}n.png', True); tint, ex = attr('tint'), attr('extra'); sx = N.new('ShaderNodeSeparateColor'); L.new(ex.outputs['Color'], sx.inputs[0]); gloss, snow, emit = sx.outputs[0], sx.outputs[1], sx.outputs[2]; rs = N.new('ShaderNodeSeparateColor'); L.new(r.outputs[0], rs.inputs[0])
    n = N.new('ShaderNodeVectorMath'); n.operation = 'DIVIDE'; L.new(c.outputs[0], n.inputs[0]); n.inputs[1].default_value = mean; col = mix('MULTIPLY', tint.outputs['Color'], n.outputs[0], 1.)
    cover = math_('MULTIPLY', math_('SUBTRACT', snow, math_('MULTIPLY', rs.outputs[2], .55)), 5.); cl = N.new('ShaderNodeClamp'); L.new(cover, cl.inputs[0]); base = mix('MIX', col, (.82, .85, .90, 1), cl.outputs[0]) if i not in (2,) else col; L.new(base, b.inputs['Base Color'])
    ro = math_('SUBTRACT', .92, math_('MULTIPLY', gloss, .9)); L.new(ro, b.inputs['Roughness']); L.new(col, b.inputs['Emission Color']); L.new(math_('MULTIPLY', emit, 16.), b.inputs['Emission Strength'])
    if relief and i not in RAW: nm = N.new('ShaderNodeNormalMap'); nm.inputs[0].default_value = .8; cb = N.new('ShaderNodeCombineColor'); L.new(rs.outputs[0], cb.inputs[0]); L.new(rs.outputs[1], cb.inputs[1]); cb.inputs[2].default_value = 1.; L.new(cb.outputs[0], nm.inputs[1]); L.new(nm.outputs[0], b.inputs['Normal'])
    if i == 23: tr = N.new('ShaderNodeBsdfTransparent'); mx = N.new('ShaderNodeMixShader'); L.new(math_('GREATER_THAN', rs.outputs[2], .4), mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(b.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
    MATS[i] = m; return m
def mesh(d, name, pack, mean, relief=True):
    me = D.meshes.new(name); n, t = len(d['p']), len(d['tri']); me.vertices.add(n); me.vertices.foreach_set('co', B(d['p']).astype(np.float32).ravel()); me.loops.add(t * 3); me.loops.foreach_set('vertex_index', d['tri'].astype(np.int32).ravel()); me.polygons.add(t); me.polygons.foreach_set('loop_start', np.arange(0, t * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(t, 3, np.int32))
    ls = np.unique(d['layer'].astype(int)); o = D.objects.new(name, me); C.scene.collection.objects.link(o); at = {l: k for k, l in enumerate(ls)}; [me.materials.append(material(int(l), pack, mean[int(l)], relief)) for l in ls]; me.polygons.foreach_set('material_index', np.vectorize(at.get)(d['layer'][d['tri'][:, 0]].astype(int)).astype(np.int32))
    uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', d['uv'][d['tri'].ravel()].astype(np.float32).ravel()); a = me.attributes.new('tint', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[d['tint'], np.ones(n)].astype(np.float32).ravel()); a = me.attributes.new('extra', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[d['gloss'], d['snow'], d['emit'] / 16, np.ones(n)].astype(np.float32).ravel())
    me.update(); me.validate(); me.normals_split_custom_set_from_vertices(B(d['n'])); return o
def lamp(at, r, power, colour):
    l = D.lights.new('l', 'POINT'); l.energy = power * 10; l.color = colour; l.shadow_soft_size = r; o = D.objects.new('l', l); o.location = B(np.array(at, float)); C.scene.collection.objects.link(o); return o
def spot(at, d, power, colour, cone):
    from mathutils import Vector
    l = D.lights.new('s', 'SPOT'); l.energy = power * 60; l.color = colour; l.spot_size = cone * 2; l.spot_blend = .9; l.shadow_soft_size = .10; o = D.objects.new('s', l); o.location = B(np.array(at, float)); o.rotation_euler = Vector(B(np.array(d, float))).to_track_quat('-Z', 'Y').to_euler(); C.scene.collection.objects.link(o); return o
def look(out, eye, at, fov=55, w=1280, h=720, spp=96, exposure=0.):
    from mathutils import Vector
    s = C.scene; c = D.cameras.new('c'); o = D.objects.new('c', c); s.collection.objects.link(o); e, a = Vector(B(np.array(eye, float))), Vector(B(np.array(at, float))); o.location = e; o.rotation_euler = (a - e).to_track_quat('-Z', 'Y').to_euler(); c.sensor_fit = 'VERTICAL'; c.angle_y = math.radians(fov); c.clip_end = 600; s.camera = o; s.render.resolution_x, s.render.resolution_y = w, h; s.cycles.samples = spp; s.view_settings.exposure = exposure; s.render.image_settings.file_format = 'JPEG'; s.render.filepath = out; bpy.ops.render.render(write_still=True)
def glowing(name, colour, strength, seen=True):
    m = D.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value = (*colour, 1); e.inputs[1].default_value = strength; t.links.new(e.outputs[0], o.inputs[0]); return m
def lines(L, r=.006, groups=None):
    """Strings of lamps as thin glowing bars: the same light, far less work. The camera does not see them"""
    by = {}
    for q, p, c, g in L:
        if groups is None or g in groups: by.setdefault((tuple(np.round(c, 2)), round(p, 2)), []).append(q)
    out = []
    for (c, p), qs in by.items():
        V, F = [], []
        for q in qs:
            for a, b in zip(q, q[1:]):
                d = b - a; l = np.linalg.norm(d); d = d / max(l, 1e-6); u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); i = len(V); an = [0, 2.0944, 4.18879]; V += [e + (u * math.cos(t) + w * math.sin(t)) * r for e in (a, b) for t in an]; F += [(i + k, i + (k + 1) % 3, i + 3 + (k + 1) % 3, i + 3 + k) for k in range(3)]
        me = D.meshes.new('line'); me.from_pydata([tuple(v) for v in B(np.array(V))], [], F); o = D.objects.new('line', me); me.materials.append(glowing('line', c, p / (math.pi * 2 * r * 2.6))); C.scene.collection.objects.link(o); o.visible_camera = False; out.append(o)
    return out
def bulbs(BB, k=1.):
    """Only for pictures: the little lamps themselves"""
    import itertools
    A = np.array(BB); s = 5 ** .5; by = {}
    ic = np.array([(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)], float); fc = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]
    n = len(A); V = (A[:, None, :3] + ic[None] * A[:, None, 6:7]).reshape(-1, 3); F = (np.arange(n)[:, None, None] * 6 + np.array(fc)[None]).reshape(-1, 3); me = D.meshes.new('b'); me.from_pydata(B(V).tolist(), [], F.tolist()); a = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.repeat(np.c_[A[:, 3:6], np.ones(n)], 6, 0).astype(np.float32).ravel()); m = glowing('b', (1, 1, 1), 14. * k); t = m.node_tree; v = t.nodes.new('ShaderNodeAttribute'); v.attribute_name = 'c'; t.links.new(v.outputs['Color'], [q for q in t.nodes if q.type == 'EMISSION'][0].inputs[0]); me.materials.append(m); o = D.objects.new('b', me); C.scene.collection.objects.link(o); o.visible_diffuse = False; o.visible_glossy = True; return o
