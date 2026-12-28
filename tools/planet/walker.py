"""The animal of the small world, that carries a cat: long legs with soft pads, a broad back on which moss grows, a wide calm face, ears like long leaves. 1.33 m at the withers, 1.9 m at the ears.
No such animal exists. What it is made of does: the build of okapis and guanacos, the pads of camels, the soft lips of tapirs, and sloths, in whose hair green things really grow.
<python with Blender> walker.py <out folder> <work folder> [-g: no pictures]. It uses the clay, the hair and the oven of tools/animals."""
import os, sys
sys.path[:0] = [os.path.dirname(os.path.abspath(__file__)), os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'animals')]
import numpy as np
from clay import Clay, leaf, ring_leg, ring_mid, unit
from coat import combed, lock, mix, noises, step, tufts

HP, HD, HU = np.array([0, 1.755, .985]), unit((0, -.30, .954)), unit((0, .954, .30))
def head_at(s, x, u): return HP + HD * s + HU * u + np.array([x, 0, 0])  # noqa: E302


EYE = head_at(.152, .0905, .004); EYE_R = .0390; LOOK = unit((1, .07, 1.12))  # where the eye looks at rest
EAR = [(.082, 1.775, 1.005), (.132, 1.828, .985), (.202, 1.866, .945), (.284, 1.856, .905), (.350, 1.792, .880)], [(0, .020), (.12, .031), (.32, .050), (.55, .053), (.78, .038), (.93, .017), (1, .003)], [(0, .026), (.2, .028), (.5, .020), (.8, .012), (1, .002)], [(.05, -.25, 1), (.10, -.30, 1)]
LIPS = lambda s: -.0640 + .0190 * step(.275, .185, s)  # the line of the mouth turns up at its corners
FOOT = (.186, .462), (.174, -.512)  # the middle of the pads, front and back


def legs(c, S, k, cap): c.tube([((x, y, z), (0, 0, 1), (1, 0, 0), ring_leg(f, b, o, i)) for x, y, z, f, b, o, i in S], k, cap, (0, -1, 0))


def pad(c, x, z, s):
    """A broad soft foot with three short toes, made for moss and mud."""
    c.blob((x, .058, z - .030), (x, .040, z + .012), .054 * s, .060 * s, flat=(0, 1, 0), q=.80, k=.030); c.blob((x, .034, z - .046), (x, .032, z - .040), .048 * s, .048 * s, flat=(0, 1, 0), q=.72, k=.020)
    for q in (-1, 0, 1): d = unit((q * .42, 0, 1)); a = np.array([x + q * .031 * s, .038, z + .014]); b = a + d * (.062 - .010 * abs(q)) * s; b[1] = .0265; c.blob(tuple(a), tuple(b), .0345 * s, .0265 * s, k=.012)
    c.blob((x, -.040, z - .1), (x, -.040, z + .1), .22, flat=(0, 1, 0), q=.185, k=.010, cut=True)


