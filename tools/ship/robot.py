# The small machine that keeps the air ducts clean, and its battery: shape, bones, paint and wear.
# blender-python robot.py <work folder> shape            : builds it, lays it out on one picture and works out where it is hidden and where its edges are (m_*.npy, robot.pkl)
# blender-python robot.py <work folder> look <pic> [az,el,dist,fov] [pose]  : a picture out of Cycles, to compare it with photographs of real machines. With the paint, as soon as there is any
# python robot.py <work folder> paint                    : the paint, where it has gone, dust and lettering: color.png, orm.png (hidden, rough, metal), relief.png
# python robot.py <work folder> pack <game>/src/levels/ship/data   : robot.bin, robotc.avif, roboto.avif, robotn.avif
# It is a design of its own. What was looked at for material and wear: small tracked machines for pipes and for clearing mines, camera housings in rubber shells, painted machine tools. y is up, it looks along +z, in meters.
import sys, os, math, json, gzip, pickle, struct, numpy as np
A = sys.argv[1:]; W, DO = A[0], A[1]; os.makedirs(W, exist_ok=True); PI = math.pi; SIZE = 2048
E = lambda *a: np.array(a, float)
GREEN, CREAM, RUBBER, STEEL, BLACK, ORANGE, HAIR, BRASS, CLOTH, DARK, RED = range(11)

# ---------------------------------------------------------------- bones: name, the one it hangs on, where it is
NECK = [E(0, .1165, .072), E(0, .134, .073), E(0, .151, .075), E(0, .168, .078)]; HEAD = E(0, .196, .082)
WHEELS = [('rear', -.112, .0525, .0405), ('road1', -.050, .0385, .0265), ('road2', .014, .0385, .0265), ('road3', .078, .0385, .0265), ('front', .128, .0745, .0325)]  # z, y, radius
BONES = [('root', None, E(0, 0, 0)), ('body', 'root', E(0, .06, 0))]
for s, k in ((1, 'l'), (-1, 'r')): BONES += [(n + k, 'body', E(s * .100, y, z)) for n, z, y, r in WHEELS]
BONES += [('brush', 'body', E(0, .037, .160)), ('lid', 'body', E(0, .1635, -.0925))]
BONES += [(f'neck{i}', f'neck{i-1}' if i else 'body', p) for i, p in enumerate(NECK)] + [('head', 'neck3', HEAD), ('cap', 'head', HEAD + E(0, .0475, .046))]
FEEL = 6; FL = .030  # links of a feeler, and how long each is
fdir = lambda s: E(s * .36, .72, .60) / np.linalg.norm(E(.36, .72, .60)); fbase = lambda s: E(s * .053, .101, .110)
for s, k in ((1, 'l'), (-1, 'r')): BONES += [(f'f{i}{k}', f'f{i-1}{k}' if i else 'body', fbase(s) + fdir(s) * (.018 + i * FL)) for i in range(FEEL)]
NAMES = [b[0] for b in BONES]; AT = {b[0]: b[2] for b in BONES}

def belt():
    """The way of a track round its wheels, seen from the side: n places on it, all equally far apart, as (z, y), the way it runs and the way out"""
    T = .0055; C = [(z, y, r + T) for n, z, y, r in WHEELS if n in ('rear', 'road3', 'front')]; pts = []; m = len(C)
    def tangent(a, b): dz, dy = b[0] - a[0], b[1] - a[1]; d = math.hypot(dz, dy); w = math.atan2(dy, dz) - math.acos(max(-1, min(1, (a[2] - b[2]) / d))); return w
    ang = [tangent(C[i], C[(i + 1) % m]) for i in range(m)]  # runs along the floor to the front, up, and back over the top
    for i in range(m):
        a0, a1 = ang[i - 1], ang[i]
        while a1 < a0: a1 += 2 * PI
        for t in np.linspace(a0, a1, 60): pts.append((C[i][0] + C[i][2] * math.cos(t), C[i][1] + C[i][2] * math.sin(t)))
    p = np.array(pts); q = np.vstack([p, p[:1]]); s = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; return q, s
LINKS = 52
def links(shift=0.):
    q, s = belt(); L = s[-1]; out = []
    for i in range(LINKS): u = ((i + shift) / LINKS * L) % L; e = 1e-3; f = lambda v: E(np.interp(v % L, s, q[:, 0]), np.interp(v % L, s, q[:, 1])); a, b = f(u - .004), f(u + .004); t = (b - a) / np.linalg.norm(b - a); out.append((f(u), t, E(t[1], -t[0])))
    return out, L

# ---------------------------------------------------------------- shapes: every one is (places, faces), and `put` says what it is made of and which bone it hangs on
PARTS = []
def put(name, V, F, mat, bone='body', bevel=0., seg=2, sharp=35, weights=None, tag='robot'): PARTS.append(dict(name=name, V=np.asarray(V, float), F=[list(f) for f in F], mat=mat, bone=bone, bevel=bevel, seg=seg, sharp=sharp, w=weights, tag=tag))
def frame(d):
    d = E(*d) / np.linalg.norm(d); u = np.cross(d, E(0, 1, 0) if abs(d[1]) < .9 else E(1, 0, 0)); u /= np.linalg.norm(u); return np.cross(u, d), u, d
def box(c, s, R=None):
    x, y, z = E(*s) / 2; V = E([-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]); F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (0, 4, 7, 3)]; return (V if R is None else V @ np.asarray(R).T) + E(*c), F
def turned(a=0, b=0, c=0): ca, sa, cb, sb, cc, sc = math.cos(a), math.sin(a), math.cos(b), math.sin(b), math.cos(c), math.sin(c); return E([cb, 0, sb], [0, 1, 0], [-sb, 0, cb]) @ E([1, 0, 0], [0, ca, -sa], [0, sa, ca]) @ E([cc, -sc, 0], [sc, cc, 0], [0, 0, 1])
def lathe(prof, n, at=(0, 0, 0), axis=(0, 0, 1), close=False):
    """prof: (radius, along the axis). A radius of 0 closes it"""
    x, y, d = frame(axis); V, F, rows = [], [], []; at = E(*at)
    for r, h in prof:
        if r < 1e-6: rows.append([len(V)]); V.append(at + d * h)
        else: rows.append(list(range(len(V), len(V) + n))); V += [at + d * h + (x * math.cos(2 * PI * i / n) + y * math.sin(2 * PI * i / n)) * r for i in range(n)]
    for a, b in zip(rows, rows[1:] + ([rows[0]] if close else [])):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1 and len(b) == 1: break
            F.append([a[0], b[j], b[i]] if len(a) == 1 else [a[i], a[j], b[0]] if len(b) == 1 else [a[i], a[j], b[j], b[i]])
    return V, F
def tube(P, r, n=8, caps=True):
    P = np.asarray(P, float); r = np.broadcast_to(r, len(P)); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; x, y, _ = frame(T[0]); V, F = [], []
    for i, (p, t) in enumerate(zip(P, T)):
        x = x - t * (x @ t); x /= np.linalg.norm(x); y = np.cross(t, x); V += [p + (x * math.cos(2 * PI * k / n) + y * math.sin(2 * PI * k / n)) * r[i] for k in range(n)]
        if i: a, b = (i - 1) * n, i * n; F += [[a + k, a + (k + 1) % n, b + (k + 1) % n, b + k] for k in range(n)]
    if caps: F += [list(range(n))[::-1], [(len(P) - 1) * n + k for k in range(n)]]
    return V, F
def loft(rows, closed=True, caps=False):
    n = len(rows[0]); V = [p for r in rows for p in r]; F = [[a * n + i, a * n + (i + 1) % n, (a + 1) * n + (i + 1) % n, (a + 1) * n + i] for a in range(len(rows) - 1) for i in range(n if closed else n - 1)]
    if caps: F += [list(range(n))[::-1], [(len(rows) - 1) * n + i for i in range(n)]]
    return V, F
def curve(P, n):
    P = np.asarray(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        for t in np.linspace(0, 1, n, endpoint=i == len(Q) - 3): a, b, c, d = Q[i - 1:i + 3]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)
def bolt(at, axis, r=.0030, bone='body', mat=STEEL): put('bolt', *lathe([(r, 0), (r, .0022), (r * .86, .0029), (r * .52, .0029), (r * .46, .0013), (0, .0013)], 8, at, axis), mat, bone, sharp=40)
def outside(V, F):
    """Turns every face of a closed shape round so that it looks out"""
    import bmesh, bpy; m = bpy.data.meshes.new('t'); m.from_pydata([tuple(v) for v in V], [], F); b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free(); V = [tuple(v.co) for v in m.vertices]; F = [list(p.vertices) for p in m.polygons]; bpy.data.meshes.remove(m); return V, F

