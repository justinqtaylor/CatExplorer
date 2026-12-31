"""The visitors of the market: python -I crowd.py [names]. Runs where the avatars lie, like market.py, with OUT set to public/photo/market. Many people from few figures: every figure is one piece with 22 bones, in a fine and a coarse form,
and says for each corner to which garment it belongs, so that the game can color coat, hat, scarf and trousers anew for everybody. Writes crowd.bin and one picture (face left, clothes right) for each"""
import sys, os, json, gzip, struct; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, build, skin, market as M
from figure import *
from market import A, X, Y, Z, D, TAU, soft1, tree, shoot, calm, give, roll, rims, ring, band, turned, hide, chin, smooth, bell, unit
from PIL import Image
OUT = os.environ.get('OUT', 'out').rstrip('/') + '/'
BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {n}' for s in 'LR' for n in ('Clavicle', 'UpperArm', 'Forearm', 'Hand')] + [f'{s} {n}' for s in 'LR' for n in ('Thigh', 'Calf', 'Foot', 'Toe0')]
# name of a piece: which garment (0 as it is, 1 coat, 2 trim of the coat, 3 hat, 4 scarf, 5 trousers, 6 shoes, 7 gloves), which layer of the stack (255: the picture), how often per metre, how much it shines
PIECE = dict(head=(0, 255, 1, .22), body=(0, 255, 1, .1), legs=(5, 255, 1, .06), tights=(5, 24, 30, .05), wool=(1, 12, 5, .02), nylon=(1, 19, 1, .34), hide=(1, 14, 5, .3), trim=(2, 10, 9, 0), rib=(2, 24, 22, .02), knob=(2, 15, 9, .5), hat=(3, 24, 26, 0), fur=(3, 10, 9, 0), pom=(2, 10, 9, 0), scarf=(4, 24, 24, 0), shoe=(6, 14, 7, .28), glove=(7, 24, 30, .02))

PICS = ('head', 'body', 'legs'); FILE = 'crowd.bin'  # pieces that show the picture; where it all goes

