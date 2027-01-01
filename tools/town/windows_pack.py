# python windows_pack.py <folder from windows.py> <public/town> : each shop becomes one picture of 1024 x 1024, the wall above (700 rows, 2.8 m), the display below (320 rows, 1.25 m, cut out)
import sys, numpy as np
from PIL import Image
for i, n in enumerate(['pots', 'shore', 'clothes', 'books', 'cafe', 'art']):
    a = Image.open(f'{sys.argv[1]}/{n}_wall.png').convert('RGBA').resize((1024, 700), Image.LANCZOS); b = Image.open(f'{sys.argv[1]}/{n}_front.png').convert('RGBA'); q = np.asarray(b).astype(float); w = q[..., 3:] / 255; c = Image.fromarray(np.clip(np.concatenate([q[..., :3] * w, q[..., 3:]], -1), 0, 255).astype(np.uint8)).resize((1024, 320), Image.LANCZOS)   # weighted by what is there, so that no pale rim stays
    p = np.asarray(c).astype(float); k = np.maximum(p[..., 3:] / 255, 1e-3); p[..., :3] = np.where(p[..., 3:] > 3, np.clip(p[..., :3] / k, 0, 255), 60); im = np.zeros((1024, 1024, 4), np.uint8); im[:700] = np.asarray(a); im[700:704] = im[699]; im[..., 3][:704] = 255; im[704:] = p.astype(np.uint8); Image.fromarray(im).save(f'{sys.argv[2]}/w{i}.avif', quality=64, speed=2); print(n)
