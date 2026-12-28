"""Hana, 36, the gardener: python -I hana.py [-g: no pictures], in the folder where her avatar lies, like people.py (which does the work). Rocketbox, MIT: Sports_Female_02, with a washed yellow top, brown trousers, and soil on everything that has touched a bed today."""
import sys, os; sys.path.append(os.path.dirname(os.path.abspath(__file__)))
import numpy as np, cv2, people as P
from people import build, N, PX, PY, blur, fractal, spot, lum, A
WHO = 'Sports_Female_02'; own = P.clothes

def where():
    """Out of the mesh: the tips of the fingers, the hands, the forearms, the knees and the seat of the trousers in the picture of the body"""
    f = build.load(WHO, 'body'); W = lambda *k: f.w[:, [i for i, b in enumerate(f.bones) if any(q in b for q in k)]].sum(1)[f.t].mean(1); uv = np.stack([f.uv[..., 0] * N, (1 - f.uv[..., 1]) * N], -1); at = lambda s: f.head[f.b(f'{s} Calf')]; mid = f.v[f.t].mean(1); knee = np.max([np.exp(-(((mid[:, 1] - at(s)[1] - .02) / .075) ** 2)) * (np.abs(mid[:, 0] - at(s)[0]) < .09) * (mid[:, 2] > at(s)[2]) for s in 'LR'], 0); out = []
    def paint(k, soft):
        a = np.zeros((N, N), np.float32); [cv2.fillPoly(a, [np.round(q).astype(np.int32)], float(v)) for q, v in zip(uv, k) if v > .05]; return blur(a, soft)
    tip = W(*[f'Finger{i}{j}' for i in range(5) for j in (1, 2)]); return paint(np.clip(tip * 1.1, 0, 1), 7), paint(W('Hand', 'Finger') > .6, 9), paint(W('Forearm') > .6, 40), paint(knee, 22)
def soil(c, rough):
    """Dry earth: dark in the lines of the fingers, a gray veil on the arms, two brown patches where she kneels"""
    tip, hand, arm, knee = where(); n = np.clip(.5 + .5 * fractal(31, 90, 5), 0, 1); fine = np.clip(.5 + .6 * fractal(32, 22, 4), 0, 1); L = lum(c); dent = np.clip((blur(L, 9) - L) * 9, 0, 1); dark, dry = A(.090, .058, .036), A(.25, .185, .125); mixed = lambda c, k, t: c * (1 - k[..., None]) + t * k[..., None]
    c = mixed(c, np.clip(tip * (.22 + .5 * fine * n + .55 * dent), 0, .85), dark); c = mixed(c, np.clip(hand * (.10 + .26 * np.clip(n * 1.5 - .4, 0, 1) * fine + .40 * dent), 0, .6), dark * 1.5); c = mixed(c, np.clip(arm * (.04 + .09 * fine), 0, .3), dry * 1.15); k = np.clip(knee * (.25 + .8 * n) * (.6 + .5 * fine), 0, .8); c = mixed(c, k, dry * .62)
    return np.clip(c, 0, 1).astype(np.float32), np.clip(rough + .3 * np.maximum(tip, hand * n), 0, .92).astype(np.float32)
def hana(pics=True):
    P.PICS = pics; P.clothes = lambda n, d: own(n, lambda c, r, x: soil(*d(c, r, x)))
    return P.hand_('hana', WHO, (.330, .205, .060), (.118, .092, .060), over=P.aged(.16, True), smile=.30, lids=.04, p=1.1, wear=.35)
if __name__ == '__main__': hana('-g' not in sys.argv)
