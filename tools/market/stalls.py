# Huts, goods, lamps, trees. g: big plain parts (light in a picture), v: small round things (light in their corners), f: fir green (thin cards)
import math, os, numpy as np
from geo import Geo, R, noise, unit, frame, rot, LAY
import town as T
HERE = {}  # folder with the lightened models, set by build.py
BULBS, LINES, COL, MARK = [], [], [], {}   # little lamps; glowing lines that stand for them when the light is worked out; what a cat cannot walk through; places the game needs
HONEY, RED, SOOT = (.56, .315, .115), (.30, .028, .024), (.035, .033, .032); LAMP = (1., .66, .34); STRING = (1., .70, .40)
W = lambda g, p: tuple((g.M[-1] @ np.array([*p, 1.]))[:3])
yaw = lambda g: math.atan2(g.M[-1][0, 2], g.M[-1][2, 2])
def col(g, c, d, tag=None): p = W(g, c); COL.append(dict(x=round(p[0], 3), z=round(p[2], 3), hx=d[0] / 2, hz=d[2] / 2, bottom=round(p[1] - d[1] / 2, 3), top=round(p[1] + d[1] / 2, 3), yaw=round(yaw(g), 4), **({'tag': tag} if tag else {})))
def mark(g, n, p, turn=0): q = W(g, p); MARK[n] = dict(x=round(q[0], 3), y=round(q[1], 3), z=round(q[2], 3), yaw=round(yaw(g) + turn, 4))
def glow(g, p, r, power, colour=LAMP): T.GLOW.append((W(g, p), r, power, colour))
vary = lambda c, k=.12: tuple(np.array(c) * (1 + k * (2 * R.random() - 1)) * (1 + .3 * k * (2 * R.random(3) - 1)))

def string(g, v, pts, step=.10, colour=STRING, size=.011, group=0, sag=0., power=1., wire=True, k=1.):
    """A string of little lamps along a line. group: which of them go on together"""
    P = np.array(pts, float); seg = []
    for a, b in zip(P, P[1:]): n = max(2, int(math.dist(a, b) / .25)); t = np.linspace(0, 1, n + 1)[:-1 if b is not P[-1] else None, None]; q = a * (1 - t) + b * t; q[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]; seg.append(q)
    q = np.concatenate(seg); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]); n = max(1, int(d[-1] / step)); s = (np.arange(n) + .5) * d[-1] / n; B = np.stack([np.interp(s, d, q[:, i]) for i in range(3)], 1); B = B + (R.random((n, 3)) - .5) * [.012, .012, .012] * (1 if step < .3 else 4); M = g.M[-1]; w = B @ M[:3, :3].T + M[:3, 3]
    for p in w: BULBS.append((*p, *(np.array(colour) * (.85 + .3 * R.random())), size * (.9 + .2 * R.random()), group, k))
    LINES.append((q @ M[:3, :3].T + M[:3, 3], .10 * power * k / step, colour, group)); wire and v.tube(q, .0028, 4, 'paint', (.02, .035, .02), caps=False)
def prop(v, name, at=(0, 0, 0), ay=0, k=1., tint=(1, 1, 1), snow=0., ax=0, az=0, gloss=.22, glass=True):
    d = np.load(f"{HERE['props']}/{name}.npz"); lay = str(d['layer'])
    with v.at(at, ay, ax, az, k): v.put(d['p'], d['n'], d['uv'], d['tri'], lay, tint, gloss=gloss, snow=np.clip(d['n'][:, 1], 0, 1) * snow if snow else 0.); glass and len(d['glass']) and v.put(d['p'], d['n'], d['uv'], d['glass'], 'paint', (.10, .07, .04), gloss=.95)
