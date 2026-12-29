# The third part of the sheet of leaves, see gardenskins.py: what one can eat. Every leaf here is drawn: chard, beets, kale, cabbage, carrots, squash, cucumber, vine, corn and two kinds of lettuce, and the fruit that is too small or too far away to be a solid thing: beans, strawberries, tomatoes, cucumbers and grapes.
# Looked at while it was drawn: photos of vegetable beds, of vines on a pergola and of beans on their poles.
import math, numpy as np
from scipy.ndimage import gaussian_filter
from leafpaint import soft, noise, relief, filled
F = np.float32
def grid(H, W): y, x = np.mgrid[0:H, 0:W].astype(F); return x + .5, H - y - .5  # both in dots, from the lower left
def mix(c, col, k): k = np.clip(k, 0, 1)[..., None]; return c * (1 - k) + np.asarray(col, F) * k
def cells(q, H, W, s):
    """Small bulges with grooves between them, about s dots wide: the skin of a leaf between its veins"""
    n = np.maximum(np.abs(noise(q, H, W, s * .42)), 0); m = np.abs(noise(q, H, W, s * .30)); return np.clip(np.minimum(n, m * 1.25), 0, .8) / .8
def pinnate(seed, H, W, foot, ex, ey, n, col, vein, rib, stem=(9., 5.), first=.06, rise=(.25, .95), bend=.0008, bump=5., skin=22, veiny=.8, wide=1.8, ruffle=(), frill=(), curl=0., rim=None, back=.0, blot=.12):
    """A leaf with one rib and veins on both sides of it. foot: how much of it is only stalk. ex, ey: how wide it is on its way up. stem: half its width at the foot and at the end of the rib, in dots. ruffle: (how often, how deep) its rim goes in and out. frill: the same, but in round folds with notches between them. curl: how much the outer part of it is crumpled"""
    q = np.random.default_rng(seed); x, y = grid(H, W); v = y / H; c0 = W / 2 + W * .030 * np.sin(v * 2.9 + seed); X = x - c0; s = np.sign(X); A = np.abs(X); f = np.clip((v - foot) / (1 - foot), 0, 1); e = soft(f, ex, ey) * W / 2
    for k, d in ruffle: e = e * (1 + d * np.sin(f * k + s * 1.7 + seed + 1.3 * np.sin(f * k * .37 + s)) * np.clip(f * 9, 0, 1))
    for k, d in frill: e = e * (1 - d * (1 - np.abs(np.sin(f * k + s * .8 + seed + 1.1 * np.sin(f * k * .31 + s * 2)))) ** .8 * np.clip(f * 9, 0, 1))
    r = stem[0] + (stem[1] - stem[0]) * v ** .7; r = np.where(v < .02, r * 1.15, r); leaf = np.clip((e - A) / 1.5 + .5, 0, 1) * (v > foot); a = np.maximum(leaf, np.clip((r - A) / 1.3 + .5, 0, 1) * (v < .97)); L = H * (1 - foot); Z = y - foot * H
    ve, near = np.zeros((H, W), F), np.full((H, W), 9e9, F)
    for d in (-1, 1):
        o = q.uniform(-.2, .2)
        for k in range(n):
            b = (first + (k + .5 + o * (k > 0)) / n * (.96 - first)) * L; g = rise[0] + (rise[1] - rise[0]) * k / n + q.normal() * .04; t = Z - (b + g * A + bend * A * A) - 2.2 * np.sin(A * .05 + k); w = wide * (1.25 - .75 * np.clip(A / np.maximum(e, 1), 0, 1)) * (1.1 - .4 * k / n); m = s == d; ve = np.where(m, np.maximum(ve, np.exp(-(t / w) ** 2)), ve); near = np.where(m, np.minimum(near, np.abs(t)), near)
    gap = L * (.96 - first) / n; h = bump * np.clip(near / (gap * .42), 0, 1) ** .6; sk = cells(q, H, W, skin); h = h + bump * .55 * sk; out = np.clip(A / np.maximum(e, 1), 0, 1)
    if curl: h = h + curl * out ** 1.6 * (noise(q, H, W, 9) + .8 * noise(q, H, W, 5))
    ribm = np.clip((r - A) / 2.2 + .5, 0, 1) * (v < .985); c = np.ones((H, W, 3), F) * np.asarray(col, F); c = c * (1 + blot * noise(q, H, W, W * .16) * .6 + .34 * (sk - .4) + .20 * (h / (bump + curl * 1.2 + .1) - .7))[..., None]
    if curl: c = c * (1 + .22 * np.clip(noise(q, H, W, 6), -1.6, 1.6) * out ** 1.5)[..., None]
    if back: c = mix(c, vein, back * np.exp(-(near / (gap * .20)) ** 2) * (1 - .4 * out))
    c = mix(c, vein, ve * veiny * (1 - .45 * out)); 
    if rim is not None: c = mix(c, rim, np.clip((A - e * .86) / (e * .14 + 1), 0, 1) * .6 * leaf)
    round_ = 1 - .38 * np.clip(A / np.maximum(r, 1), 0, 1) ** 2; c = c * (1 - ribm[..., None]) + np.asarray(rib, F) * (round_ * (1 + .06 * noise(q, H, W, (40, 1.5))))[..., None] * ribm[..., None]; h = h * (1 - ribm) + ribm * (bump + r * .9 * np.sqrt(np.clip(1 - (A / np.maximum(r, 1)) ** 2, 0, 1)))
    return np.clip(c, 0, 1).astype(F), relief(gaussian_filter(h, .8), .55).astype(F), a.astype(F)
