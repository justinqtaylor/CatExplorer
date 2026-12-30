"""The smaller animals of the small world, all in one file: planet_small.bin. None of them exists, but each is built like something that does, and they share a family: ears like leaves, green in the coat, soft plumes like fronds.
<python with Blender> small.py <game>/src/levels/planet/data [name ...]. It uses the clay of tools/animals. There are no pictures: color, hair and how open a spot is are kept in the corners, and the finer hairs are drawn by the game (src/levels/planet/small.js)."""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'animals')]
import numpy as np
from clay import Clay, ball, leaf, mesh, outward, settle, spline, unit
from bake import biggest, rig, rim, smooth_normals, thin
from pack import Pack, shade
from noise import fbm

mix = lambda a, b, t: a * (1 - np.asarray(t)[:, None]) + np.asarray(b, float) * np.asarray(t)[:, None]
def step(a, b, x): t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
near = lambda p, a, b, r0, r1: (lambda a, d: step(r1, r0, np.linalg.norm(p - a - d * np.clip(((p - a) @ d) / max(1e-12, d @ d), 0, 1)[:, None], axis=1)))(np.asarray(a, float), np.asarray(b, float) - np.asarray(a, float))
bones2 = lambda n, x, y, z, up: {n[0] + s + n[1:]: [up if len(up) > 3 else up[0] + s + up[1:], [x * q, y, z]] for s, q in (('l', 1), ('r', -1))}
tri = lambda q: np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