def coat(f, mat='wool', hem=.74, thick=.016, quilt=0., waist=0., flare=.07, high=.05, bag=0., seed=1, collar=True):
    """Coat or jacket: a shell round the trunk, one round each arm, a collar"""
    H = lambda n: f.head[f.b(n)]; q = np.random.default_rng(seed); core = tree(f, (f.mat == 'body') & (np.abs(f.v[f.t][..., 0]).max(1) < .42)); nu, nv = 60, 54; s2, pel = H('Spine2'), H('Pelvis'); yb = s2[1] - .06; hip = pel[1] + .015; v = np.linspace(0, 1, nv + 1)[:, None]; u = np.linspace(0, 1, nu + 1)[None]
    k = np.clip((v - .68) / .32, 0, 1); y = hem + (yb - hem) * np.clip(v / .68, 0, 1); el = D(68) * k ** .9; th = u * TAU; zc = np.interp(y, [hip, H('Spine1')[1], yb], [pel[2], H('Spine1')[2], s2[2] + .01]); yy = np.maximum(y, hip); O = np.stack(np.broadcast_arrays(0 * th, yy, zc + 0 * th), -1); V = np.stack(np.broadcast_arrays(np.sin(th) * np.cos(el), np.sin(el) + 0 * th, np.cos(th) * np.cos(el)), -1)
    r, i = shoot(core, O, V, .5); arm = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('UpperArm', 'Forearm', 'Hand')]].sum(1)[f.t].mean(1); r[(i >= 0) & (arm[i] > .72)] = np.nan; hole = np.isnan(r); hole[:int(nv * .5)] = False; r = calm(r, 2.4, True); down = np.clip((hip - y) / .30, 0, 1.6)
    wst = bell(y - H('Spine')[1] - .06, .10); g = thick * (1 - .35 * smooth(.6, .95, v)) + bag * smooth(.0, .35, v) * smooth(.8, .5, v) - waist * wst; r = r + g + flare * down * (.75 + .25 * np.abs(np.cos(th))) + .006 * np.sin(th * 5 + 2 * np.sin(v * 8 + seed)) * smooth(.45, 0, v) + .004 * np.sin(v * 31 + 2 * np.sin(th * 2 + seed)) * bell(v - .42, .2)
    if quilt: c = np.abs(np.sin(np.pi * (y + .10 * k) / quilt)); r = r + .013 * c ** .55 - .008 + .002 * np.sin(th * 23 + np.floor(y / quilt) * 2.1) * c
    if not quilt: r = r + .0045 * smooth(.10, .02, np.minimum(th, TAU - th) - .10) * smooth(.95, .7, v)  # the button side lies on top
    O = np.stack(np.broadcast_arrays(0 * th, y, zc + 0 * th), -1); P = O + V * r[..., None]; inner = P[0] + (O[0] - P[0]) * .07 + [0, .012, 0]; P = np.concatenate([inner[None], P]); hole = np.concatenate([hole[:1], hole]); s = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); U = np.stack([np.broadcast_to(th * .19, s.shape), s], -1)
    n0 = len(f.v); give(f, P, U, mat, (1, 1, 1), ~hole, lap=False); W = f.w[n0:]; vy = f.v[n0:]; d = np.clip((hip + .02 - vy[:, 1]) / .40, 0, 1) ** 1.1 * .62; left = smooth(-.10, .10, vy[:, 0]); t = np.zeros_like(W); t[:, f.b('L Thigh')] = d * left; t[:, f.b('R Thigh')] = d * (1 - left); t[:, f.b('Pelvis')] = 1 - d; low = smooth(hip + .10, hip - .02, vy[:, 1])[:, None]; f.w[n0:] = W * (1 - low) + t * low
    for sd in 'LR':
        a, e, w = H(sd + ' UpperArm'), H(sd + ' Forearm'), H(sd + ' Hand'); inn = a + unit(H(sd + ' Clavicle') - a) * .060; line = np.array([inn, a, e, w + unit(w - e) * .012]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; m = 34; s = np.linspace(0, L[-1], m + 1); C = np.stack([np.interp(s, L, line[:, j]) for j in range(3)], 1); C = soft1(C, 1.5, (0, 'nearest')); tn = unit(np.gradient(C, axis=0)); x = unit(np.cross(tn, Z)); yv = np.cross(x, tn); ph = np.linspace(0, TAU, 19)
        dirs = x[:, None] * np.cos(ph)[None, :, None] + yv[:, None] * np.sin(ph)[None, :, None]; am = tree(f, (f.mat == 'body') & (f.w[:, [f.b(f'{sd} {n}') for n in ('UpperArm', 'Forearm', 'Hand')]].sum(1)[f.t].mean(1) > .30)); r, _ = shoot(am, np.broadcast_to(C[:, None], dirs.shape), dirs, .12); r = calm(r, 1.6, True); r = np.minimum(r, .075); z = s / L[-1]; r = r + thick * np.interp(z, [0, .3, 1], [1.0, .95, .8])[:, None] + bag * .4 + (.0045 * np.sin(s * 95 + 1.5 * np.sin(ph[:, None] + seed)) * bell(z - .55, .16) + .003 * np.sin(s * 60 + ph[:, None] * 2)).T
        if quilt: r = r + (.011 * np.abs(np.sin(np.pi * s / quilt)) ** .55 - .006)[:, None]
        P = C[:, None] + dirs * r[..., None]; P = np.concatenate([P, (C[-1] + (P[-1] - C[-1]) * .72 - tn[-1] * .015)[None]]); U = np.stack(np.broadcast_arrays((ph * .055)[None], np.r_[s, s[-1] + .02][:, None]), -1); give(f, P, U, mat, (1, 1, 1), flip=M.inside(P, np.r_[C, C[-1:]]), only=['body'])
        cu = P[-3]; roll(f, cu, .007, 'rib' if quilt else mat, (1, 1, 1), lambda Q, c=C[-1]: Q - c, True, 0, step=.02, seg=6, only=['body']) if quilt else None
    # the collar stands up; and a line of buttons or a zip
    nk = H('Neck'); T = tree(f, np.isin(f.mat, ['body', 'head'])); a = np.linspace(D(16), TAU - D(16), 41); o = np.stack([0 * a, np.full_like(a, nk[1] + .012), np.full_like(a, nk[2])], 1); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); rs = np.stack([calm(np.repeat(shoot(T, (o + [0, h, 0])[None], d[None], .3)[0], 3, 0), 2, False)[0] for h in (-.02, .01, .035)]).max(0); z = np.linspace(0, 1, 6)[:, None]; R = np.clip(rs, .05, .105)[None] + .014 + .016 * z + .012 * (1 - z) ** 2; lift = (-.045 + (.045 + high) * z) - .035 * np.cos(a)[None] * (1 - .3 * z); P = o[None] + d[None] * R[..., None] + Y * lift[..., None]; P = np.concatenate([P, P[-1:] + d[None] * .010 - Y * .002, P[-3:-1][::-1] + d[None] * .013]); U = np.stack(np.broadcast_arrays((a * .1)[None], np.linspace(0, .12, len(P))[:, None]), -1); collar and give(f, P, U, mat, (1, 1, 1), flip=True, stiff=dict(Spine2=.75, Neck=.25), only=['body'])
    m = 20; ys = np.linspace(hem + .03, nk[1] - .075, m); line = []; T2 = tree(f, f.mat == mat)
    for yq in ys: h, _ = shoot(T2, A(0, yq, .3)[None, None], A(0, 0, -1)[None, None], .5); line.append([0 if quilt else .012, yq, .3 - (h[0, 0] if h[0, 0] == h[0, 0] else .2)])
    line = np.array(line); line[:, 2] = soft1(line[:, 2], 1.2, (0, 'nearest'))
    if quilt: roll(f, line + [0, 0, .001], .0055, 'knob', (.5, .5, .5), lambda Q: np.tile(Z, (len(Q), 1)), False, 0, step=.05, seg=5, only=[mat])
    else:
        for yq in np.arange(ys[-1] - .02, max(hem + .10, .80), -.115): p = A(.014, yq, np.interp(yq, line[:, 1], line[:, 2]) + .003); roll(f, [p - X * .0085, p + X * .0085], .0075, 'knob', (.25, .22, .2), lambda Q: np.tile(Z, (len(Q), 1)), False, 0, step=.006, seg=6, flat=.5, only=[mat])
