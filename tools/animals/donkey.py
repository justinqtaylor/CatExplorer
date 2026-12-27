"""The donkeys of Salt Cay, after photos: a shaggy coat in clumps, a mane that stands up, a pale muzzle with a sharp edge, ears full of hair. 1.08 m at the withers.
The bones lie where those of the simple donkey in entities/island.js lie, so that both move alike."""
import numpy as np
from clay import Clay, ball, leaf, outward, ring_leg, ring_mid, unit
from coat import combed, lock, mirrored, mix, noises, step, tufts

LONG = .97; HP, HD, HU = np.array([0, 1.372, .706]), unit((0, -.70, .714)), unit((0, .714, .70))
def head_at(s, x, u): return HP + HD * s * LONG + HU * u + np.array([x, 0, 0])  # noqa: E302


def legs(c, S, k, cap=(.03, .012)): c.tube([((x, y, z), (0, 0, 1), (1, 0, 0), ring_leg(f, b, o, i)) for x, y, z, f, b, o, i in S], k, cap, (0, -1, 0))


def hoof(c, x, z, s):
    """One toe: a small steep box, wider on the ground."""
    c.tube([((x, y * s, z + d * s), (0, 0, 1), (1, 0, 0), ring_leg(f * s, b * s, w * s, w * s, 2.3)) for y, d, f, b, w in ((.066, -.010, .030, .028, .0285), (.050, -.004, .036, .031, .0325), (.028, .002, .043, .034, .0365), (.003, .006, .049, .036, .0400))], .004, (.004, .003), (0, -1, 0))
    c.blob((x, .0, z), (x, .0, z + .01), .003, q=1, k=.002, cut=True)


def face(c, h, S, eye, r):
    """What every donkey's face has: S(place) gives sizes."""
    c.blob(h(.098, .056 * S, .034), h(.150, .062 * S, .024), .019 * S, .017 * S, k=.024 * S); c.blob(h(.085, .052 * S, -.052 * S), h(.180, .038 * S, -.070 * S), .044 * S, .030 * S, flat=(1, 0, 0), q=.50, k=.03 * S)  # brow and cheek
    c.blob(h(.422, .036 * S, .013 * S), h(.448, .039 * S, -.008 * S), .0195 * S, .0185 * S, k=.014 * S); c.blob(h(.426, .049 * S, .020 * S), h(.456, .043 * S, -.008 * S), .0065 * S, .0095 * S, k=.007 * S, cut=True)
    c.blob(h(.385, 0, -.060 * S), h(.438, 0, -.056 * S), .021 * S, .0175 * S, k=.020 * S)
    n = unit((1, .10, .22)); E = np.array(eye); c.blob(tuple(E - n * .003), r=r * 1.20, k=.014 * S); o = E + n * r * .97
    for g, q, f in ((-.95, .17, .8), (-.36, .43, .72), (.30, .44, .72), (.92, .17, .8)): g *= r; c.blob(tuple(o + HD * g - HU * (abs(g) * .10 + r * .12) - n * .010), tuple(o + HD * g - HU * (abs(g) * .10 + r * .12) + n * .02), r * q, flat=HU, q=f, k=.0035, cut=True)
    # The mouth goes right through, so that it can open
    c.blob(h(.392, 0, -.0385 * S), h(.500, 0, -.0385 * S), .034 * S, .034 * S, flat=tuple(HU), q=.060, k=.0015, cut=True); c.blob(h(.392, .045, -.0385 * S), h(.500, .045, -.0385 * S), .036 * S, .036 * S, flat=tuple(HU), q=.060, k=.0015, cut=True)


def lines(c, h, S):
    c.stroke([h(.170, .062 * S, -.004 * S), h(.240, .049 * S, -.004 * S), h(.300, .043 * S, -.002 * S)], .013 * S, .0042 * S); c.stroke([h(.165, .060 * S, -.028 * S), h(.24, .050 * S, -.034 * S), h(.31, .044 * S, -.032 * S)], .018 * S, -.0045 * S)  # the bone of the cheek and the hollow below
    c.stroke([h(.105, .082 * S, .022 * S), h(.135, .086 * S, .0245 * S), h(.165, .080 * S, .016 * S)], .0055 * S, .0034 * S); c.stroke([h(.108, .080 * S, -.004 * S), h(.138, .084 * S, -.012 * S), h(.170, .076 * S, -.004 * S)], .0052 * S, .0024 * S); c.stroke([h(.118, .076 * S, -.020 * S), h(.150, .074 * S, -.024 * S), h(.182, .066 * S, -.014 * S)], .0050 * S, -.0024 * S)
    c.stroke([h(.395, .046 * S, -.004 * S), h(.42, .049 * S, -.018 * S), h(.45, .044 * S, -.026 * S)], .008 * S, .0024 * S); c.stroke([h(.36, .044 * S, -.030 * S), h(.39, .048 * S, -.034 * S)], .008 * S, -.0025 * S)