class Wader:
    TRAIL = True  # the long plumes of its back go with the tail
    """Stands in the shallow water of the evening, as tall as a crane. Legs and feet of a jacana, that walks on floating leaves; the build and the down of a moa; the bill of a spoonbill, that finds things in the mud by feel."""
    NAME = 'wader'; SCALE = 1.; VOXEL = .0042; BOX = (0, -.02, -.52), (.26, 1.72, .84); TRIS = (4000, 560); SOFT = .020; SMOOTH = 5; FIXED = {}
    HEAD = np.array([0, 1.520, .330]); TIP = np.array([0, 1.415, .700]); EYE = np.array([.0385, 1.553, .388]); EYE_R = .0165; LOOK = unit((1, .02, .55))
    HIP, HOCK, FOOT = np.array([.078, .800, .020]), np.array([.086, .445, -.052]), np.array([.086, .034, .004])
    BONES = {'body': [None, [0, .92, -.03]], 'neck': ['body', [0, 1.000, .170]], 'neck2': ['neck', [0, 1.120, .290]], 'neck3': ['neck2', [0, 1.300, .322]], 'head': ['neck3', [0, 1.520, .330]], 'tail': ['body', [0, .965, -.190]],
        'el': ['head', [.030, 1.588, .335]], 'er': ['head', [-.030, 1.588, .335]], **bones2('b', *HIP, 'body'), **bones2('b1', *HOCK, 'b'), **bones2('b2', *FOOT, 'b1')}
    REACH = [('body', (0, .92, -.16), (0, .94, .10), .125), ('neck', (0, 1.02, .20), (0, 1.10, .270), .055), ('neck2', (0, 1.15, .300), (0, 1.27, .320), .036), ('neck3', (0, 1.33, .322), (0, 1.47, .318), .030), ('head', (0, 1.545, .350), (0, 1.420, .690), .040), ('head', (0, 1.56, .33), (0, 1.56, .33), .045),
        ('bl', (.076, .82, .02), (.085, .49, -.040), .034), ('bl1', (.086, .42, -.048), (.086, .075, .0), .014), ('bl2', (.086, .020, .0), (.086, .014, .12), .020)]

    def build(s):
        c = Clay(); b = c.blob
        # Body: an egg, deeper in front, the back a little arched
        b((0, .905, -.130), (0, .930, .070), .128, .134, flat=(1, 0, 0), q=.88, k=.06); b((0, .955, -.215), (0, .955, -.100), .070, .105, k=.09); b((0, .945, .120), (0, .985, .165), .108, .086, k=.08); b((0, .985, -.06), (0, .975, .08), .090, .086, k=.08)
        # Neck, thick where it leaves the body
        N = spline([(0, .985, .150), (0, 1.055, .235), (0, 1.140, .298), (0, 1.260, .326), (0, 1.385, .322), (0, 1.480, .318), (0, 1.535, .335)], 13); R = np.interp(np.linspace(0, 1, 13), [0, .12, .3, .5, .75, 1], [.088, .068, .047, .037, .033, .037])
        for i in range(12): b(tuple(N[i]), tuple(N[i + 1]), R[i], R[i + 1], k=.022)
        # Head: a long low skull, cheeks, and a bill that ends in a spoon
        b((0, 1.556, .330), (0, 1.545, .405), .0480, .0370, k=.03); b((.016, 1.528, .375), (.012, 1.515, .430), .0300, .0220, k=.022); b((0, 1.535, .420), (0, 1.468, .575), .0265, .0150, flat=(0, 1, .42), q=.74, k=.030); b((0, 1.474, .560), (0, 1.424, .672), .0165, .0185, flat=(0, 1, .42), q=.42, k=.018); b((0, 1.428, .664), (0, 1.416, .694), .0290, .0315, flat=(0, 1, .42), q=.25, k=.022)
        b((.0385, 1.568, .380), (.0335, 1.560, .412), .0125, .009, k=.018); b(tuple(s.EYE + s.LOOK * .010), None, .0165, k=.007, cut=True)
        c.stroke([(.027, 1.508, .425), (.0225, 1.478, .520), (.0165, 1.450, .600), (.026, 1.422, .668)], .0055, -.0032); c.stroke([(.0085, 1.505, .500), (.0075, 1.486, .540)], .0045, -.0040)
        # Legs: feathered above, thin and scaly below, with knots at the joints
        b((.062, .885, -.030), (.078, .755, .010), .070, .042, k=.045); b((.078, .755, .010), (.085, .560, -.026), .042, .0195, k=.030); b((.085, .560, -.026), tuple(s.HOCK), .0205, .0165, k=.016); b(tuple(s.HOCK + [0, .006, -.004]), tuple(s.HOCK - [0, .014, 0]), .0200, .0175, k=.012); b(tuple(s.HOCK), (.086, .250, -.026), .0150, .0115, k=.014); b((.086, .250, -.026), (.086, .052, .000), .0115, .0135, k=.012)
        F = s.FOOT; b((.086, .040, .000), (.086, .024, .010), .0165, .0175, k=.014)
        for a, l, r in ((0, .135, .0108), (.62, .112, .0098), (-.62, .112, .0098), (np.pi, .062, .0088)):
            d = np.array([np.sin(a), 0, np.cos(a)]); A = F * [1, 0, 1] + [0, .019, .004]; m = A + d * l * .52; m[1] = .0165; e = A + d * l; e[1] = .0085; b(tuple(A), tuple(m), r * 1.05, r, k=.010); b(tuple(m), tuple(e), r, r * .52, k=.006); b(tuple(m - d * l * .10), None, r * 1.18, k=.006); b(tuple(m + d * l * .22), None, r * .98, k=.005)
        for a in (.31, -.31): d = np.array([np.sin(a), 0, np.cos(a)]); A = F * [1, 0, 1] + [0, .0125, .012]; b(tuple(A), tuple(A + d * .046), .026, .016, flat=(0, 1, 0), q=.20, k=.010)
        b((.086, -.050, -.1), (.086, -.050, .2), .054, flat=(0, 1, 0), q=.93, k=.004, cut=True); return c

    def dense(s, p): return np.clip(np.maximum.reduce([step(.10, .025, np.linalg.norm(p - s.EYE, axis=1)), .62 * (p[:, 1] > 1.46) * (p[:, 2] > .28), .9 * step(.60, .66, p[:, 2]), .75 * step(.10, .06, p[:, 1]), .45 * step(.50, .40, np.abs(p[:, 1] - .445) * 8), .25 * step(.60, .5, p[:, 1])]), 0, 1)

    # Plumes that hang over the back and the tail, and two ears
    # [how far ahead they grow, how many degrees around from the top, how long, how far they hang down, how wide, which bone]
    PLUMES = [(.115, (14, 44, 74), .17, .035, .034, 'body'), (.050, (2, 29, 58, 86), .19, .045, .037, 'body'), (-.030, (15, 43, 71, 98), .21, .060, .038, 'body'), (-.105, (3, 30, 57, 84), .24, .085, .039, 'body'), (-.170, (16, 44, 72), .28, .120, .038, 'tail'), (-.225, (4, 30, 58), .37, .190, .036, 'tail'), (-.255, (16, 46), .44, .270, .031, 'tail')]
    def parts(s, lv, pack):
        m, n = (9, 5) if not lv else (4, 3); o = []; r = np.random.default_rng(3)
        for z, A, L, hang, w, bone in s.PLUMES:
            for a in A:
                if lv and len(A) > 3 and a == A[-1]: continue
                a = np.radians(a + r.normal() * 3); q = np.array([np.sin(a), np.cos(a), 0]); p = settle(np.array([[0, .935, max(z, -.21)] + q * .12]), pack, 12)[0]; q = unit(q + [0, .05, -.15]); l = L * (1 + r.normal() * .06); d = unit([.10 * np.sin(a), -.16 - .45 * np.sin(a) ** 2, -1]); c = lambda t: p - q * .006 + d * l * t + q * (.030 * np.sin(min(1, t * 1.6) * np.pi / 2) - .010 * t) - np.array([0, hang * t * t, 0])
                P, F, I = leaf([c(t) for t in (0, .3, .65, 1)], [(0, .35 * w), (.18, .85 * w), (.5, w), (.78, .82 * w), (.93, .45 * w), (1, .10 * w)], [(0, .012), (.5, .011), (1, .003)], [-q, -unit(q + [0, .3, 0])], .0045, m, n); o.append(('plume', bone, P, F, I))
        P, F, I = leaf([(.026, 1.582, .338), (.058, 1.622, .322), (.104, 1.660, .292), (.150, 1.672, .250)], [(0, .010), (.15, .017), (.45, .028), (.75, .022), (.93, .009), (1, .002)], [(0, .012), (.3, .013), (.8, .006), (1, .001)], [(.25, -.2, 1), (.3, -.5, 1)], .009, (15, 7)[lv] if not lv else 6, 7 if not lv else 3); o.append(('ear', 'el', P, F, I)); return o

    def paint(s, p, n, part, info, own):
        """Color, how long the hair is there (in cm), how thin the part is"""
        y, z = p[:, 1], p[:, 2]; x = np.abs(p[:, 0]); body = part == ''; a, b, c = fbm(p * 9 + 3, 3), fbm(p * 26 + 9, 3), fbm(p * 70, 2); ink, sand, cream, rust, moss = [np.array(v) for v in ((.082, .056, .060), (.255, .170, .130), (.560, .455, .345), (.330, .120, .062), (.115, .145, .042))]
        down = step(.35, -.55, n[:, 1] + a * .7 - step(.95, .82, y) * .6 * (y > .7)); col = mix(np.tile(mix(ink[None], sand, [.30])[0], (len(p), 1)), sand * .9, np.clip(.25 + a * .9 + b * .6, 0, 1)); col = mix(col, cream, down * step(.62, .76, y) * .70); neck = step(1.02, 1.12, y + b * .05); front = step(-.1, .5, n[:, 2] + b * .8)
        col = mix(col, mix(np.tile(mix(ink[None], sand, [.55])[0], (len(p), 1)), cream * .92, front), neck * step(1.50, 1.44, y)); stripe = step(.020, .010, x + b * .012) * step(-.1, -.4, n[:, 2]) * neck; col = mix(col, ink, stripe * .85)
        # the head: dark crown, a pale brow, cheeks the color of rust
        h = step(1.47, 1.50, y + (z - .33) * .35) * (z > .26); col = mix(col, sand * 1.05, h); col = mix(col, ink, h * step(1.572, 1.586, y + b * .008 + step(.38, .44, z) * .030) * .9); col = mix(col, cream, h * near(p, (.036, 1.578, .350), (.030, 1.560, .425), .0055, .0135) * .8); col = mix(col, rust, h * near(p, (.040, 1.522, .345), (.036, 1.515, .400), .010, .030) * .75)
        bill = step(.428, .446, z + (y - 1.53) * .3 + b * .006) * (y > 1.36) * body; col = mix(col, np.array([.052, .043, .046]), bill); col = mix(col, np.array([.52, .27, .20]), bill * step(.600, .672, z)); groove = near(p, (.0225, 1.478, .520), (.0165, 1.450, .600), .002, .0055) * bill; col = mix(col, ink * .5, groove * .6)
        # the legs: bars where the down ends, then red skin with dark rings
        bar = step(-.15, .35, np.sin(y * 105 + a * 5)) * step(.78, .70, y) * step(.505, .54, y); col = mix(col, ink * 1.1, bar * .8 * body); leg = step(.520, .490, y + b * .02) * body; col = mix(col, np.array([.300, .088, .046]), leg); col = mix(col, np.array([.105, .036, .030]), leg * np.clip(step(.040, .015, np.abs(y - .445)) * .8 + step(.034, .014, y) * .6 + .5 * step(.2, .7, np.sin(y * 420)) * step(.05, .07, y), 0, 1))
        grown = step(.35, .85, n[:, 1] + a * .9) * step(-.24, -.14, z) * step(.17, .08, z) * step(.96, 1.0, y) * body; col = mix(col, moss * (1 + 1.3 * c[:, None]), grown * .75)
        t, u, side = info.T; pl = part == 'plume'; rib = np.abs(u); f = mix(np.tile(mix(ink[None], moss, [.40])[0], (len(p), 1)), rust * .85, step(.25, .80, t + own * .3 - .15)); f = mix(f, mix(sand[None], cream, [.45])[0], np.maximum(step(.86, .97, t), step(.80, .97, rib) * step(.25, .5, t)) * .85); f = mix(f, sand * .9, step(.20, .02, rib) * .45); col = np.where(pl[:, None], f, col)
        ea = part == 'ear'; e = mix(np.tile(moss * 1.5, (len(p), 1)), np.array([.40, .20, .15]), side * step(1., .6, rib)); e = mix(e, ink, step(.72, .95, t) * .8); col = np.where(ea[:, None], e, col)
        l = np.where(body, 1.5 * step(.58, .74, y) + .75 * step(.505, .56, y) * step(.76, .60, y), 0.); l = l * (1 - .42 * neck) ; l = np.where(h > .5, .55 * (1 - bill), l); l *= step(1.02, 1.55, np.linalg.norm(p - s.EYE, axis=1) / s.EYE_R); l[~body] = 0; thin_ = np.where(pl, .55, np.where(ea, .8, 0.)); return np.clip(col, .004, 1), l, thin_

    def flow(s, p, part): k = np.tile([0., -.45, -.9], (len(p), 1)); up = step(1.05, 1.18, p[:, 1]); k = mix(k, [0, -1, -.15], up); k = mix(k, [0, -1, 0], step(.80, .70, p[:, 1])); k = mix(k, [0, .10, -1], (p[:, 2] > .30) * step(1.49, 1.53, p[:, 1])); return k


