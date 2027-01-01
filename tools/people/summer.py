"""The people on Commercial Street: python -I summer.py [names] [write]. Runs where the avatars lie, with OUT set to public/town. Each is put together: a head from one avatar, a top and legs from others, all in the skin of the head; hats, sunglasses, beards and bags are made here.
The fourth channel of the picture says what is cloth, so that the game can dye it and print on it, and what is hair. Writes folk.bin and one picture (face left, clothes right) for each. Moves and storage are those of crowd.py"""
import sys, os, pickle; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, build, skin, market as M, crowd as C, drag, jake, outfits as O
from figure import *
from market import A, X, Y, Z, D, TAU, band, turned, hide, roll, give, tree, shoot, smooth, bell, unit
from PIL import Image
from scipy.ndimage import binary_opening, binary_closing, label
# pieces: garment (0 as it is, 1 top, 2 hair, 3 hat, 4 band of the hat, 5 legs, 6 shoes, 7 bag), 255: the picture / 254: plain cloth / 253: dark glass, -, how much it shines
C.PIECE = dict(head=(2, 255, 1, .22), body=(0, 255, 1, .14), top=(1, 255, 1, .04), legs=(5, 255, 1, .05), shoe=(6, 255, 1, .14), hat=(3, 254, 1, .04), straw=(3, 252, 1, .10), hatband=(4, 254, 1, .05), glass=(0, 253, 1, .85), frame=(4, 254, 1, .5), bag=(7, 254, 1, .04), **drag.PIECES, **O.PIECES); C.PICS = ('head', 'body', 'top', 'legs', 'shoe'); C.FILE = 'folk.bin'; OUT = C.OUT; N = 1024
MA, FA, SM, SF = 'Male_Adult_%s', 'Female_Adult_%s', 'Sports_Male_%s', 'Sports_Female_%s'
C.CAST = dict(
    m1=(MA % '01', dict(hat='cap', glass=0)),                                                     # polo, shorts: the father
    m2=(MA % '04', dict(top=MA % '16', legs=MA % '01', hat=None, glass=1)),                         # curls and a beard, T-shirt, shorts
    m3=(MA % '08', dict(top=MA % '11', legs=SM % '04', beard=(.17, .10, .06), glass=1)),             # short camp shirt, short shorts, full beard
    m4=(MA % '09', dict(legs=MA % '01', hat='bucket', over=1)),                                            # long black hair, T-shirt, bucket hat
    m5=(MA % '11', dict(legs=MA % '01', beard=(.30, .16, .08))),                                   # red hair, camp shirt
    m6=(MA % '12', dict(top=SM % '04', legs=MA % '01', glass=1, over=1)),                          # tank top, shorts
    m7=(MA % '14', dict(top=MA % '11', legs=MA % '01', beard=(.62, .60, .57), hat='straw', glass=0)),# sixty, white beard, straw hat, camp shirt
    m8=(MA % '16', dict(legs=SM % '04', over=1)),                                                          # blond, T-shirt, short shorts
    m9=(SM % '04', dict(beard=(.10, .07, .05), hat='back')),                                       # tank top, cap turned round
    w1=(FA % '01', dict(legs=FA % '12', glass=1)),                                                 # shirt and cut-offs
    w2=(FA % '03', dict(legs='Female_Party_02', over=1)),                                                  # black bob, strap top, short skirt
    w3=(FA % '08', dict(legs=FA % '12', hat='bucket')),                                            # T-shirt, cut-offs, bucket hat
    w4=(FA % '12', dict(top=FA % '08', legs=FA % '12')),                                           # fringe, T-shirt, shorts
    w5=(FA % '13', dict(top=FA % '17', legs=FA % '13', glass=1)),                                  # short blond hair, jeans
    w6=(FA % '17', dict(legs=FA % '12', hat='straw')),                                             # T-shirt, shorts, straw hat
    w7=(SF % '02', dict(legs=FA % '12')),                                                          # tank top, shorts
    w8=('Female_Party_02', dict(top=FA % '08', legs='Female_Party_02', glass=1)),                  # curls, T-shirt, skirt
    w9=(FA % '11', dict(top=SF % '02', legs=FA % '12')),                                           # tank top, shorts
    m10=(MA % '20', dict(top=SM % '04', legs=MA % '01', over=1, shirt=MA % '11', bag='belt')),        # a camp shirt worn open over a tank top
    m11=(MA % '02', dict(top=MA % '08', legs=MA % '01', bag='tote')),                                # a shirt with long sleeves, shorts
    m12=(MA % '07', dict(top=MA % '09', legs=MA % '09', hat='cap', bag='cross')),                    # T-shirt and jeans, cap
    m13=(MA % '06', dict(top=MA % '16', legs=MA % '16', beard=(.20, .12, .07), bibs=1)),             # overalls over a T-shirt
    m14=(MA % '12', dict(top=MA % '09', legs=MA % '14', shirt=MA % '11', bag='cross')),              # an open shirt over a T-shirt, long trousers
    m15=(MA % '10', dict(top=MA % '16', legs=SM % '04', over=1, hat='bucket', bag='belt')),          # T-shirt, short shorts, bucket hat
    w10=(FA % '02', dict(top=FA % '03', legs='Female_Party_02', dress=(.50, .10), bag='cross')),     # a sundress to the knee
    w11=(FA % '15', dict(top=SF % '02', legs='Female_Party_02', dress=(.10, .075), bag='tote')),     # a long dress
    w12=(FA % '05', dict(top=FA % '17', legs='Female_Party_02', skirt=(.34, .11), bag='tote')),      # T-shirt tucked into a wide skirt
    w13=(FA % '07', dict(top=FA % '08', legs=FA % '12', bibs=1)),                                    # short overalls
    w14=(FA % '11', dict(top=SF % '02', legs=FA % '12', shirt=FA % '01', bag='cross')),              # an open shirt over a tank top, cut-offs
    w15=('Female_Party_02', dict(top=SF % '02', legs='Female_Party_02', dress=(.30, .13), bag='tote')),  # a dress to the calf
    w16=(FA % '13', dict(top=FA % '08', legs='Female_Party_02', skirt=(.12, .09), hat='straw', bag='cross')),  # a long skirt, straw hat
    w17=(FA % '12', dict(top=FA % '03', legs=FA % '01')),                                            # strap top and jeans
    k4=('Female_Child_01', dict(top='Male_Child_02', legs='Male_Child_02', dress=(.40, .10))),       # a dress
    k5=('Male_Child_02', dict(top='Male_Child_02', legs='Male_Child_02', hat='bucket', bag='pack')),
    k1=('Male_Child_01', dict(top='Male_Child_02', legs='Male_Child_02', hat='cap')), k2=('Male_Child_02', {}), k3=('Female_Child_01', {}),
    q1=('Male_Adult_08', {}), q2=('Male_Adult_12', {}),                                               # Anita Nap and Flo Tide, see drag.py
    j1=(SM % '04', dict(top=MA % '08', legs=MA % '14', jake=1, smile=.75)))                          # Jake Wildwood, see jake.py

