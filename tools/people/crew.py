"""Whoever drives past: the people in the golf carts, the pilot and the driver of the fire truck. Bodies, heads, clothes and hats put together from few parts, so that they can share pictures."""
from skin import *
from figure import *
import build, sitters
T = lambda *a: np.array(a, np.float32)
BROWN, DEEP, HONEY = T(.205, .108, .064), T(.120, .061, .038), T(.400, .225, .135); NAVY = T(.016, .024, .055)
MEN = dict(
    cart0=dict(body='Male_Adult_01', head='Male_Adult_12', tone=BROWN, age=.45, wide=.95, belly=0., limb=.88, cap=T(.030, .115, .235), top=('leaves', T(.018, .165, .155), T(.30, .62, .56), T(.006, .070, .075)), shorts=None),
    cart1=dict(body='Male_Adult_01', head='Military_Male_06', tone=DEEP, age=.25, wide=1.05, belly=.055, limb=1.04, shades=True, top=('plain', T(.74, .69, .58)), shorts=T(.045, .075, .150)),
    cart3=dict(body='Male_Adult_01', head='Male_Adult_05', tone=BROWN, age=.8, wide=1.02, belly=.045, limb=.98, gray=True, straw=(.50, .13, .10), top=('leaves', T(.34, .065, .030), T(.72, .36, .18), T(.15, .022, .012)), shorts=T(.17, .16, .13)),
    shopper=dict(body='Male_Adult_01', head='Fire_Male_06', tone=DEEP * T(1.2, 1.16, 1.1), age=.6, wide=1.04, belly=.05, limb=1.02, gray=True, top=('plain', T(.60, .36, .075)), shorts=T(.055, .070, .050)),
    diver=dict(body='Male_Adult_01', head='Male_Adult_17', tone=T(.262, .140, .082), age=.35, wide=1., belly=.018, limb=1.02, cap=T(.56, .36, .055), top=('plain', T(.022, .300, .310)), shorts=T(.018, .040, .110), flag=True),
    tender=dict(body='Male_Adult_01', head='Male_Adult_18', tone=DEEP * T(1.1, 1.08, 1.05), age=.3, wide=1.03, belly=.03, limb=1.03, cap=T(.030, .120, .070), top=('plain', T(.70, .66, .55)), shorts=T(.060, .062, .066)),
    barman=dict(body='Male_Adult_01', head='Construction_Male_08', tone=T(.340, .195, .118), age=.2, wide=.98, belly=.012, limb=1., top=('leaves', T(.030, .060, .160), T(.70, .72, .74), T(.10, .30, .42)), shorts=T(.40, .34, .24)),
    lapman=dict(body='Male_Adult_01', head='Security_Male_01', tone=T(.480, .300, .205), age=.85, wide=1.03, belly=.05, limb=.97, gray=True, straw=(.10, .17, .30), top=('plain', T(.33, .47, .60)), shorts=T(.46, .42, .33)),
    pilot=dict(body='Pilot_Male_03', head='Pilot_Male_03', tone=HONEY, age=.1, wide=.97, belly=0., limb=.97, shades=True),
    fire=dict(body='Male_Adult_11', head='Military_Male_01', tone=DEEP, age=.3, wide=1., belly=.01, limb=1., cap=T(.30, .018, .010), top=('plain', T(.026, .040, .085)), shorts=T(.020, .026, .048)))
WOMEN = dict(
    cart1b=dict(head='Female_Adult_02', tone=BROWN * T(1.05, 1.04, 1.02), age=1., wide=.94, limb=.88, hair='C', straw=(.90, .87, .78), dress=(T(.62, .250, .030), T(.93, .88, .76), T(.55, .16, .05))),
    weaver=dict(head='Medical_Female_01', tone=DEEP * T(1.06, 1.02, 1.), age=.9, wide=1.08, limb=.98, flat=True, hair='C', straw=(.50, .15, .09), dress=(T(.50, .070, .050), T(.93, .87, .74), T(.80, .52, .12))),
    keeper=dict(head='Business_Female_01', tone=DEEP * T(1.12, 1.08, 1.04), age=.55, wide=1.10, limb=1.04, hair='D', dress=(T(.030, .185, .125), T(.93, .90, .80), T(.78, .48, .10))),
    barlady=dict(head='Pilot_Female_02', tone=T(.330, .185, .110), age=.2, wide=1., limb=.96, flat=True, hair='D', dress=(T(.66, .150, .085), T(.93, .88, .78), T(.80, .52, .12))),
    cart2=dict(head='Business_Female_01', tone=DEEP * 1.12, age=.1, wide=1.02, limb=1., hair='D', shades=True, dress=(T(.030, .150, .240), T(.90, .93, .92), T(.16, .36, .48))))
CAP, DARK, TRIM = (812, 1984, 1208, 2040), (1240, 1984, 1300, 2040), (740, 1984, 800, 2040) # free places in every body picture, for a cap, glasses and hems
def area(f, m, grow=0):
    """Where some triangles lie in the picture."""
    L = np.zeros((N, N), np.uint8); P = np.stack([f.uv[m][..., 0] * N, (1 - f.uv[m][..., 1]) * N], -1); [cv2.fillPoly(L, [q], 1) for q in np.round(P).astype(np.int32)]; return (cv2.dilate(L, np.ones((grow * 2 + 1,) * 2)) if grow else L) > 0
