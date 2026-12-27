# python -I make.py osm.json ../../src/levels/beach/truth.js
# Turns the open map of Salt Cay (OpenStreetMap) into places in the game, one metre for one metre: +x runs along the main street, about north, +z goes inland.
# The Brown House stands at x 30, z 20.5, everything else where it really is from there. The coast in front of the town is traced finer than the map has it.
import json, math, sys
LA, LO = 21.32433, -71.21512
KX, KY = math.cos(math.radians(21.33)) * 111320, 110650
TH, NB, EB, X0, Z0 = math.radians(13.9), 860, 211, 30, 20.5
def w(p):
    a, b = (p['lat'] - LA) * KY - NB, (p['lon'] - LO) * KX - EB
    c, s = math.cos(TH), math.sin(TH)
    return (X0 + c * a + s * b, Z0 - s * a + c * b)
D = json.load(open(sys.argv[1], encoding='utf8'))['elements']
T = lambda e: e.get('tags') or {}
W = {e['id']: e for e in D if e['type'] == 'way' and e.get('geometry')}
line = lambda i: [w(p) for p in W[i]['geometry'] if p]
r = lambda v: (lambda q: str(int(q)) if q == int(q) else '%.1f' % q)(round(v * 2) / 2)
pts = lambda l: '[' + ', '.join('[%s, %s]' % (r(a), r(b)) for a, b in l) + ']'
def thin(l, eps):
    # Leaves out points that hardly change a line
    if len(l) < 3: return l
    (ax, az), (bx, bz) = l[0], l[-1]
    L = math.hypot(bx - ax, bz - az) or 1e-9
    d = [abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / L if L > 1e-6 else math.hypot(x - ax, z - az) for x, z in l[1:-1]]
    k = max(range(len(d)), key=lambda i: d[i])
    if d[k] < eps: return [l[0], l[-1]]
    return thin(l[:k + 2], eps)[:-1] + thin(l[k + 1:], eps)

# ---- The coast. In front of the town: south to north
TOWN = [(-985, 7), (-960, 5), (-942, -5), (-905, -6), (-884, -5), (-862, -5), (-846, -5), (-838, -12), (-822, -21), (-802, -28), (-789, -36), (-780, -46), (-775, -58), (-770, -72), (-767, -84), (-760, -91), (-750, -90), (-736, -84), (-716, -75), (-700, -69), (-680, -61), (-655, -56), (-630, -51), (-600, -46), (-570, -40), (-545, -36),
        (-520, -34), (-495, -31), (-470, -35), (-440, -36), (-410, -36), (-380, -34), (-350, -33), (-320, -33), (-290, -32), (-260, -27), (-230, -23), (-200, -23), (-170, -22), (-150, -20), (-125, -16), (-100, -11), (-80, -8), (-62, -6), (-50, -8), (-46, -16), (-44, -21), (-30, -20), (-10, -18), (0, -17.5), (18, -17.5), (38, -18), (50, -15), (62, -16), (76, -22), (88, -30), (97, -31), (108, -26), (125, -25), (145, -22), (165, -18), (185, -14), (200, -12), (210, -15), (219, -25), (226, -40), (236, -55)]
coast = line(23599947)[:-1]
i0 = min(range(len(coast)), key=lambda i: math.dist(coast[i], (-1000, 5)))
i1 = min(range(len(coast)), key=lambda i: math.dist(coast[i], (250, -62)))
n = len(coast)
fw = [(i0 + k) % n for k in range((i1 - i0) % n + 1)]
short = fw if len(fw) < n / 2 else [(i1 + k) % n for k in range((i0 - i1) % n + 1)]
keep = [coast[(short[-1] + k) % n] for k in range(1, n - len(short) + 1)]
town = TOWN if math.dist(keep[-1], TOWN[0]) < math.dist(keep[-1], TOWN[-1]) else TOWN[::-1]
coast = keep + [q for q in town]
# Little Bluff: the head of rock with the cave under it
HEAD = [(514, -92), (530, -91), (545, -91), (556, -94), (566, -97), (580, -98), (594, -97), (606, -94), (622, -95)]
a, b = [min(range(len(coast)), key=lambda i: math.dist(coast[i], q)) for q in ((505, -88), (640, -102))]
if a > b: a, b, HEAD = b, a, HEAD[::-1]
coast = coast[:a + 1] + HEAD + coast[b:]
if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(coast, coast[1:] + coast[:1])) < 0: coast = coast[::-1]