def hull():
    # The shell between the tracks: rounded like a loaf, flat below, lower at the nose
    def section(z, w, y0, y1, n=44, p=3.4):
        out = []
        for i in range(n): t = 2 * PI * i / n; t += .16 * math.sin(4 * t); c, s = math.cos(t), math.sin(t); k = p if s > 0 else 7; x = w * abs(c) ** (2 / k) * np.sign(c); y = abs(s) ** (2 / k) * np.sign(s); m, h = (y0 + y1) / 2, (y1 - y0) / 2; out.append(E(x, m + h * y, z))
        return out
    rows = []
    for u in np.linspace(-1, 1, 34):
        e = max(0., 1 - abs(u) ** 7) ** (1 / 2.6); z = -.004 + .131 * u; w = .071 * (.30 + .70 * e); top = .1135 + .0065 * math.cos((u + .10) * 1.5) - .014 * max(0, u - .55) / .45; low = .024 + .020 * max(0, u - .4) ** 1.3; m = .066; rows.append(section(z, w, m + (low - m) * (.35 + .65 * e), m + (top - m) * (.35 + .65 * e)))
    put('hull', *loft(rows, caps=True), GREEN, sharp=85)
    # A band of rubber round the seam between shell and floor
    ring = []; [ring.append(E(.0735 * np.sign(math.cos(t)) * abs(math.cos(t)) ** .36, .0700, -.004 + .1335 * np.sign(math.sin(t)) * abs(math.sin(t)) ** .36)) for t in np.linspace(0, 2 * PI, 73)[:-1]]; ring = np.array(ring); rr = []
    for dy, dr in ((-.0045, 0), (-.0040, .0030), (0, .0042), (.0040, .0030), (.0045, 0)): c = ring - E(0, ring[0][1], -.004); l = np.linalg.norm(c, axis=1)[:, None]; rr.append([p for p in ring + c / l * dr + E(0, dy, 0)])
    put('seam', *loft(rr), RUBBER, sharp=60)
    # Mudguards over the tracks: a bent sheet with a rolled edge
    q, s = belt(); L = s[-1]; top = [(np.interp(u, s, q[:, 0]), np.interp(u, s, q[:, 1])) for u in np.linspace(0, L, 400)]; c = E(.005, .058)
    for sd in (1, -1):
        way = []
        T_ = np.array(top) - c; wt = np.unwrap(np.arctan2(T_[:, 1], T_[:, 0])); wt -= 2 * PI * round(wt.mean() / 2 / PI); rt = np.hypot(T_[:, 0], T_[:, 1])
        for a in np.linspace(math.radians(8), math.radians(172), 30): j = np.abs((wt - a + PI) % (2 * PI) - PI).argmin(); way.append(c + E(math.cos(a), math.sin(a)) * (rt[j] + .0135))
        way = np.array(way)
        for _ in range(6): way[1:-1] = (way[:-2] + way[1:-1] * 2 + way[2:]) / 4
        way = curve(way[::3], 5); r_ = np.array([rt[np.abs((wt - math.atan2(*(p - c)[::-1]) + PI) % (2 * PI) - PI).argmin()] + .0118 for p in way]); l = np.hypot(*(way - c).T); way = c + (way - c) * (np.maximum(l, r_) / l)[:, None]
        for k in range(12):  # never closer to the track than its cleats need
            if k % 2 == 0: way[1:-1] = (way[:-2] + way[1:-1] * 2 + way[2:]) / 4
            j = np.hypot(*(way[:, None] - np.array(top)[None]).transpose(2, 0, 1)).argmin(1); d = way - np.array(top)[j]; l = np.hypot(*d.T); way = np.array(top)[j] + d * (np.maximum(l, .0142) / l)[:, None]
        t = np.gradient(way, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]; o = np.c_[t[:, 1], -t[:, 0]]; o *= np.sign((o * (way - c)).sum(1))[:, None]; rows = []
        for p, n in zip(way, o):
            r = []; [r.append(E(sd * x, p[1] + n[1] * h, p[0] + n[0] * h)) for x, h in ((.068, 0), (.121, 0), (.1255, -.0022), (.1275, -.0060), (.1262, -.0095), (.1240, -.0088), (.1246, -.0060), (.1232, -.0038), (.1200, -.0026), (.068, -.0026))]; rows.append(r)
        put('guard' + 'lr'[sd < 0], *outside(*loft(rows, caps=True)), GREEN, bevel=.0007, seg=1, sharp=40)
        for z, y in ((-.095, .1085), (.020, .1200), (.105, .1255)): k = min(range(len(way)), key=lambda i: abs(way[i][0] - z) + (way[i][1] < .08)); n = o[k]; bolt((sd * .077, way[k][1], way[k][0]), (0, n[1], n[0]))
    # Carrying handle at the back
    H = curve([(-.040, .104, -.112), (-.041, .122, -.121), (-.034, .139, -.131), (0, .143, -.1335), (.034, .139, -.131), (.041, .122, -.121), (.040, .104, -.112)], 5); put('handle', *tube(H, .0036, 9), STEEL); put('grip', *tube(H[11:-11], .0068, 12), RUBBER, sharp=50); [put('ring', *lathe([(.0074, 0), (.0078, .001), (.0074, .002), (.006, .002), (.006, 0)], 14, H[i], H[i + 1] - H[i - 1], close=True), RUBBER) for i in range(13, len(H) - 12, 2)]
    for s in (1, -1): put('foot', *box((s * .040, .1055, -.111), (.016, .010, .016), turned(-.35)), STEEL, bevel=.0025);
    # Where the air for its nozzles goes in, on both sides of the neck, and the four nozzles below
    for s in (1, -1):
        for k in range(5): put('slat', *box((s * .047, .1165 - k * .0002, .020 + k * .0075), (.026, .0022, .0034), turned(.5, 0, -s * .20)), BLACK, bevel=.0006, seg=1)
        for z in (-.128, .118): put('nozzle', *lathe([(.0040, .012), (.0055, .010), (.0062, .002), (.0085, -.004), (.0080, -.0045), (.0050, .002), (0, .004)], 16, (s * .058, .031 + (.004 if z > 0 else 0), z), (s * .15, 1, 0)), BRASS, sharp=40)
    for s in (1, -1): [bolt((s * x, y, z), (s * .35, 1, 0)) for x, y, z in ((.052, .1125, .062), (.052, .1105, -.100))]
    # The lamp at the back, and the plate with its number
    put('taillamp', *lathe([(.0085, 0), (.0085, .003), (.0072, .0045), (.0060, .0045), (.0050, .0062), (0, .0070)], 20, (.031, .084, -.1335), (.15, .12, -1)), RED, sharp=40); put('plate', *box((-.012, .084, -.1352), (.040, .019, .0014), turned(.02)), STEEL, bevel=.0005, seg=1)

