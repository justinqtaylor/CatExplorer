# What is not fixed: the small things that float, each round its own middle, and the lift with its gates and the nets of the shaft. They get their light in the game, out of the grids.
import math, json, os, numpy as np
from kit import *
import kit, hold as h
L = h.P['lift']; HOLE = h.P['shaft']['hole']; PI = math.pi; ring = lambda n, a0=0, a1=2 * PI: np.linspace(a0, a1, n)

def mug(a, t=(.58, .565, .52), rim=(.05, .10, .24)):
    g = a.goods; g.lathe([(.001, -.048), (.033, -.048), (.039, -.044), (.0415, -.030), (.042, .044), (.0412, .050), (.0392, .050), (.0384, .044), (.037, -.038), (.030, -.0415), (.001, -.042)], 32, 'plast', t, gloss=.78); g.tube(np.stack([.0405 * np.cos(ring(33)), np.full(33, .0496), .0405 * np.sin(ring(33))], 1), .0022, 6, 'plast', rim, gloss=.78, caps=False)
    q = ring(15, -PI / 2, PI / 2); g.tube(np.stack([.038 + .029 * np.cos(q), .002 + .027 * np.sin(q), 0 * q], 1), [.0065] + [.0052] * 13 + [.0065], 9, 'plast', t, gloss=.78); g.lathe([(.001, .030), (.0375, .030)], 28, 'plast', (.045, .022, .010), gloss=.9) if rim[0] > .1 else None
def bowl(a): a.goods.lathe([(.001, -.032), (.034, -.032), (.036, -.027), (.058, -.012), (.0735, .020), (.0752, .031), (.0738, .032), (.0715, .030), (.0695, .019), (.055, -.007), (.030, -.0225), (.001, -.024)], 40, 'plast', (.25, .36, .37), gloss=.76)
def dish(a): a.goods.lathe([(.001, -.009), (.066, -.009), (.070, -.006), (.112, .009), (.115, .0112), (.1135, .0122), (.108, .0105), (.068, -.0035), (.001, -.004)], 48, 'plast', (.58, .57, .53), gloss=.76); a.goods.tube(np.stack([.1135 * np.cos(ring(49)), np.full(49, .0116), .1135 * np.sin(ring(49))], 1), .0016, 6, 'plast', (.05, .10, .24), gloss=.7, caps=False)
def spoon(a): g = a.goods; g.ball((0, 0, .066), (.0185, .0042, .026), 'metal', (.55, .55, .54), 18, 8, gloss=.82); g.tube([(0, .001, .042), (0, .0045, .02), (0, .003, -.04), (0, .001, -.086)], [.0034, .0030, .0036, .0052], 8, 'metal', (.55, .55, .54), gloss=.82)
def can(a):
    g = a.goods; g.lathe([(.001, -.052), (.031, -.052), (.0335, -.054), (.0365, -.050), (.0355, -.046), (.0355, .046), (.0365, .050), (.0335, .054), (.031, .0515), (.001, .0515)], 32, 'metal', (.52, .52, .50), gloss=.7); g.lathe([(.0360, -.041), (.0360, .041)], 32, 'card', (.42, .33, .16), gloss=.35); g.lathe([(.0363, .010), (.0363, .030)], 32, 'card', (.06, .19, .16), gloss=.4)
    card(g, 'signs', 'tag2', (0, -.016, -.0366), .034)
def book(a):
    g = a.goods; c = (.24, .055, .04); [g.box((0, s * .0135, 0), (.150, .003, .210), 'cloth', c, b=.001, gloss=.2) for s in (-1, 1)]; g.tube([(-.074, 0, -.105), (-.074, 0, .105)], .0148, 14, 'cloth', c, gloss=.2); g.box((.001, 0, 0), (.143, .024, .200), 'card', (.56, .50, .38), b=.001, gloss=.1); card(g, 'signs', 'list1', (.01, .015, 0), .07, n=(0, 1, 0), right=(1, 0, 0), h=.10); strip(g, [(.045, .0155, -.107), (.045, .0155, .107)], (0, 1, 0), .008, tint=(.05, .05, .055))
def ball_(a): g = a.goods; g.ball((0, 0, 0), .07, 'rubber', (.52, .13, .035), 36, 24, uv=(2, 1), gloss=.32); [g.tube(p, .0011, 5, 'rubber', (.06, .05, .05), caps=False, gloss=.2) for p in (np.stack([.0703 * np.cos(ring(49)), .0703 * np.sin(ring(49)), 0 * ring(49)], 1), np.stack([0 * ring(49), .0703 * np.cos(ring(49)), .0703 * np.sin(ring(49))], 1))]
def cushion(a): bag(a, (0, -.062, 0), (.38, .125, .38), k=3.4, fat=.10, tint=(.16, .24, .28), straps=0, loop=False, pocket=False, web=(.18, .27, .31), seed=4, n=16, soft=.8)
def wrench(a):
    g = a.goods; T = (.46, .46, .45); g.box((0, 0, 0), (.020, .0065, .145), 'metal', T, b=.0025, gloss=.75); g.tube([(0, -.0045, .088), (0, .0045, .088)], .0195, 24, 'metal', T, gloss=.75); g.tube([(0, -.0047, .088), (0, .0047, .088)], .0105, 6, 'rubber', (.02, .02, .02), gloss=.2)
    for s in (-1, 1): g.beam((s * .004, 0, -.066), (s * .0165, 0, -.088), .014, .009, 'metal', T, gloss=.75, b=.002); g.beam((s * .0165, 0, -.084), (s * .0125, 0, -.110), .010, .009, 'metal', T, gloss=.75, b=.002)
    g.box((0, .0036, .01), (.010, .001, .07), 'metal', (.2, .2, .2), b=0, gloss=.5)
def tape(a): g = a.goods; g.lathe([(.0405, -.024), (.055, -.024), (.055, .024), (.0405, .024)], 40, 'cloth', (.36, .365, .36), gloss=.45, hard=(1, 2)); g.lathe([(.0405, .0242), (.038, .0242), (.038, -.0242), (.0405, -.0242)], 40, 'card', (.33, .21, .11), gloss=.1, hard=(1, 2)); g.box((.0552, 0, .012), (.0015, .047, .03), 'cloth', (.36, .365, .36), b=0, gloss=.45)
def torch(a):
    g = a.goods; Y_ = (.60, .30, .03); g.tube([(0, 0, -.084), (0, 0, -.078), (0, 0, .030), (0, 0, .046), (0, 0, .083)], [.0135, .0155, .0155, .0215, .0225], 24, 'plast', Y_, gloss=.55); [g.tube([(0, 0, z), (0, 0, z + .004)], .0168, 20, 'rubber', DARK, gloss=.3) for z in np.arange(-.066, .016, .012)]; g.tube([(0, 0, .078), (0, 0, .085)], .0232, 24, 'rubber', DARK, gloss=.35); g.tube([(0, 0, .0846), (0, 0, .0856)], .019, 22, 'plast', (.60, .60, .55), gloss=.95); g.box((0, .0165, .036), (.010, .005, .018), 'rubber', (.35, .03, .02), b=.002, gloss=.4)
    g.tube(np.stack([.011 * np.cos(ring(15)), 0 * ring(15), -.092 - .010 * np.sin(ring(15))], 1), .0014, 6, 'web', (.05, .05, .055), caps=False, gloss=.1)
def box_(a):
    g = a.goods; T = (.36, .225, .115); g.box((0, 0, 0), (.26, .18, .20), 'card', T, b=.004, gloss=.12); [strip(g, [(-.131, s * .05, 0), (-.131, s * .0905, 0), (-.12, s * .0912, 0), (.12, s * .0912, 0), (.131, s * .0905, 0), (.131, s * .05, 0)], [(-1, 0, 0), (-1, s, 0), (0, s, 0), (0, s, 0), (1, s, 0), (1, 0, 0)], .048, layer='plast', tint=(.46, .34, .19), gloss=.6, both=False, t=.0008) for s in (-1, 1)]
    g.box((0, .0905, 0), (.259, .0006, .002), 'card', (.12, .07, .035), b=0); card(g, 'signs', 'tag3', (.06, -.02, -.1002), .085); card(g, 'signs', 'tag5', (-.1302, .02, .02), .07, n=(-1, 0, 0), right=(0, 0, 1)); card(g, 'signs', 'list0', (.04, .091, .055), .055, n=(0, 1, 0), right=(1, 0, .1))
