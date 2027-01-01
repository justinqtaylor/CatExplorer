"""Cuts that none of the avatars has: dresses and skirts, a shirt worn open, overalls, and things to carry. Called by summer.py while the figure still stands with all its bones. Each is a piece of its own, so the game can dye it and print on it, or leave it at home (bags)."""
import numpy as np
from figure import *
from market import A, X, Y, Z, D, TAU, give, tree, shoot, roll, calm
from scipy.ndimage import gaussian_filter1d as soft1

PIECES = dict(dress=(1, 254, 1, .05), skirt=(5, 254, 1, .05), over=(1, 254, 1, .05), bib=(5, 254, 1, .05), strap=(7, 254, 1, .06), tote=(7, 254, 1, .04))
NEAR = dict(dress=760, skirt=760, over=900, bib=420, strap=170, tote=150); FAR = dict(dress=170, skirt=170, over=200, bib=90, strap=40, tote=36)
armed = lambda f: f.w[:, [i for i, k in enumerate(f.bones) if any(q in k for q in ('UpperArm', 'Forearm', 'Twist', 'Hand', 'Finger'))]].sum(1)
def trunk(f, mats, most=.35): a = armed(f)[f.t].mean(1); return tree(f, np.isin(f.mat, mats) & (a < most))
def around(f, y, mats, n=72, outer=0.):
    """How far the clothes reach from the middle at each height: rows of y, columns round the body, 0 in front"""
    T = trunk(f, mats); th = np.linspace(0, TAU, n + 1)[None]; z0 = f.head[f.b('Pelvis')][2]; y = np.asarray(y, float)[:, None]; O = np.stack(np.broadcast_arrays(0 * th, y, z0 + 0 * th), -1); V = np.broadcast_to(np.stack([np.sin(th), 0 * th, np.cos(th)], -1), O.shape); r, _ = shoot(T, O, V, .5, outer); return calm(r, 1.6, True), O, V, th
def skirt(f, hem, flare=.10, mat='dress', waist=None, folds=8, deep=.024, seed=1, belt=True):
    """Cloth that hangs from the waist to the hem"""
    k = .62 if f.child else 1; pel, hip, kn = f.head[f.b('Pelvis')], f.head[f.b('L Thigh')], f.head[f.b('L Calf')]; y0 = waist or pel[1] + .115 * k; m = 40; v = np.linspace(0, 1, m + 1)[:, None]; y = y0 + (hem - y0) * v; n = 72
    hi = np.maximum(y[:, 0], hip[1] - .02); r, O, V, th = around(f, hi, ['top', 'legs', 'body'], n); r = np.maximum.accumulate(soft1(r, 1.2, axis=0, mode='nearest'), 0); O = np.stack(np.broadcast_arrays(0 * th, y, pel[2] + 0 * th), -1)
    i = np.unique(f.t[np.isin(f.mat, ['legs', 'shoe', 'body'])]); i = i[armed(f)[i] < .3]; P = f.v[i]
    for a in range(m + 1):  # never closer than the legs are
        q = P[np.abs(P[:, 1] - y[a, 0]) < .03]
        if len(q): r[a] = np.maximum(r[a], (q[:, [0]] * np.sin(th) + (q[:, [2]] - pel[2]) * np.cos(th)).max(0) + .010)
    down = np.clip((y0 - .06 * k - y) / .50, 0, 2.2); r = soft1(r, 1.5, axis=0, mode='nearest') + .007 + flare * down ** .9 * (.80 + .20 * np.abs(np.sin(th))) + deep * smooth(.02, .9, down) * (np.sin(th * folds + 1.4 * np.sin(th * 2 + seed) + .5 * down) + .35 * np.sin(th * (2 * folds + 1) + seed * 2 + down)); r[:, -1] = r[:, 0]; P = O + V * r[..., None]; P = np.concatenate([P, (P[-1] - V[-1] * .008 + Y * .006)[None]]); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=2).mean(1))]; U = np.stack(np.broadcast_arrays(th * .17, s[:, None]), -1)
    n0 = len(f.v); give(f, P, U, mat, (1, 1, 1), only=['top', 'legs', 'body']); w = f.v[n0:]; W = f.w[n0:]; t = np.zeros_like(W); d = np.clip((hip[1] + .04 - w[:, 1]) / (.40 * k), 0, 1) ** 1.1 * .72; left = smooth(-.10 * k, .10 * k, w[:, 0]); c = np.clip((kn[1] + .02 - w[:, 1]) / (.38 * k), 0, 1) * .55
    for sd, l in (('L', left), ('R', 1 - left)): t[:, f.b(sd + ' Thigh')] = d * l * (1 - c); t[:, f.b(sd + ' Calf')] = d * l * c
    t[:, f.b('Pelvis')] = 1 - d; low = smooth(hip[1] + .10, hip[1] - .01, w[:, 1])[:, None]; f.w[n0:] = W * (1 - low) + t * low
    if belt: roll(f, P[0, :-1] + V[0, :-1] * .001, .008, mat, (1, 1, 1), lambda Q: (Q - [0, y0, pel[2]]), True, 0, step=.03, seg=6, flat=.5, only=['top', 'body'])
    lo, up = f.v[f.t][..., 1].min(1), f.v[f.t][..., 1].max(1); a = armed(f)[f.t].mean(1); f.keep(~((np.isin(f.mat, ['legs', 'body']) & (lo > hem + .05) & (up < y0 + .03) & (a < .4)) | ((f.mat == 'top') & (up < y0 - .012) & (a < .4)))); return y0
