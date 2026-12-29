# What one can eat away from the path: troughs with strawberries and lettuce on the walls, tomatoes, cucumbers, beans and vines that climb between them, baskets, pots, an orange tree and a bunch of bananas. greens.py calls this, edible.py has the beds and the arches.
# Looked at while drawing: photos on Wikimedia Commons of cucumbers in a glasshouse, strawberry plants, romaine lettuce, orange trees, chilies and peppers. Nothing in here is taken from them.
import math, numpy as np
from kit import *
import kit
import edible as ed
from greens import GOLD, UP, PI, out, hanging, along, cover, tufted
G = cm = None  # garden.py itself, with its tools
q_ = np.random.default_rng; arr = ed.arr; VINE = (.115, .070, .038)

# ---- what climbs. Kind of tufts (more than one of a kind: more often), its single leaf, its fruit: kind, how many on a square meter, how long
CROPS = dict(tomato=(('tomat', 'tomat', 'heartmat'), 'tomleaf', (('truss', 2.1, .24, .36),)), cucumber=(('cucmat', 'heartmat', 'cucmat'), 'gherkin', (('cuke', 2.3, .20, .29), ('trumpet', .8, .07, .10))), beans=(('beanmat', 'heartmat', 'beanmat'), 'runner', (('pods', 2.4, .22, .32), ('raceme', .35, .16, .22))),
    vine=(('vinemat',), 'vine', (('bunch', 2.2, .21, .30),)), berry=(('strawmat',), 'strawleaf', (('strawb', 9., .055, .072),)), calm=(('ivymat', 'heartmat'), 'ivy', ()))
def fruit(a, P, N, kind, s0, s1, seed, tone=.55):
    """Hangs from the places P, with its face toward N"""
    q = q_(seed); n = len(P); N = np.broadcast_to(np.asarray(N, float), (n, 3)); up = kind in ('raceme',)
    if n: G.leaves(a, kind, P, UP * (1 if up else -1) + N * (.45 if up else .03) + q.normal(size=(n, 3)) * .09, N + q.normal(size=(n, 3)) * .34 + UP * .06 if kind != 'trumpet' else N + UP * .3, q.uniform(s0, s1, n), np.clip(tone + q.normal(size=n) * .2, 0, 1), 1., .22)
