# Leaves. Everything green in the garden is a list of single leaves: where one is, which way it grows, how large it is, and which picture it has. The game makes the shapes out of that list when the room is loaded (src/levels/ship/leaves.js), and expand() below makes the same shapes for the bake.
import json, numpy as np
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
# name: (cells of the sheet, how wide for its length, corners across, corners along, how far it is folded along its middle, how far its tip hangs down, how wavy its rim is, how it is lit through: 0 thick .. 1 thin). What a cell shows is in leafsheet.py
KINDS = dict(apple=(('apple0', 'apple1', 'apple2'), .74, 3, 3, .22, .16, 0., .55), birch=(('birch0', 'birch1', 'birch2'), .58, 3, 2, .10, .06, 0., .75), lemon=(('lemon0', 'lemon1', 'lemon2'), .40, 3, 3, .30, .20, 0., .30), tomato=(('tomato0', 'tomato1'), .51, 3, 4, .16, .42, 0., .60),
    bean=(('bean0', 'bean1', 'bean2'), .62, 3, 3, .18, .24, 0., .70), lettuce=(('lettuce0', 'lettuce1', 'lettuce2'), .68, 5, 5, .10, -.30, .16, .85), leafy=(('leafy0', 'leafy1'), .40, 3, 4, .20, .22, .03, .65), herb=(('herb0', 'herb1', 'herb2'), .46, 3, 3, .10, .12, 0., .55),
    berry=(('berry0', 'berry1'), 1.0, 3, 3, .22, .16, 0., .55), ivy=(('ivy0', 'ivy1', 'ivy2'), .97, 3, 3, .08, .10, 0., .40), blade=(('blade0', 'blade1', 'blade2'), .07, 3, 5, .30, .55, 0., .60), fern=(('tomato0', 'tomato1'), .51, 3, 4, .10, .30, 0., .60))
NAMES = list(KINDS)

class Leaves:
    def __init__(s): s.rows = []
    def add(s, kind, p, d, n, size, tint=.5, dark=1., sway=.5):
        """p: where its stalk ends, d: which way it grows, n: where its face looks (put upright to d by itself), size: how long it is, tint: 0 dark and old .. 1 light and young, dark: how much of the light gets there (1 outside, less inside a crown), sway: how easily it moves"""
        p = np.atleast_2d(np.asarray(p, float)); k = len(p); f = lambda v, w: np.broadcast_to(np.asarray(v, float).reshape(-1, w), (k, w)); d = unit(f(d, 3)); n = f(n, 3); n = unit(n - d * (n * d).sum(1, keepdims=True) + 1e-6); s.rows.append(np.c_[np.full(k, NAMES.index(kind)), p, d, n, f(size, 1), f(tint, 1), f(dark, 1), f(sway, 1)])
    def place(s, M, first=0):
        """Moves everything that was added since `first`"""
        for i in range(first, len(s.rows)): r = s.rows[i] = s.rows[i].copy(); r[:, 1:4] = r[:, 1:4] @ M[:3, :3].T + M[:3, 3]; r[:, 4:7] = r[:, 4:7] @ M[:3, :3].T; r[:, 7:10] = r[:, 7:10] @ M[:3, :3].T
    def done(s): return np.concatenate(s.rows)

def shape(name):
    """One leaf of length 1: x across, y along, z out of its face. The game does the same"""
    _, w, nx, ny, fold, droop, wave, _ = KINDS[name]; u, v = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(0, 1, ny)); u, v = u.ravel(), v.ravel(); z = fold * w * .5 * np.abs(u) - droop * v * v + wave * np.abs(u) ** 1.5 * np.sin(v * 9.4 + np.where(u > 0, 1.3, 0.)) * np.clip(v * 2, 0, 1); x = u * w / 2 * (1 - .10 * abs(fold)); y = v * (1 - .18 * abs(droop) * v)
    i = (np.arange(ny - 1)[:, None] * nx + np.arange(nx - 1)).ravel(); T = np.concatenate([np.stack([i, i + 1, i + nx + 1], 1), np.stack([i, i + nx + 1, i + nx], 1)]); return np.stack([x, y, z], 1), np.stack([u * .5 + .5, v], 1), T