# What those carry who had nothing so far: in the game it is there for some of them only
BAG = dict(m1='pack', m2='cross', m3='belt', m4='pack', m5='belt', m6='belt', m7='cross', m8='tote', m9='belt', w1='tote', w2='cross', w3='pack', w4='cross', w5='tote', w6='tote', w7='belt', w8='cross', w9='belt', k2='pack')

def raster(uv, val, size):
    """Paints a number for each triangle into the layout of the picture"""
    o = np.zeros((size, size), np.float32); P = np.round(np.stack([uv[..., 0] * size, (1 - uv[..., 1]) * size], -1) * 16).astype(np.int32)
    for p, v in zip(P, val): cv2.fillConvexPoly(o, p, float(v), shift=4)
    return o
lab = lambda a: cv2.cvtColor(np.clip(a, 0, 1).astype(np.float32), cv2.COLOR_RGB2LAB)
small = lambda a, n: cv2.resize(np.asarray(a, np.float32), (n, n), interpolation=cv2.INTER_AREA)
def skinlike(L, at, wide=1.):
    hs = L[at]; hs = hs[(hs[:, 0] > np.percentile(hs[:, 0], 15)) & (hs[:, 0] < np.percentile(hs[:, 0], 92))]; m = np.median(hs, 0); h, c = np.arctan2(L[..., 2], L[..., 1]), np.hypot(L[..., 1], L[..., 2]); c0 = np.hypot(m[1], m[2])
    return (np.abs(np.angle(np.exp(1j * (h - np.arctan2(m[2], m[1]))))) < .30 * wide) & (c > c0 * .55) & (c < c0 * 1.7) & (L[..., 0] > m[0] - 26 * wide) & (L[..., 0] < m[0] + 24), m