def strap(a):
    g = a.goods; t = np.linspace(0, 5 * 2 * PI, 120); r = .020 + .0072 * t / (2 * PI); P = np.stack([r * np.cos(t), 0 * t, r * np.sin(t)], 1); P = np.r_[P, [[.075, 0, .012], [.086, .002, .030]]]; N = np.c_[np.cos(np.r_[t, 5 * 2 * PI, 5 * 2 * PI]), np.zeros(122), np.sin(np.r_[t, 5 * 2 * PI, 5 * 2 * PI])]; strip(g, P, N, .026, tint=(.10, .22, .45)); g.box((.060, 0, -.018), (.012, .030, .046), 'metal', (.45, .45, .44), b=.004, gloss=.7); g.beam((.066, 0, -.036), (.071, 0, .012), .024, .004, 'metal', (.45, .45, .44), gloss=.7)

def apple(a, t=(.44, .045, .025), t2=(.50, .30, .05)):
    g = a.goods; an = np.linspace(-PI / 2, PI / 2, 19); r = lambda t: .0385 * (1 - .10 * np.sin(t)) ** -1; P_ = np.array([(max(1e-4, math.cos(t)) * (.037 + .003 * math.sin(t)), .036 * math.sin(t) - .012 * math.exp(-(math.cos(t) / .34) ** 2) * (1 if t > 0 else -.6)) for t in an]); n = 28; th = np.linspace(0, 2 * PI, n + 1); X = P_[:, :1] * np.sin(th); Z = P_[:, :1] * np.cos(th); Y_ = np.repeat(P_[:, 1:], n + 1, 1); f = lambda u, v: (X, Y_ + .0015 * np.sin(5 * u * 2 * PI) * (v < .25), Z); u, v = np.meshgrid(th / 2 / PI, np.linspace(0, 1, 19)); k = np.clip(.5 + .5 * np.sin(u * 2 * PI + 1) - .25 + .25 * np.sin(u * 40) * .4 + (v < .15) * .5 + (v > .93) * .6, 0, 1)[..., None]; g.sheet(f, n, 18, 'plast', np.array(t) * (1 - k) + np.array(t2) * k, flip=False, gloss=.62)
    g.tube([(0, .022, 0), (.001, .034, .001), (.005, .046, .003)], [.0018, .0015, .0022], 7, 'wood', (.10, .055, .025), gloss=.2)
def jar(a):
    g = a.goods; g.lathe([(.001, -.070), (.040, -.070), (.045, -.063), (.045, .035), (.038, .050), (.038, .056)], 32, 'plast', (.46, .17, .02), gloss=.93); g.lathe([(.0415, .052), (.0430, .055), (.0430, .069), (.040, .072), (.001, .073)], 32, 'metal', (.46, .33, .12), gloss=.65); card(g, 'books', 'j4', (0, -.012, -.0462), .066, gloss=.12, lift=.0012)
def pot(a):
    """A teapot, brown, with a handle of cane"""
    g = a.goods; T = (.135, .052, .022); g.lathe([(.001, -.070), (.050, -.070), (.056, -.064), (.078, -.030), (.083, .000), (.074, .032), (.050, .050), (.046, .053)], 40, 'plast', T, gloss=.85); g.lathe([(.047, .053), (.040, .062), (.016, .070), (.009, .073), (.013, .082), (.010, .088), (.001, .090)], 32, 'plast', T, gloss=.85); S_ = curve([(.070, -.012, 0), (.100, .004, 0), (.118, .038, 0), (.134, .050, 0)], .012); g.tube(S_, np.linspace(.0175, .0085, len(S_)), 14, 'plast', T, gloss=.85); t = ring(21, -.06 * PI, 1.06 * PI); g.tube(np.stack([.062 * np.cos(t), .046 + .082 * np.sin(t), 0 * t], 1), .0055 + .0010 * np.cos(np.arange(21) * PI), 8, 'web', (.50, .34, .16), gloss=.25); [g.tube(np.stack([.0752 * np.cos(ring(41)) * k, 0 * ring(41) + y, .0752 * np.sin(ring(41)) * k], 1), .0014, 5, 'plast', (.60, .53, .38), caps=False, gloss=.8) for y, k in ((.0305, .995), (.024, 1.025))]
def wool(a): import commons as cm; cm.ball_of_wool(a.goods, (0, 0, 0), .052, (.50, .13, .045)); a.goods.tube(curve([(.030, -.040, .02), (.055, -.046, .03), (.075, -.049, .01), (.082, -.049, -.02)], .012), .0024, 5, 'web', (.50, .13, .045), gloss=.02)

# ---- what the crew has in its hands, and what belongs to the small things to do
INK = (.10, .10, .12); PAPER = (.62, .585, .49)
def open_book(a, w, h, cover, seed=3, fat=.011, blank=False):
    """An open book, lying on its back: x across, z down the page, y up"""
    g = a.goods; q = np.random.default_rng(seed)
    for s in (-1, 1):
        g.box((s * (w / 2 + .002), -.006, 0), (w + .004, .003, h + .008), 'cloth', cover, b=.001, gloss=.2); f = lambda u, v, s=s: (s * w * u, .002 + fat * (np.sin(np.clip(u * 1.25, 0, 1) * PI) ** .7 * .55 + .45 * (1 - u)) * (u > .004), (v - .5) * h); g.sheet(f, 16, 2, 'card', PAPER, both=True, gloss=.06, flip=s > 0)
        up = lambda u: .0022 + fat * (math.sin(min(1, u * 1.25) * PI) ** .7 * .55 + .45 * (1 - u)) + .0003
        if blank: [strip(g, [(s * w * u, up(u), z) for u in np.linspace(.03, .985, 12)], (0, 1, 0), .0007, layer='card', tint=(.26, .36, .50), both=False, t=.00005) for z in np.arange(-h * .5 + .024, h * .5 - .008, .0095)]; g.beam((s * w * (.2 if s > 0 else .86), up(.2 if s > 0 else .86) + .0001, -h * .495), (s * w * (.2 if s > 0 else .86), up(.2 if s > 0 else .86) + .0001, h * .495), .0008, .0002, 'card', (.62, .20, .17), b=0)
        else: [strip(g, [(s * w * u, .0022 + fat * (math.sin(min(1, u * 1.25) * PI) ** .7 * .55 + .45 * (1 - u)) + .0004, z) for u in np.linspace(.13, (.90 if k % 5 != 3 else q.uniform(.4, .8)) if s > 0 else .90, 9)], (0, 1, 0), .0022, layer='card', tint=INK, both=False, t=.0001) for k, z in enumerate(np.linspace(-h * .38, h * .38, 13))]
        g.box((s * w * .985, -.0005, 0), (.002, .006, h), 'card', PAPER, b=0)
def board(a): import fittings as F; F.clipboard(a, (0, 0, 0), 'list2')
def knife(a): g = a.goods; g.box((0, 0, .035), (.0022, .040, .175), 'metal', (.55, .55, .54), b=.0008, gloss=.85); g.beam((0, -.010, .118), (0, .012, .150), .0020, .022, 'metal', (.55, .55, .54), gloss=.85, b=0); g.box((0, .008, -.105), (.017, .026, .115), 'wood', (.10, .055, .025), b=.006, gloss=.4); [g.tube([(-.0092, .008, z), (.0092, .008, z)], .0032, 8, 'metal', (.5, .5, .48), gloss=.7) for z in (-.135, -.105, -.075)]
def cutting(a):
    """A board between two clamps, with half an onion on two small spikes. What is cut from it: `crumbs`"""
    g = a.goods; g.box((0, -.009, 0), (.36, .018, .22), 'wood', (.42, .27, .13), b=.005, grain=0, gloss=.25); g.ball((-.095, .018, .02), (.036, .026, .036), 'plast', (.56, .50, .30), 20, 10, gloss=.6); [g.tube([(-.095 + s * .012, .040, .02), (-.095 + s * .012, .058, .02), (-.095 + s * .012, .064, .02)], [.0016, .0016, .0003], 7, 'metal', STEEL_, gloss=.8) for s in (-1, 1)]
    for s in (-1, 1): g.box((s * .186, -.008, 0), (.012, .020, .10), 'metal', STEEL_, b=.002, gloss=.6); g.box((s * .178, .0035, 0), (.028, .005, .10), 'metal', STEEL_, b=.002, gloss=.6)