EYE = head_at(.140, .0690, .012); EYE_R = .0215; X = .110
EAR = [(.034, 1.396, .688), (.047, 1.440, .688), (.062, 1.508, .686), (.080, 1.588, .681), (.095, 1.660, .675)], [(0, .024), (.12, .030), (.30, .047), (.50, .0535), (.72, .044), (.90, .022), (1, .004)], [(0, .026), (.2, .030), (.5, .024), (.8, .012), (1, .002)], [(.45, .05, 1), (.25, 0, 1)]


def donkey():
    c = Clay(); M = lambda z, y, o: ((0, y, z), (0, 1, 0), (1, 0, 0), ring_mid([(a, b - y) for a, b in o])); h = lambda s, x, u: tuple(head_at(s, x, u))
    c.tube([
        M(-.595, .90, [(0, 1), (0.026, 0.99), (0.052, 0.945), (0.0609, 0.89), (0.0462, 0.8267), (0, 0.7928)]),
        M(-.54, .88, [(0, 1.044), (0.034, 1.032), (0.086, 0.985), (0.112, 0.9), (0.0945, 0.7928), (0, 0.7345)]),
        M(-.45, .87, [(0, 1.068), (0.04, 1.054), (0.112, 1.004), (0.152, 0.9), (0.147, 0.7685), (0.0794, 0.6895), (0, 0.669)]),
        M(-.34, .86, [(0, 1.072), (0.04, 1.056), (0.118, 1.004), (0.172, 0.9), (0.1764, 0.7167), (0.1014, 0.5838), (0, 0.557)]),
        M(-.20, .85, [(0, 1.056), (0.038, 1.038), (0.112, 0.99), (0.1932, 0.88), (0.2079, 0.7167), (0.1345, 0.55), (0, 0.513)]),
        M(-.02, .85, [(0, 1.045), (0.036, 1.026), (0.106, 0.978), (0.1974, 0.87), (0.2163, 0.7007), (0.1433, 0.533), (0, 0.495)]),
        M(.13, .85, [(0, 1.056), (0.033, 1.034), (0.096, 0.978), (0.1785, 0.87), (0.1953, 0.7167), (0.1279, 0.54), (0, 0.505)]),
        M(.25, .86, [(0, 1.074), (0.028, 1.052), (0.076, 0.98), (0.1491, 0.87), (0.1659, 0.7167), (0.108, 0.555), (0, 0.523)]),
        M(.36, .86, [(0, 1.058), (0.026, 1.036), (0.066, 0.965), (0.1302, 0.86), (0.1449, 0.7442), (0.0926, 0.6374), (0, 0.608)]),
        M(.44, .85, [(0, 0.985), (0.026, 0.966), (0.058, 0.905), (0.0966, 0.83), (0.1008, 0.75), (0.0573, 0.694), (0, 0.676)]),
        M(.500, .82, [(0, 0.9), (0.0231, 0.886), (0.0462, 0.84), (0.063, 0.79), (0.0567, 0.735), (0.0309, 0.708), (0, 0.7)])], .05, (.040, .040), (0, 0, 1))
    N = lambda y, z, d, o: ((0, y, z), unit((0, d[1], -d[0])), (1, 0, 0), ring_mid(o))
    c.tube([
        N(.90, .30, (.70, 1), [(0, .2244), (.0242, .204), (.0616, .1224), (.099, .0102), (.1012, -.11), (.055, -.198), (0, -.2255)]),
        N(1.00, .41, (.82, 1), [(0, .1836), (.0242, .1673), (.055, .102), (.0814, .0102), (.0814, -.088), (.044, -.165), (0, -.187)]),
        N(1.11, .51, (.95, 1), [(0, .153), (.0242, .1387), (.0506, .0816), (.0693, .0102), (.0682, -.0715), (.0374, -.1342), (0, -.1518)]),
        N(1.22, .60, (1.05, 1), [(0, .1285), (.0264, .1163), (.0506, .0663), (.0638, .0102), (.0616, -.055), (.0352, -.11), (0, -.1243)]),
        N(1.31, .672, (1.1, 1), [(0, .1), (.0308, .0898), (.055, .051), (.0638, .0051), (.0572, -.0495), (.033, -.0946), (0, -.1056)])], .055, (.05, .045))
    H = lambda s, o: (HP + HD * s * LONG, HU, (1, 0, 0), ring_mid(o))
    c.tube([
        H(.000, [(0, .0474), (.0392, .0433), (.0632, .0206), (.0632, -.0224), (.048, -.0762), (0, -.0986)]),
        H(.070, [(0, .0587), (.048, .0546), (.0763, .0309), (.0719, -.0234), (.0589, -.1381), (0, -.1755)]),
        H(.140, [(0, .0577), (.0501, .0536), (.0785, .0247), (.0676, -.0351), (.0589, -.1498), (0, -.1872)]),
        H(.210, [(0, .0515), (.0392, .0474), (.0632, .0144), (.0578, -.0351), (.0491, -.124), (0, -.1568)]),
        H(.280, [(0, .0453), (.0283, .0412), (.0491, .0082), (.0491, -.0351), (.0382, -.0936), (0, -.1158)]),
        H(.345, [(0, .0412), (.0273, .0371), (.0447, .0062), (.0469, -.0291), (.0338, -.0672), (0, -.0829)]),
        H(.405, [(0, .0381), (.0316, .033), (.0501, .0041), (.0512, -.0269), (.0349, -.0627), (0, -.0762)]),
        H(.446, [(0, .034), (.036, .0288), (.0545, .0021), (.0534, -.0291), (.036, -.065), (0, -.075)]),
        H(.472, [(0, .0206), (.0316, .0165), (.0469, -.0056), (.0447, -.0314), (.0283, -.056), (0, -.0638)])], .03, (.045, .022))
    face(c, h, 1., EYE, EYE_R)
    c.blob((.050, .95, -.555), (.056, .92, -.570), .034, .028, k=.06); c.blob((.112, .90, -.44), (.118, .72, -.385), .058, .050, flat=(1, 0, 0), q=.6, k=.07); c.blob((0, 1.062, .22), (0, 1.060, .30), .026, .024, k=.06)
    T = [(0, 1.010, -.555, .028), (0, .990, -.600, .027), (0, .92, -.635, .021), (0, .82, -.655, .0165), (0, .70, -.662, .0130), (0, .58, -.661, .0100)]
    for a, b in zip(T, T[1:]): c.blob(a[:3], b[:3], a[3], b[3], k=.016)
    legs(c, [(.072, .99, .28, .0734, .0787, .0315, .0315), (.1, .87, .3, .0997, .1049, .0462, .0441), (.112, .76, .316, .0929, .0972, .0518, .0454), (.114, .67, .331, .0682, .0749, .047, .0425), (.113, .58, .339, .0536, .0581, .041, .0376), (.112, .49, .343, .0422, .0433, .0331, .0308), (.112, .43, .346, .0399, .0353, .0342, .0319), (.112, .388, .349, .0422, .0353, .0388, .0365), (.112, .35, .347, .0365, .0331, .0342, .0319), (.112, .3, .343, .0279, .0319, .0256, .0245), (.112, .22, .341, .0256, .0313, .0234, .0222), (.112, .16, .34, .0262, .0331, .0245, .0234), (.112, .125, .341, .0319, .0376, .0313, .0302), (.112, .095, .347, .0285, .0331, .0285, .0274), (.112, .062, .357, .0319, .0319, .0331, .0319)], .05, (.05, .01))
    legs(c, [(.045, .99, -.455, .0682, .0734, .0315, .0315), (.074, .92, -.452, .1259, .1238, .0462, .0483), (.092, .82, -.435, .1603, .1561, .0548, .057), (.103, .73, -.42, .1683, .1617, .0546, .0524), (.108, .65, -.417, .1464, .1329, .0484, .0451), (.109, .58, -.44, .106, .0923, .0399, .0365), (.108, .53, -.474, .0741, .0718, .0331, .0308), (.108, .49, -.506, .0524, .065, .0319, .0296), (.108, .455, -.527, .0445, .0536, .0353, .0331), (.108, .42, -.531, .0388, .0433, .0331, .0308), (.108, .37, -.525, .0319, .0365, .0285, .0274), (.108, .28, -.513, .0285, .0342, .0251, .0239), (.108, .18, -.5, .0279, .0348, .0245, .0234), (.108, .125, -.494, .0331, .0388, .0319, .0308), (.108, .095, -.488, .0291, .0336, .0291, .0279), (.108, .062, -.478, .0319, .0319, .0331, .0319)], .055, (.05, .01))
    c.blob((.108, .540, -.540), (.108, .480, -.562), .0140, .0170, flat=(1, 0, 0), q=.85, k=.035); hoof(c, .112, .366, 1.); hoof(c, .108, -.468, .98)
    # What shows through the wool
    for j in range(6): z = .06 - j * .055; c.stroke([(.165, .97, z), (.195, .86, z - .024), (.205, .74, z - .045)], .025, .0016)
    c.stroke([(.055, 1.02, .165), (.120, .93, .175), (.165, .80, .205)], .040, -.007); c.stroke([(.060, 1.01, .300), (.110, .90, .345), (.128, .79, .385)], .038, .007); c.stroke([(.172, .93, -.245), (.186, .82, -.235)], .055, -.013); c.stroke([(.200, .70, -.18), (.160, .695, -.30)], .030, .008); c.stroke([(.120, .80, .43), (.128, .72, .37)], .035, .006)
    c.stroke([(.062, .86, .50), (.060, .98, .55), (.056, 1.10, .625), (.052, 1.20, .69)], .024, -.005); lines(c, h, 1.)
    for x, z in ((.112, .341), (.108, -.508)): c.stroke([(x + .02, .29, z - .014), (x + .02, .17, z - .012)], .007, -.0028); c.stroke([(x - .030, .068, z + .010), (x, .070, z + .055), (x + .030, .068, z + .010)], .006, .0014, ends=False)
    return c