def tray():
    # The box for the battery on its back, open at the top, with a lid behind
    x, z0, z1, y0, y1, t = .0430, -.0905, -.0190, .108, .1625, .0032; c = (z0 + z1) / 2; R = .008
    def rim(g, y): return [E(sx * (x - g - R + R * math.cos(a)) if False else sx * (x - g - R) + R * math.cos(a), y, c + sz * ((z1 - z0) / 2 - g - R) + R * math.sin(a)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for a in np.linspace(a0, a0 + PI / 2, 5)]
    rows = [rim(-.004, y0 - .006), rim(-.004, y0 + .006), rim(-.0015, y0 + .009), rim(0, y0 + .012), rim(0, y1 - .006), rim(-.0022, y1 - .005), rim(-.0022, y1 - .0008), rim(-.0014, y1), rim(t - .0006, y1), rim(t, y1 - .0008), rim(t, y0 + .0145)]; V, F = loft(rows, caps=False); n = len(rows[0]); F.append([(len(rows) - 1) * n + i for i in range(n)]); put('tray', *outside(V, F), CREAM, bevel=0, sharp=32)
    for s in (1, -1): put('contact', *box((s * .016, y0 + .0145, c), (.012, .004, .020)), BRASS, bevel=.0008, seg=1)
    top = [[E(p[0], y, p[2]) for p in rim(g, 0)] for g, y in ((-.0005, y1 + .0004), (-.0028, y1 + .0012), (-.0028, y1 + .0040), (-.0012, y1 + .0056), (.004, y1 + .0062))]; V, F = loft(top); n = len(top[0]); F += [list(range(n))[::-1], [(len(top) - 1) * n + i for i in range(n)]]; put('lid', *outside(V, F), GREEN, 'lid', sharp=32); put('knob', *box((0, y1 + .0045, z1 + .0035), (.022, .0085, .0060)), BLACK, 'lid', bevel=.0014)
    for s in (1, -1): put('hinge', *lathe([(0, -.008), (.0030, -.008), (.0030, .008), (0, .008)], 12, (s * .026, y1 + .001, z0 - .0035), (1, 0, 0)), STEEL, 'lid', sharp=40)
    for s in (1, -1): put('spring', *box((s * .0300, y1 - .0010, c), (.004, .0035, .03)), RUBBER, 'lid', bevel=.0008, seg=1)

def tracks():
    a, L = links(); b, _ = links(1); pitch = L / LINKS
    for s, k in ((1, 'l'), (-1, 'r')):
        for n, z, y, r in WHEELS:
            big = n in ('rear', 'front'); w = .0165; c = (s * .100, y, z); ax = (s, 0, 0)
            put(n, *lathe([(r - .0055, -w), (r, -w), (r, w), (r - .0055, w), (r - .0055, .004), (r - .0055, -.004)], 40 if big else 28, c, ax, close=True), BLACK if big else RUBBER, n + k, sharp=40)
            if big:
                put(n + 'hub', *lathe([(0, .0145), (.0060, .0145), (.0090, .0125), (.0120, .0060), (.0120, -.006), (0, -.006)], 24, c, ax), STEEL, n + k, sharp=32)
                for i in range(6): t = i * PI / 3 + .3; m = (r - .0055 + .0095) / 2; put('spoke', *box(E(s * .100, y + math.sin(t) * m, z + math.cos(t) * m), (.0055, .0085, r - .0055 - .0085), frame_yz(t)), BLACK, n + k, bevel=.0012, seg=1)
            else: put(n + 'hub', *lathe([(0, .0130), (.0050, .0130), (.0062, .0115), (.0085, .0100), (r - .0060, .0080), (r - .0045, .0080), (r - .0045, -.006), (0, -.006)], 24, c, ax), STEEL, n + k, sharp=32)
            [bolt(E(*c) + E(s * (.0135 if big else .0100), math.sin(t) * (.0088 if big else .0135), math.cos(t) * (.0088 if big else .0135)), ax, .0018, n + k) for t in [i * 2 * PI / (3 if big else 5) + .5 for i in range(3 if big else 5)]]
        # A beam that the small wheels sit on
        put('beam', *box((s * .0765, .044, .014), (.006, .018, .176)), STEEL, bevel=.0015)
        # The track: links of rubber, each with a cleat, and two rows of holes for the teeth of the wheels
        for i, ((p, t, o), (p1, t1, o1)) in enumerate(zip(a, b)):
            def link(p, t, o):
                T = lambda u, h: E(*(E(*p) + E(*t) * u + E(*o) * h)); W_ = .0225; h0, h1, h2 = -.0050, -.0008, .0044; u0, u1, v0, v1 = -pitch / 2 - .0002, pitch / 2 + .0002, -.0024, .0024; P = lambda x, u, h: (lambda q: E(s * .100 + x, q[1], q[0]))(T(u, h)); V = []
                for x in (-W_, W_): V += [P(x, u0, h0), P(x, u1, h0), P(x, u1, h1), P(x, u0, h1)]
                for x in (-W_ + .0012, W_ - .0012): V += [P(x, v0 - .0010, h1), P(x, v1 + .0010, h1), P(x, v1, h2), P(x, v0, h2)]
                for x in (-.0145, .0145): V += [P(x + dx, u, h1 + .00005) for dx, u in ((-.0035, u1 - .0008), (.0035, u1 - .0008), (.0035, v1 + .0022), (-.0035, v1 + .0022))]
                return V
            F = [(0, 1, 5, 4), (3, 7, 6, 2), (0, 3, 2, 1), (4, 5, 6, 7), (8, 12, 15, 11), (9, 10, 14, 13), (11, 15, 14, 10), (8, 11, 10, 9), (12, 13, 14, 15)]; hole = [(16, 17, 18, 19), (20, 21, 22, 23)]; V0 = link(p, t, o); f = F + hole
            if s < 0 or True: f = orient(V0, F, link_mid(V0[:8]), V0) + [face_up(V0, h, E(0, o[1], o[0])) for h in hole]
            PARTS.append(dict(name='link', V=np.array(V0), F=[list(q) for q in f], mat=RUBBER, bone='body', bevel=0, seg=0, sharp=20, w=None, tag='robot', V2=np.array(link(p1, t1, o1)), copy=i if s > 0 else 100 + i, holes=len(F)))
def frame_yz(t): c, s = math.cos(t), math.sin(t); return E([1, 0, 0], [0, c, s], [0, -s, c])
link_mid = lambda V: np.mean(V, 0)
def face_up(V, f, n): p = [np.asarray(V[i]) for i in f]; m = np.cross(p[1] - p[0], p[2] - p[1]); return list(f) if m @ n > 0 else list(f)[::-1]
def orient(V, F, mid, all_):
    out = []
    for j, f in enumerate(F): c = np.mean([all_[i] for i in f], 0); ref = mid if j < 4 else np.mean(all_[8:16], 0); out.append(face_up(all_, f, c - ref))
    return out

def brush():
    c = AT['brush']; R0, R1 = .0125, .0365; rng = np.random.default_rng(4); w = .066
    put('core', *lathe([(0, -w - .004), (.0050, -w - .004), (.0050, -w), (R0 + .001, -w), (R0 + .001, w), (.0050, w), (.0050, w + .004), (0, w + .004)], 20, c, (1, 0, 0)), BLACK, 'brush', sharp=40); V, F = [], []
    for row in range(5):  # five rows that wind round the core
        for i in range(23):
            x0 = -w + .004 + (2 * w - .008) * (i + .5) / 23; a0 = row * 2 * PI / 5 + i / 23 * 1.5
            for j in range(4):
                a = a0 + rng.normal(0, .10); x = x0 + rng.normal(0, .0016); l = R1 * (1 - .10 * rng.random()); bend = rng.normal(-.10, .06); sx = rng.normal(0, .0028); t = rng.random() * PI; n0 = len(V); q = lambda r, da, dx: E(c[0] + x + dx, c[1] + math.sin(a + da) * r, c[2] + math.cos(a + da) * r); m = R0 + (l - R0) * .55
                for r, da, dx, g in ((R0, 0, 0, .00105), (m, bend * .35, sx * .4, .0011), (l, bend, sx, .0013)): p = q(r, da, dx); V += [p + E(math.cos(t + k * 2 * PI / 3) * g, -math.cos(a) * math.sin(t + k * 2 * PI / 3) * g, math.sin(a) * math.sin(t + k * 2 * PI / 3) * g) for k in range(3)]
                for e in (0, 3): F += [[n0 + e + k, n0 + e + (k + 1) % 3, n0 + e + 3 + (k + 1) % 3, n0 + e + 3 + k] for k in range(3)]
                F.append([n0 + 6, n0 + 7, n0 + 8])
    PARTS.append(dict(name='hair', V=np.array(V), F=F, mat=HAIR, bone='brush', bevel=0, seg=0, sharp=100, w=None, tag='robot'))
    for s in (1, -1): put('arm', *outside(*prism([(.108, .040), (.108, .064), (.128, .064), (.166, .048), (.172, .037), (.166, .028), (.154, .028)], s * .0715, .0050)), GREEN, bevel=.0010); bolt((s * .0740, .037, .160), (s, 0, 0), .0045)
    # The hood over the brush, with a lip of rubber
    P = [(.160 + math.cos(a) * .0430, .037 + math.sin(a) * .0430) for a in np.linspace(math.radians(38), math.radians(118), 12)]; rows = [[E(-.069, y, z), E(.069, y, z), E(.069, .037 + (y - .037) * .955, .160 + (z - .160) * .955), E(-.069, .037 + (y - .037) * .955, .160 + (z - .160) * .955)] for z, y in P]; put('hood', *outside(*loft(rows, caps=True)), GREEN, bevel=.0006, seg=1)
    put('lip', *box((0, P[0][1] - .001, P[0][0] - .0002), (.138, .0075, .0036), turned(.55)), RUBBER, bevel=.0012)
def prism(P, x, w): n = len(P); V = [E(x + e * w / 2, y, z) for e in (-1, 1) for z, y in P]; return V, [list(range(n)), list(range(n, 2 * n))[::-1]] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)]