def walker():
    c = Clay(); M = lambda z, y, o: ((0, y, z), (0, 1, 0), (1, 0, 0), ring_mid([(a, b - y) for a, b in o])); h = lambda s, x, u: tuple(head_at(s, x, u))
    c.tube([
        M(-.745, 1.05, [(0, 1.165), (.042, 1.155), (.078, 1.105), (.082, 1.040), (.060, 0.980), (0, 0.960)]),
        M(-.670, 1.05, [(0, 1.282), (.065, 1.271), (.138, 1.190), (.155, 1.060), (.115, 0.938), (0, 0.906)]),
        M(-.540, 1.05, [(0, 1.384), (.095, 1.375), (.195, 1.272), (.232, 1.100), (.182, 0.922), (0, 0.878)]),
        M(-.380, 1.05, [(0, 1.412), (.115, 1.403), (.236, 1.295), (.282, 1.110), (.232, 0.919), (.125, 0.857), (0, 0.839)]),
        M(-.200, 1.04, [(0, 1.330), (.120, 1.334), (.250, 1.286), (.308, 1.100), (.272, 0.916), (.145, 0.835), (0, 0.810)]),
        M(-.020, 1.03, [(0, 1.264), (.115, 1.276), (.250, 1.254), (.322, 1.090), (.292, 0.909), (.155, 0.813), (0, 0.785)]),
        M(.150, 1.03, [(0, 1.288), (.110, 1.296), (.242, 1.266), (.318, 1.090), (.290, 0.909), (.155, 0.805), (0, 0.775)]),
        M(.320, 1.04, [(0, 1.394), (.100, 1.388), (.215, 1.298), (.285, 1.100), (.265, 0.916), (.150, 0.813), (0, 0.783)]),
        M(.460, 1.05, [(0, 1.430), (.085, 1.418), (.178, 1.295), (.232, 1.100), (.215, 0.928), (.125, 0.845), (0, 0.815)]),
        M(.580, 1.05, [(0, 1.335), (.068, 1.320), (.135, 1.225), (.172, 1.080), (.155, 0.944), (.090, 0.894), (0, 0.881)]),
        M(.660, 1.04, [(0, 1.200), (.050, 1.190), (.095, 1.120), (.108, 1.04), (.086, .965), (0, .940)])], .07, (.050, .050), (0, 0, 1))
    N = lambda y, z, d, o: ((0, y, z), unit((0, d[1], -d[0])), (1, 0, 0), ring_mid(o))
    c.tube([
        N(1.10, .460, (.62, 1), [(0, .262), (.045, .246), (.125, .145), (.185, .0), (.175, -.135), (.100, -.240), (0, -.265)]),
        N(1.21, .600, (.85, 1), [(0, .200), (.040, .185), (.098, .105), (.140, .0), (.134, -.110), (.080, -.190), (0, -.212)]),
        N(1.34, .730, (1.1, 1), [(0, .157), (.035, .146), (.078, .082), (.108, .0), (.104, -.088), (.062, -.150), (0, -.168)]),
        N(1.475, .835, (1.35, 1), [(0, .132), (.032, .122), (.068, .067), (.092, .0), (.088, -.074), (.052, -.124), (0, -.140)]),
        N(1.60, .915, (1.35, 1), [(0, .121), (.036, .111), (.070, .058), (.090, .0), (.084, -.068), (.048, -.112), (0, -.126)]),
        N(1.69, .975, (1.1, 1), [(0, .106), (.044, .097), (.078, .049), (.093, .0), (.082, -.060), (.046, -.100), (0, -.110)])], .075, (.05, .05))
    H = lambda s, o: (HP + HD * s, HU, (1, 0, 0), ring_mid(o))
    c.tube([
        H(-.010, [(0, .062), (.052, .056), (.086, .022), (.088, -.035), (.066, -.100), (0, -.122)]),
        H(.050, [(0, .088), (.066, .079), (.108, .034), (.110, -.034), (.088, -.124), (0, -.150)]),
        H(.115, [(0, .091), (.070, .081), (.114, .036), (.116, -.042), (.094, -.134), (0, -.160)]),
        H(.180, [(0, .074), (.056, .066), (.090, .024), (.100, -.046), (.084, -.122), (0, -.144)]),
        H(.235, [(0, .054), (.047, .046), (.071, .008), (.083, -.046), (.070, -.106), (0, -.126)]),
        H(.285, [(0, .044), (.046, .036), (.067, .000), (.076, -.046), (.062, -.096), (0, -.112)]),
        H(.325, [(0, .034), (.045, .026), (.064, -.008), (.070, -.047), (.054, -.088), (0, -.102)]),
        H(.355, [(0, .012), (.034, .005), (.049, -.020), (.052, -.050), (.038, -.076), (0, -.085)])], .035, (.050, .030))
    # Brow, cheeks, and the eye in its socket
    n = LOOK; E = np.array(EYE); r = EYE_R; side = -unit(np.cross(HU, n)); c.blob(h(.070, .072, .042), h(.160, .066, .044), .026, .016, k=.034); c.blob(h(.095, .080, -.070), h(.195, .068, -.080), .052, .034, flat=(1, 0, 0), q=.60, k=.05); c.blob(tuple(E - n * .007), r=r * 1.16, k=.022); o = E + n * r * .93
    for g, q, f in ((-.98, .20, .8), (-.60, .54, .80), (-.02, .70, .80), (.54, .57, .80), (.97, .21, .8)): g *= r; e = o + side * g - HU * (abs(g) * .10 - r * .06) - n * .014; c.blob(tuple(e), tuple(e + n * .036), r * q, flat=HU, q=f, k=.0040, cut=True)
    # A small soft nose, nostrils that can close, a broad upper lip, and the mouth
    c.blob(h(.318, .000, .015), h(.350, .000, -.002), .024, .021, k=.028); c.blob(h(.312, .032, -.030), h(.338, .028, -.034), .034, .029, k=.030); c.blob(h(.342, .0165, .0120), h(.366, .0215, .0010), .0062, .0078, k=.007, cut=True)
    c.stroke([h(.373, .000, -.012), h(.374, .000, -.030), h(.370, .000, -.056)], .0050, -.0032, ends=False)
    c.blob(h(.235, 0, -.108), h(.318, 0, -.090), .034, .026, k=.030)
    for x in (0, .045, .085): c.blob(h(.262, x, LIPS(.262)), h(.400, x, LIPS(.4)), .034, .034, flat=tuple(HU), q=.075, k=.0016, cut=True)
    c.stroke([h(.290, .074, LIPS(.290)), h(.250, .080, LIPS(.250)), h(.215, .088, LIPS(.215)), h(.184, .096, LIPS(.184) + .004)], .0075, -.0052); c.stroke([h(.192, .100, -.062), h(.174, .102, -.046), h(.172, .102, -.030)], .014, .0016); c.stroke([h(.255, .080, -.046), h(.30, .074, -.044), h(.338, .058, -.044)], .016, .0026)
    # Lids and the folds round the eye
    at = lambda a, b: tuple(E + side * a * r + HU * b * r + n * r * .55)
    c.stroke([at(-1.38, .00), at(-.74, .94), at(.06, 1.20), at(.84, .86), at(1.38, .00)], .0070, .0036); c.stroke([at(-1.45, .30), at(-.70, 1.40), at(.10, 1.64), at(1.0, 1.18)], .0060, -.0020); c.stroke([at(-1.18, -.50), at(-.34, -1.10), at(.52, -1.02), at(1.20, -.42)], .0062, .0026); c.stroke([at(-1.0, -1.0), at(-.10, -1.52), at(.85, -1.25)], .0060, -.0012)
    # The tail
    T = [(0, 1.170, -.705, .040), (0, 1.140, -.775, .036), (0, 1.05, -.845, .029), (0, .93, -.885, .0225), (0, .80, -.902, .0180), (0, .66, -.908, .0140)]
    for a, b in zip(T, T[1:]): c.blob(a[:3], b[:3], a[3], b[3], k=.022)
    legs(c, [(.110, 1.10, .400, .110, .130, .050, .040), (.150, 1.00, .425, .128, .142, .064, .055), (.176, .89, .430, .108, .116, .064, .058), (.187, .78, .420, .082, .086, .055, .051), (.189, .67, .424, .061, .063, .046, .044), (.188, .57, .432, .049, .049, .040, .038), (.187, .49, .439, .046, .044, .042, .040), (.187, .44, .442, .050, .043, .045, .042), (.186, .385, .438, .041, .040, .038, .036), (.186, .30, .430, .033, .037, .031, .030), (.186, .20, .427, .033, .038, .031, .030), (.186, .135, .434, .039, .043, .037, .036), (.186, .090, .446, .045, .050, .046, .045), (.186, .060, .452, .048, .054, .052, .051)], .060, (.05, .012))
    legs(c, [(.085, 1.13, -.480, .130, .120, .050, .040), (.130, 1.03, -.490, .182, .165, .076, .064), (.158, .91, -.470, .172, .165, .080, .072), (.172, .80, -.455, .132, .130, .070, .064), (.177, .70, -.485, .092, .094, .056, .052), (.177, .61, -.532, .064, .070, .045, .043), (.176, .54, -.573, .051, .059, .040, .038), (.175, .485, -.600, .046, .056, .043, .041), (.175, .435, -.602, .043, .047, .040, .038), (.174, .34, -.580, .035, .038, .033, .032), (.174, .22, -.552, .034, .038, .032, .031), (.174, .140, -.540, .039, .043, .037, .036), (.174, .090, -.530, .045, .050, .046, .045), (.174, .060, -.523, .048, .054, .052, .051)], .065, (.05, .012))
    c.blob((.175, .560, -.612), (.175, .490, -.638), .0150, .0200, flat=(1, 0, 0), q=.85, k=.04); pad(c, FOOT[0][0], FOOT[0][1], 1.); pad(c, FOOT[1][0], FOOT[1][1], .97)
    # What shows through the coat: shoulder blade, ribs, haunch, the fold of the flank, the cords of the neck, tendons
    for j in range(6): z = .10 - j * .070; c.stroke([(.27, 1.13, z), (.295, 1.02, z - .024), (.280, .90, z - .050)], .030, .0022)
    c.stroke([(.115, 1.27, .300), (.200, 1.17, .330), (.240, 1.03, .390)], .050, .009); c.stroke([(.150, 1.25, .190), (.240, 1.14, .210), (.285, .98, .260)], .070, -.006); c.stroke([(.235, 1.17, -.270), (.262, 1.02, -.250), (.240, .89, -.230)], .085, -.009); c.stroke([(.255, .88, -.20), (.205, .86, -.33)], .038, .012); c.stroke([(.150, 1.25, -.450), (.225, 1.17, -.430)], .050, .010); c.stroke([(.198, 1.08, -.62), (.215, .95, -.58), (.210, .82, -.54)], .040, -.009)
    c.stroke([(.150, 1.02, .600), (.170, .92, .530)], .040, .007); c.stroke([(.130, 1.12, .690), (.115, 1.25, .790), (.098, 1.40, .880), (.084, 1.56, .950)], .028, -.0060); c.stroke([(.130, 1.22, .610), (.105, 1.36, .730), (.088, 1.50, .830), (.082, 1.62, .905)], .032, .0050)
    for j in range(4): c.stroke([(0, .90 + j * .055, .735 + j * .02), (.055, .93 + j * .055, .728 + j * .02), (.105, .985 + j * .052, .670 + j * .02)], .020, .0016)  # soft folds in front of the chest
    for x, z in ((.187, .428), (.174, -.556)): c.stroke([(x + .022, .37, z - .012), (x + .022, .18, z - .012)], .009, -.0034); c.stroke([(x - .022, .37, z - .012), (x - .022, .18, z - .012)], .009, -.0026)
    c.stroke([(.160, .455, .482), (.187, .470, .490), (.214, .455, .482)], .012, .0030)
    return c


