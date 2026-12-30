# What the other tools here share: how much sky every corner of a shape sees, how a shape gets fewer triangles, and the file the game reads (src/levels/planet/shapes.js is the other half).
import json, gzip, struct, math, numpy as np
import bpy  # brings mathutils with it
from mathutils.bvhtree import BVHTree
from mathutils import Vector

RAYS = {}
def rays(n):
    """n directions over a half ball, more of them straight up"""
    if n not in RAYS: i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * 2.399963; RAYS[n] = np.c_[r * np.cos(a), np.sqrt(1 - r * r), r * np.sin(a)]
    return RAYS[n]
def shade(p, n, tri, reach, count=40, ground=0., soft=1., whole=None):
    """How open every corner is, 0 to 1. y is up; the ground is a plane at `ground` (None: there is none). `soft`: how much a thing that is hit takes away. `whole`: all corners of the shape, if p is only some of them"""
    tree = BVHTree.FromPolygons([Vector(v) for v in (p if whole is None else whole).tolist()], [tuple(t) for t in tri.tolist()], epsilon=0.); D = rays(count); o = np.empty(len(p)); e = reach * 2e-3
    t = np.cross(n, np.where(np.abs(n[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]])); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; b = np.cross(n, t)
    for i in range(len(p)):
        W = D[:, :1] * t[i] + D[:, 1:2] * n[i] + D[:, 2:] * b[i]; q = p[i] + n[i] * e; s = 0.; v = Vector(q)
        for w in W:
            d = tree.ray_cast(v, Vector(w), reach)[3]
            if ground is not None and w[1] < -1e-4: g = max(0., (q[1] - ground) / -w[1]); d = min(d, g) if d is not None else (g if g < reach else None)
            s += 1 if d is None else soft * min(1, d / reach) + 1 - soft
        o[i] = s / count
    return o
def normals(p, tri, flat=None):
    """Smooth, weighed by the size of the triangles. Corners that lie at the same place count as one, except where `flat` says otherwise"""
    f = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]); key = np.unique(np.round(p, 5) if flat is None else np.c_[np.round(p, 5), flat], axis=0, return_inverse=True)[1].ravel(); n = np.zeros((key.max() + 1, 3))
    for c in range(3): np.add.at(n, key[tri[:, c]], f)
    n = n[key]; return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)
def order(p, tri):
    """Corners in the order in which the triangles use them, which draws faster and packs better"""
    seen, first = np.unique(tri.ravel(), return_index=True); o = seen[np.argsort(first)]; r = np.full(len(p), -1); r[o] = np.arange(len(o)); return o, r[tri]

class Pack:
    def __init__(self): self.head = dict(shapes={}); self.data = bytearray()
    def rows(self, a, T):
        """Column after column, and split into bytes, because that packs well"""
        a = np.ascontiguousarray(np.asarray(a).astype(T)); a = a.reshape(len(a), -1); o = len(self.data)
        for c in range(a.shape[1]): self.data += a[:, c].tobytes() if a.itemsize == 1 else np.frombuffer(a[:, c].tobytes(), np.uint8).reshape(-1, a.itemsize).T.tobytes()
        return [o, len(a), a.shape[1], a.itemsize]
    def add(self, name, level, p, n, tri, uv=None, tone=None, extra=None, **info):
        """level: 0 for near, 1 for far. tone: four numbers 0 to 1 for each corner, the first is how open it is. extra: more numbers for each corner as they are, { name: (rows, type) }"""
        o, tri = order(p, tri); p, n = p[o], n[o]; lo, hi = p.min(0) - 1e-4, p.max(0) + 1e-4; assert len(p) < 65536; H = dict(lo=np.round(lo, 5).tolist(), size=np.round(hi - lo, 5).tolist(), p=self.rows(np.round((p - lo) / (hi - lo) * 65535), np.uint16), n=self.rows(np.round(n * 127), np.int8))
        t = tri.astype(np.int64); d = np.diff(t.ravel(), prepend=0); H['i'] = self.rows(d % 65536, np.uint16)
        if uv is not None: uv = uv[o]; a, b = uv.min(0), uv.max(0) + 1e-6; H['uvAt'] = np.round(np.r_[a, b - a], 5).tolist(); H['uv'] = self.rows(np.round((uv - a) / (b - a) * 65535), np.uint16)
        if tone is not None: H['tone'] = self.rows(np.round(np.clip(tone[o], 0, 1) * 255), np.uint8)
        for k, (a, T) in (extra or {}).items(): H[k] = self.rows(a[o], T)
        s = self.head['shapes'].setdefault(name, dict(levels=[])); s.update(info); s['levels'] += [None] * (level + 1 - len(s['levels'])); s['levels'][level] = H; print(name, level, len(p), 'corners', len(tri), 'triangles', flush=True)
    def write(self, f):
        j = json.dumps(self.head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); z = gzip.compress(struct.pack('<I', len(j)) + j + bytes(self.data), 9, mtime=0); open(f, 'wb').write(z); print(f, round(len(z) / 1e6, 2), 'MB')
