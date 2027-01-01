# python engines.py <work folder> : puts the engine room together (deck 1) and writes a world.pkl of its own for bake.py and pack.py, so that nothing else of the ship has to be made anew.
# Looked at while it was built: engine rooms of old freighters (paint in cream and green, polished brass, a chair that somebody has brought down), ring accelerators and fusion rings (coils of copper, steel clamps, blankets of insulation).
# The drive is a ring that goes all the way round the ship along the hull. One sees 150 degrees of it. What stands where is in src/levels/ship/engines.json.
import sys, os, json, math, pickle, time, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from kit import *
import kit, geo, hold as h, commons as cm, fittings as F, loose as ls
P, K = h.P, h.DECK['engines']; Y, H = K['y'], K['h']; HULL, OUT, TAN = h.HULL, h.OUT, h.TAN; N = P['rooms']['engines']['n']; PI = math.pi; PLAN = json.load(open(h.SHIP + 'engines.json')); RING = PLAN['ring']; THINGS = {o['id']: o for o in PLAN['things']}; pr = cm.pr
D, R0, YC = RING['d'], RING['r'], RING['y']; DEG = PI / 180
IVORY, MOSS, OIL, COPPER, BRASS, IRON, RUSTY = (.56, .52, .40), (.150, .185, .140), (.075, .085, .078), (.56, .25, .11), (.60, .42, .16), (.20, .205, .20), (.33, .12, .05)
WARM, COOL = (1., .74, .46), (.80, .90, 1.)

def light(a, c, along, down, l, w, power, colour=WARM, spread=170, kind='main'):
    M = a.M[-1][:3, :3]; x, d = unit(np.asarray(along, float)), unit(np.asarray(down, float)); kit.LIGHTS.append((kind, (a.M[-1] @ np.append(c, 1))[:3], M @ x, M @ np.cross(d, x), M @ d, l, w, power, colour, spread))
def polar(t, d, y): return np.stack(np.broadcast_arrays(np.sin(t) * d, y, np.cos(t) * d), -1)
def shell(g, t0, t1, nu, nv, rho, layer, tint, uv=None, f0=0., f1=2 * PI, **k):
    """A piece of the ring from angle t0 to t1 (degrees). rho(u, v): how thick it is there. v goes round it, from the side of the hull over the top"""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); t = (t0 + (t1 - t0) * u) * DEG; f = f0 + (f1 - f0) * v; r = np.broadcast_to(rho(u, v), u.shape); X = polar(t, D + r * np.cos(f), YC + r * np.sin(f)); out = polar(t, np.cos(f), np.sin(f)); n = np.cross(np.gradient(X, axis=0), np.gradient(X, axis=1)); n *= np.sign((n * out).sum(-1, keepdims=True)); n = unit(n + 1e-9 * out)
    if abs(f1 - f0 - 2 * PI) < 1e-6: m = unit(n[0] + n[-1]); n[0] = n[-1] = m
    m = LAY[layer][1]; U = np.stack([t * D / m, f * R0 / m], -1) if uv is None else np.stack(uv(u, v), -1); i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel(); T = np.concatenate([np.stack([i, i + 1, i + nu + 2], 1), np.stack([i, i + nu + 2, i + nu + 1], 1)]); g.put((X + [0, Y, 0]).reshape(-1, 3), n.reshape(-1, 3), U.reshape(-1, 2), T, layer, tint, **k)
def band(g, t, wide, rho, thick, layer, tint, seg=44, **k):
    """A hoop round the ring, wide in meters"""
    b = wide / D / DEG / 2; e = .006 / D / DEG; prof = [(t - b, rho), (t - b, rho + thick - .006), (t - b + e, rho + thick), (t + b - e, rho + thick), (t + b, rho + thick - .006), (t + b, rho)]
    for (a0, r0), (a1, r1) in zip(prof, prof[1:]):
        u = np.linspace(0, 2 * PI, seg + 1); A = polar(np.full(seg + 1, a0 * DEG), D + r0 * np.cos(u), YC + r0 * np.sin(u)); B = polar(np.full(seg + 1, a1 * DEG), D + r1 * np.cos(u), YC + r1 * np.sin(u)); w = polar(np.full(seg + 1, t * DEG), np.cos(u), np.sin(u)); s = np.array([math.cos(t * DEG), 0, -math.sin(t * DEG)]); da, dr = (a1 - a0) * D * DEG, r1 - r0; n = unit(w * da - s * dr); m = LAY[layer][1]; i = np.arange(seg)
        g.put(np.concatenate([A, B]) + [0, Y, 0], np.tile(n, (2, 1)), np.concatenate([np.c_[u * rho / m, np.full(seg + 1, a0 * D * DEG / m)], np.c_[u * rho / m, np.full(seg + 1, a1 * D * DEG / m)]]), np.concatenate([np.stack([i, i + 1, seg + 2 + i], 1), np.stack([i, seg + 2 + i, seg + 1 + i], 1)]), layer, tint, **k)
BACK = (45 * DEG, 332 * DEG)  # nobody sees the side to the hull
def on_ring(a, t, f, rho):
    """A frame on the skin of the ring: -z points away from it, y goes round it, x along it"""
    t *= DEG; f *= DEG; w = polar(np.array(t), math.cos(f), math.sin(f)); s = np.array([math.cos(t), 0, -math.sin(t)]); m = np.eye(4); m[:3, 2] = -w; m[:3, 0] = -s; m[:3, 1] = np.cross(m[:3, 2], m[:3, 0]); m[:3, 3] = polar(np.array(t), D + rho * math.cos(f), YC + rho * math.sin(f)) + [0, Y, 0]; return geo._In(a.room, m)
def around(ts, f, rho): ts = np.asarray(ts, float) * DEG; f = np.asarray(f, float) * DEG; return polar(ts, D + rho * np.cos(f), YC + rho * np.sin(f)) + [0, Y, 0]