# ---- What bake.py asks for ------------------------------------------------------------------------------------

NAME = 'walker'; VOXEL = .0027; TRIS = (8200, 1700); PICTURE = 2048; MARGIN = .0035; BOX = ((0, -.02, -.96), (.40, 1.90, 1.42)); build = walker; SOFT = .030; SMOOTH = 18; FIXED = {}; EYES = [EYE.tolist(), EYE_R]
_l = lambda n, x, y, z, up: {n[0] + s + n[1:]: [up if up in ('body', 'chest') else up[0] + s + up[1:], [x * q, y, z]] for s, q in (('l', 1), ('r', -1))}
BONES = {'body': [None, [0, 1.06, -.36]], 'chest': ['body', [0, 1.08, .02]], 'neck': ['chest', [0, 1.13, .500]], 'neck2': ['neck', [0, 1.40, .775]], 'head': ['neck2', [0, 1.690, .985]], 'jaw': ['head', [0, 1.650, 1.085]], 'tail': ['body', [0, 1.150, -.745]], 'tail2': ['tail', [0, .93, -.885]], 'tail3': ['tail2', [0, .80, -.902]],
    'el': ['head', [.082, 1.775, 1.005]], 'er': ['head', [-.082, 1.775, 1.005]], 'el2': ['el', [.202, 1.866, .945]], 'er2': ['er', [-.202, 1.866, .945]],
    **_l('f', .160, 1.000, .400, 'chest'), **_l('f1', .187, .790, .405, 'f'), **_l('f2', .187, .455, .440, 'f1'), **_l('f3', .186, .105, .440, 'f2'), **_l('b', .140, 1.040, -.455, 'body'), **_l('b1', .174, .790, -.350, 'b'), **_l('b2', .175, .500, -.602, 'b1'), **_l('b3', .174, .105, -.536, 'b2')}