# ---- What bake.py asks for ------------------------------------------------------------------------------------

NAME = 'donkey'; VOXEL = .0023; TRIS = (8000, 1900); PICTURE = 2048; MARGIN = .0035; BOX = ((0, -.02, -.72), (.30, 1.50, 1.10)); build = donkey; SOFT = .020; SMOOTH = 14; FIXED = {2: 'el'}; EYES = [EYE.tolist(), EYE_R]; HOOF = .056; TOP = 1.0  # TOP: size beside a grown one, for where the patches lie
_l = lambda n, x, y, z, up: {n[0] + s + n[1:]: [up if up == 'body' else up[0] + s + up[1:], [x * q, y, z]] for s, q in (('l', 1), ('r', -1))}
BONES = {'body': [None, [0, .86, 0]], 'neck': ['body', [0, .92, .34]], 'neck2': ['neck', [0, 1.12, .52]], 'head': ['neck2', [0, 1.32, .685]], 'jaw': ['head', [0, 1.215, .775]], 'el': ['head', [.045, 1.405, .69]], 'er': ['head', [-.045, 1.405, .69]], 'tail': ['body', [0, 1.02, -.565]], 'tail2': ['tail', [0, .70, -.66]],
    **_l('f', .112, .80, .33, 'body'), **_l('f2', .112, .385, .345, 'f'), **_l('f3', .112, .122, .342, 'f2'), **_l('b', .10, .82, -.40, 'body'), **_l('b1', .108, .655, -.385, 'b'), **_l('b2', .108, .45, -.535, 'b1'), **_l('b3', .108, .122, -.494, 'b2')}
