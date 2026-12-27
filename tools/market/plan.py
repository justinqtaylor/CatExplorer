# Where everything stands: one small, packed market in front of the Council Tower. Two lanes that bend leave the entrance in the south, go round a block of huts, and meet again under the tower.
import math, numpy as np
MAIN = [(56.6, -15.0), (56.2, -19.5), (57.2, -24.2), (60.2, -28.2), (62.6, -32.6), (63.0, -37.2), (64.6, -41.6), (67.6, -45.8), (68.8, -49.6)]  # the lane to the tower
WEST = [(56.5, -21.4), (54.3, -24.0), (52.4, -27.6), (52.0, -31.8), (53.0, -35.6), (55.8, -38.7), (60.0, -40.6), (64.4, -41.6)]  # round the back of the block
def curve(P, n=24):
    """A soft line through the points"""
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); out = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]; t = np.linspace(0, 1, n, endpoint=i == len(Q) - 3)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(out)
def beside(P, s, side, off):
    """A place beside a lane: s metres along it, `off` metres from its middle, looking at it. side 1 is to the right as one walks"""
    q = curve(P); d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; x, z = np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1]); e = .8; tx, tz = np.interp(s + e, d, q[:, 0]) - np.interp(s - e, d, q[:, 0]), np.interp(s + e, d, q[:, 1]) - np.interp(s - e, d, q[:, 1]); L = math.hypot(tx, tz); nx, nz = -tz / L * side, tx / L * side
    return x + nx * off, z + nz * off, math.atan2(-nx, -nz)
