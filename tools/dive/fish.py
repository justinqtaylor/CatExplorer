"""python -I -B fish.py <folder with the pictures>: src/levels/beach/dive/data/fish_c.avif and fish.json. Every fish is a photo from the side. The picture gives its color, its outline and, from the outline, how thick it is.
Pictures: <folder>/<name>/p.png, all looking to the left on white. Needs numpy, scipy and Pillow with AVIF. Sources: src/levels/beach/dive/data/LICENSE.txt."""
import sys, os, json, glob, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
SRC = sys.argv[1] + '/'; OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/levels/beach/dive/data')) + '/'
CW, CH, COLS = 512, 256, 4
lum = lambda c: (c * [.3, .59, .11]).sum(-1, keepdims=True)
sat = lambda c, s: lum(c) + (c - lum(c)) * s
def chromis(c, x, y): l = lum(c); back = np.clip(1.25 - y * 2.6, 0, 1)[..., None]; return l * np.array([.12, .62, 2.1]) * 1.35 * (1 - back * .72) + .02 * np.array([0, .3, 1.])
def tang(c, x, y): return sat(c, 1.5) * [.45, .8, 1.75] * 1.15
def wrasse(c, x, y): return sat(c, 1.15) * [.72, .8, 1.35]
def bronze(c, x, y): return sat(c, 1.25) * [.9, 1.05, .8] * 1.1
def live(k=1.3, m=(1, 1, 1)): return lambda c, x, y: sat(c, k) * m
# name: picture, length in meters, half as thick as high, how to bring its living colors back
FISH = dict(chromis=('Chromis_cyanea', .12, .36, chromis), brown=('Chromis_multilineata', .12, .36, bronze), creole=('Clepticus_parrae', .22, .42, wrasse), tang=('Acanthurus_coeruleus', .22, .24, tang),
    grunt=('Haemulon_aurolineatum', .20, .42, live(1.7, (1.05, 1.02, .8))), caesar=('Haemulon_carbonarium', .26, .42, live(1.5, (1, 1, .95))), jack=('Caranx_ruber', .42, .40, live(1.1)), foureye=('Chaetodon_capistratus', .10, .22, live(1.3)), banded=('Chaetodon_striatus', .13, .22, live()),
    beauty=('Holacanthus_tricolor', .20, .26, live(1.15)), gramma=('Gramma_loreto', .07, .40, live(1.2)), bluehead=('Thalassoma_bifasciatum_-_pone_0010676_g122', .14, .48, live(1.4, (.75, 1, 1.3))), yellowhead=('Thalassoma_bifasciatum_-_pone_0010676_g121', .10, .48, live(1.3)),
    parrot=('Scarus_taeniopterus_-_pone_0010676_g130', .32, .46, live(1.25, (.9, 1.05, 1.1))), redband=('Sparisoma_aurofrenatum', .24, .46, live(1.2)), stoplight=('Sparisoma_viride', .42, .46, live(1.3)), damsel=('Stegastes_partitus', .08, .36, live(1.1)), sergeant=('sergeant', .15, .34, live(1.2)),
    squirrel=('Holocentrus_rufus', .24, .42, live(1.15)), soldier=('Myripristis_jacobus', .18, .42, live(1.2)), goat=('Mulloidichthys_martinicus', .28, .46, live(1.3)), coney=('Cephalopholis_fulva', .26, .46, live(1.15)), graysby=('Cephalopholis_cruentata', .28, .48, live(1.15)), nassau=('nassau', .62, .46, live(1.1)),
    file=('Cantherhines_macrocerus', .38, .22, live(1.2, (1.25, 1.2, 1.1))), trunk=('Lactophrys_triqueter', .20, .60, live(1.1)), goby=('Elacatinus_evelynae', .04, .55, live(1.4)), jawfish=('Opistognathus_aurifrons', .10, .55, live(1.2, (.95, 1, 1.08))), snapper=('Lutjanus_synagris', .30, .44, live(.8)), angel=('angel', .34, .24, live(1)))
lin = lambda x: np.where(x <= .04045, x / 12.92, ((x + .055) / 1.055) ** 2.4); srgb = lambda x: np.where(x <= .0031308, x * 12.92, 1.055 * np.clip(x, 0, 1) ** (1 / 2.4) - .055)
names = []; sheet = None; data = {}; todo = []
for n, (pic, length, thick, grade) in FISH.items():
    f = glob.glob(SRC + glob.escape(pic) + '*/p.png')
    if f: todo.append((n, f[0], length, thick, grade))
    else: print('no picture for', n)
