# What the garden is there for: the beds along the path, in rows with open earth between them, and what climbs over the arches: runner beans, squash and vines. greens.py calls this.
# Looked at: photos of kitchen gardens and market gardens, of rainbow chard, cabbages, carrots, beets, pumpkins and corn in the field, runner beans on their poles, vines on a pergola, peppers and eggplants in pots.
import math, numpy as np
from scipy.interpolate import PchipInterpolator
from kit import *
import geo, kit
from greens import GOLD, UP, PI, out, tufted, hanging, along, pr, moss, y0, stalked, GLOW
G = cm = None  # garden.py itself, with its tools
q_ = np.random.default_rng; GREENS = (.105, .185, .045); VINE = (.115, .070, .038)
arr = lambda *v: np.asarray(v[0] if len(v) == 1 else v, float)

# ---- fruit. All of it is there on every setting, or nobody sees what grows here
def gourd(a, c, prof, col, lobes=0, deep=0., seed=0, nu=20, nv=9, ay=0., ax=0., az=0., gloss=.45, second=None, squash=1., g=None):
    """Something turned round its upright axis, with furrows. prof: (radius, height) from the bottom up. second: the color in the furrows, or toward the top if there are none"""
    q = q_(seed); p = np.asarray(prof, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = t / t[-1]; R, Y = PchipInterpolator(t, p[:, 0]), PchipInterpolator(t, p[:, 1]); ph = q.random() * 6; w = lambda u: np.abs(np.cos(u * PI * lobes + ph)) ** .7 if lobes else 1 + 0 * u
    def f(u, v): b = u * 2 * PI; r = R(v) * (1 - deep * (1 - w(u)) * np.sin(np.clip(v, 0, 1) * PI) ** .5) * (1 + .04 * np.sin(b * 2 + ph) + .03 * np.sin(b * 3 + ph * 2)); return np.sin(b) * r, Y(v) + 0 * u, np.cos(b) * r * squash
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); s = (np.asarray(second, float) if second is not None else np.asarray(col, float) * .72); k = ((1 - w(u)) if lobes else v ** 2)[..., None]; T = np.asarray(col, float) * (1 - k) + s * k; T = np.clip(T * (1 + .10 * geo.noise(u * 5 + ph, v * 4, 1.3, seed, 3))[..., None], 0, 1)
    m = a.at(c, ay, ax, az); m.__enter__(); (g or a.goods).sheet(f, nu, nv, 'plast', T, flip=False, gloss=gloss); m.__exit__()
def stalk(a, P, r, tint=GREENS, seg=5, step=.05, g=None, gloss=.25): S = curve(P, step); (g or a.goods).tube(S, np.linspace(r[0], r[1], len(S)) if np.ndim(r) else r, seg, 'plast', shade(tint, .08), gloss=gloss, caps=False); return S
def pumpkin(a, c, r, seed, ripe=1., lean=.0):
    """Ribbed, flat, and with a thick dry stalk"""
    q = q_(seed); h = r * q.uniform(.74, .90); col = arr(.70, .185, .012) * ripe + arr(.115, .165, .030) * (1 - ripe); col = col * q.uniform(.88, 1.12); ay, az = q.random() * 6, lean * q.choice([-1, 1]); gourd(a, c, [(.001, h * .10), (r * .42, .0), (r * .82, h * .28), (r, h * .78), (r * .90, h * 1.28), (r * .58, h * 1.60), (r * .22, h * 1.60), (.001, h * 1.44)], col, 5, .15, seed, 25, 8, ay, 0, az, .40, col * [.70, .62, .8]); m = a.at(c, ay, 0, az); m.__enter__(); t = q.normal() * .02; stalk(a, [(0, h * 1.42, 0), (.006, h * 1.72, 0), (.03 + t, h * 1.95, .02 + t)], (r * .13, r * .085), (.16, .145, .055), 6, .03); m.__exit__()
def small_squash(a, c, r, seed, L=1., green=False):
    """The kind that hangs: like a drop, orange, on a short stalk. c: where the stalk begins"""
    q = q_(seed); col = arr(.72, .165, .012) * q.uniform(.85, 1.12); y = -.05 - 2.2 * r * L; gourd(a, arr(c) + UP * y, [(.001, 0), (r * .50, r * .06), (r * .93, r * .55), (r, r * .95), (r * .80, r * 1.45), (r * .46, r * 1.90 * L), (r * .26, r * 2.12 * L), (.001, r * 2.2 * L)], (.060, .125, .030) if green else col, 6 if green else 0, .03, seed, 18 if green else 14, 7, q.random() * 6, 0, q.normal() * .12, .50, (.34, .38, .13) if green else col * [1.05, 1.6, 2.]); stalk(a, [arr(c) + (0, .02, 0), arr(c) + (.004, -.03, 0), arr(c) + (0, y + r * 2.1 * L, 0)], (.005, .009), (.20, .24, .08), 5, .03)