HUTS = {}  # name: x, z, turn, width, depth. The front looks along (sin turn, cos turn)
def hut(name, lane, s, side, w=2.9, d=2.3, half=1.5, turn=0.): x, z, a = beside(lane, s, side, half + .34 + d / 2); HUTS[name] = (round(x, 2), round(z, 2), round(a + turn, 3), w, d)
def put(name, x, z, a, w, d): HUTS[name] = (x, z, a, w, d)
# round the entrance
put('wreaths', 50.7, -13.2, 1.75, 2.7, 2.1); put('choc', 53.2, -9.3, 2.62, 2.7, 2.2); put('fruit', 59.7, -9.2, -2.66, 2.8, 2.2); put('rugs', 62.2, -13.2, -1.86, 2.7, 2.2)
# the right hand side of the lane to the tower
put('wine', 60.35, -17.75, -.92, 3.2, 2.3); hut('ginger', MAIN, 7.4, 1, 3.0, 2.2, turn=.06); hut('hats', MAIN, 12.4, 1, 2.8, 2.2); hut('candles', MAIN, 16.3, 1, 2.6, 2.2); hut('cheese', MAIN, 22.4, 1, 3.0); hut('glass', MAIN, 27.4, 1, 3.0, 2.2, turn=-.10); hut('wine2', MAIN, 33.0, 1, 2.9, 2.2, half=1.7)
# its left hand side, the side of the block
put('cozonac', 52.75, -17.35, .86, 2.9, 2.3); put('chestnuts', 56.05, -28.1, .10, 2.7, 2.0); hut('potter', MAIN, 19.9, -1, 3.0)
# the lane round the back
hut('grill', WEST, 4.7, -1, 3.1, turn=-.16); hut('wool', WEST, 9.2, -1, 3.0); hut('spoons', WEST, 14.1, -1, 2.6, 2.1); hut('toys', WEST, 18.3, -1, 3.0, 2.2); hut('honey', WEST, 22.8, -1, 2.8, 2.2)
hut('baskets', WEST, 12.6, 1, 2.6, 2.1); hut('tea', WEST, 25.2, 1, 2.7, 2.2)
WHEEL = (-2.86, 0, .12); STAND = (2.55, 0, .80)  # beside the potter's hut, in its own frame
TREE = (62.9, -45.6); MAST = (57.6, -33.4)
def spot(name, x, z): """A place in the frame of a hut"""; hx, hz, a, *_ = HUTS[name]; c, s = math.cos(a), math.sin(a); return hx + x * c + z * s, hz - x * s + z * c
def turned(name): return HUTS[name][2]
MORE = {n: (*spot(h, x, z), turned(h), *b) for n, h, x, z, b in (('wheel', 'potter', WHEEL[0], WHEEL[2], (-1.35, 1.2, -1.25, 1.25)), ('stand', 'potter', STAND[0], STAND[2], (-.8, .8, -.35, .35)), ('dog', 'cheese', 2.45, .35, (-.8, .8, -.9, .9)), ('reghina', 'wool', 2.05, .85, (-.5, .5, -.5, .5)))}
# what stands in the gaps: thing, beside which hut, x and z in its frame, turn
GAPS = [('crates', 'wine', 1.95, -.5, .1, 3), ('bin', 'wine', -1.95, -.1, .2), ('boxes', 'ginger', -1.95, -.5, .3, 4), ('bin', 'hats', -1.78, .35, .4), ('truck', 'hats', -1.85, -.5, .3), ('tables', 'candles', -1.72, -.2, 1.57, 3),
    ('bale', 'cheese', 2.10, -.70, .1), ('bale', 'cheese', 2.98, -.55, .25), ('bale2', 'cheese', 2.5, -.66, -.1), ('straw', 'cheese', 2.35, .45, 0), ('bed', 'cheese', 2.5, .42, 0), ('fir', 'cheese', 2.6, -2.2, 2.6), ('fir', 'cheese', 3.6, -1.7, 2.2), ('fir', 'cheese', 1.6, -2.0, 1.9), ('firewood', 'cheese', -2.1, -.2, 1.57, 1.5), ('crates', 'glass', -1.95, .2, .2, 2), ('barrel', 'glass', -2.0, -.65, 0), ('fir', 'wine2', -2.3, -.4, 2.5), ('fir', 'wine2', -3.1, .5, 2.0), ('fir', 'wine2', -3.4, -.7, 2.8),
    ('firewood', 'cozonac', 1.95, -.3, 1.5, 1.6), ('spade', 'cozonac', -1.62, .75, .3), ('sacks', 'grill', 2.05, .1, 0), ('crates', 'grill', 2.1, -.8, .3, 4), ('barrel', 'wool', -1.95, -.7, 0), ('knits', 'wool', 2.05, .85, 0), ('crates', 'spoons', -1.75, -.3, 1.4, 3), ('ladder', 'spoons', 1.8, -.5, .2), ('boxes', 'toys', -2.05, -.3, .4, 3), ('bin', 'toys', -2.05, .55, 0), ('tables', 'toys', 1.95, -.2, -1.57, 3), ('barrel', 'honey', -1.95, .3, 0), ('crates', 'honey', -1.95, -.5, .2, 3),
    ('fir', 'honey', 2.2, .1, 2.3), ('fir', 'honey', 3.0, -.5, 2.7), ('fir', 'honey', 2.4, -1.1, 1.9), ('fir', 'honey', 3.9, .0, 2.1), ('fir', 'wreaths', -2.0, .2, 1.9), ('fir', 'wreaths', -2.5, -.7, 2.4), ('barrel', 'wreaths', 1.9, .1, 1.3), ('boxes', 'choc', -2.0, -.2, .2, 3), ('bin', 'choc', 1.80, .30, .2), ('bin', 'fruit', -1.75, .45, .3), ('crates', 'fruit', 2.2, -.5, .3, 4), ('tables', 'rugs', 1.75, -.1, -1.57, 2), ('barrel', 'rugs', -1.9, .2, 0), ('crates', 'rugs', -2.0, -.6, .2, 3),
    ('truck', 'potter', .2, -1.75, 3.1), ('boxes', 'potter', -1.0, -1.65, .1, 4), ('sacks', 'baskets', .9, -1.60, 0), ('bin', 'baskets', -.9, -1.6, .1), ('firewood', 'chestnuts', -.3, -1.9, .05, 1.8), ('barrel', 'tea', .9, -1.7, 0), ('spade', 'potter', 1.25, -1.32, 3.3)]
