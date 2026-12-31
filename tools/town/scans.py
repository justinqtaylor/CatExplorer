# python -I scans.py <folder with the downloads> <out> : the picture stack of the town, one color and one relief picture per layer (normal x, normal y, height), and the sky.
# All of it is CC0: Poly Haven (names in small letters) and ambientCG (names like Bricks01). The colors are divided by their average in the shader, so that the tint of a wall is its real color.
import sys, os, io, glob, json, zipfile, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
Image.MAX_IMAGE_PIXELS = None; src, out = sys.argv[1:3]; S = 1024; os.makedirs(out, exist_ok=True)
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4); srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
# name: how far slow patches are evened out, saturation, [part of the height that is used]
SCANS = [('WoodSiding011', .75, .35), ('WoodSiding009', .7, .0), ('wood_peeling_paint_weathered', .6, .5), ('roof_slates_03', .8, .8, 135 / 2048, 1974 / 2048), ('red_brick', .5, .9), ('PavingStones123', .45, .85), ('asphalt_02', .6, .6), ('concrete_floor_worn_001', .3, .6), ('stone_brick_wall_001', .6, .45), ('old_planks_02', .5, .5), ('Grass005', .5, .8), ('Ground037', .35, .9), ('sandy_gravel', .6, .9), ('bark_brown_02', .7, .45)]
def load(n, m):
    if os.path.exists(f'{src}/{n}.zip'): z = zipfile.ZipFile(f'{src}/{n}.zip'); k = dict(d='_Color.', n='_NormalGL.', h='_Displacement.')[m]; return Image.open(io.BytesIO(z.read(next(q for q in z.namelist() if k in q))))
    return Image.open(f"{src}/{n}_{dict(d='diff', n='nor_gl', h='disp')[m]}.jpg")
def one(i, spec):
    n, flat, sat, *cut = spec; g = lambda im: im.crop((0, round(cut[0] * im.height), im.width, round(cut[1] * im.height))) if cut else im
    d = lin(np.asarray(g(load(n, 'd')).convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255); raw = d.copy(); b = np.stack([gaussian_filter(d[..., c], S / 9, mode='wrap') for c in range(3)], -1); m = d.mean((0, 1)); d = d * (1 - flat) + flat * d * m / np.maximum(b, 1e-3); l = d.mean(-1, keepdims=True); d = l + (d - l) * sat
    h = np.asarray(g(load(n, 'h')).convert('F').resize((S, S), Image.BILINEAR), np.float32); h = h - gaussian_filter(h, S / 7, mode='wrap'); lo, hi = np.percentile(h, [.5, 99.5]); h = np.clip((h - lo) / max(hi - lo, 1e-6), 0, 1)
    if n.startswith('wood_peeling'): r = np.clip((raw[..., 0] - raw[..., 2]) / raw.mean(), 0, None); h = np.clip(gaussian_filter(r, .7) / np.percentile(r, 97), 0, 1); w = raw[r > np.percentile(r, 85)].mean(0); d = d * .0 + (raw.mean(-1, keepdims=True) * .5 + raw.mean() * .5) * np.array([1.0, .93, .84])  # height: where the paint is gone
    q = np.asarray(g(load(n, 'n')).convert('RGB').resize((S, S), Image.LANCZOS), np.float32) / 255; r = np.dstack([q[..., 0], q[..., 1], h]); r[..., :2] += .50196 - r[..., :2].mean((0, 1)); t = 0
    for k, v, ql, sub in (('c', srgb(np.clip(d, 0, 1)), 64, '4:2:0'), ('n', np.clip(r, 0, 1), 60, '4:4:4')): p = f'{out}/s{i}{k}.avif'; Image.fromarray((np.clip(v, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=ql, subsampling=sub, speed=5); t += os.path.getsize(p)
    return [round(float(v), 4) for v in d.mean((0, 1))], t
def hdr(p):
    f = open(p, 'rb').read(); a = f.index(b'\n\n') + 2; e = f.index(b'\n', a); _, H, _, W = f[a:e].split(); H, W = int(H), int(W); from numba import njit
    @njit
    def run(b, H, W):
        o = np.zeros((H, W, 4), np.uint8); q = 0
        for y in range(H):
            q += 4
            for c in range(4):
                x = 0
                while x < W:
                    n = b[q]; q += 1
                    if n > 128:
                        for k in range(n - 128): o[y, x, c] = b[q]; x += 1
                        q += 1
                    else:
                        for k in range(n): o[y, x, c] = b[q]; q += 1; x += 1
        return o
    o = run(np.frombuffer(f[e + 1:], np.uint8), H, W); return o[..., :3].astype(np.float32) * np.exp2(o[..., 3:].astype(np.float32) - 136)
def sky():
    a = hdr(f'{src}/sky.hdr'); H, W = a.shape[:2]; u = a[:H // 2]; l = u @ np.array([.2126, .7152, .0722], np.float32); y, x = np.unravel_index(gaussian_filter(l[::4, ::4], 2).argmax(), (H // 8, W // 4)); el = 90 - (y * 4 + 2) / H * 180; az = (x * 4 + 2) / W
    el_ = np.deg2rad(90 - (np.arange(H // 2) + .5) / H * 180)[:, None, None]; dw = np.cos(el_) * (np.pi / H) * (2 * np.pi / W); far = l[..., None] < 30; E = (u * far * np.sin(el_) * dw).sum((0, 1)); Sn = (u * ~far * dw).sum((0, 1)); print('sky', u.shape, 'sun at', round(az, 4), 'height', round(el, 1), 'light from the sky', E, 'sun', Sn, 'peak', l.max(), 'median', np.median(l))
    M = 6.0; k = float(3.0 / E.mean()); e = np.clip(u * k / M, 0, 1) ** (1 / 2.4); Image.fromarray((e * 255 + .5).astype(np.uint8)).save(f'{out}/sky.avif', quality=62, subsampling='4:2:0', speed=5); print(round(os.path.getsize(f'{out}/sky.avif') / 1e6, 2), 'MB sky'); return dict(max=M, sun=[round(float(az), 5), round(float(el), 3)], light=[round(float(v * k), 3) for v in E])
if __name__ == '__main__':
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(5) as ex: s = ex.submit(sky); R = list(ex.map(lambda q: one(*q), enumerate(SCANS))); s = s.result()
    json.dump(dict(size=S, names=[q[0] for q in SCANS], mean=[q[0] for q in R], sky=s), open(f'{out}/stack.json', 'w')); print(round(sum(q[1] for q in R) / 1e6, 1), 'MB scans')
