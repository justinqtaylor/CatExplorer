# What keeps things in their place while the engines rest: nets of jute over loose soil, straps over trays and pots, clips for cans and buckets. garden.py calls this.
# All of it is made of flat bands with two triangles to a piece, because there are many of them, and it is seen on Low as well when she is near by.
import math, numpy as np
from kit import *
from kit import LAY
G = None  # garden.py itself, with its tools
JUTE, STRAP = (.36, .26, .14), (.31, .25, .16); PI = math.pi; UP = np.array([0, 1, 0.])
def band(g, P, N, w=.012, tint=STRAP, both=True, gloss=.10):
    """A flat band along a line. N: the way its face looks at every point (or everywhere). both: its back is seen as well"""
    P = np.asarray(P, float); n = len(P); N = unit(np.broadcast_to(np.asarray(N, float), (n, 3))); d = unit(np.gradient(P, axis=0)); s = unit(np.cross(d, N)) * w / 2; m = LAY['web'][1]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    Q = np.stack([P - s, P + s], 1).reshape(-1, 3); U = np.stack([np.tile([0, 1.], n), np.repeat(L / m, 2)], 1); i = np.arange(n - 1) * 2; T = np.concatenate([np.stack([i, i + 1, i + 3], 1), np.stack([i, i + 3, i + 2], 1)]); f = np.cross(Q[T[0, 1]] - Q[T[0, 0]], Q[T[0, 2]] - Q[T[0, 0]]); T = T if f @ N[0] > 0 else T[:, ::-1]
    g.put(Q, np.repeat(N, 2, 0), U, T, 'web', tint, gloss=gloss)
    if both: g.put(Q - np.repeat(N, 2, 0) * .001, -np.repeat(N, 2, 0), U, T[:, ::-1], 'web', tint, gloss=gloss)
def net(a, X, Z, x, z, y, seed=0, w=.012, lift=.007, wave=.012, half=False):
    """Bands of jute that cross, over whatever lies at the height y(x, z). X, Z: where they are, x, z: the points along them. half: every second one is only there right beside her and never on Low, which gets a net twice as coarse"""
    q = np.random.default_rng(seed); g = lambda i: (G.tiny if half and i % 2 else G.mid)(a.goods); x, z = np.asarray(x, float), np.asarray(z, float)
    for i, k in enumerate(X): band(g(i), np.stack([k + wave * np.sin(z * 9 + q.random() * 6), [y(k, j) + lift for j in z], z], 1), UP, w, JUTE, False)
    for i, k in enumerate(Z): band(g(i), np.stack([x, [y(j, k) + lift + .002 for j in x], k + wave * np.sin(x * 7 + q.random() * 6)], 1), UP, w, JUTE, False)
def eye(a, c, n=(0, 1, 0)):
    """The small steel plate that the end of a strap is screwed to"""
    n = np.asarray(n, float); G.tiny(a.goods).box(np.asarray(c, float) + n * .002, np.where(np.abs(n) > .5, .004, .022), 'metal', STEEL, b=.001, gloss=.6)
def strap(a, P, N, w=.014, both=True, ends=None, small=False):
    """A strap over something, with a plate at both ends. ends: the way the plates look. small: over a small thing, that Low leaves out"""
    band((G.tiny if small else G.mid)(a.goods), P, N, w, STRAP, both); [eye(a, P[k], ends or (0, 1, 0)) for k in (0, -1)]
def over(a, x, y, z, r, h, reach=.012, w=.014, small=False):
    """Straight over one thing that stands at (x, y, z), from its front to its back. r: half as deep as it is, h: its height"""
    strap(a, [(x, y + .001, z - r - reach - .018), (x, y + h * .5, z - r - reach), (x, y + h, z - r - reach), (x, y + h + .004, z - r * .92), (x, y + h + .004, z + r * .92), (x, y + h, z + r + reach), (x, y + .001, z + r + reach)], [(0, .5, -1), (0, 0, -1), (0, .5, -1), (0, 1, -.5), (0, 1, .5), (0, .5, 1), (0, 0, 1)], w, False, None, small)