def hood(f, trim, mat='nylon'):
    """A hood that lies on the back, with fur along its edge"""
    nk = f.head[f.b('Neck')]; a = np.linspace(-D(118), D(118), 25); c = np.stack([np.sin(a) * .105, nk[1] - .035 + .045 * np.abs(a / D(118)) ** 2 * -1 + .03 * np.cos(a), nk[2] - .035 - np.cos(a) * .085], 1); n = unit(c - (nk + [0, -.02, 0])); roll(f, c, .042, mat, (1, 1, 1), lambda Q: Q - nk, False, .10, seed=4, step=.02, seg=10, flat=.8, stiff=dict(Spine2=1.), only=['body']); roll(f, c + n * .016 + [0, .036, 0], .021, 'trim' if trim else mat, (1, 1, 1), lambda Q: Q - nk, False, .35 if trim else .08, seed=5, step=.012, seg=8, stiff=dict(Spine2=1.), only=['body'])
def cowl(f, trim, mat='nylon'):
    """The hood up: a shell round the head, open for the face"""
    hd = f.head[f.b('Head')]; e = f.head[f.b('REye')]; c = A(0, e[1] + .012, hd[2] + .012); T = tree(f, f.mat == 'head'); m, n = 26, 40; el = np.linspace(D(-62), D(90), m + 1)[:, None]; a = np.linspace(0, TAU, n + 1)[None]; V = np.stack(np.broadcast_arrays(np.sin(a) * np.cos(el), np.sin(el) + 0 * a, np.cos(a) * np.cos(el)), -1); r, _ = shoot(T, np.broadcast_to(c, V.shape), V, .3); r = np.clip(calm(r, 3, True), .08, .15); r = r + .016 + .012 * smooth(-.2, .8, np.sin(el)) + .01 * np.clip(-np.cos(a), 0, 1) * smooth(.6, 0, np.abs(el)) + .003 * np.sin(a * 6 + el * 5); P = c + V * r[..., None]; front = V[..., 2] > .60 + .18 * V[..., 1] ** 2 - .10 * (V[..., 1] < -.3); keep = ~front; U = np.stack(np.broadcast_arrays(a * .11, el * .12), -1); give(f, P, U, mat, (1, 1, 1), keep, stiff=dict(Head=1.), flip=True, only=['head'])
    for Q, closed in rims(P, keep):
        if len(Q) > 20 and Q[:, 2].mean() > hd[2] + .03: roll(f, Q, .017 if trim else .009, 'trim' if trim else mat, (1, 1, 1), lambda q: q - c, closed, .3 if trim else 0, seed=7, step=.012, seg=8, stiff=dict(Head=1.), only=['head'])