def expand(R, cells, layer):
    """The list as corners and triangles, like Geo.done() gives them"""
    P, N, U, T, L = [], [], [], [], 0; q = np.random.default_rng(1); tint = []
    for k in np.unique(R[:, 0]).astype(int):
        r = R[R[:, 0] == k]; name = NAMES[k]; S, uv, t = shape(name); m = len(S); y, z = r[:, 4:7], r[:, 7:10]; x = np.cross(y, z); p = r[:, None, 1:4] + (x[:, None] * S[None, :, :1] + y[:, None] * S[None, :, 1:2] + z[:, None] * S[None, :, 2:3]) * r[:, 10][:, None, None]; c = np.array([cells[n] for n in KINDS[name][0]])[(np.arange(len(r)) * 7 + (r[:, 1] * 977).astype(int)) % len(KINDS[name][0])]
        P.append(p.reshape(-1, 3)); N.append(np.repeat(z, m, 0)); U.append(np.stack([c[:, None, 0] + uv[None, :, 0] * c[:, None, 2], c[:, None, 1] + uv[None, :, 1] * c[:, None, 3]], -1).reshape(-1, 2)); T.append((t[None] + (np.arange(len(r)) * m)[:, None, None]).reshape(-1, 3) + L); L += len(r) * m; tint.append(np.repeat(.6 + .8 * r[:, 11], m))
    P, N, U, T, t = map(np.concatenate, (P, N, U, T, tint)); n = len(P); return dict(p=P, n=N, uv=U, tri=T, layer=np.full(n, layer), tint=np.clip(t, 0, 1)[:, None] * np.ones((1, 3)), gloss=np.full(n, .3), snow=np.zeros(n), emit=np.zeros(n))
def table(R, enc, pack):
    """The list for the game: sorted by the side of the ship and by kind, and mixed within that, so that the first half of each lot is a thinner crown and not half a tree"""
    C, S = json.load(open(pack + '/cells.json'))['leaf'], json.load(open(pack + '/stack.json')); side = np.clip(np.round(np.degrees(np.arctan2(R[:, 1], R[:, 3])) / 30), -2, 2).astype(int); o = np.lexsort((np.random.default_rng(2).random(len(R)), R[:, 0], side)); R, side = R[o], side[o]; key = side * 100 + R[:, 0].astype(int); lots = [[int(side[a]), int(R[a, 0]), int(a), int(b - a)] for a, b in zip(np.r_[0, np.flatnonzero(np.diff(key)) + 1], np.r_[np.flatnonzero(np.diff(key)) + 1, len(R)])]; lo, hi = R[:, 1:4].min(0) - .01, R[:, 1:4].max(0) + .01; big = float(R[:, 10].max())
    m = np.array([len(KINDS[NAMES[int(k)]][0]) for k in R[:, 0]]); return dict(kinds=[dict(name=n, w=w, nx=nx, ny=ny, fold=f, droop=d, wave=v, thin=t, cells=[C[c] for c in cells]) for n, (cells, w, nx, ny, f, d, v, t) in KINDS.items()], lots=lots, lo=lo.round(4).tolist(), size=(hi - lo).round(4).tolist(), big=big, mean=S['mean'][-1], pos=enc(np.round((R[:, 1:4] - lo) / (hi - lo) * 65535), np.uint16, 'leaves'), way=enc(np.round(np.c_[R[:, 4:7], R[:, 7:10]] * 127), np.int8, 'leaves'), more=enc(np.c_[np.round(np.c_[R[:, 10] / big, np.clip(R[:, 11:14], 0, 1)] * 255), (np.arange(len(R)) * 7 + (R[:, 1] * 977).astype(int)) % m], np.uint8, 'leaves'))
