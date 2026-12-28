# python -I skins.py <folder with the downloaded scans> <out> : the picture stack of the ship. One color picture and one relief picture for each layer: normal x, normal y, and in blue a height.
# In paint and floor coat blue says how early a spot is worn through, in ink and dirt it is how much covers the ground (ink as a distance from the edge, so that letters stay sharp from near).
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, distance_transform_edt
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from layers import LAY, RAW
S = 1024; lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
def relief(h, k, b=None): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.dstack([gx * n * .5 + .5, gy * n * .5 + .5, np.clip(h if b is None else b, 0, 1)])
def cloud(q, s): a = gaussian_filter(q.random((S, S)), s, mode='wrap'); return (a - a.mean()) / a.std()
def even(a): r = np.empty(a.size); r[np.argsort(a, None)] = np.linspace(0, 1, a.size); return r.reshape(a.shape)  # every value equally often
gray = lambda a: np.clip(a, 0, 1)[..., None] * np.ones(3)
def strokes(q, n, long, wide, bend=.15, dirs=None, soft=.5):
    """Scratches and scuffs: thin lines that go on over the edges of the picture"""
    K = 2; out = np.zeros((S, S)); im = Image.new('L', (S * K, S * K), 0); d = ImageDraw.Draw(im)
    for _ in range(n):
        x, y = q.random(2) * S; a = q.random() * 6.28 if dirs is None else q.normal(dirs[0], dirs[1]); l = long * q.random() ** 2.2 + 4; w = max(1, int(wide * K * (.4 + q.random()))); v = int(255 * (.25 + .75 * q.random())); P = []; m = max(3, int(l / 10))
        for i in range(m + 1): P.append((x, y)); x += math.cos(a) * l / m; y += math.sin(a) * l / m; a += q.normal() * bend / m ** .5
        for ox in (-S, 0, S):
            for oy in (-S, 0, S): d.line([((px + ox) * K, (py + oy) * K) for px, py in P], fill=v, width=w)
    return gaussian_filter(np.asarray(im.resize((S, S), Image.LANCZOS), float) / 255, soft, mode='wrap')
def crumple(q, n=30, lo=1, hi=9):
    """Strong thin fabric that has been folded and stuffed many times: taut in most places, and here and there a sharp crease that runs out"""
    y, x = np.mgrid[0:S, 0:S] / S; wx, wy = (cloud(q, 60) * .010 + cloud(q, 18) * .0022 for _ in range(2)); h = cloud(q, 46) * .10 + cloud(q, 20) * .035
    for _ in range(n):
        f = lo * (hi / lo) ** q.random(); a = q.random() * 6.28; kx, ky = round(f * math.cos(a)), round(f * math.sin(a))
        if not (kx or ky): continue
        g = math.hypot(kx, ky); u = (x + wx) * kx + (y + wy) * ky + q.random(); w = np.abs(u - np.floor(u) - .5) / g; m = np.clip(cloud(q, S / 16) * .9 - .55, 0, 1.3); h += np.exp(-w / (.010 + .018 * q.random())) * m * (.10 + .14 * q.random()) * (1 if q.random() < .7 else -.7)
    return (h - h.min()) / (h.max() - h.min())
