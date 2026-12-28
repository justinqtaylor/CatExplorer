# python -I surfaces.py <scans> <game>/src/levels/planet/data : the surfaces of the small world, for the ground, the rocks and the trunks. One color picture (soil<i>c) and one relief picture (soil<i>n: normal x, normal y, height) for each.
# All of them are scans from polyhaven.com and ambientcg.com (CC0), see data/LICENSE.txt. Slow patches are evened out, so that they do not show again and again, and the game divides every color by its average (soil.json) and gives it its own.
import sys, os, json, glob, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
S = 1024; lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
# name: scan, how far slow patches are evened out, saturation, contrast, meters across, quality of the color picture
LIST = [('moss', 'Moss003', .85, .75, 1.15, 1.6, 52), ('tundra', 'Ground037', .8, .9, 1.05, 2.2, 52), ('gravel', 'grass_path_2', .75, .8, 1.1, 2.4, 50), ('pebbles', 'ganges_river_pebbles', .5, .9, 1., 1.7, 52), ('sand', 'coast_sand_01', .85, .7, 1.2, 2.2, 50), ('salt', 'mud_cracked_dry_riverbed_002', .8, .5, 1.3, 2.6, 52),
        ('pale', 'rock_boulder_dry', .55, .8, 1., 3.0, 52), ('dark', 'dark_rock_02', .6, .9, 1.25, 3.2, 52), ('red', 'cliff_side', .45, .85, 1., 3.6, 52), ('lichen', 'mossy_rock', .5, 1., 1., 1.8, 54), ('bark', 'sakura_bark', .6, .7, 1., 1.0, 50), ('scaly', 'Bark008', .6, .8, 1., 1.2, 50)]
def find(src, n, k):
    p = f'{src}/tex/{n}/{k}.jpg'; return p if os.path.exists(p) else f'{src}/acg/{n}/{n}_2K-JPG_' + dict(d='Color', n='NormalGL', h='Displacement')[k] + '.jpg'
def tone(d, flat, sat, con):
    b = np.stack([gaussian_filter(d[..., c], S / 8, mode='wrap') for c in range(3)], -1); m = d.mean((0, 1)); d = d * (1 - flat) + flat * d * m / np.maximum(b, 1e-3); l = d.mean(-1, keepdims=True); d = l + (d - l) * sat; m = d.mean((0, 1)); return np.clip(m * (np.maximum(d, 1e-4) / m) ** con, 0, 1)
def main(src, out):
    mean, t = [], 0
    for i, (name, n, flat, sat, con, size, q) in enumerate(LIST):
        im = lambda k, r=Image.LANCZOS: Image.open(find(src, n, k)); d = tone(lin(np.asarray(im('d').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255), flat, sat, con)
        h = im('h'); h = np.asarray(h.convert('I;16') if h.mode.startswith('I') else h.convert('L'), np.float32); h = np.asarray(Image.fromarray(h).resize((S, S), Image.BILINEAR)); h = h - gaussian_filter(h, S / 6, mode='wrap'); lo, hi = np.percentile(h, [1, 99]); h = np.clip((h - lo) / (hi - lo), 0, 1)
        r = np.asarray(im('n').convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255; r = np.dstack([r[..., 0], r[..., 1], h]); mean.append([round(float(v), 4) for v in d.mean((0, 1))])
        for k, a, sub, qq in (('c', srgb(d), '4:2:0', q), ('n', r, '4:4:4', 50)): p = f'{out}/soil{i}{k}.avif'; Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=qq, subsampling=sub, speed=4); t += os.path.getsize(p); print(name, k, os.path.getsize(p) // 1000, 'kB', end='  ')
        print(mean[-1])
    json.dump(dict(names=[a[0] for a in LIST], size=[a[5] for a in LIST], mean=mean), open(f'{out}/soil.json', 'w')); print(round(t / 1e6, 2), 'MB')
if __name__ == '__main__': main(sys.argv[1], sys.argv[2])
