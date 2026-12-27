"""Hair, as heights and tones on a surface: noise drawn out along the way the hair falls, worked out in space, so that it does not care how the picture is cut."""
import numpy as np
from numba import njit, prange


@njit(fastmath=True, cache=True)
def h1(x, y, z, s):
    n = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791) ^ (s * 2654435761); n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff; n = (n ^ (n >> 16)) * 668265263 & 0x7fffffff; return ((n >> 7) & 0xffff) / 65535.


@njit(fastmath=True, cache=True)
def noise(x, y, z, s):
    i = np.floor(x); j = np.floor(y); k = np.floor(z); a = x - i; b = y - j; c = z - k; i = int(i); j = int(j); k = int(k); a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c)
    l = lambda p, q, t: p + (q - p) * t
    return l(l(l(h1(i, j, k, s), h1(i + 1, j, k, s), a), l(h1(i, j + 1, k, s), h1(i + 1, j + 1, k, s), a), b), l(l(h1(i, j, k + 1, s), h1(i + 1, j, k + 1, s), a), l(h1(i, j + 1, k + 1, s), h1(i + 1, j + 1, k + 1, s), a), b), c)


@njit(parallel=True, fastmath=True, cache=True)
def noises(P, f, s):
    out = np.empty(len(P), np.float32)
    for i in prange(len(P)): out[i] = noise(P[i, 0] * f, P[i, 1] * f, P[i, 2] * f, s)
    return out


@njit(fastmath=True, cache=True)
def comb1(x, y, z, dx, dy, dz, cell, length, wave, s, n):
    # a lazy bend in the hair, the same for neighbours
    wx = noise(x * 34, y * 34, z * 34, s + 11) - .5; wy = noise(x * 34, y * 34, z * 34, s + 12) - .5; wz = noise(x * 34, y * 34, z * 34, s + 13) - .5; dx += wx * wave; dy += wy * wave; dz += wz * wave; v = 0.; w = 0.; f = 1 / cell
    for i in range(n): t = (i + .5) / n; q = (t - .35) * length; g = np.sin(np.pi * min(1., t * 1.0)); v += g * noise((x + dx * q) * f, (y + dy * q) * f, (z + dz * q) * f, s); w += g
    return v / w


@njit(parallel=True, fastmath=True, cache=True)
def combed(P, D, cell, length, wave, s, n=12):
    """Strands `cell` wide and about `length` long, 0..1, middling .5."""
    out = np.empty(len(P), np.float32)
    for i in prange(len(P)): out[i] = comb1(P[i, 0], P[i, 1], P[i, 2], D[i, 0], D[i, 1], D[i, 2], cell[i], length[i], wave, s, n)
    return np.clip(.5 + (out - .5) * np.float32(.95 * n ** .5), 0, 1)


@njit(fastmath=True, cache=True)
def tuft1(x, y, z, dx, dy, dz, cell, s):
    """Locks that lie over each other like tiles: high at the tip, with a shadow under the edge. Gives height 0..1 and how near the tip it is."""
    q = (x * dx + y * dy + z * dz) / 3.2; ox = x - dx * (x * dx + y * dy + z * dz); X = x - dx * q * 2.2; Y = y - dy * q * 2.2; Z = z - dz * q * 2.2; f = 1 / cell; a = X * f; b = Y * f; c = Z * f; i0 = int(np.floor(a)); j0 = int(np.floor(b)); k0 = int(np.floor(c)); best = 0.
    for i in range(i0 - 1, i0 + 2):
        for j in range(j0 - 1, j0 + 2):
            for k in range(k0 - 1, k0 + 2):
                u = a - i - h1(i, j, k, s); v = b - j - h1(i, j, k, s + 1); w = c - k - h1(i, j, k, s + 2); t = u * dx + v * dy + w * dz; u -= t * dx; v -= t * dy; w -= t * dz; r = np.sqrt(u * u + v * v + w * w)  # along the hair and across it
                t = t * .62 + .5
                if t <= 0 or t >= 1.12: continue
                wide = .92 * np.sin(np.pi * min(1., .12 + t * .80)) ** .7; e = 1 - r / (wide + 1e-3)
                if e <= 0: continue
                g = (.35 + .65 * t) * min(1., e * 2.2) ** .6 * min(1., (1.12 - t) * 7)
                if g > best: best = g
    return best


@njit(parallel=True, fastmath=True, cache=True)
def tufts(P, D, cell, wave, s):
    out = np.empty(len(P), np.float32)
    for i in prange(len(P)):
        x, y, z = P[i, 0], P[i, 1], P[i, 2]; wx = noise(x * 26, y * 26, z * 26, s + 31) - .5; wy = noise(x * 26, y * 26, z * 26, s + 32) - .5; wz = noise(x * 26, y * 26, z * 26, s + 33) - .5; dx = D[i, 0] + wx * wave; dy = D[i, 1] + wy * wave; dz = D[i, 2] + wz * wave; l = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-9; out[i] = tuft1(x, y, z, dx / l, dy / l, dz / l, cell[i], s)
    return out


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * (t[:, None] if np.ndim(t) == 1 and (np.ndim(a) > 1 or np.ndim(b) > 1 or np.size(a) == 3 or np.size(b) == 3) else t)


# ---- Long hair: locks as ribbons ----

def lock(line, width, up, tone=1., bone=None, n=6):
    """A lock of hair along a line, `width` to each side at its widest, facing `up`. tone: how light. bone: the one it hangs on; without it, it moves with the skin at its root."""
    from clay import spline, unit
    C = spline(line, n); T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; v = np.linspace(0, 1, n); up = np.broadcast_to(np.asarray(up, float), C.shape); S = np.cross(T, up); S /= np.linalg.norm(S, axis=1)[:, None] + 1e-9; U = np.cross(S, T); w = width * np.interp(v, [0, .25, .7, 1], [.55, 1, .85, .30])[:, None]
    P = np.concatenate([C - S * w, C + S * w]); N = np.concatenate([U - S * .7, U + S * .7]); N /= np.linalg.norm(N, axis=1)[:, None]; i = np.arange(n - 1); F = np.concatenate([np.stack([i, i + n, i + 1], 1), np.stack([i + 1, i + n, i + n + 1], 1)]); return dict(P=P, N=N, D=np.concatenate([T, T]), uv=np.stack([np.repeat([0., 1.], n), np.tile(v, 2)], 1), F=F, tone=tone, bone=bone, root=C[0])


def mirrored(locks): return locks + [{**l, 'P': l['P'] * [-1, 1, 1], 'N': l['N'] * [-1, 1, 1], 'D': l['D'] * [-1, 1, 1], 'F': l['F'][:, ::-1], 'root': l['root'] * [-1, 1, 1], 'bone': l['bone'] and l['bone'].replace('el', 'er')} for l in locks]