def climb(a, f, u0, u1, v0, v1, N, seed, crop, step=.25, size=.52, thick=.4, free=None, tone=.5, near=3., off=(.02, .12)):
    """One of CROPS on a wall, like cover() in greens.py, and its fruit in front of it"""
    mats, single, fr = CROPS[crop]; cover(a, f, u0, u1, v0, v1, N, seed, mats, step, size, thick, free, tone, near, single, off, 1); q = q_(seed + 9); s = np.cross(UP, np.asarray(N, float))
    for j, (kind, many, s0, s1) in enumerate(fr):
        n = int(many * (u1 - u0) * (v1 - v0)); m = max(1, round(math.sqrt(n * (u1 - u0) / max(v1 - v0, .1)))); k = np.arange(n); u, v = u0 + (k % m + .5 + q.uniform(-.38, .38, n)) / m * (u1 - u0), v0 + (k // m + .5 + q.uniform(-.38, .38, n)) / max(1, math.ceil(n / m)) * (v1 - v0); ok = (v - s1 > v0 - .1) & (~free(u, v) & ~free(u, v - s1) if free else True); u, v = u[ok], v[ok]; fruit(a, f(u, v) + np.asarray(N, float) * q.uniform(off[1] + .05, off[1] + .11, len(u))[:, None], N, kind, s0, s1, seed + 20 + j)

# ---- single plants. c: where one comes out of the earth
def berries(a, c, seed, n=9, reach=.10, size=.085, fr=4, face=None, drop=.10, stalks=False):
    """A strawberry: leaves of three on stalks of their own, and the fruit that hangs down over the edge. face: only toward this side, for the one at a wall"""
    q = q_(seed); c = np.asarray(c, float); b = np.arange(n) * GOLD + q.random() * 6 if face is None else face + q.uniform(-1.9, 1.9, n); u = out(b) + UP * q.uniform(.55, 1.5, n)[:, None]; L = reach * q.uniform(.6, 1.2, n); e = c + unit(u) * L[:, None]; G.leaves(a, 'strawleaf', e, u * [1, .20, 1], UP + q.normal(size=(n, 3)) * .22 + out(b) * .25, size * q.uniform(.8, 1.2, n), np.clip(.5 + q.normal(size=n) * .15, 0, 1), .9, .3); b = q.random() * 6 + np.arange(fr) * GOLD if face is None else face + (np.arange(fr) + .5) / max(fr, 1) * 2.2 - 1.1 + q.normal(size=fr) * .15; o = out(b); p = c + o * (reach * q.uniform(.95, 1.25, fr))[:, None] - UP * (drop * q.uniform(.1, 1., fr))[:, None]; fruit(a, p, np.zeros((fr, 3)) + o, 'strawb', .054, .074, seed + 1)
    if stalks: [G.tiny(a.goods).tube(curve([c, (c + p[k]) / 2 + UP * .055, p[k]], .04), .0014, 3, 'plast', (.18, .26, .08), caps=False) for k in range(fr)]; [G.tiny(a.goods).tube([c, e[k]], .0016, 3, 'plast', (.18, .26, .08), caps=False) for k in range(n)]
def head(a, c, r, seed, kind):
    """Lettuce with fewer corners, for the walls"""
    q = q_(seed); n = 11; b = np.arange(n) * GOLD + q.random() * 6; k = np.arange(n) / n; up = .30 + 1.7 * k ** 1.2 + (1.1 if kind == 'cos' else 0); d = out(b) + UP * up[:, None]; G.leaves(a, kind, np.asarray(c) + out(b) * .012, d, -out(b) * up[:, None] + UP, r * (1.08 - .40 * k) * (1.25 if kind == 'cos' else 1.) * q.uniform(.9, 1.1, n), np.clip(.55 + .25 * k + q.normal(size=n) * .08, 0, 1), .6 + .4 * (1 - k * .6), .12)
def trough(a, w, y, z, seed, what, step=.19):
    """A long box on the wall, open on top, with one kind of plant in it. what: one letter for every kind"""
    q = q_(seed); hh, d = .115, .15; m = max(2, round(w / .74)); [cm.wood(a.goods, ((k + .5) / m * w - w / 2, y - hh / 2, z + d - .010), (w / m - .004, hh, .020), shade(G.LARCH2, .08), b=0, gloss=.18, k=.10, skip='Z') for k in range(m)]; a.goods.box((0, y - hh + .008, z + d / 2), (w - .01, .016, d - .02), 'wood', shade(G.LARCH2, .05), b=0, gloss=.1, skip='Z'); [a.goods.box((s * (w / 2 - .009), y - hh / 2, z + d / 2 - .01), (.018, hh, d - .02), 'wood', shade(G.LARCH2, .05), b=0, gloss=.1, skip='Z') for s in (-1, 1)]; [a.goods.beam((x, y - hh - .055, z), (x, y - hh - .004, z + d - .02), .022, .008, 'metal', STEEL, b=0, gloss=.55) for x in np.linspace(-w / 2 + .18, w / 2 - .18, max(2, round(w / .9)))]; G.EARTH.box((0, y - .030, z + d / 2 - .008), (w - .036, .03, d - .024), 'soil', (.048, .032, .021), b=0, skip='xXZy')
    n = max(1, round((w - .06) / step)); X = (np.arange(n) + .5) / n * (w - .06) - (w - .06) / 2
    for k, x in enumerate(X):
        c = (x + q.normal() * .010, y - .012, z + .075); i = int(q.integers(1e6))
        if what == 's': berries(a, c, i, 9, .125, .112, 4, PI / 2, .17); tufted(a, arr(c) + (q.normal() * .02, -.045, .075), [0, 0, 1.], ('strawmat',), .31, i, .55, (.0, .03), .35, sway=.12)
        elif what in 'lrc': head(a, c, q.uniform(.185, .230), i, dict(l='butter', r='lollo', c='cos')[what])
        elif what == 'm': head(a, c, q.uniform(.185, .230), i, ('butter', 'lollo')[k % 2])
        elif what == 'h': G.clump(a, c, .10, .20, ('herb', 'leafy')[k % 2], (26, 15)[k % 2], i, .7, (.105, .16)[k % 2], .6, .3)
def rack(a, w, ys, what, seed, z=.045):
    """Several troughs, one over the other"""
    for k, y in enumerate(ys): trough(a, w, y, z, seed + k, what[k % len(what)])

# ---- fruit that is solid
def ball(a, c, r, col, seed, g=None, gloss=.5, squash=.94, nu=9, nv=6, star=False):
    """An orange, a tomato. c: its middle"""
    q = q_(seed); col = arr(col) * q.uniform(.88, 1.12); (g or a.goods).ball(c, (r, r * squash, r), 'plast', shade(col, .05), nu, nv, gloss=gloss)
    if star: b = np.arange(5) * 1.2566 + q.random(); p = arr(c) + UP * r * squash * .97; [G.tiny(a.goods).beam(p, p + out(e) * r * .62 + UP * r * -.16, r * .16, .002, 'plast', (.11, .20, .05), b=0, gloss=.2) for e in b]
def lemon(a, p, r, seed, g=None):
    """p: where its stalk ends"""
    q = q_(seed); ripe = q.random() > .18; m = a.at(np.asarray(p, float) - UP * (r * 1.2 + .03), q.random() * 6, q.normal() * .2, q.normal() * .2); m.__enter__(); (g or a.goods).lathe([(.0006, -r * 1.42), (r * .34, -r * 1.16), (r * .84, -r * .60), (r * .98, r * .02), (r * .72, r * .80), (.001, r * 1.18)], 9, 'plast', shade((.80, .56, .030) if ripe else (.42, .50, .06), .06), gloss=.5); m.__exit__(); G.tiny(a.goods).tube([p, p - UP * .035], .0022, 4, 'plast', (.16, .22, .06), caps=False)
def orange(a, c, hh, seed, lean, R=.80):
    """An orange tree in a tub: a thin straight trunk, a round dark crown, and the fruit all over the outside of it"""
    q = q_(seed); c = np.asarray(c, float); m = c + UP * hh + arr(lean); fork = c + UP * (hh - R * .95) + arr(lean) * .35; S = curve([c, c + UP * (hh - R) * .5 + arr(.02, 0, .01), fork], .10); G.EARTH.tube(S, np.linspace(.046, .032, len(S)), 12, 'bark', (.20, .165, .115), gloss=.12, caps=False)
    for i in range(9): o = out(i * GOLD + .4); k = (i + .5) / 9; e = m + arr(o[0], -.55 + 1.35 * k, o[2]) * R * (.80 - .25 * abs(k - .5)); P = curve([fork, fork + (e - fork) * .45 + UP * .06, e], .12); G.mid(G.EARTH).tube(P, np.linspace(.017, .005, len(P)), 5, 'bark', (.17, .16, .085), gloss=.12, caps=False)
    n = 118; v = unit(out(np.arange(n) * GOLD) * np.sqrt(np.maximum(1 - np.linspace(-.92, .97, n) ** 2, 0))[:, None] + UP * np.linspace(-.92, .97, n)[:, None] + q.normal(size=(n, 3)) * .12); s = q.uniform(.60, 1., n); p = m + v * (R * s)[:, None] * [1, .92, 1]; G.leaves(a, 'lemonspray', p - v * .12, unit(v * [1, .4, 1] + UP * q.uniform(-.45, .35, n)[:, None] + q.normal(size=(n, 3)) * .25), unit(UP * .8 + v + q.normal(size=(n, 3)) * .3), q.uniform(.38, .54, n), np.clip(.50 + .25 * v[:, 1] + q.normal(size=n) * .1, 0, 1), .45 + .55 * (s - .60) / .40, .4)
    n = 30; k = (np.arange(n) + .5) / n; v = unit(out(np.arange(n) * GOLD * 1.02 + 1.) * np.sqrt(1 - (k * 1.45 - .88) ** 2)[:, None] + UP * (k * 1.45 - .88)[:, None]); 
    for i in range(n): r = q.uniform(.037, .046); p = m + v[i] * R * [1.03, .95, 1.03] * q.uniform(.95, 1.08) - UP * .05; ball(a, p, r, (.80, .19, .006) if q.random() > .12 else (.42, .40, .035), seed + 60 + i, G.mid(a.goods) if i % 3 == 2 else None, gloss=.42); G.tiny(a.goods).tube([p + UP * r * .9, p + UP * (r + .05)], .0022, 4, 'plast', (.13, .20, .05), caps=False)
def bananas(a, p, way, seed):
    """The bunch: a thick stalk that comes out of the top and bends down, hands of fruit round it that point up, and the dark red bud at its end. way: where it leans to"""
    q = q_(seed); p = np.asarray(p, float); o = arr(math.cos(way), 0, math.sin(way)); S = curve([p, p + o * .16 + UP * .10, p + o * .34 - UP * .06, p + o * .40 - UP * .42, p + o * .40 - UP * .98], .05); a.goods.tube(S, np.linspace(.026, .013, len(S)), 8, 'plast', (.17, .24, .075), gloss=.3, caps=False); t = np.r_[0, np.cumsum(np.linalg.norm(np.diff(S, axis=0), axis=1))]; at = lambda d: arr(*[np.interp(d, t, S[:, j]) for j in range(3)])
    for h in range(5):
        n = (9, 9, 8, 7, 5)[h]; b0 = way + h * 1.1; m = at(.44 + h * .115)
        for i in range(n): b = b0 + (i / (n - 1) - .5) * 4.4 + q.normal() * .05; e = out(b); L = (.185 - .012 * h) * q.uniform(.92, 1.08); r = .0195 - .001 * h; P = curve([m + e * .018, m + e * (.055 + L * .28) - UP * .012, m + e * (.085 + L * .42) + UP * L * .34, m + e * (.080 + L * .36) + UP * L * .78], L / 4); k = np.linspace(0, 1, len(P)); ripe = np.clip(1 - h * .16 + q.normal() * .08, 0, 1); a.goods.tube(P, r * np.interp(k, [0, .12, .3, .75, .93, 1], [.45, .55, 1, 1, .55, .30]), 5, 'plast', shade(arr(.70, .47, .025) * ripe + arr(.24, .34, .045) * (1 - ripe), .05), gloss=.35)
    e = S[-1]; ed.gourd(a, e - UP * .21, [(.001, 0), (.030, .035), (.050, .09), (.046, .15), (.016, .21), (.001, .215)], (.105, .020, .045), 4, .10, seed, 12, 6, gloss=.35)

# ---- in pots
def chili(a, c, hh, seed, n=22):
    ends, m, q = ed.bush(a, c, hh, .26, 'lemon', 66, .105, seed, .92, r=.006)
    for k in range(n): i = int(q.integers(len(ends))); o = unit((ends[i] - m) * [1, 0, 1] + q.normal(size=3) * [.2, 0, .2]); p = ends[i] + o * q.uniform(.02, .07) + UP * q.uniform(-.02, .05); up = q.uniform(-.2, 1.); L = q.uniform(.055, .085); P = [p, p + (o * .35 + UP * up) * L * .5, p + (o * .5 + UP * up * .8) * L]; f = q.random(); a.goods.tube(P, [.0075, .0080, .0012], 5, 'plast', shade((.62, .018, .010) if f > .28 else (.70, .22, .012) if f > .12 else (.10, .22, .03), .08), gloss=.72); G.tiny(a.goods).tube([p - (o * .2 + UP * up) * .02, p], .003, 3, 'plast', (.12, .22, .05), caps=False)
def staked(a, c, hh, seed, n=15, r=.040):
    """Tomatoes on a stick, large ones, the lowest are the ripest"""
    q = q_(seed); c = np.asarray(c, float); a.goods.tube([c, c + UP * (hh + .12)], .009, 6, 'wood', (.42, .30, .13), gloss=.25); t = np.linspace(0, 1, 12); S = c + np.stack([.022 * np.sin(t * 13), t * hh, .022 * np.cos(t * 13)], 1); a.goods.tube(S, np.linspace(.010, .005, 12), 5, 'plast', (.13, .20, .055), gloss=.2, caps=False); m = int(hh / .034); b = np.arange(m) * GOLD + q.random() * 6; k = (np.arange(m) + .5) / m; p = c + UP * (.10 + k * (hh - .08))[:, None]; u = out(b) + UP * .35; e = p + out(b) * .05; G.leaves(a, 'tomleaf', e, u, UP + out(b) * .3 + q.normal(size=(m, 3)) * .15, q.uniform(.26, .38, m) * (1.05 - .45 * k ** 3), np.clip(.45 + .25 * k + q.normal(size=m) * .1, 0, 1), .8 + .2 * k, .45); [G.tiny(a.goods).tube([p[i], e[i]], .0032, 4, 'plast', (.13, .22, .06), caps=False) for i in range(m)]
    for j in range(n): f = (j + .5) / n; h = .16 + f * (hh * .72); b_ = (j // 3) * 2.0 + (j % 3) * .55 + q.normal() * .12; o = out(b_); R = r * q.uniform(.72, 1.15); g = np.clip(1.45 - 1.1 * f + q.normal() * .12, 0, 1); col = arr(.56, .020, .008) * g + arr(.17, .27, .040) * (1 - g) + arr(.45, .18, 0) * g * (1 - g) * 2; z = c + UP * (h - .045 * (j % 3)) + o * (.075 + R); ball(a, z, R, col, seed + j, G.mid(a.goods) if j % 3 == 2 else None, gloss=.78, squash=.84, star=True); G.tiny(a.goods).tube(curve([c + UP * (h + .05), z + UP * R * 1.5, z + UP * R * .8], .04), .0032, 4, 'plast', (.13, .22, .06), caps=False)
def pot(a, c, what, seed, k=1.):
    if what == 'berries': [berries(a, arr(*c) + out(b) * .045 * k, seed + j, 9, .13 * k, .095, 5, b, .13, True) for j, b in enumerate((.3, 2.4, 4.5))]
    elif what == 'kale': ed.kale(a, c, .40 * k, seed)
    elif what == 'chard': ed.chard(a, c, .46 * k, seed, ('chardred', 'chardgold')[seed % 2])
    elif what == 'heads': [head(a, arr(*c) + out(b) * .07 * k, .16 * k, seed + j, ('lollo', 'butter', 'cos')[j]) for j, b in enumerate((.6, 2.7, 4.8))]
    elif what == 'chili': chili(a, c, .50 * k, seed)

# ---- under the ceiling
def basket(a, c, seed, what, r=.21, drop=.62):
    """A basket of wire and moss with strawberries or small tomatoes, which hang down all round"""
    q = q_(seed); c = np.asarray(c, float); go = a.goods; m = a.at(tuple(c)); m.__enter__(); G.EARTH.lathe([(.001, -r * .9), (r * .55, -r * .72), (r * .9, -r * .30), (r, 0), (r * .9, .012), (.001, .03)], 16, 'moss', (.080, .090, .030), gloss=.08); t = np.linspace(0, 2 * PI, 17); [G.tiny(go).tube(np.stack([np.cos(t) * r * k, 0 * t + y, np.sin(t) * r * k], 1), .003, 4, 'metal', STEEL, gloss=.6, caps=False) for y, k in ((.004, 1.02), (-r * .32, .93), (-r * .7, .60))]; [go.tube([(math.cos(b) * r, .0, math.sin(b) * r), (0, .62, 0)], .0022, 4, 'metal', STEEL, gloss=.6, caps=False) for b in (.3, 2.4, 4.5)]; go.tube([(0, .62, 0), (0, G.H - c[1], 0)], .0028, 4, 'metal', STEEL, gloss=.6, caps=False)
    if what == 'berry': [berries(a, out(b) * r * .55 + UP * .01, seed + j, 9, .15, .100, 5, b, .20) for j, b in enumerate(np.arange(6) * 1.047 + q.random())]; tufted(a, out(np.arange(6) * 1.047) * r * .96 - UP * .06, out(np.arange(6) * 1.047), ('strawmat',), .33, seed + 7, .55, (.0, .03), .4); n = 6
    else: b = np.arange(26) * GOLD; k = (np.arange(26) + .5) / 26; d = out(b) + UP * (1.5 * k - .1)[:, None]; G.leaves(a, 'tomleaf', out(b) * r * .4 + UP * .01, d, UP + out(b) * .3, q.uniform(.26, .36, 26), np.clip(.5 + q.normal(size=26) * .15, 0, 1), .85, .45); n = 9
    b = np.arange(n) * 6.283 / n + q.normal(size=n) * .12; hanging(a, out(b) * r * .98 + UP * .015, out(b), drop * q.uniform(.6, 1.25, n), seed + 1, 'berrytrail' if what == 'berry' else 'tomtrail', .55, .35); m.__exit__()
def garland(a, pts, seed, L, step=.15):
    """A rope of steel under the ceiling with a vine along it: grapes hang down from it, and now and then a long shoot"""
    q = q_(seed); C = curve(pts, .25); a.goods.tube(C, .005, 5, 'metal', STEEL, gloss=.6, caps=False); w = np.linspace(0, 9, len(C)); a.goods.tube(C + np.stack([.02 * np.sin(w * 5), .012 + 0 * w, .02 * np.cos(w * 5)], 1), .011, 5, 'plast', shade(VINE, .1), gloss=.08, caps=False); P = along(C, step); n = len(P); side = -np.sign(P[:, :1]); tufted(a, P + q.normal(size=(n, 3)) * [.05, .05, .03], np.c_[side * .8, 0 * side + .1, 0 * side - .6], ('vinemat',), .36, seed + 1, .6, (.0, .05), .9); P = along(C, step * 1.4); n = len(P); tufted(a, P - UP * .10 + q.normal(size=(n, 3)) * [.05, .05, .03], np.c_[-side[:1] * 0 + side[0] * .6 + np.zeros((n, 1)), np.zeros((n, 1)), np.ones((n, 1)) * .8], ('vinemat',), .34, seed + 2, .5, (.0, .05), .9)
    P = along(C, .34); n = len(P); fruit(a, P + np.stack([side[0] * q.uniform(.02, .12, n), q.uniform(-.16, -.05, n), q.normal(size=n) * .06], 1), np.stack([side[0] * .7 + 0 * q.random(n), 0 * P[:, 0], q.choice([-1., 1.], n, p=[.7, .3])], 1), 'bunch', .23, .33, seed + 3); P = along(C, .62); n = len(P); hanging(a, P + q.normal(size=(n, 3)) * [.05, .02, .06], [side[0, 0], 0, -.6], L * q.uniform(.5, 1.1, n), seed + 4, 'strand', .55, .4)
def grow(a, tools):
    global G, cm; G, cm = tools, tools.cm
