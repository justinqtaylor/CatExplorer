# python -I leaves.py <root with LeafSetNNN/LeafSetNNN.zip> <out> <preview> : twigs with real leaves for the trees of the town (ambientCG, CC0). The tools for it are those of tools/surfaces/leafpack.py.
import sys, os
root, out, prev = sys.argv[1:4]; sys.argv = ['', root, out, prev, 'nothing']; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'surfaces', 'leafpack.py'), encoding='utf8').read())
def spray(name, leaves, seed, size, step, col, vary, wide=.95, twigs=8, q=(66, 74)):
    """One bough seen from the side it turns to the light: it comes in at the bottom, and side twigs leave it left and right"""
    r = rnd(seed); K = Card(); T = []; x, y = S * .5, S * .99; d = r.uniform(-.1, .1); main = [(x, y)]
    for j in range(12): d = d * .8 + r.uniform(-.13, .13); x += math.sin(d) * S * .062; y -= math.cos(d) * S * .062; main.append((x, y))
    for i in range(twigs * 2):
        f = .06 + .90 * i / (twigs * 2); j = min(int(f * 12), 11); px, py = main[j]; sd = 1 if i % 2 else -1; a = sd * r.uniform(.75, 1.15) * wide; l = S * (.50 - .30 * f) * r.uniform(.8, 1.15); pts = [(px, py)]
        for q2 in range(8): a = a * .93 + r.uniform(-.10, .10); px += math.sin(a) * l / 8; py -= math.cos(a) * l / 8; pts.append((px, py))
        T.append((r.rand(), pts, l))
        if l > S * .25:
            j = r.randint(2, 5); x2, y2 = pts[j]; a2 = a - sd * r.uniform(.5, .9); p2 = [(x2, y2)]
            for q2 in range(6): a2 *= .95; x2 += math.sin(a2) * l * .09; y2 -= math.cos(a2) * l * .09; p2.append((x2, y2))
            T.append((r.rand(), p2, l * .5))
    T.sort(key=lambda t: t[0]); T.append((1, main, S * .74))
    for ti, (_, pts, l) in enumerate(T):
        K.twig(pts, 6 + l * .008, 3, col); P = np.array(pts); n = max(3, int(l / step)); lit = .50 + .60 * ti / len(T)
        for i in range(n):
            t = (i + .7) / n; f = t * (len(P) - 1); j = min(int(f), len(P) - 2); x, y = P[j] + (P[j + 1] - P[j]) * (f - j); d = math.atan2(P[j + 1][0] - P[j][0], -(P[j + 1][1] - P[j][1])); side = 1 if i % 2 else -1; ang = d + side * r.uniform(.5, 1.3) * (1 - .5 * t); v = r.uniform(1 - vary, 1 + vary) * lit; hue = r.uniform(-.10, .10)
            K.put(leaves[r.randint(len(leaves))], x, y, ang, size * r.uniform(.65, 1.15), r.uniform(.55, 1.), (v * (1 + hue), v, v * (1 - hue)), (r.uniform(-.5, .5), r.uniform(-.2, .55)), .45, r.rand() < .5, .8)
    K.save(name, q)
from concurrent.futures import ThreadPoolExecutor
E = [tone(l, (.50, .60, .52), .22) for l in scaled(cut('LeafSet024', 0)[:7], 200)]; M = [tone(l, (.42, .46, .60), .25) for l in scaled(cut('LeafSet010', 0), 260)]
spray('elm', E, 4, 128, 40, (.16, .13, .10), .25); spray('maple', M, 6, 205, 62, (.17, .135, .10), .25, twigs=7)