def clip(a, c, r, y=.07, turn=0., gap=.55, foot=0.):
    """A clip of spring steel for whatever has a round foot: an open ring that is screwed down with three legs. r: how thick the thing is at the height y, gap: how far it is open to both sides (half, in radians), toward turn"""
    m = a.at(c, ay=turn); m.__enter__(); g = G.mid(a.goods); t = np.linspace(gap, 2 * PI - gap, 13); o = np.stack([np.cos(t), 0 * t, np.sin(t)], 1); R = r * 1.03 + .003; P = o * R + UP * y; s = UP * .010; U = np.stack([t * R / .2, 0 * t], 1); k = len(t); i = np.arange(k - 1); T = np.concatenate([np.stack([i, i + 1, i + k + 1], 1), np.stack([i, i + k + 1, i + k], 1)])
    f = np.cross((P[1] - s) - (P[0] - s), (P[1] + s) - (P[0] - s)); T = T if f @ o[0] > 0 else T[:, ::-1]; g.put(np.r_[P - s, P + s], np.r_[o, o], np.r_[U, U + [0, .1]], T, 'metal', STEEL_, gloss=.55); g.put(np.r_[P - s, P + s] - np.r_[o, o] * .002, -np.r_[o, o], np.r_[U, U + [0, .1]], T[:, ::-1], 'metal', STEEL_, gloss=.55)
    for b in (gap + .25, PI, 2 * PI - gap - .25): e = np.array([math.cos(b), 0, math.sin(b)]); band(g, [e * (R + .003) + UP * (y + .008), e * (R + .003) + UP * .010, e * (R + .034) + UP * .003], [e, e + UP * .6, UP], .020, STEEL_, True, .5)
    m.__exit__()
STEEL_ = (.17, .17, .165)

# ---- one after the other
def bucket(a, r, hh, soil):
    """In the frame of a bucket (garden.py): a clip round its foot, and over the soil a net that is tied under the rim"""
    clip(a, (0, 0, 0), r * .82, .07)
    if not soil: return
    g = G.mid(a.goods); R = r * 1.045
    for k in (-.62, 0, .62):
        c = R * math.sqrt(1 - k * k); H = [(-1.01, hh - .050), (-1.0, hh + .003), (-.4, hh + .007), (.4, hh + .007), (1.0, hh + .003), (1.01, hh - .050)]; N = [(-1, .1), (-.7, .7), (0, 1), (0, 1), (.7, .7), (1, .1)]
        band(g, [(u * c, y, k * R) for u, y in H], [(n[0], n[1], k * (1 - n[1])) for n in N], .010, JUTE, False); band(g, [(k * R, y + .001, u * c) for u, y in H], [(k * (1 - n[1]), n[1], n[0]) for n in N], .010, JUTE, False)
    t = np.linspace(0, 2 * PI, 15); o = np.stack([np.cos(t), 0 * t, np.sin(t)], 1); band(g, o * (R * 1.012) + UP * (hh - .046), o, .012, JUTE, False)