def palmate(seed, H, W, base, lobes, col, vein, teeth=(0, 0.), bump=5., skin=20, silver=0., wide=2.4, veiny=.75, deep=.25, blot=.12, rim=None, tip=1.75):
    """A leaf whose veins all begin at one place, base (from the lower left, as a part of H). lobes: (which way in degrees to the right of up, how long as a part of H, how broad in degrees), tip: how round its lobes end (1: pointed)"""
    q = np.random.default_rng(seed); x, y = grid(H, W); X, Y = x - W / 2, y - base * H; R = np.hypot(X, Y) + 1e-3; T = np.degrees(np.arctan2(X, Y)); T = T + 3. * np.sin(R / H * 7 + seed); e = np.zeros((H, W), F); best = np.full((H, W), -9e9, F); lo = np.zeros((H, W), F); ve = np.zeros((H, W), F); near = np.full((H, W), 9e9, F)
    for t0, l, w in lobes: d = (T - t0 + 180) % 360 - 180; e = np.maximum(e, l * H * (1 - np.clip(np.abs(d) / w, 0, 1.6) ** tip * deep * 2.0))
    if teeth[0]: tri = lambda p: np.abs((p % 1) * 2 - 1); e = e * (1 - teeth[1] * (.65 * tri(T / 360 * teeth[0] + seed * .3) + .35 * tri(T / 360 * teeth[0] * 2.3 + .4)))
    e = np.maximum(e, 1); a = np.clip((e - R) / 1.6 + .5, 0, 1); out = np.clip(R / e, 0, 1); K = [(math.radians(t0), l) for t0, l, _ in lobes]; D = np.stack([np.abs(((T - t0 + 180) % 360) - 180) for t0, _, _ in lobes]); own = D.argmin(0)
    for i, (t, l) in enumerate(K):
        u = X * math.sin(t) + Y * math.cos(t); p = X * math.cos(t) - Y * math.sin(t); p = p - .02 * H * np.sin(u / H * 6 + i); w = wide * (1.35 - 1.0 * np.clip(u / (l * H), 0, 1)); k = np.where(u > 0, np.exp(-(p / np.maximum(w, .5)) ** 2), 0); ve = np.maximum(ve, k * (own == i)); near = np.minimum(near, np.where((own == i) & (u > 0), np.abs(p), 9e9))
        s = l * H / 5.2; z = u - np.abs(p) * .95 - .0012 * p * p; m = (own == i) & (z > s * .35); j = np.abs(((z / s + .5) % 1) - .5) * s; w2 = wide * .55 * (1.2 - .7 * out); ve = np.where(m, np.maximum(ve, .72 * np.exp(-(j / w2) ** 2)), ve); near = np.where(m, np.minimum(near, j), near)
    gap = H * .055; h = bump * np.clip(near / gap, 0, 1) ** .6; sk = cells(q, H, W, skin); h = h + bump * .6 * sk; c = np.ones((H, W, 3), F) * np.asarray(col, F) * (1 + blot * noise(q, H, W, W * .14) * .6 + .20 * (sk - .4) + .14 * (np.clip(near / gap, 0, 1) - .7))[..., None]
    if silver: spot = np.clip(noise(q, H, W, W * .022) * .9 - .35, 0, 1) * np.exp(-((near - gap * .45) / (gap * .45)) ** 2) * (1 - out ** 4); c = mix(c, (.25, .33, .24), spot * silver)
    c = mix(c, vein, ve * veiny * (1 - .35 * out))
    if rim is not None: c = mix(c, rim, np.clip((out - .88) / .12, 0, 1) * np.clip(noise(q, H, W, 20) * .8 + .3, 0, 1))
    return np.clip(c, 0, 1).astype(F), relief(gaussian_filter(h - ve * 1.5, .8), .55).astype(F), a.astype(F)