def head():
    c = AT['head']; z = lambda r, h: (r, h)
    # The bellows it can stretch and duck with. Its folds belong to four bones, one after the other
    prof = []; n = 9; y0, y1 = NECK[0][1] - .004, NECK[3][1] + .002
    for i in range(n * 2 + 1): u = i / (n * 2); prof.append(((.0275 - .0030 * u) if i % 2 else (.0205 - .0020 * u), y0 + (y1 - y0) * u))
    p = []
    for (r0, h0), (r1, h1) in zip(prof, prof[1:]): p += [(r0 + (r1 - r0) * t, h0 + (h1 - h0) * t) for t in (.12, .5, .88)]
    zz = lambda y: np.interp(y, [k[1] for k in NECK], [k[2] for k in NECK]); V, F = lathe(p, 26, (0, 0, 0), (0, 1, 0)); V = np.array(V); V[:, 2] += [zz(v[1]) for v in V]
    def w(V): u = np.clip((V[:, 1] - NECK[0][1]) / (NECK[3][1] - NECK[0][1]) * 3, 0, 3); i = np.minimum(u.astype(int), 2); f = u - i; f = f * f * (3 - 2 * f); return [[(f'neck{a}', 1 - b), (f'neck{a+1}', b)] for a, b in zip(i, f)]
    put('bellows', V, F, RUBBER, weights=w, sharp=70)
    put('collar', *lathe([(.034, -.006), (.034, .001), (.032, .003), (.027, .003), (.026, -.002)], 32, NECK[0] + E(0, .0005, 0), (0, 1, .03)), STEEL, sharp=40); [bolt(NECK[0] + E(math.sin(a) * .0303, .0030, math.cos(a) * .0303), (0, 1, 0), .0021) for a in np.arange(6) * PI / 3 + .3]
    put('saddle', *box(c + E(0, -.0385, -.004), (.030, .011, .038)), STEEL, 'head', bevel=.0030)
    # A camera in a painted housing, with a ring of rubber in front and fins behind
    put('barrel', *lathe([(.0385, .040), (.0408, .038), (.0412, .030), (.0412, -.020), (.0400, -.024), (.0370, -.0255)], 56, c, (0, 0, 1)), CREAM, 'head', sharp=38)
    for k in range(4): h = -.0265 - k * .0052; r = .0385 - k * .0022; put('fin', *lathe([(.030, h + .0014), (r, h + .0012), (r + .0004, h), (r, h - .0012), (.030, h - .0014)], 44, c, (0, 0, 1)), BLACK, 'head', sharp=40)
    put('back', *lathe([(.031, -.024), (.031, -.0450), (.0275, -.0490), (.010, -.0505), (0, -.0505)], 40, c, (0, 0, 1)), BLACK, 'head', sharp=38)
    put('bumper', *lathe([(.0375, .034), (.0440, .033), (.0468, .0365), (.0474, .042), (.0466, .0480), (.0440, .0505), (.0405, .0505), (.0390, .0480), (.0385, .042)], 60, c, (0, 0, 1)), RUBBER, 'head', sharp=60)
    # Inside: a ring for the lamps, a cone, and the deep dark in front of which the glass sits
    put('bezel', *lathe([(.0392, .0455), (.0385, .0452), (.0378, .0440)], 60, c, (0, 0, 1)), STEEL, 'head', sharp=40); put('cone', *lathe([(.0290, .0440), (.0283, .0452), (.0272, .0448), (.0255, .0400), (.0225, .0395), (.0215, .0340), (.0180, .0335), (.0172, .0270), (.0120, .0262), (0, .0262)], 48, c, (0, 0, 1)), DARK, 'head', sharp=30)
    for s in (1, -1): put('trunnion', *lathe([(0, .0080), (.0075, .0080), (.0090, .0065), (.0090, -.004)], 22, c + E(s * .0395, -.002, .002), (s, 0, 0)), STEEL, 'head', sharp=38); bolt(c + E(s * .0472, -.002, .002), (s, 0, 0), .0035, 'head')
    # The cap that keeps the dust off the lens. It turns on a hinge above, and says how it feels
    h = AT['cap']; m = c + E(0, 0, .0535); V, F = lathe([(0, .0090), (.012, .0088), (.026, .0078), (.038, .0052), (.0445, .0012), (.0458, -.0030), (.0440, -.0034), (.0428, .0004), (.0360, .0034), (.012, .0060), (0, .0062)], 52, m, (0, 0, 1)); put('cap', V, F, GREEN, 'cap', sharp=45)
    put('capfoot', *box(h + E(0, -.0010, .0020), (.024, .0060, .0110)), GREEN, 'cap', bevel=.0014); put('cappin', *lathe([(0, -.0155), (.0030, -.0155), (.0030, .0155), (0, .0155)], 14, h, (1, 0, 0)), STEEL, 'head', sharp=40); [put('capear', *box(h + E(s * .0135, -.0040, -.0035), (.0040, .0100, .0110)), STEEL, 'head', bevel=.0012, seg=1) for s in (1, -1)]
    # Its cable, wound like that of a telephone, from the back of the head into the shell
    a, b = c + E(.012, -.012, -.0500), E(.024, .1165, .010); core = curve([a, a + E(.004, -.004, -.018), E(.026, .160, -.004), E(.028, .134, .000), b], 40); T = np.gradient(core, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; n = len(core); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(core, axis=0), axis=1))]; P = []; N = 118; wind = 13
    for i in range(N): u = i / (N - 1); q = np.array([np.interp(u * s[-1], s, core[:, k]) for k in range(3)]); t = np.array([np.interp(u * s[-1], s, T[:, k]) for k in range(3)]); x, y, _ = frame(t); r = .0040 * min(1, u * 9, (1 - u) * 9); P.append(q + (x * math.cos(u * wind * 2 * PI) + y * math.sin(u * wind * 2 * PI)) * r)
    def wc(V): d = np.linalg.norm(V[:, None] - np.array(P)[None, ::3], axis=2).argmin(1) * 3 / (N - 1); f = np.clip(d * 1.15 - .05, 0, 1); f = f * f * (3 - 2 * f); return [[('head', 1 - k), ('body', k)] for k in f]
    put('cable', *tube(P, .0014, 5), BLACK, weights=wc, sharp=70); put('plug', *lathe([(.0060, 0), (.0060, .008), (.0040, .013), (0, .013)], 16, a + E(0, 0, .004), (.1, -.1, -1)), BLACK, 'head', sharp=40); put('gland', *lathe([(.0070, -.006), (.0070, .003), (.0045, .008), (0, .008)], 16, b + E(0, -.004, 0), (0, 1, 0)), BLACK, sharp=40)

def feelers():
    # Two feelers of spring steel. In a duct they touch the walls on both sides
    for s, k in ((1, 'l'), (-1, 'r')):
        d = fdir(s); b = fbase(s); x, y, _ = frame(d); put('socket', *lathe([(.0095, -.012), (.0095, .001), (.0080, .0035), (.0050, .0040), (0, .0040)], 20, b, d), BLACK, sharp=38)
        P = [b + d * (.002 + .020 * u) + (x * math.cos(u * 8 * 2 * PI) + y * math.sin(u * 8 * 2 * PI)) * .0036 for u in np.linspace(0, 1, 64)]; put('coil', *tube(P, .00085, 4), STEEL, sharp=70)
        way = [b + d * (.004 + t) for t in np.linspace(0, .018 + FEEL * FL - .008, 40)]
        def w(V, b=b, d=d, k=k): u = np.clip(((V - b) @ d - .018) / FL, -.5, FEEL - 1); i = np.floor(np.maximum(u, 0)).astype(int); f = np.maximum(u, 0) - i; f = np.clip((f - .5) * 2 + .5, 0, 1); i = np.minimum(i, FEEL - 1); return [[('body', 1.)] if q <= 0 else [(f'f{max(a-1,0)}{k}', 1 - g), (f'f{a}{k}', g)] if g < 1 else [(f'f{a}{k}', 1.)] for q, a, g in zip(u, i, np.clip(u - i + .5, 0, 1))]
        put('wire', *tube(way, np.linspace(.0013, .0009, 40), 6), STEEL, weights=w, sharp=70); tip = b + d * (.018 + FEEL * FL); put('tip', *lathe([(0, -.0085), (.0030, -.0080), (.0058, -.0050), (.0066, 0), (.0058, .0045), (.0032, .0068), (0, .0074)], 20, tip - d * .004, d), ORANGE, f'f{FEEL-1}{k}', sharp=70)

def battery():
    """Lies round its own middle, its loop at the top"""
    x, y, z = .0350, .0185, .0290; R = .007; ring = lambda g, h: [E(sx * (x - g - R) + R * math.cos(a), h, sz * (z - g - R) + R * math.sin(a)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 1.5 * PI)) for a in np.linspace(a0, a0 + PI / 2, 5)]
    rows = [ring(.0030, -y), ring(.0010, -y + .0010), ring(0, -y + .0030), ring(0, y * .30), ring(.0012, y * .30 + .0012), ring(.0012, y * .30 + .0030), ring(0, y * .30 + .0042), ring(0, y - .0035), ring(.0010, y - .0010), ring(.0035, y)]; put('cell', *outside(*loft(rows, caps=True)), ORANGE, 'root', sharp=35, tag='cell')
    P = curve([(-.022, y - .001, 0), (-.0225, y + .010, .001), (-.017, y + .024, .002), (0, y + .030, .003), (.017, y + .024, .002), (.0225, y + .010, .001), (.022, y - .001, 0)], 6); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; rows = []
    for p, t in zip(P, T): n = np.cross(t, E(0, 0, 1)); n /= np.linalg.norm(n); rows.append([p + E(0, 0, .0065), p + n * .0011 + E(0, 0, .0058), p + n * .0011 - E(0, 0, .0058), p - E(0, 0, .0065), p - n * .0011 - E(0, 0, .0058), p - n * .0011 + E(0, 0, .0058)])
    put('loop', *outside(*loft(rows, caps=True)), CLOTH, 'root', sharp=70, tag='cell')
    for s in (1, -1): put('clamp', *box((s * .022, y + .0010, 0), (.0085, .0030, .0180)), BLACK, 'root', bevel=.0010, tag='cell'); put('pole', *box((s * .016, -y - .0002, 0), (.013, .0016, .022)), BRASS, 'root', bevel=.0004, seg=1, tag='cell')
    put('window', *box((.0, y * .72, z - .0002), (.016, .0050, .0016)), DARK, 'root', bevel=.0005, seg=1, tag='cell')

def build(): hull(); tray(); tracks(); brush(); head(); feelers(); battery()

# ---------------------------------------------------------------- in Blender: smooth shapes, the layout on the picture, and what is hidden where
if DO in ('shape', 'look'):
    import bpy, bmesh; from mathutils import Vector; D, C = bpy.data, bpy.context
    bpy.ops.wm.read_factory_settings(use_empty=True); s = C.scene; s.render.engine = 'CYCLES'; s.cycles.seed = 3
    try:
        p = C.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices(); [setattr(d, 'use', d.type == 'OPTIX') for d in p.devices]; s.cycles.device = 'GPU'
    except Exception as e: print('no gpu', e)
    def solid(P, i):
        """One part as a mesh, with rounded edges and soft shading"""
        m = D.meshes.new(P['name']); m.from_pydata([tuple(v) for v in P['V']], [], P['F']); m.validate(); b = bmesh.new(); b.from_mesh(m); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(m); b.free(); o = D.objects.new(f"{i}_{P['name']}", m); s.collection.objects.link(o)
        if P['bevel']: b = o.modifiers.new('b', 'BEVEL'); b.width = P['bevel']; b.segments = P['seg']; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(30); b.harden_normals = False
        for f in m.polygons: f.use_smooth = not P.get('flat')
        dg = C.evaluated_depsgraph_get(); e = D.meshes.new_from_object(o.evaluated_get(dg)); D.objects.remove(o); e.set_sharp_from_angle(angle=math.radians(P['sharp'])) if not P.get('flat') else None
        for f in e.polygons: f.use_smooth = True
        return e

