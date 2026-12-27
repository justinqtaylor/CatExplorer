# python surfaces.py <folder with Poly Haven pictures> <out> : the picture stack of the market. One color strip and one relief strip per layer (normal x, normal y, height).
# The colors are divided by their average later, so that the tint of a thing is its real color.
import sys, os, glob, json, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
S = 1024; lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
# name in geo.py: picture, how far slow patches are evened out, saturation, contrast
SCANS = dict(cob=('cobblestone_square', .7, .35, 1.), sett=('square_cobblestone', .6, .3, 1.), snow=('snow_02', .85, .4, .55), slush=('snow_03', .5, .25, 1.), pine=('coated_pine_02', .5, .8, .9), hinoki=('hinoki_planks', .4, .9, 1.), dark=('weathered_planks', .4, .8, 1.), tile=('clay_roof_tiles_03', .5, .55, 1.15), plaster=('painted_plaster_wall', .35, 1., 1.3), old=('white_plaster_02', .3, .8, 1.), fleece=('curly_teddy_natural', .6, .7, 1.), sack=('hessian_230', .5, 1, 1.), wool=('poly_wool_herringbone', .5, 1, 1.), linen=('rough_linen', .5, .4, 1.), leather=('brown_leather', .5, 1, 1.))
ORDER = ['cob', 'sett', 'snow', 'slush', 'pine', 'hinoki', 'dark', 'tile', 'plaster', 'old', 'fleece', 'sack', 'wool', 'linen', 'leather', 'iron', 'atlasA', 'atlasB', 'atlasC', 'paint', 'plates', 'globes', 'signs', 'needle', 'knit', 'atlasD', 'atlasE', 'atlasF', 'wares']
def tone(d, flat, sat, con):
    b = np.stack([gaussian_filter(d[..., c], S / 9, mode='wrap') for c in range(3)], -1); m = d.mean((0, 1)); d = d * (1 - flat) + flat * d * m / np.maximum(b, 1e-3); l = d.mean(-1, keepdims=True); d = l + (d - l) * sat; m = d.mean((0, 1)); return np.clip(m * (np.clip(d, 1e-4, None) / m) ** con, 0, 1)