def scan(src, n, flat=.5, sat=1., con=1.):
    f = lambda m: Image.open(f'{src}/{n}/{m}.jpg'); ph = os.path.exists(f'{src}/{n}/Diffuse.jpg'); d = lin(np.asarray(f('Diffuse' if ph else 'Color').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255); b = np.stack([gaussian_filter(d[..., c], S / 9, mode='wrap') for c in range(3)], -1); m = d.mean((0, 1)); d = d * (1 - flat) + flat * d * m / np.maximum(b, 1e-3); l = d.mean(-1, keepdims=True); d = l + (d - l) * sat; m = d.mean((0, 1)); d = np.clip(m * (np.clip(d, 1e-4, None) / m) ** con, 0, 1)
    h = np.asarray(f('Displacement').convert('L').resize((S, S), Image.BILINEAR), float); lo, hi = np.percentile(h, [.5, 99.5]); h = np.clip((h - lo) / max(hi - lo, 1e-6), 0, 1); r = np.asarray(f('nor_gl' if ph else 'NormalGL').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255; r = np.dstack([r[..., 0], r[..., 1], h]); r[..., :2] += .50196 - r[..., :2].mean((0, 1)); return d, r
def paint(q):
    peel = cloud(q, 1.6) * .55 + cloud(q, 3.2) * .45; sc = strokes(q, 150, 190, .55); fine = strokes(q, 520, 60, .4, soft=.4); dirt = cloud(q, 26) * .6 + cloud(q, 80) * .7; chip = even(cloud(q, 3) * .6 + cloud(q, 9) * .6 + cloud(q, 1.4) * .35); d = .80 * (1 + .012 * dirt - .05 * sc - .025 * fine)
    return gray(d), relief(peel * .10 - sc * .55 - fine * .22, .30, np.clip(chip * .86 + sc * .5 + fine * .22, 0, 1))
def coat(q):
    grit = even(cloud(q, 1.1)) ** 2; sc = strokes(q, 170, 260, 1.1, .5); rub = strokes(q, 46, 120, 5, .9, soft=1.6); fine = strokes(q, 600, 70, .5); dirt = cloud(q, 14) * .5 + cloud(q, 50) * .9; wear = even(cloud(q, 22) + cloud(q, 7) * .6 + cloud(q, 2.4) * .4); d = .5 * (1 + .05 * dirt + .05 * (grit - .33) + .10 * sc + .05 * fine - .26 * rub)
    return gray(d), relief(grit * .55 - sc * .2, .85, np.clip(wear * .85 + sc * .35 + fine * .15, 0, 1))
def cloth(q):
    y, x = np.mgrid[0:S, 0:S]; h = crumple(q); weave = np.sin(x * math.pi / 2) * np.sin(y * math.pi / 2); d = .80 * (1 + .10 * (gaussian_filter(h, 1) - gaussian_filter(h, 14, mode='wrap')) + .015 * cloud(q, 30)); return gray(d), relief(h * 17 + weave * .03, 1.0, h)
def quilt(q):
    """White quilted cloth, two by two pillows: seams of two rows of stitches, and the small folds that a seam pulls into the cloth beside it"""
    y, x = np.mgrid[0:S, 0:S] / S; h = np.zeros((S, S)); st = np.zeros((S, S)); gr = np.zeros((S, S)); one = lambda s: (lambda a: (a - a.mean()) / a.std())(gaussian_filter(q.random(S), s, mode='wrap'))
    for u, v in ((x, y), (y, x)):
        e = np.abs((u * 2 + .5) % 1 - .5) / 2; side = np.floor((u * 2 + .5) % 2).astype(int) * 2 + ((u * 2 + .5) % 1 > .5); n = np.stack([one(7) * .75 + one(16) * .6 for _ in range(4)]); k = np.minimum((v * S).astype(int), S - 1); r = n[side, k]; far = np.stack([one(11) for _ in range(4)])[side, k]; h += r * np.exp(-e / (.030 * np.exp(.55 * far))) * (1 - np.exp(-e / .006)) * .5; gr = np.maximum(gr, np.exp(-(e / .0045) ** 2)); st = np.maximum(st, np.exp(-((e - .0095) / .0016) ** 2) * (np.sin(v * 2 * math.pi * 96) > -.35))
    h = gaussian_filter(h, 1.6, mode='wrap') + cloud(q, 40) * .10 + cloud(q, 14) * .035; rip = np.sin(x * math.pi * 256) * np.sin(y * math.pi * 256); d = .80 * (1 + .012 * h - .09 * gr - .16 * st + .006 * cloud(q, 30)); b = np.clip(.80 - .30 * gr + .03 * h, 0, 1); return gray(d), relief(h * 3.4 - gr * 2.2 - st * .55 + rip * .02, 1.0, b)
def web(q):
    y, x = np.mgrid[0:S, 0:S] / S; r = np.abs(np.sin(x * math.pi * 14)); c = .5 + .5 * np.sin((y * 34 + np.floor(x * 14) % 2 * .5) * 2 * math.pi); h = r ** .6 * (.72 + .28 * c); e = np.clip(np.minimum(x, 1 - x) * 22, 0, 1); return gray(.62 * (.72 + .28 * h) * (.9 + .1 * e)), relief(h * e, 6.)
def track(q):
    """The steel rail with a row of round holes in which everything can be fastened"""
    y, x = np.mgrid[0:S, 0:S] / S; u = x * 4 % 1 - .5; v = (y - .5) * 1.1; hole = np.hypot(u * .25, v * .25) - .074; slot = np.abs(v) * .25 - .026; e = np.minimum(hole, slot); a = np.clip(.5 - e * 160, 0, 1); lip = np.clip(1 - np.abs(np.abs(v) * .25 - .118) * 160, 0, 1); d = .52 * (1 - .93 * a) * (1 - .25 * lip) * (1 + .03 * cloud(q, 6)); h = gaussian_filter(1 - a - .3 * lip, 3, mode='wrap'); return gray(d), relief(h, 5.)
FONT = lambda n, s: ImageFont.truetype(f'C:/Windows/Fonts/{n}', s)
def signs(q):
    """Printed labels. Cells are named in signs.json: left, top, width, height, each as a part of the picture"""
    im = Image.new('RGB', (S * 2, S * 2), (226, 226, 220)); d = ImageDraw.Draw(im); at = {}; Y = [0]; X = [0]; H = [0]
    def cell(name, w, h):
        if X[0] + w > S * 2: X[0] = 0; Y[0] += H[0] + 8; H[0] = 0
        x, y = X[0], Y[0]; assert y + h <= S * 2, name; at[name] = [x / S / 2, y / S / 2, w / S / 2, h / S / 2]; X[0] += w + 8; H[0] = max(H[0], h); return x, y
    def text(x, y, t, s, f='arialbd.ttf', c=(20, 20, 22), a='la'): d.text((x, y), t, font=FONT(f, s), fill=c, anchor=a)
    def hazard(name, w, h, bg, st, lines, c=(20, 20, 20), rim=26):
        x, y = cell(name, w, h); d.rectangle([x, y, x + w, y + h], fill=bg); t = Image.new('RGB', (w, h), bg); e = ImageDraw.Draw(t)
        for k in range(-h, w + h, 48): e.polygon([(k, h), (k + 24, h), (k + 24 + h, 0), (k + h, 0)], fill=st)
        e.rectangle([rim, rim, w - rim, h - rim], fill=bg); im.paste(t, (x, y)); n = len(lines)
        for i, (l, s) in enumerate(lines): text(x + w / 2, y + rim + (h - 2 * rim) * (i + .5) / n, l, s, c=c, a='mm')
    def plate(name, w, h, bg, fg, lines, f='arialbd.ttf', left=False, rim=None):
        x, y = cell(name, w, h); d.rectangle([x, y, x + w, y + h], fill=bg)
        if rim: d.rectangle([x + 8, y + 8, x + w - 8, y + h - 8], outline=rim, width=5)
        n = len(lines)
        for i, (l, s) in enumerate(lines): text(x + (24 if left else w / 2), y + h * (i + .5) / n, l, s, f, fg, 'lm' if left else 'mm')
    blue, white, red, yel, blk = (34, 74, 138), (232, 232, 228), (186, 34, 30), (238, 190, 30), (24, 24, 26)
    plate('shaft', 900, 220, blue, white, [('LIFT  ·  SHAFT', 118)], rim=white); plate('hold', 900, 220, white, blk, [('CARGO HOLD', 118)]); plate('deck2', 230, 220, blk, white, [('2', 190)])
    hazard('caution', 420, 240, yel, blk, [('CAUTION', 60), ('LOOSE CARGO FLOATS', 26), ('NET BEFORE REST', 26)]); hazard('fire', 420, 240, white, red, [('FIRE PORT', 58), ('EMERGENCY USE', 28)], red); hazard('keep', 640, 200, yel, blk, [('KEEP CLEAR', 78)]); hazard('press', 420, 240, white, red, [('PRESSURE', 50), ('CHECK GAUGE FIRST', 27)], red)
    for i, (a, b) in enumerate([('BAY 1', 'DRY GOODS'), ('BAY 2', 'FILTERS'), ('BAY 3', 'SPARES'), ('BAY 4', 'MEDICAL'), ('BAY 5', 'SEED STOCK'), ('BAY 6', 'TEXTILES')]): plate(f'bay{i + 1}', 400, 150, white, blk, [(a, 56), (b, 40)], left=True)
    for i in range(8):  # small stickers with a bar code
        w, h = 300, 200; x, y = cell(f'tag{i}', w, h); d.rectangle([x, y, x + w, y + h], fill=(236, 236, 230)); text(x + 14, y + 10, ['P/N 4410-' + str(120 + i * 37), 'QTY ' + str(3 + i * 5), 'LOT 0' + str(3 + i)][i % 3], 30); text(x + 14, y + 48, ['STOW FLAT', 'KEEP DRY', 'HOLD 2', 'INSP. OK', 'YEAR 3', 'YEAR 9', 'DO NOT STACK', 'RETURN TO BAY'][i], 26, 'arial.ttf'); k = x + 14
        while k < x + w - 20: b = int(q.integers(2, 8)); d.rectangle([k, y + 92, k + b, y + 160], fill=blk); k += b + int(q.integers(2, 8))
        text(x + 14, y + 166, ''.join(str(v) for v in q.integers(0, 10, 12)), 24, 'consola.ttf')
    for i in range(4):  # a checklist, typed and signed
        w, h = 300, 410; x, y = cell(f'list{i}', w, h); d.rectangle([x, y, x + w, y + h], fill=[(238, 236, 226), (232, 236, 238), (240, 234, 214), (236, 236, 232)][i]); text(x + 18, y + 14, ['NETS', 'LAMPS', 'FILTERS', 'AIRLOCK'][i], 34)
        for j in range(11): yy = y + 66 + j * 30; d.rectangle([x + 18, yy + 4, x + 32, yy + 18], outline=blk, width=2); d.line([x + 44, yy + 11, x + 44 + int(q.integers(90, 215)), yy + 11], fill=(90, 90, 92), width=7); q.random() < .7 and d.line([x + 19, yy + 9, x + 25, yy + 17, x + 36, yy], fill=(34, 60, 150), width=4)
    plate('up', 190, 260, blue, white, [('↑', 190)]); plate('down', 190, 260, blue, white, [('↓', 190)]); plate('call', 420, 150, blue, white, [('INTERCOM', 62)]); plate('eng', 420, 150, white, blk, [('ENGINE ROOM', 48)]); plate('air', 620, 200, red, white, [('AIRLOCK', 128)]); plate('o2', 260, 150, (52, 120, 74), white, [('OXYGEN', 52)]); plate('n2', 260, 150, blk, white, [('NITROGEN', 46)]); plate('tools', 420, 150, white, blk, [('TOOLS', 70)]); plate('blank', 60, 60, (236, 236, 230), blk, [('', 10)])
    a = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; return lin(a), np.dstack([np.full((S, S, 2), .50196), np.full((S, S), .5)]), at
def ink(q):
    """What is painted or written straight onto things. Blue: .5 at the edge of a letter, more inside"""
    K = 4; im = Image.new('L', (S * K, S * K), 0); d = ImageDraw.Draw(im); at = {}; X = [24]; Y = [24]; H = [0]
    def word(name, t, s, f='bahnschrift.ttf', pad=40, turn=0):
        F = FONT(f, s); F.set_variation_by_name('Bold SemiCondensed') if f == 'bahnschrift.ttf' else 0; b = d.textbbox((0, 0), t, font=F); w, h = b[2] - b[0] + pad * 2, b[3] - b[1] + pad * 2
        if X[0] + w > S * K: X[0] = 24; Y[0] += H[0]; H[0] = 0
        assert Y[0] + h <= S * K, (name, Y[0], h); d.text((X[0] + pad - b[0], Y[0] + pad - b[1]), t, font=F, fill=255); at[name] = [X[0] / S / K, Y[0] / S / K, w / S / K, h / S / K]; X[0] += w; H[0] = max(H[0], h)
    for i in range(1, 8): word(f'n{i}', str(i), 620)
    word('KITTIWAKE', 'KITTIWAKE', 330); word('CARGO', 'CARGO HOLD', 330)
    for i, t in enumerate(['K 014', 'K 022', 'K 031', 'K 037']): word(f'k{i}', t, 300)
    for i, t in enumerate(['ENGINES', 'LABORATORY', 'CABINS', 'COMMONS', 'GARDEN', 'BRIDGE']): word('w' + t, t, 250)
    for i, t in enumerate(['1073', '1158', '1071', '1407', '88', '1332', '412', '57', 'SOAP', 'WINTER', 'fragile!', 'garden', 'ask first', 'YEAR 7', 'spare', 'no. 6']): word(f'h{i}', t, 210, 'Inkfree.ttf')
    word('TERN', 'TERN 2', 250)
    for i, t in enumerate(['THIS SIDE UP', 'MAX 400 KG', 'TIE DOWN HERE', 'OPEN', 'CLOSED', 'LIFT']): word(f's{i}', t, 190)
    x, y = X[0], Y[0]; r = 330
    if x + r * 2 > S * K: x, y = 24, Y[0] + H[0]
    assert y + r <= S * K; d.polygon([(x + 60, y + 165), (x + 200, y + 60), (x + 200, y + 125), (x + 560, y + 125), (x + 560, y + 205), (x + 200, y + 205), (x + 200, y + 270)], fill=255); at['arrow'] = [x / S / K, y / S / K, 620 / S / K, r / S / K]
    a = np.asarray(im) > 127; f = 7. * K; sd = np.where(a, distance_transform_edt(a), -distance_transform_edt(~a)) / f; v = np.asarray(Image.fromarray(np.clip(.5 + sd * .5, 0, 1).astype(np.float32)).resize((S, S), Image.BOX)); return np.ones((S, S, 3)), np.dstack([np.full((S, S, 2), .50196), v]), at
def dirt(q):
    """Soft marks: 0 a smear under a bolt, 1 the shadow of many hands, 2 scuffs of boots, 3 a dried ring, 4 long scratches, 5 a dusty corner, 6 a taped cross, 7 a spill. Sixteen cells"""
    a = np.zeros((S, S)); n = S // 4; y, x = np.mgrid[0:n, 0:n] / n * 2 - 1; r = np.hypot(x, y); edge = np.clip((1 - np.maximum(abs(x), abs(y))) * 5, 0, 1); C = lambda s: gaussian_filter(q.random((n, n)), s, mode='wrap'); nz = lambda s: (lambda c: (c - c.min()) / (c.max() - c.min()))(C(s)); at = {}
    def lines(k, long, wide, a0, sp, box=.8):
        im = Image.new('L', (n * 2, n * 2), 0); e = ImageDraw.Draw(im)
        for _ in range(k):
            px, py = (q.random(2) * 2 - 1) * box; t = q.normal(a0, sp); l = long * (.2 + q.random()); P = []
            for _ in range(8): P.append(((px * .5 + .5) * n * 2, (py * .5 + .5) * n * 2)); px += math.cos(t) * l / 8; py += math.sin(t) * l / 8; t += q.normal() * .08
            e.line(P, fill=int(255 * (.3 + .7 * q.random())), width=max(1, int(wide * (.5 + q.random()))))
        return gaussian_filter(np.asarray(im.resize((n, n), Image.LANCZOS), float) / 255, .7) * edge
    for i in range(16):
        k = i % 8
        if k == 0: v = np.exp(-(x / .10) ** 2) * np.clip(1 - np.maximum(y, -y * 6), 0, 1) ** 1.5 * (.5 + .5 * nz(6)) * edge
        elif k == 1: v = np.clip(1 - r, 0, 1) ** 1.2 * (.25 + .75 * nz(12)) * (.6 + .4 * nz(3)) * edge
        elif k == 2: v = lines(26, .35, 9, .3, .5) * (.4 + .6 * nz(2))
        elif k == 3: v = np.exp(-((r - .62) / .035) ** 2) * (.35 + .65 * nz(8)) + .12 * (r < .62) * nz(10)
        elif k == 4: v = lines(46, .9, 2, .1, .22)
        elif k == 5: v = np.clip(1 - (y + 1) / 1.2, 0, 1) ** 2 * (.35 + .65 * nz(5)) * np.clip((1 - abs(x)) * 4, 0, 1)
        elif k == 6: v = lines(60, .30, 3, 1.5, .9)
        else: v = np.clip((nz(14) - .45 - .25 * r) * 6, 0, 1) * edge * (.7 + .3 * nz(3))
        a[(i // 4) * n:(i // 4) * n + n, (i % 4) * n:(i % 4) * n + n] = np.clip(v, 0, 1); at[f'd{i}'] = [(i % 4) / 4, (i // 4) / 4, .25, .25]
    return np.ones((S, S, 3)), np.dstack([np.full((S, S, 2), .50196), a]), at
def knit(q):
    """Stocking stitch: eight columns of small V, thick wool"""
    y, x = np.mgrid[0:S, 0:S] / S; n = 8; u = x * n % 1 - .5; side = np.sign(u); a = np.abs(u); v = (y * n * 1.25 // 1 * 0 + y * 10 - a * 1.15) % 1; r = np.clip(1 - ((a - .25) / .27) ** 2, 0, 1) ** .5; t = np.clip(1 - ((v - .5) / .5) ** 2, 0, 1) ** .5; h = r * (.35 + .65 * t); ply = np.sin((v * 2 + a * 5) * 6.28) * .06; fuzz = cloud(q, 1.2) * .03; d = .62 * (.42 + .58 * h + ply * h + fuzz); return gray(d), relief(gaussian_filter(h + ply * h, 2, mode='wrap'), 9.)
def sheet_(w, h, col): return Image.new('RGB', (w, h), col)
def art(q):
    """What hangs on the walls: a child's drawings in wax crayon, small pictures from Earth (all made up here), the menu, the roster and the calendar"""
    im = Image.new('RGB', (S * 2, S * 2), (232, 228, 214)); at = {}; X, Y, H = [0], [0], [0]
    def cell(name, w, h):
        if X[0] + w > S * 2: X[0] = 0; Y[0] += H[0] + 8; H[0] = 0
        x, y = X[0], Y[0]; assert y + h <= S * 2, name; at[name] = [x / S / 2, y / S / 2, w / S / 2, h / S / 2]; X[0] += w + 8; H[0] = max(H[0], h); return x, y
    C_ = dict(k=(38, 36, 40), r=(196, 44, 34), b=(38, 78, 168), g=(52, 128, 62), y=(236, 186, 30), o=(226, 120, 30), n=(120, 72, 38), p=(232, 140, 150), l=(110, 170, 214), v=(120, 70, 150))
    def draw(name, f, w=500, h=372, paper=(238, 234, 222)):
        col, a = Image.new('RGB', (w, h), (0, 0, 0)), Image.new('L', (w, h), 0); dc, da = ImageDraw.Draw(col), ImageDraw.Draw(a)
        def line(P, c='k', wd=7, close=False, amp=2.2):
            P = [np.array(p, float) for p in P]; P = P + [P[0]] if close else P; o = []
            for p, r in zip(P, P[1:]): m = max(2, int(np.linalg.norm(r - p) / 14)); o += [p + (r - p) * t / m for t in range(m)]
            o = np.array(o + [P[-1]]); o = o + gaussian_filter(q.normal(size=o.shape), (1.3, 0)) * amp * 2.2; pts = [tuple(p) for p in o]; [e.line(pts, fill=v, width=wd, joint='curve') for e, v in ((dc, C_[c]), (da, 255))]; [e.ellipse([p[0] - wd / 2, p[1] - wd / 2, p[0] + wd / 2, p[1] + wd / 2], fill=v) for p in (pts[0], pts[-1]) for e, v in ((dc, C_[c]), (da, 255))]
        def round_(cx, cy, rx, ry, c='k', wd=7, a0=0, a1=6.5): line([(cx + rx * math.cos(t), cy + ry * math.sin(t)) for t in np.linspace(a0, a1, 22)], c, wd)
        def fill(cx, cy, rx, ry, c, wd=9, slope=.5):  # scribbled to and fro, not very carefully
            P = []; k = 1
            for t in np.linspace(-.92, .92, max(5, int(ry * 2 / wd * .8))): e = rx * math.sqrt(1 - t * t); P += [(cx - k * e, cy + t * ry - k * e * slope * .15), (cx + k * e, cy + t * ry + k * e * slope * .15)]; k = -k
            line(P, c, wd, amp=2.8)
        def word(x, y, t, c='k', s=52): F = FONT('Inkfree.ttf', s); [e.text((x, y), t, font=F, fill=v, stroke_width=2, stroke_fill=v) for e, v in ((dc, C_[c]), (da, 255))]
        f(line, round_, fill, word); g = np.clip(.95 + .28 * gaussian_filter(q.normal(size=(h, w)), .8) * 1.6 + .10 * gaussian_filter(q.normal(size=(h, w)), 5) * 6, .25, 1); A = np.asarray(a.filter(__import__('PIL.ImageFilter', fromlist=['x']).GaussianBlur(.7)), float) / 255 * g; pg = np.array(paper) * (1 + .012 * gaussian_filter(q.normal(size=(h, w)), 9)[..., None] * 9); x, y = cell(name, w, h); im.paste(Image.fromarray(np.clip(pg * (1 - A[..., None]) + np.asarray(col, float) * A[..., None], 0, 255).astype(np.uint8)), (x, y))
    def cat(l, r, f, w): f(265, 215, 105, 62, 'o'); r(265, 215, 108, 66, 'k'); f(130, 160, 58, 52, 'o'); r(130, 160, 62, 56, 'k'); l([(82, 125), (78, 66), (118, 104)], 'k'); l([(146, 104), (180, 62), (184, 128)], 'k'); [l([(x, 268), (x - 4, 326), (x - 20, 330)], 'k') for x in (198, 232, 300, 338)]; l([(368, 200), (420, 170), (430, 110), (404, 78)], 'o', 15); r(108, 150, 10, 13, 'g', 9); r(154, 150, 10, 13, 'g', 9); l([(124, 178), (138, 178), (131, 187)], 'r', 6, True); [l([(100 - 6, 186 + k * 8), (22, 176 + k * 18)], 'k', 3) for k in range(3)]; [l([(164, 186 + k * 8), (236, 172 + k * 16)], 'k', 3) for k in range(3)]; w(318, 16, 'A CAT', 'r', 56)
    def ship_(l, r, f, w): l([(200, 60), (190, 300), (310, 300), (300, 60)], 'k', 8, True); [l([(196, y), (304, y)], 'k', 5) for y in (96, 132, 168, 204, 240, 272)]; l([(200, 60), (250, 14), (300, 60)], 'b', 9); [r(x, y, 9, 9, 'y', 9) for x, y in ((222, 114), (276, 114), (250, 150), (222, 186), (276, 222))]; [f(x, 334, 16, 30, 'r', 8) for x in (218, 250, 282)]; [l([(x - 9, y), (x + 9, y)], 'y', 5) or l([(x, y - 9), (x, y + 9)], 'y', 5) for x, y in ((60, 60), (110, 180), (52, 270), (400, 70), (450, 190), (386, 280), (140, 90))]; w(352, 116, 'us', 'b', 60)
    def folk(l, r, f, w):
        for x, h_, c in ((80, 190, 'b'), (180, 210, 'g'), (290, 200, 'r'), (396, 110, 'v')): y = 330 - h_; r(x, y, 26, 28, 'k'); l([(x, y + 28), (x, y + 28 + h_ * .42)], c, 16); l([(x, y + 28 + h_ * .42), (x - 22, 338)], 'k'); l([(x, y + 28 + h_ * .42), (x + 22, 338)], 'k'); l([(x - 48, y + 66), (x, y + 48), (x + 48, y + 66)], c, 9); l([(x - 10, y + 8), (x, y + 14), (x + 10, y + 8)], 'r', 4); [l([(x + e, y - 6), (x + e + 1, y - 4)], 'k', 6) for e in (-9, 9)]
        w(420, 120, 'me', 'v', 48); l([(20, 344), (480, 346)], 'g', 9)
    def tree(l, r, f, w): f(250, 128, 118, 82, 'g', 12); r(250, 128, 122, 86, 'g'); l([(236, 206), (232, 330)], 'n', 22); l([(264, 206), (268, 330)], 'n', 22); [f(x, y, 9, 9, 'r', 7) for x, y in ((190, 110), (250, 80), (300, 140), (220, 165))]; [l([(x - 24, y - 12), (x, y), (x + 24, y - 12)], 'k', 5) for x, y in ((70, 70), (420, 60), (446, 130))]; l([(20, 338), (480, 336)], 'n', 12)
    def home(l, r, f, w): [l([(q.uniform(20, 480), q.uniform(16, 356)) for _ in range(2)][:1] * 2, 'b', 9) for _ in range(46)]; f(270, 170, 13, 13, 'y', 9); r(270, 170, 52, 50, 'r', 9); l([(330, 210), (392, 262)], 'r', 7); w(342, 262, 'HOME', 'r', 56)
    def fish(l, r, f, w): f(230, 190, 110, 56, 'l'); r(230, 190, 114, 60, 'b'); l([(340, 190), (414, 130), (408, 252)], 'b', 9, True); r(168, 172, 9, 9, 'k', 9); l([(128, 210), (150, 218), (166, 210)], 'r', 6); [r(80 - k * 12, 120 - k * 34, 10 + k * 3, 10 + k * 3, 'l', 5) for k in range(3)]; [l([(x, 356), (x + 14, 316), (x - 6, 280), (x + 8, 250)], 'g', 9) for x in (60, 420, 460)]
    def cook(l, r, f, w): r(150, 116, 36, 38, 'k'); f(150, 58, 40, 24, 'l', 10); r(150, 58, 42, 26, 'k', 5); l([(150, 154), (150, 270)], 'k', 24); l([(150, 180), (250, 214)], 'k', 9); l([(130, 270), (120, 344)], 'k'); l([(168, 270), (180, 344)], 'k'); l([(262, 230), (268, 330), (402, 330), (408, 230)], 'k', 9, True); f(335, 250, 62, 14, 'r', 9); [l([(x, 204), (x + 14, 178), (x - 8, 150), (x + 8, 122)], 'l', 6) for x in (300, 336, 372)]; l([(130, 130), (150, 140), (172, 128)], 'r', 5); w(288, 40, 'SOUP', 'o', 62)
    def rain(l, r, f, w): f(250, 70, 150, 40, 'l', 11); r(250, 70, 156, 46, 'b'); [l([(x + y * .1, y), (x + y * .1 - 8, y + 26)], 'b', 5) for x in range(90, 420, 36) for y in (136 + (x * 7) % 30, 196 + (x * 5) % 30, 256 + (x * 3) % 26)]; l([(150, 340), (150, 250), (330, 250), (330, 340)], 'r', 9, True); l([(134, 252), (240, 178), (346, 252)], 'n', 11); l([(222, 338), (222, 290), (260, 290), (260, 338)], 'k', 6)
    for n, f in (('cat', cat), ('ship', ship_), ('folk', folk), ('tree', tree), ('home', home), ('fish', fish), ('cook', cook), ('rain', rain)): draw('a' + n, f)
    # pictures from Earth, 5 to 4, printed small and a little faded
    w, h = 400, 280; yy, xx = np.mgrid[0:h, 0:w] / h; N = lambda s, k=1: (lambda a: (a - a.min()) / (a.max() - a.min()))(gaussian_filter(q.random((h, w)), (s, s * k))); mix = lambda a, b, t: np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]
    def ridge(base, amp, s): r = gaussian_filter(q.normal(size=w * 2), s)[w // 2:w // 2 + w]; return base + amp * r / np.abs(r).max()
    def sea(): t = np.clip(yy / .55, 0, 1); a = mix((70, 96, 140), (246, 178, 110), t ** 1.6); a = np.where((yy > .55)[..., None], mix((206, 140, 96), (22, 44, 66), np.clip((yy - .55) / .45, 0, 1) ** .6) * (.75 + .5 * N(1.2, 9)[..., None]), a); d = np.hypot(xx - .8, yy - .49); return a + np.exp(-(d / .045) ** 2)[..., None] * 120 + np.exp(-d / .2)[..., None] * 40
    def hills(): a = mix((112, 150, 190), (226, 222, 210), np.clip(yy / .6, 0, 1)); [a.__setitem__(yy > ridge(b, m, s)[None], c * np.ones(3)) for b, m, s, c in ((.40, .14, 16, np.array((128, 146, 166))), (.52, .10, 22, np.array((92, 116, 128))), (.66, .08, 30, np.array((62, 88, 74))), (.82, .05, 40, np.array((44, 66, 40))))]; return a * (.94 + .12 * N(2)[..., None])
    def wood(): a = mix((196, 206, 170), (60, 84, 44), np.clip(yy * 1.0, 0, 1)) * (.7 + .6 * N(6)[..., None]); [a.__setitem__(np.abs(xx - c + .01 * np.sin(yy * 7 + c * 9)) < .012 + .02 * z, np.array((46, 38, 30)) * (1.6 - z)) for c, z in zip(q.uniform(0, 1.43, 17), np.linspace(.1, 1, 17))]; return a
    def town(): a = mix((12, 18, 44), (120, 84, 90), np.clip(yy / .6, 0, 1) ** 2); r = .62 - np.repeat(q.uniform(.02, .30, 26), 16)[:w]; b = yy > r[None]; a[b] = (18, 20, 30); l = (q.random((h // 7 + 1, w // 6 + 1)) > .62).repeat(7, 0).repeat(6, 1)[:h, :w] & b & ((np.arange(h) % 7 > 2)[:, None]) & ((np.arange(w) % 6 > 2)[None]) & (yy < .8); a[l] = (244, 196, 110); k = yy > .8; a[k] = (a[::-1][int(h * .0):][k] * .0 + mix((60, 48, 60), (10, 12, 24), np.clip((yy - .8) / .2, 0, 1))[k]); return a
    def field(): a = mix((84, 134, 196), (206, 222, 230), np.clip(yy / .5, 0, 1)); c = np.clip(N(16, 2) * 2.2 - 1.1, 0, 1) * (yy < .5); a = a * (1 - c[..., None]) + 246 * c[..., None]; g = yy > .52 + .02 * np.sin(xx * 4); a[g] = (mix((206, 176, 76), (150, 118, 40), np.clip((yy - .5) / .5, 0, 1)) * (.8 + .4 * N(1, 3)[..., None]))[g]; return a
    def dunes(): a = mix((136, 164, 196), (232, 206, 170), np.clip(yy / .5, 0, 1)); [a.__setitem__(yy > ridge(b, .07, s)[None], np.array(c)) for b, s, c in ((.48, 40, (206, 150, 96)), (.60, 50, (190, 124, 70)), (.76, 60, (214, 156, 98)))]; return a * (.95 + .1 * N(3)[..., None])
    for n, f in (('sea', sea), ('hills', hills), ('wood', wood), ('town', town), ('field', field), ('dunes', dunes)):
        a = np.clip(f(), 0, 255); a = a * .88 + np.array((236, 226, 206)) * .12; e = Image.new('RGB', (w + 28, h + 28), (236, 233, 224)); e.paste(Image.fromarray(a.astype(np.uint8)), (14, 14)); x, y = cell('p' + n, w + 28, h + 28); im.paste(e, (x, y))
    d = ImageDraw.Draw(im); T = lambda x, y, t, s, c, f='Inkfree.ttf', a='la': d.text((x, y), t, font=FONT(f, s), fill=c, anchor=a, stroke_width=1 if f == 'Inkfree.ttf' else 0, stroke_fill=c)
    w, h = 430, 560; x, y = cell('menu', w, h); im.paste(Image.fromarray(np.clip(np.array((44, 50, 48)) * (1 + .5 * (gaussian_filter(q.random((h, w)), (3, 30)) - .5)[..., None] * 3), 0, 255).astype(np.uint8)), (x, y)); chalk = (226, 224, 212); T(x + 215, y + 20, 'TODAY', 66, chalk, a='ma'); d.line([x + 60, y + 104, x + 372, y + 100], fill=chalk, width=4); [T(x + 40, y + 122 + k * 56, t, 46, c) for k, (t, c) in enumerate((('bean soup', chalk), ('bread', chalk), ('onions', chalk)))]; T(x + 215, y + 306, 'TOMORROW', 54, (236, 196, 110), a='ma'); [T(x + 40, y + 378 + k * 54, t, 44, chalk) for k, t in enumerate(('beans,', 'but differently', '(oats for Tomek)'[:0]))]
    w, h = 560, 400; x, y = cell('duty', w, h); d.rectangle([x, y, x + w, y + h], fill=(236, 236, 232)); d.rectangle([x, y, x + w, y + 54], fill=(34, 74, 138)); T(x + 20, y + 10, 'DISHES  ·  YEAR 11', 34, (236, 236, 230), 'arialbd.ttf')
    for k in range(8): d.line([x + 120 + k * 62, y + 54, x + 120 + k * 62, y + h], fill=(150, 152, 156), width=2)
    for k in range(7): yy_ = y + 54 + k * 49; d.line([x, yy_, x + w, yy_], fill=(150, 152, 156), width=2); T(x + 14, yy_ + 10, f'DECK {k + 1}', 24, (40, 40, 44), 'arialbd.ttf'); [d.ellipse([x + 138 + j * 62, yy_ + 12, x + 164 + j * 62, yy_ + 38], fill=[(190, 40, 32), (38, 84, 160), (58, 130, 70), (232, 180, 40)][int(q.integers(4))]) for j in range(7) if q.random() < .42]
    w, h = 330, 400; x, y = cell('day', w, h); d.rectangle([x, y, x + w, y + h], fill=(240, 238, 230)); d.rectangle([x, y, x + w, y + 92], fill=(178, 38, 30)); T(x + 165, y + 46, 'YEAR 11', 54, (244, 240, 232), 'arialbd.ttf', 'mm'); T(x + 165, y + 222, '4018', 132, (30, 30, 34), 'arialbd.ttf', 'mm'); T(x + 165, y + 336, 'days', 50, (90, 90, 96), 'arial.ttf', 'mm')
    w, h = 1300, 130; x, y = cell('grow', w, h); d.rectangle([x, y, x + w, y + h], fill=(214, 176, 124)); [d.line([x + k * w / 60, y + h, x + k * w / 60, y + h - (34 if k % 5 else 62)], fill=(70, 48, 30), width=3) for k in range(1, 60)]  # how tall she was, from .3 to 1.4 meters, lying on its side
    for k, t in enumerate((.70, .82, .92, 1.00, 1.07, 1.14, 1.20, 1.26, 1.31)): xx_ = x + (t - .3) / 1.1 * w; d.line([xx_, y + 6, xx_ + q.normal() * 2, y + h - 40], fill=[(186, 34, 30), (34, 74, 158), (40, 110, 60)][k % 3], width=6); e = Image.new('L', (60, 60), 0); ImageDraw.Draw(e).text((30, 30), str(k + 1), font=FONT('Inkfree.ttf', 52), fill=255, anchor='mm', stroke_width=2, stroke_fill=255); e = e.rotate(90); im.paste([(186, 34, 30), (34, 74, 158), (40, 110, 60)][k % 3], (int(xx_) - 56, y + 6), e)
    # what is printed, typed and written for the walls of the commons
    X[0] += 4; w, h = 380, 110; x, y = cell('latch', w, h); d.rectangle([x, y, x + w, y + h], fill=(236, 236, 230)); T(x + w / 2, y + h / 2, 'CLOSE THE LATCH', 38, (30, 30, 34), 'arialbd.ttf', 'mm'); X[0], Y[0], H[0] = 338, 1782, 0
    w, h = 380, 172; x, y = cell('exting', w, h); d.rectangle([x, y, x + w, y + h], fill=(186, 34, 30)); d.rectangle([x + 8, y + 8, x + w - 8, y + h - 8], outline=(232, 232, 228), width=5); [T(x + w / 2, y + 54 + k * 66, t, f, (236, 236, 230), 'arialbd.ttf', 'mm') for k, (t, f) in enumerate((('FIRE', 68), ('EXTINGUISHER', 42)))]
    w, h = 300, 258; x, y = cell('numbers', w, h); d.rectangle([x, y, x + w, y + h], fill=(238, 236, 226)); T(x + 150, y + 10, 'NUMBERS', 30, (30, 30, 34), 'arialbd.ttf', 'ma'); [(T(x + 16, y + 52 + k * 28, t, 24, (40, 40, 44), 'arial.ttf'), T(x + w - 16, y + 52 + k * 28, n, 25, (40, 40, 44), 'arialbd.ttf', 'ra')) for k, (t, n) in enumerate((('Bridge', '71'), ('Garden', '61'), ('Galley', '51'), ('Cabins', '41'), ('Sick bay', '31'), ('Cargo hold', '21'), ('Engines', '11')))]
    for i, (bg, lines) in enumerate((((240, 226, 150), ('Choir', 'Tuesday, 7 pm', 'deck 5')), ((236, 236, 230), ('Found:', 'one gray sock', 'ask in cabin 4')), ((186, 212, 226), ('Haircuts', 'Thursday', 'deck 4')), ((238, 214, 196), ('Swap: blue', 'wool for green', 'deck 3')))):
        w, h = 244, 176; x, y = cell(f'note{i}', w, h); d.rectangle([x, y, x + w, y + h], fill=bg); [T(x + 122, y + 36 + k * 50, t, 34 if k else 42, [(30, 44, 110), (30, 30, 34), (150, 30, 26), (24, 70, 50)][i], a='mm') for k, t in enumerate(lines)]
    a = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; return lin(a), np.dstack([np.full((S, S, 2), .50196), np.full((S, S), .5)]), at
def books(q):
    """The backs of books, and the labels on Renzo's nine jars"""
    K = 2; im = Image.new('RGB', (S * K, S * K), (200, 196, 184)); d = ImageDraw.Draw(im); at = {}; W_ = ['BIRDS', 'KNOTS', 'TIDES', 'SOIL', 'BREAD', 'WEATHER', 'ATLAS', 'RIVERS', 'TREES', 'MOTORS', 'STARS', 'CHESS', 'LETTERS', 'OPTICS', 'HARBORS', 'WINTER', 'SONGS', 'ISLANDS', 'MAPS', 'INSECTS', 'BRIDGES', 'POEMS', 'CLOUDS', 'STONES', 'ROOFS', 'WHALES', 'SEEDS', 'GLASS', 'CLOCKS', 'ORCHARDS', 'STORIES', 'NIGHT', 'WOOL', 'WELLS', 'MOSSES', 'TRAINS']
    P = [(122, 34, 28), (28, 58, 92), (38, 78, 60), (196, 162, 96), (88, 66, 48), (206, 198, 180), (64, 62, 70), (168, 92, 36), (92, 116, 130), (112, 40, 62), (54, 92, 104), (182, 176, 150)]
    for i in range(36):
        w, h = 106, 900; x, y = (i % 18) * 113 + 4, (i // 18) * 912 + 4; c = np.array(P[int(q.integers(len(P)))]) * q.uniform(.82, 1.12); g = np.linspace(-1, 1, w)[None, :, None]; t = c * (1 - .30 * g ** 4) * (1 + .05 * gaussian_filter(q.normal(size=(h, w)), .8)[..., None] * 2); im.paste(Image.fromarray(np.clip(t, 0, 255).astype(np.uint8)), (x, y)); f = tuple(int(v) for v in ((236, 214, 150) if c.mean() < 125 else (44, 38, 34))); [d.rectangle([x, y + k, x + w - 1, y + k + 7], fill=f) for k in ((60, 84, 820) if i % 3 == 0 else (40, 850) if i % 3 == 1 else ())]
        s = Image.new('L', (560, w), 0); ImageDraw.Draw(s).text((280, w / 2), W_[i], font=FONT(['georgiab.ttf', 'arialbd.ttf', 'timesbd.ttf', 'bahnschrift.ttf'][int(q.integers(4))], 62), fill=255, anchor='mm'); s = s.rotate(-90, expand=True); im.paste(f, (x, y + 170), s); at[f'b{i}'] = [x / S / K, y / S / K, w / S / K, h / S / K]; at[f'c{i}'] = [*(float(v) for v in lin(np.clip(c, 0, 255) / 255)), 0]  # and its color, for the rest of the book
    for i, t in enumerate(['BEANS', 'RICE', 'FLOUR', 'OATS', 'LENTILS', 'ONION', 'SALT', 'TEA', 'SUGAR']): w, h = 214, 150; x, y = 4 + i * 224, 1840; d.rectangle([x, y, x + w, y + h], fill=(238, 232, 212)); d.rectangle([x + 7, y + 7, x + w - 7, y + h - 7], outline=(150, 40, 30), width=4); d.text((x + w / 2, y + h / 2), t.lower(), font=FONT('Inkfree.ttf', 58), fill=(36, 40, 70), anchor='mm', stroke_width=1, stroke_fill=(36, 40, 70)); at[f'j{i}'] = [x / S / K, y / S / K, w / S / K, h / S / K]
    a = np.asarray(im.resize((S, S), Image.LANCZOS), np.float32) / 255; return lin(a), np.dstack([np.full((S, S, 2), .50196), np.full((S, S), .5)]), at
def main(src, out):
    os.makedirs(out, exist_ok=True); mean = []; cells = {}
    for n, (i, _) in LAY.items():
        q = np.random.default_rng(11 + i)
        if n in ('signs', 'ink', 'dirt', 'art', 'books'): d, r, at = globals()[n](q); cells[n] = {k: [round(v, 5) for v in c] for k, c in at.items()}
        elif n == 'metal': d, r = scan(src, 'Metal009', .6, .3)
        elif n == 'card': d, r = scan(src, 'Cardboard004', .4, .85)
        elif n == 'ply': d, r = scan(src, 'ph_plywood', .4, .9)
        elif n == 'plast': d, r = scan(src, 'Rubber004', .9, 0, .16); r[..., :2] = .50196 + (r[..., :2] - .50196) * .22
        elif n == 'rubber': d, r = scan(src, 'Rubber004', .5, 0)
        elif n == 'wood': d, r = scan(src, 'ph_oak_veneer_01', .7, .9, 1.25); d, r = np.rot90(d), np.rot90(r); r = np.dstack([1.00392 - r[..., 1], r[..., 0], r[..., 2]])  # the grain runs along x, as Geo.box wants it
        elif n == 'cork': d, r = scan(src, 'Cork004', .7, .8)
        elif n == 'leather': d, r = scan(src, 'Leather037', .9, 0, .5)
        elif n == 'weave': d, r = scan(src, 'Carpet016', .8, 0)
        else: d, r = globals()[n](q)
        mean.append([1, 1, 1] if i in RAW else [round(float(v), 4) for v in d.mean((0, 1))]); Image.fromarray((np.clip(srgb(d), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}c.png'); Image.fromarray((np.clip(r, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}n.png'); print(n, mean[-1])
    json.dump(dict(size=S, mean=mean, names=list(LAY)), open(f'{out}/stack.json', 'w')); json.dump(cells, open(f'{out}/cells.json', 'w'))
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