def only(f, w):
    """Takes apart what belongs to a head and what was a cap, a helmet or a hairpiece."""
    I = f.islands(); big = np.bincount(I).argmax(); keep = np.zeros(len(I), bool)
    for i in np.unique(I): t = I == i; u = f.uv[t].reshape(-1, 2) * [N, -N] + [0, N]; c = f.v[np.unique(f.t[t])].mean(0); keep |= t if i == big or (u[:, 0].max() < 690 and u[:, 1].min() > 1280 and c[1] < (1.66 if w else 1.715) and c[2] > (-.03 if w else .03)) else False
    return f.keep(keep)
def throat(f):
    """The neck of another head goes down further: it fills an open collar, a hair below the skin."""
    p = build.load('Construction_Male_03', 'head'); y = p.v[p.t][..., 1]; p.keep((y.max(1) < 1.548) & (p.v[p.t][..., 2].min(1) > -.02)); I = p.islands(); p.keep(I == np.bincount(I).argmax()); p.v -= p.normals()[1] * .0025; p.k = {}; return f.join(p) if f else p
def tile(q): return (slice(q[1], q[3]), slice(q[0], q[2]))
def cap(f, at, tilt=(-6, 0), r=(.0905, .1080), high=.090, bill=.088):
    """A cloth cap with a bill, round a point on the head."""
    n, m = 48, 11; a = np.linspace(0, 2 * np.pi, n + 1); V, U, F = [], [], []; x0, y0, x1, y1 = CAP; uv = lambda s, t: np.stack([(x0 + 6 + (x1 - x0 - 12) * s) / N, 1 - (y0 + 5 + (y1 - y0 - 10) * t) / N], -1)
    for i, t in enumerate(np.linspace(0, 1, m)): k = np.sin(t * np.pi / 2) ** .78; y = high * np.cos(t * np.pi / 2) ** .92 - .004 * t; V.append(np.stack([np.sin(a) * r[0] * k * (1 + .03 * np.sin(t * np.pi)), np.full(n + 1, y) + .008 * t * np.cos(a), np.cos(a) * r[1] * k * np.where(np.cos(a) < 0, 1.16, 1)], 1)); U.append(uv(a / (2 * np.pi), np.full(n + 1, t * .72)))
    for i in range(m - 1):
        for j in range(n): p, q = i * (n + 1) + j, (i + 1) * (n + 1) + j; F += [(p, q, p + 1), (p + 1, q, q + 1)]
    b = np.radians(np.linspace(-62, 62, 25)); w = len(b)
    for side in (0, 1):
        o = sum(len(v) for v in V)
        for t in np.linspace(0, 1, 6): e = bill * np.sqrt(np.clip(1 - (b / np.radians(63)) ** 2, 0, 1)) ** .7 * t; x = np.sin(b) * r[0]; z = np.cos(b) * r[1] + e; V.append(np.stack([x * (1 - .06 * t), .006 * np.cos(b) - .0025 - e * .26 - 3.2 * x * x * t - .0022 * side, z - .003 * (t == 0)], 1)); U.append(uv((b / np.radians(130) + .5), np.full(w, .78 + .20 * t)))
        for i in range(5):
            for j in range(w - 1): p, q = o + i * w + j, o + (i + 1) * w + j; F += [(p, q, p + 1), (p + 1, q, q + 1)] if not side else [(p, p + 1, q), (p + 1, q + 1, q)]
    V = np.concatenate(V); F = np.array(F); s = np.linalg.norm(np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]), axis=1); M = build.rot(build.Z, np.radians(tilt[1])) @ build.rot(build.X, np.radians(tilt[0])); return V @ M.T + at, np.concatenate(U), F[s > 1e-10]
def locked(f):
    f.lock = np.clip(f.w[:, [f.b('Head')] + [f.b(n) for n in build.DROP + build.FACE] + [f.b(s + ' Hand') for s in 'LR'] + [f.b(n) for n in build.FINGERS]].sum(1), 0, 1); f.lock[np.unique(f.t[np.isin(f.mat, ['head', 'hair'])])] = 1; i = np.unique(f.t[f.mat == 'skirt']); f.lock[i] = np.maximum(f.lock[i], smooth(.72, .90, f.v[i, 1]) * smooth(.09, -.08, f.v[i, 2])); return f
def down(s): return build.frame((-s * .42, -.22, .88), (s * .10, .97, .24))
def seated(f, drive, legs=(85, 7, -15, 0), z=0., round_=9.):
    """In the seat of a cart, hands where the wheel is, or in the lap."""
    A = {'L': ((.165, .900 + z, .400), (.75, -.30, -.30), build.frame((-.25, .55, .8), (.35, .7, -.55))), 'R': ((-.165, .900 + z, .400), (-.75, -.30, -.30), build.frame((.25, .55, .8), (-.35, .7, -.55)))} if drive else {'L': ((.105, .700 + z, .255), (.75, .30, -.18), down(1)), 'R': ((-.105, .700 + z, .255), (-.75, .30, -.18), down(-1))}
    build.sit(f, (-14, -8, 4, 11, 16, 2), legs, A, curl=(.32, .45, .28), inn=.0, shrug=0.); build.settle(f, round_=round_); return f
def rounder(f):
    """Finer where one looks: the face."""
    return f.refine(f.mat == 'head')
def finish(who, f, S, mats, keys, far):
    print(who, {m: int((f.mat == m).sum()) for m in set(f.mat)}); near = build.lean(f); near.ao = build.shade(near); build.free(near); build.save(who, near, mats, keys, build.light(near, far)); return near
