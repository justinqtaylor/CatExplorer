"""The clay the animals are made of: soft shapes and long tubes with drawn cross-sections, joined into one body, with bones, tendons and folds stroked on.
Everything is made for the left half (x > 0) and mirrored. Metres, y up, z forward."""
import numpy as np
from numba import njit, prange

A = 96  # directions round a tube


def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)


def spline(P, n):
    """A smooth line through points."""
    P = np.asarray(P, float); m = len(P); out = []
    for t in np.linspace(0, m - 1, n):
        i = min(int(t), m - 2); f = t - i; a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, m - 1)]
        out.append(.5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f ** 3))
    return np.array(out)


def ring_mid(pts):
    """Half an outline (side, up) from the top to the bottom, seen from the middle of the tube: how far it is in each direction. Direction 0 is up, a quarter turn is the side."""
    P = np.array(pts, float); Q = np.concatenate([[P[1] * [-1, 1]], P, [P[-2] * [-1, 1]]]); S = spline(Q, len(Q) * 24); S = S[S[:, 0] >= -1e-6]
    a = np.arctan2(S[:, 0], S[:, 1]); r = np.hypot(S[:, 0], S[:, 1]); o = np.argsort(a); T = np.arange(A) * 2 * np.pi / A; T = np.where(T > np.pi, 2 * np.pi - T, T); R = np.interp(T, a[o], r[o])
    for _ in range(6): R = (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4
    return R


def ring_leg(front, back, outer, inner, e=2.2):
    T = np.arange(A) * 2 * np.pi / A; c, s = np.cos(T), np.sin(T); a = np.where(c > 0, front, back); b = np.where(s > 0, outer, inner); return (np.abs(c / a) ** e + np.abs(s / b) ** e) ** (-1 / e)


class Clay:
    def __init__(self): self.tubes = []; self.blobs = []; self.strokes = []; self.count = 0; self.laid = False

    def tube(self, stations, k=.05, cap=(.04, .04), along=None):
        """stations: [(centre, direction 0, direction a quarter turn on, ring)]. along: the way the tube goes. It is cut in slices square to that, so a bend makes no folds."""
        C = np.array([s[0] for s in stations], float); D = unit(C[-1] - C[0]) if along is None else unit(along); self.tubes.append((C, np.array([unit(s[1]) for s in stations]), np.array([unit(s[2]) for s in stations]), np.array([s[3] for s in stations]), k, cap, D, C @ D))

    def blob(self, a, b=None, r=.05, r2=None, flat=None, q=1., k=.04, cut=False):
        """A ball or a rod that gets thinner; flat: a direction in which it is only q as thick. cut: taken away instead of added."""
        b = a if b is None else b; f = unit(flat) if flat is not None else np.zeros(3); self.blobs.append([*a, *b, r, r if r2 is None else r2, *f, q, k, -1. if cut else 1.])

    def stroke(self, pts, r, h, n=None, ends=True):
        """A ridge (or with h below zero a groove) along a line on the surface: r wide to each side, h high. ends: runs out softly. The line need not be exact, it is laid onto the surface."""
        P = spline(pts, n or max(2, len(pts) * 6)); m = len(P) - 1
        w = np.sin(np.pi * np.clip(np.linspace(0, 1, m + 1) * .92 + .04, 0, 1)) ** .6 if ends and m > 1 else np.ones(m + 1)
        for i in range(m): self.strokes.append([*P[i], *P[i + 1], r, h * w[i], h * w[i + 1], self.count])
        self.count += 1

    def pack(self):
        """Everything as plain arrays. The first time, the strokes are laid onto the surface."""
        if self.strokes and not self.laid: L, self.strokes = self.strokes, []; base = self.pack(); L = np.array(L, float); a = settle(L[:, :3], base, 8, False); b = settle(L[:, 3:6], base, 8, False); L[:, :3] = a; L[:, 3:6] = b; self.strokes = L.tolist(); self.laid = True
        T = self.tubes; off = np.cumsum([0] + [len(t[0]) for t in T]).astype(np.int64); cat = lambda j, w: np.concatenate([t[j] for t in T]) if T else np.zeros((0, w))
        return (off, cat(0, 3), cat(1, 3), cat(2, 3), cat(3, A), np.array([[t[4], *t[5], *t[6]] for t in T]) if T else np.zeros((0, 6)), np.concatenate([t[7] for t in T]) if T else np.zeros(0), np.array(self.blobs, float).reshape(-1, 14), np.array(self.strokes, float).reshape(-1, 10))


@njit(fastmath=True, cache=True)
def tube_d(px, py, pz, i0, i1, C, U, V, R, K, W):
    q = px * K[3] + py * K[4] + pz * K[5]; over = 0.
    if q < W[i0]: over = q - W[i0]; q = W[i0]
    elif q > W[i1 - 1]: over = q - W[i1 - 1]; q = W[i1 - 1]
    i = i0
    while i < i1 - 2 and q > W[i + 1]: i += 1
    a = max(i - 1, i0); b = min(i + 2, i1 - 1); l = W[i + 1] - W[i]; t = (q - W[i]) / l; t2 = t * t; t3 = t2 * t; h1 = 2 * t3 - 3 * t2 + 1; h2 = 3 * t2 - 2 * t3; k1 = (t3 - 2 * t2 + t) * l; k2 = (t3 - t2) * l; w0 = 1 / (W[i + 1] - W[a]); w1 = 1 / (W[b] - W[i])
    u = 0.; v = 0.
    for x in range(3):
        c = h1 * C[i, x] + h2 * C[i + 1, x] + k1 * (C[i + 1, x] - C[a, x]) * w0 + k2 * (C[b, x] - C[i, x]) * w1; p = (px, py, pz)[x] - c - over * K[3 + x]; u += p * (U[i, x] * (1 - t) + U[i + 1, x] * t); v += p * (V[i, x] * (1 - t) + V[i + 1, x] * t)
    r = np.sqrt(u * u + v * v); an = np.arctan2(v, u) / (2 * np.pi) * A
    if an < 0: an += A
    j = int(an); f = an - j; j %= A; j1 = (j + 1) % A; g0 = R[i, j] * (1 - f) + R[i, j1] * f; g1 = R[i + 1, j] * (1 - f) + R[i + 1, j1] * f; ga = R[a, j] * (1 - f) + R[a, j1] * f; gb = R[b, j] * (1 - f) + R[b, j1] * f
    G = max(.002, h1 * g0 + h2 * g1 + k1 * (g1 - ga) * w0 + k2 * (gb - g0) * w1)
    if over != 0.:
        c = K[1] if over < 0 else K[2]; rr = np.sqrt((r / G) ** 2 + (over / c) ** 2); return rr * (rr - 1) / (np.sqrt((r / (G * G)) ** 2 + (over / (c * c)) ** 2) + 1e-9)
    return r - G


@njit(fastmath=True, cache=True)
def blob_d(b, x, y, z):
    dx = b[3] - b[0]; dy = b[4] - b[1]; dz = b[5] - b[2]; l = dx * dx + dy * dy + dz * dz; ex = x - b[0]; ey = y - b[1]; ez = z - b[2]; t = (ex * dx + ey * dy + ez * dz) / l if l > 1e-12 else 0.; t = min(1., max(0., t)); ex -= dx * t; ey -= dy * t; ez -= dz * t
    w = ex * b[8] + ey * b[9] + ez * b[10]; q = b[11]; return (np.sqrt(max(0., ex * ex + ey * ey + ez * ez - w * w + (w / q) ** 2)) - b[6] - (b[7] - b[6]) * t) * min(1., q)


@njit(fastmath=True, cache=True)
def smin(a, b, k): h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25


@njit(fastmath=True, cache=True)
def field(x, y, z, off, C, U, V, R, K, W, B, S, detail):
    x = abs(x); d = 1e9
    for t in range(len(off) - 1): d = smin(d, tube_d(x, y, z, off[t], off[t + 1], C, U, V, R, K[t], W), K[t, 0])
    for i in range(len(B)):
        if B[i, 13] > 0: d = smin(d, blob_d(B[i], x, y, z), B[i, 12])
    for i in range(len(B)):
        if B[i, 13] < 0: d = -smin(-d, blob_d(B[i], x, y, z), B[i, 12])
    if detail and abs(d) < .06:
        o = 0.; best = 0.; now = -1.  # the pieces of one line lie end to end: the strongest counts. Lines that cross add up
        for i in range(len(S)):
            s = S[i]; r = s[6]
            if abs(y - .5 * (s[1] + s[4])) > r + .5 * abs(s[1] - s[4]) or abs(z - .5 * (s[2] + s[5])) > r + .5 * abs(s[2] - s[5]): continue
            if s[9] != now: o += best; best = 0.; now = s[9]
            dx = s[3] - s[0]; dy = s[4] - s[1]; dz = s[5] - s[2]; l = dx * dx + dy * dy + dz * dz; ex = x - s[0]; ey = y - s[1]; ez = z - s[2]; t = (ex * dx + ey * dy + ez * dz) / l if l > 1e-12 else 0.; t = min(1., max(0., t)); ex -= dx * t; ey -= dy * t; ez -= dz * t; q = (ex * ex + ey * ey + ez * ez) / (r * r)
            if q < 1:
                g = (1 - q) ** 2 * (s[7] + (s[8] - s[7]) * t)
                if abs(g) > abs(best): best = g
        o += best
        d -= o
    return d


@njit(parallel=True, fastmath=True, cache=True)
def many(P, pack, detail=True):
    off, C, U, V, R, K, W, B, S = pack; out = np.empty(len(P), np.float32)
    for i in prange(len(P)): out[i] = field(P[i, 0], P[i, 1], P[i, 2], off, C, U, V, R, K, W, B, S, detail)
    return out


@njit(parallel=True, fastmath=True, cache=True)
def grads(P, pack, h=.0012, detail=True):
    off, C, U, V, R, K, W, B, S = pack; out = np.empty((len(P), 3), np.float32)
    for i in prange(len(P)):
        x, y, z = P[i, 0], P[i, 1], P[i, 2]; g = np.zeros(6)
        for a in range(6): e = h if a % 2 == 0 else -h; b = a // 2; g[a] = field(x + (e if b == 0 else 0.), y + (e if b == 1 else 0.), z + (e if b == 2 else 0.), off, C, U, V, R, K, W, B, S, detail)
        gx = g[0] - g[1]; gy = g[2] - g[3]; gz = g[4] - g[5]; l = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-12; out[i, 0] = gx / l; out[i, 1] = gy / l; out[i, 2] = gz / l
    return out


def settle(P, pack, n=6, detail=True):
    """Points onto the surface."""
    P = np.array(P, float)
    for _ in range(n): P -= grads(P, pack, .002, detail).astype(float) * many(P, pack, detail)[:, None] * .9
    return P


@njit(parallel=True, fastmath=True, cache=True)
def fill(lo, n, h, pack, out):
    off, C, U, V, R, K, W, B, S = pack; E = 8; nb = ((n[0] + E - 1) // E, (n[1] + E - 1) // E, (n[2] + E - 1) // E)
    for bz in prange(nb[2]):
        for by in range(nb[1]):
            for bx in range(nb[0]):
                x0, y0, z0 = bx * E, by * E, bz * E; m = (E - 1) / 2; c = field(lo[0] + (x0 + m) * h, lo[1] + (y0 + m) * h, lo[2] + (z0 + m) * h, off, C, U, V, R, K, W, B, S, False)
                skip = abs(c) > E * h * 1.7 + .02
                for k in range(z0, min(z0 + E, n[2])):
                    for j in range(y0, min(y0 + E, n[1])):
                        for i in range(x0, min(x0 + E, n[0])): out[i, j, k] = c if skip else field(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h, off, C, U, V, R, K, W, B, S, True)


@njit(cache=True)
def nets(v, lo, h):
    """Surface nets: one corner per cell that the surface goes through."""
    nx, ny, nz = v.shape; at = np.full((nx, ny, nz), -1, np.int32); pos = []; quads = []
    for i in range(nx - 1):
        for j in range(ny - 1):
            for k in range(nz - 1):
                s = 0
                for a in range(8): s += v[i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2)] < 0
                if s == 0 or s == 8: continue
                x = y = z = 0.; m = 0
                for a in range(8):
                    for b in (1, 2, 4):
                        if a & b: continue
                        e = a | b; p = v[i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2)]; q = v[i + (e & 1), j + ((e >> 1) & 1), k + (e >> 2)]
                        if (p < 0) == (q < 0): continue
                        t = p / (p - q); x += (a & 1) + (t if b == 1 else 0.); y += ((a >> 1) & 1) + (t if b == 2 else 0.); z += (a >> 2) + (t if b == 4 else 0.); m += 1
                at[i, j, k] = len(pos); pos.append((lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h))
    for i in range(1, nx - 1):
        for j in range(1, ny - 1):
            for k in range(1, nz - 1):
                s = v[i, j, k] < 0
                if s != (v[i + 1, j, k] < 0):
                    q = (at[i, j - 1, k - 1], at[i, j, k - 1], at[i, j, k], at[i, j - 1, k]); quads.append(q if s else q[::-1])
                if s != (v[i, j + 1, k] < 0):
                    q = (at[i - 1, j, k - 1], at[i - 1, j, k], at[i, j, k], at[i, j, k - 1]); quads.append(q if s else q[::-1])
                if s != (v[i, j, k + 1] < 0):
                    q = (at[i - 1, j - 1, k], at[i, j - 1, k], at[i, j, k], at[i - 1, j, k]); quads.append(q if s else q[::-1])
    return np.array(pos), np.array(quads)