def beanie(f, pom=False, ribs=0, slouch=.020, high=0., seed=1):
    w = f.woman; e = f.head[f.b('REye')][1]; k = .92 if f.child else 1; at = band(f, e + (.042 if w or f.child else .050), e + (.004 if w or f.child else .010)); hide(f, at, .030); h = high
    turned(f, at, [(-.003, .010, 1), (.004, -.006, 1), (.012, -.004, 1), (.015, .010, 1), (.014, .036, 1), (.008, .046, 1), (.005, .046, 1), (.008, .060, .985), (.009, .080 + h, .92), (.008, .099 + h, .80), (.005, .114 + h, .61), (.002, .123 + h, .38), (0, .127 + h, .16), (0, .128 + h, .0)], 'hat', (1, 1, 1), 40, .0012, seed=seed, ribs=ribs, lean=(.004, -slouch))
    if pom: c, rx, rz, Mx = at; p = c + Mx @ A(.004, .150 + h, -slouch * 1.3); a = np.linspace(0, TAU, 17); t = np.linspace(0, np.pi, 10)[:, None]; q = np.random.default_rng(seed); g = q.normal(size=(10, 16)); g = np.c_[g, g[:, :1]]; g[0] = g[-1] = 0; R = .037 * (1 + .09 * g); give(f, np.stack([np.sin(t) * np.sin(a) * R, np.cos(t) * R, np.sin(t) * np.cos(a) * R], -1) + p, np.stack(np.broadcast_arrays((a * .036)[None], t * .036), -1), 'pom', (1, 1, 1), bone='Head', flip=True)
def furhat(f, flaps=False):
    e = f.head[f.b('REye')][1]; at = band(f, e + .054, e + .010); hide(f, at, .028); turned(f, at, [(-.004, .004, 1), (.004, -.006, 1), (.014, -.004, 1), (.019, .012, 1), (.020, .055, 1), (.015, .095, 1), (.004, .122, .96), (-.012, .132, .88), (-.010, .134, .60), (0, .130, .30), (0, .128, .0)], 'fur', (1, 1, 1), 44, .0042, seed=3, lean=(.004, -.010))
    if flaps:
        c, rx, rz, Mx = at
        for s in (-1, 1): a = np.linspace(-.6, .6, 9)[None]; t = np.linspace(0, 1, 9)[:, None]; w = (1 - .45 * t ** 2); o = np.stack(np.broadcast_arrays(s * (rx + .016 - .012 * t), .012 - .098 * t, a * .075 * w - .012), -1); P = np.concatenate([o, (o - [s * .014, 0, 0])[:, ::-1]], 1); P = np.concatenate([P, P[:, :1]], 1) @ Mx.T + c; give(f, P, np.stack(np.broadcast_arrays(np.linspace(0, .2, P.shape[1])[None], t * .1), -1), 'fur', (1, 1, 1), bone='Head', flip=s > 0)
def headband(f):
    e = f.head[f.b('REye')][1]; at = band(f, e + .046, e + .004); turned(f, at, [(-.003, .000, 1), (.006, -.010, 1), (.013, -.004, 1), (.014, .024, 1), (.012, .050, 1), (.003, .056, 1), (-.004, .050, 1)], 'hat', (1, 1, 1), 40, .001, ribs=0)
def scarf(f, tail=1, big=0.): nk = f.head[f.b('Neck')]; y0 = chin(f); k = .85 if f.child else 1; ring(f, [(y0 - .108 * k, nk[1] + .006, .016), (y0 - .080 * k, nk[1] + .040, .013 + big)], 'scarf', (1, 1, 1), seed=2, w=.036 * k + big, t=.019 * k, loose=.012, mats=('body', 'head', 'wool', 'nylon'), tail=[(-.055 if tail > 0 else .055, .085 * tail, y0 - .12, .30 * k, .056 * k)] if tail else None)
def dressed(f, boots, tights, own=False):
    """Whose skin is where: gloves, trousers, shoes. What lies under the coat goes away"""
    c = f.v[f.t].mean(1); W = lambda *n: f.w[:, [i for i, k in enumerate(f.bones) if any(q in k for q in n)]].sum(1)[f.t].mean(1); b = f.mat == 'body'; f.mat[b & (W('Thigh', 'Calf') + W('Pelvis') > .5)] = 'tights' if tights else 'legs'; own or f.mat.__setitem__((b & (W('Foot', 'Toe') > .5)) | (b & (c[:, 1] < .10)), 'shoe')
    if boots: f.mat[b & (c[:, 1] < boots)] = 'shoe'
    f.mat[b & (W('Hand', 'Finger') > .55)] = 'glove'; _, n = f.normals(); i = f.mat_i('shoe'); f.v[i] += n[i] * (.009 if boots else .004) * smooth(.02, .06, f.v[i, 1])[:, None]; g = f.mat_i('glove'); f.v[g] += n[g] * .0022
    for m in ('shoe', 'glove', 'tights'): q = f.mat == m; p = f.v[f.t[q]]; f.uv[q] = np.stack([(p[..., 0] + p[..., 2]) / 4 + .5, (p[..., 1] - p[..., 2] * .5) / 4 + .5], -1)