ICO = None
def grapes(a, c, L, w, seed, dark=1.):
    """A bunch that hangs from c: one ball beside the other round a stalk, thinner toward its end"""
    global ICO
    if ICO is None: s = (1 + 5 ** .5) / 2; V = unit(np.array([(-1, s, 0), (1, s, 0), (-1, -s, 0), (1, -s, 0), (0, -1, s), (0, 1, s), (0, -1, -s), (0, 1, -s), (s, 0, -1), (s, 0, 1), (-s, 0, -1), (-s, 0, 1)], float)); F = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)]); ICO = V, F
    V, F = ICO; q = q_(seed); r = .0148; c = np.asarray(c, float); M = []; y = 0.
    while y < 1:  # ring by ring from the top
        R = w * .5 * (np.clip(y / .16, .35, 1) * np.clip((1.06 - y) / .75, .10, 1) ** .8); n = max(1, int(2 * PI * max(R - r * .6, .003) / (r * 2.05))); b0 = q.random() * 6; [M.append(((R - r * .5) * math.cos(b0 + k * 2 * PI / n) * q.uniform(.86, 1.06), -y * L + q.normal() * r * .3, (R - r * .5) * math.sin(b0 + k * 2 * PI / n) * q.uniform(.86, 1.06), r * q.uniform(.86, 1.12))) for k in range(n)]; y += r * 1.62 / L
    M = np.array(M); n = len(M); lean = arr(q.normal() * .10, 0, q.normal() * .10); P = c + arr(0, -.045, 0) + M[:, None, :3] + lean * M[:, None, 1:2] + V[None] * M[:, None, 3:]; a_ = arr(.052, .016, .070) * dark + arr(.25, .36, .055) * (1 - dark); b_ = arr(.115, .050, .130) * dark + arr(.38, .39, .070) * (1 - dark); t = q.random(n)[:, None]; T = (a_ * (1 - t) + b_ * t) * q.uniform(.8, 1.2, n)[:, None]; 
    for i, g_ in ((q.permutation(n), a.goods),): [w_.put(P[j].reshape(-1, 3), np.tile(V, (len(j), 1)), P[j].reshape(-1, 3)[:, :2] * 3, (F[None] + np.arange(len(j))[:, None, None] * 12).reshape(-1, 3), 'plast', np.repeat(T[j], 12, 0), gloss=.62) for w_, j in ((g_, i[:n * 2 // 5]), (G.mid(g_), i[n * 2 // 5:]))]  # on Low some of them are left out from afar, and a dark core fills the gaps
    gourd(a, c + arr(0, -.045, 0) + lean * -L * .5 - UP * L * .98, [(.001, 0), (w * .13, L * .2), (w * .30, L * .6), (w * .34, L * .85), (.001, L)], a_ * .55, 0, 0, seed, 7, 4, gloss=.2); stalk(a, [c + (0, .04, 0), c + (.004, -.02, 0), c + arr(0, -.045 - L * .3, 0) + lean * -L * .3], .003, (.14, .13, .045), 4, .05, G.mid(a.goods))

# ---- what stands in rows. c: where it comes out of the earth
def upright(a, c, kind, n, size, seed, lo, hi, tone=.5, start=.012, sway=.3, tw=.09, fall=.2):
    """Leaves with their own stalks, out of one place: the outer ones lean out, the young ones stand"""
    q = q_(seed); b = np.arange(n) * GOLD + q.random() * 6; k = (np.arange(n) + .5) / n; up = lo + (hi - lo) * k ** 1.2; d = out(b) + UP * up[:, None] + q.normal(size=(n, 3)) * tw; G.leaves(a, kind, np.asarray(c) + out(b) * start * (1 - k[:, None] * .6) - UP * .006, d, -out(b) * up[:, None] + UP + q.normal(size=(n, 3)) * tw, size * q.uniform(.80, 1.12, n) * (1 - fall * np.abs(k - .45) * 2), np.clip(tone + .25 * k + q.normal(size=n) * .09, 0, 1), .72 + .28 * k, sway)
def chard(a, c, size, seed, kind): upright(a, c, kind, 10, size, seed, 1.25, 5., .45)
def kale(a, c, size, seed): upright(a, c, 'kale', 13, size, seed, .35, 3.4, .45, .016, .22, .14)
def beet(a, c, seed): q = q_(seed); r = q.uniform(.026, .038); G.mid(a.goods).ball(arr(*c) + UP * r * .25, (r, r * .95, r), 'plast', shade((.150, .018, .045), .15), 9, 6, gloss=.3); upright(a, arr(*c) + UP * r * 1.05, 'beet', 7, q.uniform(.22, .30), seed, .8, 4., .45, .007)
def carrot(a, c, seed):
    q = q_(seed); r = q.uniform(.019, .027); h = r * q.uniform(1.0, 1.9); col = arr(.80, .200, .014) * q.uniform(.85, 1.1); gourd(a, arr(*c) - UP * .02, [(r * .95, 0), (r * 1.0, .02 + h * .5), (r * .84, .02 + h * .86), (r * .40, .02 + h), (.001, .02 + h * .95)], col, 0, 0, seed, 9, 4, 0, q.normal() * .1, q.normal() * .1, .32, (.30, .24, .05), g=G.mid(a.goods)); upright(a, arr(*c) + UP * h * .9, 'carrot', 6, q.uniform(.22, .31), seed, 1.1, 5., .5, .004, .5)
def cabbage(a, c, r, seed, red=False):
    """Outer leaves that lie open, some that stand, and a head with leaves laid round it"""
    q = q_(seed); c = np.asarray(c, float); R = r * .44; m = c + UP * (R * .95 + .03); kind, hd = ('redcab', 'redhead') if red else ('cabbage', 'cabhead'); a.goods.ball(m, (R * .93, R * .92, R * .93), 'plast', (.085, .040, .085) if red else (.17, .27, .13), 12, 8, gloss=.35); n = 8; upright(a, c + UP * .03, kind, n, r * 1.02, seed, .18, .95, .35, .03, .1, .06, .1); b = np.arange(5) * GOLD + q.random() * 6; G.leaves(a, kind, m + out(b) * R * .55 - UP * R * .85, out(b) * .75 + UP * 1.3, -out(b) * 1.2 + UP * .8, r * .92 * q.uniform(.9, 1.08, 5), .55, .9, .08)
    b = np.arange(5) * 1.2566 + q.random() * 6 + q.normal(size=5) * .15; e = R * q.uniform(.96, 1.10, 5); G.leaves(a, hd, m + out(b) * (e * .80)[:, None] - UP * R * .62, out(b) * .34 + UP + q.normal(size=(5, 3)) * .10, out(b) - UP * .3, R * 2.05 * q.uniform(.9, 1.05, 5), np.clip(.62 + q.normal(size=5) * .1, 0, 1), .95, .03)
def salad(a, c, r, seed, sort=0):
    """Three kinds: a soft green one, a curly dark red one, and one that stands upright"""
    import racks; G.rosette(a, c, r, seed, 'salad', 15, .62) if sort == 0 else G.rosette(a, c, r * 1.05, seed, 'lollo', 17, .55) if sort == 1 else racks.head(a, c, r * 1.1, seed, 'cos')
def corn(a, c, hh, seed, ears=2, turn=None):
    """A stalk with long leaves on two sides, one or two ears, and the flower on top. One ear is open, with yellow grains"""
    q = q_(seed); c = np.asarray(c, float); b0 = q.random() * 6 if turn is None else turn + q.normal() * .35; top = c + arr(q.normal() * .05, hh, q.normal() * .05); S = stalk(a, [c, (c + top) / 2 + arr(q.normal() * .02, 0, q.normal() * .02), top], (.0145, .006), (.13, .21, .055), 7, .16); at = lambda k: arr(*[np.interp(k, np.linspace(0, 1, len(S)), S[:, j]) for j in range(3)]); n = 10
    for i in range(n): k = .06 + .84 * i / (n - 1); o = out(b0 + PI * (i % 2) + q.normal() * .22); L = (.50 + .36 * math.sin(k * PI) ** .8) * q.uniform(.9, 1.1) * hh / 1.7; G.leaves(a, 'corn', at(k) + o * .008, o * .55 + UP * (1.25 + .5 * k), -o * 1.1 + UP * .5 + np.cross(o, UP) * q.normal() * .25, L, float(np.clip(.35 + .45 * k + q.normal() * .08, 0, 1)), .8 + .2 * k, .55)
    for i in range(9): o = out(q.random() * 6.3); s = q.uniform(.06, .5) if i else 0; p = top - UP * .06 * (i % 3); G.mid(a.goods).tube(curve([p, p + UP * .10 + o * s * .12, p + UP * q.uniform(.17, .25) + o * s * .30], .09), .0028, 3, 'plast', shade((.44, .29, .085), .15), gloss=.1, caps=False)
    for e in range(ears):
        k = .40 + .15 * e; o = out(b0 + PI * (e % 2) + q.normal() * .3); p = at(k) + o * .012; ay = math.atan2(o[0], o[2]); lean = q.uniform(.30, .46); m = a.at(p, ay, lean); m.__enter__(); L = q.uniform(.20, .235); open_ = (e == 0) == (q.random() < .8)
        if open_:  # the husk is pulled down, the grains show
            g = np.arange(19)[None] % 2 * np.ones((9, 1)); T = arr(.84, .50, .045)[None, None] * (.55 + .48 * g + q.normal(size=g.shape) * .07)[..., None]; R = PchipInterpolator([0, .2, .7, .92, 1], [.021, .0245, .021, .012, .001]); a.goods.sheet(lambda u, v: (np.sin(u * 2 * PI) * R(v) * (.95 + .07 * g), .02 + v * L * .93, np.cos(u * 2 * PI) * R(v) * (.95 + .07 * g)), 18, 8, 'plast', T, gloss=.55); a.goods.lathe([(.008, -.005), (.024, .02), (.0285, .055), (.027, .070)], 9, 'plast', (.17, .28, .075), gloss=.25); b = arr(0, 1.3, 2.5, 3.8, 5.1) + q.random(); G.leaves(a, 'corn', out(b) * .024 + UP * .045, out(b) * 1. + UP * .9, -out(b) * .8 + UP, q.uniform(.17, .26, 5), .85, 1., .2)
        else: gourd(a, (0, 0, 0), [(.009, -.005), (.024, .03), (.029, .09), (.024, .16), (.010, L), (.002, L + .015)], (.17, .30, .075), 6, .12, seed + e, 13, 7, 0, 0, 0, .25, (.24, .36, .11), g=G.mid(a.goods)); G.leaves(a, 'corn', [0, .10, .02], [.1, 1., .35], [0, -.3, 1.], .24, .8, 1., .2)
        for i in range(6): d = out(q.random() * 6.3); G.tiny(a.goods).tube([(0, L * .93, 0), arr(0, L + .02, 0) + d * .012, arr(0, L + .015, 0) + d * .035], .0016, 3, 'plast', (.20, .075, .025), gloss=.2, caps=False)
        m.__exit__()
def patch(a, y, x0, x1, z0, z1, seed, fruits, runs):
    """Pumpkins: shoots that run over the earth, large leaves on stalks above them, yellow flowers, and the fruit between"""
    q = q_(seed); F_ = np.array([(p[0], p[1], p[2]) for p in fruits]); Y = lambda x, z: y(np.clip(x, x0, x1), np.clip(z, z0, z1)); [pumpkin(a, (x, Y(x, z) - .012, z), r, seed + 10 + i, ripe, .16 * q.random()) for i, (x, z, r, ripe) in enumerate(fruits)]
    for run in runs:
        C = curve([(x, 0, z) for x, z in run], .07); C[:, 1] = [Y(p[0], p[2]) + .012 for p in C]; C[:, 1] += .010 * np.sin(np.arange(len(C)) * 1.3); a.goods.tube(C, np.linspace(.0085, .0045, len(C)), 5, 'plast', shade((.135, .21, .065), .06), gloss=.2, caps=False); s = 1
        for j, p in enumerate(along(C, .125)):
            s = -s; t = C[min(len(C) - 1, 1 + int(j * .125 / .07))] - C[max(0, int(j * .125 / .07) - 1)]; o = unit(np.cross(t, UP)) * s + unit(t) * .3 + q.normal(size=3) * .25; o[1] = 0; o = unit(o); h = q.uniform(.14, .30); R = q.uniform(.05, .13); e = p + o * R + UP * h; near = np.hypot(*(F_[:, :2] - e[[0, 2]]).T) - F_[:, 2]
            if near.min() < -.02 and h < .24: continue  # the fruit has to be seen
            stalk(a, [p, p + o * R * .35 + UP * h * .6, e], (.0052, .0036), (.15, .24, .08), 4, .12); L = q.uniform(.17, .29); f = unit(o * .8 + UP * q.uniform(-.25, .15) + q.normal(size=3) * .2); G.leaves(a, 'squash', e - f * L * .34, f, UP + o * .15 + q.normal(size=3) * .22, L, float(np.clip(.45 + q.normal() * .18, 0, 1)), 1., .3)
            if q.random() < .20: d = unit(UP + q.normal(size=3) * .45); f = unit(np.cross(d, [1., .2, .1])); r = q.uniform(.085, .115); m = p + UP * q.uniform(.10, .17) - o * .05; stalk(a, [p, (p + m) / 2 - o * .01, m], .003, (.16, .25, .08), 4, .06); G.leaves(a, 'trumpet', m - f * r * .5, f, d, r, .6, 1., .2)

# ---- the beds
def earth(a, c, w, d, y, seed, ridges):
    """Dark earth, raised where the rows are"""
    q = q_(seed); ph = q.random() * 9; r_ = np.asarray(ridges, float)
    def f(u, v): x, z = (u - .5) * w, (v - .5) * d; e = np.minimum(np.minimum(u, 1 - u) * w, np.minimum(v, 1 - v) * d); X = x + .012 * np.sin(z * 5 + ph); return x, y + (.034 * np.exp(-((X[..., None] + c[0] - r_) / .085) ** 2).max(-1) + .012) * (1 - np.exp(-e / .06)) + .018 * geo.noise(x * 1. + ph, z + seed, 8., seed, 4), z
    nu = max(6, int(w / .064)); us = np.linspace(0, 1, nu + 1); G.EARTH.sheet(f, nu, max(4, int(d / .20)), 'soil', (.042, .028, .019), uv=lambda u, v: (u * w / .9 + ph, v * d / .9), flip=True, gloss=.14); return lambda x, z: float(f(np.array(x / w + .5), np.array(z / d + .5))[1])
def bed(a, x0, x1, z0, z1, seed, ridges, hh=.09):
    """A bed level with the path: plates of the deck have been taken out, and there is earth between low boards"""
    q = q_(seed); g = a.room; c = ((x0 + x1) / 2, 0, (z0 + z1) / 2); w, d = x1 - x0, z1 - z0; t = .032
    for s in (-1, 1): cm.wood(g, (c[0] + s * (w / 2 - t / 2), hh / 2, c[2]), (t, hh, d), shade(G.LARCH2, .05), b=.006, gloss=.18, k=.10, step=.5); cm.wood(g, (c[0], hh / 2, c[2] + s * (d / 2 - t / 2)), (w - 2 * t, hh, t), shade(G.LARCH2, .05), b=.006, gloss=.18, k=.10, step=.5)
    e = -1 if c[0] > 0 else 1  # small lamps in the board beside the path. They belong to those on the handrails: white, and amber when the engines rest
    for z in np.arange(c[2] - d / 2 + .38, c[2] + d / 2 - .2, .78): p = np.array([c[0] + e * (w / 2 + .001), hh * .56, z]); a.goods.box(p, (.008, .030, .150), 'metal', (.36, .37, .36), b=.002, gloss=.5); a.lens.box(p + (e * .004, 0, 0), (.006, .014, .118), 'plast', (.8, .8, .8), b=.002, gloss=.4, emit=1.); M = a.M[-1]; kit.LIGHTS.append(('rail', (M @ np.append(p + (e * .012, 0, 0), 1))[:3], M[:3, :3] @ [0, 0, 1.], M[:3, :3] @ [0, 1., 0], M[:3, :3] @ unit(np.array([e * 1., .35, 0])), .118, .014, 260., (1, 1, 1), 175))
    m = a.at(c); m.__enter__(); y = earth(a, c, w - t, d - t, hh - .050, seed, ridges); m.__exit__(); return lambda x, z: y0(y, x - c[0], z - c[2])
def line(a, y, x, z0, z1): z = np.linspace(z0, z1, max(4, int((z1 - z0) / .14))); G.mid(a.goods).tube(np.stack([x + .010 * np.sin(z * 6), y(x + 0 * z, z) + .012, z], 1), .0075, 6, 'rubber', (.018, .018, .02), gloss=.4)  # the hose that waters a row, drop by drop
def path(a):
    """Both sides of the way from the hatch to the window: rows of vegetables, the low ones beside the path, the high ones behind them"""
    q = q_(501)
    def row(s, y, x, z0, z1, step, f, wob=.012, hose=.075, tag=True):
        n = max(1, round((z1 - z0) / step)); Z = z0 + (np.arange(n) + .5) * (z1 - z0) / n
        for k, z in enumerate(Z): px, pz = s * x + q.normal() * wob, z + q.normal() * wob; f(k, (px, float(y(px, pz)), pz), int(q.integers(1e6)))
        if hose: line(a, y, s * (x + hose), z0 - .04, z1 + .02)
        if tag: px = s * (x - .02); G.label(a, (px, float(y(px, z0 - .03)) - .02, z0 - .045), q.normal() * .3)
    C = lambda big: lambda k, p, i: cabbage(a, p, big * (.9 + .2 * ((i % 97) / 97)), i, k % 2 == 1); H = lambda big: lambda k, p, i: chard(a, p, big * (.88 + .24 * ((i % 89) / 89)), i, ('chardred', 'chardgold')[(k + k // 3) % 2]); K = lambda big: lambda k, p, i: kale(a, p, big * (.9 + .2 * ((i % 83) / 83)), i); L_ = lambda r: lambda k, p, i: salad(a, p, r * (.88 + .24 * ((i % 79) / 79)), i, (0, 1, 0, 2)[k % 4]); car = lambda k, p, i: i % 11 and carrot(a, p, i); be = lambda k, p, i: beet(a, p, i)
    y = bed(a, .74, 1.86, 5.05, 6.62, 501, (.92, 1.24, 1.60)); row(1, y, .92, 5.16, 6.54, .082, car); row(1, y, 1.26, 5.74, 6.56, .275, C(.190), hose=0); row(1, y, 1.62, 5.14, 6.52, .165, H(.47))
    y = bed(a, -1.86, -.74, 5.05, 6.62, 521, (-.93, -1.24, -1.60)); row(-1, y, .93, 5.14, 6.54, .20, L_(.15)); row(-1, y, 1.25, 5.78, 6.54, .105, be); row(-1, y, 1.61, 5.14, 6.50, .25, K(.37))
    y = bed(a, .74, 1.78, 7.98, 11.02, 503, (.93, 1.24, 1.56)); row(1, y, .95, 8.06, 9.36, .27, C(.175), hose=0); row(1, y, 1.27, 8.52, 9.30, .105, be); row(1, y, 1.57, 8.50, 9.34, .165, H(.50))
    patch(a, y, .80, 1.72, 9.45, 10.96, 640, ((1.02, 9.72, .135, 1.), (1.40, 10.02, .185, 1.), (.98, 10.36, .115, .92), (1.34, 10.62, .150, 1.), (1.60, 9.66, .10, .35)), ([(1.62, 9.50), (1.20, 9.62), (.92, 9.98), (.98, 10.62), (1.12, 10.92)], [(1.66, 9.60), (1.62, 10.0), (1.58, 10.45), (1.62, 10.90)], [(1.58, 9.48), (1.25, 9.86), (1.18, 10.30), (1.50, 10.78)], [(.90, 9.55), (.80, 9.80), (.70, 10.12), (.735, 10.5)]))
    y = bed(a, -1.78, -.74, 7.98, 11.02, 523, (-.92, -1.23, -1.55)); row(-1, y, .92, 8.06, 9.46, .082, car); row(-1, y, 1.24, 8.52, 9.46, .20, L_(.14)); row(-1, y, 1.56, 8.50, 9.40, .23, K(.40))
    for x, z0, n in ((1.27, 9.74, 3), (1.58, 9.62, 4)):
        for k in range(n): px, pz = -x + q.normal() * .02, z0 + k * .275 + q.normal() * .02; corn(a, (px, float(y(px, pz)) - .01, pz), q.uniform(1.42, 1.78) * (1. if x > 1.4 else .88), int(q.integers(1e6)), 2, PI / 2 if k % 2 else .9)
    line(a, y, -1.43, 9.6, 10.95); G.label(a, (-1.43, float(y(-1.43, 9.60)), 9.57), .2)
    for _ in range(44):  # marigolds before the corn, against the flies. They open toward the window
        px, pz = -q.uniform(.82, 1.08), q.uniform(9.60, 10.94); h_ = q.uniform(.10, .22); p = np.array([px, float(y(px, pz)), pz]); e = p + (q.normal() * .03, h_, q.normal() * .03); a.goods.tube(curve([p, (p + e) / 2 + (.01, 0, .01), e], .09), .0022, 4, 'plast', (.15, .20, .08), gloss=.2, caps=False); d = unit(np.array([q.normal() * .3, 1., .35 + q.normal() * .3])); f = np.cross(d, [1., .1, .2]); G.leaves(a, 'gold', e - unit(f) * .036, f, d, q.uniform(.058, .086), .6, 1., .3); m = 5; b = q.random(m) * 6.3; G.leaves(a, 'carrot', p + out(b) * .01, out(b) + UP * 1.2, -out(b) + UP, q.uniform(.07, .13, m), .45, .9, .3)
    # what has crept on to the boards, and what has fallen
    q = q_(540)
    for _ in range(13):
        s, z = q.choice([-1, 1]), q.uniform(4.6, 11.2)
        for _ in range(int(q.integers(3, 7))): r = q.uniform(.018, .050); x = q.uniform(.64, .73); moss(a, (s * x, .002, z + q.normal() * .13), r, int(q.integers(1e6)), .008 + .30 * r, squash=q.uniform(.8, 1.5))
    n = 64; p = np.stack([q.normal(size=n) * .62, np.zeros(n), q.uniform(4.6, 11.3, n)], 1); p[:, 1] = np.where(np.abs(p[:, 0]) < .62, .046, .010); p = p[np.abs(p[:, 0]) < .72]; n = len(p); b = q.random(n) * 6.28; k = np.minimum(np.abs(p[:, 2] - 5.6), np.abs(p[:, 2] - 8.2)) < .8
    G.leaves(a, 'petal', p[k], out(b[k]) + UP * .1, UP + q.normal(size=(k.sum(), 3)) * .25, q.uniform(.020, .036, k.sum()), .6, 1., 0.); G.leaves(a, 'fallen', p[~k], out(b[~k]) + UP * .1, UP + q.normal(size=((~k).sum(), 3)) * .25, q.uniform(.05, .08, (~k).sum()), .5, 1., 0.)

# ---- the arches
def arch(a, z, hw, hh, seed, thick, sides):
    """A hoop of steel over the path, with one climber from each foot. sides: what grows up at +x and at -x: 'beans', 'squash', 'purple' or 'golden' (vines)"""
    q = q_(seed); go = a.goods; r = hw * .85; t = np.linspace(0, PI, 25); H_ = np.concatenate([[(hw, 0, z)], np.stack([np.cos(t) * hw, hh - r + np.sin(t) * r, 0 * t + z], 1), [(-hw, 0, z)]])
    for e in (-.16, .16): go.tube(curve(H_ + [0, 0, e], .16), .012, 7, 'paint', G.FERN, gloss=.4)
    for p in along(H_, .42): G.tiny(go).tube([p - (0, 0, .16), p + (0, 0, .16)], .006, 5, 'paint', G.FERN, gloss=.4, caps=False)
    line_ = along(H_, .02); f_ = (np.arange(len(line_)) + .5) / len(line_); mid = np.array([0, hh - r, z]); at = lambda e: np.stack([np.interp(e, f_, line_[:, j]) for j in range(3)], -1)
    def up(e): O = at(e) - mid; O[..., 1] = np.maximum(O[..., 1], 0); O[..., 2] = 0; return unit(O + [0, .02, 0])
    low = lambda e: at(e)[..., 1]; F = [0, 0, -1.]
    for s, plant in zip((1, -1), sides):
        E = lambda n, e0=.02, e1=.50: (lambda e: e if s > 0 else 1 - e)(q.uniform(e0, e1, n)); off = lambda n, w=.20: np.stack([q.normal(size=n) * .07, q.normal(size=n) * .06, q.choice([-1, 1], n, p=[.62, .38]) * q.uniform(.6, 1.15, n) * w], 1); L_ = line_[-1] * 0 + 1
        def mats(kinds, size, many, e0=.05): e = E(many, e0, .515); f = np.sign(q.random(many) - .42); N = np.stack([up(e)[:, 0] * .35, up(e)[:, 1] * .35 + .1, -f], 1); tufted(a, at(e) + np.stack([q.normal(size=many) * .06, q.normal(size=many) * .05, -f * .07], 1), N, kinds, size, int(q.integers(1e6)), .52, (.03, .10), .7); e = E(many // 2, e0, .515); tufted(a, at(e), up(e), kinds, size * 1.05, int(q.integers(1e6)), .60, (.0, .07), .7)
        def singles(kind, n, s0, s1, w=.24, e0=.04, tone=.6): e = E(n, e0, .52); o = off(n, w); N = np.stack([up(e)[:, 0] * .5 + q.normal(size=n) * .3, .45 + q.normal(size=n) * .2, np.sign(o[:, 2])], 1); G.leaves(a, kind, at(e) + o + UP * s1 * .3, np.stack([q.normal(size=n) * .7, -.75 + q.normal(size=n) * .3, np.sign(o[:, 2]) * .35], 1), N, q.uniform(s0, s1, n), np.clip(tone + q.normal(size=n) * .18, 0, 1), 1., .4)

        if plant == 'beans':
            for k in range(5): x = arr(q.normal() * .05, 0, (k - 2) * .085); e = np.linspace(.0, .47 + .04 * q.random(), 22); w = q.random() * 6; stalk(a, at(e if s > 0 else 1 - e) + x + np.stack([.016 * np.cos(e * 60 + w), 0 * e, .016 * np.sin(e * 60 + w)], 1), (.0055, .003), (.13, .21, .055), 4, .16)
            mats(('beanmat', 'heartmat', 'beanmat'), .37, int(46 * thick)); singles('runner', 120, .10, .165)
            n = 26; e = E(n, .10, .56); o = off(n, .27); G.leaves(a, 'raceme', at(e) + o, np.stack([q.normal(size=n) * .3 - s * .15, 1. + 0 * e, np.sign(o[:, 2]) * .45], 1), np.stack([q.normal(size=n) * .5, 0 * e - .3, np.sign(o[:, 2])], 1), q.uniform(.15, .23, n), .6, 1., .35)
            n = 24; e = E(n, .10, .50); o = off(n, .25); o[:, 0] -= s * .05; G.leaves(a, 'pods', at(e) + o, -UP + q.normal(size=(n, 3)) * .10, np.stack([q.normal(size=n) * .5, 0 * e, np.sign(o[:, 2])], 1), q.uniform(.21, .32, n), np.clip(.55 + q.normal(size=n) * .2, 0, 1), 1., .3)
        elif plant == 'squash':
            for k in range(3): x = arr(q.normal() * .04, 0, (k - 1) * .13); e = np.linspace(.0, .44 + .10 * q.random(), 14); stalk(a, at(e if s > 0 else 1 - e) + x + q.normal(size=(14, 3)) * .02 * (e[:, None] > 0), (.010, .005), (.14, .22, .07), 6, .12)
            singles('squash', int(125 * thick), .17, .29, .20, .03, .5); e = E(38, .05, .52); tufted(a, at(e), up(e), ('heartmat',), .34, int(q.integers(1e6)), .45, (-.02, .04), .7)
            for k, e in enumerate((.135, .20, .275, .345, .42, .49)): p = at(e if s > 0 else 1 - e) + arr(-s * (.05 if e < .3 else 0), -.04, (-.21, -.17, -.23, .20, -.20, -.12)[k]); small_squash(a, p, (.076, .092, .080, .094, .086, .066)[k], seed + k, (1., 1.12, .95, 1.05, 1.15, 1.)[k], k == 2)
            n = 10; e = E(n, .08, .52); o = off(n, .30); d = np.stack([q.normal(size=n) * .4 - s * .2, .35 + 0 * e, np.sign(o[:, 2])], 1); f = np.cross(d, [1., .3, .2]); R = q.uniform(.09, .125, n); G.leaves(a, 'trumpet', at(e) + o - unit(f) * R[:, None] * .5, f, d, R, .6, 1., .25)
        else:
            for k, w in enumerate((0, 2.4, 4.4)): e = np.linspace(.0, .50, 30); R = (.012, .040, .046)[k]; stalk(a, at(e if s > 0 else 1 - e) + np.stack([.030 * np.sin(e * 23) + .014 * np.sin(e * 61) + R * np.cos(e * 48 + w), 0 * e, .040 * np.sin(e * 19 + 1) + R * np.sin(e * 48 + w)], 1), ((.026, .012, .009)[k], .006), VINE, (8, 5, 5)[k], .11, gloss=.08)  # one old trunk, and two younger shoots that wind round it
            mats(('vinemat',), .40, int(48 * thick), .09); singles('vine', 110, .11, .19, .24, .10)
            for k, e in enumerate((.15, .195, .24, .28, .315, .35, .38, .405) if plant == 'purple' else (.165, .215, .26, .305, .35, .395, .44, .485)): p = at(e if s > 0 else 1 - e) + arr(-s * (.10 if e < .33 else .02) + q.normal() * .02, -.05, (-.22, .16, -.25, -.14, .20, -.23, -.10, -.20)[k]); L = q.uniform(.18, .25); grapes(a, p, L, L * q.uniform(.50, .62), seed + 20 + k, float(np.clip((1. if plant == 'purple' else .0) + q.normal() * .10, 0, 1)))
    # a warm lamp under the top, half in the leaves, and rails at the posts to hold on to while the engines rest
    for k in range(5):
        b = PI * (.26 + .12 * k); R = np.array([math.cos(b) * (hw - .10), hh - r + math.sin(b) * (r - .10), z]); u = np.array([-math.sin(b), math.cos(b), 0]); down = -np.array([math.cos(b), math.sin(b), 0]); go.beam(R - u * .13, R + u * .13, .030, .014, 'metal', (.115, .120, .110), b=.003, gloss=.45); go.beam(R - u * .12 + down * .009, R + u * .12 + down * .009, .020, .006, 'plast', GLOW, b=.002, emit=9., gloss=.3); G.light(a, R + down * .02, u, down, .24, .02, 2.3 * thick, GLOW, 170); G.light(a, R - down * .02, u, -down, .24, .02, 1.5 * thick, GLOW, 175)
    for s_ in (-1, 1):  # and one low down at every foot, behind the leaves
        for y_, n_ in ((.42, (-.25 * s_, .5, -1.)), (1.25, (-.5 * s_, .2, -1.)), (.75, (-.4 * s_, .4, 1.))): G.light(a, (s_ * (hw - .10), y_, z + .42 * np.sign(n_[2])), (0, 1, 0), -np.array(n_) * [0, 0, 1.] + np.array([s_ * .45, .15, 0]), .50, .05, 15. * thick, GLOW, 175)
    for s_ in (-1, 1): rail(a, (s_ * (hw - .03), .62, z), (s_ * (hw - .03), 1.52, z), n=(-s_, 0, 0), tint=(.040, .062, .036))

# ---- in pots
def bush(a, c, hh, R, kind, n, size, seed, tone, stem=(.12, .19, .055), r=.008):
    """A small bush: a stem that forks, and leaves at the ends of its twigs. Gives back where fruit can hang"""
    q = q_(seed); c = np.asarray(c, float); ends = []; fork = c + UP * hh * .30; stalk(a, [c, c + UP * hh * .15 + arr(.01, 0, 0), fork], (r, r * .85), stem, 6)
    for i in range(6): o = out(i * GOLD + q.random() * .5); k = (i + .5) / 6; e = fork + o * R * (.85 - .45 * k) * q.uniform(.85, 1.1) + UP * hh * (.25 + .45 * k); S = stalk(a, [fork, fork + (e - fork) * .5 + UP * .03, e], (r * .7, r * .35), stem, 5, .06, G.mid(a.goods)); ends += [S[int(len(S) * f)] for f in (.45, .7)] + [S[-1]]
    ends = np.array(ends); p = ends[q.integers(0, len(ends), n)] + q.normal(size=(n, 3)) * R * .10; o = unit((p - fork) * [1, .35, 1] + q.normal(size=(n, 3)) * .06); G.leaves(a, kind, p, o + UP * q.uniform(-.55, .35, n)[:, None], UP + o * .3 + q.normal(size=(n, 3)) * .3, size * q.uniform(.7, 1.15, n), np.clip(tone + q.normal(size=n) * .15, 0, 1), .9, .35); return ends, fork, q
def pepper(a, c, hh, seed, sort=0):
    """sort: 0 mostly red, 1 yellow and red"""
    ends, m, q = bush(a, c, hh, .30, 'lemon', 104, .150, seed, .85)
    for k, i in enumerate((1, 4, 7, 10, 13, 16, 3, 9)): p = ends[i] + unit((ends[i] - m) * [1, 0, 1]) * .035 - UP * .02; col = (((.60, .018, .010), (.78, .42, .015), (.62, .022, .012), (.085, .200, .025), (.80, .20, .010)), ((.80, .44, .015), (.62, .020, .010), (.80, .42, .015), (.78, .46, .02), (.62, .022, .012)))[sort][k % 5]; L, r = q.uniform(.085, .115), q.uniform(.033, .041); gourd(a, p - UP * (L + .02), [(.001, .010), (r * .45, .0), (r * .78, L * .22), (r * .98, L * .64), (r * .94, L * .84), (r * .55, L * .98), (.001, L * .93)], col, 2, .13, seed + k, 14, 7, q.random() * 6, q.normal() * .15, q.normal() * .15, .66, np.array(col) * .7, g=G.mid(a.goods) if k % 3 == 2 else None); stalk(a, [p - UP * (.02 + L * .10), p, p + UP * .02], (.0065, .004), (.12, .22, .05), 5, .02, G.mid(a.goods))
def eggplant(a, c, hh, seed):
    ends, m, q = bush(a, c, hh, .32, 'runner', 44, .20, seed, .30, (.10, .060, .085), .010)
    for k, i in enumerate((1, 4, 7, 10, 13)): p = ends[i] + unit((ends[i] - m) * [1, 0, 1]) * .05 - UP * .01; L, r = q.uniform(.15, .20), q.uniform(.038, .048); gourd(a, p - UP * (L + .03), [(.001, 0), (r * .62, L * .05), (r, L * .28), (r * .90, L * .55), (r * .62, L * .82), (r * .42, L * .97), (.001, L)], (.030, .009, .040), 0, 0, seed + k, 16, 9, q.random() * 6, q.normal() * .10, q.normal() * .10, .74, (.060, .016, .070)); gourd(a, p - UP * (L * .16 + .03), [(r * .74, -.012), (r * .66, L * .06), (r * .30, L * .18), (.006, L * .20)], (.10, .17, .055), 5, .45, seed + k, 15, 4, 0, 0, 0, .3, (.09, .15, .05), g=G.mid(a.goods)); stalk(a, [p - UP * .035, p + UP * .005, p + UP * .03], (.0065, .005), (.10, .15, .055), 5, .02, G.mid(a.goods))
def grow(a, tools):
    global G, cm; G, cm = tools, tools.cm
    with a.side(0, G.Y):
        path(a)
        for k, ((z, hw, hh, thick), sides) in enumerate(zip(G.PLAN['arches'], (('beans', 'purple'), ('squash', 'golden')))): arch(a, z, hw, hh, 31 + 10 * k, thick, sides)
