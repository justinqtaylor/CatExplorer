"""Animals of the small world that came later, in a file of their own: planet_later.bin. Made the same way as those in small.py.
<python with Blender> later.py <game>/src/levels/planet/data"""
import sys
import numpy as np
from small import Clay, Pack, bones2, fbm, leaf, make, mix, near, settle, spline, step, unit


class Tripod:
    """Built like an antelope, but with three legs: two slender ones in front and a single strong one behind, in the middle, that swings through between the other two. Three horns. The bands on its legs are those of an okapi, the row of fronds down its neck belongs to the family."""
    NAME = 'tripod'; SCALE = 1.; VOXEL = .0056; BOX = (0, -.02, -.66), (.30, 1.86, .92); TRIS = (4300, 900); SOFT = .034; SMOOTH = 6; FIXED = {}; IRIS = (.045, .070, .075)
    EYE = np.array([.0560, 1.452, .600]); EYE_R = .0215; LOOK = unit((1, .06, .36)); TIP = np.array([0, 1.330, .842])
    ARM, ELBOW, WRIST, FET = np.array([.088, .850, .225]), np.array([.112, .665, .150]), np.array([.108, .360, .185]), np.array([.108, .078, .170])
    HIP, STIFLE, HOCK, HEEL = np.array([0, .870, -.290]), np.array([0, .650, -.130]), np.array([0, .385, -.400]), np.array([0, .092, -.315])
    BONES = {'body': [None, [0, .860, -.200]], 'chest': ['body', [0, .880, .060]], 'neck': ['chest', [0, .985, .290]], 'neck2': ['neck', [0, 1.185, .425]], 'head': ['neck2', [0, 1.405, .520]], 'tail': ['body', [0, .930, -.430]], 'tail2': ['tail', [0, .840, -.560]],
        'el': ['head', [.046, 1.492, .515]], 'er': ['head', [-.046, 1.492, .515]], 'h': ['body', [*HIP]], 'h1': ['h', [*STIFLE]], 'h2': ['h1', [*HOCK]], 'h3': ['h2', [*HEEL]], **bones2('f', *ARM, 'chest'), **bones2('f1', *ELBOW, 'f'), **bones2('f2', *WRIST, 'f1'), **bones2('f3', *FET, 'f2')}
    REACH = [('body', (0, .860, -.260), (0, .860, -.060), .150), ('chest', (0, .860, .080), (0, .900, .230), .150), ('neck', (0, 1.010, .310), (0, 1.150, .405), .070), ('neck2', (0, 1.215, .440), (0, 1.350, .500), .052), ('head', (0, 1.440, .560), (0, 1.350, .780), .055), ('head', (.02, 1.52, .50), (.04, 1.74, .36), .02), ('head', (0, 1.55, .52), (0, 1.80, .42), .02), ('tail', (0, .910, -.460), (0, .860, -.535), .030), ('tail2', (0, .815, -.580), (0, .700, -.600), .020),
        ('h', (0, .820, -.260), (0, .690, -.155), .098), ('h1', (0, .620, -.155), (0, .430, -.365), .056), ('h2', (0, .345, -.392), (0, .140, -.330), .032), ('h3', (0, .060, -.310), (0, .035, -.200), .050),
        ('fl', (.092, .820, .215), (.110, .700, .165), .062), ('fl1', (.112, .620, .155), (.108, .400, .180), .036), ('fl2', (.108, .325, .184), (.108, .120, .172), .025), ('fl3', (.108, .050, .170), (.108, .028, .250), .036)]

    def build(s):
        c = Clay(); b = c.blob
        # Deep and narrow in the chest. Behind the ribs the body draws together into one single haunch
        b((0, .830, .110), (0, .862, .235), .188, .165, flat=(1, 0, 0), q=.74, k=.09); b((0, .955, .040), (0, 1.000, .215), .105, .110, flat=(1, 0, 0), q=.62, k=.09); b((0, .838, -.170), (0, .822, .080), .142, .176, flat=(1, 0, 0), q=.80, k=.10); b((0, .880, -.330), (0, .890, -.170), .122, .132, flat=(1, 0, 0), q=.92, k=.09)
        N = spline([(0, .900, .195), (0, .990, .290), (0, 1.185, .425), (0, 1.370, .505), (0, 1.440, .540)], 11); R = np.interp(np.linspace(0, 1, 11), [0, .2, .45, .75, 1], [.150, .120, .079, .058, .055])
        for i in range(10): b(tuple(N[i]), tuple(N[i + 1]), R[i], R[i + 1], flat=(1, 0, 0), q=.76, k=.036)
        # Head: a wide forehead, a long face that gets narrow, a small soft mouth
        b((0, 1.462, .535), (0, 1.448, .620), .074, .062, flat=(1, 0, 0), q=.98, k=.035); b((0, 1.440, .620), (0, 1.362, .770), .050, .034, k=.035); b((.024, 1.400, .560), (.018, 1.368, .655), .046, .030, k=.034); b((0, 1.362, .765), (0, 1.338, .812), .036, .033, k=.026); b((.010, 1.352, .806), (.008, 1.342, .824), .023, .019, k=.018); b((0, 1.340, .690), (0, 1.318, .785), .026, .021, k=.018)
        b((.046, 1.480, .572), (.052, 1.470, .620), .022, .013, k=.022); b(tuple(s.EYE + s.LOOK * .0065), None, .0222, k=.008, cut=True)
        c.stroke([(.012, 1.362, .844), (.022, 1.352, .836), (.025, 1.342, .824)], .0070, -.0085); c.stroke([(.003, 1.322, .815), (.018, 1.328, .795), (.028, 1.345, .750), (.031, 1.358, .715)], .0050, -.0055)
        # Three horns: a pair, and a longer one in the middle in front of it. They lean back and have rings around them
        for P in ([(.030, 1.505, .510), (.040, 1.590, .478), (.050, 1.670, .420), (.050, 1.735, .345)], [(0, 1.500, .548), (0, 1.625, .540), (0, 1.735, .495), (0, 1.825, .415)]):
            H = spline(P, 15); r = np.interp(np.linspace(0, 1, 15), [0, .15, .7, 1], [.0205, .0150, .0095, .0040]); [b(tuple(H[i]), tuple(H[i + 1]), r[i], r[i + 1], k=.012 if i < 2 else .005) for i in range(14)]; [b(tuple(H[i]), None, r[i] * 1.20, k=.006) for i in range(2, 10)]
        # Front legs: slender, with a flat shoulder blade
        b((.066, .985, .170), (.096, .790, .205), .100, .066, flat=(1, 0, 0), q=.62, k=.07); b((.096, .800, .200), tuple(s.ELBOW), .062, .046, k=.045); b(tuple(s.ELBOW), tuple(s.WRIST), .045, .025, k=.03); b((.108, .378, .190), (.108, .342, .189), .030, .027, k=.02); b(tuple(s.WRIST), tuple(s.FET), .0225, .0195, k=.015); b((.108, .092, .164), None, .0265, k=.018); b((.108, .080, .170), (.108, .052, .195), .0240, .0250, k=.016)
        for q in (-1, 1): b((.108 + q * .0145, .040, .190), (.108 + q * .0175, .020, .238), .0215, .0165, flat=(0, 1, 0), q=.95, k=.006)
        # The hind leg, in the middle: a haunch like that of a kangaroo, a broad hock, and a hoof in three parts
        b((0, .880, -.300), (0, .690, -.155), .158, .098, flat=(1, 0, 0), q=.86, k=.09); b(tuple(s.STIFLE), (0, .520, -.262), .094, .062, flat=(1, 0, 0), q=.90, k=.05); b((0, .520, -.262), tuple(s.HOCK), .062, .038, k=.04); b((0, .430, -.425), (0, .372, -.408), .036, .037, k=.028); b(tuple(s.HOCK), tuple(s.HEEL), .0335, .0290, k=.02); b((0, .108, -.325), None, .0375, k=.024); b((0, .092, -.315), (0, .060, -.280), .035, .040, k=.02)
        for x, l in ((0, .075), (.036, .058)): b((x * .7, .042, -.278), (x * 1.25, .023, -.278 + l + .03), .0285, .0215, flat=(0, 1, 0), q=.95, k=.007)
        T = spline([(0, .925, -.400), (0, .910, -.470), (0, .840, -.560), (0, .720, -.600)], 7)
        for i in range(6): b(tuple(T[i]), tuple(T[i + 1]), .036 - .004 * i, .032 - .004 * i, k=.02)
        b((0, -.30, -.6), (0, -.30, .5), .3035, flat=(0, 1, 0), q=.98, k=.005, cut=True); b((.108, -.30, -.6), (.108, -.30, .5), .3035, flat=(0, 1, 0), q=.98, k=.005, cut=True); return c

    @staticmethod
    def rig_more(p, w):
        """The skull is of one piece."""
        N = list(Tripod.BONES); y, z = p[:, 1], p[:, 2]; s = (z - .520) * .80 + (y - 1.405) * .60; k = step(-.030, .022, s) * step(1.22, 1.27, y); h = np.zeros_like(w); h[:, N.index('head')] = 1; return w * (1 - k)[:, None] + h * k[:, None]

    def dense(s, p): return np.clip(np.maximum.reduce([step(.085, .025, np.linalg.norm(p - s.EYE, axis=1)), .55 * step(1.36, 1.41, p[:, 1]), .52 * step(.12, .08, p[:, 1]), .32 * step(.06, .03, np.abs(p[:, 1] - .370)), .25 * step(.60, .5, p[:, 1])]), 0, 1)

    # The fronds down its neck: [ahead, up, how long, how wide, which bone]
    MANE = [(.480, 1.450, .110, .026, 'head'), (.440, 1.375, .150, .031, 'neck2'), (.395, 1.295, .175, .034, 'neck2'), (.345, 1.215, .190, .036, 'neck2'), (.285, 1.145, .195, .037, 'neck'), (.220, 1.085, .185, .036, 'neck'), (.145, 1.055, .165, .034, 'chest'), (.065, 1.035, .140, .031, 'chest')]
    def parts(s, lv, pack):
        m, n = (7, 5) if not lv else (4, 3); o = []; W = lambda w: [(0, .30 * w), (.18, .80 * w), (.5, w), (.78, .78 * w), (.93, .40 * w), (1, .06 * w)]; rnd = np.random.default_rng(4)
        for i, (z, y, L, w, bone) in enumerate(s.MANE):
            e = rnd.normal(size=3); L *= 1 + .08 * e[0]; p = settle(np.array([[.010, y, z]]), pack, 14)[0]; p[0] = max(p[0], .006); d = unit([.42 + .06 * e[1], .60, -.75]); c = lambda t: p - d * .012 + d * L * t + np.array([.10 * L * t * t, -.34 * L * t ** 2.2, -.10 * L * t * t]); P, F, I = leaf([c(t) for t in (0, .3, .65, 1)], W(w), [(0, .006), (.5, .010), (1, .002)], [(-.7, .7, .3), (-.5, .9, .3)], .005, m, n); I = I * [1, 1 - .3 * lv, 1]; o.append(('plume', bone, P, F, I))
        for i, (a, L) in enumerate(((.05, .200), (.42, .165))):
            d = unit([np.sin(a), -1, -.16]); p = np.array([.003, .760 - .022 * i, -.592]); c = lambda t: p + d * L * t + np.array([0, 0, .05 * L * t * t]); P, F, I = leaf([c(t) for t in (0, .35, .7, 1)], W(.034 if not lv else .044), [(0, .006), (.5, .010), (1, .002)], [(.3, 0, 1)] * 2, .005, m, n); o.append(('plume', 'tail2', P, F, I))
        P, F, I = leaf([(.044, 1.494, .512), (.092, 1.530, .492), (.152, 1.552, .462), (.206, 1.548, .428)], [(0, .012), (.15, .023), (.42, .034), (.72, .026), (.92, .010), (1, .002)], [(0, .015), (.3, .016), (.8, .007), (1, .001)], [(.15, -.25, 1), (.25, -.4, .8)], .007, 11 if not lv else 5, 7 if not lv else 3); o.append(('ear', 'el', P, F, I)); return o

    def paint(s, p, n, part, info, own):
        y, z = p[:, 1], p[:, 2]; x = np.abs(p[:, 0]); body = part == ''; a, b, c = fbm(p * 6 + 4, 3), fbm(p * 17 + 1, 3), fbm(p * 50, 2); ink, slate, ash, cream, rust, moss = [np.array(v) for v in ((.036, .036, .044), (.120, .142, .165), (.300, .310, .305), (.690, .640, .545), (.360, .150, .070), (.100, .165, .085))]
        head = step(-.030, .015, (z - .520) * .80 + (y - 1.405) * .60) * (y > 1.22); hind = z < -.02; top = np.where(hind, .66, .72); leg = step(top + .03, top - .07, y + b * .04) * body
        # The back is dark, the flank a cool gray, the belly and the throat pale
        up = n[:, 1] + a * .30; col = mix(np.tile(ash, (len(p), 1)), slate, np.clip(.45 + a * .7 + up * .75, 0, 1)); col = mix(col, slate * .55, step(.45, 1.0, up) * .65 * (1 - head)); belly = np.clip(step(-.15, -.70, n[:, 1] + a * .25) * (y > .62) + step(.30, .80, n[:, 2] + b * .3) * step(.36, .44, z + (y - 1.0) * .1) * (y > .98) * (1 - head), 0, 1); col = mix(col, cream, belly * .85)
        # A row of pale marks along the flank, three and three
        for i in range(9):
            q = np.hypot(z - (.215 - i * .052 - .018 * (i // 3)), (y - (.925 - .006 * i)) * .62); col = mix(col, cream, step(.021, .012, q + b * .005) * (x > .05) * (1 - leg) * body * .9)
        # Bands around the legs, wide above and narrow below, and dark hooves
        s0 = np.where(hind, (.720 - y) / .33, (.740 - y) / .34); w = np.sin((np.maximum(s0, 0) ** .82) * 19 + a * 2.2 + b * 1.4); band = step(-.12, .22, w); lc = mix(np.tile(cream, (len(p), 1)), ink * 1.2, band); shank = step(.395, .355, y); lc = mix(lc, cream * .96, shank); lc = mix(lc, ink * 1.3, shank * step(.045, .02, np.abs(y - .215)) * .9); lc = mix(lc, ink * 1.3, step(.128, .105, y) * step(.070, .088, y)); col = mix(col, lc, leg)
        # Head: pale, with a dark stripe down the face and one through the eye
        hd = head * body; hc = mix(np.tile(cream * .95, (len(p), 1)), ash, np.clip(.25 + a * .8, 0, 1) * .6); hc = mix(hc, slate * .42, step(.034, .018, x + b * .010) * step(.05, .4, n[:, 1] + n[:, 2] * .5) * .95); hc = mix(hc, slate * .42, near(p, (.062, 1.476, .545), (.036, 1.385, .735), .010, .024) * .95); hc = mix(hc, rust, near(p, (.052, 1.398, .550), (.036, 1.362, .660), .014, .034) * .75); e = np.linalg.norm(p - s.EYE, axis=1) / s.EYE_R; hc = mix(hc, cream * 1.05, step(1.9, 1.45, e) * step(1.2, 1.35, e)); hc = mix(hc, ink * .8, step(1.42, 1.10, e)); nose = step(.808, .826, z - (y - 1.35) * .3 + b * .006); hc = mix(hc, np.array([.070, .052, .056]), nose * .9); col = mix(col, hc, hd)
        # Horns: smooth and dark at the tip, ringed below
        hr = body * step(1.515, 1.545, y + (z - .53) * .15); ring = np.sin(y * 210); col = mix(col, np.array([.135, .110, .092]) * (1 + .35 * ring[:, None]), hr); col = mix(col, ink, hr * step(1.66, 1.74, y) * .85)
        hoof = body * step(.050, .042, y) * np.where(hind, step(-.292, -.275, z), step(.182, .198, z)); col = mix(col, np.array([.060, .052, .050]), np.maximum(hoof, step(.030, .022, y) * body))
        t, u, side = info.T; pl = part == 'plume'; rib = np.abs(u); f = mix(np.tile(moss * .7, (len(p), 1)), moss * 1.7, step(.05, .6, t + own * .15)); f = mix(f, np.array([.34, .43, .30]), step(.62, .95, t) * .7); f = mix(f, rust * 1.1, step(.88, 1.0, t) * .8); f = mix(f, cream * .8, step(.16, .02, rib) * step(1, .6, t) * .5); col = np.where(pl[:, None], f, col)
        ea = part == 'ear'; k2 = mix(np.tile(moss * 1.5, (len(p), 1)), np.array([.52, .33, .27]), side * step(1.02, .62, rib)); k2 = mix(k2, ink, np.maximum(step(.74, .95, t), step(.80, .98, rib) * .6) * .8); col = np.where(ea[:, None], k2, col)
        l = np.where(body, .95, 0.); l = l * (1 - .60 * head) * (1 - .45 * leg) * (1 - hr) * (1 - hoof) * (1 - .8 * hd * nose); l *= step(1.05, 1.7, e); l[~body] = 0; return np.clip(col, .004, 1), l, np.where(pl, .60, np.where(ea, .85, 0.))

    def flow(s, p, part): k = np.tile([0., -.35, -.95], (len(p), 1)); k = mix(k, [0, -1, -.15], step(.78, .66, p[:, 1])); k = mix(k, [0, -.85, -.5], step(.98, 1.12, p[:, 1])); k = mix(k, [0, .10, -1], (p[:, 2] > .52) * step(1.28, 1.34, p[:, 1])); return k


class Picker:
    """Part of a flower: it grows on a stalk out of the middle of it, where others have their stamens, and has never been anywhere else. No legs, a body like a drop, long arms with soft golden finger tips, and a collar of small petals. Its zero is where the stalk goes over into the body."""
    NAME = 'picker'; SCALE = 1.; VOXEL = .0040; BOX = (0, -.12, -.17), (.27, .80, .24); TRIS = (3000, 700); SOFT = .018; SMOOTH = 6; FIXED = {}; IRIS = (.150, .070, .018)
    EYE = np.array([.0640, .580, .1080]); EYE_R = .0330; LOOK = unit((.72, .06, .70)); TIP = np.array([0, .535, .178])
    ARM, ELBOW, WRIST = np.array([.078, .370, .010]), np.array([.168, .205, -.010]), np.array([.176, .010, .040])
    BONES = {'body': [None, [0, 0, 0]], 'chest': ['body', [0, .200, 0]], 'neck': ['chest', [0, .410, .012]], 'head': ['neck', [0, .490, .025]], 'el': ['head', [.062, .660, .015]], 'er': ['head', [-.062, .660, .015]], **bones2('f', *ARM, 'chest'), **bones2('f1', *ELBOW, 'f'), **bones2('f2', *WRIST, 'f1')}
    REACH = [('body', (0, -.10, 0), (0, .130, 0), .075), ('chest', (0, .250, 0), (0, .370, .005), .090), ('neck', (0, .425, .015), (0, .465, .020), .055), ('head', (0, .560, .040), (0, .540, .130), .085), ('head', (0, .64, .03), (.05, .80, .02), .03), ('fl', (.100, .340, .008), (.158, .225, -.008), .026), ('fl1', (.170, .180, -.006), (.176, .035, .034), .020), ('fl2', (.176, -.015, .045), (.176, -.085, .060), .030)]

    def build(s):
        c = Clay(); b = c.blob
        # A drop that gets narrow below and goes over into the stalk, small shoulders, hardly any neck
        b((0, -.20, 0), (0, -.02, 0), .040, .044, k=.03); b((0, -.02, 0), (0, .100, .004), .046, .088, k=.05); b((0, .130, .006), (0, .210, .010), .104, .108, k=.06); b((0, .250, .004), (0, .350, .004), .098, .078, k=.06); b((0, .380, .008), (0, .490, .025), .060, .058, k=.05)
        # A large round head, full cheeks, a short soft nose
        b((0, .585, .020), (0, .570, .050), .122, .112, k=.04); b((.040, .540, .070), None, .062, k=.04); b((0, .540, .115), (0, .532, .150), .044, .029, k=.035); b((0, .538, .166), None, .0125, k=.012); b((.050, .628, .092), (.076, .616, .082), .018, .014, k=.02)
        b(tuple(s.EYE + s.LOOK * .010), None, .0355, k=.012, cut=True); c.stroke([(.002, .516, .166), (.017, .513, .150), (.031, .520, .128)], .0050, -.0058)
        # Two threads on the forehead, each with a knob
        T = spline([(.028, .690, .030), (.040, .745, .046), (.066, .782, .078)], 8); [b(tuple(T[i]), tuple(T[i + 1]), .0085, .0075, k=.008) for i in range(7)]; b(tuple(T[-1]), None, .0185, k=.010)
        # Long arms, a little thicker below the elbow, three fingers and a thumb with round ends
        b((.062, .372, .008), (.108, .315, .004), .044, .034, k=.035); b((.108, .315, .004), tuple(s.ELBOW), .031, .025, k=.02); b(tuple(s.ELBOW), (.176, .110, .010), .026, .029, k=.02); b((.176, .110, .010), tuple(s.WRIST), .029, .019, k=.02); b(tuple(s.WRIST), (.176, -.022, .046), .021, .025, k=.015)
        for x, z, l in ((-.022, .004, .070), (0, .012, .080), (.022, .004, .070)): e = np.array([.176 + x * 1.5, -.030 - l, .048 + z]); b((.176 + x * .7, -.030, .046 + z * .5), tuple(e), .0125, .0100, k=.008); b(tuple(e), None, .0165, k=.006)
        b((.162, -.012, .058), (.146, -.045, .088), .0120, .0100, k=.008); b((.146, -.047, .090), None, .0155, k=.006); return c

    def dense(s, p): return np.clip(np.maximum.reduce([step(.12, .03, np.linalg.norm(p - s.EYE, axis=1)), .70 * step(.44, .50, p[:, 1]) * step(.02, .06, p[:, 2]), .62 * step(.03, -.01, p[:, 1]) * (p[:, 0] > .10), .45 * step(.68, .72, p[:, 1])]), 0, 1)

    def parts(s, lv, pack):
        m, n = (7, 5) if not lv else (4, 3); o = []; W = lambda w: [(0, .35 * w), (.25, .85 * w), (.55, w), (.80, .80 * w), (.94, .45 * w), (1, .10 * w)]; r = np.random.default_rng(8)
        for row, (y, k, L, w, up) in enumerate(((.425, 6, .125, .036, -.30), (.450, 5, .105, .032, .10))):
            for i in range(k):
                a = (i + .5 * (1 - row * .6)) / k * np.pi + r.normal() * .05; q = np.array([np.sin(a), 0, np.cos(a)]); p = settle(np.array([[0, y, .015] + q * .06]), pack, 14)[0]; p[0] = max(p[0], .004); d = unit([q[0], up, q[2]]); l = L * (1 + r.normal() * .08); c = lambda t: p - q * .008 + d * l * t - np.array([0, .045 * t * t, 0]); P, F, I = leaf([c(t) for t in (0, .35, .7, 1)], W(w), [(0, .008), (.5, .010), (1, .002)], [(0, 1, 0)] * 2, .004, m, n); o.append(('plume', 'chest', P, F, I))
        P, F, I = leaf([(.060, .655, .012), (.108, .705, -.002), (.168, .722, -.022), (.226, .698, -.040)], [(0, .018), (.15, .032), (.45, .050), (.75, .036), (.93, .013), (1, .002)], [(0, .018), (.3, .018), (.8, .008), (1, .001)], [(-.1, .3, 1), (-.1, .5, .8)], .009, 11 if not lv else 5, 7 if not lv else 3); o.append(('ear', 'el', P, F, I)); return o

    def paint(s, p, n, part, info, own):
        y, z = p[:, 1], p[:, 2]; x = np.abs(p[:, 0]); body = part == ''; a, b = fbm(p * 9 + 2, 3), fbm(p * 30 + 6, 3); green, cream, gold, rose, wine, ink = [np.array(v) for v in ((.230, .330, .110), (.790, .690, .500), (.800, .430, .070), (.640, .235, .200), (.250, .040, .070), (.060, .032, .030))]
        # From the stalk up: green, pale, and golden on the back as if dusted with pollen
        col = mix(np.tile(green, (len(p), 1)), cream, step(-.09, .10, y + a * .05)); arm = step(.095, .125, x) * (y < .40) * body; col = mix(col, gold * .85, np.clip(step(.35, -.45, n[:, 2] + a * .5) * step(.05, .22, y) * .75 * (1 - .85 * arm) + step(.10, .5, b) * .22 * (1 - .6 * arm), 0, 1)); col = mix(col, rose * .9, step(.02, .05, np.abs(((y - .06) / .052) % 1 - .5) * .1 + b * .01) * step(.05, .11, y) * step(.33, .26, y) * step(.2, -.4, n[:, 2]) * (1 - arm) * .45)
        # Arms: rose toward the hands, the finger tips thick with pollen
        col = mix(col, rose, arm * step(.24, .02, y) * .85); tipf = arm * step(-.055, -.080, y - step(.055, .075, z) * .035); col = mix(col, gold * 1.15, tipf)
        # Head: pale face, a mask of rose around the eyes, a small dark nose
        hd = step(.475, .505, y) * body; col = mix(col, cream * 1.06, hd * step(-.1, .5, n[:, 2] + a * .3) * .9); e = np.linalg.norm(p - s.EYE, axis=1) / s.EYE_R; col = mix(col, rose, hd * step(2.25, 1.45, e + b * .3 + step(.56, .52, y) * .5) * .70); col = mix(col, wine, hd * step(1.42, 1.10, e) * .95); col = mix(col, rose, hd * near(p, (.0, .700, .030), (.0, .640, .115), .010, .034) * .75); col = mix(col, wine * .6, step(.012, .009, np.linalg.norm(p - np.array([0, .540, .172]), axis=1) - .004) * body)
        th = body * step(.690, .705, y); col = mix(col, rose, th * .9); col = mix(col, gold * 1.2, th * step(.026, .020, np.linalg.norm(p - np.array([.066, .782, .078]), axis=1)))
        t, u, side = info.T; rib = np.abs(u); pl = part == 'plume'; f = mix(np.tile(gold, (len(p), 1)), rose, step(.15, .75, t + own * .2)); f = mix(f, wine, step(.70, 1., t) * .7); f = mix(f, cream, step(.18, .02, rib) * step(1, .5, t) * .6); col = np.where(pl[:, None], f, col)
        ea = part == 'ear'; k = mix(np.tile(cream * .9, (len(p), 1)), rose, step(.25, .85, t)); k = mix(k, wine, np.maximum(step(.80, 1, t), step(.45, .85, np.sin(t * 44 - rib * 6)) * step(.08, .25, rib) * .35 * side)); col = np.where(ea[:, None], k, col)
        l = np.where(body, .75, 0.); l *= step(-.06, .03, y) * (1 - .45 * hd) * (1 - .55 * arm) * (1 - tipf) * (1 - th); l = np.where(hd * (z > .13) > .5, .12, l); l *= step(1.05, 1.7, e); l[~body] = 0; return np.clip(col, .004, 1), l, np.where(pl, .85, np.where(ea, .90, np.where(body, .05, 0.)))

    def flow(s, p, part): k = np.tile([0., -1., -.1], (len(p), 1)); k = mix(k, [0, .25, -1], step(.48, .53, p[:, 1])); return k


if __name__ == '__main__':
    P = Pack(); [make(P, K) for K in (Tripod, Picker) if len(sys.argv) < 3 or K.NAME in sys.argv[2:]]; P.write(f'{sys.argv[1]}/planet_later.bin')