def body(avatar):
    """The body with its garments told apart, its picture, and where that is skin"""
    f = build.load(avatar, 'body'); W = lambda *n: f.w[:, [i for i, k in enumerate(f.bones) if any(q in k for q in n)]].sum(1)[f.t].mean(1); c = f.v[f.t].mean(1); child = 'Child' in avatar; hand = W('Hand', 'Finger') > .6; I = f.islands(); low = W('Thigh', 'Calf', 'Foot', 'Toe') > .5; legs = np.zeros(len(f.t), bool); shoe = legs.copy()
    for i in np.unique(I): m = I == i; legs[m] = low[m].mean() > .5; shoe[m] = c[m, 1].max() < (.12 if child else .16)
    legs &= ~shoe & ~hand; shoe |= legs & (c[:, 1] < (.06 if child else .075)); legs &= ~shoe; f.mat[:] = 'top'; f.mat[hand] = 'body'; f.mat[legs] = 'legs'; f.mat[shoe] = 'shoe'
    pic = skin.load(avatar, 'body_color*')
    if avatar == 'Male_Child_02': n = pic.shape[0]; y, x = np.mgrid[0:n, 0:n] / n; w = (x > .40) & (x < .592) & (y > .56) & (y < .72); m = cv2.dilate((w & (lab(pic)[..., 1] < 22)).astype(np.uint8), np.ones((9, 9))); v = pic * (1 - m[..., None]); g = lambda a: cv2.GaussianBlur(a.astype(np.float32), (0, 0), 34); pic = np.where(m[..., None] > 0, g(v) / np.maximum(g(1 - m.astype(np.float32)), 1e-4)[..., None], pic).astype(np.float32)  # the number on his shirt comes off
    q = small(np.clip(pic, 0, 1), N); hm = raster(f.uv[hand], np.ones(hand.sum()), N) > .5; like, mid = skinlike(lab(q), hm); sk = binary_closing(binary_opening(like, iterations=2), iterations=4); lb, n = label(sk); sk = (sk & (np.bincount(lb.ravel())[lb] > 900)) | hm
    if avatar == 'Male_Child_02': y, x = np.mgrid[0:N, 0:N] / N; sk = ((x < .31) | (x > .69)) & ((y > .232) & (y < .428 + (np.abs(np.where(x < .5, x, 1 - x) - .145) / .155) ** 2 * .04) | (y > .612)) & (lab(q)[..., 0] > 8) & ~(raster(f.uv[f.mat == 'shoe'], np.ones((f.mat == 'shoe').sum()), N) > .5) | hm  # his shirt has the color of his skin
    return f, pic, cv2.resize(cv2.GaussianBlur(sk.astype(np.float32), (0, 0), 1.), (2048, 2048)), np.median(skin.lin(q[hm]), 0)
