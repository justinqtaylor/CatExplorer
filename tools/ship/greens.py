# What has grown over the years: climbers on the walls, a banana and a money tree beside the window, ferns, moss in the joints. garden.py builds the room, this fills it. The rows of vegetables along the path and the arches over it are in edible.py.
# Looked at: palm houses and old conservatories, the fern gully of a botanical garden, photos of Nephrolepis, Goeppertia orbifolia, Syngonium, Monstera deliciosa, Musa acuminata and Pachira aquatica.
import math, numpy as np
from kit import *
import geo, kit
G = None  # garden.py itself, with its tools
PI, GOLD, UP = math.pi, 2.39996, np.array([0, 1., 0]); STALK, WIRE = (.115, .185, .050), (.44, .45, .44)
q_ = np.random.default_rng
def out(b): return np.stack([np.cos(b), 0 * np.asarray(b, float), np.sin(b)], -1)

# ---- single plants. c: where one comes out of the earth
def fern(a, c, size, seed, n=20, tone=.5, low=.30, high=2.1, kind='frond', half=None):
    """Fronds out of one place: the outer ones lie low, the young ones stand up. half: only toward this side, for the one that grows at a wall"""
    q = q_(seed); b = np.arange(n) * GOLD + q.random() * 6 if half is None else half + q.uniform(-1.35, 1.35, n); k = (np.arange(n) + .5) / n; up = low + (high - low) * k ** 1.4; d = out(b) + UP * up[:, None] + q.normal(size=(n, 3)) * .09; nn = -out(b) * up[:, None] + UP; G.leaves(a, kind, np.asarray(c) + out(b) * .015, d, nn, size * q.uniform(.72, 1.12, n) * (1 - .25 * k), np.clip(tone + .30 * k + q.normal(size=n) * .10, 0, 1), .75 + .25 * k, .55)
def stalked(a, c, kind, n, reach, hh, size, seed, tone=.5, r=.005, tint=STALK, sway=.35, flat=.5, half=None, first=.45):
    """Large leaves, each on a stalk of its own that bends outward: the outer ones hang low and are old, the inner ones stand high"""
    q = q_(seed); c = np.asarray(c, float); b0 = q.random() * 6
    for i in range(n):
        k = (i + .5) / n; b = b0 + i * GOLD if half is None else half + q.uniform(-1.3, 1.3); o = out(b); R = reach * (1.05 - .70 * k) * q.uniform(.85, 1.15); h = hh * (first + (1 - first) * k) * q.uniform(.9, 1.1); P = curve([c + o * .02, c + o * R * .30 + UP * h * .62, c + o * R * .72 + UP * h * .97, c + o * R + UP * h], .17); G.mid(a.goods).tube(P, np.linspace(r * 1.35, r * .75, len(P)), 4, 'plast', shade(tint, .08), gloss=.35, caps=False); d = o * 1. + UP * (-flat + .45 * k) + q.normal(size=3) * .14; G.leaves(a, kind, P[-1], d, UP + o * (.55 - .4 * k) + q.normal(size=3) * .12, size * q.uniform(.78, 1.12) * (1 - .15 * k), float(np.clip(tone + .25 * k + q.normal() * .12, 0, 1)), 1., sway)
def carpet(a, x0, x1, z0, z1, y, kinds, seed, keep=None):
    """Small things that cover the ground. kinds: (kind, how many on a square meter, how large, how steep, tone)"""
    q = q_(seed)
    for kind, many, size, up, tone in kinds:
        n = int(many * (x1 - x0) * (z1 - z0)); x, z = q.uniform(x0, x1, n), q.uniform(z0, z1, n); ok = geo.noise(x, z, 2.2, seed + len(kind), 2) > -.35 if keep is None else keep(x, z, kind); x, z = x[ok], z[ok]; n = len(x); b = q.random(n) * 6.283; d = out(b) + UP * up; nn = -out(b) * up + UP + q.normal(size=(n, 3)) * .2; G.leaves(a, kind, np.stack([x, np.broadcast_to(y(x, z) if callable(y) else y, n), z], 1), d, nn, size * q.uniform(.65, 1.2, n), np.clip(tone + q.normal(size=n) * .16, 0, 1), 1., .3)
