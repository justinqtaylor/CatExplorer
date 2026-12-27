"""blender python: how the visitors of the market move. python -I moves.py -- clips <fbx...> : Rocketbox movements (MIT) -> work/clips.npz; python -I moves.py -- binds <fbx...> : how the bones of the avatars lie while they stand with open arms -> work/binds.npz.
Turns are in the axes of the world: y up, facing +z"""
import bpy, sys, os, numpy as np
A = sys.argv[sys.argv.index('--') + 1:]; KIND, F = A[0], A[1:]; AX = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {n}' for s in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand')] + [f'{s} {n}' for s in 'LR' for n in ('Thigh', 'Calf', 'Foot', 'Toe0')]
def turn(M): m = np.array(M)[:3, :3]; return AX @ (m / np.linalg.norm(m, axis=0))
out = {}
for f in F:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); a = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); S = bpy.context.scene
    if KIND == 'binds': n = os.path.basename(os.path.dirname(f)); out[n] = np.stack([turn(a.matrix_world @ a.data.bones['Bip01 ' + b].matrix_local) for b in BONES]); print('OUT', n); continue
    n = os.path.basename(f)[:-4]; act = [x for x in bpy.data.actions if x.name.startswith('Bip01|')][0]; a0, a1 = map(int, act.frame_range); step = 2 if 'walk' in n else 3; R, P = [], []
    for t in range(a0, a1 + 1, step):
        S.frame_set(t); bpy.context.view_layer.update(); W = [a.matrix_world @ a.pose.bones['Bip01 ' + b].matrix for b in BONES]; R.append([turn(m) for m in W]); P.append(AX @ np.array(W[0].translation))
    out[n + '|r'] = np.array(R, np.float32); out[n + '|p'] = np.array(P, np.float32); out[n + '|fps'] = 30 / step; p = np.array(P); d = lambda i, j: np.degrees(np.arccos(np.clip((np.einsum('bij,bij->b', R[i], R[j]) - 1) / 2, -1, 1))).max(); print('OUT', n, len(R), 'way', (p[-1] - p[0]).round(2), 'height', p[:, 1].mean().round(3), 'ends apart', d(0, -1).round(1))
o = 'work/' + KIND + '.npz'; old = dict(np.load(o)) if os.path.exists(o) else {}; np.savez(o, **{**old, **out})
