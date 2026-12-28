# python -I stars.py <bsc5.dat.gz> <game>/src/levels/ship/data/stars.bin [all] : the stars that can be seen from the round window, as they stand from where the ship is. With `all` the whole sky, for the way outside
# From the Bright Star Catalogue, 5th edition (Hoffleit and Warren, 1991): every star that can be seen without a telescope. The ship is on her way to Barnard's Star, four light years out, so near stars have moved a little, and the sun is one of them, beside Orion.
import sys, gzip, math, struct
P, OUT = sys.argv[1:3]; WAY, FAR = ((17 + 57 / 60 + 48.5 / 3600) * 15, 4.693), 4 / 3.2616  # toward where, in degrees, and how far already, in parsec
at = lambda ra, de: tuple(c for a, d in ((math.radians(ra), math.radians(de)),) for c in (math.cos(d) * math.cos(a), math.cos(d) * math.sin(a), math.sin(d))); ship = [c * FAR for c in at(*WAY)]; sun = [-c / FAR for c in ship]; out = []; num = lambda s: float(s) if s.strip() else None
for l in gzip.open(P, 'rt', encoding='latin-1'):
    if not l[75:77].strip() or not l[102:107].strip(): continue
    ra = (int(l[75:77]) + int(l[77:79]) / 60 + float(l[79:83]) / 3600) * 15; de = (int(l[84:86]) + int(l[86:88]) / 60 + int(l[88:90]) / 3600) * (-1 if l[83] == '-' else 1); m = float(l[102:107]); bv = num(l[109:114]); d = at(ra, de); p = num(l[161:166])
    if p and p > .03: q = [c / p - s for c, s in zip(d, ship)]; r = math.dist(q, (0, 0, 0)); m += 5 * math.log10(r * p); d = tuple(c / r for c in q)
    if (len(sys.argv) > 3 or sum(a * b for a, b in zip(d, sun)) > .17) and m < 6.6: out.append((m, .6 if bv is None else bv, d))
out.sort(); out.insert(0, (4.83 + 5 * math.log10(FAR / 10), .65, tuple(sun)))  # the first one is the sun
open(OUT, 'wb').write(b''.join(struct.pack('<3hBB', *(round(c * 32767) for c in d), min(255, max(0, round((m + 2) * 25))), min(255, max(0, round((bv + .5) * 90)))) for m, bv, d in out)); print(len(out), 'stars, the sun at', round(out[0][0], 2)); [print(round(m, 2), round(bv, 2), [round(math.degrees(math.atan2(d[1], d[0])) % 360 / 15, 2), round(math.degrees(math.asin(d[2])), 1)]) for m, bv, d in out[:12]]
