"""The picture on the flyer of Anita Nap and Flo Tide: both figures from drag.py, posed, with wigs made of single hairs, in stage light.
python -I flyer.py fit q1 q2 : builds and poses them -> fly/<who>.npz        python -I flyer.py shot <picture> [samples] [who] [close] : renders with Cycles"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from figure import *
D = np.radians; A = lambda *a: np.array(a, float); Y = A(0, 1, 0); BL = lambda P: np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)

# ---------------------------------------------------------------- posing
# Hands: where the wrist is, which way the elbow goes, where the fingers point and where the back of the hand looks. +x is their own left
POSE = dict(
    q1=dict(pelvis=(0, D(-7), D(3.5)), spine=(D(-3), D(4), D(-4.5)), neck=(D(2), D(6), D(3)), head=(D(-3), D(13), D(6)),
            R=dict(at=(-.235, 1.035, .050), pole=(-1, .05, -.45), to=(.62, -.55, .56), back=(-.60, .15, .55)), L=dict(at=(.300, 1.500, .175), pole=(.55, -1, -.1), to=(.22, .92, .20), back=(.25, .10, -.95))),
    q2=dict(pelvis=(0, D(9), D(-4)), spine=(D(-3), D(-5), D(5)), neck=(D(2), D(-7), D(-2)), head=(D(-2), D(-14), D(-7)),
            L=dict(at=(.400, 1.130, -.150), pole=(.3, -1, -.5), to=(1, .1, 0), back=(0, .2, -1)), R=dict(at=(-.232, 1.035, .050), pole=(-1, .05, -.45), to=(.62, -.55, .56), back=(-.60, .15, .55))))
def eul(r): return rot((0, 1, 0), r[1]) @ rot((1, 0, 0), r[0]) @ rot((0, 0, 1), r[2])
def frame(a, b): a = unit(A(*a)); b = A(*b); b = unit(b - a * (a @ b)); return np.stack([a, b, np.cross(a, b)], 1)
def pose(f, S):
    R = {'Pelvis': eul(S['pelvis']), 'Spine1': eul(S['spine']), 'Neck': eul(S['neck']), 'Head': eul(S['head'])}
    for s in 'LR':
        q = S[s]; i = {n: f.b(f'{s} {n}') for n in ('UpperArm', 'Forearm', 'Hand')}; G, H = f.fk(R); up, el, ha = (f.head[i[n]] for n in ('UpperArm', 'Forearm', 'Hand')); l1, l2 = np.linalg.norm(el - up), np.linalg.norm(ha - el); o = H[i['UpperArm']]; T = A(*q['at']); d = T - o; L = min(np.linalg.norm(d), (l1 + l2) * .995); d = unit(d); T = o + d * L; c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L); p = A(*q['pole']); p = unit(p - d * (p @ d)); E = o + d * l1 * c + p * l1 * np.sqrt(max(0, 1 - c * c))
        par = lambda n: G0[f.par[f.b(f'{s} {n}')]]; G0 = G; Qu = between(el - up, E - o); R[f'{s} UpperArm'] = par('UpperArm').T @ Qu; G0, _ = f.fk(R); Qf = between(ha - el, T - E); R[f'{s} Forearm'] = par('Forearm').T @ Qf
        fi = sorted(n for n in f.bones if n.startswith(f'{s} Finger')); kn = {n[-1]: f.head[f.b(n)] for n in fi if len(n) == len(f'{s} Finger') + 1}; mid = (kn['2'] + kn['3']) / 2 - ha; side = kn['1'] - kn['4']; back = np.cross(mid, side) * (1 if s == 'L' else -1); back = back if back[1] > 0 else -back; G0, _ = f.fk(R); Qh = frame(q['to'], q['back']) @ frame(mid, back).T; R[f'{s} Hand'] = par('Hand').T @ Qh
    f.bend(R, mush=10, lock=(np.isin(np.arange(len(f.v)), np.unique(f.t[~np.isin(f.mat, ['body', 'glove', 'sequin'])]))).astype(float)); return f

# ---------------------------------------------------------------- hair
def scalp(f, c, n, rng, line, shoot, tree, calm):
    """n places on the head inside the hairline `line(az)` -> el, as directions, and how far out the skin is there"""
    H = tree(f, f.mat == 'head'); V = []
    while sum(map(len, V)) < n: q = unit(rng.normal(size=(n * 2, 3))); el = np.arcsin(q[:, 1]); az = np.arctan2(q[:, 0], q[:, 2]); V.append(q[el > line(az)])
    u = np.concatenate(V)[:n]; return u
def skull(f, c, shoot, tree, calm):
    from scipy.interpolate import RegularGridInterpolator as RG
    H = tree(f, f.mat == 'head'); az = np.linspace(-np.pi, np.pi, 73); el = np.linspace(D(-60), D(90), 31); a, e = np.meshgrid(az, el); V = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], -1); r, _ = shoot(H, np.broadcast_to(c, V.shape), V, .3); r = np.clip(calm(np.where(np.isnan(r), np.nan, r), 2.2, True), .075, .135); g = RG((el, az), r, bounds_error=False, fill_value=None); return lambda u: g(np.stack([np.arcsin(np.clip(u[..., 1], -1, 1)), np.arctan2(u[..., 0], u[..., 2])], -1))
def wave(P, seeds, amp, scale, rng):
    """Soft noise that neighbors share"""
    o = np.zeros_like(P)
    for k in range(4): K = rng.normal(size=(3, 3)) * scale * 1.7 ** k; ph = rng.uniform(0, 6.28, 3); o += np.sin(P @ K.T + ph + seeds) * amp / 1.9 ** k
    return o
def flo(f, c, n, R0, body, rng):
    """Long glamour waves, parted at her left side: over the head, away from the part, along the face and down to the chest"""
    part = D(27); hair = lambda az: np.interp(np.abs(az), [0, D(35), D(62), D(82), D(100), np.pi], [D(37), D(35), D(22), D(3), D(-14), D(-34)]); u0 = scalp(f, c, n, rng, hair, *body['tools']); az0, el0 = np.arctan2(u0[:, 0], u0[:, 2]), np.arcsin(u0[:, 1]); xp = .30; sd = np.where(u0[:, 0] > xp - .10 * (u0[:, 2] < 0), 1., -1.); m = 84; t = np.linspace(0, 1, m)[None]
    back = np.clip((.95 - u0[:, 2] - .25 * np.abs(u0[:, 0])) / 1.75, 0, 1); azd = sd * (D(63) + D(112) * back ** .85 + rng.normal(0, D(2.5), n)); low = np.minimum(el0 - .05, 0); e = np.stack([np.sin(azd) * np.cos(low), np.sin(low), np.cos(azd) * np.cos(low)], 1); ang = np.arccos(np.clip((u0 * e).sum(1), -1, 1)); s1 = np.clip(ang * .11, .01, .24)
    yend = np.interp(np.abs(azd), [D(60), D(85), D(130), np.pi], [1.325, 1.36, 1.38, 1.36]) + rng.normal(0, .012, n) + .05 * (rng.random(n) ** 4); y0 = c[1] + np.sin(low) * .12; L = s1 + np.maximum(y0 - yend, .05); s = t * L[:, None]; k = np.clip(s / s1[:, None], 0, 1)[..., None]; w = ang[:, None, None]; u = (np.sin((1 - k) * w) * u0[:, None] + np.sin(k * w) * e[:, None]) / np.maximum(np.sin(w), 1e-4); u = unit(u)
    deep = rng.random(n)[:, None] ** .7; r = R0(u) + .002 + (.010 + .040 * deep) * smooth(0, .07, s) + .012 * deep * smooth(.03, .12, s) * bell(np.arctan2(u[..., 0], u[..., 2]) - sd[:, None] * D(75), D(40)); P = c + u * r[..., None]
    fall = np.maximum(s - s1[:, None], 0); y = y0[:, None] - fall; az = np.arctan2(u[..., 0], u[..., 2]); a_ = np.abs(az); goal = np.where(np.abs(azd)[:, None] < D(104), D(46) + (np.abs(azd)[:, None] - D(63)) * .42, np.maximum(np.abs(azd)[:, None], D(128))); a_ = a_ + (goal - a_) * smooth(1.60, 1.47, y) * (fall > 0); rh = np.linalg.norm((P - c)[..., [0, 2]], axis=2); at = rh[np.arange(n), np.argmax(k[..., 0] >= 1, 1)][:, None]; z0 = np.interp(y, [1.30, 1.50, c[1]], [-.012, -.010, c[2]]); rb = body['out'](y, a_ * sd[:, None]); rr = np.maximum(at + .004 - .012 * smooth(1.58, 1.50, y), rb + .010 + .026 * deep)
    Q = np.stack([np.sin(a_) * sd[:, None] * rr, y, z0 + np.cos(a_) * rr], -1); P = np.where((fall > 0)[..., None], Q, P)
    # the waves: ridges that go round the whole head together, deeper toward the ends, which turn in
    run = np.maximum(s - .055, 0); ph = run * 62 + .55 * np.sin(az0 * 3)[:, None] + sd[:, None] * .6; am = (.006 + .0165 * smooth(.02, .16, run)) ; out = unit((P - c) * A(1, .25, 1)); tan = unit(np.gradient(P, axis=1)); sid = np.cross(tan, out); P = P + sid * (np.sin(ph) * am)[..., None] + out * (np.cos(ph) * am * .80)[..., None]; end = smooth(.82, 1, t); P = P - out * (.030 * end ** 2)[..., None]
    return P, deep[:, 0], m
def anita(f, c, n, R0, body, rng):
    """A bouffant: swept up from the forehead over a high crown, and long behind, with a flip at the shoulders"""
    hair = lambda az: np.interp(np.abs(az), [0, D(30), D(58), D(80), D(98), np.pi], [D(33), D(31), D(16), D(-5), D(-20), D(-34)]); u0 = scalp(f, c, n, rng, hair, *body['tools']); m = 90; t = np.linspace(0, 1, m)[None]; deep = rng.random(n)[:, None] ** .6; az0 = np.arctan2(u0[:, 0], u0[:, 2]); sd = np.where(u0[:, 0] > 0, 1., -1.); fr = smooth(-.35, .75, u0[:, 2])
    azd = np.pi - (np.abs(u0[:, 0]) ** .8 * D(74) + np.abs(rng.normal(0, D(7), n))); azd = np.maximum(azd, D(84)); el1 = D(-16); e = np.stack([np.sin(azd) * sd * np.cos(el1), np.full(n, np.sin(el1)), np.cos(azd) * np.cos(el1)], 1); up = A(0, 1, -.1); h = (1.55 * fr * (1 - .62 * np.abs(u0[:, 0]) ** 1.5) + .12)[:, None, None]; k = np.linspace(0, 1, m)[None, :, None]; u = unit((1 - k) * u0[:, None] + k * e[:, None] + 4 * k * (1 - k) * up * h)
    def crown(u): mid, ax = A(0, .088, -.030), A(.116, .162, .138); p, q = u / ax, -mid / ax; a_, b_, c_ = (p * p).sum(-1), (p * q).sum(-1), (q * q).sum(-1) - 1; return np.maximum((-b_ + np.sqrt(np.maximum(b_ * b_ - a_ * c_, 0))) / a_ - R0(u), .012)
    ra = R0(u) + .002 + crown(u) * (.55 + .45 * deep); q = c + u * ra[..., None]; first = np.r_[[0], [1] * (m - 1)]; lift = smooth(0, .16, k[..., 0]); q = c + u * (R0(u) + .002 + (ra - R0(u) - .002) * lift)[..., None]; seg = np.r_['1', np.zeros((n, 1)), np.cumsum(np.linalg.norm(np.diff(q, axis=1), axis=2), 1)]; L1 = seg[:, -1]
    yend = 1.512 + rng.normal(0, .007, n) + .03 * rng.random(n) ** 4; y0 = q[:, -1, 1]; L = L1 + np.maximum(y0 - yend, .03) + .075; s = t * L[:, None]; P = np.zeros((n, m, 3)); idx = np.arange(m)
    for j in range(3): P[:, :, j] = np.stack([np.interp(s[i], seg[i], q[i, :, j]) for i in range(n)])
    fall = np.maximum(s - L1[:, None], 0); drop = np.maximum(y0 - yend, .03)[:, None]; y = y0[:, None] - np.minimum(fall, drop); a_ = np.broadcast_to(azd[:, None], y.shape); a_ = a_ + (np.maximum(a_, D(96)) - a_) * smooth(1.60, 1.52, y); rh = np.linalg.norm((q[:, -1] - c)[:, [0, 2]], axis=1)[:, None]; z0 = np.interp(y, [1.30, 1.50, c[1]], [-.012, -.010, c[2]]); rb = np.minimum(body['out'](y, a_ * sd[:, None]), .125); over = np.maximum(fall - drop, 0); w = over / .034; rr = np.maximum(rh + .020 * smooth(0, .12, fall), rb + .012 + .02 * deep) + .034 * np.sin(np.minimum(w, 2.4)) * 1.1 + .030 * smooth(-.07, 0, fall - drop); yy = y - .010 * smooth(-.05, 0, fall - drop) + .034 * (1 - np.cos(np.minimum(w, 2.4)))
    Q = np.stack([np.sin(a_) * sd[:, None] * rr, yy, z0 + np.cos(a_) * rr], -1); P = np.where((fall > 0)[..., None], Q, P); return P, deep[:, 0], m
def comb(P, deep, rng, locks, tight, frizz, loose):
    """Gathers the hairs into locks, unevenly, and lets a few of them stand out"""
    n, m, _ = P.shape; t = np.linspace(0, 1, m)[None, :, None]; i = rng.choice(n, locks, replace=False); key = lambda q: np.c_[q[:, 2], q[:, m // 2] * 1.0, q[:, -1] * .8]; d, j = cKDTree(key(P[i])).query(key(P)); g = P[i][j]; k = tight * smooth(.06, .55, t) * rng.uniform(.45, 1, n)[:, None, None]; P = P + (g - P) * k; own = rng.uniform(0, 6.28, (n, 1, 3)); s = t * 9; P = P + np.sin(s * rng.uniform(.6, 2.2, (n, 1, 3)) + own) * frizz * smooth(.02, .3, t)
    w = (rng.random(n) < loose)[:, None, None]; P = P + w * (np.sin(s * rng.uniform(.5, 1.6, (n, 1, 3)) + own[:, :, ::-1]) * .010 + unit(rng.normal(size=(n, 1, 3))) * .012 * t) * smooth(.05, .6, t); return P

def fit(who):
    import build, skin, market as M, drag, summer; from market import tree, shoot, calm
    rng = np.random.default_rng(11 if who == 'q1' else 12); keep = {}; old = drag.lashes
    def lashes(g):
        n0 = len(g.v); old(g); q = g.v[n0:].reshape(2, 3, 11, 3); keep['lash'] = np.stack([q[:, 0], q[:, 1], q[:, 2]], 2)
    drag.lashes = lashes; f, face, full = drag.make(who, None, summer.body); c = A(0, f.head[f.b('REye')][1] + .012, f.head[f.b('Head')][2] + .006)
    R0 = skull(f, c, shoot, tree, calm); Bt = tree(f, np.isin(f.mat, ['body', 'sequin'])); ys = np.linspace(1.28, 1.66, 39); az = np.linspace(-np.pi, np.pi, 73); yy, aa = np.meshgrid(ys, az, indexing='ij'); O = np.stack([0 * yy, yy, np.interp(yy, [1.30, 1.50, c[1]], [-.012, -.010, c[2]])], -1); r, _ = shoot(Bt, O, np.stack([np.sin(aa), 0 * aa, np.cos(aa)], -1), .30); r = np.where(np.isnan(r), 0, r); r = soft1(r, 1.2, (1, 'wrap')) if False else r
    from scipy.interpolate import RegularGridInterpolator as RG; from scipy.ndimage import gaussian_filter; r = np.minimum(gaussian_filter(r, (1.2, 1.0), mode=('nearest', 'wrap')), .30); g = RG((ys, az), r, bounds_error=False, fill_value=0.); out = lambda y, a: g(np.stack([np.clip(y, 1.28, 1.66), (a + np.pi) % (2 * np.pi) - np.pi], -1))
    n = int(os.environ.get('HAIRS', 52000)); P, deep, m = (anita if who == 'q1' else flo)(f, c, n, R0, dict(tools=(shoot, tree, calm), out=out), rng); P = comb(P, deep, rng, *((900, .42, .0016, .020) if who == 'q1' else (420, .74, .0007, .010)))
    # what was put onto the old wig moves out or in with the new one
    W = tree(f, f.mat == 'wig'); fine = P[deep > .55].reshape(-1, 3); T = cKDTree(unit(fine - c)); ra = np.linalg.norm(fine - c, axis=1); head = lambda q: (np.linalg.norm(q - c, axis=1) < .33) & (q[:, 1] > c[1] + .03)
    for mt in ('satin', 'glass', 'pearl'):
        i = f.mat_i(mt) if (f.mat == mt).any() else np.zeros(0, int); i = i[head(f.v[i])] if len(i) else i; i = i[np.arcsin(unit(f.v[i] - c)[:, 1]) > D(17)] if len(i) else i
        if not len(i): continue
        u = unit(f.v[i] - c); r_, _ = shoot(W, np.broadcast_to(c, u.shape)[None] + u[None] * .5, -u[None], .5); r_ = .5 - r_[0]; ok = ~np.isnan(r_); d, j = T.query(u, k=60); new = np.percentile(ra[j], 88, axis=1); new[:] = gaussian_filter(new, 0) ; r0 = np.linalg.norm(f.v[i] - c, axis=1); lift = np.where(ok, new - np.where(ok, r_, 0), 0); u_, cen = unit(u.mean(0)), np.median(lift[ok]); f.v[i] += u * (cen if mt != 'satin' and who == 'q2' else lift)[..., None] if False else u * cen
    f.keep(f.mat != 'wig'); rest = f.v.copy(); hb = f.b('Head'), f.b('Spine2'); h0 = f.head.copy(); 
    for m_ in ('head', 'body'): f.refine(f.mat == m_)
    pose(f, POSE[who]); G, H = f.G, f.head; k = (smooth(1.56, 1.40, P[..., 1]) * .8)[..., None]; mv = lambda Q, b: (Q - h0[b]) @ G[b].T + H[b]; P = mv(P, hb[0]) * (1 - k) + mv(P, hb[1]) * k; lash = mv(keep['lash'], hb[0])
    nn, _ = f.normals(); _, wi = np.unique(np.round(f.v, 4), axis=0, return_inverse=True); wi = wi.reshape(-1); sk = np.isin(f.mat, ['body', 'head']); q = f.v[f.t]; fn = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); W_ = np.zeros((wi.max() + 1, 3)); [np.add.at(W_, wi[f.t[sk][:, j]], fn[sk]) for j in range(3)]; W_ = unit(W_); nc = nn[f.sm]; nc[f.mat == 'body'] = W_[wi[f.t[f.mat == 'body']]]
    if (f.mat == 'glove').any(): gi, bi = f.mat_i('glove'), f.mat_i('body'); d_, _ = cKDTree(f.v[gi]).query(f.v[bi]); far = np.abs(f.v[bi][:, 0] - f.v[:, 0].mean()) > .17; m_ = (d_ < .016) & far; f.v[bi[m_]] -= W_[wi[bi[m_]]] * .007
    # skin to the very edge of every piece in the picture: what lay there was the shirt
    import cv2; from scipy.ndimage import distance_transform_edt; N = full.shape[0]; on = np.zeros((N, N), np.uint8); [cv2.fillPoly(on, [np.round(np.stack([q[:, 0] * N, (1 - q[:, 1]) * N], 1)).astype(np.int32)], 1) for q in f.uv[f.mat == 'body']]; on = cv2.erode(on, np.ones((15, 15), np.uint8), borderValue=0) > 0; i_ = distance_transform_edt(~on, return_distances=False, return_indices=True); full = full[i_[0], i_[1]]
    os.makedirs('fly', exist_ok=True); mats = sorted(set(f.mat)); np.savez('fly/' + who + '.npz', v=f.v, t=f.t, uv=f.uv, n=nc, mat=np.array([mats.index(x) for x in f.mat]), mats=mats, hair=P.astype(np.float32), deep=deep, lash=lash, c=mv(c, hb[0]), face=(np.clip(face, 0, 1) * 255).astype(np.uint8), full=(np.clip(full, 0, 1) * 255).astype(np.uint8)); print(who, 'fitted', len(f.t), 'triangles', P.shape, flush=True)

# ---------------------------------------------------------------- the picture
def shot(out, samples=64, only=None, close=False):
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'OPTIX'; pr.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in pr.devices]; S.cycles.device = 'GPU'; S.cycles.samples = samples; S.cycles.use_denoising = True; S.render.film_transparent = True; S.cycles.transparent_max_bounces = 16; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; col = S.collection
    def mat(name, base=(.8, .8, .8), rough=.5, metal=0., **k):
        m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; [b.inputs[a.replace('_', ' ')].__setattr__('default_value', v) for a, v in k.items()]; return m, m.node_tree, b
    def picture(nt, arr, name):
        im = bpy.data.images.new(name, arr.shape[1], arr.shape[0]); px = np.ones((*arr.shape[:2], 4), np.float32); px[..., :3] = arr[::-1] / 255.; im.pixels.foreach_set(px.ravel()); im.update(); im.pack(); t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.interpolation = 'Cubic'; return t
    WIG = dict(q1=((.26, .014, .006), (.50, .055, .016)), q2=((.40, .185, .035), (.74, .46, .15))); SEQ = dict(q1=(.055, .085, .62), q2=(.008, .46, .34)); AT = dict(q1=(.30, 0), q2=(-.30, 0))
    for who in ('q1', 'q2'):
        if only and who != only: continue
        d = np.load('fly/' + who + '.npz', allow_pickle=True); dx = 0 if only else AT[who][0]; O = A(dx, 0, 0); mats = [str(x) for x in d['mats']]; me = bpy.data.meshes.new(who); v, t = BL(d['v'] + O), d['t']; me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3); me.polygons.foreach_set('loop_total', np.full(len(t), 3)); me.polygons.foreach_set('material_index', d['mat']); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', d['uv'].ravel()); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); me.normals_split_custom_set(BL(d['n']).reshape(-1, 3).tolist()); ob = bpy.data.objects.new(who, me); col.objects.link(ob)
        for n in mats:
            if n in ('head', 'body'):
                m, nt, b = mat(who + n, rough=.42 if n == 'head' else .46, Subsurface_Weight=.16, Subsurface_Scale=.012, Specular_IOR_Level=.42); b.inputs['Subsurface Radius'].default_value = (1, .32, .16); tx = picture(nt, d['face' if n == 'head' else 'full'], who + n); nt.links.new(tx.outputs[0], b.inputs['Base Color'])
                no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 900; tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], no.inputs['Vector']); bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .06; bu.inputs['Distance'].default_value = .001; nt.links.new(no.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], b.inputs['Normal'])
            elif n == 'sequin':
                m, nt, b = mat(who + n, SEQ[who], .27, .85); tc = nt.nodes.new('ShaderNodeTexCoord'); vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 210; nt.links.new(tc.outputs['Object'], vo.inputs['Vector']); ge = nt.nodes.new('ShaderNodeNewGeometry'); sub = nt.nodes.new('ShaderNodeVectorMath'); sub.operation = 'SUBTRACT'; sub.inputs[1].default_value = (.5, .5, .5); nt.links.new(vo.outputs['Color'], sub.inputs[0]); sc = nt.nodes.new('ShaderNodeVectorMath'); sc.operation = 'SCALE'; sc.inputs['Scale'].default_value = .85; nt.links.new(sub.outputs[0], sc.inputs[0]); ad = nt.nodes.new('ShaderNodeVectorMath'); nt.links.new(ge.outputs['Normal'], ad.inputs[0]); nt.links.new(sc.outputs[0], ad.inputs[1]); no = nt.nodes.new('ShaderNodeVectorMath'); no.operation = 'NORMALIZE'; nt.links.new(ad.outputs[0], no.inputs[0]); nt.links.new(no.outputs[0], b.inputs['Normal'])
                ra = nt.nodes.new('ShaderNodeMapRange'); ra.inputs['From Min'].default_value = .0; ra.inputs['From Max'].default_value = .0032 * 210 / 1; ra.inputs['To Min'].default_value = 1.25; ra.inputs['To Max'].default_value = .25; nt.links.new(vo.outputs['Distance'], ra.inputs['Value']); hs = nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Color'].default_value = (*SEQ[who], 1); nt.links.new(ra.outputs[0], hs.inputs['Value']); nt.links.new(hs.outputs[0], b.inputs['Base Color'])
            elif n == 'glove': m, nt, b = mat(who + n, (.86, .84, .82), .34, 0., Sheen_Weight=.3)
            elif n == 'gem': m, nt, b = mat(who + n, (.92, .94, 1.), .04, 1.)
            elif n == 'pearl': m, nt, b = mat(who + n, (.90, .85, .80), .16, 0., Coat_Weight=.8, Subsurface_Weight=.1)
            elif n == 'satin': m, nt, b = mat(who + n, (.62, .22, .46), .30, 0., Sheen_Weight=.5, Anisotropic=.6)
            else: m, nt, b = mat(who + n, (.008, .006, .007), .35)
            me.materials.append(m)
        # the hairs
        def hairs(P, r0, r1, m, name):
            n, k, _ = P.shape; h = bpy.data.hair_curves.new(name); h.add_curves([k] * n); h.attributes['position'].data.foreach_set('vector', BL(P + O).astype(np.float32).ravel()); ra = h.attributes.get('radius') or h.attributes.new('radius', 'FLOAT', 'POINT'); w = np.broadcast_to(np.interp(np.linspace(0, 1, k), [0, .1, .75, 1], [r0, r0, r0 * .9, r1]), (n, k)); ra.data.foreach_set('value', w.astype(np.float32).ravel().copy()); o = bpy.data.objects.new(name, h); h.materials.append(m); col.objects.link(o)
        m = bpy.data.materials.new(who + 'hair'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); ou = nt.nodes.new('ShaderNodeOutputMaterial'); b = nt.nodes.new('ShaderNodeBsdfHairPrincipled'); b.parametrization = 'COLOR'; hi = nt.nodes.new('ShaderNodeHairInfo'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; ci = [i for i in mx.inputs if i.type == 'RGBA']; ci[0].default_value, ci[1].default_value = (*WIG[who][0], 1), (*WIG[who][1], 1); nt.links.new(hi.outputs['Random'], mx.inputs[0]); nt.links.new([o for o in mx.outputs if o.type == 'RGBA'][0], b.inputs['Color']); b.inputs['Roughness'].default_value = .26; b.inputs['Radial Roughness'].default_value = .36; b.inputs['Coat'].default_value = .15 if 'Coat' in b.inputs else 0; nt.links.new(b.outputs[0], ou.inputs[0])
        hairs(d['hair'], .00011, .00004, m, who + 'wig'); bl, _, _ = mat(who + 'lash', (.006, .004, .004), .4); L = d['lash']; rng = np.random.default_rng(5); q = []
        for e in L:  # root, middle, tip of the false lashes, 11 places each
            for x in np.linspace(0, 10, 64): i = min(int(x), 9); w = x - i; a, b_, g = (e[i] * (1 - w) + e[i + 1] * w); tip = g + (g - a) * rng.uniform(-.05, .22) + rng.normal(0, .0006, 3); s = np.linspace(0, 1, 7)[:, None]; q.append((1 - s) ** 2 * a + 2 * s * (1 - s) * (b_ - Y * .0025) + s * s * tip)
        hairs(np.array(q), .00016, .00003, bl, who + 'lashes')
    # stage light: a large soft one in front, a little above, and two colored ones from behind
    def lamp(at, to, size, power, color):
        l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new('l', l); from mathutils import Vector; o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(o)
    mid = (0, 0, 1.35); lamp((-.9, -2.6, 2.55), mid, 1.1, 62, (1, .93, .86)); lamp((1.5, -2.6, 1.9), mid, 1.6, 34, (1, .86, .92)); lamp((0, -1.9, .5), (0, 0, 1.3), 1.0, 7, (1, .85, .8)); lamp((-2.0, 1.5, 2.5), (0, 0, 1.5), .7, 95, (1, .55, .85)); lamp((2.0, 1.5, 2.5), (0, 0, 1.5), .7, 95, (.72, .62, 1)); lamp((0, 1.4, 3.0), (0, 0, 1.6), .6, 42, (1, .9, .8))
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.20, .10, .22, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
    cam = bpy.data.cameras.new('c'); cam.lens = 85; cam.sensor_width = 36; o = bpy.data.objects.new('c', cam); col.objects.link(o); S.camera = o; from mathutils import Vector
    if close: c = np.load(f'fly/{only}.npz')['c']; at = Vector(BL(c - Y * .07)); o.location = at + Vector((0, -1.75, .02)); S.render.resolution_x, S.render.resolution_y = 760, 900
    else: at = Vector((0, 0, 1.13)); o.location = Vector((0, -5.05, 1.22)); S.render.resolution_x, S.render.resolution_y = 1000, 1110; S.render.resolution_percentage = int(os.environ.get('SIZE', 100))
    o.rotation_euler = (at - o.location).to_track_quat('-Z', 'Y').to_euler(); S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True); print('picture', out, flush=True)

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'fit': [fit(w) for w in a[1:]]
    else: shot(a[1], int(a[2]) if len(a) > 2 else 64, a[3] if len(a) > 3 else None, 'close' in a)