if DO == 'shape':
    build(); s.collection; first = {}; objs = []; info = []
    for i, P in enumerate(PARTS):
        if P['name'] == 'link' and P['copy'] != 0: info.append(None); continue  # all links share one place on the picture
        e = solid(P, i); o = D.objects.new(f'{i}', e); s.collection.objects.link(o); objs.append((i, o)); info.append(o)
    # Layout: every part is cut open where it bends sharply. Small and hidden things get less room
    BIG = dict(hull=1.15, cap=1.5, barrel=1.4, guardl=1.15, guardr=1.15, tray=1.1, lid=1.3, cell=1.3, loop=1., hair=.0, bellows=.8, link=1.6, cable=.5, coil=.35, wire=.45, bolt=.8, rear=.7, front=.7, road1=.5, road2=.5, road3=.5, beam=.6, core=.35, grip=.8, plate=1.6, bumper=1.1)
    import time; t0 = time.time(); say = lambda *a: print(round(time.time() - t0), *a, flush=True); flat = [q for q in objs if PARTS[q[0]]['name'] != 'hair']
    for i, o in objs:
        m = o.data; m.uv_layers.new(name='u')
        if PARTS[i]['name'] == 'hair':  # a narrow strip at the upper edge of the picture, from the root to the tip
            vi = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', vi); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3)[vi]; r = np.hypot(co[:, 1] - AT['brush'][1], co[:, 2] - AT['brush'][2]); m.uv_layers[0].data.foreach_set('uv', np.c_[.01 + (vi // 9 % 197) / 197 * .5, .981 + np.clip((r - .0125) / .024, 0, 1) * .015].ravel()); continue
        C.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.0, area_weight=.4, correct_aspect=False, scale_to_bounds=False); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT'); o.select_set(False)
        # the size on the picture follows the size in meters
        uv = np.empty(len(m.loops) * 2); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); m.calc_loop_triangles(); T = np.array([t.loops[:] for t in m.loop_triangles]); vi = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', vi); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3); p = co[vi][T]; q = uv[T]; a3 = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1).sum(); a2 = np.abs((q[:, 1] - q[:, 0])[:, 0] * (q[:, 2] - q[:, 0])[:, 1] - (q[:, 1] - q[:, 0])[:, 1] * (q[:, 2] - q[:, 0])[:, 0]).sum(); k = math.sqrt(a3 / max(a2, 1e-12)) * BIG.get(PARTS[i]['name'], 1.) * 1.0
        m.uv_layers[0].data.foreach_set('uv', (uv * k).ravel())
    say('cut'); [o.select_set(True) for _, o in flat]
    C.view_layer.objects.active = objs[0][1]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.0022, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); say('packed')
    for _, o in flat: l = o.data.uv_layers[0].data; uv = np.empty(len(l) * 2); l.foreach_get('uv', uv); uv[1::2] *= .975; l.foreach_set('uv', uv)
    # What the paint has to know: how hidden a place is, where edges are, where it is, which way it looks, and what it is made of
    img = {}; s.cycles.samples = 64; s.render.bake.margin = 6; s.render.bake.margin_type = 'EXTEND'; s.cycles.use_denoising = False
    m = D.materials.new('bake'); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links; N.clear(); out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); L.new(em.outputs[0], out.inputs[0]); tex = N.new('ShaderNodeTexImage'); N.active = tex; geo = N.new('ShaderNodeNewGeometry')
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .07; ao.samples = 24; near = N.new('ShaderNodeAmbientOcclusion'); near.inputs['Distance'].default_value = .006; near.samples = 16; cav = N.new('ShaderNodeAmbientOcclusion'); cav.inputs['Distance'].default_value = .0045; cav.inside = True; cav.samples = 16; mat = N.new('ShaderNodeAttribute'); mat.attribute_name = 'mat'
    bev = N.new('ShaderNodeBevel'); bev.samples = 16; bev.inputs[0].default_value = .0022; dot = N.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L.new(bev.outputs[0], dot.inputs[0]); L.new(geo.outputs['Normal'], dot.inputs[1])
    add = N.new('ShaderNodeVectorMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = (2, 2, 2); add.inputs[2].default_value = (.5, .1, .5); L.new(geo.outputs['Position'], add.inputs[0]); nr = N.new('ShaderNodeVectorMath'); nr.operation = 'MULTIPLY_ADD'; nr.inputs[1].default_value = (.5, .5, .5); nr.inputs[2].default_value = (.5, .5, .5); L.new(geo.outputs['Normal'], nr.inputs[0])
    pos = N.new('ShaderNodeAttribute'); pos.attribute_name = 'rest'; L.new(pos.outputs['Vector'], add.inputs[0]); twin = []
    # the lens cap and the lid are open while this is worked out, or everything under them would be black
    from mathutils import Matrix
    for i, o in objs:
        k = PARTS[i]; q = o.data.copy(); q.materials.clear(); q.materials.append(m); n = len(q.vertices); a = q.attributes.new('mat', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.tile([k['mat'] / 16 + 1 / 32, i % 64 / 64 + 1 / 128, i // 64 / 64 + 1 / 128, 1.], n).astype(np.float32)); a = q.attributes.new('rest', 'FLOAT_VECTOR', 'POINT'); co = np.empty(n * 3, np.float32); q.vertices.foreach_get('co', co); a.data.foreach_set('vector', co)
        if k['bone'] in ('cap', 'lid'): h = Vector(AT[k['bone']]); q.transform(Matrix.Translation(h) @ Matrix.Rotation(-1.9, 4, 'X') @ Matrix.Translation(-h))
        if k['tag'] == 'cell': q.transform(Matrix.Translation((.5, 0, 0)))
        twin.append(D.objects.new('t', q)); s.collection.objects.link(twin[-1]); o.hide_render = True
        if k['name'] == 'hair': hair = twin.pop()
    for P in PARTS:  # the other links of the tracks only throw shade
        if P['name'] == 'link' and P['copy']: q = D.meshes.new('l'); q.from_pydata([tuple(v) for v in P['V']], [], P['F']); s.collection.objects.link(D.objects.new('l', q))
    C.view_layer.update(); bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in twin]; C.view_layer.objects.active = twin[0]; bpy.ops.object.join(); say('joined')
    for k, src, n in (('ao', ao.outputs['AO'], 64), ('near', near.outputs['AO'], 48), ('cav', cav.outputs['AO'], 48), ('edge', dot.outputs['Value'], 48), ('pos', add.outputs[0], 1), ('nor', nr.outputs[0], 1), ('mat', mat.outputs['Color'], 1)):
        im = D.images.new(k, SIZE, SIZE, alpha=True, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.generated_color = (0, 0, 0, 0); tex.image = im; L.new(src, em.inputs[0]); s.cycles.samples = n
        bpy.ops.object.bake(type='EMIT', use_clear=True, margin=0 if k == 'mat' else 6); a = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(SIZE, SIZE, 4); np.save(f'{W}/m_{k}.npy', a[..., :3].astype(np.float32 if k == 'pos' else np.float16)); say(k, a[..., 0].min(), a[..., 0].max(), 'used', (a[..., 3] > 0).mean().round(3))
    # The corners for the game
    out = {}
    for tag in ('robot', 'cell'):
        Pp, Nn, Uu, Tt, Wt, P2, N2, Kk = [], [], [], [], [], [], [], []; n = 0
        for i, k in enumerate(PARTS):
            if k['tag'] != tag: continue
            o = info[i] or info[next(j for j, q in enumerate(PARTS) if q['name'] == 'link' and q['copy'] == 0)]; m = o.data; m.calc_loop_triangles(); T = np.array([t.loops[:] for t in m.loop_triangles]); vi = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', vi); co = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nn = np.array([x.vector[:] for x in m.corner_normals]); uv = np.empty(len(m.loops) * 2); m.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); p = co[vi]; p2, n2 = p, nn
            if k['name'] == 'link':  # the same layout for all of them, each at its own place, and the place of the next one
                assert len(co) == len(k['V']), (len(co), len(k['V'])); p, p2 = k['V'][vi], k['V2'][vi]
                def flatn(q): f = np.cross(q[T[:, 1]] - q[T[:, 0]], q[T[:, 2]] - q[T[:, 0]]); f /= np.maximum(np.linalg.norm(f, axis=1), 1e-12)[:, None]; r = np.zeros_like(q); r[T.ravel()] = np.repeat(f, 3, 0); return r
                nn, n2 = flatn(p), flatn(p2)
            w = k['w'](co) if k['w'] else None; I = [[(NAMES.index(a), b) for a, b in q if b > 1e-3] for q in w] if w else [[(NAMES.index(k['bone']), 1.)]] * len(k['V'] if k['name'] == 'link' else co); I = [q + [(0, 0.)] * (2 - len(q)) for q in I]; ww = np.array(I)[vi]; Pp.append(p); Nn.append(nn); Uu.append(uv); Wt.append(ww.reshape(len(p), 4)); P2.append(p2); N2.append(n2); Tt.append(T + n); Kk.append(np.full(len(T), i)); n += len(p)
        Pp, Nn, Uu, Tt, Wt, P2, N2 = (np.concatenate(q) for q in (Pp, Nn, Uu, Tt, Wt, P2, N2)); key = np.c_[np.round(Pp * 4e4), np.round(Nn * 60), np.round(Uu * 8192), np.round(Wt * 200), np.round(P2 * 4e4)].astype(np.int32); _, a, b = np.unique(key, axis=0, return_index=True, return_inverse=True); tri_ = {}; [tri_.__setitem__(k['name'], tri_.get(k['name'], 0) + len((info[i] or info[next(j for j, q in enumerate(PARTS) if q['name'] == 'link' and q['copy'] == 0)]).data.loop_triangles)) for i, k in enumerate(PARTS) if k['tag'] == tag]; print(sorted(tri_.items(), key=lambda q: -q[1])[:24]); out[tag] = dict(p=Pp[a], n=Nn[a], uv=Uu[a], w=Wt[a], p2=P2[a], n2=N2[a], tri=b.ravel()[Tt], part=np.concatenate(Kk)); print(tag, len(a), 'corners', len(Tt), 'triangles')
    pickle.dump(out, open(W + '/robot.pkl', 'wb')); json.dump([k['name'] for k in PARTS], open(W + '/parts.json', 'w')); sys.exit()

# ---------------------------------------------------------------- the paint, and what three years in a duct have done to it
if DO == 'paint':
    from PIL import Image, ImageDraw, ImageFont, ImageFilter; from scipy import ndimage as nd
    f = lambda k: np.load(f'{W}/m_{k}.npy').astype(np.float32); mt = f('mat'); on = mt[..., 0] > 0; ID = np.where(on, (mt[..., 0] * 16).astype(int), -1); PART = np.where(on, np.round(mt[..., 1] * 64 - .5).astype(int) + 64 * np.round(mt[..., 2] * 64 - .5).astype(int), -1); P = (f('pos') - E(.5, .1, .5)) / 2; N = f('nor') * 2 - 1; ao, near, cav, edge = (np.clip(f(k)[..., 0], 0, 1) for k in ('ao', 'near', 'cav', 'edge')); P = P.astype(np.float32); H, WW = on.shape; Z = np.zeros((H, WW), np.float32)
    rng = np.random.default_rng(11); L3 = rng.random((64, 64, 64)).astype(np.float32)
    def noise(fx, fy=None, fz=None, o=0.): q = np.stack([P[..., 0] * fx, P[..., 1] * (fy or fx), P[..., 2] * (fz or fx)]) + 17.3 + o * 7.7; return nd.map_coordinates(L3, q.reshape(3, -1), order=1, mode='grid-wrap').reshape(H, WW)
    def fbm(k, n=4, o=0.): a = 0; s = 0; [(a := a + noise(k * 2 ** i, o=o + i) * .55 ** i, s := s + .55 ** i) for i in range(n)]; return np.clip((a / s - .5) * 2.1 + .5, 0, 1)
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); lin = lambda c: np.where(np.asarray(c, float) / 255 <= .04045, np.asarray(c, float) / 255 / 12.92, ((np.asarray(c, float) / 255 + .055) / 1.055) ** 2.4)
    is_ = lambda *k: np.isin(ID, k); name = lambda *k: np.isin(PART, [i for i, q in enumerate(NAMESP) if q in k]); NAMESP = json.load(open(W + '/parts.json'))
    C, R, M, h = np.zeros((H, WW, 3), np.float32), Z + .5, Z.copy(), Z.copy()
    big, mid, fine = fbm(14), fbm(70, 4, 3.), fbm(420, 3, 5.); convex = np.sqrt(np.clip((1 - edge) * 5, 0, 1)) * np.clip((1 - cav) * 3.2, 0, 1); hollow = np.clip((1 - near) * 1.7, 0, 1); along = np.maximum(noise(1500, 1500, 34, 2.), noise(900, 1100, 22, 4.)); up = np.clip(N[..., 1], 0, 1)
    def coat(k, c, dark, thin):
        """Enamel: it fades where light falls, chips at the edges down to the primer and the metal, and has scratches from the walls of the ducts, all of them lengthwise"""
        global C, R, M, h
        m = is_(k); col = lin(c) * (1 + .16 * (big - .5) + .10 * (mid - .5))[..., None]; col = col * (1 - .16 * up * (.4 + 1.2 * big))[..., None] + lin((188, 186, 168)) * (.16 * up * (.4 + 1.2 * big))[..., None]; rough = .40 + .16 * (mid - .5) + .10 * big
        side = np.clip(np.abs(N[..., 0]) + .35 * up, 0, 1); knock = ss(.095, .165, np.abs(P[..., 2])) * .30 + ss(.105, .126, np.abs(P[..., 0])) * .22  # it runs into things with its ends and its sides
        w = convex * (.42 + .95 * mid + knock) + thin * ss(.66 - knock * .25, .90 - knock * .25, mid * .55 + big * .45) * .55; prime = ss(.38, .43, w); bare = ss(.47, .53, w); line = ss(.76, .88, along) * ss(.28, .62, big) * side * (1 - prime); deep = ss(.905, .945, along) * side
        grime = np.clip(hollow * (.6 + .8 * mid) + .45 * (1 - ao) * big + .30 * ss(.5, .95, big * .6 + mid * .4), 0, 1); col = col * (1 - .62 * grime)[..., None] + lin(dark) * (.62 * grime)[..., None]; col += (lin((205, 206, 196)) - col) * (line * .5)[..., None]; col += (lin((168, 160, 146)) - col) * np.maximum(prime, deep * .8)[..., None]; col += (lin((186, 184, 178)) - col) * bare[..., None]
        C[m] = col[m]; R[m] = (rough + .22 * grime + .10 * line + (.62 - rough) * prime * (1 - bare) + (.36 - rough) * bare)[m]; M[m] = (bare * .92)[m]; h[m] = (-.00011 * prime - .00006 * bare - .00004 * line - .00007 * deep + .000022 * (fine - .5) + .00006 * (fbm(190, 2, 8.) - .5))[m]
    coat(GREEN, (103, 131, 112), (70, 64, 50), 1.); coat(CREAM, (222, 209, 178), (104, 90, 66), .7)
    def stuff(k, c, r, m_, var=.12, rub=0, worn=None, dirt=(78, 72, 62), fuzz=.00003, gr=.8):
        m = is_(k); col = lin(c) * (1 + var * 2 * (mid - .5) + var * (big - .5))[..., None]; g = np.clip(hollow * (.5 + mid) + .4 * (1 - ao) * big, 0, 1) * gr; col += (lin(dirt) - col) * g[..., None]
        if worn is not None: w = np.clip(convex * (.4 + 1.1 * mid) * rub, 0, 1); col += (lin(worn) - col) * w[..., None]
        C[m] = col[m]; R[m] = np.clip(r + .18 * (mid - .5) + .10 * (fine - .5) + .25 * g, .08, 1)[m]; M[m] = (m_ * (1 - g * .8))[m]; h[m] = (fuzz * (fine - .5))[m]
    stuff(RUBBER, (46, 46, 47), .80, 0, .14, .8, (112, 110, 106), fuzz=.00010); stuff(STEEL, (186, 184, 180), .36, .95, .07, .5, (212, 211, 207), (88, 80, 68), .00002, .7); stuff(BLACK, (40, 41, 44), .50, 0, .10, .7, (108, 108, 108), fuzz=.00004); stuff(ORANGE, (218, 104, 36), .46, 0, .06, .5, (236, 160, 104), (92, 62, 40)); stuff(BRASS, (188, 148, 84), .38, .95, .12, .6, (216, 184, 124), (72, 62, 44)); stuff(CLOTH, (58, 62, 70), .90, 0, .12, .7, (120, 122, 126)); stuff(DARK, (12, 12, 14), .55, 0, .1, gr=0); stuff(RED, (168, 24, 18), .18, 0, .05, gr=.4)
    m = is_(CLOTH); wv = np.sin(P[..., 2] * 2 * PI / .0016) * np.sin((P[..., 0] + P[..., 1]) * 2 * PI / .0016); C[m] *= (1 + .28 * wv)[m][:, None]; h[m] += (.00022 * wv)[m]
    m = is_(STEEL); C[m] *= (.93 + .14 * noise(60, 1400, 1400, 9.))[m][:, None]
    # Lettering. at: its middle, u and v: which way it runs and which way is up
    F = lambda s, b=True: ImageFont.truetype('C:/Windows/Fonts/' + ('arialbd.ttf' if b else 'arial.ttf'), s)
    def decal(img, at, u, v, w, hh, deep=.006, face=.45):
        """Gives back how much of the picture lies on every place, and its colors"""
        a = np.asarray(img.convert('RGBA'), np.float32) / 255; u, v = E(*u) / np.linalg.norm(u), E(*v) / np.linalg.norm(v); n = np.cross(u, v); q = P - E(*at).astype(np.float32); x, y, d = q @ u / w + .5, .5 - q @ v / hh, q @ n; ok = on & (x > 0) & (x < 1) & (y > 0) & (y < 1) & (np.abs(d) < deep) & (N @ n > face); X, Y = x[ok] * (a.shape[1] - 1), y[ok] * (a.shape[0] - 1); out = np.zeros((H, WW, 4), np.float32); out[ok] = np.stack([nd.map_coordinates(a[..., i], [Y, X], order=1) for i in range(4)], 1); return out
    def lay(img, *a, rough=None, rise=0., wear=.0, only=None, **k):
        global C, R, M, h
        o = decal(img, *a, **k); t = o[..., 3] * (1 if only is None else is_(*only)); t = t * (1 - wear * ss(.44, .56, mid * .75 + along * .30)) * (1 - ss(.38, .43, convex * (.42 + .95 * mid))); g = np.clip(hollow * .5 + .3 * big * (1 - ao), 0, .7); c = lin(o[..., :3] * 255) * (1 - .5 * g)[..., None]; C = C + (c - C) * t[..., None]; M = M * (1 - t); h = h + rise * t
        if rough is not None: R = R + (rough + .15 * (mid - .5) - R) * t
    def words(size, *lines, fill=(236, 228, 206, 255), back=(0, 0, 0, 0), edge_=None):
        im = Image.new('RGBA', size, back); d = ImageDraw.Draw(im); [d.text(at, t, font=F(s, b), fill=fill, anchor='mm') for t, at, s, b in lines]; edge_ and d.rectangle([edge_, edge_, size[0] - edge_ - 1, size[1] - edge_ - 1], outline=fill, width=max(2, edge_ // 2)); return im
    for s in (1, -1):  # on the mudguards: a band across, and the number, to be read from outside
        lay(Image.new('RGBA', (8, 8), (232, 222, 196, 255)), (s * .098, .13, .061), (1, 0, 0), (0, 0, -1), .10, .013, .05, wear=.75, only=(GREEN,), rise=.00004); lay(words((400, 400), ('3', (200, 205), 380, True)), (s * .099, .12, -.068), (0, 0, -s), (-s, 0, 0), .036, .036, .05, wear=.8, only=(GREEN,), rise=.00004); lay(words((900, 130), ('AIR DUCTS', (450, 68), 128, True)), (s * .099, .12, .010), (0, 0, -s), (-s, 0, 0), .070, .0100, .05, wear=.7, only=(GREEN,), rise=.00004)
    def tape(seed):
        """A strip of white tape on which somebody has written a name with a felt pen"""
        r = np.random.default_rng(seed); w, hh = 1000, 330; im = Image.new('RGBA', (w, hh), (0, 0, 0, 0)); d = ImageDraw.Draw(im); torn = [(14 + r.integers(-9, 9), y) for y in range(4, hh - 3, 12)]; torn2 = [(w - 16 + r.integers(-9, 9), y) for y in range(hh - 4, 3, -12)]; d.polygon(torn + torn2, fill=(233, 229, 214, 255)); ink = (28, 32, 48, 255)
        def pen(pts, wd=27): q = np.array([(x + r.normal(0, 2.5), y + r.normal(0, 2.5)) for x, y in pts]); [d.ellipse([x - wd / 2, y - wd / 2, x + wd / 2, y + wd / 2], fill=ink) for a, b in zip(q, q[1:]) for x, y in [a + (b - a) * t for t in np.linspace(0, 1, 60)]]
        pen([(190, 62), (182, 170), (186, 262), (300, 254)]); pen([(402, 66), (396, 262)]); pen([(496, 262), (502, 70), (622, 258), (630, 60)]); pen([(712, 72), (868, 62)]); pen([(792, 68), (786, 266)]); return im.filter(ImageFilter.GaussianBlur(1.2))
    a = math.radians(74); lay(tape(3), (0, .037 + math.sin(a) * .043, .160 + math.cos(a) * .043), (1, 0, 0), (0, math.cos(a), -math.sin(a)), .060, .0198, .012, face=.2, rough=.62, wear=.12, rise=.00012); lay(tape(8), (.0, .1335, -.0908), (-1, 0, 0), (0, 1, 0), .058, .0191, .006, rough=.62, wear=.12, rise=.00012)
    st = words((900, 420), ('KITTIWAKE', (450, 90), 118, True), ('Air duct cleaner No. 3', (450, 220), 66, False), ('24 V    1.9 kg    hold 2', (450, 330), 60, False), fill=(24, 24, 24, 255), edge_=14); lay(st, (-.012, .084, -.136), (-1, 0, 0), (0, 1, 0), .0385, .0175, .004, only=(STEEL,), wear=.25)
    note = words((800, 360), ('BATTERY 24 V', (400, 90), 96, True), ('Loop up. Press until it clicks', (400, 210), 50, False), ('Do not bathe', (400, 285), 50, False), fill=(150, 34, 22, 255), edge_=12); [lay(note, (s * .0432, .1335, -.055), (0, 0, -s), (0, 1, 0), .046, .0207, .004, wear=.35, only=(CREAM,), rise=.00002) for s in (1, -1)]
    lay(words((300, 120), ('ON', (90, 62), 70, True), ('OFF', (215, 62), 70, True)), (.0, .1130, -.1010), (-1, 0, 0), (0, .2, 1), .020, .008, .01, wear=.4, only=(GREEN,))
    cx = .5; bat = words((1000, 460), ('24 V', (250, 150), 210, True), ('4.0 Ah', (250, 330), 110, True), ('CHARGE EVERY 30 DAYS', (690, 90), 48, True), ('For air duct cleaners', (690, 180), 46, False), ('and hand lamps', (690, 240), 46, False), fill=(30, 28, 26, 255), edge_=None); [lay(bat, (0, -.0075, s * .029), (s, 0, 0), (0, 1, 0), .058, .0225, .003, only=(ORANGE,), wear=.3) for s in (1, -1)]; [lay(Image.new('RGBA', (8, 8), (34, 32, 30, 255)), (s * .0352, -.0075, 0), (0, 0, -s), (0, 1, 0), .034, .006, .003, only=(ORANGE,), wear=.3) for s in (1, -1)]
    # The slot in the lid that the loop comes through, the seam round the shell where it opens, and the teeth of the wheels in the holes of the track
    m = name('lid') & (np.abs(P[..., 0]) < .0265) & (np.abs(P[..., 2] + .0545) < .0085); C[m] = lin((16, 16, 17)); R[m] = .8; M[m] = 0; m = name('hull') & (np.abs(P[..., 2] + .108) < .00045) & (N[..., 1] > -.2); C[m] *= .25; h[m] -= .0003
    # The strip for the hair of the brush: yellow at the root, and gray with dust at the tip
    n0 = int(.978 * H); t = np.linspace(0, 1, H - n0)[:, None]; k = rng.random((1, WW)).astype(np.float32) * .35 + .8; C[n0:] = (lin((176, 144, 98)) * (1 - ss(.5, 1, t))[..., None] + lin((150, 142, 128)) * ss(.5, 1, t)[..., None]) * k[..., None] * (.45 + .55 * ss(0, .5, t))[..., None]; R[n0:] = .75; M[n0:] = 0; h[n0:] = 0; ao[n0:] = .55 + .45 * t; on[n0:] = True; near[n0:] = 1
    # The relief, out of the heights: how steep it is along the picture, in meters
    def slope(ax): d = np.roll(h, -1, ax) - np.roll(h, 1, ax); l = np.linalg.norm(np.roll(P, -1, ax) - np.roll(P, 1, ax), axis=-1); ok = (PART == np.roll(PART, 1, ax)) & (PART == np.roll(PART, -1, ax)) & (l < .004) & (l > 1e-5); return np.where(ok, d / np.maximum(l, 1e-5), 0)
    n = np.dstack([-slope(1), -slope(0), np.ones_like(h)]); n[..., :2] = np.clip(n[..., :2], -1.2, 1.2); n /= np.linalg.norm(n, axis=-1)[..., None]
    idx = nd.distance_transform_edt(~on, return_distances=False, return_indices=True); g = lambda a: a[idx[0], idx[1]]; C, R, M, n, A_ = g(C), g(R), g(M), g(n), g(np.clip(ao * (.55 + .45 * near), 0, 1)); srgb = np.where(C <= .0031308, C * 12.92, 1.055 * np.clip(C, 0, None) ** (1 / 2.4) - .055)
    save = lambda a, k: Image.fromarray((np.clip(a, 0, 1)[::-1] * 255 + .5).astype(np.uint8)).save(f'{W}/{k}.png'); save(srgb, 'color'); save(np.dstack([A_, R, M]), 'orm'); save(n * .5 + .5, 'relief'); print('painted'); sys.exit()

# ---------------------------------------------------------------- what the game loads
if DO == 'pack':
    from PIL import Image
    OUT = A[2]; G = pickle.load(open(W + '/robot.pkl', 'rb')); names = json.load(open(W + '/parts.json')); out = bytearray(); K = .4 / 32767; q8 = lambda a: np.clip(np.round(a * 127), -127, 127)
    def enc(a, T): a = np.ascontiguousarray(np.asarray(a), dtype=T).reshape(len(a), -1); o = len(out); [out.extend(a[:, c].copy().tobytes() if a.itemsize == 1 else np.frombuffer(a[:, c].copy().tobytes(), np.uint8).reshape(-1, a.itemsize).T.tobytes()) for c in range(a.shape[1])]; return [o, len(a), a.shape[1], np.dtype(T).name]
    head = dict(k=K, links=LINKS, step=belt()[1][-1] / LINKS, wheels=[[n, r] for n, z, y, r in WHEELS], bones=[[n, NAMES.index(u) if u else -1, *np.round(p, 5).tolist()] for n, u, p in BONES], lens=HEAD.tolist(), parts={})
    FINE = {'bolt': 1, 'coil': 1, 'contact': 1, 'hinge': 1, 'spring': 1}  # what can be left out from further away: these at the end, and before them every other hair of the brush
    for tag, d in G.items():
        k = np.array([names[i] for i in d['part']]); late = np.array([2 if x in FINE else 0 for x in k]); hair = np.flatnonzero(k == 'hair'); late[hair] = np.arange(len(hair)) // 13 % 2
        o = np.argsort(late, kind='stable'); t = d['tri'][o]; seen = np.full(len(d['p']), -1); u, first = np.unique(t.ravel(), return_index=True); order = u[np.argsort(first)]; seen[order] = np.arange(len(order)); t = seen[t]; g = lambda a: a[order]
        uv = g(d['uv']).copy(); uv[:, 1] = 1 - uv[:, 1]; w = g(d['w']); q = dict(pos=enc(np.round(g(d['p']) / K), np.int16), nor=enc(q8(g(d['n'])), np.int8), uv=enc(np.clip(np.round(uv * 65535), 0, 65535), np.uint16), index=enc(t.ravel(), np.uint16 if len(order) < 65536 else np.uint32), far=int((late == 0).sum() * 3), mid=int((late < 2).sum() * 3))
        if tag == 'robot': moves = np.abs(g(d['p2'] - d['p'])).sum(1) > 1e-9; q.update(bone=enc(w[:, [0, 2]], np.uint8), weight=enc(np.round(w[:, 1] * 255), np.uint8), next=enc(np.round(g(d['p2'] - d['p']) / K), np.int16), turn=enc(q8(g(d['n2'] - d['n'])), np.int8)); print('moving corners', moves.sum())
        head['parts'][tag] = q; print(tag, len(order), len(t), 'far', q['far'] // 3, 'mid', q['mid'] // 3)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(struct.pack('<I', len(h)) + h + bytes(out), 9, mtime=0); open(f'{OUT}/robot.bin', 'wb').write(z); print('robot.bin', len(z))
    for f, t, q, s_ in (('color', 'c', 66, '4:4:4'), ('orm', 'o', 58, '4:4:4'), ('relief', 'n', 70, '4:4:4')): Image.open(f'{W}/{f}.png').convert('RGB').save(f'{OUT}/robot{t}.avif', quality=q, subsampling=s_, speed=4); print(f, os.path.getsize(f'{OUT}/robot{t}.avif'))
    sys.exit()

if DO == 'look':
    from mathutils import Matrix, Euler
    G = pickle.load(open(W + '/robot.pkl', 'rb')); view = [float(x) for x in (A[3] if len(A) > 3 else '35,18,1.1,28').split(',')]; pose = A[4] if len(A) > 4 else 'up'; painted = os.path.exists(W + '/color.png')
    POSE = {'up': dict(cap=-1.95, feel=(.0, .0), high=.0, lid=0), 'high': dict(cap=-2.2, feel=(-.06, .03), high=.032, lid=0), 'low': dict(cap=-.5, feel=(.17, .1), high=-.026, lid=0), 'off': dict(cap=0, feel=(.20, .12), high=-.030, lid=-1.2), 'sad': dict(cap=-.75, feel=(.13, .1), high=-.012, lid=0, nod=.4)}[pose]
    M = {}
    def world(n):  # where every bone is in this pose
        if n in M: return M[n]
        up = BONES[NAMES.index(n)][1]; at = Vector(AT[n]); base = world(up) @ Matrix.Translation(at - Vector(AT[up])) if up else Matrix(); r = Matrix()
        if n == 'cap' or n == 'lid': r = Matrix.Rotation(POSE[n], 4, 'X')
        if n.startswith('neck') and n != 'neck0': r = Matrix.Translation((0, POSE['high'] / 3, 0))
        if n == 'head': r = Matrix.Rotation(POSE.get('nod', -.06), 4, 'X')
        if n[0] == 'f' and n[1].isdigit(): sd = 1 if n[-1] == 'l' else -1; r = Matrix.Rotation(POSE['feel'][0], 4, 'X') @ Matrix.Rotation(-sd * POSE['feel'][1], 4, 'Z')
        M[n] = base @ r; return M[n]
    def add(d, name, posed=True, at=(0, 0, 0)):
        p = d['p'].copy()
        if posed: B = np.array([world(n) @ Matrix.Translation(-Vector(AT[n])) for n in NAMES]); h = np.c_[p, np.ones(len(p))]; q = np.zeros((len(p), 3)); [q.__iadd__(np.einsum('nij,nj->ni', B[d['w'][:, j * 2].astype(int)], h)[:, :3] * d['w'][:, j * 2 + 1:j * 2 + 2]) for j in (0, 1)]; p = q
        p = p + E(*at); m = D.meshes.new(name); m.from_pydata([(a, -c, b) for a, b, c in p], [], d['tri'].tolist()); m.uv_layers.new(name='u'); vi = np.empty(len(m.loops), int); m.loops.foreach_get('vertex_index', vi); m.uv_layers[0].data.foreach_set('uv', d['uv'][vi].ravel()); [setattr(f, 'use_smooth', True) for f in m.polygons]
        if not posed: m.normals_split_custom_set_from_vertices([(a, -c, b) for a, b, c in d['n']])
        o = D.objects.new(name, m); s.collection.objects.link(o); return o
    mt = D.materials.new('r'); mt.use_nodes = True; mt.use_backface_culling = True; t = mt.node_tree; N, L = t.nodes, t.links; b = N['Principled BSDF']
    def tex(f, data=True): n = N.new('ShaderNodeTexImage'); n.image = D.images.load(os.path.abspath(f)); n.image.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return n
    if painted:
        L.new(tex(W + '/color.png', False).outputs[0], b.inputs['Base Color']); o_ = tex(W + '/orm.png'); q = N.new('ShaderNodeSeparateColor'); L.new(o_.outputs[0], q.inputs[0]); L.new(q.outputs[1], b.inputs['Roughness']); L.new(q.outputs[2], b.inputs['Metallic']); n = N.new('ShaderNodeNormalMap'); L.new(tex(W + '/relief.png').outputs[0], n.inputs[1]); L.new(n.outputs[0], b.inputs['Normal'])
    else:
        a = np.load(W + '/m_mat.npy').astype(np.float32); T = np.array([(.17, .33, .24), (.68, .58, .42), (.018, .018, .018), (.55, .54, .52), (.03, .03, .032), (.75, .16, .02), (.62, .50, .33), (.62, .42, .16), (.05, .05, .055), (.005, .005, .006), (.5, .01, .01), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0), (0, 0, 0)]); c = np.ones((SIZE, SIZE, 4), np.float32); c[..., :3] = T[np.clip((a[..., 0] * 16).astype(int), 0, 15)]; im = D.images.new('flat', SIZE, SIZE, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(c.ravel()); n = N.new('ShaderNodeTexImage'); n.image = im; L.new(n.outputs[0], b.inputs['Base Color']); b.inputs['Roughness'].default_value = .45
    o = add(G['robot'], 'robot'); o.data.materials.append(mt); c_ = add(G['cell'], 'cell', False, (.0, .1430, -.0545) if pose != 'off' else (.26, .0235, .06)); c_.data.materials.append(mt)
    # The glass and the lamps round it, as the game draws them
    g = D.materials.new('glass'); g.use_nodes = True; q = g.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (.01, .012, .02, 1); q.inputs['Roughness'].default_value = .02; q.inputs['Coat Weight'].default_value = 1; l = D.materials.new('lamp'); l.use_nodes = True; q = l.node_tree.nodes['Principled BSDF']; q.inputs['Emission Color'].default_value = (1, .78, .48, 1); q.inputs['Emission Strength'].default_value = 0 if pose == 'off' else 5; q.inputs['Base Color'].default_value = (.6, .55, .45, 1)
    H = world('head') @ Matrix.Translation(-Vector(AT['head'])); hc = AT['head']
    for V, F, m in ((*lathe([(.0258, .0400), (.0225, .0428), (.0150, .0452), (.0070, .0462), (0, .0464)], 40, hc, (0, 0, 1)), g), (*lathe([(.0378, .0440), (.0335, .0452), (.0290, .0440)], 48, hc, (0, 0, 1)), l)): me = D.meshes.new('x'); me.from_pydata([(lambda p: (p.x, -p.z, p.y))(H @ Vector(v)) for v in V], [], F); [setattr(f, 'use_smooth', True) for f in me.polygons]; me.materials.append(m); s.collection.objects.link(D.objects.new('x', me))
    fl = D.meshes.new('floor'); fl.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)]); s.collection.objects.link(D.objects.new('floor', fl)); fm = D.materials.new('f'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.22, .225, .23, 1); fm.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .55; fl.materials.append(fm)
    w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.8, .87, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .35
    for at, size, e in (((1.0, -1.2, 1.7), 1.0, 26), ((-1.4, -.4, 1.2), 1.4, 9), ((.2, 1.5, 1.5), .8, 16)): la = D.lights.new('l', 'AREA'); la.size = size; la.energy = e; lo = D.objects.new('l', la); lo.location = at; lo.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(lo)
    az, el, dist, fov = view; az, el = math.radians(az), math.radians(el); mid = Vector((0, 0, .11)); eye = mid + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * dist; cam = D.cameras.new('c'); cam.angle = math.radians(fov); co = D.objects.new('c', cam); co.location = eye; co.rotation_euler = (mid - eye).to_track_quat('-Z', 'Y').to_euler(); s.collection.objects.link(co); s.camera = co
    s.render.resolution_x, s.render.resolution_y = 1100, 800; s.cycles.samples = 96; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'; s.render.image_settings.file_format = 'JPEG'; s.render.filepath = os.path.abspath(A[2]); bpy.ops.render.render(write_still=True); sys.exit()