def banana(a, c, hh, n, seed, blade=1.6, lean=0.):
    """A stem of old leaf sheaths, and great leaves that bend under their own weight"""
    q = q_(seed); c = np.asarray(c, float); top = c + (math.cos(lean) * .16, hh, math.sin(lean) * .16); S = curve([c, c + (top - c) * .5 + (.03, 0, -.02), top], .12); t = np.linspace(0, 1, len(S)); G.EARTH.tube(S, .105 - .055 * t, 18, 'clay', (.155, .165, .070), gloss=.35, caps=False)
    for k in range(9):  # sheaths, some of them dry
        b = k * GOLD; h0 = k / 9 * hh * .85; P = [c + (top - c) * ((h0 + e) / hh) + out(b) * (.108 - .055 * (h0 + e) / hh + .006 + .05 * max(0, e - .5) ** 2) for e in np.linspace(0, .7, 7) if h0 + e < hh]; len(P) > 3 and strip(a.goods, P, out(b), np.linspace(.12, .035, len(P)), 'web', shade((.24, .15, .065) if k % 3 else (.15, .19, .07), .10), gloss=.15, t=.004)
    for i in range(n):
        k = i / max(n - 1, 1); b = lean + i * GOLD * 1.03 + q.normal() * .15; o = out(b); up = .55 + 2.0 * k ** 1.5; L = blade * (1 - .22 * abs(k - .45)) * q.uniform(.92, 1.08); e = unit(o + UP * up); p0 = top - UP * .10 * (1 - k); p1 = p0 + e * (.30 + .14 * (1 - k)); P = curve([p0, p0 + (e * .5 + UP * .5) * .15, p1], .06); a.goods.tube(P, np.linspace(.026, .017, len(P)), 9, 'plast', shade((.20, .27, .085), .06), gloss=.4, caps=False); G.leaves(a, 'banana', P[-1] - e * .02, e + o * .12, -o * up + UP + np.cross(o, UP) * q.normal() * .35, L, float(np.clip(.45 + .4 * k + q.normal() * .08, 0, 1)), 1., .55)