def under(b, g, gap=.007):
    """Shirt and shorts of two different bodies: where the shirt hangs over the shorts, these stay a little inside of it all the way round"""
    from scipy.interpolate import griddata; from scipy.ndimage import gaussian_filter
    arm = b.w[:, [i for i, k in enumerate(b.bones) if any(q in k for q in ('UpperArm', 'Forearm', 'Twist', 'Hand', 'Finger', 'Clavicle'))]].sum(1); i = np.unique(b.t[b.mat == 'top']); i = i[(arm[i] < .1)]; lo = b.v[i, 1].min(); i = i[b.v[i, 1] < lo + .30]; P = b.v[i]; z0 = (P[:, 2].min() + P[:, 2].max()) / 2
    th = np.arctan2(P[:, 0], P[:, 2] - z0); rr = np.hypot(P[:, 0], P[:, 2] - z0); nb = 72; k = np.round((th + np.pi) / (2 * np.pi) * nb).astype(int) % nb; hem = np.array([np.sort(P[k == j, 1])[:2].mean() if (k == j).sum() else np.nan for j in range(nb)]); ok = ~np.isnan(hem); A = np.arange(nb); hem = np.interp(A, A[ok], hem[ok], period=nb); hem = np.minimum.reduce([np.roll(hem, d) for d in range(-5, 6)])
    gy = np.linspace(lo, lo + .28, 40); ga = np.linspace(-np.pi, np.pi, 145); T3 = np.concatenate([th - 2 * np.pi, th, th + 2 * np.pi]); Y3 = np.tile(P[:, 1], 3); R3 = np.tile(rr, 3); G = np.stack(np.meshgrid(ga, gy, indexing='ij'), -1); R = griddata((T3 * .15, Y3), R3, (G[..., 0] * .15, G[..., 1]), 'linear'); N_ = griddata((T3 * .15, Y3), R3, (G[..., 0] * .15, G[..., 1]), 'nearest'); R = np.where(np.isnan(R), N_, R); R = np.minimum(R, gaussian_filter(R, (1.5, 1), mode=('wrap', 'nearest')))
    u = np.unique(g.t[g.mat == 'legs']); q = g.v[u]; a = np.arctan2(q[:, 0], q[:, 2] - z0); d = np.hypot(q[:, 0], q[:, 2] - z0); h = np.interp((a + np.pi) / (2 * np.pi) * nb, A, hem, period=nb); ia = np.clip(np.round((a + np.pi) / (2 * np.pi) * 144).astype(int), 0, 144); iy = np.clip(np.round((q[:, 1] - lo) / .28 * 39).astype(int), 0, 39); most = R[ia, iy] - gap; s = np.clip((q[:, 1] - h + .045) / .035, 0, 1); new = np.where(d > most, d + (most - d) * s, d); k = new / np.maximum(d, 1e-5); g.v[u, 0] = q[:, 0] * k; g.v[u, 2] = z0 + (q[:, 2] - z0) * k; print('under', len(u), 'moved', int((k < .999).sum()), 'most', round(float((d - new).max()), 3), 'hem', round(float(hem.min()), 3), round(float(hem.max()), 3))
def paint_beard(c, tone, full=1.):
    """Beard and moustache, hair by hair, in the layout all the men's faces share"""
    from skin import hairs, blur, lum; n = 2048; PX, PY = skin.X, skin.Y; m = np.zeros((n, n), np.float32); jaw = [(640, 700), (668, 800), (720, 880), (800, 925), (870, 850), (905, 800), (950, 772), (1024, 768)]; under = [(1024, 1040), (900, 1030), (780, 990), (690, 905), (640, 800), (622, 700)]
    for s in (1, -1): cv2.fillPoly(m, [np.round([(x if s > 0 else 2048 - x, y) for x, y in jaw + under]).astype(np.int32)], 1.)
    lips = np.exp(-((((PX - 1024) / 92) ** 2 + ((PY - 838) / 30) ** 2) ** 2)); m = blur(m, 12) * (1 - np.clip(lips * 1.3, 0, 1)); tone = np.array(tone, np.float32); c = c * (1 - .72 * m[..., None]) + tone * .55 * .72 * m[..., None]; g = np.ascontiguousarray(c.astype(np.float32)); hairs(g, 3, 9000, np.clip(m, 0, 1) ** 1.5 + 0., lambda x, y, r: np.pi / 2 + (1024 - x) / 700 + r.normal(0, .28), (12, 30), (.7, 1.5), lambda r: np.clip(tone * r.uniform(.6, 1.7), 0, .95)); return g, m
