# python names.py <game>: the wall the people signed who built the Kittiwake, painted with a brush in several colors, and at the bottom the print of a paw. Writes src/levels/space/data/names.webp
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
K = 2; W, H = 1024, 640; q = np.random.default_rng(21); F = lambda f, s: ImageFont.truetype('C:/Windows/Fonts/' + f, round(s * K))
BLUE, WHITE, RED, DARK, GREEN = (30, 82, 160), (238, 236, 226), (166, 44, 30), (40, 42, 46), (52, 98, 66)
color = np.zeros((H * K, W * K, 3), np.float32) + 128; alpha = np.zeros((H * K, W * K), np.float32)
yy, xx = np.mgrid[0:H * K, 0:W * K].astype(np.float32); grain = sum(np.sin(xx * a + yy * b + p) for a, b, p in zip(q.normal(0, .35, 14), q.normal(0, .35, 14), q.random(14) * 6.28)) / 5.3
def lay(mask, col, strong=1.):
    """Paint is never even: a brush leaves streaks, and its edge is a little darker"""
    m = np.asarray(mask, np.float32) / 255; soft = np.asarray(mask.filter(ImageFilter.GaussianBlur(3 * K)), np.float32) / 255; a = m * np.clip(.90 + .13 * grain, 0, 1) * strong; c = np.array(col, np.float32) * (1.06 - .16 * (1 - np.clip(soft * 1.4 - .3, 0, 1)))[..., None]; alpha[:] = a + alpha * (1 - a); color[:] = color * (1 - a[..., None]) + c * a[..., None]
def word(t, x, y, s, f, col, turn=0., thick=1.3, under=False):
    im = Image.new('L', (W * K, H * K), 0); d = ImageDraw.Draw(im); d.text((x * K, y * K), t, font=F(f, s), fill=255, anchor='mm', stroke_width=round(thick * K), stroke_fill=255)
    if under: b = d.textbbox((x * K, y * K), t, font=F(f, s), anchor='mm'); pts = [(b[0] + (b[2] - b[0]) * k, b[3] + (6 + 5 * math.sin(k * 5)) * K) for k in np.linspace(0, 1.04, 30)]; d.line(pts, fill=255, width=round(3.4 * K), joint='curve')
    lay(im.rotate(turn, center=(x * K, y * K), resample=Image.BICUBIC), col)
I, S, B, L = 'Inkfree.ttf', 'segoepr.ttf', 'BRADHITC.TTF', 'LHANDW.TTF'
word('We built her', 505, 66, 66, I, WHITE, 1.5, 2.2, True)
for t, x, y, s, f, c, a in (('Marta', 150, 158, 58, I, BLUE, 5), ('Giorgos', 396, 162, 50, S, DARK, -2), ('Big Ana', 660, 160, 56, I, RED, 3), ('Yusuf', 880, 150, 54, S, BLUE, -5), ('P. Lindqvist', 196, 252, 42, L, DARK, 1), ('Hoang', 456, 254, 60, I, GREEN, -4), ('Little Ana', 700, 252, 40, S, RED, 4), ('Femi', 902, 246, 58, I, WHITE, 6), ('Dorotea', 140, 342, 50, I, WHITE, -3), ('Sam from paint', 420, 346, 46, I, BLUE, 2), ('Kwabena', 700, 344, 48, S, DARK, -2), ('Ilse', 900, 340, 58, I, GREEN, 3), ('Teo + Mila', 640, 432, 46, I, RED, -3), ('Night shift', 872, 436, 42, S, WHITE, 2)): word(t, x, y, s, f, c, a)
# The last one is lower than all the others, and somebody has held her paw for it
word('Olive', 236, 520, 62, I, BLUE, 3, 1.8)
im = Image.new('L', (W * K, H * K), 0); d = ImageDraw.Draw(im); X, Y, R = 372 * K, 520 * K, 25 * K
for x, y, rx, ry, t in ((0, .30, .82, .62, 0), (-.95, -.48, .33, .46, -.35), (-.36, -1.08, .33, .48, -.1), (.40, -1.08, .33, .48, .1), (1.0, -.46, .33, .46, .35)):
    p = []
    for k in np.linspace(0, 2 * math.pi, 40, endpoint=False): a, b = math.cos(k) * rx, math.sin(k) * ry; w = 1 + .06 * math.sin(k * 3 + x * 7); b *= 1 if y < 0 else (.80 if b > 0 else 1.05); p.append((X + (x + (a * math.cos(t) - b * math.sin(t)) * w) * R, Y + (y + (a * math.sin(t) + b * math.cos(t)) * w) * R))
    d.polygon(p, fill=255)
lay(im.filter(ImageFilter.GaussianBlur(.8 * K)), BLUE)
a = np.dstack([np.clip(color, 0, 255), np.clip(alpha * 255, 0, 255)]).astype(np.uint8); Image.fromarray(a, 'RGBA').resize((W, H), Image.LANCZOS).save(sys.argv[1] + '/src/levels/space/data/names.webp', quality=66, alpha_quality=60, method=6)