def mesh(clay, lo, hi, h):
    """The left half as a fine mesh, a little of the right one included."""
    pack = clay.pack(); lo = np.array([-3.5 * h, lo[1], lo[2]]); n = np.ceil((np.array(hi) - lo) / h).astype(np.int64) + 1; v = np.empty(tuple(n), np.float32); fill(lo, n, h, pack, v); return (*nets(v, lo, h), pack)


# ---- Thin and separate parts: ears, horns, the ball of an eye ----

def grid_faces(m, n, close=True):
    """Quads of a sheet of m rows with n points each; close: each row is a ring."""
    return np.array([(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n if close else n - 1)])


def leaf(line, width, cup, opening, thick=.006, m=22, n=11):
    """An ear: a cup along a line. width, cup: [(how far along, half width or depth)]. opening: where it opens to, at the root and at the tip. Gives points, quads and for each point (how far along, how far across -1..1, 1 inside)."""
    C = spline(line, m); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; v = np.linspace(0, 1, m); w = np.interp(v, *zip(*width)); d = np.interp(v, *zip(*cup)); 
    for a in (w, d): a[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4
    O = np.array([unit(np.asarray(opening[0], float) * (1 - q) + np.asarray(opening[1], float) * q) for q in v]); O -= T * (O * T).sum(1)[:, None]; O /= np.linalg.norm(O, axis=1)[:, None]; L = np.cross(O, T); P = []; I = []
    for i in range(m):
        for side in (0, 1):
            for s in (np.linspace(-1, 1, n)[:-1] if side == 0 else np.linspace(1, -1, n)[:-1]):
                b = np.sin(s * np.pi / 2 * .96); e = d[i] * (1 - b * b); t = thick * (1 - s ** 4) * (.35 + .65 * (1 - v[i])) * side; P.append(C[i] + L[i] * w[i] * b - O[i] * (e - t)); I.append((v[i], b, side))
    return np.array(P), grid_faces(m, 2 * (n - 1)), np.array(I)


def horn(line, radii, m=26, n=14):
    C = spline(line, m); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; v = np.linspace(0, 1, m); r = np.interp(v, *zip(*radii)); P = []; I = []; a = unit(np.cross(T[0], (0, 0, 1)))
    for i in range(m):
        a = a - T[i] * (a @ T[i]); a = unit(a); b = np.cross(T[i], a)
        for j in range(n): q = j / n * 2 * np.pi; P.append(C[i] + (a * np.cos(q) + b * np.sin(q)) * r[i]); I.append((v[i], j / n, 0))
    return np.array(P), grid_faces(m, n), np.array(I)


def ball(c, r, m=12, n=18, axis=(1, 0, 0)):
    x = unit(axis); y = unit(np.cross((0, 1, 0), x)); z = np.cross(x, y); P = [np.asarray(c) + r * (x * np.cos(a) + (y * np.cos(b) + z * np.sin(b)) * np.sin(a)) for a in np.linspace(.0001, np.pi, m) for b in np.arange(n) / n * 2 * np.pi]; return np.array(P), grid_faces(m, n), None


def outward(P, F):
    """Quads turned so that they look away from the inside."""
    a, b, c = P[F[:, 0]], P[F[:, 1]], P[F[:, 2]]; n = np.cross(b - a, c - a); vol = (n * (a - P.mean(0))).sum(); return F if vol > 0 else F[:, ::-1]