REACH = [('body', (0, .83, .20), (0, .83, -.30), .185), ('body', (0, .98, .28), (0, .99, -.50), .070), ('body', (0, .80, .38), (0, .78, .42), .095), ('body', (.02, .93, -.50), (.02, .93, -.52), .07), ('neck', (0, .97, .38), (0, 1.09, .49), .105), ('neck2', (0, 1.14, .54), (0, 1.26, .635), .085), ('head', (0, 1.345, .72), (0, 1.13, .955), .055), ('head', (0, 1.395, .70), (0, 1.395, .70), .04), ('head', (.02, 1.27, .735), (.02, 1.27, .735), .05), ('jaw', (0, 1.105, .905), (0, 1.055, .975), .022), ('tail', (0, .99, -.60), (0, .72, -.661), .016), ('tail2', (0, .68, -.662), (0, .56, -.661), .012),
    ('fl', (.110, .80, .32), (.112, .50, .342), .046), ('fl', (.112, .50, .342), (.112, .41, .347), .033), ('fl2', (.112, .365, .348), (.112, .145, .341), .025), ('fl3', (.112, .100, .346), (.112, .01, .37), .031), ('bl', (.090, .85, -.43), (.105, .70, -.415), .085), ('bl1', (.108, .63, -.42), (.108, .48, -.515), .050), ('bl2', (.108, .43, -.530), (.108, .145, -.497), .026), ('bl3', (.108, .100, -.489), (.108, .01, -.465), .031)]