def curl(f, k):
    """Fingers a little bent, as in a glove"""
    Q = {}
    for s in 'LR':
        C = build.hand(f, s)
        for i in range(1, 5):
            d = unit(f.head[f.b(f'{s} Finger{i}1')] - f.head[f.b(f'{s} Finger{i}')]); ax = unit(np.cross(d, C[:, 1])) * -1
            for j, n in enumerate((f'{s} Finger{i}', f'{s} Finger{i}1', f'{s} Finger{i}2')): Q[n] = rot(ax, k[j])
    H = f.head.copy(); f.bend(Q, mush=0); f.head = H
def strip(f, hem):
    """Nobody sees what is under the coat"""
    b = np.isin(f.mat, ['body', 'legs', 'tights']); c = f.v[f.t][..., 1].min(1); arm = f.w[:, [i for i, k in enumerate(f.bones) if any(q in k for q in ('UpperArm', 'Forearm', 'Clavicle'))]].sum(1)[f.t].mean(1); nk = f.head[f.b('Neck')][1]; f.keep(~(b & (((c > hem + .10) & (c < nk - .02)) | (arm > .5))))
def lower(f, counts, keys=()):
    """Fewer triangles, piece by piece. Weights, shade and the moves of the face come from the nearest places of the fine one"""
    import bpy; out = []
    for mats, n in counts.items():
        mats = mats.split('+'); m = np.isin(f.mat, mats)
        if not m.any() or not n: continue
        g = f.copy(); g.keep(m); I = g.islands() if mats[0] in ('head', 'body') else np.zeros(len(g.t), int); c = g.t.reshape(-1); q = np.c_[np.round(g.v[c], 5), np.repeat(I, 3)]; _, a, w = np.unique(q, axis=0, return_index=True, return_inverse=True); a = c[a]; t = w.reshape(-1, 3); ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); t, uv, gm = t[ok], g.uv[ok], np.array([mats.index(x) for x in g.mat[ok]])
        me = bpy.data.meshes.new('l'); me.from_pydata([tuple(p) for p in g.v[a]], [], [tuple(map(int, q)) for q in t]); L = me.uv_layers.new(name='uv'); L.data.foreach_set('uv', uv.reshape(-1).astype(np.float32)); o = bpy.data.objects.new('l', me); bpy.context.scene.collection.objects.link(o); [me.materials.append(None) for _ in mats]; me.polygons.foreach_set('material_index', gm.astype(np.int32)); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, n / len(t)); d.use_collapse_triangulate = True; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); V = np.array([p.co[:] for p in e.vertices]); T = np.array([p.vertices[:] for p in e.polygons]); U = np.array([q.uv[:] for q in e.uv_layers[0].data]); li = np.array([p.loop_indices[:] for p in e.polygons]); pm = np.array([list(PIECE).index(mats[p.material_index]) for p in e.polygons]); bpy.data.objects.remove(o)
        i = np.unique(f.t[m]); i = i[cKDTree(f.v[i]).query(V)[1]]; fn = np.zeros((len(V), 3)); fc = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); _, wd = np.unique(np.round(V, 5), axis=0, return_inverse=True); wd = wd.reshape(-1); N = np.zeros((wd.max() + 1, 3)); [np.add.at(N, wd[T[:, j]], fc) for j in range(3)]; N = unit(N)[wd]
        uvq = np.round(U[li].reshape(-1, 2) * 16384).astype(int); key = np.c_[T.reshape(-1), uvq, np.repeat(pm, 3)]; _, a, ix = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = T.reshape(-1)[a]; j = i[vi]; out.append(dict(v=V[vi], n=N[vi], uv=U[li].reshape(-1, 2)[a], w=f.w[j], ao=f.ao[j], i=ix.reshape(-1, 3), mat=np.repeat(pm, 3)[a], **{k: (f.k[k][j] if k in f.k else np.zeros((len(vi), 3))) for k in keys}))
    n = np.cumsum([0] + [len(o['v']) for o in out]); return {k: (np.concatenate([o['i'] + n[q] for q, o in enumerate(out)]) if k == 'i' else np.concatenate([o[k] for o in out])) for k in out[0]}