def cap(f, back=False):
    """Baseball cap: six panels with seams and a button, upright in front, and a long bill that curves down at the sides. back: the bill behind"""
    e = f.head[f.b('REye')][1]; k = .93 if f.child else 1; at = band(f, e + .052, e + .012) if not back else band(f, e + .044, e + .020); hide(f, at, .012); c, rx, rz, Mx = at; q = (f.v - c) @ Mx; f.keep(~(((q[:, 1] > -.022) & (q[:, 2] < -rz * .35))[f.t].all(1) & np.isin(f.mat, ['head', 'opacity']))) if back else 0; T = np.diag(A(-1, 1, -1)) if back else np.eye(3); n = 48; a = np.linspace(0, TAU, n + 1)[None]; t = np.sin(np.linspace(0, np.pi / 2, 13))[:, None]
    fr = smooth(-.2, .9, np.cos(a)); q = 2.15 + 1.0 * fr; r = np.clip(1 - t ** q, 0, 1) ** (1 / (2.0 + .15 * fr)); seam = np.exp(-(np.minimum((a / TAU * 6) % 1, 1 - (a / TAU * 6) % 1) / .035) ** 2) * .0011 * (t < .985); h = .107 * k * t; X_, Z_ = (rx + .0045 - seam) * r, (rz + .0045 - seam) * r; P = np.stack([np.sin(a) * X_, np.broadcast_to(h, X_.shape), np.cos(a) * Z_ + .004 * fr * t], -1)
    P = np.concatenate([(P[:1] * A(.965, 1, .965)) + A(0, .004, 0), P]); give(f, P @ T @ Mx.T + c, np.stack(np.broadcast_arrays(a * .105, np.linspace(0, .16, len(P))[:, None]), -1), 'hat', (1, 1, 1), bone='Head', flip=False)
    b = np.linspace(0, TAU, 9)[None]; y = np.linspace(0, 1, 4)[:, None]; give(f, np.stack([np.sin(b) * .0075 * np.sqrt(1 - y ** 2), .1055 * k + .0045 * y + 0 * b, np.cos(b) * .0075 * np.sqrt(1 - y ** 2)], -1) @ T @ Mx.T + c, np.zeros((4, 9, 2)), 'hatband', (1, 1, 1), bone='Head', flip=False)
    w = 1.12; a = np.linspace(-w, w, 19)[None]; t = np.linspace(0, 1, 7)[:, None]; I = np.stack([np.sin(a) * (rx + .003), 0 * a, np.cos(a) * (rz + .003)], -1); z0 = np.cos(w) * (rz + .003); u = a / w * np.pi / 2; O = np.stack([np.sin(u) * (np.sin(w) * rx + .009), 0 * u, z0 + (rz + .072 * k - z0) * np.abs(np.cos(u)) ** .62], -1); o = I + (O - I) * t[..., None]; x = o[..., 0] / .085; o[..., 1] = .003 - (x ** 2 * .030 + .007) * t ** .8 * k
    P = np.concatenate([o, (o - A(0, .0032, 0))[::-1]]); give(f, P @ T @ Mx.T + c, np.stack(np.broadcast_arrays(a * .1, np.linspace(0, .15, len(P))[:, None]), -1), 'hatband', (1, 1, 1), bone='Head')
def brim(f, straw):
    """Bucket hat, or a straw hat with a band"""
    e = f.head[f.b('REye')][1]; at = band(f, e + .054, e + .022); hide(f, at, .026); q = 'straw' if straw else 'hat'
    if straw: turned(f, at, [(.082, -.018, 1), (.084, -.014, 1), (.050, -.008, 1), (.008, .002, 1), (.008, .040, 1), (.002, .078, .97), (-.010, .096, .86), (-.012, .092, .55), (0, .086, .25), (0, .085, 0)], q, (1, 1, 1), 40, .0010, seed=4); turned(f, at, [(.010, .003, 1), (.0125, .006, 1), (.0125, .030, 1), (.009, .033, 1)], 'hatband', (1, 1, 1), 32)
    else: turned(f, at, [(.044, -.040, 1), (.047, -.037, 1), (.026, -.018, 1), (.008, .000, 1), (.007, .030, 1), (.002, .062, .97), (-.008, .080, .86), (-.004, .084, .55), (0, .085, .25), (0, .085, 0)], q, (1, 1, 1), 36, .0018, seed=5)
