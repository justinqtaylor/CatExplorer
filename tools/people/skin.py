"""Pictures for heads and bodies, in the layout all Rocketbox men (and all women) share. 2048 pixels wide; on the face one pixel is about 0.235 mm."""
import glob, numpy as np, cv2
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, map_coordinates
N = 2048; MM = .235
def load(folder, kind):
    a = np.asarray(Image.open(glob.glob(f'dl/rb/{folder}/*_{kind}.tga')[0]).convert('RGB')).astype(np.float32) / 255
    return a if len(a) == N else cv2.resize(a, (N, N), interpolation=cv2.INTER_CUBIC)
lin = lambda a: np.where(a <= .04045, a / 12.92, ((np.maximum(a, 0) + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 0) ** (1 / 2.4) - .055)
blur = lambda a, s: cv2.GaussianBlur(np.asarray(a, np.float32), (0, 0), s)
lum = lambda a: a @ np.array([.2126, .7152, .0722], np.float32)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x) - a) / (b - a), 0, 1))
Y, X = np.mgrid[0:N, 0:N].astype(np.float32)
def fractal(seed, s, n=4):
    r = np.random.default_rng(seed); o = np.zeros((N, N), np.float32)
    for i in range(n): k = max(2, int(N / s * 2 ** i)); o += cv2.resize(r.standard_normal((k, k)).astype(np.float32), (N, N), interpolation=cv2.INTER_CUBIC) * .5 ** i
    return o / o.std()