def ring(a):
    g, go = a.room, a.goods; q = np.random.default_rng(2100); half, step = RING['half'], RING['step']; slit = RING['slit'] / D / DEG; cuts = np.arange(-half, half + 1, step)
    shell(g, -half - 1, half + 1, 90, 40, lambda u, v: R0 - .05, 'metal', (.10, .10, .10), gloss=.4)  # what is under it all, dark
    for j, (t0, t1) in enumerate(zip(cuts, cuts[1:])):
        mid = (t0 + t1) / 2; s0, s1 = t0 + slit, t1 - slit
        if abs(mid) in (0, 30, 60):  # bare metal with a riveted seam, so that one sees what is under the cloth
            shell(g, s0, s1, 10, 44, lambda u, v: R0 + 0 * u, 'metal' if mid else 'paint', (.40, .41, .40) if mid else IVORY, gloss=.5 if mid else .45, snow=.35 if not mid else 0.)
            for e in (s0, s1): band(go, e, .05, R0, .016, 'metal', IRON, gloss=.5)
            for e in (s0 + .55 * (s1 > s0), s1 - .55): c = around(np.full(26, e), np.linspace(20, 340, 26), R0 + .001); w = c - around(np.full(26, e), np.linspace(20, 340, 26), 0); [bolts(go, [p_], n=n_, r=.012, h=.007) for p_, n_ in zip(c, unit(w))]
        else:  # quilted cloth, laced underneath
            nx, ny = 4, 11; ph = q.random(6) * 6.28; fat = q.uniform(.8, 1.15, (ny, nx)); tint = [(.80, .78, .72), (.80, .78, .72), (.72, .68, .58)][int(q.integers(3))]
            def rho(u, v, ph=ph, fat=fat):
                U, V = u * nx + .05 * np.sin(v * 21 + ph[0]), v * ny + .05 * np.sin(u * 5 + ph[1]); i, k = np.clip(U.astype(int), 0, nx - 1), np.clip(V.astype(int), 0, ny - 1); p = (np.abs(np.sin(PI * U)) * np.abs(np.sin(PI * V))) ** .42 * fat[k, i]; e = np.minimum(u, 1 - u) * (s1 - s0) * D * DEG; return R0 + .012 + .062 * p * (1 - np.exp(-(e / .03) ** 1.2))
            shell(go, s0, s1, 28, 84, rho, 'quilt', shade(tint, .015), uv=lambda u, v: (u * nx / 2, v * ny / 2), f0=BACK[0], f1=BACK[1], gloss=.12)
            for e in (s0, s1): band(go, e + (.035 if e == s0 else -.035) / D / DEG, .06, R0 + .004, .022, 'web', tuple(np.array(tint) * .84), gloss=.1)
            for f_ in ((.33, .67) if j % 2 else (.5,)):  # belts with a buckle
                tt = s0 + (s1 - s0) * f_; fs = np.linspace(0, 360, 61); C = around(np.full(61, tt), fs, R0 + .072); strip(go, C, C - around(np.full(61, tt), fs, 0), .05, tint=[(.10, .22, .45), (.62, .30, .03)][(j // 2) % 2], both=False)
                with on_ring(a, tt, 196 + 30 * q.random(), R0 + .078): go.box((0, 0, 0), (.075, .10, .022), 'metal', STEEL, b=.005, gloss=.55)
            with on_ring(a, mid + q.uniform(-1.5, 1.5), 172 + q.uniform(-8, 14), R0 + .078): card(go, 'signs', f'tag{int(q.integers(8))}', (0, 0, 0), .15, gloss=.15)
    for t in cuts:  # a coil of copper between two clamps of steel
        for o, w_, r_, th, lay, c in ((-.115, .035, R0 - .04, .20, 'paint', MOSS), (.115, .035, R0 - .04, .20, 'paint', MOSS)): band(g, t + o / D / DEG, w_, r_, th, lay, c, gloss=.4, snow=.4)
        for k in range(5): x = t + (k - 2) * .040 / D / DEG; fs = np.linspace(50, 330, 41); go.tube(around(np.full(41, x), fs, R0 + .075 + .006 * (k % 2)), 0.0225, 6, 'metal', shade(COPPER, .06), gloss=.62, caps=False)
        for f_ in range(0, 360, 30):
            with on_ring(a, t, f_ + 12, R0 + .155): g.box((0, 0, -.012), (.29, .055, .035), 'paint', MOSS, b=.006, gloss=.4, snow=.4); bolts(go, [(-.115, 0, -.030), (.115, 0, -.030)], r=.013, h=.010)
        T = t * DEG
        for dd in (-.62, .62):  # its feet
            with a.at((math.sin(T) * (D + dd), Y, math.cos(T) * (D + dd)), ay=T): top = YC - math.sqrt(max(0, (R0 + .10) ** 2 - .62 ** 2)); g.box((0, top / 2 + .02, 0), (.20, top + .06, .10), 'paint', MOSS, b=.008, gloss=.4, snow=.4); g.box((0, .015, 0), (.34, .03, .26), 'metal', IRON, b=.004, gloss=.45); bolts(go, [(x, .03, z) for x in (-.13, .13) for z in (-.09, .09)], n=(0, 1, 0), r=.014, h=.010)
    ts = np.linspace(-half, half, 61)  # what runs along it: a pipe of copper, one of zinc, a tray with cables
    for f_, rr, r_, lay, c in ((236, R0 + .22, .036, 'metal', COPPER), (228, R0 + .24, .024, 'metal', (.44, .45, .44)), (222, R0 + .25, .016, 'paint', RED)): go.tube(around(ts, np.full(61, f_), rr), r_, 12, lay, c, gloss=.6, caps=False)
    cables(go, around(ts[::3], 128 + 2.5 * np.sin(np.arange(21) * 1.7), R0 + .235), n=8, r=.010, wide=.034, seed=11, ties=.6)
    for t in cuts[1:-1]:
        with on_ring(a, t, 128, R0 + .20): go.box((0, 0, 0), (.05, .16, .09), 'metal', IRON, b=.004, gloss=.5)
        with on_ring(a, t, 229, R0 + .19): go.box((0, 0, 0), (.04, .22, .06), 'metal', IRON, b=.004, gloss=.5)
    # the round window in the middle, for whoever wants to see it run
    with on_ring(a, 0, 184, R0 + .002):
        r = RING['pane']; t = np.linspace(0, 2 * PI, 49); c = lambda q_, z: np.stack([q_ * np.cos(t), q_ * np.sin(t), 0 * t + z], 1); g.tube([(0, 0, .05), (0, 0, -.045)], [r + .115, r + .10], 48, 'metal', IRON, gloss=.5); go.tube(c(r + .055, -.055), .036, 14, 'metal', BRASS, gloss=.75, caps=False); go.tube(c(r + .006, -.060), .010, 8, 'rubber', DARK, gloss=.3, caps=False); bolts(go, [(math.cos(q_) * (r + .055), math.sin(q_) * (r + .055), -.088) for q_ in np.linspace(0, 2 * PI, 13)[:-1]], r=.013, h=.010, tint=(.55, .40, .18)); go.tube([(0, 0, -.046), (0, 0, -.050)], r, 40, 'plast', (.010, .012, .016), gloss=.95)
    with on_ring(a, 2.9, 166, R0 + .004): card(a.ink, 'ink', 'n1', (0, 0, 0), .34, tint=(.055, .13, .27), gloss=.3)
    for t in (30, -30):  # an opening for whoever has to get in, closed
        with on_ring(a, t, 180, R0 + .006): plate(g, (0, 0, 0), .82, .72, t=.035, r=.12, tint=IVORY, gloss=.45, snow=.4); bolts(go, [(x, y, -.034) for x in (-.35, 0, .35) for y in (-.30, .30)] + [(x, 0, -.034) for x in (-.35, .35)], r=.016, h=.012); e = np.linspace(0, 2 * PI, 33); go.tube(np.stack([.14 * np.cos(e), .14 * np.sin(e), 0 * e - .10], 1), .014, 10, 'paint', RED, gloss=.55, caps=False); [go.beam((-.13 * math.cos(b), -.13 * math.sin(b), -.10), (.13 * math.cos(b), .13 * math.sin(b), -.10), .018, .012, 'paint', RED, gloss=.5) for b in (.3, 1.35, 2.4)]; go.tube([(0, 0, -.02), (0, 0, -.115)], .026, 14, 'metal', BRASS, gloss=.7); card(go, 'signs', 'caution', (.22, .24, -.036), .17)

def room(a):
    was = h.Y, h.H, h.PINK, h.WHITE, h.PALE; h.Y, h.H = Y, H; h.PINK = (.30, .36, .27); h.WHITE = IVORY
    for i in range(-N, N + 1):
        h.floor(a, i); h.core(a, i, Y, H, 1); q = np.random.default_rng(2200 + i); g, go = a.room, a.goods; W2 = HULL * TAN
        with a.side(i, Y):
            g.box((0, H / 2, HULL + .06), (2 * W2 + .2, H, .04), 'paint', OIL, skip='xXyYZ', b=0, gloss=.3); [g.box((x, H / 2, HULL + .0), (.12, H, .09), 'paint', MOSS, b=.006, gloss=.35, skip='yYZ') for x in np.linspace(-W2 + .5, W2 - .5, 4)]
            for r, (z0, z1) in enumerate(zip(np.linspace(OUT, HULL + .1, 6), np.linspace(OUT, HULL + .1, 6)[1:])):
                wa, wb = z0 * TAN - .01, z1 * TAN - .01; g.poly([(-wa, H, z0 + .008), (wa, H, z0 + .008), (wb, H, z1 - .008), (-wb, H, z1 - .008)], 'paint', shade((.44, .42, .33), .04), n=(0, -1, 0), axes=((1, 0, 0), (0, 0, 1)), off=q.random(2), gloss=.3, snow=.2)
                if r: g.box((0, H - .06, z0), (2 * wa, .12, .07), 'paint', MOSS, b=.006, gloss=.35, skip='xXY', snow=.3)
        with a.at((0, Y, 0), ay=(i + .5) * T30):
            if i < N: c = math.cos(PI / 12); g.beam((0, H - .09, OUT / c + .05), (0, H - .09, HULL / c), .13, .16, 'paint', MOSS, b=.012, gloss=.38, snow=.3)
    ts = np.linspace(-75, 75, 46) * DEG  # pipes under the ceiling, all the way round
    for d, y, r, lay, c in ((4.45, 2.72, .075, 'cloth', (.70, .66, .55)), (4.66, 2.76, .045, 'metal', COPPER), (4.80, 2.78, .030, 'paint', RED), (9.10, 2.70, .11, 'cloth', (.74, .71, .62)), (9.34, 2.76, .05, 'paint', (.10, .22, .13))): a.goods.tube(polar(ts, d, y) + [0, Y, 0], r, 14, lay, c, gloss=.55 if lay != 'cloth' else .15, caps=False, m=.5)
    for t in np.arange(-70, 71, 10) * DEG:
        for d, w_ in ((4.60, .55), (9.20, .50)):
            with a.at((math.sin(t) * d, Y, math.cos(t) * d), ay=t): a.goods.box((0, 2.865, 0), (.045, .02, w_), 'metal', IRON, b=.002, gloss=.5); [a.goods.beam((0, 2.86, e), (0, H, e), .02, .02, 'metal', IRON, gloss=.5) for e in (-w_ / 2 + .02, w_ / 2 - .02)]
            for dd, r_ in (((4.45, .078),) if d < 5 else ((9.10, .113),)): e = np.linspace(0, 2 * PI, 17); b = t + .06; a.goods.tube(polar(np.full(17, b), dd + r_ * np.cos(e), (2.72 if d < 5 else 2.70) + r_ * np.sin(e)) + [0, Y, 0], .008, 6, 'metal', STEEL, gloss=.6, caps=False)
    h.bulkhead(a, 1, 'engines', False); h.bulkhead(a, -1, 'engines', False)
    # a grating in the floor in front of the ring, with the warm pipes under it and small lamps between them
    z0, z1 = RING['grate']; T = np.linspace(-74, 74, 75) * DEG
    for d, w_, y, lay, c, e in ((z0 - .02, .05, .003, 'metal', (.34, .34, .33), 0), (z1 + .02, .05, .003, 'metal', (.34, .34, .33), 0)): strip(a.goods, polar(T, d, y) + [0, Y, 0], (0, 1, 0), w_, layer=lay, tint=c, gloss=.5, t=.004, both=False)
    strip(a.goods, polar(T, (z0 + z1) / 2, .0015) + [0, Y, 0], (0, 1, 0), z1 - z0, layer='paint', tint=(.016, .013, .010), gloss=.1, t=.0004, both=False)
    for t in np.arange(-73.6, 73.7, .42) * DEG: c = np.array([math.sin(t), 0, math.cos(t)]); a.goods.beam(c * z0 + (0, Y + .008, 0), c * z1 + (0, Y + .008, 0), .012, .012, 'metal', (.40, .405, .39), b=0, gloss=.55)
    for t in range(-70, 71, 10):
        b = (t + 5) * DEG
        if t < 70: strip(a.goods, polar(np.linspace(b - .055, b + .055, 7), (z0 + z1) / 2, .003) + [0, Y, 0], (0, 1, 0), .075, layer='plast', tint=(1., .56, .22), gloss=.3, t=.0004, both=False, emit=9.); light(a, (math.sin(b) * 8.92, Y + .03, math.cos(b) * 8.92), (math.cos(b), 0, -math.sin(b)), (0, 1, 0), 1.0, .30, 15., (1., .58, .26), 160)
    # a yellow line on the floor, where the ring begins to be warm
    yel = [(math.sin(t) * 8.55, Y + .0012, math.cos(t) * 8.55) for t in np.linspace(-74, 74, 90) * DEG]; strip(a.goods, yel, (0, 1, 0), .075, layer='paint', tint=YELLOW, gloss=.35, t=.0006, both=False, snow=.75)
    with a.at((0, Y, 0)): h.door(a, 'eng', 1) if False else h.door(a, 'caution', 1)
    h.Y, h.H, h.PINK, h.WHITE, h.PALE = was

def dial(a, c, r, turn, red=None, face=(.66, .63, .54)):
    g = a.goods; c = np.asarray(c, float); g.tube([c, c + (0, 0, -.030)], r + .012, 30, 'metal', BRASS, gloss=.72); g.tube([c + (0, 0, -.030), c + (0, 0, -.033)], r, 28, 'plast', face, gloss=.6)
    for k in range(11): b = (225 - 27 * k) * DEG; e = np.array([math.cos(b), math.sin(b), 0]); g.beam(c + e * r * .74 + (0, 0, -.0338), c + e * r * .92 + (0, 0, -.0338), .0035 if k % 5 else .006, .0008, 'plast', RED if red and k >= red else (.04, .04, .045), b=0)
    b = (225 - 270 * turn) * DEG; e = np.array([math.cos(b), math.sin(b), 0]); g.beam(c - e * r * .2 + (0, 0, -.036), c + e * r * .78 + (0, 0, -.036), .007, .0016, 'plast', (.42, .05, .03), b=0); g.tube([c + (0, 0, -.034), c + (0, 0, -.040)], .009, 12, 'metal', BRASS, gloss=.7)
def stand(a, w, hh, d):
    """Where he stands: cupboards below, a sheet of worn steel to lean on, and the instruments behind it. The lever itself is a piece that moves"""
    g, go = a.room, a.goods; q = np.random.default_rng(2300); g.box((0, .06, .03), (w - .1, .12, d - .12), 'rubber', DARK, b=.004, gloss=.25); g.box((0, .53, .02), (w - .04, .82, d - .06), 'paint', MOSS, b=.012, gloss=.42, snow=.5)
    for k in range(3): x = (k - 1) * (w - .1) / 3; plate(g, (x, .53, -d / 2 + .052), (w - .1) / 3 - .03, .72, t=.02, r=.04, tint=shade((.185, .225, .17), .04), gloss=.45, snow=.5); go.box((x + .20, .66, -d / 2 + .024), (.026, .10, .022), 'metal', BRASS, b=.004, gloss=.65)
    g.box((0, hh - .0225, 0), (w, .045, d), 'metal', (.40, .405, .395), b=.010, gloss=.55); go.tube([(-w / 2 + .02, hh - .10, -d / 2 - .045), (w / 2 - .02, hh - .10, -d / 2 - .045)], .019, 12, 'metal', BRASS, gloss=.72); [go.beam((x, hh - .10, -d / 2 - .045), (x, hh - .06, -d / 2 + .04), .02, .02, 'metal', BRASS, gloss=.65) for x in (-.8, 0, .8)]
    # the board with the instruments leans back a little
    z = d / 2 - .16; g.prism([(-w / 2 + .02, 0), (w / 2 - .02, 0), (w / 2 - .02, .01), (-w / 2 + .02, .01)], 0, .01, 'paint', MOSS) if False else None
    with a.at((0, hh, z), ax=.20):
        g.box((0, .20, .05), (w - .04, .40, .07), 'paint', IVORY, b=.012, gloss=.45, snow=.4); [bolts(go, [(x, y, .014) for x in np.linspace(-w / 2 + .06, w / 2 - .06, 7) for y in (.03, .37)], r=.008)]
        for x, y, r, t, red in ((-.76, .21, .095, .52, None), (-.50, .21, .095, .66, 8), (-.24, .25, .070, .40, None), (-.06, .25, .070, .44, 9), (.80, .21, .080, .30, None)): dial(a, (x, y, .014), r, t, red)
        for k in range(6): x = -.27 + k * .055; go.tube([(x, .10, .014), (x, .10, .002)], .014, 14, 'metal', STEEL, gloss=.6); go.tube([(x, .10, .004), (x, .10, -.004)], .010, 12, 'plast', [(.10, .55, .16), (.10, .55, .16), (.62, .36, .04), (.10, .55, .16), (.50, .05, .03), (.10, .55, .16)][k], gloss=.8, emit=[.35, .35, .2, .35, 0, .35][k])
        card(go, 'signs', 'eng', (.28, .28, .0135), .26, gloss=.3); card(go, 'signs', 'press', (.46, .13, .0135), .12); [card(go, 'art', f'note{k}', (.66 + .0 * k, .10 + .17 * k, .0135), .085, right=(-1, .1 * (1 - 2 * k), 0)) for k in (0, 1)]
    with a.at((PLAN['lever']['on'][2], hh, -.14)):  # the slot in which it moves
        t = np.linspace(-1.0, 1.0, 17)
        for s in (-1, 1): g_ = [(s * .024, 0, -.17)] + [(s * .024, .15 * math.cos(b) + .0, .17 * math.sin(b)) for b in t] + [(s * .024, 0, .17)]; go.poly(g_ if s < 0 else g_[::-1], 'metal', BRASS, n=(s, 0, 0), axes=((0, 0, 1), (0, 1, 0)), gloss=.65); go.poly([(s * .012, y, z_) for _, y, z_ in (g_ if s > 0 else g_[::-1])], 'metal', (.12, .10, .07), n=(-s, 0, 0), axes=((0, 0, 1), (0, 1, 0)), gloss=.4); strip(go, [(s * .018, .15 * math.cos(b), .17 * math.sin(b)) for b in t], [(0, math.cos(b), math.sin(b)) for b in t], .012, layer='metal', tint=BRASS, gloss=.7, t=.001, both=False)
        g.box((0, .008, 0), (.13, .016, .40), 'metal', BRASS, b=.004, gloss=.6); bolts(go, [(x, .016, z_) for x in (-.05, .05) for z_ in (-.17, .17)], n=(0, 1, 0), r=.009, h=.006)
    with a.at((-.72, hh, -.10)): go.tube([(0, .0, 0), (0, .035, 0)], .052, 24, 'rubber', DARK, gloss=.3); go.lathe([(.001, .02), (.040, .02), (.043, .115), (.040, .115), (.037, .03), (.001, .03)], 28, 'plast', (.36, .10, .04), gloss=.75); go.lathe([(.001, .090), (.0385, .090)], 24, 'plast', (.035, .016, .006), gloss=.9)
    with a.at((-.36, hh + .002, -.13), ay=.12, ax=-PI / 2): F.clipboard(a, (0, 0, 0), 'list2', w=.21)

def step(a, w, hh, d):
    """A low wooden step in front of the round window, with a dent where he sits"""
    for k in range(3): cm.wood(a.room, (0, hh - .015, (k - 1) * d / 3), (w, .03, d / 3 - .008), cm.OAK2, b=.005, grain=0, gloss=.25)
    for x in (-w / 2 + .07, w / 2 - .07): cm.wood(a.room, (x, (hh - .03) / 2, 0), (.035, hh - .03, d - .05), cm.OAK2, b=.004, grain=1, gloss=.2)
    cm.wood(a.room, (0, .16, 0), (w - .15, .07, .025), cm.OAK2, b=.004, grain=0, gloss=.2); [a.goods.box((x, .010, s * d * .4), (.07, .02, .03), 'metal', IRON, b=.002, gloss=.5) for x in (-w / 2 + .10, w / 2 - .10) for s in (-1, 1)]
def valve(go, c, r=.10, tint=RED, n=(0, 0, -1)):
    c = np.asarray(c, float); n = unit(np.asarray(n, float)); u = unit(np.cross(n, [.1, 1, .05])); v = np.cross(n, u); e = np.linspace(0, 2 * PI, 33); go.tube(c + n * .09 + (u * np.cos(e)[:, None] + v * np.sin(e)[:, None]) * r, .011, 10, 'paint', tint, gloss=.55, caps=False); [go.beam(c + n * .09 - (u * math.cos(b) + v * math.sin(b)) * r, c + n * .09 + (u * math.cos(b) + v * math.sin(b)) * r, .015, .009, 'paint', tint, gloss=.5) for b in (.2, 1.25, 2.3)]; go.tube([c - n * .02, c + n * .10], .017, 12, 'metal', BRASS, gloss=.65); go.tube([c - n * .03, c + n * .03], .045, 16, 'metal', BRASS, gloss=.55)
def bundle(a, w, hh, d):
    """Four pipes with warm water that lie side by side on low supports, in cloth and tape. Whoever is small enough sleeps on top of them"""
    g, go = a.room, a.goods; r = .072; q = np.random.default_rng(2400); y = hh - .035 - r
    for k in range(4):
        z = -d / 2 + r + .01 + k * (d - 2 * r - .02) / 3; n = 90; x = np.linspace(-w / 2, w / 2, n); rr = r + .0035 * np.sin(x * 9 + k) + .003 * np.sin(x * 23 + 2 * k); go.tube(np.stack([x, 0 * x + y, 0 * x + z], 1), rr, 18, 'cloth', shade((.74, .70, .60), .05), gloss=.14, caps=True)
        for x_ in np.arange(-w / 2 + .2 + .1 * k, w / 2, .46): e = np.linspace(0, 2 * PI, 25); strip(go, np.stack([0 * e + x_, y + (r + .008) * np.cos(e), z + (r + .008) * np.sin(e)], 1), np.stack([0 * e, np.cos(e), np.sin(e)], 1), .035, tint=(.50, .50, .48) if k % 2 else (.62, .30, .06), both=False)
        # up to the ceiling at one end, and into the floor at the other
        s = 1 if k % 2 else -1; x0 = s * (w / 2 - .02); go.tube(curve([(x0 - s * .1, y, z), (x0, y, z), (x0 + s * .10, y + .10, z), (x0 + s * .10, y + .4, z), (x0 + s * .10, 2.55, z), (x0 + s * .10, H, z)], .08), r * .96, 16, 'cloth', shade((.72, .68, .58), .05), gloss=.14, caps=False); go.tube(curve([(-x0 + s * .1, y, z), (-x0, y, z), (-x0 - s * .09, y - .08, z), (-x0 - s * .09, 0, z)], .05), r * .96, 16, 'cloth', shade((.72, .68, .58), .05), gloss=.14, caps=False)
    for x_ in (-w / 2 + .35, 0, w / 2 - .35): g.box((x_, (y - r) / 2, 0), (.06, y - r, d - .04), 'paint', MOSS, b=.005, gloss=.4, snow=.4); g.box((x_, .012, 0), (.16, .024, d + .06), 'metal', IRON, b=.003, gloss=.45)
    # a folded blanket on it
    cm.pad(go, (.30, hh - .055, 0), (.74, .062, .52), layer='weave', tint=(.40, .115, .055), k=7., fat=.06, n=18, gloss=.06, folds=.004, turn=.05) ; cm.pad(go, (.28, hh - .008, .02), (.66, .034, .46), layer='weave', tint=(.44, .135, .06), k=7., fat=.08, n=18, gloss=.06, folds=.004, turn=-.04)
    for x_ in (.08, .50): zz = np.linspace(-1, 1, 25); strip(go, np.stack([0 * zz + x_, hh + .026 - .10 * np.abs(zz) ** 7, zz * (.28 + .012)], 1), np.stack([0 * zz, 1 - np.abs(zz) ** 6, np.sign(zz) * np.abs(zz) ** 6 + 1e-4], 1), .035, tint=(.10, .13, .20), both=False)
    # above it a manifold with three wheels, and a line where things dry
    z = d / 2 + .10; go.tube([(-1.1, 1.28, z), (1.1, 1.28, z)], .055, 16, 'metal', (.42, .43, .42), gloss=.55); [go.tube(curve([(x, 1.28, z), (x, 1.55, z), (x + .02, 2.2, z), (x, H, z)], .2), .032, 12, 'metal', COPPER if k % 2 else (.42, .43, .42), gloss=.6) for k, x in enumerate((-.95, -.35, .35, .95))]
    for x, t in ((-.65, RED), (0., (.10, .20, .45)), (.65, RED)): valve(go, (x, 1.28, z - .05), .095, t)
    for x in (-1.3, 1.3): go.box((x, 1.94, z - .02), (.05, .05, .12), 'metal', IRON, b=.004, gloss=.5)
    xs = np.linspace(-1.3, 1.3, 21); go.tube(np.stack([xs, 1.94 - .035 * (1 - (xs / 1.3) ** 2), 0 * xs + z - .10], 1), .0035, 6, 'web', (.62, .60, .52), gloss=.1)
    for x, c in ((-.92, (.10, .16, .30)), (-.74, (.10, .16, .30)), (-.20, (.46, .13, .05)), (.02, (.46, .13, .05)), (.62, (.30, .31, .28)), (.80, (.30, .31, .28))): sock(a, (x, 1.915, z - .10), c, q)
def sock(a, c, tint, q):
    """Washed, and hung up by its rim"""
    go = a.goods; s = q.uniform(-.1, .1); x, y, z = c; P_ = curve([(x, y, z), (x, y - .10, z), (x + .004, y - .20, z), (x + .035, y - .265, z), (x + .10, y - .285, z), (x + .135, y - .283, z)], .012); n = len(P_); r = np.interp(np.arange(n) / (n - 1), [0, .1, .45, .62, .9, 1], [.036, .034, .032, .036, .030, .012]); go.tube(P_, r, 14, 'knit', shade(tint, .05), gloss=.02, caps=True); go.box((x, y + .012, z), (.012, .06, .022), 'wood', (.50, .34, .18), b=.002, gloss=.2)
def workbench(a, w, hh, d):
    g, go = a.room, a.goods; q = np.random.default_rng(2500); [cm.wood(g, (0, hh - .025, (k - 1.5) * d / 4), (w, .05, d / 4 - .004), cm.OAK2, b=.006, grain=0, gloss=.28) for k in range(4)]; g.box((0, .06, .02), (w - .1, .12, d - .14), 'rubber', DARK, b=.004, gloss=.25)
    for x in (-w / 2 + .42, w / 2 - .42):
        g.box((x, .49, .02), (.78, .74, d - .08), 'paint', (.30, .10, .045), b=.010, gloss=.42, snow=.5)
        for k in range(4): y = .20 + k * .185; plate(g, (x, y, -d / 2 + .062), .72, .165, t=.018, r=.02, tint=shade((.36, .12, .05), .04), gloss=.45, snow=.5); go.tube([(x - .10, y + .02, -d / 2 + .022), (x + .10, y + .02, -d / 2 + .022)], .008, 10, 'metal', STEEL, gloss=.6); [go.beam((x + e, y + .02, -d / 2 + .022), (x + e, y + .02, -d / 2 + .05), .012, .012, 'metal', STEEL, gloss=.55) for e in (-.10, .10)]; card(go, 'signs', f'tag{(k * 2 + (x > 0)) % 8}', (x + .24, y + .02, -d / 2 + .043), .075)
    # the board with the tools
    z = d / 2 + .02; plate(g, (0, hh + .62, z), w - .06, 1.12, t=.02, r=.03, tint=(.46, .44, .34), gloss=.35, snow=.3); [bolts(go, [(x, y, z - .0195) for x in np.arange(-w / 2 + .12, w / 2 - .1, .085)], r=.0045, h=.0006, tint=(.05, .05, .05)) for y in np.arange(hh + .14, hh + 1.15, .085)]
    for k in range(7):
        x = -w / 2 + .22 + k * .155; s = 1.55 - .11 * k
        with a.at((x, hh + .86, z - .034), ax=PI / 2, k=s): ls.wrench(a)
        go.beam((x, hh + .86 + .10 * s, z - .02), (x, hh + .86 + .10 * s, z - .055), .012, .008, 'metal', STEEL, gloss=.6)
    for k in range(6):
        x = .18 + k * .13; L = .20 + .025 * (k % 3); y = hh + 1.02; go.tube([(x, y, z - .045), (x, y - .10, z - .045)], [.017, .014], 12, 'plast', [(.55, .30, .03), (.10, .20, .45), (.50, .05, .03)][k % 3], gloss=.5); go.tube([(x, y - .10, z - .045), (x, y - .10 - L, z - .045)], .0045, 8, 'metal', STEEL, gloss=.75)
    go.box((.50, hh + .925, z - .035), (.82, .02, .05), 'metal', IRON, b=.003, gloss=.5)
    with a.at((.98, hh + .72, z - .05)): e = np.linspace(0, 2 * PI, 41); [go.tube(np.stack([(.12 + .008 * k) * np.cos(e), (.12 + .008 * k) * np.sin(e), 0 * e - .008 * (k % 3)], 1), .007, 7, 'rubber', CABLES[(k * 2) % 7], gloss=.35, caps=False) for k in range(5)]
    for k in range(5): x = -w / 2 + .30 + k * .24; go.box((x, hh + .27, z - .10), (.20, .115, .16), 'plast', [(.05, .13, .30), (.42, .12, .03)][k % 2], b=.008, gloss=.45); go.box((x, hh + .322, z - .10), (.176, .012, .136), 'plast', (.02, .02, .02), b=0); [go.tube([(x + q.uniform(-.07, .07), hh + .328, z - .10 + q.uniform(-.05, .05)), (x + q.uniform(-.07, .07), hh + .336, z - .10 + q.uniform(-.05, .05))], .010, 6, 'metal', [BRASS, STEEL][int(q.integers(2))], gloss=.6) for _ in range(14)]; card(go, 'signs', f'tag{k + 2}', (x, hh + .262, z - .181), .06)
    # a vise
    with a.at((-w / 2 + .34, hh, -d / 2 + .16)): V_ = (.06, .12, .20); g.box((0, .03, 0), (.15, .06, .17), 'paint', V_, b=.012, gloss=.45, snow=.5); g.box((0, .10, .05), (.13, .09, .06), 'paint', V_, b=.012, gloss=.45, snow=.5); g.box((0, .10, -.055), (.13, .09, .05), 'paint', V_, b=.012, gloss=.45, snow=.5); [go.box((0, .125, e), (.13, .04, .010), 'metal', STEEL, b=.001, gloss=.6) for e in (.015, -.025)]; go.tube([(0, .075, -.06), (0, .075, -.17)], .013, 12, 'metal', STEEL, gloss=.65); go.tube([(-.08, .10, -.16), (.08, .05, -.16)], .006, 8, 'metal', STEEL, gloss=.65)
    # and a lamp on a neck
    f = np.array([w / 2 - .20, hh, d / 2 - .12]); e = f + [-.34, .50, -.16]; go.tube([f, f + (0, .02, 0)], .06, 24, 'metal', IRON, gloss=.5); go.tube(curve([f + (0, .02, 0), f + (.04, .26, 0), f + (-.06, .50, -.04), e + (.05, .07, .02), e + (0, .045, 0)], .03), .010, 10, 'metal', BRASS, gloss=.65); go.lathe([(.075, -.03), (.078, -.03), (.034, .045), (.001, .05)], 26, 'paint', (.06, .16, .12), gloss=.6) if False else None
    with a.at(tuple(e)): go.lathe([(.088, -.040), (.090, -.040), (.038, .040), (.022, .056), (.001, .058)], 28, 'paint', (.05, .15, .11), gloss=.65); go.lathe([(.001, .030), (.034, .036), (.084, -.038)], 26, 'paint', (.72, .69, .58), gloss=.3); go.ball((0, -.010, 0), .026, 'plast', (1., .86, .62), 16, 10, emit=30.)
    light(a, tuple(e + (0, -.045, 0)), (1, 0, 0), (0, -1, 0), .13, .13, 700., (1., .80, .54), 150)
def easy(a, w, hh, d):
    """An old chair of green leather that somebody has brought down here, with a cushion and tape on one arm"""
    go = a.goods; L = (.085, .115, .070); [cm.stick(go, (x, .08, z), (.05, .16, .05), 1, cm.OAK2, b=.006) for x in (-w / 2 + .10, w / 2 - .10) for z in (-d / 2 + .10, d / 2 - .10)]; a.room.box((0, .22, 0), (w - .16, .13, d - .10), 'wood', cm.OAK2, b=.012, gloss=.3)
    cm.pad(go, (0, .27, -.05), (w - .28, .17, d - .24), tint=L, fat=.10, n=18, gloss=.42, folds=.005, k=5.); [cm.pad(go, (s * (w / 2 - .08), .20, -.02), (.16, .40, d - .10), tint=L, fat=.08, n=16, gloss=.42, folds=.005, k=4.5) for s in (-1, 1)]
    with a.at((0, .28, d / 2 - .14), ax=.17): cm.pad(go, (0, 0, 0), (w - .10, hh - .30, .19), tint=L, fat=.10, n=20, gloss=.42, folds=.006, k=5.)
    [strip(go, [(w / 2 - .165 + x, .606 - .012 * abs(x) * 20 * (abs(x) > .05), -.24 + z) for x in np.linspace(-.05, .15, 9)], (0, 1, 0), .05, layer='cloth', tint=(.42, .43, .41), gloss=.45, both=False, t=.001) for z in (0, .06)]
    with a.at((.04, .50, d / 2 - .29), ax=-1.15, ay=.1): cm.cushion(a, (0, 0, 0), .36, 5) if False else cm.pad(go, (0, -.05, 0), (.38, .11, .34), layer='knit', tint=(.50, .30, .08), k=3.6, fat=.12, n=16, gloss=.03, uv=1.); u_ = np.linspace(-1, 1, 21); strip(go, np.stack([u_ * .205, .098 - .085 * np.abs(u_) ** 4, 0 * u_], 1), np.stack([np.sign(u_) * np.abs(u_) ** 6 + 1e-4, 1 - np.abs(u_) ** 6, 0 * u_], 1), .035, tint=(.10, .13, .20), both=False)
def crate(a, w, hh, d):
    """A box for spare parts that has become a table, screwed to the floor"""
    for x in (-w / 2 - .012, w / 2 + .012): s_ = np.sign(x); a.goods.box((x, .035, 0), (.006, .07, .05), 'metal', IRON, b=.001, gloss=.5); a.goods.box((x + s_ * .03, .003, 0), (.06, .006, .05), 'metal', IRON, b=.001, gloss=.5)
    for y in (.09, .245, .40): [cm.wood(a.room, p, s, (.40, .27, .15), b=.004, grain=ax, gloss=.12, k=.12) for p, s, ax in (((0, y, -d / 2 + .012), (w, .13, .022), 0), ((0, y, d / 2 - .012), (w, .13, .022), 0), ((-w / 2 + .012, y, 0), (.022, .13, d - .05), 2), ((w / 2 - .012, y, 0), (.022, .13, d - .05), 2))]
    [cm.wood(a.room, (0, hh - .012, (k - 1) * d / 3), (w + .02, .024, d / 3 - .006), (.44, .30, .17), b=.004, grain=0, gloss=.14, k=.1) for k in range(3)]; card(a.ink, 'ink', 'k2', (0, .25, -d / 2 - .0005), .30, tint=(.06, .06, .065), gloss=.1)
    g = a.goods; cm.volumes(a, -.20, -.04, hh, -.02, 31, hh=(.17, .22), deep=.14, lean=False) if False else None
    with a.at((.13, hh, .09)): g.tube([(0, 0, 0), (0, .02, 0)], .065, 24, 'metal', BRASS, gloss=.6); g.tube([(0, .02, 0), (0, .25, 0)], .010, 10, 'metal', BRASS, gloss=.65); g.lathe([(.115, .20), (.075, .355)], 30, 'cloth', (.62, .42, .20), gloss=.1, emit=1.6); g.lathe([(.113, .201), (.073, .354)], 30, 'cloth', (.80, .60, .34), gloss=.1, emit=2.) if False else None; light(a, (0, .27, 0), (1, 0, 0), (0, 1, 0), .13, .13, 95., WARM, 175); light(a, (0, .24, 0), (1, 0, 0), (0, -1, 0), .16, .16, 120., WARM, 175)
def shelves(a, w, hh, d):
    """Against the wall of the shaft: tins, jars with screws, folders, and a model of a steam engine he has built out of what was left over"""
    g, go = a.room, a.goods; q = np.random.default_rng(2600); [cm.wood(g, (x, hh / 2, 0), (.03, hh, d), cm.OAK2, b=.004, grain=1, gloss=.25) for x in (-w / 2, 0, w / 2)]; ys = (.10, .50, .90, 1.30, hh - .015); [cm.wood(g, (0, y, 0), (w, .03, d), cm.OAK2, b=.004, grain=0, gloss=.25) for y in ys]; g.box((0, hh / 2, d / 2 - .01), (w, hh, .015), 'paint', MOSS, b=0, gloss=.3)
    for y in ys[:4]: cm.bar(a, (-w / 2 + .02, y + .10, -d / 2 + .02), (w / 2 - .02, y + .10, -d / 2 + .02), r=.007, off=.0)
    for y, x0, x1 in ((.115, .03, .72), (.915, -.72, -.03)): cm.volumes(a, x0, x1, y, -d / 2 + .06, int(y * 100), hh=(.20, .29), deep=.20)
    for k in range(6): x = -.66 + k * .115; r = .042; go.tube([(x, .515, -.04), (x, .515 + .13, -.04)], r, 20, 'plast', (.24, .26, .25), gloss=.92); go.tube([(x, .52, -.04), (x, .52 + q.uniform(.04, .10), -.04)], r * .94, 16, 'metal', [BRASS, STEEL, COPPER][k % 3], gloss=.4); go.tube([(x, .645, -.04), (x, .672, -.04)], r * .95, 20, 'paint', [(.45, .05, .03), (.10, .20, .45)][k % 2], gloss=.5)
    for k in range(3): x = .16 + k * .22; go.box((x, .515 + .075, 0), (.19, .15, .20), 'paint', [(.10, .22, .13), (.50, .34, .05), (.34, .33, .29)][k], b=.010, gloss=.5, snow=.6); card(go, 'signs', f'tag{k}', (x, .60, -.1005), .09)
    for k in range(4): x = .11 + k * .165; go.tube([(x, .915, 0), (x, .915 + .15 + .03 * (k % 2), 0)], .062, 22, 'metal' if k % 2 else 'paint', [(.46, .46, .45), (.42, .10, .04), (.50, .50, .48), (.07, .16, .30)][k], gloss=.55); go.tube([(x, 1.065 + .03 * (k % 2), 0), (x, 1.075 + .03 * (k % 2), 0)], .064, 22, 'metal', STEEL, gloss=.6)
    cm.volumes(a, -.72, -.30, 1.315, -d / 2 + .06, 78, hh=(.20, .30), deep=.20); go.tube([(-.16, 1.315, -.02), (-.16, 1.475, -.02)], .070, 22, 'paint', (.07, .16, .30), gloss=.5); go.tube([(-.16, 1.475, -.02), (-.16, 1.487, -.02)], .072, 22, 'metal', STEEL, gloss=.6)
    cm.volumes(a, .06, .40, 1.315, -d / 2 + .06, 77, hh=(.18, .27), deep=.19)
def boiler(a, w, hh, d):
    """A tall vessel of copper that takes the heat out of the ring: bands of brass, a round window with water in it, pipes at its head and its foot"""
    g, go = a.room, a.goods; r = w / 2 - .02; prof = [(.001, .16), (r * .80, .17), (r * .97, .24), (r, .34), (r, 2.26), (r * .95, 2.40), (r * .74, 2.52), (r * .40, 2.58), (.001, 2.60)]; go.lathe(prof, 48, 'metal', (.50, .215, .095), gloss=.62); g.tube([(0, 0, 0), (0, .17, 0)], [r * .92, r * .80], 32, 'paint', MOSS, gloss=.4)
    for y in (.38, .98, 1.60, 2.22): go.lathe([(r + .001, y - .035), (r + .010, y - .035), (r + .010, y + .035), (r + .001, y + .035)], 48, 'metal', BRASS, gloss=.72, hard=(1, 2)); bolts(go, [(math.sin(b) * (r + .010), y, math.cos(b) * (r + .010)) for b in ()] or [(0, y, -r - .010)], r=.012, h=.008, tint=(.6, .44, .2))
    for b in np.linspace(0, 2 * PI, 25)[:-1]:
        with a.at((0, 0, 0), ay=b): bolts(go, [(0, y, -r - .010) for y in (.38, .98, 1.60, 2.22)], r=.009, h=.006, tint=(.62, .45, .20))
    t = np.linspace(0, 2 * PI, 37); y = 1.30; go.tube([(0, y, -r + .03), (0, y, -r - .035)], .115, 32, 'metal', BRASS, gloss=.7); go.tube([(0, y, -r - .034), (0, y, -r - .040)], .086, 28, 'plast', (.05, .16, .15), gloss=.95); go.tube(np.stack([.098 * np.cos(t), y + .098 * np.sin(t), 0 * t - r - .040], 1), .014, 10, 'metal', BRASS, gloss=.75, caps=False); dial(a, (0, 1.80, -r - .005), .075, .42 + .1 * math.sin(a.M[-1][0, 3] * 9), 8); card(go, 'signs', 'caution', (.0, .72, -r - .002), .20)
    go.tube(curve([(0, 2.58, 0), (0, 2.68, 0), (.0, 2.72, .15), (0, 2.72, .55), (0, 2.72, .95)], .05), .055, 16, 'metal', COPPER, gloss=.6); go.tube(curve([(r * .6, .30, r * .5), (r * 1.1, .30, r * .9), (r * 1.2, .24, 1.0), (r * 1.2, .24, 1.9)], .06), .04, 14, 'metal', (.44, .45, .44), gloss=.6); valve(go, (r * .74, .52, -r * .74), .075, RED, (.7, 0, -.7)); go.tube(curve([(r * .74, .52, -r * .74), (r * .60, .52, -r * .60)], .05), .02, 10, 'metal', BRASS, gloss=.6)
MAKE = dict(boiler=boiler, stand=stand, step=step, bundle=bundle, workbench=workbench, easy=easy, crate=crate, shelves=shelves)
def things(a):
    for o in PLAN['things']:
        i, d_, x_ = o['on']; b = i * T30; c = (math.sin(b) * d_ + math.cos(b) * x_, Y, math.cos(b) * d_ - math.sin(b) * x_)
        with a.at(c, ay=b + math.radians(o.get('turn', 0))): n = len(a.goods.parts); MAKE[o['k']](a, *o['size']); print('  ', o['k'], sum(len(q[3]) for q in a.goods.parts[n:]))
    with a.side(-1, Y):
        with a.at((0, 0, 0)): pass
    with a.side(2, Y), a.at((0, 0, OUT), ay=PI): F.hooks(a, (0, 1.42, .0))
    with a.side(1, Y): cm.rug(a, (.95, 0, 5.75), 1.25)
    with a.side(1, Y), a.at((0, 0, OUT), ay=PI): cm.framed(a, 'psea', (-.52, 1.72, -.012), .42)
def lamps(a):
    for i, z, x, e in ((0, 6.3, 0, 250.), (1, 6.9, .1, 200.), (-1, 6.9, -.1, 215.), (2, 6.6, .1, 215.), (-2, 6.6, -.1, 215.)):
        with a.side(i, Y): lamp(a, (x, H - .13, z), 1.1, e, WARM, w=.13, spread=160)
    for t in (-60, -40, -20, 20, 40, 60):  # small ones under the ring, along the floor behind it, and what comes back from the hull
        T = t * DEG; c = (math.sin(T) * 11.95, Y + 2.60, math.cos(T) * 11.95); light(a, c, (math.cos(T), 0, -math.sin(T)), (-math.sin(T) * .2, -1, -math.cos(T) * .2), 1.2, .12, 60., (1., .62, .30), 170); c = (math.sin(T) * 10.2, Y + .05, math.cos(T) * 10.2); light(a, c, (math.cos(T), 0, -math.sin(T)), (math.sin(T) * .3, 1, math.cos(T) * .3), 1.0, .10, 26., (1., .55, .25), 170)
    with a.side(0, Y): light(a, (0, YC - .06, D - R0 - .12), (1, 0, 0), (0, -.1, -1), .5, .5, 7., (.62, .72, 1.), 170); light(a, (0, 1.15, OUT + .12), (0, 1, 0), (0, 0, 1), 1.7, 1.1, 4., (1., .98, .90), 165)

def lever(a):
    """The lever, round the bolt it turns on. It stands upright here"""
    g = a.goods; g.tube([(-.030, 0, 0), (.030, 0, 0)], .020, 18, 'metal', BRASS, gloss=.7); g.beam((0, -.02, 0), (0, .30, 0), .020, .034, 'metal', (.50, .50, .485), b=.005, gloss=.7); g.tube([(0, .28, 0), (0, .335, 0)], .013, 14, 'metal', BRASS, gloss=.7); g.ball((0, .375, 0), .050, 'plast', (.50, .035, .020), 28, 18, gloss=.80); g.beam((0, .05, -.030), (0, .27, -.036), .010, .008, 'metal', BRASS, b=.002, gloss=.65); g.beam((0, .27, -.036), (0, .30, -.075), .012, .010, 'metal', BRASS, b=.002, gloss=.65)
def steam(a):
    """The little steam engine he has built out of what was left over, on a board that is screwed to the workbench. Its wheel is a piece of its own, at (.15, .105, -.06)"""
    go = a.goods; go.box((0, .015, 0), (.42, .03, .18), 'wood', cm.OAK, b=.005, gloss=.4); go.tube([(-.13, .10, 0), (.05, .10, 0)], .052, 24, 'metal', BRASS, gloss=.78); go.tube([(-.10, .145, 0), (-.10, .235, 0)], [.016, .020], 16, 'metal', (.06, .06, .065), gloss=.5); go.tube([(.0, .15, 0), (.0, .175, 0)], .015, 14, 'metal', COPPER, gloss=.7); go.tube([(.035, .15, 0), (.035, .195, 0)], .007, 10, 'metal', BRASS, gloss=.8); go.ball((.035, .20, 0), .011, 'metal', BRASS, 14, 10, gloss=.8); [go.box((x, .05, 0), (.02, .06, .08), 'metal', IRON, b=.002, gloss=.5) for x in (-.09, .02)]; [go.beam((.15, .03, z), (.15, .105, z), .018, .012, 'metal', IRON, gloss=.5) for z in (-.035, .045)]; bolts(go, [(x, .030, z) for x in (-.19, .19) for z in (-.07, .07)], n=(0, 1, 0), r=.008, h=.005)
def steamwheel(a):
    go = a.goods; e = np.linspace(0, 2 * PI, 41); go.tube(np.stack([.070 * np.cos(e), .070 * np.sin(e), 0 * e], 1), .008, 10, 'paint', RED, gloss=.6, caps=False); [go.beam((-.068 * math.cos(b), -.068 * math.sin(b), 0), (.068 * math.cos(b), .068 * math.sin(b), 0), .007, .005, 'paint', RED, gloss=.6) for b in (0, .785, 1.571, 2.356)]; go.tube([(0, 0, -.015), (0, 0, .11)], .007, 12, 'metal', STEEL, gloss=.7); go.tube([(0, 0, -.012), (0, 0, .012)], .014, 14, 'metal', BRASS, gloss=.7)
def bignut(a): g = a.goods; t = np.linspace(0, 2 * PI, 7)[:-1]; P_ = [(.040 * math.cos(b), .040 * math.sin(b)) for b in t]; g.prism(P_, -.016, .016, 'metal', (.50, .50, .485), bottom=True, gloss=.68); g.tube([(0, -.0165, 0), (0, .0165, 0)], .021, 20, 'metal', (.05, .05, .05), gloss=.3)
def bolt(a): g = a.goods; t = np.linspace(0, 2 * PI, 7)[:-1]; g.prism([(.030 * math.cos(b), .030 * math.sin(b)) for b in t], -.062, -.040, 'metal', (.50, .50, .485), bottom=True, gloss=.68); g.tube([(0, -.041, 0), (0, .058, 0)], .015, 16, 'metal', (.46, .46, .45), gloss=.6); [g.tube([(0, z, 0), (0, z + .003, 0)], .0165, 14, 'metal', (.52, .52, .50), gloss=.7) for z in np.arange(0, .055, .007)]
def toothed(a): ls.gear(a.goods, .052, 16, .014, .012, (.50, .50, .485))
def needle(a): g = a.goods; g.box((0, .03, 0), (.007, .085, .002), 'plast', (.42, .05, .03), b=0)

def all_(a):
    cm.NOW[:] = [a]; n = lambda: sum(len(q[3]) for q in a.goods.parts); m = 0
    for f in (room, ring, things, lamps): f(a); print(f.__name__, n() - m); m = n()
    with a.at((0, Y, 0)): h.intercom(a)
if __name__ == '__main__':
    W = sys.argv[1]; t = time.time(); C = json.load(open(W + '/../tex/pack/cells.json')); kit.CELL.update(C); kit.CELL['dirt']['line'] = [.375, .94, .02, .02]; A_ = kit.Area('engines'); all_(A_); G = {g.name: g.done() for g in (A_.room, A_.goods, A_.ink, A_.lens)}; G = {k: v for k, v in G.items() if v}; free = {}; n = len(kit.LIGHTS)
    for k, f in dict(lever=lever, steam=steam, steamwheel=steamwheel, bignut=bignut, bolt=bolt, toothed=toothed).items(): b = kit.Area(k); f(b); free['loose_' + k] = b.goods.done()
    for d in [*G.values(), *free.values()]: p, T = d['p'], d['tri']; f = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]]); b = (f * d['n'][T].sum(1)).sum(1) < 0; T[b] = T[b][:, ::-1]; d['tri'] = T[np.linalg.norm(f, axis=1) > 1e-10]
    for k, d in G.items(): print(k, len(d['p']), 'corners', len(d['tri']), 'triangles')
    zones = [dict(y=(Y + .05, Y + H - .08), r=(OUT + .05, HULL + .05), a=PI * 5 / 12), dict(y=(Y, Y + 2.1), r=(3.3, 3.9), a=.2)]; grid = [dict(o=[-13.0, Y + .12, -.3], s=[.5, .4, .5], n=[53, 9, 28])]
    pickle.dump(dict(G=G, free=free, size=dict(room_engines=2048), zones=zones, grid=grid, lights=kit.LIGHTS[:n], spots=[], own=[], grids=['engines'], files=['engines']), open(W + '/world.pkl', 'wb'), -1); print(n, 'lamps', round(time.time() - t), 's')