def feather(seed, H, W, col, stalk):
    """The green of a carrot: a stalk with side shoots, each of them split again and again"""
    q = np.random.default_rng(seed); x, y = grid(H, W); a, c, h = np.zeros((H, W), F), np.zeros((H, W, 3), F), np.zeros((H, W), F)
    def line(p, e, r0, r1, col, z):
        p, e = np.asarray(p, F), np.asarray(e, F); m = r0 + 2; j0, j1 = int(max(0, min(p[0], e[0]) - m)), int(min(W, max(p[0], e[0]) + m) + 1); i0, i1 = int(max(0, H - max(p[1], e[1]) - m)), int(min(H, H - min(p[1], e[1]) + m) + 1)
        if j1 <= j0 or i1 <= i0: return
        o = slice(i0, i1), slice(j0, j1); d = e - p; t = np.clip(((x[o] - p[0]) * d[0] + (y[o] - p[1]) * d[1]) / max(d @ d, 1e-6), 0, 1); r = r0 + (r1 - r0) * t; g = np.hypot(x[o] - p[0] - t * d[0], y[o] - p[1] - t * d[1]); k = np.clip(r - g + .5, 0, 1); sh = 1 - .3 * np.clip(g / np.maximum(r, .5), 0, 1) ** 2; c[o] = c[o] * (1 - k[..., None]) + np.asarray(col, F) * sh[..., None] * k[..., None]; a[o] = np.maximum(a[o], k); h[o] = np.maximum(h[o], k * (z + np.sqrt(np.clip(r * r - g * g, 0, None))))
    def shoot(p, b, L, lev):
        m = {0: 11, 1: 7, 2: 4}[lev]; P = [np.asarray(p, F)]; bb = b
        for i in range(m): bb += q.normal() * 2.5; P.append(P[-1] + np.array([math.sin(math.radians(bb)), math.cos(math.radians(bb))], F) * L / m)
        for i in range(m): f = i / m; r = {0: 5.2, 1: 2.2, 2: 1.5}[lev]; line(P[i], P[i + 1], r * (1 - .6 * f), r * (1 - .6 * (f + 1 / m)), np.asarray(stalk if lev == 0 else col, F) * q.uniform(.85, 1.15), lev)
        for i in range(1, m + 1):
            f = i / m
            for s in (-1, 1):
                if lev == 2: z = P[i] + np.array([math.sin(math.radians(bb + s * 38)), math.cos(math.radians(bb + s * 38))], F) * L * .30; line(P[i], z, 2.1, .9, np.asarray(col, F) * q.uniform(.8, 1.25), 2); continue
                if lev == 0 and f < .34: continue
                g = (1 - f) if lev else 1.05 * (1 - (f - .34) / .66) ** .8 * min(1, (f - .30) * 7); shoot(P[i], b + s * q.uniform(44, 62) * (1 - .3 * f), L * (.36 * g + .05) if lev == 0 else L * (.42 * g + .10), lev + 1)
        if lev == 2: line(P[-1], P[-1] + (P[-1] - P[-2]) * .8, 2., .8, np.asarray(col, F) * 1.15, 2)
    shoot((W / 2, 1), q.normal() * 3, H * .93, 0); return np.clip(c, 0, 1), relief(gaussian_filter(h, .7), .5).astype(F), a
