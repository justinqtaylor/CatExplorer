# python -I needle.py <folder with the fir scans of Poly Haven> <pack> : the four boughs of the needle layer, put together from photographed twigs. Bottom row: two big boughs, top row: two sprigs. Outline in the blue of the relief
import sys, numpy as np
from PIL import Image
SRC, OUT = sys.argv[1:3]; N = 1024; H = N // 2; g = lambda n: Image.open(f'{SRC}/fir_tree_01.twig_{n}.png'); C, A, B = g('diff').convert('RGB'), g('alpha'), g('nor_gl').convert('RGB'); A = A.convert('L') if A.mode not in ('I;16', 'I') else Image.fromarray((np.array(A, float) / 257).astype(np.uint8)); S = C.size[0] / 640; A = A.resize(C.size); B = B.resize(C.size)
from scipy.ndimage import label, distance_transform_edt as edt
lb, _ = label(np.array(A.resize((640, 640))) > 60, np.ones((3, 3))); keep = {}
TW = dict(a=(192, 250, 412, 499), b=(405, 284, 614, 533), c=(414, 20, 602, 238), d=(118, 22, 276, 202)); FOOT = dict(a=(309, 496), b=(505, 530), c=(518, 235), d=(196, 198))  # where the twigs are in the picture of 640, and the foot of each stem
def put(base, k, at, h, turn=0., dark=1.):
    """One twig with its foot at a place, h high, turned"""
    x0, y0, x1, y1 = [int(v * S) for v in TW[k]]; fx, fy = FOOT[k][0] * S - x0, FOOT[k][1] * S - y0; s = h / (fy); w = (int((x1 - x0) * s), int((y1 - y0) * s)); pad = int(h * 1.2); ims = []
    if k not in keep: q = lb[TW[k][1]:TW[k][3], TW[k][0]:TW[k][2]]; b = np.bincount(q[q > 0]).argmax(); keep[k] = Image.fromarray(np.where(np.array(Image.fromarray(np.uint8(lb == b) * 255).resize(C.size)) > 20, np.array(A), 0).astype(np.uint8))
    for im, bg in ((C, (40, 60, 25)), (keep[k], 0), (B, (128, 128, 255))): q = Image.new(im.mode, (pad * 2, pad * 2), bg); q.paste(im.crop((x0, y0, x1, y1)).resize(w, Image.LANCZOS), (int(pad - fx * s), int(pad - fy * s))); ims.append(q.rotate(turn, Image.BICUBIC, center=(pad, pad), fillcolor=bg))
    c, a, n = ims; c = Image.fromarray((np.array(c, float) * dark).astype(np.uint8)); p = (int(at[0] - pad), int(at[1] - pad)); base[0].paste(c, p, a); base[2].paste(n, p, a); m = Image.new('L', base[1].size, 0); m.paste(a, p); base[1].paste(Image.fromarray(np.maximum(np.array(base[1]), np.array(m))))
def cell(*twigs): b = [Image.new('RGB', (H, H), (44, 60, 26)), Image.new('L', (H, H), 0), Image.new('RGB', (H, H), (128, 128, 255))]; [put(b, *t) for t in twigs]; return b
F = H - 6; m = H * .5; cells = [cell(('a', (m - 40, F - 60), 330, 48, .55), ('a', (m + 36, F - 70), 320, -46, .55), ('b', (m - 30, F - 170), 290, 30, .66), ('b', (m + 34, F - 160), 290, -32, .66), ('c', (m, F - 215), 285, 4, .85), ('a', (m, F), 440, 0, 1.)), cell(('b', (m - 34, F - 60), 330, 50, .55), ('a', (m + 40, F - 60), 320, -48, .55), ('a', (m - 36, F - 170), 290, 34, .66), ('c', (m + 30, F - 170), 300, -30, .7), ('d', (m, F - 230), 270, -6, .85), ('b', (m, F), 450, 3, 1.)),
    cell(('d', (m - 20, F - 60), 330, 40, .6), ('d', (m + 20, F - 70), 330, -42, .6), ('c', (m, F - 190), 300, -10, .85), ('c', (m, F), 440, 0, 1.)), cell(('c', (m - 16, F - 50), 340, 38, .6), ('d', (m + 22, F - 60), 330, -40, .6), ('a', (m, F - 200), 290, 8, .85), ('d', (m, F), 430, 0, 1.))]
col, rel = Image.new('RGB', (N, N)), np.zeros((N, N, 3), np.uint8)
for i, (c, a, n) in enumerate(cells):
    x, y = (i % 2) * H, (1 - i // 2) * H; al = np.array(a); e = np.array(al); e[:3] = e[-1:] = 0; e[:, :3] = e[:, -3:] = 0; ix = edt(al < 110, return_distances=False, return_indices=True); q = np.array(c)[ix[0], ix[1]]; m = np.array(n)[ix[0], ix[1]]; col.paste(Image.fromarray(q), (x, y)); rel[y:y + H, x:x + H] = np.dstack([m[..., 0], m[..., 1], e])
col.save(OUT + '/own_needle_c.png'); Image.fromarray(rel).save(OUT + '/own_needle_n.png'); a = rel[..., 2] > 127; lin = (np.array(col, float) / 255) ** 2.2; print('covered', a.mean().round(3), 'mean', lin[a].mean(0).round(4))