REACH = [('body', (0, 1.06, -.20), (0, 1.06, -.66), .190), ('body', (0, 1.20, -.12), (0, 1.22, -.60), .090), ('chest', (0, 1.02, .16), (0, 1.02, .46), .230), ('chest', (0, 1.20, .16), (0, 1.22, .44), .100), ('chest', (0, 1.00, .54), (0, .99, .60), .120), ('neck', (0, 1.18, .60), (0, 1.33, .725), .125), ('neck2', (0, 1.42, .790), (0, 1.59, .910), .095), ('head', (0, 1.735, 1.03), (0, 1.64, 1.29), .085), ('head', (0, 1.77, 1.00), (0, 1.77, 1.00), .06), ('head', (.03, 1.68, 1.09), (.03, 1.68, 1.09), .08), ('jaw', (0, 1.565, 1.200), (0, 1.545, 1.290), .030),
    ('tail', (0, 1.13, -.785), (0, .96, -.875), .027), ('tail2', (0, .91, -.888), (0, .82, -.899), .020), ('tail3', (0, .78, -.903), (0, .66, -.908), .015), ('el', (.115, 1.808, .990), (.185, 1.856, .955), .03), ('el2', (.225, 1.866, .934), (.335, 1.808, .886), .03),
    ('fl', (.155, 1.02, .410), (.182, .84, .418), .085), ('fl1', (.188, .74, .420), (.187, .50, .438), .048), ('fl2', (.187, .410, .440), (.186, .150, .430), .036), ('fl3', (.186, .070, .450), (.186, .030, .500), .050), ('bl', (.135, 1.03, -.470), (.165, .84, -.420), .120), ('bl1', (.175, .73, -.440), (.176, .540, -.575), .062), ('bl2', (.175, .455, -.600), (.174, .150, -.541), .037), ('bl3', (.174, .070, -.525), (.174, .030, -.475), .050)]