class Page:
    """An empty picture on which rounded things are put, one over the other"""
    def __init__(s, H, W): s.H, s.W = H, W; s.x, s.y = grid(H, W); s.c, s.a, s.h = np.zeros((H, W, 3), F), np.zeros((H, W), F), np.zeros((H, W), F)
    def rod(s, P, r, col, z=0., shine=.0, tip=None):
        """A round thing along P with the radius r (one number, or one for every place)"""
        P = np.asarray(P, F); r = np.broadcast_to(np.asarray(r, F), len(P)); best = np.full((s.H, s.W), 9e9, F); rr = np.ones((s.H, s.W), F); tt = np.zeros((s.H, s.W), F); u = np.zeros((s.H, s.W), F)
        for i, (p, e) in enumerate(zip(P, P[1:])): d = e - p; t = np.clip(((s.x - p[0]) * d[0] + (s.y - p[1]) * d[1]) / max(float(d @ d), 1e-6), 0, 1); R = r[i] + (r[i + 1] - r[i]) * t; dx, dy = s.x - p[0] - t * d[0], s.y - p[1] - t * d[1]; g = np.hypot(dx, dy) / np.maximum(R, .3); m = g < best; best, rr, tt, u = np.where(m, g, best), np.where(m, R, rr), np.where(m, (i + t) / (len(P) - 1), tt), np.where(m, dx, u)
        k = np.clip((1 - best) * rr + .5, 0, 1); sh = gaussian_filter(k, 5); s.c *= (1 - .45 * sh * (1 - k))[..., None]; b = np.sqrt(np.clip(1 - best ** 2, 0, 1)); col = np.asarray(col, F) if tip is None else np.asarray(col, F) * (1 - tt[..., None]) + np.asarray(tip, F) * tt[..., None]; e = col * (.58 + .42 * b + shine * np.exp(-((u / np.maximum(rr, .3) + .3) / .22) ** 2))[..., None]; s.c = s.c * (1 - k[..., None]) + e * k[..., None]; s.a = np.maximum(s.a, k); s.h = np.where(k > .5, z + b * rr * .8, s.h)
    def ball(s, m, r, col, z=0.):
        """A round fruit with a light in it, upper left"""
        X, Y = (s.x - m[0]) / r, (s.y - m[1]) / r; g = np.hypot(X, Y); k = np.clip((1 - g) * r + .5, 0, 1); near = np.exp(-(np.clip(g - 1, 0, 9) / .30) ** 2); s.c *= (1 - .42 * near * (1 - k))[..., None]; b = np.sqrt(np.clip(1 - g * g, 0, 1)); e = np.asarray(col, F) * (.50 + .52 * b)[..., None] + .16 * np.exp(-((X + .34) ** 2 + (Y + .36) ** 2) / .045)[..., None]; s.c = s.c * (1 - k[..., None]) + e * k[..., None]; s.a = np.maximum(s.a, k); s.h = np.where(k > .5, z + b * r * .8, s.h)
    def done(s): return np.clip(s.c, 0, 1).astype(F), relief(gaussian_filter(s.h, .8), .55).astype(F), s.a
def pods(seed, H=520, W=210):
    """Runner beans that hang from one stalk: long, a little bent, with the seeds showing. The foot of the picture is where they hang"""
    q = np.random.default_rng(seed); p = Page(H, W); g = np.array([.115, .235, .045]); t = np.linspace(0, 1, 26); p.rod([(W / 2, 0), (W / 2 + 3, H * .10), (W / 2 - 2, H * .20)], 3., (.10, .19, .045))
    for k, (x1, L, y0) in enumerate(((-.29, .74, .10), (.27, .80, .06), (-.02, .78, .19))): x = W / 2 + x1 * W * t ** .7 + W * .05 * np.sin(t * 3 + k * 2 + seed); y = H * (y0 + L * t); r = 17. * np.clip(np.sin(np.clip(t * 1.06, 0, 1) * math.pi) ** .30, .12, 1) * (1 + .11 * np.sin(t * 40 + k)) * np.where(t < .06, .4, 1); p.rod(np.stack([x, y], 1), r, g * q.uniform(.85, 1.2), 3 * k, .35, g * q.uniform(1.1, 1.35))
    return p.done()
def raceme(seed, H=420, W=200):
    """The flowers of the runner bean: scarlet, in pairs along an upright stalk, with buds at its end"""
    q = np.random.default_rng(seed); p = Page(H, W); red = np.array([.66, .030, .020]); p.rod([(W / 2, 0), (W / 2 + 4, H * .5), (W / 2 - 2, H * .97)], [3.4, 2.6, 1.4], (.12, .20, .055)); l = []
    for k in range(12): f = k / 11; y = H * (.24 + .70 * f); s = -1 if k % 2 else 1; r = (1 - .80 * f) * 33 * q.uniform(.75, 1.15) + 4; l.append((y + q.normal() * 9, s, r, f))
    for y, s, r, f in l:
        x = W / 2 + s * r * .95; c = red * q.uniform(.8, 1.15)
        if f > .72: p.rod([(W / 2 + s * 3, y - r), (x, y)], [2, r * .55], c * .8, 4); continue
        p.rod([(W / 2, y - r * .8), (x, y - r * .1)], 2.2, (.12, .20, .055)); p.rod([(x - s * r * .2, y + r * .62), (x + s * r * .62, y + r * .30)], [r * .50, r * .42], c * .82, 5); p.rod([(x - s * r * .1, y - r * .28), (x + s * r * .55, y - r * .34)], [r * .56, r * .50], c * 1.12, 9); p.rod([(x + s * r * .1, y + r * .1), (x + s * r * .5, y + r * .02)], [r * .24, r * .18], c * .55, 12)
    return p.done()
