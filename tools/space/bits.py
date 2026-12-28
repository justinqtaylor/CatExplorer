# Small things that drift outside: tins, a crate, a glove, a wrench, what somebody had with him. Each lies around its own middle. Used by build.py
import math, numpy as np
from kit import *
from boat import P2
def tin():
    A = Area('tin'); g, g_ = A.room, A.goods; r, h = .11, .27; g.lathe([(.001, -h / 2 + .012), (r - .012, -h / 2 + .012), (r - .010, -h / 2), (r, -h / 2), (r + .003, -h / 2 + .008), (r, -h / 2 + .016), (r, h / 2 - .016), (r + .003, h / 2 - .008), (r, h / 2), (r - .010, h / 2), (r - .012, h / 2 - .012), (.001, h / 2 - .012)], 48, 'metal', (.52, .52, .50), gloss=.68); g.lathe([(r + .0012, -h / 2 + .03), (r + .0012, h / 2 - .03)], 48, 'card', (.50, .13, .05), gloss=.3); g.lathe([(r + .0018, -.030), (r + .0018, .034)], 48, 'card', (.80, .74, .58), gloss=.3); g_.tube([(-.03, h / 2 - .005, 0), (0, h / 2 + .002, .01), (.03, h / 2 - .005, 0)], .003, 8, 'metal', STEEL, gloss=.6); return A
def crate():
    A = Area('crate'); g, g_ = A.room, A.goods; s = .55
    g.box((0, 0, 0), (s * 2, s * 1.5, s * 1.5), 'paint', (.10, .20, .42), b=.05, gloss=.4, snow=.6)
    for x in (-.36, 0, .36): g.box((x, 0, 0), (.09, s * 1.5 + .04, s * 1.5 + .04), 'paint', (.09, .18, .38), b=.015, gloss=.4, snow=.7)
    for sx in (-1, 1): [g.box((sx * (s - .04), y * (s * .75 - .04), z * (s * .75 - .04)), (.13, .13, .13), 'metal', (.40, .40, .39), b=.02, gloss=.5) for y in (-1, 1) for z in (-1, 1)]
    for z in (-1, 1): card(g_, 'signs', 'tag4', (.18, .05, z * (s * .75 + .022)), .22, n=(0, 0, z), right=(z, 0, 0)); card(A.ink, 'ink', 'k1', (-.18, 0, z * (s * .75 + .003)), .30, n=(0, 0, z), right=(z, 0, 0), tint=(.75, .74, .68), lift=.004)
    return A
def glove():
    """Somebody's left glove, from a walk outside in the third year"""
    A = Area('glove'); g = A.goods; W_ = (.64, .63, .59); g.tube([(0, -.17, 0), (0, -.12, 0), (0, -.06, 0), (0, 0, .004), (0, .05, .006), (0, .075, .006)], [.062, .060, .050, .054, .050, .030], 24, 'cloth', W_, gloss=.15); g.tube([(0, -.185, 0), (0, -.165, 0)], .066, 32, 'metal', (.16, .26, .45), gloss=.55)
    for i, (x, l, b) in enumerate(((-.036, .085, .3), (-.012, .100, .22), (.013, .094, .28), (.036, .072, .4))): P = [(x, .055, .004)]; a = b * .4; [P.append((x * (1 + .05 * k), P[-1][1] + math.cos(a * k) * l / 3, P[-1][2] + math.sin(a * k) * l / 3)) for k in (1, 2, 3)]; g.tube(P, [.0155, .016, .015, .0115], 16, 'cloth', W_, gloss=.15); g.ball(P[-1], .0118, 'rubber', (.16, .16, .17), 14, 8)
    g.tube([(.045, -.02, .006), (.070, .015, .016), (.078, .055, .026)], [.019, .0175, .013], 16, 'cloth', W_, gloss=.15); g.ball((.078, .055, .026), .0135, 'rubber', (.16, .16, .17), 14, 8); g.box((0, .005, .050), (.075, .06, .012), 'rubber', (.16, .16, .17), b=.005, gloss=.2); return A