# ---- shapes
def man(who, pics=True):
    S = MEN[who]; b = build.load(S['body'], 'body'); h = only(build.load(S['head'], 'head'), False); K = h.k; smile = 1.35 * build.sealed(h, K['smileL'] + K['smileR'] + .5 * (K['cheekL'] + K['cheekR'])); h.v += .55 * smile + (.08 + .08 * S['age']) * (K['blinkL'] + K['blinkR']); h.k = dict(blink=(.92 - .08 * S['age']) * (K['blinkL'] + K['blinkR']), jaw=K['jaw'], smile=smile, brow=K['brow'])
    core = b.w[:, [b.b(n) for n in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); y = b.v[:, 1]; b.v[:, 0] *= 1 + (S['wide'] - 1) * core; b.v[:, 2] += S['belly'] * core * bell(y - 1.08, .14) * smooth(-.04, .10, b.v[:, 2]); b.v[:, 0] *= 1 + S['belly'] * 1.6 * core * bell(y - 1.06, .13); idx = np.arange(len(b.v))
    for s in 'LR':
        for p, q in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'), ('Calf', 'Foot')): build.thin(b, f'{s} {p}', f'{s} {q}', idx, lambda u: np.full_like(u, S['limb']))
    f = locked(throat(b.join(h))); seated(f, True); at = f.head[f.b('Head')] + build.rot(build.X, np.radians(2)) @ np.array([0, .138, .015]); mats = ['body', 'head']; far = dict(body=2300, head=1100)
    if S.get('cap') is not None: at = at - [0, .012, .010]; build.bald(f, at, (-6, 0), .030)
    if S.get('straw'): hv, hu, ht = build.straw(f, at, (-7, -3), brim=.175, crown=.098, r=(.095, .111), wave=.012, droop=.016, seed=5); build.bald(f, at, (-7, -3))
    rounder(f); [build.wear(f, *p, 'body') for p in (sitters.shades(f, (DARK[0] + 30, DARK[1] + 28)) if S.get('shades') else []) + ([cap(f, at)] if S.get('cap') is not None else [])]
    if S.get('straw'): build.wear(f, hv, hu, ht, 'hat'); mats.append('hat'); far['hat'] = 500
    near = finish(who, f, S, mats, list(h.k), far)
    if pics: pictures(who, S)
    return near
def dress(S=None):
    """A shirt dress: blouse, arms and hands of one, skirt, legs and shoes of another. All in one picture."""
    a = build.load('Female_Adult_01', 'body'); g = a.w[:, [a.b(s + n) for s in 'LR' for n in (' Thigh', ' Calf', ' Foot', ' Toe0')]].sum(1)[a.t].mean(1); u = a.uv.mean(1) * [N, -N] + [0, N]; a.keep(~((g > .5) & ((np.abs(u[:, 0] - 1024) > 400) | (u[:, 1] < 90))) & ~((np.abs(u[:, 0] - 1024) > 400) & (u[:, 1] > 1100)) & ~((a.v[a.t][..., 1].max(1) < .955) & (np.abs(a.v[a.t][..., 0]).max(1) < .3)) & ~((np.abs(np.abs(u[:, 0] - 1024) - 500) < 140) & (u[:, 1] < 560)))
    b = build.load('Female_Adult_02', 'body'); u = b.uv.mean(1) * [N, -N] + [0, N]; x = np.abs(u[:, 0] - 1024); skirt = (x > 430) & (u[:, 1] > 1100) & (u[:, 1] < 1540); leg = (x > 470) & (u[:, 1] > 1540); lining = (x < 400) & (u[:, 1] > 1762); y = b.v[b.t][..., 1].mean(1); shoe = (y < .17) & (x > 320) & (x < 700) & (u[:, 1] < 575); b.mat[skirt] = 'skirt'; b.mat[leg] = 'leg'; b.mat[shoe] = 'shoe'; b.mat[lining] = 'lining'; b.keep(skirt | leg | lining | shoe); b.uv[b.mat == 'lining'] = T((TRIM[0] + 30) / N, 1 - (TRIM[1] + 28) / N); f = a.join(b)
    i = np.unique(f.t[f.mat == 'skirt']); f.v[i] += f.normals()[1][i] * (.006 * smooth(.86, .92, f.v[i, 1]))[:, None]; y, z = f.v[i, 1], f.v[i, 2]; p = np.where(z < .0, smooth(.66, .86, y), smooth(.80, .93, y))[:, None]; W = f.w[i] * (1 - p); W[:, f.b('Pelvis')] += p[:, 0]; f.w[i] = W; k = smooth(.925, .940, y) * smooth(.08, .03, z); f.v[i] = f.v[i] * (1 - k[:, None] * [.05, 0, .05]) + k[:, None] * [0, .040, 0] # the seat of a skirt stays with the hips; its waistband goes up under the blouse
    return f
def lap(f, seat=.4406):
    """A skirt on somebody who sits: flat under the thighs, close round the knees, hanging a little between them."""
    i = np.unique(f.t[np.isin(f.mat, ['skirt', 'lining'])]); v = f.v[i]; z0 = f.head[f.b('L Thigh'), 2]; u = smooth(z0 + .05, z0 + .42, v[:, 2]); s = np.sign(v[:, 0]); v[:, 0] *= 1 - .15 * u * smooth(.03, .16, np.abs(v[:, 0])); low = seat - .010 * u; under = v[:, 1] < low; v[under, 1] = low[under] + (v[under, 1] - low[under]) * .05; v[:, 1] = np.where((f.normals()[1][i, 1] < -.35) & (v[:, 1] < seat + .07) & (v[:, 2] < z0 + .26) & (v[:, 2] > z0 - .08), np.minimum(v[:, 1], seat - .001), v[:, 1]); v[:, 1] -= .012 * u * bell(v[:, 0], .035) * (v[:, 1] > seat + .06); f.v[i] = v; j = np.unique(f.t[f.mat == 'leg']); q = f.v[j]; k = smooth(f.head[f.b('L Calf'), 2] + .03, f.head[f.b('L Calf'), 2] - .06, q[:, 2]) * (q[:, 1] > seat - .02); q[:, 1] -= .022 * k; f.v[j] = q; hem = f.v[np.unique(f.t[f.mat == 'skirt'])][:, 2].max(); return f.keep(~((f.mat == 'leg') & (f.v[f.t][..., 2].max(1) < hem - .10) & (f.v[f.t][..., 1].min(1) > seat - .03)))
def level(f):
    """Shoes without heels, for somebody who sits outside all day."""
    i = np.unique(f.t[np.isin(f.mat, ['shoe', 'leg'])]); v = f.v[i]; low = v[:, 1] < .26; v[:, 1] = np.where(low, np.maximum(v[:, 1] - .040 * smooth(.0, -.075, v[:, 2]) * smooth(.25, .10, v[:, 1]), np.minimum(v[:, 1], -.003 + .1 * np.maximum(0, v[:, 1]))), v[:, 1]); f.v[i] = v
def scalp(h):
    """This head came without the back of the skull, which its old hair used to hide: it gets the one of the other woman, a little smaller, in the color of the hair."""
    g = only(build.load('Female_Adult_02', 'head'), True); c = g.v[g.t].mean(1); g.keep((c[:, 1] > 1.50) & (c[:, 2] < .012 - .055 * smooth(1.585, 1.55, c[:, 1]))); m = np.array([0, 1.61, -.02]); g.v = m + (g.v - m) * [1.03, .984, .984]; B = np.array([(a, b, 6 - a - b) for a in range(7) for b in range(7 - a)]) / 6; near = lambda P, Q: build.cKDTree(P).query(Q)[0]; e = np.sort(h.sm[:, [[0, 1], [1, 2], [2, 0]]], 2).reshape(-1, 2); _, first, count = np.unique(e, axis=0, return_index=True, return_counts=True); E = h.v[h.t[:, [[0, 1], [1, 2], [2, 0]]].reshape(-1, 2)[first[count == 1]]].mean(1); E = E[(E[:, 1] > 1.51) & (E[:, 2] < .03)]; c = g.v[g.t].mean(1); g.keep((near(np.einsum('kc,tcv->tkv', B, h.v[h.t]).reshape(-1, 3), c) > .008) | (near(E, c) < np.where((c[:, 2] < -.050) & (np.abs(c[:, 0]) < .055), .040, .016))); i = np.unique(h.t); top = i[h.v[i, 1].argmax()]; q = np.where(h.t == top); g.uv[:] = h.uv[q[0][0], q[1][0]]; g.k = {}; g.mat[:] = 'skull'; return h.join(g)
def tidy(f, over=.016):
    """Wisps that stand up from the top of the head lie down."""
    h = f.v[np.unique(f.t[f.mat == 'head'])][:, 1].max() + over; i = np.unique(f.t[f.mat == 'hair']); y = f.v[i, 1]; f.v[i, 1] = np.where(y > h, h + (y - h) * .25, y); return f
def woman(who, pics=True):
    S = WOMEN[who]; f = dress(); S.get('flat') and level(f); h = only(build.load(S['head'], 'head'), True); K = h.k; smile = 1.25 * build.sealed(h, K['smileL'] + K['smileR'] + .6 * (K['cheekL'] + K['cheekR']), (0, 1.552, .058)); h.v += .45 * smile + .12 * S['age'] * (K['blinkL'] + K['blinkR']); h.k = dict(blink=(1 - .12 * S['age']) * (K['blinkL'] + K['blinkR']), jaw=K['jaw'], smile=smile, brow=K['brow']); core = f.w[:, [f.b(n) for n in ('Pelvis', 'Spine', 'Spine1', 'Spine2')]].sum(1); f.v[:, 0] *= 1 + (S['wide'] - 1) * core; idx = np.arange(len(f.v))
    for s in 'LR':
        for p, q in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Calf', 'Foot')): build.thin(f, f'{s} {p}', f'{s} {q}', idx, lambda u: np.full_like(u, S['limb']))
    drive = who == 'cart2'; own = S['head'] in ('Business_Female_01', 'Pilot_Female_02'); own and scalp(h); f.join(h); at = len(f.t); own or sitters.collar(f); f.keep(~((np.arange(len(f.t)) >= at) & (np.abs(f.v[f.t][..., 0]).max(1) > .078)))
    sitters.style(f, S['hair']); f.keep(~((f.mat == 'hair') & (f.lock3[f.t[:, 0], 0].astype(int) % 3 == 1))); tidy(f); locked(f); mats = ['body', 'head', 'hair']; far = dict(body=2300, head=700, hair=0); seated(f, drive, (85, 2, -15, 0), round_=.03); lap(f); rounder(f); f.mat[np.isin(f.mat, ['cloth', 'skirt', 'leg', 'shoe', 'lining'])] = 'body'; f.mat[f.mat == 'skull'] = 'head'
    [build.wear(f, *p, 'body') for p in (sitters.shades(f, (DARK[0] + 30, DARK[1] + 28)) if S.get('shades') else [])]
    if S.get('straw'): at = f.head[f.b('Head')] + build.rot(build.X, np.radians(2)) @ np.array([0, .128, .006]); hv, hu, ht = build.straw(f, at, (-9, 3), brim=.188, crown=.094, r=(.099, .116), wave=.016, droop=.022, seed=8); q = (f.v - at) @ (build.rot(build.Z, np.radians(3)) @ build.rot(build.X, np.radians(-9))); f.keep(~((q[:, 1] > .004)[f.t].any(1) & (f.mat == 'hair'))); build.bald(f, at, (-9, 3)); build.wear(f, hv, hu, ht, 'hat'); mats.append('hat'); far['hat'] = 500
    near = finish(who, f, S, mats, list(h.k), far)
    if pics: pictures(who, S)
    return near
# ---- pictures
def leaves(size, seed, px):
    """Palm leaves in two tones, one over the other, as on a shirt for the evening."""
    r = np.random.default_rng(seed); o = np.zeros((N, N), np.float32); d = np.zeros((N, N), np.float32); step = size * px * .60
    for gy in np.arange(-step, N + step, step):
        for gx in np.arange(-step, N + step, step):
            x, y = gx + r.normal(0, step * .2), gy + r.normal(0, step * .2); a = r.uniform(0, 6.28); L = size * px * r.uniform(.8, 1.15); bend = r.uniform(-.7, .7); lay = np.zeros((int(2.6 * L),) * 2, np.uint8); c = len(lay) / 2; kind = r.random()
            t = np.linspace(0, 1, 13); ang = a + bend * t; P = np.stack([np.cumsum(np.cos(ang)), np.sin(ang).cumsum()], 1) / 13 * L; P = P - P.mean(0) + c; q = lambda p: tuple(int(v) for v in np.round(p * 16)); cv2.polylines(lay, [np.round(P * 16).astype(np.int32).reshape(-1, 1, 2)], False, 255, 2, cv2.LINE_AA, 4)
            for i in range(1, 13):
                for s in (-1, 1): l = L * .42 * np.sin(np.pi * (.14 + .80 * t[i])) ** .8; b = ang[i] + s * (1.05 - .55 * t[i]); e = P[i] + l * T(np.cos(b), np.sin(b)); m = P[i] + l * .45 * T(np.cos(b + s * .13), np.sin(b + s * .13)); n = P[i] + l * .45 * T(np.cos(b - s * .13), np.sin(b - s * .13)); cv2.fillPoly(lay, [np.array([q(P[i]), q(m), q(e), q(n)], np.int32)], 255, cv2.LINE_AA, 4)
            x0, y0 = int(x - c), int(y - c); X0, Y0, X1, Y1 = max(0, x0), max(0, y0), min(N, x0 + len(lay)), min(N, y0 + len(lay))
            if X1 <= X0 or Y1 <= Y0: continue
            l = lay[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0].astype(np.float32) / 255; w = o if kind < .58 else d; z = d if kind < .58 else o; w[Y0:Y1, X0:X1] = np.maximum(w[Y0:Y1, X0:X1], l * r.uniform(.6, 1)); z[Y0:Y1, X0:X1] *= 1 - l
    return o, d
def skin_(c, m, tone, seed=3, k=1.2):
    """Photographed skin in another tone: the small marks stay."""
    w = cv2.erode(m.astype(np.uint8), np.ones((7, 7))).astype(np.float32); low = blur(c * w[..., None], 34) / np.maximum(blur(w, 34), .03)[..., None]; det = np.where(w[..., None] > 0, np.clip(c / np.maximum(low, .03), .6, 1.4), 1); return srgb(tone)[None, None] * det ** k * (1 + .035 * fractal(seed, 260) + .025 * fractal(seed + 1, 60))[..., None]
def old(h, k, w=False):
    """The folds of a face, in mm. k: 0..1."""
    dy = 0 if not w else 4
    for i, (y, dp, a, b) in enumerate([(300, .5, 800, 1250), (352, .65, 780, 1266), (404, .7, 776, 1272), (446, .4, 830, 1215)]): xs = np.linspace(a, b, 9); fold(h, [(x, y + 10 * np.cos((x - 1024) / 78.) - 24 * ((x - 1024) / 260) ** 2 * (1 - i * .28)) for x in xs], dp * k, 4.8, .55, seed=i + 1)
    for i, (a, l, dp) in enumerate([(200, 88, .45), (182, 104, .55), (165, 100, .5), (146, 82, .4)]): t = np.radians(a); both(h, [(822 + np.cos(t) * r, 580 + dy + np.sin(t) * r + (r / l) ** 2 * 9) for r in np.linspace(10, l, 5)], dp * k, 3.8, 20 + i, puff=.5)
    both(h, [(956, 606 + dy), (925, 628 + dy), (880, 636 + dy), (838, 614 + dy)], .45 * k, 3.8, 31, puff=.6); both(h, [(962, 622 + dy), (930, 656 + dy), (884, 674 + dy), (836, 656 + dy), (806, 624 + dy)], .85 * k, 6.5, 32, puff=.55, lop=.25); both(h, [(1004, 476), (1000, 510), (994, 546)], .3 * k, 5, 11, puff=.5)
    both(h, [(946, 672), (918, 712), (890, 762), (872, 812), (868, 862)], .5 + 1.0 * k, 12, 41, puff=.45, lop=.3, taper=(.18, .3)); both(h, [(914, 836), (900, 868), (897, 904), (906, 936)], .55 * k, 10, 42, puff=.4); both(h, [(846, 716), (816, 772), (802, 838), (812, 902)], .5 * k, 11, 43, puff=.45); fold(h, [(952, 905), (985, 892), (1024, 888), (1063, 892), (1096, 905)], .6 * k, 8, .4, seed=95); r = np.random.default_rng(5)
    for i, x in enumerate(np.linspace(945, 1103, 11)): s = (x - 1024) / 88; fold(h, [(x + s * 8, 764), (x, 797 + abs(s) * 14)], r.uniform(.15, .3) * k, 2.8, .5, seed=60 + i, taper=(.4, .15))
    for i, (y, dp) in enumerate([(1060, .5), (1120, .6), (1185, .5)]): fold(h, [(x, y - 70 * ((x - 1024) / 420) ** 2) for x in np.linspace(680 + i * 14, 1368 - i * 14, 8)], dp * k, 9, .5, seed=100 + i, taper=(.4, .4))
    return h
def headpic(S, w=False):
    n = S['head']; c = load(n, 'head_color*'); m = load(n, 'head_normal') * 2 - 1; f = only(build.load(n, 'head'), w); on = area(f, np.ones(len(f.t), bool), 2); L = lum(c); ok = on & (L > .008); q = sitters.collar(only(build.load(n, 'head'), w)) if w else throat(None); more = area(q, np.ones(len(q.t), bool), 3) & (Y > 1000) & (~ok | (Y > 1130) & (np.abs(X - 1024) < 330)); eyes = (Y > 1216 + np.maximum(0, X - 200) * .56) & (X < 690); face = np.exp(-np.maximum(0, np.hypot((X - 1024) / 360, (Y - 640) / 430) - .8) ** 2 * 18); mid = np.median(L[ok & ~eyes & (face > .95)]); ears = np.clip(spot(518, 716, 74, 122, 3) + spot(1530, 716, 74, 122, 3), 0, 1); r = np.random.default_rng(6)
    if w: hairy = np.maximum(sitters.hairline(), smooth(.40 * mid, .25 * mid, blur(L, 5)) * (Y < 560) * (np.hypot((X - 1024) / 250, (Y - 560) / 190) > 1))
    else:
        hairy = smooth(.72 * mid, .45 * mid, blur(L, 7)) * np.clip(1 - np.exp(-np.maximum(0, np.hypot((X - 1024) / 300, (Y - 640) / 380) - .9) * 9), 0, 1) * smooth(1000, 940, Y + 160 * smooth(560, 420, np.abs(X - 1024))) * (1 - ears); hairy = np.clip(blur(hairy, 4), 0, 1)
    beard = np.zeros((N, N), np.float32); sat = (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), .02)
    if S.get('gray'): beard = np.clip(blur(smooth(.36, .20, blur(sat, 3)) * smooth(690, 760, Y) * smooth(1180, 1080, Y) * smooth(470, 380, np.abs(X - 1024)) * ok, 2.5), 0, 1); hairy = np.maximum(hairy, smooth(.40, .28, blur(sat, 9)) * (np.abs(X - 1024) > 300) * smooth(1000, 940, Y) * (1 - ears) * ok)
    free = np.clip(1 - hairy - beard, 0, 1) * ok * ~eyes; low = blur(c * free[..., None], 60) / np.maximum(blur(free, 60), .04)[..., None]; det = c / np.maximum(blur(c * ok[..., None], 26) / np.maximum(blur(ok.astype(np.float32), 26), .03)[..., None], .02); tone = srgb(S['tone']); gain = lum(low)[..., None] / max(1e-3, mid); base = tone * (.45 + .55 * np.clip(gain, .6, 1.35)); base = base * (low / np.maximum(lum(low)[..., None], .02) / (c[ok & ~eyes & (face > .95)].mean(0) / mid)) ** .6; s = base * np.clip(det, .5, 1.6) ** (.95 if mid < .4 else 1.15); s *= (1 + .03 * fractal(4, 90))[..., None]
    h = np.zeros((N, N), np.float32); old(h, S['age'], w); por = L / np.maximum(blur(L, 3.5), .01) - 1; dent = np.clip(-(h - blur(h, 14)) / .8, 0, 1.3); s *= (1 - .25 * dent)[..., None] * (1 - T(0, .05, .08) * dent[..., None]); h += np.clip(por, -.3, .3) * .10; warm = np.clip(spot(1024, 680, 70, 60) + .8 * spot(810, 700, 95, 70) + .8 * spot(1238, 700, 95, 70), 0, 1)[..., None]; s = s * (1 + warm * T(.09, 0, -.02)); lips = np.clip(spot(1024, 829, 98, 26, 2), 0, 1)[..., None]; s = s * (1 + lips * (T(.16, -.05, .0) if w else T(.08, -.03, 0)))
    for i in range(int(60 * S['age'])): x = 1024 + r.choice([-1, 1]) * abs(r.normal(205, 60)); y = r.normal(655, 80); z = r.uniform(1.4, 3.6); s *= (1 - r.uniform(.15, .4) * spot(x, y, z, z, 2))[..., None]
    k = np.clip(L / np.maximum(blur(L, 12), .012), .3, 1.9)
    if w: r0, r1, _ = (T(*q) for q in sitters.HAIR[S['hair']]); hc = srgb(r0 + (r1 - r0) * np.clip((k - .6) / .9, 0, 1)[..., None])
    elif S.get('gray'): hc = np.stack([.42 + .30 * (k - 1), .41 + .30 * (k - 1), .39 + .29 * (k - 1)], -1); s = s * (1 - beard[..., None]) + np.clip(c * .96, 0, .85) * beard[..., None]
    else: hc = np.clip(c * .8, 0, .16) if mid > .3 else c * .85
    s = s * (1 - hairy[..., None]) + hc * hairy[..., None]; g = blur((more & ~ok).astype(np.float32), 9)[..., None]; s = s * (1 - g) + tone * (1 + .04 * fractal(14, 70))[..., None] * g; on = on | more; flat = 1 - g[..., 0]; c = np.where(eyes[..., None], c, s); h[eyes] = 0; rough = np.where(eyes, .42, .54 - .07 * np.clip(spot(1024, 640, 60, 120) + spot(1024, 380, 200, 100), 0, 1) + .14 * np.maximum(hairy, beard) + .02 * fractal(41, 24, 3)).astype(np.float32); eye(c, rough, h, 538, 1903, old=.7 * S['age'], seed=9)
    sx, sy = slopes(blur(h, .7)); return np.clip(c, 0, 1), m[..., 0] / np.maximum(m[..., 2], .2) * flat - sx * .85, m[..., 1] / np.maximum(m[..., 2], .2) * flat - sy * .85, rough, on