def trumpet(seed, H=330, W=330):
    """The flower of a squash, seen from the front: a wide yellow star with a thick orange middle"""
    q = np.random.default_rng(seed); x, y = grid(H, W); X, Y = (x - W / 2) / (W / 2), (y - H / 2) / (H / 2); R = np.hypot(X, Y); T = np.arctan2(X, Y) + .10 * np.sin(R * 5 + seed); k = np.cos(T * 5); e = .60 + .36 * np.clip(k * .5 + .5, 0, 1) ** .8 + .02 * np.sin(T * 41 + seed); a = np.clip((e - R) * W / 2 / 1.6 + .5, 0, 1); d = np.abs(((T * 5 / (2 * math.pi) + .5) % 1) - .5) * 2; rib = np.exp(-(d * R / .045) ** 2); f = np.clip((R - .1) / .8, 0, 1)
    c = np.array([.74, .36, .010]) * (1 - f)[..., None] + np.array([.84, .52, .030]) * f[..., None]; c = c * (1 + .06 * noise(q, H, W, (3, 3)) + .08 * np.cos(T * 60))[..., None]; c = mix(c, (.62, .33, .02), rib * .55 * np.clip(R * 3, 0, 1)); c = mix(c, (.30, .16, .01), np.exp(-(R / .17) ** 4) * .9); m = np.exp(-(R / .10) ** 4); c = mix(c, (.80, .42, .02), m); h = 22 * f + rib * 3 + 9 * m; return np.clip(c, 0, 1).astype(F), relief(gaussian_filter(h, 1.2), .5).astype(F), a.astype(F)
def strawb(seed, H=260, W=190, ripe=1.):
    """A strawberry that hangs by its stalk, with its seeds and its small green collar. ripe: below 1 its tip is still pale"""
    q = np.random.default_rng(seed); p = Page(H, W); x, y = grid(H, W); v = (y / H - .22) / .72; X = (x - W / 2) / (W / 2); e = .80 * np.maximum(np.sin(np.clip(.22 + .78 * v, 0, 1) * math.pi), 0) ** .62 * (v > -.05); a = np.clip((e - np.abs(X)) * W / 2 / 1.6 + .5, 0, 1) * (v > 0) * (v < 1); b = np.sqrt(np.clip(1 - (X / np.maximum(e, .05)) ** 2, 0, 1)); c = np.array([.60, .024, .016]) * (.55 + .5 * b)[..., None]; c = mix(c, (.72, .20, .07), np.exp(-(v / .10) ** 2) * .5); c = mix(c, (.62, .50, .24), np.clip((v - ripe) / .35 + .5, 0, 1) * (ripe < 1) * .9); h = b * 40; gx, gy = x / 17., y / 21.; ox = np.where(np.floor(gy) % 2 > 0, .5, 0); d = np.hypot((gx + ox) % 1 - .5, ((gy % 1) - .5) * .75); k = np.exp(-(d / .17) ** 2) * a; h = h - 5 * np.exp(-(d / .30) ** 2); c = mix(c, (.62, .40, .08), k * .85); p.c, p.a, p.h = c * a[..., None], a, h * a
    p.rod([(W / 2, 0), (W / 2 + 2, H * .24)], 3.4, (.15, .24, .06), 40)
    for d_ in np.linspace(-1.25, 1.25, 7): t = np.linspace(0, 1, 7); P = np.stack([W / 2 + np.sin(d_) * t * 52, H * .235 + np.cos(d_ * 1.1) * t * 34 - 8 * t * t], 1); p.rod(P, 9 * np.sin(np.clip(.25 + .75 * t, 0, 1) * math.pi) + 1, (.10, .22, .04), 44)
    return p.done()
def truss(seed, H=520, W=300):
    """Small tomatoes in two rows on one stalk, ripe ones nearest to the vine"""
    q = np.random.default_rng(seed); p = Page(H, W); t = np.linspace(0, 1, 20); S = np.stack([W / 2 + W * .05 * np.sin(t * 4), H * (.02 + .90 * t)], 1); p.rod(S, 3.2 - 1.6 * t, (.13, .22, .06))
    for k in range(11): f = k / 10; o = S[int(4 + 14.9 * f)]; s = -1 if k % 2 else 1; r = 36 * (1 - .42 * f) * q.uniform(.9, 1.1); m = np.array([o[0] + s * (r + 7) * (1 if k < 10 else 0), o[1] + r * .5]); g = np.clip((f - .52 + q.normal() * .08) / .34, 0, 1); col = np.array([.62, .030, .014]) * (1 - g) + np.array([.56, .30, .03]) * min(g, 1 - g) * 2 + np.array([.15, .27, .045]) * max(0, 2 * g - 1); p.rod([o, (o + m) / 2 - (0, 4), m], 2.2, (.13, .22, .06)); p.ball(m, r, col, 6 + k); [p.rod([m - (0, r * .55), m + (math.sin(b) * r * .62, -r * .55 + abs(math.cos(b)) * r * .4)], [3.2, .8], (.11, .21, .05), 6 + k + r * .8) for b in (-1.3, -.5, .4, 1.2)]
    return p.done()
