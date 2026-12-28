# Smooth noise in space for many points at once, and what is made of it. The same numbers every time.
import numpy as np
T = np.random.default_rng(11).permutation(256); T = np.r_[T, T, T]; G = np.random.default_rng(12).normal(size=(256, 3)); G /= np.linalg.norm(G, axis=1, keepdims=True)
def noise(p):
    """About -0.7 to 0.7"""
    p = np.asarray(p, float); i = np.floor(p).astype(int); f = p - i; u = f ** 3 * (f * (f * 6 - 15) + 10); i &= 255; o = np.zeros(p.shape[:-1])
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): g = G[T[T[T[i[..., 0] + a] + i[..., 1] + b] + i[..., 2] + c]]; o += (g * (f - [a, b, c])).sum(-1) * np.where(a, u[..., 0], 1 - u[..., 0]) * np.where(b, u[..., 1], 1 - u[..., 1]) * np.where(c, u[..., 2], 1 - u[..., 2])
    return o * 1.5
def fbm(p, n=4, gain=.5): p = np.asarray(p, float); return sum(noise(p * 2.03 ** k + k * 7.7) * gain ** k for k in range(n))
def ridge(p, n=4, gain=.5): p = np.asarray(p, float); return sum((1 - np.abs(noise(p * 2.03 ** k + k * 5.3)) * 2.4) * gain ** k for k in range(n))
def cells(p, seeds):
    """How far it is to the border between the nearest two of `seeds`, and which is the nearest"""
    d = np.linalg.norm(p[:, None] - seeds[None], axis=2); i = d.argmin(1); a = d.min(1); d[np.arange(len(p)), i] = 9e9; j = d.argmin(1); b = d.min(1); return (b * b - a * a) / (2 * np.linalg.norm(seeds[i] - seeds[j], axis=1) + 1e-9), i
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
