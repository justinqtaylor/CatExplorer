# python bake.py <folder from export.cjs> <public/town> [rays] : traces sun and sky through the triangles of the town and writes light.bin: for a fine and a coarse grid of points how much light arrives there, mostly from where, and whether the sun does.
# The points follow the ground: layer k of a column is 2^(k/2) - 1 meters over it, and 15 cm more. The tracing itself is that of tools/light/bake.py.
import sys, os, json, gzip, math, time, struct
import numpy as np
from numba import njit, prange
from PIL import Image
from scipy.ndimage import convolve
ind, pub = sys.argv[1:3]; RAYS = int(sys.argv[3]) if len(sys.argv) > 3 else 160; t0 = time.time(); src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'light', 'bake.py'), encoding='utf8').read().replace('(cache=True)', '')
exec(src[src.index('@njit\ndef build'):src.index('idx,nlo,nhi')]); exec(src[src.index("@njit(inline='always')\ndef rnd"):src.index('@njit\ndef albedo')])
T = np.fromfile(ind + '/tri.f32', np.float32).reshape(-1, 9); C = np.fromfile(ind + '/col.u8', np.uint8).reshape(-1, 4); ok = np.isfinite(T).all(1) & (np.abs(T).max(1) < 3000); T = T[ok]; C = C[ok]; lo = np.minimum(np.minimum(T[:, 0:3], T[:, 3:6]), T[:, 6:9]); hi = np.maximum(np.maximum(T[:, 0:3], T[:, 3:6]), T[:, 6:9])
idx, nlo, nhi, na, nb = build(lo, hi, (lo + hi) / 2); T = T[idx].copy(); C = C[idx].copy(); V0 = T[:, 0:3].copy(); E1 = T[:, 3:6] - V0; E2 = T[:, 6:9] - V0; del T, lo, hi; print(len(V0), 'triangles', round(time.time() - t0, 1), 's', flush=True)
J = json.load(open(ind + '/spots.json')); SUN = np.array(J['sun']); SC = np.array([8.4, 7.9, 6.9]); info = json.load(open(pub + '/stack.json'))['sky']; RX, RZ, RW, RD = J['rect']; NX, NZ = RW // 2 + 1, RD // 2 + 1; H = np.fromfile(ind + '/ground.f32', np.float32).reshape(NZ, NX)
im = np.asarray(Image.open(pub + '/sky.avif').convert('RGB').resize((128, 32), Image.BOX), np.float64) / 255; SKY = im ** 2.4 * info['max']; AZ = info['sun'][0] - math.atan2(SUN[0], SUN[2]) / (2 * math.pi)
@njit(parallel=True)
def bake(PX, PZ, PH, H, R, V0, E1, E2, C, nlo, nhi, na, nb, SUN, SC, SKY, AZ, RX, RZ):
    nx, nz, nh = len(PX), len(PZ), len(PH); O = np.zeros((nh, nz, nx, 8), np.float32)
    for jj in prange(nz * nx):
        iz = jj // nx; ix = jj % nx; s = np.array([np.uint64(jj * 7919 + 12345) * np.uint64(2654435761) + np.uint64(88172645463325252)], np.uint64); stack = np.empty(96, np.int64); px, pz = PX[ix], PZ[iz]; u = (px - RX) / 2; v = (pz - RZ) / 2; i = min(max(int(u), 0), H.shape[1] - 2); j = min(max(int(v), 0), H.shape[0] - 2); a = u - i; b = v - j; g = (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b
        for iy in range(nh):
            py = g + PH[iy]; back = 0; solid = 0; off = rnd(s); of2 = rnd(s); A = np.zeros(3); D = np.zeros(3); thr = np.zeros(3); acc = np.zeros(3); early = False
            for r in range(R):
                yy = 1 - 2 * ((r + off) / R); rr = math.sqrt(max(0.0, 1 - yy * yy)); ph = 6.283185307 * ((r * 0.61803398875 + of2) % 1.0); dx0 = rr * math.cos(ph); dz0 = rr * math.sin(ph); dy0 = yy; dx, dy, dz = dx0, dy0, dz0; ox, oy, oz = px, py, pz; thr[:] = 1.0; acc[:] = 0.0
                for bn in range(3):
                    t, i = hit(ox, oy, oz, dx, dy, dz, 1e4, False, V0, E1, E2, C, nlo, nhi, na, nb, s, stack)
                    if i < 0:
                        e = math.asin(min(1.0, max(0.0, dy))) * 0.63661977; q = SKY[min(31, int((1 - e) * 32)), int(((math.atan2(dx, dz) * 0.15915494 + AZ) % 1.0) * 128) % 128]
                        for k in range(3): acc[k] += thr[k] * q[k] * (1.0 if dy > 0 else 0.25)
                        break
                    gx = E1[i, 1] * E2[i, 2] - E1[i, 2] * E2[i, 1]; gy = E1[i, 2] * E2[i, 0] - E1[i, 0] * E2[i, 2]; gz = E1[i, 0] * E2[i, 1] - E1[i, 1] * E2[i, 0]; l = 1.0 / math.sqrt(gx * gx + gy * gy + gz * gz + 1e-30); gx *= l; gy *= l; gz *= l; dn = gx * dx + gy * dy + gz * dz
                    if bn == 0 and C[i, 3] == 255:
                        solid += 1
                        if dn > 0: back += 1
                    if dn > 0: gx = -gx; gy = -gy; gz = -gz
                    hx = ox + dx * t + gx * 3e-3; hy = oy + dy * t + gy * 3e-3; hz = oz + dz * t + gz * 3e-3
                    for k in range(3): thr[k] *= min(.85, C[i, k] / 255.0)
                    c = gx * SUN[0] + gy * SUN[1] + gz * SUN[2]
                    if C[i, 3] < 255: c = .5 * abs(c) + .25
                    if c > 0:
                        t2, i2 = hit(hx, hy, hz, SUN[0], SUN[1], SUN[2], 1e4, True, V0, E1, E2, C, nlo, nhi, na, nb, s, stack)
                        if i2 < 0:
                            for k in range(3): acc[k] += thr[k] * SC[k] * c * 0.31830988618
                    if bn == 2: break
                    u1 = rnd(s); u2 = rnd(s) * 6.283185307; zz = 1 - 2 * u1; q0 = math.sqrt(max(0.0, 1 - zz * zz)); dx = gx + q0 * math.cos(u2); dy = gy + zz; dz = gz + q0 * math.sin(u2); l = 1.0 / math.sqrt(dx * dx + dy * dy + dz * dz + 1e-20); dx *= l; dy *= l; dz *= l; ox, oy, oz = hx, hy, hz
                w = 0.0
                for k in range(3): m = min(acc[k], 6.0); A[k] += m; w += m * (.3 if k == 0 else .6 if k == 1 else .1)
                D[0] += w * dx0; D[1] += w * dy0; D[2] += w * dz0
                if r == R // 4 and back > .6 * (r + 1): early = True; break
            o = O[iy, iz, ix]; o[7] = 1.0 if early else back / R
            if early: continue
            for k in range(3): o[k] = A[k] / R * 3.14159265
            L = o[0] * .3 + o[1] * .6 + o[2] * .1 + 1e-6
            for k in range(3): o[3 + k] = D[k] / R * 6.2831853 / L
            n = 0
            for q in range(8):
                t, i = hit(px + (rnd(s) - .5) * .7, py + (rnd(s) - .5) * .2, pz + (rnd(s) - .5) * .7, SUN[0] + (rnd(s) - .5) * .02, SUN[1], SUN[2] + (rnd(s) - .5) * .02, 1e4, True, V0, E1, E2, C, nlo, nhi, na, nb, s, stack)
                if i < 0: n += 1
            o[6] = n / 8
    return O