# ---- Water inland: the salt ponds, and the creeks and flats in the south that the map does not have
POND = {'runway': (191646457, (.36, .33, .30)), 'north': (191646525, (.46, .40, .30)), 'creek': (191646528, (.42, .36, .27)), 'grey': (191646454, (.30, .33, .25)), 'last': (191646530, (.40, .34, .26)), 'tip': (191646526, (.52, .47, .40)), 'south': (191646456, (.42, .36, .27))}
HAND = {'marsh': ([(-1322, 905), (-1290, 895), (-1262, 925), (-1240, 985), (-1205, 1000), (-1180, 1030), (-1190, 1065), (-1225, 1090), (-1200, 1130), (-1150, 1180), (-1110, 1200), (-1120, 1225), (-1165, 1200), (-1215, 1140), (-1250, 1095), (-1300, 1090), (-1325, 1050), (-1322, 1000), (-1300, 960)], (.34, .34, .26)),
        'pans': ([(-1100, 1220), (-1060, 1205), (-1010, 1205), (-970, 1225), (-945, 1260), (-930, 1300), (-950, 1335), (-990, 1350), (-1000, 1380), (-1045, 1385), (-1080, 1350), (-1115, 1310), (-1118, 1260)], (.62, .58, .50)),
        'lagoon': ([(-940, 1290), (-905, 1272), (-860, 1275), (-825, 1310), (-805, 1360), (-805, 1395), (-840, 1420), (-890, 1430), (-930, 1405), (-965, 1370), (-970, 1335)], (.30, .30, .25)),
        'brown': ([(-705, 1335), (-690, 1312), (-665, 1322), (-640, 1340), (-605, 1330), (-592, 1350), (-615, 1368), (-622, 1395), (-650, 1420), (-690, 1412), (-712, 1375)], (.36, .27, .19))}

# ---- Roads. half: half the width of the bare track. flat: the land under it is level
HALF = {'unclassified': 2.0, 'residential': 1.7, 'service': 1.4, 'track': 1.1, 'path': .7}
NAMES = {191646494: 'main', 191646460: 'airport', 191646496: 'loop', 191646459: 'north', 191646472: 'middle', 191646463: 'south1', 191646464: 'south2', 191646469: 'south3', 191646489: 'south4', 191646517: 'back', 550969564: 'salina', 191646470: 'runwayEnd', 191646514: 'creek', 191646487: 'inlet', 191646512: 'point', 191646473: 'bluff', 522082955: 'windward', 191646465: 'east', 191646504: 'tip', 191646474: 'grey', 191646481: 'bay', 522093782: 'lagoon', 522073458: 'pondpath', 191646471: 'shore', 191646467: 'behind', 191646468: 'villas', 522092510: 'marsh'}
ways = []
for i, e in W.items():
    k = T(e).get('highway')
    if not k or i in (191646518, 191646476, 191646490, 191646502, 522087105, 522091781): continue
    ways.append((NAMES.get(i, 'w%d' % (i % 100000)), HALF[k], k in ('unclassified', 'residential'), thin(line(i), .6)))