TABLES = [(54.4, -13.4, .3, 3), (59.1, -13.2, 1.1, 4), (54.5, -21.6, 2., 3), (63.2, -42.9, .8, 3), (57.4, -42.9 + 1.9, .5, 0)][:4]  # barrels to stand at: x, z, turn, mugs
BENCHES = [(59.75, -44.6, -.45, 1.7), (66.6, -48.4, .9, 1.6)]; SLEDS = [(51.15, -26.6, 1.9), (60.6, -44.0, 1.2)]; TUBS = [(55.0, -19.4, 1.15, 1), (58.05, -19.55, 1.05, 2), (65.4, -46.2, 1.5, 3), (70.6, -49.8, 1.6, 4)]
CABLES = [([(53.2, -24.8), (54.8, -25.6), (56, -27)], ((53.4, -24.9), (54.7, -25.55))), ([(64.6, -36.6), (62.6, -36.4), (60.2, -36.9), (57.8, -33.8)], ((64.1, -36.6), (62.5, -36.4))), ([(55.6, -41.4), (56.8, -39.4), (58, -36), (57.6, -33.6)], ((55.75, -41.1), (56.6, -39.7)))]
# how the boards are stained, so that no hut looks like its neighbor
NEW, OAK, NUT, TAR, OLD, RED = (.47, .275, .115), (.35, .185, .072), (.215, .115, .058), (.13, .074, .045), (.25, .205, .155), (.27, .105, .052)
STAIN = dict(wreaths=OLD, choc=NUT, fruit=OAK, rugs=RED, wine=NUT, cozonac=OAK, ginger=RED, hats=NEW, candles=TAR, cheese=OLD, glass=OAK, wine2=NUT, chestnuts=TAR, potter=OAK, grill=TAR, wool=NEW, spoons=OLD, toys=OAK, honey=NUT, baskets=RED, tea=TAR)
SWEPT = [('cheese', 2.5, .46, .85), ('wool', 2.35, .95, .62)]  # somebody lies or sits here, so the snow has been cleared away: hut, x, z in its frame, radius
HEAPS = [(53.0, -15.3, .5, .30), (60.2, -15.4, .6, .32), (53.05, -20.6, .55, .30), (58.9, -24.7, .3, .16), (49.4, -26.2, .8, .36), (49.6, -32.1, .5, .26), (51.0, -37.0, .6, .30), (55.3, -42.6, .6, .30), (60.8, -46.6, .9, .42), (68.0, -36.9, .5, .3), (66.9, -31.0, .6, .30), (70.4, -40.6, .7, .32), (71.4, -46.4, .9, .40), (56.4, -35.2, .7, .28), (57.4, -30.8, .4, .2), (47.6, -20.2, 1.1, .4), (64.4, -17.4, 1.1, .42), (77.4, 6.4, 2.0, 1.05), (46.9, -4.3, 1., .40), (66.6, -15.6, 1.1, .45), (75.2, -14.6, 1.3, .5), (41.6, -8.9, 1.2, .5), (49.0, 8.9, .6, .3), (57.9, 11.0, .6, .28), (65.9, 12.6, 1.2, .5), (74.3, 14.6, 1.4, .5), (60.9, 7.7, .9, .36), (47.3, 1.0, .5, .24), (72.9, -16.9, .8, .34)]  # shoveled snow: x, z, radius, height
SWAGS = [((54.6, -17.0), (58.6, -17.2)), ((57.4, -21.9), (53.3, -23.0)), ((57.4, -28.9), (61.3, -27.2)), ((61.5, -32.9), (64.3, -34.6)), ((62.7, -38.3), (65.3, -39.6)), ((51.4, -28.8), (54.5, -29.0)), ((51.3, -34.6), (54.2, -34.0)), ((55.0, -38.9), (59.6, -38.2)), ((54.4, -10.9), (58.5, -10.9))]  # from roof to roof across the lanes
# The wide part in the south and the backs of the market, see yard.py. Closed huts: x, z, turn, width, depth, height, how steep the roof is, wood, color of the roof, a star, lamps, a garland
_BROWN, _GREY, _FIR, _BLUE, _RED = (.10, .045, .03), (.15, .155, .16), (.05, .085, .055), (.05, .09, .16), (.30, .028, .024)
SHOPS = [(71.9, -29.6, -1.42, 3.0, 2.2, 2.16, .90, OAK, _RED, 0, 1, 0), (72.3, -25.2, -1.55, 2.7, 2.3, 2.08, .84, OLD, _GREY, 0, 0, 0), (72.0, -20.9, -1.62, 3.2, 2.2, 2.20, .98, RED, _BROWN, 1, 0, 1),
    (43.0, -27.0, 1.42, 2.8, 2.2, 2.12, .88, NUT, _FIR, 0, 0, 0), (42.7, -22.6, 1.6, 2.9, 2.3, 2.20, .94, TAR, _RED, 1, 0, 0), (44.2, -17.8, 1.72, 3.0, 2.2, 2.08, .84, OLD, _BROWN, 0, 1, 0), (45.2, -12.2, 1.95, 2.7, 2.2, 2.16, .92, NEW, _BLUE, 0, 0, 1),
    (45.4, -1.6, 3.00, 3.2, 2.3, 2.20, .98, OAK, _GREY, 1, 0, 0), (49.9, -1.1, 3.17, 2.8, 2.2, 2.10, .86, RED, _BROWN, 0, 0, 0), (54.3, -.9, 3.10, 2.9, 2.3, 2.16, .92, TAR, _RED, 0, 1, 1),
    (42.4, 3.0, 1.50, 3.0, 2.2, 2.12, .90, OLD, _FIR, 0, 0, 0), (47.4, 5.6, 3.22, 2.7, 2.2, 2.18, .88, NUT, _RED, 1, 0, 0), (51.9, 5.3, 3.08, 3.1, 2.3, 2.14, .94, NEW, _BROWN, 0, 0, 0),
    (51.2, 10.4, 2.86, 2.8, 2.2, 2.08, .86, OLD, _GREY, 0, 0, 0), (55.6, 11.5, 2.82, 2.9, 2.3, 2.18, .94, OAK, _BLUE, 0, 0, 1)]