def rig_more(P, w):
    """Lower jaw: everything of the head below the mouth, softer toward the cheek. The ears bend along their length, whatever they pass by."""
    q = P - HP; s = q @ HD; u = q @ HU; n = list(BONES); h, j = n.index('head'), n.index('jaw'); k = step(.0020, -.0020, u - LIPS(s)) * step(.13, .25, s) * (P[:, 2] > HP[2]); t = w[:, h] + w[:, j]; w[:, j] = t * k; w[:, h] = t * (1 - k)
    e = (P[:, 0] > .118) & (P[:, 1] > 1.60) & (P[:, 2] < 1.02); w[e] = 0; b = step(.15, .30, P[e, 0]); w[e, n.index('el')] = 1 - b; w[e, n.index('el2')] = b; return w


def parts(): return [(2, *leaf(*EAR, thick=.007, m=20, n=9))]
def dense(p): e = np.linalg.norm(p - EYE, axis=1); s = (p - HP) @ HD; return np.clip(np.maximum.reduce([step(.12, .040, e), .85 * step(.23, .30, s) * (p[:, 2] > HP[2]), .5 * step(HP[2] - .06, HP[2] + .02, p[:, 2]), .55 * step(.14, .09, p[:, 1]), .25 * step(.60, .50, p[:, 1])]), 0, 1)
def zoom(p): c = HP + HD * .18; q = c + (p - c) * (1 + .60 * step(.36, .22, np.linalg.norm(p - c, axis=1)))[:, None]; f = p[:, 1] < 1.2; q[f] = p[f]; return q


def flow(P, N, w, part, info):
    b = lambda *n: sum(w[:, i] for i, k in enumerate(BONES) if k in n)[:, None]; y, z = P[:, 1], P[:, 2]; leg = np.clip(b('fl1', 'fl2', 'fl3', 'bl1', 'bl2', 'bl3', 'tail', 'tail2', 'tail3') + b('fl', 'bl') * step(1.0, .75, y)[:, None], 0, 1); k = np.zeros_like(P); k[:] = (0, -.70, -.70); k = mix(k, np.array([0., -.90, -.35]), step(.30, .60, z)); k = mix(k, np.array([0., -1., .0]), leg[:, 0]); k = mix(k, np.array([0., -.55, -.25]), step(.35, .75, b('head', 'jaw')[:, 0]))
    f = (b('head', 'jaw')[:, 0] > .5) & (part == 0); s = (P - HP) @ HD; k[f] += np.stack([.45 * step(.27, .08, s[f]), .30 * step(.08, .30, s[f]), -.55 * step(.04, .25, s[f])], 1); e = np.array(EAR[0]); k[part == 2] = e[-1] - e[0]; return k


def spots(p, part):
    """Where there is no hair: the rims of eyes, nostrils and lips, and the nose."""
    q = p - HP; s = q @ HD; u = q @ HU; one = part == 0; w = p - EYE; side = -unit(np.cross(HU, LOOK)); a_, b_ = (w @ side) / EYE_R, (w @ HU) / EYE_R; e = step(1.22, 1.02, np.sqrt(a_ ** 2 * .90 + (b_ - .01 + .08 * np.abs(a_)) ** 2 * 1.95)) * step(-.2, .1, (w @ LOOK) / EYE_R) * one
    a, b = head_at(.346, .0170, .0110), head_at(.367, .0220, .0010); t = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); hole = step(.0092, .0055, np.linalg.norm(p - a - t[:, None] * (b - a), axis=1)) * one
    ax = np.abs(p[:, 0]); nose = step(1.12, .88, np.sqrt((ax / (.031 + .30 * np.maximum(0, u - .000))) ** 2 + ((u - .006) / .0215) ** 2)) * step(.322, .340, s) * one; nose = np.maximum(nose, .55 * step(.0042, .0014, ax) * step(-.056, -.048, u) * step(-.006, -.016, u) * step(.34, .36, s) * one); mouth = step(.0036, .0012, np.abs(u - LIPS(s))) * step(.176, .200, s) * one * (p[:, 2] > HP[2]) * step(.055, .072, ax + (s > .27)); return e, hole, mouth, nose, s, u

def nails(p, part):
    """A small worn nail in front on each toe."""
    o = np.zeros(len(p))
    for x, z, k in ((*FOOT[0], 1.), (*FOOT[1], .97)):
        for q in (-1, 0, 1): d = unit((q * .42, 0, 1)); a = np.array([x + q * .031 * k, .026, z + .014]) + d * (.062 - .010 * abs(q) + .0235) * k; o = np.maximum(o, step(.0165, .0140, np.linalg.norm((p - a) * [1, 1.0, .8], axis=1)))
    return o * (part == 0)


def soles(p, part): return step(.016, .009, p[:, 1]) * (part == 0)


