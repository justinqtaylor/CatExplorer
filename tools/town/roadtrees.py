# python roadtrees.py <src/levels/town/data> <docs/provincetown of the archive> : the laser sees only the top of a tree, so some trunks end up in the middle of a road. They move to the side of it, and where there is no room the tree goes. Run it after sidestreets.py.
import json, math, sys, numpy as np
from PIL import Image, ImageDraw
d, doc = sys.argv[1:]; a = np.asarray(Image.open(d + '/ways.png').convert('RGB')).astype(int); K = a.shape[1] / 880; h, w = a.shape[:2]
O = json.load(open(doc + '/data/numbers.json'))['origin']; kx = 111319.49 * math.cos(math.radians(O[1])); im = Image.new('1', (w, h)); g = ImageDraw.Draw(im)
for f in json.load(open(doc + '/data/roofs.geojson'))['features']:
    q = f['geometry']
    for r in ([q['coordinates'][0]] if q['type'] == 'Polygon' else [c[0] for c in q['coordinates']]): g.polygon([(((p[0] - O[0]) * kx + 440) * K, (-(p[1] - O[1]) * 111132 + 440) * K) for p in r], fill=1)
road = (a[..., 0] > 120); bad = road | np.array(im)
def grow(m, r):
    o = m.copy()
    for _ in range(r): o = o | np.roll(o, 1, 0) | np.roll(o, -1, 0) | np.roll(o, 1, 1) | np.roll(o, -1, 1)
    return o
near = grow(road, 2); block = grow(bad, 2); T = json.load(open(d + '/town.json')); out = []; moved = gone = 0
for t in T['trees']:
    i, j = int((t[0] + 440) * K), int((t[1] + 440) * K)
    if not (0 <= i < w and 0 <= j < h) or not near[j, i]: out.append(t); continue
    best = None; R = int((4.5 if t[3] > 2 else 3) * K)
    for y in range(max(0, j - R), min(h, j + R + 1)):
        for x in range(max(0, i - R), min(w, i + R + 1)):
            if not block[y, x]:
                e = (x - i) ** 2 + (y - j) ** 2
                if e <= R * R and (best is None or e < best[0]): best = (e, x, y)
    if best is None: gone += 1; continue
    moved += 1; out.append([round(best[1] / K - 440, 1), round(best[2] / K - 440, 1), *t[2:]])
T['trees'] = out; json.dump(T, open(d + '/town.json', 'w'), separators=(',', ':')); print('trees', len(out), 'moved', moved, 'gone', gone)