def make(who, avatar, S):
    """S: what this one wears"""
    b = build.load(avatar, 'body'); h = build.load(avatar, 'head'); K = h.k; s = K['smileL'] + K['smileR']; h.v += S.get('smile', .3) * s; h.k = dict(jaw=K['jaw'] * .5, blink=K['blinkL'] + K['blinkR']); f = b.join(h); f.woman = avatar.startswith(('Female', 'Business_F')); f.child = 'Child' in avatar; f.tint = np.ones((len(f.v), 3)); curl(f, S.get('curl', (.45, .55, .35))); hem = S.get('hem', .74) * (.80 if f.child else 1)
    coat(f, S.get('coat', 'wool'), hem, **S.get('cut', {})); H = S.get('hat')
    if S.get('hood'): hood(f, S['hood'] == 'fur', S.get('coat', 'wool'))
    dressed(f, S.get('boots', 0), S.get('tights', False), S.get('own', False))
    if H == 'cowl': cowl(f, S.get('fur', True), S.get('coat', 'wool'))
    elif H in ('fur', 'flaps'): furhat(f, H == 'flaps')
    elif H == 'band': headband(f)
    elif H: beanie(f, H == 'pom', S.get('ribs', 0), seed=len(who))
    if S.get('scarf', 1): scarf(f, S.get('scarf', 1) % 2, S.get('big', 0.)) if S.get('scarf', 1) == 2 else scarf(f, S.get('scarf', 1), S.get('big', 0.))
    if S.get('boots'):
        for sd in 'LR':
            c = f.head[f.b(sd + ' Calf')] * .0 + (f.head[f.b(sd + ' Foot')] + (f.head[f.b(sd + ' Calf')] - f.head[f.b(sd + ' Foot')]) * .62); c[1] = S['boots']; a = np.linspace(0, TAU, 20)[:-1]; T = tree(f, np.isin(f.mat, ['shoe', 'legs', 'tights'])); d = np.stack([np.sin(a), 0 * a, np.cos(a)], 1); r, _ = shoot(T, np.broadcast_to(c, d.shape)[None], d[None], .12); r = calm(np.repeat(r, 3, 0), 1, True)[0]; roll(f, c + d * (r + .004)[:, None], .011, S.get('rim', 'trim'), (1, 1, 1), lambda Q, c=c: Q - c, True, .25, step=.014, seg=7, bone=sd + ' Calf')
    strip(f, hem); T = {}
    for i, n in enumerate(f.bones):
        if n not in BONES: p = f.par[i]; T[n] = f.bones[p] if p >= 0 else 'Pelvis'
    if 'Pelvis' in T: del T['Pelvis']
    f.merge(T); f.w = f.w[:, [f.b(n) for n in BONES]]; f.head = f.head[[f.b(n) for n in BONES]]; f.par = [BONES.index(f.bones[p]) if p >= 0 else -1 for p in [f.par[f.b(n)] for n in BONES]]; f.bones = BONES
    f.ao = build.ambient(f, rays=40) ** .85; hh = np.unique(f.t[f.mat == 'head']); f.ao[hh] = 1 - (1 - f.ao[hh]) * .72; print(who, 'fine', len(f.t), {m: int((f.mat == m).sum()) for m in np.unique(f.mat)}, flush=True)
    near = lower(f, dict({'head': 1150, 'body+legs+shoe+tights': 900}, wool=1350, nylon=1500, hide=1300, trim=420, rib=160, knob=170, hat=330, fur=360, pom=110, scarf=620, glove=620), ('jaw', 'blink')); far = lower(f, dict({'head': 190, 'body+legs+shoe+tights': 200}, wool=330, nylon=330, hide=330, trim=80, hat=70, fur=80, pom=26, scarf=110, glove=90)); picture(who, avatar, f.woman, S); return dict(near=near, far=far, head=f.head, par=f.par, woman=f.woman, child=f.child)