def clean(O): # points inside a wall take the light of those around them
    ok = ((O[..., 7] < .28) & (O[..., 1] > .006)).astype(np.float32); # pitch dark: the closed space between a ceiling and its roof
    F = O[..., :7] * ok[..., None]; K = np.array([1, 2, 1], np.float32); K = K[:, None, None] * K[None, :, None] * K[None, None, :]; K[1, 1, 1] = 14; W = ok.copy()
    for it in range(9):
        w = convolve(W, K, mode='nearest' if not it else 'constant'); G = np.stack([convolve(F[..., i], K, mode='nearest' if not it else 'constant') for i in range(7)], -1) / np.maximum(w, 1e-6)[..., None]
        if not it: F = np.where(ok[..., None] > 0, G, 0); K[1, 1, 1] = 0; continue
        new = (W == 0) & (w > 0)
        if not new.any(): break
        F[new] = G[new]; W[new] = 1
    return F
PH = 2 ** (np.arange(9) / 2) - 1 + .15; M = 8.0; heads = []; raw = b''; u8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype(np.uint8)
for x0, x1, z0, z1, st in ((-75, 215.4, -135, 165, 1.6), (-436, 436, -436, 576, 5.5)):
    PX = np.arange(x0, x1, st); PZ = np.arange(z0, z1, st); t1 = time.time(); O = bake(PX, PZ, PH, H, RAYS, V0, E1, E2, C, nlo, nhi, na, nb, SUN, SC, SKY, AZ, RX, RZ); F = clean(O); print(O.shape, round(time.time() - t1, 1), 's; in walls', round(float((O[..., 7] > .28).mean()), 2), 'light', np.round(np.percentile(F[..., 1], [2, 25, 50, 75, 98]), 2), 'toward', np.round(F[..., 3:6].mean((0, 1, 2)), 2), flush=True)
    a = u8(np.concatenate([np.sqrt(F[..., :3] / M), F[..., 6:7]], -1)); b = u8(np.concatenate([F[..., 3:6] / 4 + .5, np.ones_like(F[..., :1])], -1)); V = np.concatenate([a, b], 0).transpose(1, 0, 2, 3); heads.append(dict(o=[float(x0), float(z0)], s=st, n=[len(PX), len(PH), len(PZ)])); raw += V.tobytes()
h = json.dumps(dict(max=M, grids=heads)).encode(); h += b' ' * (-len(h) % 4); z = gzip.compress(struct.pack('<I', len(h)) + h + raw, 9); open(pub + '/light.bin', 'wb').write(z); print(round(len(z) / 1e6, 2), 'MB', round(time.time() - t0, 1), 's')
