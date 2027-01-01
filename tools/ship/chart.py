"""The map that Matti draws, and the nebula on it: python chart.py [out] [-l: only a look, as jpg]. Writes chart.avif (the sheet), island.png (the line round the cat: how strong it is in red, in green when it is drawn, from 0 to 1, and in blue the wash of color) and chart.json (the size of the sheet and the way of the pencil) into src/levels/ship/data.
All places are in millimeters from the upper left corner, as whoever reads it sees it. What is on it is part of the case (MYSTERY.md): the way of the ship, a thin line to a small world without a name, the dish, and a note beside it."""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); ARG = [a for a in sys.argv[1:] if a[0] != '-']; OUT = ARG[0] if ARG else HERE + '/../../src/levels/ship/data'; W, H, K, S = 1240, 880, 2.2, 2; Z = K * S; q = np.random.default_rng(11); TAU = 2 * math.pi
BOLD = 1.75  # drawn for somebody who looks at it from two steps away
INK, PEN, PALE, RED = (24, 36, 70), (52, 50, 50), (140, 168, 192), (176, 34, 22); FONT = lambda s, f='segoepr.ttf': ImageFont.truetype('C:/Windows/Fonts/' + f, round(s * Z))
# The cat as she lies there, seen from above, round the place where she stands (CAT): traced from her own shape in the game, and the ears are drawn as one draws ears
CAT = (715, 240)
ROUND = [(-28, 377), (-33, 368), (-43, 361), (-143, 354), (-170, 342), (-204, 331), (-240, 304), (-256, 288), (-282, 247), (-292, 198), (-291, 183), (-276, 152), (-267, 145), (-259, 146), (-242, 157), (-225, 164), (-197, 165), (-188, 163), (-158, 151), (-61, 92), (-47, 87), (-9, 99), (16, 103), (65, 142), (84, 150), (115, 157), (135, 165), (145, 172), (197, 242), (197, 248), (191, 254), (162, 273), (159, 278), (160, 288), (167, 294), (206, 311), (220, 330), (242, 347), (248, 367), (253, 376), (259, 381), (270, 385), (301, 386), (311, 383), (324, 383), (339, 386), (367, 386), (376, 384), (389, 375), (397, 360), (398, 344), (393, 332), (384, 321), (385, 312), (394, 300), (434, 276), (441, 268), (441, 260), (437, 254), (391, 224), (384, 217), (359, 175), (333, 142), (298, 77), (296, 65), (299, 54), (299, 41), (294, 29), (279, 17), (260, 8), (231, -32), (212, -50), (192, -63), (116, -90), (106, -95), (91, -108), (80, -112), (64, -112), (38, -120), (-1, -125), (-86, -123), (-106, -134), (-130, -135), (-150, -127), (-177, -107), (-223, -82), (-274, -49), (-302, -24), (-317, -3), (-326, 20), (-343, 107), (-355, 149), (-359, 183), (-358, 226), (-346, 267), (-324, 311), (-277, 360), (-254, 377), (-190, 408), (-119, 421), (-97, 421), (-52, 416), (-42, 412), (-32, 403), (-27, 390)]
WORLD = (694, 292)  # inside the island, near the bay