class Hopper:
    """Lives in the hills, about as long as a hare without its tail. The legs of a jerboa and of a springhare, that go everywhere in leaps; the round back of a hare; ears that listen each for itself. Sculpted four times as large."""
    NAME = 'hopper'; SCALE = 4.; VOXEL = .0060; BOX = (0, -.02, -1.24), (.34, 1.12, .66); TRIS = (1850, 400); SOFT = .035; SMOOTH = 6; FIXED = {}; IRIS = (.090, .036, .014)
    EYE = np.array([.1090, .925, .385]); EYE_R = .0460; LOOK = unit((1, .10, .42)); TIP = np.array([0, .850, .560])
    HIP, KNEE, HEEL = np.array([.105, .540, -.150]), np.array([.170, .395, .075]), np.array([.150, .068, -.205]); ARM, ELBOW, WRIST = np.array([.095, .610, .175]), np.array([.128, .480, .150]), np.array([.092, .400, .270])
    BONES = {'body': [None, [0, .540, -.150]], 'chest': ['body', [0, .600, .050]], 'neck': ['chest', [0, .740, .200]], 'head': ['neck', [0, .870, .290]], 'tail': ['body', [0, .485, -.380]], 'tail2': ['tail', [0, .395, -.640]], 'tail3': ['tail2', [0, .350, -.900]],
        'el': ['head', [.050, .995, .285]], 'er': ['head', [-.050, .995, .285]], **bones2('b', *HIP, 'body'), **bones2('b1', *KNEE, 'b'), **bones2('b2', *HEEL, 'b1'), **bones2('f', *ARM, 'chest'), **bones2('f1', *ELBOW, 'f'), **bones2('f2', *WRIST, 'f1')}
    REACH = [('body', (0, .500, -.24), (0, .540, -.06), .17), ('chest', (0, .600, .06), (0, .690, .170), .125), ('neck', (0, .760, .215), (0, .830, .265), .080), ('head', (0, .905, .330), (0, .860, .520), .075), ('tail', (0, .470, -.420), (0, .415, -.600), .035), ('tail2', (0, .385, -.670), (0, .357, -.860), .025), ('tail3', (0, .352, -.930), (0, .390, -1.10), .020),
        ('bl', (.120, .520, -.130), (.160, .420, .040), .085), ('bl1', (.168, .360, .045), (.153, .115, -.165), .034), ('bl2', (.150, .040, -.190), (.150, .020, .160), .034), ('fl', (.102, .590, .172), (.124, .500, .153), .034), ('fl1', (.122, .465, .170), (.097, .412, .252), .022), ('fl2', (.090, .392, .285), (.088, .372, .330), .020)]

    def build(s):
        c = Clay(); b = c.blob
        # A pear: heavy behind, slim in the shoulders, the back a round bow
        b((0, .500, -.215), (0, .575, .000), .238, .200, flat=(1, 0, 0), q=.96, k=.10); b((0, .620, -.120), (0, .690, .080), .178, .150, k=.10); b((0, .570, .060), (0, .670, .150), .158, .138, k=.09); b((0, .470, -.330), None, .150, k=.09)
        b((0, .690, .145), (0, .850, .260), .142, .122, k=.07)
        # Head: a high round skull, a short nose, full cheeks
        b((0, .925, .305), (0, .905, .400), .144, .108, k=.05); b((0, .885, .425), (0, .860, .530), .082, .048, k=.05); b((0, .855, .546), None, .034, k=.03); b((.060, .860, .390), (.038, .848, .480), .074, .054, k=.045); b((.078, .985, .355), (.090, .965, .420), .034, .022, k=.035)
        b(tuple(s.EYE + s.LOOK * .014), None, .0510, k=.018, cut=True); b((0, .808, .390), (0, .822, .500), .050, .030, k=.04)
        c.stroke([(.004, .836, .562), (.030, .832, .530), (.052, .838, .490)], .0085, -.0080); c.stroke([(.013, .866, .566), (.020, .862, .556)], .0065, -.0080)
        # Legs: a thigh like a drumstick, a long thin shin, a foot as long as the shin
        b((.085, .505, -.170), (.150, .425, .035), .178, .092, flat=(1, 0, 0), q=.80, k=.075); b(tuple(s.KNEE), (.162, .235, -.075), .070, .042, k=.045); b((.162, .235, -.075), tuple(s.HEEL + [0, .015, 0]), .042, .027, k=.03); b(tuple(s.HEEL), (.150, .046, -.150), .034, .029, k=.025); b((.150, .046, -.150), (.150, .036, .070), .028, .030, k=.02)
        for x, z, l in ((0, .100, .150), (.034, .080, .125), (-.034, .080, .125)): b((.150 + x * .5, .034, .050), (.150 + x, .030, z), .024, .022, k=.022); b((.150 + x, .032, z), (.150 + x * 1.35, .018, z + l), .0225, .0115, k=.016); b((.150 + x * 1.35, .017, z + l * .92), (.150 + x * 1.4, .008, z + l + .026), .0095, .003, k=.006)
        # Arms, short, held in front of the chest
        b((.085, .640, .160), tuple(s.ELBOW), .070, .036, k=.045); b(tuple(s.ELBOW), tuple(s.WRIST), .033, .021, k=.022); b(tuple(s.WRIST), (.090, .380, .310), .024, .021, k=.016)
        for x in (-.017, 0, .017): b((.090 + x * .6, .380, .306), (.088 + x * 1.3, .362, .352), .0115, .0060, k=.010)
        # Tail
        T = spline([(0, .490, -.330), (0, .455, -.480), (0, .395, -.660), (0, .350, -.900), (0, .372, -1.060), (0, .410, -1.160)], 13); r = np.interp(np.linspace(0, 1, 13), [0, .15, .5, 1], [.062, .040, .028, .017]); [b(tuple(T[i]), tuple(T[i + 1]), r[i], r[i + 1], k=.02) for i in range(12)]
        b((.150, -.25, -.4), (.150, -.25, .4), .2565, flat=(0, 1, 0), q=.98, k=.006, cut=True); return c

    def dense(s, p): return np.clip(np.maximum.reduce([step(.18, .05, np.linalg.norm(p - s.EYE, axis=1)), .62 * step(.30, .36, p[:, 2]) * (p[:, 1] > .78), .60 * step(.10, .06, p[:, 1]), .60 * (p[:, 1] < .50) * (p[:, 2] > .19)]), 0, 1)

    # A row of small fronds along the back, and a fan of them at the end of the tail
    BACK = [(.150, 24, .200, .040), (.070, 6, .225, .046), (.050, 46, .200, .040), (-.040, 26, .240, .048), (-.110, 4, .250, .050), (-.110, 52, .215, .044), (-.200, 27, .245, .050), (-.270, 7, .235, .046)]; FAN = [(0, .03, .42), (.38, .08, .40), (.80, .05, .35), (1.20, -.04, .28), (.22, -.10, .34)]
    def parts(s, lv, pack):
        m, n = (7, 5) if not lv else (4, 3); o = []; r = np.random.default_rng(5); W = lambda w: [(0, .35 * w), (.18, .85 * w), (.5, w), (.78, .80 * w), (.93, .42 * w), (1, .08 * w)]
        for i, (z, a, L, w) in enumerate(s.BACK):
            z += r.normal() * .016; a += r.normal() * 7; L *= 1 + r.normal() * .16; w *= 1 + r.normal() * .10
            if lv and i % 2: continue
            a = np.radians(max(a, 3)); q = np.array([np.sin(a), np.cos(a), 0]); p = settle(np.array([[0, .60 + z * .35, z] + q * .17]), pack, 14)[0]; d = unit([.28 * np.sin(a), -.16, -1]); c = lambda t: p - q * .010 + d * L * t + q * .050 * np.sin(t * np.pi * .75) - np.array([0, .030 * t * t, 0]); P, F, I = leaf([c(t) for t in (0, .35, .7, 1)], W(w), [(0, .010), (.5, .010), (1, .003)], [-q, -q], .006, m, n); o.append(('plume', 'chest' if z > .03 else 'body', P, F, I))
        for i, (a, up, L) in enumerate(s.FAN):
            if lv and i in (1, 3): continue
            q = np.array([np.sin(a) * .8, .35 + up * 2, 0]); d = unit([np.sin(a) * .62, .42 + up * 3 - .25 * a, -1]); p = np.array([0, .385, -1.085 + .03 * i]); c = lambda t: p + d * L * t - np.array([0, .10 * L * t * t * 2, 0]); P, F, I = leaf([c(t) for t in (0, .35, .7, 1)], W(.058), [(0, .012), (.5, .012), (1, .004)], [(-.3 * np.sin(a), -1, -.2)] * 2, .006, m, n); o.append(('plume', 'tail3', P, F, I))
        P, F, I = leaf([(.044, .985, .290), (.082, 1.100, .270), (.148, 1.245, .215), (.196, 1.390, .130), (.214, 1.500, .020)], [(0, .034), (.12, .056), (.42, .104), (.68, .086), (.90, .036), (1, .005)], [(0, .040), (.3, .038), (.8, .016), (1, .002)], [(.55, -.1, 1), (.75, .1, .8)], .018, 13 if not lv else 6, 9 if not lv else 4); o.append(('ear', 'el', P, F, I)); return o

    def paint(s, p, n, part, info, own):
        y, z = p[:, 1], p[:, 2]; x = np.abs(p[:, 0]); body = part == ''; a, b, c = fbm(p * 7 + 5, 3), fbm(p * 21 + 2, 3), fbm(p * 60, 2); ink, sand, cream, rust, moss = [np.array(v) for v in ((.070, .045, .036), (.360, .215, .110), (.660, .560, .430), (.330, .125, .050), (.120, .155, .040))]
        col = mix(np.tile(sand, (len(p), 1)), rust, np.clip(.25 + a * .8 + b * .6, 0, 1)); up = n[:, 1] + a * .35; tail = step(-.38, -.44, z) * (y < .52); head = step(.80, .86, y + (z - .3) * .5) * (z > .1)
        belly = step(.05, -.45, n[:, 1] + a * .3 - .35 * step(.05, .3, z)) * (1 - tail); belly = np.maximum(belly, step(.45, .85, n[:, 2] + b * .2) * step(.86, .78, y) * step(.42, .52, y) * (x < .10)); col = mix(col, cream, belly * .92); col = mix(col, moss * (1 + 1.2 * c[:, None]), step(-.10, .55, up + b * .5) * step(.26, .10, z) * (1 - tail) * (y > .44) * .84)
        for i in range(11): r = i % 2; q = step(.034, .020, np.hypot(z - (.10 - i * .041), y - (.590 - .008 * i - .080 * r)) + b * .008); col = mix(col, cream, q * (x > .06) * (1 - tail) * body * .85)
        # A pale ring around the eye, a pale cheek, a dark nose, and a dark line down from the eye
        e = np.linalg.norm(p - s.EYE, axis=1) / s.EYE_R; col = mix(col, cream, head * step(1.95, 1.35, e + b * .25) * .85); col = mix(col, cream, head * near(p, (.070, .850, .400), (.040, .840, .500), .02, .06) * .8); col = mix(col, ink, step(1.22, 1.02, e) * body); col = mix(col, ink, near(p, (.104, .875, .425), (.070, .850, .470), .003, .016) * .6 * body); col = mix(col, np.array([.115, .052, .040]), step(.548, .562, z + (y - .855) * .3) * body)
        # Legs pale inside, feet and hands bare, the tail dark at its end
        leg = step(.33, .24, y) * (1 - tail) * body; col = mix(col, cream * .95, leg * step(.3, .9, a + .5) * .75); foot = np.maximum(step(.085, .055, y) * (1 - tail), step(.395, .375, y) * step(.27, .30, z) * (y > .3)) * body; col = mix(col, np.array([.285, .130, .088]), foot * .85); col = mix(col, ink, tail * step(-.75, -1.0, z) * .8)
        t, u, side = info.T; pl = part == 'plume'; rib = np.abs(u); f = mix(np.tile(moss * 1.25, (len(p), 1)), rust, step(.45, .95, t + own * .3 - .15) * .8); f = mix(f, cream, step(.86, .98, t) * .75); f = mix(f, ink, step(.22, .03, rib) * .35); col = np.where(pl[:, None], f, col)
        ea = part == 'ear'; k = mix(np.tile(moss * 1.7, (len(p), 1)), np.array([.52, .27, .19]), side * step(1.02, .62, rib)); k = mix(k, k * .62, np.maximum(step(.10, .03, rib), step(.45, .85, np.sin(t * 58 - rib * 7)) * step(.05, .2, rib) * .6)); k = mix(k, sand, step(.25, .0, t) * .7); k = mix(k, ink, step(.80, .97, t) * .75); col = np.where(ea[:, None], k, col)
        l = np.where(body, 1.45, 0.); l = l * (1 - .55 * head) * (1 - .62 * step(.36, .24, y) * (1 - tail)) * (1 - .55 * tail) * (1 - foot); l = np.where(head * (z > .42) > .5, .22, l); l = l * (1 - .55 * step(.50, .44, y) * step(.16, .22, z)); l *= step(1.05, 1.7, e); l[~body] = 0; return np.clip(col, .004, 1), l, np.where(pl, .55, np.where(ea, .85, 0.))

    def flow(s, p, part): k = np.tile([0., -.5, -.9], (len(p), 1)); k = mix(k, [0, -1, -.2], (p[:, 2] > .02) * step(.80, .70, p[:, 1])); k = mix(k, [0, -1, 0], step(.36, .28, p[:, 1]) * (p[:, 2] > -.36)); k = mix(k, [0, .12, -1], step(.80, .86, p[:, 1])); return k