def blossom(seed, H=200, W=200):
    """The flower of a strawberry: five round white petals and a yellow middle"""
    q = np.random.default_rng(seed); x, y = grid(H, W); X, Y = (x - W / 2) / (W / 2), (y - H / 2) / (H / 2); R = np.hypot(X, Y); T = np.arctan2(X, Y); k = np.abs(((T * 5 / (2 * math.pi) + .5) % 1) - .5) * 2; e = .94 * (1 - .75 * k ** 5) + .02 * np.sin(T * 9 + seed); a = np.clip((e - R) * W / 2 / 1.5 + .5, 0, 1); c = np.ones((H, W, 3), F) * np.array([.72, .73, .66]) * (1 - .30 * np.exp(-((1 - k) / .16) ** 2) * 0 - .28 * k ** 6 * np.clip(R * 1.6, 0, 1))[..., None]; m = np.clip((.27 - R) * 14, 0, 1); c = mix(c, np.array([.66, .47, .05]), m * (.8 + .2 * np.sin(x * 1.1) * np.sin(y * 1.2))); return np.clip(c, 0, 1).astype(F), relief(gaussian_filter(9 * R * (1 - k ** 4) + 8 * m, 1.2), .4).astype(F), a.astype(F)
def cuke(seed, H=620, W=170):
    """A cucumber that hangs: dark where it holds on, paler toward its end, with ribs, small warts and what is left of its flower"""
    q = np.random.default_rng(seed); p = Page(H, W); x, y = grid(H, W); v = (y / H - .15) / .80; c0 = W / 2 + 13 * np.sin(v * 2.4 + seed); X = (x - c0) / (W * .36); e = (1 - np.clip(1 - v / .13, 0, 1) ** 2.2 * .80) * np.sqrt(np.clip(1 - np.clip((v - .90) / .10, 0, 1) ** 2, 0, 1)) * (.86 + .14 * np.sin(np.clip(v, 0, 1) * 3.0)) * (v > -.02) * (v < 1); a = np.clip((e - np.abs(X)) * W * .36 / 1.6 + .5, 0, 1) * (v > 0) * (v < 1); t = np.arcsin(np.clip(X / np.maximum(e, .05), -1, 1)); b = np.cos(t); rib = np.cos(t * 9 + seed); wart = np.clip(noise(q, H, W, 3.2) - 1.35, 0, 1); k = np.clip(v, 0, 1); c = (np.array([.030, .088, .020]) * (1 - k ** 1.6)[..., None] + np.array([.120, .215, .048]) * (k ** 1.6)[..., None]) * (.52 + .52 * b + .10 * rib)[..., None]; c = mix(c, (.17, .27, .09), np.clip(-rib, 0, 1) ** 3 * (.15 + .5 * k)); c = c * (1 + .5 * wart)[..., None]; c = mix(c, (.40, .30, .06), np.exp(-((v - 1) / .022) ** 2)); p.c, p.a, p.h = c.astype(F) * a[..., None], a.astype(F), ((b * 46 + rib * 1.6 + wart * 4) * a).astype(F); p.rod([(W / 2, 0), (W / 2 - 3, H * .09), (c0[H - 1 - int(H * .16), 0], H * .165)], [4.5, 5, 9], (.11, .21, .05), 30); return p.done()
def bunch(seed, H=560, W=330, col=((.050, .016, .072), (.105, .046, .125))):
    """Grapes: ball over ball round a stalk, the bloom on their skin a little lighter"""
    q = np.random.default_rng(seed); p = Page(H, W); p.rod([(W / 2, 0), (W / 2 + 3, H * .10), (W / 2, H * .22)], [4, 4, 3], (.13, .14, .045)); l = []
    for z, k in ((0, 1.), (1, .80), (2, .48)):  # three layers, the upper ones narrower
        for i in range(12):
            f = (i + .5 * (z % 2) + .25) / 12; R = (W * .5 - 36) * k * min(1, .42 + f * 4.) * max(1.04 - f, 0) ** .60; n = max(1, round(2 * R / 46) + 1)
            for j in range(n): l.append((z + .7 * q.random(), W / 2 + (((j + .5) / n * 2 - 1) * R if n > 1 else 0) + q.normal() * 5, H * (.145 + .79 * f) + q.normal() * 6, q.uniform(25, 31) * (1 - .10 * f)))
    for z, x, y, r in sorted(l): t = q.random(); p.ball((x, y), r, (np.array(col[0]) * (1 - t) + np.array(col[1]) * t) * (.55 + .22 * z) * q.uniform(.85, 1.2), 9 * z)
    return p.done()
