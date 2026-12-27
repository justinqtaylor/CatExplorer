# python paint.py <pack> : what the people of the market have painted by hand. Plates in the way of Horezu, glass balls, signs over the stalls.
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
OUT = sys.argv[1]; Q = np.random.default_rng(12); K = 3
IV, BR, DK, RD, GN, BL = (243, 235, 214), (104, 60, 36), (52, 32, 26), (158, 78, 44), (84, 116, 84), (66, 98, 150)
def relief(h, k=1., b=None):
    gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.dstack([gx * n * .5 + .5, gy * n * .5 + .5, h * 0 + .5 if b is None else b])
def save(n, c, r): Image.fromarray(np.uint8(np.clip(c, 0, 255))).save(f'{OUT}/own_{n}_c.png'); Image.fromarray(np.uint8(np.clip(r * 255 + .5, 0, 255))).save(f'{OUT}/own_{n}_n.png')
# ---- plates: rings drawn on the turning wheel, waves pulled through the wet color, a picture in the middle
def plate(i, S=256 * K):
    q = np.random.default_rng(100 + i); y, x = np.mgrid[0:S, 0:S] / S * 2 - 1; r = np.hypot(x, y); a = np.arctan2(y, x); a = a + .012 * np.sin(5 * a + i); r = r + .006 * np.sin(3 * a + i) + .003 * np.sin(11 * a); im = np.empty((S, S, 3)); rim, two, three = [(BR, BL, GN), (BR, DK, RD), (BL, BR, GN), (RD, DK, GN), (DK, BL, RD), (GN, BR, RD)][i % 6]; im[:] = IV
    def lay(m, c, k=1.): m = (np.clip(m, 0, 1) * k)[..., None]; im[:] = im * (1 - m) + np.array(c, float) * m
    px = 2.2 / S; line = lambda d, w: np.clip((w - np.abs(d)) / px + .5, 0, 1); lay(np.clip((r - .925) / px, 0, 1), rim); lay(line(r - .905, .006), two)
    n = [24, 30, 20, 28, 36, 26][i % 6]; t = (a / (2 * math.pi) * n) % 1 - .5
    k = i % 4
    if k == 0:  # feathers: rings bent by a fine point pulled inwards and outwards
        for j in range(7): lay(line(r - (.66 + j * .034) - .05 * (np.abs(t) * 2) ** 2.2 * (1 if i % 2 else -1), .0085), [two, rim, three, two, rim, two, three][j])
    if k == 1:  # scales
        for j in range(4): u = (a / (2 * math.pi) * n + .5 * (j % 2)) % 1 - .5; w = 2 * math.pi * .7 / n; d = np.hypot(u * w, r - (.64 + j * .062)); lay(line(d - w * .42, .006) * (r > .64 + j * .062), [two, three, rim, two][j]); lay(np.clip((.011 - d) / px, 0, 1), rim)
    if k == 2:  # a wave with dots in its bays
        for j, c in enumerate((two, three, two)): lay(line(r - .76 - .045 * np.sin(a * n * .5) - j * .024 + .024, .0075), c)
        for sgn in (1, -1): u = (a / (2 * math.pi) * n * .5 + (.25 if sgn < 0 else .75)) % 1 - .5; lay(np.clip((.016 - np.hypot(u * 4 * math.pi * .76 / n, r - .76 - .05 * -sgn * -1)) / px, 0, 1), rim)
        lay(line(r - .865, .005), two); lay(line(r - .65, .005), two)
    if k == 3:  # drops that hang from the rim
        for j in range(3): d = np.hypot(t * 2 * math.pi * .8 / n, (r - .86 + j * .062) * (.55 if j == 0 else .8)); lay(np.clip((.034 - j * .006 - d) / px, 0, 1), [two, three, rim][j])
        lay(line(r - .67, .008), rim); lay(line(r - .645, .004), two)
    for j in range(3): lay(line(r - .60 + j * .018, .0045), [two, rim, two][j])
    g = Image.fromarray(np.uint8(im)); D = ImageDraw.Draw(g); c = S / 2; R = S / 2; m = [0, 1, 2, 3, 0, 4, 5, 1, 0, 2, 4, 3][i]; P = lambda u, v: (c + u * R, c + v * R)
    def stroke(p, w, col, taper=True, dots=None):
        p = np.array(p, float); t_ = np.linspace(0, 1, 60)[:, None]; b = (1 - t_) ** 3 * p[0] + 3 * (1 - t_) ** 2 * t_ * p[1] + 3 * (1 - t_) * t_ ** 2 * p[2] + t_ ** 3 * p[3] if len(p) == 4 else (1 - t_) ** 2 * p[0] + 2 * (1 - t_) * t_ * p[1] + t_ ** 2 * p[2]
        for j, (u, v) in enumerate(b): z = w * (1 - .75 * abs(j / 59 - .35) * (1 if taper else 0)) * R; X, Y = P(u, v); D.ellipse([X - z, Y - z, X + z, Y + z], fill=col)
        if dots:
            for u, v in b[6::9]: X, Y = P(u, v); z = w * .38 * R; D.ellipse([X - z, Y - z, X + z, Y + z], fill=dots)
    if m == 0:  # the cock of Horezu: a round body of feathers and a tail like a fountain
        f = -1 if i % 8 == 4 else 1; F = lambda *p: [(f * u, v) for u, v in p]
        for j in range(7): th = -.35 - j * .30; e = (.12 + .46 * math.cos(th), .02 + .46 * math.sin(th)); stroke(F((.10, .10), (.16 + .30 * math.cos(th - .5), -.05 + .34 * math.sin(th - .5)), e, (e[0] + .10 * math.cos(th + 1.5), e[1] + .10 * math.sin(th + 1.5))), .030, [two, rim, three][j % 3], dots=IV)
        for j in range(22): z = (.20 - j * .0075) * R; X, Y = P(f * (-.05 - .006 * j), .10 - .009 * j); D.ellipse([X - z, Y - z * .82, X + z, Y + z * .82], fill=[two, IV, rim, IV][j % 4])
        stroke(F((-.14, .02), (-.26, -.10), (-.25, -.26)), .062, two, dots=IV); X, Y = P(f * -.26, -.30); D.ellipse([X - .062 * R, Y - .055 * R, X + .062 * R, Y + .055 * R], fill=two); D.polygon([P(f * -.31, -.32), P(f * -.40, -.285), P(f * -.31, -.265)], fill=RD); X, Y = P(f * -.275, -.31); D.ellipse([X - 4, Y - 4, X + 4, Y + 4], fill=IV)
        for j in range(4): X, Y = P(f * (-.29 + j * .03), -.375 + .012 * (j - 1.5) ** 2); z = .024 * R; D.ellipse([X - z, Y - z, X + z, Y + z], fill=RD)
        for u in (-.09, .02): stroke(F((u, .25), (u - .01, .36), (u - .03, .44)), .012, DK, False); [stroke(F((u - .03, .44), (u - .05 + q_, .46), (u - .08 + 2 * q_, .475)), .009, DK, False) for q_ in (0, .04, .06)]
    if m == 1:  # the tree of life
        def grow(u, v, th, l, w, d):
            e = (u + l * math.sin(th), v - l * math.cos(th)); stroke([(u, v), ((u + e[0]) / 2 + .02 * q.normal(), (v + e[1]) / 2), e], w, DK if d < 3 else BR, False)
            if d < 5: [grow(*e, th + s * (.36 + .16 * q.random()) + .05 * q.normal(), l * .77, w * .70, d + 1) for s in (-1, 1)]
            else: X, Y = P(*e); z = .021 * R; D.ellipse([X - z, Y - z, X + z, Y + z], fill=[GN, RD, GN, BL][int(q.integers(4))])
        grow(0, .44, 0, .23, .030, 0); stroke([(-.28, .46), (0, .42), (.28, .46)], .014, two)
    if m == 2:  # a sun that turns
        for j in range(16): th = j * math.pi / 8; stroke([(.06 * math.cos(th), .06 * math.sin(th)), (.34 * math.cos(th + .25), .34 * math.sin(th + .25)), (.52 * math.cos(th + .75), .52 * math.sin(th + .75))], .026, [two, rim, three, rim][j % 4], dots=IV if j % 2 else None)
        X, Y = P(0, 0); [D.ellipse([X - z * R, Y - z * R, X + z * R, Y + z * R], fill=cc) for z, cc in ((.10, two), (.075, IV), (.05, RD))]
    if m == 3:  # fish
        for v0, s in ((-.17, 1), (.20, -1)):
            for j in range(12): z = (.13 - j * .010) * R; X, Y = P(-.03 * s + .012 * j * s, v0); D.ellipse([X - z * 2.3, Y - z, X + z * 2.3, Y + z], fill=[two, IV, rim, IV][j % 4])
            D.polygon([P(s * .27, v0), P(s * .44, v0 - .12), P(s * .40, v0), P(s * .44, v0 + .12)], fill=two); X, Y = P(-.24 * s, v0 - .03); D.ellipse([X - 6, Y - 6, X + 6, Y + 6], fill=IV)
    if m == 4:  # flowers round a flower
        for j in range(8):
            th = j * math.pi / 4
            for s in (-1, 1): stroke([(0, 0), (.30 * math.cos(th + s * .34), .30 * math.sin(th + s * .34)), (.50 * math.cos(th), .50 * math.sin(th))], .019, [two, three][j % 2])
            X, Y = P(.38 * math.cos(th), .38 * math.sin(th)); z = .035 * R; D.ellipse([X - z, Y - z, X + z, Y + z], fill=rim)
        X, Y = P(0, 0); [D.ellipse([X - z * R, Y - z * R, X + z * R, Y + z * R], fill=cc) for z, cc in ((.11, rim), (.085, IV), (.055, two))]
    if m == 5:  # stars
        for j, (z, cc) in enumerate(((.54, two), (.47, IV), (.40, rim), (.33, IV), (.24, three), (.16, IV), (.09, two))): D.polygon([P(z * (1 if n_ % 2 == 0 else .52) * math.cos(n_ * math.pi / 8 + .2), z * (1 if n_ % 2 == 0 else .52) * math.sin(n_ * math.pi / 8 + .2)) for n_ in range(16)], fill=cc)
    return np.asarray(g.filter(ImageFilter.GaussianBlur(.8)).resize((256, 256), Image.LANCZOS), float)
