# blender-python props.py <models folder> <pack> <out> : downloaded CC0 models made light: fewer triangles, four to a picture layer
import bpy, sys, os, glob, numpy as np
from PIL import Image
SRC, PACK, OUT = sys.argv[sys.argv.index('--') + 1:][:3] if '--' in sys.argv else sys.argv[1:4]
# name: (layer, cell, triangles, brightness)
USE = dict(wicker_basket_01=('atlasA', 0, 3600), wooden_bucket_01=('atlasA', 1, 2200), wooden_stool_02=('atlasA', 2, 1500), wooden_lantern_01=('atlasA', 3, 3000), wine_barrel_01=('atlasB', 0, 2600), folding_wooden_stool=('atlasB', 1, 2000), wooden_crate_01=('atlasB', 2, 1800), Lantern_01=('atlasB', 3, 5000), planter_box_01=('atlasC', 0, 900), food_apple_01=('atlasC', 1, 150), wicker_basket_02=('atlasC', 2, 3200), wooden_stool_01=('atlasC', 3, 2200),
    cardboard_box_01=('atlasD', 0, 500), metal_trash_can=('atlasD', 1, 1700), hand_truck=('atlasD', 2, 2600), brass_pot_01=('atlasD', 3, 1500), small_lpg_tank=('atlasE', 0, 1800), standing_chalkboard_01=('atlasE', 1, 700), painted_wooden_chair_02=('atlasE', 2, 1500), rusted_spade_01=('atlasE', 3, 900), wooden_broom=('atlasF', 0, 1700), wooden_ladder=('atlasF', 1, 900), metal_jug=('atlasF', 2, 1500), wooden_axe=('atlasF', 3, 600))
LIFT = dict(wine_barrel_01=(2.3, 2.15, 2.))  # scans that are nearly black: their color, times this
SKIP = dict(metal_trash_can='rust')  # of two in one model only the other one
NEW = sys.argv[sys.argv.index('only') + 1].split(',') if 'only' in sys.argv else None  # atlases to be made
os.makedirs(OUT, exist_ok=True); at = {}
for n, (lay, cell, tris) in USE.items():
    if NEW and lay not in NEW and n not in NEW: continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{n}/{n}.gltf'); ob = [o for o in bpy.context.scene.objects if o.type == 'MESH' and not (n in SKIP and any(SKIP[n] in m.name for m in o.data.materials))]; bpy.ops.object.select_all(action='DESELECT')
    for o in ob: o.select_set(True)
    bpy.context.view_layer.objects.active = ob[0]; len(ob) > 1 and bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); me = o.data; me.calc_loop_triangles(); k = len(me.loop_triangles)
    print(n, k, [m.name for m in me.materials], tuple(round(v, 2) for v in o.dimensions))
    if k > tris: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / k; m.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); me = o.data
    me.calc_loop_triangles(); T = me.loop_triangles; L = np.array([t.loops[:] for t in T]); V = np.array([v.co[:] for v in me.vertices]); vi = np.array([l.vertex_index for l in me.loops]); N = np.array([q.vector[:] for q in me.corner_normals]); uv = np.array([d.uv[:] for d in me.uv_layers[0].data])
    pic = lambda m: next((os.path.basename(bpy.path.abspath(q.image.filepath)) for q in m.node_tree.nodes if q.type == 'TEX_IMAGE' and '_diff_' in q.image.filepath + q.image.name), None); names = [pic(m) for m in me.materials]; kinds = sorted({q for q in names if q}); sub = np.array([kinds.index(names[t.material_index]) if names[t.material_index] else 0 for t in T]); lsub = np.zeros(len(me.loops), int); lsub[L.ravel()] = np.repeat(sub, 3)
    glass = np.array([any(w in me.materials[t.material_index].name.lower() for w in ('glass',)) for t in T]); key = np.round(np.c_[vi, uv * 4096, N * 64]).astype(np.int64); u, first, inv = np.unique(key[L.ravel()], axis=0, return_index=True, return_inverse=True); src = L.ravel()[first]
    P = V[vi[src]]; P = np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1); Q = N[src]; Q = np.stack([Q[:, 0], Q[:, 2], -Q[:, 1]], 1); W = np.mod(uv[src], 1.00001); W[:, 0] = (W[:, 0] * (.984 if len(kinds) > 1 else 1) + (.008 if len(kinds) > 1 else 0) + lsub[src]) / max(1, len(kinds)); cx, cy = cell % 2, cell // 2; W = (W * .984 + .008) * .5 + [cx * .5, cy * .5]; tri = inv.reshape(-1, 3); P[:, 1] -= P[:, 1].min(); c = (P.max(0) + P.min(0)) / 2; P[:, [0, 2]] -= c[[0, 2]]
    np.savez(f'{OUT}/{n}.npz', p=P, n=Q, uv=W, tri=tri[~glass], glass=tri[glass], layer=lay); at.setdefault(lay, {})[cell] = (n, kinds)
for lay, cells in at.items():
    if NEW and lay not in NEW: continue
    c = Image.new('RGB', (1024, 1024), (128, 128, 128)); r = Image.new('RGB', (1024, 1024), (128, 128, 128))
    for cell, (n, kinds) in cells.items():  # the picture starts at the bottom left; two materials share a cell, side by side
        x, y, w = cell % 2 * 512, 512 - cell // 2 * 512, 512 // max(1, len(kinds))
        for i, k in enumerate(kinds):
            f = lambda *ks: next((q for e in ks for q in glob.glob(f"{SRC}/{n}/textures/{k.split('_diff_')[0]}_{e}_1k.*")), None); p = np.asarray(Image.open(f('diff')).convert('RGB').resize((w, 512), Image.LANCZOS), np.float32) / 255; p = np.clip(np.array(LIFT.get(n, (1, 1, 1))) * p ** 2.2, 0, 1) ** (1 / 2.2); c.paste(Image.fromarray((p * 255 + .5).astype(np.uint8)), (x + i * w, y)); a = np.asarray(Image.open(f('nor_gl')).convert('RGB').resize((w, 512), Image.LANCZOS)).copy() if f('nor_gl') else np.full((512, w, 3), 128, np.uint8); g = np.asarray(Image.open(f('arm', 'rough')).convert('RGB').resize((w, 512), Image.LANCZOS)) if f('arm', 'rough') else np.full((512, w, 3), 220, np.uint8); a[..., 2] = 255 - g[..., 1]; r.paste(Image.fromarray(a), (x + i * w, y))
    if lay == 'atlasB': import wares, surfaces; q, h = wares.straw(); c.paste(Image.fromarray(np.uint8(np.clip(q, 0, 255))), (512, 0)); a = np.uint8(surfaces.relief(h, 2.4) * 255); a[..., 2] = 24; r.paste(Image.fromarray(a), (512, 0))  # the lantern in cell 3 is not used: the side of a straw bale
    c.save(f'{PACK}/own_{lay}_c.png'); r.save(f'{PACK}/own_{lay}_n.png')
