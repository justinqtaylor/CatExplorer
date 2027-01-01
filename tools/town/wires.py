# python wires.py <src/levels/town/data> : from above, the laser takes the power lines along the roads for rows of little trees. Small ones in a straight row beside a road go; street.js hangs wires there. Run it after roadtrees.py.
import json, math, sys, numpy as np
from PIL import Image
d = sys.argv[1]; T = json.load(open(d + '/town.json')); X, Z, W, D = T['rect']; e = np.asarray(Image.open(d + '/edges.png').convert('RGB')).astype(float); K = e.shape[1] / W
def by_road(x, z, r=7):  # a road within r meters
    i, j, q = int((x - X) * K), int((z - Z) * K), int(r * K); return e[max(0, j - q):j + q + 1, max(0, i - q):i + q + 1, 0].max(initial=0) > 128
S = [k for k, t in enumerate(T['trees']) if t[3] <= 2.1 and by_road(t[0], t[1])]; P = np.array([T['trees'][k][:2] for k in S]); link = {}
for a in range(len(S)):
    v = P - P[a]; l = np.hypot(*v.T); n = np.where((l > .8) & (l < 9))[0]; link[a] = []
    for b in n:
        for c in n:
            if b < c and v[b] @ v[c] / (l[b] * l[c]) < -math.cos(math.radians(16)): link[a] += [b, c]
row = {a for a in link if link[a]}; seen = set(); gone = set()
for a in row:
    if a in seen: continue
    g, o = {a}, [a]
    while o:
        q = o.pop()
        for b in link[q]:
            if b not in g: g.add(b); (b in row) and o.append(b)
    seen |= g; p = P[list(g)]; s = np.ptp(p, 0)
    if len(g) >= 4 and np.hypot(*s) > 13: gone |= g
G = [S[a] for a in gone]; json.dump([T['trees'][k][:2] for k in G], open(d + '/../../../../../wires_gone.json', 'w')) if len(sys.argv) > 2 else None
T['trees'] = [t for k, t in enumerate(T['trees']) if k not in set(G)]; json.dump(T, open(d + '/town.json', 'w'), separators=(',', ':')); print('wires taken for trees', len(G), 'left', len(T['trees']))