class Digger:
    """Lives under the dry plain, many of them in one burrow. The build of a ground squirrel, the hands of a mole, a bare brow to press earth with, and a tail that is a fan of fronds: it holds that over itself against the sun, as some ground squirrels really do. Sculpted four times as large."""
    NAME = 'digger'; SCALE = 4.; VOXEL = .0058; BOX = (0, -.02, -.76), (.34, .66, .72); TRIS = (2100, 400); SOFT = .030; SMOOTH = 6; FIXED = {}; IRIS = (.060, .026, .011)
    EYE = np.array([.0985, .434, .432]); EYE_R = .0350; LOOK = unit((1, .22, .40)); TIP = np.array([0, .318, .606])
    HIP, KNEE, HEEL = np.array([.105, .275, -.300]), np.array([.195, .200, -.150]), np.array([.150, .062, -.335]); ARM, ELBOW, WRIST = np.array([.110, .255, .160]), np.array([.172, .165, .060]), np.array([.150, .060, .195])
    BONES = {'body': [None, [0, .290, -.250]], 'chest': ['body', [0, .300, .020]], 'neck': ['chest', [0, .325, .200]], 'head': ['neck', [0, .375, .315]], 'tail': ['body', [0, .315, -.450]], 'tail2': ['tail', [0, .345, -.610]],
        'el': ['head', [.076, .488, .332]], 'er': ['head', [-.076, .488, .332]], **bones2('b', *HIP, 'body'), **bones2('b1', *KNEE, 'b'), **bones2('b2', *HEEL, 'b1'), **bones2('f', *ARM, 'chest'), **bones2('f1', *ELBOW, 'f'), **bones2('f2', *WRIST, 'f1')}
    REACH = [('body', (0, .280, -.33), (0, .285, -.12), .175), ('chest', (0, .290, .05), (0, .305, .150), .150), ('neck', (0, .325, .215), (0, .360, .285), .100), ('head', (0, .400, .360), (0, .350, .566), .085), ('tail', (0, .325, -.490), (0, .342, -.590), .035), ('tail2', (0, .346, -.630), (0, .352, -.690), .025),
        ('bl', (.115, .262, -.285), (.180, .210, -.175), .065), ('bl1', (.185, .185, -.180), (.155, .090, -.310), .034), ('bl2', (.152, .036, -.320), (.156, .024, -.100), .034), ('fl', (.118, .245, .148), (.165, .180, .080), .045), ('fl1', (.168, .148, .080), (.153, .080, .180), .030), ('fl2', (.151, .042, .215), (.154, .016, .400), .042)]

    def build(s):
        c = Clay(); b = c.blob
        # Low and broad, heaviest behind, hardly any neck
        b((0, .282, -.300), (0, .290, -.020), .206, .182, flat=(0, 1, 0), q=.90, k=.10); b((0, .235, -.300), (0, .238, -.060), .165, .150, k=.09); b((0, .282, .040), (0, .302, .165), .186, .168, k=.09); b((0, .315, .165), (0, .372, .310), .160, .138, k=.07)
        # Head: a wedge, flat on top, with full cheeks
        b((0, .400, .335), (0, .392, .445), .138, .104, flat=(0, 1, 0), q=.92, k=.05); b((0, .372, .460), (0, .342, .556), .086, .054, k=.045); b((0, .342, .580), None, .034, k=.028); b((.070, .336, .375), (.044, .322, .490), .100, .058, k=.05); b((.068, .470, .390), (.078, .460, .452), .034, .022, k=.035)
        b(tuple(s.EYE + s.LOOK * .010), None, .0385, k=.015, cut=True); c.stroke([(.004, .308, .594), (.028, .303, .556), (.050, .310, .512)], .0070, -.0070); c.stroke([(.012, .349, .608), (.019, .346, .595)], .0055, -.0065)
        # Hind legs, folded under it
        b((.095, .255, -.300), (.165, .200, -.165), .130, .076, flat=(1, 0, 0), q=.82, k=.07); b(tuple(s.KNEE), (.152, .088, -.315), .060, .035, k=.036); b(tuple(s.HEEL), (.152, .034, -.275), .034, .030, k=.025); b((.152, .034, -.275), (.156, .030, -.145), .031, .033, k=.02)
        for x in (-.036, -.012, .013, .037): z = -.155 - abs(x) * .5; b((.156 + x * .75, .028, z), (.156 + x * 1.1, .019, z + .055), .0145, .0105, k=.012); b((.156 + x * 1.1, .019, z + .052), (.156 + x * 1.2, .006, z + .092), .0080, .0028, k=.005)
        # Arms, strong, and hands like shovels
        b((.098, .262, .150), tuple(s.ELBOW), .080, .046, k=.05); b(tuple(s.ELBOW), tuple(s.WRIST), .050, .038, k=.028); b((.150, .052, .195), (.154, .034, .268), .040, .060, flat=(0, 1, 0), q=.52, k=.02)
        for x in (-.058, -.021, .019, .056): z = .278 - abs(x) * .45; b((.154 + x * .72, .031, z), (.154 + x, .026, z + .044), .0190, .0165, k=.012); b((.154 + x, .028, z + .040), (.154 + x * 1.10, .008, z + .150), .0150, .0044, k=.006)
        b((0, .305, -.430), (0, .342, -.600), .066, .032, k=.05); b((0, .342, -.600), (0, .352, -.690), .031, .020, k=.02)
        b((.150, -.25, -.5), (.150, -.25, .5), .2565, flat=(0, 1, 0), q=.98, k=.006, cut=True); return c

    def dense(s, p): return np.clip(np.maximum.reduce([step(.15, .045, np.linalg.norm(p - s.EYE, axis=1)), .60 * step(.30, .36, p[:, 2]) * (p[:, 1] > .26), .55 * step(.085, .055, p[:, 1]), .50 * step(.055, .035, np.abs(p[:, 1] - .372)) * (p[:, 2] < .2) * (np.abs(p[:, 0]) > .08)]), 0, 1)

    # The fan: [how far to the side, how long]
    FAN = [(.13, .60), (.44, .585), (.77, .53), (1.12, .43)]
    def parts(s, lv, pack):
        m, n = (9, 5) if not lv else (7, 3); o = []; W = lambda w: [(0, .22 * w), (.18, .50 * w), (.5, .85 * w), (.78, w), (.93, .62 * w), (1, .10 * w)]
        for i, (a, L) in enumerate(s.FAN):
            if lv and i in (1,): continue
            d = unit([np.sin(a), .05, -np.cos(a)]); p = np.array([.010 * (i + 1) * .5, .350 - .004 * i, -.650 - .012 * (3 - i)]); c = lambda t: p + d * L * t + np.array([0, .035 * np.sin(t * np.pi) - .055 * t * t, 0]); P, F, I = leaf([c(t) for t in (0, .35, .7, 1)], W(.098 if not lv else .135), [(0, .012), (.5, .011), (1, .003)], [(-.18 * np.sin(a), -1, -.1)] * 2, .008, m, n); o.append(('plume', 'tail2', P, F, I))
        P, F, I = leaf([(.070, .476, .336), (.104, .534, .326), (.146, .586, .296), (.176, .606, .240)], [(0, .024), (.15, .040), (.45, .058), (.75, .042), (.93, .016), (1, .003)], [(0, .026), (.3, .022), (.8, .010), (1, .002)], [(.45, -.2, 1), (.6, -.2, .8)], .012, 10 if not lv else 5, 7 if not lv else 3); o.append(('ear', 'el', P, F, I)); return o

    def paint(s, p, n, part, info, own):
        y, z = p[:, 1], p[:, 2]; x = np.abs(p[:, 0]); body = part == ''; a, b, c = fbm(p * 8 + 7, 3), fbm(p * 24 + 4, 3), fbm(p * 62, 2); ink, sand, cream, rust, moss = [np.array(v) for v in ((.060, .036, .028), (.400, .215, .095), (.700, .580, .420), (.340, .118, .046), (.170, .165, .045))]
        up = n[:, 1] + a * .3; head = step(.27, .33, z + (y - .35) * .35); col = mix(np.tile(sand, (len(p), 1)), rust, np.clip(.30 + a * .8 + b * .6 + .25 * up, 0, 1)); col = mix(col, moss * (1 + .9 * c[:, None]), step(.35, .95, up + b * .4) * (1 - head) * (z > -.50) * .62)
        # Pale below, and a pale band along each side with a dark one above it
        band = lambda at, w: step(w, w * .55, np.abs(y - at + .020 * np.sin(z * 3))) * step(.24, .14, z) * step(-.46, -.36, z) * (x > .09); belly = np.maximum(step(.02, -.45, n[:, 1] + a * .25), step(.35, .8, n[:, 2] + b * .2) * step(.30, .24, y) * (z > .05) * (z < .4)); col = mix(col, cream, belly * .92); col = mix(col, ink, band(.404, .030) * body * .85); col = mix(col, cream, band(.352, .034) * body * .95)
        # The bare brow, dusky, from the nose up between the eyes. A pale ring around the eye, a dark line from it to the ear
        e = np.linalg.norm(p - s.EYE, axis=1) / s.EYE_R; shield = near(p, (0, .512, .375), (0, .400, .565), .040, .064) * (n[:, 1] > -.1) * step(.330, .362, y - (z - .55) * .1) * body; col = mix(col, cream, head * step(2.0, 1.45, e + b * .2) * .9); col = mix(col, cream, head * near(p, (.075, .325, .420), (.044, .305, .510), .03, .07) * .85); col = mix(col, ink, near(p, (.110, .452, .400), (.098, .470, .340), .006, .018) * .8 * body); col = mix(col, ink, step(1.26, 1.05, e) * body); col = mix(col, np.array([.150, .078, .062]) * (1 + .5 * c[:, None]), shield * .95); col = mix(col, np.array([.085, .040, .034]), step(.578, .592, z) * body)
        # Hands and feet bare, claws the color of horn
        foot = np.maximum(step(.070, .046, y) * (z < -.05), step(.080, .055, y) * (z > .10)) * body; col = mix(col, np.array([.235, .105, .072]), foot * .92); claw = np.maximum(step(-.112, -.098, z + np.abs(x - .156) * .5) * (z < 0), step(.318, .332, z + np.abs(x - .154) * .45) * (z > 0)) * (y < .055) * body; col = mix(col, np.array([.440, .330, .215]), claw)
        t, u, side = info.T; pl = part == 'plume'; rib = np.abs(u); f = mix(np.tile(moss * 1.3, (len(p), 1)), sand * 1.2, step(.20, .55, t)); f = mix(f, ink, np.maximum(np.abs(t - .50) < .04, np.abs(t - .75) < .04) * .9); f = mix(f, rust, (np.abs(t - .625) < .04) * .7); f = mix(f, cream, (t > .84) * .92); f = mix(f, ink, step(.20, .03, rib) * .35); col = np.where(pl[:, None], f, col)
        ea = part == 'ear'; k = mix(np.tile(moss * 1.5, (len(p), 1)), np.array([.50, .24, .16]), side * step(1.02, .62, rib)); k = mix(k, ink, step(.70, .95, t) * .7); k = mix(k, sand, step(.25, .0, t) * .7); col = np.where(ea[:, None], k, col)
        l = np.where(body, 1.05, 0.); l = l * (1 - .52 * head) * (1 - foot) * (1 - shield) * (1 - .35 * step(.16, .10, y)); l = np.where(head * (z > .50) > .5, .18 * (1 - shield), l); l *= step(1.05, 1.6, e); l[~body] = 0; return np.clip(col, .004, 1), l, np.where(pl, .60, np.where(ea, .85, 0.))

    def flow(s, p, part): k = np.tile([0., -.22, -1.], (len(p), 1)); k = mix(k, [0, -1, -.3], step(.20, .13, p[:, 1])); k = mix(k, [0, .10, -1], step(.30, .36, p[:, 2])); return k