def grown(p, n, part):
    """How thickly moss grows in its coat: over the broad back, down the flanks in tongues, thinner along the top of the neck."""
    a, b = noises(p, 5., 71), noises(p, 14., 72); rag = (a - .5) * .9 + (b - .5) * .55; up = n[:, 1]; z = p[:, 2]; back = step(-.70, -.50, z) * step(.66, .44, z); y = p[:, 1] - 1.05; g = step(-.12, .34, y * 2.2 + up * .25 + rag * .75 - .22) * back * step(.86, .98, p[:, 1] + rag * .12); neck = step(.45, .85, up + rag * .3) * step(.42, .60, z) * step(1.62, 1.34, p[:, 1]) * step(.95, 1.10, p[:, 1]) * .8; return np.clip(np.maximum(g, neck), 0, 1) * (part == 0)


def height(c):
    """Short, dense and soft; longer in front of the chest and along the belly; matted where the moss grows."""
    p, d, k = c['p'], c['d'], c['part']; e, hole, mouth, nose, s, u = spots(p, k); nl = nails(p, k); sole = soles(p, k); skin = np.clip(e + hole + mouth + nose + nl + sole, 0, 1); one = np.ones(len(p), np.float32); face_ = (p[:, 2] > HP[2] - .02) * (k == 0) * (p[:, 1] > 1.40); short = np.clip(face_ * (.55 + .45 * step(.16, .27, s)) + step(.62, .40, p[:, 1]) * .75 + (k == 2) * .7, 0, 1).astype(np.float32); green = grown(p, c['n'], k)
    fine = combed(p, d, .0013 * one, .014 * one, .6, 1, 14); lock_ = combed(p, d, .0050 * one, .032 * one, .9, 2, 12); wave = combed(p, d, .022 * one, .080 * one, 1.2, 3, 10); t = tufts(p, d, (.026 - .012 * short) * one, 1.4, 21); t2 = tufts(p, d, (.012 - .005 * short) * one, 1.6, 22)
    cushion = noises(p, 34, 81) * .6 + noises(p, 90, 82) * .4; leafy = noises(p, 260, 83) * .55 + noises(p, 520, 84) * .45
    h = .00055 * fine + .0008 * lock_ * (1 - .5 * short) + (.0022 * wave + .0032 * t + .0012 * t2) * (1 - .8 * short); h = mix(h, .0085 * cushion + .0030 * leafy + .0004 * fine, green)
    wrinkle = noises(p, 340, 31) * .0004 + noises(p, 120, 32) * .0005; grain = np.abs(noises(p, 210, 35) - .5) * .0011 + noises(p, 95, 36) * .0006; h = h * (1 - skin) + (e + hole + mouth) * wrinkle + nose * grain + nl * .0004 * noises(np.stack([p[:, 0], p[:, 1] * .2, p[:, 2]], 1), 500, 37) + sole * wrinkle; c['w'] = t, t2, fine, lock_, short, wave, cushion, leafy, green; return h.astype(np.float32)