def tiles(c, nx, ny, rough, ok, S, trim):
    for q, col, ro in ((CAP, S.get('cap'), .86), (DARK, T(.003, .003, .0035), .10), (TRIM, trim, .85)):
        if col is None: continue
        t = tile(q); w = (1 + .06 * np.sin(X[t] * 2.4) * np.sin(Y[t] * 2.4) + (0 if q is CAP else .05) * fractal(77, 40, 3)[t])[..., None] if q is not DARK else 1
        if q is CAP: u = (X[t] - q[0]) / (q[2] - q[0]) * 6; v = (Y[t] - q[1]) / (q[3] - q[1]); seam = np.exp(-((u - np.round(u)) / .025) ** 2) * (v < .72); band = np.exp(-((v - .66) / .015) ** 2) + np.exp(-((v - .72) / .02) ** 2) * 1.4; w = w * (1 - .35 * np.clip(seam + band, 0, 1))[..., None]
        c[t] = srgb(np.broadcast_to(col, c[t].shape) * w); rough[t] = ro; nx[t] = ny[t] = 0; ok[t] = True
    return c, nx, ny, rough, ok
def flag(c, f, at=(.082, 1.345), w=.030, h=.021):
    """The diver's flag on the left side of a shirt: red, with a white stripe from one corner to the other. w and h: half its size in meters."""
    for t, u in zip(f.v[f.t], f.uv):
        if t[:, 2].min() < .02 or np.abs(t[:, 0].mean() - at[0]) > .09 or np.abs(t[:, 1].mean() - at[1]) > .09: continue
        p = np.stack([u[:, 0] * N, (1 - u[:, 1]) * N], 1); lo, hi = np.floor(p.min(0)).astype(int), np.ceil(p.max(0)).astype(int) + 1; gx, gy = np.meshgrid(np.arange(lo[0], hi[0]), np.arange(lo[1], hi[1])); M = np.array([[p[0, 0] - p[2, 0], p[1, 0] - p[2, 0]], [p[0, 1] - p[2, 1], p[1, 1] - p[2, 1]]]); d = np.linalg.det(M)
        if abs(d) < 1e-6: continue
        b = np.linalg.inv(M) @ np.stack([gx.ravel() + .5 - p[2, 0], gy.ravel() + .5 - p[2, 1]]); b = np.stack([b[0], b[1], 1 - b.sum(0)]); q = b.T @ t; x = (q[:, 0] - at[0]) / w; y = (q[:, 1] - at[1]) / h; ok = (b.min(0) > -.02) & (np.abs(x) < 1) & (np.abs(y) < 1); i, j = gy.ravel()[ok], gx.ravel()[ok]; s = np.abs(x + y)[ok] < .42; k = np.clip(lum(c[i, j]) / np.maximum(np.median(lum(c[i, j])), .02), .8, 1.15) if ok.any() else 1
        if ok.any(): c[i, j] = np.where(s[:, None], srgb(T(.78, .76, .70)), srgb(T(.52, .030, .022))) * k[:, None]
    return c