def twig(f, at, dr, up, L, tint=(.46, .52, .50), snow=0., c=None, bend=.15):
    """A fir twig from its root along dr"""
    dr = unit(np.array(dr, float)); up = unit(np.array(up, float) - dr * np.dot(up, dr) + 1e-6); s = np.cross(dr, up); c = int(R.integers(4)) if c is None else c; u0, v0 = (c % 2) * .5, (c // 2) * .5; P, N, U = [], [], []; w = L * .46
    for i, t in enumerate((0, .5, 1.)): m = np.array(at) + dr * L * t - up * bend * L * t * t; [P.append(m + s * sx * w - up * abs(sx) * 0) or N.append(unit(up + .35 * s * sx)) or U.append((u0 + .25 + sx * .235, v0 + .008 + t * .48)) for sx in (-1, 1)]
    f.put(P, N, U, [[0, 1, 3], [0, 3, 2], [2, 3, 5], [2, 5, 4]], 'needle', vary(tint, .25), gloss=.12, snow=snow)
def garland(f, v, pts, r=.10, dens=105, sag=0., balls=0, snow=.25, lamps=True, tint=(.40, .47, .44)):
    P = np.array(pts, float); out = []
    for a, b in zip(P, P[1:]): L = math.dist(a, b); t = np.linspace(0, 1, max(2, int(L * dens)))[:, None]; q = a * (1 - t) + b * t; q[:, 1] -= sag * 4 * (t * (1 - t))[:, 0]; out.append(q)
    q = np.concatenate(out); d = unit(np.gradient(q, axis=0)); v.tube(q[::max(1, len(q) // 24)], .012, 5, 'dark', (.06, .05, .03))
    for i, (p, t) in enumerate(zip(q, d)):
        a = i * 2.4; u = unit(np.cross(t, [.1, 1, .2])); w = np.cross(t, u); o = u * math.cos(a) + w * math.sin(a); twig(f, p, o + t * (.8 if i % 2 else -.8) + [0, -.15, 0], o * .3 + np.array([0, .8, 0]) + .5 * np.cross(t, o), r * (1.35 + .6 * R.random()), tint, snow=snow * max(0, o[1] + .2), c=2 + i % 2 if i % 5 else 1)
    for _ in range(balls): p = q[int(R.integers(len(q)))]; a = R.random() * 6.3; bauble(v, p + np.array([math.cos(a) * r * .5, -r * .55, abs(math.sin(a)) * r * .8]), .024 + .010 * R.random(), None, [(.42, .02, .02), (.55, .32, .06), (.40, .02, .025)][int(R.integers(3))])
    if lamps: string(v, v, [p + [0, .3 * r, .45 * r] for p in q[::max(1, len(q) // 30)]], .16, wire=False)
def bauble(v, at, r, design=None, tint=(1, 1, 1), hook=True, ay=None, seg=14):
    """A glass ball with its little cap. design: one of the eight painted ones"""
    with v.at(at, R.random() * 6.3 if ay is None else ay):
        if design is None: v.ball((0, 0, 0), r, 'paint', tint, seg, seg * 5 // 8, gloss=.93)
        else: v.ball((0, 0, 0), r, 'globes', tint, seg, seg * 5 // 8, uv=(1, 1), cell=((design % 2) * .5, 1 - (design // 2 + 1) * .25, .5, .25), gloss=.88)
        if hook: v.lathe([(r * .24, r * .95), (r * .24, r * 1.14), (.0008, r * 1.17)], 8, 'paint', (.62, .42, .14), gloss=.7, hard=(1,)); v.tube([(0, r * 1.15, 0), (r * .1, r * 1.34, 0), (r * .02, r * 1.44, 0)], .0011, 3, 'paint', (.5, .36, .12), caps=False)
def star(v, at, r=.24, ay=0, tint=(1., .56, .15), emit=2.2):
    """A paper star with a lamp in it"""
    with v.at(at, ay):
        g = (1 + 5 ** .5) / 2; D = [np.array(p, float) for p in [(0, s, t * g) for s in (-1, 1) for t in (-1, 1)] + [(s, t * g, 0) for s in (-1, 1) for t in (-1, 1)] + [(t * g, 0, s) for s in (-1, 1) for t in (-1, 1)] + [(a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]]
        for q in D:
            q = unit(q); u = unit(np.cross(q, [.3, 1, .2])); w = np.cross(q, u); L = r * (1.0 if q[2] < .9 else .75); k = r * .19
            for i in range(4): a, b = [(u * math.cos(t) + w * math.sin(t)) * k + q * r * .26 for t in (i * math.pi / 2, (i + 1) * math.pi / 2)]; e = q * L; n = unit(np.cross(b - a, e - a)); s = .72 + .28 * (i % 2); v.put([a, b, e], [n] * 3, [(0, 0), (.1, 0), (.05, .2)], [[0, 1, 2]], 'paint', np.array([tint, tint, np.array(tint) * [1, .82, .6]]) * s, emit=[emit * 1.2, emit * 1.2, emit * .55])
    glow(v, at, r * .5, .16, tint)
def snowslab(g, o, U, V, n, t=.10, seed=0, bare=.0):
    """Snow on a slope: o corner at the eave, U along it, V up. Its lower rim is torn and hangs over a little"""
    U, V, n, o = [np.array(q, float) for q in (U, V, n, o)]; lu, lv = np.linalg.norm(U), np.linalg.norm(V); nu, nv = max(6, int(lu / .07)), max(6, int(lv / .07))
    def f(u, v):
        e0 = bare * lv * (.5 + .5 * noise(u * lu, 0 * u, 2.3, seed)) / lv + .02 * noise(u * lu, 0 * u, 9, seed + 1); w = e0 + (1 - e0) * v; e = np.clip(np.minimum(np.minimum(u, 1 - u) * lu, np.minimum(v * 1.0, 1.02 - v) * lv) / .085, 0, 1); h = t * np.sqrt(1 - (1 - e) ** 2) * (1 + .30 * noise(u * lu, w * lv, 2.0, seed + 2)); h = h - .012 * (e < .02); lip = -.05 * (1 - np.clip(v * lv / .12, 0, 1)) * np.sin(math.pi * np.clip(e, 0, 1)); return tuple(o[i] + U[i] * u + V[i] * (w + lip / lv) + n[i] * h for i in range(3))
    g.sheet(f, nu, nv, 'snow', (.84, .87, .92), uv=lambda u, v: (u * lu / 2.2 + seed * .37, v * lv / 2.2), flip=np.dot(np.cross(V, U), n) < 0, snow=1.)

def boards(g, x0, x1, y0, y1, z, face=1, h=.128, t=.026, tint=HONEY, layer='pine', axis='x', cut=None, near=True):
    """A wall of boards that lie one on the other. axis: along x or z. cut(y): where they end, for a gable"""
    n = max(1, round((y1 - y0) / h)); h = (y1 - y0) / n
    if not near:
        a = cut(y1) if cut else (x0, x1); q = [(x0, y0), (x1, y0), (a[1], y1), (a[0], y1)]; P = [(x, y, z) if axis == 'x' else (z, y, x) for x, y in q]; nn = (0, 0, face) if axis == 'x' else (face, 0, 0); P = P if np.dot(np.cross(np.subtract(P[1], P[0]), np.subtract(P[2], P[0])), nn) > 0 else P[::-1]; g.poly(P, 'hinoki', tuple(np.array(tint) * 1.1), n=nn, axes=((1, 0, 0) if axis == 'x' else (0, 0, 1), (0, 1, 0))); return
    for i in range(n):
        y = y0 + (i + .5) * h; a, b = cut(y) if cut else (x0, x1); b - a > .06 and g.box(((a + b) / 2, y, z) if axis == 'x' else (z, y, (a + b) / 2), (b - a, h - .004, t) if axis == 'x' else (t, h - .004, b - a), layer, vary(tint), b=.005, gloss=.42)

def hut(g, v, f, w=2.9, d=2.3, H=2.16, rise=.92, tint=HONEY, sign=None, counter=.94, near=True, closed=False, seed=0, sides=(1, 1), roofc=RED, garl=True, star_=True, snow=.11, out=.34, lamp=1., over=(.50, .22, .20), bare=.10, front_low=True, strings=True, group=0):
    """A market hut. Its open front looks along z. over: how far the roof stands out in front, at the sides, behind"""
    tint = HERE.get('stain') or tint; x, z = w / 2, d / 2; p = .085; ph = H + .02; st = tuple(np.array(tint) * .92); K = dict(gloss=.42)
    g.box((0, .045, 0), (w + .04, .09, d + .04), 'dark', (.10, .075, .055), b=.01)
    for sx in (-1, 1):
        for sz in (-1, 1): g.box((sx * (x - p / 2), ph / 2 + .05, sz * (z - p / 2)), (p, ph, p), 'pine', vary(st), b=.008, **K)
        g.beam((sx * (x - p / 2), H + .02, -z - over[2] + .04), (sx * (x - p / 2), H + .02, z + over[0] - .05), p, .11, 'pine', vary(st), b=.008, **K)
        if sides[(sx + 1) // 2]: boards(g, -z + p, z - p, .09, H - .04, sx * (x - .016), sx, tint=tint, axis='z', near=near)
    boards(g, -x + p, x - p, .09, H - .04, -z + .016, -1, tint=tint, near=near); near or boards(g, -x + p, x - p, .09, H - .04, -z + .03, 1, tint=tint, near=False)
    if front_low: boards(g, -x + p, x - p, .09, counter - .03, z - .02, 1, tint=tint, near=near)
    for yy, zz in ((H - .02, z - p / 2), (H + .02, -z + p / 2)): g.box((0, yy, zz), (w - .02, .14, p * .8), 'pine', vary(st), b=.008, **K)
    gable = lambda y: ((-x + .02) * max(0, 1 - (y - H - .05) / rise * (x / (x + over[1])) * 1.06), (x - .02) * max(0, 1 - (y - H - .05) / rise * (x / (x + over[1])) * 1.06)); [boards(g, -x, x, H + .06, H + rise * .90, zz, fc, tint=tint, cut=gable, near=near) for zz, fc in ((z - .03, 1), (-z + .03, -1))]
    if front_low:
        g.box((0, counter, z + out / 2 - .18), (w + .02, .045, out + .36), 'pine', vary(tint, .06), b=.012, gloss=.5)
        for sx in (-1, 0, 1): g.beam((sx * (x - .25), counter - .28, z), (sx * (x - .25), counter - .03, z + out - .05), .05, .06, 'pine', vary(st), b=.006)
    # the roof: boards below, red sheet on top, snow over it
    X = x + over[1]; y0 = H + .075 - rise * (over[1] / x) * .0; z0, z1 = -z - over[2], z + over[0]; sl = math.hypot(X, rise); ny = X / sl; nx = rise / sl; nb = 7 if near else 1
    for sx in (-1, 1):
        for i in range(nb): a, b = i / nb, (i + 1) / nb; m = (a + b) / 2; g.beam((sx * X * (1 - m), y0 + rise * m, z0 + .02), (sx * X * (1 - m), y0 + rise * m, z1 - .02), sl / nb - .004, .020, 'pine' if near else 'hinoki', vary(tint), roll=-sx * math.atan2(rise, X) * 1, b=.003, gloss=.3)
        o = np.array([sx * X, y0 + .020, z0]); n = np.array([sx * nx, ny, 0]); V_ = np.array([-sx * X, rise, 0.]); L = z1 - z0; q = [o + n * .010, o + n * .010 + [0, 0, L], o + n * .010 + V_ + [0, 0, L], o + n * .010 + V_]; q = q if sx > 0 else q[::-1]; q = q if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) > 0 else q[::-1]; g.poly(q, 'paint', roofc, axes=((0, 0, 1), unit(V_)), gloss=.55, snow=.15)
        if near: [g.beam(o + n * .02 + [0, 0, s], o + n * .02 + V_ + [0, 0, s], .022, .026, 'paint', roofc, b=.006, gloss=.55, roll=0) for s in np.linspace(.02, L - .02, max(3, int(L / .42)))]; g.box(tuple(o + [0, -.02, L / 2]), (.018, .05, L), 'paint', roofc, b=.004, gloss=.5)
        if snow: snowslab(g, o + n * .022 + [0, 0, .01], np.array([0, 0, L - .02]), V_ * 1.02, n, snow, seed * 7 + sx + 3, bare)
        for zz in (z1, z0): g.beam((sx * (X + .02), y0 - .055, zz), (0, y0 + rise - .035, zz), .022, .15, 'pine', vary(tint, .05), b=.006, gloss=.42)
        if near: [T.icicle(g, (sx * (X + .035), y0 - .03, z0 + .1 + R.random() * (L - .2)), .05 + .20 * R.random() ** 2, .008) for _ in range(9)]
        if strings: string(g, v, [(sx * (X + .01), y0 - .10, z1 + .03), (sx * .02, y0 + rise - .10, z1 + .03)], .105 if near else .16, group=group); near and string(g, v, [(sx * (X + .03), y0 - .09, z1 - .05), (sx * (X + .03), y0 - .09, z0 + .05)], .15, group=group, sag=.05)
    snowslab(g, (-.16, y0 + rise + .02, z0 + .01), (0, 0, z1 - z0 - .02), (.32, 0, 0), (0, 1, 0), snow * .8, seed + 50) if snow and near else None
    if star_: star(v, (0, y0 + rise + .10, z1 + .09), .23 if near else .20)
    if sign is not None:
        c = (sign % 2) * .5, 1 - (sign // 2 + 1) / 10; sw, sh = 1.36, .34; g.box((0, H + .30, z + .010), (sw + .03, sh + .03, .04), 'dark', (.16, .09, .06), b=.008); g.put([(-sw / 2, H + .30 - sh / 2, z + .0315), (sw / 2, H + .30 - sh / 2, z + .0315), (sw / 2, H + .30 + sh / 2, z + .0315), (-sw / 2, H + .30 + sh / 2, z + .0315)], [(0, 0, 1)] * 4, [(c[0] + .002, c[1] + .001), (c[0] + .498, c[1] + .001), (c[0] + .498, c[1] + .098), (c[0] + .002, c[1] + .098)], [[0, 1, 2], [0, 2, 3]], 'signs', gloss=.3)
    if garl: garland(f, v, [(-x + .02, H - .10, z + .07), (0, H - .10, z + .07), (x - .02, H - .10, z + .07)],   .085, 105 if near else 60, .05, 9 if near else 0)
    if closed: boards(g, -x + p, x - p, counter, H - .08, z - .03, 1, tint=tuple(np.array(tint) * .9), near=near)
    elif lamp:
        lz = z - .22  # over the counter, so that it lights the face behind it, and one further in for the shelves
        for lx, lzz, pw in ((-.52, lz, .85), (.62, lz, .85), (0, -.35, .55)): glow(g, (lx, H - .22, lzz), .06, pw * lamp); v.ball((lx, H - .22, lzz), .032, 'paint', (1., .72, .42), 12, 8, emit=11.); v.tube([(lx, H + .30, lzz), (lx, H - .19, lzz)], .004, 5, 'iron', (.05, .05, .05)); with_shade(v, (lx, 0, lzz), H - .17, (.05, .09, .07))
    # what stops a cat: walls, counter, roof
    if front_low: col(g, (0, counter / 2 + .01, z - .03), (w, counter + .02, .08)); col(g, (0, counter - .0, z + out / 2 - .18), (w + .02, .05, out + .36))
    col(g, (0, H / 2, -z + .03), (w, H, .07)); [col(g, (s * (x - .03), H / 2, 0), (.07, H, d)) for k, s in enumerate((-1, 1)) if sides[k]]; closed and col(g, (0, H / 2, z - .03), (w, H, .08)); not sides[0] and [col(g, (-x + .04, H / 2, s * (z - .04)), (.09, H, .09)) for s in (-1, 1)]; not sides[1] and [col(g, (x - .04, H / 2, s * (z - .04)), (.09, H, .09)) for s in (-1, 1)]
    p_ = W(g, (0, 0, (z1 + z0) / 2)); COL.append(dict(roof=1, x=round(p_[0], 3), z=round(p_[2], 3), hx=round(X, 3), hz=round((z1 - z0) / 2, 3), y0=round(y0 + .03, 3), y1=round(y0 + rise + .09, 3), yaw=round(yaw(g), 4)))
def shelf(g, x0, x1, y, z, d=.26, tint=HONEY, n=3): g.box(((x0 + x1) / 2, y - .011, z), (x1 - x0, .022, d), 'pine', vary(tint), b=.004, gloss=.4); [g.box((x, y - .07, z - .02), (.025, .10, d - .06), 'pine', vary(tint), b=.004) for x in np.linspace(x0 + .08, x1 - .08, n)]

# ---- the potter's goods
def plate(v, at, r=.13, design=0, ay=0, ax=0, az=0, seg=28):
    c = ((design % 4) * .25, 1 - (design // 4 + 1) * .25, .25, .25); k = dict(gloss=.80)
    with v.at(at, ay, ax, az): v.lathe([(r, r * .17), (r * .98, r * .185), (r * .70, r * .075), (0.0005, r * .055)], seg, 'plates', uv='flat', cell=c, **k); v.lathe([(r * .5, 0), (r * .60, 0), (r * .97, r * .14), (r, r * .17)], seg, 'plaster', (.30, .13, .07), gloss=.45)
def stood(v, at, r, design, ay=0, lean=.22): plate(v, (at[0], at[1] + r * math.cos(lean), at[2]), r, design, ay, math.pi / 2 - lean, 0)
def pot(v, at, prof, h, band=0, tint=(1, 1, 1), handle=None, ay=0, k=1., inside=(.32, .16, .09), rep=1, gloss=.78, seg=24, clay=False):
    """Turned things: prof as (radius, height) up to the rim"""
    c = (0, .25 - (band + 1) / 16, 1, 1 / 16); q = [(a * k, b * h * k) for a, b in prof]; rim = q[-1]
    with v.at(at, ay):
        if clay: b_ = np.linspace(q[0][1], q[-1][1], 26); r_ = np.interp(b_, [y for _, y in q], [x for x, _ in q]) * (1 + .011 * np.sin(b_ * 520)); v.lathe(list(zip(r_, b_)), seg + 6, 'plaster', tint, gloss=gloss * .45, cell=(.3, .2, .10, .6))
        else: v.lathe(q, seg, 'plates', tint, uv=(rep, 1), cell=c, gloss=gloss)
        v.lathe([rim, (rim[0] - .004 * k, rim[1] + .003 * k), (rim[0] - .009 * k, rim[1] - .004 * k)] + [(max(.001, a - .010 * k), b) for a, b in q[::-1][1:-1]] + [(.001, q[0][1] + .012 * k)], seg, 'plaster', inside, gloss=.6)
        if handle: y0, y1, o = handle; r0 = np.interp(y0 * h * k, [b for _, b in q], [a for a, _ in q]); r1 = np.interp(y1 * h * k, [b for _, b in q], [a for a, _ in q]); v.tube([(r0 - .004, y0 * h * k, 0), (r0 + o * .7 * k, (y0 * .85 + y1 * .15) * h * k, 0), (r0 + o * k, (y0 + y1) / 2 * h * k, 0), (r1 + o * .8 * k, (y1 * .9 + y0 * .1) * h * k, 0), (r1 - .004, y1 * h * k, 0)], [.0085 * k, .0075 * k, .007 * k, .0075 * k, .0085 * k], 8, 'plaster', inside, gloss=.7)
MUG = [(.036, 0), (.040, .02), (.044, .30), (.043, .70), (.040, .97), (.041, 1)]; JUG = [(.045, 0), (.052, .03), (.078, .22), (.085, .38), (.070, .60), (.046, .76), (.044, .86), (.056, 1)]; BOWL = [(.045, 0), (.050, .06), (.085, .45), (.104, .85), (.108, 1)]; VASE = [(.040, 0), (.046, .03), (.066, .30), (.060, .55), (.032, .80), (.030, .88), (.044, 1)]
CLAY = [(.52, .22, .12), (.42, .20, .11), (.58, .27, .15)]
def goods(v, kind, at, ay=None, k=1.):
    ay = R.random() * 6.3 if ay is None else ay; b = int(R.integers(4)); k *= .94 + .12 * R.random()
    if kind == 'mug': pot(v, at, MUG, .09, b, handle=(.18, .82, .030), ay=ay, k=k)
    if kind == 'jug': pot(v, at, JUG, .23, b, handle=(.40, .92, .050), ay=ay, k=k)
    if kind == 'bowl': pot(v, at, BOWL, .085, b, ay=ay, k=k)
    if kind == 'vase': pot(v, at, VASE, .20, b, ay=ay, k=k)
    if kind == 'raw': pot(v, at, [JUG, VASE, BOWL][int(R.integers(3))], [.23, .2, .085][int(R.integers(3))], tint=vary(CLAY[int(R.integers(3))]), inside=(.42, .19, .10), gloss=.10, clay=True, ay=ay, k=k)
def bell(v, at, k=1., tint=None):
    t = tint or vary(CLAY[int(R.integers(3))])
    with v.at(at, R.random() * 6.3, 0, 0, k): v.lathe([(.034, 0), (.036, .004), (.029, .022), (.024, .045), (.014, .060), (.001, .064)], 18, 'plaster', t, gloss=.35); v.lathe([(.001, .055), (.020, .043), (.031, .003), (.034, 0)], 18, 'plaster', tuple(np.array(t) * .5)); v.ball((0, .004, 0), .008, 'plaster', t, 8, 6); v.tube([(0, .060, 0), (0, .082, 0)], .003, 5, 'leather', (.2, .12, .06))

def chestnut(v, at, k=1., ay=None, tip=None, cooked=False, lod=8):
    """Glossy brown, broad below and drawn out to a point, one side flatter than the other, a dull patch at the foot. In the heat it goes black in places, and the cut opens and shows what is inside"""
    t = np.array(vary([(.165, .080, .043), (.122, .056, .031), (.205, .108, .060)][int(R.integers(3))] if not cooked else (.150, .072, .040), .25)); tp = R.normal(size=3) * .75 if tip is None else tip; ph = R.random() * 6.3; m = lod
    pr = np.array([(.0002, -.0098), (.0092, -.0096), (.0142, -.0078), (.0172, -.0032), (.0172, .0016), (.0148, .0062), (.0100, .0100), (.0046, .0126), (.0014, .0152), (.0002, .0168)])
    with v.at(at, R.random() * 6.3 if ay is None else ay, tp[0], tp[2], k * 1.10):
        a, b = np.meshgrid(np.linspace(0, 1, m + 1), np.linspace(0, 1, len(pr))); th = a * 6.2832; burnt = np.clip(.5 + .8 * np.sin(th + ph) + .5 * np.sin(b * 7 + ph * 2) - (.35 if cooked else 1.2), 0, 1)[..., None]; foot = (b < .25)[..., None]; c = np.where(foot, np.array([.170, .120, .078]), t * (1 - .82 * burnt)); streak = 1 + .10 * np.sin(th * m / 2 + ph)[..., None]
        i = lambda q: np.clip(np.round(q * (len(pr) - 1)).astype(int), 0, len(pr) - 1); v.sheet(lambda a, b: (pr[i(b), 0] * np.sin(a * 6.2832), pr[i(b), 1], pr[i(b), 0] * np.cos(a * 6.2832) * np.where(np.cos(a * 6.2832) < 0, .56, .86)), m, len(pr) - 1, 'paint', c * streak, flip=False, gloss=np.where(b < .25, .12, .66 - .3 * burnt[..., 0]))
        if cooked: w = .0024 + .0028 * R.random(); v.sheet(lambda a, b: ((b - .5) * .024, .0012 + (a - .5) * 2 * w * np.sin(math.pi * np.clip(b, .02, .98)) ** .7 + .0030 * np.sin(b * 3.1), .0149 - .0052 * ((b - .5) * 2) ** 2 + .0006 * np.sin(math.pi * a)), 3, 6, 'paint', (.62, .45, .21), flip=False, gloss=.2)
def drop(v, at, r, tint):
    """Glass that was drawn out long while it was hot"""
    with v.at(at, R.random() * 6.3): v.lathe([(.0004, -r * 2.5), (r * .10, -r * 2.2), (r * .30, -r * 1.75), (r * .72, -r * 1.0), (r * .92, -r * .35), (r * .86, r * .25), (r * .52, r * .75), (r * .22, r * .95)], 14, 'paint', tint, gloss=.93); v.lathe([(r * .24, r * .92), (r * .24, r * 1.14), (.0008, r * 1.17)], 8, 'paint', (.62, .42, .14), gloss=.7, hard=(1,))
def cone(v, at, ax=0, az=0, ay=0, full=True, k=1.):
    """A paper cone, filled with hot chestnuts"""
    with v.at(at, ay, ax, az, k):
        v.lathe([(.002, 0), (.043, .165)], 14, 'paint', (.52, .39, .24)); v.lathe([(.0425, .165), (.004, .010)], 14, 'paint', (.42, .31, .19))
        if full: [chestnut(v, (math.cos(i * 2.4) * .018 * (i > 0) * (1 + .4 * (i > 5)), .150 + .010 * R.random() + (.010 if i < 4 else 0), math.sin(i * 2.4) * .018 * (i > 0) * (1 + .4 * (i > 5))), .85, cooked=i % 3 == 0, lod=6) for i in range(9)]
def sack(v, at, r=.20, h=.42, ay=0, fill=True, tint=(.40, .28, .16)):
    with v.at(at, ay):
        def f(a, b): t = a * 2 * math.pi; y = b * h * 1.12; rr = r * (1 + .10 * np.sin(b * 3.0) + .035 * np.sin(t * 3 + 1) + .03 * np.sin(t * 7 + b * 6) * b - .10 * (b > .93)); y = np.where(b > .9, h * (1.008 - (b - .9) * 1.3), y); rr = rr * (1 + .14 * np.clip((b - .84) / .08, 0, 1)) * (.80 + .20 * np.clip(b / .12, 0, 1) ** .5); return rr * np.sin(t), y, rr * np.cos(t)
        v.sheet(f, 30, 16, 'sack', tint, uv=lambda a, b: (a * 4, b * 1.6), flip=True); v.lathe([(r * .99, h * .98), (r * .93, h * .80)], 24, 'sack', tuple(np.array(tint) * .6)); 
        if fill: v.sheet(lambda a, b: (r * .95 * b * np.sin(a * 6.2832), h * (.80 + .10 * (1 - b * b)), r * .95 * b * np.cos(a * 6.2832)), 14, 4, 'paint', (.05, .022, .012), flip=False); [chestnut(v, (math.cos(i * 2.4) * r * .9 * math.sqrt(i / 60), h * (.81 + .11 * (1 - i / 60)) + .012 * R.random(), math.sin(i * 2.4) * r * .9 * math.sqrt(i / 60)), 1., lod=7) for i in range(60)]
def log(v, a, b, r, tint=(.13, .10, .08)): v.tube([a, tuple((np.array(a) + b) / 2 + R.normal(size=3) * .006), b], [r, r * 1.03, r * .97], 9, 'dark', vary(tint, .25), caps=False); d = unit(np.subtract(b, a)); [v.tube([p, tuple(np.array(p) + d * s * .0015)], [r * .97, r * .97], 9, 'hinoki', vary((.48, .32, .18))) for p, s in ((a, -1), (b, 1))]
def lantern(v, at, ay=0, k=.62, on=True, power=.10): prop(v, 'wooden_lantern_01', at, ay, k, glass=not on); on and (v.lathe([(.004, .10 * k), (.014 * k * 1.3, .20 * k), (.001, .31 * k)], 8, 'paint', (1., .55, .18), emit=14.) if False else _flame(v, (at[0], at[1] + .20 * k, at[2]), k), glow(v, (at[0], at[1] + .24 * k, at[2]), .02, power, (1., .52 if power < .2 else .66, .20 if power < .2 else .36)))
def _flame(v, at, k=1.):
    with v.at(at): v.lathe([(.016 * k, -.08 * k), (.016 * k, 0), (.001, .002)], 10, 'paint', (.8, .72, .55), hard=(1,)); v.lathe([(.001, .006 * k), (.009 * k, .020 * k), (.006 * k, .040 * k), (.0005, .064 * k)], 8, 'paint', (1., .58, .20), emit=16.)

def with_shade(v, at, y, tint):
    """An enamel shade over a bulb"""
    with v.at(at): v.lathe([(.125, y - .03), (.115, y - .012), (.035, y + .06), (.022, y + .09), (.012, y + .11)], 20, 'paint', tint, gloss=.62); v.lathe([(.021, y + .088), (.034, y + .058), (.114, y - .014), (.124, y - .032)], 20, 'paint', (.8, .78, .7), gloss=.4)

# ---- the three finished stalls
def chestnuts(g, v, f):
    """Nea Costel's place: a black drum with embers, a roof on four posts, a table with paper cones. Open to all sides"""
    w, d, H = 2.7, 2.0, 2.16; x, z = w / 2, d / 2; t = tuple(np.array(HONEY) * .72)
    for sx in (-1, 1):
        for sz in (-1, 1): y = H + (.30 if sz > 0 else 0); g.box((sx * x, y / 2, sz * z), (.10, y, .10), 'dark', vary((.17, .115, .075)), b=.012); col(g, (sx * x, y / 2, sz * z), (.11, y, .11)); g.box((sx * x, .03, sz * z), (.20, .06, .20), 'dark', (.10, .08, .06), b=.01); g.beam((sx * x, y - .42, sz * z), (sx * (x - .40), y - .04, sz * z), .055, .07, 'dark', vary((.17, .115, .075)), b=.006)
        g.beam((sx * x, H + .02 - .045, -z - .25), (sx * x, H + .32 + .045, z + .35), .08, .11, 'dark', vary((.17, .115, .075)), b=.008)
    for sz in (-1, 1): y = H + (.30 if sz > 0 else 0) - .07; g.box((0, y, sz * z), (w + .5, .12, .08), 'dark', vary((.17, .115, .075)), b=.01)
    X = x + .30; A = np.array([0, H + .055, -z - .30]); Bb = np.array([0, H + .43, z + .42]); V_ = Bb - A; n = unit(np.array([0, V_[2], -V_[1]]))
    for i in range(18): u = -X + (i + .5) * 2 * X / 18; g.beam(A + [u, .02, 0], Bb + [u, .02, 0], 2 * X / 18 - .005, .022, 'pine', vary(tuple(np.array(HONEY) * .8)), b=.004)
    q = [A + n * .035 + [-X, .02, 0], A + n * .035 + [X, .02, 0], Bb + n * .035 + [X, .02, 0], Bb + n * .035 + [-X, .02, 0]]; g.poly(q[::-1] if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) < 0 else q, 'iron', (.055, .05, .05), axes=((1, 0, 0), unit(V_)), snow=.2); snowslab(g, A + n * .04 + [-X + .01, .02, 0], (2 * X - .02, 0, 0), V_ * .985, n, .13, 31, .04)
    for i in range(12): T.icicle(g, (-X + R.random() * 2 * X, H + .03, -z - .33), .06 + .2 * R.random() ** 2, .008)
    p_ = W(g, (0, 0, .06)); COL.append(dict(roof=2, x=round(p_[0], 3), z=round(p_[2], 3), hx=round(X, 3), hz=round(z + .36, 3), y0=round(H + .08, 3), y1=round(H + .46, 3), yaw=round(yaw(g), 4)))
    garland(f, v, [(-x - .15, H + .22, z + .09), (0, H + .22, z + .09), (x + .15, H + .22, z + .09)], .085, 105, .07, 8)
    string(g, v, [(-X, H + .40, z + .44), (X, H + .40, z + .44)], .11); string(g, v, [(-X, H + .02, -z - .32), (-X, H + .40, z + .44)], .11); string(g, v, [(X, H + .02, -z - .32), (X, H + .40, z + .44)], .11)
    with g.at((0, H + .62, z + .30), 0, -.12):
        sw, sh = 1.5, .375; g.box((0, 0, 0), (sw + .04, sh + .04, .035), 'dark', (.16, .09, .06), b=.008); g.put([(-sw / 2, -sh / 2, .019), (sw / 2, -sh / 2, .019), (sw / 2, sh / 2, .019), (-sw / 2, sh / 2, .019)], [(0, 0, 1)] * 4, [(.002, .901), (.498, .901), (.498, .998), (.002, .998)], [[0, 1, 2], [0, 2, 3]], 'signs', gloss=.3); g.cap((0, sh / 2 + .02, 0), sw + .04, .05, .05, n=(30, 4)); [g.beam((s * .5, -.02, -.02), (s * .5, -.26, -.10), .04, .03, 'dark', (.16, .1, .07)) for s in (-1, 1)]
    # the drum
    bx, bz = -.42, .50
    with v.at((bx, 0, bz)):
        for i in range(3): a = i * 2.094 + .5; v.tube([(.40 * math.sin(a), .22, .40 * math.cos(a)), (.47 * math.sin(a), 0, .47 * math.cos(a))], .016, 7, 'iron', SOOT)
        v.lathe([(.02, .20), (.40, .20), (.415, .23), (.415, .30)], 40, 'iron', SOOT, hard=(1,)); v.lathe([(.415, .40), (.415, .66), (.425, .67), (.425, .685), (.415, .69)], 40, 'iron', SOOT, hard=(1, 2, 3))
        n = 18  # a belt of slots, behind them the embers
        for i in range(n): a = (i + .5) * 2 * math.pi / n; v.sheet(lambda u, b: (.415 * np.sin(a + (u - .5) * .16), .30 + .10 * b, .415 * np.cos(a + (u - .5) * .16)), 3, 1, 'iron', SOOT, uv=lambda u, b: (u * .1 + i * .2, b * .12), flip=True, both=True)
        def ember(u, b): return .5 + .5 * np.sin(u * 90 + 3 * np.sin(b * 9)) * np.sin(u * 37 + b * 14)
        U, B = np.meshgrid(np.linspace(0, 1, 61), np.linspace(0, 1, 5)); E = ember(U, B)[..., None]; v.sheet(lambda u, b: (.385 * np.sin(u * 6.2832), .285 + .13 * b, .385 * np.cos(u * 6.2832)), 60, 4, 'iron', np.array([1., .10, .012]) * (.25 + .75 * E) + np.array([0, .24, .05]) * E ** 3, flip=True, emit=1.1 + 3.4 * E[..., 0] ** 2)
        # the pan, full to the rim
        v.lathe([(.44, .70), (.50, .755), (.505, .76), (.498, .765), (.44, .715), (.001, .712)], 44, 'iron', (.028, .027, .027), hard=(1, 2, 3, 4), gloss=.35); [v.tube([(s * .49, .75, -.07), (s * .55, .765, -.06), (s * .57, .77, 0), (s * .55, .765, .06), (s * .49, .75, .07)], .010, 6, 'iron', SOOT) for s in (-1, 1)]
        q = np.random.default_rng(8); n = 330
        for i in range(n):  # close together, and heaped up on the side where he has pushed them
            r = .428 * math.sqrt((i + .5) / n); a = i * 2.39996 + .10 * q.normal(); heap = max(0, math.cos(a + 2.2)) * min(1, r / .2)
            if r > .33 and math.sin(a - 2.2) > .72 or q.random() < .06: continue
            chestnut(v, (r * math.sin(a), .727 + .006 * q.random() + .030 * heap * q.random(), r * math.cos(a)), .92 + .22 * q.random(), cooked=q.random() < .55, lod=9)
    with_shade(v, (bx + .05, 0, bz + .02), H - .16, (.05, .09, .07)); v.tube([(bx + .05, H + .14, bz + .02), (bx + .05, H - .18, bz + .02)], .004, 5, 'iron', (.05, .05, .05)); v.ball((bx + .05, H - .21, bz + .02), .033, 'paint', (1., .72, .42), 12, 8, emit=12.); glow(g, (bx + .05, H - .21, bz + .02), .05, .80)
    col(g, (bx, .38, bz), (.80, .76, .80)); mark(g, 'drum', (bx, .72, bz)); glow(g, (bx, .345, bz + .46), .06, .16, (1., .30, .06)); glow(g, (bx - .4, .345, bz + .2), .06, .10, (1., .30, .06)); glow(g, (bx + .4, .345, bz + .2), .06, .10, (1., .30, .06))
    # the table
    tx, tz = .80, .52; g.box((tx, .80, tz), (.86, .04, .62), 'dark', (.30, .20, .13), b=.008); [g.box((tx + sx * .37, .39, tz + sz * .25), (.055, .78, .055), 'dark', (.20, .14, .09), b=.006) for sx in (-1, 1) for sz in (-1, 1)]; g.box((tx, .30, tz), (.76, .025, .50), 'dark', (.24, .16, .11), b=.006); col(g, (tx, .41, tz), (.86, .82, .62))
    g.box((tx + .16, .92, tz + .12), (.46, .018, .24), 'dark', (.36, .22, .13), b=.004); [g.box((tx + .16 + s * .215, .87, tz + .12), (.02, .11, .22), 'dark', (.32, .2, .12), b=.004) for s in (-1, 1)]
    for i in range(8): cone(v, (tx + .16 - .165 + (i % 4) * .11, .826, tz + .07 + (i // 4) * .105), full=i not in (3, 6)); 
    prop(v, 'wicker_basket_01', (tx - .24, .822, tz + .02), .3, .82); [chestnut(v, (tx - .24 + (R.random() - .5) * .22, .885 + .025 * R.random(), tz + .02 + (R.random() - .5) * .16), 1.05, lod=7) for _ in range(75)]
    [v.box((tx + .33, .823 + i * .0012 + .001, tz - .20), (.16, .0012, .20), 'paint', (.54, .41, .26), b=0) for i in range(14)]
    sack(v, (.72, 0, -.42), .23, .46); sack(v, (1.10, 0, -.12), .19, .36, 1.); col(g, (.72, .23, -.42), (.42, .46, .42)); col(g, (1.10, .18, -.12), (.36, .36, .36)); prop(v, 'folding_wooden_stool', (-.40, 0, -.78), .25); col(g, (-.40, .22, -.78), (.44, .44, .44))
    for i in range(17): r = .035 + .018 * R.random(); a = i % 6 - (.5 if (i // 6) % 2 else 0); log(v, (-1.18 + .02 * R.random(), .06 + (i // 6) * .085, -.62 + a * .10), (-.86 + .02 * R.random(), .06 + (i // 6) * .085, -.62 + a * .10 + .01), r)
    col(g, (-1.02, .15, -.36), (.36, .30, .62)); prop(v, 'wooden_bucket_01', (-1.08, 0, .30), .4, .9, (.8, .8, .8)); col(g, (-1.08, .18, .30), (.32, .36, .32))
    lantern(v, (-x + .16, H - .47, z - .16), .4, .72); v.tube([(-x + .16, H + .15, z - .16), (-x + .16, H - .09, z - .16)], .004, 5, 'iron', (.06, .06, .06)); [(glow(g, (lx, H - .02, .72), .05, .72), v.ball((lx, H - .02, .72), .033, 'paint', (1., .72, .42), 12, 8, emit=12.), v.tube([(lx, H + .28, .72), (lx, H + .01, .72)], .004, 5, 'iron', (.05, .05, .05)), with_shade(v, (lx, 0, .72), H + .03, (.05, .09, .07))) for lx in (-.80, .55)]
    mark(g, 'roaster', (-.42, 0, -.22)); mark(g, 'chestnuts', (0, 0, 0)); mark(g, 'nuts', (-.42, 0, 1.55))

def potter(g, v, f):
    """Toma's hut, and beside it under its own small roof the wheel"""
    w, d, H = 3.0, 2.3, 2.16; hut(g, v, f, w, d, H, sign=1, seed=2, sides=(1, 1), tint=(.52, .285, .105))
    z = d / 2; q = np.random.default_rng(4)
    for y, k in ((1.02, 0), (1.36, 1), (1.72, 2)): shelf(g, -1.38, 1.38, y, -z + .17)
    for i in range(9): stood(v, (-1.22 + i * .305, 1.725, -z + .14), .125 + .015 * q.random(), int(q.integers(12)), .1 * (q.random() - .5))
    for i in range(11): goods(v, ['jug', 'vase', 'jug', 'bowl'][i % 4], (-1.27 + i * .254, 1.365, -z + .19), k=1.0)
    for i in range(13): goods(v, 'mug', (-1.28 + i * .213, 1.025, -z + .20 + .03 * q.random()))
    # the counter: a red cloth, plates in rows, mugs, a dish of bells
    cz = z + .02
    def cloth(a, b):
        h = np.clip(b - .55, 0, 1) / .45; w = np.sin(a * 41 + 1.6 * np.sin(a * 9)) * .6 + np.sin(a * 23 + 2) * .4; y = .966 + .0015 * np.sin(a * 40) - h ** 1.05 * (.40 + .018 * np.sin(a * 41 + 1.6 * np.sin(a * 9) + 1.3)); y = np.where(h > 0, y - .004, y)
        return -1.43 + 2.86 * a + .010 * np.cos(a * 41 + 1.6 * np.sin(a * 9)) * h, y, cz - .20 + .565 * np.clip(b / .55, 0, 1) + (.012 + .030 * h) * (h > 0) + .026 * w * np.clip(h * 1.6, 0, 1)
    A, Bv = np.meshgrid(np.linspace(0, 1, 181), np.linspace(0, 1, 23)); rim = ((Bv > .925) & (Bv < .985))[..., None]; stitch = ((np.floor(A * 90) % 2 == 0) & (Bv > .86) & (Bv < .90))[..., None]; g.sheet(cloth, 180, 22, 'linen', np.where(rim | stitch, np.array([.62, .57, .48]), np.array([.31, .016, .017])), flip=True, both=True)
    for i in range(8): stood(v, (-1.24 + i * .218, .975, cz - .07 + .012 * q.random()), .135, (i * 5 + 1) % 12, .36 + .06 * (q.random() - .5), .42)
    for i in range(7):  # and in front of them little stacks, the best one on top
        n = [3, 2, 4, 1, 3, 2, 3][i]; x_ = -1.23 + i * .252
        for j in range(n): plate(v, (x_ + .006 * (q.random() - .5), .970 + j * .0125, cz + .19 + .006 * (q.random() - .5)), .122, (i * 7 + 2 + j) % 12, q.random() * 6, .02 * (q.random() - .5))
    for i in range(6): goods(v, 'mug', (.62 + (i % 3) * .115, .972, cz + .02 + (i // 3) * .13)); 
    [goods(v, 'bowl', (1.10, .972 + j * .024, cz + .10), k=1.05) for j in range(4)]; goods(v, 'jug', (1.28, .972, cz - .06), k=1.1)
    for i in range(7): x = -.95 + i * .32; h = .10 + .05 * (i % 3); v.tube([(x, H - .10, z - .06), (x, H - .10 - h, z - .06)], .002, 4, 'leather', (.25, .16, .08), caps=False); bell(v, (x, H - .18 - h, z - .06), 1.25)
    # the wheel under a small lean-to at the right hand side (seen from the front: left)
    with g.at((-2.55, 0, .25)), v.at((0, 0, 0)):
        pass
def wheelplace(g, v, f):
    """The potter's wheel stands in the open, on a floor of boards, below a roof that leans on the hut"""
    H = 2.0
    for i in range(12): g.box((-1.05 + i * .19, .055, 0), (.182, .045, 2.0), 'dark', vary((.20, .145, .10), .25), b=.005)
    [g.box((0, .018, s), (2.26, .036, .09), 'dark', (.10, .08, .06)) for s in (-.8, 0, .8)]; col(g, (0, .04, 0), (2.28, .08, 2.0))
    for sz in (-1, 1): g.box((-1.08, H / 2, sz * .94), (.085, H, .085), 'pine', vary(HONEY), b=.008, gloss=.4); col(g, (-1.08, H / 2, sz * .94), (.09, H, .09)); g.beam((-1.08, H - .38, sz * .94), (-.72, H + .03, sz * .94), .05, .06, 'pine', vary(HONEY), b=.005)
    g.box((-1.08, H + .02, 0), (.09, .11, 2.35), 'pine', vary(HONEY), b=.008, gloss=.4); A, Bb = np.array([-1.32, H + .04, 0]), np.array([1.20, H + .56, 0]); V_ = Bb - A; n = unit(np.array([-V_[1], V_[0], 0]))
    for i in range(16): u = -1.22 + (i + .5) * 2.44 / 16; g.beam(A + [0, .02, u], Bb + [0, .02, u], 2.44 / 16 - .004, .022, 'pine', vary(HONEY), b=.004)
    [g.beam((-1.2, H + .02, s * .94), (1.15, H + .02 + .52 * .93, s * .94), .06, .09, 'pine', vary(HONEY), b=.006) for s in (-1, 1)]
    P = [A + n * .035 + [0, .02, -1.24], A + n * .035 + [0, .02, 1.24], Bb + n * .035 + [0, .02, 1.24], Bb + n * .035 + [0, .02, -1.24]]; g.poly(P if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), n) > 0 else P[::-1], 'paint', RED, axes=((0, 0, 1), unit(V_)), gloss=.5, snow=.15); snowslab(g, A + n * .04 + [0, .02, -1.23], (0, 0, 2.46), V_ * .97, n, .11, 77, .06)
    [T.icicle(g, (-1.36, H + .03, -1.1 + 2.2 * R.random()), .05 + .22 * R.random() ** 2, .008) for _ in range(9)]
    p_ = W(g, (-.06, 0, 0)); COL.append(dict(roof=3, x=round(p_[0], 3), z=round(p_[2], 3), hx=1.26, hz=1.24, y0=round(H + .06, 3), y1=round(H + .60, 3), yaw=round(yaw(g), 4)))
    string(g, v, [(-1.30, H + .0, 1.26), (1.16, H + .50, 1.26)], .11); string(g, v, [(-1.36, H + .0, -1.22), (-1.36, H + .0, 1.24)], .11); garland(f, v, [(-1.04, H - .06, 1.02), (1.0, H + .30, 1.02)], .075, 100, .05, 6)
    # the wheel: a frame of beams, a heavy disc for the foot, a tray. The head that turns belongs to the game. The potter sits high behind it, the knees under the table
    c = (.0, .078, .18); up = .20; mark(g, 'wheel', (c[0], .60 + up, c[2])); mark(g, 'potter', (c[0], .078, c[2] - .56)); wood = (.24, .165, .105); T0 = c[1] + .485 + up
    for sx in (-1, 1):
        for zz in (-.30, .56): g.box((sx * .36, c[1] + (.52 + up) / 2, c[2] + zz), (.06, .52 + up, .06), 'dark', vary(wood), b=.007)
        g.box((sx * .36, c[1] + .10, c[2] + .13), (.045, .06, .86), 'dark', vary(wood), b=.006); g.box((sx * .36, T0, c[2] + .13), (.05, .08, .92), 'dark', vary(wood), b=.006); g.box((sx * .33, T0 + .05, c[2]), (.030, .055, .62), 'dark', vary(wood), b=.005)
    for zz, hh in ((-.30, .05), (.56, .08)): g.box((0, T0, c[2] + zz), (.72, hh, .05), 'dark', vary(wood), b=.006)
    g.box((0, T0 + .04, c[2] + .455), (.80, .032, .28), 'dark', vary(wood), b=.007); g.box((0, T0 + .03, c[2]), (.66, .02, .58), 'dark', (.22, .16, .11), b=.003)
    with v.at((c[0], c[1], c[2])): v.lathe([(.02, .08), (.29, .08), (.295, .09), (.295, .135), (.29, .145), (.03, .15)], 32, 'dark', (.20, .15, .11), hard=(1, 4)); v.tube([(0, .02, 0), (0, .505 + up, 0)], .018, 10, 'iron', (.16, .15, .14))
    col(g, (c[0], .315 + up / 2, c[2] + .13), (.76, .59 + up, .92)); g.box((0, c[1] + .40, c[2] - .62), (.62, .045, .26), 'dark', vary(wood), b=.008); [g.box((s * .26, c[1] + .20, c[2] - .62), (.045, .38, .22), 'dark', vary(wood), b=.006) for s in (-1, 1)]; col(g, (0, .25, c[2] - .62), (.62, .5, .26))
    # clay, water, tools
    def lump(a, b): th, ph = a * 2 * math.pi, (b - .5) * math.pi; r = 1 + .05 * np.sin(th * 3 + 1.2) * np.cos(ph) + .04 * np.sin(ph * 5 + th * 2) * np.cos(ph) ** 2; return .058 * r * np.cos(ph) * np.sin(th), .040 + .042 * r * np.sin(ph), .052 * r * np.cos(ph) * np.cos(th)
    with v.at((.255, T0 + .04, c[2] - .20)): v.sheet(lump, 28, 18, 'plaster', (.27, .125, .070), flip=False, gloss=.55)
    q = np.random.default_rng(17)
    for i in range(150):  # what flies off the wheel stays on the table
        a = q.random() * 6.28; r = .19 + .16 * q.random() ** 1.6; x_, z_ = c[0] + r * math.sin(a), c[2] + .02 + r * math.cos(a); rr = .004 + .021 * q.random() ** 2.2; y_ = T0 + (.0575 if z_ > c[2] + .32 else .0410)
        if abs(x_) < .31 and -.27 < z_ - c[2] < .55: ph = q.random(3) * 6; v.sheet(lambda u, w_: (lambda w: (x_ + rr * w * (1 + .20 * np.sin(u * 12.566 + ph[0]) + .09 * np.sin(u * 25.133 + ph[1])) * np.sin(u * 6.2832), y_ + .0012 * (1 - w ** 2) + .0002, z_ + rr * w * (1 + .20 * np.sin(u * 12.566 + ph[0]) + .09 * np.sin(u * 25.133 + ph[1])) * np.cos(u * 6.2832)))(.06 + .94 * w_), 20, 2, 'paint', vary((.300, .225, .170), .15), flip=True, gloss=.15)
    pot(v, (-.25, T0 + .04, c[2] - .19), BOWL, .085, 2, k=.72); prop(v, 'wooden_bucket_01', (-.78, .078, .55), .8); col(g, (-.78, .26, .55), (.34, .36, .34)); prop(v, 'wooden_crate_01', (.72, .078, -.62), 1.57, .82); col(g, (.72, .22, -.62), (.34, .29, .68)); [goods(v, 'raw', (.72 + .05 * (i % 2), .078 + .288, -.86 + i * .165), k=.92) for i in range(4)]
    for y, k in ((.42, 0), (.86, 1), (1.30, 2)): g.box((-.86, y, -.70), (.36, .024, .44), 'dark', vary(wood), b=.004); [goods(v, 'raw', (-.94 + .16 * (i % 2), y + .012, -.84 + (i // 2) * .20), k=.9) for i in range(4 if k < 2 else 2)]
    [g.box((-.86 + sx * .165, .80, -.70 + sz * .20), (.035, 1.44, .035), 'dark', vary(wood), b=.004) for sx in (-1, 1) for sz in (-1, 1)]; col(g, (-.86, .75, -.70), (.38, 1.5, .46)); mark(g, 'rack', (-.86, 1.312, -.62))
    [(glow(g, (lx, H - .05, .62), .05, .62), v.ball((lx, H - .05, .62), .033, 'paint', (1., .72, .42), 12, 8, emit=12.), v.tube([(lx, H + .24, .62), (lx, H - .02, .62)], .004, 5, 'iron', (.05, .05, .05)), with_shade(v, (lx, 0, .62), H - .005, (.10, .02, .018))) for lx in (-.42, .55)]

def platestand(g, v):
    """A stand of slats with the best plates, in front of the hut"""
    w = 1.5; t = (.30, .20, .13)
    for sx in (-1, 0, 1): g.beam((sx * w / 2, 0, .34), (sx * w / 2, 1.42, -.16), .045, .05, 'dark', vary(t), b=.005); g.beam((sx * w / 2, 0, -.34), (sx * w / 2, 1.30, -.13), .045, .045, 'dark', vary(t), b=.005)
    for i in range(4): y = .16 + i * .335; zz = .34 - y / 1.42 * .5; g.box((0, y, zz + .055), (w + .06, .022, .12), 'dark', vary(t), b=.004); g.box((0, y + .035, zz + .118), (w + .06, .05, .014), 'dark', vary(t), b=.003); [stood(v, (-w / 2 + .17 + j * (w - .34) / 4, y + .014, zz + .075), .140 - .004 * i, (i * 5 + j * 7) % 12, .05 * (R.random() - .5), .36) for j in range(5)]
    col(g, (0, .70, .02), (w + .06, 1.4, .62))

def glassware(g, v, f):
    """Ilinca's hut: glass balls in trays, on threads, on a small tree"""
    w, d, H = 3.0, 2.2, 2.16; hut(g, v, f, w, d, H, sign=2, seed=5, tint=(.60, .345, .135), lamp=1.3); z = d / 2; q = np.random.default_rng(9)
    g.box((0, 1.50, -z + .055), (w - .2, 1.15, .012), 'linen', (.10, .012, .016), b=0)
    for y in (1.06, 1.40, 1.76):
        shelf(g, -1.38, 1.38, y, -z + .17)
        for i in range(19): r = .034 + .026 * q.random(); bauble(v, (-1.30 + i * .1445 + .012 * q.random(), y + r * 1.02 + .012, -z + .15 + .05 * (i % 2)), r, int(q.integers(8)), hook=True, seg=12); v.lathe([(r * .55, 0), (r * .5, .014)], 10, 'paint', (.62, .42, .14), gloss=.5) if False else None
    # trays with a wooden grid on the counter, the balls lie in straw. In front of them is room for a cat
    zt = z - .155
    for tx in (-1.02, -.16, .70):
        g.box((tx + .02, .975, zt), (.78, .016, .375), 'hinoki', vary((.50, .34, .19)), b=.003); [g.box((tx + .02, 1.0, zt + s * .1875), (.80, .055, .014), 'hinoki', vary((.52, .35, .2)), b=.003) for s in (-1, 1)]; [g.box((tx + .02 + s * .395, 1.0, zt), (.014, .055, .375), 'hinoki', vary((.52, .35, .2)), b=.003) for s in (-1, 1)]; [g.box((tx + .02 - .39 + i * .13, .998, zt), (.006, .042, .37), 'hinoki', (.5, .34, .2), b=.001) for i in range(1, 6)]; [g.box((tx + .02, .998, zt - .1875 + j * .125), (.78, .042, .006), 'hinoki', (.5, .34, .2), b=.001) for j in range(1, 3)]
        for i in range(6):
            for j in range(3):
                if q.random() < .10: continue
                bauble(v, (tx + .02 - .325 + i * .13, 1.018, zt - .125 + j * .125), .044 + .005 * q.random(), [int(q.integers(8)), None, 0, 3][int(q.integers(4))], (1, 1, 1), seg=16)
    # on threads from the beam; the row in front belongs to the game
    for j, zz in enumerate((z - .30, z - .62, z - 1.30)):
        for i in range(15):
            x = -1.30 + i * .186 + .05 * (q.random() - .5)
            if abs(x - .15) < (.34 if j < 2 else 0): continue
            h = (.10 + .30 * q.random()) if j < 2 else .12 + .22 * q.random(); r = .034 + .018 * q.random(); v.tube([(x, H + .02, zz), (x, H - h + r * 1.4, zz)], .0008, 3, 'paint', (.6, .5, .3), caps=False); bauble(v, (x, H - h, zz), r, int(q.integers(8)), seg=16)
        g.box((0, H + .03, zz), (w - .1, .03, .03), 'pine', vary(HONEY))
    glass = [(.60, .58, .56), (.42, .030, .034), (.62, .42, .16), (.05, .16, .09), (.60, .58, .56)]
    def hang(x, y, zz, r): v.tube([(x, H + .03, zz), (x, y + r * 1.3, zz)], .0008, 3, 'paint', (.6, .5, .3), caps=False); drop(v, (x, y, zz), r * .74, vary(glass[int(q.integers(5))], .1)) if q.random() < .28 else bauble(v, (x, y, zz), r, int(q.integers(8)), seg=16)
    for i in range(21): hang(-1.36 + i * .136, H - .13 - .13 * q.random(), z - .015 + .02 * (i % 2), .028 + .016 * q.random())  # close under the garland, short threads
    for s_ in (-1, 1):  # thick along both walls, as far as an arm reaches
        for i in range(20 if s_ < 0 else 13): hang(s_ * (1.375 - .055 * (i % 3) - .03 * q.random()), (1.30 if s_ < 0 else 1.72) + (.62 if s_ < 0 else .26) * ((i * .618) % 1), z - .28 - (i % 7) * .115 - .03 * q.random(), .032 + .022 * q.random())
    firtree(f, v, (1.24, .965, z - .16), .60, .20, seed=3, balls=16, lamps=26, pot_=True)
    [star(v, (x, H - .30 - .07 * (i % 2), z - .42), .075, emit=1.2) for i, x in enumerate((-1.1, 1.12))]; mark(g, 'seller', (.15, .09, .46)); mark(g, 'glass', (0, 0, 0)); mark(g, 'threads', (0, H - .09, z - .08))

def firtree(f, v, at, h=2., r=.75, seed=0, balls=0, lamps=0, pot_=False, snow=.45, step=1., group=0):
    """A fir: whorls of boughs that hang lower the older they are, each bough a fan of twigs"""
    q = np.random.default_rng(seed); x, y, z = at; v.tube([(x, y, z), (x, y + h * .97, z)], [h * .017 + .004, .003], 7, 'dark', (.12, .085, .055)); n = max(9, int(12.5 * h ** .62 * step)); ends = []; dark = np.array([.30, .36, .33]); young = np.array([.52, .60, .50])
    for i in range(n):
        t = i / (n - .4); yy = y + h * (.08 + .88 * t ** .96); L = r * (1 - t) ** .80 * 1.05 + .035 * h; k = max(5, int((13 - 6 * t) * (1 if h > 1 else .72)))
        for j in range(k):
            a = j * 6.283 / k + i * 2.4 + .28 * q.normal(); l = L * (.80 + .34 * q.random()); up = .55 * t - .34 + .05 * q.normal(); d = np.array([math.sin(a), up, math.cos(a)]); o = np.array([x, yy + .03 * h * q.normal() / n, z]); side = np.array([math.cos(a), 0, -math.sin(a)]); m = 1 if l < .16 else max(2, int(l / .17)); tw = l / m * 1.62
            for s in range(m):  # the young shoots at the end are lighter, near the trunk it is dark
                e = (s + 1) / m; tint = tuple(dark + (young - dark) * e ** 1.5); p = o + d * l * s / m - np.array([0, .13 * l * (s / m) ** 2 - .05 * l * (s / m) ** 4, 0]); sn = snow * q.random() * (.5 + 1.2 * e); twig(f, p, d - [0, .16 * (1 - e), 0] + side * .12 * q.normal(), (side * .25 * q.normal() + [0, 1, 0]), tw, tint, snow=sn, c=s % 2 if s < m - 1 else None)
                if m > 1: [twig(f, p + d * l / m * .35, d * .62 + side * sg * .80 + [0, -.10, 0], [side[0] * sg * .3, 1, side[2] * sg * .3], tw * (.92 - .30 * e), tint, snow=sn * q.random() * 1.6, c=int(q.integers(2))) for sg in (-1, 1)]
            ends.append(o + d * l * .92 - [0, .08 * l, 0])
    twig(f, (x, y + h * .84, z), (0, 1, .02), (0, 0, 1), h * .17); twig(f, (x, y + h * .84, z), (0, 1, .02), (1, 0, 0), h * .17)
    for i in q.permutation(len(ends))[:balls]: rr = .030 if h < 1 else .045; bauble(v, ends[i] - [0, rr * 1.3, 0], rr * (.7 + .4 * q.random()), None if q.random() < .4 else int(q.integers(8)), [(.42, .02, .03), (.6, .36, .08)][int(q.integers(2))], seg=14)
    if lamps: th = np.linspace(0, 6.283 * (2.2 + 1.2 * h), 90); s = np.linspace(.06, .97, 90); P = [(x + math.sin(a) * r * (1 - b) ** .85 * .92, y + h * (.10 + .86 * b), z + math.cos(a) * r * (1 - b) ** .85 * .92) for a, b in zip(th, s)]; L = sum(math.dist(a, b) for a, b in zip(P, P[1:])); string(v, v, P, L / lamps, wire=h > 1, group=group)
    if pot_: goods(v, 'bowl', (x, y - .0, z), k=.9)

# ---- lamps of the town and the big things in the middle
def post(g, v, at, ay=0, lamps=4, H=5.6, on=True, cone_=True):
    """The cast iron lamp posts of the square: a fluted foot, curled arms, bells that hang down"""
    ir = (.030, .032, .034)
    with g.at(at, ay), v.at(at, ay):
        v.lathe([(.30, 0), (.30, .08), (.26, .11), (.24, .30), (.20, .36), (.19, .72), (.215, .76), (.215, .80), (.14, .90), (.085, 1.0), (.075, 1.9), (.10, 1.93), (.10, 1.98), (.068, 2.02), (.055, H - .5), (.085, H - .46), (.085, H - .40), (.045, H - .34), (.040, H + .35), (.07, H + .39), (.02, H + .55), (.001, H + .75)], 20, 'iron', ir, hard=(1, 6, 7), gloss=.45, snow=0); v.cap((0, .10, 0), .50, .50, .09); col(g, (0, 1.5, 0), (.36, 3., .36), 'trunk')
        for k in range(lamps):
            a = k * 2 * math.pi / lamps
            with v.at((0, 0, 0), a), g.at((0, 0, 0), a):
                th = np.linspace(0, 1, 22); arm = [(0, H - .42 + .62 * math.sin(t * 2.2) * (1 - .1 * t), .05 + .95 * t) for t in th[:18]]; v.tube(arm, .020, 7, 'iron', ir, gloss=.45); y1, z1 = arm[-1][1], arm[-1][2]; sp = [(0, H - .25 - .20 * math.cos(s) * (1 - s / 9), .32 + .20 * math.sin(s) * (1 - s / 9)) for s in np.linspace(0, 7.5, 26)]; v.tube(sp, .011, 6, 'iron', ir, gloss=.45); v.tube([(0, y1, z1), (0, y1 + .04, z1 + .06), (0, y1 - .02, z1 + .11), (0, y1 - .12, z1 + .11)], .017, 7, 'iron', ir)
                with v.at((0, y1 - .12, z1 + .11)): v.lathe([(.165, -.36), (.150, -.33), (.105, -.20), (.045, -.09), (.030, 0), (.001, .02)], 18, 'iron', ir, gloss=.45); v.lathe([(.03, -.09), (.098, -.20), (.145, -.33), (.158, -.355)], 18, 'paint', (.8, .74, .62), emit=.5 if on else 0); v.lathe([(.001, -.40), (.075, -.37), (.12, -.30)], 16, 'paint', (1., .74, .46), emit=7. if on else 0.); v.cap((0, .0, 0), .10, .10, .04, n=(6, 6))
                on and glow(g, (0, y1 - .55, z1 + .11), .10, 3.4, (1., .70, .40))
        if cone_:  # an ice cream cone of lights round the post, as they hang there every winter
            for k in range(14): a = k * 2 * math.pi / 14; string(g, v, [(.10 * math.sin(a), 2.55, .10 * math.cos(a)), (.52 * math.sin(a), 3.85, .52 * math.cos(a))], .13, (1., .86, .68), .013, wire=False)
            for y, r in ((3.86, .53), (3.3, .345), (2.85, .20)): string(g, v, [(r * math.sin(t), y, r * math.cos(t)) for t in np.linspace(0, 6.283, 17)], .10, (1., .86, .68), .013)
def tent(g, v, at, r, top=15., low=5.6, n=54, gap=None):
    """The roof of light over the market: strings from a mast in the middle to the houses, and where there are none to a wire between posts. r(a) gives how far, and how high it ends"""
    x, z = at; v.tube([(x, 0, z), (x, top + .6, z)], [.16, .07], 12, 'iron', (.10, .10, .11)); star(v, (x, top + 1.3, z), .95, tint=(1., .74, .38), emit=3.); col(g, (x, 2, z), (.4, 4, .4), 'trunk'); ring = []
    for k in range(n):
        a = k * 2 * math.pi / n; rr, y = r(a); e = (x + rr * math.sin(a), y, z + rr * math.cos(a)); string(g, v, [(x + .3 * math.sin(a), top, z + .3 * math.cos(a)), e], .42, (1., .80, .58), .022, group=1, sag=2.6, wire=False, power=.52); ring.append(e if y < 5.7 else None)
    for a, b in zip(ring, ring[1:] + ring[:1]):
        if a and b: v.tube([a, tuple((np.array(a) + b) / 2 - [0, .06, 0]), b], .007, 5, 'iron', (.05, .05, .055), caps=False)
    for a in ring[::5]:
        if a: v.tube([(a[0], 0, a[2]), (a[0], a[1] + .1, a[2])], [.055, .035], 10, 'iron', (.09, .09, .10)); col(g, (a[0], 1.5, a[2]), (.12, 3., .12), 'trunk')
def bigtree(g, v, f, at, h=17., r=3.6):
    """The great tree, a cone with thousands of lamps. It belongs to the town, and is lit from the first day on"""
    x, z = at; q = np.random.default_rng(1); col(g, (x, 2, z), (2 * r * .8, 4, 2 * r * .8), 'trunk'); g.lathe if 0 else None
    with v.at((x, 0, z)):
        v.lathe([(r * .98, .5), (r * .80, h * .16), (.04, h * .985)], 40, 'needle' if 0 else 'paint', (.012, .022, .014))
    for i in range(2600):
        t = 1 - math.sqrt(1 - q.random() * .99); a = i * 2.39996; rr = r * (1 - t) * 1.0 + .06; p = (x + rr * math.sin(a), .55 + (h - .6) * t, z + rr * math.cos(a)); d = np.array([math.sin(a), -.25 + .3 * q.random(), math.cos(a)]); twig(f, p, d, (0, 1, 0), .62 + .3 * q.random(), snow=.30 * q.random(), tint=(.36, .44, .42))
    for i in range(2400): t = 1 - math.sqrt(1 - (i + .5) / 2400 * .995); a = i * 2.39996 * 1.0; rr = r * (1 - t) + .30; c = [(1., .62, .28), (1., .30, .14), (1., .66, .30), (.55, .75, 1.), (1., .74, .42)][i % 5]; BULBS.append((x + rr * math.sin(a), .7 + (h - .8) * t, z + rr * math.cos(a), *c, .030, 1, 1.))
    u = np.linspace(0, .97, 260); a = u * 75; rr = (r + .35) * (1 - u) + .15; LINES.append((np.stack([x + rr * np.sin(a), .7 + (h - .8) * u, z + rr * np.cos(a)], 1), 1.1, (1., .62, .34), 1))