def openshirt(f, g, sk, gap=.055, off=.011):
    """A shirt from somebody else, worn open over what is there. g: that body. sk: its picture of what is skin"""
    c = g.uv.mean(1); n = sk.shape[0]; bare = sk[np.clip(((1 - c[:, 1]) * n).astype(int), 0, n - 1), np.clip((c[:, 0] * n).astype(int), 0, n - 1)] > .5; g.keep((g.mat == 'top') & ~bare)
    for _ in range(2): c = g.v[g.t].mean(1); g.refine((np.abs(c[:, 0]) < .16) & (c[:, 2] > -.02) & (armed(g)[g.t].mean(1) < .2), k=.3)
    _, N = g.normals(); nk = g.head[g.b('Neck')][1]; ar = armed(g); g.v = g.v + N * (off + .006 * smooth(1.15, .9, g.v[:, 1]) * (ar < .3))[:, None]; hw = lambda y: gap * (1 + .55 * smooth(1.20, .85, y)) + .012 * np.sin(y * 17) * smooth(1.25, 1.0, y); c = g.v[g.t].mean(1); front = (c[:, 2] > 0) & (ar[g.t].mean(1) < .2) & (c[:, 1] < nk + .02); g.keep(~(front & (np.abs(c[:, 0]) < hw(c[:, 1])))); i = (np.abs(g.v[:, 0]) < hw(g.v[:, 1])) & (g.v[:, 2] > 0) & (armed(g) < .2) & (g.v[:, 1] < nk - .01); g.v[i, 0] = np.sign(g.v[i, 0] + 1e-9) * hw(g.v[i, 1])
    # What the shirt covers goes, or it shows through when the arms move; a hand's breadth stays at the edges
    e = np.sort(np.concatenate([g.t[:, [0, 1]], g.t[:, [1, 2]], g.t[:, [2, 0]]]), 1); q = np.round(g.v * 2e4).astype(np.int64); _, one = np.unique(q, axis=0, return_inverse=True); one = one.ravel(); e = np.sort(one[e], 1); u, cnt = np.unique(e, axis=0, return_counts=True); rim = np.zeros(one.max() + 1, bool); rim[u[cnt == 1].ravel()] = True
    from scipy.spatial import cKDTree as KD
    mid = g.v[g.t].mean(1); c = f.v[f.t].mean(1); d, _ = KD(np.concatenate([g.v, mid])).query(c); edge, _ = KD(g.v[rim[one]]).query(c); gone = np.isin(f.mat, ['top', 'body']) & (d < .045) & (edge > .035) & (armed(f)[f.t].mean(1) < .5); print('under the shirt', {str(k): (int((gone & (f.mat == k)).sum()), int((f.mat == k).sum())) for k in np.unique(f.mat)}); f.keep(~gone)
    # on the arms it stays whole, a little closer to the skin
    _, Nf = f.normals(); i = np.unique(f.t[f.mat == 'top']); i = i[armed(f)[i] > .3]; f.v[i] -= Nf[i] * (.012 * smooth(.3, .6, armed(f)[i]))[:, None]
    g.mat[:] = 'over'; g.tint = np.ones((len(g.v), 3)); f.tint = np.ones((len(f.v), 3)); f.join(g); f.tint = np.ones((len(f.v), 3))