def shades(f, up):
    """Sunglasses, on the nose or pushed up into the hair"""
    r, l = f.head[f.b('REye')], f.head[f.b('LEye')]; w = abs(l[0]); y = r[1] + (.0 if not up else .0); T = tree(f, f.mat == 'head'); z = max(shoot(T, A(s * w, y + d, r[2] + .1)[None, None], A(0, 0, -1)[None, None], .3)[0][0, 0] * -1 for s in (-1, 1) for d in (-.012, 0, .012)); z = r[2] + .1 + z + .010; a = np.linspace(0, TAU, 21)
    for s in (-1, 1):
        rim = np.stack([s * w * 1.02 + np.sin(a) * .0255 * (1 + .1 * np.cos(a)), y - .002 + np.cos(a) * .0205 + .003 * s * np.sin(a), z - .5 * (np.abs(s * w + np.sin(a) * .025) ** 2) / .06], 1); mid = rim[:-1].mean(0) + [0, 0, .003]; P = np.stack([mid + (rim - mid) * k + [0, 0, .003 * (1 - k * k)] for k in (0.02, .55, 1.)]); give(f, P, np.zeros((3, 21, 2)), 'glass', (1, 1, 1), bone='Head', flip=False); roll(f, rim[:-1], .0019, 'frame', (1, 1, 1), lambda Q: np.tile(Z, (len(Q), 1)), True, 0, step=.012, seg=5, bone='Head')
        ear = A(s * .079, y + .004, f.head[f.b('Head')][2] + .005); roll(f, np.stack([A(s * (w + .026), y + .004, z - .013), A(s * .072, y + .005, z - .045), ear]), .0019, 'frame', (1, 1, 1), lambda Q: np.tile(Y, (len(Q), 1)), False, 0, step=.02, seg=5, bone='Head')
    roll(f, np.stack([A(-.010, y + .002, z), A(0, y + .005, z + .002), A(.010, y + .002, z)]), .0019, 'frame', (1, 1, 1), lambda Q: np.tile(Z, (len(Q), 1)), False, 0, step=.006, seg=5, bone='Head')

def star(who):
    """One of the two performers"""
    f, face, full = drag.make(who, None, body); T = {}
    for i, n in enumerate(f.bones):
        if n not in C.BONES: p = f.par[i]; T[n] = f.bones[p] if p >= 0 else 'Pelvis'
    T.pop('Pelvis', 0); f.merge(T); f.w = f.w[:, [f.b(n) for n in C.BONES]]; f.head = f.head[[f.b(n) for n in C.BONES]]; f.par = [C.BONES.index(f.bones[p]) if p >= 0 else -1 for p in [f.par[f.b(n)] for n in C.BONES]]; f.bones = C.BONES
    f.ao = build.ambient(f, rays=40) ** .85; hh = np.unique(f.t[f.mat == 'head']); f.ao[hh] = 1 - (1 - f.ao[hh]) * .5; [f.ao.__setitem__(f.mat_i(g), np.maximum(f.ao[f.mat_i(g)], lo)) for g, lo in (('satin', .85), ('body', .6), ('glove', .6), ('wig', .35))]; print(who, 'fine', len(f.t), 'tall', round(float(f.v[:, 1].max()), 2), {m: int((f.mat == m).sum()) for m in np.unique(f.mat)}, flush=True)
    near, far, H = C.lower(f, drag.NEAR, ('jaw', 'blink')), C.lower(f, drag.FAR, ()), 512; im = np.concatenate([small(face, H), small(np.clip(full, 0, 1), H)], 1); im = np.dstack([im, np.ones((H, 2 * H))]); os.makedirs('look', exist_ok=True); Image.fromarray((np.clip(face, 0, 1) * 255).astype(np.uint8)).save(f'look/{who}_face.jpg', quality=90); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}f_{who}.avif', quality=72, subsampling='4:4:4', speed=3)
    return dict(near=near, far=far, head=f.head, par=f.par, woman=True, child=False, mean=dict(top=1., legs=1., shoe=1., hair=1.))
