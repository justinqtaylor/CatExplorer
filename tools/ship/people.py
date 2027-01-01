"""The people of the ship: python -I people.py [names] [-g: no pictures]. Runs in the folder where the avatars lie (work/npz, dl/rb; see tools/people/extract.py), with OUT set to src/levels/ship/people.
Bodies and faces are avatars of the Rocketbox library (MIT). What they wear is their own, dyed and worn thin; the apron and the sweater are made here. They stand with open arms: how they sit, walk and float is worked out in the game (figure.js)."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'people'))
import glob, json, numpy as np, cv2, build, skin, crew, market as M
from PIL import Image
from figure import *
from crowd import quats
from skin import N, lum, blur, spot, fractal, hairs, regions
from market import A, X, Y, Z, D, TAU, PX, PY, soft1, tree, shoot, calm, give, roll, dye, face, clothes
OUT = build.OUT

def lean(f):
    """The bones that the game moves: all but those of the face, and a second one in each forearm that takes the turning of the hand"""
    f.merge({n: 'Head' for n in build.DROP}); [f.twist(f'{s} Forearm', f'{s} Hand', f'{s} Twist') for s in 'LR']; return f
def head(name, smile=.3, lids=.05, shape=None):
    """Like market.head, but the lips are looked for where this head has them: children are smaller"""
    h = build.load(name, 'head'); shape and shape(build.Clay(h), h); K = h.k; at = (h.head[h.b('LMouthCorner')] + h.head[h.b('RMouthCorner')]) / 2; s = 1.2 * build.sealed(h, K['smileL'] + K['smileR'] + .5 * (K['cheekL'] + K['cheekR']), at); h.v += smile * s + lids * (K['blinkL'] + K['blinkR']); h.k = M.KEYS(K, False, s); h.k['blink'] = h.k['blink'] * (1 - lids); return h
def loose_hair(name):
    return build.load(name, 'opacity') if any('opacity' in str(m) for m in np.load(f'work/npz/{name}.npz', allow_pickle=True)['mats']) else None
def done(who, f, mats, far, keys):
    f.tint = getattr(f, 'tint', np.ones((len(f.v), 3))); lean(f); hair = f.mat == 'opacity'; f.ao = build.ambient(f, rays=56, skip=hair if hair.any() else None) ** .85; h = np.unique(f.t[f.mat == 'head']); f.ao[h] = 1 - (1 - f.ao[h]) * .72; m = (f.mat == 'head') & (f.uv[..., 0].mean(1) < .225) & (f.uv[..., 1].mean(1) < .405) & np.logical_not(getattr(f, 'crown', False)); f.ao[np.unique(f.t[m])] = .2
    if hair.any(): o = np.setdiff1d(np.unique(f.t[hair]), h); f.ao[o] = 1 - (1 - f.ao[o]) * .5
    f.notes = dict(woman='Female' in f.avatar, bind=np.round(quats(np.load('work/binds.npz')[f.avatar][None])[0], 5).reshape(-1).tolist()); build.save(who, f, mats, keys, build.light(f, far)); M.squeeze(OUT + who + '.bin'); return f
def small(name, size, q):
    """The same picture at half the size, for Medium and Low"""
    a = Image.open(f'{OUT}{name}.avif'); a.resize((size, size), Image.LANCZOS).save(f'{OUT}m_{name}.avif', quality=q, speed=3, subsampling='4:2:0' if name.endswith('_c') else '4:4:4')
def pictures(who, H, B, size=1024, body=1024, n=1024):
    build.pictures(who + '_head', *H, size=size, nsize=n, q=(56, 52)); build.pictures(who + '_body', *B, size=body, nsize=n, q=(50, 46)); [small(f'{who}_{k}', size // 2 if k == 'head_c' else body // 2 if k == 'body_c' else n // 2, 50) for k in ('head_c', 'head_n', 'body_c', 'body_n')]
def strands(who, name, tone=None, size=1024, far=60):
    """Hair that hangs loose: cards with strands painted on them"""
    a = np.asarray(Image.open(glob.glob(f'dl/rb/{name}/*_opacity_color.tga')[0]).convert('RGBA')).astype(np.float32) / 255; c, k = a[..., :3], a[..., 3]; c = skin.fill(cv2.resize(c, (N, N)), cv2.resize(k, (N, N)) > .3, far); c = tone(c) if tone else c; a = np.dstack([np.clip(c, 0, 1), cv2.resize(k, (N, N))]); a = cv2.resize(a, (size, size), interpolation=cv2.INTER_AREA); Image.fromarray((a * 255 + .5).astype(np.uint8), 'RGBA').save(f'{OUT}{who}_hair_c.avif', quality=52, speed=3); Image.fromarray((cv2.resize(a, (size // 2, size // 2), interpolation=cv2.INTER_AREA) * 255 + .5).astype(np.uint8), 'RGBA').save(f'{OUT}m_{who}_hair_c.avif', quality=50, speed=3)
def worn(c, m, k=.25, seed=1):
    """Washed a thousand times: paler in patches, and less even"""
    q = np.clip(.5 + .35 * fractal(seed, 260, 4), 0, 1)[..., None] * k * blur(m.astype(np.float32), 2)[..., None]; g = lum(c)[..., None]; return c * (1 - q) + (g * .55 + .28) * q

# ---- Renzo, 58, cooks for sixty-two people
def renzo(pics=True):
    n = 'Business_Male_07'; b = build.load(n, 'body'); core = b.w[:, [b.b(q) for q in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); y = b.v[:, 1]; b.v[:, 2] += .040 * core * bell(y - 1.08, .15) * smooth(-.04, .10, b.v[:, 2]); b.v[:, 0] *= 1 + .05 * core * bell(y - 1.06, .16)
    u, q = b.uv[..., 0].mean(1), 1 - b.uv[..., 1].mean(1); b.keep(~((np.abs(u - .5) < .15) & (q > .825)))  # no tie
    f = b.join(head(n, .30, .06)); f.avatar = n; keys = list(f.k); f.refine(f.mat == 'head'); f.tint = np.ones((len(f.v), 3))
    # the apron: from the chest to the knees, a band round the neck and one round the waist
    M.bib(f, (1, 1, 1), 1.335, .56, ('body',), 'apron', 60); near = done('renzo', f, ['body', 'head', 'apron'], dict(body=1900, head=1100, apron=420), keys)
    if pics:
        def paint(c, h, rough):
            # a short gray beard, gray brows, a kitchen's warmth in the cheeks
            r = np.random.default_rng(3); m = np.clip(spot(1024, 905, 250, 150, 2) * smooth(742, 800, PY + np.abs(PX - 1024) * .16) + .9 * spot(1024, 765, 130, 26, 2) + .62 * spot(715, 760, 46, 210, 2) + .62 * spot(1333, 760, 46, 210, 2), 0, 1) * smooth(1080, 1000, PY); m = m * (1 - np.clip(spot(1024, 832, 105, 27, 3), 0, 1)); c = c * (1 - .42 * m[..., None]) + np.array([.36, .345, .33], np.float32) * .42 * m[..., None]; before = lum(c).copy()
            hairs(c, 9, 15000, m ** 1.5, lambda x, y, q: np.pi / 2 + (x - 1024) / 520 + q.normal(0, .35), (9, 20), (.7, 1.3), lambda q: np.array([.68, .66, .63]) * q.uniform(.45, 1.25)); h += (lum(c) - before) * .9 * m; rough[:] = np.maximum(rough, .72 * m); c = c * np.array([1., .965, .93], np.float32); top = (.85 * smooth(570, 400, PY))[..., None].astype(np.float32); return np.clip(c * (1 - top * np.array([.05, .13, .18], np.float32)), 0, 1).astype(np.float32)
        def shirt(c, rough, hand):
            R, _ = regions(build.load(n, 'body')); top = ((R == 4) | (R == 3)) & (hand < .3); c = dye(c, top, (.215, .245, .235), 1.5); c = worn(c, top, .30); return c, np.where(hand > .5, .54, rough).astype(np.float32)
        pictures('renzo', face(n, paint, .55), clothes(n, shirt))
    return near

# ---- Juno, nine, the only child on board
def jersey(f, mat, tint, hem, thick=.012, bag=.02, seed=1, neck=(.058, .056, .016), cuff=.030):
    """A knitted sweater that is too big: a shell round the trunk, one round each arm, ribs at the neck, the wrists and the hem. stripes: see the tint"""
    H = lambda n: f.head[f.b(n)]; core = tree(f, (f.mat == 'body') & (np.abs(f.v[f.t][..., 0]).max(1) < .34)); nu, nv = 72, 56; s2, pel = H('Spine2'), H('Pelvis'); yb = s2[1] - .05; hip = pel[1] + .01; v = np.linspace(0, 1, nv + 1)[:, None]; u = np.linspace(0, 1, nu + 1)[None]; th = u * TAU
    k = np.clip((v - .66) / .34, 0, 1); y = hem + (yb - hem) * np.clip(v / .66, 0, 1); el = D(68) * k ** .9; th = u * TAU; zc = np.interp(y, [hip, H('Spine1')[1], yb], [pel[2], H('Spine1')[2], s2[2] + .01]); O = np.stack(np.broadcast_arrays(0 * th, np.maximum(y, hip), zc + 0 * th), -1); V = np.stack(np.broadcast_arrays(np.sin(th) * np.cos(el), np.sin(el) + 0 * th, np.cos(th) * np.cos(el)), -1)
    r, i = shoot(core, O, V, .5); arm = f.w[:, [f.b(f'{s} {n}') for s in 'LR' for n in ('UpperArm', 'Forearm', 'Hand')]].sum(1)[f.t].mean(1); hole = (i >= 0) & (arm[i] > .80); hole[:int(nv * .5)] = False; r[(i >= 0) & (arm[i] > .72)] = np.nan; r = calm(r, 2.6, True); rib = smooth(.085, .055, y - hem)
    r = r + thick * (1 - .3 * smooth(.6, .95, v)) + bag * smooth(.02, .22, v) * smooth(.75, .45, v) - .006 * rib + .012 * smooth(.30, 0, v) + .0065 * np.sin(th * 4 + 2.4 * np.sin(v * 7 + seed)) * smooth(.5, .05, v) + .0050 * np.sin(v * 34 + 2.2 * np.sin(th * 2 + seed)) * bell(v - .30, .16) + .0035 * np.sin(v * 52 + 3 * np.sin(th * 3)) * bell(v - .62, .12); O = np.stack(np.broadcast_arrays(0 * th, y, zc + 0 * th), -1); P = O + V * r[..., None]
    # The upper edge lies round the neck, on the collarbones: looked for from above
    nk = H('Neck'); a = th[0]; R0 = np.stack([np.sin(a) * neck[0], 0 * a + nk[1] + .012, nk[2] + neck[2] + np.cos(a) * neck[1]], 1); down, _ = shoot(tree(f, np.isin(f.mat, ['body', 'head'])), R0[None], np.broadcast_to(-Y, (1, len(a), 3)), .3); down = np.minimum(calm(np.repeat(np.where(down > .10, np.nan, down), 3, 0), 1.6, True, False)[0], .040 + .032 * (.5 + .5 * np.cos(a))); rimline = R0 - Y * (down - .007)[:, None]; rimline[-1] = rimline[0]; t = smooth(.74, 1, v)[..., None]; P = P * (1 - t) + rimline[None] * t + unit(P - (s2 + [0, -.02, 0])) * .010 * np.sin(np.pi * t); hole = hole & (v < .8); inner = P[0] + (O[0] - P[0]) * .08 + [0, .012, 0]; P = np.concatenate([inner[None], P]); hole = np.concatenate([hole[:1], hole]); s = np.concatenate([np.zeros((1, nu + 1)), np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2), 0)]); n0 = len(f.v)
    paint = lambda y_: np.asarray(tint(y_), float); give(f, P, np.stack([np.broadcast_to(th * .15, s.shape), s], -1), mat, paint(P[..., 1]), ~hole); W = f.w[n0:]; vy = f.v[n0:]; d = np.clip((hip + .02 - vy[:, 1]) / .28, 0, 1) ** 1.1 * .80 * smooth(-.05, .05, vy[:, 2] - pel[2]); left = smooth(-.08, .08, vy[:, 0]); t = np.zeros_like(W); t[:, f.b('L Thigh')] = d * left; t[:, f.b('R Thigh')] = d * (1 - left); t[:, f.b('Pelvis')] = 1 - d; low = smooth(hip + .10, hip - .02, vy[:, 1])[:, None]; f.w[n0:] = W * (1 - low) + t * low
    for sd in 'LR':
        a, e, w = H(sd + ' UpperArm'), H(sd + ' Forearm'), H(sd + ' Hand'); inn = a + unit(H(sd + ' Clavicle') - a) * .078; line = np.array([inn, a, e, w + unit(w - e) * cuff]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]; m = 40; s = np.linspace(0, L[-1], m + 1); C = np.stack([np.interp(s, L, line[:, j]) for j in range(3)], 1); C = soft1(C, 1.5, (0, 'nearest')); tn = unit(np.gradient(C, axis=0)); x = unit(np.cross(tn, Z)); yv = np.cross(x, tn); ph = np.linspace(0, TAU, 21)
        dirs = x[:, None] * np.cos(ph)[None, :, None] + yv[:, None] * np.sin(ph)[None, :, None]; am = tree(f, (f.mat == 'body') & (f.w[:, [f.b(f'{sd} {n}') for n in ('UpperArm', 'Forearm', 'Hand')]].sum(1)[f.t].mean(1) > .30)); r, _ = shoot(am, np.broadcast_to(C[:, None], dirs.shape), dirs, .12); r = calm(r, 1.8, True); r = np.minimum(r, .060); z = s / L[-1]; r = r + (thick * np.interp(z, [0, .3, .84, .88, 1], [1.0, 1.0, 1.35, .45, .45]) + bag * .35 * bell(z - .74, .13))[:, None] + (.0050 * np.sin(s * 120 + 1.7 * np.sin(ph[:, None] + seed)) * smooth(.45, .62, z) * smooth(.89, .84, z) + .003 * np.sin(s * 70 + ph[:, None] * 2) * smooth(.89, .84, z)).T
        P = C[:, None] + dirs * r[..., None]; P = np.concatenate([P, (C[-1] + (P[-1] - C[-1]) * .80 - tn[-1] * .012)[None]]); U = np.stack(np.broadcast_arrays((ph * .045)[None], np.r_[s, s[-1] + .02][:, None]), -1); give(f, P, U, mat, paint(np.full(P.shape[:2], .5 * s2[1]) if False else P[..., 1] * 0 + hip), flip=M.inside(P, np.r_[C, C[-1:]]), only=['body'])
    # the neck: a ribbed band along the edge
    roll(f, rimline[:-1], .0115, mat, paint(np.array(hip)), lambda q: q - (nk + [0, -.02, .01]), True, .05, seed=4, step=.009, seg=9, flat=.6, stiff=dict(Spine2=.7, Neck=.3), only=['body'])
def plait(f, n, r0, r1, r2, seed=3):
    """Her hair, tied together this morning and coming undone since: loose ones over the skull, at the temples and in the neck, and a fuller tail"""
    from hair import Hair
    hd = f.head[f.b('Head')]; e = f.head[f.b('LEye')]; H = Hair(f, (0, e[1] + .030, hd[2] + .010), seed); r = H.r; G = unit(np.array(n) - H.c); line = lambda az: np.interp(abs(az), [0, 20, 45, 62, 80, 100, 125, 150, 180], [34, 33, 24, 10, 2, -8, -26, -36, -40])
    def tint(light=0., k=1.): b = np.clip(r.normal(0, .25) + light, -.4, .8); return lambda t: np.clip((r0 + (r1 - r0) * min(1, t * 2 + .55) + (r2 - r1) * max(0, b) * (.3 + .7 * t)) * (1 + b * .5) * k, 0, 1)
    def comb(az, el, off, strip, w0, w1, wave, bulge): H.lock(H.over(H.dir(az, el), G, lambda t: off * min(1, t * 6 + .3) * (1 - .55 * t) + bulge * np.sin(np.pi * min(1, t * 1.05)) ** .8, 13, wave, r.uniform(-.05, .05)), lambda t: (w0 + (w1 - w0) * t) * min(1, .5 + t * 4), strip, tint())
    for i in range(120): az = r.uniform(-180, 180); comb(az, line(az) - 3 + (84 - line(az)) * r.random() ** 1.1, r.uniform(.002, .0045), i % 4 if i % 3 else 4 + i % 2, r.uniform(.016, .024), .008, (.022, r.uniform(5, 9)), r.uniform(.001, .004))
    for i in range(26): az = r.uniform(-175, 175); comb(az, line(az) + r.uniform(0, 48), r.uniform(.003, .005), 6 + i % 2, .018, .010, (.04, r.uniform(6, 11)), r.uniform(.002, .006))
    for i in range(22):  # at the temples, down along the cheeks
        s = 1 if i % 2 else -1; az = s * r.uniform(50, 84); a = H.dir(az, line(az) + 2); P0 = H.c + a * (H.skull(a) + .002); L = r.uniform(.05, .135); t = np.linspace(0, 1, 11)[:, None]; P = P0 + np.array([s * r.uniform(-.02, .16), -1, r.uniform(-.12, .20)]) * L * t + np.array([s * .22, .05, .10]) * L * t * (1 - t) + np.array([1, 0, 1]) * np.sin(t * r.uniform(3, 7) + r.uniform(0, 6)) * .005 * t; w = r.uniform(.005, .010); H.lock(P, lambda t: w * (1 - .7 * t ** 2), (4, 5, 6, 7)[i % 4], tint(.1), out=(s, .1, .35), v=(.1, 1), free=1.)
    for i in range(26):  # in the neck
        az = r.uniform(125, 235); a = H.dir(az, line(az if az < 180 else 360 - az) + 3); P0 = H.c + a * (H.skull(a) + .002); L = r.uniform(.025, .065); t = np.linspace(0, 1, 8)[:, None]; P = P0 + (np.array([r.normal(0, .25), -1, -.15]) * t + a * .25 * t * t) * L; H.lock(P, lambda t: .008 * (1 - .7 * t ** 2), (5, 6, 7)[i % 3], tint(), out=a, v=(.1, 1), free=.7)
    T0 = np.array(n)
    for i in range(54):  # the tail
        a = r.uniform(0, TAU); o = np.array([np.cos(a), .25, np.sin(a) * .8 - .1]); L = r.uniform(.13, .215); t = np.linspace(0, 1, 13)[:, None]; P = T0 + o * .010 + np.array([0, .012, -.012]) + o * [1, .4, 1] * (.026 * np.sin(np.pi * np.clip(t * .85, 0, 1)) ** .8) + np.array([0, -1, 0]) * (L * (t ** 1.25)) + np.array([0, .02, -.060]) * np.sin(np.pi * t * .62) + np.array([1, 0, .6]) * np.sin(t * r.uniform(4, 8) + r.uniform(0, 6)) * .006 * t; w = r.uniform(.011, .018); H.lock(P, lambda t: w * (1 - .7 * t ** 2.5) * min(1, .4 + t * 4), i % 6, tint(), out=o * [1, .2, 1] + [0, .1, -.2], arch=.25, free=.8)
    a = np.linspace(0, TAU, 25)[:-1]; roll(f, T0 + [0, -.004, .004] + np.stack([np.cos(a) * .017, np.sin(a) * .017, np.sin(a) * .006], 1), .0075, 'knit', (.075, .150, .230), lambda q: q - T0, True, .22, seed=5, step=.006, seg=8, bone='Head')
    old = f.tint; H.give(f); f.tint[:len(old)] = old; return f
def juno(pics=True):
    n = 'Female_Child_01'; b = build.load(n, 'body')
    def shape(c, h):  # a rounder and shorter face: cheeks, a small chin, a small nose
        for x, y, r, d, o in [(820, 770, .022, (0, 0, 0), .0030), (790, 850, .018, (0, 0, 0), .0022), (690, 850, .022, (-.0012, 0, 0), -.0012), (900, 905, .014, (0, .0012, 0), .0010), (975, 712, .007, (-.0008, .0003, -.0006), 0)]: c.push(x, y, r, np.array(d, float), o)
        c.push(1024, 960, .020, (0, .0042, -.0022), 0, False); c.push(1024, 705, .010, (0, .0012, -.0022), 0, False); c.push(1024, 640, .012, (0, 0, -.0012), 0, False)
    h = head(n, .20, -.12, shape); h.v += .45 * h.k['brow']; f = b.join(h); f.avatar = n; keys = [k for k in h.k]
    # Nine years old: the head is large for the body, the neck thin, the shoulders narrow
    hw = f.w[:, [f.b('Head'), f.b('LEye'), f.b('REye')] + [f.b(q) for q in build.DROP]].sum(1); p = f.head[f.b('Head')] + [0, .01, .01]; K = np.array([1.085, 1.06, 1.07]); f.v += hw[:, None] * (f.v - p) * (K - 1); f.k = {k: a * (1 + hw[:, None] * (K - 1)) for k, a in f.k.items()}
    for i, q in enumerate(f.bones):
        if q in ('LEye', 'REye') or q in build.DROP: f.head[i] = p + (f.head[i] - p) * K
    ny = f.v[:, 1]; m = (f.mat_i('head')); q = np.zeros(len(f.v)); q[m] = 1; q *= smooth(1.262, 1.235, ny) * smooth(1.135, 1.185, ny); f.v[:, 0] *= 1 - .10 * q; f.v[:, 2] = -.045 + (f.v[:, 2] + .045) * (1 - .08 * q)
    f.refine(f.mat == 'head'); f.tint = np.ones((len(f.v), 3)); f.woman, f.child = True, True; ochre, cream = A(.46, .245, .050), A(.60, .52, .38)
    def tint(y): y = np.asarray(y); k = sum(bell(y - c, .0095) ** 4 for c in (.955, .985, 1.015)); return ochre + (cream - ochre) * np.clip(k, 0, 1)[..., None]
    jersey(f, 'knit', tint, .672, thick=.013, bag=.013); M.leaner(f, .672)
    bz = f.v[(f.mat_v if False else np.isin(np.arange(len(f.v)), np.unique(f.t[(f.mat == 'head') & (f.uv[..., 0].mean(1) > .56) & (f.uv[..., 1].mean(1) < .36)])))]; top = bz[bz[:, 1] > np.percentile(bz[:, 1], 88)].mean(0); print('tail from', top.round(3), bz.min(0).round(3), bz.max(0).round(3)); plait(f, top, *HAIR)
    near = done('juno', f, ['body', 'head', 'knit', 'hair'], dict(body=1200, head=1100, knit=700, hair=0), keys)
    if pics:
        import hair; hair.picture(OUT + 'juno_strands.avif', 5)
        def paint(c, h, rough):
            P = np.array([(0, 700), (180, 830), (270, 700), (330, 610), (520, 640), (560, 625), (640, 590), (680, 530), (735, 455), (800, 395), (880, 345), (960, 298), (1024, 272), (1110, 258), (1180, 282), (1262, 355), (1330, 430), (1412, 490), (1452, 545), (1512, 655), (1560, 620), (1690, 640), (1770, 780), (1860, 900), (2048, 870), (2048, 0), (0, 0)]); m = np.zeros((N, N), np.float32); cv2.fillPoly(m, [P.astype(np.int32)], 1.); m = blur(m, 9); m[(PX > 1160) & (PY > 1240) & (PY + (PX - 1160) * .55 > 1640)] = 1; pink = blur(((c[..., 0] > c[..., 1] * 1.22) & (lum(c) > .42) & ((PX < 140) | (PX > 1910)) & (PY > 330) & (PY < 520)).astype(np.float32), 2); d = dye(c, m > .5, HAIR[1] * 1.0, 1.05, .10); c = c * (1 - m[..., None]) + d * m[..., None]; c = c * (1 - pink[..., None]) + (lum(c)[..., None] * np.array([.42, .62, .80], np.float32)) * pink[..., None]
            brow = np.clip(1.25 * (spot(890, 502, 95, 11, 2) + spot(1158, 502, 95, 11, 2)), 0, 1)[..., None]; c = c * (1 - .26 * brow * np.array([.7, 1, 1.2], np.float32)); r = np.random.default_rng(12)
            for i in range(130): x = 1024 + r.normal(0, 150); y = r.normal(690, 42) + abs(x - 1024) * .05; z = r.uniform(1.6, 3.6); c = c * (1 - r.uniform(.05, .17) * spot(x, y, z, z, 2)[..., None] * np.array([.55, 1, 1.25], np.float32))
            return np.clip(c, 0, 1).astype(np.float32)
        def shirt(c, rough, hand):
            hue = (c[..., 0] > c[..., 1] * 1.35) & (c[..., 2] > c[..., 1] * 1.15); c = dye(c, hue, (.19, .035, .030), 1.0); R, _ = regions(build.load(n, 'body')); jeans = (R == 1); c = np.where(blur(jeans.astype(np.float32), 1)[..., None] > .5, c * np.array([.62, .66, .72], np.float32), c); return c.astype(np.float32), np.where(hand > .5, .54, rough).astype(np.float32)
        pictures('juno', face(n, paint, .45, True), clothes(n, shirt))
    return near
HAIR = (A(.044, .0225, .0115), A(.112, .0590, .0270), A(.235, .1380, .0680))  # at the root, further out, and where the sun would be

# ---- The others. Nobody says who they are before the cat has met them, so here they have the names of their places
def parts(n):
    """What is what in the picture of a body: skin, top, trousers, shoes. Asked of the mesh, piece by piece; skin is what has the color of the hands"""
    f = build.load(n, 'body'); c = skin.load(n, 'body_color*'); I = f.islands(); W = lambda *k: f.w[:, [i for i, b in enumerate(f.bones) if any(q in b for q in k)]].sum(1)[f.t].mean(1); up, leg, foot, hand = W('Spine', 'Clavicle', 'UpperArm', 'Forearm', 'Neck'), W('Thigh', 'Calf'), W('Foot', 'Toe'), W('Hand', 'Finger'); L = np.zeros((N, N), np.uint8); P = np.stack([f.uv[..., 0] * N, (1 - f.uv[..., 1]) * N], -1)
    for i in np.unique(I): t = I == i; q = [x[t].mean() for x in (hand, up, leg, foot)]; k = int(np.argmax(q)) + 1; [cv2.fillPoly(L, [x], k) for x in np.round(P[t]).astype(np.int32)]
    h = np.zeros((N, N), np.uint8); [cv2.fillPoly(h, [x], 1) for x in np.round(P[hand > .8]).astype(np.int32)]; m = (h > 0) & (lum(c) > .1); tone = np.median(c[m], 0); q = c / np.maximum(c.sum(-1, keepdims=True), .02); d = np.abs(q - tone / tone.sum()).sum(-1); bare = (d < .075) & (lum(c) > .55 * lum(tone)) & (lum(c) < 1.7 * lum(tone)); bare = cv2.morphologyEx(cv2.morphologyEx(bare.astype(np.uint8), cv2.MORPH_OPEN, np.ones((7, 7))), cv2.MORPH_CLOSE, np.ones((15, 15))) > 0; L = skin.fill(L[..., None], L > 0, 30)[..., 0]; return bare | (h > 0), (L <= 2) & ~bare & (h == 0), (L == 3) & ~bare, (L == 4) & ~bare
def hand_(who, n, top=None, legs=None, flat=(), over=None, smile=.25, lids=.03, k=.35, tone=None, shape=None, keep=0., wear=.3, p=1.2, body=None, cuffs=None, white=None, clad=None):
    """top, legs: the color of the clothes, washed. flat: prints that go away, as places (x, y, width, height). over: paints on the face. tone: other hair. white: what is brighter than this is a shirt under it and stays. clad: trousers and shirt have nearly the color of skin, so the picture is told apart by where things are: down to where the legs go, and from where to where the cuffs"""
    w = n.startswith(('Female', 'Medical_F')); b = build.load(n, 'body'); body and body(b); f = b.join(head(n, smile, lids, shape)); o = loose_hair(n); f.avatar = n; keys = list(f.k); f = f.join(o) if o else f; f.refine(f.mat == 'head'); mats = ['body', 'head'] + (['opacity'] if o else []); near = done(who, f, mats, dict(body=1500, head=900, **({'opacity': 9999} if o else {})), keys)
    if PICS:
        def paint(c, h, rough): c = over(c, h, rough) if over else c; return c
        def dress(c, rough, _):
            bare, up, low, foot = parts(n)
            if cuffs: up = up | (PY > cuffs[0]) & (PY < cuffs[1]) & (np.abs(PX - 1024) > 500) & (lum(c) > .01) & (lum(c) < .5) & (np.abs(c[..., 0] - c[..., 2]) < .06)  # the ribs at the wrists, where the mesh counts them to the hands
            if clad: a0, c0, c1 = clad; side = np.abs(PX - 1024) > np.where(PY < 800, 412, 560); low = (PY < a0) & side; cuff = (PY > c0) & (PY < c1) & (np.abs(PX - 1024) > 500); foot = foot & ~cuff; bare = bare & (PY > c1); up = ~low & ~bare & ~(foot & (PY > 1400)) & ((PY < c0) | cuff | (np.abs(PX - 1024) < 420)) & (lum(c) > .03)
            if white: shirt = up & (blur(lum(c), 9) > white); up = up & ~shirt; c = np.where(blur(shirt.astype(np.float32), 2)[..., None] > .5, c * np.array([.80, .775, .71]), c).astype(np.float32)
            for x, y, rx, ry in flat: g = np.clip(1.3 * spot(x, y, rx, ry, 3), 0, 1)[..., None]; q = blur(c, 46); c = c * (1 - g) + q * (1 + .05 * fractal(5, 40, 4)[..., None]) * g
            if top is not None: c = worn(dye(c, up, A(*top), p, keep), up, wear, 2)
            if legs is not None: c = worn(dye(c, low, A(*legs), 1.0), low, wear * .7, 3)
            return np.clip(c, 0, 1).astype(np.float32), np.where(bare, .54, .87).astype(np.float32)
        pictures(who, face(n, paint, k, w), clothes(n, dress), 1024, 1024, 512)
        if o: strands(who, n, tone)
    return near
def aged(k, w=False, gray=None):
    """Lines in a face; gray: how much of the hair"""
    def paint(c, h, rough): crew.old(h, k, w) if w else crew.old(h, k); dent = np.clip(-(h - blur(h, 14)) / .8, 0, 1.3); return (c * (1 - .20 * k * dent)[..., None] * (1 - np.array([0, .05, .08], np.float32) * k * dent[..., None])).astype(np.float32)
    return paint
def ashen(c, k=.75, light=1.):
    """Hair that has lost its color"""
    L = lum(c)[..., None]; return c * (1 - k) + (L * np.array([1.04, 1., .95], np.float32) * light) * k
def hairmask(c):
    """Where the hair is in the picture of the head of Female_Adult_17: down to the hairline, and the knot"""
    line = [(0, 310), (60, 318), (108, 318), (146, 290), (160, 240), (196, 228), (232, 250), (248, 236), (262, 190), (285, 152), (320, 126), (360, 109), (400, 101)]; m = np.zeros((N, N), np.float32)
    for P in (line + [(800 - x, y) for x, y in line[::-1]] + [(800, 0), (0, 0)], [(398, 690), (440, 636), (480, 624), (540, 626), (560, 650), (612, 640), (606, 590), (640, 535), (700, 500), (800, 494), (800, 800), (398, 800)]): cv2.fillPoly(m, [(np.array(P) * 2.56).astype(np.int32)], 1.)
    return blur(m, 16)[..., None]
def capped(c, tint):
    """The cap of Wood_Male_01 in another color. His hair and his face stay as they are"""
    w = (((PY < 590) & ((PX < 690) | (PX > 1326))) | ((PX > 380) & (PY > 1450) & ~((PX < 580) & (PY < 1650) & (PY - 1450 < (PX - 540) * 1.2)))) & (lum(c) > .16) & ~((np.abs(PX - 385) < 185) & (np.abs(PY - 1465) < 185)); return worn(dye(c, w, A(*tint), 1.0), w, .30, 4)

def grayed(c, h, rough):
    """The man with the mug: hair that is nearly white, brows that are going gray, and the lines of sixty years. Nobody else on board looks like him, and least of all Matti, so that nobody takes one for the other"""
    L = lum(c); mid = np.clip(1.5 * spot(1024, 640, 370, 330, 4), 0, 1); hair = blur(smooth(.24, .16, blur(L, 7)) * smooth(930, 860, PY) * (1 - smooth(690, 600, np.abs(PX - 1024)) * smooth(620, 700, PY)) * (1 - mid) * (1 - np.clip(1.4 * spot(518, 716, 80, 128, 3) + 1.4 * spot(1530, 716, 80, 128, 3), 0, 1)), 3)[..., None]; c = aged(.7)(c, h, rough)
    fine = np.clip(L / np.maximum(blur(L, 22), .02), .35, 2.2)[..., None]; c = c * (1 - hair) + np.clip(.46 * fine ** .55 * np.array([1.0, .975, .93], np.float32), 0, 1) * hair; hairs(c, 71, 26000, hair[..., 0] ** 2, lambda x, y, r: r.uniform(0, TAU, np.shape(x)), (7, 15), (.7, 1.3), lambda r: np.array([.80, .785, .75]) * r.uniform(.45, 1.1))
    brow = np.clip(1.3 * (spot(880, 500, 100, 16, 2) + spot(1168, 500, 100, 16, 2)), 0, 1); hairs(c, 72, 900, brow, lambda x, y, r: np.where(x < 1024, np.pi, 0) + r.normal(0, .3, np.shape(x)), (8, 18), (.7, 1.2), lambda r: np.array([.40, .385, .36]) * r.uniform(.4, 1.1)); return np.clip(c, 0, 1).astype(np.float32)

def mustached(c, h, rough):
    """Tomek, 44: the hair he still has is brown with some gray in it, a broad mustache, and cheeks that are red from the warm pipes"""
    c = aged(.30)(c, h, rough); m = np.clip(1.2 * spot(956, 768, 92, 27, 2) + 1.2 * spot(1092, 768, 92, 27, 2) + .8 * spot(872, 800, 34, 34, 2) + .8 * spot(1176, 800, 34, 34, 2), 0, 1) * smooth(-1, 10, np.abs(PX - 1024)); q = blur(m, 6); c = c * (1 - .50 * q[..., None]) + np.array([.20, .125, .080]) * .50 * q[..., None]
    way = lambda x, y, r: np.arctan2(.60 + np.abs(x - 1024) / 300, (x - 1024) / 110) + r.normal(0, .20, np.shape(x)); hairs(c, 81, 5200, q ** 1.6, way, (16, 34), (.6, 1.1), lambda r: np.array([.40, .255, .160]) * r.uniform(.30, 1.25)); hairs(c, 82, 380, q ** 1.8, way, (14, 30), (.5, .9), lambda r: np.array([.62, .56, .48]) * r.uniform(.6, 1.0)); return np.clip(c, 0, 1).astype(np.float32)

# ---- Matti, 54: a short gray beard, and a cardigan that has been washed for eleven years
def jacket(n):
    """What he puts on before he flies: the same cut in orange cloth, with pale bands and TERN 1 on the back. A second picture for the same body"""
    from PIL import ImageDraw, ImageFont; bare, up, low, foot = parts(n); c0 = skin.load(n, 'body_color*'); up = up | (PY > 1560) & (PY < 1730) & (np.abs(PX - 1024) > 500) & (lum(c0) > .01) & (lum(c0) < .5) & (np.abs(c0[..., 0] - c0[..., 2]) < .06); m = blur(up.astype(np.float32), 1.5)[..., None]; L = lum(c0); front = (np.abs(PX - 1024) < 330) & (PY > 940) & (PY < 1660)
    fold = np.where(front, 1 + .03 * fractal(9, 40, 3), np.clip(L / np.maximum(blur(np.where(up, L, .3), 90), .05), .6, 1.4) ** .8); weave = 1 + .035 * np.sin(PX * 1.9) * np.sin(PY * 1.9); tone = (fold * weave * (1 + .04 * fractal(4, 300, 3)))[..., None]; o = np.array([.70, .285, .080], np.float32) * tone; dark = np.array([.115, .130, .150], np.float32) * tone; pale = np.array([.80, .80, .74], np.float32) * (1 + .05 * np.sign(np.sin(PY * .9)))[..., None]
    side = np.abs(PX - 1024) > 360; band = lambda a, b, w: ((PY > a) & (PY < b) & w)[..., None]; put = lambda c, k, q: np.where(k, q, c)
    o = put(o, band(1240, 1296, ~side), pale); o = put(o, band(560, 616, ~side), pale); o = put(o, band(1330, 1386, side), pale); o = put(o, band(1580, 1900, side), dark); o = put(o, band(1600, 1735, ~side) | band(0, 180, ~side) | band(1740, 2048, np.abs(PX - 1024) < 420), dark); zip_ = (np.abs(PX - 1024) < 11) & front; o = put(o, zip_[..., None], dark * .7)
    def print_(o, text, at, size, tint, back=None, turn=False):
        f = ImageFont.truetype('arialbd.ttf', size); q = Image.new('L', (900, 300)); d = ImageDraw.Draw(q); d.text((450, 150), text, 255, f, 'mm'); x0, y0, x1, y1 = q.getbbox(); q = q.crop((x0 - 16, y0 - 14, x1 + 16, y1 + 14)); q = q.rotate(180) if turn else q; w, h = q.size; x, y = int(at[0] - w / 2), int(at[1] - h / 2); a = np.asarray(q, np.float32)[..., None] / 255; s = np.s_[y:y + h, x:x + w]
        if back is not None: o[s] = np.array(back, np.float32)
        o[s] = o[s] * (1 - a * .92) + np.array(tint, np.float32) * a * .92; return o
    o = print_(o.astype(np.float32), 'TERN 1', (1024, 430), 118, (.88, .87, .80), turn=True); o = print_(o, 'MATTI', (1190, 1180), 40, (.90, .86, .70), (.10, .125, .16)); c = np.clip(c0 * (1 - m) + worn(np.clip(o, 0, 1), up, .22, 6) * m, 0, 1); low_ = blur(low.astype(np.float32), 1.2)[..., None]; d = worn(dye(c0, low, A(.150, .120, .080), 1.0), low, .28, 3); return c * (1 - low_) + d * low_
def matti(pics=True):
    def kind(c, h):  # a friendly man: brows that are up, eyes that are open, and fuller cheeks
        K = h.k; h.v += .42 * K['brow'] + .30 * (K['browL'] + K['browR']) + .25 * (K['cheekL'] + K['cheekR'])
        for x, y, r, d, a in [(905, 500, .016, (0, .0022, -.0006), 0), (985, 520, .012, (0, .0016, -.0012), 0), (790, 700, .020, (0, .0010, .0012), .0016), (1024, 1010, .020, (0, .0008, 0), 0)]: c.push(x, y, r, np.array(d, float), a)
    n = 'Male_Adult_13'; f = hand_('matti', n, (.105, .150, .165), (.150, .120, .080), over=bearded, smile=.62, lids=-.04, shape=kind, p=.50, wear=.40, cuffs=(1560, 1730))
    if PICS: a = skin.fill(jacket(n).astype(np.float32), lum(skin.load(n, 'body_color*')) > .004, 48); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(OUT + 'matti_suit_c.avif', quality=52, speed=3); small('matti_suit_c', 512, 50)
    return f
def spacesuit(n, name):
    """For a ship that keeps its air inside: a pale suit, padded, with darker joints, gloves and boots. A second picture for the same body, like the jacket. Collar, chest pack and helmet are pieces of their own (loose.py)"""
    from PIL import ImageDraw, ImageFont; c0 = skin.load(n, 'body_color*'); L = lum(c0); bare, up, low, foot = parts(n); side = np.abs(PX - 1024) > 400; hand = (PY > 1700) & (np.abs(PX - 1024) > 540); arm = side & (PY > 880) & (PY < 1705); leg = side & (PY <= 880); trunk = ~side & (PY < 1640); shoe = foot | ~(hand | arm | leg | trunk)
    seen = L > .01; soft = np.clip(L / np.maximum(blur(np.where(seen, L, .25), 70), .04), .55, 1.45) ** .55; weave = 1 + .03 * np.sin(PX * 1.6) * np.sin(PY * 1.6); tone = (soft * weave * (1 + .05 * fractal(14, 260, 3)))[..., None]
    pale, gray, dark, blue = (np.array(q, np.float32) for q in ((.70, .69, .65), (.40, .42, .43), (.150, .165, .185), (.16, .27, .40))); o = pale * tone; put = lambda k, q: np.where(k[..., None], q * tone, o); lines = lambda v, step, w: np.abs((v / step) % 1 - .5) > .5 - w / step
    o = put((trunk | leg) & lines(PY, 118, 2.2), pale * .74); o = put(arm & lines(PY, 104, 2.2), pale * .74)  # the seams of the padding
    o = put(arm & (PY > 1200) & (PY < 1330), gray); o = put(leg & (PY > 380) & (PY < 560), gray); o = put((arm & (PY > 1200) & (PY < 1330) | leg & (PY > 380) & (PY < 560)) & lines(PY, 22, 3.), gray * .68)  # bellows at elbows and knees
    o = put(arm & (PY > 1040) & (PY < 1082), blue); o = put(trunk & (PY > 1500) & (PY < 1560), dark); o = put(trunk & (PY > 90) & (PY < 150), dark); o = put(arm & (PY > 1590), dark); o = put((np.abs(PX - 1024) < 12) & trunk & (PY > 880), dark)
    grip = np.clip(L / np.maximum(blur(np.where(hand & seen, L, .4), 40), .05), .6, 1.4)[..., None]; o = np.where(hand[..., None], np.array([.265, .285, .30], np.float32) * grip, o); o = np.where(shoe[..., None], gray * .8 * np.clip(.5 + soft * .5, 0, 1.3)[..., None], o)
    f = ImageFont.truetype('arialbd.ttf', 40); q = Image.new('L', (220, 64)); ImageDraw.Draw(q).text((110, 32), name, 255, f, 'mm'); a = np.asarray(q, np.float32)[..., None] / 255; s = np.s_[1120:1184, 1090:1310]; o[s] = np.array([.10, .125, .16], np.float32) * (1 - a) + np.array([.86, .84, .74], np.float32) * a; return np.clip(worn(np.clip(o, 0, 1).astype(np.float32), L > -1, .20, 8), 0, 1)
def suits():
    n = 'Male_Adult_04'; a = skin.fill(spacesuit(n, 'DARIO').astype(np.float32), lum(skin.load(n, 'body_color*')) > .004, 48); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS).save(OUT + 'bench_suit_c.avif', quality=52, speed=3); small('bench_suit_c', 512, 50)
def bearded(c, h, rough):
    """Gray hair at the sides, and a beard that he cuts himself. The lips stay free"""
    L = lum(c); q = np.zeros((N, N), np.float32); side = [(610, 740), (640, 830), (720, 905), (830, 900), (886, 842), (884, 778), (944, 748), (1024, 756)]; low = [(1024, 1120), (860, 1092), (730, 1020), (640, 925), (596, 800)]; P = side + [(2048 - x, y) for x, y in side[::-1]] + [(2048 - x, y) for x, y in low[::-1]] + low; cv2.fillPoly(q, [np.array(P, np.int32)], 1.); lips = np.clip(1.6 * spot(1024, 824, 112, 34, 2), 0, 1); q = blur(q, 15) * (1 - lips)
    hair = smooth(.36, .20, blur(L, 2)) * (PY < 1010) * np.clip(1 - 1.4 * spot(1024, 600, 420, 330, 3), 0, 1) * np.clip(1 - spot(500, 720, 62, 120, 3) - spot(1536, 720, 62, 120, 3), 0, 1) * (PX > 0); hair = blur(hair, 3)[..., None]; soft = np.clip(spot(1024, 560, 420, 330, 4) * 1.4, 0, 1) * (1 - np.clip(1.5 * spot(886, 580, 100, 62, 3) + 1.5 * spot(1162, 580, 100, 62, 3), 0, 1)) * (1 - np.clip(1.3 * (spot(880, 500, 130, 26, 3) + spot(1168, 500, 130, 26, 3)), 0, 1)) * (1 - hair[..., 0])
    h -= .62 * soft * (h - blur(h, 26)); wide = blur(c, 30); c = c * (1 - .60 * soft[..., None]) + wide * 1.02 * .60 * soft[..., None]  # few lines on his forehead, and no frown
    top = np.clip(1.5 * spot(1024, 300, 460, 260, 3), 0, 1)[..., None] * (1 - hair); tone = np.median(c[640:700, 760:860].reshape(-1, 3), 0); g = lum(c)[..., None]; c = c * (1 - .7 * top) + g * tone / lum(tone[None, None])[0, 0] * 1.04 * .7 * top  # the sun has not burned him for years
    c = aged(.16)(c, h, rough); c = c * (1 - hair) + np.clip(ashen(c, .88, 1.5) + .03, 0, 1) * hair; c = c * (1 - .30 * q[..., None]) + np.array([.25, .235, .215]) * .30 * q[..., None]
    way = lambda x, y, r: np.arctan2(1., (x - 1024) / 420) + r.normal(0, .30); hairs(c, 61, 15000, q ** 1.5, way, (13, 30), (.6, 1.2), lambda r: np.array([.60, .575, .53]) * r.uniform(.30, 1.12)); hairs(c, 62, 5000, hair[..., 0] ** 2, lambda x, y, r: np.arctan2(y - 1150, x - 1024) + r.normal(0, .15), (25, 60), (.5, 1.), lambda r: np.array([.56, .54, .50]) * r.uniform(.4, 1.1)); return np.clip(c, 0, 1).astype(np.float32)
# ---- The captain, 58: a dark blue sweater over an old shirt. Two avatars with the same bones: the clothes of one, the head and the hair of the other
CROWN = lambda x, y: (x > np.maximum(436 - (y - 1447) * .4, 408)) & (y > 1395) & (y < 1765) & (x < 700)  # a part of the captain's hair lies in the corner of the picture where the mouth is
def captain(pics=True):
    n, o = 'Pilot_Female_02', 'Business_Female_01'; b = build.load(n, 'body'); u, q = b.uv[..., 0].mean(1), 1 - b.uv[..., 1].mean(1); b.keep(~((np.abs(np.abs(u - .5) - .155) < .05) & (q > .695) & (q < .83)))  # no marks on the shoulders
    def shape(c, h):  # wide cheekbones, a broad nose, full lips, and what 58 years do along the jaw
        for x, y, r, d, a in [(818, 730, .020, (.0010, .0004, .0004), .0024), (960, 712, .008, (.0022, 0, .0006), 0), (850, 900, .018, (.0008, -.0012, 0), .0016), (800, 830, .018, (0, 0, 0), -.0016), (985, 790, .008, (0, 0, .0010), .0008), (985, 838, .008, (0, 0, .0012), .0010)]: c.push(x, y, r, np.array(d, float), a)
    f = b.join(head(o, .16, .07, shape)); keys = [k for k in f.k]; f = f.join(loose_hair(o)); f.avatar = n; f.refine(f.mat == 'head'); f.tint = np.ones((len(f.v), 3)); navy = A(.030, .041, .066)
    jersey(f, 'knit', lambda y: np.broadcast_to(navy, np.shape(y) + (3,)), .905, thick=.009, bag=.010, neck=(.074, .070, .020), cuff=.012); M.leaner(f, .905); i = np.unique(f.t[f.mat == 'body']); p = f.v[i]; k = smooth(1.445, 1.415, p[:, 1]) * smooth(1.30, 1.34, p[:, 1]) * smooth(-.06, -.02, p[:, 2]); out = unit(p * [1, 0, 1] + [0, 0, .05]); f.v[i] = p - out * .016 * k[:, None]  # the points of the collar stay inside
    f.crown = (f.mat == 'head') & CROWN(f.uv[..., 0].mean(1) * 2048, (1 - f.uv[..., 1].mean(1)) * 2048); near = done('captain', f, ['body', 'head', 'opacity', 'knit'], dict(body=1400, head=900, knit=800, opacity=9999), keys)
    if pics:
        gray = lambda c, k: np.clip(ashen(c, k, 1.) * 1.9 + .07, 0, 1)
        def paint(c, h, rough):
            L = lum(c); hair = smooth(.30, .17, L) * np.clip(1 - 1.5 * spot(1024, 640, 330, 300, 3), 0, 1) * (PY < 1010) * smooth(1, 0, spot(520, 760, 60, 90, 3) + spot(1528, 760, 60, 90, 3)); back = (PY > 1240) & (PX > 420) & (blur(L, 12) < .30) & ~((PX < 700) & (PY > 1740)) & ~((PX < 520) & (PY < 1700)) | CROWN(PX, PY) & (blur(L, 3) < .30); hair = blur(np.maximum(hair, back.astype(np.float32)), 3)[..., None]; inner = (((PX < 460) & (PY > 1220)) | ((PX < 700) & (PY > 1740))) & ~CROWN(PX, PY); s = (1 - hair) * (1 - blur(inner.astype(np.float32), 4)[..., None]); c = aged(.62, True)(c, h, rough); c = c * (1 - s) + c * np.array([.80, .735, .695], np.float32) * s
            r = np.random.default_rng(4); before = c.copy(); hairs(c, 21, 16000, hair[..., 0] ** 2, lambda x, y, q: np.arctan2(y - 1150, x - 1024) + q.normal(0, .12), (40, 90), (.5, 1.0), lambda q: np.array([.30, .29, .275]) * q.uniform(.25, 1.1)); c = before * (1 - hair) + gray(c, .85) * hair; brow = np.clip(1.2 * (spot(880, 516, 100, 13, 2) + spot(1168, 516, 100, 13, 2)), 0, 1)[..., None]; c = c * (1 + .28 * brow); [c.__imul__(1 - r.uniform(.05, .20) * spot(1024 + r.normal(0, 190), r.normal(660, 60), z, z, 2)[..., None]) for z in r.uniform(1.6, 3.4, 40)]; return np.clip(c, 0, 1).astype(np.float32)
        def dress(c, rough, _):
            bare, up, low, foot = parts(n); s = blur(bare.astype(np.float32), 2)[..., None]; c = c * (1 - s) + c * np.array([.80, .735, .695], np.float32) * s; c = worn(dye(c, up, A(.36, .37, .36), 1.1), up, .35, 2); c = worn(dye(c, low, A(.060, .058, .056), .9), low, .2, 3); return np.clip(c, 0, 1).astype(np.float32), np.where(bare, .54, .87).astype(np.float32)
        pictures('captain', face(o, paint, .15, True), clothes(n, dress), 1024, 1024, 512); strands('captain', o, lambda c: np.clip(gray(c, .85) * 1.75 + .06, 0, 1), far=500)
    return near
# ---- Dr. Amrita Sen, 50: a white coat that is no longer quite white, a stethoscope, dark hair tied back with some gray at the temples
def sen(pics=True):
    n = 'Medical_Female_02'; b = build.load(n, 'body'); s_ = build.load(n, 'stetoskop'); s_.mat[:] = 'body'; s_.uv = np.broadcast_to(np.array([452 / 2048, 1 - 440 / 2048]), s_.uv.shape).copy()  # of dark rubber: a place on her shoes
    def shape(c, h):  # a rounder face, a fuller nose, and what 50 years do along the jaw
        for x, y, r, d, a in [(818, 740, .018, (.0008, 0, .0004), .0016), (960, 712, .008, (.0014, 0, .0006), 0), (850, 900, .018, (.0006, -.0008, 0), .0014), (985, 838, .008, (0, 0, .0008), .0006)]: c.push(x, y, r, np.array(d, float), a)
    f = b.join(s_).join(head(n, .42, .04, shape)); keys = list(f.k); f = f.join(loose_hair(n)); f.avatar = n; f.refine(f.mat == 'head'); near = done('sen', f, ['body', 'head', 'opacity'], dict(body=1500, head=900, opacity=9999), keys)
    if pics:
        TONE = np.array([.735, .600, .515], np.float32); eye = np.hypot(PX - 538, PY - 1903)
        def paint(c, h, rough):
            L = lum(c); hair = smooth(.34, .20, blur(L, 4)) * np.clip(1 - 1.6 * spot(1024, 640, 330, 300, 3), 0, 1) * (PY < 1010) * smooth(1, 0, spot(520, 740, 80, 110, 3) + spot(1528, 740, 80, 110, 3)); back = (PX > 1000) & (PY > 1260) & (L < .5) & (PY > 1640) | (PX > 1690) & (PY > 1240); hair = blur(np.maximum(hair, back.astype(np.float32)), 3)[..., None]; inner = blur(((PX < 760) & (PY > 1200) & (PY > 1130 + (PX - 190) * .85)).astype(np.float32), 4)[..., None]; s = (1 - hair) * (1 - inner); c = aged(.26, True)(c, h, rough); c = c * (1 - s) + c * TONE * s
            lips = np.clip(1.2 * spot(1024, 836, 100, 26, 2), 0, 1)[..., None]; c = c * (1 - .20 * lips * np.array([.3, 1, .8], np.float32)); under = np.clip(spot(870, 634, 70, 20, 2) + spot(1178, 634, 70, 20, 2), 0, 1)[..., None]; c = c * (1 - .13 * under)
            c = c * (1 - hair) + c * np.array([.52, .47, .45], np.float32) * hair; temple = hair[..., 0] * np.clip(spot(720, 420, 120, 210, 3) + spot(1328, 420, 120, 210, 3) + .5 * spot(1024, 150, 420, 90, 3), 0, 1); hairs(c, 91, 1500, temple ** 1.5, lambda x, y, q: np.arctan2(y - 760, x - 1024) + q.normal(0, .10, np.shape(x)), (40, 90), (.5, 1.0), lambda q: np.array([.40, .385, .37]) * q.uniform(.35, 1.05))
            brow = np.clip(1.4 * (spot(880, 512, 105, 17, 2) + spot(1168, 512, 105, 17, 2)), 0, 1)[..., None]; c = c * (1 - .42 * brow); iris = smooth(46, 38, eye)[..., None]; g = lum(c)[..., None]; c = c * (1 - iris) + g * np.array([.92, .56, .34], np.float32) * iris; return np.clip(c, 0, 1).astype(np.float32)
        def dress(c, rough, _):
            L = lum(c); r_, b_ = c[..., 0], c[..., 2]; skin_ = blur(((r_ > b_ * 1.18) & (L > .30) & ((PY < 560) | (np.abs(PX - 1015) < 90) & (PY < 1060))).astype(np.float32), 2)[..., None]; shirt = (b_ > r_ * 1.10) & (L > .25) & (PY > 950); coat = (L > .42) & ~shirt & (skin_[..., 0] < .3); badge = (PX > 1090) & (PX < 1345) & (PY < 145)
            g = lum(c)[..., None]; c = c * (1 - skin_) + (c * .72 + g * np.array([1.12, .98, .88], np.float32) * .28) * TONE * skin_; c = worn(dye(c, shirt, A(.150, .050, .070), 1.2), shirt, .25, 2); c = worn(dye(c, coat, A(.62, .60, .545), 1.05), coat, .22, 3); w = blur(badge.astype(np.float32), 1.5)[..., None]; c = c * (1 - w) + np.array([.80, .79, .74], np.float32) * w; bar_ = ((PX > 1175) & (PX < 1275) & ((np.abs(PY - 45) < 7) | (np.abs(PY - 65) < 4)))[..., None]; c = np.where(bar_, np.array([.12, .25, .30], np.float32), c); return np.clip(c, 0, 1).astype(np.float32), np.where(skin_[..., 0] > .5, .54, .86).astype(np.float32)
        pictures('sen', face(n, paint, .2, True), clothes(n, dress), 1024, 1024, 512); strands('sen', n, lambda c: np.clip(c * np.array([.55, .50, .48], np.float32), 0, 1))
    return near
PICS = True
CREW = dict(
    table1=lambda: hand_('table1', 'Male_Adult_08', (.24, .115, .060), (.050, .052, .050), smile=.15),
    table2=lambda: hand_('table2', 'Female_Adult_08', (.072, .030, .050), None, [(1010, 1130, 150, 170)], smile=.35),
    cup=lambda: hand_('cup', 'Male_Adult_12', (.030, .078, .055), (.120, .105, .080), over=grayed, smile=.2, lids=.08, p=.9, white=.6),
    sofa=lambda: hand_('sofa', 'Female_Adult_04', (.105, .120, .070), (.115, .095, .070), smile=.2, p=1.0),
    chess=lambda: hand_('chess', 'Medical_Female_01', (.060, .110, .110), (.075, .085, .095), smile=.2, p=2.2),
    walk1=lambda: hand_('walk1', 'Male_Adult_09', (.30, .28, .235), None, [(1010, 1240, 190, 190)], over=lambda c, h, r: np.clip(c * np.array([1.05, .97, .89], np.float32), 0, 1), smile=.3, p=.9),
    walk2=lambda: hand_('walk2', 'Female_Adult_17', (.21, .072, .050), (.080, .090, .105), over=lambda c, h, r: (lambda q: q * (1 - hairmask(c)) + ashen(q, .85, .98) * hairmask(c))(aged(.5, True)(c, h, r)), tone=lambda c: ashen(c, .85, .98), smile=.35, p=1.5),
    matti=matti,
    bench=lambda: hand_('bench', 'Male_Adult_04', (.055, .100, .155), (.105, .085, .060), smile=.25, p=1.0),
    tomek=lambda: hand_('tomek', 'Male_Adult_14', (.300, .175, .048), (.052, .066, .078), over=mustached, smile=.32, lids=.05, p=1.1, wear=.42, clad=(906, 1610, 1732)),
    rack=lambda: hand_('rack', 'Female_Adult_12', (.27, .075, .060), None, [(1150, 1240, 90, 110)], smile=.3, p=.9),
    watch=lambda: hand_('watch', 'Wood_Male_01', (.175, .165, .145), (.070, .062, .055), over=lambda c, h, r: capped(aged(.25)(c, h, r), (.042, .052, .072)), smile=.25, lids=.06, p=1.1))
MAKE = dict(renzo=renzo, juno=juno, captain=captain, sen=sen, **{k: (lambda pics=True, f=f: (globals().__setitem__('PICS', pics), f())[1]) for k, f in CREW.items()})
if __name__ == '__main__':
    if sys.argv[1:] == ['suits']: suits(); sys.exit()
    for n in [x for x in sys.argv[1:] if x[0] != '-'] or MAKE: MAKE[n]('-g' not in sys.argv)