def bodypic(who, S):
    n = S['body']; c0 = load(n, 'body_color*'); m = load(n, 'body_normal') * 2 - 1; f = build.load(n, 'body'); R, ok = regions(f); shirt = R == 4; arm = R == 3; shoe = R == 2; leg = R == 1; shin = leg & (Y > 508) if n == 'Male_Adult_01' else np.zeros_like(leg); leg = leg & ~shin; bare = shoe & (blur(c0[..., 0], 3) > 1.45 * blur(c0[..., 2], 3)) & (blur(c0[..., 0], 3) > .25) if n == 'Male_Adult_01' else np.zeros_like(leg); shin |= bare; shoe = shoe & ~bare; L = lum(c0); r = np.random.default_rng(3); c = c0.copy(); rough = np.full((N, N), .88, np.float32)
    fold_ = lambda A, sg, p: np.clip(A / np.maximum(blur(A * ok, sg) / np.maximum(blur(ok.astype(np.float32), sg), .03), .02), .45, 1.5) ** p
    if S.get('top'):
        q = cv2.morphologyEx(L, cv2.MORPH_CLOSE, np.ones((25, 25), np.uint8)) if n == 'Male_Adult_01' else L; k = fold_(blur(q, 5) if n == 'Male_Adult_01' else q, 70, .8 if n == 'Male_Adult_01' else .5); kind, a, *more = S['top']; cl = np.broadcast_to(a, (N, N, 3)) * (1 + .05 * fractal(6, 120))[..., None]
        if kind == 'leaves': o, d = leaves(.105, 11 if who == 'cart0' else 23, 1385); cl = cl * (1 - o[..., None]) + more[0] * o[..., None]; cl = cl * (1 - .85 * d[..., None]) + more[1] * .85 * d[..., None]
        cl = srgb(np.clip(cl, 0, 1)) * (k * (1 + .03 * np.sin(X * 2.1) * np.sin(Y * 2.1)))[..., None]; c = np.where(shirt[..., None], cl, c)
        if S.get('flag'): c = flag(c, f)
    elif who == 'pilot': c = np.where(shirt[..., None], c * T(.93, .94, .95), c); c = np.where(leg[..., None], srgb(NAVY) * fold_(L, 80, .8)[..., None], c)
    if S.get('shorts') is not None: k = fold_(L, 80, .9); c = np.where(leg[..., None], srgb(S['shorts'])[None, None] * k[..., None] * (1 + .03 * fractal(8, 9, 2))[..., None], c)
    s = skin_(c0, arm | shin, S['tone'], k=1.15 if lum(srgb(S['tone'])) > .35 else 1.4); d = load('Male_Adult_12', 'body_color'); side = np.minimum(X, N - 1 - X); back = d[1790:1850, 300:380].mean((0, 1)); D = d * (srgb(S['tone']) / back * .6 + .4); e = smooth(1712, 1775, Y + 10 * fractal(12, 60)) * (side < 500) * (lum(d) > .012)
    if who != 'pilot': s = s * (1 - e[..., None]) + D * e[..., None]
    c = np.where((arm | shin)[..., None], s, c); rough = np.where(arm | shin, .56, np.where(shoe, .6, rough)).astype(np.float32) + .02 * fractal(16, 30, 3); return tiles(np.clip(c, 0, 1), m[..., 0] / np.maximum(m[..., 2], .2), m[..., 1] / np.maximum(m[..., 2], .2), rough, ok, S, None)