YARDPOSTS = (4, 8)  # these lamp posts belong to it
WALLLAMPS = (1, 4, 8, 13)  # these have a lamp on the back wall
RAMPARTS = [(68.9, .5, .73), (74.1, 5.4, .73)]  # two walls of snow, for a fight with snowballs: x, z, turn
WINDOW = 12  # in the back of this one somebody has left a lamp on
CANS = ((62.6, 1.2), -2.6); MERRY = (71.5, -8.5); ICE = (66.5, 9.5, 77.5, 12.2, 1.5)  # the stall with the cans, the merry-go-round, the slide: from, to, width
WARM = [(71.89, 19.38, 1.05)]  # warm air comes up here, out of a cellar: x, z, how far the snow has melted
YARD = [('crates', 47.75, -1.1, .3, 3), ('barrel', 47.85, .15, .5), ('firewood', 54.7, .55, 3.10, 1.7, .95), ('tables', 50.0, .32, 3.17, 3), ('truck', 44.6, .1, 2.6), ('bin', 52.15, -1.7, .4), ('boxes', 51.92, -.55, .2, 3),
    ('crates', 49.55, 5.5, 1.2, 3), ('barrel', 49.5, 6.7, 1.9), ('firewood', 51.5, 6.72, -.06, 1.5, .60), ('sled', 54.35, 5.9, .25), ('spade', 45.75, 5.0, 1.5), ('boxes', 53.4, 10.9, 2.8, 4), ('bin', 49.35, 11.2, .2), ('crates', 54.0, 13.0, 2.9, 2), ('ladder', 57.35, 11.9, 1.3), ('cart', 46.2, 11.3, .9),
    ('fir', 43.9, 7.0, 1.9, 110), ('fir', 44.7, 7.9, 1.55), ('fir', 43.2, 8.2, 2.1), ('fir', 45.5, 7.0, 1.35), ('fir', 44.3, 9.2, 1.7, 90), ('fir', 42.4, 7.2, 1.45),
    ('barrel', 64.95, .85, .2), ('crates', 65.0, 2.0, .6, 2), ('bench', 66.6, -3.4, -.35, 1.7), ('bench', 76.9, 8.9, -2.6, 1.6), ('sled', 68.4, 8.3, 1.9), ('sled', 78.4, 13.6, .5), ('table', 59.4, 4.9, .7, 3), ('tub', 60.0, 1.75, 1.25), ('tub', 64.35, -.95, 1.15),
    ('crates', 71.9, -27.3, .1, 3), ('barrel', 72.6, -23.15, .7), ('firewood', 73.72, -25.3, 1.59, 1.6, .85), ('tables', 73.45, -20.9, 1.52, 3), ('bale', 73.65, -29.5, 1.7), ('bale', 73.7, -30.5, 1.5), ('boxes', 73.9, -18.6, .5, 3), ('fir', 70.9, -33.4, 1.8), ('fir', 71.8, -34.1, 1.5), ('fir', 72.6, -33.2, 2.0),
    ('crates', 43.0, -24.8, .2, 3), ('barrel', 43.7, -20.25, 1.1), ('firewood', 42.75, -17.6, 1.72, 1.6, .9), ('boxes', 44.5, -14.95, .3, 4), ('bin', 41.5, -26.6, .3), ('truck', 41.35, -22.9, -1.4), ('sled', 46.3, -30.6, 1.2)]  # what stands about: kind, x, z, turn (of a fir its height), size (of a fir its lamps)
