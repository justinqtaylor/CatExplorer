# python pack.py <work folder> <game>/src/levels/ship/data : writes what the game loads. ship.bin and bridge.bin (shapes, light in the corners, light in the air), light_*.avif, rail_*.avif and day_bridge.avif (light on the large things), s*.avif (the picture stack)
import sys, os, json, gzip, math, pickle, struct, numpy as np
from PIL import Image
W, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); w = pickle.load(open(W + '/world.pkl', 'rb')); pack = os.path.dirname(os.path.abspath(W)) + '/tex/pack'; out = bytearray(); size = {}
GRIDS = w.get('grids', ('hold', 'all', 'commons', 'bridge'))
def enc(a, T, name):
    """Rows of numbers, one column after the other and split into bytes, because that packs well"""
    a = np.ascontiguousarray(np.asarray(a), dtype=T).reshape(len(a), -1); b = np.dstack([a[:, c] for c in range(a.shape[1])])[0].T; o = len(out); raw = b''.join(b[c].tobytes() if a.itemsize == 1 else np.frombuffer(b[c].tobytes(), np.uint8).reshape(-1, a.itemsize).T.tobytes() for c in range(a.shape[1])); out.extend(raw); size[name] = size.get(name, 0) + len(raw); return [o, len(a), a.shape[1], np.dtype(T).name]
def even(a, d, n=2):
    """Takes the grain out of the light in the corners: every corner asks its neighbors on the same surface"""
    e = np.concatenate([d['tri'][:, [0, 1]], d['tri'][:, [1, 2]], d['tri'][:, [2, 0]]]); e = np.concatenate([e, e[:, ::-1]]); w_ = np.clip((d['n'][e[:, 0]] * d['n'][e[:, 1]]).sum(1), 0, 1) ** 4 * np.exp(-np.linalg.norm(d['p'][e[:, 0]] - d['p'][e[:, 1]], axis=1) / .08); m = len(a)
    for _ in range(n): t = a.copy(); s_ = np.ones(m, np.float32); s_ += np.bincount(e[:, 0], w_, m); [t.__setitem__((slice(None), c), a[:, c] + np.bincount(e[:, 0], w_ * a[e[:, 1], c], m)) for c in range(3)]; a = (t / s_[:, None]).astype(np.float32)
    return a
root = lambda a, K, deep=False: np.round(np.clip(a / K, 0, 1) ** (.25 if deep else .5) * 255); LUM = np.array([.3, .6, .1]); head = dict(parts=[], uv=8192)
def picture(a, f, q, gray=False, deep=False):
    K = min(4.5, float(np.percentile(a, 99.9)) * 1.1) + 1e-4 * deep; e = np.clip(a / K, 0, 1) ** (.25 if deep else .5); e = (e[::-1] * 255 + np.random.default_rng(1).random(e.shape[:2] + (1,)) * .999).astype(np.uint8); (Image.fromarray(e[..., 0]).convert('RGB') if gray else Image.fromarray(e)).save(f'{OUT}/{f}.avif', quality=q, subsampling='4:2:0' if gray else '4:4:4', speed=5); return round(K, 4)
def finer(sect, c, most=5000):
    """The garden is high and full: what is large there is cut once more, near the shaft and far from it, below and above, so that less of it is drawn that nobody sees"""
    many = dict(zip(*np.unique(sect, return_counts=True))); b = np.radians(sect * 30); far = c[:, 0] * np.sin(b) + c[:, 2] * np.cos(b) > 8.4; return sect * 4 + np.where([many[k] > most for k in sect], 2 * far + (c[:, 1] > 25.), 0).astype(int)
