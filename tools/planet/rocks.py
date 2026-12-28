# <blender python> rocks.py <scans> <game>/src/levels/planet/data : the loose rocks. Eighteen scans from polyhaven.com (CC0), see data/LICENSE.txt, that all look different: planet_rocks.bin (shapes, near and far) and rock<i>c, rock<i>n (color; relief and how open it is).
import sys, os, json, glob, numpy as np, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from pack import Pack, normals, shade
from PIL import Image
# name: model, mesh, turned (degrees around x, z), corners near
LIST = [('crumble', 'boulder_01', 'boulder_01', (0, 0), 3600), ('blocks', 'namaqualand_boulder_02', 'boulder_02', (0, 0), 3800), ('prow', 'namaqualand_boulder_03', 'boulder_03_LOD0', (0, 0), 2400), ('hulk', 'namaqualand_boulder_04', 'boulder_04', (0, 0), 3000), ('lens', 'namaqualand_boulder_05', 'namaqualand_boulder_05', (0, 0), 2400),
        ('slab', 'namaqualand_boulder_06', 'namaqualand_boulder_06', (68, 0), 2600), ('smooth', 'namaqualand_boulders_01', 'namaqualand_rocks_01_a', (0, 0), 1800), ('dark', 'rock_09', 'rock_09_LOD0', (0, 0), 2200), ('block', 'rock_moss_set_01', 'rock_moss_set_01_rock03', (0, 0), 2200), ('wedge', 'rock_moss_set_01', 'rock_moss_set_01_rock02', (0, 0), 2600),
        ('back', 'rock_moss_set_02', 'rock_moss_set_02_rock07', (0, 0), 2200), ('crag', 'rock_moss_set_02', 'rock_moss_set_02_rock08', (0, 0), 3000), ('pitted', 'namaqualand_stones_01', 'namaqualand_stones_01_a', (0, 0), 2600), ('white', 'namaqualand_stones_01', 'namaqualand_stones_01_e', (0, 0), 2200), ('plate', 'namaqualand_stones_01', 'namaqualand_stones_01_d', (0, 0), 1800),
        ('rose', 'namaqualand_rocks_01', 'namaqualand_rocks_02_a', (0, 0), 3600), ('mottled', 'namaqualand_rocks_01', 'namaqualand_rocks_02_c', (0, 0), 3000), ('layers', 'namaqualand_rocks_01', 'namaqualand_rocks_02_d', (0, 0), 2600)]
def arrays(o):
    """x, y, z with y up, and one corner for every place on the picture"""
    me = o.data; me.calc_loop_triangles(); L = np.empty(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('loops', L); v = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', v); p = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', p); p = p.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]
    uv = np.empty(len(me.loops) * 2); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); key = np.c_[v[L], np.round(uv[L] * 65535)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); return p[v[L]][first], uv[L][first], inv.ravel().reshape(-1, 3)
def main(src, out):
    P, layer, done = Pack(), [], {}
    for name, model, mesh, turn, want in LIST:
        bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=os.path.abspath(glob.glob(f'{src}/mod/{model}/*.gltf')[0])); o = bpy.data.objects[mesh]; bpy.context.view_layer.objects.active = o; [q.select_set(q == o) for q in bpy.data.objects]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        o.rotation_euler = np.radians([turn[0], 0, turn[1]]); bpy.ops.object.transform_apply(rotation=True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=max(o.dimensions) * 2e-5); bpy.ops.object.mode_set(mode='OBJECT'); me = o.data; n = len(me.polygons); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); lo, hi = v.min(0), v.max(0); k = 2 / max(hi[0] - lo[0], hi[1] - lo[1]); v = (v - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * k; me.vertices.foreach_set('co', v.ravel()); me.update()
        if model not in done:
            done[model] = i = len(done); t = glob.glob(f'{src}/mod/{model}/textures/'); im = lambda q: np.asarray(Image.open([f for f in glob.glob(t[0] + '*') if q in os.path.basename(f)][0]).convert('RGB').resize((1024, 1024), Image.LANCZOS)); c, r = im('_diff'), im('_nor'); a = im('_arm') if glob.glob(t[0] + '*_arm*') else np.full_like(c, 255); layer.append(np.round(((c / 255.) ** 2.2).mean((0, 1)), 4).tolist())
            Image.fromarray(c).save(f'{out}/rock{i}c.avif', quality=50, subsampling='4:2:0', speed=4); Image.fromarray(np.dstack([r[..., :2], a[..., 0]])).save(f'{out}/rock{i}n.avif', quality=46, subsampling='4:4:4', speed=4)
        for lv, tris in ((0, want), (1, 360)):
            m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); q = bpy.data.objects.new('q', bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))); o.modifiers.remove(m); p, uv, tri = arrays(q); nn = normals(p, tri)
            a = shade(p, nn, tri, 1.4, 32, 0.); P.add(name, lv, p, nn, tri, uv, np.c_[a, a, a, a][:, :4], layer=done[model], high=round(float(p[:, 1].max()), 3))
    P.head['mean'] = layer; P.write(f'{out}/planet_rocks.bin'); print('all', round(sum(os.path.getsize(f) for f in glob.glob(f'{out}/rock*')) / 1e6, 2), 'MB')
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