rows = (len(todo) + COLS - 1) // COLS; sheet = np.zeros((rows * CH, COLS * CW, 4), np.float32)
for i, (n, f, length, thick, grade) in enumerate(todo):
    im = Image.open(f); a = None
    if im.mode in ('RGBA', 'LA', 'P'): im = im.convert('RGBA'); q = np.asarray(im, np.float32) / 255; a = q[..., 3] if q[..., 3].min() < .5 else None; c = q[..., :3] * q[..., 3:] + 1 - q[..., 3:]
    else: c = np.asarray(im.convert('RGB'), np.float32) / 255
    if a is None:
        # What is not white, and connected with the biggest piece. White that is shut in belongs to the fish
        d = np.abs(c - 1).max(-1); m = d > .055; m = nd.binary_closing(m, iterations=2); l, k = nd.label(m); s = nd.sum(m, l, range(1, k + 1)); m = l == 1 + int(np.argmax(s)); m = nd.binary_fill_holes(m); soft = np.clip((d - .03) / .07, 0, 1); core = nd.binary_erosion(m, iterations=5); a = np.where(core, 1, np.where(m, soft, 0)).astype(np.float32); a = np.maximum(a, nd.gaussian_filter(core.astype(np.float32), 1))
        a = np.clip(a, 0, 1)
    m = a > .5; ys, xs = np.where(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; pad = 6; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad
    P = np.pad(np.concatenate([lin(c), a[..., None]], -1), ((pad, pad), (pad, pad), (0, 0))); P[..., :3][P[..., 3] == 0] = 0; P = P[y0 + pad:y1 + pad, x0 + pad:x1 + pad]; h, w = P.shape[:2]
    # Color under the edge: what is nearest inside, so that no white shines through
    solid = P[..., 3] > .97; solid = nd.binary_erosion(solid, iterations=2); ix = nd.distance_transform_edt(~solid, return_indices=True)[1]; C = P[..., :3][ix[0], ix[1]]
    gx, gy = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); C = np.clip(grade(C, gx, gy), 0, 1)
    # The body without its fins
    B = P[..., 3] > .5; H = B.sum(0).max(); r = max(3, int(H * .13)); e = nd.distance_transform_edt(np.pad(B, r)) > r; body = (nd.distance_transform_edt(~e) <= r)[r:-r, r:-r]; body = nd.binary_closing(np.pad(body, r), iterations=max(2, r // 3))[r:-r, r:-r]
    st = []; N = 25
    for k in range(N):
        x = min(w - 1, int(k / (N - 1) * (w - 1))); col = np.where(body[:, max(0, x - 2):x + 3].any(1))[0]; st.append((float(col.min()) / h, float(col.max()) / h) if len(col) > 2 else None)
    known = [k for k in range(N) if st[k]]; prof = np.array([st[k] if st[k] else (np.nan, np.nan) for k in range(N)])
    mid = np.array([np.interp(range(N), known, [(st[k][0] + st[k][1]) / 2 for k in known])]).ravel(); hal = np.array([(st[k][1] - st[k][0]) / 2 if st[k] else 0 for k in range(N)]); peak = int(np.argmax(hal))
    # It gets thinner to the tail faster than it gets lower
    t = np.array([hal[k] * (1 if k <= peak else (hal[k] / hal[peak]) ** .55) for k in range(N)]) * h / w * thick * 2 / 2
    cw = Image.fromarray; R = lambda z: np.asarray(cw(z.astype(np.float32)).resize((CW - 8, CH - 8), Image.LANCZOS)); cell = np.stack([R(C[..., j]) for j in range(3)] + [R(P[..., 3])], -1); cx, cy = (i % COLS) * CW, (i // COLS) * CH
    # The empty rim takes the color of what is next to it
    sheet[cy + 4:cy + CH - 4, cx + 4:cx + CW - 4] = cell; q = sheet[cy:cy + CH, cx:cx + CW]; q[:4, :, :3] = q[4, :, :3]; q[-4:, :, :3] = q[-5, :, :3]; q[:, :4, :3] = q[:, 4:5, :3]; q[:, -4:, :3] = q[:, -5:-4, :3]
    data[n] = dict(at=[round((cx + 4) / (COLS * CW), 5), round((cy + 4) / (rows * CH), 5), round((CW - 8) / (COLS * CW), 5), round((CH - 8) / (rows * CH), 5)], l=length, h=round(h / w, 4), m=[round(float(v), 3) for v in mid], b=[round(float(v), 3) for v in hal], t=[round(float(v), 4) for v in t]); print(n, w, h, 'thick', round(float(t.max()), 3))
os.makedirs(OUT, exist_ok=True); rgba = np.concatenate([srgb(np.clip(sheet[..., :3], 0, 1)), np.clip(sheet[..., 3:], 0, 1)], -1); im = Image.fromarray((rgba * 255 + .5).astype(np.uint8), 'RGBA'); im.save(OUT + 'fish_c.avif', quality=66, speed=3); json.dump(data, open(OUT + 'fish.json', 'w'), separators=(',', ':')); print(im.size, os.path.getsize(OUT + 'fish_c.avif') // 1024, 'KB')
bg = Image.new('RGBA', im.size, (30, 90, 120, 255)); bg.alpha_composite(im); bg.convert('RGB').resize((im.size[0] // 2 * 1, im.size[1] // 2)).save(SRC + 'sheet.jpg', quality=88)