YARDSWAGS = [((55.6, -2.1), (61.3, -.55)), ((62.5, -4.5, 3.5), (68.0, -7.0, 3.3)), ((63.2, 2.7, 2.75), (64., 9.5, 3.5))]
POSTS = [(48.3, -21.5, .4), (65.3, -22.2, .8), (69.6, -35.2, .1), (58.7, -47.6 + 1.3, .5), (62.5, -4.5, .7), (18., -2, .3), (6., -16, .9), (30., 24, .2), (64., 9.5, .5), (-14., 10, .4), (-34., 28, .1), (-20., -14, .7)]
PATHS = [(MAIN, 4.8), (WEST, 4.6), ([(53.6, -13.0), (57, -12.4), (60.4, -12.9)], 5.2), ([(56.6, -13), (56.8, -4), (57.6, 6), (60, 13)], 3.4), ([(60.5, -43.6), (64.4, -44.8), (68.6, -48.4)], 4.2), ([(57.6, -36.4), (57.4, -30.2), (55.0, -30.4)], 1.7), ([(63.4, -32.2), (66.6, -32.4)], 2.4), ([(50.6, -31.6), (52, -31.6)], 1.6), ([(30, 0), (42, -10), (47, -6), (62, -6), (70, -17), (84, -34)], 4.4), ([(44.5, -31), (44, -39), (54, -43.6)], 1.6), ([(69.6, -18), (69.8, -31)], 2.2), ([(38, 1.2), (45, 2.1), (60, 2.1)], 2.4), ([(45.4, 8.1), (59, 8.2)], 1.5), ([(48.6, 9.4), (50.2, 12.9), (58, 14.4)], .9), ([(46.6, -7), (47.4, -14), (46.8, -20), (46.0, -34)], 1.8), ([(67, -2), (67, -14)], 1.8), ([(66, -.5), (71, 2.4), (74, 6)], 5.4), ([(60, 6), (72, 8.2), (79, 11)], 2.6), ([(74.3, -18), (74.5, -31)], .8), ([(41.2, -28), (41, -15)], .8), ([(-40, 0), (30, 0)], 5.)]  # where the snow is trodden away: points, width
BRIGHT = dict(cheese=1.9, wool=1.3)  # the lantern on the wall of these two gives more light: the dog and Baba Reghina are below it
WALLS = [('tea', 1, 'big'), ('tea', -1, 'boughs'), ('cheese', -1, 'wreath'), ('cheese', 1, 'lantern'), ('potter', 1, 'wreath'), ('cozonac', 1, 'sled'), ('cozonac', -1, 'boughs'), ('honey', -1, 'boughs'), ('honey', 1, 'big'), ('baskets', 1, 'lantern'), ('baskets', -1, 'boughs'), ('toys', 1, 'sled'), ('toys', -1, 'wreath'), ('wool', -1, 'boughs'), ('wool', 1, 'lantern'), ('grill', 1, 'tools'), ('grill', -1, 'wreath'), ('spoons', -1, 'wreath'), ('spoons', 1, 'boughs'),
    ('candles', 1, 'boughs'), ('candles', -1, 'big'), ('hats', 1, 'wreath'), ('hats', -1, 'sled'), ('ginger', 1, 'boughs'), ('ginger', -1, 'wreath'), ('wine', 1, 'boughs'), ('wine', -1, 'big'), ('glass', 1, 'lantern'), ('glass', -1, 'wreath'), ('wine2', 1, 'wreath'), ('wine2', -1, 'sled'), ('fruit', 1, 'boughs'), ('fruit', -1, 'big'), ('choc', 1, 'wreath'), ('choc', -1, 'tools')]  # hut, which side, what hangs there
