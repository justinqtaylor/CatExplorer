# blender-python build.py <game> [samples] [only,these]: what is outside the Kittiwake. Builds it, works out how much of the sky every corner sees, and writes src/levels/space/data/space.bin
# With SET=outside it does the same with the parts in outside.py, which belong to what she does out there without the shuttle, and writes outside.bin. The ship herself stands around them while the light is worked out, but is not written again.
# The surfaces and the labels are those of the ship (tools/ship/skins.py): `cells.json` in the pack of that tool says where the labels are.
import sys, os, json, gzip, struct, time, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, HERE + '/../ship']; GAME = sys.argv[1]; SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 64; ONLY = sys.argv[3].split(',') if len(sys.argv) > 3 else None; PACK = os.environ['PACK']
import kit; kit.CELL.update(json.load(open(PACK + '/cells.json'))); import boat, hull, bits, importlib; SET = os.environ.get('SET'); X = SET and importlib.import_module(SET)
t0 = time.time(); say = lambda *a: print(round(time.time() - t0), *a, flush=True)
PARTS = [boat.inside(), boat.outside(), boat.bar(1.32, .088, 'upper', 1), boat.bar(1.28, .072, 'lower', 2), boat.hand(), boat.finger(False), boat.finger(True), *hull.ship(), hull.dish(), *bits.all_()] if not X else [*[a for a in hull.ship() if a.name in X.AROUND], *X.all_()]
G = {}
for A in PARTS:
    for g in (A.room, A.goods, A.ink):
        d = g.done()
        if d: p, T = d['p'], d['tri']; f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); b = (f * d['n'][T].sum(1)).sum(1) < 0; T[b] = T[b][:, ::-1]; d['tri'] = T[np.linalg.norm(f, axis=1) > 1e-10]; G.setdefault(A.name, {})['ink' if g is A.ink else 'goods' if g is A.goods else 'room'] = d
for n, q in G.items(): print(n, {k: (len(d['p']), len(d['tri'])) for k, d in q.items()})
# ---- how open it is: a white sky all round, and what bounces
import bpy; C = bpy.context; D = bpy.data
def clear(): [D.objects.remove(o) for o in list(D.objects)]; [D.meshes.remove(m) for m in list(D.meshes)]
s = C.scene; s.render.engine = 'CYCLES'; s.cycles.samples = SPP; s.cycles.use_denoising = False; s.cycles.max_bounces = 3
try: q = C.preferences.addons['cycles'].preferences; q.compute_device_type = 'OPTIX'; q.get_devices(); [setattr(d, 'use', d.type != 'CPU') for d in q.devices]; s.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); s.render.bake.target = 'VERTEX_COLORS'; s.render.bake.use_clear = True
mat = D.materials.new('m'); mat.use_nodes = True; mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.5, .5, .5, 1); mat.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
def mesh(d, up=0.):
    m = D.meshes.new('m'); p = d['p'] + d['n'] * up; m.from_pydata(p[:, [0, 2, 1]] * [1, -1, 1], [], d['tri']); m.materials.append(mat); m.normals_split_custom_set_from_vertices(d['n'][:, [0, 2, 1]] * [1, -1, 1]); o = D.objects.new('o', m); C.scene.collection.objects.link(o); return o