def paint(c):
    """Red: how pale, green: how mossy, blue: lighter and darker hairs, or the gray of bare skin and nail. The colors themselves are in src/levels/planet/coat.js."""
    p, k, i = c['p'], c['part'], c['info']; H = height(c); t, t2, fine, lock_, short, wave, cushion, leafy, green = c['w']; e, hole, mouth, nose, s, u = spots(p, k); nl = nails(p, k); sole = soles(p, k); n1, n2, n3 = noises(p, 8, 41), noises(p, 32, 42), noises(p, 120, 43); ax = np.abs(p[:, 0]); N = c['n']; body = k == 0; rag = (lock_ - .5) * .03 + (n2 - .5) * .035; y, z = p[:, 1], p[:, 2]
    hair = np.clip(.5 + (fine - .5) * .55 + (lock_ - .5) * .36 + ((t - .45) * .45 + (wave - .5) * .30 + (t2 - .45) * .16) * (1 - .8 * short), 0, 1); hair = mix(hair, np.clip(.12 + .62 * leafy + .50 * (cushion - .35), 0, 1), green); tone = np.clip(.42 + .16 * n1 + .10 * n2 + .12 * (lock_ - .5) + .10 * (t - .45), 0, 1); face_ = (z > HP[2] - .02) & body & (y > 1.40)
    # Pale: the face in front of and round the eyes, the throat, the chest, the belly, the inside of the legs, and soft bars over haunch and shoulder
    w = p - EYE; ring = np.sqrt((w[:, 0] * .8) ** 2 + (w @ HD) ** 2 + (w @ HU * 1.15) ** 2); pf = np.maximum(step(.165, .235, s + rag * 1.2) * .85, step(.092, .056, ring + rag) * .75) * face_; under = step(-.050, -.115, u + rag) * face_ * .9; throat = step(.25, .80, N[:, 2] * .8 - N[:, 1] * .7 + rag * 4) * step(.52, .66, z) * step(1.76, 1.60, y) * step(.86, .98, y) * body * ~face_ * .85
    low = np.clip(-N[:, 1], 0, 1); belly = step(.25, .75, low + rag * 4 + step(.90, .80, y) * .3) * step(1.0, .86, y) * step(.68, .74, y) * body; inner = step(.10, .75, -N[:, 0] * np.sign(p[:, 0] + 1e-9) + rag * 3) * step(1.0, .82, y) * step(.03, .06, ax) * body * ~face_
    bar = np.sin((z * .55 - y * 1.0) * 62 + (n1 - .5) * 5.) ; bars = step(.30, .72, bar + rag * 5) * step(1.06, .90, y) * step(.48, .62, y) * step(.10, .45, N[:, 0] * np.sign(p[:, 0] + 1e-9)) * np.where(z < 0, step(-.30, -.38, z), step(.30, .36, z)) * body * .62; socks = step(.36, .24, y + rag) * .30 * body
    pale = np.clip(np.maximum.reduce([pf, under, throat, belly * .9, inner * .8, bars, socks]), 0, 1); ear = k == 2; a = np.abs(i[:, 1]); inside = ear * i[:, 2]; pale = np.where(ear, np.clip(inside * step(.97, .70, a + rag) * .9, 0, 1), pale); tip = np.where(ear, np.clip(step(.70, .95, i[:, 0] + rag * 2) * .8 + step(.86, 1., a + rag) * .5, 0, 1), 0); shade = np.where(ear, np.where(i[:, 2] > .5, .50 + .50 * a ** 2, 1), 1); tone = tone * (1 - .6 * tip)
    # A dark line runs from the inner corner of the eye toward the nose, and the wrists and hocks are darker
    line = step(.012, .004, np.abs(u + .002 + (s - .17) * .30) + np.abs(rag) * .2) * step(.168, .182, s) * step(.270, .215, s) * face_ * .7; joint = np.maximum(step(.075, .02, np.abs(y - .455)) * (z > 0), step(.075, .02, np.abs(y - .495)) * (z < 0)) * body * .45 * step(.7, .5, y); tone = tone * (1 - .55 * np.maximum(line, joint)); pale = pale * (1 - .8 * line)
    bare = np.clip(e + hole + mouth + nose + nl + sole, 0, 1); b1 = lambda v, w, e0=.2: mix(tone, v * np.ones(len(p)), step(0, e0, w))
    tone = b1(.075 + .05 * n3, nose, .5); tone = b1(.036, e, .30); tone = b1(.014, hole, .3); tone = b1(.045, mouth, .5); tone = b1(.13 + .10 * n3, nl); tone = b1(.12 + .08 * n2, sole)
    return H, np.concatenate([np.clip(np.stack([pale, green, tone], 1), 0, 1) ** (1 / 2.2), (1 - bare)[:, None]], 1), np.stack([hair, shade], 1)


def fur(P, N, w, part, info):
    e, hole, mouth, nose, s, u = spots(P, part); y, z = P[:, 1], P[:, 2]; hd = (z > HP[2] - .02) & (part == 0) & (y > 1.40); l = np.full(len(P), .0135); l *= 1 - .52 * step(.66, .42, y) * ~hd; l = np.where(hd, .0120 - .0080 * step(.12, .28, s), l); front = step(.35, .8, N[:, 2]) * step(.52, .66, z) * step(1.60, 1.38, y) * ~hd; l += .0120 * front + .0090 * step(-.3, -.9, N[:, 1]) * step(1.0, .86, y) * step(.70, .76, y) * ~hd; l += .0110 * grown(P, N, part)
    l *= 1 - step(.0, .5, e + hole + mouth + nose + nails(P, part) + soles(P, part)); l[part == 2] = .0085; l[(part == 0) & (np.linalg.norm(P - EYE, axis=1) < EYE_R * 1.30)] = 0; l[(part == 0) & (np.abs(u - LIPS(s)) < .007) & (s > .18) & hd] = 0; return l


CREST = [(0, 1.800, 1.055), (0, 1.832, .985), (0, 1.790, .900), (0, 1.690, .825), (0, 1.580, .755), (0, 1.480, .660), (0, 1.420, .550), (0, 1.395, .430)]