def overalls(f):
    """Bib, back and straps, with the trousers that are there"""
    k = .66 if f.child else 1; pel = f.head[f.b('Pelvis')]; s2 = f.head[f.b('Spine2')]; yw, yt, yb = pel[1] + .13 * k, s2[1] + .03 * k, s2[1] - .02 * k; on = ['top', 'legs', 'body']
    def sheet(y, half, mid, nu, out=.010):
        T = trunk(f, on, .25); u = np.linspace(-1, 1, nu + 1)[None]; th = mid + u * np.asarray(half)[:, None]; y_ = np.asarray(y)[:, None]; O = np.stack(np.broadcast_arrays(0 * th, y_, pel[2] + 0 * th), -1); V = np.stack([np.sin(th), 0 * th, np.cos(th)], -1); r, _ = shoot(T, O, V, .5); r = calm(r, 1.3, False) + out; return O + V * r[..., None], V, r
    y = np.linspace(pel[1] - .10 * k, yw, 9); T = trunk(f, on); P, V, r = sheet(y, np.full(9, np.pi), 0, 64); P[:, -1] = P[:, 0]; give(f, P, np.stack(np.broadcast_arrays(np.linspace(0, 1, 65)[None], y[:, None]), -1), 'bib', (1, 1, 1), only=on)
    for mid, top, w0, w1 in ((0, yt, 1.15, .72), (np.pi, yb, 1.05, .42)):
        y = np.linspace(yw - .012, top, 15); h = np.interp(y, [yw, yw + .05 * k, top], [w0, (w0 + w1) / 2, w1]); P, V, r = sheet(y, h, mid, 22, .012); give(f, P, np.stack(np.broadcast_arrays(np.linspace(0, .4, 23)[None], y[:, None]), -1), 'bib', (1, 1, 1), only=on); e = np.concatenate([P[:, 0], P[-1, 1:-1], P[::-1, -1]]); roll(f, e, .0042, 'bib', (1, 1, 1), lambda Q: unit((Q - A(0, 0, pel[2])) * [1, 0, 1]), False, 0, step=.03, seg=5, only=on)
        ends = (P[-1, 2], P[-1, -3]) if mid == 0 else (P[-1, -3], P[-1, 2]); front = ends if mid == 0 else front; back = ends if mid else None
    S = tree(f, np.isin(f.mat, ['top', 'body', 'head']) & (armed(f)[f.t].mean(1) < .55))
    for a, b in zip(sorted(front, key=lambda p: p[0]), sorted(back, key=lambda p: p[0])):
        x = np.interp(np.linspace(0, 1, 26), [0, .5, 1], [a[0], np.sign(a[0]) * .098 * k, b[0]]); c = A(0, yb - .01, s2[2] + .01); al = np.linspace(np.arctan2(a[1] - c[1], a[2] - c[2]), np.pi + np.arctan2(-(b[1] - c[1]), -(b[2] - c[2])), 26); d = np.stack([0 * al, np.sin(al), np.cos(al)], 1); o = np.stack([x, 0 * x + c[1], 0 * x + c[2]], 1); r, _ = shoot(S, o[None], d[None], .5, .0); r = calm(np.repeat(r, 3, 0), 1., False)[0] + .008; L = o + d * r[:, None]; L[0], L[-1] = a + A(0, -.01, .004), b + A(0, -.01, -.004)
        roll(f, L, .0165 * k, 'bib', (1, 1, 1), lambda Q, c=c: (Q - c) * [0, 1, 1], False, 0, step=.02, seg=6, flat=.22, only=['top', 'body'])
    up = f.v[f.t][..., 1].max(1); f.keep(~((f.mat == 'top') & (up < yw - .03) & (armed(f)[f.t].mean(1) < .3)))
def box(f, c, half, turn, mat, w, soft=.35):
    """A bag: a cushion with its corners rounded"""
    a = np.linspace(0, TAU, 21)[None]; t = np.linspace(-1, 1, 9)[:, None]; q = np.sqrt(np.clip(1 - np.abs(t) ** 5, 0, 1)); se = lambda v, p: np.sign(v) * np.abs(v) ** p; P = np.stack([se(np.sin(a), soft) * half[0] * q, t * half[1] + 0 * a, se(np.cos(a), soft) * half[2] * q], -1); co, si = np.cos(turn), np.sin(turn); R = np.array([[co, 0, si], [0, 1, 0], [-si, 0, co]]); give(f, P @ R.T + c, np.stack(np.broadcast_arrays(a * .05, t * .15), -1), mat, (1, 1, 1), stiff=w, only=['top', 'body', 'legs', 'dress', 'over'])