def file(name):
    """One file with shapes and light. The bridge has its own, which is only fetched when its hatch is open"""
    global out, head; out, head = bytearray(), dict(parts=[], uv=8192)
    if 'leaves' in w: import leaves; q = np.load(W + '/leaves.npy').astype(np.float32); head['leaves'] = leaves.table(w['leaves'], enc, pack, np.concatenate([q[0], q[1] @ LUM[:, None]], -1), q[2] @ LUM)
    for k, d, small in [(k, d, q) for k, d in [*w['G'].items(), *w['free'].items()] for q in (np.unique(w['small'][k]).tolist() if k in w.get('small', ()) else (None,))]:  # small: what the setting Low leaves out is a part of its own
        if k.startswith('leaf'): continue
        if (k.split('_')[1] in ('bridge', *w.get('own', ()))) != (name == 'bridge'): continue
        kind, area = k.split('_'); p, T = d['p'], d['tri'] if small is None else d['tri'][w['small'][k] == small]; sect = np.zeros(len(T), int) if kind == 'loose' else np.floor((np.degrees(np.arctan2(*p[T].mean(1)[:, [0, 2]].T)) + 15) / 30).astype(int) if area != 'shaft' else np.floor(p[T].mean(1)[:, 1] / 7.3).astype(int); sect = finer(sect, p[T].mean(1)) if area == 'garden' else sect; order = np.argsort(sect, kind='stable'); T, sect = T[order], sect[order]; deep = area == 'bridge' and kind != 'loose'; H = dict(name=k, kind=kind, area=area, pieces=[], **(dict(deep=True) if deep else {}), **(dict(small=small) if small else {}), **(dict(ink=True) if k.endswith('sign') else {}), **(dict(px=w['size'][k]) if kind == 'room' else {})); V, I = [], []
        if kind == 'room': uv = np.load(f'{W}/uv_{k}.npy')[order].reshape(-1, 2); key = np.c_[T.ravel(), np.round(uv * 65535)].astype(np.int64); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); src = T.ravel()[first]; uv1 = uv[first]; T = inv.reshape(-1, 3)
        else: src = np.arange(len(p)); uv1 = None
        n0 = i0 = 0
        for q in np.unique(sect): t = T[sect == q]; u, inv = np.unique(t.ravel(), return_inverse=True); inv = inv.ravel(); f = np.full(len(u), -1); seen = np.unique(inv, return_index=True)[1]; o = np.argsort(seen); rank = np.empty(len(u), int); rank[o] = np.arange(len(u)); V.append(u[o]); I.append(rank[inv]); H['pieces'].append([n0, len(u), i0, len(inv)]); n0 += len(u); i0 += len(inv)  # the corners in the order in which they are first used
        v = np.concatenate(V); s = src[v]; lo, hi = p.min(0) - .01, p.max(0) + .01; H.update(lo=lo.round(4).tolist(), size=(hi - lo).round(4).tolist(), pos=enc(np.round((p[s] - lo) / (hi - lo) * 65535), np.uint16, k), nor=enc(np.round(d['n'][s] * 127), np.int8, k), uv=enc(np.round(d['uv'][s] * 8192), np.int32, k), tint=enc(np.c_[np.round(np.sqrt(np.clip(d['tint'][s], 0, 1)) * 255), d['layer'][s]], np.uint8, k), more=enc(np.c_[np.round(np.clip(np.c_[d['gloss'], d['snow']][s], 0, 1) * 255), np.minimum(d['emit'][s], 255)], np.uint8, k), index=enc(np.concatenate(I), np.uint32, k))
        if uv1 is not None: H['uv1'] = enc(np.round(np.clip(uv1[v], 0, 1) * 65535), np.uint16, k); H['K'] = picture(np.maximum(np.load(f'{W}/map_{k}_main.npy').astype(np.float32), 0), f'light_{area}', 80 if deep else 62, deep=deep); H['Kr'] = picture((np.maximum(np.load(f'{W}/map_{k}_rail.npy').astype(np.float32), 0) @ LUM)[..., None], f'rail_{area}', 50, True, deep)
        elif kind != 'loose': a, r = (even(np.maximum(q, 0), d) for q in np.load(f'{W}/dots_{k}.npy').astype(np.float32)); r = r @ LUM; K, Kr = min(4., float(np.percentile(a, 99.8)) * 1.1), min(4., float(np.percentile(r, 99.8)) * 1.1 + 1e-4); H['K'], H['Kr'] = round(K, 4), round(Kr, 4); H['lit'] = enc(np.c_[root(a[s], K, deep), root(r[s], Kr, deep)], np.uint8, k)
        if area in ('bridge', 'garden') and uv1 is not None: H['Kd'] = picture((np.maximum(np.load(f'{W}/map_{k}_day.npy').astype(np.float32), 0) @ LUM)[..., None], f'day_{area}', 50, True)  # daylight in the window
        elif area in ('bridge', 'garden') and kind != 'loose': r = even(np.maximum(np.load(f'{W}/day_{k}.npy').astype(np.float32), 0), d) @ LUM; H['Kd'] = round(float(np.percentile(r, 99.8)) * 1.1, 4); H['day'] = enc(root(r[s], H['Kd']), np.uint8, k)
        head['parts'].append(H); print(k, len(v), 'corners', len(T), 'triangles', len(H['pieces']), 'pieces')
    head['grid'] = []
    for g, b in zip(GRIDS, pickle.load(open(W + '/grid.pkl', 'rb'))):  # E(n) = A + B.n, from looking along the six ways; the alpha of A holds the lamps along the handrails
        if (g == 'bridge') != (name == 'bridge'): continue
        ok = b['use'].copy(); a = np.concatenate([np.maximum(b['main'], 0), np.maximum(b['rail'] @ LUM, 0)[..., None]], -1); a[~ok] = 0
        for _ in range(5):
            s, c = np.zeros_like(a), np.zeros(ok.shape)
            for ax in range(3):
                for sh in (-1, 1): m = np.roll(ok, sh, ax).copy(); ix = [slice(None)] * 3; ix[ax] = 0 if sh > 0 else -1; m[tuple(ix)] = False; s += np.roll(a, sh, ax) * m[..., None, None]; c += m
            new = ~ok & (c > 0); a[new] = s[new] / c[new][:, None, None]; ok |= new
        A = a.mean(3); K, Kr = float(np.percentile(A[b['use']][:, :3], 99.8)) * 1.1, float(np.percentile(A[b['use']][:, 3], 99.8)) * 1.1 + 1e-4; nz, ny, nx, _ = A.shape; B = np.stack([(a[..., 2 * i, :3] - a[..., 2 * i + 1, :3]) / 2 for i in range(3)]) / np.maximum(A[..., :3], 1e-4); t = np.zeros((nz, ny * 4, nx, 4), np.uint8); t[:, :ny, :, :3] = root(A[..., :3], K); t[:, :ny, :, 3] = root(A[..., 3], Kr)
        for i in range(3): t[:, ny * (i + 1):ny * (i + 2), :, :3] = np.round(np.clip(B[i] / 6.4 + .5, 0, 1) * 255)
        head['grid'].append(dict(name=g, o=b['o'], s=b['s'], n=b['n'], K=round(K, 4), Kr=round(Kr, 4), data=enc(t.reshape(-1, 4), np.uint8, 'grid'))); print('grid', b['n'], 'K', round(K, 3), round(Kr, 3))
    if name == 'bridge': head['spots'] = w['spots']  # where the screens and the print of panels.js belong
    if name == 'ship': head['stack'] = json.load(open(pack + '/stack.json'))
    if name == 'garden': head['stack'] = {k: v[21:] if isinstance(v, list) else v for k, v in json.load(open(pack + '/stack.json')).items()}
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(out), 6, mtime=0); open(f'{OUT}/{name}.bin', 'wb').write(z); print(name + '.bin', round(len(z) / 1e6, 2), 'MB')
[file(n) for n in w.get('files', ('ship', 'bridge'))]; NAMES = json.load(open(pack + '/stack.json'))['names']
for i in range(len(NAMES)):
    for c, q, sub in (('c', 66, '4:2:0'), ('n', 70, '4:4:4')):
        if 20 < i < 27: q -= 24  # soil and bark are rough anyway
        f = f'{OUT}/s{i}{c}.avif'; g = f'{pack}/{i}{c}.png'
        if not os.path.exists(f) or os.path.getmtime(f) < os.path.getmtime(g): Image.open(g).save(f, quality=q, subsampling=sub, speed=5)
print(' '.join(f'{k}:{v // 1024}' for k, v in size.items())); print('all', round(sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT)) / 1e6, 1), 'MB')