def rig_more(P, w):
    """Lower jaw: everything of the head below the mouth, softer toward the cheek."""
    q = P - HP; s = (q @ HD) / LONG; u = q @ HU; n = list(BONES); h, j = n.index('head'), n.index('jaw'); k = step(-.0365 * TOP, -.0395 * TOP, u + (s < .385) * (.385 - s) * .25) * step(.27, .38, s) * (P[:, 2] > HP[2]); t = w[:, h] + w[:, j]; w[:, j] = t * k; w[:, h] = t * (1 - k); return w


def parts(): return [(2, *leaf(*EAR, thick=.007))]
def dense(p): e = np.linalg.norm(p - EYE, axis=1); s = ((p - HP) @ HD) / LONG; return np.clip(np.maximum.reduce([step(.12 * TOP, .035, e), .9 * step(.36, .42, s) * (p[:, 2] > HP[2]), .5 * step(HP[2] - .06, HP[2] + .02, p[:, 2]), .6 * step(.14 * TOP, .09 * TOP, p[:, 1]), .3 * step(.55 * TOP, .45 * TOP, p[:, 1])]), 0, 1)
def zoom(p): c = HP + HD * .2; q = c + (p - c) * (1 + .45 * step(.34, .20, np.linalg.norm(p - c, axis=1)))[:, None]; f = p[:, 1] < .2; q[f] = p[f]; return q


def flow(P, N, w, part, info):
    b = lambda *n: sum(w[:, i] for i, k in enumerate(BONES) if k in n)[:, None]; y, z = P[:, 1] / TOP, P[:, 2]; leg = np.clip(b('fl2', 'fl3', 'bl2', 'bl3', 'tail', 'tail2') + (b('fl', 'bl', 'bl1') * step(.80, .58, y)[:, None]), 0, 1); k = np.zeros_like(P); k[:] = (0, -.62, -.78); k = mix(k, np.array([0., -.85, -.45]), step(.20, .42, z)); k = mix(k, np.array([0., -1., .0]), leg[:, 0]); k = mix(k, np.array([0., -.55, .55]) + 0, step(.35, .75, b('head', 'jaw')[:, 0]))
    f = (b('head', 'jaw')[:, 0] > .5) & (part == 0); s = ((P - HP) @ HD) / LONG; out = P[f] - EYE; out[:, 0] = np.abs(out[:, 0]); k[f] += np.stack([np.sign(P[f, 0] + 1e-9) * .5 * step(.30, .1, s[f]), -.55 * step(.35, .05, s[f]), 0 * s[f]], 1)  # on the cheeks it falls outward and down
    e = np.array(EAR[0]); k[part == 2] = e[-1] - e[0]; return k


def spots(p, part):
    """Where there is no hair: the rims of eyes, nostrils and lips."""
    q = p - HP; s = (q @ HD) / LONG; u = q @ HU; one = part == 0; w = p - EYE; e = step(EYE_R * 1.04, EYE_R * .84, np.sqrt((w[:, 0] - EYE_R * .55) ** 2 + ((w @ HU + EYE_R * .08) * 1.75) ** 2 + ((w @ HD) * .95) ** 2)) * one; a, b = head_at(.426, .049 * TOP, .020 * TOP), head_at(.456, .043 * TOP, -.008 * TOP); t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); hole = step(.0135 * TOP, .0095 * TOP, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1) + .004 * (1 - t) * TOP) * one
    mouth = step(.0036, .0010, np.abs(u + .0385 * TOP)) * step(.355, .372, s) * one * (p[:, 2] > HP[2]); return e, hole, mouth, s, u


def claws(p, part): return step(HOOF, HOOF - .006, p[:, 1] + .006 * noises(p, 50, 9)) * (part == 0)