def crumbs(a):
    """The bits of onion on that board. Each of them floats off on its own (adrift.js)"""
    g = a.goods; q = np.random.default_rng(5); [g.box((q.uniform(-.01, .13), .003 + q.uniform(0, .012), q.uniform(-.07, .06)), tuple(q.uniform(.006, .013, 3)), 'plast', (.62, .60, .46), b=.001, gloss=.5) for _ in range(46)]
def slices(a):
    """Slices of carrot in a row, on the bar in the commons. y 0 is the top of their board"""
    g = a.goods
    for k in range(7):
        with a.at((-.10 + k * .018, .003 + .003 * min(k, 1), -.02 + .01 * (k % 2)), az=.24 if k else 0): g.lathe([(.0002, -.003), (.0222, -.003), (.0240, -.0016), (.0240, .0016), (.0222, .003), (.0002, .003)], 20, 'plast', (.62, .22, .045), gloss=.4); g.lathe([(.0095, .00302), (.0088, .0036), (.0002, .0036)], 14, 'plast', (.66, .30, .06), gloss=.4)
def ladle(a): g = a.goods; g.lathe([(.001, -.030), (.026, -.024), (.040, -.004), (.043, .008), (.041, .008), (.038, -.003), (.024, -.021), (.001, -.027)], 26, 'metal', (.55, .55, .54), gloss=.8); g.tube(curve([(0, .006, .041), (0, .045, .058), (0, .16, .066), (0, .285, .070), (0, .300, .060), (0, .292, .050)], .015), .0045, 8, 'metal', (.55, .55, .54), gloss=.75)
def driver(a): g = a.goods; g.tube([(0, 0, -.095), (0, 0, -.09), (0, 0, -.02), (0, 0, -.004)], [.010, .0135, .0135, .008], 10, 'plast', (.52, .07, .03), gloss=.6); g.tube([(0, 0, -.004), (0, 0, .105)], .0030, 8, 'metal', (.55, .55, .54), gloss=.8)
def fan(a):
    """A fan out of an air duct, with its cover off"""
    g = a.goods; r = .105; g.lathe([(r, -.05), (r + .008, -.05), (r + .008, .05), (r, .05), (r, -.05)], 36, 'paint', (.46, .47, .45), gloss=.4, hard=(1, 2, 3)); g.lathe([(.001, -.018), (.030, -.018), (.032, -.022), (.034, -.040), (.001, -.040)], 24, 'metal', (.36, .36, .35), gloss=.55); [g.beam((0, -.034, 0), (r * math.cos(t), -.034, r * math.sin(t)), .012, .008, 'paint', (.30, .31, .30), gloss=.4) for t in (0, PI / 2, PI, 3 * PI / 2)]
    for k in range(4):  # it stands on four feet. In three of them there is a screw, and the fourth has only the hole
        t = PI / 4 + k * PI / 2; x, z = math.cos(t) * .122, math.sin(t) * .122; g.box((x, -.043, z), (.036, .013, .036), 'paint', (.46, .47, .45), b=.002, gloss=.4)
        with a.at((x, -.0365, z)): g.lathe([(.0125, .0), (.0125, .004), (.010, .0055), (.001, .0055)], 18, 'metal', (.55, .55, .54), gloss=.7) if k else g.lathe([(.0072, .0004), (.001, .0004)], 18, 'rubber', (.004, .004, .004), gloss=0); g.lathe([(.0105, .0002), (.0072, .0008)], 18, 'metal', (.55, .55, .54), gloss=.7) if not k else None
    cables(g, [(.06, -.020, .02), (.10, -.036, .03), (.135, -.040, .05), (.15, -.045, .08), (.19, -.046, .10)], n=2, r=.0028, wide=.006, seed=4)
def rotor(a):
    """What turns in it"""
    g = a.goods; g.lathe([(.001, .034), (.010, .034), (.012, .030), (.030, .030), (.034, .022), (.034, -.016), (.001, -.016)], 24, 'metal', (.30, .30, .29), gloss=.55); g.box((0, .0345, 0), (.017, .003, .005), 'rubber', (.05, .05, .05), b=0)
    for k in range(5): t = k * 2 * PI / 5; g.poly([(math.cos(t + e) * r_, y, math.sin(t + e) * r_) for r_, e, y in ((.033, -.22, .016), (.098, -.30, .022), (.098, .26, -.016), (.033, .30, -.012))], 'plast', (.09, .10, .11), gloss=.4, m=None); g.poly([(math.cos(t + e) * r_, y - .002, math.sin(t + e) * r_) for r_, e, y in ((.033, .30, -.012), (.098, .26, -.016), (.098, -.30, .022), (.033, -.22, .016))], 'plast', (.09, .10, .11), gloss=.4)
def jar_(a, cell, what, y1=.035):
    """One of the jars the cook is looking for: larger than the others"""
    k = 1.25; g = a.goods; g.lathe([(.001, -.070 * k), (.040 * k, -.070 * k), (.045 * k, -.063 * k), (.045 * k, y1 * k), (.038 * k, .050 * k), (.038 * k, .056 * k)], 32, 'plast', what, gloss=.93); g.lathe([(.0415 * k, .052 * k), (.0430 * k, .055 * k), (.0430 * k, .069 * k), (.040 * k, .072 * k), (.001, .073 * k)], 32, 'metal', (.40, .07, .04), gloss=.6); [card(g, 'books', cell, (0, -.012 * k, s * .0462 * k), .082, n=(0, 0, s), right=(s, 0, 0), gloss=.12, lift=.0012) for s in (-1, 1)]
def supper(a): bowl(a); q = np.random.default_rng(6); g = a.goods; g.lathe([(.066, .010), (.001, .016)], 30, 'plast', (.40, .30, .17), gloss=.8); [g.ball((r * math.cos(t), .016 + q.uniform(0, .006), r * math.sin(t)), (q.uniform(.008, .015), .005, q.uniform(.006, .010)), 'plast', (.60, .47, .36), 10, 6, gloss=.45) for r, t in zip(q.uniform(.004, .054, 26), q.uniform(0, 6.28, 26))]
def drone(a):
    """The survey drone: a box in bumpers, as long as a shoe, with a fan in every side and one eye"""
    g = a.goods; T = (.62, .61, .57); B_ = (.055, .11, .22); g.box((0, 0, 0), (.21, .15, .21), 'paint', T, b=.030, gloss=.45, snow=.4)
    for sx in (-1, 1):
        for sz in (-1, 1): g.box((sx * .094, 0, sz * .094), (.052, .172, .052), 'rubber', B_, b=.018, gloss=.35)
    for s in (-1, 1):  # the fans
        with a.at((s * .106, 0, 0), az=-s * PI / 2): g.lathe([(.056, .000), (.060, .008), (.052, .008), (.048, -.012)], 30, 'rubber', DARK, gloss=.4); g.lathe([(.048, -.010), (.001, -.010)], 24, 'rubber', (.012, .012, .014), gloss=.1); [g.beam((0, .006, 0), (.052 * math.cos(t), .006, .052 * math.sin(t)), .004, .003, 'metal', (.36, .36, .35), gloss=.5) for t in ring(7)[:-1]]
        with a.at((0, s * .076, 0), az=0 if s > 0 else PI): g.lathe([(.056, .000), (.060, .008), (.052, .008), (.048, -.012)], 30, 'rubber', DARK, gloss=.4); g.lathe([(.048, -.010), (.001, -.010)], 24, 'rubber', (.012, .012, .014), gloss=.1); [g.beam((0, .006, 0), (.052 * math.cos(t), .006, .052 * math.sin(t)), .004, .003, 'metal', (.36, .36, .35), gloss=.5) for t in ring(7)[:-1]]
    g.box((0, .008, .106), (.105, .075, .012), 'plast', (.018, .020, .026), b=.006, gloss=.9); g.tube([(.0, .012, .108), (0, .012, .120)], [.024, .021], 22, 'metal', (.36, .36, .35), gloss=.6); g.tube([(0, .012, .1195), (0, .012, .1215)], .017, 20, 'plast', (.012, .015, .03), gloss=.98); g.tube([(-.036, -.008, .110), (-.036, -.008, .1155)], .0065, 12, 'plast', (.9, .05, .03), gloss=.8, emit=1.); card(g, 'signs', 'tag6', (0, .02, -.1062), .075, n=(0, 0, -1), right=(-1, 0, 0), lift=.001)
    g.tube(curve([(-.05, .080, -.06), (-.05, .108, -.05), (.05, .108, -.05), (.05, .080, -.06)], .01), .005, 8, 'metal', (.36, .36, .35), gloss=.6)