def money_tree(a, c, hh, seed, crown=.95):
    """Pachira: a smooth trunk that is thick at its foot, and at the end of every branch a wheel of hand-shaped leaves"""
    q = q_(seed); c = np.asarray(c, float); top = c + (.05, hh, -.06); S = curve([c, c + (.05, hh * .35, .03), c + (-.02, hh * .7, -.05), top], .10); t = np.linspace(0, 1, len(S)); G.EARTH.tube(S, .040 + .055 * (1 - t) ** 2.2, 16, 'clay', (.20, .185, .105), gloss=.2, caps=False); ends = [(top, UP)]
    for i in range(13): k = i / 12; p = S[int(len(S) * (.48 + .51 * k)) - 1]; b = i * GOLD; e = unit(out(b) + UP * (.35 + .8 * k)); L = crown * (1.05 - .5 * k) * q.uniform(.75, 1.05); P = curve([p, p + e * L * .5 + UP * .03, p + e * L + UP * .12], .08); G.EARTH.tube(P, np.linspace(.017, .008, len(P)), 7, 'clay', (.17, .19, .085), gloss=.2, caps=False); ends.append((P[-1], e)); ends.append((P[len(P) // 2], e))
    for p, e in ends:
        m = int(q.integers(6, 9)); b0 = q.random() * 6
        for j in range(m): b = b0 + j * 6.283 / m; o = out(b); u = unit(o + UP * q.uniform(-.1, 1.0) + np.asarray(e) * .3); L = q.uniform(.13, .22); t_ = p + u * L; G.tiny(a.goods).tube([p, p + u * L * .5 + UP * .01, t_], .0035, 5, 'plast', (.13, .19, .055), gloss=.3, caps=False); G.leaves(a, 'pachira', t_ - u * .05, o + UP * q.uniform(-.55, .1), UP + o * .5 + q.normal(size=3) * .15, q.uniform(.30, .44), float(np.clip(.5 + q.normal() * .18, 0, 1)), 1., .6)
def totem(a, c, hh, seed):
    """Monstera on a pole wrapped in moss"""
    q = q_(seed); c = np.asarray(c, float); G.EARTH.tube([c + UP * e for e in np.linspace(0, hh, 14)], .048 + .006 * np.sin(np.arange(14) * 2.1), 12, 'moss', (.075, .085, .03), gloss=.1); n = int(hh / .125)
    for i in range(n):
        k = i / n; b = -PI / 2 + (.95 if i % 2 else -.95) * q.uniform(.4, 1.35) + q.normal() * .3; o = out(b); p = c + UP * (.10 + k * hh); R = q.uniform(.22, .42) * (1 - .25 * k); P = curve([p + o * .04, p + o * R * .6 + UP * .17, p + o * R + UP * .20], .07); a.goods.tube(P, [.0085] * (len(P) - 1) + [.006], 6, 'plast', shade((.10, .165, .045), .08), gloss=.4, caps=False); G.leaves(a, 'monstera', P[-1] - o * .06, o * .55 + UP * -.75 + q.normal(size=3) * .10, o * .85 + UP * .65 + q.normal(size=3) * .10, q.uniform(.34, .55) * (1 - .30 * k), float(np.clip(.45 + .3 * k + q.normal() * .1, 0, 1)), 1., .3)

# ---- climbers
def tufted(a, P, N, kinds, size, seed, tone=.5, off=(.02, .10), turn=.5, down=.0, sway=.22):
    """Whole tufts on places P, with their faces toward N"""
    q = q_(seed); P, N = np.asarray(P, float).reshape(-1, 3), np.broadcast_to(np.asarray(N, float), np.shape(P)).reshape(-1, 3); n = len(P); pick = q.integers(0, len(kinds), n)
    for j, kind in enumerate(kinds):
        o = pick == j; m = int(o.sum())
        if not m: continue
        L = size * q.uniform(.75, 1.25, m); nn = unit(N[o] + UP * .22 + q.normal(size=(m, 3)) * .26); s = np.cross(UP, nn); d = unit(UP + s * (q.normal(size=m) * turn)[:, None]); G.leaves(a, kind, P[o] + N[o] * q.uniform(*off, m)[:, None] - d * (L * .5)[:, None], d, nn, L, np.clip(tone + q.normal(size=m) * .20, 0, 1), 1., sway)
def cover(a, f, u0, u1, v0, v1, N, seed, kinds=('ivymat', 'ivymat', 'heartmat'), step=.20, size=.46, thick=.0, free=None, tone=.45, near=3.0, single='ivy', off=(.02, .12)):
    """Grows over a wall. f(u, v): places on it, N: where it faces. thick: from -1 (hardly anything) to 1 (all of it). free(u, v): where nothing grows. Below `near` single leaves lie on top"""
    q = q_(seed); u, v = np.meshgrid(np.arange(u0 + step / 2, u1, step), np.arange(v0 + step / 2, v1, step)); u, v = u.ravel() + q.uniform(-.5, .5, u.size) * step, v.ravel() + q.uniform(-.5, .5, v.size) * step; h = geo.noise(u, v, .75, seed, 3); ok = h + (thick(u, v) if callable(thick) else thick) + .75 * np.clip((v - 2.15) / .6, 0, 1) > -.02; ok &= ~free(u, v) if free else True; u, v, h = u[ok], v[ok], h[ok]; P = f(u, v); tufted(a, P, N, kinds, size, seed + 1, tone, off)
    o = v < near; m = 2; U, V_ = np.repeat(u[o], m) + q.normal(size=o.sum() * m) * .14, np.repeat(v[o], m) + q.normal(size=o.sum() * m) * .14; k = ~free(U, V_) if free else np.ones(len(U), bool); k &= (V_ > .03) & (U > u0 - .05) & (U < u1 + .05); P = f(U[k], V_[k]); n = len(P); N = np.asarray(N, float); s = np.cross(UP, N); b = q.normal(size=n) * .9; n and G.leaves(a, single, P + N * q.uniform(.10, .20, n)[:, None], -UP + s * b[:, None] + N * .35, N + UP * .45 + q.normal(size=(n, 3)) * .28, q.uniform(.07, .130, n), np.clip(tone + .1 + q.normal(size=n) * .2, 0, 1), 1., .4)
def hanging(a, P, N, L, seed, kind='strand', tone=.5, sway=.45):
    """What hangs down from an edge: P its places, L how long"""
    q = q_(seed); P = np.asarray(P, float).reshape(-1, 3); n = len(P); N = np.broadcast_to(np.asarray(N, float), (n, 3)); l = np.broadcast_to(L, n) * q.uniform(.6, 1.2, n); G.leaves(a, kind, P, -UP + N * q.uniform(.0, .10, n)[:, None] + q.normal(size=(n, 3)) * .05, N + q.normal(size=(n, 3)) * .3, l, np.clip(tone + q.normal(size=n) * .18, 0, 1), 1., sway)
def along(P, step): P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.arange(step / 2, s[-1], step); return np.stack([np.interp(t, s, P[:, k]) for k in range(3)], 1)
GLOW = (1., .74, .42)
def basket(a, c, seed, r=.21, drop=.7):
    """A basket of wire and moss that hangs from the ceiling, full of fern, with trailing shoots"""
    q = q_(seed); c = np.asarray(c, float); go = a.goods; m = a.at(tuple(c)); m.__enter__(); G.EARTH.lathe([(.001, -r * .9), (r * .55, -r * .72), (r * .9, -r * .30), (r, 0), (r * .9, .012), (.001, .03)], 20, 'moss', (.080, .090, .030), gloss=.08); t = pr(17); [G.tiny(go).tube(np.stack([np.cos(t) * r * k, 0 * t + y, np.sin(t) * r * k], 1), .003, 5, 'metal', STEEL, gloss=.6, caps=False) for y, k in ((.004, 1.02), (-r * .32, .93), (-r * .7, .60))]; [go.tube([(math.cos(b) * r, .0, math.sin(b) * r), (0, .62, 0)], .0022, 5, 'metal', STEEL, gloss=.6, caps=False) for b in (.3, 2.4, 4.5)]; go.tube([(0, .62, 0), (0, G.H - c[1], 0)], .0028, 5, 'metal', STEEL, gloss=.6, caps=False); fern(a, (0, .01, 0), .46, seed, 20, .55, -.15, 1.8); b = np.arange(15) * 6.283 / 15 + q.random(); hanging(a, out(b) * r * .95, out(b), drop * q.uniform(.45, 1.15, 15), seed + 1, 'strand', .5); m.__exit__()
def garland(a, pts, seed, L, step=.095):
    """A rope of steel under the ceiling that a climber has taken over: long shoots hang from it in groups"""
    q = q_(seed); C = curve(pts, .25); a.goods.tube(C, .005, 5, 'metal', STEEL, gloss=.6, caps=False); P = along(C, step); n = len(P); h = geo.noise(P[:, 2], 0 * P[:, 2] + seed, 1.1, seed + 200, 2); tufted(a, P + q.normal(size=(n, 3)) * [.06, .05, .04], np.stack([-np.sign(P[:, 0]) * .8, 0 * h + .1, -.6 + 0 * h], 1), ('heartmat', 'ivymat'), .30, seed + 1, .5, (.0, .05), .9); k = h > -.10; P, h = P[k], h[k]; hanging(a, P + q.normal(size=(len(P), 3)) * [.05, .02, .03], [0, 0, -1.], L * np.clip(.45 + 1.1 * h, .25, 1.15), seed + 2, 'strand', .55, .4); k = q.random(len(P)) < .55; hanging(a, P[k] + [.03, 0, .04], [0, 0, 1.], L * np.clip(.35 + .9 * h[k], .2, 1.), seed + 3, 'strand', .45, .4)
def readable(R):
    """Takes away whatever hangs in front of the sign over the hatch, as seen from the path. It is the way out"""
    from leaves import KINDS, NAMES
    w = np.array([KINDS[NAMES[int(k)]][1] for k in R[:, 0]]); p, y, z, L = R[:, 1:4], R[:, 4:7], R[:, 7:10], R[:, 10:11]; x = np.cross(y, z); bad = np.zeros(len(R), bool); Z = G.OUT + .03
    for v in (0, .25, .5, .75, 1.):
        for u in (-.42, 0, .42):
            P = p + (y * v + x * u * w[:, None]) * L
            for X0, Y0, Z0 in ((0, 1.2, 12.2), (0, 1.5, 11.), (0, 1.3, 9.4), (.2, 1.4, 8.4), (-.2, 1.4, 8.4), (0, 1.25, 7.2)):
                d = Z0 - P[:, 2]; k = (Z0 - Z) / np.maximum(d, .2); X = X0 + (P[:, 0] - X0) * k; Y = Y0 + (P[:, 1] - G.Y - Y0) * k; bad |= (d > .2) & (P[:, 2] > Z) & (np.abs(X) < .57) & (Y > 2.35) & (Y < 2.67)
    print('taken away in front of the sign:', int(bad.sum())); return R[~bad]
def clear(R):
    """Nothing grows in the hatch, in its frame or in the shaft: it has to close. Takes away every leaf that has a corner there"""
    from leaves import KINDS, NAMES, shape
    bad = np.zeros(len(R), bool)
    for k in np.unique(R[:, 0]).astype(int):
        o = np.flatnonzero(R[:, 0] == k); r = R[o]; S = shape(NAMES[k])[0]; y, z = r[:, 4:7], r[:, 7:10]; p = r[:, None, 1:4] + (np.cross(y, z)[:, None] * S[None, :, :1] + y[:, None] * S[None, :, 1:2] + z[:, None] * S[None, :, 2:3]) * r[:, 10][:, None, None]
        b = np.clip(np.round(np.arctan2(p[..., 0], p[..., 2]) / T30), -G.N, G.N) * T30; deep = p[..., 0] * np.sin(b) + p[..., 2] * np.cos(b); by = (np.abs(p[..., 0]) < 1.70) & (p[..., 1] - G.Y < 2.70); bad[o] = ((deep < G.OUT - .07) | by & (deep < G.OUT) | (np.abs(p[..., 0]) < .97) & (p[..., 1] - G.Y < 2.32) & (p[..., 2] < G.OUT + .50)).any(1)  # behind the face of the wall, where nobody sees them, the rims of some may end
    print('taken away in the hatch:', int(bad.sum()), {n: int((R[bad][:, 0] == k).sum()) for k, n in enumerate(NAMES) if (R[bad][:, 0] == k).any()}); return R[~bad]
def pr(n): return np.linspace(0, 2 * PI, n)

# ---- ground
def moss(a, c, r, seed, h=.028, tint=(.040, .062, .015), squash=1., turn=0.):
    """A cushion of moss, thin at its uneven rim"""
    q = q_(seed); ph = q.random() * 9; T = np.array(tint) * q.uniform(.85, 1.15); c = np.asarray(c, float)
    def f(u, v): b = u * 2 * PI; R = r * (1 + .30 * np.sin(b * 2 + ph) + .16 * np.sin(b * 3 + ph * 2) + .09 * np.sin(b * 7 + ph * 3)); x, z = np.cos(b) * R * v, np.sin(b) * R * v * squash; return c[0] + x * math.cos(turn) + z * math.sin(turn), c[1] + h * np.clip(1 - v ** 2.4, 0, 1) * (.75 + .5 * geo.noise(x + ph, z, 9., seed, 2)) - .004 * v ** 6, c[2] - x * math.sin(turn) + z * math.cos(turn)
    n = max(3, int(r / .09)); (G.tiny if r < .024 else G.stay)(G.EARTH).sheet(f, 7 if r < .07 else max(8, int(r * 36)), 2 if r < .07 else n, 'moss', tuple(T), uv=lambda u, v: (np.cos(u * 2 * PI) * v * r / .62 + ph, np.sin(u * 2 * PI) * v * r / .62), flip=False, gloss=.06)
def y0(y, x, z): return np.vectorize(lambda p, r: y(p, r))(x, z)
cm = None
def joints(a):
    """Moss where it stays damp: along the foot of the walls, in the joints, round the beds"""
    q = q_(550)
    for i in range(-G.N, G.N + 1):
        with a.side(i, G.Y):
            for _ in range(15): x = q.uniform(-3.2, 3.2); moss(a, (x, .002, G.HULL - .02 - q.random() * .10), q.uniform(.10, .30), int(q.integers(1e6)), .045, squash=.55)
            dz = (G.HULL + .03 - G.OUT) / 8  # in the joints of the plates, where the dirt stays: long thin cushions that follow them
            for _ in range(46):
                r = int(q.integers(1, 8)); z0 = G.OUT + r * dz; n = max(1, round(2 * z0 * G.TAN / 1.15)); s_ = q.uniform(.05, .20)
                if q.random() < .5: x, z, turn = q.uniform(-1, 1) * z0 * G.TAN * .97, z0, 0.
                else: z = z0 + q.random() * dz * .75; k = int(q.integers(0, n + 1)); x = (-1 + 2 * k / n) * z * G.TAN; turn = PI / 2 - math.atan((-1 + 2 * k / n) * G.TAN)
                if i == 0 and abs(x) < .72: continue
                moss(a, (x, .0005, z), s_, int(q.integers(1e6)), .012 + .05 * s_, squash=q.uniform(.16, .34), turn=turn); m = int(26 * s_ + 1); e = q.normal(size=m) * s_ * .7; G.leaves(a, 'sprig', np.stack([x + e * math.cos(turn), 0 * e + .006, z - e * math.sin(turn)], 1), UP + q.normal(size=(m, 3)) * .5, q.normal(size=(m, 3)), q.uniform(.035, .075, m), .6, 1., .1)
            for _ in range(8): x = q.uniform(-.98, .98); i == 0 and abs(x) < 1.18 or moss(a, (x, .002, G.OUT + .10 + q.random() * .1), q.uniform(.08, .20), int(q.integers(1e6)), .04, squash=.6)
            n = 90; x = q.uniform(-3.2, 3.2, n); G.leaves(a, 'sprig', np.stack([x, 0 * x + .02, G.HULL - .05 - q.random(n) * .16], 1), UP + q.normal(size=(n, 3)) * .35, q.normal(size=(n, 3)), q.uniform(.04, .08, n), .6, 1., .1)

# ---- the room
def walls(a):
    W, HU = G.WIN, G.HULL; W2 = G.W2
    def window(u, v): d = np.maximum(np.abs(u) - (W['w'] / 2 - W['r']), 0); cy0, cy1 = W['y0'] + W['r'], W['y1'] - W['r']; e = np.maximum(np.maximum(cy0 - v, v - cy1), 0); return np.hypot(d, e) < W['r'] + .24
    for i in range(-G.N, G.N + 1):
        with a.side(i, G.Y):
            f = lambda u, v: np.stack([u, v, 0 * u + HU + .02], 1); N = [0, 0, -1.]; low = {1: lambda u, v: v < np.where(u < -.6, 2.45, 2.15), 2: lambda u, v: (v < 2.45) & (np.abs(u) < 2.55)}.get(i, lambda u, v: v < 0.); bars = {0: (-1, 1), -2: (1,), 2: (-1,)}.get(i, ()); free = lambda u, v, low=low, bars=bars, i=i: low(u, v) | (window(u, v) if i == 0 else False) | np.any([(np.abs(u - s * (W2 - .42)) < .17) & (v > .62) & (v < 2.38) for s in bars] or [0 * u > 1], axis=0)
            thick = (lambda u, v: .75 + 0 * u) if i == 0 else (lambda u, v: .62 + .22 * np.sin(v * 1.1 + 1.) + .25 * (np.abs(u) > 2.7)); cover(a, f, -W2, W2, .05, 6.7, N, 600 + i, thick=thick, free=free)
            x = np.arange(-W2 + .1, W2, .24); q = q_(620 + i); ok = q.random(len(x)) < .8; ok &= ~window(x, 0 * x + 5.0) if i == 0 else True; hanging(a, np.stack([x, 0 * x + 4.80, 0 * x + HU - .06], 1)[ok], N, .85, 630 + i); x = x[q.random(len(x)) < .5]; hanging(a, np.stack([x, 0 * x + 6.75, 0 * x + HU - .10], 1), N, 1.0, 640 + i, 'strand', .4)
            # the wall of the shaft, on wires
            g = lambda u, v: np.stack([u, v, 0 * u + G.OUT + .05], 1); w = G.INNER - .02; keep = (lambda u, v: (np.abs(u) < 1.18) & (v < 3.02)) if i == 0 else (lambda u, v: (np.abs(u) < .30) & (v > .45) & (v < 1.45)) if i == 1 else None; cover(a, g, -w, w, .05, 6.6, [0, 0, 1.], 660 + i, ('ivymat', 'heartmat', 'ivymat'), .19, .42, lambda u, v: .68 + .25 * np.sin(v * 1.3 + i) + .2 * (np.abs(u) > .75), keep, .5)
            if i:
                for x, z, r, h_, k in ((-.557, G.OUT + .28, .17, .30, 0), (.494, G.OUT + .27, .15, .27, 1)): G.clay(a, (x, 0, z), r, h_); fern(a, (x, h_ * .86, z), .46 - .1 * k, 690 + i * 2 + k, 18, .5, half=PI / 2) if (i + k) % 2 else stalked(a, (x, h_ * .86, z), 'cala', 9, .24, .42, .24, 690 + i * 2 + k, .12, .0042, half=PI / 2)
    with a.side(1, G.Y):  # beside the tank, where its light plays on them
        for x, z, r_, k in ((2.86, 11.35, .16, 0), (-.92, 11.25, .15, 1), (2.75, 11.95, .19, 2)): G.clay(a, (x, 0, z), r_, r_ * 1.6); c = (x, r_ * 1.4, z); fern(a, c, .56, 700, 22, .5) if k == 0 else stalked(a, c, 'arrow', 8, .26, .50, .26, 703, .5, .005) if k == 1 else stalked(a, c, 'monstera', 7, .34, .86, .40, 705, .5, .008)
    # the walls at both ends
    for s in (-1, 1):
        with a.at((0, G.Y, 0), ay=s * (G.N + .5) * T30):
            f = lambda u, v, s=s: np.stack([0 * u - s * .07, v, u], 1); door = lambda u, v: (np.abs(u - 8.2) < 1.55) & (v < 2.75); cover(a, f, G.OUT + .1, HU - .1, .05, 6.7, [-s * 1., 0, 0], 680 + s, thick=lambda u, v: .62 + .22 * np.sin(v * 1.2) + .2 * (np.abs(u - 8.2) > 3.), free=door)
def big(a):
    """The large ones that frame the view"""
    import edible
    with a.side(0, G.Y):
        for id, seed in (('banana', 701), ('money', 702)):
            o = G.THINGS[id]; w, hh, d = o['size']; x, z = o['on'][2], o['on'][1]; m = a.at((x, 0, z)); m.__enter__(); G.timber(a, w, hh, d, 3, G.LARCH2); y = G.soil(w - .07, d - .07, hh - .05, seed, layer='moss', tint=(.058, .074, .022), rise=.05, rough=.022)
            if id == 'banana': banana(a, (.02, y(0, 0) - .03, .0), 1.75, 11, 11, 1.70, lean=2.6); banana(a, (-.28, y(-.28, -.24) - .03, -.24), .72, 6, 12, 1.02, lean=3.9)
            else: money_tree(a, (0, y(0, 0) - .03, 0), 2.15, 13)
            q = q_(seed)
            for k in range(6): b = k * 1.047 + .4; p = out(b) * .30; fern(a, (p[0], y(p[0], p[2]), p[2]), q.uniform(.38, .60), int(q.integers(1e6)), 14, .5)
            b = np.arange(14) * 6.283 / 14; e = out(b); e = e / np.abs(e).max(1, keepdims=True) * [w / 2, 1, d / 2]; hanging(a, e + [0, hh + .01, 0], out(b), .42, seed + 3, 'strand', .5); m.__exit__()
        x, z = -3.35, 10.45; G.clay(a, (x, 0, z), .27, .42); totem(a, (x, .34, z), 2.2, 14); fern(a, (x + .02, .36, z - .16), .40, 15, 12, .5)
        # beside the hatch
        for x, z, r, k in ((1.62, 4.62, .24, 0), (-1.58, 4.66, .23, 1), (-2.12, 4.95, .17, 2), (2.10, 4.30, .17, 3)):
            G.clay(a, (x, 0, z), r, r * 1.55); c = (x, r * 1.35, z)
            if k == 0: edible.pepper(a, c, .74, 21)
            elif k == 1: edible.eggplant(a, c, .82, 22)
            elif k == 2: fern(a, c, .62, 23, 22, .45)
            else: stalked(a, c, 'cala', 11, .30, .50, .30, 24, .45, .005)
        for x, y, z, k, l in ((1.98, 2.42, 6.05, 51, .60), (-2.02, 2.55, 5.95, 53, .66), (2.22, 2.72, 8.95, 55, .75), (-2.12, 2.66, 9.05, 57, .70), (2.45, 3.30, 10.6, 59, .7), (-2.5, 3.35, 10.4, 61, .7)): basket(a, (x, y, z), k, .20 + .02 * (k % 3), l)
        for s in (-1, 1): garland(a, [(s * 2.62, 3.52, 4.3), (s * 2.42, 3.22, 7.4), (s * 2.75, 3.48, 11.9)], 70 + s, .85)
def skirts(a):
    """What grows over the edges of the beds, down to the floor, so that one sees little of the boards. And ferns where they stand on the deck"""
    for o in G.PLAN['things']:
        if o['k'] not in ('planter', 'bed') or o['id'] == 'soft': continue
        i, z, x = o['on']; w, hh, d = o['size']; q = q_(sum(map(ord, o['id'])) * 7)
        with a.side(i, G.Y):
            m = a.at((x, 0, z)); m.__enter__(); L = 2 * (w + d); n = int(L / .062); t = np.sort(q.random(n)) * L; ok = geo.noise(t, 0 * t + i, .85, 61, 2) > -.06; t = t[ok]; e = np.zeros((len(t), 3)); N = np.zeros((len(t), 3))
            for j, u in enumerate(t):
                if u < w: e[j], N[j] = (u - w / 2, 0, -d / 2), (0, 0, -1)
                elif u < w + d: e[j], N[j] = (w / 2, 0, u - w - d / 2), (1, 0, 0)
                elif u < 2 * w + d: e[j], N[j] = (u - w - d - w / 2, 0, d / 2), (0, 0, 1)
                else: e[j], N[j] = (-w / 2, 0, u - 2 * w - d - d / 2), (-1, 0, 0)
            keep = (np.linalg.norm(e + [x, 0, z] - np.array([.86, 0, 7.55]), axis=1) > .75) if i == 1 else np.ones(len(e), bool); e, N = e[keep], N[keep]; long = hh * np.clip(.70 + .75 * geo.noise(e[:, 0], e[:, 2], 1.3, 62, 2), .32, 1.12)
            hanging(a, e + N * .05 + [0, hh + .035, 0], N, long, int(q.integers(1e6)), 'strand', .55, .25); k = q.random(len(e)) < .30; hanging(a, (e + N * .07 + [0, hh + .04, 0])[k], N[k], long[k] * .8, int(q.integers(1e6)), 'strand', .6, .25)
            k = q.random(len(e)) < .42; y_ = hh - q.random(k.sum()) ** 1.5 * long[k] * .75; tufted(a, (e + N * .01)[k] + UP * y_[:, None], N[k], ('ivymat', 'heartmat'), .25, int(q.integers(1e6)), .5, (.05, .09), 1.)  # none on the rim itself: they stand upright, and the board would cut them in two
            if o['k'] == 'planter':  # under the trees the earth is covered
                y = hh - .012; box = (-w / 2 + .10, w / 2 - .10, -d / 2 + .10, d / 2 - .10); away = lambda x, z, kind: np.hypot(x, z) > .17; carpet(a, *box, y, (('clover', 80, .080, .9, .5), ('sprig', 230, .060, 3.2, .55), ('blade', 34, .19, 2.4, .45)), int(q.integers(1e6)), away)
                for _ in range(int(w * d * 2.6)):
                    p = np.array([q.uniform(*box[:2]), y, q.uniform(*box[2:])]); r_ = math.hypot(p[0], p[2])
                    if r_ > .42: fern(a, p, q.uniform(.34, .58), int(q.integers(1e6)), 13, .5) if q.random() < .7 else stalked(a, p, 'cala', 8, .26, q.uniform(.28, .42), .23, int(q.integers(1e6)), .12, .0042)
            k = np.flatnonzero(q.random(len(e)) < .13)
            for j in k: p = e[j] + N[j] * .07; b = math.atan2(N[j][2], N[j][0]); fern(a, (p[0], .005, p[2]), q.uniform(.26, .46), int(q.integers(1e6)), 11, .5, .35, 2.2, half=b)
            m.__exit__()
def boughs(a):
    """The crowns of the lemon tree and the birch, fuller and wider than their twigs alone: whole small boughs, on the outside of the crown and hanging down over the way"""
    for id, i, kind, c, R, n, size, drop in (('lemon', 1, 'lemonspray', (0, 2.45, 0), (1.05, .95, 1.05), 120, .62, .25), ('birch', -1, 'birchspray', (.1, 3.75, 0), (1.05, 1.55, 1.05), 170, .72, .95)):
        o = G.THINGS[id]; q = q_(len(id) * 31)
        with a.side(i, G.Y):
            m = a.at((o['on'][2], 0, o['on'][1])); m.__enter__(); v = unit(q.normal(size=(n, 3)) * [1, .85, 1]); s = q.uniform(.55, 1.0, n); p = np.array(c) + v * s[:, None] * R; up = np.array([0, 1., 0]) * (.30 - drop * q.uniform(.6, 1.3, n))[:, None]; f = unit(v * [1, .5, 1] + up); G.leaves(a, kind, p, f, unit(UP + v * .5 + q.normal(size=(n, 3)) * .35), size * q.uniform(.7, 1.15, n), np.clip(.45 + .35 * s * (v[:, 1] > 0) + q.normal(size=n) * .1, 0, 1), .8, .5); m.__exit__()
def grow(a, tools):
    global G, cm; G = tools; cm = tools.cm
    import edible; edible.grow(a, tools); walls(a); big(a); joints(a); skirts(a); boughs(a)