SHAG = 1.; FLUFF = 0.
def height(c):  # noqa: E302
    """Hair in clumps that lie over each other, short on the face below the eyes and on the lower legs."""
    p, d, k, i = c['p'], c['d'], c['part'], c['info']; e, hole, mouth, s, u = spots(p, k); hoofs = claws(p, k); skin = np.clip(e + hole + mouth + hoofs, 0, 1); one = np.ones(len(p), np.float32); face_ = (p[:, 2] > HP[2] - .02) * (k == 0); short = np.clip(face_ * step(.20, .32, s) + step(.50 * TOP, .34 * TOP, p[:, 1]) * .8 + (k == 2) * .6, 0, 1).astype(np.float32); muzzle = face_ * step(.30, .345, s)
    fine = combed(p, d, .0013 * one, .015 * one, .7, 1, 14); lock_ = combed(p, d, .0050 * one, .034 * one, 1.0, 2, 12); wave = combed(p, d, .020 * one, .070 * one, 1.2, 3, 10); t = tufts(p, d, (.030 - .014 * short) * TOP ** .5 * one, 1.5, 21); t2 = tufts(p, d, (.013 - .005 * short) * one, 1.7, 22)
    al = p @ unit((0, -.62, -.78)); ridge = noises(np.stack([p[:, 0] * .35, (p @ unit((0, .78, -.62))) * .30, al], 1) + ((wave - .5) * .02)[:, None], 27, 24) ** 1.3; t = mix(t, ridge, .62 + .3 * step(.4, .7, noises(p, 7, 25))); h = .00060 * fine + .0011 * lock_ * (1 - .5 * short) + (.0034 * wave + .0060 * t * SHAG + .0020 * t2) * (1 - .75 * short); h = mix(h, .00030 * fine + .0006 * lock_ + .0004 * noises(p, 300, 36), muzzle)
    ring = .0006 * noises(np.stack([p[:, 0] * .12, p[:, 1], p[:, 2] * .12], 1), 260, 33) + .0003 * noises(np.stack([p[:, 0], p[:, 1] * .15, p[:, 2]], 1), 700, 34); h = h * (1 - skin) + hoofs * ring + (e + hole) * .0003 * noises(p, 420, 31); c['tufts'] = t, t2, fine, lock_, muzzle, short, wave; return h.astype(np.float32)


def paint(c):
    """Red: how pale, green: how dark it is there, blue: lighter and darker hairs, or the gray of bare skin and hoof. The coats themselves are in photo/beasts.js."""
    p, k, i = c['p'], c['part'], c['info']; H = height(c); t, t2, fine, lock_, muzzle, short, wave = c['tufts']; e, hole, mouth, s, u = spots(p, k); hoofs = claws(p, k); n1, n2, n3 = noises(p, 9 / TOP, 41), noises(p, 34, 42), noises(p, 120, 43); q = p / TOP; ax = np.abs(p[:, 0]); N = c['n']; body = k == 0; rag = (lock_ - .5) * .03 + (n2 - .5) * .035
    hair = np.clip(.5 + (fine - .5) * .55 + (lock_ - .5) * .40 + ((t - .45) * .62 * SHAG + (wave - .5) * .35 + (t2 - .45) * .16) * (1 - .8 * short), 0, 1); tone = np.clip(.42 + .16 * n1 + .10 * n2 + .12 * (lock_ - .5) + .10 * (t - .45), 0, 1); face_ = (p[:, 2] > HP[2] - .02) & body & (p[:, 1] > HP[1] - .45 * TOP)
    # Pale: muzzle, rings round the eyes, throat, belly, the inside of the legs, the inside of the ears
    edge = MUZZLE + .035 * step(.0, .05, ax) * (u > -.02); pm = step(edge - .010, edge + .014, s + rag * .5) * face_; r = (p - EYE); ring = np.sqrt((r[:, 0] * .8) ** 2 + ((r @ HD) * .92 - .006 * TOP) ** 2 + ((r @ HU) * 1.25 + .008 * TOP) ** 2); pe = np.maximum(step(.040 * TOP, .018 * TOP, ring + rag * .7) * step(.004, -.012, r @ HU) * .62, step(.034 * TOP, .022 * TOP, ring + rag * .4) * .26) * face_; under = step(-.05 * TOP, -.10 * TOP, u) * face_ * step(.10, .25, s) * .6
    low = np.clip(-N[:, 1], 0, 1); belly = step(.30, .75, low + rag * 4 + step(.70, .62, q[:, 1]) * .35) * step(.76, .68, q[:, 1]) * body * ~face_ * step(.50, .56, q[:, 1]); inner = step(.15, .75, -N[:, 0] * np.sign(p[:, 0] + 1e-9) + rag * 3) * step(.80, .66, q[:, 1]) * step(.11, .20, q[:, 1]) * step(.03, .06, ax) * body; pale = np.clip(np.maximum.reduce([pm, pe, under, belly, inner * .85]), 0, 1)
    # Dark: the line along the back (the cross over the shoulders is different on each, so beasts.js draws it), the root of the mane, the tail, bands above the hoofs
    top = step(.45, .85, N[:, 1]); line = step(.024, .010, ax + rag * .4) * top * step(.98, 1.02, q[:, 1]) * (p[:, 2] < .30 * TOP); tail = step(.80, .66, q[:, 1]) * (p[:, 2] < -.60 * TOP); band = step(.13, .075, q[:, 1] + rag) * .6 * body
    crest = step(.022, .008, ax) * (p[:, 2] > .27 * TOP) * ~face_ * step(.0, .3, N[:, 1]) * .7; brow = face_ * step(.062, .030, ax + rag * .5) * step(-.015, .010, u) * step(.02, .16, s) * .55; dark = np.clip(np.maximum.reduce([line * .9, tail, band, crest, brow]), 0, 1)
    ear = k == 2; v = i[:, 0]; a = np.abs(i[:, 1]); inside = ear * i[:, 2]; pale = np.where(ear, np.clip(inside * step(.95, .6, a + rag) * step(.98, .80, v) * .95, 0, 1), pale); dark = np.where(ear, np.clip(np.maximum(step(.80, .97, a + rag * 2) * .75, step(.72, .92, v + rag * 2)), 0, 1), dark); shade = np.where(ear, np.where(i[:, 2] > .5, .40 + .60 * a ** 2, 1), 1)
    grow = noises(np.stack([p[:, 0], p[:, 1] * .12, p[:, 2]], 1), 420, 53); nail = np.clip(.15 + .20 * grow + .10 * n2 + .12 * step(.03, 0, p[:, 1]), 0, 1); snout = pm * step(edge + .045, edge + .13, s) * .5; tone = np.where(muzzle > .5, np.clip(.50 + .16 * (n3 - .5) + .14 * (fine - .5) - .20 * snout * noises(p, 60, 61) * 1.6, 0, 1), tone)
    bare = np.clip(e + hole + mouth + hoofs, 0, 1); tone = mix(tone, .016 * np.ones(len(p)), step(0, .12, e)); tone = mix(tone, .020 * np.ones(len(p)), step(0, .25, hole)); tone = mix(tone, .055 * np.ones(len(p)), step(0, .4, mouth)); tone = mix(tone, nail, step(0, .12, hoofs));
    return H, np.concatenate([np.clip(np.stack([pale, dark, tone], 1), 0, 1) ** (1 / 2.2), (1 - bare)[:, None]], 1), np.stack([hair * np.where(ear, .6 + .4 * shade, 1), shade], 1)