def smooth_(P, n=16):
    P = np.array(P, float); Q = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; o = []
    for i in range(1, len(Q) - 2): t = np.linspace(0, 1, n, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(o + [P[-1:]])
def even(P, step):
    P = np.asarray(P, float); s = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; n = max(2, int(round(s[-1] / step)) + 1); u = np.linspace(0, s[-1], n); return np.stack([np.interp(u, s, P[:, k]) for k in (0, 1)], 1)
def noise(w, h, cell, seed): r = np.random.default_rng(seed); return np.asarray(Image.fromarray(r.standard_normal((max(2, int(h / cell)), max(2, int(w / cell)))).astype(np.float32)).resize((w, h), Image.BICUBIC))

class Sheet:
    """Ink and pencil on layers of their own, because a pencil lets the paper through"""
    def __init__(self): self.w, self.h = round(W * Z), round(H * Z); self.l = {}
    def on(self, col): return self.l.setdefault(col, (lambda i: (i, ImageDraw.Draw(i)))(Image.new('L', (self.w, self.h), 0)))[1]
    def line(self, P, w=.5, col=INK, a=255, hand=.0): P = even(P, 3) if hand else np.asarray(P, float); P = P + (np.stack([np.convolve(q.normal(0, 1, len(P) + 8), np.ones(9) / 9, 'valid') for _ in (0, 1)], 1) * hand if hand else 0); self.on(col).line([tuple(p * Z) for p in P], fill=a, width=max(1, round(w * BOLD * Z)), joint='curve')
    def dash(self, P, on=5., off=4., **k): P = even(P, .5); s = np.arange(len(P)) * .5 % (on + off) < on; i = 0; [self.line(P[a:b], **k) for a, b in runs(s) if b - a > 2]
    def ring(self, c, r, w=.5, col=INK, a=255, a0=0, a1=360, hand=0.): t = np.radians(np.linspace(a0, a1, max(12, int(r * 3)))); self.line(np.stack([c[0] + r * np.cos(t), c[1] + r * np.sin(t)], 1), w, col, a, hand)
    def dot(self, c, r, col=INK, a=255): self.on(col).ellipse([(c[0] - r) * Z, (c[1] - r) * Z, (c[0] + r) * Z, (c[1] + r) * Z], fill=a)
    def poly(self, P, col=INK, a=255): self.on(col).polygon([tuple(np.asarray(p) * Z) for p in P], fill=a)
    def say(self, t, x, y, s=8, col=INK, a=235, turn=0., f='segoepr.ttf', mid=False):
        F = FONT(s, f); b = F.getbbox(t); i = Image.new('L', (b[2] + 20, b[3] + 20), 0); ImageDraw.Draw(i).text((10, 10), t, font=F, fill=a); i = i.rotate(turn, expand=True, resample=Image.BICUBIC); L = self.l.setdefault(col, (lambda i: (i, ImageDraw.Draw(i)))(Image.new('L', (self.w, self.h), 0)))[0]; at = (round(x * Z) - (i.width // 2 if mid else 10), round(y * Z) - (i.height // 2 if mid else 10)); L.paste(255, at, i)
def runs(s): e = np.flatnonzero(np.diff(np.r_[0, s.astype(int), 0])); return list(zip(e[::2], e[1::2]))

# Where something is written or drawn there are no stars and no ice
KEEP = [(118, 200, 235, 450), (236, 190, 378, 264), (500, 818, 772, 862), (1140, 776, 1200, 846), (28, 36, 100, 120), (676, 270, 850, 320), (792, 440, 920, 486), (128, 445, 172, 480)]
free = lambda p, r=0: not any(a - r < p[0] < c + r and b - r < p[1] < d + r for a, b, c, d in KEEP)

def chart():
    s = Sheet(); ship = np.array([150., 322.])
    # A net of circles and rays round the ship
    for r in range(120, 1300, 120): s.ring(ship, r, .55, PALE, 210)
    for a in range(0, 360, 15): t = math.radians(a); d = np.array([math.cos(t), math.sin(t)]); s.line([ship + d * (120 if a % 45 else 40), ship + d * 1400], .45, PALE, 170)
    s.ring(ship, 60, .3, PALE, 170)
    # The two ways, that of the ship and the thin one. Then the stars beside them: the bright ones with a ring, and a number that nobody needs
    sun = np.array([1168., 806.]); way = smooth_([sun, (1040, 790), (860, 800), (640, 786), (440, 792), (300, 770), (205, 700), (160, 590), (150, 470)], 40); fly = smooth_([(181, 384), (214, 370), (229, 330), (229, 290), (225, 240), (232, 176), (300, 106), (460, 66), (700, 56), (930, 74), (1090, 134), (1178, 260), (1199, 430), (1186, 590), (1120, 690), (990, 718), (850, 680), (742, 560), (690, 420), WORLD + np.array([-3, 12])], 24); ways = np.r_[way, fly]
    for i in range(210):
        p = q.uniform([18, 18], [W - 18, H - 18]); r = .8 + 2.0 * q.random() ** 5
        if not free(p, 4) or np.hypot(*(ways - p).T).min() < 13 or r > 1.7 and not free(p + (9, 0), 9): continue
        s.dot(p, r, INK, 235)
        if r > 1.7: s.ring(p, r + 2.2, .4); s.say(str(q.integers(100, 999)), p[0] + r + 4, p[1] - 5.6, 5.6, a=200)
    # A field of ice that drifts about in front of the small world: crumbs, and lumps with edges. It must not look like a lake, so there is no blue and no shore. The thin line goes round it
    for _ in range(1100): p = np.array([742, 318]) + q.normal(0, 1, 2) * [150, 74]; abs(p[0] - 742) < 340 and p[1] < 545 and p[1] > 126 and free(p, 1) and s.dot(p, q.uniform(.4, 1.), INK, 215)
    lumps = []
    for k in range(900):
        c = np.array([742, 318]) + q.normal(0, 1, 2) * [150, 74]; z = 15 * .965 ** len(lumps) + 2.4
        if len(lumps) > 62 or not free(c, z + 3) or not (132 < c[1] < 535 and abs(c[0] - 742) < 330) or any(np.hypot(*(c - o)) < (z + y) * 1.25 for o, y in lumps) or np.hypot(*(ways - c).T).min() < z + 7: continue
        lumps.append((c, z)); n = q.integers(6, 9); t = (np.arange(n) + q.uniform(-.28, .28, n)) * TAU / n; r = z * q.uniform(.72, 1.06, n); P = np.stack([c[0] + r * np.cos(t) * 1.25, c[1] + r * np.sin(t)], 1); s.poly(P, (244, 240, 228)); s.line(np.r_[P, P[:1]], .45); e = c + q.normal(0, .16, 2) * z; [s.line([P[j], e], .35) for j in (0, 2, 4)]; [s.line([P[2] + (e - P[2]) * u, P[3] + (e - P[3]) * u], .25) for u in (.2, .4, .6)]
    s.say('drifting ice', 806, 450, 14, turn=-9)
    # The way of the ship: it begins at the small sun, and every tick is a year
    s.line(way[14:], 2.5, INK, 255, hand=.25); L = np.r_[0, np.cumsum(np.hypot(*np.diff(way, axis=0).T))]
    for k in range(1, 12):
        i = np.searchsorted(L, L[-1] * k / 11.0 - 1); d = way[min(i, len(way) - 1)] - way[i - 6]; d = np.array([-d[1], d[0]]) / np.hypot(*d); p = way[min(i, len(way) - 1)]; s.line([p - d * 7.5, p + d * 7.5], 1.6); s.say(str(k), *(p - d * 19), 13, a=255, mid=True)
        if k == 2: c = p + d * 18; s.poly([c + np.array([math.sin(j * TAU / 10), -math.cos(j * TAU / 10)]) * (9 if j % 2 == 0 else 3.8) for j in range(10)], RED, 230)
    s.poly([(150, 452), (142, 471), (158, 471)]); s.dot(sun, 5.4, (206, 140, 30), 255); s.ring(sun, 5.4, .5); [s.line([sun + np.array([math.cos(t), math.sin(t)]) * 7.2, sun + np.array([math.cos(t), math.sin(t)]) * 11.5], .7) for t in np.arange(8) * TAU / 8]
    s.ring(sun, 16.5, .75, PEN, 210, -20, 372, hand=1.1); s.ring(sun, 17.6, .6, PEN, 150, 30, 300, hand=1.4); s.say('home', sun[0] - 12, sun[1] + 17, 13)
    # Where the ship is going: thirteen days, thirteen dots
    big = np.array([64., 66.]); go = smooth_([(150, 196), (142, 158), (112, 116), big + (15, 15)], 20); s.dot(big, 13, (222, 180, 110), 255); [s.dot(p, 1.9) for p in even(go, np.hypot(*np.diff(go, axis=0).T).sum() / 13)[1:14]]; s.ring(big, 13, .8); t = np.linspace(0, TAU, 80); [s.line(np.stack([big[0] + r * np.cos(t), big[1] + r * .30 * np.sin(t) + .22 * r * np.cos(t)], 1)[13:69], .55) for r in (20, 23, 25)]; [s.line([big + (-11 + k * 3.4, 5 + .3 * k), big + (-8 + k * 3.4, 11 - abs(k - 2.5))], .35) for k in range(6)]; s.say('13 days', 32, 98, 13)
    # The ship herself, much too large. The dish is on her outer side, and it looks the wrong way
    x0, y0, y1, r = ship[0], 212, 430, 25; s.poly([(x0 - r, y0 + 24), (x0 - r + 7, y0 + 5), (x0, y0), (x0 + r - 7, y0 + 5), (x0 + r, y0 + 24), (x0 + r, y1), (x0 - r, y1)], (205, 214, 222)); s.line([(x0 - r, y1), (x0 - r, y0 + 24), (x0 - r + 7, y0 + 5), (x0, y0), (x0 + r - 7, y0 + 5), (x0 + r, y0 + 24), (x0 + r, y1), (x0 - r, y1)], 1.5, hand=.12)
    for k, y in enumerate((430, 407.7, 360.6, 338, 316, 293.6, 246.5)): s.line([(x0 - r, y), (x0 + r, y)], .5, hand=.1); s.say(str(k + 1), x0 - r + 2.5, y - 12.2, 6.4, a=200)
    [s.line([(x0 + e * 12 - 6, y1), (x0 + e * 12 - 8.5, y1 + 14), (x0 + e * 12 + 8.5, y1 + 14), (x0 + e * 12 + 6, y1)], .7) for e in (-1, 1)]; s.ring((x0 + 8, 306), 5, .7); s.line([(x0 - 12, 228), (x0 + 12, 228), (x0 + 9, 219), (x0 - 9, 219), (x0 - 12, 228)], .6); s.line([(x0 + r, 372), (x0 + r + 5, 372), (x0 + r + 5, 396), (x0 + r, 396)], .8); [s.line([(x0 + r, y), (x0 + r + 2.4, y)], .4) for y in range(262, 290, 6)]
    m = np.array([x0 + r + 21., 244.]); s.line([(x0 + r, 260), (x0 + r + 13, 255), m], 1.1); s.line([(x0 + r, 249), (x0 + r + 13, 255)], .6); t = np.linspace(-1.12, 1.12, 24); ax = np.array([-.42, -.908]); up = np.array([.908, -.42]); D = np.stack([m + ax * (-2 + 15 * (1 - math.cos(u)) * 1.2) + up * 19 * math.sin(u) for u in t]); s.poly(D, (222, 180, 110)); s.line(D, 1.7); s.line([D[0], D[-1]], .7); [s.line([m + ax * -1 + up * k * 9, m + ax * 15], .45) for k in (-1, 0, 1)]; s.dot(m + ax * 15, 1.6)
    s.line([m + ax * 20, m + ax * 46], .55, PEN, 210, hand=.3); e = m + ax * 46; [s.line([e, e - ax * 6 + up * k * 3.2], .55, PEN, 210) for k in (-1, 1)]
    # What he has written beside it, in pencil and very small
    for k, t in enumerate(('Take a look at the satellite', 'dish. It points the wrong way.', 'Emil says that is how it has', 'to be.')): s.say(t, 240 - k * .3, 191 + k * 14.4, 10.2, PEN, 250, turn=1.2)
    # The thin line: from the hatch of the hold up past the dish, round the ice, and to the small world
    s.dash(fly, 11, 5, w=1.35, col=RED, a=250); d = fly[-1] - fly[-9]; d /= np.hypot(*d); n = np.array([-d[1], d[0]]); [s.line([fly[-1], fly[-1] - d * 7 + n * k * 4.5], 1.3, RED, 250) for k in (-1, 1)]
    w = np.array(WORLD, float); s.dot(w, 6, (222, 180, 110)); s.ring(w, 6, 1.1, INK); s.ring(w, 9.4, .7, RED, 230, hand=.3); [s.line([w + (k * 1.9 - 3, -3.4 + abs(k) * .4), w + (k * 1.9 - 1, 3.4 - abs(k) * .4)], .3) for k in range(-1, 3)]
    for k, (dx, dy) in enumerate([(-15, -9), (-17, 2), (-12, 13), (14, -13)]): p = w + (dx, dy); s.line([p - 1.9, p + 1.9], .45, PEN); s.line([p + (-1.9, 1.9), p + (1.9, -1.9)], .45, PEN)
    s.say('measured four times.', w[0] + 15, w[1] - 14, 10.2, PEN, 250); s.say('It is there every time.', w[0] + 15, w[1] + .5, 10.2, PEN, 250)
    s.say('What can be seen from here', 505, 820, 19); s.line([(505, 850), (764, 851)], .5, hand=.4); s.line([(22, 22), (W - 22, 22), (W - 22, H - 22), (22, H - 22), (22, 22)], .8); s.line([(26, 26), (W - 26, 26), (W - 26, H - 26), (26, H - 26), (26, 26)], .3)
    # All of it on paper that has been rolled up a hundred times
    w_, h_ = round(W * K), round(H * K); base = np.ones((h_, w_, 3), np.float32) * np.array([238, 231, 212]); n1, n2 = noise(w_, h_, 240, 1), noise(w_, h_, 5, 2); base += (n1 * 3.2 + n2 * 1.8)[..., None] * [1, 1, 1.15]; y = np.arange(h_) / K; x = np.arange(w_) / K; edge = np.minimum(np.minimum(x[None], W - x[None]), np.minimum(y[:, None], H - y[:, None])); base -= (np.exp(-edge / 9) * (13 + 5 * n1))[..., None] * [.8, 1, 1.4]
    base -= sum(np.exp(-((y - c + 2.5 * n1[:, :1].T.mean()) / 1.1) ** 2) * a for c, a in ((172, 5), (341, 7), (517, 4), (700, 6)))[:, None, None] * [1, 1, 1.1]
    # Washes of water color: the ice, the dark round it, the planet and the sun at home
    X, Y = np.meshgrid(x, y); n3 = noise(w_, h_, 90, 8)
    for (cx, cy, rx, ry), tint, a in (((620, 440, 900, 560), (200, 212, 212), .34), ((742, 318, 350, 190), (214, 211, 206), .0), ((64, 66, 74, 60), (236, 206, 150), .55), ((1168, 806, 90, 70), (240, 206, 128), .7)): u = np.hypot((X - cx) / rx, (Y - cy) / ry) + n3 * .07; k = np.clip((1 - u) / .10, 0, 1); k = k * k * (3 - 2 * k) * a * (.86 + .14 * np.clip(1 - np.abs(u - .93) / .06, 0, 1) + .05 * n1); base = base * (1 - k[..., None]) + np.array(tint) * k[..., None]
    d = np.hypot(X - 330, Y - 716); base -= (np.exp(-((d - 39) / 1.5) ** 2) * (10 + 6 * n1) + np.exp(-(np.maximum(0, d - 38) / 4) ** 2) * (d < 40) * 2.5)[..., None].clip(0) * [.5, .9, 1.5]  # where a mug stood
    grain = np.clip(.80 + .22 * noise(w_, h_, 1.3, 5), 0, 1)
    for col, (img, _) in sorted(s.l.items(), key=lambda k: 0 if k[0] == PALE else 1 if k[0][0] > 200 else 2):
        a = np.asarray(img.resize((w_, h_), Image.LANCZOS), np.float32)[..., None] / 255; a = a * (grain[..., None] if col == PEN else 1) * (.95 if col[0] < 200 else .9); c = np.array(col if col[0] < 240 else (228, 230, 222), np.float32); base = base * (1 - a) + c * a
    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))

def island():
    """The line round the cat. It is a map of stars, so what has an outline on it is a nebula: fine dots, closer together toward the line and fading away outside of it, and a wash of color in clouds"""
    P = even(np.r_[ROUND, ROUND[:1]], 1.5) + CAT; n = len(P); m = n - 1; E = np.stack([np.convolve(np.r_[P[:m, k][-6:], P[:m, k], P[:m, k][:6]], np.hanning(9) / np.hanning(9).sum(), 'same')[6:-6] for k in (0, 1)], 1); lo, hi = np.floor(E.min(0) - 26), np.ceil(E.max(0) + 26); k_ = 2.0; w, h = (int(v) for v in np.round((hi - lo) * k_)); q2 = np.random.default_rng(4)
    j = E + np.stack([np.convolve(q2.normal(0, 1, m + 12), np.ones(13) / 13, 'valid') for _ in (0, 1)], 1)[:m] * .9; i = Image.new('L', (w * 3, h * 3), 0); d = ImageDraw.Draw(i); d.line([tuple((p - lo) * k_ * 3) for p in np.r_[j, j[:4]]], fill=255, width=round(4.8 * k_ * 3), joint='curve'); line = np.asarray(i.resize((w, h), Image.LANCZOS), np.float32) / 255
    fill = Image.new('L', (w, h), 0); ImageDraw.Draw(fill).polygon([tuple((p - lo) * k_) for p in E], fill=255); inside = np.asarray(fill) > 127
    yy, xx = np.mgrid[0:h, 0:w]; best = np.full((h, w), 1e9, np.float32); arg = np.zeros((h, w), np.float32)
    for a in range(0, m, 2): dd = np.hypot(xx / k_ + lo[0] - E[a, 0], yy / k_ + lo[1] - E[a, 1]).astype(np.float32); g = dd < best; best[g] = dd[g]; arg[g] = a / m
    wob = noise(w, h, 60, 9); cl = np.clip(.5 + .30 * noise(w, h, 90, 11) + .22 * noise(w, h, 34, 12), 0, 1); dens = np.where(inside, .25 + .75 * np.exp(-best / 26), .8 * np.exp(-(best / 11) ** 2)) * (.25 + .95 * cl); q3 = np.random.default_rng(7); dots = Image.new('L', (w * 3, h * 3), 0); dd_ = ImageDraw.Draw(dots)
    for _ in range(15000):
        x_, y_ = q3.uniform(0, w - 1), q3.uniform(0, h - 1)
        if q3.random() < dens[int(y_), int(x_)] * .62: r_ = q3.uniform(.45, 1.05) * k_ * 1.5; dd_.ellipse([x_ * 3 - r_, y_ * 3 - r_, x_ * 3 + r_, y_ * 3 + r_], fill=int(q3.uniform(140, 235)))
    water = np.asarray(dots.resize((w, h), Image.LANCZOS), np.float32) / 255; rim = np.clip(np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy)) / 22., 0, 1); B = np.where(inside, .55 + .45 * np.exp(-best / 30), np.exp(-(best / 15) ** 2)) * (.30 + .85 * cl) * rim; grain = np.clip(.78 + .25 * noise(w, h, 1.2, 6), 0, 1); R = np.clip(np.maximum(line, water) * grain, 0, 1); G = np.where(best > 4.8, .86 + .14 * arg, .85 * arg)
    return Image.fromarray(np.stack([R * 255, G * 255, B * 255], -1).clip(0, 255).astype(np.uint8)), dict(size=[W / 1000, H / 1000], cat=[c / 1000 for c in CAT], isle=[round(float(v) / 1000, 4) for v in (*lo, *(hi - lo))], way=[[round(float(v) / 1000, 4) for v in p] for p in even(np.r_[E, E[:1]], 12)])

c = chart(); i, how = island()
if '-l' in sys.argv:
    c.convert('RGB').save(OUT + '/chart.jpg', quality=93); o = c.copy(); a = np.asarray(o, np.float32); x, y, w, h = how['isle']; b = np.asarray(i.resize((round(w * 1000 * K), round(h * 1000 * K)), Image.BILINEAR), np.float32) / 255; X, Y = round(x * 1000 * K), round(y * 1000 * K); k = b[..., :1] * .85; a = a.copy(); p = a[Y:Y + b.shape[0], X:X + b.shape[1]]; p[:] = p * (1 - b[..., 2:] * (1 - np.array([.83, .73, .87]))) * (1 - k) + np.array([52, 50, 50]) * k; Image.fromarray(a.astype(np.uint8)).save(OUT + '/island.jpg', quality=93)
else:
    c.save(OUT + '/chart.avif', quality=58, speed=6, subsampling='4:2:0'); i.save(OUT + '/island.png', optimize=True); json.dump(how, open(OUT + '/../chart.json', 'w'), separators=(',', ':')); print({n: os.path.getsize(OUT + '/' + n) // 1024 for n in ('chart.avif', 'island.png')}, 'kB')