class Wanderer:
    """Walks around the whole world in small herds, taller than any of the others. High in the shoulders and low behind like a giraffe, the soft feet of a camel, the drooping lip of a tapir. Along the neck and the back stand two rows of leaves, which open in the sun and close at night. Sculpted half as large."""
    NAME = 'wanderer'; SCALE = .5; VOXEL = .0082; BOX = (0, -.02, -.80), (.36, 2.26, 1.26); TRIS = (5200, 1050); SOFT = .055; SMOOTH = 7; FIXED = {}; IRIS = (.110, .050, .018)
    EYE = np.array([.0625, 2.088, .950]); EYE_R = .0205; LOOK = unit((1, .02, .38)); TIP = np.array([0, 1.905, 1.125])
    ARM, ELBOW, WRIST, FET = np.array([.130, 1.000, .300]), np.array([.150, .800, .200]), np.array([.150, .420, .235]), np.array([.150, .085, .225])
    HIP, STIFLE, HOCK, HEEL = np.array([.120, 1.000, -.360]), np.array([.160, .800, -.220]), np.array([.150, .450, -.430]), np.array([.150, .085, -.360])
    BONES = {'body': [None, [0, 1.020, -.280]], 'chest': ['body', [0, 1.080, .100]], 'neck': ['chest', [0, 1.210, .420]], 'neck2': ['neck', [0, 1.470, .640]], 'neck3': ['neck2', [0, 1.770, .790]], 'head': ['neck3', [0, 2.070, .860]], 'lip': ['head', [0, 1.975, 1.085]], 'tail': ['body', [0, 1.090, -.590]], 'tail2': ['tail', [0, .880, -.680]],
        'el': ['head', [.046, 2.130, .845]], 'er': ['head', [-.046, 2.130, .845]], **bones2('es0', .012, 1.940, .795, 'neck3'), **bones2('es', .012, 1.650, .672, 'neck2'), **bones2('es3', .014, 1.450, .525, 'neck'), **bones2('es1', .018, 1.350, .240, 'chest'), **bones2('es2', .018, 1.215, -.260, 'body'),
        **bones2('b', *HIP, 'body'), **bones2('b1', *STIFLE, 'b'), **bones2('b2', *HOCK, 'b1'), **bones2('b3', *HEEL, 'b2'), **bones2('f', *ARM, 'chest'), **bones2('f1', *ELBOW, 'f'), **bones2('f2', *WRIST, 'f1'), **bones2('f3', *FET, 'f2')}
    REACH = [('body', (0, .990, -.42), (0, .990, -.12), .20), ('chest', (0, 1.02, .10), (0, 1.10, .32), .22), ('neck', (0, 1.26, .460), (0, 1.42, .600), .115), ('neck2', (0, 1.52, .665), (0, 1.72, .765), .080), ('neck3', (0, 1.82, .802), (0, 2.02, .850), .068), ('head', (0, 2.10, .890), (0, 1.990, 1.050), .062), ('lip', (0, 1.950, 1.105), (0, 1.910, 1.115), .034),
        ('tail', (0, 1.06, -.610), (0, .920, -.672), .035), ('tail2', (0, .85, -.682), (0, .700, -.690), .022),
        ('bl', (.118, .980, -.345), (.150, .850, -.255), .115), ('bl1', (.158, .760, -.240), (.150, .500, -.400), .055), ('bl2', (.150, .410, -.424), (.150, .130, -.368), .032), ('bl3', (.150, .050, -.360), (.150, .030, -.250), .045),
        ('fl', (.132, .980, .285), (.148, .840, .220), .080), ('fl1', (.150, .760, .204), (.150, .465, .231), .045), ('fl2', (.150, .380, .234), (.150, .130, .226), .032), ('fl3', (.150, .050, .225), (.150, .030, .335), .045)]

    def build(s):
        c = Clay(); b = c.blob
        # Deep in the chest, high in the shoulders, and from there the back falls away
        b((0, .985, .150), (0, 1.020, .330), .260, .225, flat=(1, 0, 0), q=.78, k=.11); b((0, 1.140, .060), (0, 1.225, .320), .140, .140, flat=(1, 0, 0), q=.66, k=.11); b((0, .965, -.300), (0, .970, .110), .212, .240, flat=(1, 0, 0), q=.90, k=.12); b((0, 1.005, -.430), (0, 1.030, -.240), .178, .180, flat=(1, 0, 0), q=.92, k=.10)
        N = spline([(0, 1.090, .290), (0, 1.215, .425), (0, 1.470, .640), (0, 1.770, .790), (0, 2.000, .848), (0, 2.085, .868)], 13); R = np.interp(np.linspace(0, 1, 13), [0, .2, .4, .6, .8, 1], [.215, .168, .106, .080, .066, .064])
        for i in range(12): b(tuple(N[i]), tuple(N[i + 1]), R[i], R[i + 1], flat=(1, 0, 0), q=.80, k=.045)
        b((0, 1.050, .520), (0, 1.500, .738), .090, .030, flat=(1, 0, 0), q=.30, k=.06)  # loose skin under the neck
        # Head: long and narrow, with a lip that hangs over the mouth
        b((0, 2.096, .866), (0, 2.078, .955), .078, .064, flat=(1, 0, 0), q=.95, k=.04); b((.028, 2.045, .895), (.022, 2.012, .980), .054, .040, k=.04); b((0, 2.055, .955), (0, 1.988, 1.055), .054, .049, k=.04); b((0, 1.992, 1.045), (0, 1.955, 1.092), .052, .049, flat=(0, 1, 0), q=.94, k=.035); b((.014, 1.950, 1.092), (.010, 1.912, 1.108), .036, .029, k=.024); b((0, 2.000, .955), (0, 1.912, 1.055), .040, .033, k=.020)
        b((.047, 2.120, .925), (.054, 2.108, .968), .021, .013, k=.024); b((0, 2.130, .900), (0, 2.095, .990), .034, .018, k=.03); b(tuple(s.EYE + s.LOOK * .0065), None, .0212, k=.009, cut=True)
        c.stroke([(.018, 1.982, 1.140), (.030, 1.970, 1.132), (.034, 1.955, 1.120)], .0090, -.0110); c.stroke([(.004, 1.896, 1.092), (.030, 1.916, 1.070), (.042, 1.945, 1.020), (.048, 1.970, .985)], .0060, -.0070)
        # Front legs: long and straight, a flat shoulder, a broad knee
        b((.090, 1.130, .240), (.135, .930, .262), .125, .090, flat=(1, 0, 0), q=.66, k=.09); b((.135, .940, .255), tuple(s.ELBOW), .084, .064, k=.06); b(tuple(s.ELBOW), tuple(s.WRIST), .062, .035, k=.04); b((.150, .442, .241), (.150, .400, .240), .042, .038, k=.028); b(tuple(s.WRIST), tuple(s.FET), .0325, .0285, k=.02); b((.150, .098, .219), None, .0375, k=.024)
        # Hind legs
        b((.100, 1.015, -.365), (.148, .830, -.250), .155, .096, flat=(1, 0, 0), q=.66, k=.09); b(tuple(s.STIFLE), tuple(s.HOCK), .086, .038, k=.05); b((.150, .480, -.446), (.150, .425, -.436), .038, .035, k=.028); b(tuple(s.HOCK), tuple(s.HEEL), .0335, .0290, k=.02); b((.150, .098, -.364), None, .0375, k=.024)
        for z in (s.FET[2], s.HEEL[2]):
            b((.150, .056, z - .005), (.150, .042, z + .060), .049, .052, flat=(0, 1, 0), q=.62, k=.028)
            for q in (-1, 1): b((.150 + q * .029, .038, z + .050), (.150 + q * .037, .028, z + .118), .037, .029, flat=(0, 1, 0), q=.82, k=.012); b((.150 + q * .037, .030, z + .122), (.150 + q * .039, .020, z + .148), .0195, .0120, k=.006)
        T = spline([(0, 1.090, -.560), (0, 1.020, -.635), (0, .880, -.680), (0, .690, -.690)], 7)
        for i in range(6): b(tuple(T[i]), tuple(T[i + 1]), .046 - .005 * i, .041 - .005 * i, k=.02)
        b((.150, -.40, -.5), (.150, -.40, .5), .4105, flat=(0, 1, 0), q=.98, k=.006, cut=True); return c

    @staticmethod
    def rig_more(p, w):
        """The skull is of one piece: only right behind it the neck bends, and only the lip moves in front."""
        N = list(Wanderer.BONES); y, z = p[:, 1], p[:, 2]; s = (y - 2.07) * -.529 + (z - .86) * .849 + np.maximum(0, y - 2.10) * .5; k = step(-.012, .040, s) * step(1.83, 1.88, y) * step(.80, .86, z); l = step(.200, .262, s); h = np.zeros_like(w); h[:, N.index('head')] = 1 - l; h[:, N.index('lip')] = l; return w * (1 - k)[:, None] + h * k[:, None]

    def dense(s, p): return np.clip(np.maximum.reduce([step(.085, .025, np.linalg.norm(p - s.EYE, axis=1)), .62 * step(1.98, 2.03, p[:, 1] + (p[:, 2] - .85) * .5), .50 * step(.13, .09, p[:, 1]), .30 * step(.07, .03, np.abs(p[:, 1] - .435)), .22 * step(.72, .6, p[:, 1]), .52 * step(.82, .90, p[:, 1]) * step(1.24, 1.16, p[:, 1]) * step(.36, .28, p[:, 2]) * step(-.58, -.50, p[:, 2]) * step(.06, .10, np.abs(p[:, 0]))]), 0, 1)

    # The leaves: [ahead, up, how long, how wide, how far they lean back, which bone]
    SAIL = [(.815, 2.000, .150, .042, .60, 'es0'), (.775, 1.880, .205, .056, .72, 'es0'), (.715, 1.735, .265, .072, .78, 'es'), (.630, 1.575, .325, .086, .74, 'es'), (.525, 1.450, .390, .100, .58, 'es3'), (.400, 1.385, .455, .114, .42, 'es1'), (.265, 1.360, .500, .124, .32, 'es1'), (.125, 1.320, .505, .126, .28, 'es1'), (-.020, 1.265, .465, .118, .32, 'es2'), (-.165, 1.220, .405, .106, .42, 'es2'), (-.300, 1.195, .335, .092, .54, 'es2'), (-.425, 1.180, .265, .074, .70, 'es2')]
    def parts(s, lv, pack):
        m, n = (8, 5) if not lv else (4, 3); o = []; W = lambda w: [(0, .16 * w), (.12, .50 * w), (.34, .96 * w), (.48, w), (.68, .84 * w), (.86, .46 * w), (.95, .20 * w), (1, .03 * w)]; rnd = np.random.default_rng(8)
        for i, (z, y, L, w, back, bone) in enumerate(s.SAIL):
            e = rnd.normal(size=5); L *= 1 + .07 * e[0]; back += .07 * e[1]; w *= 1 + .06 * e[2]; bend = 1 + .35 * e[3]
            p = settle(np.array([[.014, y, z]]), pack, 14)[0]; p[0] = max(p[0], .010); out = .50 + .05 * e[4]; d = unit([np.sin(out), np.cos(out), -back]); c = lambda t: p - d * .014 + d * L * t + np.array([.16 * L * t * t * bend, -.17 * L * t ** 2.4 * bend, -.20 * L * t * t])
            face = unit([-np.cos(out), np.sin(out), .16 + .10 * e[1]]); w = w * (1.12 if lv else 1); P, F, I = leaf([c(t) for t in (0, .25, .5, .75, 1)], W(w), [(0, .008), (.15, .012), (.5, .30 * w), (.85, .16 * w), (1, .003)], [face, unit(face + [0, .25, 0])], .0055, m, n); I = I * [1 - .16 * lv, 1 - .3 * lv, 1]; o.append(('plume', s.side(bone), P, F, I))
        for i, (a, L) in enumerate(((.10, .215), (.55, .180))):
            d = unit([np.sin(a), -1, -.10]); p = np.array([.004, .745 - .03 * i, -.690]); c = lambda t: p + d * L * t; P, F, I = leaf([c(t) for t in (0, .35, .7, 1)], W(.036 if not lv else .046), [(0, .006), (.5, .010), (1, .002)], [(.3, 0, 1)] * 2, .005, 6 if not lv else 3, n); o.append(('plume', 'tail2', P, F, I))
        P, F, I = leaf([(.044, 2.128, .846), (.086, 2.150, .826), (.140, 2.148, .796), (.186, 2.118, .770)], [(0, .012), (.15, .024), (.45, .036), (.75, .028), (.93, .011), (1, .002)], [(0, .015), (.3, .016), (.8, .007), (1, .001)], [(.15, -.35, 1), (.2, -.5, .8)], .007, 10 if not lv else 5, 7 if not lv else 3); o.append(('ear', 'el', P, F, I)); return o
    side = staticmethod(lambda b: b[0] + 'l' + b[1:])

    def paint(s, p, n, part, info, own):
        y, z = p[:, 1], p[:, 2]; x = np.abs(p[:, 0]); body = part == ''; a, b, c = fbm(p * 5 + 2, 3), fbm(p * 15 + 8, 3), fbm(p * 46, 2); ink, sand, cream, rust, moss = [np.array(v) for v in ((.062, .046, .044), (.365, .240, .145), (.640, .560, .440), (.330, .150, .075), (.130, .170, .050))]
        neck = step(.40, .56, z + (y - 1.2) * .5) * (y > 1.05); head = step(.03, .06, (z - .86) * .62 + (2.06 - y) * -.10 + .05) * (y > 1.80) * (z > .80); leg = step(.80, .66, y)
        col = mix(np.tile(sand, (len(p), 1)), rust * 1.05, np.clip(.32 + a * .8 + b * .5, 0, 1)); col = mix(col, ink * 1.5, step(.30, .95, n[:, 1] + a * .3) * .45 * (y > 1.0) * (1 - head))
        belly = np.clip(step(-.10, -.70, n[:, 1] + a * .25) * (y > .70) + step(.35, .80, n[:, 2] + b * .3) * neck * (1 - head), 0, 1); col = mix(col, cream, belly * .80)
        # (the thin pale bars across the flanks are drawn by the game, see uBars in small.js)
        # The legs are pale, with dark knees and a dark line down the front
        col = mix(col, cream * np.array([.92, .88, .82]), leg * body * .85); joint = np.maximum(step(.085, .035, np.abs(y - .425)), step(.165, .120, y)); col = mix(col, ink * 1.25, joint * leg * body * .85); col = mix(col, ink * 1.4, leg * step(.45, .9, n[:, 2] + b * .3) * step(.75, .60, y) * .55 * body)
        # Head: a dark mask, a pale brow and a pale nose
        hd = head * body; col = mix(col, ink * 1.35, hd * step(.30, .8, n[:, 1] * .6 + n[:, 2] * .6 + a * .3) * .75); e = np.linalg.norm(p - s.EYE, axis=1) / s.EYE_R; col = mix(col, cream, hd * near(p, (.052, 2.128, .905), (.050, 2.112, .985), .008, .022) * .9); col = mix(col, sand * 1.25, hd * step(1.030, 1.090, z - (y - 1.98) * .4 + b * .02) * .75); col = mix(col, cream, hd * near(p, (.060, 2.040, .905), (.040, 2.000, 1.000), .012, .036) * .7); col = mix(col, ink * .8, step(1.50, 1.12, e) * body); lipc = np.clip(near(p, (.012, 1.915, 1.115), (0, 1.900, 1.095), .016, .040) + near(p, (.026, 1.972, 1.140), (.034, 1.955, 1.124), .006, .020), 0, 1) * body; col = mix(col, np.array([.180, .100, .090]), lipc * .75)
        nail = step(.128, .134, np.where(z > 0, z - s.FET[2], z - s.HEEL[2])) * (y < .06) * body; pad = step(.070, .045, y) * body; col = mix(col, np.array([.150, .098, .080]), pad * .7); col = mix(col, np.array([.120, .090, .078]), nail)
        t, u, side = info.T; pl = part == 'plume'; rib = np.abs(u); f = mix(np.tile(moss * .75, (len(p), 1)), moss * 1.9, step(.05, .60, t + own * .12)); f = mix(f, np.array([.420, .330, .110]), step(.55, .95, t + .10 * rib) * .75); f = mix(f, rust * 1.15, np.maximum(step(.90, 1.0, t), step(.80, 1.0, rib) * step(.30, .7, t)) * .85); vein = step(.24, .08, np.abs((t * 9 + rib * 2.2) % 1 - .5)) * step(.98, .5, rib); f = mix(f, moss * .55, vein * .45); f = mix(f, cream * .8, step(.16, .02, rib) * step(1, .6, t) * .55); f = mix(f, f * .70, side * .5); col = np.where(pl[:, None], f, col)
        ea = part == 'ear'; k2 = mix(np.tile(moss * 1.5, (len(p), 1)), np.array([.44, .23, .16]), side * step(1.02, .62, rib)); k2 = mix(k2, ink, step(.72, .95, t) * .75); col = np.where(ea[:, None], k2, col)
        l = np.where(body, 1.15, 0.); l = l * (1 - .55 * head) * (1 - .45 * leg) * (1 - .9 * pad) * (1 - lipc); l = l + 1.5 * body * step(.10, .30, n[:, 2]) * step(.055, .02, x) * neck * (1 - head) * (y < 1.75); l *= step(1.05, 1.7, e); l[~body] = 0; return np.clip(col, .004, 1), l, np.where(pl, .62, np.where(ea, .85, 0.))

    def flow(s, p, part): k = np.tile([0., -.45, -.9], (len(p), 1)); k = mix(k, [0, -1, -.25], step(.95, .80, p[:, 1])); k = mix(k, [0, -.85, -.5], step(1.2, 1.4, p[:, 1])); k = mix(k, [0, .10, -1], (p[:, 2] > .86) * step(1.96, 2.02, p[:, 1])); return k