def handset(a): import fittings as F; F.handset(a)
def man(a, k, light): import commons as cm; cm.man(a, k, light)

def car(a):
    """The lift: a floor, a roof, four posts, wire on three sides, and a box with two buttons"""
    g = a.goods; hx, z0, z1 = L['hx'], L['z0'], L['z1']; z = (z0 + z1) / 2; w, d = hx * 2, z1 - z0; x, q = hx - .03, d / 2 - .03; Y_ = (.52, .33, .035)
    g.box((0, -.045, z), (w, .09, d), 'paint', GRAY, b=.006, gloss=.4, snow=.4); g.poly([(-hx + .03, .001, z0 + .03), (hx - .02, .001, z0 + .03), (hx - .02, .001, z1 - .03), (-hx + .03, .001, z1 - .03)], 'coat', (.125, .137, .14), n=(0, 1, 0), axes=((1, 0, 0), (0, 0, 1)), gloss=.42, snow=.75); [card(g, 'dirt', 'line', (hx - .06, .0015, z), .05, n=(0, 1, 0), right=(1, 0, 0), h=d - .06) for _ in ()]; g.box((hx - .05, .0015, z), (.07, .002, d - .06), 'paint', YELLOW, b=0, gloss=.4, snow=.8)
    for sx in (-1, 1):
        for sz in (-1, 1): g.box((sx * x, 1.07, z + sz * q), (.045, 2.14, .045), 'paint', Y_, b=.006, gloss=.45, snow=.55)
    for y in (2.115, .05): [g.box((0, y, z + s * q), (w - .1, .045, .035), 'paint', Y_, b=.005, gloss=.45, snow=.5) for s in (-1, 1)]; [g.box((s * x, y, z), (.035, .045, d - .1), 'paint', Y_, b=.005, gloss=.45, snow=.5) for s in ((-1, 1) if y > 1 else (-1,))]
    g.box((0, 2.165, z), (w, .045, d), 'paint', GRAY, b=.006, gloss=.4, snow=.2); g.box((0, 2.128, z), (.80, .030, .16), 'paint', (.50, .50, .48), b=.008, gloss=.45); g.box((0, 2.108, z), (.72, .014, .10), 'plast', (1., .92, .78), b=.004, gloss=.3, emit=1.); [g.tube([(-.37, 2.092, z + s * .03), (.37, 2.092, z + s * .03)], .003, 6, 'metal', STEEL, gloss=.6) for s in (-1, 1)]
    for p, r_ in ((np.array([-x, 0, z - q]), (0, 0, 2 * q)), (np.array([-x, 0, z - q]), (2 * x, 0, 0))):  # wire, up to where a hand would be
        r_ = np.array(r_); D = np.linalg.norm(r_); u = r_ / D; [g.beam(p + u * e + (0, .07, 0), p + u * e + (0, 1.03, 0), .0035, .0035, 'metal', (.36, .36, .35), b=0, gloss=.55) for e in np.arange(.06, D - .03, .05)]; [g.beam(p + u * .02 + (0, y, 0), p + u * (D - .02) + (0, y, 0), .0035, .0035, 'metal', (.36, .36, .35), b=0, gloss=.55) for y in np.arange(.12, 1.02, .05)]; g.beam(p + (0, 1.045, 0), p + r_ + (0, 1.045, 0), .03, .03, 'paint', Y_, gloss=.45, snow=.5)
    g.beam((-x, 1.045, z + q), (x, 1.045, z + q), .03, .03, 'paint', Y_, gloss=.45, snow=.5); rail(a, (-x + .12, .92, z + q - .015), (x - .42, .92, z + q - .015), lamp=False, off=.06); bx, by, bz = x - .15, 1.12, z + q - .05
    g.box((bx, by, bz), (.17, .30, .07), 'paint', (.30, .31, .305), b=.010, gloss=.45, snow=.35)
    for k, (n, c) in enumerate((('up', (.10, .55, .28)), ('down', (.62, .33, .04)))): y = by + .065 - k * .13; g.tube([(bx + .03, y, bz - .034), (bx + .03, y, bz - .044)], .031, 22, 'metal', STEEL, gloss=.6); g.tube([(bx + .03, y, bz - .042), (bx + .03, y, bz - .054)], .024, 22, 'plast', c, gloss=.6, emit=1.); card(g, 'signs', n, (bx - .042, y, bz - .0352), .050)
    cables(g, [(bx, by + .15, bz), (bx + .02, 1.5, bz + .02), (x - .04, 1.9, z + q - .04), (x - .05, 2.13, z + q - .06)], n=3, r=.005, wide=.010, ties=.25, seed=5)
def gate(a):
    """A folding gate. z runs from the post it hangs on to the other side, and the game folds it up along z"""
    g = a.goods; D, H_ = 1.3, L['gate']; n = 10; T = (.42, .42, .41); [g.box((0, y, D / 2), (.05, .05, D), 'paint', (.50, .32, .04), b=.005, gloss=.45, snow=.5) for y in (.03, H_ - .03)]
    for i in range(n + 1): g.box((0, H_ / 2, .02 + i * (D - .04) / n), (.022, H_ - .1, .020), 'metal', T, b=.003, gloss=.55)
    for lv in range(4):
        y0 = .16 + lv * .47; dz = (D - .04) / n
        for i in range(n): za, zb = .02 + i * dz, .02 + (i + 1) * dz; g.beam((.014, y0, za), (.014, y0 + .38, zb), .012, .003, 'metal', T, b=0, gloss=.55, roll=PI / 2); g.beam((-.014, y0 + .38, za), (-.014, y0, zb), .012, .003, 'metal', T, b=0, gloss=.55, roll=PI / 2)
    g.box((-.02, 1.0, D - .03), (.05, .22, .05), 'paint', (.50, .32, .04), b=.008, gloss=.45, snow=.4)
def web(a):
    """The net that lies across the shaft at a deck, knotted from rope, in a frame of strong webbing"""
    g = a.goods; R = HOLE + .03; in_ = lambda a_: math.sqrt(max(0, R * R - a_ * a_)) * .985
    for i in range(-14, 15):
        c = i * .15; e = in_(c)
        for ax in (0, 1): s = np.linspace(-e, e, max(3, round(e / .15) + 1)); y = -.030 * (1 - (np.hypot(s, c) / R) ** 2) + .003 * np.sin(s * 21 + i + ax); P = np.stack([np.full_like(s, c) + .006 * np.sin(s * 9 + i * 2), y + .004 * ax, s], 1); g.tube(P if ax else P[:, [2, 1, 0]], .0062, 5, 'web', (.62, .57, .45), caps=False, gloss=.05)
    t = np.radians(np.arange(13) * 30 + 15); C_ = np.stack([np.sin(t), 0 * t, np.cos(t)], 1) * (HOLE / math.cos(PI / 12)); [strip(g, [C_[i], C_[i + 1]], (0, 1, 0), .06, tint=(.08, .16, .34)) for i in range(12)]
    for i in range(12):
        for f in (.12, .5, .88): p = C_[i] * (1 - f) + C_[i + 1] * f; o = unit(p) * .05; g.tube([p + (0, .002, 0), p + o + (0, .004, 0)], .007, 8, 'metal', STEEL, gloss=.6)