# Victoria Street from the North District to the power station, by hand, because the houses beside it are where the game has them
STREET = [(351, 29), (290, 32), (220, 35), (160, 37.5), (110, 38.6), (70, 38), (34, 36.8), (0, 37.4), (-40, 38), (-104, 38), (-200, 37), (-300, 36.4), (-430, 36), (-570, 36.6), (-680, 38.5), (-794, 41), (-860, 41.8), (-910, 43.6)] + [q for q in line(191646494) if q[0] < -950]
STREET.sort()
ways = [(k, h, f, [q for q in p if q[0] > .5 or q[1] > 60 and q[0] > -5] if k == 'main' else p) for k, h, f, p in ways if k != 'north']
ways = [('airportRoad' if k == 'main' else k, h, f, p + [(1, 40)] if k == 'main' and p[-1][1] > 41 else p) for k, h, f, p in ways]

# ---- Houses: the middle, the turn, half the width and depth of every one
SKIP = {191646449, 191646436, 201256079}
houses = []
for i, e in W.items():
    if 'building' not in T(e) or i in SKIP: continue
    g = line(i)[:-1]
    L, a = max((math.dist(p, q), math.atan2(q[1] - p[1], q[0] - p[0])) for p, q in zip(g, g[1:] + g[:1]))
    c, s = math.cos(a), math.sin(a)
    u, v = [x * c + z * s for x, z in g], [-x * s + z * c for x, z in g]
    um, vm, hw, hd = (min(u) + max(u)) / 2, (min(v) + max(v)) / 2, (max(u) - min(u)) / 2, (max(v) - min(v)) / 2
    area = abs(sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(g, g[1:] + g[:1]))) / 2
    houses.append((um * c - vm * s, um * s + vm * c, -a, hw, hd, area, len(g)))
houses.sort()
mole = line(1241678388)
runway = line(191646531)
out = ['// Made by tools/map/make.py from the open map of the island. Metres, in the directions of the game: +x along the main street, about north, +z inland. Do not edit by hand.', '// Map data: OpenStreetMap contributors, openstreetmap.org/copyright', '',
       '/** The outline of the island, once round, and the rocks off the windward side. */', 'export const COAST = ' + pts(thin(coast, .5) if False else coast) + ';', 'export const ISLETS = [' + ', '.join(pts(line(i)[:-1]) for i in (693673274, 1578433085)) + '];',
       '/** The Town Salina, and every other pond with the colour of its water. */', 'export const SALINA = ' + pts(line(191646455)[:-1]) + ';', 'export const PONDS = [']
for k, (i, t) in POND.items(): out.append("  { id: '%s', p: %s, tint: [%s] }," % (k, pts(line(i)[:-1]), ', '.join('%g' % v for v in t)))
for k, (p, t) in HAND.items(): out.append("  { id: '%s', p: %s, tint: [%s] }," % (k, pts(p), ', '.join('%g' % v for v in t)))
out += ['];', '/** Roads and tracks: half the width of the bare part, the middle line. `road` is level. */', 'const way = (half, p, road = false) => ({ half, p, road });', 'export const WAYS = {']
for k, h, f, p in ways: out.append('  %s: way(%g, %s%s),' % (k, h, pts(p), ', true' if f else ''))
out += ['};', '/** Victoria Street: the middle of it, from south to north. */', 'export const STREET = ' + pts(thin(STREET, .3)) + ';', '/** Every building on the island that is not made by hand: x, z, turn, half the width, half the depth, floor area. */', 'export const HOUSES = [']
for k in range(0, len(houses), 6): out.append('  ' + ' '.join('[%.1f, %.1f, %.2f, %.1f, %.1f, %d],' % h[:6] for h in houses[k:k + 6]))
out += ['];', '/** The breakwater of the harbour, and the two ends of the runway. */', 'export const MOLE = ' + pts(mole) + ';', 'export const RUNWAY_ENDS = ' + pts([runway[0], runway[-1]]) + ';', '']
open(sys.argv[2], 'w', encoding='utf8', newline='\n').write('\n'.join(out))
xs, zs = [p[0] for p in coast], [p[1] for p in coast]
print(len(coast), 'coast', len(ways), 'ways', len(houses), 'houses', [round(v) for v in (min(xs), max(xs), min(zs), max(zs))], 'land km2', round(abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(coast, coast[1:] + coast[:1]))) / 2e6, 2))