def make(who, avatar, S):
    if who in drag.LOOKS: return star(who)
    TP, LG = S.get('top', avatar), S.get('legs', avatar); b, ptop, stop, mtop = body(TP); face = skin.load(avatar, 'head_color*'); ok = skin.lum(face) > .006; woman = avatar.startswith('Female') or avatar.startswith('Sports_F'); child = 'Child' in avatar
    tone = np.median(skin.lin(face[600:760, 760:900].reshape(-1, 3)), 0); dyed = lambda p, s, m: skin.srgb(np.clip(skin.lin(p) * (1 - s[..., None] + s[..., None] * np.clip(tone / np.maximum(m, 1e-3), .15, 5)), 0, 1)); full, sk = dyed(ptop, stop, mtop), stop
    if LG != TP:
        g, pl, sl, ml = body(LG); m = np.isin(g.mat, ['legs', 'shoe']); r = cv2.dilate(raster(g.uv[m], np.ones(m.sum()), 2048), np.ones((9, 9))); r = r * (1 - raster(b.uv[~np.isin(b.mat, ['legs', 'shoe'])], np.ones((~np.isin(b.mat, ['legs', 'shoe'])).sum()), 2048) * .999 > .5) if False else r; full = np.where(r[..., None] > .5, dyed(pl, sl, ml), full); sk = np.where(r > .5, sl, sk); g.keep(m); b.keep(~np.isin(b.mat, ['legs', 'shoe'])); under(b, g) if S.get('over') else None; b.join(g)
    if S.get('shirt'): g, _, sl, _ = body(S['shirt']); O.openshirt(b, g, sl)
    h = build.load(avatar, 'head'); K = dict(h.k); [K.setdefault(k, np.zeros_like(h.v)) for k in ('jaw', 'blinkL', 'blinkR', 'smileL', 'smileR')]; h.v += S.get('smile', .5) * (K['smileL'] + K['smileR']); h.k = dict(jaw=K['jaw'] * .5, blink=K['blinkL'] + K['blinkR']); f = b.join(h); f.woman, f.child = woman, child; f.tint = np.ones((len(f.v), 3)); jake.hands(f) if S.get('jake') else C.curl(f, S.get('curl', (.30, .40, .28)))
    # Hair in the picture of the head: over the forehead and to the sides, and not like skin
    face = skin.fill(np.clip(M.rosy(face, .55, woman), 0, 1).astype(np.float32), ok, 48); q = small(face, N); L = lab(q); at = np.zeros((N, N), bool); at[300:380, 380:450] = True; like, mid = skinlike(L, at, 1.1); py, px = np.mgrid[0:N, 0:N]; zone = (py < 430) & ~((np.abs(px - 512) < 175) & (py > 235)) | ((py > 640) & (px > 380) & ~((np.abs(px - 512) < 330) & (py < 800))); hair = zone & ~like & (np.abs(px - 512) > 0); hair = binary_opening(binary_closing(hair, iterations=2), iterations=3); hair = cv2.GaussianBlur(hair.astype(np.float32), (0, 0), 3)
    if S.get('jake'): face = jake.face(face); full, sk = jake.tee(full, sk); jake.things(f)
    if S.get('beard'): face, bm = paint_beard(face, S['beard'])
    hem = S.get('dress') or S.get('skirt'); b_ = f.mat.copy(); O.skirt(f, hem[0], hem[1], 'dress' if S.get('dress') else 'skirt', seed=len(who) + int(who[1:])) if hem else None; O.overalls(f) if S.get('bibs') else None; O.bag(f, BAG.get(who) or S['bag']) if BAG.get(who) or S.get('bag') else None
    hat = S.get('hat'); cap(f, hat == 'back') if hat in ('cap', 'back') else brim(f, hat == 'straw') if hat else None; shades(f, 0) if not child and not S.get('jake') else None
    lin = skin.lum(skin.lin(small(full, N))); cl = 1 - small(sk, N); mean = {}
    for g in ('top', 'legs', 'shoe'):
        m = f.mat == g; r = (raster(f.uv[m], np.ones(m.sum()), N) > .5) & (cl > .9); mean[g] = round(float(np.clip(lin[r].mean(), .004, 1)), 4) if r.sum() > 200 else .2
        # dark shorts: the cloth counts, not its light cuff
        if g == 'legs' and r.sum() > 200 and mean[g] < .12: mean[g] = round(float(np.clip(np.median(lin[r]), .012, 1)), 4)
    if mean['legs'] < .12: # dark shorts with a light cuff: dyed in a light color the cuff would glow, so it is only a little lighter than the cloth
        m = f.mat == 'legs'; on = cv2.dilate(raster(f.uv[m], np.ones(m.sum()), full.shape[0]), np.ones((9, 9))) > .5; w = skin.lin(np.clip(full, 0, 1)); l = skin.lum(w); top = mean['legs'] * 1.8; k = np.where(on & (sk < .5) & (l > top), (top + (l - top) * .05) / np.maximum(l, 1e-4), 1.); full = skin.srgb(w * k[..., None])
    r = hair > .9; mean['hair'] = round(float(np.clip(skin.lum(skin.lin(q))[r].mean(), .004, 1)), 4) if r.sum() > 200 else .1
    T = {}
    for i, n in enumerate(f.bones):
        if n not in C.BONES: p = f.par[i]; T[n] = f.bones[p] if p >= 0 else 'Pelvis'
    T.pop('Pelvis', 0); f.merge(T); f.w = f.w[:, [f.b(n) for n in C.BONES]]; f.head = f.head[[f.b(n) for n in C.BONES]]; f.par = [C.BONES.index(f.bones[p]) if p >= 0 else -1 for p in [f.par[f.b(n)] for n in C.BONES]]; f.bones = C.BONES
    f.ao = build.ambient(f, rays=40) ** .85; hh = np.unique(f.t[f.mat == 'head']); f.ao[hh] = 1 - (1 - f.ao[hh]) * .72; print(who, avatar, 'fine', len(f.t), 'tall', round(float(f.v[:, 1].max()), 2), {m: int((f.mat == m).sum()) for m in np.unique(f.mat)}, mean, flush=True)
    near = C.lower(f, {'head': 1500, 'body+top+legs+shoe': 2300, 'hat': 420, 'straw': 520, 'hatband': 160, 'glass': 170, 'frame': 900 if S.get('jake') else 430, 'bag': 190, **O.NEAR}, ('jaw', 'blink')); far = C.lower(f, {'head': 230, 'body+top+legs+shoe': 520, 'hat': 80, 'straw': 90, 'hatband': 40, 'glass': 12, 'bag': 24, **O.FAR, **({'frame': 120} if S.get('jake') else {})}, ()); H = 512
    im = np.dstack([np.concatenate([small(face, H), small(skin.fill(np.clip(full, 0, 1).astype(np.float32), C.lum_ok(full), 24), H)], 1), np.concatenate([1 - .5 * small(hair, H), 1 - .5 * small(cl, H)], 1)]); os.makedirs('look', exist_ok=True); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{OUT}f_{who}.avif', quality=64, subsampling='4:2:0', speed=3); a = im[..., 3:] * 2 - 1; Image.fromarray((np.clip(np.concatenate([im[..., :3], im[..., :3] * a + (1 - a) * np.array([.1, .9, .3])], 1), 0, 1) * 255).astype(np.uint8)).save(f'look/{who}.jpg')
    return dict(near=near, far=far, head=f.head, par=f.par, woman=f.woman, child=f.child, mean=mean)
if __name__ == '__main__':
    names = sys.argv[1:] or list(C.CAST)
    for n in names:
        if n != 'write': pickle.dump(make(n, *C.CAST[n]), open(f'work/f_{n}.pkl', 'wb'))
    if 'write' in names: C.write({n: pickle.load(open(f'work/f_{n}.pkl', 'rb')) for n in C.CAST})