def make(P, K):
    s = K(); c = s.build(); X, Q, pack = mesh(c, *s.BOX, s.VOXEL); Q = Q[(X[Q][:, :, 0] > -.3 * s.VOXEL).all(1)]; X[np.abs(X[:, 0]) < .3 * s.VOXEL, 0] = 0; X, Q = biggest(X, Q); F0 = tri(Q); names = list(s.BONES)
    for lv in (0, 1):
        V, F = thin(X, F0, s.TRIS[lv], s.dense); mid = np.abs(V[:, 0]) < 3e-4; V[~mid] = settle(V[~mid], pack, 3); V[:, 0] = np.maximum(V[:, 0], 0); V[mid, 0] = 0; V[rim(F), 0] = 0
        PP, FF, part, info, own, bone = [V], [F], [''] * len(V), [np.zeros((len(V), 3))], [np.zeros(len(V))], [None] * len(V)
        for j, (k, b, p, f, i) in enumerate(s.parts(lv, pack)): FF.append(tri(outward(p, f)) + sum(map(len, PP))); PP.append(p); part += [k] * len(p); bone += [b] * len(p); info.append(i); own.append(np.full(len(p), (j * .618) % 1))
        # An eye: a ball with a dark middle and a colored ring, that looks out to the side
        p, f, _ = ball(s.EYE - s.LOOK * .0015, s.EYE_R, 9 if not lv else 5, 14 if not lv else 6, s.LOOK); a = np.repeat(np.linspace(0, np.pi, 9 if not lv else 5), 14 if not lv else 6); FF.append(tri(outward(p, f)) + sum(map(len, PP))); PP.append(p); part += ['eye'] * len(p); bone += ['head'] * len(p); info.append(np.c_[a, a * 0, a * 0]); own.append(a * 0)
        p, f = np.concatenate(PP), np.concatenate(FF); part = np.array(part); info = np.concatenate(info); own = np.concatenate(own); area = np.linalg.norm(np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]]), axis=1); f = f[area > 1e-10]; N = smooth_normals(p, f); m = (p[:, 0] < 1e-6) & (part == ''); N[m, 0] = 0; N = unit_rows(N)
        w, other = rig(p, f, (part != '').astype(int), type('A', (), dict(BONES=s.BONES, REACH=s.REACH, SOFT=s.SOFT, SMOOTH=s.SMOOTH, FIXED=s.FIXED, **({'rig_more': staticmethod(s.rig_more)} if hasattr(s, 'rig_more') else {}))))
        for i in np.nonzero(part != '')[0]:
            w[i] = 0; w[i, names.index(bone[i])] = 1
            if part[i] == 'plume' and getattr(s, 'TRAIL', 0): t = .75 * step(.05, .6, info[i, 0]); w[i, names.index('tail')] = max(w[i, names.index('tail')], t); w[i, names.index('body')] = 1 - w[i, names.index('tail')]
        col, l, thin_ = s.paint(p, N, part, info, own); d = s.flow(p, part); d -= N * (d * N).sum(1)[:, None]; d = unit_rows(d); e = part == 'eye'; r = info[e, 0]; col[e] = np.where((r < .62)[:, None], [.004, .003, .003], np.where((r < 1.02)[:, None], np.array(s.IRIS if hasattr(s, 'IRIS') else (.30, .13, .035)), [.020, .013, .012])); thin_[e] = 1.
        # both halves
        n = len(p); keep = ~((p[:, 0] < 1e-6) & (part == '')); at = np.where(keep, n + np.cumsum(keep) - 1, np.arange(n)); M = np.array([-1, 1, 1]); p2, N2, d2 = [np.r_[v, v[keep] * M] for v in (p, N, d)]; f2 = np.r_[f, at[f][:, ::-1]]; w2 = np.r_[w, w[keep][:, other]]; col, l, thin_ = [np.r_[v, v[keep]] for v in (col, l, thin_)]
        solid = np.r_[part == '', (part == '')[keep]]; o = shade(p2, N2, f2, .5, 48 if not lv else 32, 0., .85); p2 /= s.SCALE; o = np.clip(o * 1.12, 0, 1); i = np.argsort(-w2, 1)[:, :4]; v = np.take_along_axis(w2, i, 1); v /= v.sum(1)[:, None]; q = np.round(v * 255).astype(int); q[:, 0] += 255 - q.sum(1)
        P.add(s.NAME, lv, p2, N2, f2, np.c_[l, thin_], np.c_[np.sqrt(col), o], extra=dict(si=(i, np.uint8), sw=(q, np.uint8), lay=(np.round(d2 * 127), np.int8)), bones={k: [b[0], [round(float(v) / s.SCALE, 5) for v in b[1]]] for k, b in s.BONES.items()}, eye=[float(v) / s.SCALE for v in (*s.EYE, s.EYE_R)], tip=[float(v) / s.SCALE for v in s.TIP])
def unit_rows(v): return v / (np.linalg.norm(v, axis=1, keepdims=True) + 1e-12)


if __name__ == '__main__':
    P = Pack(); [make(P, K) for K in (Wader, Hopper, Digger, Wanderer) if len(sys.argv) < 3 or K.NAME in sys.argv[2:]]; P.write(f'{sys.argv[1]}/planet_small.bin')