def dresspic(S):
    f = dress(); a, b = load('Female_Adult_01', 'body_color'), load('Female_Adult_02', 'body_color'); na, nb = load('Female_Adult_01', 'body_normal') * 2 - 1, load('Female_Adult_02', 'body_normal') * 2 - 1; part = {k: area(f, f.mat == k, 3) for k in ('skirt', 'leg', 'shoe')}; own = area(f, f.mat == 'body', 3); other = (part['skirt'] | part['leg'] | part['shoe']) & ~area(f, f.mat == 'body'); c0 = np.where(other[..., None], b, a); m = np.where(other[..., None], nb, na); ok = own | other; L = lum(c0); bare = (part['leg'] & other) | (own & (np.abs(X - 1024) > 560)); bare &= ~((np.abs(X - 1024) > 960) & (Y > 560) & (Y < 1060)); hand = own & (np.abs(X - 1024) > 660) & (Y < 500); bare |= hand; bare |= part['shoe'] & other & (Y > 347) & (Y < 580); shoe = part['shoe'] & other & (Y < 347); throat = own & (a[..., 0] > a[..., 2] * 1.25) & (a[..., 1] > a[..., 2] * 1.12) & (np.abs(X - 1024) < 90) & (Y > 860) & (Y < 1160)
    base, lit, eye_ = S['dress']; fl, ve = sitters.flowers(ok & ~bare & ~shoe, .044, 31 if S['hair'] == 'C' else 57, 1385); q = np.broadcast_to(base, (N, N, 3)) * (1 + .08 * fractal(30, 40, 3))[..., None]; q = q * (1 - fl[..., None]) + lit * fl[..., None]; q = q * (1 - .7 * (ve * fl)[..., None]) + eye_ * .7 * (ve * fl)[..., None]; w = (ok & ~bare & ~shoe).astype(np.float32); k = np.clip(L / np.maximum(blur(L * w, 60) / np.maximum(blur(w, 60), .03), .02), .5, 1.4) ** .85; c = srgb(np.clip(q, 0, 1)) * k[..., None]; s = skin_(c0, bare | throat, S['tone']); c = np.where((bare | throat)[..., None], s, c); c = np.where(shoe[..., None], np.clip(srgb(T(.30, .17, .08)) * (L / max(1e-3, np.median(L[shoe])))[..., None] ** .35, 0, .8), c); rough = np.where(bare | throat, .54, np.where(shoe, .6, .84)).astype(np.float32); return tiles(np.clip(c, 0, 1), m[..., 0] / np.maximum(m[..., 2], .2), m[..., 1] / np.maximum(m[..., 2], .2), rough, ok, S, base * .5)
def pictures(who, S):
    w = who in WOMEN; twin = dict(cart0='polo', cart1='polo', cart3='polo', shopper='polo', diver='polo', tender='polo', barman='polo', lapman='polo', barlady='dress', cart1b='dress', cart2='dress', weaver='dress', keeper='dress').get(who); build.pictures(who + '_head', *headpic(S, w), size=1024, nsize=512, q=(53, 50)); P = dresspic(S) if w else bodypic(who, S); build.pictures(who + '_body', *P, size=1024, nsize=1024, q=(47, 45)); twin and build.os.replace(f'{build.OUT}{who}_body_n.avif', f'{build.OUT}{twin}_n.avif')
    if S.get('straw'): build.plait(who + '_hat', (.86, .735, .52), S['straw'], seed=3); build.os.remove(f'{build.OUT}{who}_hat_n.avif')
