# Pictures of what is sold at the stalls, 16 to a layer, for paint.py: icing on gingerbread, labels, rind and paste of cheese, knitted bands, woven rugs, painted toys, a menu in chalk.
import math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
S = 1024; y, x = np.mgrid[0:S, 0:S] / S * 2 - 1
def cloud(f, seed, o=5):
    """Soft patches, 0..1"""
    r = np.random.default_rng(seed); a = 0; w = 1; t = 0
    for _ in range(o): n = max(2, int(f)); g = Image.fromarray(np.float32(r.random((n, n)))).resize((S, S), Image.BICUBIC); a = a + np.asarray(g) * w; t += w; w *= .55; f *= 2.2
    return a / t
def font(s):
    for f in ('georgiab.ttf', 'timesbd.ttf'):
        try: return ImageFont.truetype(f, s)
        except OSError: pass
def bread(seed): c = cloud(6, seed); d = cloud(90, seed + 1, 2); a = np.array([150, 84, 40.]) * (.72 + .5 * c + .18 * (d - .5))[..., None]; return a, d * .10
def icing(paths, col, w=.020, dots=()):
    """Lines of sugar, thicker where the bag was held still"""
    im = Image.new('L', (S, S)); D = ImageDraw.Draw(im)
    for p in paths:
        for j, (u, v) in enumerate(p): z = w * S / 2 * (1 + .16 * math.sin(j * .35)); X, Y = (u + 1) * S / 2, (v + 1) * S / 2; D.ellipse([X - z, Y - z, X + z, Y + z], fill=255)
    for u, v, r in dots: X, Y, z = (u + 1) * S / 2, (v + 1) * S / 2, r * S / 2; D.ellipse([X - z, Y - z, X + z, Y + z], fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(1.5)), float) / 255, col
def over(c, h, m, col, up=.5): b = np.asarray(Image.fromarray(np.uint8(m * 255)).filter(ImageFilter.GaussianBlur(5)), float) / 255; return c * (1 - m[..., None]) + np.array(col, float) * (.93 + .10 * b[..., None]) * m[..., None], h * (1 - m) + (.12 + up * b) * m
T = np.linspace(0, 2 * math.pi, 900); heart = lambda k, dy=0.: [(k * 16 * math.sin(t) ** 3 / 17, -k * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 17 + dy) for t in T]
WHITE, RED, GREEN, ROSE = (246, 242, 234), (176, 20, 24), (54, 108, 52), (226, 120, 132)
curl = lambda u, v, r, a, s=1, n=60: [(u + r * (1 - i / n) * math.cos(a + s * i / n * 5.2), v + r * (1 - i / n) * math.sin(a + s * i / n * 5.2)) for i in range(n)]
flower = lambda u, v, r, n=6: [(u + r * math.cos(j * 2 * math.pi / n), v + r * math.sin(j * 2 * math.pi / n), r * .62) for j in range(n)]
def hearts(k):
    c, h = bread(10 + k); wave = [(a * (1 + .045 * math.sin(i * .22)), b * (1 + .045 * math.sin(i * .22))) for i, (a, b) in enumerate(heart(.84, -.02))]; c, h = over(c, h, *icing([wave], [WHITE, RED][k % 2], .040))
    if k == 0:
        for s in (-1, 1): c, h = over(c, h, *icing([[(s * a, b) for a, b in curl(.38, -.18, .22, 2.6)], [(s * a, b) for a, b in curl(.20, .30, .17, .3, -1)]], WHITE, .022))
        c, h = over(c, h, *icing([], RED, dots=flower(0, -.02, .12))); c, h = over(c, h, *icing([], (240, 190, 60), dots=[(0, -.02, .06)])); c, h = over(c, h, *icing([], GREEN, dots=[(s * .24, .06 + .02 * abs(s), .045) for s in (-1, 1)])); c, h = over(c, h, *icing([], WHITE, dots=[(.62 * math.sin(a), -.18 + .30 * math.cos(a), .022) for a in np.linspace(.4, 5.9, 12)]))
    else:
        c, h = over(c, h, *icing([heart(.55, -.03)], WHITE, .018)); c, h = over(c, h, *icing([], WHITE, dots=[(a, b, .020) for a, b in heart(.69, -.03)[::36]])); f = [(-.28, -.18), (.28, -.18), (0, .16)]
        for a, b in f: c, h = over(c, h, *icing([], ROSE, dots=flower(a, b, .075, 5))); c, h = over(c, h, *icing([], WHITE, dots=[(a, b, .036)]))
        c, h = over(c, h, *icing([], GREEN, dots=[(-.12, .0, .03), (.12, .0, .03), (0, -.22, .03)]))
    return c, h
