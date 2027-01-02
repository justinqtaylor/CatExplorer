"""python -I -B deep.py <any folder> [names]: those who live below the edge of the reef, where no light gets to (src/levels/beach/dive/deep.js). All of them are made here from nothing but numbers, with the tools of big.py beside it.
They are real animals of the deep Caribbean. The small ones are larger than in life, because the cat looks at them from two meters away through a bubble."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import big; from big import *; from big import table, smin, shape, fin, sheet, cloud, lerp, ss
from make import plain, link, smooth01
DEEP = {}
def thing(f): DEEP[f.__name__] = f; return f
L = lambda *r: table([(i / (len(r) - 1), k) for i, k in enumerate(r)])
A = lambda *c: np.array(c, float)
def ell(x, y, z, c, r): return (np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + ((z - c[2]) / r[2]) ** 2) - 1) * min(r)
def rod(x, y, z, a, b, r0, r1):
    """A bar from a to b that gets thinner."""
    a, b = A(*a), A(*b); d = b - a; l = (d ** 2).sum(); t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l, 0, 1); return np.sqrt((x - a[0] - d[0] * t) ** 2 + (y - a[1] - d[1] * t) ** 2 + (z - a[2] - d[2] * t) ** 2) - lerp(r0, r1, t)
def line(x, y, z, P, r0, r1):
    n = len(P) - 1; d = np.full_like(y, 9.); 
    for i in range(n): d = np.minimum(d, rod(x, y, z, P[i], P[i + 1], lerp(r0, r1, i / n), lerp(r0, r1, (i + 1) / n)))
    return d
smax = lambda a, b, k: -smin(-a, -b, k)

@thing
def angler():
    """A humpback anglerfish: a round black fish that is mostly mouth, with a rod on its forehead and a small lamp at the end of it. The lamp is at (0, .385, .30)."""
    teeth = []; r = np.random.default_rng(4)
    for i in range(9): t = (i - 4) / 4; a = t * 1.18; teeth.append(((np.sin(a) * .108, .132 + np.cos(a) * .062, .092), (np.sin(a) * .100, .136 + np.cos(a) * .064, .086 - .030 - .026 * r.random())))
    for i in range(10): t = (i - 4.5) / 4.5; a = t * 1.22; teeth.append(((np.sin(a) * .112, .162 + np.cos(a) * .080, -.046), (np.sin(a) * .104, .164 + np.cos(a) * .074, -.040 + .032 + .034 * r.random())))
    def f(x, y, z):
        d = ell(x, y, z, (0, -.02, .005), (.158, .215, .178)); d = smin(d, ell(x, y, z, (0, .07, .085), (.128, .135, .105)), .05); d = smin(d, ell(x, y, z, (0, .125, -.070), (.128, .145, .062)), .05); d = smin(d, ell(x, y, z, (0, -.20, .0), (.050, .12, .085)), .05)
        m = ell(x, y, z - (y - .2) * .22, (0, .225, .022), (.122, .135, .058)); d = smax(d, -m, .016)
        for k in teeth: d = np.minimum(d, rod(x, y, z, k[0], k[1], .0062, .0016))
        q = np.abs(x); d = smin(d, ell(q, y, z, (.098, .125, .118), (.020, .022, .020)), .012)
        d = smin(d, fin(x, y, z, (0, -.27, 0), (0, -1, 0), (0, 0, 1), L(.045, .075, .105, .115, .07), L(-.045, -.075, -.105, -.115, -.07), L(.014, .008, .005, .003), .17), .02)
        d = smin(d, fin(x, y, z, (0, -.18, .07), (0, -.75, 1), (0, 1, .2), L(.05, .045, .02), L(-.05, -.06, -.05), L(.010, .006, .003), .10), .015); d = smin(d, fin(x, y, z, (0, -.19, -.06), (0, -.8, -1), (0, 1, 0), L(.035, .03, .01), L(-.035, -.04, -.03), L(.009, .006, .003), .075), .015)
        d = smin(d, fin(q, y, z, (.135, -.03, -.015), (1, -.9, .1), (0, .35, 1), L(.030, .045, .050, .03), L(-.030, -.045, -.050, -.03), L(.009, .006, .004, .003), .095), .014)
        d = smin(d, line(x, y, z, [(0, .085, .165), (0, .13, .245), (0, .215, .318), (0, .315, .338), (0, .375, .310)], .0085, .0048), .012); return smin(d, ell(x, y, z, (0, .385, .300), (.019, .021, .019)), .006)
    o = shape(f, (-.27, -.47, -.25), (.27, .43, .38), .0036); plain(o)
    def paint(p, n, b):
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; g = cloud(p, 12)[..., None]; h = cloud(p, 70, 2)[..., None]; c = A(.060, .046, .040) * (1 + .35 * g + .30 * h); c = lerp(c, A(.15, .105, .085), (ss(-.27, -.33, y) * .6)[..., None]); inn = np.sqrt((x / .128) ** 2 + ((y - .225) / .142) ** 2 + ((z - (y - .2) * .22 - .022) / .064) ** 2); mouth = ss(1.03, .90, inn); c = lerp(c, A(.16, .052, .045) * (1 + .2 * g), (mouth * .85)[..., None])
        T = np.full(x.shape, 9.); X = p[..., 0]
        for k in teeth: T = np.minimum(T, rod(X, y, z, k[0], k[1], .0062, .0016))
        c = lerp(c, A(.62, .60, .50), (ss(.0035, .001, T) * (inn < 1.05))[..., None]); e = np.sqrt(((x - .108) / .015) ** 2 + ((y - .134) / .015) ** 2 + ((z - .124) / .015) ** 2)[..., None]; c = np.where(e < .62, A(.01, .012, .016), lerp(A(.42, .50, .50), c, ss(.9, 1.25, e)))
        l = np.sqrt(p[..., 0] ** 2 + (y - .385) ** 2 + (z - .300) ** 2)[..., None]; return np.clip(lerp(A(.66, .70, .64), c, ss(.020, .030, l)), .004, 1)
    sheet('angler', o, [11000, 2600, 700], paint, cage=.004, ao=.08, q=(60, 54), shade=.55)

@thing
def dumbo():
    """A dumbo octopus: a bell with a short skirt between its arms, two large eyes, and two fins like ears that it rows with. Its ears are where |x| > .12 and z > .05."""
    def f(x, y, z):
        q = np.abs(x); r = np.hypot(x, y); a = np.arctan2(y, x); d = ell(x, y, z, (0, -.015, .105), (.118, .130, .125)); d = smin(d, ell(x, y, z, (0, .01, .01), (.120, .118, .085)), .05); t = np.clip((.02 - z) / .25, 0, 1); k = .5 + .5 * np.cos(8 * a + .0); R = .098 + .165 * t ** .85 + .020 * (k - .5) * t; w = .009 + .012 * k ** 3 * (1 - .55 * t)
        s = np.maximum(np.abs(r - R) * .80 - w, np.maximum(z - .02, -(z + .205 + .045 * k ** 2))); d = smin(d, s, .025)
        d = smin(d, fin(q, y, z, (.088, -.035, .150), (1, -.08, .30), (.06, 1, -.12), L(.045, .075, .088, .078, .03), L(-.045, -.072, -.085, -.078, -.04), L(.017, .011, .008, .006, .004), .190), .025)
        d = smin(d, ell(q, y, z, (.092, .086, .028), (.037, .037, .037)), .008); return smin(d, rod(x, y, z, (0, .085, -.01), (0, .145, -.045), .026, .019), .015)
    o = shape(f, (-.33, -.33, -.28), (.33, .33, .28), .0042); plain(o)
    def paint(p, n, b):
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; g = cloud(p, 9)[..., None]; h = cloud(p, 55, 2)[..., None]; c = A(.66, .30, .19) * (1 + .10 * g + .07 * h); c = lerp(c, A(.76, .46, .33), ss(.0, .24, z)[..., None] * .6); c = lerp(c, A(.50, .15, .13), (ss(-.03, -.20, z))[..., None] * .65); r = np.hypot(p[..., 0], y); inn = ss(0, -.5, (p[..., 0] * n[..., 0] + y * n[..., 1]) / np.maximum(r, .01)) * ss(-.02, -.06, z); c = lerp(c, A(.30, .07, .08), inn[..., None] * .8); c = lerp(c, A(.80, .44, .32), (ss(.14, .24, x) * (z > .05))[..., None] * .7)
        e = np.sqrt(((x - .092) / .037) ** 2 + ((y - .086) / .037) ** 2 + ((z - .028) / .037) ** 2); face = ss(.2, .5, (n[..., 0] * np.sign(p[..., 0]) * .66 + n[..., 1] * .75)); k = np.hypot((x - y - .006) * .7, z - .030); eye = (e < 1.15) * face; c = lerp(c, A(.05, .05, .07), (eye * ss(.027, .0225, k))[..., None]); c = lerp(c, A(.60, .66, .66), (eye * ss(.0035, .001, np.abs(k - .0235)))[..., None]); c = lerp(c, A(.9, .9, .9), (eye * ss(.0055, .0035, np.hypot((x - y - .006) * .7 - .008, z - .041)))[..., None]); return np.clip(c, .004, 1)
    sheet('dumbo', o, [9000, 2400, 700], paint, cage=.005, ao=.10, q=(60, 54), shade=.45)

@thing
def isopod():
    """A giant isopod: a woodlouse the size of a shoe, with plates, seven pairs of legs and eyes that shine back."""
    W = table([(.235, .028), (.215, .062), (.18, .082), (.10, .104), (0, .112), (-.10, .104), (-.15, .088), (-.20, .075), (-.255, .040)]); H = table([(.235, .018), (.215, .034), (.17, .048), (.05, .066), (-.05, .068), (-.15, .052), (-.20, .036), (-.255, .012)])
    def f(x, y, z):
        q = np.abs(x); w, h = W(y)[0], H(y)[0]; s = (y + .30) / .0435; s = s - np.floor(s); cut = ((y < .165) & (y > -.15)); saw = np.where(cut, (1 - s) * .0075 - .0035, 0); w2, h2 = w + saw * .9, h + saw; u = np.clip(q / np.maximum(w2, 1e-3), 0, 1.5); top = h2 * np.sqrt(np.maximum(1 - u ** 2.3, 0)); d = np.maximum(np.maximum(z - top, -.014 - z + .012 * u), q - w2) * .72; d = np.maximum(d, np.maximum(y - .238, -.258 - y))
        t = y + .258; sp = np.abs(((x / .0135) % 1) - .5); d = np.minimum(d, np.maximum(np.maximum(np.abs(z + .003) - .005, np.maximum(-t - .020 * (1 - 2 * sp), y + .24)), q - .040))
        d = smin(d, ell(q, y, z, (.052, .205, .020), (.021, .017, .013)), .006)
        for i in range(7):
            y0 = .135 - i * .044; e = (i - 3) * .016; d = np.minimum(d, line(q, y, z, [(.050, y0, -.008), (.100, y0 - e * .8, -.022), (.128, y0 - e * 1.9, -.040), (.136, y0 - e * 2.8, -.072)], .0085, .0032))
        d = np.minimum(d, line(q, y, z, [(.022, .225, .008), (.055, .262, .016), (.110, .275, .012), (.175, .245, -.004), (.215, .185, -.018)], .0060, .0020)); d = np.minimum(d, line(q, y, z, [(.012, .232, .004), (.022, .262, .002), (.040, .282, -.006)], .0045, .0020)); return smin(d, fin(q, y, z, (.050, -.21, -.004), (.55, -1, 0), (1, .55, 0), L(.020, .026, .016), L(-.020, -.026, -.016), L(.006, .005, .003), .075), .004)
    o = shape(f, (-.25, -.31, -.09), (.25, .30, .09), .0027); plain(o)
    def paint(p, n, b):
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; g = cloud(p, 14)[..., None]; h = cloud(p, 90, 2)[..., None]; c = A(.52, .42, .43) * (1 + .12 * g + .10 * h); s = (y + .30) / .0435; s = s - np.floor(s); seam = ss(.90, .99, s) + ss(.07, .0, s); c = c * (1 - .50 * (seam * (y < .165) * (y > -.16) * (z > -.01))[..., None]); c = lerp(c, A(.60, .55, .50), (ss(-.1, -.6, n[..., 2]))[..., None]); c = lerp(c, A(.56, .40, .34), (ss(.112, .13, x))[..., None] * .8)
        e = np.sqrt(((x - .056) / .020) ** 2 + ((y - .208) / .017) ** 2 + ((z - .022) / .0135) ** 2)[..., None]; return np.clip(np.where(e < .98, A(.13, .15, .14) * (1 + .6 * cloud(p, 260, 3)[..., None]), c), .004, 1)
    sheet('isopod', o, [11000, 2600, 600], paint, cage=.0035, ao=.06, q=(60, 54), shade=.6)

@thing
def tripod():
    """A tripod fish: it stands on the bottom on three long rays of its fins, with two more spread out over its head like feelers, and waits. The ground is at z = -.56."""
    B = table([(.27, .006, .006, .002), (.25, .020, .020, .0), (.20, .032, .034, .004), (.10, .038, .044, .006), (0, .034, .042, .004), (-.10, .024, .032, .002), (-.20, .013, .020, 0), (-.27, .007, .016, 0)])
    def f(x, y, z):
        q = np.abs(x); w, h, c = B(y); d = (np.sqrt((x / w) ** 2 + ((z - c) / h) ** 2) - 1) * np.minimum(w, h) * .9; d = np.maximum(d, np.maximum(y - .275, -.275 - y)); d = smin(d, ell(q, y, z, (.020, .215, .020), (.010, .012, .010)), .006)
        d = smin(d, fin(x, y, z, (0, -.255, 0), (0, -1, 0), (0, 0, 1), L(.018, .050, .085, .10), L(-.018, -.050, -.085, -.10), L(.006, .004, .003), .13), .01); d = smin(d, fin(x, y, z, (0, .04, .035), (0, -.55, 1), (0, 1, .2), L(.035, .030, .010), L(-.035, -.04, -.03), L(.005, .004, .002), .10), .008)
        d = smin(d, line(q, y, z, [(.022, .03, -.025), (.085, .055, -.16), (.150, .070, -.34), (.195, .075, -.56)], .0066, .0036), .01); d = smin(d, line(x, y, z, [(0, -.285, -.02), (0, -.325, -.15), (0, -.365, -.34), (0, -.385, -.56)], .0066, .0036), .01)
        d = smin(d, fin(q, y, z, (.030, .05, -.022), (1, .1, -.9), (0, 1, 0), L(.022, .03, .01), L(-.022, -.03, -.02), L(.005, .003, .002), .07), .006)
        for k in range(4): a = (k - 1.5) * .20; d = smin(d, line(q, y, z, [(.034, .125, .012), (.085, .15 + a * .05, .075 + a * .03), (.155, .20 + a * .18, .155 + a * .05), (.215, .285 + a * .34, .205 + a * .02)], .0048, .0026), .005)
        return d
    o = shape(f, (-.25, -.50, -.58), (.25, .38, .27), .0034); plain(o)
    def paint(p, n, b):
        x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; g = cloud(p, 20)[..., None]; h = cloud(p, 120, 2)[..., None]; c = A(.36, .29, .22) * (1 + .15 * g + .22 * h); c = lerp(c, A(.52, .47, .40), ss(.0, -.03, z)[..., None] * .7); far = np.clip(np.maximum(ss(.05, .09, x), np.maximum(ss(-.05, -.10, z), ss(-.27, -.31, y))), 0, 1); c = lerp(c, A(.70, .66, .58), far[..., None]); c = lerp(c, A(.10, .08, .07), (ss(.235, .262, y) * (x < .05) * .7)[..., None]); e = np.sqrt(((x - .025) / .008) ** 2 + ((y - .218) / .008) ** 2 + ((z - .024) / .008) ** 2)[..., None]; return np.clip(np.where(e < 1, A(.02, .02, .03), c), .004, 1)
    sheet('tripod', o, [9000, 2600, 900], paint, cage=.004, ao=.06, q=(58, 52), shade=.4)

@thing
def sixgill():
    """A bluntnose sixgill shark, 4.4 m: a broad round head with green eyes, six gills, one fin far back on the back, and a long tail. It lives in the dark and comes up the wall at night."""
    B = table([(2.20, .02, .012, -.05), (2.16, .16, .07, -.05), (2.05, .27, .135, -.04), (1.85, .345, .20, -.02), (1.55, .365, .255, .0), (1.15, .345, .29, .015), (.6, .32, .30, .02), (.1, .275, .27, .01), (-.35, .205, .21, .01), (-.75, .135, .15, .02), (-1.1, .08, .10, .05), (-1.5, .04, .07, .12), (-2.2, .008, .02, .30)])
    def f(x, y, z):
        x = np.abs(x); w, h, c = B(y); c = z - c; h = np.where(c < 0, h * .88, h); d = (np.sqrt((x / w) ** 2 + (np.abs(c) / h) ** 2) - 1) * np.minimum(w, h); d = np.maximum(d, np.maximum(y - 2.2, -2.2 - y)) * .9
        d = smin(d, fin(x, y, z, (.25, .95, -.13), (1, -.55, -.32), (.5, 1, 0), L(.24, .22, .16, .08, -.05), L(-.22, -.24, -.23, -.20, -.13), L(.045, .030, .018, .010, .005), .66), .06); d = smin(d, fin(x, y, z, (.10, -.30, -.15), (1, -.65, -.45), (.55, 1, 0), L(.17, .15, .09, -.01), L(-.15, -.16, -.14, -.09), L(.028, .018, .010, .005), .33), .04)
        d = smin(d, fin(x, y, z, (0, -.72, .13), (0, -.70, 1), (0, 1, 0), L(.19, .16, .11, .03), L(-.15, -.14, -.12, -.08), L(.030, .020, .012, .006), .30), .035); d = smin(d, fin(x, y, z, (0, -.95, -.05), (0, -.8, -1), (0, 1, 0), L(.13, .11, .07, .0), L(-.11, -.10, -.09, -.06), L(.020, .014, .009, .005), .20), .03)
        t = np.clip((-1.15 - y) / 1.05, 0, 1); ax = .05 + .27 * t; hi_, lo_ = table([(0, .05), (.3, .13), (.6, .145), (.85, .13), (.97, .08), (1, .03)])(t)[0], table([(0, .06), (.18, .24), (.32, .26), (.5, .14), (.74, .10), (.80, .07), (.88, .13), (.97, .09), (1, .03)])(t)[0]; q = z - ax; e = np.maximum(np.where(q > 0, q - hi_, -q - lo_), np.maximum(y + 1.15, -2.2 - y)); th = .018 * np.clip(1 - np.abs(q) / .22, .25, 1); d = smin(d, np.maximum(e, np.abs(x) - th), .035)
        d = smax(d, -ell(x, y, z, (0, 1.93, -.185), (.27, .20, .035)), .02); return smin(d, ell(x, y, z, (.298, 1.86, .035), (.030, .048, .040)), .015)
    o = shape(f, (-1.0, -2.3, -.62), (1.0, 2.3, .62), .0145); plain(o)
    def paint(p, n, b):
        g = cloud(p, 2.5)[..., None]; h = cloud(p, 13, 3)[..., None]; fine = cloud(p, 50, 4)[..., None]; x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]; c = A(.190, .165, .135) * (1 + .18 * g + .12 * h + .12 * fine); c = lerp(c, A(.42, .39, .34) * (1 + .05 * g), ss(.0, -.75, n[..., 2])[..., None]); lat = ss(.016, .006, np.abs(z - .06 - .02 * np.sin(y * 3))) * ss(.06, .10, x) * (y < 1.1); c = lerp(c, A(.36, .33, .28), lat[..., None] * .6)
        for k in range(6): s = y - 1.50 + k * .066 - .10 * z; c = c * (1 - .70 * (ss(.011, .004, np.abs(s)) * ss(-.17, -.12, z) * ss(.15, .09, z) * (x > .2)))[..., None]
        e = np.sqrt(((y - 1.86) / .040) ** 2 + ((z - .038) / .033) ** 2)[..., None]; e = np.where((x > .27)[..., None], e, 9); c = lerp(A(.16, .62, .42), c, ss(.95, 1.25, e)); return np.clip(np.where(e < .34, A(.01, .02, .02), c), .004, 1)
    sheet('sixgill', o, [9000, 2400, 700], paint, cage=.013, ao=.3, q=(58, 50), shade=.5)

if __name__ == '__main__':
    for n in sys.argv[2:] or DEEP: fresh(); print('===', n, flush=True); DEEP[n]()
