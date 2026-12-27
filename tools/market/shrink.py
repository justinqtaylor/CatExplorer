# python shrink.py <folder with 0c.png, 0n.png ...> <public/photo/market> : the surfaces as the game loads them. s*.avif, 1024 wide, for Photo; m*.avif, 512 wide, for the other settings, which never look at the big ones.
import sys, os, glob
from PIL import Image
P, OUT = sys.argv[1:3]; n = len([f for f in glob.glob(P + '/*c.png') if os.path.basename(f)[:-5].isdigit()]); size = {}
for i in range(n):
    for k in 'cn':
        im = Image.open(f'{P}/{i}{k}.png').convert('RGB')
        for name, s, q in (('s', 1024, 50 if k == 'c' else 42), ('m', 512, 56 if k == 'c' else 50)):
            f = f'{OUT}/{name}{i}{k}.avif'; (im if im.size[0] == s else im.resize((s, s), Image.LANCZOS)).save(f, quality=q, subsampling='4:2:0' if k == 'c' else '4:4:4', speed=3); size[name + k] = size.get(name + k, 0) + os.path.getsize(f)
print(n, 'surfaces', {k: round(v / 1e6, 2) for k, v in size.items()}, 'MB')
# The visitors, the seven at the stalls and the shoe prints, half as wide, for the same settings
for f in sorted(glob.glob(OUT + '/v_*.avif') + glob.glob(OUT + '/people/[a-z]*_[cn].avif') + glob.glob(OUT + '/tracks*.avif')):
    d, b = os.path.split(f)
    if b.startswith('m_') or os.path.exists(f) is False: continue
    im = Image.open(f).convert('RGB'); c = not b.endswith('_n.avif'); im.resize((im.width // 2, im.height // 2), Image.BOX if b.startswith('tracks') else Image.LANCZOS).save(f'{d}/m_{b}', quality=50 if b.startswith('tracks') else 58 if c else 50, subsampling='4:2:0' if c else '4:4:4', speed=3)