def lath(a): a.goods.box((0, 0, 0), (.0045, .0085, .40), 'wood', (.50, .33, .17), b=.0006, grain=2, gloss=.3)  # one plank for the ship on the table
def sand(a): g = a.goods; g.box((0, .003, 0), (.046, .026, .096), 'cork', (.42, .26, .13), b=.005, gloss=.1); g.box((0, -.0115, 0), (.0475, .003, .097), 'card', (.30, .12, .055), b=.001, gloss=.02); [g.box((s * .0236, -.003, 0), (.0012, .017, .092), 'card', (.36, .15, .07), b=.0004, gloss=.05) for s in (-1, 1)]  # sandpaper round a piece of cork
def flask(a): g = a.goods; g.lathe([(.001, -.135), (.034, -.135), (.0375, -.130), (.0378, .058), (.034, .072), (.0285, .080), (.0285, .084)], 32, 'paint', (.10, .19, .17), gloss=.5, snow=.25); g.lathe([(.0315, .082), (.0325, .086), (.0325, .128), (.0295, .134), (.001, .135)], 28, 'plast', (.46, .44, .38), gloss=.55); g.lathe([(.0381, -.128), (.0381, -.118)], 32, 'metal', (.55, .55, .54), gloss=.7); g.lathe([(.0381, .050), (.0381, .056)], 32, 'metal', (.55, .55, .54), gloss=.7)
def tern(a, sign=False):
    """The other shuttle, as one sees it fly past the round window. sign: only the letters on its side"""
    import geo; was = [r.bit_generator.state for r in (kit.q0, geo.R)]; r, a.room = a.room, a.goods
    with a.at((0, -1.36, 0)): h.shuttle(a, None, 5, True)
    a.room = r; (a.goods if sign else a.ink).parts.clear(); [setattr(q.bit_generator, 'state', s) for q, s in zip((kit.q0, geo.R), was)]
def nut(a):
    """A hex nut from the hold. It stands on the chessboard in the place of a king"""
    g = a.goods; R_, r_, h_ = .0205, .0112, .018; t = ring(7, PI / 6, PI / 6 + 2 * PI); T = (.46, .46, .45); H_ = [(R_ * math.cos(q), R_ * math.sin(q)) for q in t]; C_ = [(r_ * math.cos(q), r_ * math.sin(q)) for q in t]
    for i in range(6):
        (x0, z0), (x1, z1), (u0, w0), (u1, w1) = H_[i], H_[i + 1], C_[i], C_[i + 1]; g.poly([(x0, 0, z0), (x1, 0, z1), (x1, h_, z1), (x0, h_, z0)], 'metal', T, gloss=.62); g.poly([(u0, h_, w0), (u1, h_, w1), (u1, 0, w1), (u0, 0, w0)], 'metal', (.2, .2, .2), gloss=.4)
        g.poly([(x0, h_, z0), (x1, h_, z1), (u1, h_, w1), (u0, h_, w0)], 'metal', T, gloss=.62)
def screw(a):
    """The one that was left over. It lies along y, its head at the top"""
    g = a.goods; T = (.56, .55, .52); n = 15; g.lathe([(.001, .0345), (.0100, .0345), (.0125, .0325), (.0125, .0260), (.0066, .0258), (.0066, .0140), *[(.0066 if k % 2 else .0052, .0130 - k * .0016) for k in range(n * 2)], (.0030, -.0355), (.001, -.0360)], 20, 'metal', T, gloss=.72); [g.box((0, .0346, 0), s, 'rubber', (.02, .02, .02), b=0) for s in ((.0135, .0010, .0028), (.0028, .0010, .0135))]
def pin(a):
    """The pin of a fuel valve: a ring to pull it out by, and a ball at the end that holds it in"""
    g = a.goods; T = (.60, .59, .56); t = ring(33); g.tube(np.stack([.021 * np.cos(t), .052 + .021 * np.sin(t), 0 * t], 1), .0026, 8, 'metal', T, caps=False, gloss=.75); g.lathe([(.001, .033), (.0085, .033), (.0095, .031), (.0095, .021), (.0060, .019), (.0060, -.040), (.0045, -.044), (.001, -.045)], 20, 'metal', T, gloss=.72); g.lathe([(.0097, .024), (.0097, .028)], 20, 'paint', (.55, .05, .03), gloss=.4); [g.ball((s * .0052, -.034, 0), (.0028, .0028, .0028), 'metal', T, 10, 6, gloss=.8) for s in (-1, 1)]
def hooks(a):
    """Two hooks on a plate that hangs on the rack, for the pins of the two shuttles"""
    g = a.goods; g.box((0, .055, 0), (.36, .13, .006), 'paint', (.50, .32, .04), b=.002, gloss=.45, snow=.35)
    for s in (-1, 1): x = s * .085; q = ring(11, -PI, 0); g.tube(np.r_[[[x, .030, .002], [x, .030, .018]], np.stack([0 * q + x, .018 + .012 * np.sin(q), .030 + .012 * np.cos(q)], 1), [[x, .030, .043]]], .0026, 7, 'metal', (.55, .55, .54), gloss=.7); [g.tube([(e * .165, .055, .003), (e * .165, .055, .006)], .005, 12, 'metal', (.55, .55, .54), gloss=.7) for e in (-1, 1)]
def vent(a):
    """Where the air comes in: a frame in the wall, and slats that send it into the room. It looks along +z"""
    g = a.goods; w, h_ = .56, .40; F = (.46, .47, .45); g.box((0, 0, .002), (w - .03, h_ - .03, .004), 'rubber', (.006, .006, .007), b=0, gloss=0)
    for s in (-1, 1): g.box((s * (w / 2 - .018), 0, .015), (.036, h_, .030), 'paint', F, b=.005, gloss=.42, snow=.3); g.box((0, s * (h_ / 2 - .018), .015), (w - .06, .036, .030), 'paint', F, b=.005, gloss=.42, snow=.3); [g.tube([(s * (w / 2 - .018), e * (h_ / 2 - .018), .028), (s * (w / 2 - .018), e * (h_ / 2 - .018), .033)], .007, 12, 'metal', (.55, .55, .54), gloss=.6) for e in (-1, 1)]
    for k in range(8): y = -h_ / 2 + .062 + k * .0395; g.beam((-w / 2 + .034, y, .015), (w / 2 - .034, y, .015), .026, .0022, 'paint', (.42, .43, .41), gloss=.42, b=0, roll=PI / 4)
    g.beam((0, -h_ / 2 + .03, .008), (0, h_ / 2 - .03, .008), .008, .004, 'paint', (.36, .37, .36), gloss=.4)
def cahier(a):
    """A school notebook, open, with nothing in it: lines and a red margin"""
    open_book(a, .148, .210, (.07, .13, .20), 11, .006, blank=True)
def lid(a): import shaft; r, a.room = a.room, a.goods; shaft.leaf(a, False); a.room = r  # the closed hatch of a deck whose room is there, but not open yet
def lidsign(a): card(a.ink, 'ink', 's4', (0, .30, .125 - .076), .34, tint=(.35, .05, .03), gloss=.2)  # and what is written on it
def sack(a, tint=(.70, .69, .655), seed=21):
    """A soft bag from the rack, not quite full. One can fall onto it"""
    bag(a, (0, -.155, 0), (.94, .31, .62), k=5.2, fat=.075, tint=tint, seed=seed, n=18, straps=2, tag='tag2', pocket=False, soft=2.4, corners=False)
def ladder(a):
    """It hangs on the second beam of the rack by two hooks, and its feet stand on the floor. y is along it, from the floor up, and its front is -z"""
    g = a.goods; T = (.56, .56, .55); L = 2.60; W = .205
    for s in (-1, 1): g.box((s * W, L / 2, 0), (.026, L, .062), 'metal', T, b=.005, gloss=.5, snow=.25); g.box((s * W, .022, 0), (.036, .044, .078), 'rubber', (.035, .035, .04), b=.006, gloss=.2); g.beam((s * W, L - .03, .02), (s * W, L - .03, .115), .030, .010, 'paint', (.50, .23, .025), b=.002, gloss=.45, snow=.4); g.beam((s * W, L - .035, .110), (s * W, L - .115, .110), .030, .010, 'paint', (.50, .23, .025), b=.002, gloss=.45, snow=.4)
    for k in range(1, 9): y = k * .28; g.box((0, y, 0), (2 * W - .02, .024, .050), 'metal', T, b=.006, gloss=.45, snow=.5); [g.box((0, y + .0125, z), (2 * W - .05, .003, .008), 'rubber', (.05, .05, .055), b=0, gloss=.15) for z in (-.014, 0, .014)]