def starc():
    c, h = bread(14); P = [(.80 * (1 if i % 2 == 0 else .52) * math.sin(i * math.pi / 5), -.80 * (1 if i % 2 == 0 else .52) * math.cos(i * math.pi / 5)) for i in range(11)]; L = [tuple(np.array(P[i]) * (1 - t) + np.array(P[i + 1]) * t) for i in range(10) for t in np.linspace(0, 1, 60)]; c, h = over(c, h, *icing([L], WHITE, .034)); c, h = over(c, h, *icing([], WHITE, dots=[(.60 * r * math.sin(a), -.60 * r * math.cos(a), .026) for a in np.arange(5) * 2 * math.pi / 5 for r in (.35, .62, .9)])); return over(c, h, *icing([], RED, dots=[(0, 0, .07)]))
def housec():
    c, h = bread(16); r = lambda a, b, d, e: [tuple(np.array(p) * (1 - t) + np.array(k) * t) for p, k in zip(((a, b), (d, b), (d, e), (a, e)), ((d, b), (d, e), (a, e), (a, b))) for t in np.linspace(0, 1, 60)]; roof = [[(-.92 + .92 * t, -.08 - .80 * t) for t in np.linspace(0, 1, 120)], [(.92 * t, -.88 + .80 * t) for t in np.linspace(0, 1, 120)]]; c, h = over(c, h, *icing([*roof, r(-.62, .0, -.20, .36), r(.20, .0, .62, .36), r(-.14, .30, .14, .94), [(-.41, v) for v in np.linspace(0, .36, 40)], [(.41, v) for v in np.linspace(0, .36, 40)]], WHITE, .030)); c, h = over(c, h, *icing([], WHITE, dots=[(u, -.62 + .62 * abs(u) + .16, .036) for u in np.linspace(-.7, .7, 13)])); return over(c, h, *icing([], RED, dots=[(0, -.40, .08), (.09, .62, .03), (-.75, .70, .05), (.75, .70, .05)]))
def label():
    c = np.array([236, 222, 180.]) * (.90 + .16 * cloud(8, 40))[..., None]; g = Image.fromarray(np.uint8(np.clip(c, 0, 255))); D = ImageDraw.Draw(g); D.rounded_rectangle([40, 40, S - 40, S - 40], 60, outline=(120, 62, 18), width=14); D.rounded_rectangle([70, 70, S - 70, S - 70], 44, outline=(170, 110, 30), width=5); f = font(230); w = D.textlength('MIERE', font=f); D.text(((S - w) / 2, 110), 'MIERE', font=f, fill=(104, 48, 14)); D.text(((S - D.textlength('de salcâm', font=font(110))) / 2, 760), 'de salcâm', font=font(110), fill=(104, 48, 14))
    for u, v in ((512, 470), (430, 520), (594, 520), (512, 570), (430, 620), (594, 620), (512, 670)): D.polygon([(u + 48 * math.cos(a), v + 48 * math.sin(a)) for a in np.arange(6) * math.pi / 3 + math.pi / 6], fill=(222, 160, 44), outline=(120, 62, 18))
    return np.asarray(g, float), np.full((S, S), .3)