def bulb(p, watts): l = D.lights.new('l', 'POINT'); l.energy = watts; l.shadow_soft_size = .04; o = D.objects.new('l', l); o.location = (p[0], -p[2], p[1]); C.scene.collection.objects.link(o); return o
def sky(o, most=1.):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); C.view_layer.objects.active = o; c = o.data.color_attributes.new('lit', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = c; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS'); a = np.empty(len(o.data.vertices) * 4, np.float32); c.data.foreach_get('color', a); return np.clip(a.reshape(-1, 4)[:, 0], 0, most)
TOGETHER = X.TOGETHER if X else [('body', 'bow', 'below')]; BACK = X.AROUND if X else (); done = set(BACK); OLD = {}; AO = os.environ.get('AO') or PACK + '/../../space_ao.npz'
if os.path.exists(AO): OLD = dict(np.load(AO))
def job(names):
    if ONLY and not set(names) & set(ONLY): return
    clear(); [mesh(G[n][k]) for n in BACK for k in G[n] if k != 'ink' and names[0] in TOGETHER[0]]; objs = {(n, k): mesh(G[n][k], .004 if k == 'ink' else 0.) for n in names for k in G[n]}
    for (n, k), o in objs.items(): k == 'ink' and [setattr(o, v, False) for v in ('visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_shadow')]
    lamps = getattr(X, 'LAMPS', {}) if X else {}  # a part with lamps of its own gets their light instead of that of the sky, as bright as its brightest places
    for (n, k), o in objs.items(): dark = n in lamps; w.node_tree.nodes['Background'].inputs[1].default_value = 0. if dark else 1.; sun = [bulb(*l) for l in lamps.get(n, [])]; a = sky(o, 1e6 if dark else 1.); OLD[f'{n}_{k}'] = a.astype(np.float16); [D.objects.remove(l) for l in sun]; say(n, k, OLD[f'{n}_{k}'].mean().round(3))
    for n in {n for n, k in objs if n in lamps}:
        top = np.percentile(np.concatenate([OLD[f'{n}_{k}'] for m, k in objs if m == n and k == 'room']), 97); [OLD.__setitem__(f'{n}_{k}', np.sqrt(np.clip(OLD[f'{n}_{k}'].astype(np.float32) / top, 0, 1)).astype(np.float16)) for m, k in objs if m == n]
for t in TOGETHER: job(t); done |= set(t)
for n in G: n not in done and job([n])
np.savez(AO, **OLD)
# ---- the file: one block of numbers after the other
out = bytearray(); head = dict(parts={}, uv=4096)
def enc(a, T): a = np.ascontiguousarray(np.asarray(a), dtype=T).reshape(len(a), -1); o = len(out); b = a.view(np.uint8).reshape(len(a), a.shape[1], a.itemsize).transpose(1, 2, 0).tobytes(); out.extend(b); return [o, len(a), a.shape[1], np.dtype(T).name]
for n, q in G.items():
    for k, d in (() if n in BACK else q.items()):
        ao = OLD.get(f'{n}_{k}'); ao = np.full(len(d['p']), .8) if ao is None or len(ao) != len(d['p']) else ao; p, T = d['p'], d['tri']; f = np.full(len(p), -1); u, i = np.unique(T.ravel(), return_index=True); order = u[np.argsort(i)]; f[order] = np.arange(len(order)); lo, hi = p.min(0) - .001, p.max(0) + .001
        head['parts'].setdefault(n, {})[k] = dict(lo=lo.round(5).tolist(), size=(hi - lo).round(5).tolist(), pos=enc(np.round((p[order] - lo) / (hi - lo) * 65535), np.uint16), nor=enc(np.round(d['n'][order] * 127), np.int8), uv=enc(np.round(d['uv'][order] * 4096), np.int32), tint=enc(np.c_[np.round(np.sqrt(np.clip(d['tint'][order], 0, 1)) * 255), d['layer'][order]], np.uint8), more=enc(np.round(np.clip(np.c_[d['gloss'][order], d['snow'][order], ao[order], d['emit'][order]], 0, 1) * 255), np.uint8), index=enc(f[T].reshape(-1, 1), np.uint32))
head['stack'] = {k: v for k, v in json.load(open(PACK + '/stack.json')).items()}; j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(out), 6, mtime=0); os.makedirs(GAME + '/src/levels/space/data', exist_ok=True); open(GAME + '/src/levels/space/data/' + (SET or 'space') + '.bin', 'wb').write(z); say(SET or 'space', round(len(z) / 1e6, 2), 'MB')