SLING = (.74, .185, .03)
def hook_(g, z=0):
    """The steel hook at the end of a strap. It hangs from z toward +z"""
    M = (.56, .56, .55); t = np.linspace(-.3 * PI, 1.25 * PI, 22); g.box((0, 0, z + .006), (.050, .007, .012), 'metal', M, b=.002, gloss=.7); [g.tube([(s * .021, 0, z + .008), (s * .010, 0, z + .028)], .0032, 7, 'metal', M, gloss=.7) for s in (-1, 1)]; g.tube(np.stack([.0185 * np.cos(t), 0 * t, z + .049 + .0185 * np.sin(t)], 1), .0046, 8, 'metal', M, gloss=.72); g.tube([(-.012, 0, z + .030), (-.0175, 0, z + .058)], .0024, 6, 'metal', M, gloss=.7)
def sling(a):
    """A long strap, rolled up, with a hook at its end. It lies flat, its middle in the middle of the roll"""
    g = a.goods; n = 7; t = np.linspace(0, n * 2 * PI, 170); r = .026 + .0068 * t / (2 * PI); P = np.stack([r * np.cos(t), .0015 * np.sin(t * .37), r * np.sin(t)], 1); P = np.r_[P, [[.0745, 0, .020], [.078, 0, .045], [.079, 0, .062]]]; N = np.r_[np.stack([np.cos(t), 0 * t, np.sin(t)], 1), np.tile([1., 0, 0], (3, 1))]; strip(g, P, N, .044, tint=SLING, gloss=.16)
    with a.at((.079, 0, .060), az=PI / 2): hook_(g)
def clip(a):
    """The end of it: sewn double, with the hook. The strap comes from -z"""
    g = a.goods; [strip(g, [(0, s * .0022, z) for z in (-.085, -.05, -.02, .004)], (0, s, 0), .044, tint=SLING, gloss=.16, both=False) for s in (-1, 1)]; [g.box((0, s * .0052, -.030), (.030, .0008, .022), 'web', (.80, .78, .70), b=0) for s in (-1, 1)]; hook_(g)
# ---- for the third chapter of LOVESTORY.md
BRASS = (.46, .33, .12); STEEL_ = (.50, .50, .49)
def gear(g, r, n, t, hole, tint, lies=False):
    """A cogwheel round y, its middle at 0. r: up to the end of its teeth. lies: nobody sees it from below"""
    q = r - 2.1 * r / n; P = [(rr * math.cos(w), rr * math.sin(w)) for k in range(n) for rr, w in ((q, (k - .30) * 2 * PI / n), (r, (k - .13) * 2 * PI / n), (r, (k + .13) * 2 * PI / n), (q, (k + .30) * 2 * PI / n))]; m = len(P)
    for i in range(m):
        (x0, z0), (x1, z1) = P[i], P[(i + 1) % m]; k0, k1 = hole / math.hypot(x0, z0), hole / math.hypot(x1, z1); g.poly([(x0, -t / 2, z0), (x0, t / 2, z0), (x1, t / 2, z1), (x1, -t / 2, z1)], 'metal', tint, gloss=.7); [g.poly([(x0, s * t / 2, z0), (x1, s * t / 2, z1), (x1 * k1, s * t / 2, z1 * k1), (x0 * k0, s * t / 2, z0 * k0)], 'metal', tint, n=(0, s, 0), gloss=.72) for s in ((1,) if lies else (-1, 1))]
    if not lies: g.lathe([(hole, -t * .8), (hole * 1.9, -t * .8), (hole * 1.9, t * .8), (hole, t * .8), (hole, -t * .8)], 14, 'metal', tint, gloss=.7, hard=(1, 2, 3))
A_, B_, C_ = (.024, .008), (.034, -.0149), (.0225, -.0300)  # the three axles of the music box (y, z): the roller, the little wheel that is missing, the crank
def mbox(a):
    """A music box, no bigger than a fist, made of what is left over from fans: the plate, the teeth that ring, and a pin on which nothing sits yet. The roller, the crank and the wheel are pieces of their own"""
    g = a.goods; g.box((0, .002, 0), (.086, .004, .080), 'paint', (.40, .41, .39), b=.001, gloss=.45, snow=.4)
    for x in (-1, 1): [g.tube([(x * .036, -.004, z), (x * .036, .001, z)], .0045, 10, 'rubber', DARK, gloss=.2) for z in (-.033, .033)]; g.box((x * .0325, .0235, -.008), (.0030, .040, .058), 'metal', STEEL_, b=.0008, gloss=.62); [g.tube([(x * .036, .004, z), (x * .036, .0062, z)], .0028, 8, 'metal', STEEL_, gloss=.7) for z in (-.033, .033)]
    g.box((0, .0125, .0335), (.056, .018, .008), 'metal', BRASS, b=.0008, gloss=.6); g.box((0, .0245, .0325), (.056, .0030, .010), 'metal', STEEL_, b=.0006, gloss=.75); [g.tube([(x, .0255, .0335), (x, .0275, .0335)], .0026, 10, 'metal', BRASS, gloss=.75) for x in (-.019, 0, .019)]
    for k in range(17): x = -.0245 + k * .00306; g.box((x, .0245, .0245), (.0022, .0010, .0075 + .0012), 'metal', (.60, .60, .60), b=0, gloss=.85)
    # its back is a blade out of a fan, still bent as it was
    t = np.linspace(0, 1, 9); y = .004 + .043 * np.sin(t * PI / 2 * .95); z = -.041 + .034 * (1 - np.cos(t * PI / 2 * .95))
    for i in range(8):
        for e in (0, 1): q = [(-.041, y[i], z[i]), (.029, y[i], z[i]), (.029 - .002 * i, y[i + 1], z[i + 1]), (-.041, y[i + 1], z[i + 1])]; q = [(p[0], p[1] - e * .0016, p[2] + e * .0010) for p in q]; g.poly(q if e else q[::-1], 'plast', (.07, .085, .095), gloss=.5)
    g.tube([(.033, *B_), (.0475, *B_)], .0013, 8, 'metal', STEEL_, gloss=.8); g.tube([(.033, *B_), (.0375, *B_)], .0030, 10, 'metal', BRASS, gloss=.7)
def mdrum(a):
    """Its roller with the pins of the song, and the wheel that turns it. Round x"""
    g = a.goods; q = np.random.default_rng(4018)
    with a.at((0, 0, 0), az=-PI / 2): g.lathe([(.001, -.028), (.0108, -.028), (.0112, -.0276), (.0112, .0276), (.0108, .028), (.001, .028)], 28, 'metal', BRASS, gloss=.72); g.tube([(0, -.036, 0), (0, .043, 0)], .0016, 8, 'metal', STEEL_, gloss=.8)
    with a.at((.041, 0, 0), az=-PI / 2): gear(g, .0147, 20, .0024, .0022, BRASS)
    for k in range(64): x = -.0245 + int(q.integers(17)) * .00306; t = k * 2 * PI / 64 * 1.0; c, s = math.cos(t), math.sin(t); g.beam((x, .0110 * c, .0110 * s), (x, .0126 * c, .0126 * s), .0008, .0008, 'metal', STEEL_, b=0, gloss=.8)