def wrench():
    A = Area('wrench'); g = A.room; g.beam((0, -.15, 0), (0, .12, 0), .026, .010, 'metal', (.46, .46, .45), b=.003, gloss=.62); [g.tube([(math.cos(a) * .026, .145 + math.sin(a) * .026, 0) for a in np.linspace(math.radians(125), math.radians(415), 20)], .0085, 10, 'metal', (.46, .46, .45), gloss=.62)]; g.tube([(math.cos(a) * .018, -.168 + math.sin(a) * .018, 0) for a in np.linspace(0, P2, 24)], .0075, 10, 'metal', (.46, .46, .45), caps=False, gloss=.62); g.box((0, -.02, 0), (.028, .10, .013), 'rubber', (.50, .10, .04), b=.004, gloss=.25); return A
def flask():
    A = Area('flask'); g, g_ = A.room, A.goods; g.lathe([(.001, -.15), (.040, -.15), (.045, -.143), (.045, .085), (.040, .10), (.030, .108), (.030, .112), (.034, .114), (.034, .158), (.030, .165), (.001, .166)], 40, 'paint', (.10, .22, .17), gloss=.55, snow=.75); g.lathe([(.0455, .05), (.0455, .060)], 40, 'metal', STEEL, gloss=.6); g_.lathe([(.0345, .118), (.0352, .150)], 40, 'metal', (.55, .55, .53), gloss=.6); g_.tube([(.030, .10, 0), (.066, .12, 0), (.066, .02, 0), (.046, 0, 0)], .005, 8, 'web', (.65, .55, .33)); return A
def pencil():
    A = Area('pencil'); g = A.goods; g.lathe([(.001, .100), (.0045, .088), (.0052, .080)][::-1] if False else [(.0052, -.085), (.0052, .070)], 6, 'paint', (.72, .72, .70), gloss=.5); g.lathe([(.0052, .070), (.0014, .088)], 12, 'wood', (.62, .44, .25), gloss=.2); g.lathe([(.0014, .088), (.0004, .092)], 8, 'plast', (.95, .95, .93), gloss=.2); g.lathe([(.0056, -.099), (.0056, -.085)], 16, 'metal', (.60, .45, .16), gloss=.6); g.lathe([(.001, -.107), (.005, -.106), (.0052, -.099)], 16, 'rubber', (.60, .20, .16)); return A
def king():
    A = Area('king'); g = A.room; g.lathe([(.001, -.048), (.020, -.048), (.021, -.043), (.018, -.038), (.016, -.034), (.0105, -.026), (.0082, -.010), (.0080, .008), (.0125, .012), (.0125, .015), (.0090, .018), (.0125, .036), (.0110, .040), (.004, .043), (.001, .044)], 36, 'wood', (.70, .52, .32), gloss=.5); g.box((0, .053, 0), (.004, .018, .004), 'wood', (.70, .52, .32), b=.001, gloss=.5); g.box((0, .054, 0), (.013, .004, .004), 'wood', (.70, .52, .32), b=.001, gloss=.5); g.lathe([(.001, -.0495), (.019, -.0495), (.0195, -.048)], 30, 'leather', (.09, .20, .12)); return A
def strut():
    """A bent brace of the ship with a torn cable, as long as a man. It lies along x"""
    A = Area('strut'); g, g_ = A.room, A.goods; x = np.linspace(-1.35, 1.35, 24); y = .16 * np.exp(-((x - .35) / .30) ** 2); g.tube(np.stack([x, y, 0 * x], 1), .055, 18, 'paint', OLD, gloss=.4, snow=.8); [g.box((e * 1.36, 0, 0), (.16, .20, .10), 'metal', (.40, .40, .39), b=.015, gloss=.5) for e in (-1, 1)]; t = np.linspace(0, 1, 30); g_.tube(np.stack([-.9 + t * 1.1, .07 + .10 * np.sin(t * 7), .09 * np.sin(t * 11)], 1), .014, 8, 'rubber', (.08, .08, .09), gloss=.3); return A
def all_(): return [tin(), crate(), glove(), wrench(), flask(), pencil(), king(), strut()]