def scan(src, n, flat, sat, con):
    f = lambda m: Image.open(glob.glob(f'{src}/{n}_{m}_2k.*')[0]); d = tone(lin(np.asarray(f('d').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255), flat, sat, con)
    h = f('h'); h = np.asarray(h.convert('I;16') if h.mode.startswith('I') else h.convert('L'), np.float32); h = np.asarray(Image.fromarray(h).resize((S, S), Image.BILINEAR)); h = h - gaussian_filter(h, S / 7, mode='wrap'); lo, hi = np.percentile(h, [.5, 99.5]); h = np.clip((h - lo) / max(hi - lo, 1e-6), 0, 1); q = np.asarray(f('n').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255; r = np.dstack([q[..., 0], q[..., 1], h]); r[..., :2] += .50196 - r[..., :2].mean((0, 1)); return d, r
def relief(h, k): gx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = 1 / np.sqrt(1 + gx * gx + gy * gy); return np.dstack([gx * n * .5 + .5, gy * n * .5 + .5, np.clip(h, 0, 1)])
def cloud(q, s): a = gaussian_filter(q.random((S, S)), s, mode='wrap'); return (a - a.mean()) / a.std()
def made(n):
    q = np.random.default_rng(5)
    if n == 'iron': a = cloud(q, 2.2) * .5 + cloud(q, 9) * .6 + cloud(q, 40) * .5; d = np.clip(.5 + .06 * a, .1, 1)[..., None] * np.ones(3); return d, relief(np.clip(.5 + .10 * a, 0, 1), 2.2)
    if n == 'paint': a = cloud(q, 1.5) * .3 + cloud(q, 30) * .5; b = gaussian_filter(q.random((S, S)), (1, 40), mode='wrap'); b = (b - b.mean()) / b.std(); d = np.clip(.6 + .012 * a + .010 * b, 0, 1)[..., None] * np.ones(3); return d, relief(.5 + .05 * b + .03 * a, 1.0)
    if n == 'knit':  # thick wool, stitch by stitch: every stitch is a V of two strands, and each strand is spun from finer ones
        nx, ny = 14, 18; y, x = np.mgrid[0:S, 0:S] / S; u, v = x * nx, y * ny; jx, jy = q.normal(size=(ny, nx)) * .05, q.normal(size=(ny, nx)) * .05; H = np.zeros((S, S)); C = np.zeros((S, S))
        for dj in (-1, 0, 1):
            j = np.floor(v).astype(int) + dj; i = np.floor(u).astype(int); a = u - i - .5 - jx[j % ny, i % nx]; b = v - j - jy[j % ny, i % nx]
            for sd in (-1, 1):
                t = np.clip((1.12 - b) / 1.25, 0, 1); c = sd * (.02 + .36 * t ** .75); w = .215 * np.clip(np.sin(np.pi * np.clip(t * .94 + .03, 0, 1)), 0, 1) ** .35 + 1e-4; d = (a - c) / w; h = np.sqrt(np.clip(1 - d * d, 0, None)) * (.72 + .28 * np.sin(np.pi * t)) * ((b > -.13) & (b < 1.12)); f = np.sin((d * 1.6 * sd + t * 3.2) * 6.2832); h = h * (1 + .10 * f); new = h > H; H = np.where(new, h, H); C = np.where(new, .5 + .5 * f, C)
        hair = gaussian_filter(q.random((S, S)), (.6, 2.2), mode='wrap'); hair = (hair - hair.mean()) / hair.std(); H = np.clip(H + .035 * hair, 0, 1); d = np.clip(.10 + .62 * H ** .8 + .05 * C * H + .03 * hair, .02, 1)[..., None] * np.ones(3); return d, relief(H * .9, 1.6)
    return np.full((S, S, 3), .5), relief(np.full((S, S), .5), 1)
def main(src, out, over=None):
    os.makedirs(out, exist_ok=True); mean = []
    for i, n in enumerate(ORDER):
        p = f'{out}/{n}.npz'
        if over and n in over: d, r = over[n]
        elif n in SCANS: d, r = scan(src, *SCANS[n])
        elif os.path.exists(f'{out}/own_{n}_c.png'): d = lin(np.asarray(Image.open(f'{out}/own_{n}_c.png').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255); r = np.asarray(Image.open(f'{out}/own_{n}_n.png').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255
        else: d, r = made(n)
        m = [round(float(v), 4) for v in (np.ones(3) if n in ('atlasA', 'atlasB', 'atlasC', 'atlasD', 'atlasE', 'atlasF', 'plates', 'globes', 'signs', 'needle', 'wares') else d.mean((0, 1)))]; mean.append(m); Image.fromarray((np.clip(srgb(d), 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}c.png'); Image.fromarray((np.clip(r, 0, 1) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}n.png')
    json.dump(dict(size=S, mean=mean, names=ORDER), open(f'{out}/stack.json', 'w')); print(len(ORDER), 'layers')
def ship(out, pub):
    os.makedirs(pub, exist_ok=True); t = 0; info = json.load(open(f'{out}/stack.json'))
    for i in range(len(info['names'])):
        for k, q, sub in (('c', 66, '4:2:0'), ('n', 62, '4:4:4')): p = f'{pub}/s{i}{k}.avif'; Image.open(f'{out}/{i}{k}.png').save(p, quality=q, subsampling=sub, speed=4); t += os.path.getsize(p)
    json.dump(info, open(f'{pub}/stack.json', 'w')); print(round(t / 1e6, 1), 'MB')
if __name__ == '__main__': main(sys.argv[1], sys.argv[2]); len(sys.argv) > 3 and ship(sys.argv[2], sys.argv[3])