def fallen(seed, col, H=170, W=130): x, y = grid(H, W); q = np.random.default_rng(seed); v = y / H; X = (x - W / 2) / (W / 2); e = .92 * np.sin(np.clip(.06 + v * .92, 0, 1) * math.pi) ** .55 * (1 - .22 * np.exp(-((X) / .18) ** 2) * (v > .8)); a = np.clip((e - np.abs(X)) * W / 2 / 1.5 + .5, 0, 1); c = np.asarray(col, F) * (1 + .10 * np.cos(X * 24) * v + .08 * noise(q, H, W, 12) - .25 * (1 - v))[..., None]; return np.clip(c, 0, 1).astype(F), relief(gaussian_filter(8 * X ** 2 + np.cos(X * 24) * .6, 1), .4).astype(F), a.astype(F)
def singles():
    """Name -> color, relief, outline, as in leafpaint.py"""
    out = {}; E = ([0, .05, .14, .30, .50, .70, .86, .95, 1], [.05, .40, .72, .92, .98, .90, .64, .36, .05]); ch = lambda s, col, rib, vein: pinnate(s, 900, 350, .36, *E, 8, col, vein, rib, (16., 4.), .05, (.35, .95), .0006, 9., 30, .85, 2.6, ((31, .035), (67, .02)), curl=4., back=.25)
    out['chardred0'], out['chardred1'] = ch(1, (.040, .110, .020), (.62, .018, .050), (.42, .030, .040)), ch(2, (.046, .120, .022), (.66, .050, .150), (.46, .045, .085)); out['chardgold0'], out['chardgold1'] = ch(3, (.066, .165, .024), (.80, .42, .020), (.52, .36, .040)), ch(4, (.060, .155, .026), (.80, .20, .015), (.46, .23, .035))
    B = ([0, .06, .20, .42, .62, .82, .94, 1], [.10, .50, .80, .94, .88, .62, .33, .05]); [out.__setitem__(f'beet{k}', pinnate(11 + k, 860, 270, .40, *B, 7, (.052, .112, .026), (.36, .018, .050), (.44, .014, .055), (8., 3.), .05, (.45, 1.05), .0009, 5., 22, .9, 2.0, ((23, .04), (51, .02)), curl=1.6, back=.35)) for k in (0, 1)]
    C = ([0, .04, .12, .30, .52, .74, .90, .97, 1], [.16, .52, .76, .95, 1., .95, .72, .42, .10]); cab = lambda s, col, vein, rib: pinnate(s, 560, 560, .02, *C, 7, col, vein, rib, (17., 3.), .02, (.55, .80), .0010, 4.5, 34, .85, 3.0, ((17, .025), (43, .018)), curl=1.5, back=.22, blot=.16)
    out['cabbage0'], out['cabbage1'] = cab(21, (.120, .215, .105), (.36, .46, .30), (.46, .55, .37)), cab(22, (.098, .190, .098), (.33, .43, .29), (.44, .53, .36)); out['redcab0'], out['redcab1'] = cab(23, (.118, .050, .112), (.40, .17, .30), (.46, .22, .34)), cab(24, (.092, .058, .110), (.36, .13, .27), (.42, .18, .31))
    K = ([0, .05, .14, .30, .52, .72, .88, .96, 1], [.12, .40, .62, .80, .90, .84, .62, .38, .10]); [out.__setitem__(f'kale{k}', pinnate(31 + k, 800, 400, .17, *K, 9, (.062, .128, .062), (.20, .29, .17), (.26, .36, .20), (10., 3.), .03, (.45, 1.0), .0007, 6., 20, .55, 2.2, ((9, .05),), ((33, .22), (71, .13)), 6., (.115, .205, .095), blot=.12)) for k in (0, 1)]
    out['carrot0'], out['carrot1'] = feather(41, 760, 380, (.098, .215, .030), (.17, .28, .06)), feather(42, 760, 380, (.085, .195, .030), (.16, .27, .06))
    S = [(0, .66, 48), (62, .56, 46), (-62, .56, 46), (122, .40, 42), (-122, .40, 42)]; out['squash0'], out['squash1'] = palmate(51, 620, 680, .34, S, (.074, .150, .036), (.22, .32, .11), (46, .06), 6., 24, .42, 3.2, .8, .13), palmate(52, 620, 680, .34, [(3, .64, 46), (58, .58, 46), (-66, .55, 46), (118, .41, 42), (-124, .39, 42)], (.066, .140, .034), (.21, .31, .11), (42, .06), 6., 24, .30, 3.2, .8, .13)
    V = [(0, .74, 40), (58, .64, 38), (-58, .64, 38), (120, .44, 38), (-120, .44, 38)]; out['vine0'], out['vine1'] = palmate(61, 480, 500, .26, V, (.082, .172, .026), (.22, .32, .07), (30, .12), 4.5, 18, 0., 2.4, .7, .27, rim=(.20, .17, .03)), palmate(62, 480, 500, .26, [(-2, .74, 38), (56, .64, 37), (-60, .62, 38), (117, .43, 38), (-122, .45, 38)], (.070, .155, .026), (.20, .30, .07), (28, .13), 4.5, 18, 0., 2.4, .7, .29, rim=(.26, .13, .03))
    M = ([0, .02, .08, .25, .55, .80, .94, 1], [.55, .74, .90, 1., .88, .58, .24, .02])
    for k in (0, 1): c, n, a = pinnate(71 + k, 1150, 172, .0, *M, 1, (.082, .180, .030), (.10, .20, .04), (.26, .36, .11), (6., 2.), .9, (3., 3.), 0, .5, 40, .1, 1., ((29, .03),), curl=.8, blot=.1); x, y = grid(1150, 172); s = .5 + .5 * np.sin((x - 86) * 1.15); c = c * (1 + .14 * (s - .5))[..., None]; out[f'corn{k}'] = np.clip(c, 0, 1).astype(F), n, a
    out['pods0'], out['pods1'] = pods(81), pods(82); out['raceme0'], out['raceme1'] = raceme(91), raceme(92); out['trumpet0'] = trumpet(95); out['strawb0'], out['strawb1'] = strawb(101), strawb(102, ripe=.92); out['blossom0'], out['cuke0'], out['bunch0'] = blossom(103), cuke(107), bunch(108)
    out['gherkin0'], out['gherkin1'] = (palmate(111 + k, 540, 560, .30, [(k * 3, .69, 38), (61, .57, 34), (-62, .58, 34), (126, .43, 34), (-124, .44, 34)], ((.082, .178, .036), (.070, .160, .032))[k], (.20, .31, .10), (34, .07), 5.5, 20, 0., 2.8, .75, .22, tip=1.1) for k in (0, 1))  # the leaf of the cucumber
    D = ([0, .05, .16, .36, .60, .80, .93, 1], [.20, .34, .56, .82, .96, .92, .62, .16])
    for k in (0, 1):  # two more kinds of lettuce: one curly and dark red, only its heart is green, and one that stands upright, with a broad white rib
        c, n, a = pinnate(121 + k, 500, 480, .0, *D, 6, (.150, .270, .050), (.20, .13, .06), (.34, .40, .17), (13., 3.), .02, (.5, .9), .0010, 6., 17, .5, 2.4, ((13, .07),), ((27, .13), (61, .10)), 9., blot=.16); x, y = grid(500, 480); v = y / 500; u = np.abs(x - 240) / 240; red = np.clip((v + .55 * u * u - .24 + .05 * noise(np.random.default_rng(k), 500, 480, 26)) / .34, 0, 1); lum = c.mean(-1, keepdims=True) / .157; out[f'lollo{k}'] = np.clip(c * (1 - red[..., None]) + lum ** 1.25 * np.array([.150, .020, .034]) * red[..., None], 0, 1).astype(F), n, a
    J = ([0, .05, .18, .40, .64, .84, .95, 1], [.34, .44, .60, .80, .92, .84, .52, .12]); out['cos0'] = pinnate(131, 660, 330, .0, *J, 8, (.115, .240, .045), (.30, .42, .17), (.56, .62, .40), (21., 3.), .06, (.5, 1.0), .0009, 6., 24, .75, 2.4, ((15, .03), (41, .025)), curl=3., back=.18, blot=.14); out['truss0'] = truss(105); out['petal0'], out['petal1'] = fallen(96, (.60, .035, .022)), fallen(97, (.72, .40, .030)); return {k: filled(*v, .6) for k, v in out.items()}  # the color goes on beyond the outline, or a dark seam would show from afar
if __name__ == '__main__':  # python croppaint.py <picture>: a look at all of them
    import sys; from PIL import Image; from skins import srgb; S = singles(); W_ = 2300; x = y = r = 0; I = np.zeros((6400, W_, 3)) + .5
    for k, (c, n, a) in S.items():
        h, w = a.shape
        if x + w > W_: x, y, r = 0, y + r, 0
        I[y:y + h, x:x + w] = srgb(c) * a[..., None] + .85 * (1 - a[..., None]); r = max(r, h); x += w
    Image.fromarray((np.clip(I[:y + r], 0, 1) * 255).astype(np.uint8)).resize((W_ // 2, (y + r) // 2), Image.LANCZOS).save(sys.argv[1], quality=90); print({k: v[2].shape for k, v in S.items()})