def picture(who, avatar, w, S):
    c, *_ , ok = M.face(avatar, None, .55, w); c = skin.fill(np.clip(c, 0, 1).astype(np.float32), ok, 48); b = skin.load(avatar, 'body_color*'); b = skin.fill(np.clip(b, 0, 1).astype(np.float32), lum_ok(b), 24); g = lambda a: cv2.resize(a, (512, 512), interpolation=cv2.INTER_AREA); Image.fromarray((np.concatenate([g(c), g(b)], 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}v_{who}.avif', quality=58, subsampling='4:2:0', speed=3)
lum_ok = lambda c: skin.lum(c) > .004

CAST = dict(  # figure: avatar and clothes
    m1=('Male_Adult_02', dict(coat='nylon', hem=.80, cut=dict(quilt=.075, bag=.012, thick=.016), hat='knit', ribs=0, hood='plain', scarf=2, own=True)),
    m2=('Male_Adult_14', dict(coat='wool', hem=.60, cut=dict(flare=.05), hat='fur', scarf=1, own=True)),
    m3=('Male_Adult_16', dict(coat='nylon', hem=.72, cut=dict(thick=.020, bag=.014), hat='cowl', fur=True, scarf=0)),
    m4=('Male_Adult_20', dict(coat='wool', hem=.78, cut=dict(thick=.016), hat='knit', ribs=36, scarf=-1)),
    m5=('Business_Male_04', dict(coat='wool', hem=.52, cut=dict(flare=.06), hat='flaps', scarf=1, own=True)),
    w1=('Female_Adult_01', dict(coat='wool', hem=.55, cut=dict(waist=.020, flare=.10), hat='pom', scarf=1, big=.006, boots=.33)),
    w2=('Female_Adult_05', dict(coat='nylon', hem=.66, cut=dict(quilt=.070, waist=.012, bag=.008), hat='band', hood='fur', scarf=2, boots=.30)),
    w3=('Female_Adult_09', dict(coat='wool', hem=.62, cut=dict(waist=.012, flare=.08), hat='knit', scarf=-1, boots=.31)),
    w4=('Female_Adult_13', dict(coat='nylon', hem=.70, cut=dict(thick=.020, waist=.010, bag=.006), hat='cowl', fur=True, scarf=2)),
    w5=('Female_Adult_15', dict(coat='wool', hem=.46, cut=dict(waist=.022, flare=.11), hat='fur', scarf=1, boots=.36, tights=True)),
    k1=('Male_Child_01', dict(coat='nylon', hem=.80, cut=dict(quilt=.060, bag=.016), hat='pom', scarf=1, smile=.6)),
    k2=('Female_Child_01', dict(coat='nylon', hem=.72, cut=dict(thick=.018, bag=.012), hat='pom', hood='fur', scarf=1, boots=.24, smile=.6)))
CLIPS = {'m_walk_stroll_01': 'mwalk', 'm_walk_slow_01': 'mslow', 'm_walk_neutral_01': 'mgo', 'f_walk_stroll_01': 'fwalk', 'f_walk_slow_01': 'fslow', 'f_walk_neutral_01': 'fgo', 'm_idle_neutral_03': 'mrest', 'm_idle_waiting_01': 'mwait', 'm_idle_look_around_03': 'mlook', 'f_idle_neutral_04': 'frest', 'f_idle_waiting_01': 'fwait', 'f_idle_look_around_03': 'flook', 'm_gestic_talk_neutral_01': 'mtalk', 'm_gestic_talk_relaxed_01': 'mchat', 'f_gestic_talk_neutral_01': 'ftalk', 'f_gestic_talk_relaxed_01': 'fchat', 'm_drink_idle': 'mmug', 'm_drink_drinking': 'msip', 'f_drink_idle': 'fmug', 'f_drink_drinking': 'fsip', 'f_hold_bag_idle_01': 'fbag'}
def quats(R):
    """3x3 to x, y, z, w, and one next to the other without jumps"""
    from scipy.spatial.transform import Rotation as Ro; s = R.shape; u, _, v = np.linalg.svd(R.reshape(-1, 3, 3)); q = Ro.from_matrix(u @ v).as_quat().reshape(*s[:-2], 4)
    for t in range(1, s[0]): d = (q[t] * q[t - 1]).sum(-1) < 0; q[t][d] *= -1
    return q
def write(P):
    """crowd.bin: a list of contents (JSON), then plain numbers"""
    out = bytearray(); size = 2.2; head = dict(size=size, bones=BONES, pieces=[list(v) for v in PIECE.values()], people=[], clips=[]); Bd = np.load('work/binds.npz'); C = np.load('work/clips.npz')
    def add(a, delta=False):
        a = np.ascontiguousarray(a)
        if delta: a = np.concatenate([a[:1], np.diff(a.astype(np.int64), axis=0).astype(a.dtype)]); a = np.frombuffer(a.tobytes(), np.uint8).reshape(len(a), -1).T
        while len(out) % 4: out.append(0)
        o = len(out); out.extend(np.ascontiguousarray(a).tobytes()); return o
    for n, p in P.items():
        H = dict(name=n, **({'mean': p['mean']} if 'mean' in p else {}), woman=bool(p['woman']), child=bool(p['child']), head=np.round(p['head'], 4).reshape(-1).tolist(), par=list(map(int, p['par'])), bind=np.round(quats(Bd[CAST[n][0]][None])[0], 5).reshape(-1).tolist())
        fb = build.load(CAST[n][0], 'body'); H['hand'] = [np.round(quats(build.hand(fb, sd)[None])[0], 5).tolist() for sd in 'LR']
        for lod in ('near', 'far'):
            q = p[lod]; order_ = order(q['i']); r, tri = renumber(order_, len(q['v'])); g = {k: q[k][r] for k in q if k != 'i'}; W = g['w']; j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w[w < .03] = 0; w /= w.sum(1, keepdims=True); wi = np.floor(w * 255 + .5).astype(int); wi[:, 0] += 255 - wi.sum(1); m = g['mat']; pic = np.isin(m, [list(PIECE).index(x) for x in PICS]); hd = m == 0; uv = np.where(pic[:, None], np.c_[g['uv'][:, 0] * .5 + .5 * ~hd, 1 - g['uv'][:, 1]] * 65535, np.mod(((g['uv'] - .5) * 4 + 3) * 8192, 65536))
            H[lod] = dict(n=len(r), pos=add((np.round((g['v'] + [size / 2, .1, size / 2]) / size * 8191) * 8).astype(np.uint16), True), nor=add((np.round(g['n'] * 31) * 4).astype(np.int8), True), uv=add((np.round(uv / 16) * 16).clip(0, 65520).astype(np.uint16), True), mat=add(np.c_[m, np.round(g['ao'] * 255)].astype(np.uint8), True), j=add(np.where(w > 0, j, 0).astype(np.uint8), True), w=add(wi[:, :3].astype(np.uint8), True), index=add(tri.reshape(-1, 1).astype(np.uint16), True), tris=len(tri), **({k: add(np.clip(np.round(g[k] / .02 * 127), -127, 127).astype(np.int8), True) for k in ('jaw', 'blink')} if lod == 'near' else {}))
        head['people'].append(H); print(n, 'near', H['near']['tris'], H['near']['n'], 'far', H['far']['tris'], H['far']['n'])
    for n, k in CLIPS.items():
        R, p, fps = C[n + '|r'], C[n + '|p'], float(C[n + '|fps']); q = quats(R); walk = 'walk' in n or 'go' in k; ps = p.copy(); go = float(p[-1, 2] - p[0, 2]) if walk else 0; T = len(p) - 1
        if walk: ps[:, 2] -= p[0, 2] + go * np.arange(len(p)) / T
        if len(q) > 200: q = q[:200]; ps = ps[:200]; m = 9; e = np.linspace(0, 1, m)[:, None, None]; a = np.where((q[0:1] * q[-m:]).sum(-1, keepdims=True) < 0, -1, 1) * q[0:1]; q[-m:] = q[-m:] * (1 - e) + a * e; q /= np.linalg.norm(q, axis=-1, keepdims=True); ps[-m:] = ps[-m:] * (1 - e[:, 0]) + ps[0] * e[:, 0]  # not all of it is needed; the end leads back to the start
        head['clips'].append(dict(name=k, n=len(q), fps=fps, go=round(go, 3), q=add(np.round(q.reshape(len(q), -1) * 32767).astype(np.int16), True), p=add(np.round(ps * 8192).astype(np.int16), True)))
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(out), 9, mtime=0); open(OUT + FILE, 'wb').write(z); print(FILE, len(z) // 1024, 'KB, plain', len(out) // 1024)
if __name__ == '__main__':
    import pickle; names = sys.argv[1:] or list(CAST); P = {}
    for n in names:
        if n == 'write': continue
        pickle.dump(make(n, *CAST[n]), open(f'work/v_{n}.pkl', 'wb'))
    if all(os.path.exists(f'work/v_{n}.pkl') for n in CAST): write({n: pickle.load(open(f'work/v_{n}.pkl', 'rb')) for n in CAST})