def mcrank(a):
    """The crank, with a small wheel on its axle. Round x"""
    g = a.goods; g.tube([(-.010, 0, 0), (.012, 0, 0)], .0015, 8, 'metal', STEEL_, gloss=.8); g.beam((.012, 0, -.003), (.012, 0, .024), .0050, .0018, 'metal', STEEL_, b=.0004, gloss=.7); g.tube([(.012, 0, .0215), (.0145, 0, .0215), (.016, 0, .0215), (.027, 0, .0215), (.0285, 0, .0215)], [.0015, .0020, .0040, .0046, .0030], 12, 'plast', (.50, .09, .03), gloss=.6)
    with a.at((0, 0, 0), az=-PI / 2): gear(g, .0087, 12, .0024, .0018, STEEL_)
def cog(a): gear(a.goods, .0112, 14, .0026, .0016, BRASS)  # the smallest one. Round y
def till(a):
    """A small drawer that somebody has hung under the workbench: what it runs in. y 0 is its middle, its open front looks along -z"""
    g = a.goods; w, h_, d = .300, .108, .37; T = (.20, .27, .33); [g.box((s * (w / 2 - .0015), 0, d / 2), (.003, h_, d), 'paint', T, b=.0006, gloss=.42, snow=.4) for s in (-1, 1)]; g.box((0, -h_ / 2 + .0015, d / 2), (w - .006, .003, d), 'paint', T, b=.0006, gloss=.42, snow=.3); g.box((0, 0, d - .0015), (w - .006, h_ - .006, .003), 'rubber', (.02, .025, .03), b=0, gloss=.1); [g.box((s * (w / 2 + .010), h_ / 2 - .002, d / 2), (.020, .004, d - .04), 'metal', STEEL_, b=.0008, gloss=.5) for s in (-1, 1)]
def tillbox(a):
    """The drawer itself: a knob, a lock, and green felt inside"""
    g = a.goods; w, h_, d = .292, .098, .345; T = (.22, .30, .37); g.box((0, 0, -.006), (w, h_, .012), 'paint', T, b=.003, gloss=.45, snow=.5); [g.box((s * (w / 2 - .008), -.010, d / 2), (.003, .070, d), 'metal', STEEL_, b=.0005, gloss=.5) for s in (-1, 1)]; g.box((0, -.010, d - .0015), (w - .019, .070, .003), 'metal', STEEL_, b=.0005, gloss=.5); g.box((0, -.0440, d / 2), (w - .019, .003, d - .004), 'metal', STEEL_, b=0, gloss=.5); g.box((0, -.0415, d / 2), (w - .022, .002, d - .008), 'cloth', (.035, .10, .075), b=0, gloss=.05)
    with a.at((0, .004, -.012), ax=-PI / 2): g.lathe([(.001, 0), (.0070, 0), (.0070, .010), (.0125, .018), (.0135, .024), (.0110, .029), (.001, .030)], 22, 'metal', BRASS, gloss=.7)
    with a.at((.085, .004, -.012), ax=-PI / 2): g.lathe([(.0125, 0), (.0125, .0015), (.0115, .0025), (.001, .0025)], 22, 'metal', BRASS, gloss=.7); g.box((0, .0026, 0), (.0022, .0006, .0085), 'rubber', (.01, .01, .01), b=0, gloss=0); g.tube([(0, .0024, .0025), (0, .0030, .0025)], .0026, 10, 'rubber', (.01, .01, .01), gloss=0)
def key(a):
    """The key to that drawer, with a strip of blue tape folded over its ring. y 0 is its middle, it goes into the lock along z"""
    g = a.goods; R = .0085; g.tube([(R * math.cos(t), 0, -.021 + R * math.sin(t)) for t in ring(20)], .0017, 8, 'metal', BRASS, gloss=.72); g.tube([(0, 0, -.0125), (0, 0, .0215)], .0017, 10, 'metal', BRASS, gloss=.72); g.box((.0034, 0, .0170), (.0055, .0014, .0030), 'metal', BRASS, b=.0003, gloss=.7); g.box((.0028, 0, .0125), (.0042, .0014, .0026), 'metal', BRASS, b=.0003, gloss=.7)
    with a.at((0, 0, -.0295), ax=.22): [g.box((0, s * .0013, -.014), (.0125, .0007, .032), 'cloth', (.045, .16, .42), b=.0002, gloss=.35) for s in (-1, 1)]
BIN = (.118, .098)
def bins(a):
    """A little cabinet for small parts: three times four drawers. One of them is a piece of its own, because it opens: the one on the left in the third row from below"""
    g = a.goods; w, h_, d = .40, .50, .28; [(g.box((s * (w / 2 + .020), .003, .02), (.044, .005, .09), 'metal', STEEL_, b=.001, gloss=.55), g.box((s * (w / 2 + .0025), .044, .02), (.005, .086, .09), 'metal', STEEL_, b=.001, gloss=.55), bolts(g, [(s * (w / 2 + .028), .0055, z) for z in (-.008, .048)], n=(0, 1, 0), r=.007), bolts(g, [(s * (w / 2 + .005), .062, z) for z in (-.008, .048)], n=(s, 0, 0), r=.006)) for s in (-1, 1)]; T = (.19, .23, .25); F = (.40, .43, .42); g.box((0, .030, .008), (w - .03, .06, d - .03), 'rubber', DARK, b=.004, gloss=.2)
    for s in (-1, 1): g.box((s * (w / 2 - .003), .06 + (h_ - .06) / 2, d / 2 - .14), (.006, h_ - .06, d), 'paint', T, b=.0015, gloss=.42, snow=.4)
    g.box((0, h_ - .005, 0), (w, .010, d), 'paint', T, b=.003, gloss=.42, snow=.5); g.box((0, .066, 0), (w - .012, .012, d), 'paint', T, b=.001, gloss=.4); g.box((0, .28, d / 2 - .002), (w - .012, .43, .004), 'paint', T, b=0, gloss=.3)
    for r in range(5): g.box((0, .073 + r * .104, 0), (w - .012, .005, d - .004), 'paint', T, b=0, gloss=.35)
    for c in (-1, 1): g.box((c * .0645, .28, 0), (.005, .42, d - .004), 'paint', T, b=0, gloss=.35)
    for r in range(4):
        for c in range(3):
            x, y = (c - 1) * .129, .073 + .052 + r * .104
            if (c, r) != (2, 2): binfront(a, x, y, -d / 2 + .004, r * 3 + c)
def binfront(a, x, y, z, k):
    g = a.goods; g.box((x, y, z), (*BIN, .008), 'paint', (.40, .43, .42), b=.002, gloss=.45, snow=.4); g.box((x, y - .014, z - .010), (.046, .006, .014), 'metal', STEEL_, b=.002, gloss=.6); card(g, 'signs', f'tag{k % 8}', (x, y + .018, z - .004), .052)
def bin_(a):
    """The one that opens. In it are cogwheels, the smallest ones in front. y 0 is its middle, its front looks along -z"""
    g = a.goods; w, h_ = BIN; d = .24; q = np.random.default_rng(12); binfront(a, 0, 0, .004, 10); [g.box((s * (w / 2 - .004), -.008, d / 2), (.002, .072, d), 'metal', STEEL_, b=0, gloss=.5) for s in (-1, 1)]; g.box((0, -.008, d - .001), (w - .008, .072, .002), 'metal', STEEL_, b=0, gloss=.5); g.box((0, -.043, d / 2), (w - .008, .002, d), 'metal', (.36, .36, .36), b=0, gloss=.45)
    for z0, z1, r, n, m in ((.020, .070, .0112, 14, 7), (.085, .140, .0170, 16, 5), (.155, .225, .0240, 18, 3)):
        for k in range(m):
            c = (q.uniform(-w / 2 + r + .006, w / 2 - r - .006), -.040 + .0028 * (k % 4) + q.uniform(0, .002), q.uniform(z0 + r * .5, z1 - r * .2))
            with a.at(c, ay=q.uniform(0, 6), ax=q.uniform(-.25, .25), az=q.uniform(-.25, .25)): gear(g, r, n, .0026, r * .16, BRASS if q.random() < .65 else STEEL_, True)
    [g.box((0, -.024, z), (w - .010, .034, .0015), 'metal', STEEL_, b=0, gloss=.5) for z in (.076, .148)]