def bag(f, kind):
    k = .68 if f.child else 1; pel, s1, s2 = (f.head[f.b(n)] for n in ('Pelvis', 'Spine1', 'Spine2')); on = ['top', 'body', 'legs', 'dress', 'over', 'bib', 'skirt']; T = tree(f, np.isin(f.mat, on) & (armed(f)[f.t].mean(1) < .5)); ws = dict(Spine1=.5, Spine2=.5); belly = dict(Pelvis=.7, Spine1=.3)
    def on_(o, d, off): r, _ = shoot(T, np.asarray(o, float)[None], unit(np.asarray(d, float))[None], .6, .0); r = calm(np.repeat(r, 3, 0), 1.2, False)[0]; return np.asarray(o) + unit(np.asarray(d, float)) * (r + off)[:, None]
    if kind == 'pack':
        bk = on_(np.tile([A(0, s2[1] - .08 * k, s2[2])], (3, 1)), np.tile([[0, 0, -1.]], (3, 1)), 0)[0]; box(f, bk + A(0, -.02, -.075 * k), (.135 * k, .20 * k, .078 * k), 0, 'tote', ws); box(f, bk + A(0, -.09 * k, -.165 * k), (.10 * k, .095 * k, .030 * k), 0, 'tote', ws)
        for s in (1, -1):
            al = np.linspace(D(-28), D(206), 34); x = s * np.interp(al, [al[0], D(60), al[-1]], [.150, .105, .085]) * k; o = np.stack([x, 0 * al + s2[1] - .05 * k, 0 * al + s2[2] + .005], 1); roll(f, on_(o, np.stack([0 * al, np.sin(al), np.cos(al)], 1), .006), .019 * k, 'strap', (1, 1, 1), lambda Q: (Q - A(0, s2[1] - .05 * k, s2[2])) * [0, 1, 1], False, 0, step=.02, seg=6, flat=.25, only=['top', 'body'])
    else:
        side = -1; hipx = {'cross': -.155, 'tote': -.185, 'belt': .02}[kind] * k; yb = {'cross': pel[1] + .01, 'tote': pel[1] - .03, 'belt': s2[1] - .06 * k}[kind]
        if kind == 'tote':  # over one shoulder, behind the arm
            al = np.linspace(D(-62), D(242), 44); o = np.stack([0 * al - .135 * k, 0 * al + s2[1] - .02, 0 * al + s2[2]], 1); L = on_(o, np.stack([0 * al - .12, np.sin(al), np.cos(al)], 1), .007); L = L[L[:, 1] > pel[1] + .10]; c = A(-.205 * k, pel[1] - .02, pel[2] - .055); ends = [c + A(.01, .17, .085), c + A(.01, .17, -.085)]; L = np.concatenate([[ends[0]], L, [ends[1]]]); roll(f, L, .011, 'strap', (1, 1, 1), lambda Q: (Q - A(0, s2[1], s2[2])) * [.3, 1, 1], False, 0, step=.022, seg=6, flat=.3, only=['top', 'body']); box(f, c, (.030, .175, .165), .06, 'tote', belly, .28)
        else:  # from the left shoulder to the right hip, and round the back
            a = np.linspace(0, TAU, 73)[:-1]; n = unit(A(.62, .78, 0) if kind == 'cross' else A(.50, .86, 0)); c = A(-.03 * k, (s2[1] + pel[1]) / 2 + (.03 if kind == 'cross' else .07) * k, s1[2]); u = unit(np.cross(Z, n)) * -1; d = np.cos(a)[:, None] * Z + np.sin(a)[:, None] * u; L = on_(np.tile(c, (72, 1)), d, .006); L = soft1(L, 1.2, axis=0, mode='wrap'); roll(f, L, .0125 if kind == 'cross' else .016, 'strap', (1, 1, 1), lambda Q: Q - c, True, 0, step=.022, seg=6, flat=.3, only=['top', 'body', 'legs'])
            i = np.argmin(np.abs(L[:, 0] - hipx) + (L[:, 2] < s1[2] + (-.04 if kind == 'cross' else .02)) * 9); p = L[i]; h = (.085, .065, .030) if kind == 'cross' else (.095, .050, .034); yaw = np.arctan2(p[0], p[2] - s1[2]); box(f, p + A(np.sin(yaw), -.35, np.cos(yaw)) * h[2] * .9, [v * k for v in h], yaw, 'tote', belly if kind == 'cross' else ws, .5)