MUZZLE = .315


def fur(P, N, w, part, info):
    e, hole, mouth, s, u = spots(P, part); hd = (P[:, 2] > HP[2] - .02) & (part == 0) & (P[:, 1] > HP[1] - .45 * TOP); q = P[:, 1] / TOP; l = np.full(len(P), .0150); l *= 1 - (.65 - .40 * FLUFF) * step(.52, .34, q) * ~hd; l = np.where(hd, .0125 - .0098 * step(.18, .32, s) + .006 * step(.05, -.02, s) * step(.05, .02, np.abs(P[:, 0])), l); l += .008 * step(-.3, -.9, N[:, 1]) * step(.76, .66, q) * step(.52, .60, q) * ~hd; l *= 1 - step(.0, .5, e + hole + mouth + step(HOOF + .010, HOOF, P[:, 1])); l[part == 2] = .0095; l[(part == 0) & (np.linalg.norm(P - EYE, axis=1) < EYE_R * 1.35)] = 0; l[(part == 0) & (np.abs(u + .0385 * TOP) < .006) & (s > .35) & hd] = 0; return l * GROW


GROW = 1.
CREST = [(0, 1.060, .235), (0, 1.095, .290), (0, 1.165, .365), (0, 1.245, .440), (0, 1.320, .520), (0, 1.385, .600), (0, 1.425, .670)]


def lashes(H, r):
    n = unit((1, .10, .22)); R = np.random.default_rng(3)
    for t in np.linspace(-1, .95, 26): t += R.normal(0, .03); b = EYE + n * r * .90 + HD * (r * .85 * t) + HU * (r * .50 * (1 - t * t) + .001); l = r * R.uniform(.55, 1.05); d = unit(n * .9 + HU * .10 + HD * (t * .35 + .15) + R.normal(0, .12, 3)); H.append(lock([b, b + d * l * .5 + HU * l * .04, b + d * l - HU * l * .22], .00050, HU, .10, 'head', 5))