def spot(x, y, rx, ry=None, soft=1.): return np.exp(-(((X - x) / rx) ** 2 + ((Y - y) / (ry or rx)) ** 2) ** soft)
def curve(P, n=None):
    """A smooth line through points."""
    P = np.array(P, float); Q = np.r_[[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]; o = []
    for i in range(1, len(Q) - 2):
        t = np.linspace(0, 1, 24, endpoint=False)[:, None]; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.r_[np.concatenate(o), P[-1:]]
def fold(h, P, depth, width, puff=.35, seed=0, taper=(.25, .25), lop=0.):
    """Presses a wrinkle into the height map h (mm). width in pixels. puff: how much the skin swells beside it. lop: one side steeper."""
    r = np.random.default_rng(seed); L = curve(P); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]; u = np.linspace(0, s[-1], max(8, int(s[-1] / 1.5))); L = np.stack([np.interp(u, s, L[:, i]) for i in (0, 1)], 1); n = len(L); wob = gaussian_filter(r.standard_normal(n), 14, mode='nearest') * 9 * min(1, width / 5); d = np.gradient(L, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9; nn = np.stack([-d[:, 1], d[:, 0]], 1); L = L + nn * wob[:, None]
    k = np.linspace(0, 1, n); amp = smooth(0, taper[0], k) * smooth(1, 1 - taper[1], k) * (1 + .35 * np.clip(gaussian_filter(r.standard_normal(n), 10, mode='nearest') * 5, -1, 1)); R = width * 5; x0, y0 = np.maximum(0, (L.min(0) - R).astype(int)); x1, y1 = np.minimum(N, (L.max(0) + R).astype(int) + 1); gx, gy = X[y0:y1, x0:x1], Y[y0:y1, x0:x1]; q, i = cKDTree(L).query(np.c_[gx.ravel(), gy.ravel()], distance_upper_bound=R); ok = np.isfinite(q); i = np.where(ok, i, 0); q = np.where(ok, q, 1e6); side = ((np.c_[gx.ravel(), gy.ravel()] - L[i]) * nn[i]).sum(1) * np.sign(1); w = width * np.where(side > 0, 1 + lop, 1 - lop)
    v = (-np.exp(-(q / w) ** 2) + puff * np.exp(-((q - w * 2.3) / (w * 1.3)) ** 2)) * depth * amp[i]; h[y0:y1, x0:x1] += v.reshape(gx.shape).astype(np.float32); return h
def slopes(h, mm=MM): return cv2.Sobel(h, cv2.CV_32F, 1, 0, ksize=3) / 8 / mm, -cv2.Sobel(h, cv2.CV_32F, 0, 1, ksize=3) / 8 / mm
def hairs(img, seed, count, where, direction, length, width, tone, k=2):
    """Strokes of hair, drawn at k times the size. where: density 0..1; direction(x, y, r) -> angle; tone(r) -> color."""
    r = np.random.default_rng(seed); W = where.shape[1]; p = where.ravel(); idx = r.choice(len(p), count, p=p / p.sum()); xs, ys = idx % W + r.random(count), idx // W + r.random(count); x0, x1 = int(max(0, xs.min() - 30)), int(min(W, xs.max() + 30)); y0, y1 = int(max(0, ys.min() - 30)), int(min(W, ys.max() + 30)); C = cv2.resize(img[y0:y1, x0:x1], None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC); C = np.ascontiguousarray(C)
    for x, y in zip(xs, ys):
        a = direction(x, y, r); l = r.uniform(*length); b = a + r.normal(0, .25); p0 = np.array([x - x0, y - y0]); p1 = p0 + np.array([np.cos(a), np.sin(a)]) * l * .5; p2 = p1 + np.array([np.cos(b), np.sin(b)]) * l * .5; q = (np.array([p0, p1, p2]) * k * 16).astype(np.int32); cv2.polylines(C, [q.reshape(-1, 1, 2)], False, [float(c) for c in tone(r)], max(1, int(round(r.uniform(*width) * k))), cv2.LINE_AA, 4)
    img[y0:y1, x0:x1] = cv2.resize(C, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA); return img
MIR = lambda P: [(2 * 1024 - x, y) for x, y in P]
def both(h, P, depth, width, seed=0, **o): return fold(fold(h, P, depth, width, seed=seed, **o), MIR(P), depth * .92, width, seed=seed + 500, **{**o, 'lop': -o.get('lop', 0)})

def fill(c, ok, n=40):
    """Grows a picture outward over its empty places, so that no dark seam shows."""
    m = ok.astype(np.uint8); d, l = cv2.distanceTransformWithLabels(1 - m, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); ys, xs = np.where(m); t = np.zeros(l.max() + 1, int); t[l[ys, xs]] = ys * N + xs; s = t[l]; o = c.reshape(-1, c.shape[-1])[s]; return np.where((d < n)[..., None], o, c)

def eye(c, rough, h, cx, cy, iris=(.060, .028, .014), old=0., seed=0):
    """An eyeball painted afresh round its middle: warm white with fine veins, dark brown iris, a pale ring for old age."""
    r = np.random.default_rng(seed); dx, dy = X - cx, Y - cy; d = np.hypot(dx, dy); a = np.arctan2(dy, dx); R = 37.; m = d < 150; white = np.array([.62, .55, .47]) * (1 - .22 * old * np.array([.4, .6, 1.])); o = white * (1 - .35 * smooth(70, 130, d))[..., None]; v = fractal(seed + 5, 60, 5); o = o * (1 - .10 * smooth(.2, 1.6, v)[..., None] * np.array([.3, 1, 1]) * smooth(45, 90, d)[..., None])
    st = np.zeros(720, np.float32); st = gaussian_filter(r.standard_normal(720), 1.2, mode='wrap'); st /= st.std(); k = st[((a / np.pi * .5 + .5) * 719).astype(int)]; I = np.array(iris) * (1 + .35 * k[..., None]) * (1.25 - .75 * smooth(.55, 1, d / R))[..., None]; o = np.where((d < R + 3)[..., None], o * smooth(R - 2, R + 3, d)[..., None] + I * (1 - smooth(R - 2, R + 3, d))[..., None], o); ring = old * .55 * np.exp(-((d - R * .93) / 5) ** 2); o = o * (1 - ring[..., None]) + np.array([.30, .33, .36]) * ring[..., None]; o *= smooth(12, 15, d)[..., None] * .985 + .015
    c[m] = srgb(o)[m]; rough[m] = .07; h[m] = 0; return c

def regions(f, name='body'):
    """Which part of a body picture is what, from the mesh itself: 1 trousers, 2 shoes, 3 bare arms, legs and hands, 4 top. 0: nothing."""
    m = f.mat == name; I = f.islands(); L = np.zeros((N, N), np.uint8); foot = f.w[:, [f.b(a + b) for a in 'LR' for b in (' Foot', ' Toe0')]].sum(1); leg = f.w[:, [f.b(a + b) for a in 'LR' for b in (' Thigh', ' Calf')] + [f.b('Pelvis')]].sum(1)
    for i in np.unique(I[m]):
        t = m & (I == i); uv = f.uv[t].reshape(-1, 2); y = (1 - uv[:, 1]).mean() * N; x = uv[:, 0].mean() * N; side = min(x, N - x); v = np.unique(f.t[t]); k = 2 if foot[v].mean() > .5 else 1 if leg[v].mean() > .5 and side < 700 and y < 1000 else 3 if side < 640 and y > 1150 else 4; P = np.stack([f.uv[t][..., 0] * N, (1 - f.uv[t][..., 1]) * N], -1); cv2.fillPoly(L, [q for q in np.round(P).astype(np.int32)], int(k))
    ok = L > 0; return fill(L[..., None], ok, 60)[..., 0], ok

from numba import njit
@njit(cache=False)
def _raster(uv, att, n, out, ok):
    for t in range(len(uv)):
        a, b, c = uv[t]; d = (b[0]-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(b[1]-a[1])
        if abs(d) < 1e-9: continue
        x0, x1 = int(max(0, min(a[0], b[0], c[0]) - 1)), int(min(n-1, max(a[0], b[0], c[0]) + 1)); y0, y1 = int(max(0, min(a[1], b[1], c[1]) - 1)), int(min(n-1, max(a[1], b[1], c[1]) + 1))
        for y in range(y0, y1+1):
            for x in range(x0, x1+1):
                u = ((x+.5-a[0])*(c[1]-a[1]) - (c[0]-a[0])*(y+.5-a[1]))/d; v = ((b[0]-a[0])*(y+.5-a[1]) - (x+.5-a[0])*(b[1]-a[1]))/d; w = 1-u-v
                if min(u, v, w) < -.06: continue
                if ok[y, x] and min(u, v, w) < 0: continue
                ok[y, x] = 1
                for k in range(att.shape[2]): out[y, x, k] = w*att[t, 0, k] + u*att[t, 1, k] + v*att[t, 2, k]
def bake(f, m, *att):
    """Per pixel: values given per corner, for the triangles m. Lets one paint a body by the tape measure."""
    A = np.concatenate([a[f.t[m]] if len(a) == len(f.v) else a[m] for a in att], -1).astype(np.float64); P = np.stack([f.uv[m][..., 0] * N, (1 - f.uv[m][..., 1]) * N], -1); o = np.zeros((N, N, A.shape[-1]), np.float64); ok = np.zeros((N, N), np.uint8); _raster(P, A, N, o, ok); return o.astype(np.float32), ok > 0