def tins(a):
    """Two gray boxes, and on top of them a case of aluminum with its lid open. She is counting what is in it. The back is at +z"""
    q = np.random.default_rng(6); r, a.room = a.room, a.goods; g = a.goods; G_ = (.27, .28, .27); [h.tote(a, (0, k * .316, 0), (.58, .31, .42), q, tint=G_ if k else (.17, .19, .215)) for k in (0, 1)]; a.room = r; M = (.54, .54, .54); y = .632; w, H_, d = .50, .24, .34
    for s in (-1, 1): g.box((s * (w / 2 - .003), y + H_ / 2, 0), (.006, H_, d), 'metal', M, b=.001, gloss=.55); g.box((0, y + H_ / 2, s * (d / 2 - .003)), (w - .012, H_, .006), 'metal', M, b=.001, gloss=.55); g.box((0, y + H_ - .004, s * (d / 2 - .001)), (w + .004, .012, .012), 'metal', M, b=.002, gloss=.65); g.box((s * (w / 2 - .001), y + H_ - .004, 0), (.012, .012, d), 'metal', M, b=.002, gloss=.65); [g.ball((s * (w / 2 - .004), y + e, z * (d / 2 - .004)), (.014, .014, .014), 'metal', STEEL_, 12, 8, gloss=.6) for e in (.008, H_ - .008) for z in (-1, 1)]
    g.box((0, y + .004, 0), (w - .012, .008, d - .012), 'metal', M, b=0, gloss=.4); [g.box((s * .14, y + H_ * .55, -d / 2 - .004), (.04, .05, .010), 'metal', STEEL_, b=.002, gloss=.65) for s in (-1, 1)]; g.tube(curve([(-.05, y + H_ * .62, -d / 2 - .002), (-.045, y + H_ * .62, -d / 2 - .026), (.045, y + H_ * .62, -d / 2 - .026), (.05, y + H_ * .62, -d / 2 - .002)], .008), .005, 8, 'rubber', DARK, gloss=.3)
    for i in range(5):
        for j in range(3): x, z = -.19 + i * .095, -.10 + j * .10; hh = .15 + .03 * ((i * 2 + j) % 3 == 0); g.box((x, y + .008 + hh / 2, z), (.086, hh, .090), 'card', shade((.60, .585, .54), .05), b=.003, gloss=.2); g.box((x, y + .0085 + hh, z), (.086, .0006, .018), 'plast', (.06, .13, .30), b=0, gloss=.5)
    with a.at((0, y + H_ + .002, d / 2), ax=LID): g.box((0, .165, 0), (w, .33, .012), 'metal', M, b=.003, gloss=.6); [g.box((s * (w / 2 - .005), .165, -.012), (.010, .33, .024), 'metal', M, b=.002, gloss=.6) for s in (-1, 1)]; g.box((0, .325, -.012), (w, .010, .024), 'metal', M, b=.002, gloss=.6)
    for s in (-1, 1):  # a strap at each end holds the boxes to two rings in the deck, two hasps hold the case, and cords what is in it
        x, zo = s * .268, .214; strip(g, [(x, .026, -zo - .040), (x, .30, -zo - .006), (x, .612, -zo), (x, .634, -zo + .016), (x, .634, 0), (x, .634, zo - .016), (x, .612, zo), (x, .30, zo + .006), (x, .026, zo + .030)], [(0, .1, -1), (0, 0, -1), (0, .2, -1), (0, 1, -.6), (0, 1, 0), (0, 1, .6), (0, .2, 1), (0, 0, 1), (0, .1, 1)], .034, tint=(.10, .22, .45)); g.box((x, .44, -zo - .006), (.046, .080, .012), 'metal', STEEL_, b=.003, gloss=.55); g.box((x, .45, -zo - .014), (.034, .060, .008), 'metal', (.38, .38, .38), b=.002, gloss=.55)
        for z in (-zo - .043, zo + .033): g.box((x, .004, z), (.056, .008, .040), 'metal', STEEL_, b=.002, gloss=.5); t = np.linspace(0, PI, 9); g.tube(np.stack([x + .021 * np.cos(t), .006 + .022 * np.sin(t), 0 * t + z], 1), .0032, 7, 'metal', (.56, .56, .55), gloss=.65)
        g.box((s * (w / 2 + .004), y + .020, 0), (.008, .040, .050), 'metal', STEEL_, b=.002, gloss=.6); g.box((s * (w / 2 + .012), y + .004, 0), (.024, .005, .050), 'metal', STEEL_, b=.001, gloss=.6)
    for z in (.01, .10): g.tube([(-w / 2 + .002, y + H_ - .010, z), (-w / 2 + .012, y + H_ + .001, z), (-w / 2 + .030, y + H_ - .038, z), (w / 2 - .030, y + H_ - .038, z), (w / 2 - .012, y + H_ + .001, z), (w / 2 - .002, y + H_ - .010, z)], .0026, 7, 'rubber', (.36, .045, .03), gloss=.3)
LID = .33  # how far the lid leans back
ALL = dict(mug=mug, mugb=lambda a: mug(a, (.055, .10, .21), (.50, .49, .45)), mugc=lambda a: mug(a, (.44, .16, .06), (.50, .49, .45)), bowl=bowl, plate=dish, spoon=spoon, can=can, book=book, ball=ball_, cushion=cushion, wrench=wrench, tape=tape, torch=torch, carton=box_, strap=strap, apple=apple, appleb=lambda a: apple(a, (.52, .33, .05), (.22, .33, .05)), jar=jar, pot=pot, wool=wool, novel=lambda a: open_book(a, .105, .165, (.05, .12, .22)), tale=lambda a: open_book(a, .135, .205, (.36, .10, .045), 8), log=lambda a: open_book(a, .165, .235, (.045, .10, .075), 5, .016), board=board, knife=knife, cutting=cutting, ladle=ladle, driver=driver, fan=fan, rotor=rotor, screw=screw, pin=pin, hooks=hooks, vent=vent, cahier=cahier, jarbeans=lambda a: jar_(a, 'j0', (.30, .10, .045)), jaronion=lambda a: jar_(a, 'j5', (.58, .40, .13)), jarsalt=lambda a: jar_(a, 'j6', (.66, .65, .62)), supper=supper, drone=drone, handset=handset,
    pawn=lambda a: man(a, 1, True), rook=lambda a: man(a, 3, True), bishop=lambda a: man(a, 2, True), pawnd=lambda a: man(a, 1, False), bishopd=lambda a: man(a, 2, False), kingd=lambda a: man(a, 5, False), car=car, gate=gate, web=web, lid=lid, lidsign=lidsign, lath=lath, sand=sand, flask=flask, king=lambda a: man(a, 5, True), nut=nut, sack=sack, sackb=lambda a: sack(a, (.62, .62, .60), 34), ladder=ladder, sling=sling, clip=clip, mbox=mbox, mdrum=mdrum, mcrank=mcrank, cog=cog, till=till, tillbox=tillbox, key=key, bins=bins, bin=bin_, tins=tins, tern=tern, ternsign=lambda a: tern(a, True), crumbs=crumbs, slices=slices)
OWN = dict(glasses=lambda a: __import__('bridge').glasses(a, -.034), dividers=lambda a: __import__('bridge').dividers(a), pencil=lambda a: pencil(a), boss=lambda a: __import__('bridge').chair(a, (.62, 1.0, .66), 0), spy=lambda a: __import__('bridge').glasses(a, -.034, False), bossfoot=lambda a: __import__('bridge').foot(a))  # only on the bridge, and only in its file
def pencil(a): g = a.goods; g.tube([(0, 0, -.085), (0, 0, .070)], .0042, 6, 'plast', (.62, .36, .03), gloss=.5); g.tube([(0, 0, .070), (0, 0, .085)], [.0042, .0008], 6, 'wood', (.52, .36, .20)); g.tube([(0, 0, -.085), (0, 0, -.096)], .0042, 8, 'rubber', (.45, .16, .13))
def make():
    n = len(kit.LIGHTS); out = {}
    for k, f in [*ALL.items(), *OWN.items()]:
        a = Area(k); f(a); ds = [g.done() for g in (a.room, a.goods, a.ink, a.lens) if g.parts]; assert len(ds) == 1, k; out['loose_' + k] = ds[0]
    del kit.LIGHTS[n:]; return out