def cake():  # dough wound round a wooden roll, sugar burnt to a crust: it lies as flat bands, slanted, and the seams are darker
    v = (y + .11 * x) * 5.5; b = np.abs((v % 1) - .5) * 2; crust = cloud(26, 50, 4); h = np.sqrt(np.clip(1 - b ** 3, 0, 1)); c = np.array([176, 98, 38.]) * (.50 + .55 * crust + .34 * h)[..., None]; dk = np.clip((crust - .60) * 5, 0, 1)[..., None]; c = c * (1 - .55 * dk) + np.array([80, 32, 10]) * .55 * dk; sug = (np.random.default_rng(3).random((S // 3 + 1, S // 3 + 1)).repeat(3, 0).repeat(3, 1)[:S, :S] > .93)[..., None] * h[..., None]; return c * (1 - .7 * sug) + np.array([250, 232, 196]) * .7 * sug, h * .8 + .15 * crust
def rind(): a, b = cloud(7, 60), cloud(60, 61, 3); return np.array([206, 160, 84.]) * (.66 + .36 * a + .20 * b)[..., None], .4 * b + .3 * a
def paste():
    c = np.array([238, 226, 188.]) * (.92 + .10 * cloud(5, 62))[..., None]; m = np.zeros((S, S)); r = np.random.default_rng(6); I = Image.new('L', (S, S)); D = ImageDraw.Draw(I)
    for _ in range(90): u, v, z = r.random() * S, r.random() * S, 5 + 16 * r.random() ** 3; D.ellipse([u - z * 1.3, v - z * .8, u + z * 1.3, v + z * .8], fill=255)
    m = np.asarray(I.filter(ImageFilter.GaussianBlur(2)), float)[..., None] / 255; return c * (1 - .30 * m), .5 - .4 * m[..., 0]
def smoked():  # small smoked cheeses are pressed in carved wooden forms
    c = np.array([196, 122, 48.]) * (.72 + .5 * cloud(6, 64))[..., None]; h = .4 + .1 * cloud(50, 65, 2); r = np.hypot(x, y); a = np.arctan2(y, x); d = np.maximum.reduce([np.exp(-((r - k) / .03) ** 2) for k in (.35, .92)]); p = np.exp(-((r - .64 - .16 * np.cos(a * 8)) / .035) ** 2); k = np.clip(d + p, 0, 1); return c * (1 - .34 * k[..., None]), h - .35 * k
def knit(rows, cols):
    """Stitches in rows, each a small V. rows: a string for each row, one letter for each color"""
    n, m = len(rows), len(rows[0]); u, v = (x + 1) / 2 * m, (y + 1) / 2 * n; i = np.floor(u).astype(int) % m; f = np.abs(u % 1 - .5) * 2; vv = v + .55 * f; j = np.floor(vv).astype(int) % n; g = vv % 1; pal = np.array([[cols[ch] for ch in r] for r in rows], float); h = np.clip(1 - ((g - .5) * 2) ** 2, 0, 1) ** .5 * np.clip(1 - ((f - .5) * 2) ** 4, 0, 1); fz = cloud(200, 70, 1); return pal[j, i] * (.42 + .62 * h + .16 * (fz - .5))[..., None], h * .7
NK = dict(w=(226, 218, 200), r=(150, 24, 26), b=(38, 34, 34), g=(130, 122, 112))
def band():
    P = ['w' * 24] * 3 + ['r' * 24] + ['w' * 24] + ['wwwwwrwwwwwwwwwwwrwwwwww', 'wwwwrrrwwwwrwwwwrrrwwwwr', 'wwwrrwrrwwrrrwwrrwrrwwrr', 'wwrrwwwrrrrwrrrrwwwrrrrw', 'wwwrrwrrwwrrrwwrrwrrwwrr', 'wwwwrrrwwwwrwwwwrrrwwwwr', 'wwwwwrwwwwwwwwwwwrwwwwww'] + ['w' * 24] + ['r' * 24] + ['w' * 24] * 2 + ['bw' * 12] + ['wb' * 12] + ['w' * 24] * 2 + ['g' * 24] * 2 + ['w' * 24] * 3; return knit(P, NK)
def plain(): return knit(['g' * 26] * 26, dict(g=(196, 190, 176)))
def rug(kind):
    v = (y + 1) / 2; u = (x + 1) / 2; c = np.empty((S, S, 3)); C = [np.array(k, float) for k in ((132, 18, 22), (22, 20, 24), (222, 206, 172), (40, 78, 52), (196, 132, 44), (34, 52, 96))]; c[:] = C[0]
    if kind == 0:  # stripes, as narrow rugs are woven
        r = np.random.default_rng(80); p = 0
        while p < .5:
            w = r.choice([.012, .02, .035, .06]); k = C[int(r.integers(6))]
            for a, b in ((p, p + w), (1 - p - w, 1 - p)): c[(v >= a) & (v < b)] = k
            p += w
    else:  # steps and diamonds
        for cu in (.5,):
            for j, cv in enumerate((.18, .5, .82)):
                d = np.floor(np.abs(u - cu) * 24) / 24 * 1.0 + np.floor(np.abs(v - cv) * 40) / 40 * 2.1
                for t, k in ((.36, 1), (.31, 2), (.27, 4 if j == 1 else 3), (.20, 0), (.13, 2), (.08, 5)): c[d < t] = C[k]
        e = np.minimum(u, 1 - u); z = np.floor(v * 36) % 2; c[e < .10] = C[1]; c[(e < .075) & (z > 0)] = C[2]; c[e < .02] = C[0]
    t = .5 + .5 * np.sin(u * S * .9 * math.pi / 4) * np.sin(v * S * .5 * math.pi / 4 + np.floor(u * S * .9 / 4) * math.pi); return c * (.74 + .30 * t + .22 * (cloud(24, 82) - .5))[..., None], t * .5
def topc():  # rings of paint on a turned toy; seen from the side they go round
    c = np.array([212, 160, 92.]) * (.86 + .24 * cloud(4, 90))[..., None]; v = (y + 1) / 2
    for a, b, k in ((.06, .16, RED), (.20, .23, WHITE), (.27, .40, (34, 84, 140)), (.44, .47, WHITE), (.51, .62, (222, 170, 40)), (.66, .69, WHITE), (.73, .86, (44, 112, 62))): m = np.clip(np.minimum(v - a, b - v) * 220 + .5, 0, 1)[..., None] * (.90 + .1 * cloud(40, 91, 2))[..., None]; c = c * (1 - m) + np.array(k, float) * m
    d = np.hypot(((x + 1) / 2 * 14) % 1 - .5, (v - .335) * 14); c[d < .22] = WHITE; return c, np.full((S, S), .4)
def chalk():
    c = np.array([26, 30, 30.]) * (.8 + .5 * cloud(5, 95))[..., None]; g = Image.new('L', (S, S)); D = ImageDraw.Draw(g); L = [('VIN FIERT', '12 lei'), ('CEAI', '8 lei'), ('CIOCOLATĂ', '12 lei'), ('COZONAC', '25 lei')]; f = font(88)
    for i, (a, b) in enumerate(L): D.text((60, 110 + i * 215), a, font=f, fill=235); D.text((S - 60 - D.textlength(b, font=f), 110 + i * 215), b, font=f, fill=235)
    D.line([(60, 60), (S - 60, 60)], fill=200, width=8); D.line([(60, S - 60), (S - 60, S - 60)], fill=200, width=8); m = np.asarray(g.filter(ImageFilter.GaussianBlur(2)), float)[..., None] / 255 * np.clip(.35 + 1.1 * cloud(150, 96, 1), 0, 1)[..., None]; return c * (1 - m) + np.array([232, 228, 214]) * m, np.full((S, S), .4)
def straw(n=512, count=5200):
    """The side of a pressed bale: stalks that lie on top of each other, most of them level, and their cut ends. Color 0..255 and height"""
    r = np.random.default_rng(97); k = 2; I = Image.new('RGB', (n * k, n * k), (74, 52, 20)); Z = Image.new('L', (n * k, n * k), 20); D, E = ImageDraw.Draw(I), ImageDraw.Draw(Z)
    for i in range(count):
        t = i / count; a = r.normal(0, .30) + (r.random() < .16) * r.normal(0, .9); L = (26 + 90 * r.random()) * k; w = (2.2 + 2.6 * r.random()) * k; x_, y_ = r.random(2) * n * k; dx, dy = math.cos(a) * L / 2, math.sin(a) * L / 2; c = np.array([214, 176, 96.]) * (.38 + .62 * t) * r.uniform(.72, 1.12) * np.array([1, r.uniform(.93, 1.03), r.uniform(.80, 1.15)]); nx, ny = -math.sin(a), math.cos(a); z = int(40 + 190 * t)
        for ox in (-n * k, 0, n * k):
            for oy in (-n * k, 0, n * k):
                p, q = (x_ + ox - dx, y_ + oy - dy), (x_ + ox + dx, y_ + oy + dy)
                if max(p[0], q[0]) < -9 or min(p[0], q[0]) > n * k + 9 or max(p[1], q[1]) < -9 or min(p[1], q[1]) > n * k + 9: continue
                D.line([p, q], fill=tuple(int(v) for v in np.clip(c * .62, 0, 255)), width=int(w)); D.line([(p[0] - nx * w * .16, p[1] - ny * w * .16), (q[0] - nx * w * .16, q[1] - ny * w * .16)], fill=tuple(int(v) for v in np.clip(c, 0, 255)), width=max(1, int(w * .6))); E.line([p, q], fill=z, width=int(w)); E.line([p, q], fill=min(255, z + 22), width=max(1, int(w * .45)))
        if r.random() < .05: u, v, s = *(r.random(2) * n * k), (2.4 + 1.6 * r.random()) * k; D.ellipse([u - s, v - s, u + s, v + s], fill=(206, 176, 108)); D.ellipse([u - s * .5, v - s * .5, u + s * .5, v + s * .5], fill=(60, 42, 18)); E.ellipse([u - s, v - s, u + s, v + s], fill=min(255, z + 30))
    return np.asarray(I.resize((n, n), Image.LANCZOS), float), np.asarray(Z.resize((n, n), Image.LANCZOS), float) / 255
CELLS = [lambda: hearts(0), lambda: hearts(1), starc, housec, label, cake, rind, paste, smoked, band, plain, lambda: rug(0), lambda: rug(1), topc, chalk, lambda: bread(97)]