def locks(seed=7, many=430, long=.066, tuft=(.70, .30)):
    """Mane, forelock, the tuft of the tail, lashes, and the long pale hair in the ears. tone above 1.5 means pale."""
    from clay import spline
    R = np.random.default_rng(seed); L = []; C = spline(CREST, 60); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    for i in range(many):
        j = R.uniform(0, 58.9); a = int(j); C0 = C[a] + (C[a + 1] - C[a]) * (j - a); up = unit(np.cross((1, 0, 0), T[a]) * -1); up = up if up[1] > 0 else -up; s = R.normal(0, .20); l = long * R.uniform(.72, 1.10) * (.55 + .45 * np.sin(np.pi * min(1, j / 59 * .85 + .12))); d = unit(up + np.array([s, 0, 0]) + T[a] * R.normal(.12, .15)); b = C0 + np.array([R.normal(0, .006), 0, 0]) - up * .016; L.append(lock([b, b + d * l * .5, b + d * l + np.array([s * .25, -abs(s) * .15, 0]) * l + T[a] * l * .1], R.uniform(.0028, .0058) * TOP ** .5, (np.sign(s) or 1, 0, .15), R.uniform(.55, 1.05), None, 5))
    for i in range(int(many * .11)): b = np.array([R.normal(0, .012), 0, 0]) + HP + HU * .046 + HD * R.uniform(-.02, .03); d = unit((R.normal(0, .5), .35, 1.)); l = long * R.uniform(.7, 1.3); L.append(lock([b, b + d * l * .4 + [0, .010, 0], b + d * l * .8 + [0, -.002, 0], b + d * l + [0, -.018, 0]], R.uniform(.0025, .0055), (0, 1, .5), R.uniform(.55, 1.05), 'head', 6))
    y1, y0 = tuft; tz = np.array([REACH[10][2][2]])[0]
    for i in range(80): a = R.uniform(0, 2 * np.pi); y = R.uniform(y1 - .16 * TOP, y1 + .04); o = np.array([np.cos(a), 0, np.sin(a)]); q = y0 + R.uniform(0, .10) * TOP + (i % 3 == 0) * .06; r = R.uniform(.4, 1.) * TOP; L.append(lock([np.array([0, y, tz]) + o * .007, np.array([0, y - (y - q) * .35, tz]) + o * .020 * r, np.array([0, y - (y - q) * .7, tz + .003]) + o * .025 * r, np.array([0, q, tz + .005]) + o * .014 * r], R.uniform(.005, .010), o, R.uniform(.45, 1.), 'tail2'))
    H = []; lashes(H, EYE_R); E = np.array(EAR[0]); C = spline(E, 24); W = np.interp(np.linspace(0, 1, 24), *zip(*EAR[1]))
    for i in range(190):
        j = int(1 + 18 * R.uniform() ** 1.3); q = R.uniform(-.88, .88) if i % 3 else R.choice([-1, 1]) * R.uniform(.80, .96); t = unit(E[-1] - E[0]); side = unit(np.cross(t, (.3, 0, 1))); out = np.array([.15, 0, 1.]); b = C[j] + side * q * W[j] - out * W[j] * .55 * (1 - q * q) + out * .003; l = .060 * TOP * R.uniform(.4, 1.25); d = unit(t * R.uniform(.5, 1.1) * (1 if j > 4 else R.choice([-.9, .8])) - side * q * R.uniform(.1, .7) + out * R.uniform(.12, .40) + R.normal(0, .12, 3)); H.append(lock([b, b + d * l * .5 + out * l * .10, b + unit(d + t * .5) * l + R.normal(0, .10, 3) * l], .0030 * TOP ** .5 * R.uniform(.7, 1.4), out + R.normal(0, .25, 3), R.uniform(1.60, 1.95), 'el', 5))
    return L + mirrored(H)


def extras(kind): e, l = ball(EYE, EYE_R), leaf(*EAR, thick=.007); return [(e[0], outward(e[0], e[1]), (.02, .012, .008), .08), (l[0], outward(l[0], l[1]), (.42, .36, .32), .6)]


VIEWS = {'donkey': {'side': ((5.2, .95, .1), (0, .78, .15), 23), 'photo': ((-2.6, 1.6, 3.4), (.0, .75, .15), 24), 'head': ((-.95, 1.55, 1.75), (0, 1.24, .87), 20), 'back': ((1.8, 1.4, -3.8), (0, .72, 0), 22)}}
