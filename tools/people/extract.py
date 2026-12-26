"""blender python: one Rocketbox avatar (FBX) -> plain arrays (npz). metres, y up, facing +z, their left at +x"""
import bpy, sys, os, numpy as np
KEYS = dict(blinkL='AK_09_EyeBlinkLeft', blinkR='AK_10_EyeBlinkRight', jaw='AK_25_JawOpen', smileL='AK_44_MouthSmileLeft', smileR='AK_45_MouthSmileRight', brow='AK_03_BrowInnerUp', browL='AK_04_BrowOuterUpLeft', browR='AK_05_BrowOuterUpRight', funnel='AK_32_MouthFunnel', squintL='AK_19_EyeSquintLeft', squintR='AK_20_EyeSquintRight', cheekL='AK_07_CheekSquintLeft', cheekR='AK_08_CheekSquintRight', close='AK_27_MouthClose', roll='AK_41_MouthRollUpper', rolldn='AK_40_MouthRollLower', upper='AK_48_MouthUpperUpLeft', aa='AA_VI_10_aa', ee='AA_VI_12_I', oo='AA_VI_14_U', suck='SR_03_Cheek_Suck')
for f in sys.argv[sys.argv.index('--') + 1:]:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); D = bpy.data.objects
    m = max((o for o in D if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); a = next(o for o in D if o.type == 'ARMATURE'); me = m.data; W = np.array(m.matrix_world); A = np.array(a.matrix_world)
    ax = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float); co = lambda P: (np.c_[P, np.ones(len(P))] @ W.T)[:, :3] @ ax.T
    me.calc_loop_triangles(); V = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', V); V = co(V.reshape(-1, 3)); T = np.array([t.loops for t in me.loop_triangles]); LV = np.array([l.vertex_index for l in me.loops]); UV = np.array([u.uv for u in me.uv_layers[0].data]); N = np.array([n.vector for n in me.corner_normals]) @ np.linalg.inv(W[:3, :3]) @ ax.T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-12
    mat = np.array([t.material_index for t in me.loop_triangles]); names = [b.name.replace('Bip01 ', '') for b in a.data.bones]; gi = {g.index: g.name.replace('Bip01 ', '') for g in m.vertex_groups}; WT = np.zeros((len(V), len(names)), np.float32)
    for v in me.vertices:
        for g in v.groups:
            if gi[g.group] in names: WT[v.index, names.index(gi[g.group])] = g.weight
    WT /= np.maximum(WT.sum(1, keepdims=True), 1e-9); H = (np.c_[np.array([b.head_local for b in a.data.bones]), np.ones(len(names))] @ A.T)[:, :3] @ ax.T; TL = (np.c_[np.array([b.tail_local for b in a.data.bones]), np.ones(len(names))] @ A.T)[:, :3] @ ax.T
    par = [names.index(b.parent.name.replace('Bip01 ', '')) if b.parent else -1 for b in a.data.bones]; K = {}
    if me.shape_keys:
        for k, n in KEYS.items():
            if n in me.shape_keys.key_blocks: P = np.empty(len(V) * 3); me.shape_keys.key_blocks[n].data.foreach_get('co', P); K['k_' + k] = (co(P.reshape(-1, 3)) - V).astype(np.float32)
    o = 'work/npz/' + os.path.basename(os.path.dirname(f)) + '.npz'; os.makedirs('work/npz', exist_ok=True); np.savez(o, v=V, tl=T, lv=LV, uv=UV, n=N, mat=mat, mats=[x.name for x in me.materials], w=WT, bones=names, par=par, head=H, tail=TL, **K); print('OUT', o, V.min(0).round(3), V.max(0).round(3), len(T), [x.name for x in me.materials], len(K))