def table(a, w, hh, d, heap):
    """On and under the table for potting. heap: how high the soil lies on it"""
    x0, z0 = .55, -.05; hem = lambda x, z: max(hh + .002, heap(x, z) + .004); X, Z = np.linspace(-.34, .34, 7), np.linspace(-.25, .25, 6); net(a, x0 + X, z0 + Z, x0 + np.linspace(-.37, .37, 11), z0 + np.linspace(-.28, .28, 9), hem, 5, .011, .004, .006); [eye(a, (x0 + x, hh, z0 + z)) for x in (-.34, 0, .34) for z in (-.285, .285)]
    for s, z in ((-1, -.222), (1, -.030)): strap(a, [(-1.185, hh + .001, z), (-1.135, hh + .083, z), (-.40, hh + .083, z), (-.35, hh + .001, z)], [(-.3, .2, s), (0, 0, s), (0, 0, s), (.3, .2, s)])  # along both sides of the four pots, right under their rims
    for x in (-.178, -.022): strap(a, [(x, hh + .001, -.055), (x, hh + .054, -.032), (x, hh + .056, .10), (x, hh + .054, .232), (x, hh + .001, .255)], [(0, .5, -1), (0, 1, -.5), (0, 1, 0), (0, 1, .5), (0, .5, 1)], .012, False)
    z = d / 2 + .047; f = d / 2 - .010; strap(a, [(-1.16, hh + .552, z), (-1.12, hh + .548, f), (-.4, hh + .540, f), (.32, hh + .548, f), (.36, hh + .552, z)], (0, 0, -1), .016, False, (0, 0, -1))  # over the handles of the tools
    for y in (hh + .873, hh + 1.233): strap(a, [(-w / 2 + .028, y + .060, d / 2 - .152), (0, y + .054, d / 2 - .156), (w / 2 - .028, y + .060, d / 2 - .152)], (0, 0, -1), .016, True, (1, 0, 0))
    clip(a, (.72, .235, .02), .103, .06, .6)
def sack(a, c, turn, h, small=False):
    """A strap over a sack that lies on a board. c, turn: as it lies there, h: how high it is"""
    with a.at(c, ay=turn): strap(a, [(-.04, .003, -.290), (-.04, h * .35, -.256), (-.04, h * .75, -.246), (-.04, h * 1.02, -.18), (-.04, h * 1.07, 0), (-.04, h * 1.02, .18), (-.04, h * .75, .246), (-.04, .003, .290)], [(0, .3, -1), (0, 0, -1), (0, .3, -1), (0, 1, -.6), (0, 1, 0), (0, 1, .6), (0, .3, 1), (0, .3, 1)], .024, False, None, small)
def shelf(a, w, d, ys):
    """Two straps along every board of the seedlings, between the rows"""
    for y in ys: [strap(a, [(-w / 2 + .030, y + .017, z), (-w / 2 + .052, y + .078, z), (0, y + .076, z), (w / 2 - .052, y + .078, z), (w / 2 - .030, y + .017, z)], [(-1, .6, 0), (-.4, 1, 0), (0, 1, 0), (.4, 1, 0), (1, .6, 0)], .014, False) for z in (-.138, .138)]
def tray(a, x0, z0):
    """The tray beside Hana's stool"""
    for x in (x0 - .040, x0 + .120): strap(a, [(x, .001, z0 - .185), (x, .063, z0 - .144), (x, .068, z0), (x, .063, z0 + .144), (x, .001, z0 + .185)], [(0, .6, -1), (0, 1, -.5), (0, 1, 0), (0, 1, .5), (0, .6, 1)], .013, False)
def rail(a, x0, x1, y, z):
    """A low rail of steel, so that nothing slides off a cupboard"""
    g = G.mid(a.goods); g.tube([(x0, y + .055, z), (x1, y + .055, z)], .005, 5, 'metal', STEEL, gloss=.6); [g.tube([(x, y, z), (x, y + .055, z)], .004, 4, 'metal', STEEL, gloss=.6, caps=False) for x in np.linspace(x0 + .02, x1 - .02, 4)]
def cord(a, p0, p1, sag, r=.004):
    """A cord from one thing to another"""
    t = np.linspace(0, 1, 9); p0, p1 = np.asarray(p0, float), np.asarray(p1, float); G.mid(a.goods).tube(p0 + (p1 - p0) * t[:, None] - UP * (sag * 4 * t * (1 - t))[:, None], r, 4, 'web', STRAP, gloss=.12, caps=False)
def begin(tools): global G; G = tools