C = np.zeros((1024, 1024, 3))
for i in range(12): C[i // 4 * 256:i // 4 * 256 + 256, i % 4 * 256:i % 4 * 256 + 256] = plate(i)
for j in range(4):  # bands for jugs and mugs: they go round without a seam
    base, a, b, c = [(IV, BR, BL, GN), ((70, 104, 156), IV, DK, BR), (BR, IV, GN, DK), (IV, RD, DK, BL)][j]; y, x = np.mgrid[0:64 * K, 0:1024 * K]; v, u = y / (64 * K), x / (1024 * K); s = np.empty((64 * K, 1024 * K, 3)); s[:] = base
    def lay(m, col): m = np.clip(m, 0, 1)[..., None]; s[:] = s * (1 - m) + np.array(col, float) * m
    ln = lambda d, w: np.clip((w - np.abs(d)) * 64 * K / 2 + .5, 0, 1)
    for q_ in range(4): lay(ln(v - (.36 + q_ * .075) - .07 * np.abs(np.sin(u * math.pi * (24 + 8 * j))) ** 1.6, .017), [a, b, c, a][q_])
    for v0, w, col in ((.10, .05, a), (.20, .014, b), (.80, .014, b), (.90, .05, a)): lay(ln(v - v0, w), col)
    d = np.hypot(((u * 48) % 1 - .5) * 1024 / 48 / 64, v - .275); lay(np.clip((.045 - d) * 64, 0, 1), c); C[768 + j * 64:832 + j * 64] = np.asarray(Image.fromarray(np.uint8(s)).resize((1024, 64), Image.LANCZOS))
g = C.mean(-1) / 255; save('plates', C, relief(g, .35))
# ---- glass balls, each design 512 x 256, going round
def globe(i):
    q = np.random.default_rng(40 + i); W, H = 1024, 512; g = Image.new('RGB', (W, H)); D = ImageDraw.Draw(g); y = np.linspace(0, 1, H)[:, None, None]; mix = lambda a, b, t: np.array(a) * (1 - t) + np.array(b) * t
    top, low = [((120, 10, 16), (190, 30, 30)), ((222, 226, 232), (240, 240, 240)), ((150, 96, 24), (206, 150, 52)), ((112, 8, 14), (140, 12, 18)), ((14, 26, 66), (40, 74, 128)), ((12, 58, 34), (20, 84, 48)), ((206, 218, 230), (232, 238, 244)), ((150, 156, 166), (196, 200, 208))][i]
    g.paste(Image.fromarray(np.uint8(np.broadcast_to(mix(top, low, y), (H, W, 3))))); el = lambda x, y, r, c, ry=None: [D.ellipse([x + o - r, y - (ry or r), x + o + r, y + (ry or r)], fill=c) for o in (-W, 0, W)]
    if i in (0, 1, 4):  # a village in the snow, seen all the way round
        far = {0: (214, 120, 110), 1: (176, 192, 212), 4: (70, 106, 160)}[i]; sn = (246, 246, 250); hill = lambda b, a, f, c: D.polygon([(x, H * b + a * math.sin(x / W * 2 * math.pi * f + f) + a * .5 * math.sin(x / W * 2 * math.pi * (f + 2))) for x in range(0, W + 1, 4)] + [(W, H), (0, H)], fill=c); hill(.50, 20, 2, far); hill(.60, 16, 3, sn)
        for j in range(26): x, yy = q.random() * W, H * (.50 + .17 * q.random()); h = 26 + 34 * q.random(); [D.polygon([(x + o, yy - h * (1 - k * .24)), (x + o - h * (.13 + k * .07), yy - h * (.62 - k * .24)), (x + o + h * (.13 + k * .07), yy - h * (.62 - k * .24))], fill=(28, 52, 46) if k != 1 else (44, 74, 64)) for k in range(3) for o in (-W, 0, W)]
        for j in range(7):
            x, yy, w = (j + .3 + .4 * q.random()) * W / 7, H * (.62 + .10 * q.random()), 30 + 16 * q.random(); wall = [(120, 72, 44), (188, 140, 84), (150, 96, 60)][j % 3]; D.rectangle([x - w / 2, yy - w * .5, x + w / 2, yy], fill=wall); D.polygon([(x - w * .66, yy - w * .46), (x, yy - w * 1.0), (x + w * .66, yy - w * .46)], fill=sn, outline=(150, 160, 180)); [D.rectangle([x + o * w - w * .08, yy - w * .34, x + o * w + w * .08, yy - w * .14], fill=(255, 206, 90)) for o in (-.22, .22)]
            if j == 3: D.rectangle([x + w * .5, yy - w * 1.3, x + w * .8, yy], fill=wall); D.polygon([(x + w * .44, yy - w * 1.28), (x + w * .65, yy - w * 2.1), (x + w * .86, yy - w * 1.28)], fill=(90, 40, 40))
        for j in range(170): el(q.random() * W, H * (.06 + .6 * q.random()), 1.5 + 2.5 * q.random(), (255, 255, 255))
    if i in (2, 3, 7):  # lines of dots and stars
        c = {2: (250, 232, 180), 3: (232, 190, 96), 7: (250, 250, 252)}[i]
        for v in (.36, .64): [el((j + .5) * W / 48, H * v, 4, c) for j in range(48)]; D.line([(0, H * v + 12), (W, H * v + 12)], fill=c, width=3); D.line([(0, H * v - 12), (W, H * v - 12)], fill=c, width=3)
        for j in range(8):
            x, yy = (j + .5) * W / 8, H * .5
            for k in range(8): th = k * math.pi / 4; e = (x + 40 * math.cos(th), yy + 40 * math.sin(th)); D.line([(x, yy), e], fill=c, width=4); [D.line([(x + 25 * math.cos(th), yy + 25 * math.sin(th)), (x + 25 * math.cos(th) + 14 * math.cos(th + s * .8), yy + 25 * math.sin(th) + 14 * math.sin(th + s * .8))], fill=c, width=3) for s in (-1, 1)]
    if i == 5:  # red flowers like on a blouse
        for j in range(10):
            x, yy = (j + .5) * W / 10, H * (.5 + .05 * (-1) ** j)
            for k in range(6): th = k * math.pi / 3; el(x + 17 * math.cos(th), yy + 17 * math.sin(th), 11, (196, 34, 30))
            el(x, yy, 8, (246, 200, 80)); [el(x + s * 40, yy + 22 * (-1) ** j, 12, (150, 196, 110), 5) for s in (-1, 1)]
        for v in (.32, .68): [D.polygon([(x, H * v), (x + 10, H * v - 10), (x + 20, H * v), (x + 10, H * v + 10)], fill=(240, 232, 214) if k % 2 else (196, 34, 30)) for k, x in enumerate(range(0, W, 21))]
    if i == 6:  # frost
        for j in range(12):
            x, yy, th0 = q.random() * W, H * (.25 + .5 * q.random()), q.random() * 6.3
            for k in range(6):
                th = th0 + k * math.pi / 3
                for t in np.linspace(0, 1, 9): [D.line([(x + 62 * t * math.cos(th), yy + 62 * t * math.sin(th)), (x + 62 * t * math.cos(th) + 20 * (1 - t) * math.cos(th + s * 1.0), yy + 62 * t * math.sin(th) + 20 * (1 - t) * math.sin(th + s))], fill=(255, 255, 255), width=2) for s in (-1, 1)]
    return np.asarray(g.filter(ImageFilter.GaussianBlur(.7)).resize((512, 256), Image.LANCZOS), float)
C = np.zeros((1024, 1024, 3))
for i in range(8): C[i // 2 * 256:i // 2 * 256 + 256, i % 2 * 512:i % 2 * 512 + 512] = globe(i)
save('globes', C, relief(C.mean(-1) / 255, .12))
# ---- signs, painted on boards. Each 512 x 102, two beside each other
SIGNS = ['CASTANE COAPTE', 'OLĂRIE', 'GLOBURI DE STICLĂ', 'VIN FIERT', 'TURTĂ DULCE', 'COZONAC SECUIESC', 'LÂNĂ', 'BRÂNZĂ DE OAIE', 'LUMÂNĂRI', 'JUCĂRII DIN LEMN', 'COVOARE', 'CĂCIULI', 'MICI', 'CORONIȚE', 'MIERE', 'CIOCOLATĂ CALDĂ', 'COȘURI', 'LINGURI DE LEMN', 'MERE ȘI NUCI', 'CEAI DE MUNTE']
wood = np.asarray(Image.open(f'{OUT}/6c.png').convert('RGB').rotate(90), float); C = np.zeros((1024, 1024, 3)); A = np.zeros((1024, 1024)); F = ['constanb.ttf', 'georgiab.ttf', 'palab.ttf', 'cambriab.ttf']
def font(n, s):
    for f in (F[n % 4], 'timesbd.ttf'):
        try: return ImageFont.truetype(f, s)
        except OSError: pass
for i, t in enumerate(SIGNS):
    W, H = 512 * K, 128 * K; L = Image.new('L', (W, H)); D = ImageDraw.Draw(L); s = 84 * K
    while True:
        f = font(i, s); b = D.textbbox((0, 0), t, font=f)
        if b[2] - b[0] < W * .86: break
        s -= 4
    x = (W - b[2] + b[0]) / 2 - b[0]; yy = (H - b[3] + b[1]) / 2 - b[1]
    for ch in t: D.text((x, yy + 3 * K * (Q.random() - .5)), ch, font=f, fill=255); x += D.textlength(ch, font=f)
    if i % 3 != 1: D.rounded_rectangle([5 * K, 7 * K, W - 5 * K, H - 7 * K], 12 * K, outline=255, width=2 * K)
    m = np.asarray(L.filter(ImageFilter.GaussianBlur(1.3)).resize((512, 102), Image.LANCZOS), float) / 255; yo, xo = round(i // 2 * 102.4), i % 2 * 512; bg = wood[yo:yo + 102, xo:xo + 512] * [1.25, .85, .62] if i % 4 != 2 else wood[yo:yo + 102, xo:xo + 512] * [.62, 1.0, .74]; worn = np.clip(1.15 - (wood[yo:yo + 102, xo:xo + 512].mean(-1) < 42) * .5, 0, 1); m = m * worn * .95; C[yo:yo + 102, xo:xo + 512] = bg * (1 - m[..., None]) + np.array([(244, 226, 188), (250, 238, 214), (240, 206, 128)][i % 3]) * m[..., None]; A[yo:yo + 102, xo:xo + 512] = m
save('signs', C, relief(np.asarray(Image.open(f'{OUT}/6n.png').rotate(90))[..., 2] / 255. * .5 + A * .25, 1.2))
# ---- what the other stalls sell: 16 pictures on one layer
from wares import CELLS
C, H = np.zeros((1024, 1024, 3)), np.zeros((1024, 1024)); fit = lambda a: np.asarray(Image.fromarray(a).resize((256, 256), Image.LANCZOS))
for i, f in enumerate(CELLS): c, h = f(); r, k = i // 4 * 256, i % 4 * 256; C[r:r + 256, k:k + 256] = fit(np.uint8(np.clip(c, 0, 255))); H[r:r + 256, k:k + 256] = fit(np.float32(h))
save('wares', C, relief(H, 2.2)); print('painted')