def locks():
    """The mane, which falls to both sides and turns green toward the back; the beard in front of the chest, the plume of the tail, lashes, and the pale hair in the ears. tone above 1.5 means pale."""
    from clay import spline
    R = np.random.default_rng(5); L = []; C = spline(CREST, 60); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]
    for i in range(600):
        j = R.uniform(0, 58.9); a = int(j); C0 = C[a] + (C[a + 1] - C[a]) * (j - a); up = unit(np.cross((1, 0, 0), T[a])); up = up if up[1] + .3 * -up[2] > 0 else -up; q = j / 59; side = R.choice([-1, 1]) * R.uniform(.25, 1.); l = R.uniform(.50, 1.22) * np.interp(q, [0, .12, .35, .7, 1], [.075, .115, .150, .125, .070]); b = C0 + np.array([side * .020, 0, 0]) - up * .014; out = np.array([side, 0, 0]); d = unit(up * .75 + out * .75 + T[a] * R.normal(.25, .36))
        L.append(lock([b, b + d * l * .34, b + d * l * .55 + out * l * .20 + np.array([0, -.16, 0]) * l, b + d * l * .60 + out * l * .26 + np.array([0, -.56, 0]) * l], R.uniform(.0028, .0074), out + up * .5 + T[a] * R.normal(0, .5), R.uniform(.55, 1.05), None, 6))
    for i in range(46): b = np.array([R.normal(0, .020), 0, 0]) + HP + HU * .078 + HD * R.uniform(.00, .055); d = unit((R.normal(0, .55), .30, 1.)); l = .075 * R.uniform(.7, 1.3); L.append(lock([b, b + d * l * .4 + [0, .008, 0], b + d * l * .8 + [0, -.008, 0], b + d * l + [0, -.030, 0]], R.uniform(.0030, .0060), (0, 1, .5), R.uniform(.60, 1.05), 'head', 6))
    for i in range(150):  # in front of the chest
        q = R.uniform(); x = R.normal(0, .045) * (1 - .3 * q); b = np.array([x, .875 + q * .46, .690 + .070 * np.sin(q * 1.9) + q * .165 - abs(x) * .6]); l = .085 * R.uniform(.6, 1.2); L.append(lock([b - [0, 0, .012], b + [x * .3, -l * .35, .016], b + [x * .4, -l * .75, .012], b + [x * .3, -l * 1.1, .002]], R.uniform(.0040, .0080), (x * 4, 0, 1), R.uniform(1.58, 1.95), None, 5))
    for i in range(120): a = R.uniform(0, 2 * np.pi); y = R.uniform(.66, .92); o = np.array([np.cos(a), 0, np.sin(a)]); q = .50 + R.uniform(0, .12) + (i % 3 == 0) * .07; r = R.uniform(.4, 1.); L.append(lock([np.array([0, y, -.904]) + o * .009, np.array([0, y - (y - q) * .35, -.906]) + o * .026 * r, np.array([0, y - (y - q) * .7, -.906]) + o * .034 * r, np.array([0, q, -.904]) + o * .020 * r], R.uniform(.0055, .0110), o, R.uniform(.45, 1.), 'tail3' if y < .80 else 'tail2'))
    H = []; side = -unit(np.cross(HU, LOOK))
    for t in np.linspace(-1, 1, 30): t += R.normal(0, .025); b = EYE + LOOK * EYE_R * .86 + side * (EYE_R * .92 * t) + HU * (EYE_R * (.60 * (1 - t * t) + .02)); l = EYE_R * R.uniform(.55, .95); d = unit(LOOK * .9 + HU * .30 + side * (t * .45) + R.normal(0, .10, 3)); H.append(lock([b, b + d * l * .5 + HU * l * .05, b + d * l + HU * l * .12], .00060, HU, .10, 'head', 5))
    E = np.array(EAR[0]); C = spline(E, 24); W = np.interp(np.linspace(0, 1, 24), *zip(*EAR[1]))
    for i in range(130):
        j = int(1 + 17 * R.uniform() ** 1.4); q = R.uniform(-.85, .85); t = unit(E[-1] - E[0]); O = np.array([.05, -.30, 1.]); sd = unit(np.cross(t, O)); b = C[j] + sd * q * W[j] - O * W[j] * .40 * (1 - q * q) + O * .003; l = .048 * R.uniform(.5, 1.2); d = unit(t * R.uniform(.6, 1.1) - sd * q * R.uniform(.1, .5) + O * R.uniform(.05, .25) + R.normal(0, .10, 3)); H.append(lock([b, b + d * l * .5 + O * l * .06, b + unit(d + t * .5) * l], .0030 * R.uniform(.7, 1.3), O + R.normal(0, .25, 3), R.uniform(1.60, 1.95), 'el' if j < 9 else 'el2', 5))
    twin = lambda l: {**l, 'P': l['P'] * [-1, 1, 1], 'N': l['N'] * [-1, 1, 1], 'D': l['D'] * [-1, 1, 1], 'F': l['F'][:, ::-1], 'root': l['root'] * [-1, 1, 1], 'bone': l['bone'].replace('el', 'er')}; return L + H + [twin(l) for l in H]


if __name__ == '__main__': import bake; bake.main('walker', sys.argv[1], sys.argv[2], '-g' not in sys.argv); '-g' in sys.argv or bake.pack('walker', sys.argv[1], sys.argv[2])
