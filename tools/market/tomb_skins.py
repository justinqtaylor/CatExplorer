# tomb_skins.py <scans> <OUT>: the three surfaces of the old rooms under the hut with the honey, from Poly Haven scans (1K jpg, CC0): color, and normal x, y with the height as the third number.
# 1024 for Photo (u*), 512 for the other settings (mu*). The mean colors it prints belong into MEAN in src/levels/market/under/tomb.js
import sys, os, numpy as np
from PIL import Image
T, O = sys.argv[1:3]; tot = 0
for i, k in enumerate(['old_stone_wall', 'medieval_red_brick', 'rough_plaster_03']):
    c = Image.open(f'{T}/{k}_diff.jpg').convert('RGB'); n = np.array(Image.open(f'{T}/{k}_nor_gl.jpg').convert('RGB')); h = np.array(Image.open(f'{T}/{k}_disp.jpg').convert('L')).astype(float); lo, hi = np.percentile(h, [1, 99]); n[..., 2] = np.clip((h - lo) / (hi - lo), 0, 1) * 255
    lin = (np.array(c) / 255.) ** 2.2; print(k, 'mean linear', [round(float(v), 4) for v in lin.mean((0, 1))], 'h', lo, hi)
    for name, s, qc, qn in (('u', 1024, 50, 44), ('mu', 512, 56, 50)):
        for im, t, q in ((c, 'c', qc), (Image.fromarray(n), 'n', qn)):
            f = f'{O}/{name}{i}{t}.avif'; (im if s == 1024 else im.resize((s, s), Image.LANCZOS)).save(f, quality=q, subsampling='4:2:0' if t == 'c' else '4:4:4', speed=3); tot += os.path.getsize(f); print(f, os.path.getsize(f))
print(tot)
